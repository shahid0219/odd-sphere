import * as THREE from 'three';
import gsap from 'gsap';
import type { MonolithDef } from '../game/config';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import type { Physics } from '../physics/Physics';
import { createGlowSprite } from '../utils/textures';

export interface Monolith {
  def: MonolithDef;
  group: THREE.Group;
  runeMat: THREE.MeshBasicMaterial;
  halo: THREE.Sprite;
  read: boolean;
}

const INTERACT_RADIUS = 3.3;

/** Lore monoliths: ancient stones that speak when the wanderer listens. */
export class Interactables {
  private items: Monolith[] = [];

  constructor(scene: THREE.Scene, physics: Physics, defs: MonolithDef[]) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e1a40, roughness: 0.86, metalness: 0.12, flatShading: true });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x15122e, roughness: 0.9, flatShading: true });
    const stoneGeo = new THREE.CylinderGeometry(0.36, 0.56, 3.1, 4, 1);
    const baseGeo = new THREE.CylinderGeometry(0.72, 0.9, 0.25, 8, 1);
    const runeGeo = new THREE.BoxGeometry(1, 1, 1);

    for (const def of defs) {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);
      group.rotation.y = def.yaw;

      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.12;
      base.receiveShadow = true;
      base.castShadow = true;
      group.add(base);

      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.y = 1.8;
      stone.rotation.y = Math.PI / 4;
      stone.castShadow = true;
      stone.receiveShadow = true;
      group.add(stone);

      const runeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.45, 0.62) });
      const runes: Array<[number, number, number]> = [
        [0, 1.35, 0.26],
        [0, 1.72, 0.34],
        [0, 2.08, 0.2],
        [0, 2.44, 0.3],
      ];
      for (const [x, y, w] of runes) {
        const rune = new THREE.Mesh(runeGeo, runeMat);
        rune.scale.set(w, 0.045, 0.03);
        rune.position.set(x, y, 0.43);
        group.add(rune);
      }
      const spine = new THREE.Mesh(runeGeo, runeMat);
      spine.scale.set(0.035, 1.5, 0.03);
      spine.position.set(0, 1.9, 0.4);
      group.add(spine);

      const halo = createGlowSprite(new THREE.Color(2.0, 1.3, 0.6), 1.5, 0.5);
      halo.position.set(0, 3.7, 0);
      group.add(halo);

      scene.add(group);
      physics.addFixedCuboid(def.x, def.y + 1.7, def.z, 0.52, 1.7, 0.52, def.yaw);
      this.items.push({ def, group, runeMat, halo, read: false });
    }
  }

  /** Nearest monolith in listening range, or null. */
  nearest(playerPos: THREE.Vector3): Monolith | null {
    let best: Monolith | null = null;
    let bestDist = INTERACT_RADIUS;
    for (const item of this.items) {
      const dx = playerPos.x - item.def.x;
      const dz = playerPos.z - item.def.z;
      const dy = playerPos.y - (item.def.y + 0.9);
      const d = Math.hypot(dx, dz);
      if (d < bestDist && Math.abs(dy) < 2.8) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  interact(item: Monolith, events: EventBus, audio: AudioEngine): void {
    item.read = true;
    events.emit('lore:show', { title: item.def.title, text: item.def.text });
    events.emit('lore:read', { id: item.def.id });
    audio.lore();
    gsap.killTweensOf(item.runeMat.color);
    gsap.fromTo(
      item.runeMat.color,
      { r: 4.2, g: 3.2, b: 1.8 },
      { r: 2.3, g: 1.45, b: 0.62, duration: 1.4, ease: 'power2.out' },
    );
    gsap.killTweensOf(item.halo.scale);
    gsap.fromTo(item.halo.scale, { x: 2.6, y: 2.6, z: 2.6 }, { x: 1.5, y: 1.5, z: 1.5, duration: 1.2, ease: 'power2.out' });
  }

  /** Restores which stones were already read in a saved run. */
  restore(ids: readonly string[]): void {
    for (const item of this.items) item.read = ids.includes(item.def.id);
  }

  update(dt: number, time: number): void {
    for (const item of this.items) {
      const bob = Math.sin(time * 1.4 + item.def.x) * 0.12;
      item.halo.position.y = 3.7 + bob;
      const s = 1.45 + Math.sin(time * 2.0 + item.def.z) * 0.12;
      item.halo.scale.setScalar(s);
    }
    void dt;
  }

  reset(): void {
    for (const item of this.items) item.read = false;
  }
}
