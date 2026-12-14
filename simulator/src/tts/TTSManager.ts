export class TTSManager {
  private synth: SpeechSynthesis | null = null
  private voices: SpeechSynthesisVoice[] = []
  private currentUtterance: SpeechSynthesisUtterance | null = null
  private onStartCallback: (() => void) | null = null
  private onEndCallback: (() => void) | null = null
  private onErrorCallback: ((error: string) => void) | null = null

  constructor() {
    if ('speechSynthesis' in window) {
      this.synth = window.speechSynthesis
      this.loadVoices()
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices()
      }
    } else {
      console.warn('Web Speech API not supported')
    }
  }

  private loadVoices(): void {
    if (this.synth) {
      this.voices = this.synth.getVoices()
      console.log(`Loaded ${this.voices.length} TTS voices`)
    }
  }

  speak(text: string, options: {
    lang?: string
    rate?: number
    pitch?: number
    volume?: number
    voiceName?: string
  } = {}): void {
    if (!this.synth) {
      console.warn('TTS not available')
      return
    }

    this.stop()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = options.lang || 'en-US'
    utterance.rate = options.rate ?? 1.0
    utterance.pitch = options.pitch ?? 1.0
    utterance.volume = options.volume ?? 1.0

    if (options.voiceName) {
      const voice = this.voices.find(v => v.name === options.voiceName)
      if (voice) utterance.voice = voice
    } else {
      // Prefer a natural-sounding English voice
      const preferred = this.voices.find(v =>
        v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Microsoft') || v.name.includes('Apple'))
      )
      if (preferred) utterance.voice = preferred
    }

    utterance.onstart = () => {
      this.onStartCallback?.()
    }

    utterance.onend = () => {
      this.currentUtterance = null
      this.onEndCallback?.()
    }

    utterance.onerror = (event) => {
      this.onErrorCallback?.(event.error)
      this.currentUtterance = null
    }

    this.currentUtterance = utterance
    this.synth.speak(utterance)
  }

  stop(): void {
    if (this.synth && this.synth.speaking) {
      this.synth.cancel()
      this.currentUtterance = null
    }
  }

  pause(): void {
    if (this.synth && this.synth.speaking && !this.synth.paused) {
      this.synth.pause()
    }
  }

  resume(): void {
    if (this.synth && this.synth.paused) {
      this.synth.resume()
    }
  }

  getVoices(): SpeechSynthesisVoice[] {
    return this.voices
  }

  get speaking(): boolean {
    return this.synth?.speaking ?? false
  }

  onStart(callback: () => void): void {
    this.onStartCallback = callback
  }

  onEnd(callback: () => void): void {
    this.onEndCallback = callback
  }

  onError(callback: (error: string) => void): void {
    this.onErrorCallback = callback
  }
}