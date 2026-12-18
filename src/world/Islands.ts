import * as THREE from 'three';
import type { IslandDef } from '../game/config';
import { createGlowSprite } from '../utils/textures';
import { createRng, randRange } from '../utils/rng';
import { clamp, smoothstep } from '../utils/math';

export interface IslandVisual {
  def: IslandDef;
  group: THREE.Group;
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
  roughness: 0.9,
  metalness: 0.04,
  emissive: 0x0a0820,
  emissiveIntensity: 0.55,
});

const spikeGeometry = new THREE.ConeGeometry(1, 1, 6, 1);
const spikeMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1636, roughness: 0.96, flatShading: true });

function buildIslandMesh(def: IslandDef, seed: number): THREE.Mesh {
  const { radius, depth } = def;
  const geo = new THREE.CylinderGeometry(radius, radius * 0.55, depth, 48, 6, false);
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
      // Walkable top cap: keep it nearly flat, with a gentle organic ripple.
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
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Builds all island meshes (rock body, glowing rim, hanging spikes, underside markers). */
export function buildIslands(scene: THREE.Scene, defs: IslandDef[]): IslandVisual[] {
  const result: IslandVisual[] = [];
  const rng = createRng(90210);

  defs.forEach((def, index) => {
    const group = new THREE.Group();
    group.name = `island:${def.id}`;
    group.position.set(def.x, def.y, def.z);

    const mesh = buildIslandMesh(def, index * 3.17 + 1.3);
    group.add(mesh);

    // Glowing ley-line rim around the walkable edge.
    const rimColor = new THREE.Color(def.top).lerp(new THREE.Color('#9af4ff'), 0.62).multiplyScalar(2.1);
    const rimMat = new THREE.MeshBasicMaterial({
      color: rimColor,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.985, 0.028, 6, 80), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.04;
    group.add(rim);

    // Hanging rock spikes for a stronger silhouette. Islands with a walkable
    // underside stay clean so nothing pokes through the player.
    const spikeCount = def.undersideGlow !== undefined ? 0 : Math.round(randRange(rng, 4, 7));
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

    // Underside marker for islands that hide a fragment below.
    if (def.undersideGlow !== undefined) {
      const glowColor = new THREE.Color(def.undersideGlow);
      const ringMat = new THREE.MeshBasicMaterial({
        color: glowColor.clone().multiplyScalar(2.4),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.5, 0.05, 6, 64), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -def.depth - 0.06;
      group.add(ring);

      const halo = createGlowSprite(glowColor.clone().multiplyScalar(1.3), def.radius * 1.5, 0.3);
      halo.position.y = -def.depth - 0.25;
      group.add(halo);
    }

    scene.add(group);
    result.push({ def, group });
  });

  return result;
}
