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
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p);
    f = f*f*(3.0-2.0*f);
    float a = hash(i);
    float b = hash(i+vec2(1.0,0.0));
    float c = hash(i+vec2(0.0,1.0));
    float d = hash(i+vec2(1.0,1.0));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
  }
  float fbm(vec2 p){
    float v = 0.0; float a = 0.5;
    for(int i=0;i<5;i++){ v += a*noise(p); p *= 2.1; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.72, h));
    col = mix(col, uBottom, smoothstep(0.0, -0.55, h));

    // Sun glow and soft rays.
    float sun = max(dot(d, uSunDir), 0.0);
    col += vec3(1.0, 0.82, 0.62) * pow(sun, 24.0) * 0.55;
    col += vec3(1.0, 0.7, 0.45) * pow(sun, 4.0) * 0.12;

    // Moving cloud deck.
    vec2 cloudUV = d.xz / max(0.05, d.y + 0.18) * 0.9 + vec2(uTime * 0.004, uTime * 0.002);
    float clouds = fbm(cloudUV * 2.6);
    clouds = smoothstep(0.42, 0.78, clouds);
    float cloudMask = smoothstep(0.0, 0.25, h) * (1.0 - smoothstep(0.75, 1.0, h));
    vec3 cloudColor = mix(vec3(0.92, 0.9, 0.98), vec3(1.0, 0.96, 0.9), 0.5 + 0.5*sun);
    col = mix(col, cloudColor, clouds * cloudMask * 0.72);

    // Atmospheric haze toward the horizon.
    float haze = exp(-abs(h) * 4.0);
    col = mix(col, uHorizon * 0.85 + vec3(0.08, 0.06, 0.12), haze * 0.45);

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

export class Sky {
  readonly group = new THREE.Group();
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private scene?: THREE.Scene;
  private dayTime = 0.17;
  private readonly dayLength = 720;
  private skyMat: THREE.ShaderMaterial;
  private planetMat: THREE.ShaderMaterial;
  private starsMat: THREE.PointsMaterial;
  private planet: THREE.Group;
  private planetRingMat: THREE.MeshBasicMaterial;
  private planetHaloMat: THREE.SpriteMaterial;
  private planetBase = new THREE.Vector3(-88, 104, -248);
  private farRocks: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  private mountains: THREE.Group;
  private progress = 0;
  private pulseAmount = 0;

  constructor(scene?: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'sky';

    this.hemiLight = new THREE.HemisphereLight(0x9aa8ff, 0x2c2056, 1.75);
    this.sunLight = new THREE.DirectionalLight(0xffd7b0, 2.0);
    this.sunLight.position.set(-22, 34, 18);
    this.sunLight.target.position.set(0, 4, -8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 320;
    this.sunLight.shadow.camera.left = -42;
    this.sunLight.shadow.camera.right = 42;
    this.sunLight.shadow.camera.top = 42;
    this.sunLight.shadow.camera.bottom = -42;
    this.sunLight.shadow.bias = -0.0005;
    // A cool counter-light from the far side keeps the flat faces readable.
    this.fillLight = new THREE.DirectionalLight(0x7fb6e0, 0.5);
    this.fillLight.position.set(26, 10, -30);
    this.fillLight.target.position.set(0, 4, 0);
    if (scene) {
      scene.add(this.hemiLight);
      scene.add(this.sunLight, this.sunLight.target);
      scene.add(this.fillLight, this.fillLight.target);
    }

    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uTop: { value: new THREE.Color('#0b1f4a') },
        uHorizon: { value: new THREE.Color('#ffb07a') },
        uBottom: { value: new THREE.Color('#1a2a4a') },
        uSunDir: { value: new THREE.Vector3(0.2, 0.6, 0.3).normalize() },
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

    // Stars.
    const rng = createRng(1337);
    const starCount = 900;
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

    // Planet.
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

    // Distant floating isles.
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

    // Distant mountains around the horizon.
    this.mountains = new THREE.Group();
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x101733, roughness: 1, metalness: 0, flatShading: true, fog: true });
    const mGeo = new THREE.ConeGeometry(1, 1, 5, 1);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rr = 280 + Math.sin(i * 1.7) * 40;
      const h = 35 + Math.abs(Math.sin(i * 2.3)) * 70;
      const r = 18 + Math.abs(Math.cos(i * 1.9)) * 24;
      const m = new THREE.Mesh(mGeo, mountainMat);
      m.position.set(Math.cos(a) * rr, -12, Math.sin(a) * rr);
      m.scale.set(r, h, r);
      this.mountains.add(m);
    }
    this.group.add(this.mountains);
  }

  setProgress(count: number): void {
    this.progress = count;
  }

  pulse(): void {
    this.pulseAmount = Math.min(1.4, this.pulseAmount + 0.9);
  }

  update(dt: number, time: number, cameraPos: THREE.Vector3): void {
    this.group.position.copy(cameraPos);
    this.dayTime = (this.dayTime + dt / this.dayLength) % 1;
    this.pulseAmount = Math.max(0, this.pulseAmount - dt * 0.55);
    const p = this.progress / 6;
    this.skyMat.uniforms.uTime.value = time;
    this.planetMat.uniforms.uTime.value = time;
    (this.planetMat.uniforms.uGlow.value as number) = 0.55 + p * 0.9 + this.pulseAmount * 0.8;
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
    this.mountains.rotation.y = time * 0.002;

    // Dusk into deep night and back. Slow, so a session keeps one mood.
    const elev = Math.sin(this.dayTime * Math.PI * 2);
    const dayAmt = (elev + 1) * 0.5;
    const dawnAmt = Math.max(0, 1 - Math.abs(this.dayTime - 0.0) * 6) + Math.max(0, 1 - Math.abs(this.dayTime - 1.0) * 6);

    const nightTop = new THREE.Color('#050916');
    const dayTop = new THREE.Color('#27476e');
    const dawnTop = new THREE.Color('#3a2c60');
    const top = nightTop.clone().lerp(dayTop, dayAmt).lerp(dawnTop, dawnAmt * 0.45);
    const nightHor = new THREE.Color('#191e40');
    const dayHor = new THREE.Color('#e6a27c');
    const dawnHor = new THREE.Color('#d97c5e');
    const hor = nightHor.clone().lerp(dayHor, dayAmt).lerp(dawnHor, dawnAmt);
    const nightBot = new THREE.Color('#040711');
    const dayBot = new THREE.Color('#13243f');
    const bot = nightBot.clone().lerp(dayBot, dayAmt);
    (this.skyMat.uniforms.uTop.value as THREE.Color).copy(top);
    (this.skyMat.uniforms.uHorizon.value as THREE.Color).copy(hor);
    (this.skyMat.uniforms.uBottom.value as THREE.Color).copy(bot);

    const sunDir = new THREE.Vector3(Math.cos(this.dayTime * Math.PI * 2), elev, Math.sin(this.dayTime * Math.PI * 2)).normalize();
    (this.skyMat.uniforms.uSunDir.value as THREE.Vector3).copy(sunDir);

    // Sun light follows the cycle.
    const az = this.dayTime * Math.PI * 2;
    const sunDist = 120;
    this.sunLight.position.set(Math.cos(az) * sunDist, elev * sunDist, Math.sin(az) * sunDist);
    this.sunLight.target.position.set(0, 0, 0);
    const sunColor = elev > 0 ? new THREE.Color('#ffd2a6') : new THREE.Color('#5a6cff');
    this.sunLight.color.copy(sunColor);
    this.sunLight.intensity = Math.max(0.06, elev * 1.35 + 0.4);
    this.hemiLight.intensity = 0.95 + dayAmt * 0.75;
    this.hemiLight.color.setRGB(0.55 + dayAmt * 0.3, 0.6 + dayAmt * 0.22, 0.9);
    this.hemiLight.groundColor.setRGB(0.13 + dayAmt * 0.07, 0.1 + dayAmt * 0.05, 0.2);
    this.fillLight.intensity = 0.38 + dayAmt * 0.22;

    this.starsMat.opacity = 0.32 + (1 - dayAmt) * 0.6;

    // Fog.
    if (this.scene?.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(hor).lerp(top, 0.4);
      this.scene.fog.density = 0.0082 + (1 - dayAmt) * 0.0032;
    }
  }
}