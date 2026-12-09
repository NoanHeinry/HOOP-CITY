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
