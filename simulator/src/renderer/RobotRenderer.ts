import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export interface JointConfig {
  name: string
  index: number
  threeNode: THREE.Bone | null
  defaultRotation: THREE.Euler
}

export class RobotRenderer {
  private scene: THREE.Scene
  private currentMorphology: string
  private robotGroup: THREE.Group | null = null
  private joints: Map<string, JointConfig> = new Map()
  private mixer: THREE.AnimationMixer | null = null
  private idleActions: Map<string, THREE.AnimationAction> = new Map()
  private jointNames: string[] = []
  private loader: GLTFLoader
  private gazeTarget: THREE.Vector3 = new THREE.Vector3(0, 1.2, 2)
  private headBone: THREE.Bone | null = null
  private neckBone: THREE.Bone | null = null

  // Procedural idle animation state
  private breathingPhase = 0
  private swayPhase = 0
  private blinkPhase = 0
  private microsaccadeTimer = 0
  private microsaccadeTarget = new THREE.Vector2(0, 0)
  private currentMicrosaccade = new THREE.Vector2(0, 0)

  constructor(scene: THREE.Scene, morphology: string) {
    this.scene = scene
    this.currentMorphology = morphology
    this.loader = new GLTFLoader()
    this.loadMorphology(morphology)
  }

  async loadMorphology(name: string): Promise<void> {
    if (this.robotGroup) {
      this.scene.remove(this.robotGroup)
      this.robotGroup.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose())
          } else {
            obj.material.dispose()
          }
        }
      })
    }

    this.joints.clear()
    this.idleActions.clear()
    this.mixer = null

    try {
      const url = `/models/${name}.glb`
      const gltf = await this.loader.loadAsync(url)
      this.robotGroup = gltf.scene
      this.robotGroup.traverse(node => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = true
          node.receiveShadow = true
          if (node.material instanceof THREE.MeshStandardMaterial) {
            node.material.metalness = 0.3
            node.material.roughness = 0.7
          }
        }
        if (node instanceof THREE.Bone) {
          const jointName = this.mapBoneName(node.name)
          if (jointName) {
            this.joints.set(jointName, {
              name: jointName,
              index: this.joints.size,
              threeNode: node,
              defaultRotation: node.rotation.clone()
            })
          }
          if (node.name.toLowerCase().includes('head')) this.headBone = node
          if (node.name.toLowerCase().includes('neck')) this.neckBone = node
        }
      })

      this.robotGroup.scale.setScalar(1)
      this.scene.add(this.robotGroup)

      if (gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(this.robotGroup)
        gltf.animations.forEach(clip => {
          if (clip.name.toLowerCase().includes('idle') || clip.name.toLowerCase().includes('breath')) {
            const action = this.mixer.clipAction(clip)
            action.setLoop(THREE.LoopRepeat)
            action.clampWhenFinished = false
            action.play()
            this.idleActions.set(clip.name, action)
          }
        })
      }

      this.extractJointNames()
      console.log(`Loaded morphology: ${name}, joints: ${this.joints.size}`)
    } catch (error) {
      console.warn(`Failed to load ${name}.glb, using procedural fallback:`, error)
      this.createProceduralRobot(name)
    }
  }

  private mapBoneName(boneName: string): string | null {
    const lower = boneName.toLowerCase()
    const map: Record<string, string> = {
      'head': 'head_yaw',
      'neck': 'head_pitch',
      'l_shoulder': 'l_shoulder_pitch',
      'l_elbow': 'l_elbow_pitch',
      'l_wrist': 'l_wrist_yaw',
      'r_shoulder': 'r_shoulder_pitch',
      'r_elbow': 'r_elbow_pitch',
      'r_wrist': 'r_wrist_yaw',
      'spine': 'torso_pitch',
      'hip_l': 'l_hip_pitch',
      'hip_r': 'r_hip_pitch',
      'knee_l': 'l_knee',
      'knee_r': 'r_knee',
      'ankle_l': 'l_ankle_pitch',
      'ankle_r': 'r_ankle_pitch',
    }
    for (const [key, value] of Object.entries(map)) {
      if (lower.includes(key)) return value
    }
    return null
  }

  private createProceduralRobot(name: string): void {
    this.robotGroup = new THREE.Group()
    const materials = {
      body: new THREE.MeshStandardMaterial({ color: 0x3a5a7a, metalness: 0.4, roughness: 0.6 }),
      joint: new THREE.MeshStandardMaterial({ color: 0x5a5a7a, metalness: 0.6, roughness: 0.4 }),
      accent: new THREE.MeshStandardMaterial({ color: 0x7a9acc, metalness: 0.5, roughness: 0.5 }),
    }

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.2), materials.body)
    torso.position.y = 1.0
    torso.castShadow = true
    this.robotGroup.add(torso)

    // Head
    const headGroup = new THREE.Group()
    headGroup.position.y = 1.55
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), materials.body)
    head.castShadow = true
    headGroup.add(head)

    // Eyes
    const eyeGeom = new THREE.SphereGeometry(0.025, 8, 8)
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x4a8fd6, emissiveIntensity: 0.5 })
    const leftEye = new THREE.Mesh(eyeGeom, eyeMat)
    leftEye.position.set(-0.035, 0.015, 0.11)
    const rightEye = new THREE.Mesh(eyeGeom, eyeMat)
    rightEye.position.set(0.035, 0.015, 0.11)
    headGroup.add(leftEye, rightEye)

    // Eye pupils (for gaze)
    const pupilGeom = new THREE.SphereGeometry(0.012, 8, 8)
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x000000 })
    this.headBone = new THREE.Bone()
    this.headBone.add(headGroup)
    this.robotGroup.add(this.headBone)

    // Arms
    const armLength = 0.35
    const armGeom = new THREE.CapsuleGeometry(0.035, armLength, 4, 8)
    const shoulderOffset = 0.22

    // Left arm
    const lShoulder = new THREE.Bone()
    lShoulder.position.set(-shoulderOffset, 1.3, 0)
    const lUpperArm = new THREE.Bone()
    lUpperArm.position.set(0, -armLength / 2, 0)
    const lMesh = new THREE.Mesh(armGeom, materials.body)
    lMesh.rotation.x = Math.PI / 2
    lUpperArm.add(lMesh)
    const lForearm = new THREE.Bone()
    lForearm.position.set(0, -armLength / 2, 0)
    const lfMesh = new THREE.Mesh(armGeom, materials.body)
    lfMesh.rotation.x = Math.PI / 2
    lForearm.add(lfMesh)
    const lHand = new THREE.Bone()
    lHand.position.set(0, -armLength / 2, 0)
    const handGeom = new THREE.BoxGeometry(0.07, 0.07, 0.1)
    const handMesh = new THREE.Mesh(handGeom, materials.body)
    lHand.add(handMesh)
    lUpperArm.add(lForearm)
    lForearm.add(lHand)
    lShoulder.add(lUpperArm)
    this.robotGroup.add(lShoulder)

    // Right arm (mirror)
    const rShoulder = new THREE.Bone()
    rShoulder.position.set(shoulderOffset, 1.3, 0)
    const rUpperArm = new THREE.Bone()
    rUpperArm.position.set(0, -armLength / 2, 0)
    const rMesh = new THREE.Mesh(armGeom, materials.body)
    rMesh.rotation.x = Math.PI / 2
    rUpperArm.add(rMesh)
    const rForearm = new THREE.Bone()
    rForearm.position.set(0, -armLength / 2, 0)
    const rfMesh = new THREE.Mesh(armGeom, materials.body)
    rfMesh.rotation.x = Math.PI / 2
    rForearm.add(rfMesh)
    const rHand = new THREE.Bone()
    rHand.position.set(0, -armLength / 2, 0)
    const rhMesh = new THREE.Mesh(handGeom, materials.body)
    rHand.add(rhMesh)
    rUpperArm.add(rForearm)
    rForearm.add(rHand)
    rShoulder.add(rUpperArm)
    this.robotGroup.add(rShoulder)

    // Legs (if morphology has legs)
    if (name !== 'pepper' && name !== 'nao') {
      const legLength = 0.45
      const legGeom = new THREE.CapsuleGeometry(0.05, legLength, 4, 8)
      const hipOffset = 0.1

      // Left leg
      const lHip = new THREE.Bone()
      lHip.position.set(-hipOffset, 0.5, 0)
      const lThigh = new THREE.Bone()
      lThigh.position.set(0, -legLength / 2, 0)
      const ltMesh = new THREE.Mesh(legGeom, materials.body)
      ltMesh.rotation.x = Math.PI / 2
      lThigh.add(ltMesh)
      const lShin = new THREE.Bone()
      lShin.position.set(0, -legLength / 2, 0)
      const lsMesh = new THREE.Mesh(legGeom, materials.body)
      lsMesh.rotation.x = Math.PI / 2
      lShin.add(lsMesh)
      const lFoot = new THREE.Bone()
      lFoot.position.set(0, -legLength / 2, 0.05)
      const footGeom = new THREE.BoxGeometry(0.1, 0.04, 0.2)
      const lfMesh2 = new THREE.Mesh(footGeom, materials.body)
      lFoot.add(lfMesh2)
      lThigh.add(lShin)
      lShin.add(lFoot)
      lHip.add(lThigh)
      this.robotGroup.add(lHip)

      // Right leg
      const rHip = new THREE.Bone()
      rHip.position.set(hipOffset, 0.5, 0)
      const rThigh = new THREE.Bone()
      rThigh.position.set(0, -legLength / 2, 0)
      const rtMesh = new THREE.Mesh(legGeom, materials.body)
      rtMesh.rotation.x = Math.PI / 2
      rThigh.add(rtMesh)
      const rShin = new THREE.Bone()
      rShin.position.set(0, -legLength / 2, 0)
      const rsMesh = new THREE.Mesh(legGeom, materials.body)
      rsMesh.rotation.x = Math.PI / 2
      rShin.add(rsMesh)
      const rFoot = new THREE.Bone()
      rFoot.position.set(0, -legLength / 2, 0.05)
      const rfMesh2 = new THREE.Mesh(footGeom, materials.body)
      rFoot.add(rfMesh2)
      rThigh.add(rShin)
      rShin.add(rFoot)
      rHip.add(rThigh)
      this.robotGroup.add(rHip)
    }

    this.extractJointNames()
    this.scene.add(this.robotGroup)
  }

  private extractJointNames(): void {
    this.jointNames = Array.from(this.joints.keys()).sort()
  }

  updateJoints(positions: number[], velocities: number[]): void {
    if (!this.robotGroup) return

    // Update procedural joints from positions array
    this.jointNames.forEach((name, index) => {
      if (index < positions.length) {
        const joint = this.joints.get(name)
        if (joint && joint.threeNode) {
          const pos = positions[index]
          this.applyJointRotation(joint.threeNode, name, pos)
        }
      }
    })
  }

  private applyJointRotation(bone: THREE.Bone, name: string, position: number): void {
    const lower = name.toLowerCase()
    const axis = this.getJointAxis(lower)
    if (axis) {
      bone.rotation[axis] = position + (this.joints.get(name)?.defaultRotation[axis] || 0)
    }
  }

  private getJointAxis(name: string): 'x' | 'y' | 'z' | null {
    if (name.includes('yaw')) return 'y'
    if (name.includes('pitch')) return 'x'
    if (name.includes('roll')) return 'z'
    if (name.includes('knee') || name.includes('elbow_pitch')) return 'x'
    return 'x'
  }

  updateGaze(target: { x: number; y: number; z: number; confidence: number }): void {
    this.gazeTarget.set(target.x, target.y, target.z)
    if (this.headBone) {
      const worldTarget = new THREE.Vector3()
      this.headBone.getWorldPosition(worldTarget)
      const direction = new THREE.Vector3().subVectors(this.gazeTarget, worldTarget).normalize()
      // Simple head tracking - in production use IK
      this.headBone.lookAt(this.gazeTarget)
    }
  }

  update(delta: number): void {
    if (this.mixer) {
      this.mixer.update(delta)
    }
    this.updateProceduralIdle(delta)
    this.updateMicrosaccades(delta)
  }

  private updateProceduralIdle(delta: number): void {
    // Breathing (0.2 Hz)
    this.breathingPhase += delta * 2 * Math.PI * 0.2
    const breath = Math.sin(this.breathingPhase) * 0.08

    // Apply breathing to torso and shoulders
    if (this.robotGroup) {
      this.robotGroup.traverse(node => {
        if (node instanceof THREE.Bone) {
          const name = node.name.toLowerCase()
          if (name.includes('spine') || name.includes('torso') || name.includes('chest')) {
            node.rotation.x += breath * 0.5
          }
          if (name.includes('shoulder')) {
            node.rotation.x += breath * 0.3
          }
        }
      })
    }

    // Postural sway (0.06 Hz)
    this.swayPhase += delta * 2 * Math.PI * 0.06
    const sway = Math.sin(this.swayPhase) * 0.02
    if (this.robotGroup) {
      this.robotGroup.traverse(node => {
        if (node instanceof THREE.Bone) {
          const name = node.name.toLowerCase()
          if (name.includes('hip') || name.includes('ankle')) {
            node.rotation.x += sway
            node.rotation.z += sway * 0.5
          }
        }
      })
    }

    // Blink (every 3-5 seconds)
    this.blinkPhase += delta
    if (this.blinkPhase > 3 + Math.random() * 2) {
      this.blinkPhase = 0
      this.triggerBlink()
    }
  }

  private triggerBlink(): void {
    // Animate eyelids - placeholder for procedural blink
    if (this.headBone) {
      this.headBone.traverse(node => {
        if (node instanceof THREE.Mesh && node.name.toLowerCase().includes('eyelid')) {
          // Scale down eyelid
          const originalScale = node.scale.y
          node.scale.y = 0.05
          setTimeout(() => { node.scale.y = originalScale }, 150)
        }
      })
    }
  }

  private updateMicrosaccades(delta: number): void {
    this.microsaccadeTimer -= delta
    if (this.microsaccadeTimer <= 0) {
      this.microsaccadeTimer = 0.5 + Math.random() * 1.5
      this.microsaccadeTarget.set(
        (Math.random() - 0.5) * 0.1,
        (Math.random() - 0.5) * 0.05
      )
    }
    // Smooth interpolation
    this.currentMicrosaccade.lerp(this.microsaccadeTarget, delta * 5)
    if (this.headBone) {
      this.headBone.rotation.y += this.currentMicrosaccade.x
      this.headBone.rotation.x += this.currentMicrosaccade.y
    }
  }

  getJointNames(): string[] {
    return this.jointNames
  }

  getJointCount(): number {
    return this.joints.size
  }

  dispose(): void {
    if (this.robotGroup) {
      this.scene.remove(this.robotGroup)
    }
    if (this.mixer) {
      this.mixer.uncacheRoot(this.robotGroup!)
    }
  }
}