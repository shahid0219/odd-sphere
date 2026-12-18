import * as THREE from 'three';
import gsap from 'gsap';
import { BELL, BRIDGE, bridgeStones } from '../game/config';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import type { Physics } from '../physics/Physics';
import type RAPIER from '@dimforge/rapier3d-compat';
import { createGlowSprite } from '../utils/textures';
import { clamp } from '../utils/math';

interface Stone {
  group: THREE.Group;
  collider: RAPIER.Collider;
  delay: number;
  raised: boolean;
}

const DORMANT_BELL = new THREE.Color(0x6a55d8);
const ACTIVE_BELL = new THREE.Color(0xffc46a);
const DORMANT_HALO = new THREE.Color(0.5, 0.36, 1.15);
const ACTIVE_HALO = new THREE.Color(1.35, 0.85, 0.35);

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * The Resonance Bell on Ember Shelf and the Rising Way it wakes: four stone
 * pillars that heave up out of the abyss to bridge the gap to the Hanging
 * Garden. The bell swings, ripples spread and the stones rise one by one.
 */
export class RisingWay {
  open = false;
  bellRung = false;

  private stones: Stone[] = [];
  private swing = new THREE.Group();
  private swingTime = -1;
  private swingAmp = 0;
  private bellMat: THREE.MeshStandardMaterial;
  private bellCoreMat: THREE.MeshBasicMaterial;
  private haloMat: THREE.SpriteMaterial;
  private halo: THREE.Sprite;
  private finialMat: THREE.MeshBasicMaterial;
  private ripples: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number }> = [];
  private riseTime = -1;
  private stoneRimMat: THREE.MeshBasicMaterial;
  private blink = 0;

  constructor(
    scene: THREE.Scene,
    physics: Physics,
    private events: EventBus,
    private audio: AudioEngine,
    openFromSave: boolean,
  ) {
    // ------------------------------------------------------------- Bell ----
    const bellGroup = new THREE.Group();
    bellGroup.name = 'bell';
    bellGroup.position.set(BELL.x, BELL.y, BELL.z);
    bellGroup.rotation.y = -0.5;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x231c44, roughness: 0.9, metalness: 0.05, flatShading: true });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.22, 10, 1), stoneMat);
    base.position.y = 0.11;
    bellGroup.add(base);

    const postGeo = new THREE.CylinderGeometry(0.09, 0.17, 3.05, 6, 1);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, stoneMat);
      post.position.set(side * 1.12, 1.55, 0);
      post.rotation.z = side * -0.14;
      bellGroup.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.2, 0.26), stoneMat);
    beam.position.y = 3.12;
    bellGroup.add(beam);

    this.finialMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, 0.55) });
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), this.finialMat);
    finial.position.y = 3.42;
    finial.scale.set(0.8, 1.4, 0.8);
    bellGroup.add(finial);

    // Swing pivot hangs from the beam.
    this.swing.position.set(0, 3.02, 0);
    bellGroup.add(this.swing);

    const chainMat = new THREE.MeshStandardMaterial({ color: 0x2a2550, roughness: 0.4, metalness: 0.6 });
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 5), chainMat);
    chain.position.y = -0.26;
    this.swing.add(chain);

    this.bellMat = new THREE.MeshStandardMaterial({
      color: 0x2a2558,
      emissive: DORMANT_BELL.clone(),
      emissiveIntensity: 0.8,
      roughness: 0.3,
      metalness: 0.45,
      flatShading: true,
    });
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.48, 0.66, 10, 1, true), this.bellMat);
    bell.position.y = -0.84;
    bell.material.side = THREE.DoubleSide;
    this.swing.add(bell);

    this.bellCoreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 2.4) });
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), this.bellCoreMat);
    clapper.position.y = -1.18;
    this.swing.add(clapper);

    this.halo = createGlowSprite(DORMANT_HALO.clone(), 2.0, 0.3);
    this.halo.position.set(0, 2.1, 0);
    bellGroup.add(this.halo);
    this.haloMat = this.halo.material as THREE.SpriteMaterial;

    // Ring ripples that expand when the bell is struck.
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.5, 1.05, 0.5),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 40), mat);
      mesh.position.set(0, 2.1, 0);
      mesh.visible = false;
      bellGroup.add(mesh);
      this.ripples.push({ mesh, mat, t: 1 });
    }

    scene.add(bellGroup);

    // ----------------------------------------------------------- Stones ----
    this.stoneRimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.45, 1.45, 1.8),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c2a5e, roughness: 0.86, metalness: 0.06, flatShading: true, emissive: 0x14103a, emissiveIntensity: 0.6 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0x3a6a7e, roughness: 0.8, metalness: 0.05, flatShading: true, emissive: 0x0d2836, emissiveIntensity: 0.6 });
    const rockGeo = new THREE.CylinderGeometry(BRIDGE.stoneRadius, BRIDGE.stoneRadius * 0.5, BRIDGE.stoneDepth, 18, 3, false);
    rockGeo.translate(0, -BRIDGE.stoneDepth / 2, 0);
    const capGeo = new THREE.CylinderGeometry(BRIDGE.stoneRadius * 0.985, BRIDGE.stoneRadius * 0.985, 0.12, 18, 1);
    const rimGeo = new THREE.TorusGeometry(BRIDGE.stoneRadius * 0.96, 0.035, 6, 40);

    const defs = bridgeStones();
    defs.forEach((def, i) => {
      const group = new THREE.Group();
      group.name = `bridge-stone:${i}`;
      group.position.set(def.x, def.topY - 18, def.z);

      const rock = new THREE.Mesh(rockGeo, rockMat);
      group.add(rock);
      const cap = new THREE.Mesh(capGeo, topMat);
      cap.position.y = -0.06;
      group.add(cap);
      const rim = new THREE.Mesh(rimGeo, this.stoneRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.01;
      group.add(rim);

      scene.add(group);
      const collider = physics.addFixedCylinder(def.x, def.topY - BRIDGE.stoneDepth / 2, def.z, BRIDGE.stoneDepth / 2, BRIDGE.stoneRadius);
      collider.setEnabled(false);
      this.stones.push({ group, collider, delay: i * 0.2, raised: false });
    });

    if (openFromSave) this.restoreOpen();
  }

  private restoreOpen(): void {
    this.bellRung = true;
    this.open = true;
    for (const s of this.stones) {
      s.group.position.y = BRIDGE.topY;
      s.raised = true;
      s.collider.setEnabled(true);
    }
    this.applyBell(true);
  }

  /** True when the wanderer stands close enough to ring the bell. */
  nearBell(playerPos: THREE.Vector3): boolean {
    const dx = playerPos.x - BELL.x;
    const dz = playerPos.z - BELL.z;
    const dy = playerPos.y - (BELL.y + 0.95);
    return Math.hypot(dx, dz) < BELL.radius && Math.abs(dy) < 2.6;
  }

  ring(): void {
    this.swingTime = 0;
    this.swingAmp = 0.62;
    this.audio.bell();
    let n = 0;
    for (const r of this.ripples) {
      r.t = -n * 0.22;
      n++;
    }
    if (this.bellRung) return;
    this.bellRung = true;
    this.applyBell(true);
    this.audio.bridgeRumble();
    this.events.emit('bridge:rising', {});
    if (!this.open) this.riseTime = 0;
  }

  private applyBell(lit: boolean): void {
    this.bellMat.emissive.copy(lit ? ACTIVE_BELL : DORMANT_BELL);
    this.bellMat.emissiveIntensity = lit ? 2.4 : 0.8;
    this.bellCoreMat.color.copy(lit ? new THREE.Color(3.4, 2.4, 1.2) : new THREE.Color(1.6, 1.2, 2.4));
    this.haloMat.color.copy(lit ? ACTIVE_HALO : DORMANT_HALO);
    this.finialMat.color.copy(lit ? new THREE.Color(3.2, 2.2, 1.0) : new THREE.Color(1.5, 1.05, 0.55));
    if (lit) {
      gsap.killTweensOf(this.halo.scale);
      gsap.fromTo(this.halo.scale, { x: 4.6, y: 4.6, z: 4.6 }, { x: 2.9, y: 2.9, z: 2.9, duration: 1.1, ease: 'power2.out' });
    }
  }

  update(dt: number, time: number): void {
    // Bell swing: damped pendulum.
    if (this.swingTime >= 0) {
      this.swingTime += dt;
      const t = this.swingTime;
      const amp = this.swingAmp * Math.exp(-t * 0.85);
      this.swing.rotation.z = Math.sin(t * 6.4) * amp;
      if (amp < 0.004 && t > 1.5) {
        this.swingTime = -1;
        this.swing.rotation.z = 0;
      }
    }
    const lit = this.bellRung;
    this.haloMat.opacity = (lit ? 0.42 : 0.26) + Math.sin(time * 2.1) * 0.05;
    if (this.bellRung && this.swingTime < 0) this.halo.scale.setScalar(2.9 + Math.sin(time * 2.0) * 0.12);

    for (const r of this.ripples) {
      if (r.t >= 1) {
        if (r.mesh.visible) r.mesh.visible = false;
        continue;
      }
      r.t += dt / 1.25;
      if (r.t < 0) continue;
      r.mesh.visible = true;
      const s = 0.6 + r.t * 6.5;
      r.mesh.scale.setScalar(s);
      r.mesh.rotation.x = Math.PI / 2.4;
      r.mat.opacity = Math.max(0, 1 - r.t) * 0.7;
    }

    // Stones rise one after another.
    if (this.riseTime >= 0 && !this.open) {
      this.riseTime += dt;
      let allDone = true;
      for (const s of this.stones) {
        const local = clamp((this.riseTime - s.delay) / 1.15, 0, 1);
        if (local < 1) allDone = false;
        const eased = local < 0.85 ? easeOutCubic(local / 0.85) * 0.94 : 0.94 + easeOutBack((local - 0.85) / 0.15) * 0.06;
        s.group.position.y = BRIDGE.topY - 18 + 18 * Math.min(1.04, eased);
        if (local >= 0.96 && !s.raised) {
          s.raised = true;
          s.collider.setEnabled(true);
        }
      }
      if (allDone) {
        this.open = true;
        this.riseTime = -1;
        for (const s of this.stones) {
          s.group.position.y = BRIDGE.topY;
          if (!s.raised) {
            s.raised = true;
            s.collider.setEnabled(true);
          }
        }
        this.events.emit('bridge:open', {});
        this.blink = 1;
      }
    }

    // Gentle rim shimmer (brighter once the stones are awake).
    this.blink = Math.max(0, this.blink - dt * 0.5);
    const base = this.open ? 0.75 : this.riseTime >= 0 ? 0.5 : 0.12;
    this.stoneRimMat.opacity = base + Math.sin(time * 2.2) * 0.08 + this.blink * 0.3;
  }

  reset(): void {
    this.open = false;
    this.bellRung = false;
    this.riseTime = -1;
    this.swingTime = -1;
    this.swing.rotation.z = 0;
    this.blink = 0;
    for (const s of this.stones) {
      s.group.position.y = BRIDGE.topY - 18;
      s.raised = false;
      s.collider.setEnabled(false);
    }
    for (const r of this.ripples) {
      r.t = 1;
      r.mesh.visible = false;
    }
    this.applyBell(false);
    this.halo.scale.setScalar(2.0);
  }
}
