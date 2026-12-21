/**
 * Central tuning + world layout for ODDSPHERE.
 * Positions are in metres; Y is up. Island coordinates are the centre of
 * each island's walkable top surface.
 */

import { ECHO_VOICES, INSCRIPTIONS } from '../story/Story';

export type QualityTier = 'high' | 'medium' | 'low';

export interface IslandDef {
  id: string;
  name: string;
  /** A short human phrase that says what the island is. */
  epithet: string;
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
  /** Who is speaking. */
  speaker: string;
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
export const TITLE_FOCUS = { x: 0.8, y: 4.6, z: -7.0 } as const;

/**
 * Six islands. Route: Threshold (start) -> Shard (west hop) or The Watcher
 * (flip up to its underside) -> Ember Shelf (east hop) -> ring the bell to
 * raise the stepping-stone bridge -> Hanging Garden -> Skywell updraft ->
 * The Veil (portal + underside mote).
 */
export const ISLANDS: IslandDef[] = [
  { id: 'threshold', name: 'Threshold', epithet: 'the last wall', x: 0, y: 0, z: 0, radius: 9.0, depth: 4.6, top: '#3c6e52', rim: '#5a4a3a' },
  { id: 'shard', name: 'Shard of the Deep', epithet: 'the town that fell', x: -14.6, y: 0.7, z: 3.9, radius: 4.2, depth: 3.4, top: '#3a3158', rim: '#3a3040' },
  { id: 'watcher', name: 'The Watcher', epithet: 'the lamp that kept watch', x: -4.8, y: 6.2, z: 2.0, radius: 3.4, depth: 2.4, top: '#34655f', rim: '#3b4a3a', underside: true },
  { id: 'ember', name: 'Ember Shelf', epithet: 'the forge and the bell', x: 13.8, y: 1.2, z: -7.2, radius: 4.9, depth: 3.0, top: '#74412e', rim: '#4a3530' },
  { id: 'garden', name: 'Hanging Garden', epithet: 'the roots that held', x: 0.5, y: 2.4, z: -27.0, radius: 10.0, depth: 3.6, top: '#2c6f5e', rim: '#3a4a45' },
  { id: 'veil', name: 'The Veil', epithet: 'the door home', x: 4.8, y: 10.2, z: -29.6, radius: 4.6, depth: 2.6, top: '#39466f', rim: '#45406a', underside: true },
];

/** One hanging lantern per island. Standing near a dormant lantern lights it and saves. */
export const LANTERNS: LanternDef[] = [
  { id: 'threshold', name: 'Threshold', x: 1.8, y: 0, z: 3.8 },
  { id: 'shard', name: 'Shard of the Deep', x: -13.0, y: 0.7, z: 3.0 },
  { id: 'ember', name: 'Ember Shelf', x: 10.6, y: 1.2, z: -5.2 },
  { id: 'garden', name: 'Hanging Garden', x: 5.2, y: 2.4, z: -20.2 },
  { id: 'veil', name: 'The Veil', x: 6.7, y: 10.2, z: -26.5 },
];

/** Echoes: one remembered voice on each island. Read them to wake the door on the Veil. */
export const ECHOES: EchoDef[] = [
  { id: 'threshold', x: -4.6, y: 1.35, z: 3.3, speaker: ECHO_VOICES.threshold.speaker, text: ECHO_VOICES.threshold.text },
  { id: 'watcher', x: -4.8, y: 4.0, z: 2.0, speaker: ECHO_VOICES.watcher.speaker, text: ECHO_VOICES.watcher.text },
  { id: 'shard', x: -15.6, y: 2.05, z: 5.0, speaker: ECHO_VOICES.shard.speaker, text: ECHO_VOICES.shard.text },
  { id: 'ember', x: 12.1, y: 2.55, z: -9.5, speaker: ECHO_VOICES.ember.speaker, text: ECHO_VOICES.ember.text },
  { id: 'garden', x: -7.6, y: 3.75, z: -28.4, speaker: ECHO_VOICES.garden.speaker, text: ECHO_VOICES.garden.text },
  { id: 'veil', x: 7.0, y: 11.55, z: -31.6, speaker: ECHO_VOICES.veil.speaker, text: ECHO_VOICES.veil.text },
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
  ...ECHOES.map((e) => ({ x: e.x, z: e.z, r: 1.6 })),
  ...bridgeStones().map((s) => ({ x: s.x, z: s.z, r: 1.6 })),
  // Threshold progression structures and their approaches.
  { x: -4.5, z: 3.6, r: 4.0 },
  { x: -2.0, z: 3.6, r: 1.8 },
  { x: 3.7, z: -7.7, r: 3.8 },
  { x: 3.7, z: -4.4, r: 2.0 },
  { x: 8.6, z: 4.2, r: 3.6 },
  { x: 12.75, z: 4.2, r: 4.2 },
  { x: 1.14, z: 2.94, r: 1.8 },
  { x: 4.6, z: 1.3, r: 2.0 },
  { x: 4.95, z: 0.0, r: 1.5 },
  ...INSCRIPTIONS.map((i) => ({ x: i.x, z: i.z, r: 1.5 })),
];

