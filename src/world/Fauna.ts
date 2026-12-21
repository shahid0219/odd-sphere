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

interface LifeStyle {
  count: number;
  height: [number, number];
  core: [number, number, number];
  halo: [number, number, number];
  haloScale: number;
}

/** What drifts around each island: moths at Threshold, fireflies in the garden, sparks at the forge. */
const LIFE: Record<string, LifeStyle> = {
  threshold: { count: 2, height: [2.0, 3.6], core: [0.75, 1.2, 1.3], halo: [0.3, 0.9, 1.05], haloScale: 0.8 },
  shard: { count: 2, height: [1.8, 3.4], core: [1.0, 0.75, 1.5], halo: [0.55, 0.35, 1.1], haloScale: 0.85 },
  watcher: { count: 2, height: [2.6, 4.6], core: [1.3, 1.1, 0.75], halo: [1.0, 0.7, 0.35], haloScale: 0.9 },
  ember: { count: 4, height: [1.4, 3.6], core: [1.7, 0.85, 0.4], halo: [1.3, 0.55, 0.26], haloScale: 0.75 },
  garden: { count: 5, height: [1.2, 2.9], core: [0.95, 1.5, 0.95], halo: [0.5, 1.1, 0.6], haloScale: 0.8 },
  veil: { count: 3, height: [1.6, 3.8], core: [0.8, 1.25, 1.6], halo: [0.4, 0.9, 1.3], haloScale: 0.9 },
};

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
    for (const isle of islands) {
      const style = LIFE[isle.id];
      if (!style) continue;
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(style.core[0], style.core[1], style.core[2]) });
      for (let i = 0; i < style.count; i++) {
        const angle = (i / style.count) * TAU + rng() * 1.2 + isle.x;
        const radius = randRange(rng, isle.radius * 0.3, isle.radius * 0.72);
        const height = randRange(rng, style.height[0], style.height[1]);
        const mesh = new THREE.Mesh(geo, mat);
        const halo = createGlowSprite(new THREE.Color(style.halo[0], style.halo[1], style.halo[2]), style.haloScale, 0.35);
        scene.add(mesh, halo);
        this.creatures.push({
          mesh,
          halo,
          haloMat: halo.material as THREE.SpriteMaterial,
          home: new THREE.Vector3(isle.x, isle.y, isle.z),
          radius,
          angle,
          speed: randRange(rng, 0.07, 0.2) * (rng() < 0.5 ? 1 : -1),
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
