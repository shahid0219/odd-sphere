import * as THREE from 'three';
import { createGlowSprite } from '../utils/textures';
import { damp, dampAngle, TAU } from '../utils/math';

export interface PlayerModelState {
  pos: THREE.Vector3;
  moveDir: THREE.Vector3;
  speed: number;
  grounded: boolean;
  flipT: number;
  inverted: boolean;
  time: number;
}

/**
 * The wanderer: a small hooded figure with a glowing face, a chest core and
 * a hovering gravity ring. Built entirely from primitives.
 */
export class PlayerModel {
  readonly root = new THREE.Group();
  private visual = new THREE.Group();
  private ring: THREE.Mesh;
  private ringInner: THREE.Mesh;
  private core: THREE.Mesh;
  private faceMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private yaw = Math.PI;
  private bobPhase = 0;
  private squash = 0;
  private squashVel = 0;
  private qYaw = new THREE.Quaternion();
  private qRoll = new THREE.Quaternion();
  private axisY = new THREE.Vector3(0, 1, 0);
  private axisZ = new THREE.Vector3(0, 0, 1);

  constructor(scene: THREE.Scene) {
    this.root.name = 'wanderer';
    this.root.add(this.visual);

    const cloakMat = new THREE.MeshStandardMaterial({ color: 0x2e2866, roughness: 0.72, metalness: 0.12, emissive: 0x1a1650, emissiveIntensity: 0.55 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x221c52, roughness: 0.8, metalness: 0.08, emissive: 0x141040, emissiveIntensity: 0.5 });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0x3a2f7a,
      emissive: 0x8a6bff,
      emissiveIntensity: 0.9,
      roughness: 0.5,
    });

    const cloak = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 6, 16), cloakMat);
    cloak.position.y = -0.22;
    cloak.castShadow = true;
    this.visual.add(cloak);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 28), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.3;
    this.visual.add(scarf);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 16), hoodMat);
    hood.position.y = 0.56;
    hood.castShadow = true;
    this.visual.add(hood);

    this.faceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.2, 2.6) });
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), this.faceMat);
    face.position.set(0, 0.56, 0.17);
    this.visual.add(face);

    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.6, 0.65) });
    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), coreMat);
    this.core.position.set(0, 0.06, 0.3);
    this.visual.add(this.core);

    this.ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.45, 1.7, 2.1),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.022, 6, 48), this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = -0.62;
    this.visual.add(this.ring);

    this.ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.014, 6, 40), this.ringMat);
    this.ringInner.rotation.x = Math.PI / 2;
    this.ringInner.position.y = -0.5;
    this.visual.add(this.ringInner);

    const halo = createGlowSprite(new THREE.Color(0.35, 1.2, 1.5), 1.7, 0.32);
    halo.position.set(0, 0.2, 0);
    this.visual.add(halo);

    scene.add(this.root);
  }

  /** Triggers a landing squash. `strength` is 0..1. */
  land(strength: number): void {
    this.squashVel = -strength * 2.6;
  }

  update(dt: number, s: PlayerModelState): void {
    this.root.position.copy(s.pos);

    // Face the direction of travel.
    const moving = s.moveDir.lengthSq() > 0.01;
    if (moving) {
      const targetYaw = Math.atan2(s.moveDir.x, s.moveDir.z);
      this.yaw = dampAngle(this.yaw, targetYaw, 12, dt);
    }
    this.qYaw.setFromAxisAngle(this.axisY, this.yaw);
    this.qRoll.setFromAxisAngle(this.axisZ, Math.PI * s.flipT);
    this.root.quaternion.copy(this.qYaw).multiply(this.qRoll);

    // Bob while walking, breathe while idle.
    if (s.grounded && s.speed > 0.6) {
      this.bobPhase += dt * (4.5 + s.speed * 0.9);
      this.visual.position.y = damp(this.visual.position.y, Math.sin(this.bobPhase) * 0.045, 16, dt);
    } else {
      this.visual.position.y = damp(this.visual.position.y, Math.sin(s.time * 1.8) * 0.045, 5, dt);
    }

    // Lean into movement / gravity.
    const targetLean = s.grounded ? Math.min(0.22, s.speed * 0.022) : s.inverted ? -0.16 : 0.12;
    this.visual.rotation.x = damp(this.visual.rotation.x, targetLean, 8, dt);

    // Landing squash spring.
    this.squashVel += (-this.squash * 150 - this.squashVel * 15) * dt;
    this.squash += this.squashVel * dt;
    const sq = Math.max(-0.35, Math.min(0.35, this.squash));
    this.visual.scale.set(1 - sq * 0.32, 1 + sq * 0.5, 1 - sq * 0.32);

    // Hover rings and core pulse.
    const spin = s.inverted ? 3.4 : 1.5;
    this.ring.rotation.z += dt * spin;
    this.ringInner.rotation.z -= dt * spin * 1.4;
    this.ring.rotation.x = Math.PI / 2 + Math.sin(s.time * 0.9) * 0.1;
    this.ringInner.rotation.x = Math.PI / 2 - Math.sin(s.time * 1.1) * 0.14;
    const pulse = 1 + 0.16 * Math.sin(s.time * 3.2);
    this.core.scale.setScalar(pulse);
    this.core.rotation.y += dt * 1.6;
    this.ringMat.opacity = 0.75 + 0.2 * Math.sin(s.time * 2.4);
    this.faceMat.color.setRGB(0.7, 2.2 + 0.25 * Math.sin(s.time * 2.0), 2.6);
    void TAU;
  }
}
