import gsap from 'gsap';
import { STORY } from '../story/Story';

export interface ScreenHandlers {
  onContinue: () => void;
  onResume: () => void;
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

export interface StoneRead {
  title: string;
  line: string;
}

/** What the wanderer carries: voices heard, stones read and keepsakes found. */
export interface Journal {
  voices: Array<{ speaker: string; text: string }>;
  stones: StoneRead[];
  keepsakes: string[];
  echoCount: number;
  echoTotal: number;
  stoneCount: number;
  stoneTotal: number;
  keepsakeCount: number;
  keepsakeTotal: number;
}

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing UI element: ${selector}`);
  return el;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Owns the painted loading screen, the live title, the pause and settings
 * pages, the completion ending and the error layer.
 */
export class Screens {
  private loading = must('#loading');
  private title = must('#title');
  private titleHint = must('#title-hint');
  private continueText = must('#btn-continue-text');
  private continueNote = must('#btn-continue-note');
  private newGameBtn = must<HTMLButtonElement>('#btn-new-game');
  private complete = must('#complete');
  private completeLines = must('#complete-lines');
  private completeVoices = must('#complete-voices');
  private completeTitle = must('#complete-title');
  private completeStats = must('#complete-stats');
  private error = must('#error');
  private errorMessage = must('#error-message');
  private fade = must('#fade');
  private retryBtn = must<HTMLButtonElement>('#btn-retry');
  private pause = must('#pause');
  private pauseJournal = must('#pause-journal');
  private settings = must('#settings');
  private controls = must('#controls');
  private credits = must('#credits');
  private creditsLines = must('#credits-lines');
  private volumeSlider = must<HTMLInputElement>('#volume-slider');
  private qualityLabel = must('#quality-label');
  private muteBtn = must<HTMLButtonElement>('#btn-mute-toggle');
  private loadShownAt = performance.now();

  constructor(handlers: ScreenHandlers) {
    must<HTMLButtonElement>('#btn-continue').addEventListener('click', () => handlers.onRestart());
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
    bind('#btn-resume', handlers.onResume);
    bind('#btn-restart-checkpoint', handlers.onRestartCheckpoint);
    bind('#btn-pause-settings', handlers.onSettings);
    bind('#btn-pause-controls', handlers.onControls);
    bind('#btn-main-menu', handlers.onMainMenu);
    bind('#btn-close-settings', handlers.onCloseOverlay);
    bind('#btn-close-controls', handlers.onCloseOverlay);
    bind('#btn-close-credits', handlers.onCloseOverlay);

    this.volumeSlider.addEventListener('input', () => handlers.onVolume(Number(this.volumeSlider.value) / 100));
    this.muteBtn.addEventListener('click', handlers.onMuteToggle);

    // Credits and ending copy come from the story file.
    for (const line of STORY.credits) this.creditsLines.appendChild(el('p', '', line));
    this.completeTitle.textContent = STORY.ending.title;
    for (const line of STORY.ending.lines) this.completeLines.appendChild(el('p', '', line));
  }

  setQualityLabel(text: string): void {
    const names: Record<string, string> = { high: 'High', medium: 'Balanced', low: 'Light' };
    this.qualityLabel.textContent = names[text] ?? text;
  }

  setMuteLabel(muted: boolean): void {
    this.muteBtn.textContent = muted ? 'Muted' : 'Sound on';
  }

  private renderJournal(target: HTMLElement, journal: Journal): void {
    target.textContent = '';
    const head = el('div', 'journal-head');
    head.appendChild(el('span', 'eyebrow', 'Voices carried'));
    head.appendChild(el('span', 'journal-count', `${journal.echoCount} of ${journal.echoTotal}`));
    target.appendChild(head);

    if (journal.voices.length === 0) {
      target.appendChild(el('p', 'journal-empty', 'Nothing carried yet. The vale keeps its voices close.'));
    } else {
      const list = el('ul', 'journal-list');
      for (const voice of journal.voices) {
        const li = document.createElement('li');
        li.appendChild(el('span', 'journal-speaker', voice.speaker));
        li.appendChild(el('span', 'journal-line', `“${voice.text}”`));
        list.appendChild(li);
      }
      target.appendChild(list);
    }

    if (journal.stones.length > 0) {
      target.appendChild(el('p', 'journal-sub', `Stones read · ${journal.stoneCount} of ${journal.stoneTotal}`));
      const list = el('ul', 'journal-list');
      for (const stone of journal.stones) {
        const li = document.createElement('li');
        li.appendChild(el('span', 'journal-speaker', stone.title));
        li.appendChild(el('span', 'journal-line', stone.line));
        list.appendChild(li);
      }
      target.appendChild(list);
    }

    if (journal.keepsakes.length > 0) {
      target.appendChild(el('p', 'journal-sub', `Keepsakes found · ${journal.keepsakeCount} of ${journal.keepsakeTotal}`));
      const list = el('ul', 'journal-list');
      for (const keepsake of journal.keepsakes) {
        const li = document.createElement('li');
        li.appendChild(el('span', 'journal-line', keepsake));
        list.appendChild(li);
      }
      target.appendChild(list);
    }
  }

  showPause(journal?: Journal): void {
    if (journal) this.renderJournal(this.pauseJournal, journal);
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

  /** Dissolves the painted loading screen into the live world. */
  hideLoading(): void {
    if (this.loading.classList.contains('hidden')) return;
    const wait = Math.max(0, 1900 - (performance.now() - this.loadShownAt));
    const tl = gsap.timeline({ delay: wait / 1000 });
    tl.to('.load-frame', { opacity: 0, y: -12, duration: 0.8, ease: 'power2.in' }, 0);
    tl.to('.load-art', { scale: 1.08, duration: 2.1, ease: 'power2.inOut' }, 0);
    tl.to(
      this.loading,
      {
        opacity: 0,
        duration: 1.35,
        ease: 'power2.inOut',
        onComplete: () => {
          this.loading.classList.add('hidden');
          this.loading.style.opacity = '';
        },
      },
      0.55,
    );
  }

  showTitle(hint: string, hasSave = false): void {
    this.continueText.textContent = hasSave ? 'Continue' : 'Enter the vale';
    this.continueNote.textContent = hasSave ? 'return to the last lantern' : 'begin at the threshold';
    this.newGameBtn.classList.toggle('hidden', !hasSave);
    this.titleHint.textContent = hint;
    this.title.classList.remove('hidden');
  }

  hideTitle(): void {
    if (this.title.classList.contains('hidden')) return;
    gsap.killTweensOf(this.title);
    gsap.to(this.title, {
      opacity: 0,
      duration: 0.8,
      ease: 'power2.inOut',
      onComplete: () => {
        this.title.classList.add('hidden');
        this.title.style.opacity = '';
      },
    });
  }

  showComplete(
    time = 0,
    motes = 0,
    total = 0,
    flips = 0,
    relics = 0,
    relicTotal = 0,
    secretsFound = 0,
    journal?: Journal,
  ): void {
    this.complete.classList.remove('hidden');
    if (journal) {
      this.completeVoices.textContent = '';
      for (const voice of journal.voices) {
        const row = el('div', 'journal-item');
        row.appendChild(el('span', 'journal-speaker', voice.speaker));
        row.appendChild(el('span', 'journal-line', `“${voice.text}”`));
        this.completeVoices.appendChild(row);
      }
    }
    const mins = Math.floor(time / 60);
    const secs = Math.round(time % 60);
    const timeText = mins > 0 ? `${mins} min ${String(secs).padStart(2, '0')} s` : `${secs} s`;
    const quietStar = secretsFound > 0 ? ' · The Quiet Star found' : '';
    this.completeStats.textContent = `${motes} of ${total} voices carried · ${relics} of ${relicTotal} keepsakes found${quietStar} · ${timeText} · ${flips} ${flips === 1 ? 'fall' : 'falls'} upward`;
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
    gsap.fromTo(this.fade, { opacity: 0.9 }, { opacity: 0, duration: 0.7, ease: 'power2.out' });
  }
}

