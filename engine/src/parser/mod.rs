//! Affective & Prosody Parser
//!
//! Extracts sentiment, intent, prosody, and linguistic features from text/speech input.

use serde::{Serialize, Deserialize};
use nalgebra::Vector3;
use crate::Error;

/// Valence-Arousal-Dominance affective vector
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct AffectiveVector {
    pub valence: f32,     // [-1, 1] negative to positive
    pub arousal: f32,     // [0, 1] calm to excited
    pub dominance: f32,   // [0, 1] submissive to dominant
}

impl Default for AffectiveVector {
    fn default() -> Self {
        Self { valence: 0.0, arousal: 0.2, dominance: 0.5 }
    }
}

impl AffectiveVector {
    pub fn new(valence: f32, arousal: f32, dominance: f32) -> Self {
        Self {
            valence: valence.clamp(-1.0, 1.0),
            arousal: arousal.clamp(0.0, 1.0),
            dominance: dominance.clamp(0.0, 1.0),
        }
    }
}

/// Conversational intent classification
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum IntentLabel {
    Statement,
    Question,
    Exclamation,
    Greeting,
    Farewell,
    Hesitation,
    Backchannel,
    Command,
    Other,
}

impl Default for IntentLabel {
    fn default() -> Self { Self::Statement }
}

/// Prosodic features extracted from speech audio
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProsodyFeatures {
    pub mean_f0_hz: f32,
    pub f0_std_hz: f32,
    pub f0_range_hz: f32,
    pub mean_energy_db: f32,
    pub energy_std_db: f32,
    pub speech_rate_syllables_per_sec: f32,
    pub pause_duration_ms: f32,
    pub f0_contour_samples: Vec<f32>,      // Normalized time-warped F0
    pub energy_contour_samples: Vec<f32>,  // Normalized energy
    pub has_pitch_accent: bool,
    pub is_question_inflection: bool,
    pub has_creaky_voice: bool,
    pub has_breathy_voice: bool,
}

impl Default for ProsodyFeatures {
    fn default() -> Self {
        Self {
            mean_f0_hz: 120.0,
            f0_std_hz: 20.0,
            f0_range_hz: 50.0,
            mean_energy_db: -20.0,
            energy_std_db: 5.0,
            speech_rate_syllables_per_sec: 4.0,
            pause_duration_ms: 0.0,
            f0_contour_samples: vec![0.0; 10],
            energy_contour_samples: vec![0.0; 10],
            has_pitch_accent: false,
            is_question_inflection: false,
            has_creaky_voice: false,
            has_breathy_voice: false,
        }
    }
}

/// Linguistic features from text analysis
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinguisticFeatures {
    pub emphasis_tokens: Vec<String>,       // Words with emphasis markers
    pub rhetorical_markers: Vec<String>,    // "actually", "basically", etc.
    pub syllable_stress_pattern: Vec<u8>,   // Per-syllable stress (0/1/2)
    pub part_of_speech_tags: Vec<String>,
    pub dependency_relations: Vec<String>,
    pub named_entities: Vec<String>,
}

impl Default for LinguisticFeatures {
    fn default() -> Self {
        Self {
            emphasis_tokens: Vec::new(),
            rhetorical_markers: Vec::new(),
            syllable_stress_pattern: Vec::new(),
            part_of_speech_tags: Vec::new(),
            dependency_relations: Vec::new(),
            named_entities: Vec::new(),
        }
    }
}

/// Complete parsed input from all analyzers
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedInput {
    pub text: String,
    pub ssml: Option<String>,
    pub affective: AffectiveVector,
    pub intent: IntentLabel,
    pub prosody: ProsodyFeatures,
    pub linguistic: LinguisticFeatures,
    pub timestamp: f64,
    pub speaker_id: Option<String>,
}

impl Default for ParsedInput {
    fn default() -> Self {
        Self {
            text: String::new(),
            ssml: None,
            affective: AffectiveVector::default(),
            intent: IntentLabel::default(),
            prosody: ProsodyFeatures::default(),
            linguistic: LinguisticFeatures::default(),
            timestamp: 0.0,
            speaker_id: None,
        }
    }
}

/// Configuration for the affective parser
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParserConfig {
    pub sentiment_model: String,
    pub intent_model: String,
    pub prosody_backend: String,  // "librosa", "praat", "opensmile"
    pub language: String,
    pub confidence_threshold: f32,
}

impl Default for ParserConfig {
    fn default() -> Self {
        Self {
            sentiment_model: "distilbert-base-uncased-finetuned-sst-2-english".to_string(),
            intent_model: "joeddav/xlm-roberta-large-xnli".to_string(),
            prosody_backend: "librosa".to_string(),
            language: "en".to_string(),
            confidence_threshold: 0.6,
        }
    }
}

/// Main affective parser trait
pub trait AffectiveParser: Send + Sync {
    fn parse_text(&self, text: &str, ssml: Option<&str>) -> Result<ParsedInput, Error>;
    fn parse_audio(&self, audio: &[f32], sample_rate: u32) -> Result<ProsodyFeatures, Error>;
    fn parse_multimodal(&self, text: &str, audio: &[f32], sample_rate: u32) -> Result<ParsedInput, Error>;
}

/// Default parser implementation (stub - replace with actual models)
pub struct DefaultParser {
    config: ParserConfig,
}

impl DefaultParser {
    pub fn new(config: ParserConfig) -> Self {
        Self { config }
    }

    fn analyze_sentiment(&self, text: &str) -> AffectiveVector {
        // Placeholder: simple keyword-based heuristic
        let text_lower = text.to_lowercase();
        let mut valence = 0.0;
        let mut arousal = 0.2;

        let positive = ["happy", "joy", "love", "great", "wonderful", "excited", "amazing"];
        let negative = ["sad", "angry", "hate", "terrible", "awful", "frustrated", "upset"];
        let high_arousal = ["!", "wow", "omg", "amazing", "incredible", "urgent", "emergency"];
        let low_arousal = ["calm", "relax", "peaceful", "quiet", "slow", "gentle"];

        for w in &positive { if text_lower.contains(w) { valence += 0.2; } }
        for w in &negative { if text_lower.contains(w) { valence -= 0.2; } }
        for w in &high_arousal { if text_lower.contains(w) { arousal += 0.15; } }
        for w in &low_arousal { if text_lower.contains(w) { arousal -= 0.1; } }

        AffectiveVector::new(valence, arousal, 0.5)
    }

    fn classify_intent(&self, text: &str) -> IntentLabel {
        let text = text.trim();
        if text.ends_with('?') { return IntentLabel::Question; }
        if text.ends_with('!') { return IntentLabel::Exclamation; }
        let lower = text.to_lowercase();
        if lower.starts_with("hello") || lower.starts_with("hi ") || lower.starts_with("hey") {
            return IntentLabel::Greeting;
        }
        if lower.starts_with("bye") || lower.starts_with("goodbye") || lower.starts_with("see you") {
            return IntentLabel::Farewell;
        }
        if lower.contains("um") || lower.contains("uh") || lower.contains("hmm") {
            return IntentLabel::Hesitation;
        }
        IntentLabel::Statement
    }

    fn extract_linguistic(&self, text: &str) -> LinguisticFeatures {
        let mut emphasis = Vec::new();
        let words: Vec<&str> = text.split_whitespace().collect();
        for (i, w) in words.iter().enumerate() {
            if w.starts_with('*') && w.ends_with('*') {
                emphasis.push(w[1..w.len()-1].to_string());
            }
            if w.ends_with("!") || w.ends_with("?") {
                emphasis.push(w.trim_end_matches(|c: char| c == '!' || c == '?').to_string());
            }
        }
        LinguisticFeatures {
            emphasis_tokens: emphasis,
            ..Default::default()
        }
    }
}

impl AffectiveParser for DefaultParser {
    fn parse_text(&self, text: &str, ssml: Option<&str>) -> Result<ParsedInput, Error> {
        let affective = self.analyze_sentiment(text);
        let intent = self.classify_intent(text);
        let linguistic = self.extract_linguistic(text);

        Ok(ParsedInput {
            text: text.to_string(),
            ssml: ssml.map(|s| s.to_string()),
            affective,
            intent,
            prosody: ProsodyFeatures::default(),
            linguistic,
            timestamp: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_secs_f64(),
            speaker_id: None,
        })
    }

    fn parse_audio(&self, _audio: &[f32], _sample_rate: u32) -> Result<ProsodyFeatures, Error> {
        // Placeholder: return defaults
        Ok(ProsodyFeatures::default())
    }

    fn parse_multimodal(&self, text: &str, audio: &[f32], sample_rate: u32) -> Result<ParsedInput, Error> {
        let mut parsed = self.parse_text(text, None)?;
        parsed.prosody = self.parse_audio(audio, sample_rate)?;
        Ok(parsed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_affective_vector_clamping() {
        let v = AffectiveVector::new(1.5, -0.5, 2.0);
        assert_eq!(v.valence, 1.0);
        assert_eq!(v.arousal, 0.0);
        assert_eq!(v.dominance, 1.0);
    }

    #[test]
    fn test_parser_sentiment() {
        let parser = DefaultParser::new(ParserConfig::default());
        let result = parser.parse_text("I'm so happy and excited!", None).unwrap();
        assert!(result.affective.valence > 0.0);
        assert!(result.affective.arousal > 0.2);
    }

    #[test]
    fn test_parser_intent() {
        let parser = DefaultParser::new(ParserConfig::default());
        assert_eq!(parser.parse_text("What is this?", None).unwrap().intent, IntentLabel::Question);
        assert_eq!(parser.parse_text("Hello there!", None).unwrap().intent, IntentLabel::Greeting);
        assert_eq!(parser.parse_text("Goodbye friend.", None).unwrap().intent, IntentLabel::Farewell);
    }
}