export interface PromptInfo {
  /** Key label, e.g. "E". Empty for informational prompts. */
  key: string;
  label: string;
  /** Action id the game reacts to ("interact" | "info"). */
  action: 'interact' | 'info';
}

export interface GameEvents {
  'mote:collected': { id: number; count: number; total: number };
  'lantern:lit': { id: string; name: string };
  'echo:show': { text: string };
  'echo:read': { id: string };
  'relic:found': { id: string; text: string };
  'switch:activated': { id: string; label: string };
  'secret:opened': { id: string };
  'platform:raised': { id: string };
  'bridge:rising': Record<string, never>;
  'bridge:open': Record<string, never>;
  'portal:awakened': Record<string, never>;
  'portal:entered': Record<string, never>;
  'game:started': Record<string, never>;
  'game:restarted': Record<string, never>;
  'game:complete': { time: number; motes: number; total: number; flips: number; relics: number; relicTotal: number };
  'gravity:changed': { inverted: boolean; automatic?: boolean };
  'player:jumped': Record<string, never>;
  'player:landed': { impact: number };
  'player:respawned': { label: string };
  'prompt:changed': PromptInfo | null;
  'hud:visible': { visible: boolean };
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
