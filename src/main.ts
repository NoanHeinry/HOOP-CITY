import * as THREE from 'three';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './style.css';
import { Game } from './core/game';
import { BUILDINGS, getBuilding } from './data/buildings';
import { CityView } from './render/cityView';
import { World, type Quality } from './render/scene';
import { renderThumbnails } from './render/thumbnails';
import { clearLocal, exportSave, importSave, loadLocal, saveLocal } from './save/save';
import { FranchisePanel } from './ui/franchise';
import { Toolbar, type Tool } from './ui/toolbar';
import { formatNumber } from './utils/format';

const TICK = 0.1; // le noyau avance par pas fixes de 100 ms
const AUTOSAVE_MS = 30_000;
const app = document.querySelector<HTMLDivElement>('#app')!;

const QUALITY_KEY = 'hoop-city-quality';
const savedQuality = (() => {
  try {
    return localStorage.getItem(QUALITY_KEY) as Quality | null;
  } catch {
    return null;
  }
})();
const world = new World(app, savedQuality ?? 'low');
app.insertAdjacentHTML('beforeend', '<div class="vignette"></div>');
const loaded = loadLocal();
let game = new Game(loaded?.state);
let speed = 1;
const city = new CityView(world.scene, game.grid.width, game.grid.depth);
city.onChange = (shadows) => world.invalidate(shadows);

let tool: Tool = null;
let rotation = 0;
const pointer = new THREE.Vector2();
let pointerInside = false;
let downAt: { x: number; y: number } | null = null;

function showCity(): void {
  city.clear();
  for (const p of game.state.placements) city.add(p, false);
}

function save(): void {
  const ok = saveLocal(game.state);
  toolbar.setSaved(ok ? `Sauvegardé à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Sauvegarde indisponible dans ce navigateur : pense à exporter');
}

function startGame(next: Game): void {
  game = next;
  franchise.setGame(game);
  showCity();
  toolbar.refresh(game);
  save();
}

const toolbar = new Toolbar(app, {
  onTool: (t) => {
    tool = t;
    city.showGhost(null);
    city.hideHighlight();
    refreshHover();
  },
  onPreset: (p) => world.setPreset(p),
  onQuality: (q) => {
    world.setQuality(q);
    try {
      localStorage.setItem(QUALITY_KEY, q);
    } catch {
      /* réglage non mémorisé */
    }
  },
  quality: savedQuality ?? 'low',
  onExport: () => exportSave(game.state),
  onImport: (code) => {
    try {
      startGame(new Game(importSave(code)));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Code invalide';
    }
  },
  onReset: () => {
    clearLocal();
    startGame(new Game());
    toolbar.toast('Nouvelle partie : commence par un stand de snacks', 'good');
  },
  onFranchise: () => franchise.toggle(),
});

const franchise = new FranchisePanel(
  app,
  game,
  () => {
    const gain = game.trophiesIfRelocating();
    toolbar.confirm(
      'Déménager la franchise ?',
      `Ta ville, ton argent, tes fans et ton équipe repartent de zéro. Tu gagnes ${gain} trophée${gain > 1 ? 's' : ''} à dépenser en bonus permanents.`,
      'Déménager',
      () => {
        game.relocate();
        showCity();
        save();
        toolbar.toast(`Nouvelle ville ! +${gain} trophée${gain > 1 ? 's' : ''}`, 'good');
      },
    );
  },
  (text, kind) => toolbar.toast(text, kind),
);

/** Affiche les événements du jeu (matchs, objectifs…) sous forme de messages. */
function showEvents(): void {
  for (const e of game.events.splice(0)) {
    if (e.kind === 'match') {
      const r = e.result;
      const score = r.home === 0 ? `${r.homeScore}-${r.awayScore}` : `${r.awayScore}-${r.homeScore}`;
      toolbar.toast(`${e.won ? 'Victoire' : 'Défaite'} ${score} contre les ${e.opponent} · +${formatNumber(e.rewardFans)} fans`, e.won ? 'good' : 'bad');
    } else if (e.kind === 'objective') {
      toolbar.toast(`Objectif atteint : ${e.text}${e.reward ? ` · +${formatNumber(e.reward)} $` : ''}`, 'good');
    } else {
      toolbar.toast(e.text, 'good');
    }
  }
}

if (loaded && loaded.away > 60) {
  const g = game.applyOffline(loaded.away);
  if (g.dollars > 0 || g.fans > 0) toolbar.showOffline(g.seconds, g.dollars, g.fans);
}

// Mode debug : ajoute #debug à l'adresse, ou Maj + D.
function toggleDebug(): void {
  let panel = document.querySelector<HTMLElement>('.debug');
  if (panel) {
    panel.remove();
    speed = 1;
    return;
  }
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="debug"><strong>Debug</strong><button data-d="money">+1 M $</button><button data-d="fans">+10 k fans</button><button data-d="speed">Vitesse ×1</button><button data-d="match">Jouer un match</button><button data-d="season">Finir la saison</button></div>`,
  );
  panel = document.querySelector<HTMLElement>('.debug')!;
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.d === 'money') game.state.dollars += 1e6;
    if (b.dataset.d === 'fans') game.state.fans += 1e4;
    if (b.dataset.d === 'speed') {
      speed = speed === 1 ? 10 : speed === 10 ? 100 : 1;
      b.textContent = `Vitesse ×${speed}`;
    }
    if (b.dataset.d === 'match') game.playMatch();
    if (b.dataset.d === 'season') for (let i = 0; i < 20 && game.state.season && game.state.season.phase !== 'terminée'; i++) game.playMatch();
    game.revision++;
    toolbar.refresh(game);
  });
}
if (location.hash === '#debug') toggleDebug();

showCity();
toolbar.refresh(game);
// Photos 3D des bâtiments, rendues une fois juste après le premier affichage.
setTimeout(() => toolbar.setThumbnails(renderThumbnails(BUILDINGS.map((b) => b.id))), 50);
if (game.state.placements.length === 0) toolbar.toast('Construis un stand de snacks pour gagner tes premiers dollars', 'info');

function refreshHover(): void {
  if (!pointerInside || tool === null) {
    city.hideGhost();
    city.hideHighlight();
    return;
  }
  if (tool === 'demolish') {
    const cell = city.pick(pointer, world.camera, 1);
    const target = cell ? game.grid.at(cell.cellX, cell.cellZ) : null;
    if (target) city.showHighlight(target.x, target.z, target.size, true);
    else city.hideHighlight();
    return;
  }
  const size = getBuilding(tool).size;
  const cell = city.pick(pointer, world.camera, size);
  if (!cell) {
    city.hideGhost();
    city.hideHighlight();
    return;
  }
  const ok = game.grid.canPlace(cell.x, cell.z, size) && game.canAfford(tool);
  city.showGhost(tool, cell.x, cell.z, size, rotation, ok);
  city.showHighlight(cell.x, cell.z, size, !ok);
}

function act(): void {
  if (tool === null) return;
  if (tool === 'demolish') {
    const cell = city.pick(pointer, world.camera, 1);
    const target = cell ? game.grid.at(cell.cellX, cell.cellZ) : null;
    const res = target ? game.demolish(target.id) : null;
    if (res) {
      city.remove(res.placement);
      toolbar.toast(`Démoli : +${formatNumber(res.refund)} $`, 'info');
    }
  } else {
    const size = getBuilding(tool).size;
    const cell = city.pick(pointer, world.camera, size);
    if (!cell) return;
    const cost = game.nextCost(tool);
    const res = game.build(tool, cell.x, cell.z, rotation);
    if (res.ok) {
      city.add(res.placement);
      toolbar.toast(`${getBuilding(tool).name} : −${formatNumber(cost)} $`, 'good');
    } else if (res.reason === 'money') {
      toolbar.toast(`Il manque ${formatNumber(cost - game.state.dollars)} $`, 'bad');
    } else if (res.reason === 'space') {
      toolbar.toast('Pas assez de place ici', 'bad');
    }
  }
  toolbar.refresh(game);
  refreshHover();
}

const canvas = world.renderer.domElement;
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  pointerInside = true;
  refreshHover();
});
canvas.addEventListener('pointerleave', () => {
  pointerInside = false;
  refreshHover();
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 0) downAt = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  // Un clic (et non un glissé pour déplacer la vue) construit ou démolit.
  if (e.button === 0 && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6) act();
  downAt = null;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).closest?.('textarea, input')) return;
  if (e.key === 'r' || e.key === 'R') {
    rotation = (rotation + 1) % 4;
    refreshHover();
  }
  if (e.key === 'Escape') {
    toolbar.select(null);
    toolbar.toggleTray(false);
    franchise.toggle(false);
  }
  if (e.key === 'D' && e.shiftKey) toggleDebug();
});
world.controls.addEventListener('change', refreshHover);
window.addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
});
setInterval(save, AUTOSAVE_MS);

let last = performance.now();
let acc = 0;
let uiAcc = 0;
function loop(now: number): void {
  // Pas de temps fixe : la simulation ne dépend pas du nombre d'images par seconde.
  acc += Math.min((now - last) / 1000, 1) * speed;
  uiAcc += now - last;
  last = now;
  while (acc >= TICK) {
    game.tick(TICK);
    acc -= TICK;
  }
  if (uiAcc > 200) {
    toolbar.refresh(game);
    franchise.refresh();
    showEvents();
    if (tool && tool !== 'demolish') refreshHover();
    uiAcc = 0;
  }
  city.update(now);
  world.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
