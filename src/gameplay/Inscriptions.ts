import * as THREE from 'three';
import gsap from 'gsap';
import { INSCRIPTIONS, type InscriptionDef } from '../story/Story';
import type { SaveStore } from '../game/SaveStore';
import type { Physics } from '../physics/Physics';
import { createGlowSprite } from '../utils/textures';

interface InscriptionItem {
  def: InscriptionDef;
  mat: THREE.MeshBasicMaterial;
  haloMat: THREE.SpriteMaterial;
  read: boolean;
  phase: number;
}

const READ_RANGE = 2.1;

/**
 * Worn inscribed stones that teach the roads and the old rules. Each stone
 * can be read again by walking up to it; the first reading is saved in the
 * save file's secrets list under "inscription:<id>".
 */
export class Inscriptions {
  private items: InscriptionItem[] = [];

  constructor(scene: THREE.Scene, physics: Physics, private save: SaveStore) {
    const slabMat = new THREE.MeshStandardMaterial({ color: 0x4c4968, roughness: 0.9, metalness: 0.05, flatShading: true });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c2947, roughness: 0.94, flatShading: true });

    INSCRIPTIONS.forEach((def, index) => {
      const g = new THREE.Group();
      g.position.set(def.x, def.y, def.z);
      g.rotation.y = def.yaw;

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.52), darkMat);
      base.position.y = 0.11;
      g.add(base);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.2, 0.15), slabMat);
      slab.position.set(0, 0.82, 0);
      slab.rotation.x = -0.09;
      g.add(slab);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.24), darkMat);
      cap.position.set(0, 1.45, -0.055);
      g.add(cap);

      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.5, 0.95, 1.2),
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const widths = [0.5, 0.36, 0.46, 0.3, 0.4];
      widths.forEach((w, i) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.026, 0.02), mat);
        bar.position.set(i % 2 ? -0.04 : 0.03, 1.2 - i * 0.15, 0.082 - (1.2 - i * 0.15) * 0.09 + 0.012);
        g.add(bar);
      });
      // A soft cool glow so the stones read as readable in dim light.
      const halo = createGlowSprite(new THREE.Color(0.28, 0.55, 0.7), 1.9, 0.2);
      halo.position.set(0, 0.9, 0.12);
      g.add(halo);

      physics.addFixedCuboid(def.x, def.y + 0.72, def.z, 0.5, 0.72, 0.16, def.yaw);
      scene.add(g);
      const read = this.save.secrets.includes(`inscription:${def.id}`);
      this.items.push({ def, mat, haloMat: halo.material as THREE.SpriteMaterial, read, phase: index * 1.7 });
    });
  }

  get readCount(): number {
    return this.items.filter((i) => i.read).length;
  }

  get total(): number {
    return this.items.length;
  }

  /** The nearest inscription in reach, or null. Stones can be re-read. */
  near(pos: THREE.Vector3, includeRead = true): InscriptionDef | null {
    let best: InscriptionDef | null = null;
    let bestDist = Infinity;
    for (const item of this.items) {
      if (!includeRead && item.read) continue;
      const dx = pos.x - item.def.x;
      const dz = pos.z - item.def.z;
      if (Math.hypot(dx, dz) < READ_RANGE && Math.abs(pos.y - (item.def.y + 0.95)) < 1.8 && dx * dx + dz * dz < bestDist) {
        bestDist = dx * dx + dz * dz;
        best = item.def;
      }
    }
    return best;
  }

  /** Reads the nearest stone in reach. Returns the stone or null. */
  tryRead(pos: THREE.Vector3): InscriptionDef | null {
    const def = this.near(pos);
    if (!def) return null;
    const item = this.items.find((i) => i.def.id === def.id);
    if (item && !item.read) {
      item.read = true;
      this.save.saveSecret(`inscription:${def.id}`);
      gsap.killTweensOf(item.mat.color);
      gsap.fromTo(item.mat.color, { r: 1.6, g: 1.2, b: 0.8 }, { r: 0.95, g: 0.72, b: 0.42, duration: 1.2, ease: 'power2.out' });
    }
    return def;
  }

  reset(): void {
    for (const item of this.items) {
      item.read = false;
      item.mat.color.setRGB(0.5, 0.95, 1.2);
    }
  }

  update(time: number): void {
    for (const item of this.items) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.4 + item.phase);
      if (item.read) {
        item.mat.opacity = 0.5 + pulse * 0.1;
        item.haloMat.opacity = 0.16 + pulse * 0.04;
        item.haloMat.color.setRGB(0.9, 0.6, 0.32);
      } else {
        item.mat.opacity = 0.3 + pulse * 0.12;
        item.haloMat.opacity = 0.18 + pulse * 0.07;
        item.haloMat.color.setRGB(0.28, 0.55, 0.7);
      }
    }
  }
}
