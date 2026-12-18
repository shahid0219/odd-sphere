import gsap from 'gsap';
import type { EventBus } from '../game/EventBus';
import type { Input } from '../core/Input';
import type { AudioEngine } from '../core/Audio';
import type { Screens } from './Screens';

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing HUD element: ${selector}`);
  return el;
}

/** In-game heads-up display: fragments, objective compass, gravity, prompts, toasts and lore. */
export class HUD {
  private root = must('#hud');
  private fragCount = must('#frag-count');
  private pipsEl = must('#frag-pips');
  private gravityPill = must('#gravity-pill');
  private gravityText = must('#gravity-text');
  private objectiveEl = must('#objective');
  private objectiveLabel = must('#obj-label');
  private objectiveTarget = must('#obj-target');
  private objectiveDist = must('#obj-dist');
  private objectiveArrow = must('#obj-arrow');
  private promptEl = must('#prompt');
  private promptKey = must('#prompt-key');
  private promptLabel = must('#prompt-label');
  private toastsEl = must('#toasts');
  private loreEl = must('#lore');
  private loreTitle = must('#lore-title');
  private loreText = must('#lore-text');
  private lockHint = must('#lock-hint');
  private soundBtn = must<HTMLButtonElement>('#btn-sound');
  private helpBtn = must<HTMLButtonElement>('#btn-help');

  private pips: HTMLElement[] = [];
  private loreTimer = 0;
  private lastPromptAction: string | null = null;

  constructor(
    private events: EventBus,
    private input: Input,
    private audio: AudioEngine,
    private screens: Screens,
    total: number,
    private touch: boolean,
  ) {
    must('#frag-total').textContent = String(total);
    this.pipsEl.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const pip = document.createElement('span');
      pip.className = 'pip';
      this.pipsEl.appendChild(pip);
      this.pips.push(pip);
    }

    this.soundBtn.addEventListener('click', () => this.toggleSound());
    this.helpBtn.addEventListener('click', () => this.toggleHelp());
    window.addEventListener('keydown', (e) => {
      if (this.root.classList.contains('hidden')) return;
      if (e.key === 'Escape' && this.screens.isHelpOpen) this.toggleHelp();
      else if (e.code === 'KeyH' && !e.repeat) this.toggleHelp();
      else if (e.code === 'KeyM' && !e.repeat) this.toggleSound();
    });

    this.wireEvents();
  }

  private wireEvents(): void {
    this.events.on('game:started', () => {
      this.root.classList.remove('hidden');
    });
    this.events.on('hud:visible', ({ visible }) => {
      this.root.classList.toggle('hidden', !visible);
      if (!visible) {
        this.hidePrompt();
        this.hideLore();
        this.lockHint.classList.add('hidden');
      }
    });
    this.events.on('game:restarted', () => {
      this.setFragments(0);
      this.setGravity(false, false);
      this.hideLore();
      gsap.fromTo(this.fragCount, { scale: 1.4 }, { scale: 1, duration: 0.4, ease: 'power2.out' });
    });
    this.events.on('fragment:collected', ({ count }) => {
      this.setFragments(count);
      gsap.killTweensOf(this.fragCount);
      gsap.fromTo(this.fragCount, { scale: 1.55, color: '#9ff8ff' }, { scale: 1, color: '#f2efff', duration: 0.55, ease: 'back.out(2.5)' });
      const pip = this.pips[count - 1];
      if (pip) gsap.fromTo(pip, { scale: 2.1 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    });
    this.events.on('gravity:changed', ({ inverted }) => {
      this.setGravity(inverted, true);
    });
    this.events.on('objective:update', (info) => {
      this.objectiveLabel.textContent = info.label;
      this.objectiveTarget.textContent = info.target;
      this.objectiveDist.textContent = `${info.distance} m`;
      this.objectiveEl.classList.toggle('portal', info.portal);
      this.objectiveArrow.style.transform = `rotate(${info.bearing + info.roll}rad)`;
    });
    this.events.on('prompt:changed', (prompt) => {
      // On touch screens the dedicated Listen button replaces the key hint.
      if (!prompt || (this.touch && prompt.action === 'interact')) {
        this.hidePrompt();
        return;
      }
      this.lastPromptAction = prompt.action;
      this.promptLabel.textContent = prompt.label;
      if (prompt.key) {
        this.promptKey.textContent = prompt.key;
        this.promptKey.classList.remove('hidden');
      } else {
        this.promptKey.classList.add('hidden');
      }
      this.promptEl.classList.toggle('info', prompt.action !== 'interact');
      this.promptEl.classList.toggle('portal', prompt.action === 'portal');
      if (this.promptEl.classList.contains('hidden')) {
        this.promptEl.classList.remove('hidden');
        gsap.fromTo(this.promptEl, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
      }
    });
    this.events.on('toast', ({ text, tone }) => this.addToast(text, tone ?? 'info'));
    this.events.on('lore:show', ({ title, text }) => this.showLore(title, text));
  }

  /** Syncs the fragment tracker (used when a saved run is restored). */
  setFragments(count: number): void {
    this.fragCount.textContent = String(count);
    this.pips.forEach((pip, i) => pip.classList.toggle('lit', i < count));
  }

  private setGravity(inverted: boolean, animate: boolean): void {
    this.gravityPill.dataset.state = inverted ? 'inverted' : 'normal';
    this.gravityText.textContent = inverted ? 'Up' : 'Down';
    if (animate) {
      gsap.killTweensOf(this.gravityPill);
      gsap.fromTo(this.gravityPill, { scale: 1.12 }, { scale: 1, duration: 0.5, ease: 'back.out(2)' });
    }
  }

  private hidePrompt(): void {
    this.promptEl.classList.add('hidden');
    this.lastPromptAction = null;
  }

  private addToast(text: string, tone: 'info' | 'good' | 'warn'): void {
    while (this.toastsEl.children.length >= 3) this.toastsEl.firstElementChild?.remove();
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = text;
    this.toastsEl.appendChild(el);
    gsap.fromTo(el, { opacity: 0, y: 12, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'power2.out' });
    gsap.to(el, {
      opacity: 0,
      y: -8,
      duration: 0.45,
      delay: 4.6,
      ease: 'power2.in',
      onComplete: () => el.remove(),
    });
  }

  private showLore(title: string, text: string): void {
    window.clearTimeout(this.loreTimer);
    this.loreTitle.textContent = title;
    this.loreText.textContent = text;
    this.loreEl.classList.remove('hidden');
    gsap.killTweensOf(this.loreEl);
    gsap.fromTo(this.loreEl, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
    this.loreTimer = window.setTimeout(() => this.hideLore(), 8000);
  }

  private hideLore(): void {
    if (this.loreEl.classList.contains('hidden')) return;
    gsap.killTweensOf(this.loreEl);
    gsap.to(this.loreEl, {
      opacity: 0,
      y: 8,
      duration: 0.4,
      ease: 'power2.in',
      onComplete: () => this.loreEl.classList.add('hidden'),
    });
  }

  /** Shows the "click to capture the mouse" hint when pointer lock is not active. */
  setLockHintVisible(visible: boolean): void {
    this.lockHint.classList.toggle('hidden', !visible);
  }

  private toggleSound(): void {
    const muted = this.audio.toggleMute();
    this.soundBtn.classList.toggle('muted', muted);
    this.soundBtn.setAttribute('aria-pressed', String(muted));
  }

  private toggleHelp(): void {
    const open = this.screens.toggleHelp();
    if (open) {
      this.input.exitPointerLock();
    } else if (!document.body.classList.contains('is-touch')) {
      this.input.requestPointerLock();
    }
    this.audio.uiClick();
  }

  /** Exposed for the game loop. */
  get promptAction(): string | null {
    return this.lastPromptAction;
  }
}
