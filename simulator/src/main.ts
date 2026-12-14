import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GUI } from 'dat.gui'
import { RobotRenderer } from './renderer/RobotRenderer.js'
import { WebSocketClient } from './websocket/WebSocketClient.js'
import { TTSManager } from './tts/TTSManager.js'
import { UIManager } from './ui/UIManager.js'

class KinesisEmoteSimulator {
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private robotRenderer: RobotRenderer
  private wsClient: WebSocketClient
  private ttsManager: TTSManager
  private uiManager: UIManager
  private animationId: number | null = null
  private lastFrameTime = 0
  private frameCount = 0
  private currentMorphology = 'pepper'

  constructor() {
    this.initThreeJS()
    this.robotRenderer = new RobotRenderer(this.scene, this.currentMorphology)
    this.wsClient = new WebSocketClient(this.handleFrame.bind(this), this.handleStateChange.bind(this), this.handleError.bind(this))
    this.ttsManager = new TTSManager()
    this.uiManager = new UIManager(this.wsClient, this.ttsManager, this.robotRenderer, this.sendUtterance.bind(this), this.setMorphology.bind(this), this.setEmotionalState.bind(this))
    this.setupEventListeners()
    this.animate()
  }

  private initThreeJS(): void {
    const container = document.getElementById('canvas-container')!
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0a0a0f)
    this.scene.fog = new THREE.Fog(0x0a0a0f, 10, 50)

    this.camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100)
    this.camera.position.set(0, 1.5, 3)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.05
    this.controls.target.set(0, 1.0, 0)
    this.controls.minDistance = 1.5
    this.controls.maxDistance = 10
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05

    // Lighting
    const ambient = new THREE.AmbientLight(0x404040, 1.0)
    this.scene.add(ambient)

    const directional = new THREE.DirectionalLight(0xffffff, 1.5)
    directional.position.set(5, 10, 7)
    directional.castShadow = true
    directional.shadow.mapSize.set(2048, 2048)
    directional.shadow.camera.near = 0.5
    directional.shadow.camera.far = 20
    directional.shadow.camera.left = -5
    directional.shadow.camera.right = 5
    directional.shadow.camera.top = 5
    directional.shadow.camera.bottom = -5
    this.scene.add(directional)

    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6)
    this.scene.add(hemi)

    // Ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.ShadowMaterial({ opacity: 0.15 })
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.scene.add(ground)

    window.addEventListener('resize', this.onResize.bind(this))
  }

  private onResize(): void {
    const container = document.getElementById('canvas-container')!
    this.camera.aspect = container.clientWidth / container.clientHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(container.clientWidth, container.clientHeight)
  }

  private async handleFrame(frame: any): void {
    this.frameCount++
    const now = performance.now()
    const latency = now - frame.timestamp * 1000

    this.robotRenderer.updateJoints(frame.joint_positions, frame.joint_velocities)
    this.robotRenderer.updateGaze(frame.gaze_target)
    this.uiManager.updateTelemetry(frame)

    if (this.frameCount % 60 === 0) {
      this.uiManager.updateConnectionStatus(true, latency)
    }
  }

  private handleStateChange(state: any): void {
    this.uiManager.updateEmotionalState(state)
    this.log(`State change: ${state.state} (V:${state.valence.toFixed(2)} A:${state.arousal.toFixed(2)})`, 'success')
  }

  private handleError(error: string): void {
    this.uiManager.updateConnectionStatus(false, 0)
    this.log(`Error: ${error}`, 'error')
  }

  private sendUtterance(utterance: string, valence: number, arousal: number): void {
    this.wsClient.send({ type: 'speak', utterance, valence, arousal })
    this.ttsManager.speak(utterance)
    this.log(`Sent: "${utterance}" (V:${valence.toFixed(2)} A:${arousal.toFixed(2)})`, 'info')
  }

  private setMorphology(morphology: string): void {
    this.currentMorphology = morphology
    this.robotRenderer.loadMorphology(morphology)
    this.wsClient.send({ type: 'set_morphology', robot: morphology })
    this.log(`Morphology changed to: ${morphology}`, 'info')
  }

  private setEmotionalState(state: string): void {
    this.wsClient.send({ type: 'set_state', state })
    this.log(`Emotional state set to: ${state}`, 'info')
  }

  private setupEventListeners(): void {
    // State buttons
    document.querySelectorAll('#bottom-bar .btn[data-state]').forEach(btn => {
      btn.addEventListener('click', () => {
        const state = (btn as HTMLElement).dataset.state!
        this.setEmotionalState(state)
      })
    })
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(this.animate.bind(this))
    const now = performance.now()
    const delta = (now - this.lastFrameTime) / 1000
    this.lastFrameTime = now

    this.controls.update()
    this.robotRenderer.update(delta)
    this.renderer.render(this.scene, this.camera)
  }

  private log(message: string, type: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
    this.uiManager.log(message, type)
  }

  dispose(): void {
    if (this.animationId) cancelAnimationFrame(this.animationId)
    this.wsClient.disconnect()
    this.renderer.dispose()
    this.controls.dispose()
  }
}

// Start the simulator
const simulator = new KinesisEmoteSimulator()

// Global cleanup
window.addEventListener('beforeunload', () => simulator.dispose())

// Export for debugging
declare global {
  interface Window {
    __SIMULATOR__: KinesisEmoteSimulator
  }
}
window.__SIMULATOR__ = simulator