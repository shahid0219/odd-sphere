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
 * The wanderer: a small hooded figure with a glowing face, a chest core, a
 * hovering gravity ring and articulated limbs. Built entirely from primitives
 * and animated in code so there are no external asset or licensing concerns.
 */
export class PlayerModel {
  readonly root = new THREE.Group();
  private visual = new THREE.Group();
  private torso: THREE.Mesh;
  private hood: THREE.Mesh;
  private faceMat: THREE.MeshBasicMaterial;
  private core: THREE.Mesh;
  private ring: THREE.Mesh;
  private ringInner: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private leftArm: THREE.Group;
  private rightArm: THREE.Group;
  private leftLeg: THREE.Group;
  private rightLeg: THREE.Group;
  private cloak: THREE.Mesh;
  private yaw = Math.PI;
  private walkPhase = 0;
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
    const limbMat = new THREE.MeshStandardMaterial({ color: 0x25205a, roughness: 0.76, metalness: 0.1, emissive: 0x12103a, emissiveIntensity: 0.45 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0x3a2f7a, emissive: 0x8a6bff, emissiveIntensity: 0.9, roughness: 0.5 });

    this.cloak = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.58, 8, 16), cloakMat);
    this.cloak.position.y = -0.18;
    this.cloak.castShadow = true;
    this.visual.add(this.cloak);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 28), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.3;
    this.visual.add(scarf);

    this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 6, 12), limbMat);
    this.torso.position.y = 0.05;
    this.visual.add(this.torso);

    this.hood = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 18), hoodMat);
    this.hood.position.y = 0.62;
    this.hood.castShadow = true;
    this.visual.add(this.hood);

    this.faceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.2, 2.6) });
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), this.faceMat);
    face.position.set(0, 0.62, 0.19);
    this.visual.add(face);

    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.6, 0.65) });
    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), coreMat);
    this.core.position.set(0, 0.12, 0.32);
    this.visual.add(this.core);

    this.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.7, 2.1), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.024, 6, 48), this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = -0.66;
    this.visual.add(this.ring);

    this.ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.016, 6, 40), this.ringMat);
    this.ringInner.rotation.x = Math.PI / 2;
    this.ringInner.position.y = -0.52;
    this.visual.add(this.ringInner);

    const halo = createGlowSprite(new THREE.Color(0.35, 1.2, 1.5), 1.8, 0.32);
    halo.position.set(0, 0.2, 0);
    this.visual.add(halo);

    this.leftArm = this.makeLimb(limbMat, -0.34, 0.25);
    this.rightArm = this.makeLimb(limbMat, 0.34, 0.25);
    this.leftLeg = this.makeLimb(limbMat, -0.16, -0.55);
    this.rightLeg = this.makeLimb(limbMat, 0.16, -0.55);
    this.visual.add(this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);

    scene.add(this.root);
  }

  private makeLimb(material: THREE.Material, x: number, y: number): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.34, 4, 8), material);
    mesh.position.y = -0.18;
    mesh.castShadow = true;
    group.add(mesh);
    return group;
  }

  land(strength: number): void {
    this.squashVel = -strength * 2.6;
  }

  update(dt: number, s: PlayerModelState): void {
    this.root.position.copy(s.pos);

    const moving = s.moveDir.lengthSq() > 0.01;
    if (moving) {
      const targetYaw = Math.atan2(s.moveDir.x, s.moveDir.z);
      this.yaw = dampAngle(this.yaw, targetYaw, 12, dt);
    }
    this.qYaw.setFromAxisAngle(this.axisY, this.yaw);
    this.qRoll.setFromAxisAngle(this.axisZ, Math.PI * s.flipT);
    this.root.quaternion.copy(this.qYaw).multiply(this.qRoll);

    const movingOnGround = s.grounded && s.speed > 0.5;
    if (movingOnGround) {
      this.walkPhase += dt * (5.2 + s.speed * 0.95);
    } else {
      this.walkPhase = damp(this.walkPhase, 0, 6, dt);
    }

    const stride = movingOnGround ? Math.min(1, s.speed / 7.6) : 0;
    const swing = Math.sin(this.walkPhase) * 0.55 * stride;
    const counter = Math.cos(this.walkPhase) * 0.45 * stride;

    if (s.grounded) {
      this.leftLeg.rotation.x = damp(this.leftLeg.rotation.x, swing, 16, dt);
      this.rightLeg.rotation.x = damp(this.rightLeg.rotation.x, -swing, 16, dt);
      this.leftArm.rotation.x = damp(this.leftArm.rotation.x, -counter, 16, dt);
      this.rightArm.rotation.x = damp(this.rightArm.rotation.x, counter, 16, dt);
      this.visual.position.y = damp(this.visual.position.y, Math.sin(this.walkPhase * 2) * 0.04 * stride + Math.sin(s.time * 1.8) * 0.02, 12, dt);
    } else {
      this.leftLeg.rotation.x = damp(this.leftLeg.rotation.x, -0.55, 10, dt);
      this.rightLeg.rotation.x = damp(this.rightLeg.rotation.x, -0.55, 10, dt);
      this.leftArm.rotation.x = damp(this.leftArm.rotation.x, 0.7, 10, dt);
      this.rightArm.rotation.x = damp(this.rightArm.rotation.x, 0.7, 10, dt);
      this.visual.position.y = damp(this.visual.position.y, Math.sin(s.time * 1.8) * 0.02, 5, dt);
    }

    const targetLean = s.grounded ? Math.min(0.2, s.speed * 0.02) : s.inverted ? -0.16 : 0.14;
    this.visual.rotation.x = damp(this.visual.rotation.x, targetLean, 8, dt);

    this.squashVel += (-this.squash * 150 - this.squashVel * 15) * dt;
    this.squash += this.squashVel * dt;
    const sq = Math.max(-0.35, Math.min(0.35, this.squash));
    this.visual.scale.set(1 - sq * 0.3, 1 + sq * 0.45, 1 - sq * 0.3);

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