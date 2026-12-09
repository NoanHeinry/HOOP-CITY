import * as THREE from 'three';
import type { Placement } from '../core/grid';
import { DISTRICTS, type BuildingId, type DistrictId } from '../data/buildings';
import { CityLife } from './life';
import { createBridge, createBuilding, createIsland, setTeamLook, TILE, type TeamLook } from './models';
import { decorate } from './evolution';
import { starsOf } from '../core/adjacency';

/** Voile rayé posé sur un quartier encore fermé. */
function lockedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(12,16,20,0.62)';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,0.10)';
  g.lineWidth = 14;
  for (let i = -256; i < 512; i += 40) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 256, 256);
    g.stroke();
  }
  g.setLineDash([18, 12]);
  g.strokeStyle = 'rgba(46,230,111,0.9)';
  g.lineWidth = 6;
  g.strokeRect(5, 5, 246, 246);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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
  /** Voiles des quartiers fermés, ponts (bouts en unités 3D) et vie de la ville. */
  private readonly veils = new Map<DistrictId, THREE.Mesh>();
  private readonly bridges: { to: DistrictId; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  private readonly life: CityLife;
  private readonly boostMarks: THREE.Mesh[] = [];
  private readonly boostMat: THREE.MeshBasicMaterial;
  private lastUpdate = performance.now();
  /** Animations activées (réglage) : la foule et les bateaux bougent. */
  animate = true;

  constructor(scene: THREE.Scene, width: number, depth: number) {
    this.width = width;
    this.depth = depth;
    // Un îlot par quartier ; seul le centre-ville a de vraies lumières (les autres : ampoules qui brillent).
    const veilMat = new THREE.MeshBasicMaterial({ map: lockedTexture(), transparent: true, depthWrite: false });
    const centre = DISTRICTS[0];
    for (const d of DISTRICTS) {
      const island = createIsland(d.size, d.size, d.id === 'centre');
      island.position.copy(this.center(d.x, d.z, d.size));
      this.root.add(island);
      if (d.id !== 'centre') {
        const veil = new THREE.Mesh(new THREE.PlaneGeometry(d.size * TILE, d.size * TILE), veilMat);
        veil.rotation.x = -Math.PI / 2;
        veil.position.copy(this.center(d.x, d.z, d.size)).setY(0.03);
        veil.renderOrder = 1;
        this.root.add(veil);
        this.veils.set(d.id, veil);
        // Pont depuis le centre-ville, au milieu du côté commun.
        const alongX = d.x >= centre.x + centre.size;
        const gap = alongX ? d.x - (centre.x + centre.size) : d.z - (centre.z + centre.size);
        const mid = Math.floor(centre.size / 2) - 1;
        const from = alongX ? this.center(centre.x + centre.size - 1, centre.z + mid, 2) : this.center(centre.x + mid, centre.z + centre.size - 1, 2);
        const bx = alongX ? (from.x + TILE / 2 + (gap * TILE) / 2) : from.x;
        const bz = alongX ? from.z : from.z + TILE / 2 + (gap * TILE) / 2;
        const bridge = createBridge(gap * TILE + 1.2, 2.4);
        bridge.position.set(bx, 0, bz);
        if (!alongX) bridge.rotation.y = Math.PI / 2;
        this.root.add(bridge);
        const half = (gap * TILE) / 2 + 1.5;
        const a = new THREE.Vector3(bx - (alongX ? half : 0), 0, bz - (alongX ? 0 : half));
        const b = new THREE.Vector3(bx + (alongX ? half : 0), 0, bz + (alongX ? 0 : half));
        this.bridges.push({ to: d.id, a, b });
      }
    }
    this.life = new CityLife(scene, (x, z, size) => this.center(x, z, size));
    const cc = this.center(centre.x, centre.z, centre.size);
    this.life.addBoatLoop(cc.x, cc.z, (centre.size * TILE) / 2 + 2);
    this.boostMat = new THREE.MeshBasicMaterial({ color: 0x35ff7a, transparent: true, opacity: 0.55, depthWrite: false });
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
  center(x: number, z: number, size: number): THREE.Vector3 {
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

  /** Centre 3D d'un quartier (pour y poser une étiquette ou y amener la caméra). */
  districtCenter(id: DistrictId): THREE.Vector3 {
    const d = DISTRICTS.find((x) => x.id === id)!;
    return this.center(d.x, d.z, d.size);
  }

  /** Centre et demi-côté de toute la carte, en unités 3D. */
  mapBounds(): { x: number; z: number; half: number } {
    return { x: 0, z: 0, half: (Math.max(this.width, this.depth) * TILE) / 2 };
  }

  /** Affiche les quartiers ouverts (sans voile) et la circulation sur leurs ponts. */
  setDistricts(open: readonly DistrictId[]): void {
    this.veils.forEach((veil, id) => (veil.visible = !open.includes(id)));
    for (const b of this.bridges) this.life.setBridgeTraffic(b.to, b.a, b.b, open.includes(b.to));
    this.onChange(false);
  }

  /** Couleurs et logo de la franchise sur les bâtiments et dans la foule. */
  setTeamLook(look: TeamLook, done?: () => void): void {
    setTeamLook(look, () => {
      this.onChange(false);
      done?.();
    });
    this.life.setTeamColors(look.primary, look.secondary);
    this.onChange(false);
  }

  /** Met à jour la foule d'après les bâtiments posés. */
  setPlacements(placements: readonly Placement[]): void {
    this.life.setPlacements(placements);
    this.onChange(false);
  }

  /** Surligne en vert les voisins qui donnent ou reçoivent un bonus pendant le placement. */
  showBoosts(list: readonly { x: number; z: number; size: number }[]): void {
    while (this.boostMarks.length < list.length) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.boostMat);
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 1;
      this.root.add(m);
      this.boostMarks.push(m);
    }
    this.boostMarks.forEach((m, i) => {
      const f = list[i];
      m.visible = !!f;
      if (f) {
        m.position.copy(this.center(f.x, f.z, f.size)).setY(0.05);
        m.scale.set(f.size * TILE + 0.3, f.size * TILE + 0.3, 1);
      }
    });
    this.onChange(false);
  }

  add(p: Placement, animate = true): void {
    this.onChange(true);
    const obj = createBuilding(p.buildingId);
    obj.position.copy(this.center(p.x, p.z, p.size));
    obj.rotation.y = (p.rotation * Math.PI) / 2;
    decorate(obj, p.buildingId, starsOf(p.level), p.size);
    this.root.add(obj);
    this.objects.set(p.id, obj);
    if (animate) {
      obj.scale.setScalar(0.001);
      this.anims.push({ object: obj, from: 0.001, to: 1, start: performance.now(), duration: 450 });
    }
  }

  /** Met à jour les évolutions visibles (fanions, étage, lumières, trophée) d'après les étoiles. */
  setStars(p: Placement): void {
    const obj = this.objects.get(p.id);
    if (!obj) return;
    this.onChange(true);
    decorate(obj, p.buildingId, starsOf(p.level), p.size);
    this.anims.push({ object: obj, from: 0.6, to: 1, start: performance.now(), duration: 650 });
  }

  /** Petit rebond quand un bâtiment gagne un niveau. */
  pulse(p: Placement): void {
    const obj = this.objects.get(p.id);
    if (!obj) return;
    this.onChange(true);
    this.anims.push({ object: obj, from: 0.82, to: 1, start: performance.now(), duration: 380 });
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
    const dt = Math.min((now - this.lastUpdate) / 1000, 0.1);
    this.lastUpdate = now;
    if (this.animate) {
      this.life.update(dt, now);
      this.boostMat.opacity = 0.35 + 0.25 * Math.sin(now / 200);
    }
    this.life.root.visible = this.animate;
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
