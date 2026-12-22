import { create } from 'zustand';
import type {
  BookCalibrationData,
  BookTrackingMetrics,
  CameraConnectionStatus,
  CameraDeviceInfo,
  HandCalibrationData,
  HandControlConfig,
  HandTrackingMetrics,
  SteeringControlConfig,
} from '../types/vision';

const HAND_CALIB_STORAGE_KEY = 'gesture_drive_hand_calib_v1';
const BOOK_CONFIG_STORAGE_KEY = 'gesture_drive_book_config_v1';
const HAND_CONFIG_STORAGE_KEY = 'gesture_drive_hand_config_v1';

const defaultHandCalibration: HandCalibrationData = {
  isCalibrated: false,
  neutralDepth: 0.18,
  forwardThresholdDepth: 0.25,
  backwardThresholdDepth: 0.12,
  usableForwardRange: 0.07,
  usableBackwardRange: 0.06,
};

const defaultHandConfig: HandControlConfig = {
  accelerationSensitivity: 1.1,
  brakingSensitivity: 1.1,
  neutralZone: 0.08,
  minMovementThreshold: 0.03,
  maxMovementThreshold: 1.0,
  smoothing: 0.3,
  responseCurve: 'smoothstep',
  deadZone: 0.05,
};

const defaultBookCalibration: BookCalibrationData = {
  isCalibrated: false,
  referenceCorners: null,
  referenceCenter: null,
  neutralAngleDeg: 0,
  frameWidth: 640,
  frameHeight: 480,
  calibratedAt: null,
};

const defaultSteeringConfig: SteeringControlConfig = {
  maxLeftAngleDeg: 55,
  maxRightAngleDeg: 55,
  sensitivity: 1.15,
  deadZoneDeg: 3.5,
  responseCurve: 'smoothstep',
  smoothing: 0.25,
  returnToCenterStrength: 0.5,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export interface VisionState {
  // Camera state
  connectionStatus: CameraConnectionStatus;
  errorMessage: string | null;
  devices: CameraDeviceInfo[];
  selectedDeviceId: string;
  resolution: { width: number; height: number };
  cameraFps: number;
  processingFps: number;
  mirrored: boolean;
  lightingQuality: number; // 0..100
  lightingLabel: 'Poor' | 'Fair' | 'Good' | 'Optimal';

  // Engine readiness
  handModelReady: boolean;
  opencvReady: boolean;

  // Live metrics
  hand: HandTrackingMetrics;
  book: BookTrackingMetrics;

  // Calibrations & configs
  handCalibration: HandCalibrationData;
  handConfig: HandControlConfig;
  bookCalibration: BookCalibrationData;
  steeringConfig: SteeringControlConfig;

  // Actions
  setCameraState: (partial: Partial<Pick<
    VisionState,
    | 'connectionStatus'
    | 'errorMessage'
    | 'devices'
    | 'selectedDeviceId'
    | 'resolution'
    | 'cameraFps'
    | 'processingFps'
    | 'mirrored'
    | 'lightingQuality'
    | 'lightingLabel'
    | 'handModelReady'
    | 'opencvReady'
  >>) => void;
  setHandMetrics: (hand: HandTrackingMetrics) => void;
  setBookMetrics: (book: BookTrackingMetrics) => void;
  setHandCalibration: (calib: HandCalibrationData) => void;
  resetHandCalibration: () => void;
  updateHandConfig: (partial: Partial<HandControlConfig>) => void;
  setBookCalibration: (calib: BookCalibrationData) => void;
  resetBookCalibration: () => void;
  updateSteeringConfig: (partial: Partial<SteeringControlConfig>) => void;
  resetAllConfigsToDefaults: () => void;
}

export const useVisionStore = create<VisionState>((set) => ({
  connectionStatus: 'idle',
  errorMessage: null,
  devices: [],
  selectedDeviceId: '',
  resolution: { width: 640, height: 480 },
  cameraFps: 0,
  processingFps: 0,
  mirrored: true,
  lightingQuality: 0,
  lightingLabel: 'Fair',

  handModelReady: false,
  opencvReady: false,

  hand: {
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
  },

  book: {
    status: 'uncalibrated',
    confidence: 0,
    corners: null,
    center: null,
    currentAngleDeg: 0,
    relativeAngleDeg: 0,
    steeringDirection: 'center',
    steeringIntensity: 0,
    steeringValue: 0,
    trackingMethod: 'none',
    inlierRatio: 0,
  },

  handCalibration: loadJson(HAND_CALIB_STORAGE_KEY, defaultHandCalibration),
  handConfig: loadJson(HAND_CONFIG_STORAGE_KEY, defaultHandConfig),
  bookCalibration: defaultBookCalibration,
  steeringConfig: loadJson(BOOK_CONFIG_STORAGE_KEY, defaultSteeringConfig),

  setCameraState: (partial) => set((state) => ({ ...state, ...partial })),
  setHandMetrics: (hand) => set({ hand }),
  setBookMetrics: (book) => set({ book }),

  setHandCalibration: (handCalibration) => {
    try {
      localStorage.setItem(HAND_CALIB_STORAGE_KEY, JSON.stringify(handCalibration));
    } catch {
      // ignore storage errors
    }
    set({ handCalibration });
  },

  resetHandCalibration: () => {
    try {
      localStorage.removeItem(HAND_CALIB_STORAGE_KEY);
    } catch {
      // ignore
    }
    set({ handCalibration: defaultHandCalibration });
  },

  updateHandConfig: (partial) =>
    set((state) => {
      const next = { ...state.handConfig, ...partial };
      try {
        localStorage.setItem(HAND_CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return { handConfig: next };
    }),

  setBookCalibration: (bookCalibration) => set({ bookCalibration }),

  resetBookCalibration: () =>
    set({
      bookCalibration: defaultBookCalibration,
      book: {
        status: 'uncalibrated',
        confidence: 0,
        corners: null,
        center: null,
        currentAngleDeg: 0,
        relativeAngleDeg: 0,
        steeringDirection: 'center',
        steeringIntensity: 0,
        steeringValue: 0,
        trackingMethod: 'none',
        inlierRatio: 0,
      },
    }),

  updateSteeringConfig: (partial) =>
    set((state) => {
      const next = { ...state.steeringConfig, ...partial };
      try {
        localStorage.setItem(BOOK_CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return { steeringConfig: next };
    }),

  resetAllConfigsToDefaults: () => {
    try {
      localStorage.removeItem(HAND_CONFIG_STORAGE_KEY);
      localStorage.removeItem(BOOK_CONFIG_STORAGE_KEY);
    } catch {
      // ignore
    }
    set({
      handConfig: defaultHandConfig,
      steeringConfig: defaultSteeringConfig,
    });
  },
}));
