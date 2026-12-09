import * as THREE from 'three';
import { createRandom } from '../utils/random';

/**
 * Textures dessinées à la volée dans des canvas : pas de fichier image à charger,
 * et un rendu « fait main » proche de la référence (bois chaud, pierre moussue).
 */

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void;

const cache = new Map<string, THREE.CanvasTexture>();

function make(key: string, size: number, paint: Painter, repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  const cacheKey = `${key}:${repeat.join('x')}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  paint(ctx, size, size, createRandom(key.length * 7919 + size));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  cache.set(cacheKey, tex);
  return tex;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, amount: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const v = rnd() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${rnd() * amount})`;
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

function blotches(ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, color: string, count: number, maxR: number, yBias = 0): void {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w;
    const y = yBias > 0 ? h - Math.pow(rnd(), yBias) * h : rnd() * h;
    const r = 4 + rnd() * maxR;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export function woodPlanks(repeat: [number, number] = [1, 1], tint = 0): THREE.CanvasTexture {
  return make(`wood${tint}`, 512, (ctx, w, h, rnd) => {
    const planks = 8;
    const pw = w / planks;
    for (let i = 0; i < planks; i++) {
      let y = 0;
      while (y < h) {
        const len = 140 + rnd() * 260;
        const l = 44 + rnd() * 12 + tint;
        ctx.fillStyle = `hsl(${26 + rnd() * 6}, ${52 + rnd() * 10}%, ${l}%)`;
        ctx.fillRect(i * pw, y, pw, len);
        for (let g = 0; g < 14; g++) {
          ctx.strokeStyle = `rgba(90,45,15,${0.06 + rnd() * 0.12})`;
          ctx.lineWidth = 0.6 + rnd() * 1.2;
          const gx = i * pw + rnd() * pw;
          ctx.beginPath();
          ctx.moveTo(gx, y);
          ctx.bezierCurveTo(gx + rnd() * 4 - 2, y + len / 3, gx + rnd() * 4 - 2, y + (2 * len) / 3, gx, y + len);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(60,28,8,0.75)';
        ctx.fillRect(i * pw, y, pw, 2);
        y += len;
      }
      ctx.fillStyle = 'rgba(55,25,8,0.85)';
      ctx.fillRect(i * pw, 0, 3, h);
      ctx.fillStyle = 'rgba(255,220,170,0.18)';
      ctx.fillRect(i * pw + 3, 0, 2, h);
    }
    noise(ctx, w, h, rnd, 0.08, 9000);
  }, repeat);
}

export function stone(repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  return make('stone', 512, (ctx, w, h, rnd) => {
    ctx.fillStyle = '#9a8f98';
    ctx.fillRect(0, 0, w, h);
    blotches(ctx, w, h, rnd, 'rgba(120,100,125,0.35)', 60, 60);
    blotches(ctx, w, h, rnd, 'rgba(200,190,200,0.35)', 40, 40);
    blotches(ctx, w, h, rnd, 'rgba(150,140,40,0.45)', 90, 34, 2.2);
    blotches(ctx, w, h, rnd, 'rgba(110,120,30,0.35)', 60, 20, 3);
    ctx.strokeStyle = 'rgba(235,230,235,0.35)';
    for (let i = 0; i < 18; i++) {
      ctx.lineWidth = 0.8 + rnd();
      ctx.beginPath();
      let x = rnd() * w;
      let y = rnd() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += rnd() * 50 - 25;
        y += rnd() * 50 - 25;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    noise(ctx, w, h, rnd, 0.12, 14000);
  }, repeat);
}

/** Dalle de pavé : une texture = une case de la grille, avec un joint sombre au bord. */
export function pavement(repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  return make('pavement', 256, (ctx, w, h, rnd) => {
    ctx.fillStyle = '#b9ad98';
    ctx.fillRect(0, 0, w, h);
    const n = 4;
    const s = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const l = 62 + rnd() * 10;
        ctx.fillStyle = `hsl(38, 14%, ${l}%)`;
        ctx.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      }
    }
    blotches(ctx, w, h, rnd, 'rgba(90,80,60,0.18)', 20, 30);
    noise(ctx, w, h, rnd, 0.1, 5000);
    ctx.strokeStyle = 'rgba(60,50,40,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h);
  }, repeat);
}

export function courtAsphalt(): THREE.CanvasTexture {
  return make('court', 1024, (ctx, w, h, rnd) => {
    ctx.fillStyle = '#3f4a57';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, rnd, 0.18, 40000);
    blotches(ctx, w, h, rnd, 'rgba(20,25,30,0.25)', 30, 80);
    const m = 70;
    const cx = w / 2;
    const cy = h / 2;
    // Raquettes peintes en orange
    ctx.fillStyle = '#c8602a';
    ctx.fillRect(m, cy - 120, 240, 240);
    ctx.fillRect(w - m - 240, cy - 120, 240, 240);
    ctx.beginPath();
    ctx.arc(cx, cy, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,240,230,0.92)';
    ctx.lineWidth = 9;
    ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
    ctx.beginPath();
    ctx.moveTo(cx, m);
    ctx.lineTo(cx, h - m);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 110, 0, Math.PI * 2);
    ctx.stroke();
    for (const side of [0, 1]) {
      const x0 = side === 0 ? m : w - m;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? m : w - m - 240, cy - 120, 240, 240);
      ctx.beginPath();
      ctx.arc(x0 + dir * 240, cy, 120, side === 0 ? -Math.PI / 2 : Math.PI / 2, side === 0 ? Math.PI / 2 : (3 * Math.PI) / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0 + dir * 50, cy, 330, side === 0 ? -1.2 : Math.PI - 1.2, side === 0 ? 1.2 : Math.PI + 1.2);
      ctx.stroke();
    }
    noise(ctx, w, h, rnd, 0.12, 20000);
  });
}

export function brick(repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  return make('brick', 512, (ctx, w, h, rnd) => {
    ctx.fillStyle = '#c9b49a';
    ctx.fillRect(0, 0, w, h);
    const bh = 32;
    const bw = 85;
    for (let row = 0; row < h / bh; row++) {
      const off = row % 2 === 0 ? 0 : bw / 2;
      for (let x = -bw; x < w + bw; x += bw) {
        ctx.fillStyle = `hsl(${10 + rnd() * 10}, ${45 + rnd() * 15}%, ${32 + rnd() * 10}%)`;
        ctx.fillRect(x + off + 3, row * bh + 3, bw - 6, bh - 6);
      }
    }
    blotches(ctx, w, h, rnd, 'rgba(40,20,10,0.2)', 30, 40);
    noise(ctx, w, h, rnd, 0.12, 12000);
  }, repeat);
}

export function stripes(c1: string, c2: string, count = 8): THREE.CanvasTexture {
  return make(`stripes${c1}${c2}${count}`, 256, (ctx, w, h, rnd) => {
    const s = w / count;
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(i * s, 0, s, h);
    }
    noise(ctx, w, h, rnd, 0.08, 3000);
  });
}

export function metalRoof(repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  return make('roof', 256, (ctx, w, h, rnd) => {
    for (let i = 0; i < 16; i++) {
      const g = ctx.createLinearGradient(i * 16, 0, i * 16 + 16, 0);
      g.addColorStop(0, '#6c7a80');
      g.addColorStop(0.5, '#a9b5b8');
      g.addColorStop(1, '#5d6a70');
      ctx.fillStyle = g;
      ctx.fillRect(i * 16, 0, 16, h);
    }
    blotches(ctx, w, h, rnd, 'rgba(120,70,30,0.25)', 20, 30, 2);
    noise(ctx, w, h, rnd, 0.1, 4000);
  }, repeat);
}

export function basketball(): THREE.CanvasTexture {
  return make('ball', 512, (ctx, w, h, rnd) => {
    ctx.fillStyle = '#d86a24';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, rnd, 0.25, 30000);
    ctx.strokeStyle = '#2a160c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 4, 0);
    ctx.lineTo(w / 4, h);
    ctx.moveTo((3 * w) / 4, 0);
    ctx.lineTo((3 * w) / 4, h);
    ctx.stroke();
    for (const cx of [0, w / 2, w]) {
      ctx.beginPath();
      ctx.ellipse(cx, h / 2, w / 7, h / 2.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

/** Grand dégradé radial pour le fond, façon studio photo (centre clair, bords sombres). */
export function backdrop(): THREE.CanvasTexture {
  return make('backdrop', 1024, (ctx, w, h, rnd) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#d6cfae');
    g.addColorStop(0.3, '#a09c7c');
    g.addColorStop(0.62, '#4f4f40');
    g.addColorStop(1, '#2c2d27');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, rnd, 0.04, 20000);
  });
}

const signCache = new Map<string, THREE.CanvasTexture>();

/**
 * Enseigne de boutique : un nom en lettres capitales sur un fond uni, avec un liseré.
 * Les marques sont inventées pour le jeu (aucune vraie marque).
 */
export function sign(text: string, bg: string, fg: string, opts: { ratio?: number; italic?: boolean; edge?: string; size?: number } = {}): THREE.CanvasTexture {
  const ratio = opts.ratio ?? 4;
  const key = `${text}|${bg}|${fg}|${ratio}|${opts.italic}|${opts.edge}|${opts.size}`;
  const hit = signCache.get(key);
  if (hit) return hit;
  const h = 128;
  const w = Math.round(h * ratio);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const font = (px: number) => `${opts.italic ? 'italic ' : ''}800 ${px}px "Barlow Condensed", "Arial Narrow", "Liberation Sans Narrow", sans-serif`;
  const paint = () => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (opts.edge) {
      ctx.strokeStyle = opts.edge;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, w - 20, h - 20);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let px = opts.size ?? 84;
    ctx.font = font(px);
    while (ctx.measureText(text).width > w - 36 && px > 20) {
      px -= 4;
      ctx.font = font(px);
    }
    ctx.fillText(text, w / 2, h / 2 + 4);
  };
  paint();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // La police du jeu arrive parfois après le premier dessin : on repeint l'enseigne dès qu'elle est prête.
  if (typeof document !== 'undefined' && document.fonts && !document.fonts.check(font(40))) {
    document.fonts.load(font(40)).then(() => {
      paint();
      tex.needsUpdate = true;
    }, () => {});
  }
  signCache.set(key, tex);
  return tex;
}

/** Tableau tactique sur l'écran de la salle vidéo : croix, ronds et flèches. */
export function playbook(): THREE.CanvasTexture {
  return make('playbook', 256, (ctx, w, h) => {
    ctx.fillStyle = '#123a4f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.beginPath();
    ctx.arc(w / 2, h - 14, 60, Math.PI, 0);
    ctx.stroke();
    ctx.strokeRect(w / 2 - 34, h - 90, 68, 76);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#7ef0c4';
    for (const [x, y] of [[70, 70], [180, 60], [128, 120]]) {
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 12);
      ctx.lineTo(x + 12, y + 12);
      ctx.moveTo(x + 12, y - 12);
      ctx.lineTo(x - 12, y + 12);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffb36b';
    for (const [x, y] of [[90, 150], [170, 150], [128, 190]]) {
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(70, 85);
    ctx.quadraticCurveTo(80, 160, 118, 185);
    ctx.moveTo(180, 75);
    ctx.lineTo(150, 125);
    ctx.stroke();
  });
}

/** Façade peinte (formes de couleur, coulures) pour la boutique de streetwear. */
export function graffiti(): THREE.CanvasTexture {
  return make('graffiti', 256, (ctx, w, h, rnd) => {
    ctx.fillStyle = '#8d9095';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, rnd, 0.15, 6000);
    const colors = ['#e2397f', '#f2c230', '#23b5c9', '#1d1f24', '#7ad84b'];
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      const x = rnd() * w;
      const y = 40 + rnd() * (h - 80);
      const r = 14 + rnd() * 30;
      ctx.ellipse(x, y, r * 1.6, r, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 2, y, 4, 20 + rnd() * 40);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(rnd() * w, rnd() * h);
      ctx.bezierCurveTo(rnd() * w, rnd() * h, rnd() * w, rnd() * h, rnd() * w, rnd() * h);
      ctx.stroke();
    }
  });
}
