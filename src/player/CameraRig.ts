import * as THREE from 'three';
import { CAMERA, START, TITLE_FOCUS } from '../game/config';
import type { Physics } from '../physics/Physics';
import type { Player } from './Player';
import { clamp, damp } from '../utils/math';

export type CameraMode = 'title' | 'follow' | 'ending';

const TITLE_FOV = 50;
const ENDING_FOV = 54;

/**
 * Third-person camera. On the title screen it drifts slowly around the
 * wanderer and the skyline; entering play lets the camera glide in behind
 * the wanderer instead of cutting. Look, collision pull-in, the 180° roll
 * when gravity inverts, sprint FOV and trauma-based shake all live here.
 */
export class CameraRig {
  yaw: number = START.yaw;
  pitch: number = START.pitch;
  mode: CameraMode = 'title';

  private aspect = 1;
  private pos = new THREE.Vector3();
  private target = new THREE.Vector3();
  private desired = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private upProbe = new THREE.Vector3(0, 1, 0);
  private smoothTargetY: number | null = null;
  private focus = new THREE.Vector3(TITLE_FOCUS.x, TITLE_FOCUS.y, TITLE_FOCUS.z);
  private endFocus = new THREE.Vector3();
  private endAngle = 0;
  private trauma = 0;
  private currentFov = TITLE_FOV;
  private snapNext = false;
  private rollCurrent = 0;
  /** Seconds of a gentle glide after leaving the title. */
  private enterBlend = 0;

  constructor(private camera: THREE.PerspectiveCamera) {
    this.camera.fov = TITLE_FOV;
    this.camera.updateProjectionMatrix();
    this.computeTitle(0, this.pos);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.focus);
  }

  setAspect(aspect: number): void {
    this.aspect = aspect;
  }

  setMode(mode: CameraMode): void {
    if (this.mode === mode) return;
    if (mode === 'follow' && this.mode === 'title') this.enterBlend = 1.15;
    if (mode === 'follow') this.smoothTargetY = null;
    this.mode = mode;
    if (mode === 'ending') {
      this.endAngle = Math.atan2(this.camera.position.x - this.endFocus.x, this.camera.position.z - this.endFocus.z);
      this.trauma = 0;
    }
  }

  setEndingFocus(point: THREE.Vector3): void {
    this.endFocus.copy(point);
  }

  resetView(yaw = START.yaw, pitch = START.pitch): void {
    this.yaw = yaw;
    this.pitch = pitch;
  }

  /** Jump straight to the desired follow position on the next update. */
  snap(): void {
    this.snapNext = true;
  }

  setView(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = clamp(pitch, CAMERA.minPitch, CAMERA.maxPitch);
  }

  look(dx: number, dy: number, touch: boolean): void {
    if (this.mode !== 'follow') return;
    const sens = touch ? CAMERA.touchSens : CAMERA.mouseSens;
    this.yaw -= dx * sens;
    this.pitch = clamp(this.pitch + dy * sens, CAMERA.minPitch, CAMERA.maxPitch);
  }

  /** Adds camera trauma (0..1). Shake scales with trauma squared. */
  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private computeTitle(time: number, out: THREE.Vector3): void {
    const portrait = this.aspect < 0.85;
    const angle = 0.66 + Math.sin(time * 0.065) * 0.16;
    const radius = portrait ? 29 : 25.5;
    const height = (portrait ? 9.4 : 8.8) + Math.sin(time * 0.11) * 1.1;
    out.set(
      TITLE_FOCUS.x + Math.sin(angle) * radius,
      TITLE_FOCUS.y + height - 3.4,
      TITLE_FOCUS.z + Math.cos(angle) * radius,
    );
  }

  update(dt: number, time: number, player: Player, collider: Parameters<Physics['raycast']>[3], speed01 = 0): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.7);

    if (this.mode === 'title') {
      this.computeTitle(time, this.desired);
      this.pos.x = damp(this.pos.x, this.desired.x, 1.6, dt);
      this.pos.y = damp(this.pos.y, this.desired.y, 1.6, dt);
      this.pos.z = damp(this.pos.z, this.desired.z, 1.6, dt);
      this.camera.position.copy(this.pos);
      this.camera.up.set(0, 1, 0);
      this.focus.set(TITLE_FOCUS.x, TITLE_FOCUS.y + Math.sin(time * 0.09) * 0.45, TITLE_FOCUS.z);
      this.camera.lookAt(this.focus);
      this.applyFov(this.aspect < 0.85 ? 64 : TITLE_FOV, dt);
      return;
    }

    if (this.mode === 'ending') {
      this.endAngle += dt * 0.2;
      const radius = 7.4;
      this.desired.set(
        this.endFocus.x + Math.sin(this.endAngle) * radius,
        this.endFocus.y + 0.4 + Math.sin(time * 0.5) * 0.35,
        this.endFocus.z + Math.cos(this.endAngle) * radius,
      );
      this.pos.x = damp(this.pos.x, this.desired.x, 2.2, dt);
      this.pos.y = damp(this.pos.y, this.desired.y, 2.2, dt);
      this.pos.z = damp(this.pos.z, this.desired.z, 2.2, dt);
      this.camera.position.copy(this.pos);
      this.camera.up.set(0, 1, 0);
      this.target.copy(this.endFocus);
      this.target.y -= 0.35;
      this.camera.lookAt(this.target);
      this.applyFov(ENDING_FOV, dt);
      return;
    }

    // ---- Follow mode -----------------------------------------------------
    this.rollCurrent = damp(this.rollCurrent, Math.PI * player.flipT, 12, dt);
    const cosRoll = Math.cos(this.rollCurrent);
    const pitch = clamp(this.pitch, CAMERA.minPitch, CAMERA.maxPitch);

    // A little look-ahead along the direction of travel.
    const leadX = clamp(player.vel.x * 0.05, -0.45, 0.45);
    const leadZ = clamp(player.vel.z * 0.05, -0.45, 0.45);
    let targetY = player.pos.y + CAMERA.height * cosRoll + 0.12;
    let ceilingY: number | null = null;
    // Enclosed rooms and the low Resonance Span: lower the look target to
    // chest height and keep the camera a little below the ceiling.
    if (this.physicsRef && !player.inverted) {
      const ceiling = this.physicsRef.raycast(player.pos, this.upProbe, CAMERA.height + 1.0, collider);
      if (ceiling) {
        ceilingY = player.pos.y + ceiling.toi;
        targetY = player.pos.y + 0.52;
      }
    }
    if (this.smoothTargetY === null || this.snapNext) this.smoothTargetY = targetY;
    else this.smoothTargetY = damp(this.smoothTargetY, targetY, 9, dt);
    // A gentle over-the-shoulder offset indoors keeps the wanderer from
    // hiding the shrine, switch or reward directly ahead.
    const shoulder = ceilingY !== null ? 0.42 : 0;
    this.target.set(
      player.pos.x + leadX + Math.cos(this.yaw) * shoulder,
      this.smoothTargetY,
      player.pos.z + leadZ - Math.sin(this.yaw) * shoulder,
    );

    const horiz = Math.cos(pitch) * CAMERA.distance;
    const vert = Math.sin(pitch) * CAMERA.distance * cosRoll;
    this.dir.set(Math.sin(this.yaw) * horiz, vert, Math.cos(this.yaw) * horiz);
    const fullDist = this.dir.length();
    this.dir.divideScalar(fullDist || 1);

    // Pull the camera in when solid architecture blocks the view. The camera
    // may come close to the wanderer, but it must never pass through a wall.
    let dist = ceilingY !== null ? Math.min(fullDist, 2.15) : fullDist;
    const hit = this.physicsRef ? this.physicsRef.raycast(this.target, this.dir, fullDist, collider) : null;
    if (hit) dist = Math.max(0.12, Math.min(dist, hit.toi - 0.3));

    this.desired.copy(this.target).addScaledVector(this.dir, dist);
    if (ceilingY !== null) this.desired.y = Math.min(this.desired.y, ceilingY - 0.36);
    if (this.snapNext) {
      this.snapNext = false;
      this.smoothTargetY = targetY;
      this.target.y = targetY;
      this.pos.copy(this.desired);
    }
    const lambda = hit ? 22 : this.enterBlend > 0 ? 3.6 : CAMERA.followLambda;
    this.enterBlend = Math.max(0, this.enterBlend - dt);
    this.pos.x = damp(this.pos.x, this.desired.x, lambda, dt);
    this.pos.y = damp(this.pos.y, this.desired.y, lambda, dt);
    this.pos.z = damp(this.pos.z, this.desired.z, lambda, dt);

    this.camera.position.copy(this.pos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.target);

    // Trauma shake: offset follows trauma squared, with a touch of roll.
    const sh = this.trauma * this.trauma;
    if (sh > 0.0004) {
      this.camera.position.x += Math.sin(time * 47.0) * 0.13 * sh;
      this.camera.position.y += Math.sin(time * 39.0 + 1.3) * 0.13 * sh;
      this.camera.position.z += Math.cos(time * 43.0 + 0.5) * 0.09 * sh;
      this.camera.rotateZ(this.rollCurrent + Math.sin(time * 31.0) * 0.025 * sh);
    } else if (Math.abs(this.rollCurrent) > 0.0001) {
      // Roll the view so inverted gravity reads as "up is down".
      this.camera.rotateZ(this.rollCurrent);
    }

    const baseFov = this.aspect < 0.85 ? CAMERA.fovPortrait : CAMERA.fov;
    this.applyFov(baseFov + CAMERA.fovSprint * speed01 + (player.inverted ? 1.5 : 0), dt);
  }

  /** Physics accessor kept as an optional field to avoid a hard constructor dependency. */
  physicsRef: Physics | null = null;

  private applyFov(target: number, dt: number): void {
    const next = damp(this.currentFov, target, 4.5, dt);
    if (Math.abs(next - this.currentFov) > 0.01) {
      this.currentFov = next;
      this.camera.fov = next;
      this.camera.updateProjectionMatrix();
    }
  }
}
