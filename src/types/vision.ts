export type CameraConnectionStatus =
  | 'idle'
  | 'initializing'
  | 'connected'
  | 'disconnected'
  | 'permission_denied'
  | 'error';

export type TrackingQuality = 'good' | 'uncertain' | 'lost' | 'uncalibrated';

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface HandCalibrationData {
  isCalibrated: boolean;
  neutralDepth: number;
  forwardThresholdDepth: number; // closer to camera (larger palm scale / smaller z)
  backwardThresholdDepth: number; // farther from camera (smaller palm scale / larger z)
  usableForwardRange: number;
  usableBackwardRange: number;
}

export interface HandControlConfig {
  accelerationSensitivity: number; // 0.5 - 2.5
  brakingSensitivity: number; // 0.5 - 2.5
  neutralZone: number; // 0.02 - 0.25 (normalized)
  minMovementThreshold: number; // 0.01 - 0.15
  maxMovementThreshold: number; // 0.5 - 1.5
  smoothing: number; // 0.05 - 0.9
  responseCurve: 'linear' | 'exponential' | 'smoothstep';
  deadZone: number; // 0.01 - 0.2
}

export interface HandTrackingMetrics {
  detected: boolean;
  confidence: number;
  landmarks: Point3D[]; // 21 normalized landmarks (0..1 in video space)
  wrist: Point2D | null;
  palmCenter: Point2D | null;
  palmScale: number;
  depthEstimate: number; // combined relative depth metric (higher = closer to camera)
  forwardDisplacement: number;
  backwardDisplacement: number;
  acceleration: number; // 0..1
  braking: number; // 0..1
  status: TrackingQuality;
}

/**
 * 4 corners in normalized [0..1] video coordinates:
 * [0] = Top-Left, [1] = Top-Right, [2] = Bottom-Right, [3] = Bottom-Left
 */
export type BookCorners = [Point2D, Point2D, Point2D, Point2D];

export interface BookCalibrationData {
  isCalibrated: boolean;
  referenceCorners: BookCorners | null;
  referenceCenter: Point2D | null;
  neutralAngleDeg: number; // degrees
  frameWidth: number;
  frameHeight: number;
  calibratedAt: number | null;
}

export interface SteeringControlConfig {
  maxLeftAngleDeg: number; // e.g. 45 - 90
  maxRightAngleDeg: number; // e.g. 45 - 90
  sensitivity: number; // 0.5 - 2.5
  deadZoneDeg: number; // 0 - 10
  responseCurve: 'linear' | 'exponential' | 'smoothstep';
  smoothing: number; // 0.05 - 0.85
  returnToCenterStrength: number; // 0.1 - 1.0
}

export type SteeringDirection = 'left' | 'right' | 'center';

export interface BookTrackingMetrics {
  status: TrackingQuality;
  confidence: number; // 0..1
  corners: BookCorners | null;
  center: Point2D | null;
  currentAngleDeg: number;
  relativeAngleDeg: number; // signed relative to neutralAngleDeg
  steeringDirection: SteeringDirection;
  steeringIntensity: number; // 0..1
  steeringValue: number; // -1..+1 (-1 = full left, +1 = full right)
  trackingMethod: 'optical_flow' | 'orb_recovery' | 'none';
  inlierRatio: number;
}
