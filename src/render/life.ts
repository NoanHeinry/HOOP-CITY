import * as THREE from 'three';
import type { Placement } from '../core/grid';
import type { BuildingId } from '../data/buildings';
import { createBoat, createCar, fanGeometry, TILE } from './models';

/** Nombre de supporters autour de chaque type de bâtiment sportif. */
const CROWD: Partial<Record<BuildingId, number>> = { playground: 6, gym: 8, arena: 18, bar: 3, training: 4, shooting: 4, academy: 5, recovery: 3, sneakers: 2, street: 2 };
const MAX_FANS = 400;
/** Les supporters portent surtout les couleurs de la franchise (voir setTeamColors). */
let FAN_COLORS = [0x141a21, 0x2ee66f, 0xf2eee6, 0x141a21, 0x2ee66f, 0x24324a];

interface Mover {
  object: THREE.Object3D;
  /** Position (0 à 1) le long du trajet, vitesse en tours par seconde. */
  t: number;
  speed: number;
  path: (t: number, out: THREE.Vector3) => void;
}

/**
 * La vie de la ville : foule qui saute autour des terrains, bateaux et voitures.
 * Rien de tout cela ne projette d'ombre : l'ombre du soleil n'a pas à être recalculée.
 */
export class CityLife {
  readonly root = new THREE.Group();
  private readonly fans: THREE.InstancedMesh;
  private fanData: { x: number; z: number; phase: number; speed: number; yaw: number }[] = [];
  private readonly movers: Mover[] = [];
  private readonly cars = new Map<string, Mover[]>();
  private readonly matrix = new THREE.Matrix4();
  private readonly quat = new THREE.Quaternion();
  private readonly tmp = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly one = new THREE.Vector3(1, 1, 1);

  /** Centre 3D d'une emprise (x, z, côté) : celui de la vue de la ville. */
  private readonly center: (x: number, z: number, size: number) => THREE.Vector3;

  constructor(scene: THREE.Scene, center: (x: number, z: number, size: number) => THREE.Vector3) {
    this.center = center;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    this.fans = new THREE.InstancedMesh(fanGeometry(), mat, MAX_FANS);
    this.fans.count = 0;
    this.fans.frustumCulled = false;
    this.root.add(this.fans);
    scene.add(this.root);
  }

  /** Habille la foule aux couleurs de la franchise. */
  setTeamColors(primary: string, secondary: string): void {
    const a = new THREE.Color(primary).getHex();
    const b = new THREE.Color(secondary).getHex();
    FAN_COLORS = [a, b, 0xf2eee6, a, b, a, 0x24324a];
    const color = new THREE.Color();
    this.fanData.forEach((_, i) => this.fans.setColorAt(i, color.setHex(FAN_COLORS[i % FAN_COLORS.length])));
    if (this.fans.instanceColor) this.fans.instanceColor.needsUpdate = true;
  }

  /** Recalcule la foule d'après les bâtiments posés. */
  setPlacements(placements: readonly Placement[]): void {
    this.fanData = [];
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const p of placements) {
      const n = CROWD[p.buildingId];
      if (!n) continue;
      const c = this.center(p.x, p.z, p.size);
      const half = (p.size * TILE) / 2;
      // Les supporters se placent tout autour, juste au bord de l'emprise.
      for (let i = 0; i < n && this.fanData.length < MAX_FANS; i++) {
        const side = i % 4;
        const along = (rnd() - 0.5) * 2 * (half - 0.3);
        const out = half + 0.05 + rnd() * 0.25;
        const x = side === 0 ? along : side === 1 ? out : side === 2 ? -along : -out;
        const z = side === 0 ? out : side === 1 ? along : side === 2 ? -out : -along;
        this.fanData.push({ x: c.x + x, z: c.z + z, phase: rnd() * 6.28, speed: 5 + rnd() * 4, yaw: Math.atan2(-x, -z) });
      }
    }
    this.fans.count = this.fanData.length;
    const color = new THREE.Color();
    this.fanData.forEach((_, i) => this.fans.setColorAt(i, color.setHex(FAN_COLORS[i % FAN_COLORS.length])));
    if (this.fans.instanceColor) this.fans.instanceColor.needsUpdate = true;
    this.update(0);
  }

  /** Bateaux qui font le tour d'un quartier (passent sous les ponts). */
  addBoatLoop(cx: number, cz: number, half: number): void {
    const colors = [0xf2eee6, 0xd9662b];
    colors.forEach((color, i) => {
      const object = createBoat(color);
      object.scale.setScalar(0.9);
      this.root.add(object);
      const path = (t: number, out: THREE.Vector3) => {
        // Carré aux coins arrondis autour du quartier.
        const a = t * Math.PI * 2;
        const k = 4;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const r = half / Math.pow(Math.pow(Math.abs(c), k) + Math.pow(Math.abs(s), k), 1 / k);
        out.set(cx + r * c, -1.25, cz + r * s);
      };
      this.movers.push({ object, t: i * 0.5, speed: 1 / 70, path });
    });
  }

  /** Voitures qui traversent un pont dans les deux sens (de `a` à `b`, en unités 3D). */
  setBridgeTraffic(key: string, a: THREE.Vector3, b: THREE.Vector3, on: boolean): void {
    const existing = this.cars.get(key);
    if (!on) {
      existing?.forEach((m) => this.root.remove(m.object));
      this.cars.delete(key);
      return;
    }
    if (existing) return;
    const dir = b.clone().sub(a);
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.35);
    const list: Mover[] = [];
    [0x2ee66f, 0xf2eee6, 0x21d2c9].forEach((color, i) => {
      const object = createCar(color);
      this.root.add(object);
      const back = i === 1;
      const path = (t: number, out: THREE.Vector3) => {
        const u = back ? 1 - t : t;
        out.copy(a).addScaledVector(dir, u).add(back ? side.clone().negate() : side);
        out.y = 0;
        // Les voitures apparaissent et disparaissent en douceur aux bouts du pont.
        object.scale.setScalar(Math.max(0.001, Math.min(1, Math.min(t, 1 - t) * 8)));
      };
      list.push({ object, t: i / 3, speed: 1 / 6, path });
    });
    this.cars.set(key, list);
  }

  update(dt: number, now = performance.now()): void {
    const time = now / 1000;
    for (let i = 0; i < this.fanData.length; i++) {
      const f = this.fanData[i];
      const hop = Math.max(0, Math.sin(time * f.speed + f.phase)) * 0.12;
      this.quat.setFromAxisAngle(this.up, f.yaw);
      this.matrix.compose(this.tmp.set(f.x, hop, f.z), this.quat, this.one);
      this.fans.setMatrixAt(i, this.matrix);
    }
    this.fans.instanceMatrix.needsUpdate = true;
    const all = [...this.movers, ...[...this.cars.values()].flat()];
    for (const m of all) {
      m.t = (m.t + dt * m.speed) % 1;
      // Le cap suit le trajet : on regarde où sera l'objet un instant plus tard.
      m.path(Math.min(m.t + 0.002, 0.999), this.tmp);
      m.path(m.t, m.object.position);
      m.object.rotation.y = Math.atan2(-(this.tmp.z - m.object.position.z), this.tmp.x - m.object.position.x);
    }
  }
}
