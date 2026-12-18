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

export const PLAYER = {
  radius: 0.35,
  halfHeight: 0.55, // cylinder half height; total capsule height = 1.8
  moveSpeed: 6.6,
  sprintSpeed: 8.7,
  groundAccel: 62,
  airAccel: 28,
  jumpSpeed: 10.6,
  gravity: 26,
  invertedGravity: 15,
  maxFall: 26,
  maxRise: 9.6,
  flipCooldown: 0.4,
  flipKick: 2.2,
  /** Inverted flight auto-reverts above this height unless standing on an underside. */
  maxAltitude: 25,
  /** Falling below this height returns the player to the last safe ground. */
  voidY: -26,
  safeDelay: 0.3,
} as const;

export const CAMERA = {
  fov: 62,
  fovPortrait: 74,
  distance: 6.6,
  height: 1.55,
  minPitch: -0.42,
  maxPitch: 1.08,
  mouseSens: 0.0022,
  touchSens: 0.0042,
  followLambda: 14,
} as const;

/** Spawn point: capsule centre, resting just above Threshold Isle (top at y = 0). */
export const START = { x: 2, y: 0.95, z: 5.6, yaw: -0.18, pitch: 0.24 } as const;

export const ISLANDS: IslandDef[] = [
  { id: 'threshold', name: 'Threshold Isle', x: 0, y: 0, z: 0, radius: 9.0, depth: 4.6, top: '#1d5e63', rim: '#3a355f' },
  { id: 'ember', name: 'Ember Shelf', x: 12.2, y: 1.6, z: -7.2, radius: 4.2, depth: 3.0, top: '#6b4030', rim: '#4a3157' },
  { id: 'garden', name: 'Hanging Garden', x: 4.2, y: 3.5, z: -17.5, radius: 7.0, depth: 3.2, top: '#1c5a56', rim: '#3b3466' },
  { id: 'veil', name: 'The Veil', x: 4.2, y: 10.9, z: -17.5, radius: 4.4, depth: 2.6, top: '#2a3a78', rim: '#4a4685', undersideGlow: '#6ef3ff' },
  { id: 'shard', name: 'Shard of the Deep', x: -13.4, y: 1.8, z: 4.0, radius: 3.8, depth: 3.2, top: '#4a2d6e', rim: '#3e2f66' },
  { id: 'watcher', name: 'The Watcher', x: -6.5, y: 7.2, z: 8.5, radius: 3.2, depth: 2.4, top: '#2e5b46', rim: '#3d3a63', undersideGlow: '#ffb86b' },
];

/** The ancient portal stands on the highest island, The Veil. */
export const PORTAL = {
  x: 4.2,
  y: 10.9,
  z: -17.5,
  daisHeight: 0.3,
  daisRadius: 3.1,
  ringRadius: 2.2,
  ringTube: 0.22,
  ringCenterY: 2.28, // above island top: the opening starts at the dais surface
} as const;

export const FRAGMENTS: FragmentDef[] = [
  { id: 1, island: 'threshold', x: 5.4, y: 1.0, z: 2.6, underside: false },
  { id: 2, island: 'ember', x: 12.2, y: 2.6, z: -7.2, underside: false },
  { id: 3, island: 'garden', x: 4.2, y: 4.5, z: -21.8, underside: false },
  { id: 4, island: 'veil', x: 6.0, y: 7.4, z: -16.2, underside: true },
  { id: 5, island: 'veil', x: 2.3, y: 11.9, z: -19.9, underside: false },
  { id: 6, island: 'shard', x: -13.4, y: 2.8, z: 4.0, underside: false },
  { id: 7, island: 'watcher', x: -4.6, y: 3.9, z: 6.6, underside: true },
  { id: 8, island: 'watcher', x: -6.5, y: 8.2, z: 8.5, underside: false },
];

export const MONOLITHS: MonolithDef[] = [
  {
    id: 'threshold',
    x: -4.6,
    y: 0,
    z: 2.2,
    yaw: 1.1,
    title: 'First Stone',
    text: 'The islands remember a sky that fell. Walk gently. Gravity here listens more than it pulls.',
  },
  {
    id: 'garden',
    x: 8.6,
    y: 3.5,
    z: -14.2,
    yaw: -2.2,
    title: 'Garden Stone',
    text: 'We hung the Veil above us so that lost things could fall upward and be found again.',
  },
  {
    id: 'shard',
    x: -11.4,
    y: 1.8,
    z: 1.9,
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
];

export const COLLECT = {
  horizontalRadius: 1.05,
  verticalRadius: 0.65,
} as const;

export const PORTAL_TRIGGER_RADIUS = 2.0;
