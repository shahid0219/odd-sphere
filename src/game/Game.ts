import * as THREE from 'three';
import { EventBus, type PromptInfo } from './EventBus';
import {
  BELL,
  ECHOES,
  EXCLUSIONS,
  ISLANDS,
  LANTERNS,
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
import { Landmarks } from '../world/Landmarks';
import { Tallow } from '../world/Tallow';
import { Exploration } from '../gameplay/Exploration';
import { Inscriptions } from '../gameplay/Inscriptions';
import { ECHO_VOICES, INSCRIPTIONS, KEEPSAKES, STORY, TALLOW } from '../story/Story';
import { Fauna } from '../world/Fauna';
import { Player } from '../player/Player';
import { PlayerModel } from '../player/PlayerModel';
import { CameraRig } from '../player/CameraRig';
import { Portal, type PortalStatus } from '../gameplay/Portal';
import { Checkpoints } from '../gameplay/Checkpoints';
import { Echoes } from '../gameplay/Echoes';
import { RisingWay } from '../gameplay/RisingWay';
import { Skywell } from '../gameplay/Skywell';
import { HUD } from '../ui/HUD';
import { Screens, type Journal } from '../ui/Screens';
import { TouchControls } from '../ui/TouchControls';
import { getShadowTexture } from '../utils/textures';
import { clamp, damp } from '../utils/math';

export type GameState = 'loading' | 'title' | 'playing' | 'paused' | 'ending' | 'complete';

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
  progression: {
    relics: string[];
    switches: string[];
    secrets: string[];
    platforms: string[];
    abilities: string[];
    secretFound: boolean;
    dashReady: boolean;
    dashCooldown: number;
    inResonanceSpan: boolean;
  };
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
  private landmarks!: Landmarks;
  private tallow!: Tallow;
  private inscriptions!: Inscriptions;
  private exploration!: Exploration;
  private fauna!: Fauna;
  private portal!: Portal;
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
  private movedOnce = false;
  private lookedOnce = false;
  private jumpedOnce = false;
  private flippedOnce = false;
  private skywellUsed = false;
  private bridgeCrossed = false;
  private nearUnreadEcho = false;
  private nearWatcher = false;
  private nearSkywell = false;
  private nearBridge = false;
  private fps = 60;
  private queueJump = false;
  private queueFlip = false;
  private queueDash = false;
  private endingTimer = 0;
  private finalStats = { time: 0, motes: 0, total: 0, flips: 0, relics: 0, relicTotal: 0, secretsFound: 0 };
  private recovering = false;
  private said = new Set<string>();
  private runToken = 0;
  private introPending = true;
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
    this.islands = buildIslands(this.scene, ISLANDS, this.physics);
    for (const def of ISLANDS) {
      this.physics.addFixedCylinder(def.x, def.y - def.depth / 2, def.z, def.depth / 2, def.radius * 0.96);
    }
    this.landmarks = new Landmarks(this.scene, ISLANDS, this.physics);

    onProgress(0.42, 'Gathering the light');
    this.particles = new Particles(this.scene);
    this.props = new Props(this.scene, ISLANDS, EXCLUSIONS, this.audio, this.physics);
    this.inscriptions = new Inscriptions(this.scene, this.physics, this.save);
    this.exploration = new Exploration(this.scene, this.physics, ISLANDS, this.save, this.events, this.audio);
    this.fauna = new Fauna(this.scene, ISLANDS);
    this.portal = new Portal(this.scene, this.physics, this.events, this.audio);
    this.echoes = new Echoes(this.scene, ECHOES, this.events);
    this.lanterns = new Checkpoints(this.scene, this.events, this.audio, LANTERNS, this.save.lanterns);
    this.risingWay = new RisingWay(this.scene, this.physics, this.events, this.audio, this.save.bridgeOpen);
    this.skywell = new Skywell(this.scene);

    onProgress(0.66, 'Finding the wanderer');
    this.player = new Player(this.physics, this.events, this.audio);
    this.playerModel = new PlayerModel(this.scene);
    this.tallow = new Tallow(this.scene);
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

    onProgress(0.84, 'Tuning the resonance');
    this.input = new Input(this.canvas);
    this.input.enabled = false;
    this.isTouch = detectTouch();
    document.body.classList.toggle('is-touch', this.isTouch);
    const loadNote = document.getElementById('loading-note');
    if (loadNote) loadNote.textContent = this.isTouch ? STORY.loadingNoteTouch : STORY.loadingNote;
    this.screens = new Screens({
      onContinue: () => this.enter(),
      onResume: () => this.resume(),
      onRestart: () => this.restart(),
      onNewGame: () => this.beginNewGame(),
      onRestartCheckpoint: () => this.restartCheckpoint(),
      onMainMenu: () => this.returnToTitle(),
      onSettings: () => this.openSettings(),
      onControls: () => this.openControls(),
      onCredits: () => this.openCredits(),
      onCloseOverlay: () => this.closeOverlays(),
      onVolume: (value: number) => this.setVolume(value),
      onMuteToggle: () => this.toggleMuteUI(),
    });
    this.screens.setQualityLabel(this.quality);
    this.hud = new HUD(this.events, this.audio, this.isTouch);
    this.touch = new TouchControls(this.input, this.events);
    this.wireEvents();
    this.restoreRun();

    this.input.onGesture = (kind, code) => {
      if (this.state === 'title' && (kind === 'pointer' || code !== 'Tab')) this.enter();
    };
    document.getElementById('btn-pause')?.addEventListener('click', () => this.pause());
    this.app.addEventListener('pointerdown', this.onAppPointerDown);
    window.addEventListener('keydown', this.onGlobalKeyDown);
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
    this.showTitleScreen();
  }

  private showTitleScreen(): void {
    const hint = this.isTouch ? 'Tap to enter' : this.save.hasProgress ? 'Click to continue' : 'Click to enter world';
    this.screens.showTitle(hint, this.save.hasProgress);
  }

  /** Says a line once per run as Tallow, never talking over another voice. */
  private say(key: string, text: string, delay = 0, speaker = TALLOW.name): void {
    if (this.said.has(key)) return;
    const token = this.runToken;
    let tries = 0;
    const attempt = (wait: number): void => {
      window.setTimeout(() => {
        if (token !== this.runToken || this.state !== 'playing') return;
        if (this.hud.whisperVisible && tries < 14) {
          tries++;
          attempt(900);
          return;
        }
        this.said.add(key);
        this.hud.showWhisper(text, 5400, speaker);
      }, wait);
    };
    attempt(delay);
  }

  /** What the wanderer carries, shown in the pause page and the ending. */
  private buildJournal(): Journal {
    const voices = this.echoes.readIds
      .map((id) => ECHO_VOICES[id])
      .filter((v): v is { speaker: string; text: string } => Boolean(v))
      .map((v) => ({ speaker: v.speaker, text: v.text }));
    const stones = INSCRIPTIONS.filter((i) => this.save.secrets.includes(`inscription:${i.id}`)).map((i) => ({ title: i.title, line: i.text }));
    const keepsakes = ISLANDS.filter((i) => this.save.relics.includes(`relic:${i.id}`)).map((i) => KEEPSAKES[i.id]?.text ?? i.name);
    return {
      voices,
      stones,
      keepsakes,
      echoCount: voices.length,
      echoTotal: this.echoes.total,
      stoneCount: stones.length,
      stoneTotal: INSCRIPTIONS.length,
      keepsakeCount: keepsakes.length,
      keepsakeTotal: this.exploration.relicTotal,
    };
  }

  /** Reads a stone: shows its title as the speaker and its words as the line. */
  private showInscription(title: string, text: string): void {
    this.audio.lore();
    this.hud.showWhisper(text, 8600, title);
  }

  /** Applies saved progress (motes, lanterns, echoes, bridge) to the fresh world. */
  private restoreRun(): void {
    this.echoes.restore(this.save.echoes);
    const restoredEchoes = this.echoes.readIds.length;
    this.portal.setProgress(restoredEchoes);
    this.sky.setProgress(restoredEchoes);
    if (restoredEchoes === this.echoes.total) this.portal.awaken(true);

    // A saved run resumes at its latest lantern; a fresh run wakes at START.
    const savedLantern = this.save.lastLantern ? this.lanterns.get(this.save.lastLantern) : null;
    if (savedLantern && this.save.hasProgress) {
      const y = savedLantern.y + STAND_HEIGHT;
      this.player.setRespawnPoint(savedLantern.x, y, savedLantern.z, savedLantern.name);
      this.player.placeAt(savedLantern.x, y, savedLantern.z);
    } else {
      this.player.setRespawnPoint(START.x, START.y, START.z, 'Threshold');
    }
    this.player.dashUnlocked = this.save.abilities.includes('dash');
    this.touch.setDashAvailable(this.save.abilities.includes('dash'));
    this.touch.setDashCooldown(0);
    this.hud.setDashState(this.player.dashUnlocked, this.player.dashCooldownRatio, this.player.dashReady);
    this.movedOnce = this.save.isLearned('move');
    this.lookedOnce = this.save.isLearned('look');
    this.jumpedOnce = this.save.isLearned('jump');
    this.flippedOnce = this.save.isLearned('flip');
    this.skywellUsed = this.save.isLearned('skywell');
    this.bridgeCrossed = this.save.isLearned('bridge');
  }

  private wireEvents(): void {
    this.events.on('lantern:lit', ({ id }) => {
      this.save.saveLantern(id);
      const def = this.lanterns.get(id);
      if (def) this.player.setRespawnPoint(def.x, def.y + STAND_HEIGHT, def.z, def.name);
      const first = !this.save.isLearned('checkpoint');
      this.hud.showNotice(first ? 'Lantern lit — this is where you wake' : 'Lantern lit', first ? 3200 : 2000, 1);
      this.save.learn('checkpoint');
    });

    this.events.on('echo:read', ({ id }) => {
      this.save.saveEcho(id);
      this.audio.whisper();
      const count = this.echoes.readCount;
      this.portal.setProgress(count);
      this.sky.setProgress(count);
      this.sky.pulse();
      if (count === 1 && !this.save.isLearned('echo')) this.save.learn('echo');
      if (count === this.echoes.total) {
        this.portal.awaken();
        this.hud.showNotice('Six voices carried. The door on the Veil wakes.', 4600, 2);
        this.say('allVoices', TALLOW.allVoices, 3000);
        this.tallow.cheer();
        this.save.learn('portal');
      }
    });

    this.events.on('inscription:read', ({ title, text }) => this.showInscription(title, text));

    this.events.on('bridge:rising', () => {
      this.save.saveBridgeOpen();
      this.hud.showNotice('The way rises', 2600, 1);
      this.say('bell', TALLOW.bell, 2400);
    });

    this.events.on('portal:awakened', () => {
      this.cameraRig.shake(0.14);
      this.sky.pulse();
    });

    this.events.on('portal:entered', () => this.beginEnding());

    this.events.on('relic:found', () => {
      this.hud.showNotice('Keepsake found', 2600, 2);
      this.tallow.cheer();
    });
    this.events.on('ability:unlocked', () => {
      this.player.unlockDash();
      this.save.saveAbility('dash');
      this.touch.setDashAvailable(true);
      this.touch.setDashCooldown(0);
      this.hud.showNotice(this.isTouch ? 'Resonance Dash unlocked — tap Dash' : 'Resonance Dash unlocked — press R', 3600, 2);
      this.audio.portalAwaken();
      this.tallow.cheer();
    });
    this.events.on('player:dashed', ({ x, z }) => {
      this.audio.dash();
      this.lastMoveDir.set(x, 0, z);
    });
    this.events.on('gravity:sealed', () => {
      this.hud.showNotice('The Resonance Span holds gravity still', 2200, 0);
    });
    this.events.on('shrine:locked', () => {
      this.hud.showNotice('The shrine sleeps. Wake the Threshold mechanism first.', 3000, 1);
    });
    this.events.on('switch:activated', ({ id, label }) => {
      if (id === 'switch:threshold:secret') return;
      if (label === 'The mechanism is dormant') {
        this.hud.showNotice('The mechanism is asleep', 2600, 1);
        this.say('dormant', 'It is asleep. Something of Threshold is still missing.', 1400);
        return;
      }
      if (id === 'switch:threshold') {
        this.hud.showNotice('The Threshold mechanism wakes. The shrine opens.', 3000, 2);
        this.tallow.cheer();
        this.say('mechanism', TALLOW.mechanism, 2200);
        return;
      }
      this.hud.showNotice(label, 2200, 0);
    });
    this.events.on('secret:opened', ({ id }) => {
      if (id === 'door:threshold:secret') {
        this.hud.showNotice('A hidden path opens', 3200, 3);
        this.tallow.cheer();
        this.say('hiddenPath', TALLOW.hiddenPath, 1600);
      }
    });
    this.events.on('secret:discovered', ({ name, text, x, y, z }) => {
      this.hud.showNotice(`${name} wakes`, 3800, 3);
      this.hud.showWhisper(text, 7000, name);
      this.audio.discovery();
      this.particles.burst(new THREE.Vector3(x, y, z), new THREE.Color(1.25, 0.9, 0.55), 28, 2.6);
      this.sky.pulse();
    });
    this.events.on('platform:raised', () => {
      this.hud.showNotice('A stone lifts from the courtyard floor', 2200, 0);
    });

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
      this.hud.showNotice('Returned to last light', 2000, 1);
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
      const target = e.target;
      if (target instanceof HTMLElement && target.closest('button')) return;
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

  private onGlobalKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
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

  /** Wakes the title: audio starts, the camera glides in behind the wanderer. */
  enter(): void {
    if (this.state !== 'title') return;
    this.audio.uiClick();
    void this.audio.start();
    if (!this.isTouch) this.input.requestPointerLock();
    this.state = 'playing';
    this.screens.hideTitle();
    this.screens.hideAllOverlays();
    this.events.emit('hud:visible', { visible: true });
    this.hud.setGravity(false);
    this.touch.setActive(this.isTouch);
    this.cameraRig.setMode('follow');
    this.cameraRig.resetView(START.yaw, START.pitch);
    this.input.enabled = true;
    this.playTime = 0;
    this.accumulator = 0;
    this.queueJump = false;
    this.queueFlip = false;
    this.queueDash = false;
    this.tallow.cheer();
    if (this.introPending) {
      this.introPending = false;
      this.say('intro', TALLOW.intro, 1300);
    }
    this.movedOnce = this.save.isLearned('move');
    this.lookedOnce = this.save.isLearned('look');
    this.jumpedOnce = this.save.isLearned('jump');
    this.flippedOnce = this.save.isLearned('flip');
    this.skywellUsed = this.save.isLearned('skywell');
    this.bridgeCrossed = this.save.isLearned('bridge');
    this.updateGuide();
    this.events.emit('game:started', {});
  }

  private beginNewGame(): void {
    if (this.state !== 'title') return;
    this.audio.uiClick();
    this.save.clear();
    this.echoes.reset();
    this.lanterns.reset();
    this.risingWay.reset();
    this.portal.reset();
    this.exploration.reset();
    this.inscriptions.reset();
    this.tallow.reset();
    this.player.reset();
    this.said.clear();
    this.runToken++;
    this.introPending = true;
    this.touch.setDashAvailable(false);
    this.touch.setDashCooldown(0);
    this.hud.setDashState(false, 0, false);
    this.sky.setProgress(0);
    this.movedOnce = false;
    this.lookedOnce = false;
    this.jumpedOnce = false;
    this.flippedOnce = false;
    this.skywellUsed = false;
    this.bridgeCrossed = false;
    this.hud.resetForNewRun();
    this.enter();
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.enabled = false;
    this.input.exitPointerLock();
    this.touch.setActive(false);
    this.screens.showPause(this.buildJournal());
  }

  private resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.screens.hidePause();
    this.screens.hideAllOverlays();
    this.input.enabled = true;
    this.touch.setActive(this.isTouch);
    if (!this.isTouch) this.input.requestPointerLock();
    this.updateGuide();
  }

  private restartCheckpoint(): void {
    if (this.state !== 'paused') return;
    this.audio.uiClick();
    this.player.respawn();
    this.cameraRig.snap();
    this.resume();
  }

  private returnToTitle(): void {
    if (this.state !== 'paused' && this.state !== 'complete' && this.state !== 'ending') return;
    this.audio.uiClick();
    this.state = 'title';
    this.input.enabled = false;
    this.input.exitPointerLock();
    this.touch.setActive(false);
    this.screens.hideAllOverlays();
    this.screens.hideComplete();
    this.events.emit('hud:visible', { visible: false });
    this.cameraRig.setMode('title');
    this.runToken++;
    this.introPending = false;
    this.showTitleScreen();
  }

  private openSettings(): void {
    this.screens.hideAllOverlays();
    if (this.state === 'paused') this.screens.showPause();
    this.screens.showSettings();
    this.screens.setMuteLabel(this.audio.muted);
  }

  private openControls(): void {
    this.screens.hideAllOverlays();
    if (this.state === 'paused') this.screens.showPause();
    this.screens.showControls();
  }

  private openCredits(): void {
    this.screens.hideAllOverlays();
    if (this.state === 'paused') this.screens.showPause();
    this.screens.showCredits();
  }

  private closeOverlays(): void {
    this.screens.hideSettings();
    this.screens.hideControls();
    this.screens.hideCredits();
  }

  private setVolume(value: number): void {
    this.audio.setVolume(value);
  }

  private toggleMuteUI(): void {
    const muted = this.audio.toggleMute();
    this.screens.setMuteLabel(muted);
    document.querySelector('#btn-sound')?.classList.toggle('muted', muted);
    document.querySelector('#btn-sound')?.setAttribute('aria-pressed', String(muted));
  }

  private beginEnding(): void {
    if (this.state !== 'playing') return;
    this.state = 'ending';
    this.queueJump = false;
    this.queueFlip = false;
    this.queueDash = false;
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
      motes: this.echoes.readCount,
      total: this.echoes.total,
      flips: this.player.flipCount,
      relics: this.exploration.relicCount,
      relicTotal: this.exploration.relicTotal,
      secretsFound: this.exploration.secretCount,
    };
    this.endingTimer = 2.1;
  }

  /** "Keep wandering" on the completion screen. */
  continueWandering(): void {
    this.screens.hideAllOverlays();
    if (this.state !== 'complete') return;
    this.audio.uiClick();
    this.state = 'playing';
    this.queueJump = false;
    this.queueFlip = false;
    this.queueDash = false;
    this.screens.hideComplete();
    this.events.emit('hud:visible', { visible: true });
    this.touch.setActive(this.isTouch);
    this.cameraRig.setMode('follow');
    this.cameraRig.snap();
    if (!this.isTouch) this.input.requestPointerLock();
  }

  /** "Begin again": clears saved progress and resets the world. */
  restart(): void {
    if (this.state !== 'complete' && this.state !== 'ending' && this.state !== 'paused') return;
    this.screens.hideAllOverlays();
    this.audio.uiClick();
    this.save.clear();
    this.echoes.reset();
    this.lanterns.reset();
    this.risingWay.reset();
    this.portal.reset();
    this.exploration.reset();
    this.inscriptions.reset();
    this.tallow.reset();
    this.player.reset();
    this.said.clear();
    this.runToken++;
    this.touch.setDashAvailable(false);
    this.touch.setDashCooldown(0);
    this.hud.setDashState(false, 0, false);
    this.sky.setProgress(0);
    this.cameraRig.resetView(START.yaw, START.pitch);
    this.cameraRig.setMode('follow');
    this.cameraRig.snap();
    this.hud.resetForNewRun();
    this.touch.setActive(this.isTouch);
    this.playTime = 0;
    this.accumulator = 0;
    this.queueJump = false;
    this.queueFlip = false;
    this.queueDash = false;
    this.endingTimer = 0;
    this.movedOnce = false;
    this.lookedOnce = false;
    this.jumpedOnce = false;
    this.flippedOnce = false;
    this.skywellUsed = false;
    this.bridgeCrossed = false;
    this.setPrompt(null);
    this.state = 'playing';
    this.screens.hideComplete();
    this.screens.flash();
    this.events.emit('hud:visible', { visible: true });
    this.events.emit('game:restarted', {});
    if (!this.isTouch) this.input.requestPointerLock();
    this.audio.checkpoint();
    this.say('intro', TALLOW.intro, 1600);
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

  private updatePrompts(portalStatus: PortalStatus): void {
    if (this.state !== 'playing') {
      this.setPrompt(null);
      return;
    }
    const interactable = this.exploration.nearInteractable(this.player.pos);
    if (interactable) {
      this.setPrompt({ key: 'E', label: interactable.label, action: 'interact' });
      return;
    }
    if (this.inscriptions.near(this.player.pos)) {
      this.setPrompt({ key: 'E', label: 'Read the stone', action: 'interact' });
      return;
    }
    const nearEcho = this.echoes.nearUnread(this.player.pos);
    if (nearEcho) {
      this.setPrompt({ key: 'E', label: 'Listen to the whisper', action: 'interact' });
      return;
    }
    if (this.risingWay.nearBell(this.player.pos) && !this.risingWay.bellRung) {
      this.setPrompt({ key: 'E', label: 'Ring the bell', action: 'interact' });
      return;
    }
    if (portalStatus === 'near' && !this.portal.active) {
      this.setPrompt({
        key: '',
        label: 'The door sleeps',
        action: 'info',
      });
      return;
    }
    this.setPrompt(null);
  }

  private tryInteract(): void {
    if (this.state !== 'playing') return;
    if (this.exploration.tryInteract(this.player.pos)) return;
    const stone = this.inscriptions.tryRead(this.player.pos);
    if (stone) {
      this.showInscription(stone.title, stone.text);
      return;
    }
    if (this.echoes.tryRead(this.player.pos)) return;
    if (this.risingWay.nearBell(this.player.pos)) {
      this.risingWay.ring();
    }
  }

  private currentIslandAt(pos: THREE.Vector3): (typeof ISLANDS)[number] | null {
    for (const def of ISLANDS) {
      if (Math.hypot(pos.x - def.x, pos.z - def.z) <= def.radius * 0.92 && Math.abs(pos.y - (def.y + STAND_HEIGHT)) < 2.2) {
        return def;
      }
    }
    return null;
  }

  private updateGuide(): void {
    if (this.state !== 'playing' || this.hud.whisperVisible) {
      this.hud.hideGuide();
      return;
    }
    let topic: string | null = null;
    if (!this.save.isLearned('move') && !this.movedOnce) topic = 'move';
    else if (!this.save.isLearned('look') && !this.lookedOnce) topic = 'look';
    else if (!this.save.isLearned('jump') && !this.jumpedOnce && this.movedOnce) topic = 'jump';
    else if (!this.save.isLearned('echo') && this.nearUnreadEcho && this.echoes.readCount === 0) topic = 'echo';
    else if (this.exploration.inResonanceSpan(this.player.pos) && this.player.dashUnlocked) topic = 'span';
    else if (this.exploration.inResonanceSpan(this.player.pos) && !this.player.dashUnlocked) topic = 'spanLocked';
    else if (!this.save.isLearned('flip') && !this.flippedOnce && this.nearWatcher) topic = 'flip';
    else if (!this.save.isLearned('skywell') && !this.skywellUsed && this.nearSkywell) topic = 'skywell';
    else if (this.risingWay.open && !this.save.isLearned('bridge') && !this.bridgeCrossed && this.nearBridge) topic = 'bridge';

    if (!topic) {
      this.hud.hideGuide();
      return;
    }
    const text =
      topic === 'move'
        ? this.isTouch
          ? 'Drag the left side to walk'
          : 'W A S D — walk'
        : topic === 'look'
          ? this.isTouch
            ? 'Drag the sky to look around'
            : 'Move the mouse to look around'
          : topic === 'jump'
            ? this.isTouch
              ? 'Tap Jump'
              : 'Space — jump'
            : topic === 'echo'
              ? this.isTouch
                ? 'Tap Interact to listen'
                : 'E — listen'
              : topic === 'flip'
                ? this.isTouch
                  ? 'Tap Flip to walk the underside'
                  : 'Q — let the ground fall away'
                : topic === 'skywell'
                  ? 'Step into the light, and rise'
                  : topic === 'span'
                    ? this.isTouch
                      ? 'Tap Dash to cross the gap'
                      : 'R — dash across the gap'
                    : topic === 'spanLocked'
                      ? 'The span holds gravity still'
                      : 'Cross the stones';
    this.hud.showGuide(text);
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
    if (dt > 0) this.fps = this.fps * 0.94 + (1 / dt) * 0.06;
    this.elapsed += dt;
    const time = this.elapsed;

    const look = this.input.consumeLook();
    if (this.state === 'playing') this.cameraRig.look(look.x, look.y, this.input.lastLookWasTouch);
    if (this.state === 'playing' && (look.x !== 0 || look.y !== 0) && !this.lookedOnce) {
      this.lookedOnce = true;
      this.save.learn('look');
    }

    let portalStatus: PortalStatus = 'idle';

    if (this.state === 'playing') {
      this.playTime += dt;
      this.accumulator += dt;

      // Latch one-shot presses so they survive frames with no physics step.
      if (this.input.wasPressed('Space')) {
        this.queueJump = true;
        if (!this.jumpedOnce) {
          this.jumpedOnce = true;
          this.save.learn('jump');
        }
      }
      if (this.input.wasPressed('KeyQ') || this.input.wasPressed('KeyF')) {
        this.queueFlip = true;
        if (!this.flippedOnce && !this.exploration.inResonanceSpan(this.player.pos)) {
          this.flippedOnce = true;
          this.save.learn('flip');
        }
      }
      if (this.input.wasPressed('KeyE')) this.tryInteract();
      if (this.input.wasPressed('KeyR')) this.queueDash = true;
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
      // Dash goes where the player aims. No movement input means camera forward.
      let dashX = fx;
      let dashZ = fz;
      const flen = Math.hypot(dashX, dashZ) || 1;
      dashX /= flen;
      dashZ /= flen;
      if (mlen > 0.05) {
        const dlen = Math.hypot(mx, mz) || 1;
        dashX = mx / dlen;
        dashZ = mz / dlen;
      }
      if (!this.movedOnce && mlen > 0.1) {
        this.movedOnce = true;
        this.save.learn('move');
      }
      const sprint = this.input.isSprinting();
      const updraft = this.skywell.liftFor(this.player.pos, this.player.inverted);

      let steps = 0;
      while (this.accumulator >= this.fixedDt && steps < 4) {
        const stepJump = this.queueJump && steps === 0;
        const stepFlip = this.queueFlip && steps === 0;
        const stepDash = this.queueDash && steps === 0;
        const sealGravity = this.exploration.inResonanceSpan(this.player.pos);
        this.player.update(this.fixedDt, {
          moveX: mx,
          moveZ: mz,
          jump: stepJump,
          jumpHeld,
          flip: stepFlip,
          allowFlip: !sealGravity,
          allowJump: !sealGravity,
          sprint,
          dash: stepDash,
          dashX,
          dashZ,
          updraft: this.skywell.liftFor(this.player.pos, this.player.inverted),
        });
        if (stepJump) this.queueJump = false;
        if (stepFlip) this.queueFlip = false;
        if (stepDash) this.queueDash = false;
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
      portalStatus = this.portal.update(dt, time, this.player.pos);
      this.lanterns.update(dt, time, this.player.pos, this.player.grounded, this.player.inverted);
      this.echoes.update(dt, time, this.player.pos);
      if (this.player.lifting && !this.save.isLearned('skywell')) {
        this.skywellUsed = true;
        this.save.learn('skywell');
      }
      this.skywellUsed = this.skywellUsed || this.player.lifting;
      if (this.risingWay.open && !this.bridgeCrossed) {
        const garden = ISLANDS.find((i) => i.id === 'garden')!;
        if (Math.hypot(this.player.pos.x - garden.x, this.player.pos.z - garden.z) < garden.radius + 2 && this.player.grounded) {
          this.bridgeCrossed = true;
          this.save.learn('bridge');
        }
      }
      this.nearUnreadEcho = ECHOES.some((def) => !this.echoes.readIds.includes(def.id) && Math.hypot(this.player.pos.x - def.x, this.player.pos.z - def.z) < 3.6 && Math.abs(this.player.pos.y - def.y) < 2.2);
      this.nearWatcher = Math.hypot(this.player.pos.x + 4.8, this.player.pos.z - 2.0) < 14 && Math.abs(this.player.pos.y - 6.2) < 9;
      this.nearSkywell = Math.hypot(this.player.pos.x - SKYWELL.x, this.player.pos.z - SKYWELL.z) < 5.2 && Math.abs(this.player.pos.y - SKYWELL.y) < 6;
      this.nearBridge = this.risingWay.open && Math.hypot(this.player.pos.x - 7.2, this.player.pos.z + 17.0) < 13;
      if (this.exploration.inResonanceSpan(this.player.pos) && !this.player.dashUnlocked) {
        this.say('span', TALLOW.span, 600);
      }
      const isle = this.currentIslandAt(this.player.pos);
      if (isle && this.player.grounded && !this.save.isIslandVisited(isle.id)) {
        this.save.markIslandVisited(isle.id);
        this.hud.showNotice(`${isle.name} — ${isle.epithet}`, 3000, 1);
        if (isle.id === 'veil') this.say('veil', TALLOW.veil, 3200);
      }
      this.updatePrompts(portalStatus);
      this.updateGuide();
      this.hud.setDashState(this.player.dashUnlocked, this.player.dashCooldownRatio, this.player.dashReady);
      if (this.isTouch) this.touch.setDashCooldown(this.player.dashUnlocked ? this.player.dashCooldownRatio : 0);
      this.exploration.update(dt, time, this.player.pos);
      this.fauna.update(dt, time, this.player.pos);
      this.props.update(dt, time, this.player.pos);
      this.audio.update(dt, this.player.inverted, portalStatus === 'near' ? 1 : 0, this.player.lifting ? 1 : 0);
      this.updateBlob(dt);
      void updraft;
    } else {
      this.player.updateVisual(dt);
      portalStatus = this.portal.update(dt, time, null);
      this.lanterns.update(dt, time, null, false, false);
      this.echoes.update(dt, time, null);
      this.exploration.update(dt, time, null);
      this.fauna.update(dt, time, this.player.pos);
      this.props.update(dt, time, this.player.pos);
      this.updatePrompts(portalStatus);
      this.blob.visible = false;
      if (this.state === 'ending') {
        this.endingTimer -= dt;
        if (this.endingTimer <= 0) {
          this.state = 'complete';
          this.events.emit('game:complete', this.finalStats);
          this.screens.showComplete(
            this.finalStats.time,
            this.finalStats.motes,
            this.finalStats.total,
            this.finalStats.flips,
            this.finalStats.relics,
            this.finalStats.relicTotal,
            this.finalStats.secretsFound,
            this.buildJournal(),
          );
        }
      }
    }

    this.risingWay.update(dt, time);
    this.skywell.update(dt, time);
    this.particles.update(dt, time);
    this.landmarks.update(dt, time, this.player.pos);
    this.inscriptions.update(time);
    this.playerModel.update(dt, {
      pos: this.player.pos,
      moveDir: this.lastMoveDir,
      speed: Math.hypot(this.player.vel.x, this.player.vel.z),
      grounded: this.player.grounded,
      flipT: this.player.flipT,
      inverted: this.player.inverted,
      time,
      dashing: this.player.isDashing,
      dashDir: this.player.dashDir,
    });

    const speed01 = clamp((Math.hypot(this.player.vel.x, this.player.vel.z) - 7.8) / 2.0, 0, 1);
    this.tallow.update(dt, time, this.player.pos, this.player.inverted, Math.hypot(this.player.vel.x, this.player.vel.z));
    this.cameraRig.update(dt, time, this.player, this.player.collider, speed01);
    this.sky.update(dt, time, this.camera.position);

    const showLookHint =
      this.state === 'playing' && !this.isTouch && this.input.canLockPointer && !this.input.isPointerLocked && !this.hud.noticeVisible;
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
      motes: [],
      motesCount: 0,
      motesTotal: 0,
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
      progression: {
        relics: [...this.save.relics],
        switches: [...this.save.switches],
        secrets: [...this.save.secrets],
        platforms: [...this.save.platforms],
        abilities: [...this.save.abilities],
        secretFound: this.exploration.secretFound,
        dashReady: this.player.dashReady,
        dashCooldown: this.player.dashCooldownRatio,
        inResonanceSpan: this.exploration.inResonanceSpan(this.player.pos),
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
    // Compatibility no-op: motes are no longer part of progression.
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
