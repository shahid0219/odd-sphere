import * as THREE from 'three';
import type { IslandDef } from '../game/config';
import { createGlowSprite } from '../utils/textures';
import { createRng, randRange } from '../utils/rng';
import { clamp, smoothstep } from '../utils/math';

export interface IslandVisual {
  def: IslandDef;
  group: THREE.Group;
  undersideRingMat: THREE.MeshBasicMaterial | null;
  undersideHaloMat: THREE.SpriteMaterial | null;
}

/** Cheap smooth pseudo-noise built from layered sines. Range roughly [-1, 1]. */
function wobble(x: number, y: number, z: number): number {
  return (
    Math.sin(x * 1.7 + y * 2.3 + z * 1.1) * 0.5 +
    Math.sin(x * 3.1 - y * 1.3 + z * 2.7) * 0.3 +
    Math.sin(x * 5.3 + y * 4.1 - z * 3.7) * 0.2
  );
}

const rockMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.96,
  metalness: 0.0,
});

const spikeGeometry = new THREE.ConeGeometry(1, 1, 6, 1);
const spikeMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1636, roughness: 0.96, flatShading: true });

function buildIslandMesh(def: IslandDef, seed: number): THREE.Mesh {
  const { radius, depth } = def;
  const geo = new THREE.CylinderGeometry(radius, radius * 0.52, depth, 48, 6, false);
  geo.translate(0, -depth / 2, 0);

  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);

  const topColor = new THREE.Color(def.top);
  const rimColor = new THREE.Color(def.rim);
  const deepColor = new THREE.Color('#1c1842');
  const bottomColor = new THREE.Color('#252052');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const ny = nrm.getY(i);

    if (ny > 0.5) {
      // Walkable top cap: nearly flat with a gentle organic ripple.
      const n = wobble(x * 0.55 + seed, 0.3, z * 0.55 - seed);
      pos.setY(i, y + n * 0.06);
      const edge = clamp(r / radius, 0, 1);
      tmp.copy(topColor).lerp(rimColor, edge * edge * 0.45);
      tmp.offsetHSL(0, 0, n * 0.025);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    } else if (y > -0.08) {
      // Top rim of the rock wall.
      const n = wobble(ang * 2.1 + seed, 1.7, seed * 0.3);
      const scale = 1 + n * 0.035;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
      pos.setY(i, y + n * 0.06);
      tmp.copy(rimColor).lerp(topColor, 0.35);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    } else {
      // Rock wall and underside.
      const t = clamp(-y / depth, 0, 1);
      const n = wobble(ang * 2.4 + seed, y * 0.55, seed * 0.7);
      const scale = 1 + n * 0.085 * (0.35 + t * 0.65);
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
      if (ny < -0.5) {
        // Underside cap: nearly flat so inverted walking looks clean.
        pos.setY(i, y + n * 0.1);
        tmp.copy(bottomColor).lerp(rimColor, 0.18 + n * 0.04);
      } else {
        pos.setY(i, y + n * 0.12);
        tmp.copy(rimColor).lerp(deepColor, smoothstep(0.05, 0.8, t));
        tmp.offsetHSL(0, 0, n * 0.02);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, rockMaterial);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/**
 * Hand-placed Threshold set pieces: a grand entrance archway, a ruined
 * courtyard wall, a central obelisk monument and a hidden side alcove.
 * These give the starting island a clear focal point and exploration routes.
 */
function buildThresholdFeatures(group: THREE.Group): void {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7a7886, roughness: 0.88, metalness: 0.06, flatShading: true });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x3a3858, roughness: 0.95, metalness: 0.04, flatShading: true });
  const warmStone = new THREE.MeshStandardMaterial({ color: 0x8a6f5a, roughness: 0.9, metalness: 0.03, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.6, 1.9), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const accentMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.75, 0.4), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

  // --- Grand entrance archway (south, where the player spawns) ---
  const pillarGeo = new THREE.CylinderGeometry(0.5, 0.72, 4.6, 8, 1, false);
  for (const side of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.35, 8), stoneMat);
    base.position.set(side * 1.6, 0.175, 4.6);
    base.castShadow = true; base.receiveShadow = true;
    group.add(base);
    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.position.set(side * 1.6, 2.3, 4.6);
    pillar.castShadow = true; pillar.receiveShadow = true;
    group.add(pillar);
    const groove = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 16), darkStone);
    groove.position.set(side * 1.6, 1.1, 4.6);
    groove.rotation.x = Math.PI / 2;
    group.add(groove);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.75, 1.05), stoneMat);
  lintel.position.set(0, 4.95, 4.6);
  lintel.rotation.z = 0.04;
  lintel.castShadow = true; lintel.receiveShadow = true;
  group.add(lintel);
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glowMat);
  keystone.position.set(0, 5.0, 5.15);
  group.add(keystone);
  // rubble at the feet
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.4 + Math.random() * 0.5, 0.25 + Math.random() * 0.2, 0.35 + Math.random() * 0.3), darkStone);
    r.position.set((Math.random() - 0.5) * 3.6, 0.12, 4.6 + (Math.random() - 0.5) * 1.2);
    r.rotation.y = Math.random() * Math.PI;
    r.castShadow = true;
    group.add(r);
  }

  // --- Ruined courtyard walls (broken stacked blocks) ---
  const wallSegments = [
    { x: -5.2, z: -1.4, rot: 0.35 },
    { x: 4.9, z: -2.0, rot: -0.4 },
    { x: -2.0, z: -6.2, rot: 1.1 },
    { x: 3.2, z: -6.0, rot: -0.9 },
  ];
  for (const w of wallSegments) {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.35), darkStone);
    b1.position.set(w.x, 0.45, w.z);
    b1.rotation.y = w.rot;
    b1.castShadow = true; b1.receiveShadow = true;
    group.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 0.35), darkStone);
    b2.position.set(w.x + Math.sin(w.rot) * 1.1, 1.25, w.z + Math.cos(w.rot) * 1.1);
    b2.rotation.y = w.rot + 0.25;
    b2.rotation.z = 0.15;
    b2.castShadow = true;
    group.add(b2);
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.3), darkStone);
      c.position.set(w.x + (Math.random() - 0.5) * 2.2, 1.75 + Math.random() * 0.2, w.z + (Math.random() - 0.5) * 0.8);
      c.rotation.y = w.rot + Math.random();
      c.castShadow = true;
      group.add(c);
    }
  }

  // --- Central obelisk monument (focal point) ---
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.55, 8), stoneMat);
  base.position.set(0, 0.275, -1.2);
  base.castShadow = true; base.receiveShadow = true;
  group.add(base);
  const plat = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 6, 32), darkStone);
  plat.rotation.x = Math.PI / 2;
  plat.position.set(0, 0.56, -1.2);
  group.add(plat);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 5.4, 6), stoneMat);
  shaft.position.set(0, 3.0, -1.2);
  shaft.castShadow = true;
  group.add(shaft);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Mesh(new THREE.TorusGeometry(0.46 - i * 0.03, 0.04, 6, 16), darkStone);
    g.rotation.x = Math.PI / 2;
    g.position.set(0, 1.2 + i * 1.5, -1.2);
    group.add(g);
  }
  const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glowMat);
  cap.position.set(0, 5.85, -1.2);
  group.add(cap);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.3, 1.7), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.04, 6, 48), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.6, -1.2);
  group.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.4, 6), stoneMat);
    p.position.set(Math.cos(a) * 1.05, 0.7, -1.2 + Math.sin(a) * 1.05);
    p.castShadow = true;
    group.add(p);
  }

  // --- Hidden side alcove (west, behind a wall) ---
  const alcoveWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6, 3.4), darkStone);
  alcoveWall.position.set(-7.2, 1.3, 0.6);
  alcoveWall.castShadow = true; alcoveWall.receiveShadow = true;
  group.add(alcoveWall);
  const archL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), darkStone);
  archL.position.set(-6.4, 1.2, -0.9);
  group.add(archL);
  const archR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), darkStone);
  archR.position.set(-6.4, 1.2, 2.1);
  group.add(archR);
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 3.3), darkStone);
  archTop.position.set(-6.4, 2.4, 0.6);
  group.add(archTop);
  const alcoveFloor = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshStandardMaterial({ color: 0x2a4a3a, roughness: 0.9, flatShading: true }));
  alcoveFloor.rotation.x = -Math.PI / 2;
  alcoveFloor.position.set(-6.0, 0.04, 0.6);
  alcoveFloor.receiveShadow = true;
  group.add(alcoveFloor);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.75, 8), stoneMat);
  pedestal.position.set(-6.0, 0.375, 0.6);
  pedestal.castShadow = true;
  group.add(pedestal);
  const pedestalGlow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glowMat);
  pedestalGlow.position.set(-6.0, 1.0, 0.6);
  group.add(pedestalGlow);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accentMat);
  crystal.position.set(-5.4, 0.8, 1.2);
  group.add(crystal);

  // --- Local accent lights ---
  const monumentLight = new THREE.PointLight(0x6ef3ff, 12, 13, 2);
  monumentLight.position.set(0, 4.2, -1.2);
  group.add(monumentLight);
  const alcoveLight = new THREE.PointLight(0xb08cff, 7, 8, 2);
  alcoveLight.position.set(-6.0, 1.6, 0.6);
  group.add(alcoveLight);

  // --- Stepping stones path from archway to monument ---
  const stoneGeo = new THREE.CylinderGeometry(0.5, 0.58, 0.24, 7);
  const stoneMat2 = new THREE.MeshStandardMaterial({ color: 0x6a6878, roughness: 0.9, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(stoneGeo, stoneMat2);
    const t = i / 5;
    const x = THREE.MathUtils.lerp(0, -0.8, t) + (Math.random() - 0.5) * 0.25;
    const z = THREE.MathUtils.lerp(3.4, -0.6, t) + (Math.random() - 0.5) * 0.25;
    s.position.set(x, 0.12, z);
    s.rotation.y = t * 0.9 + Math.random() * 0.4;
    s.scale.set(0.9 + Math.random() * 0.25, 1, 0.9 + Math.random() * 0.25);
    s.castShadow = true; s.receiveShadow = true;
    group.add(s);
  }

  // a few boulders around archway and monument
  const boulderMat = warmStone;
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + Math.random() * 0.35, 0), boulderMat);
    const a = Math.random() * Math.PI * 2;
    const r = 2.5 + Math.random() * 4;
    b.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r);
    b.rotation.set(Math.random(), Math.random(), Math.random());
    b.castShadow = true;
    group.add(b);
  }
}

/**
 * Builds all island meshes: rock body, glowing rim, hanging spikes, and a
 * pulsing glow ring under islands with a hidden underside mote.
 */
export function buildIslands(scene: THREE.Scene, defs: IslandDef[]): IslandVisual[] {
  const result: IslandVisual[] = [];
  const rng = createRng(90210);

  defs.forEach((def, index) => {
    const group = new THREE.Group();
    group.name = `island:${def.id}`;
    group.position.set(def.x, def.y, def.z);

    const mesh = buildIslandMesh(def, index * 3.17 + 1.3);
    group.add(mesh);

    // Glowing rim around the walkable edge.
    const rimColor = new THREE.Color(def.top).lerp(new THREE.Color('#9af4ff'), 0.62).multiplyScalar(1.9);
    const rimMat = new THREE.MeshBasicMaterial({
      color: rimColor,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.985, 0.026, 6, 72), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.04;
    group.add(rim);

    // Hanging rock spikes for a stronger silhouette. Islands with a walkable
    // underside stay clean so nothing pokes through the player.
    const spikeCount = def.underside ? 0 : Math.round(randRange(rng, 4, 7));
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2 + rng() * 0.8;
      const rr = def.radius * randRange(rng, 0.18, 0.52);
      const h = randRange(rng, 1.3, 2.9) * (def.depth / 3.2);
      const w = randRange(rng, 0.35, 0.75);
      const spike = new THREE.Mesh(spikeGeometry, spikeMaterial);
      spike.scale.set(w, h, w);
      spike.rotation.x = Math.PI;
      spike.position.set(Math.cos(a) * rr, -def.depth - h * 0.32, Math.sin(a) * rr);
      group.add(spike);
    }

    // Underside glow: tells the wanderer that something waits below.
    let undersideRingMat: THREE.MeshBasicMaterial | null = null;
    let undersideHaloMat: THREE.SpriteMaterial | null = null;
    if (def.underside) {
      const glow = new THREE.Color('#6ef3ff');
      undersideRingMat = new THREE.MeshBasicMaterial({
        color: glow.clone().multiplyScalar(2.2),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.52, 0.055, 6, 64), undersideRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -def.depth - 0.06;
      group.add(ring);

      const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.78, 0.025, 6, 72), undersideRingMat);
      ringOuter.rotation.x = Math.PI / 2;
      ringOuter.position.y = -def.depth - 0.06;
      group.add(ringOuter);

      const halo = createGlowSprite(glow.clone().multiplyScalar(1.25), def.radius * 1.5, 0.3);
      halo.position.y = -def.depth - 0.25;
      group.add(halo);
      undersideHaloMat = halo.material as THREE.SpriteMaterial;
    }

    // Threshold: the benchmark island gets a hand-placed set piece composition.
    if (def.id === 'threshold') buildThresholdFeatures(group);

    scene.add(group);
    result.push({ def, group, undersideRingMat, undersideHaloMat });
  });

  return result;
}
