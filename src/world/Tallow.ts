import * as THREE from 'three';
import { createGlowSprite } from '../utils/textures';
import { damp } from '../utils/math';

/**
 * Tallow: a small lantern-wisp who kept the gate of Threshold warm while the
 * wanderer was away. Purely a companion; it drifts near the wanderer's
 * shoulder, never blocks a route and never takes part in collisions.
 */
export class Tallow {
  readonly group = new THREE.Group();
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private halo: THREE.Sprite;
  private haloMat: THREE.SpriteMaterial;
  private coreMat: THREE.MeshBasicMaterial;
  private body: THREE.Group;
  private sparks: THREE.Mesh[] = [];
  private pulse = 0;
  private placed = false;

  constructor(scene: THREE.Scene) {
    this.group.name = 'tallow';
    this.body = new THREE.Group();
    this.group.add(this.body);

    // Paper lantern body with a warm heart.
    const paper = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe8b878, emissive: 0xff9b4a, emissiveIntensity: 1.5, roughness: 0.65, flatShading: true }),
    );
    paper.scale.set(0.9, 1.3, 0.9);
    this.body.add(paper);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x3a2c2c, roughness: 0.6, metalness: 0.4, flatShading: true });
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.09, 6), capMat);
    cap.position.y = 0.2;
    this.body.add(cap);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 6), capMat);
    foot.position.y = -0.18;
    this.body.add(foot);
    this.coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.75, 0.9) });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.coreMat);
    this.body.add(core);

    this.halo = createGlowSprite(new THREE.Color(1.45, 0.95, 0.5), 1.2, 0.5);
    this.group.add(this.halo);
    this.haloMat = this.halo.material as THREE.SpriteMaterial;

    const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.9), transparent: true, opacity: 0.85 });
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), sparkMat);
      this.group.add(s);
      this.sparks.push(s);
    }
    scene.add(this.group);
  }

  /** A small happy flare when something wakes in the vale. */
  cheer(): void {
    this.pulse = 1;
  }

  /** Forget where the lantern was so it snaps to the wanderer on a new run. */
  reset(): void {
    this.placed = false;
    this.pulse = 0;
  }

  update(dt: number, time: number, playerPos: THREE.Vector3, inverted: boolean, speed: number): void {
    const side = inverted ? -1 : 1;
    const orbit = time * 0.42;
    const radius = 0.95 + Math.min(0.35, speed * 0.03);
    // Target: a soft spot over the wanderer's left shoulder.
    const tx = playerPos.x + Math.cos(orbit) * radius * 0.72;
    const tz = playerPos.z + Math.sin(orbit) * radius * 0.72;
    const ty = playerPos.y + side * (0.78 + Math.sin(time * 2.2) * 0.07);
    if (!this.placed) {
      this.placed = true;
      this.pos.set(tx, ty, tz);
      this.vel.set(0, 0, 0);
    }
    const lambda = 3.4;
    const px = this.pos.x;
    const py = this.pos.y;
    const pz = this.pos.z;
    this.pos.x = damp(this.pos.x, tx, lambda, dt);
    this.pos.y = damp(this.pos.y, ty, lambda, dt);
    this.pos.z = damp(this.pos.z, tz, lambda, dt);
    if (dt > 0) {
      this.vel.set((this.pos.x - px) / dt, (this.pos.y - py) / dt, (this.pos.z - pz) / dt);
    }
    this.group.position.copy(this.pos);

    this.pulse = Math.max(0, this.pulse - dt * 0.7);
    const bob = Math.sin(time * 2.2) * 0.05;
    this.body.position.y = bob;
    this.body.rotation.y = time * 0.7;
    this.body.rotation.z = Math.max(-0.35, Math.min(0.35, -this.vel.x * 0.04));
    this.body.rotation.x = Math.max(-0.3, Math.min(0.3, this.vel.z * 0.04));

    const flare = 1 + Math.sin(this.pulse * Math.PI) * 0.35;
    this.halo.scale.setScalar((1.15 + 0.12 * Math.sin(time * 3.1)) * flare * (1 + this.pulse * 0.5));
    this.haloMat.opacity = 0.42 + 0.1 * Math.sin(time * 2.6) + this.pulse * 0.35;
    this.coreMat.color.setRGB(2.5 + this.pulse, 1.7 + this.pulse * 0.6, 0.85);

    for (let i = 0; i < this.sparks.length; i++) {
      const a = time * (1.6 + i * 0.5) + i * Math.PI;
      this.sparks[i].position.set(Math.cos(a) * 0.3, Math.sin(a * 1.4) * 0.16 + bob, Math.sin(a) * 0.3);
    }
  }
}
