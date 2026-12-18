export interface SaveData {
  version: 1;
  fragments: number[];
  checkpoints: string[];
  lore: string[];
  lastCheckpoint: string | null;
}

const STORAGE_KEY = 'oddsphere.save.v1';

function emptyData(): SaveData {
  return { version: 1, fragments: [], checkpoints: [], lore: [], lastCheckpoint: null };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

/**
 * Small localStorage wrapper for progress: collected fragments, activated
 * checkpoints and read lore stones. All failures (private mode, quota, blocked
 * storage) are ignored so the game still runs without persistence.
 */
export class SaveStore {
  private data: SaveData = emptyData();
  private available = true;

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SaveData> | null;
      if (!parsed || parsed.version !== 1) return;
      this.data = {
        version: 1,
        fragments: Array.isArray(parsed.fragments) ? parsed.fragments.filter((n): n is number => typeof n === 'number') : [],
        checkpoints: stringList(parsed.checkpoints),
        lore: stringList(parsed.lore),
        lastCheckpoint: typeof parsed.lastCheckpoint === 'string' ? parsed.lastCheckpoint : null,
      };
    } catch {
      this.available = false;
    }
  }

  private flush(): void {
    if (!this.available) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      this.available = false;
    }
  }

  get fragments(): readonly number[] {
    return this.data.fragments;
  }

  get checkpoints(): readonly string[] {
    return this.data.checkpoints;
  }

  get lore(): readonly string[] {
    return this.data.lore;
  }

  get lastCheckpoint(): string | null {
    return this.data.lastCheckpoint;
  }

  hasFragment(id: number): boolean {
    return this.data.fragments.includes(id);
  }

  saveFragment(id: number): void {
    if (this.data.fragments.includes(id)) return;
    this.data.fragments.push(id);
    this.flush();
  }

  saveCheckpoint(id: string): void {
    if (!this.data.checkpoints.includes(id)) this.data.checkpoints.push(id);
    this.data.lastCheckpoint = id;
    this.flush();
  }

  saveLore(id: string): void {
    if (this.data.lore.includes(id)) return;
    this.data.lore.push(id);
    this.flush();
  }

  clear(): void {
    this.data = emptyData();
    if (!this.available) return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
