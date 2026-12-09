import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { BuildingId } from '../data/buildings';
import { TILE } from './models';

/**
 * Évolutions visibles des bâtiments : chaque étoile ajoute des éléments par-dessus le modèle de base.
 * ★1 fanions aux couleurs de l'équipe, ★2 panneau sur le toit (gradins pour un terrain), ★3 bandeau lumineux et projecteurs,
 * ★4 Monument : socle doré et trophée géant.
 * Tout est rangé dans un sous-groupe « evo » qu'on remplace quand les étoiles changent.
 */

const team = { color: new THREE.Color(0x12b886), accent: new THREE.Color(0xffffff) };

const M = {
  team: new THREE.MeshPhysicalMaterial({ color: team.color, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide }),
  accent: new THREE.MeshStandardMaterial({ color: team.accent, roughness: 0.5, side: THREE.DoubleSide }),
  pole: new THREE.MeshStandardMaterial({ color: 0xd7dde2, metalness: 0.9, roughness: 0.25 }),
  deck: new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.6 }),
  led: new THREE.MeshStandardMaterial({ color: team.color, emissive: team.color, emissiveIntensity: 1.6 }),
  gold: new THREE.MeshPhysicalMaterial({ color: 0xe8b64a, metalness: 1, roughness: 0.22, clearcoat: 1, emissive: 0x6b4a10, emissiveIntensity: 0.25 }),
};

/** Change les couleurs de l'équipe sur toutes les évolutions (pour la personnalisation de la franchise). */
export function setEvolutionColors(primary: string | number, secondary: string | number = 0xffffff): void {
  M.team.color.set(primary);
  M.led.color.set(primary);
  M.led.emissive.set(primary);
  M.accent.color.set(secondary);
}

const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, r = 0.03) => {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const cyl = (r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 10) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  return m;
};

/** Fanion sur un mât, aux couleurs de l'équipe. */
function flag(x: number, z: number, h: number, flip = false): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.03, h, M.pole, x, 0, z, 6));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), M.team);
  cloth.position.set(x + (flip ? -0.22 : 0.22), h - 0.17, z);
  g.add(cloth);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.05), M.accent);
  stripe.position.set(x + (flip ? -0.22 : 0.22), h - 0.17, z + 0.002);
  g.add(stripe);
  return g;
}

/** Trophée doré (★4). */
function trophy(s: number): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.22 * s, 0.12 * s, M.gold, 0, 0, 0, 16));
  g.add(cyl(0.06 * s, 0.3 * s, M.gold, 0, 0.12 * s, 0, 10));
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.1 * s, 0.38 * s, 20, 1, true), M.gold);
  cup.position.y = 0.61 * s;
  g.add(cup);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 20, 14), M.team);
  ball.position.y = 0.86 * s;
  g.add(ball);
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1 * s, 0.025 * s, 6, 14, Math.PI), M.gold);
    handle.position.set(side * 0.3 * s, 0.62 * s, 0);
    handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(handle);
  }
  return g;
}

/** Hauteur du toit (sans les évolutions) : là où poser l'étage et le trophée. */
function roofHeight(base: THREE.Object3D): number {
  const b = new THREE.Box3();
  for (const c of base.children) if (c.name !== 'evo') b.expandByObject(c);
  return b.isEmpty() ? 1 : b.max.y - base.position.y;
}

/** Bâtiments plats (terrain) : pas d'étage, mais des tribunes. */
const FLAT: BuildingId[] = ['playground'];

/**
 * Ajoute (ou remplace) les évolutions d'un bâtiment posé.
 * `group` est le modèle du bâtiment, centré sur son emprise ; `size` en cases.
 */
export function decorate(group: THREE.Object3D, id: BuildingId, stars: number, size: number): void {
  const old = group.getObjectByName('evo');
  if (old) group.remove(old);
  if (stars <= 0 || id === 'tree') return;
  const evo = new THREE.Group();
  evo.name = 'evo';
  const half = (size * TILE) / 2 - 0.12;
  const top = roofHeight(group);
  const flat = FLAT.includes(id);

  // ★1 : deux fanions aux coins avant, et un liseré aux couleurs de l'équipe au sol.
  // Un fanion pour les petits bâtiments, deux pour les grands (sinon la ville devient une forêt de mâts).
  evo.add(flag(-half + 0.05, half - 0.05, 1.3 + size * 0.2));
  if (size > 1) evo.add(flag(half - 0.05, half - 0.05, 1.3 + size * 0.2, true));
  evo.add(box(size * TILE - 0.2, 0.03, 0.08, M.team, 0, 0.1, half - 0.02, 0.01));

  // ★2 : panneau sur le toit (ou des gradins pour un terrain).
  if (stars >= 2) {
    if (flat) {
      // Trois gradins le long du fond, le plus haut derrière.
      for (let k = 0; k < 3; k++) evo.add(box(size * TILE - 0.8, 0.18 * (3 - k), 0.26, k % 2 ? M.team : M.deck, 0, 0.1, -half - 0.12 + k * 0.26, 0.02));
    } else {
      // Panneau publicitaire sur le toit, aux couleurs de l'équipe.
      const w = Math.min(size * TILE * 0.6, 2.4);
      const h = 0.34 + size * 0.06;
      for (const sx of [-1, 1]) evo.add(cyl(0.025, 0.3, M.pole, sx * w * 0.35, top - 0.02, -0.25, 6));
      evo.add(box(w, h, 0.06, M.team, 0, top + 0.26, -0.25, 0.02));
      evo.add(box(w * 0.8, 0.05, 0.065, M.accent, 0, top + 0.26 + h * 0.42, -0.25, 0.01));
      evo.add(box(w * 0.4, 0.05, 0.065, M.accent, -w * 0.2, top + 0.26 + h * 0.2, -0.25, 0.01));
    }
  }

  // ★3 : bandeau lumineux autour de l'emprise et deux projecteurs.
  if (stars >= 3) {
    const L = size * TILE - 0.1;
    for (const [w, d, x, z] of [[L, 0.06, 0, half + 0.02], [L, 0.06, 0, -half - 0.02], [0.06, L, half + 0.02, 0], [0.06, L, -half - 0.02, 0]] as const) {
      evo.add(box(w, 0.04, d, M.led, x, 0.13, z, 0.01));
    }
    for (const sx of size > 1 ? [-1, 1] : []) {
      const h = 2.0 + size * 0.3;
      evo.add(cyl(0.045, h, M.pole, sx * (half - 0.1), 0, -half + 0.1, 8));
      const head = box(0.42, 0.22, 0.12, M.pole, sx * (half - 0.1), h, -half + 0.1, 0.03);
      head.rotation.y = sx * 0.6;
      evo.add(head);
      evo.add(box(0.36, 0.14, 0.02, M.led, sx * (half - 0.1) - sx * 0.02, h + 0.04, -half + 0.17, 0.01));
    }
  }

  // ★4 : Monument : socle doré et trophée géant au sommet.
  if (stars >= 4) {
    const L = size * TILE + 0.1;
    evo.add(box(L, 0.06, L, M.gold, 0, -0.02, 0, 0.02));
    const t = trophy(0.8 + size * 0.25);
    // Sur le toit, devant le panneau (ou dans un coin pour un terrain).
    t.position.set(0, top - 0.02, 0.35);
    if (flat) t.position.set(half - 0.45, 0.1, -half + 0.45);
    evo.add(t);
  }
  group.add(evo);
}
