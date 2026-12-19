export interface SaveData {
  version: 3;
  motes: number[];
  lanterns: string[];
  echoes: string[];
  bridgeOpen: boolean;
  lastLantern: string | null;
  completed: boolean;
  tutorials: string[];
  visitedIslands: string[];
  relics: string[];
  secrets: string[];
  switches: string[];
  platforms: string[];
}

const STORAGE_KEY = 'oddsphere.save.v3';

function emptyData(): SaveData {
  return { version: 3, motes: [], lanterns: [], echoes: [], bridgeOpen: false, lastLantern: null, completed: false, tutorials: [], visitedIslands: [], relics: [], secrets: [], switches: [], platforms: [] };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

/** Migrates the v2 save (if present) into the v3 shape. */
function loadRaw(): SaveData {
  // Try v3 first.
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData> | null;
      if (parsed && parsed.version === 3) {
        return {
          version: 3,
          motes: Array.isArray(parsed.motes) ? parsed.motes.filter((n): n is number => typeof n === 'number') : [],
          lanterns: stringList(parsed.lanterns),
          echoes: stringList(parsed.echoes),
          bridgeOpen: parsed.bridgeOpen === true,
          lastLantern: typeof parsed.lastLantern === 'string' ? parsed.lastLantern : null,
          completed: parsed.completed === true,
          tutorials: stringList(parsed.tutorials),
          visitedIslands: stringList(parsed.visitedIslands),
          relics: stringList(parsed.relics),
          secrets: stringList(parsed.secrets),
          switches: stringList(parsed.switches),
          platforms: stringList(parsed.platforms),
        };
      }
    }
  } catch {
    // ignore
  }
  // Fall back to v2.
  try {
    const raw = window.localStorage.getItem('oddsphere.save.v2');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<{ version: number; motes: number[]; lanterns: string[]; echoes: string[]; bridgeOpen: boolean; lastLantern: string | null; completed: boolean }> | null;
      if (parsed && parsed.version === 2) {
        return {
          version: 3,
          motes: Array.isArray(parsed.motes) ? parsed.motes.filter((n): n is number => typeof n === 'number') : [],
          lanterns: stringList(parsed.lanterns),
          echoes: stringList(parsed.echoes),
          bridgeOpen: parsed.bridgeOpen === true,
          lastLantern: typeof parsed.lastLantern === 'string' ? parsed.lastLantern : null,
          completed: parsed.completed === true,
          tutorials: [],
          visitedIslands: [],
          relics: [],
          secrets: [],
          switches: [],
          platforms: [],
        };
      }
    }
  } catch {
    // ignore
  }
  return emptyData();
}

/**
 * Small localStorage wrapper for progress: collected motes, lit lanterns,
 * echoes, the raised bridge, completion, tutorial progress and visited islands.
 * All failures (private mode, quota, blocked storage) are ignored.
 */
export class SaveStore {
  private data: SaveData = emptyData();
  private available = true;

  constructor() {
    try {
      this.data = loadRaw();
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
    return this.data.echoes.length > 0 || this.data.lanterns.length > 0 || this.data.bridgeOpen || this.data.completed || this.data.tutorials.length > 0;
  }

  get tutorials(): readonly string[] {
    return this.data.tutorials;
  }

  get visitedIslands(): readonly string[] {
    return this.data.visitedIslands;
  }

  get relics(): readonly string[] {
    return this.data.relics;
  }

  get secrets(): readonly string[] {
    return this.data.secrets;
  }

  get switches(): readonly string[] {
    return this.data.switches;
  }

  get platforms(): readonly string[] {
    return this.data.platforms;
  }

  isLearned(topic: string): boolean {
    return this.data.tutorials.includes(topic);
  }

  learn(topic: string): void {
    if (this.data.tutorials.includes(topic)) return;
    this.data.tutorials.push(topic);
    this.flush();
  }

  isIslandVisited(id: string): boolean {
    return this.data.visitedIslands.includes(id);
  }

  markIslandVisited(id: string): void {
    if (this.data.visitedIslands.includes(id)) return;
    this.data.visitedIslands.push(id);
    this.flush();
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

  saveRelic(id: string): void {
    if (this.data.relics.includes(id)) return;
    this.data.relics.push(id);
    this.flush();
  }

  saveSecret(id: string): void {
    if (this.data.secrets.includes(id)) return;
    this.data.secrets.push(id);
    this.flush();
  }

  saveSwitch(id: string): void {
    if (this.data.switches.includes(id)) return;
    this.data.switches.push(id);
    this.flush();
  }

  savePlatform(id: string): void {
    if (this.data.platforms.includes(id)) return;
    this.data.platforms.push(id);
    this.flush();
  }

  clear(): void {
    this.data = emptyData();
    if (!this.available) return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem('oddsphere.save.v2');
    } catch {
      // ignore
    }
  }
}
