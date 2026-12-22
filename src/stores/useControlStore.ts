import { create } from 'zustand';

export interface ControlState {
  // Normalized final control outputs (0..1 and -1..+1)
  acceleration: number; // 0..1
  braking: number; // 0..1
  steering: number; // -1..+1 (-1 left, +1 right)
  steeringAngleDeg: number;
  reverseMode: boolean;
  handbrake: boolean;
  emergencyStopActive: boolean;

  // Walking gesture/on-screen pad inputs (no keyboard required)
  walkForward: number; // -1..1
  walkTurn: number; // -1..1
  walkSprint: boolean;

  // Safety flags
  safetyWarning: string | null;
  handLostSafeTriggered: boolean;
  bookLostSafeTriggered: boolean;
  cameraDisconnectedSafeTriggered: boolean;

  // Actions
  setVehicleControls: (partial: Partial<Pick<
    ControlState,
    | 'acceleration'
    | 'braking'
    | 'steering'
    | 'steeringAngleDeg'
    | 'safetyWarning'
    | 'handLostSafeTriggered'
    | 'bookLostSafeTriggered'
    | 'cameraDisconnectedSafeTriggered'
  >>) => void;
  setReverseMode: (reverse: boolean) => void;
  setHandbrake: (engaged: boolean) => void;
  triggerEmergencyStop: () => void;
  releaseEmergencyStop: () => void;
  setWalkInput: (forward: number, turn: number, sprint?: boolean) => void;
  resetAllControls: () => void;
}

export const useControlStore = create<ControlState>((set) => ({
  acceleration: 0,
  braking: 0,
  steering: 0,
  steeringAngleDeg: 0,
  reverseMode: false,
  handbrake: false,
  emergencyStopActive: false,

  walkForward: 0,
  walkTurn: 0,
  walkSprint: false,

  safetyWarning: null,
  handLostSafeTriggered: false,
  bookLostSafeTriggered: false,
  cameraDisconnectedSafeTriggered: false,

  setVehicleControls: (partial) => set((state) => ({ ...state, ...partial })),
  setReverseMode: (reverseMode) => set({ reverseMode }),
  setHandbrake: (handbrake) => set({ handbrake }),
  triggerEmergencyStop: () =>
    set({
      emergencyStopActive: true,
      acceleration: 0,
      braking: 1,
      steering: 0,
      handbrake: true,
      safetyWarning: 'EMERGENCY STOP ACTIVATED',
    }),
  releaseEmergencyStop: () =>
    set({
      emergencyStopActive: false,
      braking: 0,
      handbrake: false,
      safetyWarning: null,
    }),
  setWalkInput: (walkForward, walkTurn, walkSprint = false) =>
    set({ walkForward, walkTurn, walkSprint }),
  resetAllControls: () =>
    set({
      acceleration: 0,
      braking: 0,
      steering: 0,
      steeringAngleDeg: 0,
      walkForward: 0,
      walkTurn: 0,
      walkSprint: false,
    }),
}));
