/**
 * Shared Threshold progression layout. Meshes and colliders for the shrine
 * sanctuary, the Resonance Span and the hidden star vault are built from
 * these numbers so that what the player sees is what the player collides with.
 */
export const THRESHOLD_LAYOUT = {
  shrine: {
    minX: -6.6,
    maxX: -2.4,
    minZ: 1.8,
    maxZ: 5.4,
    centerX: -4.5,
    centerZ: 3.6,
    wall: 0.3,
    roof: 0.3,
    height: 3.0,
    floorTop: 0.04,
    openingHalf: 0.9,
    openingHeight: 2.4,
    door: { x: -2.55, y: 0.04, z: 3.6, yaw: Math.PI / 2, width: 1.8, height: 2.4, depth: 0.34 },
    shrine: { x: -4.5, y: 1.36, z: 3.6 },
  },
  chamber: {
    minX: 1.4,
    maxX: 6.0,
    minZ: -10.0,
    maxZ: -5.4,
    centerX: 3.7,
    centerZ: -7.7,
    wall: 0.3,
    roof: 0.3,
    height: 3.2,
    floorTop: 0.04,
    openingHalf: 0.9,
    openingHeight: 2.4,
    door: { x: 3.7, y: 0.04, z: -5.55, yaw: 0, width: 1.8, height: 2.4, depth: 0.34 },
    reward: { x: 3.7, y: 0.04, z: -8.75 },
  },
  span: {
    z: 4.2,
    innerHalf: 1.05,
    wall: 0.28,
    floorTop: 0.04,
    headroom: 2.08,
    roof: 0.24,
    entranceX: 5.8,
    nearEdgeX: 7.8,
    tower: {
      minX: 10.8,
      maxX: 14.7,
      minZ: 1.9,
      maxZ: 6.5,
      wall: 0.3,
      height: 3.1,
      roof: 0.3,
    },
    switch: { x: 12.7, y: 0.1, z: 4.2, radius: 1.4 },
    gravityLock: {
      corridor: { minX: 5.7, maxX: 10.9, minZ: 2.8, maxZ: 5.6, minY: -0.6, maxY: 3.2 },
      tower: { minX: 10.75, maxX: 14.8, minZ: 1.8, maxZ: 6.6, minY: -0.6, maxY: 4.4 },
    },
  },
  platform: { x: 4.6, z: 1.3 },
} as const;

export const THRESHOLD_REWARD_ID = 'secret:threshold:quiet-star';
export const THRESHOLD_SECRET_DOOR_ID = 'door:threshold:secret';
export const THRESHOLD_REWARD_NAME = 'The Quiet Star';
export const THRESHOLD_REWARD_TEXT = 'Threshold kept one light back from the sky. It waited for someone who could return.';
