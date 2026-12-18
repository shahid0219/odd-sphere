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
  jump: boolean;
  flip: boolean;
  sprint: boolean;
}

/**
 * Kinematic character controller powered by Rapier.
 *
 * Gravity polarity: the wanderer can invert their personal gravity. Normal
 * gravity pulls them down onto island tops; inverted gravity pulls them up
 * onto island undersides (or lets them rise past a top and flip back down).
 */
export class Player {
  readonly pos = new THREE.Vector3(START.x, START.y, START.z);
  readonly vel = new THREE.Vector3();
  grounded = false;
  inverted = false;
  /** 0 = normal, 1 = inverted. Smoothed for the camera roll and model flip. */
  flipT = 0;
  flipCount = 0;

  readonly collider: RAPIER.Collider;
  private body: RAPIER.RigidBody;
  private controller: RAPIER.KinematicCharacterController;
  private flipCooldown = 0;
  private ungroundTimer = 0;
  private lastSafe = new THREE.Vector3(START.x, START.y, START.z);
  private safeTimer = 0;
  private prevGrounded = false;
  private prevVelY = 0;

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
    this.controller.enableAutostep(0.38, 0.2, true);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((35 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(false);
    this.controller.setCharacterMass(70);
  }

  get upSign(): number {
    return this.inverted ? -1 : 1;
  }

  /** One fixed physics step. */
  update(dt: number, cmd: PlayerCommand): void {
    this.flipCooldown = Math.max(0, this.flipCooldown - dt);
    this.ungroundTimer = Math.max(0, this.ungroundTimer - dt);

    if (cmd.flip && this.flipCooldown <= 0) this.toggleInverted();

    const upSign = this.upSign;
    const gravity = this.inverted ? PLAYER.invertedGravity : PLAYER.gravity;
    // The character controller's "up" must follow gravity so that ground
    // detection, snapping and autostep work on island undersides too.
    this.controller.setUp({ x: 0, y: upSign, z: 0 });

    // Horizontal velocity.
    const speed = cmd.sprint ? PLAYER.sprintSpeed : PLAYER.moveSpeed;
    const accel = (this.grounded ? PLAYER.groundAccel : PLAYER.airAccel) * dt;
    this.vel.x = moveToward(this.vel.x, cmd.moveX * speed, accel);
    this.vel.z = moveToward(this.vel.z, cmd.moveZ * speed, accel);

    // Vertical velocity (gravity along the current up axis).
    this.vel.y -= gravity * upSign * dt;
    if (this.inverted) this.vel.y = Math.min(this.vel.y, PLAYER.maxRise);
    else this.vel.y = Math.max(this.vel.y, -PLAYER.maxFall);

    let jumped = false;
    if (cmd.jump && this.grounded) {
      this.vel.y = PLAYER.jumpSpeed * upSign;
      this.grounded = false;
      this.ungroundTimer = 0.12;
      jumped = true;
      this.events.emit('player:jumped', {});
      this.audio.jump();
    }

    // Moving away from the ground (jumping, or rising after a flip) must not
    // be pulled back by snap-to-ground.
    const movingAway = this.vel.y * upSign > 0.05;
    if (movingAway) this.controller.disableSnapToGround();
    else this.controller.enableSnapToGround(0.35);

    const desired = { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt };
    this.controller.computeColliderMovement(this.collider, desired);
    const mv = this.controller.computedMovement();
    this.pos.x += mv.x;
    this.pos.y += mv.y;
    this.pos.z += mv.z;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });

    const velBefore = this.vel.y;
    this.grounded = !jumped && !movingAway && this.ungroundTimer <= 0 && this.controller.computedGrounded();
    if (this.grounded && this.vel.y * upSign < 0) this.vel.y = 0;

    // Landing feedback.
    if (this.grounded && !this.prevGrounded && !jumped) {
      const impact = Math.abs(velBefore);
      if (impact > 1.5) {
        this.events.emit('player:landed', { impact });
        this.audio.land(impact);
      }
    }
    this.prevGrounded = this.grounded;
    this.prevVelY = velBefore;

    // Inverted flight auto-reverts near the ceiling of the play space.
    if (this.inverted && !this.grounded && this.pos.y > PLAYER.maxAltitude) {
      this.setInverted(false);
    }

    // Remember the last stable ground under normal gravity.
    if (this.grounded && !this.inverted) {
      this.safeTimer += dt;
      if (this.safeTimer > PLAYER.safeDelay) {
        this.lastSafe.set(this.pos.x, this.pos.y + 0.05, this.pos.z);
      }
    } else {
      this.safeTimer = 0;
    }

    // Fell into the void: return to the last safe ground.
    if (this.pos.y < PLAYER.voidY) this.respawn();
  }

  /** Smoothed flip value for visuals; call once per rendered frame. */
  updateVisual(dt: number): void {
    this.flipT = damp(this.flipT, this.inverted ? 1 : 0, 7, dt);
  }

  toggleInverted(): void {
    this.setInverted(!this.inverted);
  }

  setInverted(value: boolean, silent = false): void {
    if (this.inverted === value) return;
    this.inverted = value;
    this.flipCooldown = PLAYER.flipCooldown;
    // Kick toward the new ground: up when inverting, down when restoring.
    this.vel.y = PLAYER.flipKick * (value ? 1 : -1);
    this.grounded = false;
    this.ungroundTimer = 0.08;
    if (!silent) {
      this.flipCount++;
      this.events.emit('gravity:changed', { inverted: value });
      this.audio.flip(value);
    }
  }

  respawn(): void {
    this.pos.copy(this.lastSafe);
    this.vel.set(0, 0, 0);
    if (this.inverted) {
      this.inverted = false;
      this.events.emit('gravity:changed', { inverted: false });
    }
    this.body.setTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z }, true);
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    this.grounded = false;
    this.prevGrounded = false;
    this.ungroundTimer = 0.1;
    this.flipCooldown = 0.3;
    this.safeTimer = 0;
    this.events.emit('player:respawned', {});
    this.audio.respawn();
  }

  teleport(x: number, y: number, z: number): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.body.setTranslation({ x, y, z }, true);
    this.body.setNextKinematicTranslation({ x, y, z });
    this.grounded = false;
    this.prevGrounded = false;
    this.ungroundTimer = 0.1;
    this.safeTimer = 0;
  }

  reset(): void {
    this.inverted = false;
    this.flipT = 0;
    this.flipCount = 0;
    this.flipCooldown = 0.3;
    this.lastSafe.set(START.x, START.y, START.z);
    this.teleport(START.x, START.y, START.z);
    this.events.emit('gravity:changed', { inverted: false });
  }

  /** Last recorded vertical speed before ground contact (for diagnostics). */
  get lastImpactSpeed(): number {
    return Math.abs(this.prevVelY);
  }
}
