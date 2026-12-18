import * as THREE from 'three';
import gsap from 'gsap';
import { COLLECT, type FragmentDef } from '../game/config';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import type { Particles } from '../world/Particles';
import { createGlowSprite } from '../utils/textures';

interface FragmentItem {
  def: FragmentDef;
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  halo: THREE.Sprite;
  collected: boolean;
  phase: number;
}

const CRYSTAL_COLOR = new THREE.Color(0.32, 1.55, 1.9);

/** Collectible energy fragments: glowing crystals that bob, spin and burst on pickup. */
export class FragmentSystem {
  private items: FragmentItem[] = [];
  private crystalMat: THREE.MeshStandardMaterial;
  private coreMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  collectedCount = 0;

  constructor(
    scene: THREE.Scene,
    defs: FragmentDef[],
    private events: EventBus,
    private particles: Particles,
    private audio: AudioEngine,
  ) {
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x123a4a,
      emissive: 0x4fe9ff,
      emissiveIntensity: 2.6,
      roughness: 0.15,
      metalness: 0.35,
      flatShading: true,
    });
    this.coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 3.0, 3.4) });
    this.ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 1.5, 0.65),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });

    const crystalGeo = new THREE.OctahedronGeometry(0.3, 0);
    const coreGeo = new THREE.OctahedronGeometry(0.12, 0);
    const ringGeo = new THREE.TorusGeometry(0.52, 0.018, 6, 48);

    for (const def of defs) {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);

      const crystal = new THREE.Mesh(crystalGeo, this.crystalMat);
      crystal.scale.set(1, 1.35, 1);
      group.add(crystal);

      const core = new THREE.Mesh(coreGeo, this.coreMat);
      core.scale.set(1, 1.35, 1);
      group.add(core);

      const ring = new THREE.Mesh(ringGeo, this.ringMat);
      ring.rotation.x = 1.1;
      group.add(ring);

      const halo = createGlowSprite(CRYSTAL_COLOR, 2.0, 0.55);
      group.add(halo);

      scene.add(group);
      this.items.push({ def, group, crystal, ring, halo, collected: false, phase: def.id * 1.7 });
    }
  }

  get total(): number {
    return this.items.length;
  }

  get remaining(): number {
    return this.items.length - this.collectedCount;
  }

  /** Pass `playerPos = null` to animate without pickup checks. */
  update(dt: number, time: number, playerPos: THREE.Vector3 | null): void {
    for (const item of this.items) {
      if (item.collected) continue;
      const bob = Math.sin(time * 1.6 + item.phase) * 0.12;
      item.group.position.y = item.def.y + bob;
      item.crystal.rotation.y = time * 1.2 + item.phase;
      item.crystal.rotation.x = Math.sin(time * 0.7 + item.phase) * 0.25;
      item.ring.rotation.z = time * 0.9 + item.phase;
      item.ring.rotation.x = 1.1 + Math.sin(time * 0.8 + item.phase) * 0.3;
      const haloScale = 1.9 + Math.sin(time * 2.1 + item.phase) * 0.2;
      item.halo.scale.setScalar(haloScale);

      if (!playerPos) continue;
      const dx = playerPos.x - item.def.x;
      const dz = playerPos.z - item.def.z;
      const dy = playerPos.y - item.def.y;
      if (Math.hypot(dx, dz) < COLLECT.horizontalRadius && Math.abs(dy) < COLLECT.verticalRadius) {
        this.collect(item);
      }
    }
    void dt;
  }

  private collect(item: FragmentItem): void {
    if (item.collected) return;
    item.collected = true;
    this.collectedCount++;
    const pos = item.group.position.clone();
    this.particles.burst(pos, CRYSTAL_COLOR, 30, 3.4);
    this.audio.collect(this.collectedCount - 1);
    this.events.emit('fragment:collected', { id: item.def.id, count: this.collectedCount, total: this.items.length });

    gsap.killTweensOf([item.group.scale, item.group.position, item.group.rotation]);
    gsap.to(item.group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.38, ease: 'back.in(2)' });
    gsap.to(item.group.position, { y: pos.y + 1.5, duration: 0.42, ease: 'power2.out' });
    gsap.to(item.group.rotation, { y: item.group.rotation.y + Math.PI * 2, duration: 0.5, ease: 'power2.in' });
    gsap.delayedCall(0.42, () => {
      item.group.visible = false;
    });
  }

  /** Marks saved fragments as already collected (no effects, no events). */
  restore(ids: readonly number[]): void {
    this.collectedCount = 0;
    for (const item of this.items) {
      const collected = ids.includes(item.def.id);
      item.collected = collected;
      item.group.visible = !collected;
      if (collected) this.collectedCount++;
    }
  }

  /** The next fragment in the curated route (lowest id still uncollected), or null. */
  nextUncollected(): FragmentDef | null {
    for (const item of this.items) {
      if (!item.collected) return item.def;
    }
    return null;
  }

  get collectedIds(): number[] {
    return this.items.filter((item) => item.collected).map((item) => item.def.id);
  }

  /** Debug / test helper: collects every remaining fragment through the normal path. */
  collectAll(): void {
    for (const item of this.items) {
      if (!item.collected) this.collect(item);
    }
  }

  reset(): void {
    for (const item of this.items) {
      gsap.killTweensOf([item.group.scale, item.group.position, item.group.rotation]);
      item.collected = false;
      item.group.visible = true;
      item.group.scale.set(1, 1, 1);
      item.group.rotation.set(0, 0, 0);
      item.group.position.set(item.def.x, item.def.y, item.def.z);
    }
    this.collectedCount = 0;
  }
}
