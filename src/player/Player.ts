import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER, START } from '../game/config';
import type { Physics } from '../physics/Physics';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import { damp, moveToward } from '../utils/math';

export interface PlayerCommand {
  /** Desired horizontal movement direction in world space (length ≤ 1). */
  moveX: number;
  moveZ: number;
  /** Jump pressed this step (buffered for a short time). */
  jump: boolean;
  /** Jump still held (longer hold = higher jump). */
  jumpHeld: boolean;
  flip: boolean;
  sprint: boolean;
  /** Upward speed supplied by an updraft (0 when outside one). */
  updraft: number;
  /** Dash pressed this step. */
  dash: boolean;
  /** Unit horizontal dash direction, already relative to the camera. */
  dashX: number;
  dashZ: number;
  /** False inside sealed resonance zones where gravity cannot be inverted. */
  allowFlip: boolean;
  /** False inside sealed resonance zones where leaping and gliding are sealed. */
  allowJump: boolean;
}

const DASH_SPEED = 18;
const DASH_DURATION = 0.25;
const DASH_COOLDOWN = 2.6;

/**
 * Kinematic character controller powered by Rapier.
 *
 * Tuned to feel generous: coyote time, jump buffering, variable jump height,
 * strong air control and snappy falls. Gravity polarity can be inverted at
 * any time: normal gravity lands on island tops, inverted gravity pulls the
 * wanderer up onto island undersides.
 */
export class Player {
  readonly pos = new THREE.Vector3(START.x, START.y, START.z);
  readonly vel = new THREE.Vector3();
  grounded = false;
  inverted = false;
  /** 0 = normal, 1 = inverted. Smoothed for the camera roll and model flip. */
  flipT = 0;
  flipCount = 0;
  /** True while an updraft is carrying the wanderer. */
  lifting = false;

  readonly collider: RAPIER.Collider;
  private body: RAPIER.RigidBody;
  private controller: RAPIER.KinematicCharacterController;
  private flipCooldown = 0;
  private ungroundTimer = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpAge = 0;
  private jumpsUsed = 0;
  glideActive = false;
  dashUnlocked = false;
  readonly dashDir = new THREE.Vector3(0, 0, -1);
  private dashCooldown = 0;
  private dashTimer = 0;
  private respawnPoint = new THREE.Vector3(START.x, START.y, START.z);
  private respawnLabel = 'Threshold';
  private prevGrounded = false;

  constructor(
    physics: Physics,
    private events: EventBus,
    private audio: AudioEngine,
  ) {
    this.body = physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.pos.x, this.pos.y, this.pos.z),
    );
    this.collider = physics.world.createCollider(
      RAPIER.ColliderDesc.capsule(PLAYER.halfHeight, PLAYER.radius).setFriction(0.0),
      this.body,
    );
    this.controller = physics.world.createCharacterController(0.02);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.enableAutostep(0.42, 0.22, true);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((35 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(false);
    this.controller.setCharacterMass(70);
  }

  get upSign(): number {
    return this.inverted ? -1 : 1;
  }

  get respawnName(): string {
    return this.respawnLabel;
  }

  get isDashing(): boolean {
    return this.dashTimer > 0;
  }

  get dashCooldownRatio(): number {
    return Math.min(1, this.dashCooldown / DASH_COOLDOWN);
  }

  get dashReady(): boolean {
    return this.dashUnlocked && this.dashCooldown <= 0;
  }

  /** One fixed physics step. */
  update(dt: number, cmd: PlayerCommand): void {
    this.flipCooldown = Math.max(0, this.flipCooldown - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.ungroundTimer = Math.max(0, this.ungroundTimer - dt);
    this.jumpAge += dt;
    this.lifting = false;

    if (cmd.flip) {
      if (cmd.allowFlip && this.flipCooldown <= 0) this.setInverted(!this.inverted);
      else if (!cmd.allowFlip) this.events.emit('gravity:sealed', {});
    }

    // Resonance dash: a short horizontal burst along the camera-relative
    // movement direction. With no movement input, Game supplies camera forward.
    if (cmd.dash && this.dashUnlocked && this.dashCooldown <= 0) {
      let dx = cmd.dashX;
      let dz = cmd.dashZ;
      const len = Math.hypot(dx, dz);
      if (len >= 0.1) {
        dx /= len;
        dz /= len;
        this.dashDir.set(dx, 0, dz);
        this.vel.x = dx * DASH_SPEED;
        this.vel.z = dz * DASH_SPEED;
        // Hold altitude through the burst so the dash is a true horizontal
        // crossing; gravity resumes when the burst ends.
        this.vel.y = 0;
        this.dashTimer = DASH_DURATION;
        this.dashCooldown = DASH_COOLDOWN;
        this.grounded = false;
        this.ungroundTimer = DASH_DURATION;
        this.events.emit('player:dashed', { x: dx, z: dz });
      }
    }

    const upSign = this.upSign;
    // The character controller's "up" must follow gravity so that ground
    // detection, snapping and autostep work on island undersides too.
    this.controller.setUp({ x: 0, y: upSign, z: 0 });

    // Horizontal velocity: quick on the ground, still responsive in the air.
    // During the dash window, hold the burst speed so it covers a real gap.
    const speed = cmd.sprint ? PLAYER.sprintSpeed : PLAYER.moveSpeed;
    if (this.dashTimer > 0) {
      this.vel.x = this.dashDir.x * DASH_SPEED;
      this.vel.z = this.dashDir.z * DASH_SPEED;
    } else {
      const accel = (this.grounded ? PLAYER.groundAccel : PLAYER.airAccel) * dt;
      this.vel.x = moveToward(this.vel.x, cmd.moveX * speed, accel);
      this.vel.z = moveToward(this.vel.z, cmd.moveZ * speed, accel);
    }

    // Coyote time + jump buffering.
    if (this.grounded) {
      this.coyoteTimer = PLAYER.coyoteTime;
      this.jumpsUsed = 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (cmd.jump) this.jumpBufferTimer = cmd.allowJump ? PLAYER.jumpBuffer : 0;
    else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    let jumped = false;
    // First jump (grounded / coyote) or a single double jump in the air.
    const canDouble = !this.grounded && this.jumpsUsed === 1 && !this.inverted;
    if (cmd.allowJump && this.jumpBufferTimer > 0 && (this.grounded || this.coyoteTimer > 0 || canDouble)) {
      const boost = canDouble ? PLAYER.jumpSpeed * 0.82 : PLAYER.jumpSpeed;
      this.vel.y = boost * upSign;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.ungroundTimer = 0.12;
      this.jumpAge = 0;
      this.jumpsUsed++;
      jumped = true;
      this.events.emit('player:jumped', {});
      this.audio.jump();
    }

    // Vertical velocity along the current gravity axis.
    const falling = this.vel.y * upSign < 0;
    let gravity: number;
    if (this.inverted) gravity = PLAYER.invertedGravity;
    else if (falling && cmd.jumpHeld && cmd.allowJump) gravity = PLAYER.gravity * 0.22;
    else if (falling) gravity = PLAYER.fallGravity;
    else if (!cmd.jumpHeld && this.jumpAge > PLAYER.jumpCutMinTime) gravity = PLAYER.jumpCutGravity;
    else gravity = PLAYER.gravity;
    if (this.dashTimer > 0) gravity = 0;
    this.vel.y -= gravity * upSign * dt;

    if (this.inverted) this.vel.y = Math.min(this.vel.y, PLAYER.maxRise);
    else this.vel.y = Math.max(this.vel.y, -PLAYER.maxFall);

    // Glide: holding jump while falling softens gravity and caps descent.
    this.glideActive = false;
    if (cmd.allowJump && !this.grounded && !this.inverted && cmd.jumpHeld && this.vel.y < 0) {
      this.glideActive = true;
      this.vel.y = Math.max(this.vel.y, -4.2);
    }

    // Updraft (the Skywell): holds the wanderer inside the column and carries them up.
    if (cmd.updraft > 0 && !this.inverted) {
      this.vel.x = moveToward(this.vel.x, 0, 120 * dt);
      this.vel.z = moveToward(this.vel.z, 0, 120 * dt);
      this.vel.y = moveToward(this.vel.y, cmd.updraft, 95 * dt);
      this.ungroundTimer = Math.max(this.ungroundTimer, 0.07);
      if (this.vel.y > 0.5) this.lifting = true;
    }

    // Moving away from the current ground (jumping, rising after a flip or in
    // an updraft) must not be pulled back by snap-to-ground.
    const movingAway = this.vel.y * upSign > 0.05;
    if (movingAway) this.controller.disableSnapToGround();
    else this.controller.enableSnapToGround(0.35);

    const velBefore = this.vel.y;
    const desired = { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt };
    this.controller.computeColliderMovement(this.collider, desired);
    const mv = this.controller.computedMovement();
    this.pos.x += mv.x;
    this.pos.y += mv.y;
    this.pos.z += mv.z;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });

    // A low roof must stop upward momentum, not pin the wanderer beneath it.
    // Zeroing the climb here also consumes the double jump on a ceiling bonk.
    const wantUp = desired.y * upSign;
    const gotUp = mv.y * upSign;
    if (wantUp > 0.004 && gotUp < wantUp * 0.5) {
      this.vel.y = 0;
      this.ungroundTimer = Math.max(this.ungroundTimer, 0.05);
      if (this.jumpsUsed === 1) this.jumpsUsed = 2;
    }

    this.grounded = !jumped && !movingAway && this.ungroundTimer <= 0 && this.controller.computedGrounded();
    if (this.grounded) {
      if (this.vel.y * upSign < 0) this.vel.y = 0;
      this.jumpAge = 0;
    }

    // Landing feedback.
    if (this.grounded && !this.prevGrounded && !jumped) {
      const impact = Math.abs(velBefore);
      if (impact > 1.5) {
        this.events.emit('player:landed', { impact });
        this.audio.land(impact);
      }
    }
    this.prevGrounded = this.grounded;

    // Safety net: inverted flight reverts above the sky ceiling so nobody can
    // drift away forever. The wanderer then falls back down under control.
    if (this.inverted && !this.grounded && this.pos.y > PLAYER.maxAltitude) {
      this.setInverted(false, false, true);
    }

    // Fell into the void: return to the last lit lantern.
    if (this.pos.y < PLAYER.voidY) this.respawn();
  }

  /** Smoothed flip value for visuals; call once per rendered frame. */
  updateVisual(dt: number): void {
    this.flipT = damp(this.flipT, this.inverted ? 1 : 0, 9, dt);
  }

  toggleInverted(): void {
    this.setInverted(!this.inverted);
  }

  unlockDash(): void {
    this.dashUnlocked = true;
  }

  setInverted(value: boolean, silent = false, automatic = false): void {
    if (this.inverted === value) return;
    this.inverted = value;
    this.flipCooldown = PLAYER.flipCooldown;
    // Kick toward the new ground: up when inverting, down when restoring.
    this.vel.y = PLAYER.flipKick * (value ? 1 : -1);
    this.grounded = false;
    this.prevGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.ungroundTimer = 0.08;
    if (!silent) {
      this.flipCount++;
      this.events.emit('gravity:changed', { inverted: value, automatic });
      this.audio.flip(value);
    }
  }

  /** Sets where the player returns after falling into the void. */
  setRespawnPoint(x: number, y: number, z: number, label: string): void {
    this.respawnPoint.set(x, y, z);
    this.respawnLabel = label;
  }

  /** Teleports to a spawn point without emitting a respawn event. */
  placeAt(x: number, y: number, z: number): void {
    this.teleport(x, y, z);
    this.inverted = false;
    this.flipT = 0;
    this.body.setTranslation({ x, y, z }, true);
  }

  respawn(): void {
    const wasInverted = this.inverted;
    this.pos.copy(this.respawnPoint);
    this.vel.set(0, 0, 0);
    this.dashTimer = 0;
    this.inverted = false;
    this.body.setTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z }, true);
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    this.grounded = false;
    this.prevGrounded = false;
    this.ungroundTimer = 0.1;
    this.flipCooldown = 0.3;
    this.jumpsUsed = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpAge = 0;
    this.dashDir.set(0, 0, -1);
    if (wasInverted) this.events.emit('gravity:changed', { inverted: false });
    this.events.emit('player:respawned', { label: this.respawnLabel });
    this.audio.respawn();
  }

  teleport(x: number, y: number, z: number): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.dashTimer = 0;
    this.body.setTranslation({ x, y, z }, true);
    this.body.setNextKinematicTranslation({ x, y, z });
    this.grounded = false;
    this.prevGrounded = false;
    this.ungroundTimer = 0.1;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpAge = 0;
    this.jumpsUsed = 0;
  }

  reset(): void {
    this.inverted = false;
    this.flipT = 0;
    this.flipCount = 0;
    this.flipCooldown = 0.3;
    this.dashUnlocked = false;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.dashDir.set(0, 0, -1);
    this.jumpsUsed = 0;
    this.respawnPoint.set(START.x, START.y, START.z);
    this.respawnLabel = 'Threshold';
    this.teleport(START.x, START.y, START.z);
    this.events.emit('gravity:changed', { inverted: false });
  }
}
