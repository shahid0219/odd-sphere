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

interface RelicDef {
  id: string;
  island: string;
  x: number;
  y: number;
  z: number;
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

export class Exploration {
  private relics: RelicItem[] = [];
  private switches: SwitchItem[] = [];
  private doors = new Map<string, DoorItem>();
  private platforms = new Map<string, PlatformItem>();
  private prompt: { type: 'switch'; id: string; label: string } | null = null;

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
    const doorDefs = this.buildDoorDefs(islands);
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

    // Switches.
    const padGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.12, 16);
    const ringGeo = new THREE.TorusGeometry(0.52, 0.04, 6, 32);
    for (const def of switchDefs) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.2, 1.9), transparent: true, opacity: 0.75 });
      const mesh = new THREE.Mesh(padGeo, mat);
      mesh.position.set(def.x, def.y, def.z);
      scene.add(mesh);
      const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.4, 2.1), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(def.x, def.y + 0.08, def.z);
      scene.add(ring);
      const activated = this.save.switches.includes(def.id);
      const item: SwitchItem = {
        def,
        mesh,
        mat,
        ring,
        ringMat,
        activated,
        phase: rng() * TAU,
        proximity: 0,
      };
      this.switches.push(item);
      if (activated) this.applySwitch(item, false);
    }

    // Doors.
    for (const def of doorDefs) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x2a2458, roughness: 0.85, metalness: 0.1, flatShading: true, emissive: 0x14103a, emissiveIntensity: 0.45 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height, def.depth), mat);
      mesh.position.set(def.x, def.y + def.height / 2, def.z);
      mesh.rotation.y = def.yaw;
      scene.add(mesh);
      const collider = physics.addFixedCuboid(def.x, def.y + def.height / 2, def.z, def.width / 2, def.height / 2, def.depth / 2, def.yaw);
      const item: DoorItem = { def, mesh, collider, open: false };
      this.doors.set(def.id, item);
      if (this.save.secrets.includes(def.id)) this.openDoor(def.id, false);
    }

    // Platforms.
    for (const def of platformDefs) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x2c3a6e, roughness: 0.8, metalness: 0.1, flatShading: true, emissive: 0x0d2836, emissiveIntensity: 0.5 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height, def.depth), mat);
      mesh.position.set(def.x, def.startY, def.z);
      scene.add(mesh);
      const collider = physics.addFixedCuboid(def.x, def.startY, def.z, def.width / 2, def.height / 2, def.depth / 2);
      collider.setEnabled(false);
      const item: PlatformItem = { def, mesh, collider, raised: false, progress: 0 };
      this.platforms.set(def.id, item);
      if (this.save.platforms.includes(def.id)) this.raisePlatform(def.id, false);
    }
  }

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
      return {
        id: `relic:${isle.id}`,
        island: isle.id,
        x,
        y,
        z,
        text: this.relicText(isle.id),
      };
    });
  }

  private relicText(id: string): string {
    const texts: Record<string, string> = {
      threshold: 'The first light remembers the gate.',
      shard: 'A shard of the deep still sings.',
      watcher: 'The sky watched, and waited.',
      ember: 'Heat keeps the old bridge alive.',
      garden: 'Roots hold the sky together.',
      veil: 'The last door breathes.',
    };
    return texts[id] ?? 'A hidden light wakes.';
  }

  private buildSwitchDefs(islands: IslandDef[]): SwitchDef[] {
    return islands.map((isle, index) => {
      const angle = index * 0.9 + 1.2;
      const rr = isle.radius * 0.35;
      const x = isle.x + Math.cos(angle) * rr;
      const z = isle.z + Math.sin(angle) * rr;
      const doorId = `door:${isle.id}`;
      const platformId = `platform:${isle.id}`;
      return {
        id: `switch:${isle.id}`,
        x,
        y: isle.y + 0.06,
        z,
        label: `Activate ${isle.name} mechanism`,
        doors: [doorId],
        platforms: index % 2 === 0 ? [platformId] : [],
      };
    });
  }

  private buildDoorDefs(islands: IslandDef[]): DoorDef[] {
    return islands.map((isle, index) => {
      const angle = index * 1.1 + 0.4;
      const rr = isle.radius * 0.48;
      const x = isle.x + Math.cos(angle) * rr;
      const z = isle.z + Math.sin(angle) * rr;
      return {
        id: `door:${isle.id}`,
        x,
        y: isle.y,
        z,
        yaw: angle + Math.PI / 2,
        width: 2.6,
        height: 2.4,
        depth: 0.35,
      };
    });
  }

  private buildPlatformDefs(islands: IslandDef[]): PlatformDef[] {
    return islands
      .filter((_, index) => index % 2 === 0)
      .map((isle, index) => {
        const angle = index * 1.3 + 0.7;
        const rr = isle.radius * 0.62;
        const x = isle.x + Math.cos(angle) * rr;
        const z = isle.z + Math.sin(angle) * rr;
        return {
          id: `platform:${isle.id}`,
          x,
          y: isle.y,
          z,
          width: 2.4,
          depth: 2.4,
          height: 0.35,
          startY: isle.y - 2.2,
          endY: isle.y + 0.18,
        };
      });
  }

  update(dt: number, time: number, playerPos: THREE.Vector3 | null): void {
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
      const target = dist < 2.6 && dy < 1.6 ? 1 : 0;
      item.proximity = damp(item.proximity, target, 5, dt);
    }

    // Platforms rise.
    for (const item of this.platforms.values()) {
      if (!item.raised) continue;
      if (item.progress >= 1) continue;
      item.progress = Math.min(1, item.progress + dt / 1.1);
      const y = item.def.startY + (item.def.endY - item.def.startY) * item.progress;
      item.mesh.position.y = y;
      item.collider.setTranslation({ x: item.def.x, y, z: item.def.z });
      if (item.progress >= 0.92 && !item.collider.isEnabled()) item.collider.setEnabled(true);
    }

    // Prompt selection.
    this.prompt = null;
    if (playerPos) {
      let bestDist = 2.8;
      for (const item of this.switches) {
        if (item.activated) continue;
        const dist = Math.hypot(playerPos.x - item.def.x, playerPos.z - item.def.z);
        const dy = Math.abs(playerPos.y - item.def.y);
        if (dist < bestDist && dy < 1.6) {
          bestDist = dist;
          this.prompt = { type: 'switch', id: item.def.id, label: item.def.label };
        }
      }
    }
  }

  nearInteractable(playerPos: THREE.Vector3): { type: 'switch'; id: string; label: string } | null {
    if (!this.prompt) return null;
    const dist = Math.hypot(playerPos.x - this.findSwitch(this.prompt.id)!.def.x, playerPos.z - this.findSwitch(this.prompt.id)!.def.z);
    if (dist > 2.8) return null;
    return this.prompt;
  }

  tryInteract(playerPos: THREE.Vector3): boolean {
    const interactable = this.nearInteractable(playerPos);
    if (!interactable) return false;
    this.activateSwitch(interactable.id);
    return true;
  }

  private findSwitch(id: string): SwitchItem | undefined {
    return this.switches.find((s) => s.def.id === id);
  }

  private activateSwitch(id: string): void {
    const item = this.findSwitch(id);
    if (!item || item.activated) return;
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
      item.mesh.position.y = item.def.endY;
      item.collider.setTranslation({ x: item.def.x, y: item.def.endY, z: item.def.z });
      item.collider.setEnabled(true);
    } else {
      item.progress = 0;
      this.audio.bridgeRumble();
    }
    this.events.emit('platform:raised', { id });
  }

  private collectRelic(item: RelicItem): void {
    if (item.collected) return;
    item.collected = true;
    this.save.saveRelic(item.def.id);
    item.group.visible = false;
    this.audio.collect(0);
    this.events.emit('echo:show', { text: item.def.text });
    this.events.emit('relic:found', { id: item.def.id, text: item.def.text });
  }

  get relicCount(): number {
    return this.relics.filter((r) => r.collected).length;
  }

  get relicTotal(): number {
    return this.relics.length;
  }

  reset(): void {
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
        item.mesh.position.y = item.def.startY;
        item.collider.setEnabled(false);
        item.collider.setTranslation({ x: item.def.x, y: item.def.startY, z: item.def.z });
      }
    }
  }
}
