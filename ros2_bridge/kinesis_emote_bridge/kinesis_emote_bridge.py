#!/usr/bin/env python3
"""
Kinesis-Emote ROS 2 Bridge Node

Reference implementation showing how Kinesis-Emote integrates with ROS 2.
This node:
1. Subscribes to text/speech input topics
2. Calls the Kinesis-Emote engine (via gRPC/HTTP/local library)
3. Publishes JointTrajectory for robot execution
4. Publishes EmoteState for telemetry/visualization
5. Provides services for direct motion synthesis and state control
"""

import rclpy
from rclpy.node import Node
from rclpy.qos import QoSProfile, ReliabilityPolicy, HistoryPolicy, DurabilityPolicy
from rclpy.callback_groups import ReentrantCallbackGroup

from std_msgs.msg import String, Header
from trajectory_msgs.msg import JointTrajectory, JointTrajectoryPoint
from builtin_interfaces.msg import Duration

from kinesis_emote_msgs.msg import JointTrajectoryExt, EmoteState, ProsodyFeatures
from kinesis_emote_msgs.srv import SynthesizeMotion, SetEmotionalState

import json
import time
import threading
from dataclasses import dataclass
from typing import Optional, Dict, List
from enum import Enum


class EmotionalState(Enum):
    NEUTRAL = "neutral"
    JOY = "joy"
    CURIOSITY = "curiosity"
    EMPHASIS = "emphasis"
    CALM = "calm"
    THINKING = "thinking"
    ALERT = "alert"


@dataclass
class RobotMorphology:
    name: str
    joint_names: List[str]
    joint_limits: Dict[str, tuple]  # (min, max) in radians
    idle_groups: Dict[str, List[str]]


# Default morphologies (subset for reference)
MORPHOLOGIES = {
    "pepper": RobotMorphology(
        name="pepper",
        joint_names=[
            "HeadYaw", "HeadPitch",
            "LShoulderPitch", "LShoulderRoll", "LElbowYaw", "LElbowRoll", "LWristYaw",
            "RShoulderPitch", "RShoulderRoll", "RElbowYaw", "RElbowRoll", "RWristYaw",
            "HipRoll", "HipPitch", "KneePitch"
        ],
        joint_limits={
            "HeadYaw": (-2.085, 2.085),
            "HeadPitch": (-0.672, 0.514),
            "LShoulderPitch": (-2.085, 2.085),
            "LShoulderRoll": (-0.314, 1.326),
            "LElbowYaw": (-2.085, 2.085),
            "LElbowRoll": (-1.544, -0.034),
            "LWristYaw": (-1.823, 1.823),
            "RShoulderPitch": (-2.085, 2.085),
            "RShoulderRoll": (-1.326, 0.314),
            "RElbowYaw": (-2.085, 2.085),
            "RElbowRoll": (0.034, 1.544),
            "RWristYaw": (-1.823, 1.823),
            "HipRoll": (-0.349, 0.349),
            "HipPitch": (-1.047, 0.523),
            "KneePitch": (-0.087, 2.181),
        },
        idle_groups={
            "breathing": ["HeadPitch", "LShoulderPitch", "RShoulderPitch"],
            "sway": ["HipRoll", "HipPitch"],
        }
    ),
    "unitree_h1": RobotMorphology(
        name="unitree_h1",
        joint_names=[
            "head_yaw", "head_pitch",
            "left_shoulder_pitch", "left_shoulder_roll", "left_shoulder_yaw", "left_elbow", "left_wrist_roll", "left_wrist_pitch", "left_wrist_yaw",
            "right_shoulder_pitch", "right_shoulder_roll", "right_shoulder_yaw", "right_elbow", "right_wrist_roll", "right_wrist_pitch", "right_wrist_yaw",
            "waist_yaw", "waist_roll", "waist_pitch",
            "left_hip_yaw", "left_hip_roll", "left_hip_pitch", "left_knee", "left_ankle_pitch", "left_ankle_roll",
            "right_hip_yaw", "right_hip_roll", "right_hip_pitch", "right_knee", "right_ankle_pitch", "right_ankle_roll",
        ],
        joint_limits={},  # Load from URDF
        idle_groups={
            "breathing": ["waist_pitch", "left_shoulder_pitch", "right_shoulder_pitch", "head_pitch"],
            "sway": ["left_ankle_pitch", "right_ankle_pitch", "left_hip_pitch", "right_hip_pitch"],
        }
    ),
}


class KinesisEmoteEngine:
    """
    Placeholder for the actual Kinesis-Emote core engine.
    In production, this would be a Python binding to the Rust/C++ core,
    or a gRPC client to a separate engine process.
    """

    def __init__(self, morphology: RobotMorphology):
        self.morphology = morphology
        self.current_state = EmotionalState.NEUTRAL
        self.valence = 0.0
        self.arousal = 0.0
        self.dominance = 0.5
        self.sequence_id = 0
        self._micro_idle_phase = 0.0

    def set_morphology(self, morphology: RobotMorphology):
        self.morphology = morphology

    def synthesize(
        self,
        utterance: str,
        ssml: str = "",
        target_valence: float = 0.0,
        target_arousal: float = 0.0,
    ) -> tuple[JointTrajectory, EmoteState]:
        """
        Synthesize motion from utterance and affective targets.
        Returns (JointTrajectory, EmoteState).
        """
        self.sequence_id += 1
        self.valence = target_valence
        self.arousal = target_arousal

        # Determine emotional state from valence/arousal
        self.current_state = self._valence_arousal_to_state(target_valence, target_arousal)

        # Generate trajectory (placeholder - real engine does procedural synthesis)
        trajectory = self._generate_placeholder_trajectory(utterance)
        state = self._create_emote_state()

        return trajectory, state

    def set_emotional_state(
        self,
        state: EmotionalState,
        valence: float,
        arousal: float,
        dominance: float,
        transition_duration: float = 1.0,
    ) -> EmoteState:
        """Directly set emotional state (for idle/behavior tree control)."""
        self.current_state = state
        self.valence = valence
        self.arousal = arousal
        self.dominance = dominance
        return self._create_emote_state()

    def update_micro_idle(self, dt: float) -> EmoteState:
        """Update continuous micro-idle motion (called at control rate)."""
        self._micro_idle_phase += dt
        return self._create_emote_state()

    def _valence_arousal_to_state(self, valence: float, arousal: float) -> EmotionalState:
        """Map V-A space to discrete emotional state."""
        if arousal > 0.6 and valence > 0.3:
            return EmotionalState.JOY
        elif arousal > 0.5 and valence < -0.1:
            return EmotionalState.ALERT
        elif arousal > 0.4 and abs(valence) < 0.3:
            return EmotionalState.EMPHASIS
        elif arousal < 0.3 and valence > -0.1:
            return EmotionalState.CALM
        elif arousal < 0.3 and valence < -0.1:
            return EmotionalState.THINKING
        elif arousal > 0.3 and valence > 0.1:
            return EmotionalState.CURIOSITY
        return EmotionalState.NEUTRAL

    def _generate_placeholder_trajectory(self, utterance: str) -> JointTrajectory:
        """Generate a placeholder trajectory for demonstration."""
        traj = JointTrajectory()
        traj.header = Header()
        traj.header.stamp.sec = int(time.time())
        traj.header.stamp.nanosec = int((time.time() % 1) * 1e9)
        traj.header.frame_id = "base_link"
        traj.joint_names = self.morphology.joint_names

        # Simple 2-point trajectory: current -> target -> current
        duration = max(2.0, len(utterance) * 0.08)  # Rough estimate

        # Point 1: slight expressive pose
        point1 = JointTrajectoryPoint()
        point1.positions = [0.1 * (i % 3 - 1) for i in range(len(traj.joint_names))]
        point1.velocities = [0.0] * len(traj.joint_names)
        point1.accelerations = [0.0] * len(traj.joint_names)
        point1.time_from_start = Duration(sec=int(duration * 0.4), nanosec=int((duration * 0.4 % 1) * 1e9))

        # Point 2: return to neutral
        point2 = JointTrajectoryPoint()
        point2.positions = [0.0] * len(traj.joint_names)
        point2.velocities = [0.0] * len(traj.joint_names)
        point2.accelerations = [0.0] * len(traj.joint_names)
        point2.time_from_start = Duration(sec=int(duration), nanosec=int((duration % 1) * 1e9))

        traj.points = [point1, point2]
        return traj

    def _create_emote_state(self) -> EmoteState:
        """Create current EmoteState message."""
        state = EmoteState()
        state.header = Header()
        state.header.stamp.sec = int(time.time())
        state.header.stamp.nanosec = int((time.time() % 1) * 1e9)
        state.header.frame_id = "base_link"
        state.valence = self.valence
        state.arousal = self.arousal
        state.dominance = self.dominance
        state.intent = "statement"  # Would come from NLP
        state.emotional_state = self.current_state.value
        state.gaze_target_xyz = [0.5, 1.2, 0.8, 0.9, time.time(), 0.0]
        state.micro_idle_amplitude = [
            0.1 + 0.05 * (self._micro_idle_phase % 1),  # breathing
            0.02,  # sway
            0.0,   # blink (event-driven)
            0.5,   # microsaccade
            0.01,  # head_micro
            0.01,  # torso_micro
            0.0, 0.0, 0.0, 0.0, 0.0, 0.0
        ]
        state.gesture_active_flags = 0
        return state


class KinesisEmoteBridge(Node):
    def __init__(self):
        super().__init__('kinesis_emote_bridge')

        # Declare parameters
        self.declare_parameter('robot_morphology', 'pepper')
        self.declare_parameter('engine_mode', 'local')  # 'local', 'grpc', 'http'
        self.declare_parameter('micro_idle_rate', 100.0)  # Hz
        self.declare_parameter('trajectory_rate', 100.0)  # Hz

        morphology_name = self.get_parameter('robot_morphology').get_parameter_value().string_value
        self.morphology = MORPHOLOGIES.get(morphology_name, MORPHOLOGIES['pepper'])
        self.engine = KinesisEmoteEngine(self.morphology)

        # QoS profiles
        qos_reliable = QoSProfile(
            reliability=ReliabilityPolicy.RELIABLE,
            history=HistoryPolicy.KEEP_LAST,
            depth=10,
            durability=DurabilityPolicy.TRANSIENT_LOCAL
        )
        qos_best_effort = QoSProfile(
            reliability=ReliabilityPolicy.BEST_EFFORT,
            history=HistoryPolicy.KEEP_LAST,
            depth=10
        )

        # Callback group for concurrent service handling
        self.cb_group = ReentrantCallbackGroup()

        # Publishers
        self.trajectory_pub = self.create_publisher(
            JointTrajectoryExt,
            '/kinesis_emote/joint_trajectory',
            qos_reliable
        )
        self.emote_state_pub = self.create_publisher(
            EmoteState,
            '/kinesis_emote/emote_state',
            qos_best_effort
        )
        self.prosody_pub = self.create_publisher(
            ProsodyFeatures,
            '/kinesis_emote/prosody_features',
            qos_best_effort
        )

        # Subscribers
        self.text_sub = self.create_subscription(
            String,
            '/kinesis_emote/text_input',
            self.text_callback,
            10,
            callback_group=self.cb_group
        )
        self.prosody_sub = self.create_subscription(
            ProsodyFeatures,
            '/kinesis_emote/prosody_input',
            self.prosody_callback,
            10,
            callback_group=self.cb_group
        )

        # Services
        self.synthesize_srv = self.create_service(
            SynthesizeMotion,
            '/kinesis_emote/synthesize_motion',
            self.synthesize_callback,
            callback_group=self.cb_group
        )
        self.set_state_srv = self.create_service(
            SetEmotionalState,
            '/kinesis_emote/set_emotional_state',
            self.set_state_callback,
            callback_group=self.cb_group
        )

        # Micro-idle timer (high rate for smooth breathing/sway)
        micro_idle_rate = self.get_parameter('micro_idle_rate').get_parameter_value().double_value
        self.micro_idle_timer = self.create_timer(
            1.0 / micro_idle_rate,
            self.micro_idle_timer_callback,
            callback_group=self.cb_group
        )

        self.get_logger().info(f'Kinesis-Emote Bridge started with morphology: {morphology_name}')
        self.get_logger().info(f'Joint count: {len(self.morphology.joint_names)}')

    def text_callback(self, msg: String):
        """Handle incoming text utterance."""
        self.get_logger().info(f'Received text: {msg.data}')
        trajectory, state = self.engine.synthesize(msg.data)
        self.publish_trajectory(trajectory, state)

    def prosody_callback(self, msg: ProsodyFeatures):
        """Handle incoming prosody features (from audio processing node)."""
        # Fuse prosody with current synthesis
        self.get_logger().debug(f'Received prosody: f0={msg.mean_f0_hz:.1f}Hz, rate={msg.speech_rate_syllables_per_sec:.2f} syl/s')

    def synthesize_callback(self, request: SynthesizeMotion.Request, response: SynthesizeMotion.Response):
        """Service: Synthesize motion from utterance with explicit affective targets."""
        self.get_logger().info(f'Synthesize request: "{request.utterance}" valence={request.target_valence} arousal={request.target_arousal}')

        # Switch morphology if requested
        if request.robot_morphology and request.robot_morphology in MORPHOLOGIES:
            self.engine.set_morphology(MORPHOLOGIES[request.robot_morphology])

        try:
            trajectory, state = self.engine.synthesize(
                request.utterance,
                request.ssml,
                request.target_valence,
                request.target_arousal
            )
            response.trajectory = trajectory
            response.duration = trajectory.points[-1].time_from_start.sec + trajectory.points[-1].time_from_start.nanosec * 1e-9
            response.emotional_state = state.emotional_state
            response.state = state
            response.success = True
            response.error_message = ""
        except Exception as e:
            self.get_logger().error(f'Synthesis failed: {e}')
            response.success = False
            response.error_message = str(e)

        return response

    def set_state_callback(self, request: SetEmotionalState.Request, response: SetEmotionalState.Response):
        """Service: Directly set emotional state."""
        try:
            state_enum = EmotionalState(request.emotional_state.lower())
        except ValueError:
            response.success = False
            return response

        state = self.engine.set_emotional_state(
            state_enum,
            request.valence,
            request.arousal,
            request.dominance,
            request.transition_duration
        )
        response.success = True
        response.current_state = state.emotional_state
        response.current_valence = state.valence
        response.current_arousal = state.arousal
        return response

    def micro_idle_timer_callback(self):
        """Publish micro-idle state at high rate."""
        state = self.engine.update_micro_idle(1.0 / self.get_parameter('micro_idle_rate').get_parameter_value().double_value)
        self.emote_state_pub.publish(state)

    def publish_trajectory(self, trajectory: JointTrajectory, state: EmoteState):
        """Publish extended trajectory with affective metadata."""
        ext = JointTrajectoryExt()
        ext.header = trajectory.header
        ext.trajectory = trajectory
        ext.valence = state.valence
        ext.arousal = state.arousal
        ext.intent_label = state.intent
        ext.emotional_state = state.emotional_state
        ext.is_micro_idle = False
        ext.sequence_id = self.engine.sequence_id
        self.trajectory_pub.publish(ext)
        self.emote_state_pub.publish(state)


def main(args=None):
    rclpy.init(args=args)
    node = KinesisEmoteBridge()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()