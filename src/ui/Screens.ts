import gsap from 'gsap';
import { formatTime } from '../utils/math';

export interface CompleteStats {
  time: number;
  fragments: number;
  total: number;
  flips: number;
}

export interface ScreenHandlers {
  onEnter: () => void;
  onRestart: () => void;
  onContinue: () => void;
}

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing UI element: ${selector}`);
  return el;
}

/** Owns the loading, intro, completion, help and error overlays. */
export class Screens {
  private loading = must('#loading');
  private loadingBar = must('#loading-bar');
  private loadingStatus = must('#loading-status');
  private intro = must('#intro');
  private hud = must('#hud');
  private complete = must('#complete');
  private error = must('#error');
  private errorMessage = must('#error-message');
  private fade = must('#fade');
  private help = must('#help');
  private helpOpen = false;

  constructor(handlers: ScreenHandlers) {
    must<HTMLButtonElement>('#btn-enter').addEventListener('click', () => handlers.onEnter());
    must<HTMLButtonElement>('#btn-continue').addEventListener('click', () => handlers.onContinue());
    must<HTMLButtonElement>('#btn-restart').addEventListener('click', () => handlers.onRestart());
    must<HTMLButtonElement>('#btn-retry').addEventListener('click', () => window.location.reload());
    must<HTMLButtonElement>('#btn-help-close').addEventListener('click', () => this.setHelp(false));
  }

  setLoading(progress: number, text: string): void {
    const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
    this.loadingBar.style.width = `${pct}%`;
    this.loadingStatus.textContent = text;
  }

  hideLoading(): void {
    if (this.loading.classList.contains('hidden')) return;
    gsap.to(this.loading, {
      opacity: 0,
      duration: 0.6,
      ease: 'power2.out',
      onComplete: () => this.loading.classList.add('hidden'),
    });
  }

  showIntro(): void {
    this.hideLoading();
    this.intro.classList.remove('hidden');
    gsap.fromTo(this.intro, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power2.out' });
    gsap.fromTo(
      this.intro.querySelectorAll('.reveal'),
      { y: 26, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.9, stagger: 0.09, delay: 0.35, ease: 'power3.out' },
    );
  }

  hideIntro(): void {
    if (this.intro.classList.contains('hidden')) return;
    this.intro.style.pointerEvents = 'none';
    gsap.to(this.intro, {
      opacity: 0,
      duration: 0.55,
      ease: 'power2.inOut',
      onComplete: () => {
        this.intro.classList.add('hidden');
        this.intro.style.pointerEvents = '';
      },
    });
  }

  showHud(visible: boolean): void {
    this.hud.classList.toggle('hidden', !visible);
    if (visible) {
      gsap.fromTo(this.hud, { opacity: 0 }, { opacity: 1, duration: 0.7, ease: 'power2.out' });
    }
  }

  showComplete(stats: CompleteStats): void {
    const timeEl = must('#stat-time');
    const fragEl = must('#stat-fragments');
    const flipEl = must('#stat-flips');
    timeEl.textContent = formatTime(stats.time);
    fragEl.textContent = `${stats.fragments} / ${stats.total}`;
    flipEl.textContent = String(stats.flips);

    this.complete.classList.remove('hidden');
    gsap.killTweensOf(this.complete);
    gsap.fromTo(this.complete, { opacity: 0 }, { opacity: 1, duration: 1.1, ease: 'power2.out' });
    gsap.fromTo(
      this.complete.querySelectorAll('.reveal'),
      { y: 24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.9, stagger: 0.1, delay: 0.4, ease: 'power3.out' },
    );
  }

  hideComplete(): void {
    gsap.killTweensOf(this.complete);
    this.complete.classList.add('hidden');
    this.complete.style.opacity = '';
  }

  showError(message: string): void {
    this.loading.classList.add('hidden');
    this.intro.classList.add('hidden');
    this.hud.classList.add('hidden');
    this.errorMessage.textContent = message;
    this.error.classList.remove('hidden');
  }

  /** Brief dark flash used for respawns and transitions. */
  flash(): void {
    gsap.killTweensOf(this.fade);
    gsap.fromTo(this.fade, { opacity: 0.85 }, { opacity: 0, duration: 0.65, ease: 'power2.out' });
  }

  setHelp(open: boolean): void {
    this.helpOpen = open;
    this.help.classList.toggle('hidden', !open);
  }

  toggleHelp(): boolean {
    this.setHelp(!this.helpOpen);
    return this.helpOpen;
  }

  get isHelpOpen(): boolean {
    return this.helpOpen;
  }
}
