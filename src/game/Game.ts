import * as THREE from 'three';
import { EventBus, type PromptInfo } from './EventBus';
import { EXCLUSIONS, FRAGMENTS, ISLANDS, MONOLITHS, PORTAL, START, type QualityTier } from './config';
import { Renderer, detectQuality } from '../core/Renderer';
import { Input } from '../core/Input';
import { AudioEngine } from '../core/Audio';
import { Physics } from '../physics/Physics';
import { Sky } from '../world/Sky';
import { buildIslands } from '../world/Islands';
import { Props } from '../world/Props';
import { Particles } from '../world/Particles';
import { Player } from '../player/Player';
import { PlayerModel } from '../player/PlayerModel';
import { CameraRig } from '../player/CameraRig';
import { FragmentSystem } from '../gameplay/Fragments';
import { Portal, type PortalStatus } from '../gameplay/Portal';
import { Interactables } from '../gameplay/Interactables';
import { HUD } from '../ui/HUD';
import { Screens } from '../ui/Screens';
import { TouchControls } from '../ui/TouchControls';

export type GameState = 'loading' | 'intro' | 'playing' | 'complete';

export interface GameSnapshot {
  state: GameState;
  time: number;
  fragments: number;
  total: number;
  portalActive: boolean;
  portalActivation: number;
  completedOnce: boolean;
  player: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    grounded: boolean;
    inverted: boolean;
    flipT: number;
    flips: number;
  };
  camera: { x: number; y: number; z: number; yaw: number; pitch: number; mode: string; fov: number };
  prompt: PromptInfo | null;
  quality: QualityTier;
  fps: number;
  touch: boolean;
}

function detectTouch(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get('touch');
    if (param === '1') return true;
    if (param === '0') return false;
  } catch {
    // ignore
  }
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/**
 * Top-level orchestrator. Owns the loop and wires the independent systems
 * (renderer, physics, world, player, gameplay, UI) together through events.
 */
export class Game {
  readonly events = new EventBus();
  readonly audio = new AudioEngine();
  state: GameState = 'loading';

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  private renderer!: Renderer;
  private quality: QualityTier = 'high';
  private physics!: Physics;
  private sky!: Sky;
  private props!: Props;
  private particles!: Particles;
  private portal!: Portal;
  private fragments!: FragmentSystem;
  private interactables!: Interactables;
  private player!: Player;
  private playerModel!: PlayerModel;
  private cameraRig!: CameraRig;
  private input!: Input;
  private screens!: Screens;
  private hud!: HUD;
  private touch!: TouchControls;

  private isTouch = false;
  private clock = new THREE.Clock(false);
  private elapsed = 0;
  private playTime = 0;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private raf = 0;
  private prompt: PromptInfo | null = null;
  private lastMoveDir = new THREE.Vector3();
  private lockHintShown = false;
  private fps = 60;
  private tutorial = { firstFragment: false, firstFlip: false };
  private timers: number[] = [];

  constructor(private canvas: HTMLCanvasElement) {}

  // ------------------------------------------------------------- init ----

  async init(onProgress: (progress: number, text: string) => void): Promise<void> {
    onProgress(0.06, 'Shaping the sky');
    this.quality = detectQuality();
    this.renderer = new Renderer({ canvas: this.canvas, scene: this.scene, camera: this.camera, quality: this.quality });
    this.scene.fog = new THREE.FogExp2(0x151033, 0.0115);
    this.sky = new Sky();
    this.scene.add(this.sky.group);

    onProgress(0.22, 'Waking the islands');
    this.physics = await Physics.create();
    buildIslands(this.scene, ISLANDS);
    for (const def of ISLANDS) {
      this.physics.addFixedCylinder(def.x, def.y - def.depth / 2, def.z, def.depth / 2, def.radius * 0.96);
    }

    onProgress(0.44, 'Scattering the light');
    this.particles = new Particles(this.scene);
    this.props = new Props(this.scene, ISLANDS, EXCLUSIONS, this.audio, this.quality === 'high');
    this.portal = new Portal(this.scene, this.physics, this.events, this.audio);
    this.fragments = new FragmentSystem(this.scene, FRAGMENTS, this.events, this.particles, this.audio);
    this.interactables = new Interactables(this.scene, this.physics, MONOLITHS);

    onProgress(0.66, 'Finding the wanderer');
    this.player = new Player(this.physics, this.events, this.audio);
    this.playerModel = new PlayerModel(this.scene);
    this.cameraRig = new CameraRig(this.camera, this.physics);

    onProgress(0.84, 'Tuning the resonance');
    this.input = new Input(this.canvas);
    this.input.enabled = false;
    this.isTouch = detectTouch();
    document.body.classList.toggle('is-touch', this.isTouch);
    this.screens = new Screens({
      onEnter: () => this.enter(),
      onRestart: () => this.restart(),
      onContinue: () => this.continueExploring(),
    });
    this.hud = new HUD(this.events, this.input, this.audio, this.screens, FRAGMENTS.length, this.isTouch);
    this.touch = new TouchControls(this.input, this.events);
    this.wireEvents();

    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', this.resize);
    this.canvas.addEventListener('click', this.onCanvasClick);

    onProgress(0.96, 'Aligning the spheres');
    this.sky.update(0, 0, this.camera.position);
    this.renderer.render();

    this.state = 'intro';
    this.clock.start();
    this.raf = requestAnimationFrame(this.frame);
    onProgress(1, 'Ready');
    this.screens.showIntro();
  }

  private wireEvents(): void {
    this.events.on('fragment:collected', ({ count, total }) => {
      this.portal.setProgress(count);
      if (count === 1 && !this.tutorial.firstFragment) {
        this.tutorial.firstFragment = true;
        this.toastLater(this.isTouch ? 'Gravity is a choice here. Tap Flip to invert it.' : 'Gravity is a choice here. Press Q to invert it.', 1500);
      }
      if (count === total) {
        this.portal.awaken();
        return;
      }
      if (count === 4) this.events.emit('toast', { text: 'Something stirs on The Veil…', tone: 'info' });
    });

    this.events.on('gravity:changed', ({ inverted }) => {
      if (inverted && !this.tutorial.firstFlip) {
        this.tutorial.firstFlip = true;
        this.toastLater(
          this.isTouch
            ? 'You fall upward. Land under an island, or flip back above its top.'
            : 'You fall upward. Land under an island, or press Q again above its top.',
          900,
        );
      }
    });

    this.events.on('portal:awakened', () => {
      this.cameraRig.kick(0.12);
      this.events.emit('toast', { text: 'The portal awakens. Reach The Veil and step through.', tone: 'good' });
    });

    this.events.on('portal:entered', () => this.complete());

    this.events.on('player:landed', ({ impact }) => {
      if (impact > 5) this.cameraRig.kick(Math.min(0.09, impact * 0.004));
      this.playerModel.land(Math.min(1, impact / 16));
    });

    this.events.on('player:respawned', () => {
      this.cameraRig.kick(0.05);
      this.screens.flash();
      this.events.emit('toast', { text: 'The sphere returns you to solid ground.', tone: 'warn' });
    });
  }

  private toastLater(text: string, delay: number): void {
    const id = window.setTimeout(() => {
      if (this.state === 'playing') this.events.emit('toast', { text, tone: 'info' });
    }, delay);
    this.timers.push(id);
  }

  // ---------------------------------------------------------- controls ----

  private onCanvasClick = (): void => {
    if (this.state === 'playing' && !this.isTouch && !this.input.isPointerLocked && !this.screens.isHelpOpen) {
      this.input.requestPointerLock();
    }
  };

  private resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.resize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.cameraRig.setAspect(this.camera.aspect);
  };

  // ------------------------------------------------------ state changes ----

  /** Called from the intro button (user gesture). */
  enter(): void {
    if (this.state !== 'intro') return;
    this.audio.uiClick();
    if (!this.isTouch) this.input.requestPointerLock();
    void this.audio.start();
    this.state = 'playing';
    this.screens.hideIntro();
    this.screens.showHud(true);
    this.touch.setActive(this.isTouch);
    this.cameraRig.setMode('follow');
    this.cameraRig.resetView(START.yaw, START.pitch);
    this.cameraRig.snap();
    this.input.enabled = true;
    this.playTime = 0;
    this.accumulator = 0;
    this.events.emit('game:started', {});
    this.toastLater('Recover the eight energy fragments.', 800);
  }

  private complete(): void {
    if (this.state !== 'playing') return;
    this.state = 'complete';
    this.audio.complete();
    this.input.exitPointerLock();
    this.setPrompt(null);
    this.events.emit('hud:visible', { visible: false });
    this.cameraRig.setCinematicFocus(this.portal.ringCenter);
    this.cameraRig.setMode('cinematic');
    const stats = {
      time: this.playTime,
      fragments: this.fragments.collectedCount,
      total: this.fragments.total,
      flips: this.player.flipCount,
    };
    this.events.emit('game:complete', stats);
    this.screens.showComplete(stats);
  }

  /** "Keep exploring" on the completion screen. */
  continueExploring(): void {
    if (this.state !== 'complete') return;
    this.audio.uiClick();
    this.state = 'playing';
    this.screens.hideComplete();
    this.events.emit('hud:visible', { visible: true });
    this.cameraRig.setMode('follow');
    this.cameraRig.snap();
    if (!this.isTouch) this.input.requestPointerLock();
    this.events.emit('toast', { text: 'The sphere is open. Wander freely.', tone: 'good' });
  }

  /** "Begin again" on the completion screen. */
  restart(): void {
    if (this.state !== 'complete') return;
    this.audio.uiClick();
    this.fragments.reset();
    this.portal.reset();
    this.interactables.reset();
    this.player.reset();
    this.cameraRig.resetView(START.yaw, START.pitch);
    this.cameraRig.setMode('follow');
    this.cameraRig.snap();
    this.playTime = 0;
    this.accumulator = 0;
    this.setPrompt(null);
    this.state = 'playing';
    this.screens.hideComplete();
    this.screens.flash();
    this.events.emit('hud:visible', { visible: true });
    this.events.emit('game:restarted', {});
    if (!this.isTouch) this.input.requestPointerLock();
    this.toastLater('The sphere resets. Recover the eight energy fragments.', 600);
  }

  // ---------------------------------------------------------- gameplay ----

  private setPrompt(next: PromptInfo | null): void {
    const prev = this.prompt;
    if ((prev?.key ?? '') === (next?.key ?? '') && (prev?.label ?? '') === (next?.label ?? '') && (prev?.action ?? '') === (next?.action ?? '')) {
      return;
    }
    this.prompt = next;
    this.events.emit('prompt:changed', next);
  }

  private updatePrompts(portalStatus: PortalStatus): void {
    if (this.state !== 'playing') {
      this.setPrompt(null);
      return;
    }
    const monolith = this.interactables.nearest(this.player.pos);
    if (monolith) {
      this.setPrompt({ key: 'E', label: 'Listen', action: 'interact' });
      return;
    }
    if (portalStatus === 'near') {
      if (this.portal.active) {
        this.setPrompt({ key: '', label: 'Step through the awakened portal', action: 'portal' });
      } else {
        const rem = this.fragments.remaining;
        this.setPrompt({
          key: '',
          label: `The portal sleeps — ${rem} fragment${rem === 1 ? '' : 's'} remain`,
          action: 'info',
        });
      }
      return;
    }
    this.setPrompt(null);
  }

  private tryInteract(): void {
    if (this.state !== 'playing') return;
    const monolith = this.interactables.nearest(this.player.pos);
    if (monolith) {
      this.interactables.interact(monolith, this.events, this.audio);
      return;
    }
    const portalBase = new THREE.Vector3(PORTAL.x, PORTAL.y + 1.5, PORTAL.z);
    if (!this.portal.active && this.player.pos.distanceTo(portalBase) < 6.5) {
      const rem = this.fragments.remaining;
      this.events.emit('toast', {
        text: `The portal sleeps. ${rem} fragment${rem === 1 ? '' : 's'} still scattered.`,
        tone: 'warn',
      });
    }
  }

  // -------------------------------------------------------------- loop ----

  private frame = (): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (dt > 0) this.fps = this.fps * 0.94 + (1 / dt) * 0.06;
    this.elapsed += dt;
    const time = this.elapsed;

    const look = this.input.consumeLook();
    if (this.state === 'playing') this.cameraRig.look(look.x, look.y, this.input.lastLookWasTouch);

    let portalStatus: PortalStatus = 'idle';

    if (this.state === 'playing') {
      this.playTime += dt;
      this.accumulator += dt;

      const wantJump = this.input.wasPressed('Space');
      const wantFlip = this.input.wasPressed('KeyQ') || this.input.wasPressed('KeyF');
      const move = this.input.getMove();
      const yaw = this.cameraRig.yaw;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      let mx = fx * move.y + rx * move.x;
      let mz = fz * move.y + rz * move.x;
      const mlen = Math.hypot(mx, mz);
      if (mlen > 1) {
        mx /= mlen;
        mz /= mlen;
      }
      if (mlen > 0.05) this.lastMoveDir.set(mx, 0, mz).normalize();
      else this.lastMoveDir.set(0, 0, 0);
      const sprint = this.input.isSprinting();

      let steps = 0;
      while (this.accumulator >= this.fixedDt && steps < 4) {
        this.player.update(this.fixedDt, {
          moveX: mx,
          moveZ: mz,
          jump: wantJump && steps === 0,
          flip: wantFlip && steps === 0,
          sprint,
        });
        this.physics.step(this.fixedDt);
        this.accumulator -= this.fixedDt;
        steps++;
      }
      if (steps === 4) this.accumulator = 0;

      this.player.updateVisual(dt);
      this.fragments.update(dt, time, this.player.pos);
      portalStatus = this.portal.update(dt, time, this.player.pos);
      this.updatePrompts(portalStatus);
      if (this.input.wasPressed('KeyE')) this.tryInteract();
      this.props.update(dt, time, this.player.pos);
      this.audio.update(dt, this.player.inverted, portalStatus === 'near' ? 1 : 0);
    } else {
      this.player.updateVisual(dt);
      this.fragments.update(dt, time, null);
      portalStatus = this.portal.update(dt, time, null);
      this.props.update(dt, time, this.player.pos);
      this.updatePrompts(portalStatus);
    }

    this.particles.update(dt, time);
    this.playerModel.update(dt, {
      pos: this.player.pos,
      moveDir: this.lastMoveDir,
      speed: Math.hypot(this.player.vel.x, this.player.vel.z),
      grounded: this.player.grounded,
      flipT: this.player.flipT,
      inverted: this.player.inverted,
      time,
    });
    this.cameraRig.update(dt, time, this.player, this.player.collider);
    this.sky.update(dt, time, this.camera.position);

    const showLockHint = this.state === 'playing' && !this.isTouch && !this.input.isPointerLocked && !this.screens.isHelpOpen;
    if (showLockHint !== this.lockHintShown) {
      this.lockHintShown = showLockHint;
      this.hud.setLockHintVisible(showLockHint);
    }

    this.renderer.render();
    this.input.endFrame();
  };

  // ------------------------------------------------------------- debug ----

  snapshot(): GameSnapshot {
    return {
      state: this.state,
      time: this.playTime,
      fragments: this.fragments.collectedCount,
      total: this.fragments.total,
      portalActive: this.portal.active,
      portalActivation: this.portal.active ? 1 : 0,
      completedOnce: this.state === 'complete',
      player: {
        x: this.player.pos.x,
        y: this.player.pos.y,
        z: this.player.pos.z,
        vx: this.player.vel.x,
        vy: this.player.vel.y,
        vz: this.player.vel.z,
        grounded: this.player.grounded,
        inverted: this.player.inverted,
        flipT: this.player.flipT,
        flips: this.player.flipCount,
      },
      camera: {
        x: this.camera.position.x,
        y: this.camera.position.y,
        z: this.camera.position.z,
        yaw: this.cameraRig.yaw,
        pitch: this.cameraRig.pitch,
        mode: this.cameraRig.mode,
        fov: this.camera.fov,
      },
      prompt: this.prompt,
      quality: this.quality,
      fps: Math.round(this.fps),
      touch: this.isTouch,
    };
  }

  debugTeleport(x: number, y: number, z: number): void {
    this.player.teleport(x, y, z);
  }

  debugLook(dx: number, dy: number): void {
    this.input.addLook(dx, dy);
  }

  debugSetView(yaw: number, pitch: number): void {
    this.cameraRig.setView(yaw, pitch);
  }

  debugFlip(): void {
    this.player.toggleInverted();
  }

  debugInteract(): void {
    this.tryInteract();
  }

  debugCollectAll(): void {
    this.fragments.collectAll();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('orientationchange', this.resize);
    this.canvas.removeEventListener('click', this.onCanvasClick);
    this.input?.dispose();
    this.renderer?.dispose();
  }
}
