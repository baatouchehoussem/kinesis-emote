import { WebSocketClient } from '../websocket/WebSocketClient.js'
import { TTSManager } from '../tts/TTSManager.js'
import { RobotRenderer } from '../renderer/RobotRenderer.js'

type SendUtteranceFn = (utterance: string, valence: number, arousal: number) => void
type SetMorphologyFn = (morphology: string) => void
type SetEmotionalStateFn = (state: string) => void

export class UIManager {
  private wsClient: WebSocketClient
  private ttsManager: TTSManager
  private robotRenderer: RobotRenderer
  private sendUtterance: SendUtteranceFn
  private setMorphology: SetMorphologyFn
  private setEmotionalState: SetEmotionalStateFn

  private utteranceInput: HTMLInputElement
  private speakBtn: HTMLButtonElement
  private connectBtn: HTMLButtonElement
  private wsDot: HTMLElement
  private wsStatus: HTMLElement
  private frameCount: HTMLElement
  private latency: HTMLElement
  private emoState: HTMLElement
  private valenceVal: HTMLElement
  private valenceMeter: HTMLElement
  private arousalVal: HTMLElement
  private arousalMeter: HTMLElement
  private gazeTarget: HTMLElement
  private microBreathing: HTMLElement
  private microSway: HTMLElement
  private microBlink: HTMLElement
  private jointGrid: HTMLElement
  private logContent: HTMLElement

  private jointElements: Map<string, HTMLElement> = new Map()
  private lastFrameTime = 0

  constructor(
    wsClient: WebSocketClient,
    ttsManager: TTSManager,
    robotRenderer: RobotRenderer,
    sendUtterance: SendUtteranceFn,
    setMorphology: SetMorphologyFn,
    setEmotionalState: SetEmotionalStateFn
  ) {
    this.wsClient = wsClient
    this.ttsManager = ttsManager
    this.robotRenderer = robotRenderer
    this.sendUtterance = sendUtterance
    this.setMorphology = setMorphology
    this.setEmotionalState = setEmotionalState

    this.cacheElements()
    this.setupEventListeners()
    this.initJointGrid()
  }

  private cacheElements(): void {
    this.utteranceInput = document.getElementById('utterance-input') as HTMLInputElement
    this.speakBtn = document.getElementById('speak-btn') as HTMLButtonElement
    this.connectBtn = document.getElementById('connect-btn') as HTMLButtonElement
    this.wsDot = document.getElementById('ws-dot')!
    this.wsStatus = document.getElementById('ws-status')!
    this.frameCount = document.getElementById('frame-count')!
    this.latency = document.getElementById('latency')!
    this.emoState = document.getElementById('emo-state')!
    this.valenceVal = document.getElementById('valence-val')!
    this.valenceMeter = document.getElementById('valence-meter')!
    this.arousalVal = document.getElementById('arousal-val')!
    this.arousalMeter = document.getElementById('arousal-meter')!
    this.gazeTarget = document.getElementById('gaze-target')!
    this.microBreathing = document.getElementById('micro-breathing')!
    this.microSway = document.getElementById('micro-sway')!
    this.microBlink = document.getElementById('micro-blink')!
    this.jointGrid = document.getElementById('joint-grid')!
    this.logContent = document.getElementById('log-content')!
  }

  private setupEventListeners(): void {
    this.connectBtn.addEventListener('click', () => this.toggleConnection())
    this.speakBtn.addEventListener('click', () => this.handleSpeak())
    this.utteranceInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleSpeak()
    })

    // TTS callbacks
    this.ttsManager.onStart(() => {
      this.log('TTS started', 'info')
    })
    this.ttsManager.onEnd(() => {
      this.log('TTS finished', 'success')
    })
    this.ttsManager.onError((err) => {
      this.log(`TTS error: ${err}`, 'error')
    })
  }

  private toggleConnection(): void {
    if (this.wsClient.connected) {
      this.wsClient.disconnect()
      this.connectBtn.textContent = 'Connect'
      this.updateConnectionStatus(false, 0)
    } else {
      this.wsClient.connect()
      this.connectBtn.textContent = 'Disconnect'
    }
  }

  private handleSpeak(): void {
    const text = this.utteranceInput.value.trim()
    if (!text) return

    // Determine valence/arousal from current emotional state badge
    const stateClass = this.emoState.className.match(/state-(\w+)/)?.[1] || 'neutral'
    const { valence, arousal } = this.getStateVA(stateClass)

    this.sendUtterance(text, valence, arousal)
  }

  private getStateVA(state: string): { valence: number; arousal: number } {
    const map: Record<string, { valence: number; arousal: number }> = {
      joy: { valence: 0.8, arousal: 0.7 },
      curiosity: { valence: 0.3, arousal: 0.5 },
      emphasis: { valence: 0.2, arousal: 0.6 },
      calm: { valence: 0.1, arousal: 0.1 },
      thinking: { valence: 0.0, arousal: 0.1 },
      alert: { valence: -0.2, arousal: 0.8 },
      neutral: { valence: 0.0, arousal: 0.2 }
    }
    return map[state] || { valence: 0, arousal: 0.2 }
  }

  updateTelemetry(frame: any): void {
    this.frameCount.textContent = frame.frame_id?.toString() || '0'

    const now = performance.now()
    if (this.lastFrameTime > 0) {
      const latency = Math.round(now - this.lastFrameTime)
      this.latency.textContent = `${latency} ms`
    }
    this.lastFrameTime = now

    // Update joint positions display
    const jointNames = this.robotRenderer.getJointNames()
    frame.joint_positions?.forEach((pos: number, i: number) => {
      if (i < jointNames.length) {
        const name = jointNames[i]
        const el = this.jointElements.get(name)
        if (el) {
          el.querySelector('.joint-value')!.textContent = pos.toFixed(3)
        }
      }
    })

    // Gaze target
    if (frame.gaze_target) {
      const g = frame.gaze_target
      this.gazeTarget.textContent = `(${g.x.toFixed(2)}, ${g.y.toFixed(2)}, ${g.z.toFixed(2)})`
    }

    // Micro-idle
    if (frame.micro_idle) {
      this.microBreathing.textContent = frame.micro_idle.breathing?.toFixed(3) || '0.000'
      this.microSway.textContent = frame.micro_idle.sway?.toFixed(3) || '0.000'
      this.microBlink.textContent = frame.micro_idle.blink_phase?.toFixed(3) || '0.000'
    }
  }

  updateEmotionalState(state: { state: string; valence: number; arousal: number }): void {
    this.emoState.textContent = state.state.charAt(0).toUpperCase() + state.state.slice(1)
    this.emoState.className = `state-badge state-${state.state}`

    this.valenceVal.textContent = state.valence.toFixed(2)
    const vPercent = ((state.valence + 1) / 2) * 100
    this.valenceMeter.style.width = `${vPercent}%`

    this.arousalVal.textContent = state.arousal.toFixed(2)
    const aPercent = state.arousal * 100
    this.arousalMeter.style.width = `${aPercent}%`
  }

  updateConnectionStatus(connected: boolean, latency: number): void {
    this.wsDot.classList.toggle('connected', connected)
    this.wsStatus.textContent = connected ? 'Connected' : 'Disconnected'
    if (connected && latency > 0) {
      this.latency.textContent = `${Math.round(latency)} ms`
    }
  }

  private initJointGrid(): void {
    const jointNames = this.robotRenderer.getJointNames()
    this.jointGrid.innerHTML = ''
    this.jointElements.clear()

    jointNames.forEach(name => {
      const div = document.createElement('div')
      div.className = 'joint-item'
      div.innerHTML = `
        <div class="joint-name">${name}</div>
        <div class="joint-value">0.000</div>
      `
      this.jointGrid.appendChild(div)
      this.jointElements.set(name, div)
    })
  }

  log(message: string, type: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
    const entry = document.createElement('div')
    entry.className = `log-entry ${type}`
    const time = new Date().toLocaleTimeString()
    entry.textContent = `[${time}] ${message}`
    this.logContent.insertBefore(entry, this.logContent.firstChild)

    // Limit log entries
    while (this.logContent.children.length > 100) {
      this.logContent.removeChild(this.logContent.lastChild!)
    }
  }
}