export interface SaveData {
  version: 2;
  motes: number[];
  lanterns: string[];
  echoes: string[];
  bridgeOpen: boolean;
  lastLantern: string | null;
  completed: boolean;
}

const STORAGE_KEY = 'oddsphere.save.v2';

function emptyData(): SaveData {
  return { version: 2, motes: [], lanterns: [], echoes: [], bridgeOpen: false, lastLantern: null, completed: false };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

/**
 * Small localStorage wrapper for progress: collected motes, lit lanterns,
 * echoes, the raised bridge and the last lantern. All failures (private mode,
 * quota, blocked storage) are ignored so the game still runs without saving.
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
      if (!parsed || parsed.version !== 2) return;
      this.data = {
        version: 2,
        motes: Array.isArray(parsed.motes) ? parsed.motes.filter((n): n is number => typeof n === 'number') : [],
        lanterns: stringList(parsed.lanterns),
        echoes: stringList(parsed.echoes),
        bridgeOpen: parsed.bridgeOpen === true,
        lastLantern: typeof parsed.lastLantern === 'string' ? parsed.lastLantern : null,
        completed: parsed.completed === true,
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

  get motes(): readonly number[] {
    return this.data.motes;
  }

  get lanterns(): readonly string[] {
    return this.data.lanterns;
  }

  get echoes(): readonly string[] {
    return this.data.echoes;
  }

  get bridgeOpen(): boolean {
    return this.data.bridgeOpen;
  }

  get lastLantern(): string | null {
    return this.data.lastLantern;
  }

  get completed(): boolean {
    return this.data.completed;
  }

  get hasProgress(): boolean {
    return this.data.motes.length > 0 || this.data.lanterns.length > 0 || this.data.bridgeOpen || this.data.completed;
  }

  saveMote(id: number): void {
    if (this.data.motes.includes(id)) return;
    this.data.motes.push(id);
    this.flush();
  }

  saveLantern(id: string): void {
    if (!this.data.lanterns.includes(id)) this.data.lanterns.push(id);
    this.data.lastLantern = id;
    this.flush();
  }

  saveEcho(id: string): void {
    if (this.data.echoes.includes(id)) return;
    this.data.echoes.push(id);
    this.flush();
  }

  saveBridgeOpen(): void {
    if (this.data.bridgeOpen) return;
    this.data.bridgeOpen = true;
    this.flush();
  }

  saveCompleted(): void {
    if (this.data.completed) return;
    this.data.completed = true;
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
