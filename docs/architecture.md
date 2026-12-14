# Kinesis-Emote Architecture Documentation

## System Overview

Kinesis-Emote is a real-time affective motion engine that translates natural language text and speech prosody into expressive, biomechanically-plausible motion for humanoid and social robots. The system operates as a 4-stage pipeline, bridging computational linguistics, affective computing, and robot kinematics.

---

## 4-Stage Pipeline Architecture

```mermaid
flowchart LR
    subgraph Input["Input Layer"]
        A["Text / Speech Input\n(Utterance + Prosody)"]
    end

    subgraph Parse["Affective & Prosody Parser"]
        B["Sentiment & Intent\nAnalysis (NLP)"]
        C["Prosody & Cadence\nExtractor (Pitch, Energy, Rate)"]
        D["Linguistic Feature\nVector (Emphasis, Pause, Question)"]
    end

    subgraph Kinematics["Procedural Kinematics Synthesizer"]
        E["Emotional State\nModulation Map"]
        F["Micro-Idle Motion\n(Breathing, Balance, Blink)"]
        G["Gesture Lexicon\nLookup & Blending"]
        H["Gaze & Head\nCoordination"]
    end

    subgraph Output["Output Adapters"]
        I["ROS 2 trajectory_msgs/JointTrajectory"]
        J["Digital Twin Renderer\n(Three.js / Canvas 2.5D)"]
        K["WebSocket Telemetry Stream"]
    end

    A --> B
    A --> C
    A --> D
    B --> E
    C --> E
    D --> E
    E --> F
    E --> G
    E --> H
    F --> I
    G --> I
    H --> I
    F --> J
    G --> J
    H --> J
    I --> K
    J --> K
```

### Stage 1: Input Layer
- **Text Input**: Raw utterance string with optional SSML annotations
- **Speech Input**: Real-time audio stream → Web Speech API / ROS 2 `audio_common_msgs/AudioData`
- **Metadata**: Speaker identity, conversation context, robot morphology config

### Stage 2: Affective & Prosody Parser
| Module | Responsibility | Output |
|--------|---------------|--------|
| Sentiment Analyzer | Valence (-1..1), Arousal (0..1), Dominance (0..1) | `AffectiveVector` |
| Intent Classifier | Conversational act: `statement`, `question`, `exclamation`, `greeting`, `farewell` | `IntentLabel` |
| Prosody Extractor | F0 contour, energy envelope, speech rate, pause duration | `ProsodyFeatures` |
| Linguistic Features | Emphasis tokens, rhetorical markers, syllable stress | `LinguisticFeatures` |

### Stage 3: Procedural Kinematics Synthesizer
```mermaid
flowchart TD
    E[Emotional State Modulation] --> F[Micro-Idle Layer]
    E --> G[Gesture Lexicon]
    E --> H[Gaze Coordination]
    F --> I[Joint Trajectory Composer]
    G --> I
    H --> I
    I --> J[ROS 2 JointTrajectory]
    I --> K[Digital Twin Frame Data]
```

**Micro-Idle Motion Layer** (continuous, priority: low)
- Respiratory cycle: thoracic expansion → shoulder lift → head micro-nod (0.1–0.3 Hz)
- Postural sway: COP shift → ankle/hip strategy (0.05–0.1 Hz)
- Blink reflex: log-normal inter-blink interval (2–10 s), synchronous lid closure
- Microsaccades: gaze jitter during fixation (0.5–2° amplitude)

**Gesture Lexicon** (event-driven, priority: high)
| Gesture Class | Joints Involved | Trigger |
|---------------|-----------------|---------|
| Beat Gesture | Wrist, elbow, shoulder | Syllable stress, emphasis tokens |
| Deictic/Point | Shoulder, elbow, wrist, index | Demonstratives ("this", "that") |
| Iconic/Shape | Both arms, torso | Spatial / shape descriptions |
| Metaphoric | Torso lean, hand configuration | Abstract concepts |
| Affect Display | Face (brows, mouth), upper body | Valence/Arousal peaks |

**Gaze Coordination**
- Mutual gaze: 60–70% during listening, 40–50% during speaking
- Gaze aversion: cognitive load spikes (thinking state)
- Saccade velocity profile: minimum-jerk trajectory

### Stage 4: Output Adapters
| Adapter | Format | Transport |
|---------|--------|-----------|
| ROS 2 Bridge | `trajectory_msgs/JointTrajectory` + `std_msgs/Header` | DDS (Fast DDS / Cyclone DDS) |
| Digital Twin | JSON frame buffer (60 Hz) | WebSocket / WebRTC DataChannel |
| Telemetry | `kinesis_emote_msgs/EmoteState` | ROS 2 topic + WebSocket mirror |

---

## Emotional & Conversational State Modulation

| State | Valence | Arousal | Joint Velocity | Amplitude | Gaze Pattern | Micro-Idle Modulation |
|-------|---------|---------|----------------|-----------|--------------|----------------------|
| **Joy** | +0.8 | +0.7 | Fast (1.3×) | Large (1.4×) | Wide, frequent saccades | Bouncy breathing, upward posture |
| **Curiosity** | +0.3 | +0.5 | Medium (1.1×) | Medium | Head tilt, sustained fixation | Increased microsaccades |
| **Emphasis** | +0.2 | +0.6 | Burst (2.0×) | Sharp peaks | Locked on interlocutor | Suppressed idle during beat |
| **Calm** | +0.1 | -0.3 | Slow (0.7×) | Small (0.6×) | Soft, slow drift | Deep, slow breathing |
| **Thinking** | 0.0 | -0.1 | Very slow (0.5×) | Minimal | Averted (up/right) | Freeze micro-idle, blink suppression |
| **Alert** | -0.2 | +0.8 | Fast (1.5×) | Rigid | Wide scan, rapid saccades | Tensed posture, shallow breathing |

---

## ROS 2 Message Schemas

### `kinesis_emote_msgs/msg/JointTrajectoryExt.msg`
```text
# Extended JointTrajectory with affective metadata
std_msgs/Header header
trajectory_msgs/JointTrajectory trajectory
float32 valence
float32 arousal
string intent_label
string emotional_state
bool is_micro_idle
uint32 sequence_id
```

### `kinesis_emote_msgs/msg/EmoteState.msg`
```text
# High-level affective state for telemetry
std_msgs/Header header
float32 valence
float32 arousal
float32 dominance
string intent
string emotional_state
float32[6] gaze_target_xyz  # x, y, z, confidence, timestamp, reserved
float32[12] micro_idle_amplitude  # per-joint group
uint32 gesture_active_flags
```

### `kinesis_emote_msgs/srv/SynthesizeMotion.srv`
```text
# Request
string utterance
string ssml
float32 target_valence
float32 target_arousal
string robot_morphology  # e.g., "pepper", "nao", "unitree_h1", "custom"
---
# Response
trajectory_msgs/JointTrajectory trajectory
float32 duration
string emotional_state
kinesis_emote_msgs/EmoteState state
```

---

## Robot Morphology Configuration

Each robot profile defines:
```yaml
# configs/morphology/<robot_name>.yaml
joint_map:
  head_yaw: 0
  head_pitch: 1
  l_shoulder_pitch: 2
  l_shoulder_roll: 3
  l_elbow_yaw: 4
  l_elbow_roll: 5
  l_wrist_yaw: 6
  r_shoulder_pitch: 7
  r_shoulder_roll: 8
  r_elbow_yaw: 9
  r_elbow_roll: 10
  r_wrist_yaw: 11
  torso_yaw: 12
  torso_pitch: 13
  l_hip_yaw: 14
  l_hip_roll: 15
  l_hip_pitch: 16
  l_knee: 17
  l_ankle_pitch: 18
  l_ankle_roll: 19
  r_hip_yaw: 20
  r_hip_roll: 21
  r_hip_pitch: 22
  r_knee: 23
  r_ankle_pitch: 24
  r_ankle_roll: 25

limits:
  head_yaw: [-2.0, 2.0]
  head_pitch: [-0.7, 0.5]
  # ... per-joint radian limits

idle_groups:
  breathing: [torso_pitch, l_shoulder_pitch, r_shoulder_pitch, head_pitch]
  postural_sway: [l_ankle_pitch, r_ankle_pitch, l_hip_pitch, r_hip_pitch]
  blink: [left_eyelid, right_eyelid]  # if face DOFs exist
```

---

## Digital Twin Data Contract (WebSocket)

### Frame Payload (60 Hz)
```json
{
  "timestamp": 1699999999.123,
  "frame_id": 42,
  "joint_positions": [0.0, 0.1, -0.2, ...],
  "joint_velocities": [0.0, 0.05, -0.01, ...],
  "gaze_target": {"x": 0.5, "y": 1.2, "z": 0.8, "confidence": 0.95},
  "emotional_state": "joy",
  "valence": 0.8,
  "arousal": 0.7,
  "micro_idle": {"breathing": 0.12, "sway": 0.03, "blink_phase": 0.8}
}
```

### Control Messages
```json
// Client → Server
{"type": "speak", "utterance": "Hello!", "valence": 0.5, "arousal": 0.3}
{"type": "set_state", "state": "thinking"}
{"type": "set_morphology", "robot": "pepper"}

// Server → Client
{"type": "frame", "payload": {...}}
{"type": "state_change", "state": "joy", "valence": 0.8, "arousal": 0.7}
{"type": "error", "message": "Morphology not found"}
```

---

## Configuration & Extensibility

### Pipeline Configuration (`config/pipeline.yaml`)
```yaml
parser:
  sentiment_model: "distilbert-base-uncased-finetuned-sst-2-english"
  intent_model: "joeddav/xlm-roberta-large-xnli"
  prosody_backend: "librosa"  # or "praat", "opensmile"

synthesizer:
  micro_idle_enabled: true
  gesture_blending: "additive"  # or "override", "weighted"
  gaze_model: "mutual_gaze_hri"

output:
  ros2_domain_id: 0
  ros2_qos: "reliable_transient_local"
  websocket_port: 8080
  frame_rate: 60
```

---

## Performance Requirements

| Metric | Target |
|--------|--------|
| End-to-end latency (text → trajectory) | < 50 ms |
| Trajectory update rate | 100 Hz (ROS 2), 60 Hz (Digital Twin) |
| CPU (idle + speech) | < 15% on Raspberry Pi 4 / Jetson Orin |
| Memory footprint | < 200 MB |
| Determinism | ROS 2 real-time executor compatible |

---

## Future Extensions

- **Multimodal Fusion**: Fuse vision (face tracking) + audio + text for richer affect
- **Learning from Demonstration**: Imitation learning for gesture style transfer
- **Social Force Model**: Proxemics-aware navigation + gesture
- **Cross-Robot Retargeting**: Universal motion description → per-robot IK solver