import './style.css';
import { Game } from './game/Game';

const canvas = document.getElementById('scene');
const loadingBar = document.getElementById('loading-bar');
const loadingStatus = document.getElementById('loading-status');
const errorEl = document.getElementById('error');
const errorMessage = document.getElementById('error-message');
const loadingEl = document.getElementById('loading');

function showFatal(message: string): void {
  loadingEl?.classList.add('hidden');
  if (errorMessage) errorMessage.textContent = message;
  errorEl?.classList.remove('hidden');
}

if (!(canvas instanceof HTMLCanvasElement)) {
  showFatal('The game canvas could not be created.');
} else {
  const game = new Game(canvas);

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
    enter: () => game.enter(),
    continue: () => game.continueExploring(),
    restart: () => game.restart(),
  };

  game
    .init((progress, text) => {
      if (loadingBar) loadingBar.style.width = `${Math.round(progress * 100)}%`;
      if (loadingStatus) loadingStatus.textContent = text;
    })
    .catch((err: unknown) => {
      console.error('[ODDSPHERE] Failed to start:', err);
      const message = err instanceof Error ? err.message : 'An unknown error stopped the sphere from forming.';
      showFatal(`ODDSPHERE could not start. ${message}`);
    });
}
