export type TTSVoice = SpeechSynthesisVoice;
export type TTSEventCallback = (event: SpeechSynthesisEvent) => void;

export interface TTSOptions {
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  voice?: SpeechSynthesisVoice | null;
}

export interface WordBoundaryEvent {
  word: string;
  index: number;
  startTime: number;
  duration: number;
}

export class TTSManager {
  private synth: SpeechSynthesis | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private _currentUtterance: SpeechSynthesisUtterance | null = null;
  private onStartCallback: (() => void) | null = null;
  private onEndCallback: (() => void) | null = null;
  private onErrorCallback: ((error: string) => void) | null = null;
  private onWordBoundaryCallback: ((event: WordBoundaryEvent) => void) | null = null;
  private wordIndex = 0;
  private words: string[] = [];

  constructor() {
    if ('speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices();
      }
    } else {
      console.warn('Web Speech API not supported in this browser');
    }
  }

  private loadVoices(): void {
    if (this.synth) {
      this.voices = this.synth.getVoices();
      console.log(`TTS: Loaded ${this.voices.length} voices`);
    }
  }

  getVoices(): SpeechSynthesisVoice[] {
    return this.voices;
  }

  getVoicesForLang(lang: string): SpeechSynthesisVoice[] {
    const prefix = lang.split('-')[0];
    return this.voices.filter(v => v.lang.startsWith(prefix));
  }

  speak(text: string, options: TTSOptions = {}): void {
    if (!this.synth) {
      console.warn('TTS not available');
      this.onErrorCallback?.('Speech synthesis not supported');
      return;
    }

    this.stop();

    this.words = text.trim().split(/\s+/).filter(w => w.length > 0);
    this.wordIndex = 0;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = options.lang || 'en-US';
    utterance.rate = options.rate ?? 1.0;
    utterance.pitch = options.pitch ?? 1.0;
    utterance.volume = options.volume ?? 1.0;

    if (options.voice) {
      utterance.voice = options.voice;
    } else {
      // Auto-select best voice for language
      const langPrefix = utterance.lang.split('-')[0];
      const preferred = this.voices.find(v => 
        v.lang.startsWith(langPrefix) && 
        (v.name.includes('Google') || v.name.includes('Microsoft') || v.name.includes('Apple') || v.name.includes('Natural'))
      );
      if (preferred) utterance.voice = preferred;
    }

    utterance.onstart = () => {
      this.onStartCallback?.();
    };

    utterance.onend = () => {
      this._currentUtterance = null;
      this.wordIndex = 0;
      this.onEndCallback?.();
    };

    utterance.onerror = (event) => {
      this.onErrorCallback?.(event.error);
      this._currentUtterance = null;
    };

    utterance.onboundary = (event) => {
      if (event.name === 'word') {
        const word = this.words[this.wordIndex] || '';
        this.onWordBoundaryCallback?.({
          word,
          index: this.wordIndex,
          startTime: event.elapsedTime / 1000,
          duration: 0, // Not provided by API
        });
        this.wordIndex++;
      }
    };

    this._currentUtterance = utterance;
    this.synth.speak(utterance);
  }

  stop(): void {
    if (this.synth && this.synth.speaking) {
      this.synth.cancel();
      this._currentUtterance = null;
    }
  }

  pause(): void {
    if (this.synth && this.synth.speaking && !this.synth.paused) {
      this.synth.pause();
    }
  }

  resume(): void {
    if (this.synth && this.synth.paused) {
      this.synth.resume();
    }
  }

  get speaking(): boolean {
    return this.synth?.speaking ?? false;
  }

  get pending(): boolean {
    return this.synth?.pending ?? false;
  }

  get paused(): boolean {
    return this.synth?.paused ?? false;
  }

  get currentUtterance(): SpeechSynthesisUtterance | null {
    return this._currentUtterance;
  }

  onStart(callback: () => void): void {
    this.onStartCallback = callback;
  }

  onEnd(callback: () => void): void {
    this.onEndCallback = callback;
  }

  onError(callback: (error: string) => void): void {
    this.onErrorCallback = callback;
  }

  onWordBoundary(callback: (event: WordBoundaryEvent) => void): void {
    this.onWordBoundaryCallback = callback;
  }

  // Get estimated timing for synchronization
  estimateTiming(text: string, rate = 1.0): { totalDuration: number; wordTimings: Array<{ word: string; start: number; end: number }> } {
    const words = text.trim().split(/\s+/).filter(w => w.length > 0);
    let currentTime = 0;
    const wordTimings = words.map(word => {
      const start = currentTime;
      const duration = Math.max(0.15, word.length * 0.04) / rate;
      currentTime += duration + 0.05 / rate; // small gap between words
      return { word, start, end: start + duration };
    });
    return { totalDuration: currentTime, wordTimings };
  }
}

export const ttsManager = new TTSManager();