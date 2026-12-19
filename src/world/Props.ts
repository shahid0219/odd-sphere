import * as THREE from 'three';
import type { Exclusion, IslandDef } from '../game/config';
import type { AudioEngine } from '../core/Audio';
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
 * World dressing built with shared materials and instancing: grass tufts,
 * glowing mushrooms, resonance crystals that chime as you pass, old stone
 * arches, drifting debris and the scene lights.
 */
export class Props {
  private clusters: ChimeCluster[] = [];
  private debris: Debris[] = [];
  private debrisMesh: THREE.InstancedMesh;
  private tufts?: THREE.InstancedMesh;
  private tuftData: Array<{ x:number;y:number;z:number;s:number;sy:number;rot:number;c:THREE.Color;phase:number }> = [];
  private foliage?: THREE.InstancedMesh;
  private roundFoliage?: THREE.InstancedMesh;
  private slenderFoliage?: THREE.InstancedMesh;
  private pineTrees: Array<{ x:number;y:number;z:number;s:number;phase:number;type:number }> = [];
  private roundTrees: Array<{ x:number;y:number;z:number;s:number;phase:number;type:number }> = [];
  private slenderTrees: Array<{ x:number;y:number;z:number;s:number;phase:number;type:number }> = [];
  private water?: THREE.Mesh;
  private waterMat?: THREE.ShaderMaterial;
  private waterfalls: THREE.Mesh[] = [];
  private waterfallMat?: THREE.ShaderMaterial;
  private dummy = new THREE.Object3D();

  constructor(
    scene: THREE.Scene,
    islands: IslandDef[],
    exclusions: Exclusion[],
    private audio: AudioEngine,
  ) {
    const rng = createRng(424242);

    // ------------------------------------------------------------ Lights ---
    scene.add(new THREE.HemisphereLight(0x9aa8ff, 0x2c2056, 1.75));
    const key = new THREE.DirectionalLight(0xffd7b0, 2.0);
    key.position.set(-22, 34, 18);
    key.target.position.set(0, 4, -8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 100;
    key.shadow.camera.left = -40;
    key.shadow.camera.right = 40;
    key.shadow.camera.top = 40;
    key.shadow.camera.bottom = -40;
    key.shadow.bias = -0.0005;
    scene.add(key.target, key);
    const fill = new THREE.DirectionalLight(0x5fd6ff, 0.95);
    fill.position.set(26, 10, -30);
    fill.target.position.set(0, 4, 0);
    scene.add(fill.target, fill);

    // ------------------------------------------------------------- Grass ---
    const tuftGeo = new THREE.ConeGeometry(0.055, 0.5, 4, 1);
    tuftGeo.translate(0, 0.25, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, flatShading: true });
    this.tuftData = [];
    const grassPalette = [new THREE.Color('#2e8f8a'), new THREE.Color('#3fb3b0'), new THREE.Color('#2a6f8f'), new THREE.Color('#58c9b8')];
    for (const isle of islands) {
      const count = Math.round(isle.radius * 9);
      for (let i = 0; i < count; i++) {
        const a = rng() * TAU;
        const rr = Math.sqrt(rng()) * isle.radius * 0.88;
        const x = isle.x + Math.cos(a) * rr;
        const z = isle.z + Math.sin(a) * rr;
        if (isExcluded(x, z, exclusions, 0.2)) continue;
        this.tuftData.push({
          x,
          y: isle.y,
          z,
          s: randRange(rng, 0.7, 1.3),
          sy: randRange(rng, 0.7, 1.5),
          rot: rng() * TAU,
          c: grassPalette[Math.floor(rng() * grassPalette.length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, Math.max(1, this.tuftData.length));
    tufts.frustumCulled = false;
    this.tuftData.forEach((t, i) => {
      this.dummy.position.set(t.x, t.y, t.z);
      this.dummy.rotation.set(0, t.rot, 0);
      this.dummy.scale.set(t.s, t.sy, t.s);
      this.dummy.updateMatrix();
      tufts.setMatrixAt(i, this.dummy.matrix);
      tufts.setColorAt(i, t.c);
    });
    tufts.count = this.tuftData.length;
    this.tufts = tufts;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    scene.add(tufts);

    // --------------------------------------------------------------- Trees ---
    const trunkGeo = new THREE.CylinderGeometry(0.07, 0.12, 1.0, 6);
    trunkGeo.translate(0, 0.5, 0);
    const pineGeo = new THREE.ConeGeometry(0.55, 1.35, 7);
    pineGeo.translate(0, 1.35, 0);
    const roundGeo = new THREE.SphereGeometry(0.62, 8, 6);
    roundGeo.translate(0, 1.45, 0);
    const slenderGeo = new THREE.ConeGeometry(0.32, 1.9, 6);
    slenderGeo.translate(0, 1.9, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.95, flatShading: true });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x2f6b45, roughness: 0.9, flatShading: true });
    const roundMat = new THREE.MeshStandardMaterial({ color: 0x3f8a5a, roughness: 0.88, flatShading: true });
    const slenderMat = new THREE.MeshStandardMaterial({ color: 0x2a5a45, roughness: 0.92, flatShading: true });

    interface TreeInfo { x:number;y:number;z:number;s:number;phase:number;type:number }
    const trees: TreeInfo[] = [];
    for (const isle of islands) {
      const count = Math.max(2, Math.round(isle.radius * 0.55));
      for (let i = 0; i < count; i++) {
        const a = rng() * Math.PI * 2;
        const rr = Math.sqrt(rng()) * isle.radius * 0.72;
        const x = isle.x + Math.cos(a) * rr;
        const z = isle.z + Math.sin(a) * rr;
        if (isExcluded(x, z, exclusions, 0.6)) continue;
        trees.push({ x, y: isle.y, z, s: randRange(rng, 0.85, 1.35), phase: rng() * Math.PI * 2, type: Math.floor(rng() * 3) });
      }
    }
    const pineTrees = trees.filter((t) => t.type === 0);
    const roundTrees = trees.filter((t) => t.type === 1);
    const slenderTrees = trees.filter((t) => t.type === 2);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, trees.length));
    const pineMesh = new THREE.InstancedMesh(pineGeo, pineMat, Math.max(1, pineTrees.length));
    const roundMesh = new THREE.InstancedMesh(roundGeo, roundMat, Math.max(1, roundTrees.length));
    const slenderMesh = new THREE.InstancedMesh(slenderGeo, slenderMat, Math.max(1, slenderTrees.length));
    trunks.frustumCulled = false;
    pineMesh.frustumCulled = false;
    roundMesh.frustumCulled = false;
    slenderMesh.frustumCulled = false;

    trees.forEach((t, i) => {
      this.dummy.position.set(t.x, t.y, t.z);
      this.dummy.rotation.set(0, t.phase, 0);
      this.dummy.scale.set(t.s, t.s, t.s);
      this.dummy.updateMatrix();
      trunks.setMatrixAt(i, this.dummy.matrix);
    });
    const placeFoliage = (mesh: THREE.InstancedMesh, list: TreeInfo[], offsetY: number): void => {
      list.forEach((t, i) => {
        this.dummy.position.set(t.x, t.y + offsetY, t.z);
        this.dummy.rotation.set(0, t.phase, 0);
        this.dummy.scale.set(t.s, t.s, t.s);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    };
    placeFoliage(pineMesh, pineTrees, 0);
    placeFoliage(roundMesh, roundTrees, 0);
    placeFoliage(slenderMesh, slenderTrees, 0);

    trunks.count = trees.length;
    trunks.instanceMatrix.needsUpdate = true;
    scene.add(trunks, pineMesh, roundMesh, slenderMesh);
    this.foliage = pineMesh;
    this.roundFoliage = roundMesh;
    this.slenderFoliage = slenderMesh;
    this.pineTrees = pineTrees;
    this.roundTrees = roundTrees;
    this.slenderTrees = slenderTrees;

    // -------------------------------------------------------- Mushrooms ---
    const stemGeo = new THREE.CylinderGeometry(0.035, 0.06, 1, 5);
    stemGeo.translate(0, 0.5, 0);
    const capGeo = new THREE.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2b2a4f, roughness: 0.9, flatShading: true });
    const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.85, 1.0).multiplyScalar(2.0) });
    const amberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.7, 0.37).multiplyScalar(2.0) });

    interface Shroom {
      x: number; y: number; z: number; h: number; r: number; amber: boolean;
    }
    const shrooms: Shroom[] = [];
    for (const isle of islands) {
      const clusters = Math.max(2, Math.round(isle.radius * 0.45));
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
          if (Math.hypot(x - isle.x, z - isle.z) > isle.radius * 0.9) continue;
          shrooms.push({ x, y: isle.y, z, h: randRange(rng, 0.3, 0.9), r: randRange(rng, 0.11, 0.23), amber: rng() < 0.32 });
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
    cyanCaps.instanceMatrix.needsUpdate = true;
    amberCaps.instanceMatrix.needsUpdate = true;
    scene.add(stems, cyanCaps, amberCaps);

    // --------------------------------------------------------- Crystals ---
    const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
    const crystalPalette = ['#3fe6ff', '#ffb45e', '#a98bff'];
    const crystalMats = crystalPalette.map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color: 0x0f2433,
          emissive: new THREE.Color(color),
          emissiveIntensity: 0.95,
          roughness: 0.18,
          metalness: 0.25,
          flatShading: true,
        }),
    );
    islands.forEach((isle, isleIndex) => {
      const clusters = isle.radius > 5 ? 2 : 1;
      for (let c = 0; c < clusters; c++) {
        let cx = 0;
        let cz = 0;
        let ok = false;
        for (let attempt = 0; attempt < 14 && !ok; attempt++) {
          const a = rng() * TAU;
          const rr = randRange(rng, 0.3, 0.7) * isle.radius;
          cx = isle.x + Math.cos(a) * rr;
          cz = isle.z + Math.sin(a) * rr;
          ok = !isExcluded(cx, cz, exclusions, 1.0);
        }
        if (!ok) continue;
        const colorIdx = (isleIndex + c) % crystalMats.length;
        const shards = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < shards; i++) {
          const a = rng() * TAU;
          const rr = i === 0 ? 0 : randRange(rng, 0.35, 0.7);
          const sx = randRange(rng, 1.0, 1.55);
          const sy = randRange(rng, 2.6, 4.0);
          const sz = randRange(rng, 1.0, 1.55);
          const mesh = new THREE.Mesh(crystalGeo, crystalMats[colorIdx]);
          mesh.scale.set(sx, sy, sz);
          mesh.position.set(cx + Math.cos(a) * rr, isle.y + 0.32 * sy * 0.55, cz + Math.sin(a) * rr);
          mesh.rotation.set(randRange(rng, -0.22, 0.22), rng() * TAU, randRange(rng, -0.22, 0.22));
          scene.add(mesh);
        }
        const halo = createGlowSprite(new THREE.Color(crystalPalette[colorIdx]), 2.4, 0.2);
        halo.position.set(cx, isle.y + 1.0, cz);
        scene.add(halo);
        this.clusters.push({
          x: cx,
          y: isle.y + 1.0,
          z: cz,
          halo,
          haloMat: halo.material as THREE.SpriteMaterial,
          phase: rng() * TAU,
          proximity: 0,
          cooldown: rng() * 3,
        });
      }
    });

    // ------------------------------------------------------ Stone arches ---
    const archMat = new THREE.MeshStandardMaterial({ color: 0x231d48, roughness: 0.9, metalness: 0.06, flatShading: true });
    const postGeo = new THREE.BoxGeometry(0.42, 3.4, 0.42);
    const lintelGeo = new THREE.BoxGeometry(2.6, 0.42, 0.5);
    const arches: Array<{ x: number; y: number; z: number; yaw: number }> = [
      { x: -6.6, y: 0, z: 2.9, yaw: 0.75 },
      { x: -15.4, y: 0.7, z: 5.6, yaw: 0.35 },
    ];
    for (const a of arches) {
      const g = new THREE.Group();
      g.position.set(a.x, a.y, a.z);
      g.rotation.y = a.yaw;
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, archMat);
        post.position.set(side * 1.05, 1.7, 0);
        post.rotation.z = side * 0.05;
        g.add(post);
      }
      const lintel = new THREE.Mesh(lintelGeo, archMat);
      lintel.position.y = 3.55;
      lintel.rotation.z = 0.04;
      g.add(lintel);
      scene.add(g);
    }

    // ------------------------------------------------------ Landmarks ---
    const landmarkMat = new THREE.MeshStandardMaterial({ color: 0x231d48, roughness: 0.88, metalness: 0.08, flatShading: true, emissive: 0x12103a, emissiveIntensity: 0.5 });
    const capMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.4, 1.7), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    islands.forEach((isle, index) => {
      const count = isle.radius > 7 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + index * 0.7;
        const rr = isle.radius * 0.62;
        const x = isle.x + Math.cos(a) * rr;
        const z = isle.z + Math.sin(a) * rr;
        if (isExcluded(x, z, exclusions, 0.8)) continue;
        const h = 1.8 + (index % 3) * 0.9 + i * 0.4;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, h, 6, 1), landmarkMat);
        pillar.position.set(x, isle.y + h / 2, z);
        pillar.rotation.y = a;
        scene.add(pillar);
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), capMat);
        cap.position.set(x, isle.y + h + 0.2, z);
        scene.add(cap);
      }
      // A low stone ring gives each island a distinct silhouette.
      const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(isle.top).multiplyScalar(1.4), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(isle.radius * 0.42, 0.04, 6, 48), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(isle.x, isle.y + 0.12, isle.z);
      scene.add(ring);
    });

    // --------------------------------------------------- Set pieces ---
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x231d48, roughness: 0.88, metalness: 0.08, flatShading: true, emissive: 0x12103a, emissiveIntensity: 0.45 });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.3, 1.7), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (const isle of islands) {
      if (isle.id === 'threshold') {
        for (const side of [-1, 1]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 0.5), stoneMat);
          pillar.position.set(isle.x + side * 2.6, isle.y + 1.6, isle.z - 3.2);
          scene.add(pillar);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.5, 0.6), stoneMat);
        lintel.position.set(isle.x, isle.y + 3.4, isle.z - 3.2);
        lintel.rotation.z = 0.06;
        scene.add(lintel);
      } else if (isle.id === 'watcher') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), stoneMat);
        dome.position.set(isle.x, isle.y + 0.1, isle.z);
        scene.add(dome);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.25, 2.2, 6), glowMat);
        spire.position.set(isle.x, isle.y + 2.4, isle.z);
        scene.add(spire);
      } else if (isle.id === 'shard') {
        const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.6, 0.7), stoneMat);
        monolith.position.set(isle.x, isle.y + 2.3, isle.z);
        monolith.rotation.y = 0.4;
        scene.add(monolith);
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowMat);
        cap.position.set(isle.x, isle.y + 4.9, isle.z);
        scene.add(cap);
      } else if (isle.id === 'ember') {
        const forge = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.7, 8), stoneMat);
        forge.position.set(isle.x + 3.0, isle.y + 0.35, isle.z + 1.0);
        scene.add(forge);
      } else if (isle.id === 'garden') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 6.0, 8), stoneMat);
        trunk.position.set(isle.x - 6.0, isle.y + 3.0, isle.z - 3.0);
        scene.add(trunk);
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2f7a62, roughness: 0.9, flatShading: true }));
        canopy.position.set(isle.x - 6.0, isle.y + 7.2, isle.z - 3.0);
        scene.add(canopy);
      } else if (isle.id === 'veil') {
        for (const side of [-1, 1]) {
          const mon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 0.55), stoneMat);
          mon.position.set(isle.x + side * 3.4, isle.y + 2.1, isle.z + 1.6);
          scene.add(mon);
        }
      }
    }

    // ----------------------------------------------------------- Debris ---
    const debrisCount = 54;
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
        radius: isle.radius * randRange(rng, 1.12, 1.9),
        angle: rng() * TAU,
        speed: randRange(rng, 0.025, 0.08) * (rng() < 0.5 ? 1 : -1),
        y: randRange(rng, -isle.depth * 0.35, 1.3),
        bobAmp: randRange(rng, 0.25, 0.75),
        bobSpeed: randRange(rng, 0.3, 0.8),
        phase: rng() * TAU,
        scale: randRange(rng, 0.12, 0.5),
        rotSpeed: randRange(rng, -0.4, 0.4),
      });
    }
    scene.add(this.debrisMesh);

    // --- Water plane -----------------------------------------------------
    const waterVert = `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x*0.08 + uTime*0.8)*0.35 + sin(p.z*0.11 - uTime*0.6)*0.25;
        p.y += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `;
    const waterFrag = `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vec3 deep = vec3(0.02, 0.08, 0.18);
        vec3 shallow = vec3(0.08, 0.28, 0.42);
        float f = 0.5 + 0.5*sin(vUv.x*12.0 + uTime*0.5)*sin(vUv.y*10.0 - uTime*0.4);
        vec3 col = mix(deep, shallow, 0.35 + 0.2*f + vWave*0.15);
        col += vec3(0.6,0.75,0.9)*pow(max(0.0, 1.0 - abs(vWave)*2.0), 4.0)*0.25;
        gl_FragColor = vec4(col, 0.82);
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

    // --- Waterfalls -------------------------------------------------------
    const wfVert = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const wfFrag = `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main() {
        vec2 uv = vUv;
        uv.y -= uTime * 1.4;
        float n = hash(floor(uv*vec2(8.0, 24.0)));
        float stream = smoothstep(0.4, 0.0, abs(fract(uv.x*6.0 + n*0.3) - 0.5));
        float fade = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
        vec3 col = vec3(0.7, 0.85, 1.0);
        gl_FragColor = vec4(col, stream * 0.55 * fade);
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
    const highIsles = islands.filter((i) => i.y > 4);
    for (const isle of highIsles) {
      const a = Math.atan2(isle.z, isle.x);
      const x = isle.x + Math.cos(a) * isle.radius * 0.85;
      const z = isle.z + Math.sin(a) * isle.radius * 0.85;
      const h = isle.y + 16;
      const geo = new THREE.PlaneGeometry(1.6, h, 1, 12);
      const mesh = new THREE.Mesh(geo, this.waterfallMat);
      mesh.position.set(x, isle.y - h * 0.5 + 0.5, z);
      mesh.lookAt(0, mesh.position.y, 0);
      scene.add(mesh);
      this.waterfalls.push(mesh);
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
        this.dummy.rotation.set(Math.sin(time*1.7 + t.phase)*0.18, t.rot, Math.cos(time*1.3 + t.phase)*0.12);
        this.dummy.scale.set(t.s, t.sy, t.s);
        this.dummy.updateMatrix();
        tufts.setMatrixAt(i, this.dummy.matrix);
      });
      tufts.instanceMatrix.needsUpdate = true;
    }
    // Wind sway on tree foliage (all silhouettes).
    const swayFoliage = (mesh: THREE.InstancedMesh | undefined, list: Array<{ x:number;y:number;z:number;s:number;phase:number }>, offsetY: number): void => {
      if (!mesh) return;
      list.forEach((t, i) => {
        this.dummy.position.set(t.x, t.y + offsetY, t.z);
        this.dummy.rotation.set(Math.sin(time * 1.2 + t.phase) * 0.06, t.phase, Math.cos(time * 1.0 + t.phase) * 0.05);
        this.dummy.scale.set(t.s, t.s, t.s);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    swayFoliage(this.foliage, this.pineTrees, 0);
    swayFoliage(this.roundFoliage, this.roundTrees, 0);
    swayFoliage(this.slenderFoliage, this.slenderTrees, 0);
    // Resonance crystals glow and chime as the wanderer passes.
    for (const c of this.clusters) {
      c.cooldown -= dt;
      const dist = Math.hypot(c.x - playerPos.x, c.y - playerPos.y, c.z - playerPos.z);
      const target = dist < 6 ? 1 : 0;
      c.proximity = damp(c.proximity, target, 3, dt);
      if (dist < 4.4 && c.cooldown <= 0) {
        c.cooldown = 6;
        this.audio.resonance();
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 + c.phase);
      c.haloMat.opacity = 0.14 + pulse * 0.06 + c.proximity * 0.3;
      c.halo.scale.setScalar(1.9 + pulse * 0.25 + c.proximity * 0.9);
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
