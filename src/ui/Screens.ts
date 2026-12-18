import gsap from 'gsap';

export interface ScreenHandlers {
  onContinue: () => void;
  onRestart: () => void;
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

  constructor(handlers: ScreenHandlers) {
    must<HTMLButtonElement>('#btn-continue').addEventListener('click', () => handlers.onContinue());
    must<HTMLButtonElement>('#btn-restart').addEventListener('click', () => handlers.onRestart());
    this.retryBtn.addEventListener('click', () => window.location.reload());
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

  showComplete(): void {
    this.complete.classList.remove('hidden');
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
