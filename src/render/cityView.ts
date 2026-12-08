import * as THREE from 'three';
import type { Placement } from '../core/grid';
import type { BuildingId } from '../data/buildings';
import { createBuilding, createIsland, TILE } from './models';

interface Anim {
  object: THREE.Object3D;
  from: number;
  to: number;
  start: number;
  duration: number;
  done?: () => void;
}

const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const easeIn = (t: number) => t * t;

/** Affiche la grille : un objet 3D par bâtiment placé, plus l'aperçu sous la souris. */
export class CityView {
  private readonly root = new THREE.Group();
  private readonly objects = new Map<number, THREE.Object3D>();
  private readonly anims: Anim[] = [];
  private readonly highlight: THREE.Mesh;
  private ghost: THREE.Object3D | null = null;
  private ghostId: BuildingId | null = null;
  /** Hologramme de placement : couleur vive non éclairée, bords lumineux, balayage qui monte et pulsation. */
  private readonly holo = {
    color: { value: new THREE.Color(0x35ff7a) },
    time: { value: 0 },
  };
  private readonly ghostMat = new THREE.ShaderMaterial({
    uniforms: this.holo,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vW;
      void main() { vN = normalize(normalMatrix * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 color; uniform float time; varying vec3 vN; varying vec3 vW;
      void main() {
        float rim = 1.0 - abs(vN.z);
        float scan = smoothstep(0.85, 1.0, fract(vW.y * 1.6 - time * 0.9));
        float pulse = 0.5 + 0.5 * sin(time * 4.0);
        float light = 0.55 + 0.45 * max(vN.y, 0.0);
        vec3 c = color * (0.75 + 0.5 * light) + vec3(1.0) * scan * 0.35;
        gl_FragColor = vec4(c, 0.5 + 0.25 * rim + 0.25 * scan + 0.08 * pulse);
      }`,
  });
  private readonly edgeMat = new THREE.LineBasicMaterial({ color: 0xeafff0, transparent: true, opacity: 0.9, depthWrite: false });
  private readonly footprint: THREE.Mesh;
  private readonly footMat: THREE.MeshBasicMaterial;
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly raycaster = new THREE.Raycaster();

  /** Prévient le moteur qu'il faut redessiner (et recalculer les ombres si `shadows`). */
  onChange: (shadows: boolean) => void = () => {};
  private readonly width: number;
  private readonly depth: number;

  constructor(scene: THREE.Scene, width: number, depth: number) {
    this.width = width;
    this.depth = depth;
    this.root.add(createIsland(width, depth));
    this.highlight = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    this.highlight.rotation.x = -Math.PI / 2;
    this.highlight.position.y = 0.02;
    this.highlight.visible = false;
    this.root.add(this.highlight);
    // Emprise au sol sous l'hologramme : dalle colorée cerclée d'un liseré lumineux.
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 58, 58);
    this.footMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x35ff7a, transparent: true, depthWrite: false });
    this.footprint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.footMat);
    this.footprint.rotation.x = -Math.PI / 2;
    this.footprint.visible = false;
    this.footprint.renderOrder = 1;
    this.root.add(this.footprint);
    scene.add(this.root);
  }

  /** Centre 3D de l'emprise d'un bâtiment de côté `size` posé à la case (x, z). */
  private center(x: number, z: number, size: number): THREE.Vector3 {
    return new THREE.Vector3((-this.width / 2 + x + size / 2) * TILE, 0, (-this.depth / 2 + z + size / 2) * TILE);
  }

  /** Case de la grille sous le pointeur (coordonnées écran normalisées), ou null hors de la ville. */
  pick(ndc: THREE.Vector2, camera: THREE.Camera, size: number): { x: number; z: number; cellX: number; cellZ: number } | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;
    const fx = hit.x / TILE + this.width / 2;
    const fz = hit.z / TILE + this.depth / 2;
    if (fx < 0 || fz < 0 || fx >= this.width || fz >= this.depth) return null;
    const x = Math.min(Math.max(Math.round(fx - size / 2), 0), this.width - size);
    const z = Math.min(Math.max(Math.round(fz - size / 2), 0), this.depth - size);
    return { x, z, cellX: Math.floor(fx), cellZ: Math.floor(fz) };
  }

  add(p: Placement, animate = true): void {
    this.onChange(true);
    const obj = createBuilding(p.buildingId);
    obj.position.copy(this.center(p.x, p.z, p.size));
    obj.rotation.y = (p.rotation * Math.PI) / 2;
    this.root.add(obj);
    this.objects.set(p.id, obj);
    if (animate) {
      obj.scale.setScalar(0.001);
      this.anims.push({ object: obj, from: 0.001, to: 1, start: performance.now(), duration: 450 });
    }
  }

  remove(p: Placement): void {
    this.onChange(true);
    const obj = this.objects.get(p.id);
    if (!obj) return;
    this.objects.delete(p.id);
    this.anims.push({ object: obj, from: 1, to: 0.001, start: performance.now(), duration: 220, done: () => this.root.remove(obj) });
  }

  /** Retire tous les bâtiments (nouvelle partie, import). */
  clear(): void {
    this.onChange(true);
    for (const obj of this.objects.values()) this.root.remove(obj);
    this.objects.clear();
  }

  /** Aperçu du bâtiment à poser : vert si la place est libre, rouge sinon. */
  showGhost(id: BuildingId | null, x = 0, z = 0, size = 1, rotation = 0, ok = true): void {
    this.onChange(false);
    if (id !== this.ghostId) {
      if (this.ghost) {
        this.root.remove(this.ghost);
        this.ghost.traverse((o) => o instanceof THREE.LineSegments && o.geometry.dispose());
      }
      this.ghost = null;
      this.ghostId = id;
      if (id) {
        this.ghost = createBuilding(id);
        this.ghost.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.material = this.ghostMat;
            o.castShadow = false;
            o.receiveShadow = false;
            o.renderOrder = 2;
            const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 35), this.edgeMat);
            e.renderOrder = 3;
            o.add(e);
          }
        });
        this.root.add(this.ghost);
      }
    }
    if (!this.ghost) {
      this.footprint.visible = false;
      return;
    }
    this.ghost.visible = true;
    this.ghost.position.copy(this.center(x, z, size)).setY(0.12);
    this.ghost.rotation.y = (rotation * Math.PI) / 2;
    const color = ok ? 0x35ff7a : 0xff3b3b;
    this.holo.color.value.setHex(color);
    this.footMat.color.setHex(color);
    this.edgeMat.color.setHex(ok ? 0xeafff0 : 0xffe0e0);
    this.footprint.visible = true;
    this.footprint.position.copy(this.center(x, z, size)).setY(0.04);
    this.footprint.scale.set(size * TILE, size * TILE, 1);
  }

  hideGhost(): void {
    this.onChange(false);
    if (this.ghost) this.ghost.visible = false;
    this.footprint.visible = false;
  }

  /** Surligne une emprise au sol (rouge pour la démolition, blanc sinon). */
  showHighlight(x: number, z: number, size: number, danger: boolean): void {
    this.onChange(false);
    this.highlight.visible = true;
    this.highlight.position.copy(this.center(x, z, size)).setY(0.02);
    this.highlight.scale.set(size * TILE, size * TILE, 1);
    (this.highlight.material as THREE.MeshBasicMaterial).color.setHex(danger ? 0xff4b3b : 0xffffff);
  }

  hideHighlight(): void {
    this.onChange(false);
    this.highlight.visible = false;
  }

  update(now: number): void {
    if (this.anims.length) this.onChange(true);
    // L'hologramme est animé : on redessine tant qu'il est affiché (seulement pendant un placement).
    if (this.ghost?.visible) {
      this.holo.time.value = now / 1000;
      this.onChange(false);
    }
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      const t = Math.min((now - a.start) / a.duration, 1);
      const k = a.to > a.from ? easeOutBack(t) : easeIn(t);
      a.object.scale.setScalar(a.from + (a.to - a.from) * k);
      if (t >= 1) {
        a.done?.();
        this.anims.splice(i, 1);
      }
    }
  }
}
