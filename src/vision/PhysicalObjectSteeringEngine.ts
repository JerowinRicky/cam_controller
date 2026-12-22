import { useVisionStore } from '../stores/useVisionStore';
import type {
  BookCorners,
  BookTrackingMetrics,
  Point2D,
  SteeringControlConfig,
  TrackingQuality,
} from '../types/vision';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CV = any;

async function loadOpenCv(): Promise<CV> {
  const win = window as unknown as { cv?: CV };
  if (win.cv && win.cv.Mat) {
    return win.cv;
  }

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-opencv="true"]') as HTMLScriptElement | null;
    if (existing) {
      const check = () => {
        if (win.cv && win.cv.Mat) resolve();
        else setTimeout(check, 50);
      };
      check();
      return;
    }

    const script = document.createElement('script');
    script.src = '/opencv.js';
    script.async = true;
    script.dataset.opencv = 'true';
    script.onload = () => {
      const waitForReady = () => {
        if (win.cv && win.cv.Mat) {
          resolve();
        } else if (win.cv && typeof win.cv.then === 'function') {
          win.cv.then((resolved: CV) => {
            win.cv = resolved;
            resolve();
          });
        } else if (win.cv && 'onRuntimeInitialized' in win.cv) {
          const prev = win.cv.onRuntimeInitialized;
          win.cv.onRuntimeInitialized = () => {
            if (typeof prev === 'function') prev();
            resolve();
          };
        } else {
          setTimeout(waitForReady, 50);
        }
      };
      waitForReady();
    };
    script.onerror = () => reject(new Error('Failed to load /opencv.js'));
    document.head.appendChild(script);
  });

  return (window as unknown as { cv: CV }).cv;
}

export interface CornerValidationResult {
  valid: boolean;
  reason?: string;
}

function applyResponseCurve(value: number, curve: SteeringControlConfig['responseCurve']): number {
  const sign = value < 0 ? -1 : 1;
  const mag = Math.min(1, Math.abs(value));
  if (curve === 'exponential') return sign * (mag * mag);
  if (curve === 'smoothstep') return sign * (mag * mag * (3 - 2 * mag));
  return sign * mag;
}

function normalizeSignedAngleDeg(angle: number): number {
  let a = ((angle + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

/**
 * Computes orientation angle in degrees from the 4 corners [TL, TR, BR, BL].
 * Takes `mirrored` into account so that in the user's mirrored preview:
 * - Physical clockwise rotation => positive angle => +steering (Right)
 * - Physical anticlockwise rotation => negative angle => -steering (Left)
 */
export function computeBookOrientationDeg(corners: BookCorners, mirrored: boolean): number {
  const mapX = (x: number) => (mirrored ? 1 - x : x);
  const tl = { x: mapX(corners[0].x), y: corners[0].y };
  const tr = { x: mapX(corners[1].x), y: corners[1].y };
  const br = { x: mapX(corners[2].x), y: corners[2].y };
  const bl = { x: mapX(corners[3].x), y: corners[3].y };

  // Average top edge (TL -> TR) and bottom edge (BL -> BR)
  const topDx = tr.x - tl.x;
  const topDy = tr.y - tl.y;
  const botDx = br.x - bl.x;
  const botDy = br.y - bl.y;

  const avgDx = (topDx + botDx) * 0.5;
  const avgDy = (topDy + botDy) * 0.5;

  return (Math.atan2(avgDy, avgDx) * 180) / Math.PI;
}

export function computeQuadCenter(corners: BookCorners): Point2D {
  return {
    x: (corners[0].x + corners[1].x + corners[2].x + corners[3].x) * 0.25,
    y: (corners[0].y + corners[1].y + corners[2].y + corners[3].y) * 0.25,
  };
}

function quadArea(pts: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(area) * 0.5;
}

function isConvexQuad(pts: Point2D[]): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const c = pts[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

class PhysicalObjectSteeringEngine {
  private cv: CV = null;
  private initializing = false;

  // Processing canvas (fixed internal resolution for fast CV)
  private readonly procW = 480;
  private readonly procH = 360;
  private procCanvas: HTMLCanvasElement;
  private procCtx: CanvasRenderingContext2D | null;

  // OpenCV tracking state
  private refCornersPx: Point2D[] | null = null;
  private refAreaPx = 0;
  private prevGray: CV = null;
  private prevPts: CV = null; // Nx1 CV_32FC2
  private refPtsForTracked: Point2D[] = []; // matching 1:1 with prevPts

  // ORB recovery template
  private orb: CV = null;
  private bfMatcher: CV = null;
  private refKeypoints: CV = null;
  private refDescriptors: CV = null;

  // Temporal state
  private smoothedAngleDeg = 0;
  private lastValidAngleDeg = 0;
  private lostFrames = 0;

  constructor() {
    this.procCanvas = document.createElement('canvas');
    this.procCanvas.width = this.procW;
    this.procCanvas.height = this.procH;
    this.procCtx = this.procCanvas.getContext('2d', { willReadFrequently: true });
  }

  public async initialize(): Promise<boolean> {
    if (this.cv) return true;
    if (this.initializing) return false;
    this.initializing = true;

    try {
      const resolved = await loadOpenCv();
      this.cv = resolved;
      if (this.cv && this.cv.ORB) {
        this.orb = new this.cv.ORB(400);
        this.bfMatcher = new this.cv.BFMatcher(this.cv.NORM_HAMMING, false);
      }
      useVisionStore.getState().setCameraState({ opencvReady: true });
      this.initializing = false;
      return true;
    } catch (err) {
      console.error('[PhysicalObjectSteeringEngine] OpenCV init failed:', err);
      useVisionStore.getState().setCameraState({ opencvReady: false });
      this.initializing = false;
      return false;
    }
  }

  public validateBookCorners(
    corners: BookCorners,
    video?: HTMLVideoElement | null
  ): CornerValidationResult {
    if (!corners || corners.length !== 4) {
      return { valid: false, reason: 'Please mark all 4 corners of the book.' };
    }
    for (const p of corners) {
      if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) {
        return { valid: false, reason: 'All corners must be inside the camera frame.' };
      }
    }
    if (!isConvexQuad(corners)) {
      return {
        valid: false,
        reason: 'Corners must form a valid convex quadrilateral (order: TL, TR, BR, BL).',
      };
    }

    const area = quadArea(corners);
    if (area < 0.015) {
      return { valid: false, reason: 'Book area is too small. Hold the book closer to the camera.' };
    }
    if (area > 0.88) {
      return { valid: false, reason: 'Book area is too large. Move the book slightly farther back.' };
    }

    // Check minimum edge lengths
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 0.06) {
        return { valid: false, reason: 'One of the book edges is too short.' };
      }
    }

    // Check image texture/contrast inside bounding box if video is available
    if (video && video.readyState >= 2 && this.procCtx) {
      this.procCtx.drawImage(video, 0, 0, this.procW, this.procH);
      const minX = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x)) * this.procW));
      const maxX = Math.min(this.procW - 1, Math.ceil(Math.max(...corners.map((c) => c.x)) * this.procW));
      const minY = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y)) * this.procH));
      const maxY = Math.min(this.procH - 1, Math.ceil(Math.max(...corners.map((c) => c.y)) * this.procH));
      const w = Math.max(4, maxX - minX);
      const h = Math.max(4, maxY - minY);
      const imgData = this.procCtx.getImageData(minX, minY, w, h).data;
      let sum = 0;
      let sumSq = 0;
      const n = imgData.length / 4;
      for (let i = 0; i < imgData.length; i += 4) {
        const lum = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
        sum += lum;
        sumSq += lum * lum;
      }
      const mean = sum / n;
      const stdDev = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
      if (stdDev < 8) {
        return {
          valid: false,
          reason: 'Low texture/contrast in selected book region. Ensure good lighting and visible book cover details.',
        };
      }
    }

    return { valid: true };
  }

  public calibrateBook(corners: BookCorners, video: HTMLVideoElement): boolean {
    const store = useVisionStore.getState();
    const validation = this.validateBookCorners(corners, video);
    if (!validation.valid) return false;

    const neutralAngleDeg = computeBookOrientationDeg(corners, store.mirrored);
    const center = computeQuadCenter(corners);

    store.setBookCalibration({
      isCalibrated: true,
      referenceCorners: corners,
      referenceCenter: center,
      neutralAngleDeg,
      frameWidth: video.videoWidth || this.procW,
      frameHeight: video.videoHeight || this.procH,
      calibratedAt: Date.now(),
    });

    this.smoothedAngleDeg = 0;
    this.lastValidAngleDeg = neutralAngleDeg;
    this.lostFrames = 0;

    if (this.cv && this.procCtx && video.readyState >= 2) {
      this.captureReferenceFeatures(corners, video);
    }

    store.setBookMetrics({
      status: 'good',
      confidence: 1,
      corners,
      center,
      currentAngleDeg: neutralAngleDeg,
      relativeAngleDeg: 0,
      steeringDirection: 'center',
      steeringIntensity: 0,
      steeringValue: 0,
      trackingMethod: 'optical_flow',
      inlierRatio: 1,
    });

    return true;
  }

  private captureReferenceFeatures(corners: BookCorners, video: HTMLVideoElement): void {
    const cv = this.cv;
    if (!cv || !this.procCtx) return;

    this.clearTrackingMats();

    this.procCtx.drawImage(video, 0, 0, this.procW, this.procH);
    const rgba = cv.imread(this.procCanvas);
    const gray = new cv.Mat();
    cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
    rgba.delete();

    this.refCornersPx = corners.map((c) => ({ x: c.x * this.procW, y: c.y * this.procH }));
    this.refAreaPx = quadArea(this.refCornersPx);

    // Create polygon mask for the book region
    const mask = cv.Mat.zeros(this.procH, this.procW, cv.CV_8UC1);
    const polyPts = cv.matFromArray(4, 1, cv.CV_32SC2, [
      Math.round(this.refCornersPx[0].x),
      Math.round(this.refCornersPx[0].y),
      Math.round(this.refCornersPx[1].x),
      Math.round(this.refCornersPx[1].y),
      Math.round(this.refCornersPx[2].x),
      Math.round(this.refCornersPx[2].y),
      Math.round(this.refCornersPx[3].x),
      Math.round(this.refCornersPx[3].y),
    ]);
    const contours = new cv.MatVector();
    contours.push_back(polyPts);
    cv.fillPoly(mask, contours, new cv.Scalar(255));
    polyPts.delete();
    contours.delete();

    // Extract good features to track inside mask
    const features = new cv.Mat();
    cv.goodFeaturesToTrack(gray, features, 90, 0.015, 7, mask);

    const ptsList: Point2D[] = [...this.refCornersPx];
    for (let i = 0; i < features.rows; i++) {
      ptsList.push({
        x: features.data32F[i * 2],
        y: features.data32F[i * 2 + 1],
      });
    }
    features.delete();

    this.refPtsForTracked = ptsList.map((p) => ({ ...p }));
    const flat = new Float32Array(ptsList.length * 2);
    for (let i = 0; i < ptsList.length; i++) {
      flat[i * 2] = ptsList[i].x;
      flat[i * 2 + 1] = ptsList[i].y;
    }
    this.prevPts = cv.matFromArray(ptsList.length, 1, cv.CV_32FC2, flat);
    this.prevGray = gray;

    // Capture ORB descriptors for recovery
    if (this.orb) {
      this.refKeypoints = new cv.KeyPointVector();
      this.refDescriptors = new cv.Mat();
      this.orb.detectAndCompute(gray, mask, this.refKeypoints, this.refDescriptors);
    }

    mask.delete();
  }

  public processFrame(video: HTMLVideoElement): BookTrackingMetrics {
    const store = useVisionStore.getState();
    const calib = store.bookCalibration;

    if (!calib.isCalibrated || !calib.referenceCorners) {
      return store.book;
    }

    if (!this.cv || !this.procCtx || video.readyState < 2 || video.videoWidth === 0) {
      return store.book;
    }

    // If reference mats aren't captured yet (e.g. calibrated before OpenCV finished loading)
    if (!this.prevGray || !this.refCornersPx) {
      this.captureReferenceFeatures(calib.referenceCorners, video);
      return store.book;
    }

    const cv = this.cv;
    this.procCtx.drawImage(video, 0, 0, this.procW, this.procH);
    const rgba = cv.imread(this.procCanvas);
    const currGray = new cv.Mat();
    cv.cvtColor(rgba, currGray, cv.COLOR_RGBA2GRAY);
    rgba.delete();

    let trackedCornersPx: Point2D[] | null = null;
    let trackingMethod: BookTrackingMetrics['trackingMethod'] = 'none';
    let inlierRatio = 0;
    let confidence = 0;

    // 1. Primary: Lucas-Kanade Optical Flow with Forward-Backward check
    if (this.prevPts && this.prevPts.rows >= 6) {
      const nextPts = new cv.Mat();
      const status = new cv.Mat();
      const err = new cv.Mat();
      const winSize = new cv.Size(21, 21);
      const criteria = new cv.TermCriteria(
        cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT,
        25,
        0.03
      );

      cv.calcOpticalFlowPyrLK(this.prevGray, currGray, this.prevPts, nextPts, status, err, winSize, 3, criteria);

      // Backward flow for outlier rejection
      const backPts = new cv.Mat();
      const backStatus = new cv.Mat();
      const backErr = new cv.Mat();
      cv.calcOpticalFlowPyrLK(currGray, this.prevGray, nextPts, backPts, backStatus, backErr, winSize, 3, criteria);

      const goodCurr: Point2D[] = [];
      const goodRef: Point2D[] = [];

      for (let i = 0; i < status.rows; i++) {
        if (status.data[i] === 1 && backStatus.data[i] === 1) {
          const px = this.prevPts.data32F[i * 2];
          const py = this.prevPts.data32F[i * 2 + 1];
          const nx = nextPts.data32F[i * 2];
          const ny = nextPts.data32F[i * 2 + 1];
          const bx = backPts.data32F[i * 2];
          const by = backPts.data32F[i * 2 + 1];

          const fbDist = Math.hypot(px - bx, py - by);
          if (fbDist < 3.0 && nx >= 0 && nx <= this.procW && ny >= 0 && ny <= this.procH) {
            goodCurr.push({ x: nx, y: ny });
            goodRef.push(this.refPtsForTracked[i]);
          }
        }
      }

      nextPts.delete();
      status.delete();
      err.delete();
      backPts.delete();
      backStatus.delete();
      backErr.delete();

      if (goodCurr.length >= 8) {
        const H = this.estimateHomographyRansac(goodRef, goodCurr);
        if (H) {
          const projected = this.projectRefCorners(H);
          H.delete();
          if (projected && this.isTrackedQuadValid(projected)) {
            trackedCornersPx = projected;
            trackingMethod = 'optical_flow';
            inlierRatio = Math.min(1, goodCurr.length / Math.max(12, this.refPtsForTracked.length * 0.7));
            confidence = Math.min(1, 0.45 + 0.55 * inlierRatio);

            // Update prevPts with surviving points
            this.prevPts.delete();
            const flat = new Float32Array(goodCurr.length * 2);
            for (let i = 0; i < goodCurr.length; i++) {
              flat[i * 2] = goodCurr[i].x;
              flat[i * 2 + 1] = goodCurr[i].y;
            }
            this.prevPts = cv.matFromArray(goodCurr.length, 1, cv.CV_32FC2, flat);
            this.refPtsForTracked = goodRef;
          }
        }
      }
    }

    // 2. Secondary Recovery: ORB Feature Matching + RANSAC Homography
    if (!trackedCornersPx && this.orb && this.bfMatcher && this.refDescriptors && this.refDescriptors.rows >= 10) {
      const recovered = this.tryOrbRecovery(currGray);
      if (recovered && this.isTrackedQuadValid(recovered.corners)) {
        trackedCornersPx = recovered.corners;
        trackingMethod = 'orb_recovery';
        inlierRatio = recovered.inlierRatio;
        confidence = Math.min(0.85, 0.4 + 0.45 * inlierRatio);
        // Re-seed LK points inside recovered quad
        this.reseedLkPointsFromQuad(currGray, recovered.corners, recovered.homography);
      }
      if (recovered?.homography) {
        recovered.homography.delete();
      }
    }

    // Swap prevGray
    this.prevGray.delete();
    this.prevGray = currGray;

    // 3. Compute steering metrics or handle tracking loss
    if (trackedCornersPx) {
      this.lostFrames = 0;
      const normCorners: BookCorners = [
        { x: trackedCornersPx[0].x / this.procW, y: trackedCornersPx[0].y / this.procH },
        { x: trackedCornersPx[1].x / this.procW, y: trackedCornersPx[1].y / this.procH },
        { x: trackedCornersPx[2].x / this.procW, y: trackedCornersPx[2].y / this.procH },
        { x: trackedCornersPx[3].x / this.procW, y: trackedCornersPx[3].y / this.procH },
      ];

      const center = computeQuadCenter(normCorners);
      const rawAngle = computeBookOrientationDeg(normCorners, store.mirrored);
      // Angle unwrapping relative to last valid angle to prevent 180° jumps
      const stepDelta = normalizeSignedAngleDeg(rawAngle - this.lastValidAngleDeg);
      const unwrappedAngle = this.lastValidAngleDeg + stepDelta;
      this.lastValidAngleDeg = unwrappedAngle;

      const relativeRawDeg = normalizeSignedAngleDeg(unwrappedAngle - calib.neutralAngleDeg);

      const cfg = store.steeringConfig;
      const alpha = 1 - Math.min(0.88, Math.max(0.05, cfg.smoothing));
      this.smoothedAngleDeg =
        this.smoothedAngleDeg + alpha * (relativeRawDeg - this.smoothedAngleDeg);

      const steeringValue = this.mapAngleToSteering(this.smoothedAngleDeg, cfg);
      const status: TrackingQuality = confidence >= 0.65 ? 'good' : 'uncertain';

      const metrics: BookTrackingMetrics = {
        status,
        confidence,
        corners: normCorners,
        center,
        currentAngleDeg: rawAngle,
        relativeAngleDeg: this.smoothedAngleDeg,
        steeringDirection:
          Math.abs(steeringValue) < 0.03 ? 'center' : steeringValue < 0 ? 'left' : 'right',
        steeringIntensity: Math.abs(steeringValue),
        steeringValue,
        trackingMethod,
        inlierRatio,
      };
      store.setBookMetrics(metrics);
      return metrics;
    } else {
      this.lostFrames++;
      // Return steering smoothly toward neutral on tracking loss
      const decay = 1 - Math.min(0.5, store.steeringConfig.returnToCenterStrength * 0.35);
      this.smoothedAngleDeg *= decay;
      const safeSteer =
        this.lostFrames > 8 ? 0 : this.mapAngleToSteering(this.smoothedAngleDeg, store.steeringConfig);

      const metrics: BookTrackingMetrics = {
        status: 'lost',
        confidence: 0,
        corners: null,
        center: null,
        currentAngleDeg: 0,
        relativeAngleDeg: this.lostFrames > 8 ? 0 : this.smoothedAngleDeg,
        steeringDirection: 'center',
        steeringIntensity: Math.abs(safeSteer),
        steeringValue: safeSteer,
        trackingMethod: 'none',
        inlierRatio: 0,
      };
      store.setBookMetrics(metrics);
      return metrics;
    }
  }

  private mapAngleToSteering(angleDeg: number, cfg: SteeringControlConfig): number {
    if (Math.abs(angleDeg) <= cfg.deadZoneDeg) return 0;
    const sign = angleDeg < 0 ? -1 : 1;
    const maxDeg = sign < 0 ? cfg.maxLeftAngleDeg : cfg.maxRightAngleDeg;
    const effectiveMax = Math.max(10, maxDeg - cfg.deadZoneDeg);
    const norm = (Math.abs(angleDeg) - cfg.deadZoneDeg) / effectiveMax;
    const curved = applyResponseCurve(norm * sign, cfg.responseCurve);
    return Math.max(-1, Math.min(1, curved * cfg.sensitivity));
  }

  private estimateHomographyRansac(srcPts: Point2D[], dstPts: Point2D[]): CV | null {
    const cv = this.cv;
    const n = srcPts.length;
    const srcArr = new Float32Array(n * 2);
    const dstArr = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      srcArr[i * 2] = srcPts[i].x;
      srcArr[i * 2 + 1] = srcPts[i].y;
      dstArr[i * 2] = dstPts[i].x;
      dstArr[i * 2 + 1] = dstPts[i].y;
    }
    const srcMat = cv.matFromArray(n, 1, cv.CV_32FC2, srcArr);
    const dstMat = cv.matFromArray(n, 1, cv.CV_32FC2, dstArr);
    const mask = new cv.Mat();
    const H = cv.findHomography(srcMat, dstMat, cv.RANSAC, 4.0, mask);
    srcMat.delete();
    dstMat.delete();
    mask.delete();

    if (!H || H.empty() || H.rows !== 3 || H.cols !== 3) {
      if (H) H.delete();
      return null;
    }
    return H;
  }

  private projectRefCorners(H: CV): Point2D[] | null {
    if (!this.refCornersPx) return null;
    const cv = this.cv;
    const src = cv.matFromArray(4, 1, cv.CV_32FC2, [
      this.refCornersPx[0].x,
      this.refCornersPx[0].y,
      this.refCornersPx[1].x,
      this.refCornersPx[1].y,
      this.refCornersPx[2].x,
      this.refCornersPx[2].y,
      this.refCornersPx[3].x,
      this.refCornersPx[3].y,
    ]);
    const dst = new cv.Mat();
    cv.perspectiveTransform(src, dst, H);
    const result: Point2D[] = [];
    for (let i = 0; i < 4; i++) {
      result.push({
        x: dst.data32F[i * 2],
        y: dst.data32F[i * 2 + 1],
      });
    }
    src.delete();
    dst.delete();
    return result;
  }

  private isTrackedQuadValid(pts: Point2D[]): boolean {
    if (!isConvexQuad(pts)) return false;
    const area = quadArea(pts);
    if (this.refAreaPx > 0) {
      const ratio = area / this.refAreaPx;
      if (ratio < 0.2 || ratio > 4.2) return false;
    }
    // Check bounds with small margin
    for (const p of pts) {
      if (
        Number.isNaN(p.x) ||
        Number.isNaN(p.y) ||
        p.x < -this.procW * 0.25 ||
        p.x > this.procW * 1.25 ||
        p.y < -this.procH * 0.25 ||
        p.y > this.procH * 1.25
      ) {
        return false;
      }
    }
    return true;
  }

  private tryOrbRecovery(currGray: CV): {
    corners: Point2D[];
    homography: CV;
    inlierRatio: number;
  } | null {
    const cv = this.cv;
    const currKp = new cv.KeyPointVector();
    const currDesc = new cv.Mat();
    const emptyMask = new cv.Mat();
    this.orb.detectAndCompute(currGray, emptyMask, currKp, currDesc);
    emptyMask.delete();

    if (currDesc.rows < 10) {
      currKp.delete();
      currDesc.delete();
      return null;
    }

    const matches = new cv.DMatchVectorVector();
    this.bfMatcher.knnMatch(this.refDescriptors, currDesc, matches, 2);

    const srcPts: Point2D[] = [];
    const dstPts: Point2D[] = [];
    for (let i = 0; i < matches.size(); i++) {
      const pair = matches.get(i);
      if (pair.size() >= 2) {
        const m = pair.get(0);
        const n = pair.get(1);
        if (m.distance < 0.75 * n.distance) {
          const kpRef = this.refKeypoints.get(m.queryIdx);
          const kpCur = currKp.get(m.trainIdx);
          srcPts.push({ x: kpRef.pt.x, y: kpRef.pt.y });
          dstPts.push({ x: kpCur.pt.x, y: kpCur.pt.y });
        }
      }
    }

    matches.delete();
    currKp.delete();
    currDesc.delete();

    if (srcPts.length < 10) return null;

    const H = this.estimateHomographyRansac(srcPts, dstPts);
    if (!H) return null;

    const corners = this.projectRefCorners(H);
    if (!corners) {
      H.delete();
      return null;
    }

    return {
      corners,
      homography: H,
      inlierRatio: Math.min(1, srcPts.length / 30),
    };
  }

  private reseedLkPointsFromQuad(currGray: CV, currCorners: Point2D[], H: CV): void {
    const cv = this.cv;
    const mask = cv.Mat.zeros(this.procH, this.procW, cv.CV_8UC1);
    const polyPts = cv.matFromArray(4, 1, cv.CV_32SC2, [
      Math.round(currCorners[0].x),
      Math.round(currCorners[0].y),
      Math.round(currCorners[1].x),
      Math.round(currCorners[1].y),
      Math.round(currCorners[2].x),
      Math.round(currCorners[2].y),
      Math.round(currCorners[3].x),
      Math.round(currCorners[3].y),
    ]);
    const contours = new cv.MatVector();
    contours.push_back(polyPts);
    cv.fillPoly(mask, contours, new cv.Scalar(255));
    polyPts.delete();
    contours.delete();

    const features = new cv.Mat();
    cv.goodFeaturesToTrack(currGray, features, 70, 0.015, 7, mask);
    mask.delete();

    if (features.rows < 6) {
      features.delete();
      return;
    }

    // Map current detected points back to reference space using H^-1
    const Hinv = new cv.Mat();
    const det = cv.invert(H, Hinv, cv.DECOMP_SVD);
    if (!det) {
      Hinv.delete();
      features.delete();
      return;
    }

    const currList: Point2D[] = [];
    const flatCurr = new Float32Array(features.rows * 2);
    for (let i = 0; i < features.rows; i++) {
      const x = features.data32F[i * 2];
      const y = features.data32F[i * 2 + 1];
      currList.push({ x, y });
      flatCurr[i * 2] = x;
      flatCurr[i * 2 + 1] = y;
    }
    features.delete();

    const currMat = cv.matFromArray(currList.length, 1, cv.CV_32FC2, flatCurr);
    const refMat = new cv.Mat();
    cv.perspectiveTransform(currMat, refMat, Hinv);
    Hinv.delete();

    const refList: Point2D[] = [];
    for (let i = 0; i < currList.length; i++) {
      refList.push({
        x: refMat.data32F[i * 2],
        y: refMat.data32F[i * 2 + 1],
      });
    }
    refMat.delete();

    if (this.prevPts) this.prevPts.delete();
    this.prevPts = currMat;
    this.refPtsForTracked = refList;
  }

  private clearTrackingMats(): void {
    if (this.prevGray) {
      this.prevGray.delete();
      this.prevGray = null;
    }
    if (this.prevPts) {
      this.prevPts.delete();
      this.prevPts = null;
    }
    if (this.refKeypoints) {
      this.refKeypoints.delete();
      this.refKeypoints = null;
    }
    if (this.refDescriptors) {
      this.refDescriptors.delete();
      this.refDescriptors = null;
    }
  }

  public dispose(): void {
    this.clearTrackingMats();
    if (this.orb) {
      this.orb.delete();
      this.orb = null;
    }
    if (this.bfMatcher) {
      this.bfMatcher.delete();
      this.bfMatcher = null;
    }
  }
}

export const physicalObjectSteeringEngine = new PhysicalObjectSteeringEngine();
