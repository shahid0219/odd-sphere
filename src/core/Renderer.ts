import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { QualityTier } from '../game/config';

export interface RendererOptions {
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  quality: QualityTier;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

/** Chooses a quality tier from the URL (?quality=) or the device profile. */
export function detectQuality(): QualityTier {
  try {
    const param = new URLSearchParams(window.location.search).get('quality');
    if (param === 'high' || param === 'medium' || param === 'low') return param;
  } catch {
    // ignore malformed URLs
  }
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (!coarse) return 'high';
  if (cores <= 4 || memory <= 3) return 'low';
  return 'medium';
}

/**
 * Owns the WebGL renderer. There is no post-processing chain and no real-time
 * shadow map: glow comes from additive materials and vertex colour, which
 * keeps the frame time low on phones and integrated GPUs.
 *
 * The pixel ratio adapts to the measured frame time, and a lost WebGL context
 * is reported to the game so it can recover instead of freezing.
 */
export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly quality: QualityTier;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private width = 1;
  private height = 1;
  private dprCap: number;
  private dpr: number;
  private fixedDpr: boolean;
  private dprChanges = 0;
  private frameTime = 1 / 60;
  private adaptTimer = 0;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  constructor(opts: RendererOptions) {
    this.scene = opts.scene;
    this.camera = opts.camera;
    this.quality = opts.quality;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: opts.canvas,
        antialias: opts.quality !== 'low',
        powerPreference: 'high-performance',
        alpha: false,
        stencil: false,
      });
    } catch (err) {
      throw new Error(`WebGL is not available in this browser. (${String(err)})`);
    }
    this.renderer = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    // Real-time shadows on capable tiers only; low/medium stay shadow-free.
    if (opts.quality === 'high') {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.setClearColor(0x06050f, 1);

    // Restrained bloom on capable tiers only; low tier stays direct for speed.
    if (opts.quality !== 'low') {
      const strength = opts.quality === 'high' ? 0.24 : 0.16;
      const radius = opts.quality === 'high' ? 0.35 : 0.25;
      const threshold = 0.78;
      this.composer = new EffectComposer(renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    const deviceDpr = window.devicePixelRatio || 1;
    if (opts.quality === 'high') this.dprCap = Math.min(deviceDpr, 1.75);
    else if (opts.quality === 'medium') this.dprCap = Math.min(deviceDpr, 1.35);
    else this.dprCap = Math.min(deviceDpr, 1);
    // Optional fixed pixel ratio (?dpr=1.5) disables the adaptive scaling.
    let requested = 0;
    try {
      requested = Number(new URLSearchParams(window.location.search).get('dpr') ?? 0);
    } catch {
      requested = 0;
    }
    this.fixedDpr = Number.isFinite(requested) && requested >= 0.5 && requested <= 3;
    this.dpr = this.fixedDpr ? requested : this.dprCap;

    opts.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      opts.onContextLost?.();
    });
    opts.canvas.addEventListener('webglcontextrestored', () => {
      opts.onContextRestored?.();
    });
  }

  get pixelRatio(): number {
    return this.dpr;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.dpr);
      this.composer.setSize(this.width, this.height);
    }
  }

  /**
   * Watches frame time and lowers the pixel ratio when the device cannot keep
   * up. Called once per rendered frame with the real frame delta.
   */
  adapt(dt: number): void {
    if (this.fixedDpr) return;
    if (!(dt > 0) || dt > 0.5) return;
    this.frameTime = this.frameTime * 0.92 + dt * 0.08;
    this.adaptTimer += dt;
    if (this.adaptTimer < 1.4) return;
    this.adaptTimer = 0;
    const fps = 1 / this.frameTime;
    const minDpr = 0.7;
    if (fps < 44 && this.dpr > minDpr + 0.02) {
      this.dpr = Math.max(minDpr, this.dpr * 0.86);
      this.dprChanges++;
      this.resize(this.width, this.height);
    } else if (fps > 57 && this.dpr < this.dprCap - 0.02 && this.dprChanges < 2) {
      this.dpr = Math.min(this.dprCap, this.dpr * 1.07);
      this.resize(this.width, this.height);
    }
  }

  render(): void {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
