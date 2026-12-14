import {
  ParsedInput,
  EmotionalState,
  ModulationParams,
  MicroIdleOutput,
  JointTrajectory,
  SynthesizerOutput,
  MorphologyConfig,
  MORPHOLOGIES,
} from './types';
import { affectiveAnalyzer } from './AffectiveAnalyzer';

interface JointState {
  position: number;
  velocity: number;
  targetPosition: number;
}

export class MotionSynthesizer {
  private morphology: MorphologyConfig;
  private jointStates: Map<string, JointState> = new Map();
  private microIdlePhase = 0;
  private swayPhase = 0;
  private nextBlinkTime = 3;
  private blinkState: 'open' | 'closing' | 'closed' | 'opening' = 'open';
  private blinkProgress = 0;
  private microsaccadeTimer = 0;
  private microsaccadeTarget = { x: 0, y: 0 };
  private microsaccadeCurrent = { x: 0, y: 0 };
  private currentEmotionalState: EmotionalState = 'neutral';
  private valence = 0;
  private arousal = 0;
  private time = 0;
  private activeGestures: Array<{
    name: string;
    joints: string[];
    keyframes: Array<{ time: number; positions: number[] }>;
    startTime: number;
    weight: number;
    priority: number;
  }> = [];
  private gestureQueue: Array<{ name: string; weight: number; priority: number }> = [];
  private gazeTarget = { x: 0.5, y: 1.2, z: 2.0 };
  private currentGaze = { x: 0.5, y: 1.2, z: 2.0 };
  private saccadeStart: { x: number; y: number; z: number } | null = null;
  private saccadeTarget: { x: number; y: number; z: number } | null = null;
  private saccadeStartTime = 0;

  constructor(morphologyName: string = 'pepper') {
    this.morphology = MORPHOLOGIES[morphologyName] || MORPHOLOGIES.pepper;
    this.initJointStates();
  }

  setMorphology(name: string): void {
    this.morphology = MORPHOLOGIES[name] || MORPHOLOGIES.pepper;
    this.initJointStates();
  }

  private initJointStates(): void {
    this.jointStates.clear();
    for (const name of this.morphology.jointNames) {
      this.jointStates.set(name, { position: 0, velocity: 0, targetPosition: 0 });
    }
  }

  setEmotionalState(state: EmotionalState, valence: number, arousal: number): void {
    this.currentEmotionalState = state;
    this.valence = valence;
    this.arousal = arousal;
  }

  update(dt: number, parsedInput?: ParsedInput): SynthesizerOutput {
    this.time += dt;
    const modulation = affectiveAnalyzer.getModulationParams(this.currentEmotionalState);

    if (parsedInput) {
      this.processInput(parsedInput);
    }

    const microIdle = this.updateMicroIdle(dt, modulation);
    this.updateGestures(dt);
    this.updateGaze(dt);
    this.composeJointPositions(microIdle, modulation);

    const trajectory = this.createTrajectory(dt);

    return {
      trajectory,
      emotionalState: this.currentEmotionalState,
      valence: this.valence,
      arousal: this.arousal,
      gazeTarget: this.currentGaze,
      microIdleAmplitudes: [
        microIdle.breathing,
        microIdle.sway,
        microIdle.blinkPhase,
        microIdle.microsaccadeX,
        microIdle.microsaccadeY,
        0, 0, 0, 0, 0, 0, 0,
      ],
      activeGestures: this.activeGestures.map(g => g.name),
    };
  }

  private processInput(input: ParsedInput): void {
    this.valence = input.affective.valence;
    this.arousal = input.affective.arousal;
    this.currentEmotionalState = affectiveAnalyzer.mapToEmotionalState(input.affective);

    // Trigger gestures from linguistic features
    for (const token of input.linguistic.emphasisTokens) {
      if (token.length > 0) {
        this.queueGesture('beat', 1.0);
      }
    }

    if (input.prosody.hasPitchAccent) {
      this.queueGesture('beat', 1.2);
    }

    if (input.prosody.isQuestionInflection) {
      this.queueGesture('head_tilt', 1.0);
      this.queueGesture('brow_raise', 1.0);
    }

    // Deictic gestures for demonstratives
    const demonstratives = ['this', 'that', 'these', 'those', 'ceci', 'cela', 'ce', 'هذا', 'ذلك', 'هذه', 'تلك'];
    const words = input.text.toLowerCase().split(/\s+/);
    for (const word of words) {
      if (demonstratives.includes(word)) {
        this.queueGesture('deictic', 1.0);
      }
    }

    // Iconic gestures for shape/size
    const shapeWords = ['big', 'small', 'large', 'tiny', 'huge', 'wide', 'narrow', 'tall', 'short',
      'grand', 'petit', 'large', 'étroit', 'haut', 'bas',
      'كبير', 'صغير', 'واسع', 'ضيق', 'طويل', 'قصير'];
    for (const word of words) {
      if (shapeWords.includes(word)) {
        this.queueGesture('iconic', 1.0);
      }
    }
  }

  public queueGesture(name: string, weight: number): void {
    const priorities: Record<string, number> = {
      beat: 2,
      deictic: 2,
      iconic: 3,
      head_tilt: 1,
      brow_raise: 1,
    };
    this.gestureQueue.push({ name, weight, priority: priorities[name] || 1 });
  }

  private updateGestures(_dt: number): void {
    // Process queue
    for (const queued of this.gestureQueue) {
      const gesture = this.createGesture(queued.name, queued.weight, queued.priority);
      if (gesture) {
        this.activeGestures.push(gesture);
      }
    }
    this.gestureQueue = [];

    // Update active gestures
    this.activeGestures = this.activeGestures.filter(g => {
      const duration = g.keyframes[g.keyframes.length - 1].time;
      return (this.time - g.startTime) < duration;
    });
  }

  private createGesture(name: string, weight: number, priority: number): typeof this.activeGestures[0] | null {
    const keyframes = this.getGestureKeyframes(name);
    if (!keyframes) return null;

    return {
      name,
      joints: this.getGestureJoints(name),
      keyframes,
      startTime: this.time,
      weight,
      priority,
    };
  }

  private getGestureJoints(name: string): string[] {
    const jointMap: Record<string, string[]> = {
      beat: ['l_shoulder_pitch', 'l_elbow_yaw', 'l_wrist_yaw'],
      deictic: ['r_shoulder_pitch', 'r_shoulder_roll', 'r_elbow_yaw', 'r_wrist_yaw'],
      iconic: ['l_shoulder_pitch', 'l_elbow_yaw', 'r_shoulder_pitch', 'r_elbow_yaw'],
      head_tilt: ['head_pitch'],
      brow_raise: [],
    };
    return jointMap[name] || [];
  }

  private getGestureKeyframes(name: string): Array<{ time: number; positions: number[] }> | null {
    const keyframes: Record<string, Array<{ time: number; positions: number[] }>> = {
      beat: [
        { time: 0.0, positions: [0.0, 0.0, 0.0] },
        { time: 0.08, positions: [-0.3, 0.4, 0.2] },
        { time: 0.15, positions: [-0.5, 0.6, 0.3] },
        { time: 0.30, positions: [-0.2, 0.2, 0.1] },
        { time: 0.50, positions: [0.0, 0.0, 0.0] },
      ],
      deictic: [
        { time: 0.0, positions: [0.2, -0.1, 0.0, 0.0] },
        { time: 0.25, positions: [-0.8, 0.3, -1.2, 0.1] },
        { time: 0.80, positions: [-0.8, 0.3, -1.2, 0.1] },
        { time: 1.00, positions: [0.2, -0.1, 0.0, 0.0] },
      ],
      iconic: [
        { time: 0.0, positions: [0.0, 0.0, 0.0, 0.0] },
        { time: 0.5, positions: [-0.5, -0.8, -0.5, -0.8] },
        { time: 1.0, positions: [0.0, 0.0, 0.0, 0.0] },
      ],
      head_tilt: [
        { time: 0.0, positions: [0.0] },
        { time: 0.3, positions: [0.3] },
        { time: 0.8, positions: [0.3] },
        { time: 1.2, positions: [0.0] },
      ],
      brow_raise: [
        { time: 0.0, positions: [] },
        { time: 0.2, positions: [] },
        { time: 0.6, positions: [] },
        { time: 1.0, positions: [] },
      ],
    };
    return keyframes[name] || null;
  }

  private updateMicroIdle(dt: number, modulation: ModulationParams): MicroIdleOutput {
    // Breathing
    this.microIdlePhase += dt * 2 * Math.PI * 0.2 * modulation.oscillationFreq;
    const breathing = Math.sin(this.microIdlePhase) * 0.08 * modulation.amplitudeScale;

    // Postural sway
    this.swayPhase += dt * 2 * Math.PI * 0.06 * modulation.oscillationFreq;
    const sway = Math.sin(this.swayPhase) * 0.03 * modulation.amplitudeScale;

    // Blink
    this.nextBlinkTime -= dt;
    let blinkPhase = 0;
    let blinkActive = false;

    switch (this.blinkState) {
      case 'open':
        if (this.nextBlinkTime <= 0) {
          this.blinkState = 'closing';
          this.blinkProgress = 0;
          this.nextBlinkTime = 0.15; // closing duration
        }
        break;
      case 'closing':
        this.blinkProgress += dt / 0.15;
        blinkPhase = Math.min(1, this.blinkProgress);
        blinkActive = true;
        if (this.blinkProgress >= 1) {
          this.blinkState = 'closed';
          this.nextBlinkTime = 0.1; // closed duration
        }
        break;
      case 'closed':
        this.nextBlinkTime -= dt;
        blinkPhase = 1;
        blinkActive = true;
        if (this.nextBlinkTime <= 0) {
          this.blinkState = 'opening';
          this.nextBlinkTime = 0.15; // opening duration
        }
        break;
      case 'opening':
        this.blinkProgress -= dt / 0.15;
        blinkPhase = Math.max(0, this.blinkProgress);
        blinkActive = true;
        if (this.blinkProgress <= 0) {
          this.blinkState = 'open';
          this.nextBlinkTime = 3 + Math.random() * 4; // 3-7 seconds
        }
        break;
    }

    // Microsaccades
    this.microsaccadeTimer -= dt;
    if (this.microsaccadeTimer <= 0) {
      this.microsaccadeTimer = 0.5 + Math.random() * 1.5;
      this.microsaccadeTarget = {
        x: (Math.random() - 0.5) * 0.1,
        y: (Math.random() - 0.5) * 0.05,
      };
    }
    this.microsaccadeCurrent.x += (this.microsaccadeTarget.x - this.microsaccadeCurrent.x) * dt * 5;
    this.microsaccadeCurrent.y += (this.microsaccadeTarget.y - this.microsaccadeCurrent.y) * dt * 5;

    return {
      breathing,
      sway,
      blinkPhase,
      blinkActive,
      microsaccadeX: this.microsaccadeCurrent.x,
      microsaccadeY: this.microsaccadeCurrent.y,
    };
  }

  private updateGaze(dt: number): void {
    if (this.saccadeStart && this.saccadeTarget) {
      this.saccadeStartTime += dt;
      const dx = this.saccadeTarget.x - this.saccadeStart.x;
      const dy = this.saccadeTarget.y - this.saccadeStart.y;
      const dz = this.saccadeTarget.z - this.saccadeStart.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const duration = distance / (400 * Math.PI / 180); // 400 deg/s
      const t = Math.min(1, this.saccadeStartTime / duration);
      const smoothT = t * t * (3 - 2 * t); // minimum jerk
      
      this.currentGaze.x = this.saccadeStart.x + dx * smoothT;
      this.currentGaze.y = this.saccadeStart.y + dy * smoothT;
      this.currentGaze.z = this.saccadeStart.z + dz * smoothT;

      if (t >= 1) {
        this.saccadeStart = null;
        this.saccadeTarget = null;
      }
    } else {
      // Smooth pursuit
      const errorX = this.gazeTarget.x - this.currentGaze.x;
      const errorY = this.gazeTarget.y - this.currentGaze.y;
      const errorZ = this.gazeTarget.z - this.currentGaze.z;
      this.currentGaze.x += errorX * 0.85 * dt * 10;
      this.currentGaze.y += errorY * 0.85 * dt * 10;
      this.currentGaze.z += errorZ * 0.85 * dt * 10;

      // Occasional microsaccades during fixation
      if (Math.random() < 0.005) {
        this.saccadeStart = { ...this.currentGaze };
        this.saccadeTarget = {
          x: this.currentGaze.x + (Math.random() - 0.5) * 0.1,
          y: this.currentGaze.y + (Math.random() - 0.5) * 0.05,
          z: this.currentGaze.z,
        };
        this.saccadeStartTime = 0;
      }
    }
  }

  public setGazeTarget(target: { x: number; y: number; z: number }, isSaccade = false): void {
    if (isSaccade) {
      this.saccadeStart = { ...this.currentGaze };
      this.saccadeTarget = { ...target };
      this.saccadeStartTime = 0;
    } else {
      this.gazeTarget = { ...target };
    }
  }

  private composeJointPositions(microIdle: MicroIdleOutput, modulation: ModulationParams): void {
    const SIM_DT = 1/60;
    // Reset to targets with damping
    for (const [_name, state] of this.jointStates) {
      const error = state.targetPosition - state.position;
      state.velocity += error * 30 * SIM_DT - state.velocity * 10 * SIM_DT; // critically damped
      state.position += state.velocity * SIM_DT;
    }

    // Apply micro-idle to relevant joints
    for (const [name, state] of this.jointStates) {
      const lower = name.toLowerCase();
      let microOffset = 0;

      if (this.morphology.idleGroups.breathing.includes(name)) {
        microOffset += microIdle.breathing * (lower.includes('shoulder') ? 0.3 : 1.0);
      }
      if (this.morphology.idleGroups.sway.includes(name)) {
        microOffset += microIdle.sway;
      }
      if (this.morphology.idleGroups.microsaccade.includes(name)) {
        if (lower.includes('yaw')) microOffset += microIdle.microsaccadeX;
        if (lower.includes('pitch')) microOffset += microIdle.microsaccadeY * 0.5;
      }

      state.targetPosition += microOffset;
    }

    // Apply gesture contributions
    for (const gesture of this.activeGestures) {
      const duration = gesture.keyframes[gesture.keyframes.length - 1].time;
      const elapsed = this.time - gesture.startTime;
      const t = Math.min(1, elapsed / duration);
      
      const positions = this.interpolateKeyframes(gesture.keyframes, t);
      
      for (let i = 0; i < gesture.joints.length && i < positions.length; i++) {
        const jointName = gesture.joints[i];
        const state = this.jointStates.get(jointName);
        if (state) {
          const contribution = positions[i] * gesture.weight * modulation.amplitudeScale;
          state.targetPosition += contribution;
        }
      }
    }

    // Apply gaze to head joints
    const headYaw = this.jointStates.get('head_yaw');
    const headPitch = this.jointStates.get('head_pitch');
    if (headYaw) headYaw.targetPosition = this.currentGaze.x;
    if (headPitch) headPitch.targetPosition = this.currentGaze.y;

    // Clamp to limits
    for (const [name, state] of this.jointStates) {
      const limits = this.morphology.jointLimits[name];
      if (limits) {
        state.targetPosition = Math.max(limits[0], Math.min(limits[1], state.targetPosition));
        state.position = Math.max(limits[0], Math.min(limits[1], state.position));
      }
    }
  }

  private interpolateKeyframes(keyframes: Array<{ time: number; positions: number[] }>, t: number): number[] {
    if (keyframes.length === 0) return [];
    if (keyframes.length === 1) return keyframes[0].positions;

    for (let i = 0; i < keyframes.length - 1; i++) {
      const k0 = keyframes[i];
      const k1 = keyframes[i + 1];
      if (t >= k0.time && t <= k1.time) {
        const localT = (t - k0.time) / (k1.time - k0.time);
        const smoothT = localT * localT * (3 - 2 * localT);
        return k0.positions.map((pos, idx) => pos + (k1.positions[idx] - pos) * smoothT);
      }
    }
    return keyframes[keyframes.length - 1].positions;
  }

  private createTrajectory(dt: number): JointTrajectory {
    const jointNames = this.morphology.jointNames;
    const positions = jointNames.map(name => this.jointStates.get(name)?.position || 0);
    const velocities = jointNames.map(name => this.jointStates.get(name)?.velocity || 0);

    return {
      jointNames,
      points: [{
        timeFromStart: dt,
        positions,
        velocities,
        accelerations: jointNames.map(() => 0),
      }],
      duration: dt,
    };
  }

  // Export current state for ROS 2 JSON
  toROS2JointTrajectory(): string {
    const trajectory = this.createTrajectory(0.01);
    return JSON.stringify({
      header: {
        stamp: { sec: Math.floor(Date.now() / 1000), nanosec: (Date.now() % 1000) * 1e6 },
        frame_id: 'base_link',
      },
      joint_names: trajectory.jointNames,
      points: trajectory.points.map(p => ({
        positions: p.positions,
        velocities: p.velocities,
        accelerations: p.accelerations,
        time_from_start: { sec: 0, nanosec: Math.floor(p.timeFromStart * 1e9) },
      })),
    }, null, 2);
  }

  getJointPositions(): number[] {
    return this.morphology.jointNames.map(name => this.jointStates.get(name)?.position || 0);
  }

  getJointVelocities(): number[] {
    return this.morphology.jointNames.map(name => this.jointStates.get(name)?.velocity || 0);
  }

  getJointNames(): string[] {
    return this.morphology.jointNames;
  }

  getMorphology(): MorphologyConfig {
    return this.morphology;
  }
}