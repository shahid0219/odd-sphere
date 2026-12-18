import * as THREE from 'three';
import { getGlowTexture } from '../utils/textures';
import { createRng, randRange } from '../utils/rng';

interface Mote {
  x: number;
  y: number;
  z: number;
  vy: number;
  phase: number;
  drift: number;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

const MOTE_BOUNDS = { minX: -36, maxX: 36, minY: -16, maxY: 36, minZ: -38, maxZ: 28 };

/** Drifting atmospheric motes plus a pooled particle burst for pickups. */
export class Particles {
  private motes: Mote[] = [];
  private motePositions: Float32Array;
  private motePoints: THREE.Points;

  private embers: Mote[] = [];
  private emberPositions: Float32Array;
  private emberPoints: THREE.Points;

  private burstPool: BurstParticle[] = [];
  private burstPositions: Float32Array;
  private burstColors: Float32Array;
  private burstPoints: THREE.Points;
  private burstCursor = 0;

  constructor(scene: THREE.Scene) {
    const rng = createRng(777);
    const glow = getGlowTexture();

    // --- Small cyan motes ------------------------------------------------
    const moteCount = 620;
    this.motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const m: Mote = {
        x: randRange(rng, MOTE_BOUNDS.minX, MOTE_BOUNDS.maxX),
        y: randRange(rng, MOTE_BOUNDS.minY, MOTE_BOUNDS.maxY),
        z: randRange(rng, MOTE_BOUNDS.minZ, MOTE_BOUNDS.maxZ),
        vy: randRange(rng, 0.12, 0.5),
        phase: rng() * Math.PI * 2,
        drift: randRange(rng, 0.15, 0.5),
      };
      this.motes.push(m);
      this.writeMote(this.motePositions, i, m);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      size: 0.12,
      map: glow,
      color: new THREE.Color(0.55, 1.35, 1.6),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });
    this.motePoints = new THREE.Points(moteGeo, moteMat);
    this.motePoints.frustumCulled = false;
    scene.add(this.motePoints);

    // --- Larger warm embers ---------------------------------------------
    const emberCount = 130;
    this.emberPositions = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const m: Mote = {
        x: randRange(rng, MOTE_BOUNDS.minX, MOTE_BOUNDS.maxX),
        y: randRange(rng, MOTE_BOUNDS.minY, MOTE_BOUNDS.maxY),
        z: randRange(rng, MOTE_BOUNDS.minZ, MOTE_BOUNDS.maxZ),
        vy: randRange(rng, 0.08, 0.3),
        phase: rng() * Math.PI * 2,
        drift: randRange(rng, 0.3, 0.8),
      };
      this.embers.push(m);
      this.writeMote(this.emberPositions, i, m);
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPositions, 3));
    const emberMat = new THREE.PointsMaterial({
      size: 0.26,
      map: glow,
      color: new THREE.Color(1.9, 1.05, 0.5),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.emberPoints.frustumCulled = false;
    scene.add(this.emberPoints);

    // --- Burst pool ------------------------------------------------------
    const poolSize = 200;
    this.burstPositions = new Float32Array(poolSize * 3);
    this.burstColors = new Float32Array(poolSize * 3);
    for (let i = 0; i < poolSize; i++) {
      this.burstPositions[i * 3 + 1] = -9999;
      this.burstPool.push({ x: 0, y: -9999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, r: 0, g: 0, b: 0 });
    }
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    burstGeo.setAttribute('color', new THREE.BufferAttribute(this.burstColors, 3));
    const burstMat = new THREE.PointsMaterial({
      size: 0.22,
      map: glow,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });
    this.burstPoints = new THREE.Points(burstGeo, burstMat);
    this.burstPoints.frustumCulled = false;
    scene.add(this.burstPoints);
  }

  private writeMote(target: Float32Array, index: number, m: Mote): void {
    target[index * 3] = m.x;
    target[index * 3 + 1] = m.y;
    target[index * 3 + 2] = m.z;
  }

  /** Spawns a radial burst of glowing particles. */
  burst(position: THREE.Vector3, color: THREE.Color, count = 28, speed = 3.2): void {
    for (let i = 0; i < count; i++) {
      const p = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % this.burstPool.length;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.35 + Math.random() * 0.85);
      p.x = position.x;
      p.y = position.y;
      p.z = position.z;
      p.vx = Math.sin(phi) * Math.cos(theta) * s;
      p.vy = Math.cos(phi) * s + 0.8;
      p.vz = Math.sin(phi) * Math.sin(theta) * s;
      p.maxLife = 0.7 + Math.random() * 0.7;
      p.life = p.maxLife;
      p.r = color.r;
      p.g = color.g;
      p.b = color.b;
    }
  }

  update(dt: number, time: number): void {
    const { minY, maxY } = MOTE_BOUNDS;
    const height = maxY - minY;

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.y += m.vy * dt;
      if (m.y > maxY) m.y -= height;
      const x = m.x + Math.sin(time * 0.25 + m.phase) * m.drift;
      const z = m.z + Math.cos(time * 0.21 + m.phase * 1.3) * m.drift;
      this.motePositions[i * 3] = x;
      this.motePositions[i * 3 + 1] = m.y;
      this.motePositions[i * 3 + 2] = z;
    }
    this.motePoints.geometry.attributes.position.needsUpdate = true;

    for (let i = 0; i < this.embers.length; i++) {
      const m = this.embers[i];
      m.y += m.vy * dt;
      if (m.y > maxY) m.y -= height;
      const x = m.x + Math.sin(time * 0.18 + m.phase) * m.drift;
      const z = m.z + Math.cos(time * 0.16 + m.phase * 1.7) * m.drift;
      this.emberPositions[i * 3] = x;
      this.emberPositions[i * 3 + 1] = m.y;
      this.emberPositions[i * 3 + 2] = z;
    }
    this.emberPoints.geometry.attributes.position.needsUpdate = true;

    let anyBurst = false;
    for (let i = 0; i < this.burstPool.length; i++) {
      const p = this.burstPool[i];
      if (p.life <= 0) continue;
      anyBurst = true;
      p.life -= dt;
      if (p.life <= 0) {
        this.burstPositions[i * 3 + 1] = -9999;
        this.burstColors[i * 3] = 0;
        this.burstColors[i * 3 + 1] = 0;
        this.burstColors[i * 3 + 2] = 0;
        continue;
      }
      p.vy -= 3.2 * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vz *= 1 - 1.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const k = p.life / p.maxLife;
      this.burstPositions[i * 3] = p.x;
      this.burstPositions[i * 3 + 1] = p.y;
      this.burstPositions[i * 3 + 2] = p.z;
      this.burstColors[i * 3] = p.r * k;
      this.burstColors[i * 3 + 1] = p.g * k;
      this.burstColors[i * 3 + 2] = p.b * k;
    }
    if (anyBurst) {
      this.burstPoints.geometry.attributes.position.needsUpdate = true;
      this.burstPoints.geometry.attributes.color.needsUpdate = true;
    }
  }
}
