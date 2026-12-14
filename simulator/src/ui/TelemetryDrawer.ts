import * as THREE from 'three';
import { MorphologyConfig, EmotionalState, JointTrajectory, MORPHOLOGIES } from '../engine/types';
import { RobotRig } from '../renderer/RobotRig';

export class TelemetryDrawer {
  private container!: HTMLElement;
  private isOpen = false;
  private currentMorphology: MorphologyConfig;
  private jointHistory: Map<string, number[]> = new Map();
  private maxHistoryLength = 60;
  private jointBars: Map<string, HTMLElement> = new Map();
  private jointValues: Map<string, HTMLElement> = new Map();
  private ros2JsonDisplay!: HTMLElement;
  private emotionalStateDisplay!: HTMLElement;
  private valenceMeter!: HTMLElement;
  private arousalMeter!: HTMLElement;
  private morphologySelect!: HTMLSelectElement;

  constructor(_robotRig: RobotRig) {
    this.currentMorphology = MORPHOLOGIES.pepper;
    this.createDrawer();
    this.initJointHistory();
  }

  private createDrawer(): void {
    this.container = document.createElement('div');
    this.container.id = 'telemetry-drawer';
    this.container.innerHTML = `
      <style>
        #telemetry-drawer {
          position: fixed;
          top: 0;
          right: -480px;
          width: 460px;
          height: 100vh;
          background: linear-gradient(180deg, rgba(6, 11, 25, 0.98) 0%, rgba(11, 19, 43, 0.98) 100%);
          border-left: 1px solid rgba(0, 212, 255, 0.2);
          backdrop-filter: blur(20px);
          z-index: 1000;
          transition: right 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          display: flex;
          flex-direction: column;
          font-family: 'JetBrains Mono', 'Fira Code', monospace;
          color: #E8E8F0;
        }
        #telemetry-drawer.open {
          right: 0;
        }
        .drawer-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 20px;
          border-bottom: 1px solid rgba(0, 212, 255, 0.15);
          background: rgba(6, 11, 25, 0.9);
        }
        .drawer-title {
          font-size: 13px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: #00D4FF;
        }
        .drawer-close {
          background: none;
          border: none;
          color: #6A7AA0;
          cursor: pointer;
          padding: 8px;
          font-size: 18px;
          line-height: 1;
          transition: color 0.2s;
        }
        .drawer-close:hover { color: #00D4FF; }
        .drawer-content {
          flex: 1;
          overflow-y: auto;
          padding: 16px 20px;
        }
        .section {
          margin-bottom: 24px;
        }
        .section-title {
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #6A7AA0;
          margin-bottom: 12px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .section-title::before {
          content: '';
          width: 8px;
          height: 8px;
          background: #00D4FF;
          border-radius: 2px;
        }
        .morphology-selector {
          width: 100%;
          background: rgba(0, 10, 30, 0.8);
          border: 1px solid rgba(0, 212, 255, 0.2);
          border-radius: 8px;
          padding: 10px 12px;
          color: #E8E8F0;
          font-family: inherit;
          font-size: 13px;
          cursor: pointer;
          transition: border-color 0.2s;
        }
        .morphology-selector:focus {
          outline: none;
          border-color: #00D4FF;
        }
        .emotional-state-card {
          background: rgba(0, 10, 30, 0.6);
          border: 1px solid rgba(0, 212, 255, 0.15);
          border-radius: 10px;
          padding: 16px;
        }
        .state-badge {
          display: inline-block;
          padding: 6px 14px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 16px;
        }
        .state-joy { background: rgba(0, 255, 136, 0.15); color: #00FF88; border: 1px solid rgba(0, 255, 136, 0.3); }
        .state-curiosity { background: rgba(255, 184, 0, 0.15); color: #FFB800; border: 1px solid rgba(255, 184, 0, 0.3); }
        .state-emphasis { background: rgba(255, 100, 100, 0.15); color: #FF6464; border: 1px solid rgba(255, 100, 100, 0.3); }
        .state-calm { background: rgba(0, 200, 255, 0.15); color: #00C8FF; border: 1px solid rgba(0, 200, 255, 0.3); }
        .state-thinking { background: rgba(170, 136, 255, 0.15); color: #AA88FF; border: 1px solid rgba(170, 136, 255, 0.3); }
        .state-alert { background: rgba(255, 68, 68, 0.15); color: #FF4444; border: 1px solid rgba(255, 68, 68, 0.3); }
        .state-neutral { background: rgba(106, 122, 160, 0.15); color: #6A7AA0; border: 1px solid rgba(106, 122, 160, 0.3); }
        .meter-row {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 10px 0;
        }
        .meter-label {
          width: 70px;
          font-size: 12px;
          color: #6A7AA0;
        }
        .meter-track {
          flex: 1;
          height: 8px;
          background: rgba(0, 10, 30, 0.8);
          border-radius: 4px;
          overflow: hidden;
          border: 1px solid rgba(0, 212, 255, 0.1);
        }
        .meter-fill {
          height: 100%;
          border-radius: 4px;
          transition: width 0.3s ease, background 0.3s ease;
        }
        .meter-valence .meter-fill { background: linear-gradient(90deg, #FF4444 0%, #FFB800 50%, #00FF88 100%); }
        .meter-arousal .meter-fill { background: linear-gradient(90deg, #0B132B 0%, #00D4FF 100%); }
        .meter-value {
          width: 45px;
          font-size: 12px;
          font-variant-numeric: tabular-nums;
          text-align: right;
          color: #E8E8F0;
        }
        .joint-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 8px;
        }
        .joint-item {
          background: rgba(0, 10, 30, 0.5);
          border: 1px solid rgba(0, 212, 255, 0.08);
          border-radius: 8px;
          padding: 10px 12px;
          transition: border-color 0.2s, background 0.2s;
        }
        .joint-item.active {
          border-color: rgba(0, 212, 255, 0.4);
          background: rgba(0, 212, 255, 0.05);
        }
        .joint-name {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #6A7AA0;
          margin-bottom: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .joint-value-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .joint-value {
          font-size: 13px;
          font-variant-numeric: tabular-nums;
          color: #E8E8F0;
        }
        .joint-mini-bar {
          width: 60px;
          height: 4px;
          background: rgba(0, 10, 30, 0.8);
          border-radius: 2px;
          overflow: hidden;
        }
        .joint-mini-bar-fill {
          height: 100%;
          background: linear-gradient(90deg, #00D4FF, #00FF88);
          border-radius: 2px;
          transition: width 0.1s ease;
        }
        .ros2-inspector {
          background: rgba(0, 5, 15, 0.8);
          border: 1px solid rgba(0, 212, 255, 0.15);
          border-radius: 10px;
          padding: 12px;
          font-size: 11px;
          line-height: 1.5;
          max-height: 300px;
          overflow: auto;
          font-family: 'JetBrains Mono', monospace;
        }
        .json-key { color: #00D4FF; }
        .json-string { color: #00FF88; }
        .json-number { color: #FFB800; }
        .json-boolean { color: #AA88FF; }
        .json-null { color: #6A7AA0; }
        .json-bracket { color: #6A7AA0; }
        .active-gestures {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 8px;
        }
        .gesture-tag {
          padding: 4px 10px;
          background: rgba(0, 212, 255, 0.1);
          border: 1px solid rgba(0, 212, 255, 0.2);
          border-radius: 12px;
          font-size: 10px;
          text-transform: uppercase;
          color: #00D4FF;
        }
        .drawer-toggle {
          position: fixed;
          top: 20px;
          right: 20px;
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: linear-gradient(135deg, rgba(6, 11, 25, 0.95), rgba(11, 19, 43, 0.95));
          border: 1px solid rgba(0, 212, 255, 0.3);
          backdrop-filter: blur(10px);
          color: #00D4FF;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 999;
          transition: all 0.2s;
        }
        .drawer-toggle:hover {
          border-color: #00D4FF;
          box-shadow: 0 0 20px rgba(0, 212, 255, 0.2);
          transform: scale(1.05);
        }
        .drawer-toggle svg {
          width: 20px;
          height: 20px;
        }
      </style>
      <button class="drawer-toggle" id="drawer-toggle" aria-label="Toggle telemetry drawer">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 3h18v18H3z"/>
          <path d="M9 9h6v6H9z"/>
        </svg>
      </button>
      <div class="drawer-content">
        <div class="section">
          <div class="section-title">Morphology</div>
          <select class="morphology-selector" id="morphology-select">
            <option value="pepper">Pepper (25-DOF)</option>
            <option value="unitree_h1">Unitree H1 (27-DOF)</option>
          </select>
        </div>
        <div class="section">
          <div class="section-title">Emotional State</div>
          <div class="emotional-state-card">
            <span class="state-badge state-neutral" id="state-badge">Neutral</span>
            <div class="meter-row meter-valence">
              <span class="meter-label">Valence</span>
              <div class="meter-track"><div class="meter-fill" id="valence-meter" style="width: 50%"></div></div>
              <span class="meter-value" id="valence-value">0.00</span>
            </div>
            <div class="meter-row meter-arousal">
              <span class="meter-label">Arousal</span>
              <div class="meter-track"><div class="meter-fill" id="arousal-meter" style="width: 20%"></div></div>
              <span class="meter-value" id="arousal-value">0.20</span>
            </div>
            <div class="active-gestures" id="active-gestures"></div>
          </div>
        </div>
        <div class="section">
          <div class="section-title">Joint Positions (rad)</div>
          <div class="joint-grid" id="joint-grid"></div>
        </div>
        <div class="section">
          <div class="section-title">ROS 2 JointTrajectory JSON</div>
          <div class="ros2-inspector" id="ros2-json">{"waiting": "for trajectory data..."}</div>
        </div>
      </div>
    `;
    document.body.appendChild(this.container);

    // Create toggle button
    const toggleBtn = this.container.querySelector('#drawer-toggle') as HTMLElement;
    toggleBtn.addEventListener('click', () => this.toggle());

    // Morphology selector
    this.morphologySelect = this.container.querySelector('#morphology-select') as HTMLSelectElement;
    this.morphologySelect.addEventListener('change', (e) => {
      const value = (e.target as HTMLSelectElement).value as 'pepper' | 'unitree_h1';
      this.onMorphologyChange(value);
    });

    // Cache elements
    this.emotionalStateDisplay = this.container.querySelector('#state-badge') as HTMLElement;
    this.valenceMeter = this.container.querySelector('#valence-meter') as HTMLElement;
    this.valenceMeter = this.container.querySelector('#valence-meter') as HTMLElement;
    this.arousalMeter = this.container.querySelector('#arousal-meter') as HTMLElement;
    this.ros2JsonDisplay = this.container.querySelector('#ros2-json') as HTMLElement;

    this.buildJointGrid();
  }

  private buildJointGrid(): void {
    const grid = this.container.querySelector('#joint-grid') as HTMLElement;
    grid.innerHTML = '';
    this.jointBars.clear();
    this.jointValues.clear();

    for (const name of this.currentMorphology.jointNames) {
      const item = document.createElement('div');
      item.className = 'joint-item';
      item.id = `joint-${name.replace(/\./g, '-')}`;
      item.innerHTML = `
        <div class="joint-name">${name}</div>
        <div class="joint-value-row">
          <span class="joint-value" id="val-${name.replace(/\./g, '-')}">0.000</span>
          <div class="joint-mini-bar">
            <div class="joint-mini-bar-fill" id="bar-${name.replace(/\./g, '-')}" style="width: 50%"></div>
          </div>
        </div>
      `;
      grid.appendChild(item);
      this.jointValues.set(name, item.querySelector('.joint-value')!);
      this.jointBars.set(name, item.querySelector('.joint-mini-bar-fill')!);
    }
  }

  private initJointHistory(): void {
    for (const name of this.currentMorphology.jointNames) {
      this.jointHistory.set(name, []);
    }
  }

  private onMorphologyChange(morphology: 'pepper' | 'unitree_h1'): void {
    // This will be handled by the main app
    window.dispatchEvent(new CustomEvent('morphology-change', { detail: morphology }));
  }

  public updateTelemetry(data: {
    jointPositions: number[];
    jointVelocities: number[];
    emotionalState: EmotionalState;
    valence: number;
    arousal: number;
    activeGestures: string[];
    ros2Trajectory?: JointTrajectory;
  }): void {
    // Update emotional state
    this.updateEmotionalState(data.emotionalState, data.valence, data.arousal, data.activeGestures);

    // Update joint positions
    this.updateJoints(data.jointPositions, data.jointVelocities);

    // Update ROS 2 JSON
    if (data.ros2Trajectory) {
      this.updateROS2JSON(data.ros2Trajectory);
    }
  }

  private updateEmotionalState(state: EmotionalState, valence: number, arousal: number, gestures: string[]): void {
    if (!this.emotionalStateDisplay) return;

    this.emotionalStateDisplay.textContent = state.charAt(0).toUpperCase() + state.slice(1);
    this.emotionalStateDisplay.className = `state-badge state-${state}`;

    if (this.valenceMeter) {
      const vPercent = ((valence + 1) / 2) * 100;
      this.valenceMeter.style.width = `${vPercent}%`;
    }
    const valenceValue = this.container.querySelector('#valence-value');
    if (valenceValue) valenceValue.textContent = valence.toFixed(2);

    if (this.arousalMeter) {
      const aPercent = arousal * 100;
      this.arousalMeter.style.width = `${aPercent}%`;
    }
    const arousalValue = this.container.querySelector('#arousal-value');
    if (arousalValue) arousalValue.textContent = arousal.toFixed(2);

    // Active gestures
    const gesturesContainer = this.container.querySelector('#active-gestures');
    if (gesturesContainer) {
      gesturesContainer.innerHTML = gestures.map(g => 
        `<span class="gesture-tag">${g}</span>`
      ).join('');
    }
  }

  private updateJoints(positions: number[], velocities: number[]): void {
    const jointNames = this.currentMorphology.jointNames;
    
    for (let i = 0; i < Math.min(positions.length, jointNames.length); i++) {
      const name = jointNames[i];
      const pos = positions[i];
      const vel = velocities[i] || 0;

      const valueEl = this.jointValues.get(name);
      const barEl = this.jointBars.get(name);
      const itemEl = this.container.querySelector(`#joint-${name.replace(/\./g, '-')}`);

      if (valueEl) {
        valueEl.textContent = pos.toFixed(3);
      }

      if (barEl) {
        const limits = this.currentMorphology.jointLimits[name] || [-3, 3];
        const normalized = (pos - limits[0]) / (limits[1] - limits[0]);
        barEl.style.width = `${THREE.MathUtils.clamp(normalized * 100, 0, 100)}%`;
      }

      if (itemEl) {
        itemEl.classList.toggle('active', Math.abs(vel) > 0.01 || Math.abs(pos) > 0.1);
      }

      // Update history
      const history = this.jointHistory.get(name) || [];
      history.push(pos);
      if (history.length > this.maxHistoryLength) history.shift();
      this.jointHistory.set(name, history);
    }
  }

  private updateROS2JSON(trajectory: JointTrajectory): void {
    if (!this.ros2JsonDisplay) return;

    const jsonObj = {
      header: {
        stamp: { sec: Math.floor(Date.now() / 1000), nanosec: (Date.now() % 1000) * 1e6 },
        frame_id: 'base_link',
      },
      joint_names: trajectory.jointNames,
      points: trajectory.points.map(p => ({
        positions: p.positions.map(v => Number(v.toFixed(4))),
        velocities: p.velocities.map(v => Number(v.toFixed(4))),
        accelerations: p.accelerations.map(v => Number(v.toFixed(4))),
        time_from_start: { sec: 0, nanosec: Math.floor(p.timeFromStart * 1e9) },
      })),
    };

    this.ros2JsonDisplay.innerHTML = this.syntaxHighlight(JSON.stringify(jsonObj, null, 2));
  }

  private syntaxHighlight(json: string): string {
    return json
      .replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, (match) => {
        let cls = 'json-number';
        if (/^"/.test(match)) {
          if (/:$/.test(match)) cls = 'json-key';
          else cls = 'json-string';
        } else if (/true|false/.test(match)) cls = 'json-boolean';
        else if (/null/.test(match)) cls = 'json-null';
        return `<span class="${cls}">${match}</span>`;
      });
  }

  public setMorphology(morphology: MorphologyConfig): void {
    this.currentMorphology = morphology;
    if (this.morphologySelect) {
      this.morphologySelect.value = morphology.name.toLowerCase().includes('h1') ? 'unitree_h1' : 'pepper';
    }
    this.buildJointGrid();
    this.initJointHistory();
  }

  public toggle(): void {
    this.isOpen = !this.isOpen;
    this.container.classList.toggle('open', this.isOpen);
  }

  public getMorphology(): MorphologyConfig {
    return this.currentMorphology;
  }

  public dispose(): void {
    this.container.remove();
  }
}