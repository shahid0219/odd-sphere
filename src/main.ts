import './style.css';
import { Game } from './game/Game';

const canvas = document.getElementById('scene');
const app = document.getElementById('app');
const loadingBar = document.getElementById('loading-bar');
const loadingText = document.getElementById('loading-text');
const loadingStep = document.getElementById('loading-step');
const loadingPct = document.getElementById('loading-pct');
const errorEl = document.getElementById('error');
const errorMessage = document.getElementById('error-message');
const loadingEl = document.getElementById('loading');
const retryBtn = document.getElementById('btn-retry');

/** Progress thresholds for the six loading chapter numbers. */
const STEP_THRESHOLDS = [0.12, 0.3, 0.55, 0.78, 0.92, 1.01];

function setLoading(progress: number, text: string): void {
  const pct = Math.round(progress * 100);
  if (loadingBar) loadingBar.style.width = `${pct}%`;
  if (loadingPct) loadingPct.textContent = String(pct);
  if (loadingText && text) loadingText.textContent = text;
  if (loadingStep) {
    const idx = STEP_THRESHOLDS.findIndex((t) => progress < t);
    loadingStep.textContent = String((idx === -1 ? STEP_THRESHOLDS.length : idx) + 1).padStart(2, '0');
  }
}

function showFatal(message: string): void {
  loadingEl?.classList.add('hidden');
  if (errorMessage) errorMessage.textContent = message;
  errorEl?.classList.remove('hidden');
  retryBtn?.classList.remove('hidden');
}

if (!(canvas instanceof HTMLCanvasElement) || !(app instanceof HTMLElement)) {
  showFatal('ODDSPHERE could not find its canvas.');
} else {
  let started = false;
  const game = new Game(canvas, app);

  // Small debug / automation surface used by the test harness.
  (window as unknown as { __oddsphere?: unknown }).__oddsphere = {
    snapshot: () => game.snapshot(),
    teleport: (x: number, y: number, z: number) => game.debugTeleport(x, y, z),
    look: (dx: number, dy: number) => game.debugLook(dx, dy),
    setView: (yaw: number, pitch: number) => game.debugSetView(yaw, pitch),
    flip: () => game.debugFlip(),
    interact: () => game.debugInteract(),
    collectAll: () => game.debugCollectAll(),
    respawn: () => game.debugRespawn(),
    stats: () => game.debugStats(),
    enter: () => game.enter(),
    continue: () => game.continueWandering(),
    restart: () => game.restart(),
  };

  game
    .init((progress, text) => setLoading(progress, text))
    .then(() => {
      started = true;
    })
    .catch((err: unknown) => {
      console.error('[ODDSPHERE] Failed to start:', err);
      const message = err instanceof Error ? err.message : 'An unknown error stopped the sphere from forming.';
      showFatal(`ODDSPHERE could not start. ${message}`);
    });

  window.addEventListener('unhandledrejection', (event) => {
    console.error('[ODDSPHERE] Unhandled rejection:', event.reason);
  });
  window.addEventListener('error', (event) => {
    if (!started) console.error('[ODDSPHERE] Error before start:', event.error ?? event.message);
  });
}
