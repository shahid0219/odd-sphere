export interface PromptInfo {
  /** Key label, e.g. "E". Empty for informational prompts. */
  key: string;
  label: string;
  /** Action id the game reacts to ("interact" | "info"). */
  action: 'interact' | 'info' | 'portal';
}

export interface GameEvents {
  'fragment:collected': { count: number; total: number };
  'portal:awakened': Record<string, never>;
  'portal:entered': Record<string, never>;
  'game:complete': { time: number; fragments: number; total: number; flips: number };
  'game:started': Record<string, never>;
  'game:restarted': Record<string, never>;
  'lore:show': { title: string; text: string };
  'toast': { text: string; tone?: 'info' | 'good' | 'warn' };
  'gravity:changed': { inverted: boolean };
  'player:jumped': Record<string, never>;
  'player:landed': { impact: number };
  'player:respawned': Record<string, never>;
  'prompt:changed': PromptInfo | null;
  'hud:visible': { visible: boolean };
  'overlay:dismiss': Record<string, never>;
}

type Handler<K extends keyof GameEvents> = (payload: GameEvents[K]) => void;

/** Minimal typed event bus used to keep gameplay and UI decoupled. */
export class EventBus {
  private handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

  on<K extends keyof GameEvents>(event: K, handler: Handler<K>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => this.off(event, handler);
  }

  off<K extends keyof GameEvents>(event: K, handler: Handler<K>): void {
    this.handlers.get(event)?.delete(handler as Handler<never>);
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const handler of set) {
      (handler as Handler<K>)(payload);
    }
  }
}
