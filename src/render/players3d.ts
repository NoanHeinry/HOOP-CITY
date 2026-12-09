import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Player } from '../core/players';
import { lookOf, type Look } from '../ui/playerArt';

/*
 * Joueurs en 3D : personnage libre de droits de Kenney (CC0, « Animated Characters Protagonists »),
 * repeint pour chaque joueur (maillot des Hoopers, numéro, peau, cheveux) puis photographié
 * une fois dans une pose. Les cartes affichent ces photos.
 */

const TEX = 1024;

type Part = 'head' | 'torso' | 'hips' | 'thigh' | 'shin' | 'foot' | 'upperArm' | 'foreArm' | 'hand';

/** Partie du corps d'un os du squelette Kenney. */
function partOf(bone: string): Part {
  if (/Head|Neck/.test(bone)) return 'head';
  if (/Hand/.test(bone)) return 'hand';
  if (/ForeArm/.test(bone)) return 'foreArm';
  if (/Arm/.test(bone)) return 'upperArm';
  if (/UpLeg/.test(bone)) return 'thigh';
  if (/Toes|Foot/.test(bone)) return 'foot';
  if (/Leg/.test(bone)) return 'shin';
  if (/Hips/.test(bone)) return 'hips';
  return 'torso';
}

interface Kit {
  model: THREE.Group;
  clips: Record<string, THREE.AnimationClip>;
  /** Triangles de la texture (en pixels), rangés par partie du corps. */
  tris: Map<Part, number[][]>;
  baseSkin: HTMLImageElement;
}

let kitPromise: Promise<Kit> | null = null;

async function loadKit(): Promise<Kit> {
  const { CHARACTER_FILES: F } = await import('./characterAssets');
  const loader = new GLTFLoader();
  const parse = (buf: ArrayBuffer) => loader.parseAsync(buf, '');
  const [char, ...anims] = await Promise.all([F.character(), F.idle(), F.shoot(), F.jump()].map(parse));
  const clips: Record<string, THREE.AnimationClip> = {};
  for (const a of anims) for (const c of a.animations) if (!c.name.includes('Targeting')) clips[c.name.toLowerCase()] = c;
  const img = new Image();
  img.src = F.skin;
  await img.decode();

  // Chaque triangle reçoit la partie du corps de l'os qui le déforme le plus.
  const tris = new Map<Part, number[][]>();
  char.scene.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const g = mesh.geometry;
    const uv = g.getAttribute('uv');
    const si = g.getAttribute('skinIndex');
    const sw = g.getAttribute('skinWeight');
    const bones = mesh.skeleton.bones.map((b) => partOf(b.name));
    const index = g.index ? Array.from(g.index.array) : [...Array(uv.count).keys()];
    for (let t = 0; t < index.length; t += 3) {
      const score = new Map<Part, number>();
      const pts: number[] = [];
      for (let k = 0; k < 3; k++) {
        const v = index[t + k];
        pts.push(uv.getX(v) * TEX, uv.getY(v) * TEX);
        for (let j = 0; j < 4; j++) {
          const p = bones[si.getComponent(v, j)];
          score.set(p, (score.get(p) ?? 0) + sw.getComponent(v, j));
        }
      }
      const part = [...score.entries()].sort((a, b) => b[1] - a[1])[0][0];
      if (!tris.has(part)) tris.set(part, []);
      tris.get(part)!.push(pts);
    }
  });
  return { model: char.scene, clips, tris, baseSkin: img };
}

const kit = () => (kitPromise ??= loadKit());

const hexToRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Visage du personnage de base, recoloré : teinte de peau et couleur de cheveux du joueur. */
function headLayer(k: Kit, look: Look): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = TEX;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(k.baseSkin, 0, 0);
  const data = g.getImageData(0, 0, 640, 500);
  const d = data.data;
  const skin = hexToRgb(look.skin[0]);
  const hair = hexToRgb(look.hair);
  // Couleurs de référence du personnage de base.
  const BASE_SKIN = [245, 147, 114];
  const BASE_HAIR = [78, 23, 18];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const dSkin = Math.abs(r - BASE_SKIN[0]) + Math.abs(gg - BASE_SKIN[1]) + Math.abs(b - BASE_SKIN[2]);
    const dHair = Math.abs(r - BASE_HAIR[0]) + Math.abs(gg - BASE_HAIR[1]) + Math.abs(b - BASE_HAIR[2]);
    if (r > 150 && r > gg && gg > b && dSkin < 160) {
      // Peau : on garde les nuances (ombres des joues, oreilles) en relatif.
      const f = (r + gg + b) / (BASE_SKIN[0] + BASE_SKIN[1] + BASE_SKIN[2]);
      d[i] = Math.min(255, skin[0] * f);
      d[i + 1] = Math.min(255, skin[1] * f);
      d[i + 2] = Math.min(255, skin[2] * f);
    } else if (dHair < 60) {
      d[i] = hair[0];
      d[i + 1] = hair[1];
      d[i + 2] = hair[2];
    }
  }
  g.putImageData(data, 0, 0);
  return c;
}

/** Maillot et short : aplat sombre, liserés vert-cyan, nom et numéro devant et derrière. */
function kitLayer(look: Look, team: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = TEX;
  const g = c.getContext('2d')!;
  const main = team ? '#10161b' : '#e9eef2';
  const ink = team ? '#ffffff' : '#10161b';
  g.fillStyle = main;
  g.fillRect(0, 0, TEX, TEX);
  const grad = g.createLinearGradient(0, 0, TEX, 0);
  grad.addColorStop(0, '#2ee66f');
  grad.addColorStop(1, '#21d2c9');
  // Liserés sur les côtés du maillot et du short.
  g.fillStyle = grad;
  g.fillRect(196, 480, 22, 544);
  g.fillRect(422, 480, 22, 544);
  for (let x = 611; x < TEX; x += 103) g.fillRect(x + 40, 760, 16, 264);
  // Encolure.
  g.fillRect(150, 764, 345, 10);
  const num = String(look.number);
  const text = (x: number, y: number, flip: boolean) => {
    g.save();
    g.translate(x, y);
    if (flip) g.rotate(Math.PI);
    g.textAlign = 'center';
    g.fillStyle = ink;
    g.font = '800 30px "Barlow Condensed", "Arial Narrow", sans-serif';
    if (team) g.fillText('HOOPERS', 0, -62);
    g.fillStyle = team ? grad : '#10161b';
    g.font = '800 100px "Barlow Condensed", "Arial Narrow", sans-serif';
    g.fillText(num, 0, 26);
    g.restore();
  };
  text(320, 880, false);
  text(320, 600, true);
  return c;
}

const SKIN_PARTS: Part[] = ['head', 'upperArm', 'foreArm', 'hand', 'shin'];

/** Texture complète du joueur, assemblée triangle par triangle selon la partie du corps. */
function paintPlayer(k: Kit, look: Look, team: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = TEX;
  const g = c.getContext('2d')!;
  const head = headLayer(k, look);
  const kitL = kitLayer(look, team);
  const fills: Record<Part, CanvasPattern | string> = {
    head: g.createPattern(head, 'no-repeat')!,
    torso: g.createPattern(kitL, 'no-repeat')!,
    hips: g.createPattern(kitL, 'no-repeat')!,
    thigh: g.createPattern(kitL, 'no-repeat')!,
    upperArm: look.skin[0],
    foreArm: look.skin[0],
    hand: look.skin[0],
    shin: look.skin[0],
    foot: '#f4f6f8',
  };
  // On peint d'abord la peau, puis les vêtements par-dessus (bords propres).
  const order: Part[] = [...SKIN_PARTS, 'foot', 'hips', 'thigh', 'torso'];
  for (const part of order) {
    const list = k.tris.get(part);
    if (!list) continue;
    g.fillStyle = fills[part];
    g.strokeStyle = fills[part];
    g.lineWidth = 3;
    g.lineJoin = 'round';
    for (const [ax, ay, bx, by, cx, cy] of list) {
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.lineTo(cx, cy);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }
  // Baskets : semelle et virgule de couleur.
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const POSES = [
  { clip: 'idle', t: 0.4 },
  { clip: 'shoot', t: 0.35 },
  { clip: 'jump', t: 0.45 },
];

/**
 * Photos 3D des joueurs (data URL PNG), rendues hors écran.
 * `team` : maillot des Hoopers (true) ou tenue d'agent libre (false).
 */
export async function renderPlayerPhotos(players: { player: Pick<Player, 'id'>; team: boolean }[], w = 300, h = 420): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!players.length) return out;
  const k = await kit();
  await Promise.race([document.fonts?.load('800 40px "Barlow Condensed"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => undefined);
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return out;
  }
  renderer.setSize(w, h, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
  key.position.set(3, 6, 5);
  const rim = new THREE.DirectionalLight(0xbff6ff, 2.2);
  rim.position.set(-4, 3, -4);
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x445060, 0.9));

  const camera = new THREE.PerspectiveCamera(24, w / h, 0.1, 100);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xe8701f, roughness: 0.55 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), ballMat);
  const seams = new THREE.Mesh(new THREE.TorusGeometry(0.341, 0.012, 6, 32), new THREE.MeshBasicMaterial({ color: 0x2a1206 }));
  const seams2 = seams.clone();
  seams2.rotation.y = Math.PI / 2;
  ball.add(seams, seams2);

  for (const { player, team } of players) {
    const look = lookOf(player);
    const model = SkeletonUtils.clone(k.model) as THREE.Group;
    const tex = paintPlayer(k, look, team);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).material = mat;
        o.frustumCulled = false;
      }
    });
    const pose = POSES[look.pose % POSES.length];
    const clip = k.clips[pose.clip] ?? Object.values(k.clips)[0];
    const mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(clip).play();
    mixer.setTime(pose.t * clip.duration);
    model.rotation.y = -0.55 + ((player.id * 37) % 11) / 20;
    scene.add(model);
    model.updateMatrixWorld(true);
    // Ballon dans la main droite.
    const hand = model.getObjectByName('RightHand');
    if (hand) {
      hand.add(ball);
      ball.position.set(0, 0.35, 0.25);
    }
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model, true);
    const center = box.getCenter(new THREE.Vector3());
    const height = box.getSize(new THREE.Vector3()).y;
    const dist = (height * 0.56) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(center.x, center.y + height * 0.08, center.z + dist);
    camera.lookAt(center.x, center.y + height * 0.02, center.z);
    renderer.render(scene, camera);
    out.set(`${player.id}:${team ? 1 : 0}`, renderer.domElement.toDataURL('image/png'));
    scene.remove(model);
    hand?.remove(ball);
    tex.dispose();
    mat.dispose();
  }
  scene.environment?.dispose();
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
