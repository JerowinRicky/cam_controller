export type AppScreen =
  | 'main_menu'
  | 'gameplay'
  | 'garage'
  | 'settings'
  | 'studio'
  | 'book_calibration'
  | 'hand_calibration';

export type PlayerMode = 'driving' | 'walking';

export type VehicleType = 'sedan' | 'sports' | 'suv';

export type WeatherType = 'clear' | 'rain' | 'fog';

export type GearType = 'P' | 'R' | 'N' | 'D';

export interface VehicleSpec {
  id: VehicleType;
  name: string;
  description: string;
  color: string;
  maxSpeedKmh: number;
  accelerationForce: number;
  brakingForce: number;
  steeringSpeed: number;
  maxSteerAngle: number;
  suspensionStiffness: number;
  mass: number;
}

export interface WorldVehicle {
  id: string;
  type: VehicleType;
  name: string;
  color: string;
  position: [number, number, number];
  rotationY: number;
  damage: number; // 0..100
}

export interface VehicleTelemetry {
  speedKmh: number;
  rpm: number;
  gear: GearType;
  damage: number; // 0..100
  headlightsOn: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  handbrake: boolean;
  steeringWheelAngleDeg: number;
  wheelSpin: number;
  suspensionCompression: number;
  collisionImpact: number;
}

export interface GraphicsSettings {
  shadows: boolean;
  reflections: boolean;
  rainParticles: boolean;
  drawDistance: 'medium' | 'high' | 'ultra';
  pixelRatio: number;
}

export interface AudioSettings {
  masterVolume: number;
  engineVolume: number;
  environmentVolume: number;
  muted: boolean;
}
