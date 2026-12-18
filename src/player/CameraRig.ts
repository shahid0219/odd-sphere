import * as THREE from 'three';
import { CAMERA, START } from '../game/config';
import type { Physics } from '../physics/Physics';
import type { Player } from './Player';
import { clamp, damp } from '../utils/math';

export type CameraMode = 'title' | 'follow' | 'cinematic';

const TITLE_FOCUS = new THREE.Vector3(2, 6.2, -8);
const TITLE_FOV = 54;
const CINEMATIC_FOV = 56;

/**
 * Third-person orbit camera with pointer/touch look, collision pull-in,
 * a 180° roll when gravity inverts, plus title and completion orbits.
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
  private kickValue = 0;
  private cineFocus = new THREE.Vector3();
  private cineAngle = 0;
  private titleAngle = 0.55;
  private currentFov = TITLE_FOV;
  private snapNext = false;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private physics: Physics,
  ) {
    this.camera.fov = TITLE_FOV;
    this.camera.updateProjectionMatrix();
    this.computeTitle(0, this.pos);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(TITLE_FOCUS);
  }

  setAspect(aspect: number): void {
    this.aspect = aspect;
  }

  setMode(mode: CameraMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode === 'cinematic') {
      this.cineAngle = Math.atan2(this.camera.position.x - this.cineFocus.x, this.camera.position.z - this.cineFocus.z);
    }
  }

  setCinematicFocus(point: THREE.Vector3): void {
    this.cineFocus.copy(point);
  }

  resetView(yaw = START.yaw, pitch = START.pitch): void {
    this.yaw = yaw;
    this.pitch = pitch;
    this.kickValue = 0;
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

  /** Small camera dip used for landings, flips and portal events. */
  kick(amount: number): void {
    this.kickValue = Math.max(this.kickValue, amount);
  }

  private computeTitle(time: number, out: THREE.Vector3): void {
    const angle = this.titleAngle + time * 0.04;
    const radius = 31;
    out.set(
      TITLE_FOCUS.x + Math.sin(angle) * radius,
      TITLE_FOCUS.y + 6.5 + Math.sin(time * 0.11) * 2.2,
      TITLE_FOCUS.z + Math.cos(angle) * radius,
    );
  }

  update(dt: number, time: number, player: Player, playerCollider: Parameters<Physics['raycast']>[3]): void {
    this.kickValue = damp(this.kickValue, 0, 5.5, dt);

    if (this.mode === 'title') {
      this.computeTitle(time, this.desired);
      this.pos.x = damp(this.pos.x, this.desired.x, 2.2, dt);
      this.pos.y = damp(this.pos.y, this.desired.y, 2.2, dt);
      this.pos.z = damp(this.pos.z, this.desired.z, 2.2, dt);
      this.camera.position.copy(this.pos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(TITLE_FOCUS);
      this.applyFov(TITLE_FOV, dt);
      return;
    }

    if (this.mode === 'cinematic') {
      this.cineAngle += dt * 0.13;
      const radius = 8.6;
      this.desired.set(
        this.cineFocus.x + Math.sin(this.cineAngle) * radius,
        this.cineFocus.y + 1.3 + Math.sin(time * 0.4) * 0.5,
        this.cineFocus.z + Math.cos(this.cineAngle) * radius,
      );
      this.pos.x = damp(this.pos.x, this.desired.x, 2.6, dt);
      this.pos.y = damp(this.pos.y, this.desired.y, 2.6, dt);
      this.pos.z = damp(this.pos.z, this.desired.z, 2.6, dt);
      this.camera.position.copy(this.pos);
      this.camera.up.set(0, 1, 0);
      this.target.copy(this.cineFocus);
      this.target.y -= 0.5;
      this.camera.lookAt(this.target);
      this.applyFov(CINEMATIC_FOV, dt);
      return;
    }

    // ---- Follow mode -----------------------------------------------------
    const roll = Math.PI * player.flipT;
    const cosRoll = Math.cos(roll);
    const pitch = clamp(this.pitch + this.kickValue, CAMERA.minPitch - 0.1, CAMERA.maxPitch + 0.1);

    this.target.set(player.pos.x, player.pos.y + CAMERA.height * cosRoll, player.pos.z);

    const horiz = Math.cos(pitch) * CAMERA.distance;
    const vert = Math.sin(pitch) * CAMERA.distance * cosRoll;
    this.dir.set(Math.sin(this.yaw) * horiz, vert, Math.cos(this.yaw) * horiz);
    const fullDist = this.dir.length();
    this.dir.divideScalar(fullDist || 1);

    // Pull the camera in when an island blocks the view.
    let dist = fullDist;
    const hit = this.physics.raycast(this.target, this.dir, fullDist, playerCollider);
    if (hit) dist = Math.max(1.2, hit.toi - 0.5);

    this.desired.copy(this.target).addScaledVector(this.dir, dist);
    if (this.snapNext) {
      this.snapNext = false;
      this.pos.copy(this.desired);
    }
    const lambda = hit ? 22 : CAMERA.followLambda;
    this.pos.x = damp(this.pos.x, this.desired.x, lambda, dt);
    this.pos.y = damp(this.pos.y, this.desired.y, lambda, dt);
    this.pos.z = damp(this.pos.z, this.desired.z, lambda, dt);

    this.camera.position.copy(this.pos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.target);
    // Roll the view so inverted gravity reads as "up is down".
    if (Math.abs(roll) > 0.0001) this.camera.rotateZ(roll);

    const baseFov = this.aspect < 0.85 ? CAMERA.fovPortrait : CAMERA.fov;
    this.applyFov(baseFov, dt);
  }

  private applyFov(target: number, dt: number): void {
    const next = damp(this.currentFov, target, 4, dt);
    if (Math.abs(next - this.currentFov) > 0.01) {
      this.currentFov = next;
      this.camera.fov = next;
      this.camera.updateProjectionMatrix();
    }
  }
}
