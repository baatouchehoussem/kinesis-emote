# Extended JointTrajectory with affective metadata
std_msgs/Header header
trajectory_msgs/JointTrajectory trajectory
float32 valence
float32 arousal
string intent_label
string emotional_state
bool is_micro_idle
uint32 sequence_id