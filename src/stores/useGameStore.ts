import { create } from 'zustand';
import type {
  AppScreen,
  AudioSettings,
  GraphicsSettings,
  PlayerMode,
  VehicleSpec,
  VehicleTelemetry,
  VehicleType,
  WeatherType,
  WorldVehicle,
} from '../types/game';

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  sedan: {
    id: 'sedan',
    name: 'Apex Coastal Sedan',
    description: 'Balanced everyday cruiser with smooth suspension and predictable handling.',
    color: '#0ea5e9',
    maxSpeedKmh: 155,
    accelerationForce: 22,
    brakingForce: 34,
    steeringSpeed: 2.6,
    maxSteerAngle: 0.56,
    suspensionStiffness: 0.85,
    mass: 1450,
  },
  sports: {
    id: 'sports',
    name: 'Veloce GT-R',
    description: 'High-revving coastal supercar with rapid acceleration and razor-sharp steering.',
    color: '#f43f5e',
    maxSpeedKmh: 235,
    accelerationForce: 36,
    brakingForce: 45,
    steeringSpeed: 3.4,
    maxSteerAngle: 0.62,
    suspensionStiffness: 1.15,
    mass: 1280,
  },
  suv: {
    id: 'suv',
    name: 'Horizon Overland SUV',
    description: 'Heavy-duty coastal SUV with high ground clearance and strong torque.',
    color: '#10b981',
    maxSpeedKmh: 140,
    accelerationForce: 20,
    brakingForce: 32,
    steeringSpeed: 2.2,
    maxSteerAngle: 0.52,
    suspensionStiffness: 0.72,
    mass: 2100,
  },
};

const INITIAL_WORLD_VEHICLES: WorldVehicle[] = [
  {
    id: 'veh-sedan-1',
    type: 'sedan',
    name: 'Apex Coastal Sedan',
    color: '#0ea5e9',
    position: [0, 0.5, 16],
    rotationY: 0,
    damage: 0,
  },
  {
    id: 'veh-sports-1',
    type: 'sports',
    name: 'Veloce GT-R',
    color: '#f43f5e',
    position: [18, 0.5, 22],
    rotationY: Math.PI / 2,
    damage: 0,
  },
  {
    id: 'veh-suv-1',
    type: 'suv',
    name: 'Horizon Overland SUV',
    color: '#10b981',
    position: [-22, 0.5, -14],
    rotationY: -Math.PI / 2,
    damage: 0,
  },
];

export interface GameState {
  screen: AppScreen;
  previousScreen: AppScreen;
  gameStarted: boolean;
  gameFps: number;

  playerMode: PlayerMode;
  activeVehicleId: string;
  nearbyVehicleId: string | null;
  worldVehicles: WorldVehicle[];

  playerPosition: [number, number, number];
  playerRotationY: number;
  isWalkingMoving: boolean;
  isWalkingSprinting: boolean;

  telemetry: VehicleTelemetry;

  // Environment
  timeOfDay: number; // 0..24 hours (14.5 = afternoon)
  autoDayNight: boolean;
  weather: WeatherType;

  // Settings
  graphics: GraphicsSettings;
  audio: AudioSettings;

  // Actions
  setScreen: (screen: AppScreen) => void;
  startNewGame: (vehicleType?: VehicleType) => void;
  setGameFps: (fps: number) => void;
  setPlayerPose: (pos: [number, number, number], rotY: number, moving: boolean, sprinting: boolean) => void;
  setNearbyVehicleId: (id: string | null) => void;
  updateVehicleInWorld: (id: string, pos: [number, number, number], rotY: number, damage?: number) => void;
  enterVehicle: (id: string) => void;
  exitVehicle: () => void;
  selectGarageVehicle: (type: VehicleType) => void;
  repairActiveVehicle: () => void;
  updateTelemetry: (partial: Partial<VehicleTelemetry>) => void;
  toggleHeadlights: () => void;
  toggleLeftIndicator: () => void;
  toggleRightIndicator: () => void;
  setTimeOfDay: (hour: number) => void;
  setAutoDayNight: (auto: boolean) => void;
  setWeather: (weather: WeatherType) => void;
  updateGraphics: (partial: Partial<GraphicsSettings>) => void;
  updateAudio: (partial: Partial<AudioSettings>) => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'main_menu',
  previousScreen: 'main_menu',
  gameStarted: false,
  gameFps: 60,

  playerMode: 'driving',
  activeVehicleId: 'veh-sedan-1',
  nearbyVehicleId: null,
  worldVehicles: INITIAL_WORLD_VEHICLES,

  playerPosition: [0, 0, 16],
  playerRotationY: 0,
  isWalkingMoving: false,
  isWalkingSprinting: false,

  telemetry: {
    speedKmh: 0,
    rpm: 850,
    gear: 'P',
    damage: 0,
    headlightsOn: false,
    leftIndicator: false,
    rightIndicator: false,
    handbrake: false,
    steeringWheelAngleDeg: 0,
    wheelSpin: 0,
    suspensionCompression: 0,
    collisionImpact: 0,
  },

  timeOfDay: 15.0,
  autoDayNight: false,
  weather: 'clear',

  graphics: {
    shadows: true,
    reflections: true,
    rainParticles: true,
    drawDistance: 'high',
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
  },

  audio: {
    masterVolume: 0.7,
    engineVolume: 0.65,
    environmentVolume: 0.5,
    muted: false,
  },

  setScreen: (screen) =>
    set((state) => ({
      previousScreen: state.screen,
      screen,
    })),

  startNewGame: (vehicleType = 'sedan') => {
    const target = INITIAL_WORLD_VEHICLES.find((v) => v.type === vehicleType) ?? INITIAL_WORLD_VEHICLES[0];
    set({
      gameStarted: true,
      screen: 'gameplay',
      playerMode: 'driving',
      activeVehicleId: target.id,
      worldVehicles: INITIAL_WORLD_VEHICLES.map((v) => ({ ...v })),
      playerPosition: [...target.position],
      playerRotationY: target.rotationY,
      telemetry: {
        speedKmh: 0,
        rpm: 850,
        gear: 'D',
        damage: 0,
        headlightsOn: false,
        leftIndicator: false,
        rightIndicator: false,
        handbrake: false,
        steeringWheelAngleDeg: 0,
        wheelSpin: 0,
        suspensionCompression: 0,
        collisionImpact: 0,
      },
    });
  },

  setGameFps: (gameFps) => set({ gameFps }),

  setPlayerPose: (playerPosition, playerRotationY, isWalkingMoving, isWalkingSprinting) =>
    set({ playerPosition, playerRotationY, isWalkingMoving, isWalkingSprinting }),

  setNearbyVehicleId: (nearbyVehicleId) => set({ nearbyVehicleId }),

  updateVehicleInWorld: (id, position, rotationY, damage) =>
    set((state) => ({
      worldVehicles: state.worldVehicles.map((v) =>
        v.id === id
          ? { ...v, position, rotationY, damage: damage !== undefined ? damage : v.damage }
          : v
      ),
    })),

  enterVehicle: (id) => {
    const veh = get().worldVehicles.find((v) => v.id === id);
    if (!veh) return;
    set((state) => ({
      playerMode: 'driving',
      activeVehicleId: id,
      nearbyVehicleId: null,
      playerPosition: [...veh.position],
      playerRotationY: veh.rotationY,
      telemetry: {
        ...state.telemetry,
        speedKmh: 0,
        gear: 'D',
        damage: veh.damage,
      },
    }));
  },

  exitVehicle: () => {
    const state = get();
    const veh = state.worldVehicles.find((v) => v.id === state.activeVehicleId);
    if (!veh) return;
    // Place player 2.4m to the left of the vehicle
    const exitX = veh.position[0] - Math.cos(veh.rotationY) * 2.4;
    const exitZ = veh.position[2] + Math.sin(veh.rotationY) * 2.4;
    set({
      playerMode: 'walking',
      playerPosition: [exitX, 0, exitZ],
      playerRotationY: veh.rotationY,
      telemetry: {
        ...state.telemetry,
        speedKmh: 0,
        gear: 'P',
        rpm: 0,
      },
    });
  },

  selectGarageVehicle: (type) => {
    const state = get();
    const target = state.worldVehicles.find((v) => v.type === type);
    if (!target) return;
    set({
      activeVehicleId: target.id,
      playerMode: 'driving',
      playerPosition: [...target.position],
      playerRotationY: target.rotationY,
      telemetry: {
        ...state.telemetry,
        speedKmh: 0,
        damage: target.damage,
        gear: 'D',
      },
    });
  },

  repairActiveVehicle: () =>
    set((state) => ({
      worldVehicles: state.worldVehicles.map((v) =>
        v.id === state.activeVehicleId ? { ...v, damage: 0 } : v
      ),
      telemetry: { ...state.telemetry, damage: 0 },
    })),

  updateTelemetry: (partial) =>
    set((state) => ({
      telemetry: { ...state.telemetry, ...partial },
    })),

  toggleHeadlights: () =>
    set((state) => ({
      telemetry: { ...state.telemetry, headlightsOn: !state.telemetry.headlightsOn },
    })),

  toggleLeftIndicator: () =>
    set((state) => ({
      telemetry: {
        ...state.telemetry,
        leftIndicator: !state.telemetry.leftIndicator,
        rightIndicator: false,
      },
    })),

  toggleRightIndicator: () =>
    set((state) => ({
      telemetry: {
        ...state.telemetry,
        rightIndicator: !state.telemetry.rightIndicator,
        leftIndicator: false,
      },
    })),

  setTimeOfDay: (timeOfDay) => set({ timeOfDay: ((timeOfDay % 24) + 24) % 24 }),
  setAutoDayNight: (autoDayNight) => set({ autoDayNight }),
  setWeather: (weather) => set({ weather }),

  updateGraphics: (partial) =>
    set((state) => ({ graphics: { ...state.graphics, ...partial } })),

  updateAudio: (partial) =>
    set((state) => ({ audio: { ...state.audio, ...partial } })),
}));
