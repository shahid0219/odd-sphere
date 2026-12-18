import RAPIER from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';

export interface RayHit {
  toi: number;
  collider: RAPIER.Collider;
}

/**
 * Thin wrapper around a Rapier world. The world holds only fixed colliders
 * (islands, portal dais, monoliths); the player is a kinematic capsule driven
 * by Rapier's character controller.
 */
export class Physics {
  readonly world: RAPIER.World;

  private constructor(world: RAPIER.World) {
    this.world = world;
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    world.timestep = 1 / 60;
    return new Physics(world);
  }

  addFixedCylinder(x: number, y: number, z: number, halfHeight: number, radius: number): RAPIER.Collider {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    const desc = RAPIER.ColliderDesc.cylinder(halfHeight, radius).setFriction(0.1).setRestitution(0);
    return this.world.createCollider(desc, body);
  }

  addFixedCuboid(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0): RAPIER.Collider {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation({
        x: 0,
        y: Math.sin(yaw / 2),
        z: 0,
        w: Math.cos(yaw / 2),
      }),
    );
    const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.1).setRestitution(0);
    return this.world.createCollider(desc, body);
  }

  step(dt: number): void {
    this.world.timestep = dt;
    this.world.step();
  }

  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, exclude?: RAPIER.Collider): RayHit | null {
    const ray = new RAPIER.Ray(origin, dir);
    const hit = this.world.castRay(ray, maxDist, true, undefined, undefined, exclude);
    if (!hit) return null;
    return { toi: hit.timeOfImpact, collider: hit.collider };
  }
}
