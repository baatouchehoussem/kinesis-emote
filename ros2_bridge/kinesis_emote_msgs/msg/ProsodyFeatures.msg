# Extracted prosodic features from speech audio
std_msgs/Header header
float32 mean_f0_hz
float32 f0_std_hz
float32 f0_range_hz
float32 mean_energy_db
float32 energy_std_db
float32 speech_rate_syllables_per_sec
float32 pause_duration_ms
float32[10] f0_contour_samples  # normalized time-warped F0 contour
float32[10] energy_contour_samples  # normalized energy contour
bool has_pitch_accent
bool is_question_inflection
bool has_creaky_voice
bool has_breathy_voice