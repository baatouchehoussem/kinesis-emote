//! Kinesis-Emote Core Engine
//!
//! Affective & Speech-Driven Procedural Motion Engine for Humanoid & Social Robots

pub mod parser;
pub mod synthesizer;
pub mod morphology;
pub mod pipeline;

pub use parser::{AffectiveParser, ParsedInput, AffectiveVector, IntentLabel, ProsodyFeatures, LinguisticFeatures};
pub use synthesizer::{KinematicsSynthesizer, SynthesizerConfig, EmotionalState, MicroIdleLayer, GestureLexicon, GazeCoordinator};
pub use morphology::{RobotMorphology, JointLimits, IdleGroups, MorphologyLoader};
pub use pipeline::{KinesisPipeline, PipelineConfig, PipelineOutput};

/// Re-export common types
pub use nalgebra::{Vector3, UnitQuaternion, Rotation3};
pub use serde::{Serialize, Deserialize};

/// Version info
pub const VERSION: &str = env!("CARGO_PKG_VERSION");