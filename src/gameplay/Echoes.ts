import * as THREE from 'three';
import gsap from 'gsap';
import { ECHO_RADIUS, type EchoDef } from '../game/config';
import type { EventBus } from '../game/EventBus';
import { createGlowSprite } from '../utils/textures';

interface EchoWisp {
  def: EchoDef;
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.SpriteMaterial;
  halo: THREE.Sprite;
  core: THREE.Mesh;
  sparks: THREE.Mesh[];
  read: boolean;
  phase: number;
  glow: number;
}

const CORE_COLOR = new THREE.Color(2.3, 1.75, 0.95);
const HALO_COLOR = new THREE.Color(1.3, 0.9, 0.45);

/**
 * Whisper motes: tiny warm lights tucked into quiet corners. Touching one
 * lets it speak a single line, then it dims. Pure discovery, never required.
 */
export class Echoes {
  private items: EchoWisp[] = [];

  constructor(scene: THREE.Scene, defs: EchoDef[], private events: EventBus) {
    const coreGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const sparkGeo = new THREE.SphereGeometry(0.035, 8, 6);
    defs.forEach((def, index) => {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);
      const coreMat = new THREE.MeshBasicMaterial({ color: CORE_COLOR.clone() });
      const core = new THREE.Mesh(coreGeo, coreMat);
      group.add(core);
      const halo = createGlowSprite(HALO_COLOR.clone(), 1.3, 0.5);
      group.add(halo);
      const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.3), transparent: true, opacity: 0.9 });
      const sparks: THREE.Mesh[] = [];
      for (let i = 0; i < 2; i++) {
        const s = new THREE.Mesh(sparkGeo, sparkMat);
        group.add(s);
        sparks.push(s);
      }
      scene.add(group);
      this.items.push({
        def,
        group,
        coreMat,
        haloMat: halo.material as THREE.SpriteMaterial,
        halo,
        core,
        sparks,
        read: false,
        phase: index * 2.1,
        glow: 1,
      });
    });
  }

  get readIds(): string[] {
    return this.items.filter((item) => item.read).map((item) => item.def.id);
  }

  get total(): number {
    return this.items.length;
  }

  get readCount(): number {
    return this.items.filter((item) => item.read).length;
  }

  update(dt: number, time: number, playerPos: THREE.Vector3 | null): void {
    for (const item of this.items) {
      const t = time * 1.3 + item.phase;
      item.group.position.y = item.def.y + Math.sin(t) * 0.1;
      item.core.rotation.y = t * 0.8;
      for (let i = 0; i < item.sparks.length; i++) {
        const a = t * (1.7 + i * 0.6) + i * Math.PI;
        item.sparks[i].position.set(Math.cos(a) * 0.24, Math.sin(a * 1.3) * 0.12, Math.sin(a) * 0.24);
      }
      item.glow += ((item.read ? 0.35 : 1) - item.glow) * Math.min(1, dt * 3.5);
      item.haloMat.opacity = (0.22 + 0.3 * item.glow) + Math.sin(t * 2.2) * 0.06 * item.glow;
      item.halo.scale.setScalar((0.9 + 0.5 * item.glow) + Math.sin(t * 2.0) * 0.08);
      item.coreMat.color.copy(CORE_COLOR).multiplyScalar(0.45 + 0.55 * item.glow);

      if (item.read || !playerPos) continue;
      const dx = playerPos.x - item.def.x;
      const dz = playerPos.z - item.def.z;
      const dy = playerPos.y - item.def.y;
      if (Math.hypot(dx, dz) < ECHO_RADIUS && Math.abs(dy) < 1.6) {
        this.read(item);
      }
    }
  }

  private read(item: EchoWisp): void {
    if (item.read) return;
    item.read = true;
    this.events.emit('echo:show', { text: item.def.text });
    this.events.emit('echo:read', { id: item.def.id });
    gsap.killTweensOf(item.halo.scale);
    gsap.fromTo(item.halo.scale, { x: 3.2, y: 3.2, z: 3.2 }, { x: 1.2, y: 1.2, z: 1.2, duration: 1.3, ease: 'power2.out' });
    gsap.fromTo(item.coreMat.color, { r: 4.2, g: 3.4, b: 2.2 }, { r: CORE_COLOR.r * 0.45, g: CORE_COLOR.g * 0.45, b: CORE_COLOR.b * 0.45, duration: 1.6, ease: 'power2.out' });
  }

  restore(ids: readonly string[]): void {
    for (const item of this.items) item.read = ids.includes(item.def.id);
  }

  reset(): void {
    for (const item of this.items) item.read = false;
  }
}
