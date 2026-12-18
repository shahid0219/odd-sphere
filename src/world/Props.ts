import * as THREE from 'three';
import type { Exclusion, IslandDef } from '../game/config';
import type { AudioEngine } from '../core/Audio';
import { createRng, hashString, randRange } from '../utils/rng';
import { TAU, damp } from '../utils/math';

interface Crystal {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  baseIntensity: number;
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
 * Decorative + ambient-interactive world dressing: glowing flora, resonance
 * crystals, floating debris and the shared point lights.
 */
export class Props {
  private crystals: Crystal[] = [];
  private debris: Debris[] = [];
  private debrisMesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();

  constructor(
    scene: THREE.Scene,
    islands: IslandDef[],
    exclusions: Exclusion[],
    private audio: AudioEngine,
    shadows: boolean,
  ) {
    const rng = createRng(424242);

    // ---------------------------------------------------------- Flora ----
    const stemGeo = new THREE.CylinderGeometry(0.035, 0.06, 1, 5);
    stemGeo.translate(0, 0.5, 0);
    const capGeo = new THREE.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2b2a4f, roughness: 0.9, emissive: 0x0a1a22, emissiveIntensity: 0.5 });
    const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#3fd9ff').multiplyScalar(2.0) });
    const amberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45e').multiplyScalar(2.0) });

    interface Shroom {
      x: number; y: number; z: number; h: number; r: number; amber: boolean;
    }
    const shrooms: Shroom[] = [];

    for (const isle of islands) {
      const clusters = Math.max(2, Math.round(isle.radius * 0.55));
      for (let c = 0; c < clusters; c++) {
        let cx = 0;
        let cz = 0;
        let ok = false;
        for (let attempt = 0; attempt < 12 && !ok; attempt++) {
          const a = rng() * TAU;
          const rr = Math.sqrt(rng()) * isle.radius * 0.82;
          cx = isle.x + Math.cos(a) * rr;
          cz = isle.z + Math.sin(a) * rr;
          ok = !isExcluded(cx, cz, exclusions, 0.4);
        }
        if (!ok) continue;
        const count = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < count; i++) {
          const a = rng() * TAU;
          const rr = randRange(rng, 0.1, 0.55);
          const x = cx + Math.cos(a) * rr;
          const z = cz + Math.sin(a) * rr;
          // Keep inside the island's walkable disc.
          if (Math.hypot(x - isle.x, z - isle.z) > isle.radius * 0.9) continue;
          shrooms.push({
            x,
            y: isle.y,
            z,
            h: randRange(rng, 0.3, 0.95),
            r: randRange(rng, 0.11, 0.24),
            amber: rng() < 0.3,
          });
        }
      }
    }

    const cyanShrooms = shrooms.filter((s) => !s.amber);
    const amberShrooms = shrooms.filter((s) => s.amber);
    const stems = new THREE.InstancedMesh(stemGeo, stemMat, Math.max(1, shrooms.length));
    const cyanCaps = new THREE.InstancedMesh(capGeo, cyanMat, Math.max(1, cyanShrooms.length));
    const amberCaps = new THREE.InstancedMesh(capGeo, amberMat, Math.max(1, amberShrooms.length));
    stems.frustumCulled = false;
    cyanCaps.frustumCulled = false;
    amberCaps.frustumCulled = false;

    const place = (mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number): void => {
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(sx, sy, sz);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(index, this.dummy.matrix);
    };

    shrooms.forEach((s, i) => place(stems, i, s.x, s.y, s.z, 1, s.h, 1));
    cyanShrooms.forEach((s, i) => place(cyanCaps, i, s.x, s.y + s.h, s.z, s.r, s.r * 0.72, s.r));
    amberShrooms.forEach((s, i) => place(amberCaps, i, s.x, s.y + s.h, s.z, s.r, s.r * 0.72, s.r));
    stems.count = shrooms.length;
    cyanCaps.count = cyanShrooms.length;
    amberCaps.count = amberShrooms.length;
    stems.instanceMatrix.needsUpdate = true;
    cyanCaps.instanceMatrix.needsUpdate = true;
    amberCaps.instanceMatrix.needsUpdate = true;
    scene.add(stems, cyanCaps, amberCaps);

    // ------------------------------------------------------- Crystals ----
    const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
    const crystalColors = ['#3fe6ff', '#ffb45e', '#a98bff'];
    islands.forEach((isle, isleIndex) => {
      const clusters = isle.radius > 5 ? 2 : 1;
      for (let c = 0; c < clusters; c++) {
        let cx = 0;
        let cz = 0;
        let ok = false;
        for (let attempt = 0; attempt < 14 && !ok; attempt++) {
          const a = rng() * TAU;
          const rr = randRange(rng, 0.25, 0.68) * isle.radius;
          cx = isle.x + Math.cos(a) * rr;
          cz = isle.z + Math.sin(a) * rr;
          ok = !isExcluded(cx, cz, exclusions, 1.0);
        }
        if (!ok) continue;
        const color = crystalColors[(isleIndex + c) % crystalColors.length];
        const shards = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < shards; i++) {
          const a = rng() * TAU;
          const rr = i === 0 ? 0 : randRange(rng, 0.35, 0.7);
          const sx = randRange(rng, 0.65, 1.05);
          const sy = randRange(rng, 2.0, 3.4);
          const sz = randRange(rng, 0.65, 1.05);
          const material = new THREE.MeshStandardMaterial({
            color: 0x0f2433,
            emissive: new THREE.Color(color),
            emissiveIntensity: 0.85,
            roughness: 0.18,
            metalness: 0.25,
            flatShading: true,
          });
          const mesh = new THREE.Mesh(crystalGeo, material);
          mesh.scale.set(sx, sy, sz);
          mesh.position.set(cx + Math.cos(a) * rr, isle.y + 0.32 * sy * 0.82, cz + Math.sin(a) * rr);
          mesh.rotation.set(randRange(rng, -0.22, 0.22), rng() * TAU, randRange(rng, -0.22, 0.22));
          mesh.castShadow = shadows;
          scene.add(mesh);
          this.crystals.push({
            mesh,
            material,
            baseIntensity: 0.85,
            phase: rng() * TAU,
            proximity: 0,
            cooldown: rng() * 3,
          });
        }
      }
    });

    // --------------------------------------------------------- Debris ----
    const debrisCount = 72;
    const debrisGeo = new THREE.IcosahedronGeometry(1, 0);
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x2b2554, roughness: 0.95, flatShading: true });
    this.debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
    this.debrisMesh.frustumCulled = false;
    for (let i = 0; i < debrisCount; i++) {
      const isle = islands[Math.floor(rng() * islands.length)];
      this.debris.push({
        cx: isle.x,
        cy: isle.y - isle.depth * 0.55,
        cz: isle.z,
        radius: isle.radius * randRange(rng, 1.12, 1.95),
        angle: rng() * TAU,
        speed: randRange(rng, 0.025, 0.085) * (rng() < 0.5 ? 1 : -1),
        y: randRange(rng, -isle.depth * 0.35, 1.4),
        bobAmp: randRange(rng, 0.25, 0.8),
        bobSpeed: randRange(rng, 0.3, 0.8),
        phase: rng() * TAU,
        scale: randRange(rng, 0.12, 0.55),
        rotSpeed: randRange(rng, -0.4, 0.4),
      });
    }
    scene.add(this.debrisMesh);

    // --------------------------------------------------------- Lights ----
    const hemi = new THREE.HemisphereLight(0x8f9bff, 0x241a48, 1.35);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffd7b0, 2.0);
    key.position.set(-22, 34, 18);
    key.target.position.set(2, 4, -8);
    scene.add(key.target);
    if (shadows) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -34;
      key.shadow.camera.right = 34;
      key.shadow.camera.top = 34;
      key.shadow.camera.bottom = -34;
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 110;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.04;
    }
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x5fd6ff, 0.85);
    fill.position.set(26, 10, -30);
    fill.target.position.set(0, 4, 0);
    scene.add(fill.target, fill);
  }

  update(dt: number, time: number, playerPos: THREE.Vector3): void {

    // Resonance crystals pulse and chime when the wanderer passes.
    for (const c of this.crystals) {
      c.cooldown -= dt;
      const dx = c.mesh.position.x - playerPos.x;
      const dy = c.mesh.position.y - playerPos.y;
      const dz = c.mesh.position.z - playerPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const target = dist < 5.5 ? 1 : 0;
      c.proximity = damp(c.proximity, target, 3, dt);
      if (dist < 4.2 && c.cooldown <= 0) {
        c.cooldown = 5.5;
        this.audio.resonance();
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 + c.phase);
      c.material.emissiveIntensity = c.baseIntensity + pulse * 0.35 + c.proximity * 2.0;
      const s = 1 + c.proximity * 0.04 * (0.5 + pulse);
      c.mesh.scale.x = c.mesh.scale.x; // keep base scale; pulse via emissive only
      void s;
    }

    // Floating debris drifts around each island.
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      const a = d.angle + time * d.speed;
      this.dummy.position.set(
        d.cx + Math.cos(a) * d.radius,
        d.cy + d.y + Math.sin(time * d.bobSpeed + d.phase) * d.bobAmp,
        d.cz + Math.sin(a) * d.radius,
      );
      this.dummy.rotation.set(time * d.rotSpeed + d.phase, time * d.rotSpeed * 0.7, d.phase);
      this.dummy.scale.setScalar(d.scale);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }
}

/** Deterministic seed helper for other world builders. */
export function seedFor(text: string): number {
  return hashString(text);
}
