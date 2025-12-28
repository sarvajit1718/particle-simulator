export enum SimulationMode {
  FLUID = 'FLUID',
  SOLID = 'SOLID',
  PARTICLE = 'PARTICLE',
}

export enum GestureType {
  NONE = 'NONE',
  OPEN_PALM = 'OPEN_PALM', // Attract
  CLOSED_FIST = 'CLOSED_FIST', // Repel
  PINCH = 'PINCH', // Drag
  PEACE = 'PEACE', // Switch Mode
  WAVE = 'WAVE', // Force Wave
  TWO_HAND_PINCH = 'TWO_HAND_PINCH', // Zoom
}

export interface ParticleConfig {
  count: number;
  gravity: number;
  forceStrength: number;
  color: string;
  speed: number;
  mode: SimulationMode;
}

export interface HandData {
  x: number; // 0-1 relative to canvas
  y: number; // 0-1 relative to canvas
  gesture: GestureType;
  isPresent: boolean;
}

export interface SimulationStats {
  fps: number;
  particleCount: number;
  activeGesture: GestureType;
}