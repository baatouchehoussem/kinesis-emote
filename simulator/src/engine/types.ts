export type EmotionalState = 
  | 'neutral' 
  | 'joy' 
  | 'curiosity' 
  | 'emphasis' 
  | 'calm' 
  | 'thinking' 
  | 'alert';

export type IntentLabel = 
  | 'statement' 
  | 'question' 
  | 'exclamation' 
  | 'greeting' 
  | 'farewell' 
  | 'hesitation' 
  | 'backchannel' 
  | 'command';

export type Language = 'en' | 'fr' | 'ar';

export interface AffectiveVector {
  valence: number;     // [-1, 1]
  arousal: number;     // [0, 1]
  dominance: number;   // [0, 1]
}

export interface ProsodyFeatures {
  speechRate: number;      // words per second
  pitchMean: number;       // Hz
  pitchStd: number;        // Hz
  pitchRange: number;      // Hz
  energyMean: number;      // dB
  energyStd: number;       // dB
  pauseCount: number;
  pauseDuration: number;   // ms
  hasPitchAccent: boolean;
  isQuestionInflection: boolean;
  emphasisPositions: number[];  // word indices
}

export interface LinguisticFeatures {
  emphasisTokens: string[];
  rhetoricalMarkers: string[];
  syllableCount: number;
  wordCount: number;
  clauseCount: number;
  avgWordLength: number;
}

export interface ParsedInput {
  text: string;
  language: Language;
  affective: AffectiveVector;
  intent: IntentLabel;
  prosody: ProsodyFeatures;
  linguistic: LinguisticFeatures;
  timestamp: number;
}

export interface ModulationParams {
  velocityScale: number;
  amplitudeScale: number;
  attackTime: number;
  decayTime: number;
  oscillationFreq: number;
}

export interface MicroIdleOutput {
  breathing: number;
  sway: number;
  blinkPhase: number;
  blinkActive: boolean;
  microsaccadeX: number;
  microsaccadeY: number;
}

export interface GestureContribution {
  joints: string[];
  positions: number[];
  weight: number;
  priority: number;
}

export interface JointTrajectoryPoint {
  timeFromStart: number;
  positions: number[];
  velocities: number[];
  accelerations: number[];
}

export interface JointTrajectory {
  jointNames: string[];
  points: JointTrajectoryPoint[];
  duration: number;
}

export interface SynthesizerOutput {
  trajectory: JointTrajectory;
  emotionalState: EmotionalState;
  valence: number;
  arousal: number;
  gazeTarget: { x: number; y: number; z: number };
  microIdleAmplitudes: number[];
  activeGestures: string[];
}

export interface TelemetryFrame {
  timestamp: number;
  frameId: number;
  jointPositions: number[];
  jointVelocities: number[];
  gazeTarget: { x: number; y: number; z: number; confidence: number };
  emotionalState: EmotionalState;
  valence: number;
  arousal: number;
  microIdle: {
    breathing: number;
    sway: number;
    blinkPhase: number;
  };
}

export interface MorphologyConfig {
  name: string;
  jointNames: string[];
  jointLimits: Record<string, [number, number]>;
  idleGroups: {
    breathing: string[];
    sway: string[];
    blink: string[];
    microsaccade: string[];
  };
  hasFace: boolean;
  hasLegs: boolean;
  hasTorso: boolean;
}

export const MORPHOLOGIES: Record<string, MorphologyConfig> = {
  pepper: {
    name: 'Pepper (25-DOF)',
    jointNames: [
      'head_yaw', 'head_pitch',
      'l_shoulder_pitch', 'l_shoulder_roll', 'l_elbow_yaw', 'l_elbow_roll', 'l_wrist_yaw',
      'r_shoulder_pitch', 'r_shoulder_roll', 'r_elbow_yaw', 'r_elbow_roll', 'r_wrist_yaw',
      'hip_roll', 'hip_pitch', 'knee_pitch'
    ],
    jointLimits: {
      head_yaw: [-2.085, 2.085],
      head_pitch: [-0.672, 0.514],
      l_shoulder_pitch: [-2.085, 2.085],
      l_shoulder_roll: [-0.314, 1.326],
      l_elbow_yaw: [-2.085, 2.085],
      l_elbow_roll: [-1.544, -0.034],
      l_wrist_yaw: [-1.823, 1.823],
      r_shoulder_pitch: [-2.085, 2.085],
      r_shoulder_roll: [-1.326, 0.314],
      r_elbow_yaw: [-2.085, 2.085],
      r_elbow_roll: [0.034, 1.544],
      r_wrist_yaw: [-1.823, 1.823],
      hip_roll: [-0.349, 0.349],
      hip_pitch: [-1.047, 0.523],
      knee_pitch: [-0.087, 2.181],
    },
    idleGroups: {
      breathing: ['head_pitch', 'l_shoulder_pitch', 'r_shoulder_pitch'],
      sway: ['hip_roll', 'hip_pitch'],
      blink: [],
      microsaccade: ['head_yaw', 'head_pitch'],
    },
    hasFace: false,
    hasLegs: false,
    hasTorso: false,
  },
  unitree_h1: {
    name: 'Unitree H1 (27-DOF)',
    jointNames: [
      'head_yaw', 'head_pitch',
      'left_shoulder_pitch', 'left_shoulder_roll', 'left_shoulder_yaw', 'left_elbow', 'left_wrist_roll', 'left_wrist_pitch', 'left_wrist_yaw',
      'right_shoulder_pitch', 'right_shoulder_roll', 'right_shoulder_yaw', 'right_elbow', 'right_wrist_roll', 'right_wrist_pitch', 'right_wrist_yaw',
      'waist_yaw', 'waist_roll', 'waist_pitch',
      'left_hip_yaw', 'left_hip_roll', 'left_hip_pitch', 'left_knee', 'left_ankle_pitch', 'left_ankle_roll',
      'right_hip_yaw', 'right_hip_roll', 'right_hip_pitch', 'right_knee', 'right_ankle_pitch', 'right_ankle_roll',
    ],
    jointLimits: {
      head_yaw: [-2.5, 2.5],
      head_pitch: [-0.8, 0.8],
      left_shoulder_pitch: [-2.5, 2.5],
      left_shoulder_roll: [-1.5, 1.5],
      left_shoulder_yaw: [-2.5, 2.5],
      left_elbow: [-0.5, 2.5],
      left_wrist_roll: [-2.5, 2.5],
      left_wrist_pitch: [-1.5, 1.5],
      left_wrist_yaw: [-2.5, 2.5],
      right_shoulder_pitch: [-2.5, 2.5],
      right_shoulder_roll: [-1.5, 1.5],
      right_shoulder_yaw: [-2.5, 2.5],
      right_elbow: [-0.5, 2.5],
      right_wrist_roll: [-2.5, 2.5],
      right_wrist_pitch: [-1.5, 1.5],
      right_wrist_yaw: [-2.5, 2.5],
      waist_yaw: [-2.5, 2.5],
      waist_roll: [-0.5, 0.5],
      waist_pitch: [-1.0, 1.0],
      left_hip_yaw: [-1.0, 1.0],
      left_hip_roll: [-0.5, 0.5],
      left_hip_pitch: [-2.0, 1.0],
      left_knee: [-0.1, 2.5],
      left_ankle_pitch: [-0.5, 0.5],
      left_ankle_roll: [-0.5, 0.5],
      right_hip_yaw: [-1.0, 1.0],
      right_hip_roll: [-0.5, 0.5],
      right_hip_pitch: [-2.0, 1.0],
      right_knee: [-0.1, 2.5],
      right_ankle_pitch: [-0.5, 0.5],
      right_ankle_roll: [-0.5, 0.5],
    },
    idleGroups: {
      breathing: ['waist_pitch', 'left_shoulder_pitch', 'right_shoulder_pitch', 'head_pitch'],
      sway: ['left_ankle_pitch', 'right_ankle_pitch', 'left_hip_pitch', 'right_hip_pitch'],
      blink: [],
      microsaccade: ['head_yaw', 'head_pitch'],
    },
    hasFace: false,
    hasLegs: true,
    hasTorso: true,
  },
};