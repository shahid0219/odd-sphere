import * as THREE from 'three';
import gsap from 'gsap';
import { CHECKPOINT_RADIUS, STAND_HEIGHT, type CheckpointDef } from '../game/config';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import { createGlowSprite } from '../utils/textures';

interface Beacon {
  def: CheckpointDef;
  group: THREE.Group;
  pillarMat: THREE.MeshStandardMaterial;
  gemMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  gem: THREE.Mesh;
  ring: THREE.Mesh;
  halo: THREE.Sprite;
  active: boolean;
  phase: number;
}

const DORMANT_EMISSIVE = new THREE.Color(0x34217a);
const ACTIVE_EMISSIVE = new THREE.Color(0x39e6ff);
const DORMANT_GEM = new THREE.Color(0.5, 0.36, 1.15);
const ACTIVE_GEM = new THREE.Color(0.42, 1.75, 2.05);
const DORMANT_HALO = new THREE.Color(0.42, 0.3, 1.05);
const ACTIVE_HALO = new THREE.Color(0.3, 1.15, 1.4);

/**
 * Checkpoint beacons: one on every island. Standing on solid ground near a
 * dormant beacon lights it, plays a chime and saves the respawn point.
 */
export class Checkpoints {
  private items: Beacon[] = [];
  private tmpColor = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    private events: EventBus,
    private audio: AudioEngine,
    defs: CheckpointDef[],
    savedIds: readonly string[],
  ) {
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1a1738, roughness: 0.85, flatShading: true });
    const baseGeo = new THREE.CylinderGeometry(0.58, 0.74, 0.2, 8, 1);
    const pillarGeo = new THREE.CylinderGeometry(0.15, 0.32, 1.45, 6, 1);
    const gemGeo = new THREE.OctahedronGeometry(0.2, 0);
    const ringGeo = new THREE.TorusGeometry(0.66, 0.035, 6, 40);

    defs.forEach((def, index) => {
      const group = new THREE.Group();
      group.name = `checkpoint:${def.id}`;
      group.position.set(def.x, def.y, def.z);

      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.1;
      base.receiveShadow = true;
      base.castShadow = true;
      group.add(base);

      const pillarMat = new THREE.MeshStandardMaterial({
        color: 0x231f4c,
        roughness: 0.55,
        metalness: 0.25,
        emissive: DORMANT_EMISSIVE.clone(),
        emissiveIntensity: 0.45,
        flatShading: true,
      });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.y = 0.9;
      pillar.castShadow = true;
      group.add(pillar);

      const gemMat = new THREE.MeshStandardMaterial({
        color: DORMANT_GEM.clone(),
        emissive: DORMANT_GEM.clone(),
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.3,
        flatShading: true,
      });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.y = 2.0;
      gem.scale.set(0.85, 1.35, 0.85);
      group.add(gem);

      const ringMat = new THREE.MeshBasicMaterial({
        color: DORMANT_HALO.clone().multiplyScalar(1.5),
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.26;
      group.add(ring);

      const halo = createGlowSprite(DORMANT_HALO.clone(), 2.4, 0.26);
      halo.position.y = 2.0;
      group.add(halo);

      // The beacon is a light marker, not a solid: the player can stand in it.
      scene.add(group);
      const active = def.id === 'threshold' || savedIds.includes(def.id);
      const item: Beacon = { def, group, pillarMat, gemMat, ringMat, gem, ring, halo, active, phase: index * 1.3 };
      this.applyVisual(item, false);
      this.items.push(item);
    });
  }

  get activeIds(): string[] {
    return this.items.filter((item) => item.active).map((item) => item.def.id);
  }

  get(id: string): CheckpointDef | null {
    return this.items.find((item) => item.def.id === id)?.def ?? null;
  }

  isActive(id: string): boolean {
    return this.items.some((item) => item.def.id === id && item.active);
  }

  update(dt: number, time: number, playerPos: THREE.Vector3 | null, grounded: boolean, inverted: boolean): void {
    for (const item of this.items) {
      const bob = Math.sin(time * 1.8 + item.phase) * 0.1;
      item.gem.position.y = 2.0 + bob;
      item.gem.rotation.y = time * (item.active ? 1.7 : 0.45) + item.phase;
      const pulse = item.active ? 1 + Math.sin(time * 2.4 + item.phase) * 0.05 : 1;
      item.ring.scale.setScalar(pulse);
      item.halo.position.y = 2.0 + bob;
      item.halo.scale.setScalar((item.active ? 2.2 : 1.7) + Math.sin(time * 2.0 + item.phase) * 0.14);

      if (item.active || !playerPos || !grounded || inverted) continue;
      const dx = playerPos.x - item.def.x;
      const dz = playerPos.z - item.def.z;
      const dy = playerPos.y - (item.def.y + STAND_HEIGHT);
      if (Math.hypot(dx, dz) < CHECKPOINT_RADIUS && Math.abs(dy) < 1.4) {
        this.activate(item);
      }
    }
    void dt;
  }

  private activate(item: Beacon): void {
    if (item.active) return;
    item.active = true;
    this.applyVisual(item, true);
    this.audio.checkpoint();
    this.events.emit('checkpoint:activated', { id: item.def.id, name: item.def.name });
  }

  private applyVisual(item: Beacon, animate: boolean): void {
    item.pillarMat.emissive.copy(item.active ? ACTIVE_EMISSIVE : DORMANT_EMISSIVE);
    item.pillarMat.emissiveIntensity = item.active ? 0.85 : 0.45;
    item.gemMat.color.copy(item.active ? ACTIVE_GEM : DORMANT_GEM);
    item.gemMat.emissive.copy(item.active ? ACTIVE_GEM : DORMANT_GEM);
    item.gemMat.emissiveIntensity = item.active ? 2.3 : 0.7;
    this.tmpColor.copy(item.active ? ACTIVE_HALO : DORMANT_HALO);
    item.ringMat.color.copy(this.tmpColor).multiplyScalar(1.6);
    item.ringMat.opacity = item.active ? 0.85 : 0.3;
    (item.halo.material as THREE.SpriteMaterial).color.copy(this.tmpColor);
    (item.halo.material as THREE.SpriteMaterial).opacity = item.active ? 0.42 : 0.2;

    if (!animate) return;
    gsap.killTweensOf(item.gemMat);
    gsap.fromTo(item.gemMat, { emissiveIntensity: 6 }, { emissiveIntensity: 2.3, duration: 1.1, ease: 'power2.out' });
    gsap.killTweensOf(item.halo.scale);
    gsap.fromTo(item.halo.scale, { x: 4.4, y: 4.4, z: 4.4 }, { x: 2.2, y: 2.2, z: 2.2, duration: 1.0, ease: 'power2.out' });
    gsap.killTweensOf(item.ring.scale);
    gsap.fromTo(item.ring.scale, { x: 2.4, y: 2.4, z: 2.4 }, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'power2.out' });
  }

  /** Deactivates every beacon except the starting one. */
  reset(): void {
    for (const item of this.items) {
      const active = item.def.id === 'threshold';
      if (active === item.active) continue;
      item.active = active;
      this.applyVisual(item, false);
    }
  }
}
