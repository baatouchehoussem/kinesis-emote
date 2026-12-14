//! Procedural Kinematics Synthesizer
//!
//! Generates joint trajectories from affective state, including micro-idle motion,
//! gesture lexicon, and gaze coordination.

use serde::{Serialize, Deserialize};
use nalgebra::{Vector3, Rotation3, UnitQuaternion};
use std::collections::HashMap;
use crate::parser::{AffectiveVector, IntentLabel, ParsedInput};
use crate::morphology::{RobotMorphology, JointLimits};

/// Discrete emotional states for high-level control
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum EmotionalState {
    Neutral,
    Joy,
    Curiosity,
    Emphasis,
    Calm,
    Thinking,
    Alert,
}

impl Default for EmotionalState {
    fn default() -> Self { Self::Neutral }
}

impl EmotionalState {
    /// Get base modulation parameters for this state
    pub fn modulation_params(&self) -> ModulationParams {
        match self {
            EmotionalState::Joy => ModulationParams {
                velocity_scale: 1.3,
                amplitude_scale: 1.4,
                attack_time: 0.15,
                decay_time: 0.4,
                oscillation_freq: 1.2,
            },
            EmotionalState::Curiosity => ModulationParams {
                velocity_scale: 1.1,
                amplitude_scale: 1.1,
                attack_time: 0.25,
                decay_time: 0.5,
                oscillation_freq: 1.0,
            },
            EmotionalState::Emphasis => ModulationParams {
                velocity_scale: 1.8,
                amplitude_scale: 1.6,
                attack_time: 0.05,
                decay_time: 0.2,
                oscillation_freq: 0.8,
            },
            EmotionalState::Calm => ModulationParams {
                velocity_scale: 0.7,
                amplitude_scale: 0.6,
                attack_time: 0.5,
                decay_time: 1.0,
                oscillation_freq: 0.6,
            },
            EmotionalState::Thinking => ModulationParams {
                velocity_scale: 0.5,
                amplitude_scale: 0.3,
                attack_time: 0.8,
                decay_time: 1.5,
                oscillation_freq: 0.3,
            },
            EmotionalState::Alert => ModulationParams {
                velocity_scale: 1.5,
                amplitude_scale: 1.2,
                attack_time: 0.1,
                decay_time: 0.3,
                oscillation_freq: 1.5,
            },
            EmotionalState::Neutral => ModulationParams {
                velocity_scale: 1.0,
                amplitude_scale: 1.0,
                attack_time: 0.3,
                decay_time: 0.5,
                oscillation_freq: 1.0,
            },
        }
    }

    /// Map from valence/arousal to discrete state
    pub fn from_valence_arousal(valence: f32, arousal: f32) -> Self {
        match (valence, arousal) {
            (v, a) if a > 0.6 && v > 0.3 => EmotionalState::Joy,
            (v, a) if a > 0.5 && v < -0.1 => EmotionalState::Alert,
            (v, a) if a > 0.4 && v.abs() < 0.3 => EmotionalState::Emphasis,
            (v, a) if a < 0.3 && v > -0.1 => EmotionalState::Calm,
            (v, a) if a < 0.3 && v < -0.1 => EmotionalState::Thinking,
            (v, a) if a > 0.3 && v > 0.1 => EmotionalState::Curiosity,
            _ => EmotionalState::Neutral,
        }
    }
}

/// Modulation parameters for emotional state
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct ModulationParams {
    pub velocity_scale: f32,
    pub amplitude_scale: f32,
    pub attack_time: f32,
    pub decay_time: f32,
    pub oscillation_freq: f32,
}

/// Micro-idle motion parameters
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MicroIdleParams {
    pub breathing_freq_hz: f32,
    pub breathing_amplitude_rad: f32,
    pub sway_freq_hz: f32,
    pub sway_amplitude_rad: f32,
    pub blink_interval_s: f32,
    pub blink_duration_ms: f32,
    pub microsaccade_rate_hz: f32,
    pub microsaccade_amplitude_deg: f32,
}

impl Default for MicroIdleParams {
    fn default() -> Self {
        Self {
            breathing_freq_hz: 0.20,
            breathing_amplitude_rad: 0.08,
            sway_freq_hz: 0.06,
            sway_amplitude_rad: 0.03,
            blink_interval_s: 4.0,
            blink_duration_ms: 180.0,
            microsaccade_rate_hz: 2.0,
            microsaccade_amplitude_deg: 1.0,
        }
    }
}

/// Gesture definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Gesture {
    pub name: String,
    pub joints: Vec<String>,
    pub keyframes: Vec<GestureKeyframe>,
    pub priority: u8,
    pub trigger: GestureTrigger,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GestureKeyframe {
    pub time: f32,
    pub positions: Vec<f32>,
    pub velocities: Option<Vec<f32>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum GestureTrigger {
    EmphasisToken,
    PitchAccent,
    DemonstrativePronoun,
    SpatialReference,
    ShapeDescriptor,
    SizeComparison,
    ValenceArousalPeak,
    EmotionalKeyword,
}

/// Blending mode for concurrent gestures
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum BlendMode {
    Additive,
    Override,
    Weighted,
}

/// Synthesizer configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SynthesizerConfig {
    pub micro_idle_enabled: bool,
    pub gesture_blending: BlendMode,
    pub gaze_model: String,
    pub priority_blending: bool,
    pub crossfade_duration_ms: f32,
    pub micro_idle: MicroIdleParams,
}

impl Default for SynthesizerConfig {
    fn default() -> Self {
        Self {
            micro_idle_enabled: true,
            gesture_blending: BlendMode::Additive,
            gaze_model: "mutual_gaze_hri".to_string(),
            priority_blending: true,
            crossfade_duration_ms: 150.0,
            micro_idle: MicroIdleParams::default(),
        }
    }
}

/// Output joint trajectory
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JointTrajectory {
    pub joint_names: Vec<String>,
    pub points: Vec<TrajectoryPoint>,
    pub duration: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrajectoryPoint {
    pub time_from_start: f32,
    pub positions: Vec<f32>,
    pub velocities: Vec<f32>,
    pub accelerations: Vec<f32>,
}

/// Complete synthesizer output
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SynthesizerOutput {
    pub trajectory: JointTrajectory,
    pub emotional_state: EmotionalState,
    pub valence: f32,
    pub arousal: f32,
    pub gaze_target: Vector3<f32>,
    pub micro_idle_amplitudes: [f32; 12],
    pub active_gestures: Vec<String>,
}

/// Micro-idle motion layer (continuous background motion)
pub struct MicroIdleLayer {
    config: MicroIdleParams,
    phase_breathing: f32,
    phase_sway: f32,
    next_blink_time: f32,
    blink_state: BlinkState,
    microsaccade_timer: f32,
    microsaccade_target: Vector3<f32>,
    microsaccade_current: Vector3<f32>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum BlinkState {
    Open,
    Closing,
    Closed,
    Opening,
}

impl MicroIdleLayer {
    pub fn new(config: MicroIdleParams) -> Self {
        Self {
            config,
            phase_breathing: 0.0,
            phase_sway: 0.0,
            next_blink_time: 3.0,
            blink_state: BlinkState::Open,
            microsaccade_timer: 0.0,
            microsaccade_target: Vector3::zeros(),
            microsaccade_current: Vector3::zeros(),
        }
    }

    pub fn update(&mut self, dt: f32, modulation: &ModulationParams) -> MicroIdleOutput {
        // Breathing
        self.phase_breathing += dt * 2.0 * std::f32::consts::PI * self.config.breathing_freq_hz * modulation.oscillation_freq;
        let breathing = (self.phase_breathing.sin() * self.config.breathing_amplitude_rad * modulation.amplitude_scale) as f32;

        // Postural sway
        self.phase_sway += dt * 2.0 * std::f32::consts::PI * self.config.sway_freq_hz * modulation.oscillation_freq;
        let sway = (self.phase_sway.sin() * self.config.sway_amplitude_rad * modulation.amplitude_scale) as f32;

        // Blink
        self.next_blink_time -= dt;
        let (blink_phase, blink_active) = match self.blink_state {
            BlinkState::Open => {
                if self.next_blink_time <= 0.0 {
                    self.blink_state = BlinkState::Closing;
                    self.next_blink_time = self.config.blink_duration_ms / 1000.0;
                    (0.0, true)
                } else {
                    (0.0, false)
                }
            }
            BlinkState::Closing => {
                self.next_blink_time -= dt;
                let phase = 1.0 - (self.next_blink_time / (self.config.blink_duration_ms / 1000.0));
                if self.next_blink_time <= 0.0 {
                    self.blink_state = BlinkState::Closed;
                    self.next_blink_time = self.config.blink_duration_ms / 1000.0;
                }
                (phase, true)
            }
            BlinkState::Closed => {
                self.next_blink_time -= dt;
                if self.next_blink_time <= 0.0 {
                    self.blink_state = BlinkState::Opening;
                    self.next_blink_time = self.config.blink_duration_ms / 1000.0;
                }
                (1.0, true)
            }
            BlinkState::Opening => {
                self.next_blink_time -= dt;
                let phase = 1.0 - (self.next_blink_time / (self.config.blink_duration_ms / 1000.0));
                if self.next_blink_time <= 0.0 {
                    self.blink_state = BlinkState::Open;
                    self.next_blink_time = self.config.blink_interval_s + fastrand::f32() * 4.0;
                }
                (phase, true)
            }
        };

        // Microsaccades
        self.microsaccade_timer -= dt;
        if self.microsaccade_timer <= 0.0 {
            self.microsaccade_timer = 1.0 / self.config.microsaccade_rate_hz;
            self.microsaccade_target = Vector3::new(
                (fastrand::f32() - 0.5) * self.config.microsaccade_amplitude_deg * std::f32::consts::PI / 180.0,
                (fastrand::f32() - 0.5) * self.config.microsaccade_amplitude_deg * std::f32::consts::PI / 180.0,
                0.0,
            );
        }
        self.microsaccade_current = self.microsaccade_current.lerp(&self.microsaccade_target, dt * 5.0);

        MicroIdleOutput {
            breathing,
            sway,
            blink_phase,
            blink_active,
            microsaccade: self.microsaccade_current,
        }
    }

    pub fn reset(&mut self) {
        self.phase_breathing = 0.0;
        self.phase_sway = 0.0;
        self.next_blink_time = 3.0;
        self.blink_state = BlinkState::Open;
    }
}

#[derive(Debug, Clone, Copy)]
pub struct MicroIdleOutput {
    pub breathing: f32,
    pub sway: f32,
    pub blink_phase: f32,
    pub blink_active: bool,
    pub microsaccade: Vector3<f32>,
}

/// Gesture lexicon with procedural generation
pub struct GestureLexicon {
    gestures: HashMap<String, Gesture>,
    active_gestures: Vec<ActiveGesture>,
}

#[derive(Debug, Clone)]
struct ActiveGesture {
    gesture: Gesture,
    start_time: f32,
    progress: f32,
    weight: f32,
}

impl GestureLexicon {
    pub fn new() -> Self {
        let mut gestures = HashMap::new();
        Self::register_default_gestures(&mut gestures);
        Self { gestures, active_gestures: Vec::new() }
    }

    fn register_default_gestures(map: &mut HashMap<String, Gesture>) {
        // Beat gesture
        map.insert("beat".to_string(), Gesture {
            name: "beat".to_string(),
            joints: vec!["l_shoulder_pitch".to_string(), "l_elbow_pitch".to_string(), "l_wrist_yaw".to_string()],
            keyframes: vec![
                GestureKeyframe { time: 0.0, positions: vec![0.0, 0.0, 0.0], velocities: None },
                GestureKeyframe { time: 0.08, positions: vec![-0.3, 0.4, 0.2], velocities: None },
                GestureKeyframe { time: 0.15, positions: vec![-0.5, 0.6, 0.3], velocities: None },
                GestureKeyframe { time: 0.30, positions: vec![-0.2, 0.2, 0.1], velocities: None },
                GestureKeyframe { time: 0.50, positions: vec![0.0, 0.0, 0.0], velocities: None },
            ],
            priority: 2,
            trigger: GestureTrigger::EmphasisToken,
        });

        // Deictic point
        map.insert("deictic".to_string(), Gesture {
            name: "deictic".to_string(),
            joints: vec!["r_shoulder_pitch".to_string(), "r_shoulder_roll".to_string(), "r_elbow_pitch".to_string(), "r_wrist_yaw".to_string()],
            keyframes: vec![
                GestureKeyframe { time: 0.0, positions: vec![0.2, -0.1, 0.0, 0.0], velocities: None },
                GestureKeyframe { time: 0.25, positions: vec![-0.8, 0.3, -1.2, 0.1], velocities: None },
                GestureKeyframe { time: 1.0, positions: vec![0.2, -0.1, 0.0, 0.0], velocities: None },
            ],
            priority: 2,
            trigger: GestureTrigger::DemonstrativePronoun,
        });

        // Iconic shape
        map.insert("iconic".to_string(), Gesture {
            name: "iconic".to_string(),
            joints: vec!["l_shoulder_pitch".to_string(), "l_elbow_pitch".to_string(), "r_shoulder_pitch".to_string(), "r_elbow_pitch".to_string()],
            keyframes: vec![
                GestureKeyframe { time: 0.0, positions: vec![0.0, 0.0, 0.0, 0.0], velocities: None },
                GestureKeyframe { time: 0.5, positions: vec![-0.5, -0.8, -0.5, -0.8], velocities: None },
                GestureKeyframe { time: 1.0, positions: vec![0.0, 0.0, 0.0, 0.0], velocities: None },
            ],
            priority: 3,
            trigger: GestureTrigger::ShapeDescriptor,
        });
    }

    pub fn trigger(&mut self, trigger: GestureTrigger, weight: f32, current_time: f32) {
        for gesture in self.gestures.values() {
            if std::mem::discriminant(&gesture.trigger) == std::mem::discriminant(&trigger) {
                self.active_gestures.push(ActiveGesture {
                    gesture: gesture.clone(),
                    start_time: current_time,
                    progress: 0.0,
                    weight,
                });
            }
        }
    }

    pub fn update(&mut self, dt: f32, current_time: f32) -> Vec<GestureContribution> {
        self.active_gestures.retain_mut(|g| {
            g.progress += dt;
            let duration = g.gesture.keyframes.last().map(|k| k.time).unwrap_or(1.0);
            g.progress < duration
        });

        self.active_gestures.iter().map(|g| {
            let duration = g.gesture.keyframes.last().map(|k| k.time).unwrap_or(1.0);
            let t = (g.progress / duration).clamp(0.0, 1.0);
            let positions = self.interpolate_keyframes(&g.gesture.keyframes, t);
            GestureContribution {
                joints: g.gesture.joints.clone(),
                positions,
                weight: g.weight,
                priority: g.gesture.priority,
            }
        }).collect()
    }

    fn interpolate_keyframes(&self, keyframes: &[GestureKeyframe], t: f32) -> Vec<f32> {
        if keyframes.is_empty() { return Vec::new(); }
        if keyframes.len() == 1 { return keyframes[0].positions.clone(); }

        for i in 0..keyframes.len()-1 {
            let k0 = &keyframes[i];
            let k1 = &keyframes[i+1];
            if t >= k0.time && t <= k1.time {
                let local_t = if k1.time > k0.time { (t - k0.time) / (k1.time - k0.time) } else { 0.0 };
                return k0.positions.iter().zip(&k1.positions)
                    .map(|(a, b)| a + (b - a) * local_t)
                    .collect();
            }
        }
        keyframes.last().unwrap().positions.clone()
    }
}

#[derive(Debug, Clone)]
pub struct GestureContribution {
    pub joints: Vec<String>,
    pub positions: Vec<f32>,
    pub weight: f32,
    pub priority: u8,
}

/// Gaze coordination
pub struct GazeCoordinator {
    mutual_gaze_ratio: f32,
    saccade_velocity: f32,
    fixation_duration: f32,
    smooth_pursuit_gain: f32,
    current_target: Vector3<f32>,
    current_gaze: Vector3<f32>,
    saccade_start: Option<Vector3<f32>>,
    saccade_target: Option<Vector3<f32>>,
    saccade_start_time: f32,
}

impl GazeCoordinator {
    pub fn new() -> Self {
        Self {
            mutual_gaze_ratio: 0.5,
            saccade_velocity: 400.0, // deg/s
            fixation_duration: 1.0,
            smooth_pursuit_gain: 0.85,
            current_target: Vector3::new(0.5, 1.2, 2.0),
            current_gaze: Vector3::new(0.5, 1.2, 2.0),
            saccade_start: None,
            saccade_target: None,
            saccade_start_time: 0.0,
        }
    }

    pub fn set_target(&mut self, target: Vector3<f32>, is_saccade: bool) {
        if is_saccade {
            self.saccade_start = Some(self.current_gaze);
            self.saccade_target = Some(target);
            self.saccade_start_time = 0.0;
        } else {
            self.current_target = target;
        }
    }

    pub fn update(&mut self, dt: f32, looking_at_interlocutor: bool) -> Vector3<f32> {
        if let (Some(start), Some(target)) = (self.saccade_start, self.saccade_target) {
            self.saccade_start_time += dt;
            let distance = (target - start).norm();
            let duration = distance / (self.saccade_velocity * std::f32::consts::PI / 180.0);
            let t = (self.saccade_start_time / duration).min(1.0);
            // Minimum jerk trajectory
            let smooth_t = t * t * (3.0 - 2.0 * t);
            self.current_gaze = start + (target - start) * smooth_t;

            if t >= 1.0 {
                self.saccade_start = None;
                self.saccade_target = None;
                self.current_target = target;
            }
        } else {
            // Smooth pursuit
            let error = self.current_target - self.current_gaze;
            self.current_gaze += error * self.smooth_pursuit_gain * dt * 10.0;
        }

        // Occasional microsaccades during fixation
        if looking_at_interlocutor && fastrand::f32() < 0.01 {
            self.current_gaze += Vector3::new(
                (fastrand::f32() - 0.5) * 0.01,
                (fastrand::f32() - 0.5) * 0.01,
                0.0,
            );
        }

        self.current_gaze
    }
}

/// Main kinematics synthesizer
pub struct KinematicsSynthesizer {
    config: SynthesizerConfig,
    morphology: RobotMorphology,
    micro_idle: MicroIdleLayer,
    gesture_lexicon: GestureLexicon,
    gaze_coordinator: GazeCoordinator,
    current_state: EmotionalState,
    valence: f32,
    arousal: f32,
    time: f32,
}

impl KinematicsSynthesizer {
    pub fn new(config: SynthesizerConfig, morphology: RobotMorphology) -> Self {
        let micro_idle = MicroIdleLayer::new(config.micro_idle.clone());
        Self {
            config,
            morphology,
            micro_idle,
            gesture_lexicon: GestureLexicon::new(),
            gaze_coordinator: GazeCoordinator::new(),
            current_state: EmotionalState::Neutral,
            valence: 0.0,
            arousal: 0.2,
            time: 0.0,
        }
    }

    pub fn set_morphology(&mut self, morphology: RobotMorphology) {
        self.morphology = morphology;
    }

    pub fn set_emotional_state(&mut self, state: EmotionalState, valence: f32, arousal: f32) {
        self.current_state = state;
        self.valence = valence;
        self.arousal = arousal;
    }

    pub fn synthesize(&mut self, input: &ParsedInput, dt: f32) -> SynthesizerOutput {
        self.time += dt;

        // Update emotional state from input
        self.valence = input.affective.valence;
        self.arousal = input.affective.arousal;
        self.current_state = EmotionalState::from_valence_arousal(self.valence, self.arousal);

        let modulation = self.current_state.modulation_params();

        // Trigger gestures from linguistic features
        for token in &input.linguistic.emphasis_tokens {
            if !token.is_empty() {
                self.gesture_lexicon.trigger(GestureTrigger::EmphasisToken, 1.0, self.time);
            }
        }
        if input.prosody.has_pitch_accent {
            self.gesture_lexicon.trigger(GestureTrigger::PitchAccent, 1.0, self.time);
        }

        // Update micro-idle
        let micro_idle_out = self.micro_idle.update(dt, &modulation);

        // Update gestures
        let gesture_contribs = self.gesture_lexicon.update(dt, self.time);

        // Update gaze
        let looking_at_interlocutor = matches!(self.current_state, EmotionalState::Joy | EmotionalState::Curiosity | EmotionalState::Emphasis);
        let gaze_target = self.gaze_coordinator.update(dt, looking_at_interlocutor);

        // Compose final joint positions
        let joint_names = self.morphology.joint_names.clone();
        let mut positions = vec![0.0; joint_names.len()];
        let mut velocities = vec![0.0; joint_names.len()];

        // Apply micro-idle to relevant joint groups
        self.apply_micro_idle(&mut positions, &micro_idle_out, &modulation);

        // Apply gesture contributions (blended by priority)
        self.apply_gestures(&mut positions, &gesture_contribs, &modulation);

        // Apply gaze to head joints
        self.apply_gaze(&mut positions, &gaze_target);

        // Create trajectory (single point for now - extend for multi-point)
        let trajectory = JointTrajectory {
            joint_names: joint_names.clone(),
            points: vec![TrajectoryPoint {
                time_from_start: dt,
                positions: positions.clone(),
                velocities: velocities.clone(),
                accelerations: vec![0.0; joint_names.len()],
            }],
            duration: dt,
        };

        SynthesizerOutput {
            trajectory,
            emotional_state: self.current_state,
            valence: self.valence,
            arousal: self.arousal,
            gaze_target,
            micro_idle_amplitudes: [
                micro_idle_out.breathing,
                micro_idle_out.sway,
                if micro_idle_out.blink_active { micro_idle_out.blink_phase } else { 0.0 },
                micro_idle_out.microsaccade.x,
                micro_idle_out.microsaccade.y,
                micro_idle_out.microsaccade.z,
                0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
            ],
            active_gestures: gesture_contribs.iter().map(|g| g.joints.join(",")).collect(),
        }
    }

    fn apply_micro_idle(&self, positions: &mut [f32], micro: &MicroIdleOutput, modulation: &ModulationParams) {
        // Map micro-idle to joint groups based on morphology
        for (i, name) in self.morphology.joint_names.iter().enumerate() {
            let lower = name.to_lowercase();
            if lower.contains("spine") || lower.contains("torso") || lower.contains("chest") {
                positions[i] += micro.breathing * 0.5;
            }
            if lower.contains("shoulder") {
                positions[i] += micro.breathing * 0.3;
            }
            if lower.contains("hip") || lower.contains("ankle") {
                positions[i] += micro.sway;
            }
            if lower.contains("head") && (lower.contains("yaw") || lower.contains("pitch")) {
                positions[i] += micro.microsaccade.x + micro.microsaccade.y * 0.5;
            }
        }
    }

    fn apply_gestures(&self, positions: &mut [f32], contribs: &[GestureContribution], modulation: &ModulationParams) {
        for contrib in contribs {
            for (joint_name, &pos) in contrib.joints.iter().zip(&contrib.positions) {
                if let Some(idx) = self.morphology.joint_names.iter().position(|n| n == joint_name) {
                    let scaled = pos * contrib.weight * modulation.amplitude_scale;
                    match self.config.gesture_blending {
                        BlendMode::Additive => positions[idx] += scaled,
                        BlendMode::Override => positions[idx] = scaled,
                        BlendMode::Weighted => positions[idx] = positions[idx] * (1.0 - contrib.weight) + scaled * contrib.weight,
                    }
                }
            }
        }
    }

    fn apply_gaze(&self, positions: &mut [f32], target: &Vector3<f32>) {
        // Simple head mapping - in production use IK
        for (i, name) in self.morphology.joint_names.iter().enumerate() {
            let lower = name.to_lowercase();
            if lower.contains("head_yaw") || lower.contains("neck_yaw") {
                positions[i] = target.x;
            } else if lower.contains("head_pitch") || lower.contains("neck_pitch") {
                positions[i] = target.y;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::morphology::RobotMorphology;

    fn test_morphology() -> RobotMorphology {
        RobotMorphology {
            name: "test".to_string(),
            joint_names: vec!["head_yaw".into(), "head_pitch".into(), "l_shoulder_pitch".into()],
            joint_limits: Default::default(),
            idle_groups: Default::default(),
        }
    }

    #[test]
    fn test_emotional_state_modulation() {
        let joy = EmotionalState::Joy.modulation_params();
        assert!(joy.velocity_scale > 1.0);
        assert!(joy.amplitude_scale > 1.0);

        let calm = EmotionalState::Calm.modulation_params();
        assert!(calm.velocity_scale < 1.0);
        assert!(calm.amplitude_scale < 1.0);
    }

    #[test]
    fn test_state_from_va() {
        assert_eq!(EmotionalState::from_valence_arousal(0.8, 0.7), EmotionalState::Joy);
        assert_eq!(EmotionalState::from_valence_arousal(-0.2, 0.8), EmotionalState::Alert);
        assert_eq!(EmotionalState::from_valence_arousal(0.0, 0.1), EmotionalState::Calm);
    }

    #[test]
    fn test_micro_idle() {
        let mut layer = MicroIdleLayer::new(MicroIdleParams::default());
        let modulation = EmotionalState::Neutral.modulation_params();
        let out = layer.update(0.016, &modulation);
        assert!(out.breathing.abs() < 0.1);
    }

    #[test]
    fn test_synthesizer() {
        let config = SynthesizerConfig::default();
        let morph = test_morphology();
        let mut synth = KinematicsSynthesizer::new(config, morph);
        let input = crate::parser::ParsedInput::default();
        let output = synth.synthesize(&input, 0.016);
        assert_eq!(output.trajectory.joint_names.len(), 3);
    }
}