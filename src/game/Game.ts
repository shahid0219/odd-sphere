import * as THREE from 'three';
import { EventBus, type PromptInfo } from './EventBus';
import {
  BELL,
  ECHOES,
  EXCLUSIONS,
  ISLANDS,
  LANTERNS,
  MOTES,
  PORTAL,
  SKYWELL,
  START,
  STAND_HEIGHT,
  type QualityTier,
} from './config';
import { SaveStore } from './SaveStore';
import { Renderer, detectQuality } from '../core/Renderer';
import { Input } from '../core/Input';
import { AudioEngine } from '../core/Audio';
import { Physics } from '../physics/Physics';
import { Sky } from '../world/Sky';
import { buildIslands, type IslandVisual } from '../world/Islands';
import { Props } from '../world/Props';
import { Particles } from '../world/Particles';
import { Player } from '../player/Player';
import { PlayerModel } from '../player/PlayerModel';
import { CameraRig } from '../player/CameraRig';
import { FragmentSystem } from '../gameplay/Fragments';
import { Portal, type PortalStatus } from '../gameplay/Portal';
import { Checkpoints } from '../gameplay/Checkpoints';
import { Echoes } from '../gameplay/Echoes';
import { RisingWay } from '../gameplay/RisingWay';
import { Skywell } from '../gameplay/Skywell';
import { HUD } from '../ui/HUD';
import { Screens } from '../ui/Screens';
import { TouchControls } from '../ui/TouchControls';
import { getShadowTexture } from '../utils/textures';
import { clamp, damp } from '../utils/math';

export type GameState = 'loading' | 'title' | 'playing' | 'ending' | 'complete';

export interface GameSnapshot {
  state: GameState;
  time: number;
  motes: number[];
  motesCount: number;
  motesTotal: number;
  lanterns: string[];
  lantern: string;
  bridgeOpen: boolean;
  bellRung: boolean;
  echoes: string[];
  portalActive: boolean;
  prompt: PromptInfo | null;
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
    lifting: boolean;
  };
  camera: { x: number; y: number; z: number; yaw: number; pitch: number; mode: string; fov: number };
  quality: QualityTier;
  fps: number;
  dpr: number;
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
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
  private renderer!: Renderer;
  private quality: QualityTier = 'high';
  private physics!: Physics;
  private sky!: Sky;
  private islands: IslandVisual[] = [];
  private props!: Props;
  private particles!: Particles;
  private portal!: Portal;
  private motes!: FragmentSystem;
  private echoes!: Echoes;
  private lanterns!: Checkpoints;
  private risingWay!: RisingWay;
  private skywell!: Skywell;
  private save!: SaveStore;
  private player!: Player;
  private playerModel!: PlayerModel;
  private cameraRig!: CameraRig;
  private input!: Input;
  private screens!: Screens;
  private hud!: HUD;
  private touch!: TouchControls;
  private blob!: THREE.Mesh;
  private blobMat!: THREE.MeshBasicMaterial;
  private guideGroup!: THREE.Group;
  private guideBeam!: THREE.Mesh;
  private guideArrow!: THREE.Mesh;
  private guideMat!: THREE.MeshBasicMaterial;
  private guideTarget = new THREE.Vector3();
  private guideVisible = false;
  private journalOpen = false;
  private currentQuest = '';


  private isTouch = false;
  private clock = new THREE.Clock(false);
  private elapsed = 0;
  private playTime = 0;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private raf = 0;
  private prompt: PromptInfo | null = null;
  private lastMoveDir = new THREE.Vector3();
  private footstepTimer = 0;
  private lookHintShown = false;
  private fps = 60;
  private queueJump = false;
  private queueFlip = false;
  private endingTimer = 0;
  private finalStats = { time: 0, motes: 0, total: 0, flips: 0 };
  private recovering = false;
  private tmpVec = new THREE.Vector3();

  constructor(
    private canvas: HTMLCanvasElement,
    private app: HTMLElement,
  ) {}

  // ------------------------------------------------------------- init ----

  async init(onProgress: (progress: number, text: string) => void): Promise<void> {
    onProgress(0.06, 'Shaping the sky');
    this.quality = detectQuality();
    this.renderer = new Renderer({
      canvas: this.canvas,
      scene: this.scene,
      camera: this.camera,
      quality: this.quality,
      onContextLost: () => this.handleContextLost(),
      onContextRestored: () => this.handleContextRestored(),
    });
    this.scene.fog = new THREE.FogExp2(0x151033, 0.0105);
    this.sky = new Sky(this.scene);
    this.scene.add(this.sky.group);

    onProgress(0.2, 'Waking the islands');
    this.save = new SaveStore();
    this.physics = await Physics.create();
    this.islands = buildIslands(this.scene, ISLANDS);
    for (const def of ISLANDS) {
      this.physics.addFixedCylinder(def.x, def.y - def.depth / 2, def.z, def.depth / 2, def.radius * 0.96);
    }

    onProgress(0.42, 'Scattering the light');
    this.particles = new Particles(this.scene);
    this.props = new Props(this.scene, ISLANDS, EXCLUSIONS, this.audio);
    this.portal = new Portal(this.scene, this.physics, this.events, this.audio);
    this.motes = new FragmentSystem(this.scene, MOTES, this.events, this.particles, this.audio);
    this.echoes = new Echoes(this.scene, ECHOES, this.events);
    this.lanterns = new Checkpoints(this.scene, this.events, this.audio, LANTERNS, this.save.lanterns);
    this.risingWay = new RisingWay(this.scene, this.physics, this.events, this.audio, this.save.bridgeOpen);
    this.skywell = new Skywell(this.scene);

    onProgress(0.66, 'Finding the wanderer');
    this.player = new Player(this.physics, this.events, this.audio);
    this.playerModel = new PlayerModel(this.scene);
    this.cameraRig = new CameraRig(this.camera);
    this.cameraRig.physicsRef = this.physics;

    // Soft contact shadow under the wanderer (no real-time shadow maps).
    this.blobMat = new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      fog: false,
    });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), this.blobMat);
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.renderOrder = 1;
    this.scene.add(this.blob);

    // Guide marker: a vertical beam + floating arrow pointing at the next objective.
    this.guideMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.6, 1.6, 2.2),
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.guideBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 18, 12, 1, true), this.guideMat);
    this.guideBeam.renderOrder = 2;
    this.guideArrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 16), this.guideMat);
    this.guideArrow.renderOrder = 2;
    this.guideGroup = new THREE.Group();
    this.guideGroup.add(this.guideBeam, this.guideArrow);
    this.guideGroup.visible = false;
    this.scene.add(this.guideGroup);

    onProgress(0.84, 'Tuning the resonance');
    this.input = new Input(this.canvas);
    this.input.enabled = false;
    this.isTouch = detectTouch();
    document.body.classList.toggle('is-touch', this.isTouch);
    this.screens = new Screens({
      onContinue: () => this.continueWandering(),
      onRestart: () => this.restart(),
    });
    this.hud = new HUD(this.events, this.audio, this.isTouch);
    this.touch = new TouchControls(this.input, this.events);
    this.wireEvents();
    this.restoreRun();

    this.input.onGesture = (kind, code) => {
      if (this.state === 'title' && (kind === 'pointer' || code !== 'Tab')) this.enter();
    };
    this.app.addEventListener('pointerdown', this.onAppPointerDown);
    document.getElementById('btn-journal-close')?.addEventListener('click', () => this.toggleJournal());

    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);

    onProgress(0.96, 'Aligning the spheres');
    this.sky.update(0, 0, this.camera.position);
    this.renderer.adapt(1 / 60);
    this.renderer.render();

    this.state = 'title';
    this.clock.start();
    this.raf = requestAnimationFrame(this.frame);
    onProgress(1, 'Ready');
    this.screens.hideLoading();
    this.screens.showTitle(this.isTouch ? 'Tap to wake' : this.save.hasProgress ? 'Click to continue' : 'Click to wake');
  }

  /** Applies saved progress (motes, lanterns, echoes, bridge) to the fresh world. */
  private restoreRun(): void {
    this.motes.restore(this.save.motes);
    this.echoes.restore(this.save.echoes);
    this.portal.setProgress(this.motes.collectedCount);
    this.sky.setProgress(this.motes.collectedCount);
    if (this.motes.collectedCount === this.motes.total) this.portal.awaken(true);

    // A saved run resumes at its latest lantern; a fresh run wakes at START.
    const savedLantern = this.save.lastLantern ? this.lanterns.get(this.save.lastLantern) : null;
    if (savedLantern && this.save.hasProgress) {
      const y = savedLantern.y + STAND_HEIGHT;
      this.player.setRespawnPoint(savedLantern.x, y, savedLantern.z, savedLantern.name);
      this.player.placeAt(savedLantern.x, y, savedLantern.z);
    } else {
      this.player.setRespawnPoint(START.x, START.y, START.z, 'Threshold');
    }
  }

  private wireEvents(): void {
    this.events.on('mote:collected', ({ id, count }) => {
      this.save.saveMote(id);
      this.portal.setProgress(count);
      this.sky.setProgress(count);
      this.sky.pulse();
      this.cameraRig.shake(0.06);
      if (count === this.motes.total) this.portal.awaken();
    });

    this.events.on('lantern:lit', ({ id }) => {
      this.save.saveLantern(id);
      const def = this.lanterns.get(id);
      if (def) this.player.setRespawnPoint(def.x, def.y + STAND_HEIGHT, def.z, def.name);
    });

    this.events.on('echo:read', ({ id }) => {
      this.save.saveEcho(id);
      this.audio.whisper();
    });

    this.events.on('bridge:rising', () => this.save.saveBridgeOpen());

    this.events.on('portal:awakened', () => {
      this.cameraRig.shake(0.14);
      this.sky.pulse();
    });

    this.events.on('portal:entered', () => this.beginEnding());

    this.events.on('player:landed', ({ impact }) => {
      if (impact > 4) this.cameraRig.shake(Math.min(0.42, impact * 0.02));
      this.playerModel.land(Math.min(1, impact / 18));
      if (impact > 10) {
        this.tmpVec.copy(this.player.pos);
        this.tmpVec.y -= this.player.inverted ? -0.85 : 0.85;
        this.particles.burst(this.tmpVec, new THREE.Color(0.32, 0.85, 0.95), 7, 1.3);
      }
    });

    this.events.on('player:respawned', () => {
      this.cameraRig.snap();
      this.cameraRig.shake(0.06);
      this.screens.flash();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM' && this.state === 'title') {
        this.audio.toggleMute();
      }
    });
  }

  // ---------------------------------------------------------- controls ----

  private onAppPointerDown = (e: PointerEvent): void => {
    if (this.state === 'title') {
      this.enter();
      return;
    }
    if (this.state === 'playing' && e.target === this.canvas && !this.isTouch && !this.input.isPointerLocked) {
      this.input.requestPointerLock();
    }
  };

  private onVisibility = (): void => {
    if (!document.hidden) this.clock.getDelta();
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

  /** Wakes the title: audio starts, the camera glides in behind the wanderer. */
  enter(): void {
    if (this.state !== 'title') return;
    this.audio.uiClick();
    void this.audio.start();
    if (!this.isTouch) this.input.requestPointerLock();
    this.state = 'playing';
    this.screens.hideTitle();
    this.events.emit('hud:visible', { visible: true });
    this.hud.setMotes(this.motes.collectedCount, this.motes.total);
    this.hud.setGravity(false);
    this.touch.setActive(this.isTouch);
    this.cameraRig.setMode('follow');
    this.cameraRig.resetView(START.yaw, START.pitch);
    this.input.enabled = true;
    this.playTime = 0;
    this.accumulator = 0;
    this.queueJump = false;
    this.queueFlip = false;
    this.hud.showKeysOnce();
    this.events.emit('game:started', {});
  }

  private beginEnding(): void {
    if (this.state !== 'playing') return;
    this.state = 'ending';
    this.queueJump = false;
    this.queueFlip = false;
    this.audio.complete();
    this.input.exitPointerLock();
    this.setPrompt(null);
    this.events.emit('hud:visible', { visible: false });
    this.touch.setActive(false);
    this.cameraRig.setEndingFocus(this.portal.ringCenter);
    this.cameraRig.setMode('ending');
    this.cameraRig.shake(0.1);
    this.save.saveCompleted();
    this.finalStats = {
      time: this.playTime,
      motes: this.motes.collectedCount,
      total: this.motes.total,
      flips: this.player.flipCount,
    };
    this.endingTimer = 2.1;
  }

  /** "Keep wandering" on the completion screen. */
  continueWandering(): void {
    if (this.state !== 'complete') return;
    this.audio.uiClick();
    this.state = 'playing';
    this.queueJump = false;
    this.queueFlip = false;
    this.screens.hideComplete();
    this.events.emit('hud:visible', { visible: true });
    this.hud.setMotes(this.motes.collectedCount, this.motes.total);
    this.touch.setActive(this.isTouch);
    this.cameraRig.setMode('follow');
    this.cameraRig.snap();
    if (!this.isTouch) this.input.requestPointerLock();
  }

  /** "Begin again": clears saved progress and resets the world. */
  restart(): void {
    if (this.state !== 'complete' && this.state !== 'ending') return;
    this.audio.uiClick();
    this.save.clear();
    this.motes.reset();
    this.echoes.reset();
    this.lanterns.reset();
    this.risingWay.reset();
    this.portal.reset();
    this.player.reset();
    this.sky.setProgress(0);
    this.cameraRig.resetView(START.yaw, START.pitch);
    this.cameraRig.setMode('follow');
    this.cameraRig.snap();
    this.hud.setMotes(0, this.motes.total);
    this.hud.resetForNewRun();
    this.touch.setActive(this.isTouch);
    this.playTime = 0;
    this.accumulator = 0;
    this.queueJump = false;
    this.queueFlip = false;
    this.endingTimer = 0;
    this.setPrompt(null);
    this.state = 'playing';
    this.screens.hideComplete();
    this.screens.flash();
    this.events.emit('hud:visible', { visible: true });
    this.events.emit('game:restarted', {});
    if (!this.isTouch) this.input.requestPointerLock();
    this.audio.checkpoint();
  }

  private handleContextLost(): void {
    if (this.recovering) return;
    this.recovering = true;
    this.screens.showRecovering();
    window.setTimeout(() => {
      if (document.visibilityState !== 'hidden') window.location.reload();
    }, 1100);
  }

  private handleContextRestored(): void {
    if (this.recovering) window.location.reload();
  }

  // ---------------------------------------------------------- gameplay ----

  private setPrompt(next: PromptInfo | null): void {
    const prev = this.prompt;
    if (
      (prev?.key ?? '') === (next?.key ?? '') &&
      (prev?.label ?? '') === (next?.label ?? '') &&
      (prev?.action ?? '') === (next?.action ?? '')
    ) {
      return;
    }
    this.prompt = next;
    this.events.emit('prompt:changed', next);
  }

  private updateQuest(): void {
    if (this.state !== 'playing') {
      this.guideGroup.visible = false;
      this.currentQuest = '';
      return;
    }
    const count = this.motes.collectedCount;
    const total = this.motes.total;
    // Determine the next recommended objective.
    let label = '';
    let target: { x: number; y: number; z: number } | null = null;

    if (count === 0) {
      const m = MOTES[0];
      label = 'Collect the first light on Threshold';
      target = { x: m.x, y: m.y, z: m.z };
    } else if (count < 2) {
      const m = MOTES[1];
      label = 'Reach the Shard of the Deep';
      target = { x: m.x, y: m.y, z: m.z };
    } else if (count < 3) {
      const m = MOTES[2];
      label = 'Look beneath the Watcher';
      target = { x: m.x, y: m.y, z: m.z };
    } else if (count < 4) {
      const m = MOTES[3];
      label = 'Cross to Ember Shelf';
      target = { x: m.x, y: m.y, z: m.z };
    } else if (!this.risingWay.bellRung) {
      label = 'Ring the resonance bell';
      target = { x: BELL.x, y: BELL.y + 1.2, z: BELL.z };
    } else if (!this.risingWay.open) {
      label = 'Raise the Rising Way';
      target = { x: BELL.x, y: BELL.y + 1.2, z: BELL.z };
    } else if (count < 5) {
      const m = MOTES[4];
      label = 'Walk the stones to the Garden';
      target = { x: m.x, y: m.y, z: m.z };
    } else if (count < 6) {
      const m = MOTES[5];
      label = 'Find the far lobe of the Garden';
      target = { x: m.x, y: m.y, z: m.z };
    } else if (this.player.pos.y < 11 && this.player.pos.z > -26) {
      label = 'Ride the Skywell upward';
      target = { x: SKYWELL.x, y: SKYWELL.y + 1, z: SKYWELL.z };
    } else if (count < 7) {
      const m = MOTES[6];
      label = 'Collect the underside light of the Veil';
      target = { x: m.x, y: m.y, z: m.z };
    } else if (count < total) {
      const m = MOTES[7];
      label = 'Wake the ancient door';
      target = { x: m.x, y: m.y, z: m.z };
    } else {
      label = 'Enter the awakened door';
      target = { x: PORTAL.x, y: PORTAL.y + 1, z: PORTAL.z };
    }

    this.currentQuest = label;
    const questEl = document.getElementById('quest');
    const questLabelEl = questEl?.querySelector('.quest-label');
    if (questLabelEl) questLabelEl.textContent = label;
    if (questEl) questEl.classList.toggle('hidden', !label);

    if (target) {
      this.guideTarget.set(target.x, target.y, target.z);
      this.guideGroup.visible = true;
      this.guideVisible = true;
    } else {
      this.guideGroup.visible = false;
      this.guideVisible = false;
    }
  }

  private updateGuideMarker(time: number): void {
    if (!this.guideVisible) {
      this.guideGroup.visible = false;
      return;
    }
    const t = time;
    const bob = Math.sin(t * 2.4) * 0.35;
    // Beam from ground up to sky.
    this.guideBeam.position.set(this.guideTarget.x, this.guideTarget.y + 9, this.guideTarget.z);
    this.guideBeam.scale.set(1, 1, 1);
    this.guideArrow.position.set(this.guideTarget.x, this.guideTarget.y + 18 + bob, this.guideTarget.z);
    this.guideArrow.rotation.y = t * 1.6;
    this.guideMat.opacity = 0.55 + 0.25 * Math.sin(t * 3.1);
    this.guideGroup.visible = true;
  }

  private toggleJournal(): void {
    this.journalOpen = !this.journalOpen;
    const el = document.getElementById('journal');
    if (!el) return;
    if (this.journalOpen) {
      this.renderJournal();
      el.classList.remove('hidden');
      this.input.exitPointerLock();
    } else {
      el.classList.add('hidden');
      if (this.state === 'playing' && !this.isTouch) this.input.requestPointerLock();
    }
  }

  private renderJournal(): void {
    const questEl = document.getElementById('journal-quest');
    if (questEl) questEl.textContent = this.currentQuest || '—';
    const motesEl = document.getElementById('journal-motes');
    if (motesEl) {
      motesEl.textContent = `Lights recovered: ${this.motes.collectedCount} / ${this.motes.total}`;
    }
    const echoesEl = document.getElementById('journal-echoes');
    if (echoesEl) {
      echoesEl.innerHTML = '';
      const ids = this.echoes.readIds;
      if (ids.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'No memories yet. Touch the whisper motes scattered across the isles.';
        echoesEl.appendChild(li);
      } else {
        for (const id of ids) {
          const def = ECHOES.find((e) => e.id === id);
          if (!def) continue;
          const li = document.createElement('li');
          li.textContent = def.text;
          echoesEl.appendChild(li);
        }
      }
    }
  }

  private updatePrompts(portalStatus: PortalStatus): void {
    if (this.state !== 'playing') {
      this.setPrompt(null);
      return;
    }
    if (this.risingWay.nearBell(this.player.pos) && !this.risingWay.bellRung) {
      this.setPrompt({ key: 'E', label: 'Ring the bell', action: 'interact' });
      return;
    }
    if (portalStatus === 'near' && !this.portal.active) {
      const rem = this.motes.remaining;
      this.setPrompt({
        key: '',
        label: `The door sleeps · ${rem} light${rem === 1 ? '' : 's'} remain`,
        action: 'info',
      });
      return;
    }
    this.setPrompt(null);
  }

  private tryInteract(): void {
    if (this.state !== 'playing') return;
    if (this.risingWay.nearBell(this.player.pos)) {
      this.risingWay.ring();
    }
  }

  private updateBlob(dt: number): void {
    const dirY = this.player.inverted ? 1 : -1;
    this.tmpVec.set(0, dirY, 0);
    const hit = this.physics.raycast(this.player.pos, this.tmpVec, 9, this.player.collider);
    if (!hit) {
      this.blob.visible = false;
      return;
    }
    this.blob.visible = true;
    const dist = hit.toi;
    this.blob.position.set(this.player.pos.x, this.player.pos.y + dirY * (dist + 0.06), this.player.pos.z);
    const s = clamp(1.2 - dist * 0.07, 0.6, 1.2);
    this.blob.scale.set(s, s, s);
    const targetOpacity = clamp(0.5 - dist * 0.055, 0.1, 0.5);
    this.blobMat.opacity = damp(this.blobMat.opacity, targetOpacity, 8, dt);
  }

  // -------------------------------------------------------------- loop ----

  private frame = (): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.input.wasPressed('KeyJ')) this.toggleJournal();
    if (dt > 0) this.fps = this.fps * 0.94 + (1 / dt) * 0.06;
    this.elapsed += dt;
    const time = this.elapsed;

    const look = this.input.consumeLook();
    if (this.state === 'playing') this.cameraRig.look(look.x, look.y, this.input.lastLookWasTouch);

    let portalStatus: PortalStatus = 'idle';

    if (this.state === 'playing') {
      this.playTime += dt;
      this.accumulator += dt;

      // Latch one-shot presses so they survive frames with no physics step.
      if (this.input.wasPressed('Space')) this.queueJump = true;
      if (this.input.wasPressed('KeyQ') || this.input.wasPressed('KeyF')) this.queueFlip = true;
      if (this.input.wasPressed('KeyE')) this.tryInteract();
      const jumpHeld = this.input.isDown('Space');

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
      const updraft = this.skywell.liftFor(this.player.pos, this.player.inverted);

      let steps = 0;
      while (this.accumulator >= this.fixedDt && steps < 4) {
        const stepJump = this.queueJump && steps === 0;
        const stepFlip = this.queueFlip && steps === 0;
        this.player.update(this.fixedDt, {
          moveX: mx,
          moveZ: mz,
          jump: stepJump,
          jumpHeld,
          flip: stepFlip,
          sprint,
          updraft: this.skywell.liftFor(this.player.pos, this.player.inverted),
        });
        if (stepJump) this.queueJump = false;
        if (stepFlip) this.queueFlip = false;
        this.physics.step(this.fixedDt);
        this.accumulator -= this.fixedDt;
        steps++;
      }
      if (steps === 4) this.accumulator = 0;

      this.player.updateVisual(dt);
      // Footsteps: play a soft thud while walking on the ground.
      if (this.player.grounded && Math.hypot(this.player.vel.x, this.player.vel.z) > 1.6) {
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = this.player.inverted ? 0.42 : 0.34;
          const speed = Math.hypot(this.player.vel.x, this.player.vel.z);
          this.audio.footstep(speed, this.player.inverted);
        }
      } else {
        this.footstepTimer = 0.12;
      }
      this.motes.update(dt, time, this.player.pos);
      portalStatus = this.portal.update(dt, time, this.player.pos);
      this.lanterns.update(dt, time, this.player.pos, this.player.grounded, this.player.inverted);
      this.echoes.update(dt, time, this.player.pos);
      this.updatePrompts(portalStatus);
      this.props.update(dt, time, this.player.pos);
      this.audio.update(dt, this.player.inverted, portalStatus === 'near' ? 1 : 0, this.player.lifting ? 1 : 0);
      this.updateBlob(dt);
      this.updateQuest();
      void updraft;
    } else {
      this.player.updateVisual(dt);
      this.motes.update(dt, time, null);
      portalStatus = this.portal.update(dt, time, null);
      this.lanterns.update(dt, time, null, false, false);
      this.echoes.update(dt, time, null);
      this.props.update(dt, time, this.player.pos);
      this.updatePrompts(portalStatus);
      this.blob.visible = false;
      this.guideGroup.visible = false;
      const qe = document.getElementById('quest');
      if (qe) qe.classList.add('hidden');
      if (this.state === 'ending') {
        this.endingTimer -= dt;
        if (this.endingTimer <= 0) {
          this.state = 'complete';
          this.events.emit('game:complete', this.finalStats);
          this.screens.showComplete();
        }
      }
    }

    this.risingWay.update(dt, time);
    this.skywell.update(dt, time);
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

    const speed01 = clamp((Math.hypot(this.player.vel.x, this.player.vel.z) - 7.8) / 2.0, 0, 1);
    this.cameraRig.update(dt, time, this.player, this.player.collider, speed01);
    this.sky.update(dt, time, this.camera.position);
    this.updateGuideMarker(time);

    const showLookHint =
      this.state === 'playing' && !this.isTouch && this.input.canLockPointer && !this.input.isPointerLocked;
    if (showLookHint !== this.lookHintShown) {
      this.lookHintShown = showLookHint;
      this.hud.setLookHint(showLookHint);
    }

    this.renderer.render();
    this.renderer.adapt(dt);
    this.input.endFrame();
  };

  // ------------------------------------------------------------- debug ----

  snapshot(): GameSnapshot {
    return {
      state: this.state,
      time: this.playTime,
      motes: this.motes.collectedIds,
      motesCount: this.motes.collectedCount,
      motesTotal: this.motes.total,
      lanterns: this.lanterns.activeIds,
      lantern: this.player.respawnName,
      bridgeOpen: this.risingWay.open,
      bellRung: this.risingWay.bellRung,
      echoes: this.echoes.readIds,
      portalActive: this.portal.active,
      prompt: this.prompt,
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
        lifting: this.player.lifting,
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
      quality: this.quality,
      fps: Math.round(this.fps),
      dpr: this.renderer.pixelRatio,
      touch: this.isTouch,
    };
  }

  debugTeleport(x: number, y: number, z: number): void {
    this.player.teleport(x, y, z);
    this.cameraRig.snap();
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
    this.motes.collectAll();
  }

  debugRespawn(): void {
    this.player.respawn();
  }

  /** Renderer diagnostics used by the test harness. */
  debugStats(): { calls: number; triangles: number; geometries: number; textures: number; dpr: number; fps: number } {
    const info = this.renderer.renderer.info;
    return {
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      dpr: this.renderer.pixelRatio,
      fps: Math.round(this.fps),
    };
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.app.removeEventListener('pointerdown', this.onAppPointerDown);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('orientationchange', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.input?.dispose();
    this.renderer?.dispose();
    void BELL;
    void SKYWELL;
    void PORTAL;
    void START;
    void EXCLUSIONS;
    void this.islands;
  }
}
