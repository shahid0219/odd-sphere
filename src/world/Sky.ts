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

    // A faint violet glow on the horizon toward the high islands.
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
  uniform float uGlow;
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
    gl_FragColor = vec4(base * light + vec3(0.35, 0.3, 0.75) * rim * (0.7 + uGlow), 1.0);
  }
`;

/**
 * The sky dome, stars, the great ringed Odd Sphere and distant isles.
 * The whole group follows the camera so it reads as infinitely far away.
 */
export class Sky {
  readonly group = new THREE.Group();
  /** Sun light that drives the world's day/night cycle. */
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  private dayTime = 0.12;
  private readonly dayLength = 360;
  private skyMat: THREE.ShaderMaterial;
  private planetMat: THREE.ShaderMaterial;
  private starsMat: THREE.PointsMaterial;
  private planet: THREE.Group;
  private planetRingMat: THREE.MeshBasicMaterial;
  private planetHaloMat: THREE.SpriteMaterial;
  private planetBase = new THREE.Vector3(-88, 104, -248);
  private farRocks: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  private progress = 0;
  private pulseAmount = 0;

  constructor(scene?: THREE.Scene) {
    this.group.name = 'sky';

    this.hemiLight = new THREE.HemisphereLight(0x9aa8ff, 0x2c2056, 1.75);
    this.sunLight = new THREE.DirectionalLight(0xffd7b0, 2.0);
    this.sunLight.position.set(-22, 34, 18);
    this.sunLight.target.position.set(0, 4, -8);
    if (scene) {
      scene.add(this.hemiLight);
      scene.add(this.sunLight, this.sunLight.target);
    }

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
    const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), this.skyMat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);

    // --- Stars ------------------------------------------------------------
    const rng = createRng(1337);
    const starCount = 1200;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [new THREE.Color('#dfe8ff'), new THREE.Color('#9fe8ff'), new THREE.Color('#ffd9a8'), new THREE.Color('#c9b8ff')];
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * Math.PI * 2;
      const y = randRange(rng, -0.3, 1);
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const radius = 360;
      positions[i * 3] = Math.cos(theta) * r * radius;
      positions[i * 3 + 1] = y * radius;
      positions[i * 3 + 2] = Math.sin(theta) * r * radius;
      const c = palette[Math.floor(rng() * palette.length)];
      const brightness = randRange(rng, 0.35, 1.05);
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

    // --- The Odd Sphere (ringed planet) -----------------------------------
    this.planet = new THREE.Group();
    this.planet.position.copy(this.planetBase);
    this.planetMat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: PLANET_FRAG,
      uniforms: { uTime: { value: 0 }, uGlow: { value: 0.7 } },
      fog: false,
    });
    const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(30, 40, 28), this.planetMat);
    planetMesh.rotation.z = 0.35;
    this.planet.add(planetMesh);

    this.planetRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.62, 0.52, 1.15),
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(39, 64, 96, 1), this.planetRingMat);
    ring.rotation.set(1.18, 0.1, 0.42);
    this.planet.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(68, 71.5, 96, 1), this.planetRingMat);
    ring2.rotation.copy(ring.rotation);
    this.planet.add(ring2);

    const halo = createGlowSprite(new THREE.Color(0.42, 0.36, 1.1), 170, 0.34);
    halo.position.set(0, 0, -4);
    this.planet.add(halo);
    this.planetHaloMat = halo.material as THREE.SpriteMaterial;
    this.group.add(this.planet);

    // --- Distant floating isles (backdrop silhouettes) --------------------
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x1b1640, roughness: 1, metalness: 0, flatShading: true });
    const topMat = new THREE.MeshStandardMaterial({ color: 0x2a2a66, roughness: 1, metalness: 0, flatShading: true });
    const rimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.22, 0.6, 0.9),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const rockGeo = new THREE.ConeGeometry(1, 1, 7, 1);
    const topGeo = new THREE.CircleGeometry(1, 20);
    const rimGeo = new THREE.TorusGeometry(1, 0.02, 4, 36);
    const rockDefs: Array<[number, number, number, number, number]> = [
      [-92, -22, -118, 16, 30],
      [86, -28, -128, 20, 38],
      [124, -6, -70, 11, 22],
      [-136, -10, -38, 13, 26],
      [52, -38, 96, 16, 34],
      [-76, -34, 88, 12, 26],
      [128, 14, 26, 9, 20],
      [-30, 18, -148, 12, 26],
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

  /** Raises the planet's glow and spin as motes are recovered (0..8). */
  setProgress(count: number): void {
    this.progress = count;
  }

  /** A visible ripple from the Odd Sphere when a mote returns home. */
  pulse(): void {
    this.pulseAmount = Math.min(1.4, this.pulseAmount + 0.9);
  }

  update(dt: number, time: number, cameraPos: THREE.Vector3): void {
    this.group.position.copy(cameraPos);
    this.dayTime = (this.dayTime + dt / this.dayLength) % 1;
    this.pulseAmount = Math.max(0, this.pulseAmount - dt * 0.55);
    const p = this.progress / 8;
    this.skyMat.uniforms.uTime.value = time;
    this.planetMat.uniforms.uTime.value = time;
    (this.planetMat.uniforms.uGlow.value as number) = 0.55 + p * 0.9 + this.pulseAmount * 0.8;
    this.starsMat.opacity = 0.78 + 0.12 * Math.sin(time * 1.1);
    this.planet.rotation.y = time * (0.006 + p * 0.004 + this.pulseAmount * 0.02);
    this.planet.position.set(
      this.planetBase.x,
      this.planetBase.y + Math.sin(time * 0.07) * 1.5,
      this.planetBase.z,
    );
    const glow = 0.42 + p * 0.25 + this.pulseAmount * 0.35;
    this.planetRingMat.color.setRGB(0.62 + this.pulseAmount * 0.35, 0.52 + p * 0.12 + this.pulseAmount * 0.3, 1.05 + p * 0.1);
    this.planetRingMat.opacity = Math.min(0.85, 0.42 + p * 0.16 + this.pulseAmount * 0.3);
    this.planetHaloMat.opacity = glow;
    const ps = 1 + this.pulseAmount * 0.02;
    this.planet.scale.setScalar(ps);
    for (const rock of this.farRocks) {
      rock.group.position.y = rock.baseY + Math.sin(time * 0.12 + rock.phase) * 1.6;
    }

    // Day / night cycle.
    const elev = Math.sin(this.dayTime * Math.PI * 2); // -1..1, 1 = noon
    const dayAmt = (elev + 1) * 0.5; // 0 night .. 1 noon
    const dawnAmt = Math.max(0, 1 - Math.abs(this.dayTime - 0.0) * 6) + Math.max(0, 1 - Math.abs(this.dayTime - 1.0) * 6);

    const nightTop = new THREE.Color('#070518');
    const dayTop = new THREE.Color('#1a3a7a');
    const dawnTop = new THREE.Color('#3a1f5c');
    const top = nightTop.clone().lerp(dayTop, dayAmt).lerp(dawnTop, dawnAmt * 0.5);
    const nightHor = new THREE.Color('#2b1b5c');
    const dayHor = new THREE.Color('#ffb07a');
    const dawnHor = new THREE.Color('#ff7a5c');
    const hor = nightHor.clone().lerp(dayHor, dayAmt).lerp(dawnHor, dawnAmt);
    const nightBot = new THREE.Color('#0a0820');
    const dayBot = new THREE.Color('#1a2a4a');
    const bot = nightBot.clone().lerp(dayBot, dayAmt);
    (this.skyMat.uniforms.uTop.value as THREE.Color).copy(top);
    (this.skyMat.uniforms.uHorizon.value as THREE.Color).copy(hor);
    (this.skyMat.uniforms.uBottom.value as THREE.Color).copy(bot);

    // Sun light follows the cycle.
    const az = this.dayTime * Math.PI * 2;
    const sunDist = 120;
    this.sunLight.position.set(Math.cos(az) * sunDist, elev * sunDist, Math.sin(az) * sunDist);
    this.sunLight.target.position.set(0, 0, 0);
    const sunColor = elev > 0 ? new THREE.Color('#ffd7b0') : new THREE.Color('#4a6aff');
    this.sunLight.color.copy(sunColor);
    this.sunLight.intensity = Math.max(0.05, elev * 1.6 + 0.3);
    this.hemiLight.intensity = 0.9 + dayAmt * 0.85;
    this.hemiLight.color.setRGB(0.6 + dayAmt * 0.3, 0.65 + dayAmt * 0.2, 0.95);
    this.hemiLight.groundColor.setRGB(0.15 + dayAmt * 0.1, 0.12 + dayAmt * 0.08, 0.3);

    // Stars brighter at night.
    this.starsMat.opacity = 0.3 + (1 - dayAmt) * 0.6;
  }
}
