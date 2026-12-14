import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RobotRig } from './renderer/RobotRig.js';
import { TelemetryDrawer } from './ui/TelemetryDrawer.js';
import { 
  affectiveAnalyzer, 
  MotionSynthesizer, 
  ttsManager,
  EmotionalState,
  MORPHOLOGIES 
} from './engine/index.js';

class KinesisEmoteSimulator {
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private robotRig!: RobotRig;
  private telemetryDrawer!: TelemetryDrawer;
  private motionSynthesizer!: MotionSynthesizer;
  private currentMorphology: 'pepper' | 'unitree_h1' = 'pepper';
  private animationId: number | null = null;
  private lastFrameTime = 0;
  private frameCount = 0;
  private currentUtterance = '';
  private isSpeaking = false;

  // UI Elements
  private utteranceInput!: HTMLInputElement;
  private speakBtn!: HTMLButtonElement;
  private languageSelect!: HTMLSelectElement;
  private emotionButtons!: NodeListOf<HTMLButtonElement>;
  private connectBtn!: HTMLButtonElement;
  private wsStatus!: HTMLElement;
  private frameCountEl!: HTMLElement;
  private latencyEl!: HTMLElement;

  // Preset phrases for testing
  private presets: Record<string, Array<{ text: string; lang: 'en' | 'fr' | 'ar'; valence: number; arousal: number }>> = {
    en: [
      { text: "Hello! I'm so happy to see you today!", lang: 'en', valence: 0.8, arousal: 0.7 },
      { text: "Wait, let me think about that for a moment...", lang: 'en', valence: 0.0, arousal: 0.1 },
      { text: "LOOK AT THIS! It's absolutely amazing!", lang: 'en', valence: 0.7, arousal: 0.9 },
      { text: "I'm feeling quite calm and relaxed right now.", lang: 'en', valence: 0.3, arousal: 0.1 },
      { text: "That's really interesting, I never knew that.", lang: 'en', valence: 0.3, arousal: 0.5 },
      { text: "WARNING! Danger detected in sector seven!", lang: 'en', valence: -0.5, arousal: 0.9 },
    ],
    fr: [
      { text: "Bonjour ! Je suis ravi de vous voir aujourd'hui !", lang: 'fr', valence: 0.8, arousal: 0.7 },
      { text: "Attendez, laissez-moi réfléchir un instant...", lang: 'fr', valence: 0.0, arousal: 0.1 },
      { text: "REGARDEZ ÇA ! C'est absolument incroyable !", lang: 'fr', valence: 0.7, arousal: 0.9 },
      { text: "Je me sens très calme et détendu en ce moment.", lang: 'fr', valence: 0.3, arousal: 0.1 },
      { text: "C'est vraiment intéressant, je ne savais pas ça.", lang: 'fr', valence: 0.3, arousal: 0.5 },
      { text: "ATTENTION ! Danger détecté dans le secteur sept !", lang: 'fr', valence: -0.5, arousal: 0.9 },
    ],
    ar: [
      { text: "مرحباً! أنا سعيد جداً برؤيتك اليوم!", lang: 'ar', valence: 0.8, arousal: 0.7 },
      { text: "انتظر، دعني أفكر في ذلك قليلاً...", lang: 'ar', valence: 0.0, arousal: 0.1 },
      { text: "انظر إلى هذا! إنه مذهل حقاً!", lang: 'ar', valence: 0.7, arousal: 0.9 },
      { text: "أشعر بالهدوء والاسترخاء الآن.", lang: 'ar', valence: 0.3, arousal: 0.1 },
      { text: "هذا مثير للاهتمام حقاً، لم أكن أعرف ذلك.", lang: 'ar', valence: 0.3, arousal: 0.5 },
      { text: "تحذير! تم اكتشاف خطر في القطاع السابع!", lang: 'ar', valence: -0.5, arousal: 0.9 },
    ],
  };

  constructor() {
    this.cacheUIElements();
    this.initThreeJS();
    this.robotRig = new RobotRig(this.scene, this.currentMorphology);
    this.telemetryDrawer = new TelemetryDrawer(this.robotRig);
    this.motionSynthesizer = new MotionSynthesizer(this.currentMorphology);
    this.setupTTS();
    this.setupEventListeners();
    this.buildPresetButtons();
    this.animate();
  }

  private cacheUIElements(): void {
    this.utteranceInput = document.getElementById('utterance-input') as HTMLInputElement;
    this.speakBtn = document.getElementById('speak-btn') as HTMLButtonElement;
    this.languageSelect = document.getElementById('language-select') as HTMLSelectElement;
    this.emotionButtons = document.querySelectorAll('#bottom-bar .btn[data-state]');
    this.connectBtn = document.getElementById('connect-btn') as HTMLButtonElement;
    this.wsStatus = document.getElementById('ws-status')!;
    this.frameCountEl = document.getElementById('frame-count')!;
    this.latencyEl = document.getElementById('latency')!;
  }

  private initThreeJS(): void {
    const container = document.getElementById('canvas-container')!;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060B19);
    this.scene.fog = new THREE.Fog(0x060B19, 8, 40);

    this.camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    this.camera.position.set(0, 1.4, 2.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.target.set(0, 1.0, 0);
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 8;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;

    // Lighting - Deep midnight theme with cyan accents
    const ambient = new THREE.AmbientLight(0x1A1A2E, 0.6);
    this.scene.add(ambient);

    const directional = new THREE.DirectionalLight(0xFFFFFF, 1.2);
    directional.position.set(4, 8, 5);
    directional.castShadow = true;
    directional.shadow.mapSize.set(2048, 2048);
    directional.shadow.camera.near = 0.5;
    directional.shadow.camera.far = 20;
    directional.shadow.camera.left = -4;
    directional.shadow.camera.right = 4;
    directional.shadow.camera.top = 4;
    directional.shadow.camera.bottom = -4;
    directional.shadow.bias = -0.0005;
    this.scene.add(directional);

    // Cyan rim light
    const rimLight = new THREE.DirectionalLight(0x00D4FF, 0.3);
    rimLight.position.set(-3, 3, -4);
    this.scene.add(rimLight);

    // Warm accent light
    const accentLight = new THREE.DirectionalLight(0xFFB800, 0.2);
    accentLight.position.set(3, 2, -3);
    this.scene.add(accentLight);

    const hemi = new THREE.HemisphereLight(0x00D4FF, 0x0B132B, 0.4);
    this.scene.add(hemi);

    // Ground plane with subtle grid
    const groundGeo = new THREE.PlaneGeometry(20, 20);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.12 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Grid helper
    const grid = new THREE.GridHelper(20, 40, 0x00D4FF, 0x0B132B);
    grid.material.opacity = 0.08;
    grid.material.transparent = true;
    grid.position.y = -0.01;
    this.scene.add(grid);

    window.addEventListener('resize', this.onResize.bind(this));
  }

  private onResize(): void {
    const container = document.getElementById('canvas-container')!;
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  }

  private setupTTS(): void {
    ttsManager.onStart(() => {
      this.isSpeaking = true;
      this.speakBtn.textContent = 'Speaking...';
      this.speakBtn.disabled = true;
      this.updateVisorForSpeech(true);
    });

    ttsManager.onEnd(() => {
      this.isSpeaking = false;
      this.speakBtn.textContent = 'Speak';
      this.speakBtn.disabled = false;
      this.updateVisorForSpeech(false);
    });

    ttsManager.onError((err) => {
      this.isSpeaking = false;
      this.speakBtn.textContent = 'Speak';
      this.speakBtn.disabled = false;
      console.error('TTS Error:', err);
    });

    ttsManager.onWordBoundary((event) => {
      this.handleWordBoundary(event);
    });
  }

  private handleWordBoundary(event: { word: string; index: number; startTime: number; duration: number }): void {
    // Trigger beat gesture on emphasized words
    const parsed = affectiveAnalyzer.analyze(this.currentUtterance);
    if (parsed.linguistic.emphasisTokens.some(t => event.word.toLowerCase().includes(t.toLowerCase()))) {
      this.motionSynthesizer.queueGesture('beat', 1.0);
    }
    
    // Trigger head nod on sentence boundaries
    if (event.word.match(/[.!?]$/)) {
      this.motionSynthesizer.queueGesture('beat', 0.5);
    }
  }

  private updateVisorForSpeech(speaking: boolean): void {
    if (speaking) {
      this.robotRig.setVisorColor(0x00FF88, 1.0);
    } else {
      this.robotRig.setVisorColor(0x00D4FF, 0.8);
    }
  }

  private setupEventListeners(): void {
    // Speak button
    this.speakBtn.addEventListener('click', () => this.handleSpeak());

    // Enter key in input
    this.utteranceInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleSpeak();
    });

    // Language change
    this.languageSelect.addEventListener('change', (e) => {
      const lang = (e.target as HTMLSelectElement).value as 'en' | 'fr' | 'ar';
      affectiveAnalyzer.setLanguage(lang);
      this.buildPresetButtons();
    });

    // Emotion override buttons
    this.emotionButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const state = btn.dataset.state as EmotionalState;
        const { valence, arousal } = this.getStateVA(state);
        this.motionSynthesizer.setEmotionalState(state, valence, arousal);
        this.robotRig.setVisorExpression(this.mapEmotionToVisor(state));
        this.log(`Emotion override: ${state}`, 'success');
      });
    });

    // Connect button (simulated)
    this.connectBtn.addEventListener('click', () => this.toggleConnection());

    // Morphology change from drawer
    window.addEventListener('morphology-change', ((e: Event) => {
      this.setMorphology((e as CustomEvent).detail);
    }) as EventListener);

    // Drawer toggle
    document.getElementById('drawer-toggle')?.addEventListener('click', () => {
      this.telemetryDrawer.toggle();
    });
  }

  private buildPresetButtons(): void {
    const container = document.getElementById('preset-buttons');
    if (!container) return;

    const lang = this.languageSelect.value as 'en' | 'fr' | 'ar';
    const phrases = this.presets[lang] || this.presets.en;

    container.innerHTML = phrases.map((p, i) => `
      <button class="btn preset-btn" data-index="${i}" title="${p.text}">
        ${p.text.length > 30 ? p.text.slice(0, 30) + '...' : p.text}
      </button>
    `).join('');

    const buttons = container.querySelectorAll('.preset-btn') as NodeListOf<HTMLButtonElement>;
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const index = parseInt(btn.dataset.index || '0');
        const phrase = phrases[index];
        this.utteranceInput.value = phrase.text;
        this.handleSpeak(phrase.valence, phrase.arousal);
      });
    });
  }

  private handleSpeak(valence?: number, arousal?: number): void {
    const text = this.utteranceInput.value.trim();
    if (!text) return;

    this.currentUtterance = text;
    const lang = this.languageSelect.value as 'en' | 'fr' | 'ar';
    
    // Analyze affect
    affectiveAnalyzer.setLanguage(lang);
    const parsed = affectiveAnalyzer.analyze(text);
    
    const v = valence ?? parsed.affective.valence;
    const a = arousal ?? parsed.affective.arousal;
    const state = affectiveAnalyzer.mapToEmotionalState(parsed.affective);

    // Set emotional state
    this.motionSynthesizer.setEmotionalState(state, v, a);
    this.robotRig.setVisorExpression(this.mapEmotionToVisor(state));

    // Speak with TTS
    const voice = ttsManager.getVoicesForLang(lang)[0] || null;
    ttsManager.speak(text, { lang: lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'ar-SA', voice });

    // Log
    this.log(`Speaking (${lang}): "${text}" (V:${v.toFixed(2)} A:${a.toFixed(2)} State:${state})`, 'info');
  }

  private getStateVA(state: EmotionalState): { valence: number; arousal: number } {
    const map: Record<EmotionalState, { valence: number; arousal: number }> = {
      joy: { valence: 0.8, arousal: 0.7 },
      curiosity: { valence: 0.3, arousal: 0.5 },
      emphasis: { valence: 0.2, arousal: 0.6 },
      calm: { valence: 0.1, arousal: 0.1 },
      thinking: { valence: 0.0, arousal: 0.1 },
      alert: { valence: -0.2, arousal: 0.8 },
      neutral: { valence: 0.0, arousal: 0.2 },
    };
    return map[state] || { valence: 0, arousal: 0.2 };
  }

  private mapEmotionToVisor(state: EmotionalState): 'neutral' | 'happy' | 'curious' | 'thinking' | 'alert' | 'sad' {
    const map: Record<EmotionalState, 'neutral' | 'happy' | 'curious' | 'thinking' | 'alert' | 'sad'> = {
      joy: 'happy',
      curiosity: 'curious',
      emphasis: 'alert',
      calm: 'neutral',
      thinking: 'thinking',
      alert: 'alert',
      neutral: 'neutral',
    };
    return map[state] || 'neutral';
  }

  private toggleConnection(): void {
    // Simulated connection toggle
    const connected = this.connectBtn.textContent === 'Disconnect';
    this.connectBtn.textContent = connected ? 'Connect' : 'Disconnect';
    this.wsStatus.textContent = connected ? 'Disconnected' : 'Connected (Local)';
    this.wsStatus.style.color = connected ? '#FF6464' : '#00FF88';
    this.log(connected ? 'Disconnected from local engine' : 'Connected to local engine', connected ? 'warn' : 'success');
  }

  private setMorphology(morphology: 'pepper' | 'unitree_h1'): void {
    this.currentMorphology = morphology;
    this.robotRig.dispose();
    this.robotRig = new RobotRig(this.scene, morphology);
    this.motionSynthesizer = new MotionSynthesizer(morphology);
    this.telemetryDrawer.setMorphology(MORPHOLOGIES[morphology]);
    this.log(`Morphology changed to: ${morphology}`, 'info');
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(this.animate.bind(this));
    const now = performance.now();
    const delta = Math.min((now - this.lastFrameTime) / 1000, 1/30); // Cap at 30fps min
    this.lastFrameTime = now;

    // Read isSpeaking to suppress unused warning (used in TTS callbacks)
    void this.isSpeaking;

    // Update motion synthesizer
    const parsed = this.currentUtterance ? affectiveAnalyzer.analyze(this.currentUtterance) : undefined;
    const output = this.motionSynthesizer.update(delta, parsed);

    // Apply to robot rig
    this.robotRig.setJointPositions(output.trajectory.points[0]?.positions || []);
    this.robotRig.updateGaze(new THREE.Vector3(
      output.gazeTarget.x,
      output.gazeTarget.y,
      output.gazeTarget.z
    ));

    // Update telemetry drawer
    this.telemetryDrawer.updateTelemetry({
      jointPositions: output.trajectory.points[0]?.positions || [],
      jointVelocities: output.trajectory.points[0]?.velocities || [],
      emotionalState: output.emotionalState,
      valence: output.valence,
      arousal: output.arousal,
      activeGestures: output.activeGestures,
      ros2Trajectory: output.trajectory,
    });

    // Update frame counter
    this.frameCount++;
    if (this.frameCount % 30 === 0) {
      this.frameCountEl.textContent = this.frameCount.toString();
      this.latencyEl.textContent = `${delta * 1000 | 0} ms`;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private log(message: string, type: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
    // Could add to a log panel
    console.log(`[${type.toUpperCase()}] ${message}`);
  }

  dispose(): void {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.robotRig.dispose();
    this.telemetryDrawer.dispose();
    this.renderer.dispose();
    this.controls.dispose();
    ttsManager.stop();
  }
}

// Initialize
const simulator = new KinesisEmoteSimulator();

// Global cleanup
window.addEventListener('beforeunload', () => simulator.dispose());

// Export for debugging
declare global {
  interface Window {
    __SIMULATOR__: KinesisEmoteSimulator;
  }
}
window.__SIMULATOR__ = simulator;