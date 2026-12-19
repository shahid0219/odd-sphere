import * as THREE from 'three';
import type { IslandDef } from '../game/config';
import { createGlowSprite } from '../utils/textures';
import { createRng, randRange } from '../utils/rng';
import { TAU, damp } from '../utils/math';

interface Creature {
  mesh: THREE.Mesh;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  home: THREE.Vector3;
  radius: number;
  angle: number;
  speed: number;
  height: number;
  phase: number;
  flee: number;
}

/**
 * Small ambient life forms that drift around the islands and scatter when
 * the wanderer gets close. They are not enemies; they only make the sky
 * feel inhabited.
 */
export class Fauna {
  private creatures: Creature[] = [];

  constructor(scene: THREE.Scene, islands: IslandDef[]) {
    const rng = createRng(314159);
    const geo = new THREE.SphereGeometry(0.08, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.6, 2.0) });
    for (const isle of islands) {
      const count = isle.radius > 6 ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const angle = rng() * TAU;
        const radius = randRange(rng, isle.radius * 0.25, isle.radius * 0.75);
        const height = randRange(rng, 1.6, 4.2);
        const mesh = new THREE.Mesh(geo, mat.clone());
        const halo = createGlowSprite(new THREE.Color(0.4, 1.2, 1.6), 0.9, 0.35);
        scene.add(mesh, halo);
        this.creatures.push({
          mesh,
          halo,
          haloMat: halo.material as THREE.SpriteMaterial,
          home: new THREE.Vector3(isle.x, isle.y, isle.z),
          radius,
          angle,
          speed: randRange(rng, 0.08, 0.22) * (rng() < 0.5 ? 1 : -1),
          height,
          phase: rng() * TAU,
          flee: 0,
        });
      }
    }
  }

  update(dt: number, time: number, playerPos: THREE.Vector3): void {
    for (const c of this.creatures) {
      const dist = c.mesh.position.distanceTo(playerPos);
      const fleeTarget = dist < 4.5 ? 1 : 0;
      c.flee = damp(c.flee, fleeTarget, 4, dt);

      c.angle += (c.speed + c.flee * 0.9) * dt;
      const r = c.radius + c.flee * 2.4;
      const x = c.home.x + Math.cos(c.angle) * r;
      const z = c.home.z + Math.sin(c.angle) * r;
      const y = c.home.y + c.height + Math.sin(time * 1.3 + c.phase) * 0.45 + c.flee * 1.2;

      c.mesh.position.set(x, y, z);
      c.halo.position.set(x, y, z);
      const pulse = 0.8 + 0.25 * Math.sin(time * 2.2 + c.phase);
      c.halo.scale.setScalar(pulse + c.flee * 0.6);
      c.haloMat.opacity = 0.25 + 0.15 * (1 - c.flee) + 0.2 * c.flee;
      c.mesh.scale.setScalar(0.8 + 0.4 * (1 - c.flee));
    }
  }
}
