# High-level affective state for telemetry
std_msgs/Header header
float32 valence
float32 arousal
float32 dominance
string intent
string emotional_state
float32[6] gaze_target_xyz  # x, y, z, confidence, timestamp, reserved
float32[12] micro_idle_amplitude  # per-joint group: [breathing, sway, blink, microsaccade, head_micro, torso_micro, l_arm_micro, r_arm_micro, l_leg_micro, r_leg_micro, face_micro, reserved]
uint32 gesture_active_flags  # bitfield: 0=beat, 1=deictic, 2=iconic, 3=metaphoric, 4=affect_display, 5-31=reserved