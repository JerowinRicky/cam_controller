import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { useVisionStore } from '../stores/useVisionStore';
import type { HandControlConfig, HandTrackingMetrics, Point2D, Point3D } from '../types/vision';

const MEDIAPIPE_WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const HAND_LANDMARKER_MODEL_CDN =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

function applyResponseCurve(value: number, curve: HandControlConfig['responseCurve']): number {
  const clamped = Math.max(0, Math.min(1, value));
  if (curve === 'exponential') {
    return clamped * clamped;
  }
  if (curve === 'smoothstep') {
    return clamped * clamped * (3 - 2 * clamped);
  }
  return clamped;
}

class LeftHandEngine {
  private landmarker: HandLandmarker | null = null;
  private initializing = false;
  private smoothedDepth = 0;
  private hasSmoothedDepth = false;
  private lastTimestamp = 0;

  public async initialize(): Promise<boolean> {
    if (this.landmarker) return true;
    if (this.initializing) return false;
    this.initializing = true;

    try {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_LANDMARKER_MODEL_CDN,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      useVisionStore.getState().setCameraState({ handModelReady: true });
      this.initializing = false;
      return true;
    } catch (err) {
      console.warn('[LeftHandEngine] GPU delegate failed, falling back to CPU:', err);
      try {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_LANDMARKER_MODEL_CDN,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        useVisionStore.getState().setCameraState({ handModelReady: true });
        this.initializing = false;
        return true;
      } catch (cpuErr) {
        console.error('[LeftHandEngine] Initialization failed:', cpuErr);
        useVisionStore.getState().setCameraState({ handModelReady: false });
        this.initializing = false;
        return false;
      }
    }
  }

  public processFrame(video: HTMLVideoElement, timestampMs: number): HandTrackingMetrics {
    const store = useVisionStore.getState();
    if (!this.landmarker || video.readyState < 2 || video.videoWidth === 0) {
      return store.hand;
    }

    // MediaPipe requires strictly increasing timestamps
    const ts = Math.max(timestampMs, this.lastTimestamp + 1);
    this.lastTimestamp = ts;

    let result: HandLandmarkerResult;
    try {
      result = this.landmarker.detectForVideo(video, ts);
    } catch {
      return store.hand;
    }

    const leftHandIndex = this.selectLeftHandIndex(result, store.mirrored);
    if (leftHandIndex === -1) {
      this.hasSmoothedDepth = false;
      const lostMetrics: HandTrackingMetrics = {
        detected: false,
        confidence: 0,
        landmarks: [],
        wrist: null,
        palmCenter: null,
        palmScale: 0,
        depthEstimate: 0,
        forwardDisplacement: 0,
        backwardDisplacement: 0,
        acceleration: 0,
        braking: 0,
        status: 'lost',
      };
      store.setHandMetrics(lostMetrics);
      return lostMetrics;
    }

    const rawLandmarks = result.landmarks[leftHandIndex];
    const confidence = result.handedness[leftHandIndex]?.[0]?.score ?? 0.85;

    const landmarks: Point3D[] = rawLandmarks.map((lm) => ({
      x: lm.x,
      y: lm.y,
      z: lm.z,
    }));

    const wrist: Point2D = { x: landmarks[0].x, y: landmarks[0].y };
    // Palm center = average of wrist (0) and MCP joints (5, 9, 13, 17)
    const palmIndices = [0, 5, 9, 13, 17];
    let pcX = 0;
    let pcY = 0;
    for (const idx of palmIndices) {
      pcX += landmarks[idx].x;
      pcY += landmarks[idx].y;
    }
    const palmCenter: Point2D = {
      x: pcX / palmIndices.length,
      y: pcY / palmIndices.length,
    };

    // Aspect-corrected palm scale (invariant to X/Y screen translation)
    const aspect = video.videoWidth / Math.max(1, video.videoHeight);
    const mcpIndices = [5, 9, 13, 17];
    let distSum = 0;
    for (const idx of mcpIndices) {
      const dx = (landmarks[idx].x - wrist.x) * aspect;
      const dy = landmarks[idx].y - wrist.y;
      distSum += Math.hypot(dx, dy);
    }
    const palmScale = distSum / mcpIndices.length;

    // Combine palmScale (primary depth cue) with slight negative z offset
    const rawDepth = palmScale;

    const cfg = store.handConfig;
    const alpha = 1 - Math.min(0.92, Math.max(0.05, cfg.smoothing));
    if (!this.hasSmoothedDepth) {
      this.smoothedDepth = rawDepth;
      this.hasSmoothedDepth = true;
    } else {
      this.smoothedDepth = this.smoothedDepth + alpha * (rawDepth - this.smoothedDepth);
    }

    const calib = store.handCalibration;
    const delta = this.smoothedDepth - calib.neutralDepth;

    let forwardDisplacement = 0;
    let backwardDisplacement = 0;
    let acceleration = 0;
    let braking = 0;

    if (delta > 0) {
      forwardDisplacement = delta / Math.max(0.015, calib.usableForwardRange);
      const effectiveRange = Math.max(0.05, cfg.maxMovementThreshold - cfg.neutralZone);
      if (forwardDisplacement > cfg.neutralZone + cfg.minMovementThreshold) {
        const rawAcc =
          (forwardDisplacement - (cfg.neutralZone + cfg.deadZone)) / effectiveRange;
        acceleration = Math.min(
          1,
          Math.max(0, applyResponseCurve(rawAcc, cfg.responseCurve) * cfg.accelerationSensitivity)
        );
      }
    } else if (delta < 0) {
      backwardDisplacement = Math.abs(delta) / Math.max(0.015, calib.usableBackwardRange);
      const effectiveRange = Math.max(0.05, cfg.maxMovementThreshold - cfg.neutralZone);
      if (backwardDisplacement > cfg.neutralZone + cfg.minMovementThreshold) {
        const rawBrk =
          (backwardDisplacement - (cfg.neutralZone + cfg.deadZone)) / effectiveRange;
        braking = Math.min(
          1,
          Math.max(0, applyResponseCurve(rawBrk, cfg.responseCurve) * cfg.brakingSensitivity)
        );
      }
    }

    const metrics: HandTrackingMetrics = {
      detected: true,
      confidence,
      landmarks,
      wrist,
      palmCenter,
      palmScale,
      depthEstimate: this.smoothedDepth,
      forwardDisplacement,
      backwardDisplacement,
      acceleration,
      braking,
      status: confidence >= 0.7 ? 'good' : 'uncertain',
    };

    store.setHandMetrics(metrics);
    return metrics;
  }

  private selectLeftHandIndex(result: HandLandmarkerResult, mirrored: boolean): number {
    if (!result.landmarks || result.landmarks.length === 0) return -1;
    if (result.landmarks.length === 1) {
      // If only one hand is detected, check its handedness or screen position.
      // When mirrored, the user's physical left hand is on the left side of the mirrored preview,
      // which corresponds to raw video x > 0.45, OR MediaPipe label 'Right'/'Left'.
      const label = result.handedness[0]?.[0]?.categoryName;
      const expectedLabel = mirrored ? 'Right' : 'Left';
      if (label === expectedLabel) return 0;
      // Fallback: if the single hand is on the user's left side of the screen, accept it
      const wristX = result.landmarks[0][0].x;
      if (mirrored ? wristX > 0.45 : wristX < 0.55) return 0;
      return -1;
    }

    // Multiple hands detected: prefer matching handedness label, or left-most in mirrored view
    const expectedLabel = mirrored ? 'Right' : 'Left';
    for (let i = 0; i < result.handedness.length; i++) {
      if (result.handedness[i]?.[0]?.categoryName === expectedLabel) {
        return i;
      }
    }
    // Fallback by position
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < result.landmarks.length; i++) {
      const wx = result.landmarks[i][0].x;
      const score = mirrored ? wx : 1 - wx;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  public dispose(): void {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}

export const leftHandEngine = new LeftHandEngine();
