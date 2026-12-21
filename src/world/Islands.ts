import * as THREE from 'three';
import type { IslandDef } from '../game/config';
import { createGlowSprite } from '../utils/textures';
import { createRng, randRange } from '../utils/rng';
import { clamp, smoothstep } from '../utils/math';
import type { Physics } from '../physics/Physics';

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
 * Threshold, the last town of the vale: a worn gateway where the wanderer
 * arrives, a paved path to the inscribed waystone, four broken courtyard
 * walls, and a small hidden alcove behind a wall on the west rim.
 * Positioned by hand; the only randomness is a seeded rubble offset.
 */
function buildThresholdFeatures(group: THREE.Group, physics: Physics): void {
  const rng = createRng(1907);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x77758a, roughness: 0.88, metalness: 0.06, flatShading: true });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x37345a, roughness: 0.95, metalness: 0.04, flatShading: true });
  const warmStone = new THREE.MeshStandardMaterial({ color: 0x8a6f5a, roughness: 0.9, metalness: 0.03, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.6, 1.9), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const accentMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.75, 0.4), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glyphMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.42, 1.35), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

  // --- The worn gateway (south, where the wanderer arrives) ---
  const pillarGeo = new THREE.CylinderGeometry(0.5, 0.72, 4.6, 8, 1, false);
  for (const side of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.35, 8), stoneMat);
    base.position.set(side * 1.6, 0.175, 4.6);
    group.add(base);
    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.position.set(side * 1.6, 2.3, 4.6);
    group.add(pillar);
    physics.addFixedCylinder(side * 1.6, 2.3, 4.6, 2.3, 0.62);
    const groove = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 16), darkStone);
    groove.position.set(side * 1.6, 1.1, 4.6);
    groove.rotation.x = Math.PI / 2;
    group.add(groove);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 6, 16), darkStone);
    band.position.set(side * 1.6, 3.55, 4.6);
    band.rotation.x = Math.PI / 2;
    group.add(band);
  }
  // The worn threshold step between the pillars.
  const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.9), darkStone);
  step.position.set(0, 0.04, 4.6);
  group.add(step);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.75, 1.05), stoneMat);
  lintel.position.set(0, 4.95, 4.6);
  lintel.rotation.z = 0.04;
  group.add(lintel);
  physics.addFixedCuboid(0, 4.95, 4.6, 2.3, 0.375, 0.525);
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glowMat);
  keystone.position.set(0, 5.0, 5.15);
  group.add(keystone);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.06), darkStone);
  plaque.position.set(0, 4.95, 5.14);
  group.add(plaque);
  const plaqueGlyphs: Array<[number, number]> = [
    [-0.45, 0.09],
    [0, 0.12],
    [0.45, 0.09],
  ];
  for (const [gx, gw] of plaqueGlyphs) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.03, 0.02), glyphMat);
    bar.position.set(gx, 4.95, 5.175);
    group.add(bar);
  }
  // Fallen rubble at the feet of the gateway.
  const archRubble: Array<[number, number, number, number, number]> = [
    [1.05, 4.95, 0.5, 0.26, 0.3],
    [-1.2, 5.2, 0.36, 0.2, 0.9],
    [1.85, 4.15, 0.32, 0.22, 0.1],
    [-1.85, 3.95, 0.42, 0.24, 0.6],
  ];
  for (const [rx, rz, rw, rh, rr] of archRubble) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rw * 0.8), darkStone);
    r.position.set(rx, rh / 2, rz);
    r.rotation.y = rr;
    group.add(r);
  }

  // --- Broken courtyard walls ---
  const wallSegments = [
    { x: -5.2, z: -1.4, rot: 0.35 },
    { x: 4.9, z: -2.0, rot: -0.4 },
    { x: -2.0, z: -6.2, rot: 1.1 },
    { x: -5.6, z: -4.6, rot: 0.15 },
  ];
  for (const w of wallSegments) {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.35), darkStone);
    b1.position.set(w.x, 0.45, w.z);
    b1.rotation.y = w.rot;
    group.add(b1);
    physics.addFixedCuboid(w.x, 0.45, w.z, 1.6, 0.45, 0.175, w.rot);
    const b2x = w.x + Math.sin(w.rot) * 1.1;
    const b2z = w.z + Math.cos(w.rot) * 1.1;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 0.35), darkStone);
    b2.position.set(b2x, 1.25, b2z);
    b2.rotation.y = w.rot + 0.25;
    b2.rotation.z = 0.15;
    group.add(b2);
    physics.addFixedCuboid(b2x, 1.25, b2z, 1.0, 0.35, 0.175, w.rot + 0.25);
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.3), darkStone);
      c.position.set(w.x + (rng() - 0.5) * 2.2, 1.8 + rng() * 0.15, w.z + (rng() - 0.5) * 0.7);
      c.rotation.y = w.rot + rng() * 0.8 - 0.4;
      group.add(c);
    }
  }

  // --- The waystone obelisk (focal point of the courtyard) ---
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.55, 8), stoneMat);
  base.position.set(0, 0.275, -1.2);
  group.add(base);
  physics.addFixedCylinder(0, 0.275, -1.2, 0.275, 1.42);
  const plat = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 6, 32), darkStone);
  plat.rotation.x = Math.PI / 2;
  plat.position.set(0, 0.56, -1.2);
  group.add(plat);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 5.4, 6), stoneMat);
  shaft.position.set(0, 3.0, -1.2);
  group.add(shaft);
  physics.addFixedCylinder(0, 3.0, -1.2, 2.7, 0.48);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Mesh(new THREE.TorusGeometry(0.46 - i * 0.03, 0.04, 6, 16), darkStone);
    g.rotation.x = Math.PI / 2;
    g.position.set(0, 1.2 + i * 1.5, -1.2);
    group.add(g);
  }
  // Carved glyph columns on the waystone faces.
  const glyphRows: Array<[number, number]> = [
    [1.72, 0.42],
    [1.5, 0.3],
    [1.98, 0.26],
    [2.14, 0.36],
  ];
  for (const [gy, gw] of glyphRows) {
    for (const facing of [-1, 1]) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.035, 0.03), glyphMat);
      g.position.set(0, gy, -1.2 + facing * 0.47);
      group.add(g);
    }
  }
  const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glowMat);
  cap.position.set(0, 5.85, -1.2);
  group.add(cap);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.3, 1.7), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.04, 6, 48), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.6, -1.2);
  group.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.4, 6), stoneMat);
    p.position.set(Math.cos(a) * 1.05, 0.7, -1.2 + Math.sin(a) * 1.05);
    group.add(p);
  }
  const monumentLight = new THREE.PointLight(0x6ef3ff, 10, 13, 2);
  monumentLight.position.set(0, 4.2, -1.2);
  group.add(monumentLight);

  // --- The hidden alcove (west rim, behind a wall) ---
  const alcoveWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6, 3.4), darkStone);
  alcoveWall.position.set(-7.2, 1.3, 0.6);
  group.add(alcoveWall);
  physics.addFixedCuboid(-7.2, 1.3, 0.6, 0.16, 1.3, 1.7);
  const archL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), darkStone);
  archL.position.set(-6.4, 1.2, -0.9);
  group.add(archL);
  physics.addFixedCuboid(-6.4, 1.2, -0.9, 0.15, 1.2, 0.15);
  const archR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), darkStone);
  archR.position.set(-6.4, 1.2, 2.1);
  group.add(archR);
  physics.addFixedCuboid(-6.4, 1.2, 2.1, 0.15, 1.2, 0.15);
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 3.3), darkStone);
  archTop.position.set(-6.4, 2.4, 0.6);
  group.add(archTop);
  physics.addFixedCuboid(-6.4, 2.4, 0.6, 0.15, 0.15, 1.65);
  const alcoveFloor = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshStandardMaterial({ color: 0x2a4a3f, roughness: 0.9, flatShading: true }));
  alcoveFloor.rotation.x = -Math.PI / 2;
  alcoveFloor.position.set(-6.0, 0.04, 0.6);
  group.add(alcoveFloor);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.75, 8), stoneMat);
  pedestal.position.set(-6.0, 0.375, 0.6);
  group.add(pedestal);
  physics.addFixedCylinder(-6.0, 0.375, 0.6, 0.375, 0.5);
  const pedestalGlow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glowMat);
  pedestalGlow.position.set(-6.0, 1.0, 0.6);
  group.add(pedestalGlow);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
  crystal.position.set(-5.45, 0.8, 1.25);
  crystal.rotation.z = 0.3;
  group.add(crystal);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.22, 8), warmStone);
  bowl.position.set(-5.45, 0.11, 1.25);
  group.add(bowl);
  const alcoveLight = new THREE.PointLight(0xb08cff, 6, 8, 2);
  alcoveLight.position.set(-6.0, 1.6, 0.6);
  group.add(alcoveLight);

  // --- A worn path from the gateway to the waystone ---
  const stoneGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.2, 7);
  const pathStoneMat = new THREE.MeshStandardMaterial({ color: 0x6a6878, roughness: 0.92, flatShading: true });
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const s = new THREE.Mesh(stoneGeo, pathStoneMat);
    s.position.set(-0.85 * t + Math.sin(t * 3.1) * 0.16, 0.1, THREE.MathUtils.lerp(3.55, -0.55, t));
    s.rotation.y = t * 1.1 + (i % 2) * 0.5;
    s.scale.set(0.9 + (i % 3) * 0.08, 1, 0.86 + ((i + 1) % 3) * 0.07);
    group.add(s);
  }

  // --- A few hand-placed boulders (visual only, off the paths) ---
  const boulderSpots: Array<[number, number, number]> = [
    [3.05, 5.1, 0.42],
    [-2.75, -2.35, 0.34],
    [6.95, -1.05, 0.36],
    [-7.9, 2.05, 0.4],
    [1.15, -7.35, 0.3],
    [7.55, -3.1, 0.28],
  ];
  for (const [bx, bz, bs] of boulderSpots) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(bs, 0), warmStone);
    b.position.set(bx, bs * 0.55, bz);
    b.rotation.set(bx, bz, bs * 7);
    group.add(b);
  }
}

/**
 * Builds all island meshes: rock body, glowing rim, hanging spikes, and a
 * pulsing glow ring under islands with a hidden underside light.
 */
export function buildIslands(scene: THREE.Scene, defs: IslandDef[], physics: Physics): IslandVisual[] {
  const result: IslandVisual[] = [];
  const rng = createRng(90210);

  defs.forEach((def, index) => {
    const group = new THREE.Group();
    group.name = `island:${def.id}`;
    group.position.set(def.x, def.y, def.z);

    const mesh = buildIslandMesh(def, index * 3.17 + 1.3);
    group.add(mesh);

    // A thin glowing rim marks the walkable edge.
    const rimColor = new THREE.Color(def.top).lerp(new THREE.Color('#9af4ff'), 0.6).multiplyScalar(1.7);
    const rimMat = new THREE.MeshBasicMaterial({
      color: rimColor,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.985, 0.022, 6, 72), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.03;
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

    // Underside glow on the Veil hints at the inverted route. The Watcher
    // has its own great eye, so it does not need the generic rings.
    let undersideRingMat: THREE.MeshBasicMaterial | null = null;
    let undersideHaloMat: THREE.SpriteMaterial | null = null;
    if (def.underside && def.id !== 'watcher') {
      const glow = new THREE.Color('#6ef3ff');
      undersideRingMat = new THREE.MeshBasicMaterial({
        color: glow.clone().multiplyScalar(2.0),
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.52, 0.05, 6, 64), undersideRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -def.depth - 0.06;
      group.add(ring);

      const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.78, 0.022, 6, 72), undersideRingMat);
      ringOuter.rotation.x = Math.PI / 2;
      ringOuter.position.y = -def.depth - 0.06;
      group.add(ringOuter);

      const halo = createGlowSprite(glow.clone().multiplyScalar(1.2), def.radius * 1.4, 0.26);
      halo.position.y = -def.depth - 0.25;
      group.add(halo);
      undersideHaloMat = halo.material as THREE.SpriteMaterial;
    }

    // Threshold: the hand-placed town features.
    if (def.id === 'threshold') buildThresholdFeatures(group, physics);

    scene.add(group);
    result.push({ def, group, undersideRingMat, undersideHaloMat });
  });

  return result;
}
