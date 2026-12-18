/**
 * Central tuning + world layout for ODDSPHERE.
 * All positions are in metres, Y is up. Island coordinates are the centre of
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
  /** Optional glow ring on the underside (marks a hidden fragment). */
  undersideGlow?: string;
}

export interface FragmentDef {
  id: number;
  island: string;
  x: number;
  y: number;
  z: number;
  /** True when the fragment floats under an island and needs inverted gravity. */
  underside: boolean;
}

export interface CheckpointDef {
  id: string;
  island: string;
  name: string;
  /** Position on the island's top surface. */
  x: number;
  y: number;
  z: number;
}

export interface MonolithDef {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  title: string;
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
  halfHeight: 0.55, // cylinder half height; total capsule height = 1.8
  moveSpeed: 7.4,
  sprintSpeed: 9.6,
  groundAccel: 78,
  airAccel: 52,
  jumpSpeed: 13.0,
  gravity: 31,
  /** Stronger pull while falling so jumps feel snappy, not floaty. */
  fallGravity: 38,
  /** Extra pull while rising after an early jump release (variable height). */
  jumpCutGravity: 68,
  /** A jump always rises at full strength for at least this long. */
  jumpCutMinTime: 0.14,
  /** Inverted gravity pulls quickly up to maxRise, so the lift is brisk. */
  invertedGravity: 48,
  maxFall: 30,
  maxRise: 15,
  flipCooldown: 0.35,
  flipKick: 4.0,
  /** Inverted flight auto-reverts above this height unless standing on an underside. */
  maxAltitude: 13,
  /** Falling below this height returns the player to the last checkpoint. */
  voidY: -22,
  /** Grace time after leaving a ledge in which a jump still works. */
  coyoteTime: 0.14,
  /** A jump pressed slightly before landing still fires on landing. */
  jumpBuffer: 0.14,
} as const;

export const CAMERA = {
  fov: 62,
  fovPortrait: 74,
  distance: 6.2,
  height: 1.5,
  minPitch: -0.5,
  maxPitch: 1.05,
  mouseSens: 0.0022,
  touchSens: 0.0042,
  followLambda: 14,
} as const;

/** Spawn point: capsule centre, resting just above Threshold Isle (top at y = 0). */
export const START = { x: 0, y: STAND_HEIGHT, z: 5.6, yaw: -0.2, pitch: 0.24 } as const;

/**
 * Six islands arranged as a readable route:
 * Threshold -> Ember Shelf (east) -> Hanging Garden (north) -> The Veil (above
 * the Garden). Shard of the Deep (west) and The Watcher (above Threshold) are
 * rewarding side climbs. Every gap is a short, forgiving jump.
 */
export const ISLANDS: IslandDef[] = [
  { id: 'threshold', name: 'Threshold Isle', x: 0, y: 0, z: 0, radius: 9.5, depth: 4.6, top: '#1d5e63', rim: '#3a355f' },
  { id: 'ember', name: 'Ember Shelf', x: 13.2, y: 1.4, z: -7.0, radius: 4.6, depth: 3.0, top: '#6b4030', rim: '#4a3157' },
  { id: 'shard', name: 'Shard of the Deep', x: -14.4, y: 1.4, z: 3.2, radius: 4.0, depth: 3.2, top: '#4a2d6e', rim: '#3e2f66' },
  { id: 'garden', name: 'Hanging Garden', x: 5.2, y: 3.0, z: -20.8, radius: 10.8, depth: 3.2, top: '#1c5a56', rim: '#3b3466' },
  { id: 'veil', name: 'The Veil', x: 5.2, y: 10.4, z: -20.8, radius: 4.4, depth: 2.6, top: '#2a3a78', rim: '#4a4685', undersideGlow: '#6ef3ff' },
  { id: 'watcher', name: 'The Watcher', x: -7.0, y: 6.4, z: 7.2, radius: 3.6, depth: 2.2, top: '#2e5b46', rim: '#3d3a63', undersideGlow: '#ffb86b' },
];

/** The ancient portal stands on the highest island, The Veil. */
export const PORTAL = {
  x: 5.2,
  y: 10.4,
  z: -20.8,
  daisHeight: 0.3,
  daisRadius: 2.75,
  ringRadius: 2.05,
  ringTube: 0.2,
  ringCenterY: 2.35, // above island top: the opening starts at the dais surface
} as const;

/** One beacon per island. Standing near an inactive beacon on solid ground saves it. */
export const CHECKPOINTS: CheckpointDef[] = [
  { id: 'threshold', island: 'threshold', name: 'Threshold Isle', x: 0.8, y: 0, z: 2.6 },
  { id: 'ember', island: 'ember', name: 'Ember Shelf', x: 10.9, y: 1.4, z: -5.8 },
  { id: 'shard', island: 'shard', name: 'Shard of the Deep', x: -12.2, y: 1.4, z: 2.7 },
  { id: 'garden', island: 'garden', name: 'Hanging Garden', x: 9.8, y: 3.0, z: -12.9 },
  { id: 'veil', island: 'veil', name: 'The Veil', x: 7.0, y: 10.4, z: -17.8 },
  { id: 'watcher', island: 'watcher', name: 'The Watcher', x: -8.6, y: 6.4, z: 6.0 },
];

/**
 * The curated route, in order: Threshold -> Shard of the Deep -> The Watcher
 * (underside, then top) -> Ember Shelf -> Hanging Garden -> The Veil
 * (underside, then top, where the portal waits). Each island is visited once.
 */
export const FRAGMENTS: FragmentDef[] = [
  { id: 1, island: 'threshold', x: 5.6, y: 0.95, z: 2.8, underside: false },
  { id: 2, island: 'shard', x: -15.6, y: 2.35, z: 4.0, underside: false },
  { id: 3, island: 'watcher', x: -6.5, y: 3.25, z: 5.0, underside: true },
  { id: 4, island: 'watcher', x: -7.7, y: 7.35, z: 8.0, underside: false },
  { id: 5, island: 'ember', x: 13.2, y: 2.35, z: -7.5, underside: false },
  { id: 6, island: 'garden', x: 5.2, y: 3.95, z: -28.0, underside: false },
  { id: 7, island: 'veil', x: 6.8, y: 6.85, z: -19.2, underside: true },
  { id: 8, island: 'veil', x: 2.2, y: 11.35, z: -19.0, underside: false },
];

export const MONOLITHS: MonolithDef[] = [
  {
    id: 'threshold',
    x: -4.8,
    y: 0,
    z: 2.4,
    yaw: 1.1,
    title: 'First Stone',
    text: 'The islands remember a sky that fell. Walk gently. Gravity here listens more than it pulls.',
  },
  {
    id: 'garden',
    x: 1.4,
    y: 3.0,
    z: -16.0,
    yaw: -2.2,
    title: 'Garden Stone',
    text: 'We hung the Veil above us so that lost things could fall upward and be found again.',
  },
  {
    id: 'shard',
    x: -15.2,
    y: 1.4,
    z: 1.2,
    yaw: -0.76,
    title: 'Deep Stone',
    text: 'Eight fragments, one door. The sphere opens only for the whole of a thing, never for a part.',
  },
];

/** Keep flora, monoliths and rocks clear of gameplay-critical spots. */
export const EXCLUSIONS: Exclusion[] = [
  { x: START.x, z: START.z, r: 2.8 },
  { x: PORTAL.x, z: PORTAL.z, r: 4.4 },
  ...MONOLITHS.map((m) => ({ x: m.x, z: m.z, r: 2.2 })),
  ...FRAGMENTS.map((f) => ({ x: f.x, z: f.z, r: 1.9 })),
  ...CHECKPOINTS.map((c) => ({ x: c.x, z: c.z, r: 1.6 })),
];

export const COLLECT = {
  horizontalRadius: 1.25,
  verticalRadius: 0.95,
} as const;

export const CHECKPOINT_RADIUS = 2.3;

export const PORTAL_TRIGGER_RADIUS = 1.9;

export function islandName(id: string): string {
  return ISLANDS.find((isle) => isle.id === id)?.name ?? 'Unknown Isle';
}
