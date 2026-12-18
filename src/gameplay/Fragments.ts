import * as THREE from 'three';
import gsap from 'gsap';
import { COLLECT, type MoteDef } from '../game/config';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import type { Particles } from '../world/Particles';
import { createGlowSprite } from '../utils/textures';

interface MoteItem {
  def: MoteDef;
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  halo: THREE.Sprite;
  pillar: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  groundRing: THREE.Mesh;
  collected: boolean;
  phase: number;
}

const MOTE_COLOR = new THREE.Color(0.32, 1.55, 1.9);

/**
 * Energy motes: bright shards that bob, spin and send a thin column of light
 * into the sky (or down into the void for underside motes) so the next goal is
 * always visible in the world itself. Touching one collects it.
 */
export class FragmentSystem {
  private items: MoteItem[] = [];
  private crystalMat: THREE.MeshStandardMaterial;
  private coreMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  collectedCount = 0;

  constructor(
    scene: THREE.Scene,
    defs: MoteDef[],
    private events: EventBus,
    private particles: Particles,
    private audio: AudioEngine,
  ) {
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x123a4a,
      emissive: 0x4fe9ff,
      emissiveIntensity: 2.4,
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
    const ringGeo = new THREE.TorusGeometry(0.52, 0.018, 6, 40);
    const pillarGeo = new THREE.CylinderGeometry(0.12, 0.34, 11, 12, 1, true);
    const groundGeo = new THREE.TorusGeometry(0.95, 0.024, 6, 48);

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

      const halo = createGlowSprite(MOTE_COLOR, 2.0, 0.55);
      group.add(halo);

      // Light column: up for top motes, down for underside motes.
      const dir = def.underside ? -1 : 1;
      const pillarMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.32, 1.25, 1.75),
        transparent: true,
        opacity: 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.y = dir * 5.4;
      pillar.rotation.x = def.underside ? Math.PI : 0;
      group.add(pillar);

      // Soft ring on the surface directly above/below the mote.
      const groundRing = new THREE.Mesh(groundGeo, pillarMat);
      groundRing.rotation.x = Math.PI / 2;
      groundRing.position.y = def.underside ? 0.89 : -0.89;
      group.add(groundRing);

      scene.add(group);
      this.items.push({
        def,
        group,
        crystal,
        ring,
        halo,
        pillar,
        pillarMat,
        groundRing,
        collected: false,
        phase: def.id * 1.7,
      });
    }
  }

  get total(): number {
    return this.items.length;
  }

  get remaining(): number {
    return this.items.length - this.collectedCount;
  }

  get collectedIds(): number[] {
    return this.items.filter((item) => item.collected).map((item) => item.def.id);
  }

  /** Pass `playerPos = null` to animate without pickup checks. */
  update(_dt: number, time: number, playerPos: THREE.Vector3 | null): void {
    for (const item of this.items) {
      if (item.collected) continue;
      const bob = Math.sin(time * 1.6 + item.phase) * 0.12;
      item.group.position.y = item.def.y + bob;
      item.crystal.rotation.y = time * 1.1 + item.phase;
      item.crystal.rotation.x = Math.sin(time * 0.7 + item.phase) * 0.25;
      item.ring.rotation.z = time * 0.9 + item.phase;
      item.halo.scale.setScalar(1.9 + Math.sin(time * 2.1 + item.phase) * 0.2);
      item.pillarMat.opacity = 0.055 + Math.sin(time * 1.7 + item.phase) * 0.018;
      const rs = 1 + Math.sin(time * 1.9 + item.phase) * 0.07;
      item.groundRing.scale.set(rs, rs, rs);

      if (!playerPos) continue;
      const dx = playerPos.x - item.def.x;
      const dz = playerPos.z - item.def.z;
      const dy = playerPos.y - item.def.y;
      if (Math.hypot(dx, dz) < COLLECT.horizontalRadius && Math.abs(dy) < COLLECT.verticalRadius) {
        this.collect(item);
      }
    }
  }

  private collect(item: MoteItem): void {
    if (item.collected) return;
    item.collected = true;
    this.collectedCount++;
    const pos = item.group.position.clone();
    this.particles.burst(pos, MOTE_COLOR, 26, 3.4);
    this.audio.collect(this.collectedCount - 1);
    this.events.emit('mote:collected', { id: item.def.id, count: this.collectedCount, total: this.items.length });

    gsap.killTweensOf([item.group.scale, item.group.position, item.ring.scale]);
    gsap.to(item.group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.36, ease: 'back.in(2)' });
    gsap.to(item.group.position, { y: pos.y + 1.4, duration: 0.4, ease: 'power2.out' });
    gsap.to(item.pillarMat, { opacity: 0, duration: 0.6, ease: 'power2.out' });
    gsap.delayedCall(0.45, () => {
      item.group.visible = false;
    });
  }

  /** Marks saved motes as already collected (no effects, no events). */
  restore(ids: readonly number[]): void {
    this.collectedCount = 0;
    for (const item of this.items) {
      const collected = ids.includes(item.def.id);
      item.collected = collected;
      item.group.visible = !collected;
      item.group.scale.set(1, 1, 1);
      item.pillarMat.opacity = 0.07;
      if (collected) this.collectedCount++;
    }
  }

  /** Debug / test helper: collects every remaining mote through the normal path. */
  collectAll(): void {
    for (const item of this.items) {
      if (!item.collected) this.collect(item);
    }
  }

  reset(): void {
    for (const item of this.items) {
      gsap.killTweensOf([item.group.scale, item.group.position, item.pillarMat]);
      item.collected = false;
      item.group.visible = true;
      item.group.scale.set(1, 1, 1);
      item.group.position.set(item.def.x, item.def.y, item.def.z);
      item.pillarMat.opacity = 0.07;
    }
    this.collectedCount = 0;
  }
}
