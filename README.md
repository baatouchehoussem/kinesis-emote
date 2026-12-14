# Kinesis-Emote

> **Affective & Speech-Driven Procedural Motion Engine for Humanoid & Social Robots**  
> *ROS 2 Ready Middleware + Real-Time Digital Twin Simulator*

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![ROS 2](https://img.shields.io/badge/ROS%202-Humble%20%7C%20Iron%20%7C%20Jazzy-blue.svg)](https://docs.ros.org/)
[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://python.org/)
[![Status](https://img.shields.io/badge/Status-Active%20Development-green.svg)]()

---

## Problem Statement

Conversational robots today stand **completely static** while speaking—creating an uncanny, disengaging presence that undermines trust, rapport, and communication efficacy in human-robot interaction (HRI). Research in affective computing and social robotics consistently shows that **congruent nonverbal behavior** (gesture, gaze, posture, facial expression, micro-motion) is essential for:

- Perceived intelligence, warmth, and agency
- Speech comprehension and turn-taking coordination
- Emotional contagion and empathy
- Long-term user engagement and acceptance

**Kinesis-Emote** solves this by translating real-time **text sentiment, linguistic intent, and speech prosody/cadence** into smooth, biomechanically-plausible multi-joint kinematics—procedural gestures, facial expressions, gaze behaviors, and continuous micro-idle motion (breathing, postural sway, blink, microsaccades).

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         KINESIS-EMOTE PIPELINE                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐    ┌─────────────────────┐    ┌──────────────────────┐   │
│  │   INPUT      │    │  AFFECTIVE &        │    │  PROCEDURAL          │   │
│  │   LAYER      │───▶│  PROSODY PARSER     │───▶│  KINEMATICS          │   │
│  │              │    │                     │    │  SYNTHESIZER         │   │
│  │ • Text       │    │ • Sentiment (V/A/D) │    │                      │   │
│  │ • Speech     │    │ • Intent Classifier │    │ • Emotional State    │   │
│  │ • Audio      │    │ • Prosody Extractor │    │   Modulation         │   │
│  │ • Context    │    │ • Linguistic Feats  │    │ • Micro-Idle Layer   │   │
│  └──────────────┘    └─────────────────────┘    │ • Gesture Lexicon    │   │
│                                                  │ • Gaze Coordination  │   │
│                                                  └──────────┬───────────┘   │
│                                                             │             │
│                          ┌──────────────────────────────────┼──────────┐  │
│                          ▼                                  ▼          ▼  │
│                   ┌───────────────┐               ┌─────────────────┐    │
│                   │   ROS 2       │               │  DIGITAL TWIN   │    │
│                   │   BRIDGE      │               │  SIMULATOR      │    │
│                   │               │               │                 │    │
│                   │ • JointTraj   │               │ • Three.js/     │    │
│                   │ • EmoteState  │               │   Canvas 2.5D   │    │
│                   │ • ProsodyFeat │               │ • WebSocket     │    │
│                   │ • Services    │               │ • Web Speech    │    │
│                   └───────────────┘               │   API TTS Sync  │    │
│                                                   └─────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4-Stage Pipeline Architecture

### Stage 1: Input Layer
| Modality | Source | Format |
|----------|--------|--------|
| **Text** | Chat/TTS/LLM | Raw string + optional SSML |
| **Speech** | Microphone/ROS 2 `audio_common_msgs/AudioData` | 16-48 kHz PCM |
| **Context** | Dialogue manager | Speaker ID, history, robot morphology |

### Stage 2: Affective & Prosody Parser
| Module | Output | Method |
|--------|--------|--------|
| **Sentiment Analyzer** | Valence ∈ [-1,1], Arousal ∈ [0,1], Dominance ∈ [0,1] | Transformer (DistilBERT/XLMR) |
| **Intent Classifier** | `statement`, `question`, `exclamation`, `greeting`, `farewell`, `hesitation` | Zero-shot NLI |
| **Prosody Extractor** | F0 contour, energy, speech rate, pauses, voice quality | Librosa / Praat / OpenSMILE |
| **Linguistic Features** | Emphasis tokens, rhetorical markers, syllable stress | spaCy + custom rules |

### Stage 3: Procedural Kinematics Synthesizer
```mermaid
graph TD
    A[Emotional State] --> B[Micro-Idle Layer]
    A --> C[Gesture Lexicon]
    A --> D[Gaze Coordination]
    B --> E[Joint Trajectory Composer]
    C --> E
    D --> E
    E --> F[ROS 2 JointTrajectory]
    E --> G[Digital Twin Frames]
```

**Micro-Idle Layer** (continuous, always-on, priority: background)
- **Breathing**: Thoracic expansion → shoulder lift → head micro-nod (0.1–0.3 Hz)
- **Postural Sway**: COP shift → ankle/hip strategy (0.05–0.1 Hz)
- **Blink Reflex**: Log-normal interval (2–10 s), synchronous closure
- **Microsaccades**: Gaze jitter during fixation (0.5–2°)

**Gesture Lexicon** (event-driven, speech-synchronous, priority: high)
| Class | Trigger | Joints | Example |
|-------|---------|--------|---------|
| **Beat** | Pitch accent, emphasis | Wrist/elbow/shoulder | "I *really* like it" |
| **Deictic** | Demonstratives, spatial refs | Arm + index finger | "Look at *that*" |
| **Iconic** | Shape/size/spatial desc. | Both arms, torso | "It was *this big*" |
| **Metaphoric** | Abstract concepts | Torso lean, hand config | "The *weight* of it" |
| **Affect Display** | Valence/Arousal peaks | Face, upper body | Smile, brow furrow |

**Gaze Coordination**
- Mutual gaze: 60–70% listening, 40–50% speaking
- Aversion on cognitive load (thinking)
- Minimum-jerk saccades, smooth pursuit gain 0.85

### Stage 4: Output Adapters
| Adapter | Format | Transport | Rate |
|---------|--------|-----------|------|
| **ROS 2 Bridge** | `trajectory_msgs/JointTrajectory` + custom msgs | DDS (Fast DDS/Cyclone) | 100 Hz |
| **Digital Twin** | JSON frame buffer | WebSocket / WebRTC | 60 Hz |
| **Telemetry** | `kinesis_emote_msgs/EmoteState` | ROS 2 + WS mirror | 100 Hz |

---

## Supported Emotional & Conversational States

| State | Valence | Arousal | Velocity | Amplitude | Gaze | Micro-Idle Character |
|-------|---------|---------|----------|-----------|------|---------------------|
| **Joy** | +0.8 | +0.7 | 1.3× | 1.4× | Wide, frequent saccades | Bouncy breathing, upward posture |
| **Curiosity** | +0.3 | +0.5 | 1.1× | 1.1× | Head tilt, sustained fixation | Increased microsaccades |
| **Emphasis** | +0.2 | +0.6 | 2.0× (burst) | 1.6× (peaks) | Locked on interlocutor | Suppressed during beats |
| **Calm** | +0.1 | -0.3 | 0.7× | 0.6× | Soft, slow drift | Deep, slow breathing |
| **Thinking** | 0.0 | -0.1 | 0.5× | 0.3× | Averted (up/right) | Freeze micro-idle, blink suppression |
| **Alert** | -0.2 | +0.8 | 1.5× | 1.2× (rigid) | Wide scan, rapid saccades | Tensed posture, shallow breathing |

> **Modulation is continuous**—states blend via valence/arousal space, not discrete switches.

---

## Quickstart

### Prerequisites
- **ROS 2** (Humble/Iron/Jazzy) + `ros-humble-trajectory-msgs` `ros-humble-std-msgs`
- **Python** 3.10+
- **Node.js** 18+ (for Digital Twin simulator)
- **Git**

### 1. Clone & Build ROS 2 Workspace
```bash
# Clone
git clone https://github.com/baatouchehoussem/kinesis-emote.git
cd kinesis-emote

# Build ROS 2 packages
cd ros2_bridge
colcon build --symlink-install --packages-select kinesis_emote_msgs kinesis_emote_bridge
source install/setup.bash
```

### 2. Run the ROS 2 Bridge
```bash
# Terminal 1: Start the bridge (default: Pepper morphology)
ros2 run kinesis_emote_bridge kinesis_emote_bridge

# Terminal 2: Send a test utterance
ros2 topic pub /kinesis_emote/text_input std_msgs/msg/String "data: \"Hello! I'm so happy to see you today.\""

# Terminal 3: Monitor output trajectory
ros2 topic echo /kinesis_emote/joint_trajectory

# Terminal 4: Monitor emote state telemetry
ros2 topic echo /kinesis_emote/emote_state
```

### 3. Call the Synthesis Service Directly
```bash
ros2 service call /kinesis_emote/synthesize_motion kinesis_emote_msgs/srv/SynthesizeMotion "
utterance: 'Wait, let me think about that...'
target_valence: 0.0
target_arousal: 0.1
robot_morphology: 'pepper'
"
```

### 4. Run the Digital Twin Simulator (Browser)
```bash
cd simulator
npm install
npm run dev
# Open http://localhost:5173 in browser
# Click "Connect" → Type utterance → Watch robot move!
```

### 5. Switch Robot Morphology
```bash
# Via parameter (restart bridge)
ros2 run kinesis_emote_bridge kinesis_emote_bridge --ros-args -p robot_morphology:=unitree_h1

# Or via service at runtime
ros2 service call /kinesis_emote/synthesize_motion kinesis_emote_msgs/srv/SynthesizeMotion "
utterance: 'Hello from Unitree H1!'
robot_morphology: 'unitree_h1'
"
```

---

## Repository Structure

```
kinesis-emote/
├── engine/                      # Core affective motion engine (Rust/Python)
│   ├── src/
│   │   ├── parser/              # Sentiment, intent, prosody, linguistic
│   │   ├── synthesizer/         # Micro-idle, gestures, gaze, blending
│   │   ├── morphology/          # URDF-driven retargeting, IK
│   │   └── pipeline.rs          # End-to-end orchestration
│   ├── Cargo.toml / pyproject.toml
│   └── tests/
├── simulator/                   # Browser-based Digital Twin
│   ├── src/
│   │   ├── renderer/            # Three.js / Canvas 2.5D rig
│   │   ├── websocket/           # Real-time frame stream client
│   │   ├── tts/                 # Web Speech API synchronization
│   │   ├── ui/                  # Debug overlay, controls, telemetry
│   │   └── models/              # GLTF robot models (Pepper, H1, custom)
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── ros2_bridge/                 # ROS 2 integration
│   ├── kinesis_emote_msgs/      # Custom .msg/.srv definitions
│   │   ├── msg/
│   │   │   ├── JointTrajectoryExt.msg
│   │   │   ├── EmoteState.msg
│   │   │   └── ProsodyFeatures.msg
│   │   ├── srv/
│   │   │   ├── SynthesizeMotion.srv
│   │   │   └── SetEmotionalState.srv
│   │   ├── CMakeLists.txt
│   │   └── package.xml
│   ├── kinesis_emote_bridge/    # Python bridge node
│   │   ├── kinesis_emote_bridge.py
│   │   ├── setup.py
│   │   └── package.xml
│   └── README.md
├── configs/                     # YAML configuration
│   ├── pipeline.yaml            # Pipeline hyperparameters
│   └── morphology/              # Robot-specific joint maps
│       ├── pepper.yaml
│       ├── unitree_h1.yaml
│       └── custom_template.yaml
├── docs/                        # Architecture & mapping docs
│   ├── architecture.md          # Pipeline, message schemas, data contracts
│   └── emotional_kinematics_mapping.md  # Joint-level modulation tables
├── .github/workflows/           # CI/CD (lint, test, build)
├── .gitignore
├── LICENSE
└── README.md
```

---

## Configuration

### Pipeline Parameters (`configs/pipeline.yaml`)
```yaml
parser:
  sentiment_model: "distilbert-base-uncased-finetuned-sst-2-english"
  prosody_backend: "librosa"

synthesizer:
  micro_idle_enabled: true
  gesture_blending: "additive"   # additive | override | weighted
  crossfade_duration_ms: 150

output:
  ros2_domain_id: 0
  websocket_port: 8080
  frame_rate: 60
  trajectory_rate: 100
```

### Robot Morphology (`configs/morphology/<robot>.yaml`)
```yaml
name: "pepper"
joint_map:
  head_yaw: "HeadYaw"
  head_pitch: "HeadPitch"
  l_shoulder_pitch: "LShoulderPitch"
  # ...
limits:
  HeadYaw: [-2.085, 2.085]
  # ...
idle_groups:
  breathing: ["HeadPitch", "LShoulderPitch", "RShoulderPitch"]
  postural_sway: ["HipRoll", "HipPitch"]
```

---

## ROS 2 Interface Reference

### Topics
| Topic | Type | Direction | Description |
|-------|------|-----------|-------------|
| `/kinesis_emote/joint_trajectory` | `kinesis_emote_msgs/msg/JointTrajectoryExt` | Pub | Extended trajectory with affective metadata |
| `/kinesis_emote/emote_state` | `kinesis_emote_msgs/msg/EmoteState` | Pub | High-level affective telemetry (100 Hz) |
| `/kinesis_emote/prosody_features` | `kinesis_emote_msgs/msg/ProsodyFeatures` | Pub | Extracted prosody from audio |
| `/kinesis_emote/text_input` | `std_msgs/String` | Sub | Text utterance to synthesize |
| `/kinesis_emote/prosody_input` | `kinesis_emote_msgs/msg/ProsodyFeatures` | Sub | External prosody (e.g., from audio node) |

### Services
| Service | Request | Response | Description |
|---------|---------|----------|-------------|
| `/kinesis_emote/synthesize_motion` | `SynthesizeMotion.Request` | `SynthesizeMotion.Response` | Synthesize trajectory from text + affective targets |
| `/kinesis_emote/set_emotional_state` | `SetEmotionalState.Request` | `SetEmotionalState.Response` | Directly set emotional state (for BT/behavior tree) |

### Custom Messages
```text
# kinesis_emote_msgs/msg/JointTrajectoryExt.msg
std_msgs/Header header
trajectory_msgs/JointTrajectory trajectory
float32 valence
float32 arousal
string intent_label
string emotional_state
bool is_micro_idle
uint32 sequence_id

# kinesis_emote_msgs/msg/EmoteState.msg
std_msgs/Header header
float32 valence
float32 arousal
float32 dominance
string intent
string emotional_state
float32[6] gaze_target_xyz
float32[12] micro_idle_amplitude
uint32 gesture_active_flags
```

---

## Digital Twin WebSocket Protocol

**Connect**: `ws://localhost:8080`

### Server → Client (Frame @ 60 Hz)
```json
{
  "type": "frame",
  "payload": {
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
}
```

### Client → Server (Control)
```json
{"type": "speak", "utterance": "Hello!", "valence": 0.5, "arousal": 0.3}
{"type": "set_state", "state": "thinking"}
{"type": "set_morphology", "robot": "pepper"}
```

---

## Extending Kinesis-Emote

### Add a New Robot Morphology
1. Copy `configs/morphology/custom_template.yaml` → `configs/morphology/my_robot.yaml`
2. Fill in `joint_map`, `limits`, `idle_groups`
3. Add GLTF model to `simulator/public/models/my_robot.glb`
4. Register in `configs/pipeline.yaml` or pass via service

### Add a New Gesture Class
1. Define trajectory template in `engine/src/synthesizer/gesture_lexicon.rs`
2. Add trigger rules in `engine/src/parser/linguistic_features.rs`
3. Register in blending priority system

### Add a New Emotional State
1. Define V/A/D coordinates and modulation params in `configs/pipeline.yaml`
2. Add entry in `emotional_kinematics_mapping.md`
3. Update `valence_arousal_to_state()` mapping

---

## Performance Targets

| Metric | Target | Notes |
|--------|--------|-------|
| End-to-end latency (text → trajectory) | < 50 ms | Excludes TTS |
| Trajectory update rate | 100 Hz | ROS 2 real-time executor |
| Digital Twin frame rate | 60 Hz | Browser vsync |
| CPU (idle + speech) | < 15% | Raspberry Pi 4 / Jetson Orin |
| Memory footprint | < 200 MB | Including models |
| Determinism | ROS 2 real-time compatible | Lock-free hot path |

---

## Roadmap

### Phase 1 ✅ (Completed)
- [x] Repository scaffolding & architecture docs
- [x] ROS 2 message/service definitions
- [x] Reference bridge node (Python)
- [x] Morphology configs (Pepper, Unitree H1)
- [x] Emotional-kinematics mapping tables

### Phase 2 ✅ (Completed)
- [x] Browser-native affective & prosody engine (EN/FR/AR)
- [x] Sentiment, intent, and prosody analysis
- [x] Procedural micro-idle synthesizer (breathing, sway, blink, microsaccades)
- [x] Gesture lexicon with priority-based blending (beat, deictic, iconic)
- [x] Gaze coordination with smooth pursuit and saccades
- [x] Procedural 3D articulated robot rig (Pepper 25-DOF, Unitree H1 27-DOF)
- [x] Web Speech API TTS with word-boundary synchronization
- [x] Telemetry & ROS 2 Inspector Drawer with live JSON stream
- [x] Static web app build (Vite) - Vercel/Cloudflare Pages ready

### Phase 3 (Next)
- [ ] Rust core engine with Python bindings (PyO3)
- [ ] Transformer-based sentiment/intent models (DistilBERT, XLM-RoBERTa)
- [ ] Audio prosody extraction (librosa/Praat integration)
- [ ] ROS 2 Control hardware interface
- [ ] Behavior tree integration (BT.CPP / py_trees)

### Phase 4
- [ ] Real robot deployment (Pepper, Unitree H1, custom)
- [ ] Multimodal fusion (vision + audio + text)
- [ ] Learning from demonstration (gesture style transfer)
- [ ] Cross-robot motion retargeting (URDF-driven IK)

---

## Web Simulator Deployment

The Digital Twin simulator builds as a static web application deployable to any static hosting:

### Local Development
```bash
cd simulator
npm install
npm run dev      # Starts dev server at http://localhost:5173
```

### Production Build
```bash
cd simulator
npm run build    # Outputs to simulator/dist/
```

### Deploy to Vercel
```bash
cd simulator
npx vercel --prod
# Or connect GitHub repo to Vercel for automatic deployments
```

### Deploy to Cloudflare Pages
```bash
# Build output directory: simulator/dist
# Build command: npm run build
# Connect repository to Cloudflare Pages
```

### Deploy to Netlify
```bash
# Build command: cd simulator && npm run build
# Publish directory: simulator/dist
```

### Docker Deployment
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app/simulator
COPY simulator/package*.json ./
RUN npm ci
COPY simulator/ ./
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/simulator/dist /usr/share/nginx/html
COPY simulator/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

---

## Quickstart: Interactive Web Simulator

### 1. Launch the Simulator
```bash
cd kinesis-emote/simulator
npm install
npm run dev
# Opens http://localhost:5173
```

### 2. Test Multilingual Phrases
- Select language: **English**, **Français**, or **العربية**
- Click preset phrase buttons or type custom text
- Press **Speak** or hit **Enter**
- Watch the robot express emotions through gesture, gaze, and micro-idle motion

### 3. Override Emotional State
Click emotion buttons (Joy, Curiosity, Emphasis, Calm, Thinking, Alert, Neutral) to force a specific affective state.

### 4. Switch Robot Morphology
Open the **Telemetry Drawer** (top-right panel button) → Select **Pepper (25-DOF)** or **Unitree H1 (27-DOF)**

### 5. Inspect ROS 2 Messages
Open the Telemetry Drawer → View live `JointTrajectory` JSON output compatible with ROS 2 `trajectory_msgs/JointTrajectory`

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/amazing-feature`
3. Commit changes: `git commit -m 'feat: add amazing feature'`
4. Push to branch: `git push origin feat/amazing-feature`
5. Open a Pull Request

### Commit Convention
Follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` new feature
- `fix:` bug fix
- `docs:` documentation
- `refactor:` code restructuring
- `test:` test additions
- `chore:` maintenance

---

## License

Distributed under the **MIT License**. See `LICENSE` for details.

```
MIT License

Copyright (c) 2024 baatouchehoussem

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## Citation

If you use Kinesis-Emote in research, please cite:

```bibtex
@software{kinesis_emote,
  author = {Baatouche, Houssem},
  title = {Kinesis-Emote: Affective & Speech-Driven Procedural Motion Engine for Humanoid & Social Robots},
  year = {2024},
  url = {https://github.com/baatouchehoussem/kinesis-emote},
  license = {MIT}
}
```

---

## Acknowledgments

- **Affective Computing**: Picard (1997), Cowie et al. (2001)
- **Social Robotics**: Breazeal (2003), Mutlu et al. (2006)
- **Gesture Research**: McNeill (1992), Kendon (2004)
- **ROS 2**: Open Robotics & community
- **Digital Twin**: Three.js, Web Speech API, WebRTC communities

---

**Made with ❤️ for the HRI & Robotics Community**

*Kinesis-Emote — Because robots shouldn't just speak. They should **express**.*