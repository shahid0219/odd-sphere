import gsap from 'gsap';
import type { EventBus, PromptInfo } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing HUD element: ${selector}`);
  return el;
}

/**
 * Quiet heads-up display: a row of mote lights, a gravity glyph, a sound
 * toggle, key hints that retire once used, one-line whispers and contextual
 * prompts. No objective text, no panels, no toasts.
 */
export class HUD {
  private root = must('#hud');
  private gravityEl = must('#gravity');
  private soundBtn = must<HTMLButtonElement>('#btn-sound');
  private whisperEl = must('#whisper');
  private promptEl = must('#prompt');
  private promptKey = must('#prompt-key');
  private promptLabel = must('#prompt-label');
  private lookHint = must('#look-hint');
  private keysEl = must('#keys');
  private guideEl = must('#guide');
  private noticeEl = must('#notice');
  private noticeTimer = 0;

  private whisperTimer = 0;
  private keysTimer = 0;
  private keysShownFor = 0;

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
      this.markKeyUsed(e.code);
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

    this.events.on('echo:show', ({ text }) => this.showWhisper(text));
  }

  setMotes(_count: number, _total?: number): void {
    // Motes are no longer part of progression.
  }

  setGravity(inverted: boolean, animate = false): void {
    this.gravityEl.dataset.up = String(inverted);
    if (animate) {
      gsap.killTweensOf(this.gravityEl);
      gsap.fromTo(this.gravityEl, { scale: 1.16 }, { scale: 1, duration: 0.45, ease: 'back.out(2)' });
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

  showWhisper(text: string): void {
    window.clearTimeout(this.whisperTimer);
    this.whisperEl.textContent = text;
    this.whisperEl.classList.remove('hidden', 'fading');
    this.whisperEl.style.opacity = '';
    gsap.killTweensOf(this.whisperEl);
    gsap.fromTo(this.whisperEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' });
    this.whisperTimer = window.setTimeout(() => this.fadeWhisper(), 4800);
  }

  hideWhisper(): void {
    window.clearTimeout(this.whisperTimer);
    gsap.killTweensOf(this.whisperEl);
    this.whisperEl.classList.add('hidden');
  }

  private fadeWhisper(): void {
    gsap.killTweensOf(this.whisperEl);
    gsap.to(this.whisperEl, {
      opacity: 0,
      duration: 1.1,
      ease: 'power2.in',
      onComplete: () => this.whisperEl.classList.add('hidden'),
    });
  }

  setLookHint(visible: boolean): void {
    this.lookHint.classList.toggle('hidden', !visible);
  }

  /** Desktop only: show tiny key hints that retire as each key is first used. */
  showKeysOnce(): void {
    if (this.touch) return;
    window.clearTimeout(this.keysTimer);
    this.keysEl.classList.remove('hidden', 'fade-all');
    this.keysEl.querySelectorAll('.key-hint').forEach((el) => el.classList.remove('used'));
    const stamp = ++this.keysShownFor;
    this.keysTimer = window.setTimeout(() => {
      if (stamp === this.keysShownFor) this.keysEl.classList.add('fade-all');
    }, 15000);
  }

  private markKeyUsed(code: string): void {
    let hint = '';
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) hint = 'move';
    else if (code === 'Space') hint = 'jump';
    else if (code === 'KeyQ' || code === 'KeyF') hint = 'flip';
    else if (code === 'ShiftLeft' || code === 'ShiftRight') hint = 'sprint';
    if (!hint) return;
    const el = this.keysEl.querySelector(`.key-hint[data-hint="${hint}"]`);
    el?.classList.add('used');
  }

  resetForNewRun(): void {
    this.setGravity(false);
    this.hideWhisper();
    this.hideGuide();
    this.hideNotice();
    this.setPrompt(null);
  }

  /** Shows a short contextual guide line that disappears once learned. */
  showGuide(text: string): void {
    if (this.guideEl.textContent === text && !this.guideEl.classList.contains('hidden')) return;
    this.guideEl.textContent = text;
    this.guideEl.classList.remove('hidden');
    gsap.killTweensOf(this.guideEl);
    gsap.fromTo(this.guideEl, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
  }

  hideGuide(): void {
    if (this.guideEl.classList.contains('hidden')) return;
    gsap.killTweensOf(this.guideEl);
    gsap.to(this.guideEl, { opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: () => this.guideEl.classList.add('hidden') });
  }

  /** Brief system notice (checkpoint, respawn, island name, mechanic tip). */
  showNotice(text: string, duration = 2400): void {
    window.clearTimeout(this.noticeTimer);
    this.noticeEl.textContent = text;
    this.noticeEl.classList.remove('hidden');
    gsap.killTweensOf(this.noticeEl);
    gsap.fromTo(this.noticeEl, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
    this.noticeTimer = window.setTimeout(() => this.hideNotice(), duration);
  }

  hideNotice(): void {
    window.clearTimeout(this.noticeTimer);
    if (this.noticeEl.classList.contains('hidden')) return;
    gsap.killTweensOf(this.noticeEl);
    gsap.to(this.noticeEl, { opacity: 0, duration: 0.4, ease: 'power2.in', onComplete: () => this.noticeEl.classList.add('hidden') });
  }

  private toggleSound(): void {
    const muted = this.audio.toggleMute();
    this.soundBtn.classList.toggle('muted', muted);
    this.soundBtn.setAttribute('aria-pressed', String(muted));
  }
}
