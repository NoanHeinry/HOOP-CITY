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
  private readonly ghostOk = new THREE.MeshStandardMaterial({ color: 0x9be36b, transparent: true, opacity: 0.55, emissive: 0x2f6b10, emissiveIntensity: 0.4 });
  private readonly ghostBad = new THREE.MeshStandardMaterial({ color: 0xff6b5b, transparent: true, opacity: 0.5, emissive: 0x6b1010, emissiveIntensity: 0.4 });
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
      if (this.ghost) this.root.remove(this.ghost);
      this.ghost = null;
      this.ghostId = id;
      if (id) {
        this.ghost = createBuilding(id);
        this.root.add(this.ghost);
      }
    }
    if (!this.ghost) return;
    this.ghost.visible = true;
    this.ghost.position.copy(this.center(x, z, size)).setY(0.03);
    this.ghost.rotation.y = (rotation * Math.PI) / 2;
    const mat = ok ? this.ghostOk : this.ghostBad;
    this.ghost.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.material = mat;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
  }

  hideGhost(): void {
    this.onChange(false);
    if (this.ghost) this.ghost.visible = false;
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
