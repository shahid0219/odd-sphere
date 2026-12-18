/**
 * Central tuning + world layout for ODDSPHERE.
 * Positions are in metres; Y is up. Island coordinates are the centre of
 * each island's walkable top surface.
 */

export type QualityTier = 'high' | 'medium' | 'low';

export interface IslandDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  /** Walkable radius of the top surface. */
  radius: number;
  /** Vertical thickness of the rock body. */
  depth: number;
  /** Top surface colour (CSS hex). */
  top: string;
  /** Rock body colour near the rim (CSS hex). */
  rim: string;
  /** True when the underside is walkable and hides a mote (glowing underside ring). */
  underside?: boolean;
}

export interface MoteDef {
  id: number;
  island: string;
  x: number;
  y: number;
  z: number;
  /** True when the mote floats under an island and needs inverted gravity. */
  underside: boolean;
}

export interface LanternDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
}

export interface EchoDef {
  id: string;
  x: number;
  y: number;
  z: number;
  text: string;
}

export interface Exclusion {
  x: number;
  z: number;
  r: number;
}

/** Capsule centre height above the surface it stands on. */
export const STAND_HEIGHT = 0.95;

export const PLAYER = {
  radius: 0.35,
  halfHeight: 0.55, // capsule: total height = 1.8
  moveSpeed: 7.6,
  sprintSpeed: 9.8,
  groundAccel: 80,
  airAccel: 54,
  jumpSpeed: 13.5,
  gravity: 32,
  /** Stronger pull while falling so jumps feel snappy, not floaty. */
  fallGravity: 40,
  /** Extra pull while rising after an early jump release (variable height). */
  jumpCutGravity: 72,
  /** A jump always rises at full strength for at least this long. */
  jumpCutMinTime: 0.13,
  /** Inverted gravity pulls quickly up to maxRise. */
  invertedGravity: 46,
  maxFall: 30,
  maxRise: 16,
  flipCooldown: 0.35,
  flipKick: 4.2,
  /** Safety net: inverted flight reverts above this height. */
  maxAltitude: 17,
  /** Falling below this height returns the wanderer to the last lantern. */
  voidY: -24,
  /** Grace time after leaving a ledge in which a jump still works. */
  coyoteTime: 0.14,
  /** A jump pressed slightly before landing still fires on landing. */
  jumpBuffer: 0.14,
} as const;

export const CAMERA = {
  fov: 60,
  fovPortrait: 72,
  fovSprint: 5,
  distance: 6.4,
  height: 1.45,
  minPitch: -0.44,
  maxPitch: 1.0,
  mouseSens: 0.0022,
  touchSens: 0.0042,
  followLambda: 11,
} as const;

/** Spawn point on Threshold: capsule centre just above the top surface (y = 0). */
export const START = { x: 0, y: STAND_HEIGHT, z: 5.8, yaw: 0.1, pitch: 0.2 } as const;

/** Where the title orbit looks. */
export const TITLE_FOCUS = { x: 0.8, y: 3.4, z: -7.0 } as const;

/**
 * Six islands. Route: Threshold (start) -> Shard (west hop) or The Watcher
 * (flip up to its underside) -> Ember Shelf (east hop) -> ring the bell to
 * raise the stepping-stone bridge -> Hanging Garden -> Skywell updraft ->
 * The Veil (portal + underside mote).
 */
export const ISLANDS: IslandDef[] = [
  { id: 'threshold', name: 'Threshold', x: 0, y: 0, z: 0, radius: 9.0, depth: 4.6, top: '#1f6068', rim: '#3b3568' },
  { id: 'shard', name: 'Shard of the Deep', x: -14.6, y: 0.7, z: 3.9, radius: 4.2, depth: 3.4, top: '#4c2f7c', rim: '#3d2f68' },
  { id: 'watcher', name: 'The Watcher', x: -4.8, y: 6.2, z: 2.0, radius: 3.4, depth: 2.4, top: '#2f5b48', rim: '#3d3a63', underside: true },
  { id: 'ember', name: 'Ember Shelf', x: 13.8, y: 1.2, z: -7.2, radius: 4.9, depth: 3.0, top: '#70422f', rim: '#4a3157' },
  { id: 'garden', name: 'Hanging Garden', x: 0.5, y: 2.4, z: -27.0, radius: 10.0, depth: 3.6, top: '#1e5f59', rim: '#3b3466' },
  { id: 'veil', name: 'The Veil', x: 4.8, y: 10.2, z: -29.6, radius: 4.6, depth: 2.6, top: '#2b3b7a', rim: '#4a4685', underside: true },
];

/**
 * Eight motes. Six on island tops and two on island undersides. They can be
 * collected in any order; the portal wakes when all eight are home.
 */
export const MOTES: MoteDef[] = [
  { id: 1, island: 'threshold', x: 4.6, y: 0.95, z: 1.4, underside: false },
  { id: 2, island: 'shard', x: -16.0, y: 1.65, z: 2.8, underside: false },
  { id: 3, island: 'watcher', x: -4.4, y: 2.85, z: 1.4, underside: true },
  { id: 4, island: 'ember', x: 14.9, y: 2.15, z: -8.8, underside: false },
  { id: 5, island: 'garden', x: 1.4, y: 3.35, z: -24.8, underside: false },
  { id: 6, island: 'garden', x: -7.2, y: 3.35, z: -29.6, underside: false },
  { id: 7, island: 'veil', x: 5.4, y: 6.65, z: -29.0, underside: true },
  { id: 8, island: 'veil', x: 1.4, y: 11.15, z: -31.4, underside: false },
];

/** One hanging lantern per island. Standing near a dormant lantern lights it and saves. */
export const LANTERNS: LanternDef[] = [
  { id: 'threshold', name: 'Threshold', x: 1.8, y: 0, z: 3.8 },
  { id: 'shard', name: 'Shard of the Deep', x: -13.0, y: 0.7, z: 3.0 },
  { id: 'ember', name: 'Ember Shelf', x: 10.6, y: 1.2, z: -5.2 },
  { id: 'garden', name: 'Hanging Garden', x: 5.2, y: 2.4, z: -20.2 },
  { id: 'veil', name: 'The Veil', x: 6.7, y: 10.2, z: -26.5 },
];

/** Whisper motes: tiny discoveries that speak one line when touched. */
export const ECHOES: EchoDef[] = [
  { id: 'threshold', x: -4.6, y: 1.35, z: 3.3, text: 'The sky forgot which way is down.' },
  { id: 'watcher', x: -4.8, y: 7.55, z: 2.0, text: 'You looked up, and the sky looked back.' },
  { id: 'shard', x: -15.6, y: 2.05, z: 5.0, text: 'What falls here rises there.' },
  { id: 'ember', x: 12.1, y: 2.55, z: -9.5, text: 'The stones remember being a bridge.' },
  { id: 'garden', x: -7.6, y: 3.75, z: -28.4, text: 'Someone built a door, and hid its key in the stars.' },
  { id: 'veil', x: 7.0, y: 11.55, z: -31.6, text: 'Eight lights. One breath.' },
];

/** The resonance bell at the heart of Ember Shelf. Ringing it raises the bridge. */
export const BELL = { x: 13.8, y: 1.2, z: -7.2, radius: 3.3 } as const;

/**
 * The Rising Way: four stepping stones between Ember Shelf and the Hanging
 * Garden. Their colliders stay off until the bell wakes them.
 */
export const BRIDGE = {
  from: { x: 13.8, z: -7.2, r: 4.9, y: 1.2 },
  to: { x: 0.5, z: -27.0, r: 10.0, y: 2.4 },
  stoneRadius: 1.02,
  stoneDepth: 2.4,
  topY: 1.95,
  riseFrom: -18,
  count: 4,
  start: 1.75,
  spacing: 2.0,
} as const;

/** The Skywell: an updraft on the Garden that carries the wanderer to The Veil. */
export const SKYWELL = {
  x: 8.2,
  y: 2.4,
  z: -24.4,
  radius: 1.55,
  top: 15.0,
  liftSpeed: 9.6,
} as const;

/** The ancient door on The Veil. */
export const PORTAL = {
  x: 4.8,
  y: 10.2,
  z: -29.6,
  daisHeight: 0.3,
  daisRadius: 2.6,
  ringRadius: 1.95,
  ringTube: 0.2,
  ringCenterY: 2.35,
  triggerRadius: 1.75,
} as const;

export const COLLECT = {
  horizontalRadius: 1.25,
  verticalRadius: 0.95,
} as const;

export const ECHO_RADIUS = 1.15;
export const LANTERN_RADIUS = 2.4;

/** Precomputed bridge stone positions. */
export function bridgeStones(): Array<{ x: number; z: number; topY: number }> {
  const dx = BRIDGE.to.x - BRIDGE.from.x;
  const dz = BRIDGE.to.z - BRIDGE.from.z;
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  const ex = BRIDGE.from.x + ux * BRIDGE.from.r;
  const ez = BRIDGE.from.z + uz * BRIDGE.from.r;
  const out: Array<{ x: number; z: number; topY: number }> = [];
  for (let i = 0; i < BRIDGE.count; i++) {
    const s = BRIDGE.start + i * BRIDGE.spacing;
    out.push({ x: ex + ux * s, z: ez + uz * s, topY: BRIDGE.topY });
  }
  return out;
}

/** Keep flora, ruins and rocks clear of gameplay-critical spots. */
export const EXCLUSIONS: Exclusion[] = [
  { x: START.x, z: START.z, r: 2.8 },
  { x: PORTAL.x, z: PORTAL.z, r: 4.6 },
  { x: BELL.x, z: BELL.z, r: 3.0 },
  { x: SKYWELL.x, z: SKYWELL.z, r: 2.6 },
  ...LANTERNS.map((l) => ({ x: l.x, z: l.z, r: 1.7 })),
  ...MOTES.map((m) => ({ x: m.x, z: m.z, r: 1.7 })),
  ...ECHOES.map((e) => ({ x: e.x, z: e.z, r: 1.6 })),
  ...bridgeStones().map((s) => ({ x: s.x, z: s.z, r: 1.6 })),
];

export function islandName(id: string): string {
  return ISLANDS.find((isle) => isle.id === id)?.name ?? 'Unknown Isle';
}
