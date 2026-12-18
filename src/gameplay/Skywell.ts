import * as THREE from 'three';
import { SKYWELL } from '../game/config';
import { getGlowTexture } from '../utils/textures';
import { createRng, randRange } from '../utils/rng';

const COLUMN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const COLUMN_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    // Rising streaks around the column.
    float streak = 0.5 + 0.5 * sin(vUv.x * 18.85 + sin(vUv.y * 7.0 - uTime * 1.6) * 2.2);
    float band = 0.5 + 0.5 * sin(vUv.y * 26.0 - uTime * 5.2 + sin(vUv.x * 12.566) * 1.4);
    float edge = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    float a = (0.1 + 0.2 * band * (0.6 + 0.4 * streak)) * edge;
    vec3 col = mix(vec3(0.22, 0.85, 1.25), vec3(0.72, 0.56, 1.45), vUv.y * 0.7);
    gl_FragColor = vec4(col, a);
  }
`;

const STREAK_COUNT = 22;

/**
 * The Skywell: a quiet ring on the Hanging Garden that breathes light upward.
 * Step inside and the updraft carries the wanderer up past The Veil's rim.
 */
export class Skywell {
  readonly group = new THREE.Group();
  private columnMat: THREE.ShaderMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private ring: THREE.Mesh;
  private points: THREE.Points;
  private positions: Float32Array;
  private streaks: Array<{ angle: number; radius: number; phase: number; speed: number }> = [];
  private height = SKYWELL.top - SKYWELL.y;

  constructor(scene: THREE.Scene) {
    this.group.name = 'skywell';
    this.group.position.set(SKYWELL.x, SKYWELL.y, SKYWELL.z);

    this.columnMat = new THREE.ShaderMaterial({
      vertexShader: COLUMN_VERT,
      fragmentShader: COLUMN_FRAG,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(SKYWELL.radius * 0.94, SKYWELL.radius * 1.04, this.height, 28, 1, true),
      this.columnMat,
    );
    column.position.y = this.height / 2;
    this.group.add(column);

    this.ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 1.75, 2.15),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(SKYWELL.radius, 0.06, 8, 56), this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.08;
    this.group.add(this.ring);

    const inner = new THREE.Mesh(new THREE.TorusGeometry(SKYWELL.radius * 0.55, 0.035, 6, 40), this.ringMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.y = 0.09;
    this.group.add(inner);

    // Rising light streaks inside the column (one draw call).
    const rng = createRng(5591);
    this.positions = new Float32Array(STREAK_COUNT * 3);
    for (let i = 0; i < STREAK_COUNT; i++) {
      this.streaks.push({
        angle: rng() * Math.PI * 2,
        radius: randRange(rng, 0.15, SKYWELL.radius * 0.82),
        phase: rng(),
        speed: randRange(rng, 0.16, 0.34),
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.34,
        map: getGlowTexture(),
        color: new THREE.Color(0.55, 1.6, 2.1),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false,
      }),
    );
    this.points.frustumCulled = false;
    this.group.add(this.points);

    scene.add(this.group);
  }

  /** Returns the updraft speed for the wanderer, or 0 when outside the column. */
  liftFor(playerPos: THREE.Vector3, inverted: boolean): number {
    if (inverted) return 0;
    const dx = playerPos.x - SKYWELL.x;
    const dz = playerPos.z - SKYWELL.z;
    if (dx * dx + dz * dz > SKYWELL.radius * SKYWELL.radius) return 0;
    if (playerPos.y < SKYWELL.y + 0.25 || playerPos.y > SKYWELL.top - 0.2) return 0;
    return SKYWELL.liftSpeed;
  }

  update(dt: number, time: number): void {
    this.columnMat.uniforms.uTime.value = time;
    const pulse = 1 + Math.sin(time * 2.0) * 0.04;
    this.ring.scale.setScalar(pulse);

    for (let i = 0; i < STREAK_COUNT; i++) {
      const s = this.streaks[i];
      const t = (s.phase + time * s.speed) % 1;
      const y = t * this.height;
      const shrink = 1 - t * 0.25;
      const a = s.angle + time * 0.25 * (1 - t);
      this.positions[i * 3] = Math.cos(a) * s.radius * shrink;
      this.positions[i * 3 + 1] = y;
      this.positions[i * 3 + 2] = Math.sin(a) * s.radius * shrink;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    void dt;
  }
}
