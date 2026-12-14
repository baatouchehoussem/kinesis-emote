# Emotional-Kinematics Mapping Tables

## Joint Group Definitions

| Group | Joints | Primary Function |
|-------|--------|------------------|
| **Head** | head_yaw, head_pitch | Gaze direction, social attention |
| **Face** | brow_inner, brow_outer, eyelid_upper, eyelid_lower, mouth_corner, jaw | Facial expression |
| **Torso** | torso_yaw, torso_pitch, torso_roll | Postural lean, breathing expansion |
| **L_Arm** | l_shoulder_pitch, l_shoulder_roll, l_elbow_yaw, l_elbow_roll, l_wrist_yaw | Left gesture, manipulation |
| **R_Arm** | r_shoulder_pitch, r_shoulder_roll, r_elbow_yaw, r_elbow_roll, r_wrist_yaw | Right gesture, manipulation |
| **L_Leg** | l_hip_yaw, l_hip_roll, l_hip_pitch, l_knee, l_ankle_pitch, l_ankle_roll | Stance, balance, locomotion |
| **R_Leg** | r_hip_yaw, r_hip_roll, r_hip_pitch, r_knee, r_ankle_pitch, r_ankle_roll | Stance, balance, locomotion |

---

## Emotional State → Joint Modulation Parameters

### Base Modulation (applied to all active motions)

| Parameter | Joy | Curiosity | Emphasis | Calm | Thinking | Alert |
|-----------|-----|-----------|----------|------|----------|-------|
| **velocity_scale** | 1.30 | 1.10 | 1.80 (burst) | 0.70 | 0.50 | 1.50 |
| **amplitude_scale** | 1.40 | 1.10 | 1.60 (peaks) | 0.60 | 0.30 | 1.20 |
| **attack_time** | 0.15s | 0.25s | 0.05s | 0.50s | 0.80s | 0.10s |
| **decay_time** | 0.40s | 0.50s | 0.20s | 1.00s | 1.50s | 0.30s |
| **oscillation_freq** | 1.2× | 1.0× | 0.8× | 0.6× | 0.3× | 1.5× |

---

## Micro-Idle Motion Parameters by State

### Breathing Cycle (Thoracic Expansion)
| Parameter | Joy | Curiosity | Emphasis | Calm | Thinking | Alert |
|-----------|-----|-----------|----------|------|----------|-------|
| **frequency (Hz)** | 0.25 | 0.20 | 0.30 (shallow) | 0.12 | 0.08 (suppressed) | 0.35 (shallow) |
| **torso_pitch amplitude (rad)** | 0.08 | 0.05 | 0.03 | 0.12 | 0.02 | 0.02 |
| **shoulder_pitch amplitude (rad)** | 0.06 | 0.04 | 0.02 | 0.08 | 0.01 | 0.01 |
| **head_pitch coupling** | 0.3× | 0.2× | 0.1× | 0.4× | 0.05× | 0.05× |
| **phase_offset (rad)** | 0.0 | 0.2 | 0.5 | 0.0 | π | π/2 |

### Postural Sway (COP Shift)
| Parameter | Joy | Curiosity | Emphasis | Calm | Thinking | Alert |
|-----------|-----|-----------|----------|------|----------|-------|
| **frequency (Hz)** | 0.08 | 0.06 | 0.04 (stiff) | 0.05 | 0.02 (freeze) | 0.03 (tense) |
| **ankle_pitch amplitude (rad)** | 0.04 | 0.03 | 0.01 | 0.05 | 0.005 | 0.01 |
| **hip_pitch amplitude (rad)** | 0.03 | 0.02 | 0.01 | 0.04 | 0.005 | 0.01 |
| **torso_roll coupling** | 0.2× | 0.15× | 0.05× | 0.25× | 0.0× | 0.1× |

### Blink Reflex
| Parameter | Joy | Curiosity | Emphasis | Calm | Thinking | Alert |
|-----------|-----|-----------|----------|------|----------|-------|
| **mean_interval (s)** | 3.5 | 4.0 | 2.5 (suppressed) | 6.0 | 8.0 (suppressed) | 2.0 |
| **closure_duration (ms)** | 150 | 180 | 100 | 200 | 250 | 120 |
| **synchrony** | 0.95 | 0.90 | 0.99 | 0.95 | 0.99 | 0.98 |

### Microsaccades (during fixation)
| Parameter | Joy | Curiosity | Emphasis | Calm | Thinking | Alert |
|-----------|-----|-----------|----------|------|----------|-------|
| **rate (Hz)** | 2.5 | 3.0 | 1.0 | 1.5 | 0.5 | 4.0 |
| **amplitude (deg)** | 1.2 | 1.5 | 0.5 | 0.8 | 0.3 | 2.0 |
| **direction_bias** | random | upward | center | random | upward-right | scan pattern |

---

## Gesture Lexicon → Joint Trajectories

### Beat Gesture (Syllable-Synchronous)
```yaml
trigger: emphasis_token | pitch_accent
joints: [l_shoulder_pitch, l_elbow_roll, l_wrist_yaw]  # or right/both
trajectory:
  - t: 0.0,   pos: [0.0, 0.0, 0.0]      # rest
  - t: 0.08,  pos: [-0.3, 0.4, 0.2]     # acceleration (attack)
  - t: 0.15,  pos: [-0.5, 0.6, 0.3]     # peak (emphasis)
  - t: 0.30,  pos: [-0.2, 0.2, 0.1]     # decay
  - t: 0.50,  pos: [0.0, 0.0, 0.0]      # return
modulation:
  joy:        amplitude ×1.4, velocity ×1.3
  curiosity:  amplitude ×1.1, velocity ×1.1
  emphasis:   amplitude ×1.8, velocity ×2.0, hold_peak 0.1s
  calm:       amplitude ×0.6, velocity ×0.7
  thinking:   suppressed
  alert:      amplitude ×1.2, velocity ×1.5, rigid
```

### Deictic Point (Index Finger Extension)
```yaml
trigger: demonstrative_pronoun | spatial_reference
joints: [r_shoulder_pitch, r_shoulder_roll, r_elbow_pitch, r_wrist_yaw, r_index]
trajectory:
  - t: 0.0,   pos: [0.2, -0.1, 0.0, 0.0, 0.0]
  - t: 0.25,  pos: [-0.8, 0.3, -1.2, 0.1, 1.5]  # full extension
  - t: 0.80,  hold (gaze-locked)
  - t: 1.0,   pos: [0.2, -0.1, 0.0, 0.0, 0.0]   # retract
modulation:
  joy:        bouncy retract, slight overshoot
  curiosity:  slower extension, head tilt coupling
  emphasis:   ballistic, locked gaze
  calm:       smooth, fluid
  thinking:   suppressed (internal reference only)
  alert:      rapid, rigid, defensive posture
```

### Iconic Shape (Two-Handed Spatial Outline)
```yaml
trigger: shape_descriptor | size_comparison
joints: [l_shoulder_pitch, l_shoulder_roll, l_elbow, r_shoulder_pitch, r_shoulder_roll, r_elbow]
trajectory: parametric_curve(semantic_shape)  # circle, box, line, spiral
modulation:
  joy:        expansive, both arms wide
  curiosity:  exploratory, one hand traces
  emphasis:   sharp corners, held vertices
  calm:       slow, continuous flow
  thinking:   internal (micro-gesture, amplitude ×0.1)
  alert:      protective (arms closer to torso)
```

### Affect Display (Face + Upper Body)
```yaml
trigger: valence_arousal_peak | emotional_keyword
face:
  joy:        brow_outer↑, mouth_corner↑↑, jaw↓ (open smile)
  curiosity:  brow_inner↑, brow_outer↑, slight head_tilt
  emphasis:   brow_inner↓, brow_outer↓, mouth_corner→ (tight)
  calm:       brow_neutral, mouth_corner↑ (soft), eyelid↓ (relaxed)
  thinking:   brow_inner↑, brow_outer↓, gaze_averted
  alert:      brow_inner↓↓, brow_outer↓, eyelid↑↑, mouth_corner↓
upper_body:
  joy:        torso_pitch↓ (open), shoulders↓ (relaxed)
  curiosity:  torso_yaw± (inquisitive lean)
  emphasis:   torso_pitch↑ (forward lean), shoulders↑ (tension)
  calm:       torso_neutral, shoulders↓↓
  thinking:   torso_pitch↑ (slight), freeze
  alert:      torso_roll± (scan), shoulders↑↑ (tense)
```

---

## Gaze Coordination Parameters

| Parameter | Joy | Curiosity | Emphasis | Calm | Thinking | Alert |
|-----------|-----|-----------|----------|------|----------|-------|
| **mutual_gaze_ratio** | 0.55 | 0.50 | 0.70 | 0.45 | 0.15 | 0.30 |
| **gaze_aversion_angle (deg)** | 15 | 25 | 5 | 20 | 45 (up-right) | 30 (scan) |
| **saccade_velocity (deg/s)** | 500 | 400 | 600 | 300 | 200 | 700 |
| **fixation_duration (ms)** | 800 | 1200 | 500 | 1500 | 300 | 400 |
| **smooth_pursuit_gain** | 0.9 | 0.8 | 0.95 | 0.85 | 0.5 | 0.9 |
| **vergence_response** | fast | medium | fast | slow | slow | fast |

---

## Prosody → Motion Mapping Rules

| Prosodic Feature | Kinematic Effect |
|------------------|------------------|
| **Pitch accent (F0 peak)** | Beat gesture on accented syllable |
| **Pitch rise (question)** | Head tilt + brow raise + rising intonation gesture |
| **Pitch fall (statement)** | Head nod + settling gesture |
| **Energy burst** | Gesture amplitude spike, micro-idle suppression |
| **Speech rate increase** | Gesture velocity scale ↑, cycle frequency ↑ |
| **Pause > 500ms** | Gesture hold → micro-idle resume → gaze shift |
| **Filled pause ("um", "uh")** | Thinking micro-gesture (tempo: 0.5×) |
| **Lengthened vowel** | Gesture sustain (hold peak) |
| **Creaky voice** | Tense posture, reduced amplitude |
| **Breathy voice** | Expanded breathing cycle, open posture |

---

## Morphology-Specific Retargeting

### Pepper / NAO (25 DOF upper body)
- No legs → postural sway mapped to torso_roll + hip_roll
- No individual fingers → deictic uses whole hand orientation
- Face: LED matrix → eyebrow/mouth patterns via LED animation

### Unitree H1 / G1 (19-27 DOF full body)
- Full leg DOFs → natural postural sway + weight shift
- 3-DOF hands → individual finger control for iconic gestures
- Head: 2-DOF neck + optional eye DOFs

### Custom Morphology (URDF-driven)
```yaml
retargeting:
  source_groups: [head, face, torso, l_arm, r_arm, l_leg, r_leg]
  target_chains:
    head: [neck_yaw, neck_pitch]
    face: [brow_l, brow_r, lid_l, lid_r, mouth_l, mouth_r, jaw]
    l_arm: [l_shoulder_*, l_elbow_*, l_wrist_*, l_finger_*]
    r_arm: [r_shoulder_*, r_elbow_*, r_wrist_*, r_finger_*]
    torso: [spine_*, torso_*]
    l_leg: [l_hip_*, l_knee, l_ankle_*]
    r_leg: [r_hip_*, r_knee, r_ankle_*]
  ik_solver: "trac_ik"  # or "kdl", "pinocchio"
  collision_avoidance: true
```

---

## Blending & Priority System

```
Priority 0 (highest): Safety / Collision Avoidance / Emergency Stop
Priority 1:          Reflexive (blink, startle, protective)
Priority 2:          Speech-synchronous (beat, deictic, prosody-driven)
Priority 3:          Expressive (affect display, iconic, metaphoric)
Priority 4:          Gaze coordination (mutual gaze, saccades)
Priority 5:          Micro-idle (breathing, sway, microsaccades)  ← always running
Priority 6 (lowest):  Default rest pose
```

**Blending**: Additive for compatible DOFs (e.g., breathing + beat gesture on different joints), override for conflicting DOFs (e.g., gaze vs. thinking aversion on head_yaw). Weighted crossfade (150 ms) on priority transitions.

---

## Validation Test Vectors

| Input | Expected Output |
|-------|-----------------|
| "I'm so happy to see you!" (joy, high arousal) | Beat gestures on "happy", "see", "you"; open posture; smile; fast breathing; mutual gaze 60% |
| "Hmm, let me think..." (thinking, low arousal) | Gaze aversion up-right; freeze micro-idle; brow furrow; slow blink; micro-gesture on "think" |
| "LOOK AT THIS!" (emphasis, high arousal) | Ballistic deictic point; locked gaze; forward lean; suppressed breathing; rigid posture |
| "Okay... sure." (calm, low arousal) | Slow head nod; soft smile; deep breathing; long fixations; minimal gesture |
| "Wait, what was that?" (alert, rising) | Rapid head saccade; wide eyes; tense shoulders; shallow breathing; scan pattern |
| "That's interesting..." (curiosity, medium) | Head tilt; sustained fixation; exploratory gesture; slightly elevated breathing; microsaccades ↑ |