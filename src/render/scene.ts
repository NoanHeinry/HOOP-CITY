import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { setCityLights } from './models';

export type LightPreset = 'day' | 'sunset' | 'night';
export type Quality = 'low' | 'medium' | 'high';

/** Réglages par niveau de qualité : le niveau bas vise un ordinateur modeste ou l'app Claude. */
const QUALITY: Record<Quality, { pixelRatio: number; shadowMap: number; mirror: number; bloom: boolean; ao: boolean; samples: number }> = {
  low: { pixelRatio: 1, shadowMap: 1024, mirror: 0, bloom: false, ao: false, samples: 0 },
  medium: { pixelRatio: 1.5, shadowMap: 2048, mirror: 512, bloom: true, ao: false, samples: 2 },
  high: { pixelRatio: 2, shadowMap: 4096, mirror: 1024, bloom: true, ao: true, samples: 4 },
};

interface Preset {
  sun: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  sky: number;
  ground: number;
  hemi: number;
  rim: number;
  rimIntensity: number;
  /** Couleurs du ciel qui se reflète dans les matériaux : zénith, horizon, sol. */
  envTop: number;
  envHorizon: number;
  envBottom: number;
  water: number;
  cityLights: number;
  bloom: number;
  exposure: number;
}

const PRESETS: Record<LightPreset, Preset> = {
  day: {
    sun: 0xffe4bd, sunIntensity: 4.6, sunPos: [-20, 18, -10], sky: 0xfff1d8, ground: 0x3e3a52, hemi: 0.4,
    rim: 0xa9c4ff, rimIntensity: 0.9, envTop: 0x9cc3ec, envHorizon: 0xfff0d6, envBottom: 0x5a5444,
    water: 0x2e4c55, cityLights: 0, bloom: 0.25, exposure: 1.0,
  },
  sunset: {
    sun: 0xff9a55, sunIntensity: 5.2, sunPos: [-24, 13, 2], sky: 0xffb48a, ground: 0x2b2445, hemi: 0.45,
    rim: 0x8a7cff, rimIntensity: 1.1, envTop: 0x5a6ea8, envHorizon: 0xffa35c, envBottom: 0x2e2633,
    water: 0x3a3350, cityLights: 0.45, bloom: 0.45, exposure: 1.05,
  },
  night: {
    sun: 0x9db4ff, sunIntensity: 0.9, sunPos: [14, 22, -14], sky: 0x40507a, ground: 0x0e0e18, hemi: 0.3,
    rim: 0x6f86ff, rimIntensity: 0.6, envTop: 0x0c1430, envHorizon: 0x2a3560, envBottom: 0x07070c,
    water: 0x0b1424, cityLights: 1, bloom: 0.9, exposure: 1.15,
  },
};

/**
 * Ciel simplifié (dégradé + disque solaire très lumineux) transformé en carte d'environnement :
 * c'est lui que les surfaces vernies, le métal et le verre reflètent.
 */
function buildEnvironment(renderer: THREE.WebGLRenderer, p: Preset): THREE.Texture {
  const envScene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        top: { value: new THREE.Color(p.envTop) },
        horizon: { value: new THREE.Color(p.envHorizon) },
        bottom: { value: new THREE.Color(p.envBottom) },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir; void main(){ float h = vDir.y; vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.6)) : mix(horizon, bottom, pow(-h, 0.4)); gl_FragColor = vec4(c, 1.0); }',
    }),
  );
  envScene.add(sky);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.sun).multiplyScalar(12) }));
  sunDisc.position.set(...p.sunPos).normalize().multiplyScalar(40);
  envScene.add(sunDisc);
  // Deux panneaux clairs pour des reflets « studio » sur les arêtes
  for (const [x, z] of [[30, 20], [-20, 30]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.envHorizon).multiplyScalar(2), side: THREE.DoubleSide }));
    panel.position.set(x, 18, z);
    panel.lookAt(0, 0, 0);
    envScene.add(panel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();
  return tex;
}


export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  readonly controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private gtao: GTAOPass | null = null;
  private bloom: UnrealBloomPass | null = null;
  private mirror: Reflector | null = null;
  private readonly container: HTMLElement;
  private quality: Quality = 'low';
  private preset: Preset;
  /** Rendu à la demande : on ne redessine que si quelque chose a changé. */
  private dirty = true;
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly rim: THREE.DirectionalLight;
  private readonly waterTint: THREE.MeshStandardMaterial;
  private readonly viewSize = 30;

  constructor(container: HTMLElement, quality: Quality = 'low') {
    this.container = container;
    this.preset = PRESETS.day;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    // L'ombre du soleil n'est recalculée que quand la ville change, pas à chaque image.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    const aspect = container.clientWidth / container.clientHeight;
    const v = this.viewSize / 2;
    this.camera = new THREE.OrthographicCamera(-v * aspect, v * aspect, v, -v, 0.1, 400);
    this.camera.position.set(34, 30, 34);
    this.camera.zoom = 1.3;
    this.camera.updateProjectionMatrix();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.minZoom = 0.6;
    this.controls.maxZoom = 3.5;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = 1.15;
    this.controls.screenSpacePanning = false;
    // Clic gauche réservé au placement : glisser à gauche déplace la vue, clic droit la fait tourner.
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };

    // Éclairage : soleil chaud qui projette des ombres douces + lumière d'ambiance ciel/sol.
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -32;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 32;
    this.sun.shadow.camera.far = 120;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    this.sun.shadow.blurSamples = 16;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
    this.scene.add(this.hemi);
    // Contre-jour froid : détache les silhouettes et fait briller les arêtes.
    this.rim = new THREE.DirectionalLight(0xffffff, 1);
    this.rim.position.set(20, 12, 24);
    this.scene.add(this.rim);
    this.scene.environmentIntensity = 0.85;

    // L'eau autour de l'île : une couche teintée qui reçoit l'ombre de la ville et reflète le ciel.
    // En qualité moyenne et haute, un vrai miroir (Reflector) dessous reflète aussi les bâtiments.
    this.waterTint = new THREE.MeshStandardMaterial({ color: 0x2e4c55, transparent: true, opacity: 0.55, roughness: 0.12, metalness: 0 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), this.waterTint);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -1.2;
    water.receiveShadow = true;
    this.scene.add(water);
    this.scene.background = new THREE.Color(0x1d2226);

    this.setQuality(quality);
    this.setPreset('day');
    window.addEventListener('resize', () => this.resize());
    this.controls.addEventListener('change', () => this.invalidate());
  }

  /** Demande un nouveau rendu ; `shadows` recalcule aussi l'ombre du soleil (ville modifiée). */
  invalidate(shadows = false): void {
    this.dirty = true;
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
  }

  getQuality(): Quality {
    return this.quality;
  }

  setQuality(q: Quality): void {
    this.quality = q;
    const c = QUALITY[q];
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const ratio = Math.min(window.devicePixelRatio, c.pixelRatio);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);

    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.sun.shadow.mapSize.set(c.shadowMap, c.shadowMap);

    if (this.mirror) {
      this.scene.remove(this.mirror);
      this.mirror.dispose();
      this.mirror = null;
    }
    if (c.mirror > 0) {
      this.mirror = new Reflector(new THREE.PlaneGeometry(90, 90), { clipBias: 0.003, textureWidth: c.mirror, textureHeight: c.mirror, color: 0x8c9698 });
      this.mirror.rotation.x = -Math.PI / 2;
      this.mirror.position.y = -1.25;
      this.scene.add(this.mirror);
    }
    this.waterTint.opacity = c.mirror > 0 ? 0.55 : 0.9;

    this.composer?.dispose();
    this.composer = null;
    this.gtao = null;
    this.bloom = null;
    if (c.bloom || c.ao) {
      const target = new THREE.WebGLRenderTarget(w, h, { samples: c.samples, type: THREE.HalfFloatType });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.setPixelRatio(ratio);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      if (c.ao) {
        this.gtao = new GTAOPass(this.scene, this.camera, w, h);
        this.gtao.updateGtaoMaterial({ radius: 0.8, distanceFallOff: 1, thickness: 1.2 });
        this.gtao.blendIntensity = 1;
        this.composer.addPass(this.gtao);
      }
      if (c.bloom) {
        // Halo lumineux sur les zones les plus claires (soleil sur le métal, lampadaires la nuit).
        this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), this.preset.bloom, 0.55, 0.88);
        this.composer.addPass(this.bloom);
      }
      this.composer.addPass(new OutputPass());
    }
    this.invalidate(true);
  }

  setPreset(name: LightPreset): void {
    const p = PRESETS[name];
    this.preset = p;
    this.sun.color.setHex(p.sun);
    this.sun.intensity = p.sunIntensity;
    this.sun.position.set(...p.sunPos);
    this.hemi.color.setHex(p.sky);
    this.hemi.groundColor.setHex(p.ground);
    this.hemi.intensity = p.hemi;
    this.rim.color.setHex(p.rim);
    this.rim.intensity = p.rimIntensity;
    this.waterTint.color.setHex(p.water);
    if (this.bloom) this.bloom.strength = p.bloom;
    this.renderer.toneMappingExposure = p.exposure;
    const old = this.scene.environment;
    this.scene.environment = buildEnvironment(this.renderer, p);
    old?.dispose();
    setCityLights(p.cityLights);
    this.invalidate(true);
  }

  /** Appelé à chaque image : ne dessine que si la vue ou la ville a changé. */
  render(): void {
    const moved = this.controls.update();
    if (!moved && !this.dirty) return;
    this.dirty = false;
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const aspect = w / h;
    const v = this.viewSize / 2;
    this.camera.left = -v * aspect;
    this.camera.right = v * aspect;
    this.camera.top = v;
    this.camera.bottom = -v;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloom?.setSize(w / 2, h / 2);
    this.invalidate();
  }
}
