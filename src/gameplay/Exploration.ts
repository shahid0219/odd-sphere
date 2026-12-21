import * as THREE from 'three';
import gsap from 'gsap';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import type { Physics } from '../physics/Physics';
import type { SaveStore } from '../game/SaveStore';
import type { IslandDef } from '../game/config';
import { createGlowSprite } from '../utils/textures';
import { createRng } from '../utils/rng';
import { TAU, damp } from '../utils/math';
import {
  THRESHOLD_LAYOUT as L,
  THRESHOLD_REWARD_ID,
  THRESHOLD_REWARD_NAME,
  THRESHOLD_REWARD_TEXT,
  THRESHOLD_SECRET_DOOR_ID,
} from '../world/thresholdLayout';
import { KEEPSAKES } from '../story/Story';

interface RelicDef {
  id: string;
  island: string;
  x: number;
  y: number;
  z: number;
  speaker: string;
  text: string;
}

interface SwitchDef {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  doors: string[];
  platforms: string[];
  /** Interaction radius. Defaults to 2.8. */
  radius?: number;
}

interface DoorDef {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  depth: number;
}

interface PlatformDef {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  startY: number;
  endY: number;
}

interface RelicItem {
  def: RelicDef;
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.SpriteMaterial;
  halo: THREE.Sprite;
  core: THREE.Mesh;
  collected: boolean;
  phase: number;
}

interface ShrineItem {
  id: string;
  mesh: THREE.Mesh;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  activated: boolean;
  phase: number;
}

interface SwitchItem {
  def: SwitchDef;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  activated: boolean;
  phase: number;
  proximity: number;
}

interface DoorItem {
  def: DoorDef;
  mesh: THREE.Mesh;
  collider: ReturnType<Physics['addFixedCuboid']>;
  open: boolean;
}

interface PlatformItem {
  def: PlatformDef;
  mesh: THREE.Mesh;
  collider: ReturnType<Physics['addFixedCuboid']>;
  raised: boolean;
  progress: number;
}

interface RewardItem {
  group: THREE.Group;
  star: THREE.Mesh;
  starMat: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  rings: THREE.Mesh[];
  ringMats: THREE.MeshBasicMaterial[];
  light: THREE.PointLight;
  beam: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  found: boolean;
  awake: number;
  baseStarY: number;
}

export class Exploration {
  private relics: RelicItem[] = [];
  private switches: SwitchItem[] = [];
  private shrines: ShrineItem[] = [];
  private doors = new Map<string, DoorItem>();
  private platforms = new Map<string, PlatformItem>();
  private prompt: { type: 'switch' | 'shrine'; id: string; label: string } | null = null;
  private reward: RewardItem | null = null;
  private shrineBeaconMat: THREE.MeshBasicMaterial | null = null;
  private chamberBeacon: THREE.Mesh | null = null;
  private chamberBeaconMat: THREE.MeshBasicMaterial | null = null;

  constructor(
    scene: THREE.Scene,
    physics: Physics,
    islands: IslandDef[],
    private save: SaveStore,
    private events: EventBus,
    private audio: AudioEngine,
  ) {
    const rng = createRng(7711);
    const relicDefs = this.buildRelicDefs(islands);
    const switchDefs = this.buildSwitchDefs(islands);
    const doorDefs = this.buildDoorDefs();
    const platformDefs = this.buildPlatformDefs(islands);

    // Relics.
    const coreGeo = new THREE.OctahedronGeometry(0.16, 0);
    const haloColor = new THREE.Color(1.5, 0.9, 2.0);
    for (const def of relicDefs) {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);
      const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.1) });
      const core = new THREE.Mesh(coreGeo, coreMat);
      group.add(core);
      const halo = createGlowSprite(haloColor.clone(), 1.6, 0.55);
      group.add(halo);
      scene.add(group);
      const collected = this.save.relics.includes(def.id);
      const item: RelicItem = {
        def,
        group,
        coreMat,
        haloMat: halo.material as THREE.SpriteMaterial,
        halo,
        core,
        collected,
        phase: rng() * TAU,
      };
      if (collected) {
        item.group.visible = false;
      }
      this.relics.push(item);
    }

    // Doors.
    for (const def of doorDefs) {
      this.spawnDoor(scene, physics, def);
    }

    // Platforms.
    for (const def of platformDefs) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x3a3860, roughness: 0.85, metalness: 0.08, flatShading: true, emissive: 0x101a30, emissiveIntensity: 0.45 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height, def.depth), mat);
      mesh.position.set(def.x, def.startY, def.z);
      scene.add(mesh);
      // A thin inlaid ring so the raised platform reads as Threshold stone.
      const inlayMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.15, 1.4), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const inlay = new THREE.Mesh(new THREE.TorusGeometry(def.width * 0.3, 0.025, 6, 28), inlayMat);
      inlay.rotation.x = Math.PI / 2;
      inlay.position.y = def.height / 2 + 0.012;
      mesh.add(inlay);
      const collider = physics.addFixedCuboid(def.x, def.startY, def.z, def.width / 2, def.height / 2, def.depth / 2);
      collider.setEnabled(false);
      const item: PlatformItem = { def, mesh, collider, raised: false, progress: 0 };
      this.platforms.set(def.id, item);
      if (this.save.platforms.includes(def.id)) this.raisePlatform(def.id, false);
    }

    // Threshold's sanctuary, span, tower and hidden vault are built as one set,
    // together with the mechanism that wakes them.
    const threshold = islands.find((i) => i.id === 'threshold');
    if (threshold) this.buildThreshold(scene, physics, rng);

    // Switches (the hidden tower switch was already added by buildThreshold).
    for (const def of switchDefs) {
      this.spawnSwitch(scene, def, rng() * TAU);
    }
  }

  // ------------------------------------------------------- Threshold ---- //

  private spawnDoor(scene: THREE.Scene, physics: Physics, def: DoorDef): DoorItem {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a2458, roughness: 0.85, metalness: 0.1, flatShading: true, emissive: 0x14103a, emissiveIntensity: 0.45 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height, def.depth), mat);
    mesh.position.set(def.x, def.y + def.height / 2, def.z);
    mesh.rotation.y = def.yaw;
    scene.add(mesh);
    const collider = physics.addFixedCuboid(def.x, def.y + def.height / 2, def.z, def.width / 2, def.height / 2, def.depth / 2, def.yaw);
    const item: DoorItem = { def, mesh, collider, open: false };
    this.doors.set(def.id, item);
    if (this.save.secrets.includes(def.id)) this.openDoor(def.id, false);
    return item;
  }

  private spawnSwitch(scene: THREE.Scene, def: SwitchDef, phase: number): SwitchItem {
    const padGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.12, 16);
    const ringGeo = new THREE.TorusGeometry(0.52, 0.04, 6, 32);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.2, 1.9), transparent: true, opacity: 0.75 });
    const mesh = new THREE.Mesh(padGeo, mat);
    mesh.position.set(def.x, def.y, def.z);
    scene.add(mesh);
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.4, 2.1), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(def.x, def.y + 0.08, def.z);
    scene.add(ring);
    const item: SwitchItem = {
      def,
      mesh,
      mat,
      ring,
      ringMat,
      activated: this.save.switches.includes(def.id),
      phase,
      proximity: 0,
    };
    this.switches.push(item);
    if (item.activated) this.applySwitch(item, false);
    return item;
  }

  private buildThreshold(scene: THREE.Scene, physics: Physics, rng: ReturnType<typeof createRng>): void {
    const stone = new THREE.MeshStandardMaterial({ color: 0x55516f, roughness: 0.88, metalness: 0.06, flatShading: true, emissive: 0x14122a, emissiveIntensity: 0.35 });
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x33304f, roughness: 0.92, metalness: 0.04, flatShading: true, emissive: 0x0d0c1e, emissiveIntensity: 0.3 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b3958, roughness: 0.9, metalness: 0.05, flatShading: true });
    const runeCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.18, 0.78, 1.18), transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const runeViolet = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.34, 1.2), transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

    const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number, mat: THREE.Material, collide = true, yaw = 0): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = yaw;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      if (collide) physics.addFixedCuboid(x, y, z, hx, hy, hz, yaw);
      return mesh;
    };
    const glowBar = (x: number, y: number, z: number, hx: number, hy: number, hz: number, mat: THREE.Material, yaw = 0): THREE.Mesh => {
      return box(x, y, z, hx, hy, hz, mat, false, yaw);
    };
    const floorRing = (x: number, y: number, z: number, radius: number, mat: THREE.Material): THREE.Mesh => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.028, 6, 40), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, y, z);
      scene.add(ring);
      return ring;
    };

    // ---------------------------------------------------- Shrine sanctuary ---
    // A fully enclosed stone room. Its only entrance is the Threshold door.
    const s = L.shrine;
    const sFloorTop = s.floorTop;
    const sWallTop = sFloorTop + s.height;
    const sCx = (s.minX + s.maxX) / 2;
    const sCz = (s.minZ + s.maxZ) / 2;
    const sHx = (s.maxX - s.minX) / 2;
    const sHz = (s.maxZ - s.minZ) / 2;
    const sMidY = sFloorTop + s.height / 2;
    const sT = s.wall;

    // Foundation slab, roof and four walls.
    box(sCx, sFloorTop - 0.15, sCz, sHx, 0.15, sHz, floorMat);
    box(sCx, sWallTop + s.roof / 2, sCz, sHx, s.roof / 2, sHz, stone);
    box(sCx, sMidY, s.minZ + sT / 2, sHx, s.height / 2, sT / 2, stone);
    box(sCx, sMidY, s.maxZ - sT / 2, sHx, s.height / 2, sT / 2, stone);
    box(s.minX + sT / 2, sMidY, sCz, sT / 2, s.height / 2, (s.maxZ - s.minZ - 2 * sT) / 2, stone);
    // East wall with the shrine doorway.
    const eastX = s.maxX - sT / 2;
    const doorMinZ = s.centerZ - s.openingHalf;
    const doorMaxZ = s.centerZ + s.openingHalf;
    box(eastX, sMidY, (s.minZ + doorMinZ) / 2, sT / 2, s.height / 2, (doorMinZ - s.minZ) / 2, stone);
    box(eastX, sMidY, (doorMaxZ + s.maxZ) / 2, sT / 2, s.height / 2, (s.maxZ - doorMaxZ) / 2, stone);
    const sLintelBottom = sFloorTop + s.openingHeight;
    const sLintelH = sWallTop - sLintelBottom;
    box(eastX, sLintelBottom + sLintelH / 2, s.centerZ, sT / 2, sLintelH / 2, s.openingHalf, stone);

    this.spawnDoor(scene, physics, {
      id: 'door:threshold',
      x: s.door.x,
      y: s.door.y,
      z: s.door.z,
      yaw: s.door.yaw,
      width: s.door.width,
      height: s.door.height,
      depth: s.door.depth,
    });

    // Stone frame bars around the doorway on the outside face.
    glowBar(s.maxX + 0.015, sFloorTop + s.openingHeight / 2, doorMinZ - 0.08, 0.03, s.openingHeight / 2, 0.05, runeViolet);
    glowBar(s.maxX + 0.015, sFloorTop + s.openingHeight / 2, doorMaxZ + 0.08, 0.03, s.openingHeight / 2, 0.05, runeViolet);
    glowBar(s.maxX + 0.015, sFloorTop + s.openingHeight + 0.06, s.centerZ, 0.03, 0.05, s.openingHalf + 0.13, runeViolet);

    // Shrine pedestal.
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.66, 0.8, 10), stone);
    pedestal.position.set(s.shrine.x, sFloorTop + 0.4, s.shrine.z);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    scene.add(pedestal);
    physics.addFixedCylinder(s.shrine.x, sFloorTop + 0.4, s.shrine.z, 0.4, 0.62);
    floorRing(s.shrine.x, sFloorTop + 0.025, s.shrine.z, 0.78, runeViolet);

    const shrineMat = new THREE.MeshStandardMaterial({ color: 0x9a7bff, roughness: 0.4, metalness: 0.2, emissive: 0x4a2a8a, emissiveIntensity: 0.8, flatShading: true });
    const shrineMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), shrineMat);
    shrineMesh.position.set(s.shrine.x, s.shrine.y, s.shrine.z);
    scene.add(shrineMesh);
    const shrineHalo = createGlowSprite(new THREE.Color(1.6, 1.0, 2.4), 2.0, 0.6);
    shrineHalo.position.set(s.shrine.x, s.shrine.y, s.shrine.z);
    scene.add(shrineHalo);
    const shrine: ShrineItem = {
      id: 'shrine:threshold:dash',
      mesh: shrineMesh,
      halo: shrineHalo,
      haloMat: shrineHalo.material as THREE.SpriteMaterial,
      activated: this.save.abilities.includes('dash'),
      phase: 0,
    };
    if (shrine.activated) {
      shrineMesh.visible = false;
      shrineHalo.visible = false;
    }
    this.shrines.push(shrine);

    // Faint violet beacon above the sanctuary roof marks the sealed shrine.
    const shrineBeamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.65, 2.1), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const shrineBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.42, 5.2, 10, 1, true), shrineBeamMat);
    shrineBeam.position.set(sCx, sWallTop + s.roof + 2.55, sCz);
    scene.add(shrineBeam);
    this.shrineBeaconMat = shrineBeamMat;

    // Interior wall runes give the small room a calm focus.
    box(s.minX + sT + 0.02, 1.7, s.centerZ, 0.025, 0.72, 0.04, runeViolet, false);
    box(sCx, 2.6, s.minZ + sT + 0.02, 0.035, 0.35, 0.025, runeViolet, false);
    // Purple accent light inside.
    const shrineLight = new THREE.PointLight(0xb08cff, 6, 7, 2);
    shrineLight.position.set(s.centerX, 2.3, s.centerZ);
    scene.add(shrineLight);

    // ----------------------------------------------------- Hidden star vault ---
    // A sealed room hanging partly over the north rim, with one door. No
    // walls or roof gaps allow entry around the door.
    const c = L.chamber;
    const cFloorTop = c.floorTop;
    const cWallTop = cFloorTop + c.height;
    const cCx = (c.minX + c.maxX) / 2;
    const cCz = (c.minZ + c.maxZ) / 2;
    const cHx = (c.maxX - c.minX) / 2;
    const cHz = (c.maxZ - c.minZ) / 2;
    const cMidY = cFloorTop + c.height / 2;
    const cT = c.wall;

    box(cCx, cFloorTop - 0.15, cCz, cHx, 0.15, cHz, floorMat);
    box(cCx, cWallTop + c.roof / 2, cCz, cHx, c.roof / 2, cHz, stone);
    box(cCx, cMidY, c.minZ + cT / 2, cHx, c.height / 2, cT / 2, stone);
    box(c.minX + cT / 2, cMidY, cCz, cT / 2, c.height / 2, (c.maxZ - c.minZ - 2 * cT) / 2, stone);
    box(c.maxX - cT / 2, cMidY, cCz, cT / 2, c.height / 2, (c.maxZ - c.minZ - 2 * cT) / 2, stone);
    // South/front wall with the only doorway.
    const frontZ = c.maxZ - cT / 2;
    const vaultDoorMinX = c.centerX - c.openingHalf;
    const vaultDoorMaxX = c.centerX + c.openingHalf;
    box((c.minX + vaultDoorMinX) / 2, cMidY, frontZ, (vaultDoorMinX - c.minX) / 2, c.height / 2, cT / 2, stone);
    box((vaultDoorMaxX + c.maxX) / 2, cMidY, frontZ, (c.maxX - vaultDoorMaxX) / 2, c.height / 2, cT / 2, stone);
    const cLintelBottom = cFloorTop + c.openingHeight;
    const cLintelH = cWallTop - cLintelBottom;
    box(c.centerX, cLintelBottom + cLintelH / 2, frontZ, c.openingHalf, cLintelH / 2, cT / 2, stone);
    // Front frame glow.
    glowBar(vaultDoorMinX - 0.08, cFloorTop + c.openingHeight / 2, c.maxZ + 0.015, 0.055, c.openingHeight / 2, 0.03, runeCyan);
    glowBar(vaultDoorMaxX + 0.08, cFloorTop + c.openingHeight / 2, c.maxZ + 0.015, 0.055, c.openingHeight / 2, 0.03, runeCyan);
    glowBar(c.centerX, cFloorTop + c.openingHeight + 0.06, c.maxZ + 0.015, c.openingHalf + 0.13, 0.05, 0.03, runeCyan);

    this.spawnDoor(scene, physics, {
      id: THRESHOLD_SECRET_DOOR_ID,
      x: c.door.x,
      y: c.door.y,
      z: c.door.z,
      yaw: c.door.yaw,
      width: c.door.width,
      height: c.door.height,
      depth: c.door.depth,
    });

    this.reward = this.createReward(scene, physics, stone, darkStone, runeViolet);
    const vaultLight = new THREE.PointLight(0x9f92ff, 3.5, 7.5, 2);
    vaultLight.position.set(c.centerX, 2.3, c.centerZ);
    scene.add(vaultLight);

    // Beacon over the vault appears only after the secret switch opens it.
    const vaultBeamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.4, 1.9), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.chamberBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.46, 5.4, 10, 1, true), vaultBeamMat);
    this.chamberBeacon.position.set(c.centerX, cWallTop + c.roof + 2.65, c.centerZ);
    this.chamberBeacon.visible = false;
    scene.add(this.chamberBeacon);
    this.chamberBeaconMat = vaultBeamMat;

    // ------------------------------------------- Resonance Span and tower ---
    // A roofed stone span with a real broken floor. Headroom is too low for a
    // jump, and the sealed zone prevents gravity inversion. The far end is a
    // closed stone tower whose only entrance is the doorway from the span.
    const sp = L.span;
    const zMid = sp.z;
    const innerHalf = sp.innerHalf;
    const spT = sp.wall;
    const outerHalf = innerHalf + spT;
    const spFloorTop = sp.floorTop;
    const roofBottom = spFloorTop + sp.headroom;
    const roofTop = roofBottom + sp.roof;
    const t = sp.tower;
    const tT = t.wall;
    const tCx = (t.minX + t.maxX) / 2;
    const tCz = (t.minZ + t.maxZ) / 2;
    const tHx = (t.maxX - t.minX) / 2;
    const tHz = (t.maxZ - t.minZ) / 2;
    const tWallTop = spFloorTop + t.height;
    const tMidY = spFloorTop + t.height / 2;

    // Near floor slab ends at the broken edge. The gap is empty air.
    const nearLen = sp.nearEdgeX - sp.entranceX;
    box(sp.entranceX + nearLen / 2, spFloorTop - 0.14, zMid, nearLen / 2, 0.14, outerHalf, floorMat);
    // Side walls and roof continue across the gap into the tower wall.
    const corridorLen = t.minX - sp.entranceX;
    const corridorCx = sp.entranceX + corridorLen / 2;
    const corridorH = roofTop - spFloorTop;
    box(corridorCx, spFloorTop + corridorH / 2, zMid - outerHalf + spT / 2, corridorLen / 2, corridorH / 2, spT / 2, stone);
    box(corridorCx, spFloorTop + corridorH / 2, zMid + outerHalf - spT / 2, corridorLen / 2, corridorH / 2, spT / 2, stone);
    box(corridorCx, (roofBottom + roofTop) / 2, zMid, corridorLen / 2, sp.roof / 2, outerHalf, stone);

    // Tower floor, roof and walls.
    box(tCx, spFloorTop - 0.15, tCz, tHx, 0.15, tHz, floorMat);
    box(tCx, tWallTop + t.roof / 2, tCz, tHx, t.roof / 2, tHz, stone);
    box(t.maxX - tT / 2, tMidY, tCz, tT / 2, t.height / 2, (t.maxZ - t.minZ - 2 * tT) / 2 + tT, stone);
    box(tCx, tMidY, t.minZ + tT / 2, tHx, t.height / 2, tT / 2, stone);
    box(tCx, tMidY, t.maxZ - tT / 2, tHx, t.height / 2, tT / 2, stone);
    const westX = t.minX + tT / 2;
    const openMinZ = zMid - innerHalf;
    const openMaxZ = zMid + innerHalf;
    box(westX, tMidY, (t.minZ + openMinZ) / 2, tT / 2, t.height / 2, (openMinZ - t.minZ) / 2, stone);
    box(westX, tMidY, (openMaxZ + t.maxZ) / 2, tT / 2, t.height / 2, (t.maxZ - openMaxZ) / 2, stone);
    const towerLintelBottom = spFloorTop + sp.headroom;
    const towerLintelH = tWallTop - towerLintelBottom;
    box(westX, towerLintelBottom + towerLintelH / 2, zMid, tT / 2, towerLintelH / 2, innerHalf, stone);

    // Interior lights so the corridor roof and tower stone read clearly.
    const corridorLight = new THREE.PointLight(0x7fd8ff, 5.5, 8, 2);
    corridorLight.position.set((sp.entranceX + t.minX) / 2, 1.75, zMid);
    scene.add(corridorLight);
    const towerLight = new THREE.PointLight(0xb59aff, 6.5, 9, 2);
    towerLight.position.set(tCx, 2.2, zMid);
    scene.add(towerLight);

    // Broken floor teeth at both edges of the gap (decorative, no collision).
    box(sp.nearEdgeX - 0.05, spFloorTop - 0.18, zMid - 0.72, 0.09, 0.16, 0.24, darkStone, false);
    box(sp.nearEdgeX - 0.03, spFloorTop - 0.2, zMid + 0.55, 0.07, 0.13, 0.31, darkStone, false);
    box(t.minX + 0.04, spFloorTop - 0.17, zMid - 0.6, 0.08, 0.15, 0.28, darkStone, false);
    box(t.minX + 0.03, spFloorTop - 0.2, zMid + 0.68, 0.07, 0.12, 0.22, darkStone, false);

    // Resonance seal runes at the span entrance and over the gap.
    glowBar(sp.entranceX + 0.04, 1.15, zMid - innerHalf + 0.025, 0.035, 0.85, 0.025, runeCyan);
    glowBar(sp.entranceX + 0.04, 1.15, zMid + innerHalf - 0.025, 0.035, 0.85, 0.025, runeCyan);
    glowBar(sp.entranceX + 0.04, roofBottom - 0.18, zMid, 0.035, 0.035, innerHalf, runeCyan);
    floorRing(sp.entranceX + 0.55, spFloorTop + 0.02, zMid, 0.7, runeViolet);
    for (const rx of [sp.nearEdgeX - 0.45, t.minX + 0.45]) {
      glowBar(rx, roofBottom - 0.06, zMid, 0.03, 0.03, innerHalf - 0.12, runeViolet);
    }
    // Tower interior rune anchor behind the switch.
    glowBar(t.maxX - tT - 0.02, 2.0, zMid, 0.025, 0.9, 0.045, runeViolet, 0);
    floorRing(sp.switch.x, spFloorTop + 0.02, sp.switch.z, 0.56, runeCyan);

    const secretSwitchDef: SwitchDef = {
      id: 'switch:threshold:secret',
      x: sp.switch.x,
      y: sp.switch.y,
      z: sp.switch.z,
      label: 'Open the hidden way',
      doors: [THRESHOLD_SECRET_DOOR_ID],
      platforms: [],
      radius: sp.switch.radius,
    };
    this.spawnSwitch(scene, secretSwitchDef, rng() * TAU);
  }

  private createReward(
    scene: THREE.Scene,
    physics: Physics,
    stone: THREE.Material,
    darkStone: THREE.Material,
    runeMat: THREE.MeshBasicMaterial,
  ): RewardItem {
    const def = L.chamber.reward;
    const group = new THREE.Group();
    group.name = 'quiet-star';
    group.position.set(def.x, def.y, def.z);
    scene.add(group);

    // Altar pedestal.
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.66, 0.82, 10), stone);
    pedestal.position.y = 0.41;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    group.add(pedestal);
    physics.addFixedCylinder(def.x, def.y + 0.41, def.z, 0.41, 0.58);

    // Inscribed stele on the back wall: three short bars read as carved lines.
    const stele = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.1), darkStone);
    stele.position.set(0, 0.7, -0.72);
    group.add(stele);
    const steleRunes = [
      { x: 0, y: 1.18, w: 0.36 },
      { x: 0, y: 0.92, w: 0.48 },
      { x: 0, y: 0.66, w: 0.28 },
    ];
    for (const r of steleRunes) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.035, 0.025), runeMat);
      bar.position.set(r.x, r.y, -0.665);
      group.add(bar);
    }

    const baseStarY = 1.32;
    const starMat = new THREE.MeshStandardMaterial({
      color: 0x27204a,
      roughness: 0.35,
      metalness: 0.3,
      emissive: 0xb78cff,
      emissiveIntensity: 0.35,
      flatShading: true,
    });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.27, 0), starMat);
    star.position.y = baseStarY;
    star.scale.set(1, 1.5, 1);
    group.add(star);

    const halo = createGlowSprite(new THREE.Color(1.5, 0.95, 2.1), 1.9, 0.2);
    halo.position.y = baseStarY;
    group.add(halo);

    const ringMats: THREE.MeshBasicMaterial[] = [];
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.9, 0.75, 2.0),
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46 + i * 0.11, 0.018, 6, 36), rm);
      ring.position.y = baseStarY + (i - 1) * 0.05;
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.35;
      ring.rotation.y = i * 0.6;
      group.add(ring);
      rings.push(ring);
      ringMats.push(rm);
    }

    const light = new THREE.PointLight(0xffc98a, 0, 11, 2);
    light.position.set(0, baseStarY + 0.3, 0);
    group.add(light);

    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.25, 0.9, 0.55),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.34, 9.0, 12, 1, true), beamMat);
    beam.position.y = baseStarY + 4.5;
    beam.visible = false;
    group.add(beam);

    const found = this.save.secrets.includes(THRESHOLD_REWARD_ID);
    const item: RewardItem = {
      group,
      star,
      starMat,
      halo,
      haloMat: halo.material as THREE.SpriteMaterial,
      rings,
      ringMats,
      light,
      beam,
      beamMat,
      found,
      awake: found ? 1 : 0,
      baseStarY,
    };
    this.applyRewardStatic(item, found);
    return item;
  }

  private applyRewardStatic(item: RewardItem, found: boolean): void {
    item.starMat.color.set(found ? 0x8a6cff : 0x27204a);
    item.starMat.emissive.set(found ? 0xffc47a : 0xb78cff);
    item.starMat.emissiveIntensity = found ? 2.6 : 0.35;
    item.haloMat.color.set(found ? new THREE.Color(1.7, 1.1, 0.62) : new THREE.Color(1.5, 0.95, 2.1));
    item.haloMat.opacity = found ? 0.56 : 0.2;
    for (const rm of item.ringMats) {
      rm.color.set(found ? new THREE.Color(1.6, 1.05, 0.55) : new THREE.Color(0.9, 0.75, 2.0));
      rm.opacity = found ? 0.74 : 0.18;
    }
    item.light.color.set(found ? 0xffc98a : 0xa98bff);
    item.light.intensity = found ? 14 : 0;
    item.beam.visible = found;
    item.beamMat.opacity = found ? 0.12 : 0;
  }

  // ----------------------------------------------------------- Defs ----- //

  private buildRelicDefs(islands: IslandDef[]): RelicDef[] {
    return islands.map((isle, index) => {
      const angle = index * 1.1;
      const rr = isle.radius * 0.55;
      let x = isle.x + Math.cos(angle) * rr;
      let z = isle.z + Math.sin(angle) * rr;
      let y = isle.y + 1.0;
      if (isle.id === 'watcher') {
        // Hidden under the island: needs inverted gravity.
        y = isle.y - isle.depth - 0.6;
        x = isle.x;
        z = isle.z;
      } else if (isle.id === 'veil') {
        y = isle.y + 2.6;
      } else if (isle.id === 'garden') {
        y = isle.y + 4.2;
        x = isle.x - 5.5;
        z = isle.z - 4.0;
      }
      const keepsake = KEEPSAKES[isle.id];
      return {
        id: `relic:${isle.id}`,
        island: isle.id,
        x,
        y,
        z,
        speaker: keepsake?.speaker ?? 'A keepsake',
        text: keepsake?.text ?? 'Something small, kept safe.',
      };
    });
  }

  /** Threshold is the only island with machinery; the rest are places, not puzzles. */
  private buildSwitchDefs(_islands: IslandDef[]): SwitchDef[] {
    return [
      {
        id: 'switch:threshold',
        x: 1.14,
        y: 0.06,
        z: 2.94,
        label: 'Wake the Threshold mechanism',
        doors: ['door:threshold'],
        platforms: ['platform:threshold'],
        radius: 2.2,
      },
    ];
  }

  /** The Threshold sanctuary door is built together with the sanctuary in buildThreshold. */
  private buildDoorDefs(): DoorDef[] {
    return [];
  }

  private buildPlatformDefs(_islands: IslandDef[]): PlatformDef[] {
    return [
      {
        id: 'platform:threshold',
        x: L.platform.x,
        y: 0,
        z: L.platform.z,
        width: 2.4,
        depth: 2.4,
        height: 0.35,
        startY: -2.2,
        endY: 0.18,
      },
    ];
  }

  // ----------------------------------------------------------- Update --- //

  private switchRadius(def: SwitchDef): number {
    return def.radius ?? 2.8;
  }

  private movePlatform(item: PlatformItem, y: number): void {
    item.mesh.position.y = y;
    // Rapier colliders inherit their fixed body's transform. Move the body,
    // not the collider's local offset, so mesh and collision always agree.
    item.collider.parent()?.setTranslation({ x: item.def.x, y, z: item.def.z }, true);
  }

  update(dt: number, time: number, playerPos: THREE.Vector3 | null): void {
    // Shrines.
    for (const item of this.shrines) {
      if (item.activated) continue;
      const t = time * 1.4 + item.phase;
      item.mesh.rotation.y = t * 0.9;
      item.mesh.position.y = L.shrine.shrine.y + Math.sin(t) * 0.08;
      item.halo.position.y = item.mesh.position.y;
      item.haloMat.opacity = 0.45 + 0.2 * Math.sin(t * 2.2);
      item.halo.scale.setScalar(1.6 + 0.3 * Math.sin(t * 2.0));
    }
    if (this.shrineBeaconMat) {
      const unlocked = this.save.abilities.includes('dash');
      this.shrineBeaconMat.opacity = (unlocked ? 0.05 : 0.1) + 0.035 * Math.sin(time * 1.6);
    }

    // Relics.
    for (const item of this.relics) {
      if (item.collected) continue;
      const t = time * 1.4 + item.phase;
      item.group.position.y = item.def.y + Math.sin(t) * 0.12;
      item.core.rotation.y = t * 0.9;
      item.haloMat.opacity = 0.35 + 0.2 * Math.sin(t * 2.2);
      item.halo.scale.setScalar(1.3 + 0.25 * Math.sin(t * 2.0));

      if (!playerPos) continue;
      const dist = Math.hypot(playerPos.x - item.def.x, playerPos.z - item.def.z);
      const dy = Math.abs(playerPos.y - item.def.y);
      if (dist < 1.15 && dy < 1.6) this.collectRelic(item);
    }

    // Switches.
    for (const item of this.switches) {
      const t = time * 1.6 + item.phase;
      const pulse = 0.5 + 0.5 * Math.sin(t);
      item.mat.opacity = item.activated ? 0.95 : 0.55 + pulse * 0.2;
      item.ring.scale.setScalar(1 + pulse * 0.08 + item.proximity * 0.25);
      item.ringMat.opacity = item.activated ? 0.85 : 0.35 + item.proximity * 0.35;

      if (!playerPos) {
        item.proximity = damp(item.proximity, 0, 4, dt);
        continue;
      }
      const dist = Math.hypot(playerPos.x - item.def.x, playerPos.z - item.def.z);
      const dy = Math.abs(playerPos.y - item.def.y);
      const target = dist < this.switchRadius(item.def) && dy < 1.6 ? 1 : 0;
      item.proximity = damp(item.proximity, target, 5, dt);
    }

    // Platforms rise.
    for (const item of this.platforms.values()) {
      if (!item.raised) continue;
      if (item.progress >= 1) continue;
      item.progress = Math.min(1, item.progress + dt / 1.1);
      const y = item.def.startY + (item.def.endY - item.def.startY) * item.progress;
      this.movePlatform(item, y);
      if (item.progress >= 0.92 && !item.collider.isEnabled()) item.collider.setEnabled(true);
    }

    // Hidden star reward and the vault beacon.
    if (this.reward) {
      const r = this.reward;
      r.awake = damp(r.awake, r.found ? 1 : 0, 3.2, dt);
      const t = time;
      r.star.position.y = r.baseStarY + Math.sin(t * 1.3) * 0.06;
      r.star.rotation.y += dt * (0.35 + r.awake * 0.9);
      r.halo.position.y = r.star.position.y;
      r.starMat.emissiveIntensity = 0.35 + r.awake * (2.1 + 0.35 * Math.sin(t * 3.0));
      r.haloMat.opacity = 0.2 + r.awake * (0.34 + 0.1 * Math.sin(t * 2.2));
      r.halo.scale.setScalar(1.9 + r.awake * 0.55 * (0.5 + 0.5 * Math.sin(t * 2.0)));
      r.rings.forEach((ring, i) => {
        ring.rotation.z += dt * (0.25 + r.awake * (0.55 + i * 0.18));
        ring.rotation.x = Math.PI / 2 + (i - 1) * 0.35 + Math.sin(t * 0.8 + i) * 0.08;
      });
      r.ringMats.forEach((rm, i) => {
        rm.opacity = 0.18 + r.awake * (0.46 + 0.1 * Math.sin(t * 2.1 + i * 1.1));
      });
      r.light.intensity = r.awake * (13 + 3 * Math.sin(t * 2.4));
      r.beamMat.opacity = r.awake * (0.1 + 0.03 * Math.sin(t * 1.7));
      r.beam.visible = r.awake > 0.01;

      if (!r.found && playerPos) {
        const dist = Math.hypot(playerPos.x - L.chamber.reward.x, playerPos.z - L.chamber.reward.z);
        const dy = Math.abs(playerPos.y - (L.chamber.reward.y + 1.0));
        if (dist < 1.45 && dy < 2.2) this.discoverReward(r);
      }
    }
    const secretDoorOpen = this.doors.get(THRESHOLD_SECRET_DOOR_ID)?.open ?? false;
    if (this.chamberBeacon && this.chamberBeaconMat) {
      this.chamberBeacon.visible = secretDoorOpen;
      if (secretDoorOpen) {
        const found = this.reward?.found ?? false;
        this.chamberBeaconMat.color.set(found ? new THREE.Color(1.5, 1.05, 0.58) : new THREE.Color(0.35, 1.4, 1.9));
        this.chamberBeaconMat.opacity = 0.09 + 0.03 * Math.sin(time * 1.8);
      }
    }

    // Prompt selection.
    this.prompt = null;
    if (playerPos) {
      let bestDist = Infinity;
      for (const item of this.switches) {
        if (item.activated) continue;
        const dist = Math.hypot(playerPos.x - item.def.x, playerPos.z - item.def.z);
        const dy = Math.abs(playerPos.y - item.def.y);
        if (dist < this.switchRadius(item.def) && dy < 1.6 && dist < bestDist) {
          bestDist = dist;
          this.prompt = { type: 'switch', id: item.def.id, label: item.def.label };
        }
      }
      for (const item of this.shrines) {
        if (item.activated) continue;
        const dist = Math.hypot(playerPos.x - item.mesh.position.x, playerPos.z - item.mesh.position.z);
        const dy = Math.abs(playerPos.y - item.mesh.position.y);
        if (dist < 2.0 && dy < 1.8 && dist < bestDist) {
          bestDist = dist;
          this.prompt = { type: 'shrine', id: item.id, label: 'Touch the resonance shrine' };
        }
      }
    }
  }

  nearInteractable(playerPos: THREE.Vector3): { type: 'switch' | 'shrine'; id: string; label: string } | null {
    if (!this.prompt) return null;
    if (this.prompt.type === 'shrine') return this.prompt;
    const sw = this.findSwitch(this.prompt.id);
    if (!sw) return null;
    const dist = Math.hypot(playerPos.x - sw.def.x, playerPos.z - sw.def.z);
    if (dist > this.switchRadius(sw.def)) return null;
    return this.prompt;
  }

  tryInteract(playerPos: THREE.Vector3): boolean {
    const interactable = this.nearInteractable(playerPos);
    if (!interactable) return false;
    if (interactable.type === 'shrine') {
      this.unlockShrine(interactable.id);
      return true;
    }
    this.activateSwitch(interactable.id);
    return true;
  }

  private findSwitch(id: string): SwitchItem | undefined {
    return this.switches.find((s) => s.def.id === id);
  }

  /** True inside the sealed Resonance Span where gravity cannot be inverted. */
  inResonanceSpan(pos: THREE.Vector3): boolean {
    const { corridor, tower } = L.span.gravityLock;
    const inBox = (b: { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number }) =>
      pos.x >= b.minX && pos.x <= b.maxX && pos.z >= b.minZ && pos.z <= b.maxZ && pos.y >= b.minY && pos.y <= b.maxY;
    return inBox(corridor) || inBox(tower);
  }

  private activateSwitch(id: string): void {
    const item = this.findSwitch(id);
    if (!item || item.activated) return;
    // Threshold relic gates the first mechanism.
    if (id === 'switch:threshold' && !this.save.relics.includes('relic:threshold')) {
      this.events.emit('switch:activated', { id, label: 'The mechanism is dormant' });
      return;
    }
    item.activated = true;
    this.save.saveSwitch(id);
    this.applySwitch(item, true);
    this.events.emit('switch:activated', { id, label: item.def.label });
  }

  private applySwitch(item: SwitchItem, animate: boolean): void {
    item.mat.color.setRGB(0.9, 2.0, 1.4);
    item.ringMat.color.setRGB(1.2, 2.4, 1.6);
    for (const doorId of item.def.doors) this.openDoor(doorId, animate);
    for (const platformId of item.def.platforms) this.raisePlatform(platformId, animate);
    if (animate) {
      this.audio.resonance();
      gsap.killTweensOf(item.mesh.scale);
      gsap.fromTo(item.mesh.scale, { y: 0.35 }, { y: 1, duration: 0.45, ease: 'back.out(2)' });
    }
  }

  private openDoor(id: string, animate: boolean): void {
    const item = this.doors.get(id);
    if (!item || item.open) return;
    item.open = true;
    this.save.saveSecret(id);
    item.collider.setEnabled(false);
    if (animate) {
      gsap.to(item.mesh.position, { y: item.mesh.position.y - item.def.height - 0.6, duration: 0.9, ease: 'power2.in' });
      this.audio.checkpoint();
    } else {
      item.mesh.position.y -= item.def.height + 0.6;
      item.mesh.visible = false;
    }
    this.events.emit('secret:opened', { id });
  }

  private raisePlatform(id: string, animate: boolean): void {
    const item = this.platforms.get(id);
    if (!item || item.raised) return;
    item.raised = true;
    this.save.savePlatform(id);
    if (!animate) {
      item.progress = 1;
      this.movePlatform(item, item.def.endY);
      item.collider.setEnabled(true);
    } else {
      item.progress = 0;
      this.audio.bridgeRumble();
    }
    this.events.emit('platform:raised', { id });
  }

  private unlockShrine(id: string): void {
    const item = this.shrines.find((s) => s.id === id);
    if (!item || item.activated) return;
    const hasRelic = this.save.relics.includes('relic:threshold');
    const hasMechanism = this.save.switches.includes('switch:threshold');
    if (!hasRelic || !hasMechanism) {
      this.events.emit('shrine:locked', {});
      return;
    }
    item.activated = true;
    item.mesh.visible = false;
    item.halo.visible = false;
    this.events.emit('ability:unlocked', { id: 'dash', text: 'Resonance Dash unlocked' });
  }

  private discoverReward(item: RewardItem): void {
    if (item.found) return;
    item.found = true;
    this.save.saveSecret(THRESHOLD_REWARD_ID);
    const def = L.chamber.reward;
    this.events.emit('secret:discovered', {
      id: THRESHOLD_REWARD_ID,
      name: THRESHOLD_REWARD_NAME,
      text: THRESHOLD_REWARD_TEXT,
      x: def.x,
      y: def.y + 1.3,
      z: def.z,
    });
  }

  private collectRelic(item: RelicItem): void {
    if (item.collected) return;
    item.collected = true;
    this.save.saveRelic(item.def.id);
    item.group.visible = false;
    this.audio.collect(0);
    this.events.emit('echo:show', { text: item.def.text, speaker: item.def.speaker });
    this.events.emit('relic:found', { id: item.def.id, text: item.def.text });
  }

  get relicCount(): number {
    return this.relics.filter((r) => r.collected).length;
  }

  get relicTotal(): number {
    return this.relics.length;
  }

  get secretFound(): boolean {
    return this.reward?.found ?? false;
  }

  get secretCount(): number {
    return this.secretFound ? 1 : 0;
  }

  reset(): void {
    for (const item of this.shrines) {
      item.activated = false;
      item.mesh.visible = true;
      item.halo.visible = true;
    }
    for (const item of this.relics) {
      item.collected = false;
      item.group.visible = true;
    }
    for (const item of this.switches) {
      item.activated = false;
      item.mat.color.setRGB(0.35, 1.2, 1.9);
      item.ringMat.color.setRGB(0.5, 1.4, 2.1);
    }
    for (const item of this.doors.values()) {
      if (item.open) {
        item.open = false;
        item.mesh.position.y = item.def.y + item.def.height / 2;
        item.mesh.visible = true;
        item.collider.setEnabled(true);
      }
    }
    for (const item of this.platforms.values()) {
      if (item.raised) {
        item.raised = false;
        item.progress = 0;
        item.collider.setEnabled(false);
        this.movePlatform(item, item.def.startY);
      }
    }
    if (this.reward) {
      this.reward.found = false;
      this.reward.awake = 0;
      this.applyRewardStatic(this.reward, false);
    }
    if (this.chamberBeacon) this.chamberBeacon.visible = false;
    this.prompt = null;
  }
}
