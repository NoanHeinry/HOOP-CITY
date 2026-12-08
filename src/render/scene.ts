import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { backdrop } from './textures';

export type LightPreset = 'day' | 'sunset';

const PRESETS: Record<LightPreset, { sun: number; sunIntensity: number; sunPos: [number, number, number]; sky: number; ground: number; hemi: number; exposure: number }> = {
  day: { sun: 0xffe1b3, sunIntensity: 3.4, sunPos: [-16, 26, -6], sky: 0xfff1d8, ground: 0x3e3a52, hemi: 1.1, exposure: 1.0 },
  sunset: { sun: 0xff9550, sunIntensity: 3.0, sunPos: [-26, 9, 4], sky: 0xffb48a, ground: 0x2b2445, hemi: 0.75, exposure: 1.05 },
};

/** Effet de vignettage : bords de l'image assombris, comme sur la référence. */
const VignetteShader = {
  uniforms: { tDiffuse: { value: null }, strength: { value: 0.8 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader:
    'uniform sampler2D tDiffuse; uniform float strength; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float d = distance(vUv, vec2(0.5)); c.rgb *= mix(1.0, smoothstep(0.95, 0.25, d), strength); gl_FragColor = c; }',
};

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly gtao: GTAOPass;
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly viewSize = 30;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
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
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -32;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 32;
    this.sun.shadow.camera.far = 120;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 6;
    this.sun.shadow.blurSamples = 16;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
    this.scene.add(this.hemi);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;

    // Fond « studio » : un grand sol en dégradé qui reçoit l'ombre de la ville.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ map: backdrop(), roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -4;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.scene.background = new THREE.Color(0x2c2d27);

    const w = container.clientWidth;
    const h = container.clientHeight;
    const target = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.gtao = new GTAOPass(this.scene, this.camera, w, h);
    this.gtao.updateGtaoMaterial({ radius: 0.6, distanceFallOff: 1, thickness: 1 });
    this.gtao.blendIntensity = 0.8;
    this.composer.addPass(this.gtao);
    this.composer.addPass(new ShaderPass(VignetteShader));
    this.composer.addPass(new OutputPass());

    this.setPreset('day');
    window.addEventListener('resize', () => this.resize(container));
  }

  setPreset(name: LightPreset): void {
    const p = PRESETS[name];
    this.sun.color.setHex(p.sun);
    this.sun.intensity = p.sunIntensity;
    this.sun.position.set(...p.sunPos);
    this.hemi.color.setHex(p.sky);
    this.hemi.groundColor.setHex(p.ground);
    this.hemi.intensity = p.hemi;
    this.renderer.toneMappingExposure = p.exposure;
  }

  render(): void {
    this.controls.update();
    this.composer.render();
  }

  private resize(container: HTMLElement): void {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const aspect = w / h;
    const v = this.viewSize / 2;
    this.camera.left = -v * aspect;
    this.camera.right = v * aspect;
    this.camera.top = v;
    this.camera.bottom = -v;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }
}
