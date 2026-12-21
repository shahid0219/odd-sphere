import * as THREE from 'three';
import type { IslandDef } from '../game/config';
import type { Physics } from '../physics/Physics';
import { createGlowSprite } from '../utils/textures';
import { TAU, damp } from '../utils/math';

interface Flicker {
  mat: THREE.MeshBasicMaterial | THREE.SpriteMaterial;
  base: number;
  amp: number;
  speed: number;
  phase: number;
}

interface WatcherEye {
  pos: THREE.Vector3;
  lids: THREE.Mesh[];
  pupilMat: THREE.MeshBasicMaterial;
  haloMat: THREE.SpriteMaterial;
  halo: THREE.Sprite;
  open: number;
}

/**
 * Hand-built landmark for each island. The landmarks give every island a
 * clear silhouette and a story: the fallen lower town and its snapped
 * causeway, the great eye under The Watcher, the forge that cast the bell,
 * the Great Tree of the garden and the spires that frame the Veil.
 *
 * Nothing here changes gameplay positions. Colliders only sit on solid pieces
 * that stand clear of the routes, relics, echoes, lanterns and switches.
 */
export class Landmarks {
  private eye: WatcherEye | null = null;
  private flickers: Flicker[] = [];
  private pondMat: THREE.MeshStandardMaterial | null = null;

  constructor(scene: THREE.Scene, islands: IslandDef[], physics: Physics) {
    const byId = (id: string): IslandDef => {
      const def = islands.find((i) => i.id === id);
      if (!def) throw new Error(`Missing island: ${id}`);
      return def;
    };
    this.buildShard(scene, physics, byId('shard'));
    this.buildWatcher(scene, physics, byId('watcher'));
    this.buildEmber(scene, physics, byId('ember'));
    this.buildGarden(scene, physics, byId('garden'));
    this.buildVeil(scene, physics, byId('veil'));
  }

  private addFlicker(mat: THREE.MeshBasicMaterial | THREE.SpriteMaterial, base: number, amp: number, speed: number, phase: number): void {
    this.flickers.push({ mat, base, amp, speed, phase });
  }

  // ------------------------------------------------------ Shard of the Deep

  private buildShard(scene: THREE.Scene, physics: Physics, def: IslandDef): void {
    const { x: sx, y: sy, z: sz } = def;
    const g = new THREE.Group();
    g.name = 'landmark:shard';
    g.position.set(sx, sy, sz);
    scene.add(g);

    const stone = new THREE.MeshStandardMaterial({ color: 0x534b78, roughness: 0.9, metalness: 0.05, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2e294e, roughness: 0.94, metalness: 0.04, flatShading: true });
    const pale = new THREE.MeshStandardMaterial({ color: 0x6a6390, roughness: 0.88, flatShading: true });

    // The broken bell tower of the lower town.
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4), stone);
    tower.position.set(1.55, 1.2, 0.55);
    g.add(tower);
    physics.addFixedCuboid(sx + 1.55, sy + 1.2, sz + 0.55, 0.7, 1.2, 0.7);
    const merlons: Array<[number, number, number]> = [
      [-0.42, 0.58, 0.52],
      [0.04, 0.86, 0.44],
      [0.44, 0.4, 0.56],
    ];
    for (const [ox, mh, mz] of merlons) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.44, mh, 0.48), stone);
      m.position.set(1.55 + ox, 2.4 + mh / 2, 0.55 + mz - 0.3);
      g.add(m);
    }
    // A lit window: someone kept a lamp in the tower.
    const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.86, 0.06), dark);
    windowFrame.position.set(1.55, 1.55, 1.26);
    g.add(windowFrame);
    const windowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.78, 1.45), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const windowGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.56), windowMat);
    windowGlow.position.set(1.55, 1.55, 1.295);
    g.add(windowGlow);
    this.addFlicker(windowMat, 0.45, 0.14, 1.3, 1.2);
    // Doorway lintel on the side that faces the landing.
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.62), dark);
    door.position.set(0.84, 0.62, 0.55);
    g.add(door);

    // The snapped causeway that once led back to Threshold.
    const dx = 0 - sx;
    const dz = 0 - sz;
    const dl = Math.hypot(dx, dz);
    const ux = dx / dl;
    const uz = dz / dl;
    const bridge = new THREE.Group();
    bridge.position.set(0, 0, 0);
    bridge.rotation.y = Math.atan2(-uz, ux);
    g.add(bridge);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.5, 1.85), stone);
    slab.position.set(4.9, -0.23, 0);
    bridge.add(slab);
    const parapetGeo = new THREE.BoxGeometry(0.55, 0.36, 0.2);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(parapetGeo, pale);
      p.position.set(3.35, 0.2, side * 0.84);
      bridge.add(p);
    }
    // Jagged broken end teeth.
    const teeth: Array<[number, number, number, number]> = [
      [6.85, 0.28, 0.14, -0.55],
      [6.78, 0.2, 0.1, 0.05],
      [6.9, 0.32, 0.13, 0.62],
    ];
    for (const [tx, tw, th, tz] of teeth) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(tw, th * 2, 0.5), dark);
      t.position.set(tx, 0.02 - th + 0.02, tz);
      bridge.add(t);
    }
    // Violet rift shards glowing below the break.
    const shardMat = new THREE.MeshStandardMaterial({ color: 0x2a1d5a, emissive: 0x8a5cff, emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.2, flatShading: true });
    const shardDefs: Array<[number, number, number, number]> = [
      [5.6, -1.0, 0.5, 0.34],
      [6.4, -1.35, -0.55, 0.42],
      [6.0, -1.7, 1.05, 0.26],
    ];
    for (const [bx, by, bz, bs] of shardDefs) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(bs, 0), shardMat);
      s.position.set(bx, by, bz);
      s.scale.set(0.8, 2.0, 0.8);
      s.rotation.z = 0.2;
      bridge.add(s);
    }
    const riftHalo = createGlowSprite(new THREE.Color(0.85, 0.5, 1.5), 2.6, 0.32);
    riftHalo.position.set(5.9, -1.2, 0.3);
    bridge.add(riftHalo);
    this.addFlicker(riftHalo.material as THREE.SpriteMaterial, 0.28, 0.08, 1.1, 0.4);

    // The ruined gate of the lower town (frames the Shard keepsake).
    const gate = new THREE.Group();
    gate.position.set(-0.4, 0, 2.0);
    g.add(gate);
    const postGeo = new THREE.BoxGeometry(0.48, 3.1, 0.48);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, pale);
      post.position.set(side * 1.1, 1.55, 0);
      gate.add(post);
      physics.addFixedCuboid(sx - 0.4 + side * 1.1, sy + 1.55, sz + 2.0, 0.24, 1.55, 0.24);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), dark);
      foot.position.set(side * 1.1, 0.12, 0);
      gate.add(foot);
    }
    const lintelA = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 0.56), stone);
    lintelA.position.set(-0.45, 3.26, 0);
    lintelA.rotation.z = 0.05;
    gate.add(lintelA);
    const lintelB = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.56), stone);
    lintelB.position.set(0.86, 3.16, 0.04);
    lintelB.rotation.z = -0.11;
    gate.add(lintelB);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.62), dark);
    cap.position.set(-1.1, 3.18, 0);
    gate.add(cap);

    // Fallen column drum and a toppled wall block.
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.5, 8), pale);
    drum.position.set(-3.4, 0.43, 0.9);
    drum.rotation.z = Math.PI / 2;
    drum.rotation.y = 0.5;
    g.add(drum);
    physics.addFixedCylinder(sx - 3.4, sy + 0.42, sz + 0.9, 0.42, 0.46);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.7), dark);
    block.position.set(2.7, 0.25, 2.3);
    block.rotation.y = 0.5;
    g.add(block);
    physics.addFixedCuboid(sx + 2.7, sy + 0.25, sz + 2.3, 0.475, 0.25, 0.35, 0.5);

    // Quiet rubble.
    const rubble: Array<[number, number, number, number, number]> = [
      [1.0, 0.12, 1.75, 0.42, 0.3],
      [-1.6, 0.1, 3.3, 0.34, 0.6],
      [2.25, 0.09, 1.3, 0.28, 1.1],
      [-2.6, 0.08, -0.5, 0.3, 0.2],
    ];
    for (const [rx, ry, rz, rs, rr] of rubble) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(rs, rs * 0.6, rs * 0.85), dark);
      r.position.set(rx, ry, rz);
      r.rotation.y = rr;
      g.add(r);
    }
  }

  // ------------------------------------------------------------- The Watcher

  private buildWatcher(scene: THREE.Scene, physics: Physics, def: IslandDef): void {
    const { x: wx, y: wy, z: wz } = def;
    const g = new THREE.Group();
    g.name = 'landmark:watcher';
    g.position.set(wx, wy, wz);
    scene.add(g);

    const pale = new THREE.MeshStandardMaterial({ color: 0x6c6a8c, roughness: 0.86, metalness: 0.06, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2c2948, roughness: 0.92, flatShading: true });
    const iron = new THREE.MeshStandardMaterial({ color: 0x211f3a, roughness: 0.5, metalness: 0.5, flatShading: true });

    // Crown: a domed cap and a slim mast that held the watch-lamp.
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8, 0, TAU, 0, Math.PI / 2), pale);
    dome.position.y = 0.02;
    g.add(dome);
    physics.addFixedCylinder(wx, wy + 0.6, wz, 0.6, 1.45);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.1, 6, 24), dark);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.06;
    g.add(collar);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.22), pale);
    mast.position.set(2.1, 1.8, -1.1);
    g.add(mast);
    const mastFoot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.6), dark);
    mastFoot.position.set(2.1, 0.15, -1.1);
    g.add(mastFoot);
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.35, 0.7) });
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), lampMat);
    lamp.position.set(2.1, 3.8, -1.1);
    g.add(lamp);
    const lampHalo = createGlowSprite(new THREE.Color(1.3, 0.9, 0.45), 1.5, 0.4);
    lampHalo.position.set(2.1, 3.8, -1.1);
    g.add(lampHalo);
    this.addFlicker(lampHalo.material as THREE.SpriteMaterial, 0.34, 0.08, 1.4, 0.2);

    // Rim teeth around the crown.
    for (let i = 0; i < 3; i++) {
      const a = 2.1 + i * 2.0;
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.4), dark);
      t.position.set(Math.cos(a) * 2.45, 0.25, Math.sin(a) * 2.45);
      t.rotation.y = -a;
      g.add(t);
    }

    // Long thin chains that rise into the dark: the Watcher was hung here.
    for (let i = 0; i < 4; i++) {
      const a = 0.55 + i * (TAU / 4);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 9, 5), iron);
      chain.position.set(Math.cos(a) * 2.5, 4.4, Math.sin(a) * 2.5);
      chain.rotation.z = Math.cos(a) * 0.05;
      chain.rotation.x = -Math.sin(a) * 0.05;
      g.add(chain);
    }

    // The great eye set into the underside, where the wanderer walks.
    const surfaceY = -def.depth;
    const eye = new THREE.Group();
    eye.position.set(0, surfaceY, 0);
    g.add(eye);

    const socket = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.17, 6, 30), pale);
    socket.rotation.x = Math.PI / 2;
    socket.position.y = -0.05;
    eye.add(socket);
    const lidRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 6, 36), dark);
    lidRing.rotation.x = Math.PI / 2;
    lidRing.position.y = -0.035;
    eye.add(lidRing);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), dark);
      lash.position.set(Math.cos(a) * 1.62, 0.02, Math.sin(a) * 1.62);
      lash.rotation.y = -a;
      eye.add(lash);
    }

    const iris = new THREE.Mesh(
      new THREE.CircleGeometry(1.06, 28),
      new THREE.MeshStandardMaterial({ color: 0x252246, emissive: 0x151338, emissiveIntensity: 0.5, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }),
    );
    iris.rotation.x = Math.PI / 2;
    iris.position.y = -0.028;
    eye.add(iris);

    const pupilMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.6, 1.55, 1.85),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.y = -0.06;
    eye.add(pupil);

    const halo = createGlowSprite(new THREE.Color(0.35, 1.05, 1.3), 2.6, 0.3);
    halo.position.y = -0.3;
    eye.add(halo);
    const haloMat = halo.material as THREE.SpriteMaterial;

    // Two lids that part like an eye opening when the wanderer comes close.
    const lids: THREE.Mesh[] = [];
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x1f1c3c, roughness: 0.88, flatShading: true, side: THREE.DoubleSide });
    for (const flip of [0, Math.PI]) {
      const pivot = new THREE.Group();
      pivot.rotation.x = Math.PI / 2;
      pivot.position.y = -0.04;
      eye.add(pivot);
      const lid = new THREE.Mesh(new THREE.CircleGeometry(1.04, 24, 0, Math.PI), lidMat);
      lid.rotation.z = flip;
      pivot.add(lid);
      lids.push(lid);
    }

    // Thin stone droppers near the rim.
    const droppers: Array<[number, number, number]> = [
      [0.4, 1.15, 2.9],
      [2.3, 0.75, 2.95],
      [3.8, 1.3, 2.85],
      [5.2, 0.9, 2.9],
    ];
    for (const [a, len, r] of droppers) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.18, len, 0.18), dark);
      d.position.set(Math.cos(a) * r, surfaceY - len / 2, Math.sin(a) * r);
      g.add(d);
    }

    this.eye = { pos: new THREE.Vector3(wx, wy + surfaceY, wz), lids, pupilMat, haloMat, halo, open: 0 };
    for (const lid of lids) lid.scale.y = 1;
  }

  // ------------------------------------------------------------ Ember Shelf

  private buildEmber(scene: THREE.Scene, physics: Physics, def: IslandDef): void {
    const { x: ex, y: ey, z: ez } = def;
    const g = new THREE.Group();
    g.name = 'landmark:ember';
    g.position.set(ex, ey, ez);
    scene.add(g);

    const stone = new THREE.MeshStandardMaterial({ color: 0x5c4038, roughness: 0.92, metalness: 0.05, flatShading: true });
    const soot = new THREE.MeshStandardMaterial({ color: 0x2e2229, roughness: 0.95, flatShading: true });
    const iron = new THREE.MeshStandardMaterial({ color: 0x262433, roughness: 0.45, metalness: 0.55, flatShading: true });
    const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.85, 0.4), transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

    // The broken forge wall arcs on the far side of the bell.
    const arcs: Array<[number, number]> = [
      [-1.15, 1.2],
      [-0.55, 0.9],
      [0.05, 1.3],
    ];
    const R = 3.7;
    for (const [a, h] of arcs) {
      const lx = Math.cos(a) * R;
      const lz = Math.sin(a) * R;
      const yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
      const seg = new THREE.Mesh(new THREE.BoxGeometry(2.0, h, 0.42), stone);
      seg.position.set(lx, h / 2, lz);
      seg.rotation.y = yaw;
      g.add(seg);
      physics.addFixedCuboid(ex + lx, ey + h / 2, ez + lz, 1.0, h / 2, 0.21, yaw);
      // A soot band on the wall's inner face.
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.05), soot);
      band.position.set(lx - Math.cos(a) * 0.24, h * 0.62, lz - Math.sin(a) * 0.24);
      band.rotation.y = yaw;
      g.add(band);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.5), soot);
      cap.position.set(lx + Math.cos(yaw + Math.PI / 2) * 0.75, h + 0.11, lz - Math.sin(yaw + Math.PI / 2) * 0.75);
      cap.rotation.y = yaw;
      g.add(cap);
    }

    // The forge stack: a squat chimney with a lit mouth and a soft crown of smoke-light.
    const stack = new THREE.Group();
    stack.position.set(1.25, 0, 3.15);
    g.add(stack);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.6, 1.15), stone);
    body.position.y = 2.3;
    stack.add(body);
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.0, 0.86), stone);
    shoulder.position.y = 5.05;
    stack.add(shoulder);
    const capPlate = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 1.12), soot);
    capPlate.position.y = 5.62;
    stack.add(capPlate);
    physics.addFixedCuboid(ex + 1.25, ey + 2.3, ez + 3.15, 0.6, 2.3, 0.6);
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.6), emberMat);
    mouth.position.set(-0.59, 0.62, 0);
    mouth.rotation.y = Math.PI / 2;
    stack.add(mouth);
    const mouthHalo = createGlowSprite(new THREE.Color(1.5, 0.65, 0.28), 2.0, 0.5);
    mouthHalo.position.set(0.62, 0.7, 0.0);
    stack.add(mouthHalo);
    this.addFlicker(mouthHalo.material as THREE.SpriteMaterial, 0.42, 0.1, 2.1, 0.3);
    this.addFlicker(emberMat, 0.74, 0.12, 1.7, 0);
    const crownHalo = createGlowSprite(new THREE.Color(1.5, 0.7, 0.32), 2.2, 0.3);
    crownHalo.position.y = 5.85;
    stack.add(crownHalo);
    this.addFlicker(crownHalo.material as THREE.SpriteMaterial, 0.24, 0.06, 1.2, 2.0);

    const forgeLight = new THREE.PointLight(0xff8a4a, 5, 6.5, 2);
    forgeLight.position.set(0.4, 1.2, 0.2);
    stack.add(forgeLight);

    // The anvil, waiting by the bell.
    const anvil = new THREE.Group();
    anvil.position.set(0.55, 0, 2.35);
    anvil.rotation.y = 0.35;
    g.add(anvil);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.44), soot);
    base.position.y = 0.17;
    anvil.add(base);
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.28), iron);
    waist.position.y = 0.47;
    anvil.add(waist);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.2, 0.42), iron);
    top.position.y = 0.7;
    anvil.add(top);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6), iron);
    horn.position.set(0.6, 0.7, 0);
    horn.rotation.z = -Math.PI / 2;
    anvil.add(horn);
    physics.addFixedCuboid(ex + 0.55, ey + 0.35, ez + 2.35, 0.4, 0.35, 0.24, 0.35);

    // Ember vents and coals around the forge.
    const ventDefs: Array<[number, number, number]> = [
      [2.05, -0.45, 0.62],
      [1.9, 1.05, 0.5],
      [0.15, 2.95, 0.44],
      [-1.95, -1.65, 0.55],
    ];
    for (const [vx, vz, vr] of ventDefs) {
      const vm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.62, 0.26), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const vent = new THREE.Mesh(new THREE.CircleGeometry(vr, 20), vm);
      vent.rotation.x = -Math.PI / 2;
      vent.position.set(vx, 0.025, vz);
      g.add(vent);
      this.addFlicker(vm, 0.4, 0.14, 1.1, vx * 1.7 + vz);
    }
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x3a1e18, emissive: 0xff6a2a, emissiveIntensity: 1.3, roughness: 0.7, flatShading: true });
    const coals: Array<[number, number, number]> = [
      [2.0, 2.5, 0.16],
      [1.55, 2.15, 0.12],
      [2.35, 3.65, 0.13],
      [0.55, 2.6, 0.1],
      [2.65, 3.1, 0.11],
      [1.9, 3.95, 0.14],
    ];
    for (const [cx, cz, cs] of coals) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(cs, 0), coalMat);
      c.position.set(cx, cs * 0.6, cz);
      c.rotation.set(cx, cz, cs * 10);
      g.add(c);
    }
  }

  // --------------------------------------------------------- Hanging Garden

  private buildGarden(scene: THREE.Scene, physics: Physics, def: IslandDef): void {
    const { x: gx, y: gy, z: gz } = def;
    const g = new THREE.Group();
    g.name = 'landmark:garden';
    g.position.set(gx, gy, gz);
    scene.add(g);

    const bark = new THREE.MeshStandardMaterial({ color: 0x3c2c2a, roughness: 0.95, flatShading: true });
    const leafA = new THREE.MeshStandardMaterial({ color: 0x2e6a53, roughness: 0.92, flatShading: true });
    const leafB = new THREE.MeshStandardMaterial({ color: 0x3b8064, roughness: 0.9, flatShading: true });
    const leafC = new THREE.MeshStandardMaterial({ color: 0x255a49, roughness: 0.92, flatShading: true });
    const paleStone = new THREE.MeshStandardMaterial({ color: 0x7d7a8e, roughness: 0.9, flatShading: true });

    // The Great Tree: trunk, roots that grip the island, and a wide canopy.
    const tx = -6.0;
    const tz = -3.0;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.98, 5.5, 8), bark);
    trunk.position.set(tx, 2.75, tz);
    g.add(trunk);
    physics.addFixedCylinder(gx + tx, gy + 2.7, gz + tz, 2.7, 0.62);

    const up = new THREE.Vector3(0, 1, 0);
    const orient = (mesh: THREE.Mesh, dir: THREE.Vector3): void => {
      mesh.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    };
    const rootGeo = new THREE.CylinderGeometry(0.14, 0.34, 2.6, 6, 1);
    rootGeo.translate(0, 1.3, 0);
    for (let i = 0; i < 5; i++) {
      const a = 0.35 + (i / 5) * TAU;
      const root = new THREE.Mesh(rootGeo, bark);
      root.position.set(tx + Math.cos(a) * 0.5, 0.02, tz + Math.sin(a) * 0.5);
      orient(root, new THREE.Vector3(Math.cos(a), 0.12, Math.sin(a)));
      g.add(root);
    }
    const branchGeo = new THREE.CylinderGeometry(0.14, 0.3, 2.6, 6, 1);
    branchGeo.translate(0, 1.3, 0);
    const branches: Array<[number, number, number]> = [
      [-0.55, 0.75, 0.3],
      [0.6, 0.7, -0.25],
      [0.15, 0.8, 0.55],
    ];
    for (const [bx, by, bz] of branches) {
      const branch = new THREE.Mesh(branchGeo, bark);
      branch.position.set(tx, 4.6, tz);
      orient(branch, new THREE.Vector3(bx, by, bz));
      g.add(branch);
    }
    const canopy: Array<[number, number, number, number, THREE.Material]> = [
      [0, 6.4, 0, 2.5, leafA],
      [-2.0, 5.7, 0.6, 1.8, leafB],
      [1.9, 5.8, -0.5, 1.9, leafC],
      [0.7, 5.6, 1.8, 1.7, leafB],
      [-0.5, 5.7, -2.0, 1.8, leafA],
      [0.2, 7.5, -0.3, 1.6, leafC],
    ];
    for (const [cx, cy, cz, cr, mat] of canopy) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(cr, 0), mat);
      blob.position.set(tx + cx, cy, tz + cz);
      blob.scale.y = 0.78;
      blob.rotation.y = cx + cz;
      g.add(blob);
    }

    // Warm lantern fruit hanging under the canopy.
    const fruitMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.35, 0.62) });
    const fruits: Array<[number, number, number]> = [
      [-1.9, 4.5, 1.0],
      [1.4, 4.2, 0.8],
      [0.3, 4.7, -1.6],
      [-0.6, 4.1, 2.2],
      [2.3, 4.6, -1.1],
      [-2.4, 4.4, -0.7],
    ];
    for (const [fx, fy, fz] of fruits) {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 4), bark);
      line.position.set(tx + fx, fy + 0.8, tz + fz);
      g.add(line);
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), fruitMat);
      fruit.position.set(tx + fx, fy, tz + fz);
      g.add(fruit);
      const halo = createGlowSprite(new THREE.Color(1.35, 0.85, 0.4), 0.95, 0.45);
      halo.position.set(tx + fx, fy, tz + fz);
      g.add(halo);
      this.addFlicker(halo.material as THREE.SpriteMaterial, 0.4, 0.09, 1.25, fx * 2.1 + fz);
    }

    // A still pond with a rim of pale stones, west of the landing path.
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(1.35, 28),
      (this.pondMat = new THREE.MeshStandardMaterial({ color: 0x1d4c5c, roughness: 0.22, metalness: 0.35, emissive: 0x0d3342, emissiveIntensity: 0.7 })),
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(-1.4, 0.035, 2.8);
    g.add(pond);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19 + (i % 3) * 0.05, 0), paleStone);
      s.position.set(-1.4 + Math.cos(a) * 1.5, 0.11, 2.8 + Math.sin(a) * 1.5);
      s.rotation.set(a, a * 1.3, 0);
      g.add(s);
    }
    const lilyMat = new THREE.MeshStandardMaterial({ color: 0x4f8f6c, roughness: 0.85, flatShading: true });
    for (const [lx, lz, lr] of [
      [-1.75, 2.5, 0.24],
      [-0.95, 3.1, 0.18],
      [-1.5, 3.35, 0.14],
    ] as Array<[number, number, number]>) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(lr, 7), lilyMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(lx, 0.05, lz);
      g.add(pad);
    }
  }

  // ----------------------------------------------------------------- The Veil

  private buildVeil(scene: THREE.Scene, physics: Physics, def: IslandDef): void {
    const { x: vx, y: vy, z: vz } = def;
    const g = new THREE.Group();
    g.name = 'landmark:veil';
    g.position.set(vx, vy, vz);
    scene.add(g);

    const stone = new THREE.MeshStandardMaterial({ color: 0x4a4a80, roughness: 0.86, metalness: 0.08, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x292850, roughness: 0.9, flatShading: true });
    const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 1.7, 2.0), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const violetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.6, 1.9), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

    // Two tall listening-spires flank the door.
    for (const [side, yaw] of [
      [-1, 0.4],
      [1, -0.3],
    ] as Array<[number, number]>) {
      const lx = side * 3.05;
      const lz = -0.45;
      const spire = new THREE.Mesh(new THREE.BoxGeometry(0.62, 5.4, 0.62), stone);
      spire.position.set(lx, 2.7, lz);
      spire.rotation.y = yaw;
      g.add(spire);
      physics.addFixedCuboid(vx + lx, vy + 2.7, vz + lz, 0.31, 2.7, 0.31, yaw);
      const broken = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.44), dark);
      broken.position.set(lx + 0.06 * side, 5.62, lz);
      broken.rotation.set(0.16, yaw + 0.5, -0.12 * side);
      g.add(broken);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.7), dark);
      band.position.set(lx, 2.4, lz);
      band.rotation.y = yaw;
      g.add(band);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), cyanMat);
      tip.position.set(lx, 6.05, lz);
      tip.scale.set(0.8, 1.5, 0.8);
      g.add(tip);
      const halo = createGlowSprite(new THREE.Color(0.42, 1.15, 1.4), 1.2, 0.42);
      halo.position.set(lx, 6.05, lz);
      g.add(halo);
      this.addFlicker(halo.material as THREE.SpriteMaterial, 0.34, 0.08, 1.3, side * 1.4);
    }

    // Broken colonnade behind the ring.
    const stubs: Array<[number, number, number]> = [
      [-1.6, -3.25, 1.1],
      [0, -3.85, 2.0],
      [1.6, -3.25, 0.7],
    ];
    for (const [lx, lz, h] of stubs) {
      const stub = new THREE.Mesh(new THREE.BoxGeometry(0.5, h, 0.5), stone);
      stub.position.set(lx, h / 2, lz);
      stub.rotation.y = lx * 0.3;
      g.add(stub);
      physics.addFixedCuboid(vx + lx, vy + h / 2, vz + lz, 0.25, h / 2, 0.25, lx * 0.3);
    }
    const capital = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.18, 0.78), dark);
    capital.position.set(0, 2.09, -3.85);
    g.add(capital);
    const fallen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.1, 0.46), stone);
    fallen.position.set(2.25, 0.24, -3.35);
    fallen.rotation.z = 1.35;
    fallen.rotation.y = 0.6;
    g.add(fallen);

    // Faint rings in the stone behind the dais.
    for (const [radius, tube] of [
      [1.55, 0.03],
      [2.0, 0.02],
    ] as Array<[number, number]>) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 44), violetMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.03, -2.1);
      g.add(ring);
    }
  }

  update(dt: number, time: number, playerPos: THREE.Vector3 | null): void {
    for (const f of this.flickers) {
      f.mat.opacity = f.base + f.amp * Math.sin(time * f.speed + f.phase);
    }
    if (this.pondMat) {
      this.pondMat.emissiveIntensity = 0.62 + 0.14 * Math.sin(time * 0.8);
    }
    if (this.eye) {
      const eye = this.eye;
      const near = playerPos ? Math.hypot(playerPos.x - eye.pos.x, playerPos.y - eye.pos.y + 0.9, playerPos.z - eye.pos.z) < 6.4 : false;
      eye.open = damp(eye.open, near ? 1 : 0, near ? 2.6 : 1.4, dt);
      const lidScale = 1 - 0.955 * eye.open;
      for (const lid of eye.lids) lid.scale.y = lidScale;
      eye.pupilMat.opacity = 0.3 + 0.62 * eye.open;
      eye.haloMat.opacity = 0.1 + 0.42 * eye.open;
      eye.halo.scale.setScalar(1.9 + 0.9 * eye.open + Math.sin(time * 2.0) * 0.08);
    }
  }
}
