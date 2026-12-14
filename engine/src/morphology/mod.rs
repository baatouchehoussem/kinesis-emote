//! Robot Morphology & Retargeting
//!
//! Defines robot-specific joint maps, limits, and retargeting rules.

use serde::{Serialize, Deserialize};
use std::collections::HashMap;
use std::path::Path;

/// Robot morphology definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RobotMorphology {
    pub name: String,
    pub joint_names: Vec<String>,
    pub joint_limits: JointLimits,
    pub idle_groups: IdleGroups,
    pub face_dofs: bool,
    pub has_legs: bool,
    pub has_torso: bool,
    pub ik_solver: String,
    pub collision_avoidance: bool,
}

impl Default for RobotMorphology {
    fn default() -> Self {
        Self {
            name: "generic".to_string(),
            joint_names: Vec::new(),
            joint_limits: JointLimits::default(),
            idle_groups: IdleGroups::default(),
            face_dofs: false,
            has_legs: false,
            has_torso: false,
            ik_solver: "trac_ik".to_string(),
            collision_avoidance: false,
        }
    }
}

/// Joint limits (min, max) in radians
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JointLimits {
    pub limits: HashMap<String, (f32, f32)>,
}

impl Default for JointLimits {
    fn default() -> Self {
        Self { limits: HashMap::new() }
    }
}

impl JointLimits {
    pub fn get(&self, joint: &str) -> Option<(f32, f32)> {
        self.limits.get(joint).copied()
    }

    pub fn clamp(&self, joint: &str, value: f32) -> f32 {
        if let Some((min, max)) = self.get(joint) {
            value.clamp(min, max)
        } else {
            value
        }
    }
}

/// Idle motion joint groups
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IdleGroups {
    pub breathing: Vec<String>,
    pub postural_sway: Vec<String>,
    pub blink: Vec<String>,
    pub microsaccade: Vec<String>,
}

impl Default for IdleGroups {
    fn default() -> Self {
        Self {
            breathing: Vec::new(),
            postural_sway: Vec::new(),
            blink: Vec::new(),
            microsaccade: Vec::new(),
        }
    }
}

/// Retargeting rules for mapping standard gestures to specific morphology
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RetargetingRules {
    pub beat_gesture: JointMapping,
    pub deictic_point: JointMapping,
    pub iconic_shape: JointMapping,
    pub affect_display: AffectDisplayMapping,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JointMapping {
    pub primary: Vec<String>,
    pub secondary: Vec<String>,  // Mirrored to opposite side if empty
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AffectDisplayMapping {
    pub face: Vec<String>,
    pub upper_body: Vec<String>,
}

/// Morphology loader from YAML configs
pub struct MorphologyLoader;

impl MorphologyLoader {
    pub fn from_yaml(path: &Path) -> Result<RobotMorphology, Box<dyn std::error::Error>> {
        let content = std::fs::read_to_string(path)?;
        let morphology: RobotMorphology = serde_yaml::from_str(&content)?;
        Ok(morphology)
    }

    pub fn from_yaml_str(content: &str) -> Result<RobotMorphology, Box<dyn std::error::Error>> {
        let morphology: RobotMorphology = serde_yaml::from_str(content)?;
        Ok(morphology)
    }

    pub fn load_all(config_dir: &Path) -> Result<HashMap<String, RobotMorphology>, Box<dyn std::error::Error>> {
        let mut morphologies = HashMap::new();
        for entry in std::fs::read_dir(config_dir)? {
            let entry = entry?;
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) == Some("yaml") {
                if let Ok(morph) = Self::from_yaml(&path) {
                    morphologies.insert(morph.name.clone(), morph);
                }
            }
        }
        Ok(morphologies)
    }
}

/// Standard joint name mappings (Kinesis-Emote canonical names)
pub mod canonical {
    pub const HEAD_YAW: &str = "head_yaw";
    pub const HEAD_PITCH: &str = "head_pitch";
    pub const HEAD_ROLL: &str = "head_roll";

    pub const L_SHOULDER_PITCH: &str = "l_shoulder_pitch";
    pub const L_SHOULDER_ROLL: &str = "l_shoulder_roll";
    pub const L_SHOULDER_YAW: &str = "l_shoulder_yaw";
    pub const L_ELBOW_PITCH: &str = "l_elbow_pitch";
    pub const L_ELBOW_YAW: &str = "l_elbow_yaw";
    pub const L_WRIST_PITCH: &str = "l_wrist_pitch";
    pub const L_WRIST_YAW: &str = "l_wrist_yaw";
    pub const L_WRIST_ROLL: &str = "l_wrist_roll";

    pub const R_SHOULDER_PITCH: &str = "r_shoulder_pitch";
    pub const R_SHOULDER_ROLL: &str = "r_shoulder_roll";
    pub const R_SHOULDER_YAW: &str = "r_shoulder_yaw";
    pub const R_ELBOW_PITCH: &str = "r_elbow_pitch";
    pub const R_ELBOW_YAW: &str = "r_elbow_yaw";
    pub const R_WRIST_PITCH: &str = "r_wrist_pitch";
    pub const R_WRIST_YAW: &str = "r_wrist_yaw";
    pub const R_WRIST_ROLL: &str = "r_wrist_roll";

    pub const TORSO_YAW: &str = "torso_yaw";
    pub const TORSO_PITCH: &str = "torso_pitch";
    pub const TORSO_ROLL: &str = "torso_roll";

    pub const L_HIP_YAW: &str = "l_hip_yaw";
    pub const L_HIP_ROLL: &str = "l_hip_roll";
    pub const L_HIP_PITCH: &str = "l_hip_pitch";
    pub const L_KNEE: &str = "l_knee";
    pub const L_ANKLE_PITCH: &str = "l_ankle_pitch";
    pub const L_ANKLE_ROLL: &str = "l_ankle_roll";

    pub const R_HIP_YAW: &str = "r_hip_yaw";
    pub const R_HIP_ROLL: &str = "r_hip_roll";
    pub const R_HIP_PITCH: &str = "r_hip_pitch";
    pub const R_KNEE: &str = "r_knee";
    pub const R_ANKLE_PITCH: &str = "r_ankle_pitch";
    pub const R_ANKLE_ROLL: &str = "r_ankle_roll";

    // Face DOFs
    pub const BROW_INNER_L: &str = "brow_inner_l";
    pub const BROW_INNER_R: &str = "brow_inner_r";
    pub const BROW_OUTER_L: &str = "brow_outer_l";
    pub const BROW_OUTER_R: &str = "brow_outer_r";
    pub const EYELID_UPPER_L: &str = "eyelid_upper_l";
    pub const EYELID_UPPER_R: &str = "eyelid_upper_r";
    pub const EYELID_LOWER_L: &str = "eyelid_lower_l";
    pub const EYELID_LOWER_R: &str = "eyelid_lower_r";
    pub const MOUTH_CORNER_L: &str = "mouth_corner_l";
    pub const MOUTH_CORNER_R: &str = "mouth_corner_r";
    pub const JAW: &str = "jaw";
}

/// Predefined morphology configs (embedded)
pub mod presets {
    use super::{RobotMorphology, JointLimits, IdleGroups};
    use std::collections::HashMap;

    pub fn pepper() -> RobotMorphology {
        let mut limits = HashMap::new();
        limits.insert("HeadYaw".to_string(), (-2.085, 2.085));
        limits.insert("HeadPitch".to_string(), (-0.672, 0.514));
        limits.insert("LShoulderPitch".to_string(), (-2.085, 2.085));
        limits.insert("LShoulderRoll".to_string(), (-0.314, 1.326));
        limits.insert("LElbowYaw".to_string(), (-2.085, 2.085));
        limits.insert("LElbowRoll".to_string(), (-1.544, -0.034));
        limits.insert("LWristYaw".to_string(), (-1.823, 1.823));
        limits.insert("RShoulderPitch".to_string(), (-2.085, 2.085));
        limits.insert("RShoulderRoll".to_string(), (-1.326, 0.314));
        limits.insert("RElbowYaw".to_string(), (-2.085, 2.085));
        limits.insert("RElbowRoll".to_string(), (0.034, 1.544));
        limits.insert("RWristYaw".to_string(), (-1.823, 1.823));
        limits.insert("HipRoll".to_string(), (-0.349, 0.349));
        limits.insert("HipPitch".to_string(), (-1.047, 0.523));
        limits.insert("KneePitch".to_string(), (-0.087, 2.181));

        RobotMorphology {
            name: "pepper".to_string(),
            joint_names: vec![
                "HeadYaw", "HeadPitch",
                "LShoulderPitch", "LShoulderRoll", "LElbowYaw", "LElbowRoll", "LWristYaw",
                "RShoulderPitch", "RShoulderRoll", "RElbowYaw", "RElbowRoll", "RWristYaw",
                "HipRoll", "HipPitch", "KneePitch"
            ].into_iter().map(String::from).collect(),
            joint_limits: JointLimits { limits },
            idle_groups: IdleGroups {
                breathing: vec!["HeadPitch".into(), "LShoulderPitch".into(), "RShoulderPitch".into()],
                postural_sway: vec!["HipRoll".into(), "HipPitch".into()],
                blink: vec![],
                microsaccade: vec!["HeadYaw".into(), "HeadPitch".into()],
            },
            face_dofs: false,
            has_legs: false,
            has_torso: false,
            ik_solver: "trac_ik".to_string(),
            collision_avoidance: true,
        }
    }

    pub fn unitree_h1() -> RobotMorphology {
        let mut limits = HashMap::new();
        let joints = vec![
            ("head_yaw", (-2.5, 2.5)), ("head_pitch", (-0.8, 0.8)),
            ("left_shoulder_pitch", (-2.5, 2.5)), ("left_shoulder_roll", (-1.5, 1.5)),
            ("left_shoulder_yaw", (-2.5, 2.5)), ("left_elbow", (-0.5, 2.5)),
            ("left_wrist_roll", (-2.5, 2.5)), ("left_wrist_pitch", (-1.5, 1.5)),
            ("left_wrist_yaw", (-2.5, 2.5)),
            ("right_shoulder_pitch", (-2.5, 2.5)), ("right_shoulder_roll", (-1.5, 1.5)),
            ("right_shoulder_yaw", (-2.5, 2.5)), ("right_elbow", (-0.5, 2.5)),
            ("right_wrist_roll", (-2.5, 2.5)), ("right_wrist_pitch", (-1.5, 1.5)),
            ("right_wrist_yaw", (-2.5, 2.5)),
            ("waist_yaw", (-2.5, 2.5)), ("waist_roll", (-0.5, 0.5)), ("waist_pitch", (-1.0, 1.0)),
            ("left_hip_yaw", (-1.0, 1.0)), ("left_hip_roll", (-0.5, 0.5)),
            ("left_hip_pitch", (-2.0, 1.0)), ("left_knee", (-0.1, 2.5)),
            ("left_ankle_pitch", (-0.5, 0.5)), ("left_ankle_roll", (-0.5, 0.5)),
            ("right_hip_yaw", (-1.0, 1.0)), ("right_hip_roll", (-0.5, 0.5)),
            ("right_hip_pitch", (-2.0, 1.0)), ("right_knee", (-0.1, 2.5)),
            ("right_ankle_pitch", (-0.5, 0.5)), ("right_ankle_roll", (-0.5, 0.5)),
        ];
        for (name, (min, max)) in joints {
            limits.insert(name.to_string(), (min, max));
        }

        RobotMorphology {
            name: "unitree_h1".to_string(),
            joint_names: joints.into_iter().map(|(n, _)| n.to_string()).collect(),
            joint_limits: JointLimits { limits },
            idle_groups: IdleGroups {
                breathing: vec!["waist_pitch".into(), "left_shoulder_pitch".into(), "right_shoulder_pitch".into(), "head_pitch".into()],
                postural_sway: vec!["left_ankle_pitch".into(), "right_ankle_pitch".into(), "left_hip_pitch".into(), "right_hip_pitch".into()],
                blink: vec![],
                microsaccade: vec!["head_yaw".into(), "head_pitch".into()],
            },
            face_dofs: false,
            has_legs: true,
            has_torso: true,
            ik_solver: "pinocchio".to_string(),
            collision_avoidance: true,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_joint_limits_clamp() {
        let mut limits = HashMap::new();
        limits.insert("test_joint".to_string(), (-1.0, 1.0));
        let jl = JointLimits { limits };
        assert_eq!(jl.clamp("test_joint", 2.0), 1.0);
        assert_eq!(jl.clamp("test_joint", -2.0), -1.0);
        assert_eq!(jl.clamp("test_joint", 0.5), 0.5);
    }

    #[test]
    fn test_pepper_morphology() {
        let pepper = presets::pepper();
        assert_eq!(pepper.joint_names.len(), 15);
        assert!(!pepper.has_legs);
        assert!(!pepper.face_dofs);
    }

    #[test]
    fn test_h1_morphology() {
        let h1 = presets::unitree_h1();
        assert_eq!(h1.joint_names.len(), 27);
        assert!(h1.has_legs);
        assert!(h1.has_torso);
    }
}