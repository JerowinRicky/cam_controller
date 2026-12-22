import { useControlStore } from '../stores/useControlStore';
import { useVisionStore } from '../stores/useVisionStore';
import { cameraControlEngine } from '../vision/CameraControlEngine';
import { leftHandEngine } from '../vision/LeftHandEngine';
import { physicalObjectSteeringEngine } from '../vision/PhysicalObjectSteeringEngine';

class VehicleControlEngine {
  private unsubscribeFrame: (() => void) | null = null;
  private initialized = false;
  private smoothAccel = 0;
  private smoothBrake = 0;
  private smoothSteer = 0;

  public async initializeVisionPipeline(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    // Initialize both CV models in parallel
    await Promise.all([
      leftHandEngine.initialize(),
      physicalObjectSteeringEngine.initialize(),
    ]);

    this.unsubscribeFrame = cameraControlEngine.subscribeFrame((video, timestampMs) => {
      this.onFrame(video, timestampMs);
    });
  }

  private onFrame(video: HTMLVideoElement, timestampMs: number): void {
    const vision = useVisionStore.getState();
    const control = useControlStore.getState();

    // 1. Check camera connection safety
    if (vision.connectionStatus !== 'connected') {
      this.applySafeNeutral('Camera disconnected — controls neutralized.', {
        cameraDisconnectedSafeTriggered: true,
        braking: 0.4,
      });
      return;
    }

    // 2. Run Left Hand Engine
    const handMetrics = leftHandEngine.processFrame(video, timestampMs);

    // 3. Run Physical Book Steering Engine
    const bookMetrics = physicalObjectSteeringEngine.processFrame(video);

    // 4. Emergency stop override
    if (control.emergencyStopActive) {
      this.smoothAccel = 0;
      this.smoothBrake = 1;
      this.smoothSteer = 0;
      return;
    }

    let targetAccel = handMetrics.acceleration;
    let targetBrake = handMetrics.braking;
    let targetSteer = bookMetrics.steeringValue;

    let handLostSafeTriggered = false;
    let bookLostSafeTriggered = false;
    let warning: string | null = null;

    // Input-loss protection: Left hand disappeared
    if (!handMetrics.detected) {
      targetAccel = 0;
      targetBrake = 0;
      this.smoothAccel = 0; // Immediate cut-off for safety
      handLostSafeTriggered = true;
      warning = 'Left hand not detected — acceleration released.';
    }

    // Input-loss protection: Book tracking lost
    if (vision.bookCalibration.isCalibrated && bookMetrics.status === 'lost') {
      targetSteer = 0;
      bookLostSafeTriggered = true;
      warning = warning
        ? 'Left hand & book tracking lost — safe neutral active.'
        : 'Book tracking lost — steering returning to center. Reposition book.';
    } else if (vision.bookCalibration.isCalibrated && bookMetrics.status === 'uncertain') {
      // Reduce steering authority when uncertain to avoid sudden jumps
      targetSteer *= 0.6;
      if (!warning) {
        warning = 'Book tracking uncertain — hold book steady with good lighting.';
      }
    }

    // Smooth central outputs
    this.smoothAccel = this.smoothAccel + 0.35 * (targetAccel - this.smoothAccel);
    this.smoothBrake = this.smoothBrake + 0.35 * (targetBrake - this.smoothBrake);
    this.smoothSteer = this.smoothSteer + 0.4 * (targetSteer - this.smoothSteer);

    if (Math.abs(this.smoothAccel) < 0.005) this.smoothAccel = 0;
    if (Math.abs(this.smoothBrake) < 0.005) this.smoothBrake = 0;
    if (Math.abs(this.smoothSteer) < 0.005) this.smoothSteer = 0;

    control.setVehicleControls({
      acceleration: this.smoothAccel,
      braking: this.smoothBrake,
      steering: this.smoothSteer,
      steeringAngleDeg: bookMetrics.relativeAngleDeg,
      safetyWarning: warning,
      handLostSafeTriggered,
      bookLostSafeTriggered,
      cameraDisconnectedSafeTriggered: false,
    });
  }

  private applySafeNeutral(
    warning: string,
    opts: {
      cameraDisconnectedSafeTriggered?: boolean;
      braking?: number;
    }
  ): void {
    this.smoothAccel = 0;
    this.smoothSteer = 0;
    this.smoothBrake = opts.braking ?? 0;
    useControlStore.getState().setVehicleControls({
      acceleration: 0,
      braking: this.smoothBrake,
      steering: 0,
      steeringAngleDeg: 0,
      safetyWarning: warning,
      cameraDisconnectedSafeTriggered: !!opts.cameraDisconnectedSafeTriggered,
    });
  }

  public dispose(): void {
    if (this.unsubscribeFrame) {
      this.unsubscribeFrame();
      this.unsubscribeFrame = null;
    }
    leftHandEngine.dispose();
    physicalObjectSteeringEngine.dispose();
    this.initialized = false;
  }
}

export const vehicleControlEngine = new VehicleControlEngine();
