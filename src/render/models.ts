import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { BuildingId } from '../data/buildings';
import * as tex from './textures';

/** Taille d'une case de la grille, en unités 3D. */
export const TILE = 2;

const std = (params: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...params });
/** Matériau « physique » : vernis (clearcoat) pour des reflets nets sur le bois, la peinture, le verre. */
const phys = (params: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ roughness: 0.5, ...params });

const logoCanvas = document.createElement('canvas');
logoCanvas.width = 256;
logoCanvas.height = 282;
const logoTexture = new THREE.CanvasTexture(logoCanvas);
logoTexture.colorSpace = THREE.SRGBColorSpace;
logoTexture.anisotropy = 4;

const M = {
  wood: phys({ map: tex.woodPlanks(), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
  woodDark: phys({ map: tex.woodPlanks([1, 1], -12), roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
  stone: std({ map: tex.stone(), roughness: 0.9 }),
  paving: std({ map: tex.pavement([2, 2]), roughness: 0.7 }),
  brick: std({ map: tex.brick([2, 1]), roughness: 0.85 }),
  roof: std({ map: tex.metalRoof([3, 1]), metalness: 0.85, roughness: 0.34 }),
  /** Toit métallique teinté de la couleur principale (gymnase, dôme de l'arena). */
  teamRoof: std({ map: tex.metalRoof([3, 1]), metalness: 0.6, roughness: 0.4, color: 0x5a6068 }),
  metal: std({ color: 0xa7b0b6, metalness: 0.95, roughness: 0.22 }),
  white: phys({ color: 0xf2eee6, roughness: 0.35, clearcoat: 0.5 }),
  plaster: std({ color: 0xe7d6b8, roughness: 0.85 }),
  // Couleurs de la franchise : principale (toits, façades) et secondaire (enseignes, bandeaux).
  teamA: phys({ color: 0x141a21, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  teamB: phys({ color: 0x2ee66f, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  rim: phys({ color: 0xd9662b, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  tire: std({ color: 0x1d2228, roughness: 0.8 }),
  /** Logo de la franchise (panneaux sur les salles) : texture redessinée quand l'identité change. */
  logo: std({ map: logoTexture, transparent: true, alphaTest: 0.05, roughness: 0.5, side: THREE.DoubleSide }),
  glass: phys({ color: 0x9fc6d8, metalness: 0.1, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.65, emissive: 0xffb469, emissiveIntensity: 0.05, envMapIntensity: 2 }),
  awning: std({ map: tex.stripes('#2ee66f', '#f3ead8'), roughness: 0.8, side: THREE.DoubleSide }),
  ball: phys({ map: tex.basketball(), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
  net: new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 }),
  leaves: std({ color: 0x6f8f3a, roughness: 0.9, flatShading: true }),
  leaves2: std({ color: 0x8aa548, roughness: 0.9, flatShading: true }),
  trunk: std({ color: 0x6b4325, roughness: 0.9 }),
  grass: std({ color: 0x7d9446, roughness: 1 }),
  court: phys({ map: tex.courtAsphalt(), roughness: 0.6, clearcoat: 0.45, clearcoatRoughness: 0.35 }),
  concrete: std({ color: 0xb8b0a4, roughness: 0.8 }),
  screen: std({ color: 0xffb36b, emissive: 0xff8a3d, emissiveIntensity: 1.2 }),
  lampGlass: std({ color: 0xfff1d0, emissive: 0xffc27a, emissiveIntensity: 0.3 }),
};

const lamps: THREE.PointLight[] = [];

export interface TeamLook {
  primary: string;
  secondary: string;
  /** Logo sans le sigle (SVG) ; le sigle est écrit à part pour garder la police du jeu. */
  logoSvg: string;
  abbr: string;
  accent: string;
  showAbbr: boolean;
}

/**
 * Habille la ville aux couleurs de la franchise : les matériaux sont partagés,
 * donc tous les bâtiments changent d'un coup, sans rien reconstruire.
 * `done` est appelé quand le logo (image chargée en asynchrone) est redessiné.
 */
export function setTeamLook(look: TeamLook, done?: () => void): void {
  M.teamA.color.set(look.primary);
  M.teamB.color.set(look.secondary);
  // Le métal garde ses reflets : on éclaircit la teinte pour qu'elle ne vire pas au noir.
  M.teamRoof.color.set(look.primary).lerp(new THREE.Color(0xffffff), 0.35);
  M.awning.map = tex.stripes(look.secondary, '#f3ead8');
  M.awning.needsUpdate = true;
  const img = new Image();
  img.onload = () => {
    const ctx = logoCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 282);
    ctx.drawImage(img, 0, 0, 256, 282);
    if (look.showAbbr) {
      ctx.fillStyle = look.accent;
      ctx.textAlign = 'center';
      ctx.font = `800 ${look.abbr.length > 3 ? 38 : 48}px 'Barlow Condensed', 'Arial Narrow', sans-serif`;
      ctx.fillText(look.abbr, 128, 238);
    }
    logoTexture.needsUpdate = true;
    done?.();
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(look.logoSvg)}`;
}

/** Panneau du logo (face vers +Z), centré en (x, y, z), de hauteur h. */
function logoSign(h: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h / 1.1, h), M.logo);
  m.position.set(x, y, z);
  return m;
}

/** Règle les éclairages artificiels : 0 = éteints (jour), 1 = allumés à fond (nuit). */
export function setCityLights(level: number): void {
  // Lampes éteintes = lumières retirées du calcul : le jour, elles ne coûtent rien.
  for (const l of lamps) {
    l.intensity = 18 * level;
    l.visible = level > 0;
  }
  M.lampGlass.emissiveIntensity = 0.3 + 4 * level;
  M.glass.emissiveIntensity = 0.05 + 1.6 * level;
  M.screen.emissiveIntensity = 1.2 + 1.5 * level;
}

function lamp(x: number, z: number, withLight = true): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.6, z);
  g.lookAt(0, 0.6, 0);
  g.rotateY(-Math.PI / 2);
  g.add(cyl(0.05, 0.07, 1.6, M.metal, 0, 0, 0, 8));
  g.add(box(0.35, 0.05, 0.08, M.metal, 0.12, 1.55, 0));
  const bulb = mesh(new THREE.SphereGeometry(0.11, 16, 10), M.lampGlass, 0.27, 1.5, 0);
  bulb.castShadow = false;
  g.add(bulb);
  // Les vraies lumières coûtent cher : seul le centre-ville en a, les autres quartiers ont des ampoules qui brillent.
  if (withLight) {
    const light = new THREE.PointLight(0xffb86b, 0, 9, 1.6);
    light.position.set(0.27, 1.35, 0);
    lamps.push(light);
    g.add(light);
  }
  return g;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Boîte aux arêtes arrondies, posée par sa base (y = bas de la boîte). */
function box(w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, r = 0.04): THREE.Mesh {
  return mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), mat, x, y + h / 2, z);
}

function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 12): THREE.Mesh {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y + h / 2, z);
}

function hoop(x: number, facing: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.07, 2.1, M.metal, x, 0, 0, 10));
  g.add(box(0.5, 0.06, 0.08, M.metal, x + facing * 0.22, 1.95, 0));
  g.add(box(0.05, 0.6, 0.9, M.white, x + facing * 0.45, 1.75, 0, 0.02));
  const rim = mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 20), M.rim, x + facing * 0.65, 1.85, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  const net = mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.28, 10, 2, true), M.net, x + facing * 0.65, 1.7, 0);
  net.castShadow = false;
  g.add(net);
  return g;
}

function playground(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.12, 3.8, [M.concrete, M.concrete, M.court, M.concrete, M.concrete, M.concrete], 0, 0, 0, 0.03));
  g.add(hoop(-1.75, 1));
  g.add(hoop(1.75, -1));
  // Grillage bas sur deux côtés
  for (let i = -1.8; i <= 1.81; i += 0.6) {
    g.add(cyl(0.025, 0.025, 0.7, M.metal, i, 0.1, -1.85, 6));
    g.add(cyl(0.025, 0.025, 0.7, M.metal, i, 0.1, 1.85, 6));
  }
  g.add(box(3.7, 0.04, 0.04, M.metal, 0, 0.75, -1.85));
  g.add(box(3.7, 0.04, 0.04, M.metal, 0, 0.75, 1.85));
  // Banc
  g.add(box(1.0, 0.08, 0.3, M.wood, 0, 0.35, 1.55));
  g.add(box(0.08, 0.3, 0.25, M.metal, -0.4, 0.1, 1.55));
  g.add(box(0.08, 0.3, 0.25, M.metal, 0.4, 0.1, 1.55));
  const ball = mesh(new THREE.SphereGeometry(0.12, 20, 14), M.ball, 0.6, 0.24, 0.4);
  g.add(ball);
  const center = logoSign(0.8, 0, 0.125, 0);
  center.rotation.x = -Math.PI / 2;
  g.add(center);
  return g;
}

function snack(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.2, 1.0, 0.9, M.wood, 0, 0.1, -0.25));
  g.add(box(1.3, 0.12, 0.35, M.woodDark, 0, 0.6, 0.25));
  const awning = mesh(new THREE.PlaneGeometry(1.4, 0.7), M.awning, 0, 1.25, 0.4);
  awning.rotation.x = -Math.PI / 3;
  g.add(awning);
  g.add(box(1.3, 0.08, 1.0, M.woodDark, 0, 1.1, -0.25));
  g.add(cyl(0.03, 0.03, 0.35, M.metal, 0, 1.18, -0.25, 6));
  g.add(mesh(new THREE.SphereGeometry(0.22, 24, 16), M.ball, 0, 1.75, -0.25));
  // Tables et parasol
  g.add(cyl(0.25, 0.25, 0.05, M.white, 0.55, 0.45, 0.6, 16));
  g.add(cyl(0.03, 0.03, 0.4, M.metal, 0.55, 0.1, 0.6, 6));
  g.add(cyl(0.02, 0.02, 0.6, M.metal, 0.55, 0.5, 0.6, 6));
  g.add(mesh(new THREE.ConeGeometry(0.45, 0.25, 8), M.awning, 0.55, 1.2, 0.6));
  for (const [x, z] of [[0.15, 0.6], [0.55, 0.2]]) g.add(cyl(0.09, 0.09, 0.3, M.teamB, x, 0.1, z, 10));
  return g;
}

function shop(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.5, 1.4, 1.3, M.plaster, 0, 0.1, -0.15));
  g.add(box(1.6, 0.12, 1.4, M.teamA, 0, 1.5, -0.15));
  g.add(box(1.1, 0.7, 0.05, M.glass, -0.1, 0.35, 0.51, 0.01));
  g.add(box(0.35, 0.8, 0.06, M.woodDark, 0.5, 0.1, 0.51, 0.01));
  // Enseigne et maillot en vitrine
  g.add(box(1.2, 0.22, 0.08, M.teamB, 0, 1.2, 0.53, 0.02));
  g.add(box(0.3, 0.38, 0.04, M.teamB, -0.25, 0.5, 0.4, 0.02));
  g.add(box(0.3, 0.38, 0.04, M.teamA, 0.1, 0.5, 0.4, 0.02));
  g.add(box(0.5, 0.06, 0.9, M.white, 0, 1.62, -0.15, 0.02));
  g.add(logoSign(0.5, 0.42, 0.62, 0.43));
  return g;
}

function gym(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.1, 3.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(3.4, 1.6, 2.8, M.brick, 0, 0.1, -0.3));
  const roof = mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.55, 20, 1, false, 0, Math.PI), M.teamRoof, 0, 1.7, -0.3);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 1, 0.55);
  g.add(roof);
  g.add(box(3.5, 0.1, 2.9, M.concrete, 0, 1.68, -0.3));
  // Façade
  g.add(box(0.9, 1.0, 0.08, M.teamA, 0, 0.1, 1.12, 0.02));
  g.add(box(1.0, 0.25, 0.1, M.teamB, 0, 1.25, 1.14, 0.02));
  for (const x of [-1.2, 1.2]) g.add(box(0.6, 0.6, 0.06, M.glass, x, 0.7, 1.12, 0.01));
  for (const z of [-1.1, -0.2, 0.7]) {
    g.add(box(0.06, 0.5, 0.5, M.glass, 1.71, 0.8, z, 0.01));
    g.add(box(0.06, 0.5, 0.5, M.glass, -1.71, 0.8, z, 0.01));
  }
  g.add(box(1.6, 0.06, 0.5, M.concrete, 0, 0.1, 1.45, 0.02));
  g.add(logoSign(0.62, 0, 2.05, 1.2));
  return g;
}

function arena(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.9, 2.95, 0.12, 40), M.paving, 0, 0.06, 0));
  g.add(cyl(2.35, 2.5, 1.3, M.concrete, 0, 0.12, -0.15, 24));
  g.add(cyl(2.42, 2.42, 0.45, M.glass, 0, 0.75, -0.15, 24));
  g.add(cyl(2.55, 2.45, 0.22, M.teamB, 0, 1.42, -0.15, 24));
  const dome = mesh(new THREE.SphereGeometry(2.4, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.teamRoof, 0, 1.64, -0.15);
  dome.scale.y = 0.32;
  g.add(dome);
  g.add(cyl(0.5, 0.5, 0.2, M.white, 0, 2.35, -0.15, 20));
  // Logo de la franchise sur le toit, bien visible depuis la caméra.
  const top = logoSign(1.25, 0, 2.56, -0.15);
  top.rotation.x = -Math.PI / 2;
  g.add(top);
  // Entrée, écran géant et sculpture de ballon
  g.add(box(1.4, 0.9, 0.5, M.teamA, 0, 0.12, 2.15, 0.05));
  g.add(box(1.2, 0.18, 0.1, M.teamB, 0, 0.75, 2.42, 0.02));
  g.add(box(1.3, 0.75, 0.08, M.teamA, -1.75, 1.0, 1.55, 0.03));
  g.add(box(1.16, 0.6, 0.02, M.screen, -1.75, 1.07, 1.6, 0.01));
  for (const x of [-1.4, -2.1]) g.add(cyl(0.05, 0.05, 1.0, M.metal, x, 0.12, 1.5, 6));
  g.add(cyl(0.35, 0.45, 0.4, M.stone, 2.0, 0.12, 2.0, 8));
  g.add(mesh(new THREE.SphereGeometry(0.42, 32, 20), M.ball, 2.0, 0.94, 2.0));
  g.add(logoSign(0.85, 0, 1.5, 2.47));
  for (const a of [0.9, 2.2, 3.6, 5.2]) {
    g.add(cyl(0.025, 0.025, 1.6, M.metal, Math.cos(a) * 2.75, 0.12, Math.sin(a) * 2.75, 6));
    g.add(box(0.4, 0.25, 0.02, a > 3 ? M.teamB : M.teamA, Math.cos(a) * 2.75 + 0.2, 1.4, Math.sin(a) * 2.75, 0.005));
  }
  return g;
}

function tree(seed: number): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.grass, 0, 0, 0, 0.03));
  const h = 0.7 + (seed % 3) * 0.15;
  g.add(cyl(0.08, 0.12, h, M.trunk, 0, 0.1, 0, 7));
  const crown = mesh(new THREE.IcosahedronGeometry(0.6, 0), seed % 2 ? M.leaves : M.leaves2, 0, h + 0.5, 0);
  crown.rotation.set(seed, seed * 2, 0);
  g.add(crown);
  const crown2 = mesh(new THREE.IcosahedronGeometry(0.42, 0), M.leaves2, 0.25, h + 0.95, 0.1);
  g.add(crown2);
  for (let i = 0; i < 3; i++) {
    const bush = mesh(new THREE.IcosahedronGeometry(0.18, 0), M.leaves, Math.cos(i * 2.1 + seed) * 0.6, 0.2, Math.sin(i * 2.1 + seed) * 0.6);
    g.add(bush);
  }
  return g;
}

function bar(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.5, 1.1, 1.2, M.brick, 0, 0.1, -0.2));
  g.add(box(1.6, 0.1, 1.3, M.woodDark, 0, 1.2, -0.2));
  // Grande vitrine et enseigne lumineuse
  g.add(box(1.1, 0.55, 0.05, M.glass, 0, 0.35, 0.41, 0.01));
  g.add(box(1.3, 0.2, 0.08, M.screen, 0, 0.98, 0.42, 0.02));
  const awning = mesh(new THREE.PlaneGeometry(1.5, 0.45), M.awning, 0, 0.95, 0.6);
  awning.rotation.x = -Math.PI / 2.6;
  g.add(awning);
  // Terrasse
  for (const x of [-0.5, 0.5]) {
    g.add(cyl(0.18, 0.18, 0.04, M.woodDark, x, 0.42, 0.7, 12));
    g.add(cyl(0.025, 0.025, 0.32, M.metal, x, 0.1, 0.7, 6));
  }
  // Petit écran TV sur le toit
  g.add(box(0.6, 0.38, 0.06, M.teamA, 0.3, 1.3, -0.5, 0.02));
  g.add(box(0.5, 0.28, 0.02, M.screen, 0.3, 1.35, -0.46, 0.005));
  return g;
}

function radio(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.1, 0.9, 1.0, M.white, -0.2, 0.1, 0.1));
  g.add(box(1.2, 0.08, 1.1, M.teamA, -0.2, 1.0, 0.1, 0.02));
  g.add(box(0.7, 0.3, 0.05, M.teamB, -0.2, 0.6, 0.62, 0.02));
  g.add(box(0.3, 0.6, 0.05, M.woodDark, 0.15, 0.1, 0.62, 0.01));
  // Pylône d'antenne en treillis
  const h = 2.6;
  for (const [x, z] of [[0.45, -0.45], [0.75, -0.45], [0.6, -0.2]]) {
    const leg = mesh(new THREE.CylinderGeometry(0.02, 0.03, h, 5), M.metal, x, 0.1 + h / 2, z);
    leg.rotation.z = (x - 0.6) * 0.3;
    leg.rotation.x = (-0.35 - z) * 0.3;
    g.add(leg);
  }
  for (let i = 1; i <= 4; i++) g.add(box(0.36 - i * 0.05, 0.03, 0.03, M.teamB, 0.6, 0.1 + i * 0.55, -0.37, 0.01));
  g.add(cyl(0.015, 0.015, 0.6, M.metal, 0.6, h + 0.1, -0.35, 5));
  g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), M.screen, 0.6, h + 0.72, -0.35));
  // Parabole
  const dish = mesh(new THREE.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), M.white, -0.45, 1.45, -0.2);
  dish.rotation.set(-0.9, 0.6, 0);
  g.add(dish);
  return g;
}

function training(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.1, 3.8, M.paving, 0, 0, 0, 0.02));
  // Bâtiment moderne : socle vitré + étage en bois
  g.add(box(3.2, 0.8, 1.6, M.glass, 0, 0.1, -0.9, 0.02));
  g.add(box(3.3, 0.08, 1.7, M.concrete, 0, 0.9, -0.9, 0.02));
  g.add(box(3.2, 0.7, 1.6, M.wood, 0, 0.98, -0.9, 0.03));
  g.add(box(3.4, 0.1, 1.8, M.teamA, 0, 1.68, -0.9, 0.02));
  g.add(box(1.4, 0.22, 0.08, M.teamB, 0, 1.25, -0.06, 0.02));
  g.add(logoSign(0.5, -1.15, 1.36, 0.0));
  for (const x of [-1.5, -0.5, 0.5, 1.5]) g.add(cyl(0.05, 0.05, 0.8, M.concrete, x, 0.1, -0.08, 8));
  // Demi-terrain extérieur avec un panier
  g.add(box(3.2, 0.06, 1.6, [M.concrete, M.concrete, M.court, M.concrete, M.concrete, M.concrete], 0, 0.1, 0.95, 0.02));
  const h = hoop(0, 1);
  h.rotation.y = Math.PI / 2;
  h.position.set(0, 0.1, 1.7);
  g.add(h);
  // Plots d'entraînement
  for (const [x, z] of [[-1.1, 0.5], [-0.6, 0.9], [-1.1, 1.3], [1.1, 0.6], [0.8, 1.2]]) g.add(mesh(new THREE.ConeGeometry(0.07, 0.16, 8), M.teamB, x, 0.24, z));
  g.add(mesh(new THREE.SphereGeometry(0.12, 16, 12), M.ball, 0.4, 0.28, 0.7));
  return g;
}

// ---------- Salles spécialisées (2 × 2) et boutiques de marques inventées (1 × 1) ----------

const B = {
  navy: phys({ color: 0x24324a, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  gold: phys({ color: 0xd9a63a, metalness: 0.8, roughness: 0.3, clearcoat: 0.6 }),
  black: phys({ color: 0x1d1f24, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
  teal: phys({ color: 0x1f9e95, roughness: 0.35, clearcoat: 0.6 }),
  magenta: phys({ color: 0xd63a7a, roughness: 0.35, clearcoat: 0.6 }),
  yellow: phys({ color: 0xf2c230, roughness: 0.4, clearcoat: 0.5 }),
  cream: std({ color: 0xf1e3c6, roughness: 0.8 }),
  burgundy: phys({ color: 0x7c2333, roughness: 0.4, clearcoat: 0.5 }),
  rubber: std({ color: 0x2b2d31, roughness: 0.95 }),
  water: phys({ color: 0x3fb4d8, roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.88, emissive: 0x0a4a66, emissiveIntensity: 0.2 }),
  tile: std({ color: 0xe6f0ef, roughness: 0.4 }),
  red: phys({ color: 0xb8432f, roughness: 0.4, clearcoat: 0.4 }),
  playbook: std({ map: tex.playbook(), emissive: 0xffffff, emissiveMap: tex.playbook(), emissiveIntensity: 0.55 }),
  graffiti: std({ map: tex.graffiti(), roughness: 0.85 }),
  awningRetro: std({ map: tex.stripes('#7c2333', '#f1e3c6'), roughness: 0.8, side: THREE.DoubleSide }),
  awningTeal: std({ map: tex.stripes('#1f9e95', '#f3ead8'), roughness: 0.8, side: THREE.DoubleSide }),
  jersey: std({ map: tex.stripes('#1f9e95', '#f1e3c6', 6), roughness: 0.8 }),
};

/** Panneau à enseigne : la face avant porte le nom, les autres faces la couleur du liseré. */
function signBoard(w: number, h: number, text: string, bg: string, fg: string, edge: THREE.Material, x: number, y: number, z: number, opts: { italic?: boolean; glow?: boolean } = {}): THREE.Mesh {
  const map = tex.sign(text, bg, fg, { ratio: w / h, italic: opts.italic });
  const face = std({ map, roughness: 0.5, ...(opts.glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 } : {}) });
  return box(w, h, 0.08, [edge, edge, edge, edge, face, edge], x, y, z, 0.015);
}

/** Panier vu de face (planche, cercle, filet), tourné vers +z. */
function wallHoop(x: number, y: number, z: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  g.add(box(1.0, 0.7, 0.06, M.white, 0, 0, 0, 0.02));
  for (const [w, h, bx, by] of [[0.4, 0.04, 0, 0.12], [0.4, 0.04, 0, 0.38], [0.04, 0.3, -0.18, 0.12], [0.04, 0.3, 0.18, 0.12]]) g.add(box(w, h, 0.02, M.rim, bx, by, 0.04, 0.005));
  const rim = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 20), M.rim, 0, 0.1, 0.27);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  const net = mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.3, 10, 2, true), M.net, 0, -0.05, 0.27);
  net.castShadow = false;
  g.add(net);
  return g;
}

/** Salle de shoot : hall blanc et turquoise, avec un panier géant et son ballon sur le toit. */
function shootingGym(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.1, 3.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(3.4, 1.4, 2.4, M.white, 0, 0.1, -0.6));
  g.add(box(3.44, 0.3, 2.44, B.teal, 0, 1.2, -0.6, 0.02));
  g.add(box(3.52, 0.08, 2.52, M.concrete, 0, 1.5, -0.6, 0.02));
  g.add(box(2.9, 0.55, 0.05, M.glass, -0.15, 0.45, 0.61, 0.01));
  g.add(box(0.5, 0.85, 0.06, B.teal, 1.35, 0.1, 0.61, 0.01));
  g.add(signBoard(1.5, 0.28, 'SALLE DE SHOOT', '#1f9e95', '#ffffff', B.teal, -0.4, 1.21, 0.68));
  // Panier géant sur le toit, ballon en train de rentrer
  g.add(cyl(0.07, 0.08, 0.7, M.metal, 0, 1.58, -1.35, 8));
  g.add(box(1.0, 0.08, 0.5, M.metal, 0, 1.58, -1.35, 0.02));
  g.add(wallHoop(0, 2.0, -1.3, 1.7));
  g.add(mesh(new THREE.SphereGeometry(0.27, 28, 18), M.ball, 0.06, 2.55, -0.82));
  // Petit terrain de tir devant, plots et chariot de ballons
  g.add(box(3.4, 0.05, 1.1, [M.concrete, M.concrete, M.court, M.concrete, M.concrete, M.concrete], 0, 0.1, 1.25, 0.02));
  for (const [x, z] of [[-1.2, 1.0], [-0.6, 1.5], [0.2, 1.2]]) g.add(mesh(new THREE.ConeGeometry(0.07, 0.16, 8), M.rim, x, 0.23, z));
  g.add(box(0.5, 0.04, 0.32, M.metal, 1.05, 0.38, 1.25, 0.01));
  for (const x of [-0.13, 0.13]) for (const z of [-0.08, 0.08]) g.add(cyl(0.015, 0.015, 0.28, M.metal, 1.05 + x * 1.6, 0.1, 1.25 + z * 1.6, 5));
  for (const dx of [-0.15, 0, 0.15]) g.add(mesh(new THREE.SphereGeometry(0.075, 14, 10), M.ball, 1.05 + dx, 0.5, 1.25));
  return g;
}

/** Salle de musculation : entrepôt de briques, rideau métallique et haltère géant sur le toit. */
function weightsGym(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.1, 3.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(3.4, 1.4, 2.5, M.brick, 0, 0.1, -0.55));
  g.add(box(3.5, 0.12, 2.6, M.concrete, 0, 1.48, -0.55, 0.02));
  for (const [x, z] of [[-1.3, -1.4], [1.3, -1.4]]) {
    g.add(box(0.35, 0.25, 0.35, M.metal, x, 1.6, z, 0.03));
    g.add(box(0.42, 0.04, 0.42, M.metal, x, 1.88, z, 0.01));
  }
  // Rideau métallique et enseigne
  g.add(box(1.4, 0.95, 0.06, M.metal, -0.6, 0.1, 0.71, 0.01));
  for (let i = 0; i < 6; i++) g.add(box(1.38, 0.015, 0.02, B.navy, -0.6, 0.2 + i * 0.15, 0.75, 0.004));
  g.add(box(0.45, 0.8, 0.06, B.black, 0.9, 0.1, 0.71, 0.01));
  g.add(signBoard(1.6, 0.3, 'MUSCULATION', '#1d1f24', '#f2c230', B.black, 0.25, 1.12, 0.74));
  // Haltère géant posé sur deux cales
  const bar = mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 12), M.metal, 0, 2.3, -0.55);
  bar.rotation.z = Math.PI / 2;
  g.add(bar);
  for (const s of [-1, 1]) {
    for (const [r, dx, mat] of [[0.5, 0.85, B.black], [0.42, 1.0, B.yellow], [0.34, 1.12, B.black]] as [number, number, THREE.Material][]) {
      const plate = mesh(new THREE.CylinderGeometry(r, r, 0.12, 24), mat, s * dx, 2.3, -0.55);
      plate.rotation.z = Math.PI / 2;
      g.add(plate);
    }
    g.add(box(0.3, 0.26, 0.4, M.concrete, s * 0.4, 1.56, -0.55, 0.03));
  }
  // Pneu de tracteur et kettlebells dans la cour
  const tire = mesh(new THREE.TorusGeometry(0.38, 0.14, 10, 20), B.rubber, -1.05, 0.25, 1.35);
  tire.rotation.x = Math.PI / 2;
  g.add(tire);
  for (const [x, z, s] of [[0.6, 1.3, 1], [0.95, 1.45, 0.8], [1.3, 1.25, 1.2]]) {
    g.add(mesh(new THREE.SphereGeometry(0.12 * s, 14, 10), B.black, x, 0.1 + 0.11 * s, z));
    const handle = mesh(new THREE.TorusGeometry(0.07 * s, 0.02 * s, 6, 12, Math.PI), B.black, x, 0.1 + 0.2 * s, z);
    g.add(handle);
  }
  return g;
}

/** Salle vidéo : cube sombre, grand écran tactique sur la façade, caméra et antenne sur le toit. */
function videoRoom(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.1, 3.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(3.2, 1.9, 2.3, B.navy, 0, 0.1, -0.65));
  g.add(box(3.3, 0.1, 2.4, M.concrete, 0, 2.0, -0.65, 0.02));
  g.add(box(3.2, 0.08, 0.08, B.teal, 0, 1.92, 0.52, 0.01));
  // Écran géant (schéma de jeu) et son cadre
  g.add(box(2.3, 1.25, 0.08, B.black, -0.25, 0.5, 0.52, 0.02));
  g.add(box(2.15, 1.1, 0.02, B.playbook, -0.25, 0.57, 0.57, 0.005));
  // Entrée vitrée sous un auvent
  g.add(box(0.55, 0.85, 0.05, M.glass, 1.2, 0.1, 0.53, 0.01));
  g.add(box(0.8, 0.06, 0.5, M.white, 1.2, 1.0, 0.7, 0.02));
  g.add(signBoard(0.75, 0.22, 'VIDÉO', '#1d1f24', '#7ef0c4', B.black, 1.2, 1.12, 0.57, { glow: true }));
  // Caméra sur trépied et antenne parabolique sur le toit
  for (const a of [0, 2.1, 4.2]) {
    const leg = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), M.metal, -0.9 + Math.cos(a) * 0.15, 2.4, -0.9 + Math.sin(a) * 0.15);
    leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    g.add(leg);
  }
  g.add(box(0.45, 0.26, 0.28, B.black, -0.9, 2.7, -0.9, 0.04));
  const lens = mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 14), M.metal, -0.9, 2.83, -0.68);
  lens.rotation.x = Math.PI / 2;
  g.add(lens);
  const dish = mesh(new THREE.SphereGeometry(0.4, 18, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), M.white, 0.8, 2.6, -1.1);
  dish.rotation.set(-0.8, 0.5, 0);
  g.add(dish);
  g.add(cyl(0.04, 0.05, 0.5, M.metal, 0.8, 2.1, -1.1, 6));
  // Bacs à plantes
  for (const x of [-1.5, 0.6]) {
    g.add(box(0.5, 0.25, 0.35, M.concrete, x, 0.1, 1.4, 0.03));
    g.add(mesh(new THREE.IcosahedronGeometry(0.2, 0), M.leaves, x, 0.45, 1.4));
  }
  return g;
}

/** Centre de récupération : pavillon blanc et bois, piscine, bains froids et transats. */
function recoveryCenter(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.1, 3.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.9, 1.1, 3.0, M.white, -0.85, 0.1, -0.3));
  g.add(box(0.06, 0.6, 2.4, M.glass, 0.12, 0.4, -0.3, 0.01));
  g.add(box(1.9, 0.5, 3.0, M.wood, -0.85, 1.2, -0.3, 0.03));
  g.add(box(2.1, 0.08, 3.2, M.white, -0.85, 1.7, -0.3, 0.02));
  g.add(signBoard(1.4, 0.28, 'RÉCUPÉRATION', '#e6f0ef', '#1f6e8c', M.white, -0.85, 1.28, 1.24));
  // Piscine
  g.add(box(1.7, 0.22, 2.9, B.tile, 1.0, 0.1, -0.35, 0.03));
  g.add(box(1.45, 0.04, 2.65, B.water, 1.0, 0.29, -0.35, 0.01));
  for (const z of [-1.4, 0.7]) {
    g.add(cyl(0.02, 0.02, 0.4, M.metal, 1.55, 0.3, z, 5));
    g.add(cyl(0.02, 0.02, 0.4, M.metal, 1.4, 0.3, z, 5));
  }
  // Deux bains froids
  for (const x of [-1.3, -0.5]) {
    g.add(cyl(0.3, 0.3, 0.35, M.white, x, 0.1, 1.55, 18));
    g.add(cyl(0.25, 0.25, 0.02, B.water, x, 0.42, 1.55, 18));
  }
  // Transats et parasol
  for (const z of [1.25, 1.65]) {
    const chair = box(0.75, 0.06, 0.28, M.wood, 0.95, 0.22, z, 0.02);
    chair.rotation.z = 0.12;
    g.add(chair);
    g.add(box(0.06, 0.12, 0.26, M.metal, 0.7, 0.1, z));
  }
  g.add(cyl(0.02, 0.02, 1.1, M.metal, 1.55, 0.1, 1.45, 6));
  g.add(mesh(new THREE.ConeGeometry(0.55, 0.25, 8), B.awningTeal, 1.55, 1.25, 1.45));
  for (const [x, z] of [[-1.6, -1.6], [0.15, 1.6]]) {
    g.add(cyl(0.14, 0.11, 0.25, M.concrete, x, 0.1, z, 8));
    g.add(mesh(new THREE.IcosahedronGeometry(0.22, 0), M.leaves2, x, 0.5, z));
  }
  return g;
}

/** Centre de formation : école de briques à tour d'horloge, demi-terrain et petite tribune. */
function academy(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(3.8, 0.1, 3.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(3.4, 1.3, 1.4, M.brick, 0, 0.1, -1.05));
  g.add(box(3.5, 0.1, 1.5, M.white, 0, 1.4, -1.05, 0.02));
  for (const x of [-1.3, -0.8, 0.8, 1.3]) g.add(box(0.32, 0.5, 0.05, M.glass, x, 0.55, -0.33, 0.01));
  // Tour centrale avec horloge et toit pointu
  g.add(box(0.9, 2.3, 1.0, M.brick, 0, 0.1, -1.0));
  g.add(box(0.98, 0.1, 1.08, M.white, 0, 2.4, -1.0, 0.02));
  const spire = mesh(new THREE.ConeGeometry(0.7, 0.8, 4), B.navy, 0, 2.9, -1.0);
  spire.rotation.y = Math.PI / 4;
  g.add(spire);
  const clock = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 24), M.white, 0, 1.85, -0.48);
  clock.rotation.x = Math.PI / 2;
  g.add(clock);
  g.add(box(0.03, 0.18, 0.02, B.navy, 0, 1.85, -0.44, 0.005));
  g.add(box(0.13, 0.03, 0.02, B.navy, 0.05, 1.85, -0.44, 0.005));
  g.add(box(0.5, 0.75, 0.05, M.woodDark, 0, 0.1, -0.48, 0.01));
  g.add(signBoard(0.85, 0.2, 'ACADÉMIE', '#24324a', '#f2c230', B.navy, 0, 1.2, -0.46));
  // Demi-terrain, panier et tribune à trois gradins
  g.add(box(2.4, 0.05, 2.0, [M.concrete, M.concrete, M.court, M.concrete, M.concrete, M.concrete], -0.5, 0.1, 0.8, 0.02));
  const h = hoop(0, 1);
  h.position.set(-0.5, 0.1, 1.75);
  h.rotation.y = Math.PI / 2;
  g.add(h);
  for (let i = 0; i < 3; i++) g.add(box(0.35, 0.18 + i * 0.18, 1.8, i % 2 ? M.wood : M.woodDark, 1.05 + i * 0.3, 0.1, 0.8, 0.02));
  // Fanions
  for (const [x, z, mat] of [[-1.7, -0.2, M.rim], [1.7, -0.2, B.teal]] as [number, number, THREE.Material][]) {
    g.add(cyl(0.025, 0.025, 1.5, M.metal, x, 0.1, z, 6));
    g.add(box(0.35, 0.22, 0.02, mat, x + 0.18, 1.3, z, 0.005));
  }
  g.add(mesh(new THREE.SphereGeometry(0.12, 16, 12), M.ball, -1.1, 0.27, 0.5));
  return g;
}

/** Semelle d'Or (baskets) : boutique noire et or, une basket dorée géante sur le toit. */
function sneakersStore(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.5, 1.3, 1.2, B.black, 0, 0.1, -0.2));
  g.add(box(1.56, 0.06, 1.26, B.gold, 0, 1.38, -0.2, 0.02));
  g.add(box(1.0, 0.75, 0.05, M.glass, -0.2, 0.2, 0.41, 0.01));
  g.add(box(0.3, 0.85, 0.06, B.gold, 0.5, 0.1, 0.41, 0.01));
  // Présentoirs en vitrine
  for (const x of [-0.5, -0.2, 0.1]) {
    g.add(box(0.18, 0.2, 0.18, M.white, x, 0.2, 0.25, 0.02));
    g.add(box(0.18, 0.07, 0.08, B.gold, x, 0.4, 0.25, 0.02));
  }
  g.add(signBoard(1.3, 0.24, "SEMELLE D'OR", '#1d1f24', '#e2b04a', B.gold, 0, 1.05, 0.46, { italic: true }));
  // Basket géante : profil de montante extrudé, semelle blanche, lacets
  const shoe = new THREE.Group();
  const profile = new THREE.Shape();
  profile.moveTo(-0.6, 0.1);
  profile.lineTo(-0.62, 0.62);
  profile.quadraticCurveTo(-0.5, 0.7, -0.32, 0.64);
  profile.lineTo(-0.12, 0.7);
  profile.lineTo(-0.02, 0.6);
  profile.quadraticCurveTo(0.25, 0.38, 0.45, 0.3);
  profile.quadraticCurveTo(0.66, 0.26, 0.64, 0.1);
  profile.closePath();
  const upper = new THREE.ExtrudeGeometry(profile, { depth: 0.36, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 10 });
  upper.translate(0, 0, -0.18);
  shoe.add(mesh(upper, B.gold));
  shoe.add(box(1.36, 0.14, 0.48, M.white, 0.02, 0, 0, 0.06));
  shoe.add(box(1.3, 0.035, 0.46, B.black, 0.02, 0.1, 0, 0.015));
  const collar = mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16), B.black, -0.45, 0.66, 0);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1, 1.3, 1);
  shoe.add(collar);
  for (let i = 0; i < 4; i++) {
    const lace = box(0.05, 0.03, 0.3, M.white, -0.08 + i * 0.11, 0.6 - i * 0.075, 0, 0.01);
    lace.rotation.z = -0.55;
    shoe.add(lace);
  }
  shoe.add(box(0.2, 0.2, 0.02, M.white, -0.42, 0.3, 0.23, 0.01));
  shoe.position.set(0.0, 1.5, -0.25);
  shoe.rotation.y = 0.5;
  shoe.scale.setScalar(0.95);
  g.add(shoe);
  return g;
}

/** Panier Percé (ballons et matériel) : boutique turquoise, ballon géant dans un cercle sur le toit. */
function ballsStore(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.4, 1.15, 1.2, B.teal, -0.05, 0.1, -0.25));
  g.add(box(1.5, 0.1, 1.3, M.rim, -0.05, 1.25, -0.25, 0.02));
  g.add(box(0.85, 0.6, 0.05, M.glass, -0.3, 0.25, 0.36, 0.01));
  g.add(box(0.3, 0.8, 0.06, M.white, 0.4, 0.1, 0.36, 0.01));
  const awning = mesh(new THREE.PlaneGeometry(1.4, 0.45), B.awningTeal, -0.05, 0.98, 0.52);
  awning.rotation.x = -Math.PI / 2.6;
  g.add(awning);
  g.add(signBoard(1.25, 0.22, 'PANIER PERCÉ', '#d9662b', '#ffffff', M.rim, -0.05, 1.0, 0.42));
  // Cercle et ballon géant sur le toit
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 24), M.rim, -0.05, 1.75, -0.25);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  const net = mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.35, 12, 2, true), M.net, -0.05, 1.58, -0.25);
  net.castShadow = false;
  g.add(net);
  g.add(cyl(0.04, 0.04, 0.4, M.metal, -0.05, 1.35, -0.7, 6));
  g.add(mesh(new THREE.SphereGeometry(0.36, 28, 18), M.ball, -0.05, 1.86, -0.25));
  // Pyramide de ballons et bac grillagé
  for (const [x, y, z] of [[0.55, 0.2, 0.65], [0.75, 0.2, 0.65], [0.65, 0.2, 0.83], [0.65, 0.35, 0.71]]) g.add(mesh(new THREE.SphereGeometry(0.1, 14, 10), M.ball, x, y, z));
  const bin = mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.35, 10, 2, true), M.net, -0.6, 0.27, 0.65);
  g.add(bin);
  for (const [x, z] of [[-0.65, 0.6], [-0.55, 0.72]]) g.add(mesh(new THREE.SphereGeometry(0.09, 12, 8), M.ball, x, 0.38, z));
  return g;
}

/** Bitume (streetwear) : béton peint, casquette géante sur le toit, mannequins en vitrine. */
function streetStore(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.5, 1.35, 1.2, [B.graffiti, B.graffiti, M.concrete, M.concrete, B.graffiti, M.concrete], 0, 0.1, -0.2));
  g.add(box(1.0, 0.7, 0.05, M.glass, -0.15, 0.2, 0.41, 0.01));
  g.add(box(0.3, 0.85, 0.06, B.black, 0.55, 0.1, 0.41, 0.01));
  for (const [x, mat] of [[-0.45, B.magenta], [0.1, B.yellow]] as [number, THREE.Material][]) {
    g.add(mesh(new THREE.CapsuleGeometry(0.09, 0.22, 3, 8), mat, x, 0.45, 0.22));
    g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), M.concrete, x, 0.68, 0.22));
  }
  g.add(signBoard(1.1, 0.3, 'BITUME', '#1d1f24', '#f2c230', B.black, 0, 1.0, 0.46, { italic: true }));
  // Casquette géante
  const cap = new THREE.Group();
  const crown = mesh(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), B.magenta, 0, 0, 0);
  crown.scale.y = 0.85;
  cap.add(crown);
  const visor = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 20, 1, false, 0, Math.PI), B.yellow, 0.2, 0.02, 0);
  visor.scale.set(1, 1, 0.8);
  cap.add(visor);
  cap.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), B.yellow, 0, 0.36, 0));
  cap.position.set(-0.1, 1.51, -0.3);
  cap.rotation.y = 0.5;
  cap.scale.setScalar(0.85);
  g.add(cap);
  g.add(box(1.56, 0.06, 1.26, B.black, 0, 1.45, -0.2, 0.02));
  return g;
}

/** Rétro 98 (maillots d'époque) : boutique crème et bordeaux, enseigne ronde lumineuse « 98 ». */
function retroStore(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(1.8, 0.1, 1.8, M.paving, 0, 0, 0, 0.02));
  g.add(box(1.5, 1.2, 1.2, B.cream, 0, 0.1, -0.2));
  g.add(box(1.6, 0.14, 1.3, B.burgundy, 0, 1.3, -0.2, 0.03));
  g.add(box(1.5, 0.12, 0.06, B.burgundy, 0, 0.1, 0.41, 0.01));
  g.add(box(0.9, 0.62, 0.05, M.glass, -0.2, 0.3, 0.41, 0.01));
  g.add(box(0.32, 0.82, 0.06, M.woodDark, 0.5, 0.1, 0.41, 0.01));
  // Maillot d'époque en vitrine
  g.add(box(0.36, 0.42, 0.04, B.jersey, -0.25, 0.38, 0.3, 0.02));
  g.add(box(0.5, 0.12, 0.04, B.jersey, -0.25, 0.7, 0.3, 0.02));
  const awning = mesh(new THREE.PlaneGeometry(1.5, 0.42), B.awningRetro, 0, 1.0, 0.58);
  awning.rotation.x = -Math.PI / 2.6;
  g.add(awning);
  g.add(signBoard(1.2, 0.2, 'RÉTRO 98', '#7c2333', '#f1e3c6', B.burgundy, 0, 1.14, 0.43));
  // Enseigne ronde lumineuse sur le toit
  const map = tex.sign('98', '#7c2333', '#ffd9a0', { ratio: 1, size: 96, edge: '#ffd9a0' });
  const ring = mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 28), B.burgundy, 0.15, 2.0, -0.4);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const face = mesh(new THREE.CircleGeometry(0.4, 28), std({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.6 }), 0.15, 2.0, -0.355);
  face.castShadow = false;
  g.add(face);
  for (const x of [-0.12, 0.42]) g.add(cyl(0.025, 0.025, 0.55, M.metal, x, 1.4, -0.4, 6));
  return g;
}

let treeSeed = 1;

export function createBuilding(id: BuildingId): THREE.Group {
  switch (id) {
    case 'playground': return playground();
    case 'snack': return snack();
    case 'shop': return shop();
    case 'gym': return gym();
    case 'arena': return arena();
    case 'bar': return bar();
    case 'radio': return radio();
    case 'training': return training();
    case 'tree': return tree(treeSeed++);
    case 'shooting': return shootingGym();
    case 'weights': return weightsGym();
    case 'video': return videoRoom();
    case 'recovery': return recoveryCenter();
    case 'academy': return academy();
    case 'sneakers': return sneakersStore();
    case 'balls': return ballsStore();
    case 'street': return streetStore();
    case 'retro': return retroStore();
  }
}

/** Socle de la ville : dalle de pavés posée sur un bloc de pierre moussue. */
export function createIsland(width: number, depth: number, lights = true): THREE.Group {
  const g = new THREE.Group();
  const w = width * TILE;
  const d = depth * TILE;
  const side = std({ map: tex.stone([w / 4, 0.55]), roughness: 0.9 });
  const top = std({ map: tex.pavement([width, depth]), roughness: 0.9 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, d), [side, side, top, side, side, side]);
  slab.position.y = -0.9;
  slab.receiveShadow = true;
  slab.castShadow = true;
  g.add(slab);
  // Petits poteaux en bois tout autour, comme le ponton de la référence
  for (let i = 0; i <= width; i++) {
    for (const [x, z] of [[-w / 2 + i * TILE, d / 2 + 0.15], [-w / 2 + i * TILE, -d / 2 - 0.15]]) {
      const post = mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.2, 6), M.wood, x, -1.6 + 1.1, z);
      g.add(post);
    }
  }
  for (let i = 1; i < depth; i++) {
    for (const x of [w / 2 + 0.15, -w / 2 - 0.15]) g.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.2, 6), M.wood, x, -0.5, -d / 2 + i * TILE));
  }
  // Lampadaires sur le pourtour, allumés le soir et la nuit
  const ex = w / 2;
  const ez = d / 2 + 0.15;
  for (const [x, z] of [[-ex, -ez], [ex, -ez], [-ex, ez], [ex, ez], [0, -ez], [0, ez]]) g.add(lamp(x, z, lights));
  for (const x of [w / 2 + 0.15, -w / 2 - 0.15]) g.add(lamp(x, 0, lights));
  return g;
}

/** Pont en bois entre deux quartiers, dans l'axe X (longueur `length`, largeur `width`). */
export function createBridge(length: number, width: number): THREE.Group {
  const g = new THREE.Group();
  g.add(box(length, 0.22, width, M.wood, 0, -0.24, 0, 0.03));
  for (const z of [-width / 2 + 0.08, width / 2 - 0.08]) {
    g.add(box(length, 0.07, 0.07, M.woodDark, 0, 0.5, z, 0.02));
    for (let i = 0; i <= 4; i++) g.add(cyl(0.05, 0.05, 0.55, M.woodDark, -length / 2 + (i * length) / 4, -0.05, z, 6));
  }
  for (const z of [-width / 2 + 0.3, width / 2 - 0.3]) g.add(cyl(0.16, 0.16, 1.4, M.wood, 0, -1.6, z, 8));
  return g;
}

/** Petite voiture (pour les ponts), dans l'axe X ; `color` = carrosserie. */
export function createCar(color: number): THREE.Group {
  const g = new THREE.Group();
  const paint = phys({ color, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  g.add(box(0.9, 0.26, 0.46, paint, 0, 0.1, 0, 0.08));
  g.add(box(0.48, 0.2, 0.4, M.glass, -0.05, 0.34, 0, 0.06));
  for (const [x, z] of [[-0.28, -0.22], [0.28, -0.22], [-0.28, 0.22], [0.28, 0.22]]) {
    const w = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), M.tire, x, 0.1, z);
    w.rotation.x = Math.PI / 2;
    g.add(w);
  }
  g.traverse((o) => (o.castShadow = false));
  return g;
}

/** Petit bateau qui fait le tour de la ville, dans l'axe X. */
export function createBoat(color: number): THREE.Group {
  const g = new THREE.Group();
  const hull = phys({ color, roughness: 0.35, clearcoat: 0.7 });
  const shape = new THREE.Shape();
  shape.moveTo(-0.9, -0.35);
  shape.lineTo(0.55, -0.35);
  shape.quadraticCurveTo(1.05, 0, 0.55, 0.35);
  shape.lineTo(-0.9, 0.35);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, hull, 0, 0.3, 0);
  g.add(m);
  g.add(box(0.5, 0.3, 0.45, M.white, -0.25, 0.3, 0, 0.05));
  g.add(box(0.48, 0.1, 0.4, M.glass, -0.25, 0.48, 0, 0.03));
  g.traverse((o) => (o.castShadow = false));
  return g;
}

/** Silhouette de supporter (corps + tête), pour une foule instanciée. */
export function fanGeometry(): THREE.BufferGeometry {
  const body = new THREE.CapsuleGeometry(0.09, 0.2, 3, 8);
  body.translate(0, 0.2, 0);
  const head = new THREE.SphereGeometry(0.075, 10, 8);
  head.translate(0, 0.45, 0);
  const merged = new THREE.BufferGeometry();
  const parts = [body.toNonIndexed(), head.toNonIndexed()];
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p of parts) {
    pos.push(...(p.getAttribute('position').array as Float32Array));
    nor.push(...(p.getAttribute('normal').array as Float32Array));
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return merged;
}
