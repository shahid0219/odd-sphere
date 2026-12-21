import * as THREE from 'three';
import type { Exclusion, IslandDef } from '../game/config';
import type { AudioEngine } from '../core/Audio';
import type { Physics } from '../physics/Physics';
import { createRng, randRange } from '../utils/rng';
import { TAU, damp } from '../utils/math';
import { createGlowSprite } from '../utils/textures';

interface ChimeCluster {
  x: number;
  y: number;
  z: number;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  phase: number;
  proximity: number;
  cooldown: number;
}

interface Debris {
  cx: number;
  cy: number;
  cz: number;
  radius: number;
  angle: number;
  speed: number;
  y: number;
  bobAmp: number;
  bobSpeed: number;
  phase: number;
  scale: number;
  rotSpeed: number;
}

interface ScatterStyle {
  grassCount: number;
  grassPalette: string[];
  grassMin: number;
  grassMax: number;
}

/** Each island has its own quiet planting style instead of one repeated mix. */
const SCATTER: Record<string, ScatterStyle> = {
  threshold: { grassCount: 64, grassPalette: ['#3f7f6a', '#4a9078', '#2f6b5f'], grassMin: 0.55, grassMax: 1.0 },
  shard: { grassCount: 14, grassPalette: ['#54497f', '#463d70'], grassMin: 0.45, grassMax: 0.8 },
  watcher: { grassCount: 14, grassPalette: ['#346b60', '#3f7f70'], grassMin: 0.45, grassMax: 0.8 },
  ember: { grassCount: 12, grassPalette: ['#8a4a30', '#9c5733', '#5c3a33'], grassMin: 0.4, grassMax: 0.75 },
  garden: { grassCount: 110, grassPalette: ['#2f8a6a', '#3fa080', '#5bb894', '#2a7666'], grassMin: 0.6, grassMax: 1.2 },
  veil: { grassCount: 24, grassPalette: ['#5c6fa8', '#7a86c0', '#4a5a8c'], grassMin: 0.45, grassMax: 0.9 },
};

/** Hand-placed trees (local island coordinates): kind, x, z, scale, leaf colour. */
const TREES: Array<{ island: string; kind: 'round' | 'snag'; x: number; z: number; s: number; leaf: string }> = [
  { island: 'threshold', kind: 'round', x: -8.0, z: -2.8, s: 1.05, leaf: '#3d6a58' },
  { island: 'threshold', kind: 'round', x: -1.0, z: -8.15, s: 0.9, leaf: '#35604f' },
  { island: 'garden', kind: 'round', x: -2.6, z: -1.2, s: 0.85, leaf: '#3f8a6a' },
  { island: 'garden', kind: 'round', x: -0.6, z: -3.4, s: 0.8, leaf: '#367d61' },
  { island: 'garden', kind: 'round', x: 2.4, z: -4.4, s: 0.9, leaf: '#3f8a6a' },
  { island: 'garden', kind: 'round', x: 3.4, z: 0.4, s: 0.75, leaf: '#4a9474' },
  { island: 'garden', kind: 'round', x: -3.2, z: 5.2, s: 0.8, leaf: '#367d61' },
  { island: 'ember', kind: 'snag', x: 2.9, z: -2.9, s: 0.95, leaf: '#2b2026' },
  { island: 'ember', kind: 'snag', x: -0.4, z: 3.9, s: 0.78, leaf: '#2b2026' },
];

/** Hand-placed mushroom spots (local coordinates). */
const MUSHROOMS: Array<{ island: string; x: number; z: number; amber: boolean; h: number; r: number }> = [
  { island: 'threshold', x: -6.75, z: 1.25, amber: true, h: 0.46, r: 0.16 },
  { island: 'threshold', x: -6.5, z: 1.58, amber: false, h: 0.3, r: 0.12 },
  { island: 'threshold', x: -7.0, z: 0.85, amber: true, h: 0.28, r: 0.11 },
  { island: 'threshold', x: -6.28, z: 1.62, amber: false, h: 0.36, r: 0.13 },
  { island: 'garden', x: -4.6, z: -1.8, amber: false, h: 0.52, r: 0.18 },
  { island: 'garden', x: -4.25, z: -1.55, amber: true, h: 0.34, r: 0.13 },
  { island: 'garden', x: -4.85, z: -1.45, amber: false, h: 0.26, r: 0.11 },
  { island: 'garden', x: -4.35, z: -2.1, amber: true, h: 0.44, r: 0.15 },
  { island: 'garden', x: 0.8, z: -1.2, amber: false, h: 0.36, r: 0.13 },
  { island: 'garden', x: 1.15, z: -1.45, amber: false, h: 0.24, r: 0.1 },
];

/** A few resonance crystal clusters, placed by hand (world coordinates). */
const CRYSTALS: Array<{ x: number; y: number; z: number; color: string; shards: number; chime: boolean }> = [
  { x: -6.55, y: 0, z: -0.35, color: '#a98bff', shards: 3, chime: false },
  { x: -17.6, y: 0.7, z: 3.4, color: '#a98bff', shards: 3, chime: true },
  { x: -3.7, y: 2.4, z: -23.4, color: '#6fe0e6', shards: 3, chime: true },
  { x: 11.6, y: 1.2, z: -3.4, color: '#ffb45e', shards: 3, chime: true },
  { x: 2.1, y: 10.2, z: -27.4, color: '#8fb6f0', shards: 2, chime: true },
  { x: -7.15, y: 6.2, z: 3.6, color: '#a98bff', shards: 2, chime: false },
];

/** Debris drifting near each island: [island, angle, radius factor, y, scale]. */
const DRIFT: Array<[string, number, number, number, number]> = [
  ['threshold', 0.4, 1.16, -1.2, 0.3],
  ['threshold', 2.3, 1.22, 0.8, 0.2],
  ['threshold', 4.0, 1.3, -2.4, 0.36],
  ['threshold', 5.4, 1.18, -0.6, 0.16],
  ['shard', 0.9, 1.35, 1.1, 0.26],
  ['shard', 2.9, 1.5, -1.6, 0.34],
  ['shard', 4.6, 1.28, 0.4, 0.18],
  ['watcher', 1.4, 1.45, -1.4, 0.24],
  ['watcher', 4.2, 1.6, 0.6, 0.2],
  ['ember', 0.8, 1.3, -1.0, 0.3],
  ['ember', 3.3, 1.5, 0.7, 0.22],
  ['ember', 5.1, 1.2, -1.9, 0.16],
  ['garden', 0.6, 1.18, -1.4, 0.34],
  ['garden', 2.6, 1.26, 0.9, 0.24],
  ['garden', 4.5, 1.34, -2.0, 0.4],
  ['garden', 5.6, 1.32, 0.3, 0.18],
  ['veil', 1.9, 1.5, -1.2, 0.24],
  ['veil', 4.9, 1.62, 0.5, 0.2],
];

function isExcluded(x: number, z: number, exclusions: Exclusion[], pad = 0): boolean {
  for (const e of exclusions) {
    const dx = x - e.x;
    const dz = z - e.z;
    const r = e.r + pad;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

/**
 * World dressing built with shared materials and instancing. Everything is
 * placed on purpose: moss and wind-bent trees where the vale held, ash and
 * snags on the forge, orchard trees and glow-caps in the garden, pale grass
 * on the Veil. No random scatter and no duplicated light rigs.
 */
export class Props {
  private clusters: ChimeCluster[] = [];
  private debris: Debris[] = [];
  private debrisMesh: THREE.InstancedMesh;
  private tufts?: THREE.InstancedMesh;
  private tuftData: Array<{ x: number; y: number; z: number; s: number; sy: number; rot: number; c: THREE.Color; phase: number }> = [];
  private water?: THREE.Mesh;
  private waterMat?: THREE.ShaderMaterial;
  private waterfallMat?: THREE.ShaderMaterial;
  private dummy = new THREE.Object3D();

  constructor(
    scene: THREE.Scene,
    islands: IslandDef[],
    exclusions: Exclusion[],
    private audio: AudioEngine,
    physics: Physics,
  ) {
    const rng = createRng(424242);

    // ------------------------------------------------------------- Grass ---
    const tuftGeo = new THREE.ConeGeometry(0.055, 0.5, 4, 1);
    tuftGeo.translate(0, 0.25, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true });
    for (const isle of islands) {
      const style = SCATTER[isle.id];
      if (!style) continue;
      const palette = style.grassPalette.map((c) => new THREE.Color(c));
      const count = Math.round(style.grassCount * (isle.radius / 9));
      let placed = 0;
      let attempts = 0;
      while (placed < count && attempts < count * 6) {
        attempts++;
        const a = rng() * TAU;
        const rr = Math.sqrt(rng()) * isle.radius * 0.9;
        const x = isle.x + Math.cos(a) * rr;
        const z = isle.z + Math.sin(a) * rr;
        if (isExcluded(x, z, exclusions, 0.25)) continue;
        // Keep the immediate path around the link points readable.
        this.tuftData.push({
          x,
          y: isle.y,
          z,
          s: randRange(rng, 0.7, 1.2),
          sy: randRange(rng, style.grassMin, style.grassMax),
          rot: rng() * TAU,
          c: palette[Math.floor(rng() * palette.length)],
          phase: rng() * Math.PI * 2,
        });
        placed++;
      }
    }
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, Math.max(1, this.tuftData.length));
    tufts.frustumCulled = true;
    this.tuftData.forEach((t, i) => {
      this.dummy.position.set(t.x, t.y, t.z);
      this.dummy.rotation.set(0, t.rot, 0);
      this.dummy.scale.set(t.s, t.sy, t.s);
      this.dummy.updateMatrix();
      tufts.setMatrixAt(i, this.dummy.matrix);
      tufts.setColorAt(i, t.c);
    });
    tufts.count = this.tuftData.length;
    tufts.instanceMatrix.needsUpdate = true;
    tufts.computeBoundingSphere();
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    this.tufts = tufts;
    scene.add(tufts);

    // ------------------------------------------------------------- Trees ---
    const byId = (id: string): IslandDef | undefined => islands.find((i) => i.id === id);
    const trunkGeo = new THREE.CylinderGeometry(0.1, 0.19, 1.4, 6);
    trunkGeo.translate(0, 0.7, 0);
    const canopyGeo = new THREE.IcosahedronGeometry(1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
    const canopyMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    const roundTrees = TREES.filter((t) => t.kind === 'round');
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, TREES.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, roundTrees.length * 2);
    trunks.frustumCulled = true;
    canopies.frustumCulled = true;
    const tmpColor = new THREE.Color();
    let trunkIndex = 0;
    let canopyIndex = 0;
    const canopyList: Array<{ x: number; y: number; z: number; s: number; rot: number; color: THREE.Color }> = [];
    for (const t of TREES) {
      const isle = byId(t.island);
      if (!isle) continue;
      const wx = isle.x + t.x;
      const wz = isle.z + t.z;
      this.dummy.position.set(wx, isle.y, wz);
      if (t.kind === 'snag') {
        this.dummy.rotation.set(0, trunkIndex * 1.3, 0.14);
        this.dummy.scale.set(1.1 * t.s, 1.25 * t.s, 1.1 * t.s);
        tmpColor.set('#2a2026');
      } else {
        this.dummy.rotation.set(0.09 * Math.sin(trunkIndex * 2.1), trunkIndex * 1.7, 0.1 * Math.cos(trunkIndex * 1.3));
        this.dummy.scale.set(t.s, t.s * 1.15, t.s);
        tmpColor.set('#35282a');
      }
      this.dummy.updateMatrix();
      trunks.setMatrixAt(trunkIndex, this.dummy.matrix);
      trunks.setColorAt(trunkIndex, tmpColor);
      trunkIndex++;
      physics.addFixedCylinder(wx, isle.y + 0.8, wz, 0.8, 0.2 * t.s);
      if (t.kind === 'round') {
        const leaf = new THREE.Color(t.leaf);
        canopyList.push({ x: wx, y: isle.y + 1.95 * t.s, z: wz, s: 1.05 * t.s, rot: trunkIndex * 0.9, color: leaf });
        canopyList.push({
          x: wx + Math.cos(trunkIndex * 1.9) * 0.55 * t.s,
          y: isle.y + 1.55 * t.s,
          z: wz + Math.sin(trunkIndex * 1.9) * 0.55 * t.s,
          s: 0.68 * t.s,
          rot: trunkIndex * 1.4,
          color: leaf.clone().multiplyScalar(0.88),
        });
      }
    }
    trunks.count = trunkIndex;
    trunks.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    if (trunks.instanceColor) trunks.instanceColor.needsUpdate = true;
    for (const c of canopyList) {
      this.dummy.position.set(c.x, c.y, c.z);
      this.dummy.rotation.set(0.2, c.rot, 0.1);
      this.dummy.scale.set(c.s, c.s * 0.82, c.s);
      this.dummy.updateMatrix();
      canopies.setMatrixAt(canopyIndex, this.dummy.matrix);
      canopies.setColorAt(canopyIndex, c.color);
      canopyIndex++;
    }
    canopies.count = canopyIndex;
    canopies.instanceMatrix.needsUpdate = true;
    canopies.computeBoundingSphere();
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    scene.add(trunks, canopies);

    // --------------------------------------------------------- Mushrooms ---
    const stemGeo = new THREE.CylinderGeometry(0.035, 0.06, 1, 5);
    stemGeo.translate(0, 0.5, 0);
    const capGeo = new THREE.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2b2a4f, roughness: 0.9, flatShading: true });
    const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.85, 1.0).multiplyScalar(1.8) });
    const amberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.7, 0.37).multiplyScalar(1.8) });
    const shroomList: Array<{ x: number; y: number; z: number; h: number; r: number; amber: boolean }> = [];
    for (const m of MUSHROOMS) {
      const isle = byId(m.island);
      if (isle) shroomList.push({ x: isle.x + m.x, y: isle.y, z: isle.z + m.z, h: m.h, r: m.r, amber: m.amber });
    }
    const cyanShrooms = shroomList.filter((s) => !s.amber);
    const amberShrooms = shroomList.filter((s) => s.amber);
    const stems = new THREE.InstancedMesh(stemGeo, stemMat, Math.max(1, shroomList.length));
    const cyanCaps = new THREE.InstancedMesh(capGeo, cyanMat, Math.max(1, cyanShrooms.length));
    const amberCaps = new THREE.InstancedMesh(capGeo, amberMat, Math.max(1, amberShrooms.length));
    stems.frustumCulled = true;
    cyanCaps.frustumCulled = true;
    amberCaps.frustumCulled = true;
    const place = (mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number): void => {
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(index, this.dummy.matrix);
    };
    shroomList.forEach((s, i) => place(stems, i, s.x, s.y, s.z, 1, s.h, 1));
    cyanShrooms.forEach((s, i) => place(cyanCaps, i, s.x, s.y + s.h, s.z, s.r, s.r * 0.72, s.r));
    amberShrooms.forEach((s, i) => place(amberCaps, i, s.x, s.y + s.h, s.z, s.r, s.r * 0.72, s.r));
    stems.count = shroomList.length;
    cyanCaps.count = cyanShrooms.length;
    amberCaps.count = amberShrooms.length;
    stems.instanceMatrix.needsUpdate = true;
    stems.computeBoundingSphere();
    cyanCaps.computeBoundingSphere();
    amberCaps.computeBoundingSphere();
    cyanCaps.instanceMatrix.needsUpdate = true;
    amberCaps.instanceMatrix.needsUpdate = true;
    scene.add(stems, cyanCaps, amberCaps);

    // ---------------------------------------------------------- Crystals ---
    const crystalGeo = new THREE.OctahedronGeometry(0.28, 0);
    for (const c of CRYSTALS) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x0f1f2c,
        emissive: new THREE.Color(c.color),
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.25,
        flatShading: true,
      });
      for (let i = 0; i < c.shards; i++) {
        const a = i * 2.4 + c.x;
        const rr = i === 0 ? 0 : 0.36 + i * 0.1;
        const sx = i === 0 ? 1.3 : randRange(rng, 0.7, 1.05);
        const sy = i === 0 ? 3.2 : randRange(rng, 1.6, 2.6);
        const mesh = new THREE.Mesh(crystalGeo, mat);
        mesh.scale.set(sx, sy, sx);
        mesh.position.set(c.x + Math.cos(a) * rr, c.y + 0.32 * sy * 0.55, c.z + Math.sin(a) * rr);
        mesh.rotation.set(randRange(rng, -0.2, 0.2), rng() * TAU, randRange(rng, -0.2, 0.2));
        scene.add(mesh);
      }
      const halo = createGlowSprite(new THREE.Color(c.color), 2.0, 0.2);
      halo.position.set(c.x, c.y + 0.95, c.z);
      scene.add(halo);
      this.clusters.push({
        x: c.x,
        y: c.y + 0.95,
        z: c.z,
        halo,
        haloMat: halo.material as THREE.SpriteMaterial,
        phase: rng() * TAU,
        proximity: 0,
        cooldown: rng() * 3,
      });
    }

    // ------------------------------------------------------------ Debris ---
    const debrisCount = DRIFT.length;
    const debrisGeo = new THREE.IcosahedronGeometry(1, 0);
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x27224c, roughness: 0.96, flatShading: true });
    this.debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
    this.debrisMesh.frustumCulled = false;
    for (const [id, angle, radiusFactor, y, scale] of DRIFT) {
      const isle = byId(id);
      if (!isle) continue;
      this.debris.push({
        cx: isle.x,
        cy: isle.y - isle.depth * 0.6,
        cz: isle.z,
        radius: isle.radius * radiusFactor,
        angle,
        speed: randRange(rng, 0.015, 0.045) * (rng() < 0.5 ? 1 : -1),
        y,
        bobAmp: randRange(rng, 0.2, 0.55),
        bobSpeed: randRange(rng, 0.25, 0.6),
        phase: rng() * TAU,
        scale,
        rotSpeed: randRange(rng, -0.25, 0.25),
      });
    }
    scene.add(this.debrisMesh);

    // --- The sea of cloud and water far below -----------------------------
    const waterVert = /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.08 + uTime * 0.6) * 0.35 + sin(p.z * 0.11 - uTime * 0.45) * 0.25;
        p.y += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `;
    const waterFrag = /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vec3 deep = vec3(0.025, 0.06, 0.13);
        vec3 shallow = vec3(0.07, 0.2, 0.3);
        float f = 0.5 + 0.5 * sin(vUv.x * 12.0 + uTime * 0.4) * sin(vUv.y * 10.0 - uTime * 0.3);
        vec3 col = mix(deep, shallow, 0.32 + 0.2 * f + vWave * 0.12);
        col += vec3(0.5, 0.62, 0.8) * pow(max(0.0, 1.0 - abs(vWave) * 2.0), 4.0) * 0.18;
        gl_FragColor = vec4(col, 0.78);
      }
    `;
    this.waterMat = new THREE.ShaderMaterial({
      vertexShader: waterVert,
      fragmentShader: waterFrag,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const waterGeo = new THREE.PlaneGeometry(260, 260, 32, 32);
    waterGeo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(waterGeo, this.waterMat);
    this.water.position.set(0, -16, 0);
    scene.add(this.water);

    // --- One quiet waterfall off the Hanging Garden ------------------------
    const garden = byId('garden');
    if (garden) {
      const wfVert = /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `;
      const wfFrag = /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float drift = uTime * 0.55;
          float thread = 0.5 + 0.5 * sin(vUv.x * 42.0 + sin(vUv.y * 16.0 - drift * 2.0 + vUv.x * 5.0) * 1.6);
          float fine = 0.5 + 0.5 * sin(vUv.x * 96.0 - drift * 3.0 + vUv.y * 9.0);
          float fade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
          float a = fade * (0.22 + 0.32 * thread * thread + 0.14 * fine);
          gl_FragColor = vec4(vec3(0.52, 0.7, 0.9), a * 0.75);
        }
      `;
      this.waterfallMat = new THREE.ShaderMaterial({
        vertexShader: wfVert,
        fragmentShader: wfFrag,
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      });
      const dirA = 3.3;
      const dx = Math.cos(dirA);
      const dz = Math.sin(dirA);
      const h = garden.y + 15;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, h, 1, 8), this.waterfallMat);
      mesh.position.set(garden.x + dx * garden.radius * 0.84, garden.y - h / 2 + 0.08, garden.z + dz * garden.radius * 0.84);
      mesh.lookAt(garden.x + dx * 100, mesh.position.y, garden.z + dz * 100);
      scene.add(mesh);
    }
  }

  update(dt: number, time: number, playerPos: THREE.Vector3): void {
    if (this.waterMat) this.waterMat.uniforms.uTime.value = time;
    if (this.waterfallMat) this.waterfallMat.uniforms.uTime.value = time;

    // Wind sway on grass tufts.
    if (this.tufts) {
      const tufts = this.tufts;
      this.tuftData.forEach((t, i) => {
        this.dummy.position.set(t.x, t.y, t.z);
        this.dummy.rotation.set(Math.sin(time * 1.7 + t.phase) * 0.16, t.rot, Math.cos(time * 1.3 + t.phase) * 0.1);
        this.dummy.scale.set(t.s, t.sy, t.s);
        this.dummy.updateMatrix();
        tufts.setMatrixAt(i, this.dummy.matrix);
      });
      tufts.instanceMatrix.needsUpdate = true;
    }

    // Resonance crystals glow and chime as the wanderer passes.
    for (const c of this.clusters) {
      c.cooldown -= dt;
      const dist = Math.hypot(c.x - playerPos.x, c.y - playerPos.y, c.z - playerPos.z);
      const target = dist < 6 ? 1 : 0;
      c.proximity = damp(c.proximity, target, 3, dt);
      if (dist < 4.2 && c.cooldown <= 0) {
        c.cooldown = 7;
        this.audio.resonance();
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 + c.phase);
      c.haloMat.opacity = 0.12 + pulse * 0.05 + c.proximity * 0.26;
      c.halo.scale.setScalar(1.7 + pulse * 0.2 + c.proximity * 0.8);
    }

    // Debris drifts slowly around the islands.
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      const a = d.angle + time * d.speed;
      this.dummy.position.set(
        d.cx + Math.cos(a) * d.radius,
        d.cy + d.y + Math.sin(time * d.bobSpeed + d.phase) * d.bobAmp,
        d.cz + Math.sin(a) * d.radius,
      );
      this.dummy.rotation.set(time * d.rotSpeed + d.phase, time * d.rotSpeed * 0.7, d.phase);
      this.dummy.scale.set(d.scale, d.scale * 0.8, d.scale);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }
}
