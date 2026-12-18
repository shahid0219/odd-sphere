import * as THREE from 'three';
import { createGlowSprite } from '../utils/textures';
import { createRng, randRange } from '../utils/rng';

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uBottom;
  uniform float uTime;
  varying vec3 vDir;

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.7, h));
    col = mix(col, uBottom, smoothstep(0.0, -0.6, h));

    // Slow aurora ribbons drifting across the upper sky.
    float band = exp(-pow((h - 0.3 - 0.07 * sin(d.x * 3.0 + uTime * 0.06)) * 4.6, 2.0));
    float flow = 0.5 + 0.5 * sin(d.x * 7.0 + d.z * 5.0 + uTime * 0.2 + sin(d.z * 4.0 - uTime * 0.12) * 1.8);
    float flow2 = 0.5 + 0.5 * sin(d.x * 11.0 - d.z * 8.0 - uTime * 0.15);
    vec3 aurora = mix(vec3(0.05, 0.42, 0.5), vec3(0.34, 0.18, 0.72), flow2);
    col += aurora * band * (0.2 + 0.8 * flow) * 0.5;

    // A faint violet glow on the horizon behind the portal island.
    vec2 horizonDir = normalize(vec2(d.x, d.z) + 1e-5);
    float toward = pow(max(0.0, dot(horizonDir, normalize(vec2(0.12, -1.0)))), 4.0);
    float low = exp(-pow((h - 0.04) * 4.5, 2.0));
    col += vec3(0.22, 0.12, 0.42) * toward * low * 0.55;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PLANET_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PLANET_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    float bands = sin(vPos.y * 14.0 + sin(vPos.x * 3.0 + uTime * 0.05) * 1.4);
    vec3 a = vec3(0.16, 0.12, 0.42);
    vec3 b = vec3(0.42, 0.3, 0.72);
    vec3 c = vec3(0.1, 0.34, 0.46);
    vec3 base = mix(a, b, 0.5 + 0.5 * bands);
    base = mix(base, c, smoothstep(0.35, 0.9, 0.5 + 0.5 * sin(vPos.y * 5.0 - uTime * 0.03)));
    float light = 0.35 + 0.65 * clamp(dot(vNormal, normalize(vec3(-0.5, 0.6, 0.6))), 0.0, 1.0);
    float rim = pow(1.0 - abs(vNormal.z), 2.5);
    gl_FragColor = vec4(base * light + vec3(0.35, 0.3, 0.75) * rim * 0.7, 1.0);
  }
`;

/**
 * The sky dome, stars, ringed planet and distant silhouettes.
 * The whole group follows the camera so it reads as infinitely far away.
 */
export class Sky {
  readonly group = new THREE.Group();
  private skyMat: THREE.ShaderMaterial;
  private planetMat: THREE.ShaderMaterial;
  private starsMat: THREE.PointsMaterial;
  private planet: THREE.Group;
  private farRocks: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];

  constructor() {
    this.group.name = 'sky';

    // --- Dome -------------------------------------------------------------
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uTop: { value: new THREE.Color('#070518') },
        uHorizon: { value: new THREE.Color('#2b1b5c') },
        uBottom: { value: new THREE.Color('#0a0820') },
        uTime: { value: 0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), this.skyMat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);

    // --- Stars ------------------------------------------------------------
    const rng = createRng(1337);
    const starCount = 1500;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [new THREE.Color('#dfe8ff'), new THREE.Color('#9fe8ff'), new THREE.Color('#ffd9a8'), new THREE.Color('#c9b8ff')];
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * Math.PI * 2;
      const y = randRange(rng, -0.25, 1);
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const radius = 360;
      positions[i * 3] = Math.cos(theta) * r * radius;
      positions[i * 3 + 1] = y * radius;
      positions[i * 3 + 2] = Math.sin(theta) * r * radius;
      const c = palette[Math.floor(rng() * palette.length)];
      const brightness = randRange(rng, 0.35, 1.1);
      colors[i * 3] = c.r * brightness;
      colors[i * 3 + 1] = c.g * brightness;
      colors[i * 3 + 2] = c.b * brightness;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.starsMat = new THREE.PointsMaterial({
      size: 1.9,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, this.starsMat);
    stars.renderOrder = -9;
    stars.frustumCulled = false;
    this.group.add(stars);

    // --- Ringed planet ("The Eye") ---------------------------------------
    this.planet = new THREE.Group();
    this.planet.position.set(-110, 92, -230);
    this.planetMat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: PLANET_FRAG,
      uniforms: { uTime: { value: 0 } },
      fog: false,
    });
    const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 32), this.planetMat);
    planetMesh.rotation.z = 0.35;
    this.planet.add(planetMesh);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#8f7bff').multiplyScalar(0.9),
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(34, 56, 96, 1), ringMat);
    ring.rotation.set(1.18, 0.1, 0.42);
    this.planet.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(60, 63, 96, 1), ringMat);
    ring2.rotation.copy(ring.rotation);
    this.planet.add(ring2);

    const halo = createGlowSprite(new THREE.Color('#6a5cff').multiplyScalar(0.9), 150, 0.32);
    this.planet.add(halo);
    this.group.add(this.planet);

    // --- Distant floating isles (backdrop silhouettes) --------------------
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x1b1640, roughness: 1, metalness: 0, flatShading: true });
    const topMat = new THREE.MeshStandardMaterial({ color: 0x2a2a66, roughness: 1, metalness: 0, flatShading: true });
    const rimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.28, 0.75, 0.95),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const rockGeo = new THREE.ConeGeometry(1, 1, 8, 1);
    const topGeo = new THREE.CircleGeometry(1, 24);
    const rimGeo = new THREE.TorusGeometry(1, 0.02, 4, 40);
    const rockDefs: Array<[number, number, number, number, number]> = [
      [-82, -20, -112, 16, 30],
      [74, -26, -122, 20, 38],
      [116, -4, -72, 11, 22],
      [-128, -8, -44, 13, 26],
      [40, -36, 96, 16, 34],
      [-68, -32, 84, 12, 26],
    ];
    for (const [x, y, z, r, h] of rockDefs) {
      const isle = new THREE.Group();
      isle.position.set(x, y, z);
      const cone = new THREE.Mesh(rockGeo, rockMat);
      cone.rotation.x = Math.PI;
      cone.scale.set(r, h, r);
      cone.position.y = -h / 2;
      isle.add(cone);
      const top = new THREE.Mesh(topGeo, topMat);
      top.rotation.x = -Math.PI / 2;
      top.scale.setScalar(r * 0.98);
      top.position.y = 0.05;
      isle.add(top);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.scale.setScalar(r * 0.98);
      rim.position.y = 0.08;
      isle.add(rim);
      this.group.add(isle);
      this.farRocks.push({ group: isle, baseY: y, phase: x * 0.37 });
    }
  }

  update(dt: number, time: number, cameraPos: THREE.Vector3): void {
    this.group.position.copy(cameraPos);
    this.skyMat.uniforms.uTime.value = time;
    this.planetMat.uniforms.uTime.value = time;
    this.starsMat.opacity = 0.78 + 0.12 * Math.sin(time * 1.1);
    this.planet.rotation.y = time * 0.008;
    for (const rock of this.farRocks) {
      rock.group.position.y = rock.baseY + Math.sin(time * 0.12 + rock.phase) * 1.6;
    }
    void dt;
  }
}
