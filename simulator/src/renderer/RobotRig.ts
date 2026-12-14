import * as THREE from 'three';

export interface JointInfo {
  name: string;
  bone: THREE.Bone;
  axis: 'x' | 'y' | 'z';
  limits: [number, number];
  defaultRotation: number;
}

export interface IKTarget {
  bone: THREE.Bone;
  target: THREE.Vector3;
  weight: number;
}

export class RobotRig {
  private scene: THREE.Scene;
  private root: THREE.Group;
  private joints: Map<string, JointInfo> = new Map();
  private jointOrder: string[] = [];
  private morphology: 'pepper' | 'unitree_h1';
  private materials: Record<string, THREE.Material> = {};
  private gazeTarget = new THREE.Vector3(0.5, 1.2, 2.0);
  private headBone: THREE.Bone | null = null;
  private neckBone: THREE.Bone | null = null;
  private leftEye: THREE.Mesh | null = null;
  private rightEye: THREE.Mesh | null = null;
  private leftPupil: THREE.Mesh | null = null;
  private rightPupil: THREE.Mesh | null = null;
  private visorMesh: THREE.Mesh | null = null;
  private jointVisualizers: Map<string, THREE.Mesh> = new Map();

  constructor(scene: THREE.Scene, morphology: 'pepper' | 'unitree_h1' = 'pepper') {
    this.scene = scene;
    this.morphology = morphology;
    this.root = new THREE.Group();
    this.createMaterials();
    this.buildRig();
    this.scene.add(this.root);
  }

  private createMaterials(): void {
    // Deep midnight navy theme with cyan accents
    this.materials = {
      body: new THREE.MeshStandardMaterial({ 
        color: 0x0B132B, 
        metalness: 0.6, 
        roughness: 0.3,
        envMapIntensity: 1.0,
      }),
      bodySecondary: new THREE.MeshStandardMaterial({ 
        color: 0x1C2541, 
        metalness: 0.5, 
        roughness: 0.4,
      }),
      joint: new THREE.MeshStandardMaterial({ 
        color: 0x1C2541, 
        metalness: 0.7, 
        roughness: 0.2,
      }),
      accent: new THREE.MeshStandardMaterial({ 
        color: 0x00D4FF, 
        metalness: 0.9, 
        roughness: 0.1,
        emissive: 0x0066CC,
        emissiveIntensity: 0.3,
      }),
      accentWarm: new THREE.MeshStandardMaterial({ 
        color: 0xFFB800, 
        metalness: 0.8, 
        roughness: 0.2,
        emissive: 0xCC9200,
        emissiveIntensity: 0.4,
      }),
      visor: new THREE.MeshStandardMaterial({ 
        color: 0x001122, 
        metalness: 0.9, 
        roughness: 0.05,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      }),
      visorGlow: new THREE.MeshBasicMaterial({ 
        color: 0x00D4FF, 
        transparent: true, 
        opacity: 0.6,
        side: THREE.DoubleSide,
      }),
      eye: new THREE.MeshBasicMaterial({ 
        color: 0x00D4FF, 
        transparent: true, 
        opacity: 1.0,
      }),
      pupil: new THREE.MeshBasicMaterial({ 
        color: 0x000000, 
      }),
      jointRing: new THREE.MeshBasicMaterial({ 
        color: 0x00D4FF, 
        transparent: true, 
        opacity: 0.4,
        side: THREE.DoubleSide,
      }),
    };
  }

  private buildRig(): void {
    if (this.morphology === 'pepper') {
      this.buildPepperRig();
    } else {
      this.buildUnitreeH1Rig();
    }
    this.createJointVisualizers();
  }

  private buildPepperRig(): void {
    // Torso base
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.95;
    this.root.add(torsoGroup);

    // Torso main body
    const torsoGeom = new THREE.CapsuleGeometry(0.18, 0.35, 8, 16);
    const torso = new THREE.Mesh(torsoGeom, this.materials.body);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torsoGroup.add(torso);

    // Shoulder plate
    const shoulderPlateGeom = new THREE.BoxGeometry(0.55, 0.08, 0.22);
    const shoulderPlate = new THREE.Mesh(shoulderPlateGeom, this.materials.bodySecondary);
    shoulderPlate.position.y = 0.22;
    shoulderPlate.castShadow = true;
    torsoGroup.add(shoulderPlate);

    // Neck
    const neckGeom = new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12);
    const neck = new THREE.Mesh(neckGeom, this.materials.joint);
    neck.position.y = 0.42;
    neck.castShadow = true;
    torsoGroup.add(neck);

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.55;
    torsoGroup.add(headGroup);

    // Head base
    const headGeom = new THREE.SphereGeometry(0.11, 16, 16);
    const head = new THREE.Mesh(headGeom, this.materials.body);
    head.castShadow = true;
    headGroup.add(head);

    // Visor (LED face)
    const visorGeom = new THREE.BoxGeometry(0.18, 0.055, 0.005);
    this.visorMesh = new THREE.Mesh(visorGeom, this.materials.visorGlow);
    this.visorMesh.position.z = 0.112;
    this.visorMesh.position.y = 0.0;
    headGroup.add(this.visorMesh);

    // Visor frame
    const visorFrameGeom = new THREE.BoxGeometry(0.19, 0.065, 0.015);
    const visorFrame = new THREE.Mesh(visorFrameGeom, this.materials.accent);
    visorFrame.position.z = 0.11;
    headGroup.add(visorFrame);

    // Eyes (for gaze tracking - hidden behind visor but used for pupil tracking)
    const eyeGeom = new THREE.SphereGeometry(0.02, 12, 12);
    this.leftEye = new THREE.Mesh(eyeGeom, this.materials.eye);
    this.leftEye.position.set(-0.035, 0.01, 0.115);
    this.leftEye.visible = false;
    headGroup.add(this.leftEye);

    this.rightEye = new THREE.Mesh(eyeGeom, this.materials.eye);
    this.rightEye.position.set(0.035, 0.01, 0.115);
    this.rightEye.visible = false;
    headGroup.add(this.rightEye);

    const pupilGeom = new THREE.SphereGeometry(0.008, 8, 8);
    this.leftPupil = new THREE.Mesh(pupilGeom, this.materials.pupil);
    this.leftPupil.position.set(-0.035, 0.01, 0.125);
    headGroup.add(this.leftPupil);

    this.rightPupil = new THREE.Mesh(pupilGeom, this.materials.pupil);
    this.rightPupil.position.set(0.035, 0.01, 0.125);
    headGroup.add(this.rightPupil);

    // Create bone hierarchy for IK/FK
    this.createBoneHierarchy(torsoGroup, headGroup);

    // Arms
    this.buildArms(torsoGroup);

    // Base
    const baseGeom = new THREE.CylinderGeometry(0.18, 0.2, 0.08, 16);
    const base = new THREE.Mesh(baseGeom, this.materials.bodySecondary);
    base.position.y = 0.45;
    base.castShadow = true;
    this.root.add(base);
  }

  private buildUnitreeH1Rig(): void {
    // More humanoid proportions
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 1.0;
    this.root.add(torsoGroup);

    // Pelvis
    const pelvisGeom = new THREE.BoxGeometry(0.22, 0.12, 0.14);
    const pelvis = new THREE.Mesh(pelvisGeom, this.materials.body);
    pelvis.position.y = 0.0;
    pelvis.castShadow = true;
    torsoGroup.add(pelvis);

    // Spine segments
    const spineGeom = new THREE.CapsuleGeometry(0.1, 0.3, 8, 16);
    const spine = new THREE.Mesh(spineGeom, this.materials.body);
    spine.position.y = 0.22;
    spine.castShadow = true;
    torsoGroup.add(spine);

    // Chest
    const chestGeom = new THREE.BoxGeometry(0.28, 0.18, 0.12);
    const chest = new THREE.Mesh(chestGeom, this.materials.body);
    chest.position.y = 0.5;
    chest.castShadow = true;
    torsoGroup.add(chest);

    // Neck
    const neckGeom = new THREE.CylinderGeometry(0.05, 0.06, 0.1, 12);
    const neck = new THREE.Mesh(neckGeom, this.materials.joint);
    neck.position.y = 0.65;
    neck.castShadow = true;
    torsoGroup.add(neck);

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.75;
    torsoGroup.add(headGroup);

    const headGeom = new THREE.SphereGeometry(0.095, 16, 16);
    const head = new THREE.Mesh(headGeom, this.materials.body);
    head.castShadow = true;
    headGroup.add(head);

    // Visor
    const visorGeom = new THREE.BoxGeometry(0.15, 0.04, 0.005);
    this.visorMesh = new THREE.Mesh(visorGeom, this.materials.visorGlow);
    this.visorMesh.position.z = 0.097;
    this.visorMesh.position.y = 0.01;
    headGroup.add(this.visorMesh);

    const visorFrameGeom = new THREE.BoxGeometry(0.16, 0.05, 0.012);
    const visorFrame = new THREE.Mesh(visorFrameGeom, this.materials.accent);
    visorFrame.position.z = 0.095;
    headGroup.add(visorFrame);

    // Eyes
    const eyeGeom = new THREE.SphereGeometry(0.018, 12, 12);
    this.leftEye = new THREE.Mesh(eyeGeom, this.materials.eye);
    this.leftEye.position.set(-0.03, 0.01, 0.1);
    this.leftEye.visible = false;
    headGroup.add(this.leftEye);

    this.rightEye = new THREE.Mesh(eyeGeom, this.materials.eye);
    this.rightEye.position.set(0.03, 0.01, 0.1);
    this.rightEye.visible = false;
    headGroup.add(this.rightEye);

    const pupilGeom = new THREE.SphereGeometry(0.007, 8, 8);
    this.leftPupil = new THREE.Mesh(pupilGeom, this.materials.pupil);
    this.leftPupil.position.set(-0.03, 0.01, 0.11);
    headGroup.add(this.leftPupil);

    this.rightPupil = new THREE.Mesh(pupilGeom, this.materials.pupil);
    this.rightPupil.position.set(0.03, 0.01, 0.11);
    headGroup.add(this.rightPupil);

    this.createBoneHierarchy(torsoGroup, headGroup);

    // Arms (7 DOF each)
    this.buildArms(torsoGroup, true);

    // Legs (6 DOF each) - simplified for upper body focus
    this.buildLegs(torsoGroup);
  }

  private createBoneHierarchy(_torsoGroup: THREE.Group, headGroup: THREE.Group): void {
    // Root bone at pelvis/base
    const rootBone = new THREE.Bone();
    rootBone.name = 'root';
    rootBone.position.y = this.morphology === 'pepper' ? 0.95 : 1.0;
    this.root.add(rootBone);

    // Torso/Spine bones
    const torsoBone = new THREE.Bone();
    torsoBone.name = 'torso_pitch';
    torsoBone.position.y = this.morphology === 'pepper' ? 0.0 : 0.15;
    rootBone.add(torsoBone);

    const chestBone = new THREE.Bone();
    chestBone.name = 'chest_pitch';
    chestBone.position.y = this.morphology === 'pepper' ? 0.15 : 0.25;
    torsoBone.add(chestBone);

    // Neck bone
    this.neckBone = new THREE.Bone();
    this.neckBone.name = 'neck_pitch';
    this.neckBone.position.y = this.morphology === 'pepper' ? 0.25 : 0.35;
    chestBone.add(this.neckBone);

    // Head bone
    this.headBone = new THREE.Bone();
    this.headBone.name = 'head_yaw';
    this.headBone.position.y = this.morphology === 'pepper' ? 0.1 : 0.08;
    this.headBone.add(headGroup);
    this.neckBone.add(this.headBone);

    // Register spine joints
    this.registerJoint('torso_pitch', torsoBone, 'x', [-0.5, 0.5]);
    this.registerJoint('chest_pitch', chestBone, 'x', [-0.3, 0.3]);
    this.registerJoint('neck_pitch', this.neckBone, 'x', [-0.5, 0.5]);
    this.registerJoint('head_yaw', this.headBone, 'y', [-2.0, 2.0]);
    this.registerJoint('head_pitch', this.headBone, 'x', [-0.6, 0.5]);
  }

  private buildArms(torsoGroup: THREE.Group, isH1 = false): void {
    const shoulderOffset = isH1 ? 0.16 : 0.2;
    const shoulderHeight = this.morphology === 'pepper' ? 1.25 : 1.15;
    const upperArmLength = isH1 ? 0.32 : 0.28;
    const forearmLength = isH1 ? 0.28 : 0.25;

    // Left arm
    const lShoulderGroup = new THREE.Group();
    lShoulderGroup.position.set(-shoulderOffset, shoulderHeight, 0);
    torsoGroup.add(lShoulderGroup);

    const lShoulderBone = new THREE.Bone();
    lShoulderBone.name = 'l_shoulder_pitch';
    lShoulderGroup.add(lShoulderBone);

    const lShoulderRollBone = new THREE.Bone();
    lShoulderRollBone.name = 'l_shoulder_roll';
    lShoulderBone.add(lShoulderRollBone);

    let lShoulderYawBone: THREE.Bone | null = null;
    if (isH1) {
      lShoulderYawBone = new THREE.Bone();
      lShoulderYawBone.name = 'l_shoulder_yaw';
      lShoulderRollBone.add(lShoulderYawBone);
    }

    // Upper arm mesh
    const upperArmGeom = new THREE.CapsuleGeometry(0.045, upperArmLength, 8, 16);
    const lUpperArmMesh = new THREE.Mesh(upperArmGeom, this.materials.body);
    lUpperArmMesh.rotation.x = Math.PI / 2;
    const lUpperArmBone = new THREE.Bone();
    lUpperArmBone.name = isH1 ? 'l_elbow' : 'l_elbow_pitch';
    lUpperArmBone.position.y = -upperArmLength / 2;
    lUpperArmBone.add(lUpperArmMesh);
    if (lShoulderYawBone) {
      lShoulderYawBone.add(lUpperArmBone);
    } else {
      lShoulderRollBone.add(lUpperArmBone);
    }

    // Forearm
    const forearmGeom = new THREE.CapsuleGeometry(0.04, forearmLength, 8, 16);
    const lForearmMesh = new THREE.Mesh(forearmGeom, this.materials.body);
    lForearmMesh.rotation.x = Math.PI / 2;
    const lForearmBone = new THREE.Bone();
    lForearmBone.name = isH1 ? 'l_wrist_pitch' : 'l_wrist_yaw';
    lForearmBone.position.y = -forearmLength / 2;
    lForearmBone.add(lForearmMesh);
    lUpperArmBone.add(lForearmBone);

    // Wrist joints for H1
    if (isH1) {
      const lWristRollBone = new THREE.Bone();
      lWristRollBone.name = 'l_wrist_roll';
      lForearmBone.add(lWristRollBone);

      const lWristYawBone = new THREE.Bone();
      lWristYawBone.name = 'l_wrist_yaw';
      lWristRollBone.add(lWristYawBone);

      // Hand
      const handGeom = new THREE.BoxGeometry(0.07, 0.07, 0.1);
      const lHandMesh = new THREE.Mesh(handGeom, this.materials.bodySecondary);
      const lHandBone = new THREE.Bone();
      lHandBone.name = 'l_hand';
      lHandBone.position.y = -0.05;
      lHandBone.add(lHandMesh);
      lWristYawBone.add(lHandBone);

      this.registerJoint('l_wrist_roll', lWristRollBone, 'z', [-1.5, 1.5]);
      this.registerJoint('l_wrist_yaw', lWristYawBone, 'y', [-2.5, 2.5]);
    } else {
      // Hand for Pepper
      const handGeom = new THREE.BoxGeometry(0.07, 0.07, 0.1);
      const lHandMesh = new THREE.Mesh(handGeom, this.materials.bodySecondary);
      const lHandBone = new THREE.Bone();
      lHandBone.name = 'l_hand';
      lHandBone.position.y = -forearmLength / 2;
      lHandBone.add(lHandMesh);
      lForearmBone.add(lHandBone);
    }

    this.registerJoint('l_shoulder_pitch', lShoulderBone, 'x', [-2.0, 2.0]);
    this.registerJoint('l_shoulder_roll', lShoulderRollBone, 'z', [-0.5, 1.5]);
    if (lShoulderYawBone) {
      this.registerJoint('l_shoulder_yaw', lShoulderYawBone, 'y', [-2.5, 2.5]);
    }
    this.registerJoint(isH1 ? 'l_elbow' : 'l_elbow_pitch', lUpperArmBone, 'x', [-0.5, 2.5]);
    this.registerJoint(isH1 ? 'l_wrist_pitch' : 'l_wrist_yaw', lForearmBone, isH1 ? 'x' : 'y', isH1 ? [-1.5, 1.5] : [-1.8, 1.8]);

    // Right arm (mirror)
    const rShoulderGroup = new THREE.Group();
    rShoulderGroup.position.set(shoulderOffset, shoulderHeight, 0);
    torsoGroup.add(rShoulderGroup);

    const rShoulderBone = new THREE.Bone();
    rShoulderBone.name = 'r_shoulder_pitch';
    rShoulderGroup.add(rShoulderBone);

    const rShoulderRollBone = new THREE.Bone();
    rShoulderRollBone.name = 'r_shoulder_roll';
    rShoulderBone.add(rShoulderRollBone);

    let rShoulderYawBone: THREE.Bone | null = null;
    if (isH1) {
      rShoulderYawBone = new THREE.Bone();
      rShoulderYawBone.name = 'r_shoulder_yaw';
      rShoulderRollBone.add(rShoulderYawBone);
    }

    const rUpperArmMesh = new THREE.Mesh(upperArmGeom, this.materials.body);
    rUpperArmMesh.rotation.x = Math.PI / 2;
    const rUpperArmBone = new THREE.Bone();
    rUpperArmBone.name = isH1 ? 'r_elbow' : 'r_elbow_pitch';
    rUpperArmBone.position.y = -upperArmLength / 2;
    rUpperArmBone.add(rUpperArmMesh);
    if (rShoulderYawBone) {
      rShoulderYawBone.add(rUpperArmBone);
    } else {
      rShoulderRollBone.add(rUpperArmBone);
    }

    const rForearmMesh = new THREE.Mesh(forearmGeom, this.materials.body);
    rForearmMesh.rotation.x = Math.PI / 2;
    const rForearmBone = new THREE.Bone();
    rForearmBone.name = isH1 ? 'r_wrist_pitch' : 'r_wrist_yaw';
    rForearmBone.position.y = -forearmLength / 2;
    rForearmBone.add(rForearmMesh);
    rUpperArmBone.add(rForearmBone);

    if (isH1) {
      const rWristRollBone = new THREE.Bone();
      rWristRollBone.name = 'r_wrist_roll';
      rForearmBone.add(rWristRollBone);

      const rWristYawBone = new THREE.Bone();
      rWristYawBone.name = 'r_wrist_yaw';
      rWristRollBone.add(rWristYawBone);

      const handGeom = new THREE.BoxGeometry(0.07, 0.07, 0.1);
      const rHandMesh = new THREE.Mesh(handGeom, this.materials.bodySecondary);
      const rHandBone = new THREE.Bone();
      rHandBone.name = 'r_hand';
      rHandBone.position.y = -0.05;
      rHandBone.add(rHandMesh);
      rWristYawBone.add(rHandBone);

      this.registerJoint('r_wrist_roll', rWristRollBone, 'z', [-1.5, 1.5]);
      this.registerJoint('r_wrist_yaw', rWristYawBone, 'y', [-2.5, 2.5]);
    } else {
      const handGeom = new THREE.BoxGeometry(0.07, 0.07, 0.1);
      const rHandMesh = new THREE.Mesh(handGeom, this.materials.bodySecondary);
      const rHandBone = new THREE.Bone();
      rHandBone.name = 'r_hand';
      rHandBone.position.y = -forearmLength / 2;
      rHandBone.add(rHandMesh);
      rForearmBone.add(rHandBone);
    }

    this.registerJoint('r_shoulder_pitch', rShoulderBone, 'x', [-2.0, 2.0]);
    this.registerJoint('r_shoulder_roll', rShoulderRollBone, 'z', [-1.5, 0.5]);
    if (rShoulderYawBone) {
      this.registerJoint('r_shoulder_yaw', rShoulderYawBone, 'y', [-2.5, 2.5]);
    }
    this.registerJoint(isH1 ? 'r_elbow' : 'r_elbow_pitch', rUpperArmBone, 'x', [-0.5, 2.5]);
    this.registerJoint(isH1 ? 'r_wrist_pitch' : 'r_wrist_yaw', rForearmBone, isH1 ? 'x' : 'y', isH1 ? [-1.5, 1.5] : [-1.8, 1.8]);
  }

  private buildLegs(torsoGroup: THREE.Group): void {
    // Simplified leg bones for H1 (for balance/sway)
    const hipOffset = 0.09;
    const hipHeight = 0.55;
    const thighLength = 0.4;
    const shinLength = 0.4;
    
    // Left leg
    const lHipBone = new THREE.Bone();
    lHipBone.name = 'left_hip_yaw';
    lHipBone.position.set(-hipOffset, hipHeight, 0);
    torsoGroup.add(lHipBone);

    const lHipRollBone = new THREE.Bone();
    lHipRollBone.name = 'left_hip_roll';
    lHipBone.add(lHipRollBone);

    const lHipPitchBone = new THREE.Bone();
    lHipPitchBone.name = 'left_hip_pitch';
    lHipRollBone.add(lHipPitchBone);

    const lKneeBone = new THREE.Bone();
    lKneeBone.name = 'left_knee';
    lKneeBone.position.y = -thighLength;
    lHipPitchBone.add(lKneeBone);

    const lAnklePitchBone = new THREE.Bone();
    lAnklePitchBone.name = 'left_ankle_pitch';
    lAnklePitchBone.position.y = -shinLength;
    lKneeBone.add(lAnklePitchBone);

    const lAnkleRollBone = new THREE.Bone();
    lAnkleRollBone.name = 'left_ankle_roll';
    lAnklePitchBone.add(lAnkleRollBone);

    this.registerJoint('left_hip_yaw', lHipBone, 'y', [-1.0, 1.0]);
    this.registerJoint('left_hip_roll', lHipRollBone, 'z', [-0.5, 0.5]);
    this.registerJoint('left_hip_pitch', lHipPitchBone, 'x', [-2.0, 1.0]);
    this.registerJoint('left_knee', lKneeBone, 'x', [-0.1, 2.5]);
    this.registerJoint('left_ankle_pitch', lAnklePitchBone, 'x', [-0.5, 0.5]);
    this.registerJoint('left_ankle_roll', lAnkleRollBone, 'z', [-0.5, 0.5]);

    // Right leg
    const rHipBone = new THREE.Bone();
    rHipBone.name = 'right_hip_yaw';
    rHipBone.position.set(hipOffset, hipHeight, 0);
    torsoGroup.add(rHipBone);

    const rHipRollBone = new THREE.Bone();
    rHipRollBone.name = 'right_hip_roll';
    rHipBone.add(rHipRollBone);

    const rHipPitchBone = new THREE.Bone();
    rHipPitchBone.name = 'right_hip_pitch';
    rHipRollBone.add(rHipPitchBone);

    const rKneeBone = new THREE.Bone();
    rKneeBone.name = 'right_knee';
    rKneeBone.position.y = -thighLength;
    rHipPitchBone.add(rKneeBone);

    const rAnklePitchBone = new THREE.Bone();
    rAnklePitchBone.name = 'right_ankle_pitch';
    rAnklePitchBone.position.y = -shinLength;
    rKneeBone.add(rAnklePitchBone);

    const rAnkleRollBone = new THREE.Bone();
    rAnkleRollBone.name = 'right_ankle_roll';
    rAnklePitchBone.add(rAnkleRollBone);

    this.registerJoint('right_hip_yaw', rHipBone, 'y', [-1.0, 1.0]);
    this.registerJoint('right_hip_roll', rHipRollBone, 'z', [-0.5, 0.5]);
    this.registerJoint('right_hip_pitch', rHipPitchBone, 'x', [-2.0, 1.0]);
    this.registerJoint('right_knee', rKneeBone, 'x', [-0.1, 2.5]);
    this.registerJoint('right_ankle_pitch', rAnklePitchBone, 'x', [-0.5, 0.5]);
    this.registerJoint('right_ankle_roll', rAnkleRollBone, 'z', [-0.5, 0.5]);

    // Waist joints
    const waistYawBone = new THREE.Bone();
    waistYawBone.name = 'waist_yaw';
    torsoGroup.add(waistYawBone);

    const waistRollBone = new THREE.Bone();
    waistRollBone.name = 'waist_roll';
    waistYawBone.add(waistRollBone);

    const waistPitchBone = new THREE.Bone();
    waistPitchBone.name = 'waist_pitch';
    waistRollBone.add(waistPitchBone);

    this.registerJoint('waist_yaw', waistYawBone, 'y', [-2.5, 2.5]);
    this.registerJoint('waist_roll', waistRollBone, 'z', [-0.5, 0.5]);
    this.registerJoint('waist_pitch', waistPitchBone, 'x', [-1.0, 1.0]);
  }

  private registerJoint(name: string, bone: THREE.Bone, axis: 'x' | 'y' | 'z', limits: [number, number]): void {
    this.joints.set(name, {
      name,
      bone,
      axis,
      limits,
      defaultRotation: bone.rotation[axis],
    });
    this.jointOrder.push(name);
  }

  private createJointVisualizers(): void {
    // Create glowing rings at joint positions for telemetry
    for (const [name, joint] of this.joints) {
      const ringGeom = new THREE.RingGeometry(0.025, 0.035, 16);
      const ring = new THREE.Mesh(ringGeom, this.materials.jointRing.clone());
      ring.name = `joint_viz_${name}`;
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      joint.bone.add(ring);
      this.jointVisualizers.set(name, ring);
    }
  }

  public setJointPosition(name: string, position: number): void {
    const joint = this.joints.get(name);
    if (!joint) return;

    const clamped = THREE.MathUtils.clamp(position, joint.limits[0], joint.limits[1]);
    joint.bone.rotation[joint.axis] = clamped + joint.defaultRotation;
  }

  public setJointPositions(positions: number[]): void {
    for (let i = 0; i < Math.min(positions.length, this.jointOrder.length); i++) {
      const name = this.jointOrder[i];
      this.setJointPosition(name, positions[i]);
    }
  }

  public getJointPosition(name: string): number {
    const joint = this.joints.get(name);
    if (!joint) return 0;
    return joint.bone.rotation[joint.axis] - joint.defaultRotation;
  }

  public getJointPositions(): number[] {
    return this.jointOrder.map(name => this.getJointPosition(name));
  }

  public getJointNames(): string[] {
    return [...this.jointOrder];
  }

  public updateGaze(target: THREE.Vector3): void {
    this.gazeTarget.copy(target);
    
    if (this.headBone && this.neckBone) {
      // Get head world position
      const headWorldPos = new THREE.Vector3();
      this.headBone.getWorldPosition(headWorldPos);
      
      // Calculate direction to target
      const dir = new THREE.Vector3().subVectors(this.gazeTarget, headWorldPos).normalize();
      
      // Apply to head yaw/pitch with damping
      const targetYaw = Math.atan2(dir.x, dir.z);
      const targetPitch = -Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
      
      // Smooth interpolation
      const currentYaw = this.headBone.rotation.y;
      const currentPitch = this.headBone.rotation.x;
      
      this.headBone.rotation.y += (targetYaw - currentYaw) * 0.15;
      this.neckBone.rotation.x += (targetPitch - currentPitch) * 0.15;
      
      // Update pupils
      this.updatePupils(dir);
      
      // Update visor expression based on gaze
      this.updateVisorExpression();
    }
  }

  private updatePupils(dir: THREE.Vector3): void {
    if (!this.leftPupil || !this.rightPupil || !this.headBone) return;
    
    const pupilOffset = 0.006;
    this.leftPupil.position.x = -0.03 + dir.x * pupilOffset;
    this.leftPupil.position.y = 0.01 + dir.y * pupilOffset;
    this.rightPupil.position.x = 0.03 + dir.x * pupilOffset;
    this.rightPupil.position.y = 0.01 + dir.y * pupilOffset;
  }

  private updateVisorExpression(): void {
    if (!this.visorMesh) return;
    
    // Visor height changes with emotional state (could be driven by emotion)
    const visorScale = 1.0 + Math.sin(Date.now() * 0.002) * 0.05; // subtle breathing
    this.visorMesh.scale.y = visorScale;
  }

  public setVisorColor(color: number, intensity = 1.0): void {
    if (this.visorMesh) {
      (this.visorMesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      (this.visorMesh.material as THREE.MeshBasicMaterial).opacity = 0.6 * intensity;
    }
  }

  public setVisorExpression(expression: 'neutral' | 'happy' | 'curious' | 'thinking' | 'alert' | 'sad'): void {
    if (!this.visorMesh) return;
    
    const colors: Record<string, number> = {
      neutral: 0x00D4FF,
      happy: 0x00FF88,
      curious: 0xFFB800,
      thinking: 0xAA88FF,
      alert: 0xFF4444,
      sad: 0x4488FF,
    };
    
    this.setVisorColor(colors[expression] || colors.neutral);
  }

  public showJointVisualizers(show: boolean): void {
    for (const ring of this.jointVisualizers.values()) {
      ring.visible = show;
    }
  }

  public updateJointVisualizers(intensities: Map<string, number>): void {
    for (const [name, intensity] of intensities) {
      const ring = this.jointVisualizers.get(name);
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = THREE.MathUtils.clamp(intensity * 0.8, 0, 0.8);
        // Color by intensity
        if (intensity > 0.5) {
          mat.color.setHex(0xFFB800);
        } else if (intensity > 0.2) {
          mat.color.setHex(0x00D4FF);
        } else {
          mat.color.setHex(0x00D4FF);
        }
      }
    }
  }

  public getRoot(): THREE.Group {
    return this.root;
  }

  public dispose(): void {
    this.scene.remove(this.root);
    for (const mat of Object.values(this.materials)) {
      mat.dispose();
    }
    for (const ring of this.jointVisualizers.values()) {
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
    }
  }
}