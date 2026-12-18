import * as THREE from 'three';
import gsap from 'gsap';
import { LANTERN_RADIUS, STAND_HEIGHT, type LanternDef } from '../game/config';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import { createGlowSprite } from '../utils/textures';

interface Lantern {
  def: LanternDef;
  group: THREE.Group;
  orbMat: THREE.MeshStandardMaterial;
  haloMat: THREE.SpriteMaterial;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  orb: THREE.Mesh;
  halo: THREE.Sprite;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  lit: boolean;
  phase: number;
  glow: number;
}

const DORMANT_ORB = new THREE.Color(0x34217a);
const ACTIVE_ORB = new THREE.Color(0x46d8ff);
const DORMANT_HALO = new THREE.Color(0.42, 0.3, 1.05);
const ACTIVE_HALO = new THREE.Color(0.34, 1.25, 1.5);

/**
 * Waylanterns: a slender post with a hanging crystal orb. Standing on solid,
 * upright ground near a dormant lantern lights it and saves the respawn point.
 */
export class Checkpoints {
  private items: Lantern[] = [];

  constructor(
    scene: THREE.Scene,
    private events: EventBus,
    private audio: AudioEngine,
    defs: LanternDef[],
    savedIds: readonly string[],
  ) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e1a40, roughness: 0.88, metalness: 0.08, flatShading: true });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x24204c, roughness: 0.45, metalness: 0.5, emissive: 0x1a1646, emissiveIntensity: 0.5, flatShading: true });
    const baseGeo = new THREE.CylinderGeometry(0.46, 0.6, 0.16, 8, 1);
    const postGeo = new THREE.CylinderGeometry(0.055, 0.1, 2.35, 6, 1);
    const armGeo = new THREE.BoxGeometry(0.72, 0.07, 0.07);
    const hookGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.24, 5);
    const orbGeo = new THREE.SphereGeometry(0.21, 16, 12);
    const ringGeo = new THREE.TorusGeometry(0.74, 0.03, 6, 40);
    const beamGeo = new THREE.CylinderGeometry(0.1, 0.32, 8, 10, 1, true);

    defs.forEach((def, index) => {
      const yaw = index * 1.37 + 0.4;
      const group = new THREE.Group();
      group.name = `lantern:${def.id}`;
      group.position.set(def.x, def.y, def.z);
      group.rotation.y = yaw;

      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.position.y = 0.08;
      group.add(base);

      const post = new THREE.Mesh(postGeo, metalMat);
      post.position.y = 1.2;
      post.rotation.z = 0.06;
      group.add(post);

      const arm = new THREE.Mesh(armGeo, metalMat);
      arm.position.set(0.32, 2.38, 0);
      group.add(arm);

      const hook = new THREE.Mesh(hookGeo, metalMat);
      hook.position.set(0.62, 2.26, 0);
      group.add(hook);

      const orbMat = new THREE.MeshStandardMaterial({
        color: 0x2a2460,
        emissive: DORMANT_ORB.clone(),
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.2,
      });
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(0.62, 1.95, 0);
      orb.scale.set(0.85, 1.2, 0.85);
      group.add(orb);

      const halo = createGlowSprite(DORMANT_HALO.clone(), 1.6, 0.22);
      halo.position.set(0.62, 1.95, 0);
      group.add(halo);

      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.5, 0.36, 1.15),
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.17;
      group.add(ring);

      const beamMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.32, 1.2, 1.5),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0.62, 6.2, 0);
      beam.visible = false;
      group.add(beam);

      // The lantern is a marker, not a collider: the wanderer can walk through it.
      scene.add(group);
      const lit = def.id === 'threshold' || savedIds.includes(def.id);
      const item: Lantern = { def, group, orbMat, haloMat: halo.material as THREE.SpriteMaterial, ringMat, beamMat, orb, halo, ring, beam, lit, phase: index * 1.3, glow: lit ? 1 : 0 };
      this.applyVisual(item, false);
      this.items.push(item);
    });
  }

  get activeIds(): string[] {
    return this.items.filter((item) => item.lit).map((item) => item.def.id);
  }

  get(id: string): LanternDef | null {
    return this.items.find((item) => item.def.id === id)?.def ?? null;
  }

  update(dt: number, time: number, playerPos: THREE.Vector3 | null, grounded: boolean, inverted: boolean): void {
    for (const item of this.items) {
      const bob = Math.sin(time * 1.7 + item.phase) * 0.07;
      item.orb.position.y = 1.95 + bob;
      item.orb.rotation.y = time * (item.lit ? 1.5 : 0.4) + item.phase;
      item.halo.position.y = 1.95 + bob;
      item.glow += ((item.lit ? 1 : 0) - item.glow) * Math.min(1, dt * 4);
      const pulse = item.lit ? 1 + Math.sin(time * 2.6 + item.phase) * 0.06 : 1;
      item.ring.scale.setScalar(pulse);
      item.halo.scale.setScalar((1.5 + item.glow * 1.0) + Math.sin(time * 2.0 + item.phase) * 0.1);
      item.haloMat.color.lerpColors(DORMANT_HALO, ACTIVE_HALO, item.glow);
      item.haloMat.opacity = 0.2 + item.glow * 0.26;
      item.beamMat.opacity = item.glow * (0.1 + Math.sin(time * 1.5 + item.phase) * 0.02);

      if (item.lit || !playerPos || !grounded || inverted) continue;
      const dx = playerPos.x - item.def.x;
      const dz = playerPos.z - item.def.z;
      const dy = playerPos.y - (item.def.y + STAND_HEIGHT);
      if (Math.hypot(dx, dz) < LANTERN_RADIUS && Math.abs(dy) < 1.4) {
        this.light(item);
      }
    }
  }

  private light(item: Lantern): void {
    if (item.lit) return;
    item.lit = true;
    this.applyVisual(item, true);
    this.audio.checkpoint();
    this.events.emit('lantern:lit', { id: item.def.id, name: item.def.name });
  }

  private applyVisual(item: Lantern, animate: boolean): void {
    item.orbMat.emissive.copy(item.lit ? ACTIVE_ORB : DORMANT_ORB);
    item.orbMat.emissiveIntensity = item.lit ? 2.6 : 0.9;
    item.orbMat.color.set(item.lit ? 0x9fe9ff : 0x2a2460);
    item.ringMat.color.setRGB(item.lit ? 0.6 : 0.5, item.lit ? 1.5 : 0.36, item.lit ? 1.8 : 1.15);
    item.ringMat.opacity = item.lit ? 0.8 : 0.3;
    item.beam.visible = item.lit;
    item.beamMat.opacity = item.lit ? 0.12 : 0;
    item.glow = item.lit ? 1 : 0;

    if (!animate) return;
    gsap.killTweensOf(item.orbMat);
    gsap.fromTo(item.orbMat, { emissiveIntensity: 7 }, { emissiveIntensity: 2.6, duration: 1.1, ease: 'power2.out' });
    gsap.killTweensOf(item.ring.scale);
    gsap.fromTo(item.ring.scale, { x: 2.6, y: 2.6, z: 2.6 }, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'power2.out' });
    gsap.killTweensOf(item.halo.scale);
    gsap.fromTo(item.halo.scale, { x: 4.2, y: 4.2, z: 4.2 }, { x: 2.4, y: 2.4, z: 2.4, duration: 1.0, ease: 'power2.out' });
  }

  /** Puts every lantern back to sleep except the starting one. */
  reset(): void {
    for (const item of this.items) {
      const lit = item.def.id === 'threshold';
      if (lit === item.lit) continue;
      item.lit = lit;
      this.applyVisual(item, false);
    }
  }
}
