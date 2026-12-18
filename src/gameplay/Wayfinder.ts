import * as THREE from 'three';
import { getGlowTexture } from '../utils/textures';

/**
 * A soft vertical beacon of light that marks the current objective. It is
 * deliberately subtle: a thin pillar of light and a pulsing ring that can be
 * seen across the islands without covering the world.
 */
export class Wayfinder {
  readonly group = new THREE.Group();
  private beamMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private haloMat: THREE.SpriteMaterial;
  private ring: THREE.Mesh;
  private halo: THREE.Sprite;
  private beam: THREE.Mesh;
  private targetColor = new THREE.Color(0.32, 1.35, 1.6);
  private currentColor = new THREE.Color(0.32, 1.35, 1.6);
  private hasTarget = false;

  constructor(scene: THREE.Scene) {
    this.group.name = 'wayfinder';
    this.group.visible = false;

    this.beamMat = new THREE.MeshBasicMaterial({
      color: this.targetColor.clone(),
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.6, 16, 16, 1, true), this.beamMat);
    this.beam.position.y = 7.4;
    this.group.add(this.beam);

    this.ringMat = new THREE.MeshBasicMaterial({
      color: this.targetColor.clone(),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 6, 48), this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = -0.5;
    this.group.add(this.ring);

    this.haloMat = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: this.targetColor.clone(),
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.halo = new THREE.Sprite(this.haloMat);
    this.halo.position.y = -0.3;
    this.halo.scale.setScalar(2.6);
    this.group.add(this.halo);

    scene.add(this.group);
  }

  setTarget(x: number, z: number, color: THREE.Color, beamBaseY: number): void {
    this.group.position.set(x, beamBaseY, z);
    this.targetColor.copy(color);
    this.hasTarget = true;
    this.group.visible = true;
  }

  hide(): void {
    this.hasTarget = false;
    this.group.visible = false;
  }

  get visible(): boolean {
    return this.hasTarget;
  }

  update(dt: number, time: number): void {
    if (!this.hasTarget) return;
    this.currentColor.lerp(this.targetColor, Math.min(1, dt * 6));
    this.beamMat.color.copy(this.currentColor);
    this.ringMat.color.copy(this.currentColor);
    this.haloMat.color.copy(this.currentColor);
    this.beamMat.opacity = 0.11 + Math.sin(time * 1.9) * 0.035;
    this.ring.rotation.z = time * 0.6;
    const s = 1 + Math.sin(time * 2.3) * 0.08;
    this.ring.scale.setScalar(s);
    this.halo.scale.setScalar(2.5 + Math.sin(time * 2.3) * 0.25);
  }
}
