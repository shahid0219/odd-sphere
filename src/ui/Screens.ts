import gsap from 'gsap';

export interface ScreenHandlers {
  onContinue: () => void;
  onRestart: () => void;
  onNewGame: () => void;
  onMainMenu: () => void;
  onRestartCheckpoint: () => void;
  onSettings: () => void;
  onControls: () => void;
  onCredits: () => void;
  onCloseOverlay: () => void;
  onVolume: (value: number) => void;
  onMuteToggle: () => void;
}

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing UI element: ${selector}`);
  return el;
}

/**
 * Owns the loading, live title, completion and error layers. The title is
 * just the live world with a small mark and one line; there is no intro wall.
 */
export class Screens {
  private loading = must('#loading');
  private loadingBar = must('#loading-bar');
  private title = must('#title');
  private titleHint = must('#title-hint');
  private complete = must('#complete');
  private error = must('#error');
  private errorMessage = must('#error-message');
  private fade = must('#fade');
  private retryBtn = must<HTMLButtonElement>('#btn-retry');
  private pause = must('#pause');
  private settings = must('#settings');
  private controls = must('#controls');
  private credits = must('#credits');
  private volumeSlider = must<HTMLInputElement>('#volume-slider');
  private qualityLabel = must('#quality-label');
  private muteBtn = must<HTMLButtonElement>('#btn-mute-toggle');

  constructor(handlers: ScreenHandlers) {
    must<HTMLButtonElement>('#btn-continue').addEventListener('click', () => handlers.onContinue());
    must<HTMLButtonElement>('#btn-restart').addEventListener('click', () => handlers.onRestart());
    this.retryBtn.addEventListener('click', () => window.location.reload());

    const bind = (id: string, fn: () => void): void => {
      must<HTMLButtonElement>(id).addEventListener('click', fn);
    };
    bind('#btn-new-game', handlers.onNewGame);
    bind('#btn-continue-game', handlers.onContinue);
    bind('#btn-menu-settings', handlers.onSettings);
    bind('#btn-menu-controls', handlers.onControls);
    bind('#btn-menu-credits', handlers.onCredits);
    bind('#btn-resume', handlers.onContinue);
    bind('#btn-restart-checkpoint', handlers.onRestartCheckpoint);
    bind('#btn-pause-settings', handlers.onSettings);
    bind('#btn-pause-controls', handlers.onControls);
    bind('#btn-main-menu', handlers.onMainMenu);
    bind('#btn-close-settings', handlers.onCloseOverlay);
    bind('#btn-close-controls', handlers.onCloseOverlay);
    bind('#btn-close-credits', handlers.onCloseOverlay);

    this.volumeSlider.addEventListener('input', () => handlers.onVolume(Number(this.volumeSlider.value) / 100));
    this.muteBtn.addEventListener('click', handlers.onMuteToggle);
  }

  setQualityLabel(text: string): void {
    this.qualityLabel.textContent = text;
  }

  setMuteLabel(muted: boolean): void {
    this.muteBtn.textContent = muted ? 'Muted' : 'Sound on';
  }

  showPause(): void {
    this.pause.classList.remove('hidden');
  }

  hidePause(): void {
    this.pause.classList.add('hidden');
  }

  showSettings(): void {
    this.settings.classList.remove('hidden');
  }

  hideSettings(): void {
    this.settings.classList.add('hidden');
  }

  showControls(): void {
    this.controls.classList.remove('hidden');
  }

  hideControls(): void {
    this.controls.classList.add('hidden');
  }

  showCredits(): void {
    this.credits.classList.remove('hidden');
  }

  hideCredits(): void {
    this.credits.classList.add('hidden');
  }

  hideAllOverlays(): void {
    this.hidePause();
    this.hideSettings();
    this.hideControls();
    this.hideCredits();
  }

  setLoading(progress: number): void {
    const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
    this.loadingBar.style.width = `${pct}%`;
  }

  hideLoading(): void {
    if (this.loading.classList.contains('hidden')) return;
    gsap.to(this.loading, {
      opacity: 0,
      duration: 0.7,
      ease: 'power2.out',
      onComplete: () => this.loading.classList.add('hidden'),
    });
  }

  showTitle(hint: string): void {
    this.titleHint.textContent = hint;
    this.title.classList.remove('hidden');
  }

  hideTitle(): void {
    if (this.title.classList.contains('hidden')) return;
    gsap.killTweensOf(this.title);
    gsap.to(this.title, {
      opacity: 0,
      duration: 0.6,
      ease: 'power2.out',
      onComplete: () => {
        this.title.classList.add('hidden');
        this.title.style.opacity = '';
      },
    });
  }

  showComplete(time = 0, motes = 0, total = 0, flips = 0, relics = 0, relicTotal = 0): void {
    this.complete.classList.remove('hidden');
    const stats = this.complete.querySelector<HTMLElement>('#complete-stats');
    if (stats) stats.textContent = `${motes} of ${total} echoes · ${relics} of ${relicTotal} discoveries · ${Math.round(time)} seconds · ${flips} gravity flips`;
  }

  hideComplete(): void {
    this.complete.classList.add('hidden');
  }

  showError(message: string): void {
    this.loading.classList.add('hidden');
    this.title.classList.add('hidden');
    this.errorMessage.textContent = message;
    this.error.classList.remove('hidden');
  }

  /** Shown when the WebGL context is lost; the page reloads itself shortly after. */
  showRecovering(): void {
    this.errorMessage.textContent = 'Reforming the sky…';
    this.retryBtn.classList.add('hidden');
    this.error.classList.remove('hidden');
  }

  /** Brief dark sweep used for respawns and resets. */
  flash(): void {
    gsap.killTweensOf(this.fade);
    gsap.fromTo(this.fade, { opacity: 0.9 }, { opacity: 0, duration: 0.65, ease: 'power2.out' });
  }
}
