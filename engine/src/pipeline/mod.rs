//! Kinesis-Emote Pipeline
//!
//! End-to-end orchestration of the 4-stage pipeline.

use serde::{Serialize, Deserialize};
use std::sync::Arc;
use crate::parser::{AffectiveParser, ParsedInput, DefaultParser, ParserConfig};
use crate::synthesizer::{KinematicsSynthesizer, SynthesizerConfig, SynthesizerOutput, EmotionalState};
use crate::morphology::RobotMorphology;
use crate::Error;

/// Pipeline configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PipelineConfig {
    pub parser: ParserConfig,
    pub synthesizer: SynthesizerConfig,
    pub default_morphology: String,
    pub output_rate_hz: f32,
    pub micro_idle_rate_hz: f32,
}

impl Default for PipelineConfig {
    fn default() -> Self {
        Self {
            parser: ParserConfig::default(),
            synthesizer: SynthesizerConfig::default(),
            default_morphology: "pepper".to_string(),
            output_rate_hz: 100.0,
            micro_idle_rate_hz: 100.0,
        }
    }
}

/// Pipeline output for downstream consumers
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PipelineOutput {
    pub trajectory: crate::synthesizer::JointTrajectory,
    pub emotional_state: EmotionalState,
    pub valence: f32,
    pub arousal: f32,
    pub gaze_target: nalgebra::Vector3<f32>,
    pub micro_idle_amplitudes: [f32; 12],
    pub active_gestures: Vec<String>,
    pub timestamp: f64,
    pub sequence_id: u64,
}

/// Main pipeline orchestrator
pub struct KinesisPipeline {
    config: PipelineConfig,
    parser: Box<dyn AffectiveParser>,
    synthesizer: KinematicsSynthesizer,
    morphologies: std::collections::HashMap<String, RobotMorphology>,
    current_morphology: String,
    sequence_id: u64,
    last_update: std::time::Instant,
}

impl KinesisPipeline {
    pub fn new(config: PipelineConfig) -> Result<Self, Error> {
        let parser = Box::new(DefaultParser::new(config.parser.clone()));
        let morphologies = Self::load_morphologies()?;
        let default_morph = morphologies.get(&config.default_morphology)
            .cloned()
            .ok_or_else(|| Error::Config(format!("Default morphology '{}' not found", config.default_morphology)))?;

        let synthesizer = KinematicsSynthesizer::new(config.synthesizer.clone(), default_morph.clone());

        Ok(Self {
            config,
            parser,
            synthesizer,
            morphologies,
            current_morphology: config.default_morphology,
            sequence_id: 0,
            last_update: std::time::Instant::now(),
        })
    }

    fn load_morphologies() -> Result<std::collections::HashMap<String, RobotMorphology>, Error> {
        let mut morphs = std::collections::HashMap::new();
        morphs.insert("pepper".to_string(), crate::morphology::presets::pepper());
        morphs.insert("unitree_h1".to_string(), crate::morphology::presets::unitree_h1());
        // TODO: Load from config files
        Ok(morphs)
    }

    /// Process text input through the full pipeline
    pub fn process_text(&mut self, text: &str, ssml: Option<&str>) -> Result<PipelineOutput, Error> {
        let dt = self.last_update.elapsed().as_secs_f32();
        self.last_update = std::time::Instant::now();

        let parsed = self.parser.parse_text(text, ssml)?;
        let output = self.synthesizer.synthesize(&parsed, dt);

        self.sequence_id += 1;

        Ok(PipelineOutput {
            trajectory: output.trajectory,
            emotional_state: output.emotional_state,
            valence: output.valence,
            arousal: output.arousal,
            gaze_target: output.gaze_target,
            micro_idle_amplitudes: output.micro_idle_amplitudes,
            active_gestures: output.active_gestures,
            timestamp: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_secs_f64(),
            sequence_id: self.sequence_id,
        })
    }

    /// Process multimodal input (text + audio)
    pub fn process_multimodal(&mut self, text: &str, audio: &[f32], sample_rate: u32) -> Result<PipelineOutput, Error> {
        let dt = self.last_update.elapsed().as_secs_f32();
        self.last_update = std::time::Instant::now();

        let parsed = self.parser.parse_multimodal(text, audio, sample_rate)?;
        let output = self.synthesizer.synthesize(&parsed, dt);

        self.sequence_id += 1;

        Ok(PipelineOutput {
            trajectory: output.trajectory,
            emotional_state: output.emotional_state,
            valence: output.valence,
            arousal: output.arousal,
            gaze_target: output.gaze_target,
            micro_idle_amplitudes: output.micro_idle_amplitudes,
            active_gestures: output.active_gestures,
            timestamp: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_secs_f64(),
            sequence_id: self.sequence_id,
        })
    }

    /// Update micro-idle only (high-rate callback)
    pub fn update_micro_idle(&mut self) -> crate::synthesizer::MicroIdleOutput {
        let dt = self.last_update.elapsed().as_secs_f32();
        self.last_update = std::time::Instant::now();

        let modulation = self.synthesizer.current_state.modulation_params();
        self.synthesizer.micro_idle.update(dt, &modulation)
    }

    /// Set emotional state directly (for behavior tree integration)
    pub fn set_emotional_state(&mut self, state: EmotionalState, valence: f32, arousal: f32) {
        self.synthesizer.set_emotional_state(state, valence, arousal);
    }

    /// Switch robot morphology
    pub fn set_morphology(&mut self, name: &str) -> Result<(), Error> {
        let morph = self.morphologies.get(name)
            .cloned()
            .ok_or_else(|| Error::Config(format!("Morphology '{}' not found", name)))?;
        self.synthesizer.set_morphology(morph);
        self.current_morphology = name.to_string();
        Ok(())
    }

    pub fn get_morphology(&self) -> &str {
        &self.current_morphology
    }

    pub fn available_morphologies(&self) -> Vec<String> {
        self.morphologies.keys().cloned().collect()
    }

    pub fn get_synthesizer(&self) -> &KinematicsSynthesizer {
        &self.synthesizer
    }

    pub fn get_synthesizer_mut(&mut self) -> &mut KinematicsSynthesizer {
        &mut self.synthesizer
    }
}

/// Async pipeline for integration with ROS 2 or other async runtimes
pub struct AsyncPipeline {
    pipeline: Arc<tokio::sync::Mutex<KinesisPipeline>>,
}

impl AsyncPipeline {
    pub fn new(config: PipelineConfig) -> Result<Self, Error> {
        Ok(Self {
            pipeline: Arc::new(tokio::sync::Mutex::new(KinesisPipeline::new(config)?)),
        })
    }

    pub async fn process_text(&self, text: &str, ssml: Option<&str>) -> Result<PipelineOutput, Error> {
        let mut pipeline = self.pipeline.lock().await;
        pipeline.process_text(text, ssml)
    }

    pub async fn process_multimodal(&self, text: &str, audio: &[f32], sample_rate: u32) -> Result<PipelineOutput, Error> {
        let mut pipeline = self.pipeline.lock().await;
        pipeline.process_multimodal(text, audio, sample_rate)
    }

    pub async fn set_emotional_state(&self, state: EmotionalState, valence: f32, arousal: f32) {
        let mut pipeline = self.pipeline.lock().await;
        pipeline.set_emotional_state(state, valence, arousal);
    }

    pub async fn set_morphology(&self, name: &str) -> Result<(), Error> {
        let mut pipeline = self.pipeline.lock().await;
        pipeline.set_morphology(name)
    }
}

/// Error types
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("Parser error: {0}")]
    Parser(String),
    #[error("Synthesizer error: {0}")]
    Synthesizer(String),
    #[error("Morphology error: {0}")]
    Morphology(String),
    #[error("Config error: {0}")]
    Config(String),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Serialization error: {0}")]
    Serde(#[from] serde_json::Error),
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_pipeline_creation() {
        let config = PipelineConfig::default();
        let pipeline = KinesisPipeline::new(config);
        assert!(pipeline.is_ok());
    }

    #[test]
    fn test_pipeline_process_text() {
        let config = PipelineConfig::default();
        let mut pipeline = KinesisPipeline::new(config).unwrap();
        let output = pipeline.process_text("Hello world!", None).unwrap();
        assert_eq!(output.trajectory.joint_names.len(), 15); // Pepper has 15 joints
        assert!(output.sequence_id > 0);
    }

    #[test]
    fn test_pipeline_set_morphology() {
        let config = PipelineConfig::default();
        let mut pipeline = KinesisPipeline::new(config).unwrap();
        assert!(pipeline.set_morphology("unitree_h1").is_ok());
        assert_eq!(pipeline.get_morphology(), "unitree_h1");
    }

    #[test]
    fn test_pipeline_available_morphologies() {
        let config = PipelineConfig::default();
        let pipeline = KinesisPipeline::new(config).unwrap();
        let morphs = pipeline.available_morphologies();
        assert!(morphs.contains(&"pepper".to_string()));
        assert!(morphs.contains(&"unitree_h1".to_string()));
    }
}