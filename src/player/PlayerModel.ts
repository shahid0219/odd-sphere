import * as THREE from 'three';
import { createGlowSprite } from '../utils/textures';
import { damp, dampAngle } from '../utils/math';

export interface PlayerModelState {
  pos: THREE.Vector3;
  moveDir: THREE.Vector3;
  speed: number;
  grounded: boolean;
  flipT: number;
  inverted: boolean;
  time: number;
  dashing: boolean;
  dashDir: THREE.Vector3;
}

interface TrailNode {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

interface ArmRig {
  root: THREE.Group;
  forearm: THREE.Group;
}

interface LegRig {
  root: THREE.Group;
  shin: THREE.Group;
}

interface TailRig {
  root: THREE.Group;
  segments: THREE.Group[];
}

const HIP_Y = -0.115;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * The wanderer: a tall traveller in an indigo road coat, a sand-coloured
 * hood and mantle, an ember scarf with two trailing ribbons, a brass-bound
 * amber core and a thin gravity ring with two orbiting shards. Built from
 * primitives and animated in code so there are no external assets.
 *
 * Root sits at the capsule centre (0.95 m above the ground). Local forward
 * is +Z, local up is +Y; feet rest near y = -0.94.
 */
export class PlayerModel {
  readonly root = new THREE.Group();
  private visual = new THREE.Group();
  private hood = new THREE.Group();
  private eyes: THREE.Mesh[] = [];
  private eyeMat: THREE.MeshBasicMaterial;
  private core: THREE.Mesh;
  private coreHalo: THREE.Sprite;
  private ringGroup = new THREE.Group();
  private ringMat: THREE.MeshBasicMaterial;
  private satellites: THREE.Mesh[] = [];
  private armL: ArmRig;
  private armR: ArmRig;
  private legL: LegRig;
  private legR: LegRig;
  private tailA: TailRig;
  private tailB: TailRig;
  private yaw = Math.PI;
  private turnRate = 0;
  private walkPhase = 0;
  private squash = 0;
  private squashVel = 0;
  private landRecover = 0;
  private breathPhase = 0;
  private blinkTimer = 3;
  private ringPhase = 0;
  private qYaw = new THREE.Quaternion();
  private qRoll = new THREE.Quaternion();
  private axisY = new THREE.Vector3(0, 1, 0);
  private axisZ = new THREE.Vector3(0, 0, 1);
  private trailPool: TrailNode[] = [];
  private trailCursor = 0;
  private trailCooldown = 0;
  private dashBlend = 0;

  constructor(scene: THREE.Scene) {
    this.root.name = 'wanderer';
    this.root.add(this.visual);

    // ----------------------------------------------------------------- materials
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x2c2d6c, roughness: 0.72, metalness: 0.05, emissive: 0x14153c, emissiveIntensity: 0.45 });
    const coatDarkMat = new THREE.MeshStandardMaterial({ color: 0x232456, roughness: 0.78, metalness: 0.04, emissive: 0x101130, emissiveIntensity: 0.4 });
    const linenMat = new THREE.MeshStandardMaterial({ color: 0xcaa87e, roughness: 0.86, metalness: 0.02, emissive: 0x3a2a1a, emissiveIntensity: 0.3 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9c7c58, roughness: 0.85, metalness: 0.03, emissive: 0x2a1c10, emissiveIntensity: 0.3 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd06a3c, roughness: 0.68, metalness: 0.04, emissive: 0x5a2410, emissiveIntensity: 0.55, side: THREE.DoubleSide });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd3954a, roughness: 0.42, metalness: 0.55, emissive: 0x4a2c10, emissiveIntensity: 0.5 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x33283f, roughness: 0.8, metalness: 0.06, emissive: 0x120d1c, emissiveIntensity: 0.35 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x26275e, roughness: 0.76, metalness: 0.05, emissive: 0x111236, emissiveIntensity: 0.4 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2a2b66, roughness: 0.74, metalness: 0.05, emissive: 0x131438, emissiveIntensity: 0.42 });

    // ------------------------------------------------------------------- coat
    // A tailored road coat: narrow waist and a skirt that flares to mid-shin.
    const coatProfile = [
      new THREE.Vector2(0.27, -0.45),
      new THREE.Vector2(0.332, -0.455),
      new THREE.Vector2(0.328, -0.42),
      new THREE.Vector2(0.255, -0.22),
      new THREE.Vector2(0.186, -0.02),
      new THREE.Vector2(0.162, 0.1),
      new THREE.Vector2(0.185, 0.22),
      new THREE.Vector2(0.215, 0.36),
      new THREE.Vector2(0.2, 0.46),
      new THREE.Vector2(0.105, 0.54),
    ];
    const coat = new THREE.Mesh(new THREE.LatheGeometry(coatProfile, 22), coatMat);
    coat.scale.z = 0.82;
    coat.castShadow = true;
    this.visual.add(coat);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 24), brassMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.82, 1);
    belt.position.y = 0.095;
    this.visual.add(belt);

    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.326, 0.016, 6, 28), brassMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.scale.set(1, 0.82, 1);
    hemTrim.position.y = -0.415;
    this.visual.add(hemTrim);

    // Shoulder mantle: a short linen capelet that layers over the coat.
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 0.24, 20, 1, false), linenMat);
    mantle.position.y = 0.445;
    mantle.scale.z = 0.84;
    mantle.castShadow = true;
    this.visual.add(mantle);

    const mantleTrim = new THREE.Mesh(new THREE.TorusGeometry(0.297, 0.014, 6, 26), rimMat);
    mantleTrim.rotation.x = Math.PI / 2;
    mantleTrim.scale.set(1, 0.84, 1);
    mantleTrim.position.y = 0.33;
    this.visual.add(mantleTrim);

    // Travelling satchel tucked at the back of the hip.
    const satchel = new THREE.Group();
    satchel.position.set(-0.13, -0.07, -0.19);
    satchel.rotation.y = 0.22;
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.075), leatherMat);
    bag.castShadow = true;
    satchel.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.06, 0.082), coatDarkMat);
    flap.position.y = 0.055;
    satchel.add(flap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.02), brassMat);
    buckle.position.set(0, 0.015, -0.048);
    satchel.add(buckle);
    this.visual.add(satchel);

    // -------------------------------------------------------------- chest core
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.55, 0.7), fog: false });
    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), coreMat);
    this.core.position.set(0, 0.26, 0.185);
    this.visual.add(this.core);

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 6, 20), brassMat);
    bezel.position.set(0, 0.26, 0.178);
    this.visual.add(bezel);

    this.coreHalo = createGlowSprite(new THREE.Color(1.3, 0.8, 0.35), 0.55, 0.22);
    this.coreHalo.position.set(0, 0.26, 0.2);
    this.visual.add(this.coreHalo);

    // -------------------------------------------------------------------- hood
    this.hood.position.set(0, 0.7, 0.005);
    const hoodShell = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 18), linenMat);
    hoodShell.scale.set(0.96, 1.06, 1);
    hoodShell.castShadow = true;
    this.hood.add(hoodShell);

    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 12), linenMat);
    peak.position.set(0, 0.185, -0.115);
    peak.rotation.x = -0.65;
    peak.castShadow = true;
    this.hood.add(peak);

    const cavity = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshStandardMaterial({ color: 0x0b0918, roughness: 1, metalness: 0 }));
    cavity.scale.set(0.135, 0.148, 0.078);
    cavity.position.set(0, -0.01, 0.148);
    this.hood.add(cavity);

    const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.026, 8, 24), rimMat);
    hoodRim.scale.set(0.93, 1, 1);
    hoodRim.position.set(0, -0.01, 0.166);
    this.hood.add(hoodRim);

    this.eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.75, 0.8), fog: false });
    const eyeGeo = new THREE.SphereGeometry(0.024, 10, 8);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, this.eyeMat);
      eye.position.set(side * 0.048, -0.006, 0.216);
      this.hood.add(eye);
      this.eyes.push(eye);
    }
    this.visual.add(this.hood);

    // ------------------------------------------------------------------- scarf
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.052, 8, 22), scarfMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.scale.set(0.95, 0.92, 1);
    wrap.position.set(0, 0.535, 0.005);
    wrap.castShadow = true;
    this.visual.add(wrap);

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), scarfMat);
    knot.position.set(-0.085, 0.53, -0.13);
    this.visual.add(knot);

    this.tailA = this.makeTail(new THREE.Vector3(-0.1, 0.515, -0.14), 0.085, 5, scarfMat, -0.3);
    this.tailB = this.makeTail(new THREE.Vector3(-0.06, 0.52, -0.15), 0.07, 4, scarfMat, 0.08);
    this.visual.add(this.tailA.root, this.tailB.root);

    // -------------------------------------------------------------- limbs
    this.armL = this.makeArm(-1, sleeveMat, brassMat, leatherMat);
    this.armR = this.makeArm(1, sleeveMat, brassMat, leatherMat);
    this.legL = this.makeLeg(-1, legMat, leatherMat, brassMat);
    this.legR = this.makeLeg(1, legMat, leatherMat, brassMat);
    this.visual.add(this.armL.root, this.armR.root, this.legL.root, this.legR.root);

    // ------------------------------------------------------------- gravity ring
    this.ringGroup.position.y = -0.56;
    this.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.5, 2.0), transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.013, 6, 56), this.ringMat);
    ring.rotation.x = Math.PI / 2;
    this.ringGroup.add(ring);
    const satMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 2.1, 2.6), fog: false });
    const satGeo = new THREE.OctahedronGeometry(0.032, 0);
    for (let i = 0; i < 2; i++) {
      const sat = new THREE.Mesh(satGeo, satMat);
      this.satellites.push(sat);
      this.ringGroup.add(sat);
    }
    this.visual.add(this.ringGroup);

    scene.add(this.root);

    for (let i = 0; i < 6; i++) {
      const sprite = createGlowSprite(new THREE.Color(0.55, 1.25, 1.9), 0.85, 0);
      sprite.visible = false;
      scene.add(sprite);
      this.trailPool.push({ sprite, life: 0, maxLife: 0.24 });
    }
  }

  private makeArm(side: number, sleeveMat: THREE.Material, cuffMat: THREE.Material, handMat: THREE.Material): ArmRig {
    const root = new THREE.Group();
    root.position.set(side * 0.215, 0.4, 0);
    root.rotation.z = side * 0.14;

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 4, 10), sleeveMat);
    upper.position.y = -0.115;
    upper.castShadow = true;
    root.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.245;
    forearm.rotation.x = -0.18;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.17, 4, 10), sleeveMat);
    lower.position.y = -0.095;
    lower.castShadow = true;
    forearm.add(lower);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 6, 16), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.2;
    forearm.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), handMat);
    hand.position.y = -0.245;
    hand.castShadow = true;
    forearm.add(hand);

    root.add(forearm);
    return { root, forearm };
  }

  private makeLeg(side: number, legMat: THREE.Material, leatherMat: THREE.Material, cuffMat: THREE.Material): LegRig {
    const root = new THREE.Group();
    root.position.set(side * 0.105, HIP_Y, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.17, 4, 10), legMat);
    thigh.position.y = -0.16;
    thigh.castShadow = true;
    root.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.32;

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.17, 4, 10), legMat);
    lower.position.y = -0.13;
    lower.castShadow = true;
    shin.add(lower);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 6, 16), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.23;
    shin.add(cuff);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.15, 12), leatherMat);
    shaft.position.y = -0.31;
    shaft.castShadow = true;
    shin.add(shaft);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.095, 0.24), leatherMat);
    foot.position.set(0, -0.455, 0.045);
    foot.castShadow = true;
    shin.add(foot);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), leatherMat);
    toe.scale.set(0.98, 0.72, 1.15);
    toe.position.set(0, -0.46, 0.15);
    toe.castShadow = true;
    shin.add(toe);

    root.add(shin);
    return { root, shin };
  }

  private makeTail(start: THREE.Vector3, width: number, count: number, mat: THREE.Material, fan: number): TailRig {
    const root = new THREE.Group();
    root.position.copy(start);
    root.rotation.set(0.38, 0, fan);
    const segments: THREE.Group[] = [];
    let parent: THREE.Group = root;
    for (let i = 0; i < count; i++) {
      const seg = new THREE.Group();
      if (i > 0) seg.position.y = -0.135;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width * (1 - i * 0.11), 0.15, 0.026), mat);
      mesh.position.y = -0.07;
      mesh.castShadow = true;
      seg.add(mesh);
      parent.add(seg);
      segments.push(seg);
      parent = seg;
    }
    return { root, segments };
  }

  private updateTail(rig: TailRig, dt: number, t: number, pitch: number, fan: number, amp: number): void {
    rig.root.rotation.x = damp(rig.root.rotation.x, pitch + Math.sin(t * 1.9) * 0.06, 9, dt);
    rig.root.rotation.z = damp(rig.root.rotation.z, fan + Math.sin(t * 1.3) * 0.05, 8, dt);
    for (let i = 0; i < rig.segments.length; i++) {
      const wave = Math.sin(t * 4.6 - i * 0.9) * amp * (0.35 + i * 0.22) * Math.min(1.4, 0.5 + pitch);
      rig.segments[i].rotation.x = damp(rig.segments[i].rotation.x, wave + 0.05, 12, dt);
    }
  }

  land(strength: number): void {
    this.squashVel = -strength * 2.2;
    this.landRecover = Math.min(0.32, this.landRecover + strength * 0.2);
  }

  update(dt: number, s: PlayerModelState): void {
    this.root.position.copy(s.pos);

    const facing = s.dashing ? s.dashDir : s.moveDir;
    const hasFacing = facing.lengthSq() > 0.01 && (s.dashing || s.speed > 0.2);
    let yawDelta = 0;
    if (hasFacing) {
      const targetYaw = Math.atan2(facing.x, facing.z);
      yawDelta = ((targetYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.yaw = dampAngle(this.yaw, targetYaw, s.dashing ? 26 : s.grounded ? 14 : 9, dt);
    }
    const rawTurn = dt > 0.0001 ? yawDelta / dt : 0;
    this.turnRate = damp(this.turnRate, Math.max(-6, Math.min(6, rawTurn)), 12, dt);

    this.dashBlend = damp(this.dashBlend, s.dashing ? 1 : 0, s.dashing ? 30 : 12, dt);
    this.qYaw.setFromAxisAngle(this.axisY, this.yaw);
    this.qRoll.setFromAxisAngle(this.axisZ, Math.PI * s.flipT);
    this.root.quaternion.copy(this.qYaw).multiply(this.qRoll);

    const speed = s.speed;
    const move01 = s.grounded ? Math.min(1, speed / 7.6) : 0;
    const runBlend = Math.min(1, Math.max(0, (speed - 7.6) / 2.2));
    if (s.grounded && speed > 0.35) {
      this.walkPhase += dt * (3.8 + speed * 1.12);
    } else if (s.grounded) {
      // Settle the stride at a neutral pose without rewinding the cycle.
      const neutral = Math.round(this.walkPhase / Math.PI) * Math.PI;
      this.walkPhase = damp(this.walkPhase, neutral, 10, dt);
    }

    this.breathPhase += dt * (s.grounded ? 1.7 : 1.0);
    const breath = Math.sin(this.breathPhase);

    // ---- Pose targets ----------------------------------------------------
    const p = this.walkPhase;
    const legAmp = move01 * (0.44 + 0.22 * runBlend);
    const armAmp = move01 * (0.34 + 0.28 * runBlend);
    let thighL = -Math.sin(p) * legAmp;
    let thighR = Math.sin(p) * legAmp;
    let shinL = 0.05 + legAmp * 1.25 * Math.max(0, Math.cos(p)) * (0.4 + 0.6 * runBlend);
    let shinR = 0.05 + legAmp * 1.25 * Math.max(0, -Math.cos(p)) * (0.4 + 0.6 * runBlend);
    let armL = Math.sin(p) * armAmp;
    let armR = -Math.sin(p) * armAmp;
    let armSpread = 0.14;
    let forearmBend = -0.18 - 0.22 * runBlend * move01;
    let bob = Math.abs(Math.sin(p)) * (0.02 + 0.032 * runBlend) * move01 + breath * 0.008;
    let lean = 0.04 * move01 + 0.13 * runBlend;
    let roll = Math.sin(p) * 0.028 * move01 + Math.sin(s.time * 0.6) * 0.022 * (1 - move01);
    let headPitch = 0;
    let headYaw = Math.sin(s.time * 0.5) * 0.2 * (1 - move01);

    if (!s.grounded) {
      if (s.inverted) {
        thighL = -0.35;
        thighR = -0.15;
        shinL = 0.85;
        shinR = 0.6;
        armL = -0.35;
        armR = -0.35;
        armSpread = 0.62;
        forearmBend = -0.35;
        lean = -0.1;
        roll = 0;
      } else {
        thighL = -0.55;
        thighR = 0.25;
        shinL = 0.9;
        shinR = 0.32;
        armL = -0.35;
        armR = 0.3;
        armSpread = 0.52;
        forearmBend = -0.3;
        lean = 0.09;
        roll = 0;
      }
      bob = breath * 0.006;
      headPitch = s.inverted ? 0.1 : -0.05;
      headYaw *= 0.3;
    }

    if (this.landRecover > 0.001) {
      this.landRecover = Math.max(0, this.landRecover - dt);
      const crouch = (this.landRecover / 0.32) * 0.34;
      thighL -= crouch;
      thighR -= crouch;
      shinL += crouch * 2;
      shinR += crouch * 2;
      bob -= 0.8 * (1 - Math.cos(crouch));
    }

    lean += Math.max(-0.12, Math.min(0.12, -this.turnRate * 0.025));
    roll += Math.max(-0.14, Math.min(0.14, -this.turnRate * 0.032));
    if (!s.grounded) roll = Math.max(-0.1, Math.min(0.1, -this.turnRate * 0.03));

    const d = this.dashBlend;
    if (d > 0.001) {
      thighL = mix(thighL, 0.3, d);
      thighR = mix(thighR, 0.55, d);
      shinL = mix(shinL, 0.2, d);
      shinR = mix(shinR, 0.45, d);
      armL = mix(armL, 0.95, d);
      armR = mix(armR, 0.95, d);
      armSpread = mix(armSpread, 0.34, d);
      forearmBend = mix(forearmBend, -0.32, d);
      lean = mix(lean, 0.36, d);
      roll = mix(roll, 0, d);
      headPitch = mix(headPitch, -0.2, d);
      headYaw *= 1 - d;
    }

    const poseRate = s.dashing ? 26 : 14;
    this.legL.root.rotation.x = damp(this.legL.root.rotation.x, thighL, poseRate, dt);
    this.legR.root.rotation.x = damp(this.legR.root.rotation.x, thighR, poseRate, dt);
    this.legL.shin.rotation.x = damp(this.legL.shin.rotation.x, shinL, poseRate, dt);
    this.legR.shin.rotation.x = damp(this.legR.shin.rotation.x, shinR, poseRate, dt);

    this.armL.root.rotation.x = damp(this.armL.root.rotation.x, armL, poseRate, dt);
    this.armR.root.rotation.x = damp(this.armR.root.rotation.x, armR, poseRate, dt);
    this.armL.root.rotation.z = damp(this.armL.root.rotation.z, -armSpread, 12, dt);
    this.armR.root.rotation.z = damp(this.armR.root.rotation.z, armSpread, 12, dt);
    this.armL.forearm.rotation.x = damp(this.armL.forearm.rotation.x, forearmBend, poseRate, dt);
    this.armR.forearm.rotation.x = damp(this.armR.forearm.rotation.x, forearmBend, poseRate, dt);

    const lookTurn = Math.max(-0.35, Math.min(0.35, -this.turnRate * 0.045));
    this.hood.rotation.x = damp(this.hood.rotation.x, headPitch - lean * 0.5, 8, dt);
    this.hood.rotation.y = damp(this.hood.rotation.y, headYaw + lookTurn, 8, dt);

    this.visual.rotation.x = damp(this.visual.rotation.x, lean, s.dashing ? 24 : 10, dt);
    this.visual.rotation.z = damp(this.visual.rotation.z, roll, 12, dt);

    // ---- Landing squash and dash stretch --------------------------------
    this.squashVel += (-this.squash * 150 - this.squashVel * 15) * dt;
    this.squash += this.squashVel * dt;
    const sq = Math.max(-0.3, Math.min(0.3, this.squash));
    const stretch = d * 0.16;
    const sx = (1 - sq * 0.24) * (1 - stretch * 0.22);
    const sy = (1 + sq * 0.4) * (1 + stretch * 0.08);
    const sz = (1 - sq * 0.24) * (1 + stretch * 0.8);
    this.visual.scale.set(sx, sy, sz);
    // Keep the boots planted while the body compresses.
    this.visual.position.y = damp(this.visual.position.y, bob - 0.9 * (1 - sy), 16, dt);
    this.visual.position.x = damp(this.visual.position.x, Math.sin(p * 0.5) * 0.022 * move01, 12, dt);

    // ---- Scarf ribbons stream back with speed and dash ------------------
    const stream = Math.min(1.25, speed / 9.6) + d * 0.85;
    const basePitch = 0.34 + stream * 0.62 + (s.inverted ? -0.15 : 0);
    this.updateTail(this.tailA, dt, s.time, basePitch, -0.3, 0.1);
    this.updateTail(this.tailB, dt, s.time + 0.7, basePitch * 0.93, 0.08, 0.12);

    // ---- Face: slow blinking eyes ---------------------------------------
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) this.blinkTimer = 3.0 + Math.random() * 2.6;
    const eyeOpen = this.blinkTimer < 0.11 ? 0.12 : 1;
    for (const eye of this.eyes) eye.scale.y = damp(eye.scale.y, eyeOpen, 46, dt);
    this.eyeMat.color.setRGB(2.5, 1.75 + 0.08 * Math.sin(s.time * 1.7), 0.82);

    // ---- Core and gravity ring ------------------------------------------
    const pulse = 1 + 0.12 * Math.sin(s.time * 3.0);
    this.core.scale.setScalar(pulse * (1 + d * 0.4));
    this.core.rotation.y += dt * 1.4;
    (this.coreHalo.material as THREE.SpriteMaterial).opacity = 0.18 + 0.07 * Math.sin(s.time * 3.0) + d * 0.18;

    this.ringPhase += dt * (s.inverted ? 3.2 : 2.0) * (1 + d * 2.2);
    this.ringGroup.position.y = -0.56 - bob * 0.4;
    this.ringGroup.rotation.x = Math.sin(s.time * 0.85) * 0.1 + d * 0.25;
    this.ringGroup.rotation.z = Math.sin(s.time * 0.7) * 0.07;
    for (let i = 0; i < this.satellites.length; i++) {
      const a = this.ringPhase * (i === 0 ? 1 : -1.25) + i * Math.PI;
      this.satellites[i].position.set(Math.cos(a) * 0.47, 0, Math.sin(a) * 0.47);
      this.satellites[i].rotation.y = a;
      this.satellites[i].scale.setScalar(0.85 + 0.25 * Math.sin(s.time * 4 + i * 2));
    }
    this.ringMat.opacity = 0.5 + 0.14 * Math.sin(s.time * 2.2) + d * 0.25;

    // ---- Dash trail ------------------------------------------------------
    this.trailCooldown -= dt;
    if (s.dashing && this.trailCooldown <= 0) {
      const node = this.trailPool[this.trailCursor % this.trailPool.length];
      this.trailCursor++;
      this.trailCooldown = 0.026;
      node.sprite.position.copy(s.pos);
      node.sprite.position.y -= 0.1;
      node.life = node.maxLife;
      node.sprite.visible = true;
    }
    for (const node of this.trailPool) {
      if (node.life <= 0) continue;
      node.life -= dt;
      if (node.life <= 0) {
        node.sprite.visible = false;
        continue;
      }
      const k = node.life / node.maxLife;
      (node.sprite.material as THREE.SpriteMaterial).opacity = 0.36 * k;
      node.sprite.scale.setScalar(0.7 + 0.35 * k);
    }
  }
}
