import gsap from 'gsap';
import type { EventBus, PromptInfo } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing HUD element: ${selector}`);
  return el;
}

/**
 * Quiet heads-up display: a resonance rule, a gravity glyph, a sound toggle,
 * one-line voices with a speaker label, contextual prompts without boxes, and
 * a single small-caps notice at the top.
 */
export class HUD {
  private root = must('#hud');
  private gravityEl = must('#gravity');
  private soundBtn = must<HTMLButtonElement>('#btn-sound');
  private voiceEl = must('#voice');
  private whisperEl = must('#whisper');
  private speakerEl = must('#whisper-speaker');
  private promptEl = must('#prompt');
  private promptKey = must('#prompt-key');
  private promptLabel = must('#prompt-label');
  private lookHint = must('#look-hint');
  private guideEl = must('#guide');
  private noticeEl = must('#notice');
  private dashMeter = must('#dash-meter');
  private dashFill = must('#dash-meter-fill');
  private noticeTimer = 0;
  private noticeActive = false;
  private noticePriority = 0;
  private noticePending: { text: string; duration: number; priority: number } | null = null;
  private dashState = '';
  private voiceTimer = 0;
  private guideOn = false;

  constructor(
    private events: EventBus,
    private audio: AudioEngine,
    private touch: boolean,
  ) {
    this.soundBtn.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.soundBtn.classList.toggle('muted', muted);
      this.soundBtn.setAttribute('aria-pressed', String(muted));
    });

    window.addEventListener('keydown', (e) => {
      if (e.repeat || this.root.classList.contains('hidden')) return;
      if (e.code === 'KeyM') this.toggleSound();
    });

    this.wireEvents();
  }

  private wireEvents(): void {
    this.events.on('hud:visible', ({ visible }) => {
      this.root.classList.toggle('hidden', !visible);
      if (!visible) {
        this.hideWhisper();
        this.setPrompt(null);
        this.setLookHint(false);
        this.hideGuide();
        this.hideNotice();
      }
    });

    this.events.on('gravity:changed', ({ inverted }) => this.setGravity(inverted, true));

    this.events.on('prompt:changed', (prompt) => this.setPrompt(prompt));

    this.events.on('echo:show', ({ text, speaker }) => this.showWhisper(text, 5600, speaker ?? ''));
  }

  get whisperVisible(): boolean {
    return !this.voiceEl.classList.contains('hidden');
  }

  get noticeVisible(): boolean {
    return !this.noticeEl.classList.contains('hidden');
  }

  /** Desktop resonance readiness: a small label and a hairline fill. */
  setDashState(unlocked: boolean, cooldown01: number, ready: boolean): void {
    const fill = Math.round(clamp01(1 - cooldown01) * 100);
    const key = `${unlocked ? 1 : 0}:${fill}:${ready ? 1 : 0}`;
    if (key === this.dashState) return;
    this.dashState = key;
    this.dashMeter.classList.toggle('hidden', !unlocked);
    this.dashMeter.classList.toggle('ready', ready);
    this.dashMeter.classList.toggle('cooling', unlocked && !ready);
    this.dashFill.style.width = `${fill}%`;
  }

  setGravity(inverted: boolean, animate = false): void {
    this.gravityEl.dataset.up = String(inverted);
    if (animate) {
      gsap.killTweensOf(this.gravityEl);
      gsap.fromTo(this.gravityEl, { scale: 1.14 }, { scale: 1, duration: 0.5, ease: 'power2.out' });
    }
  }

  setPrompt(prompt: PromptInfo | null): void {
    if (!prompt) {
      this.promptEl.classList.add('hidden');
      return;
    }
    // On touch screens the dedicated Interact button replaces the key hint.
    if (this.touch && prompt.action === 'interact') {
      this.promptEl.classList.add('hidden');
      return;
    }
    this.promptLabel.textContent = prompt.label;
    if (prompt.key) {
      this.promptKey.textContent = prompt.key;
      this.promptKey.classList.remove('hidden');
    } else {
      this.promptKey.classList.add('hidden');
    }
    this.promptEl.classList.toggle('info', prompt.action !== 'interact');
    this.promptEl.classList.toggle('interact', prompt.action === 'interact');
    this.promptEl.classList.remove('hidden');
  }

  /** Shows a spoken line with an optional speaker label. */
  showWhisper(text: string, duration = 4800, speaker = ''): void {
    window.clearTimeout(this.voiceTimer);
    this.speakerEl.textContent = speaker;
    this.whisperEl.textContent = text;
    this.voiceEl.classList.remove('hidden');
    this.voiceEl.style.opacity = '';
    gsap.killTweensOf(this.voiceEl);
    gsap.fromTo(this.voiceEl, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.85, ease: 'power2.out' });
    this.voiceTimer = window.setTimeout(() => this.fadeWhisper(), duration);
  }

  hideWhisper(): void {
    window.clearTimeout(this.voiceTimer);
    gsap.killTweensOf(this.voiceEl);
    this.voiceEl.classList.add('hidden');
    this.voiceEl.style.opacity = '';
  }

  private fadeWhisper(): void {
    gsap.killTweensOf(this.voiceEl);
    gsap.to(this.voiceEl, {
      opacity: 0,
      duration: 1.2,
      ease: 'power2.in',
      onComplete: () => {
        this.voiceEl.classList.add('hidden');
        this.voiceEl.style.opacity = '';
      },
    });
  }

  setLookHint(visible: boolean): void {
    this.lookHint.classList.toggle('hidden', !visible);
  }

  resetForNewRun(): void {
    this.setGravity(false);
    this.hideWhisper();
    this.hideGuide();
    this.hideNotice();
    this.setPrompt(null);
    this.setDashState(false, 0, false);
  }

  /** Shows a quiet contextual guide line that disappears once learned. */
  showGuide(text: string): void {
    if (this.guideOn) {
      if (this.guideEl.textContent === text) return;
      this.guideEl.textContent = text;
      return;
    }
    this.guideOn = true;
    this.guideEl.textContent = text;
    this.guideEl.classList.remove('hidden');
    gsap.killTweensOf(this.guideEl);
    gsap.fromTo(this.guideEl, { opacity: 0, y: 5 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
  }

  hideGuide(): void {
    if (!this.guideOn) return;
    this.guideOn = false;
    gsap.killTweensOf(this.guideEl);
    gsap.to(this.guideEl, {
      opacity: 0,
      duration: 0.3,
      ease: 'power2.in',
      onComplete: () => {
        if (this.guideOn) return;
        this.guideEl.classList.add('hidden');
        this.guideEl.style.opacity = '';
      },
    });
  }

  /**
   * Brief system notice. Higher priority notices (progression, discoveries)
   * replace lower-priority hints. Lower-priority hints wait in a single slot
   * until the current notice has been read, so notices never stack.
   */
  showNotice(text: string, duration = 2600, priority = 0): void {
    const prio = priority;
    const dur = Math.max(300, priority >= 2 ? Math.max(duration, 3000) : duration);
    if (this.noticeActive) {
      if (prio < this.noticePriority) {
        if (!this.noticePending || prio >= this.noticePending.priority) {
          this.noticePending = { text, duration: dur, priority: prio };
        }
        return;
      }
      this.noticePending = null;
    }
    this.displayNotice(text, dur, prio);
  }

  private displayNotice(text: string, duration: number, priority: number): void {
    window.clearTimeout(this.noticeTimer);
    this.noticeActive = true;
    this.noticePriority = priority;
    this.noticeEl.textContent = text;
    this.noticeEl.classList.remove('hidden');
    gsap.killTweensOf(this.noticeEl);
    this.noticeEl.style.opacity = '';
    gsap.fromTo(this.noticeEl, { opacity: 0, y: -5 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
    this.noticeTimer = window.setTimeout(() => this.finishNotice(), duration);
  }

  private finishNotice(): void {
    window.clearTimeout(this.noticeTimer);
    if (!this.noticeActive) return;
    this.noticeActive = false;
    this.noticePriority = 0;
    gsap.killTweensOf(this.noticeEl);
    gsap.to(this.noticeEl, {
      opacity: 0,
      duration: 0.4,
      ease: 'power2.in',
      onComplete: () => {
        if (this.noticeActive) return;
        this.noticeEl.classList.add('hidden');
        this.noticeEl.style.opacity = '';
        const next = this.noticePending;
        this.noticePending = null;
        if (next) this.displayNotice(next.text, next.duration, next.priority);
      },
    });
  }

  /** Clears the current notice and any queued hint immediately. */
  hideNotice(): void {
    window.clearTimeout(this.noticeTimer);
    this.noticePending = null;
    this.noticeActive = false;
    this.noticePriority = 0;
    gsap.killTweensOf(this.noticeEl);
    this.noticeEl.classList.add('hidden');
    this.noticeEl.style.opacity = '';
  }

  private toggleSound(): void {
    const muted = this.audio.toggleMute();
    this.soundBtn.classList.toggle('muted', muted);
    this.soundBtn.setAttribute('aria-pressed', String(muted));
  }
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}
