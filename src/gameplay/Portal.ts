import * as THREE from 'three';
import gsap from 'gsap';
import { PORTAL } from '../game/config';
import type { EventBus } from '../game/EventBus';
import type { AudioEngine } from '../core/Audio';
import type { Physics } from '../physics/Physics';
import { createGlowSprite } from '../utils/textures';
import { TAU, lerp } from '../utils/math';

const MEMBRANE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MEMBRANE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float swirl = sin(a * 3.0 + r * 7.0 - uTime * 2.2 + sin(r * 5.0 - uTime * 1.4) * 1.6);
    float swirl2 = sin(a * 5.0 - r * 11.0 + uTime * 1.3);
    float body = smoothstep(1.0, 0.05, r);
    float pattern = 0.35 + 0.4 * (0.5 + 0.5 * swirl) + 0.25 * (0.5 + 0.5 * swirl2);
    float rim = smoothstep(0.72, 0.97, r) * smoothstep(1.0, 0.95, r);
    vec3 col = mix(uColorA, uColorB, clamp(smoothstep(0.15, 0.95, r) * 0.8 + 0.2 * swirl, 0.0, 1.0));
    float alpha = (body * pattern * 0.75 + rim * 0.6) * uIntensity;
    gl_FragColor = vec4(col * (0.55 + pattern * 0.85), alpha * 0.8);
  }
`;

export type PortalStatus = 'idle' | 'near' | 'entered';

interface Glyph {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseAngle: number;
  lit: boolean;
}

const DORMANT_A = new THREE.Color(0.22, 0.14, 0.62);
const DORMANT_B = new THREE.Color(0.08, 0.18, 0.55);
const ACTIVE_A = new THREE.Color(0.12, 0.56, 0.72);
const ACTIVE_B = new THREE.Color(0.78, 0.5, 0.24);

const ENERGY_DORMANT = new THREE.Color(0.5, 0.32, 1.35);
const ENERGY_ACTIVE = new THREE.Color(0.3, 1.25, 1.6);
const LIGHT_DORMANT = new THREE.Color(0x8a6bff);
const LIGHT_ACTIVE = new THREE.Color(0x6ef3ff);
const HALO_DORMANT = new THREE.Color(0.45, 0.3, 1.2);
const HALO_ACTIVE = new THREE.Color(0.16, 0.6, 0.8);

/**
 * The ancient door on The Veil. Eight glyphs around the ring light up as
 * motes are recovered. When all eight are lit the door opens and stepping
 * through the ring ends the journey.
 */
export class Portal {
  readonly group = new THREE.Group();
  readonly ringCenter = new THREE.Vector3(PORTAL.x, PORTAL.y + PORTAL.ringCenterY, PORTAL.z);
  active = false;

  private ringPivot = new THREE.Group();
  private glyphPivot = new THREE.Group();
  private glyphs: Glyph[] = [];
  private membraneMat: THREE.ShaderMaterial;
  private energyMat: THREE.MeshBasicMaterial;
  private halo: THREE.Sprite;
  private haloMat: THREE.SpriteMaterial;
  private light: THREE.PointLight;
  private beam: THREE.Mesh;
  private beamMat: THREE.MeshBasicMaterial;
  private activation = 0;
  private spinSpeed = 0.12;
  private glyphAngle = 0;
  private triggered = false;

  constructor(
    scene: THREE.Scene,
    physics: Physics,
    private events: EventBus,
    private audio: AudioEngine,
  ) {
    this.group.name = 'portal';
    this.group.position.set(PORTAL.x, PORTAL.y, PORTAL.z);

    // --- Dais -------------------------------------------------------------
    const daisMat = new THREE.MeshStandardMaterial({ color: 0x1d1a3c, roughness: 0.7, metalness: 0.25, flatShading: true });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(PORTAL.daisRadius, PORTAL.daisRadius + 0.35, PORTAL.daisHeight, 40), daisMat);
    dais.position.y = PORTAL.daisHeight / 2;
    this.group.add(dais);
    physics.addFixedCylinder(PORTAL.x, PORTAL.y + PORTAL.daisHeight / 2, PORTAL.z, PORTAL.daisHeight / 2, PORTAL.daisRadius + 0.1);

    const inlayMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.6, 0.42, 1.6),
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(PORTAL.daisRadius - 0.42, 0.035, 6, 56), inlayMat);
    inlay.rotation.x = Math.PI / 2;
    inlay.position.y = PORTAL.daisHeight + 0.012;
    this.group.add(inlay);
    const inlay2 = new THREE.Mesh(new THREE.TorusGeometry(PORTAL.daisRadius - 0.9, 0.02, 6, 48), inlayMat);
    inlay2.rotation.x = Math.PI / 2;
    inlay2.position.y = PORTAL.daisHeight + 0.012;
    this.group.add(inlay2);

    // --- Ring -------------------------------------------------------------
    this.ringPivot.position.y = PORTAL.ringCenterY;
    this.group.add(this.ringPivot);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x191634,
      roughness: 0.42,
      metalness: 0.6,
      emissive: 0x3a2a8a,
      emissiveIntensity: 0.4,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(PORTAL.ringRadius, PORTAL.ringTube, 12, 72), ringMat);
    this.ringPivot.add(ring);

    this.energyMat = new THREE.MeshBasicMaterial({
      color: ENERGY_DORMANT.clone(),
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const energyRing = new THREE.Mesh(new THREE.TorusGeometry(PORTAL.ringRadius, PORTAL.ringTube + 0.06, 10, 72), this.energyMat);
    this.ringPivot.add(energyRing);

    // Swirling membrane inside the ring.
    this.membraneMat = new THREE.ShaderMaterial({
      vertexShader: MEMBRANE_VERT,
      fragmentShader: MEMBRANE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.2 },
        uColorA: { value: DORMANT_A.clone() },
        uColorB: { value: DORMANT_B.clone() },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    const membrane = new THREE.Mesh(new THREE.CircleGeometry(PORTAL.ringRadius - PORTAL.ringTube + 0.08, 48), this.membraneMat);
    this.ringPivot.add(membrane);

    this.halo = createGlowSprite(HALO_DORMANT.clone(), 7, 0.22);
    this.haloMat = this.halo.material as THREE.SpriteMaterial;
    this.ringPivot.add(this.halo);

    // --- Glyphs (one per mote) ---------------------------------------------
    const glyphGeo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x14122c,
        emissive: 0x6ef3ff,
        emissiveIntensity: 0.12,
        roughness: 0.3,
        metalness: 0.4,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(glyphGeo, mat);
      mesh.scale.set(1, 2.2, 1);
      this.glyphPivot.add(mesh);
      this.glyphs.push({ mesh, mat, baseAngle: (i / 6) * TAU, lit: false });
    }
    this.glyphPivot.position.y = PORTAL.ringCenterY;
    this.glyphPivot.position.z = 0.02;
    this.group.add(this.glyphPivot);

    // --- Light + beam ------------------------------------------------------
    this.light = new THREE.PointLight(LIGHT_DORMANT.clone(), 16, 22, 2);
    this.light.position.set(0, PORTAL.ringCenterY, 0.8);
    this.group.add(this.light);

    this.beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.35, 1.5, 1.9),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.05, 26, 20, 1, true), this.beamMat);
    this.beam.position.y = PORTAL.ringCenterY + 13;
    this.beam.scale.y = 0.001;
    this.beam.visible = false;
    this.group.add(this.beam);

    // Side pillars so the wanderer cannot slip through the frame.
    physics.addFixedCuboid(PORTAL.x - PORTAL.ringRadius, PORTAL.y + 1.3, PORTAL.z, 0.26, 1.3, 0.26);
    physics.addFixedCuboid(PORTAL.x + PORTAL.ringRadius, PORTAL.y + 1.3, PORTAL.z, 0.26, 1.3, 0.26);

    scene.add(this.group);
    this.updateGlyphs();
  }

  /** Lights the first `count` glyphs around the ring. */
  setProgress(count: number): void {
    this.glyphs.forEach((g, i) => {
      const lit = i < count;
      if (lit === g.lit) return;
      g.lit = lit;
      gsap.killTweensOf(g.mat);
      gsap.to(g.mat, { emissiveIntensity: lit ? 2.8 : 0.12, duration: 0.6, ease: 'power2.out' });
      if (lit) {
        gsap.killTweensOf(g.mesh.scale);
        gsap.fromTo(g.mesh.scale, { x: 1.7, y: 3.6, z: 1.7 }, { x: 1, y: 2.2, z: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)' });
      }
    });
  }

  /** Called when the eighth mote is recovered. Silent restores a saved run. */
  awaken(silent = false): void {
    if (this.active) return;
    this.active = true;
    this.beam.visible = true;
    if (silent) {
      this.activation = 1;
      this.spinSpeed = 1.15;
      this.updateGlyphs();
      return;
    }
    this.triggered = false;
    gsap.killTweensOf(this);
    gsap.to(this, { activation: 1, duration: 2.4, ease: 'power2.inOut' });
    gsap.to(this, { spinSpeed: 1.15, duration: 2.4, ease: 'power2.inOut' });
    this.audio.portalAwaken();
    this.events.emit('portal:awakened', {});
  }

  update(dt: number, time: number, playerPos: THREE.Vector3 | null): PortalStatus {
    const a = this.activation;

    this.ringPivot.rotation.z += dt * this.spinSpeed;
    this.glyphAngle += dt * (0.08 + a * 0.5);
    this.updateGlyphs();

    this.membraneMat.uniforms.uTime.value = time;
    this.membraneMat.uniforms.uIntensity.value = lerp(0.2, 0.8, a);
    (this.membraneMat.uniforms.uColorA.value as THREE.Color).lerpColors(DORMANT_A, ACTIVE_A, a);
    (this.membraneMat.uniforms.uColorB.value as THREE.Color).lerpColors(DORMANT_B, ACTIVE_B, a);

    this.energyMat.opacity = lerp(0.3, 0.62, a);
    this.energyMat.color.lerpColors(ENERGY_DORMANT, ENERGY_ACTIVE, a);

    this.light.intensity = lerp(16, 46, a) + Math.sin(time * 2.2) * 2.5 * a;
    this.light.color.lerpColors(LIGHT_DORMANT, LIGHT_ACTIVE, a);

    this.haloMat.color.lerpColors(HALO_DORMANT, HALO_ACTIVE, a);
    this.haloMat.opacity = lerp(0.22, 0.3, a);
    this.halo.scale.setScalar(lerp(6.5, 8.2, a) + Math.sin(time * 1.8) * 0.25 * a);

    this.beamMat.opacity = a * 0.1;
    this.beam.scale.y = Math.max(0.001, a);
    this.beam.rotation.y += dt * 0.3;

    if (!playerPos) return 'idle';
    const dist = playerPos.distanceTo(this.ringCenter);
    if (this.active && dist < PORTAL.triggerRadius) {
      if (!this.triggered) {
        this.triggered = true;
        this.events.emit('portal:entered', {});
      }
      return 'entered';
    }
    // Re-arm the door after the wanderer steps well away from it.
    if (dist > PORTAL.triggerRadius + 1.4) this.triggered = false;
    if (dist < 6.2) return 'near';
    return 'idle';
  }

  private updateGlyphs(): void {
    const radius = PORTAL.ringRadius + 0.58;
    for (const g of this.glyphs) {
      const angle = g.baseAngle + this.glyphAngle;
      g.mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      g.mesh.rotation.z = angle - Math.PI / 2;
    }
  }

  reset(): void {
    gsap.killTweensOf(this);
    for (const g of this.glyphs) {
      gsap.killTweensOf(g.mat);
      gsap.killTweensOf(g.mesh.scale);
      g.lit = false;
      g.mat.emissiveIntensity = 0.12;
      g.mesh.scale.set(1, 2.2, 1);
    }
    this.active = false;
    this.triggered = false;
    this.activation = 0;
    this.spinSpeed = 0.12;
    this.beam.visible = false;
    this.beam.scale.y = 0.001;
    this.beamMat.opacity = 0;
  }
}
