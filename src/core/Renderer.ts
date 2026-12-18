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
 * Owns the WebGL renderer, tone mapping and the bloom pipeline.
 * Falls back to direct rendering on low-tier devices.
 */
export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly quality: QualityTier;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private width = 1;
  private height = 1;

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
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = opts.quality === 'high';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x06050f, 1);

    if (opts.quality !== 'low') {
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(opts.scene, opts.camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(1, 1),
        opts.quality === 'high' ? 0.62 : 0.5,
        opts.quality === 'high' ? 0.55 : 0.45,
        opts.quality === 'high' ? 0.78 : 0.82,
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloom = bloom;
    }
  }

  get pixelRatio(): number {
    const dpr = window.devicePixelRatio || 1;
    if (this.quality === 'high') return Math.min(dpr, 2);
    if (this.quality === 'medium') return Math.min(dpr, 1.5);
    return Math.min(dpr, 1);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    const pr = this.pixelRatio;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(this.width, this.height, false);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(this.width, this.height);
      this.bloom?.setSize(this.width * pr, this.height * pr);
    }
  }

  render(): void {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
