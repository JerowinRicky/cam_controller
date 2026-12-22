import { useVisionStore } from '../stores/useVisionStore';
import type { CameraDeviceInfo } from '../types/vision';

export type FrameCallback = (video: HTMLVideoElement, timestampMs: number) => void;

class CameraControlEngine {
  private stream: MediaStream | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private rafId: number | null = null;
  private isRunning = false;
  private listeners = new Set<FrameCallback>();

  private lastProcessTime = 0;
  private readonly targetProcessIntervalMs = 1000 / 30; // ~30 FPS CV pipeline cap
  private processFrameCount = 0;
  private processFpsTimer = 0;

  private lastVideoTime = -1;
  private videoFrameCount = 0;
  private videoFpsTimer = 0;

  private lightingCanvas: HTMLCanvasElement;
  private lightingCtx: CanvasRenderingContext2D | null;
  private lightingCheckCounter = 0;

  private reconnectTimer: number | null = null;
  private deviceChangeBound = false;

  constructor() {
    this.lightingCanvas = document.createElement('canvas');
    this.lightingCanvas.width = 64;
    this.lightingCanvas.height = 48;
    this.lightingCtx = this.lightingCanvas.getContext('2d', { willReadFrequently: true });
  }

  public getVideoElement(): HTMLVideoElement | null {
    return this.videoElement;
  }

  public subscribeFrame(cb: FrameCallback): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public async enumerateCameras(): Promise<CameraDeviceInfo[]> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      useVisionStore.getState().setCameraState({ devices: cameras });
      return cameras;
    } catch {
      return [];
    }
  }

  public async startCamera(deviceId?: string): Promise<boolean> {
    const store = useVisionStore.getState();
    store.setCameraState({
      connectionStatus: 'initializing',
      errorMessage: null,
    });

    this.stopCamera(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      store.setCameraState({
        connectionStatus: 'error',
        errorMessage: 'WebRTC getUserMedia is not supported in this environment.',
      });
      return false;
    }

    const chosenId = deviceId ?? store.selectedDeviceId;

    const constraints: MediaStreamConstraints = {
      audio: false,
      video: chosenId
        ? {
            deviceId: { exact: chosenId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          }
        : {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
            facingMode: 'user',
          },
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.stream = stream;

      if (!this.videoElement) {
        this.videoElement = document.createElement('video');
        this.videoElement.playsInline = true;
        this.videoElement.muted = true;
        this.videoElement.autoplay = true;
      }

      this.videoElement.srcObject = stream;
      await this.videoElement.play();

      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings();
      const activeDeviceId = settings?.deviceId || chosenId || '';
      const width = this.videoElement.videoWidth || settings?.width || 640;
      const height = this.videoElement.videoHeight || settings?.height || 480;

      if (track) {
        track.onended = () => {
          this.handleDisconnection('Camera stream ended unexpectedly.');
        };
      }

      if (!this.deviceChangeBound) {
        navigator.mediaDevices.addEventListener('devicechange', this.handleDeviceChange);
        this.deviceChangeBound = true;
      }

      await this.enumerateCameras();

      useVisionStore.getState().setCameraState({
        connectionStatus: 'connected',
        errorMessage: null,
        selectedDeviceId: activeDeviceId,
        resolution: { width, height },
      });

      this.isRunning = true;
      this.lastProcessTime = performance.now();
      this.processFpsTimer = performance.now();
      this.videoFpsTimer = performance.now();
      this.loop();
      return true;
    } catch (err: unknown) {
      const error = err as { name?: string; message?: string };
      const denied =
        error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError';
      useVisionStore.getState().setCameraState({
        connectionStatus: denied ? 'permission_denied' : 'error',
        errorMessage: denied
          ? 'Camera permission was denied. Please allow webcam access and retry.'
          : error?.message || 'Unable to access webcam.',
      });
      return false;
    }
  }

  public stopCamera(resetStatus = true): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      this.stream = null;
    }
    if (this.videoElement) {
      this.videoElement.srcObject = null;
    }
    if (resetStatus) {
      useVisionStore.getState().setCameraState({
        connectionStatus: 'idle',
        cameraFps: 0,
        processingFps: 0,
      });
    }
  }

  private handleDisconnection(reason: string): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    useVisionStore.getState().setCameraState({
      connectionStatus: 'disconnected',
      errorMessage: reason,
      cameraFps: 0,
      processingFps: 0,
    });

    // Attempt automatic reconnection after 2 seconds
    if (this.reconnectTimer === null) {
      this.reconnectTimer = window.setTimeout(() => {
        this.reconnectTimer = null;
        const currentStatus = useVisionStore.getState().connectionStatus;
        if (currentStatus === 'disconnected') {
          void this.startCamera();
        }
      }, 2000);
    }
  }

  private handleDeviceChange = async () => {
    const cameras = await this.enumerateCameras();
    const state = useVisionStore.getState();
    if (state.connectionStatus === 'connected') {
      const stillPresent = cameras.some((c) => c.deviceId === state.selectedDeviceId);
      if (!stillPresent && state.selectedDeviceId) {
        this.handleDisconnection('Selected camera was unplugged.');
      }
    }
  };

  private loop = (): void => {
    if (!this.isRunning || !this.videoElement) return;

    const now = performance.now();
    const video = this.videoElement;

    if (video.readyState >= 2 && video.videoWidth > 0) {
      // Measure actual camera frame rate
      if (video.currentTime !== this.lastVideoTime) {
        this.lastVideoTime = video.currentTime;
        this.videoFrameCount++;
      }
      if (now - this.videoFpsTimer >= 1000) {
        const fps = Math.round((this.videoFrameCount * 1000) / (now - this.videoFpsTimer));
        this.videoFrameCount = 0;
        this.videoFpsTimer = now;
        useVisionStore.getState().setCameraState({ cameraFps: fps });
      }

      // Throttled CV processing loop
      if (now - this.lastProcessTime >= this.targetProcessIntervalMs) {
        this.lastProcessTime = now;
        this.processFrameCount++;

        if (now - this.processFpsTimer >= 1000) {
          const pFps = Math.round((this.processFrameCount * 1000) / (now - this.processFpsTimer));
          this.processFrameCount = 0;
          this.processFpsTimer = now;
          useVisionStore.getState().setCameraState({ processingFps: pFps });
        }

        // Check lighting quality every 15 processed frames
        this.lightingCheckCounter++;
        if (this.lightingCheckCounter >= 15) {
          this.lightingCheckCounter = 0;
          this.estimateLighting(video);
        }

        for (const cb of this.listeners) {
          try {
            cb(video, now);
          } catch (err) {
            console.error('[CameraControlEngine] Listener error:', err);
          }
        }
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private estimateLighting(video: HTMLVideoElement): void {
    if (!this.lightingCtx) return;
    this.lightingCtx.drawImage(video, 0, 0, 64, 48);
    const data = this.lightingCtx.getImageData(0, 0, 64, 48).data;
    let sum = 0;
    const count = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += lum;
    }
    const meanLum = sum / count; // 0..255
    // Optimal range is ~95..185
    let quality = 100;
    if (meanLum < 95) {
      quality = Math.max(0, Math.round((meanLum / 95) * 85));
    } else if (meanLum > 205) {
      quality = Math.max(20, Math.round(((255 - meanLum) / 50) * 85));
    }
    const label =
      quality >= 80 ? 'Optimal' : quality >= 55 ? 'Good' : quality >= 35 ? 'Fair' : 'Poor';
    useVisionStore.getState().setCameraState({
      lightingQuality: quality,
      lightingLabel: label,
    });
  }
}

export const cameraControlEngine = new CameraControlEngine();
