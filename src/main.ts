import * as THREE from 'three';
import './style.css';
import { Game } from './core/game';
import { getBuilding } from './data/buildings';
import { CityView } from './render/cityView';
import { World } from './render/scene';
import { clearLocal, exportSave, importSave, loadLocal, saveLocal } from './save/save';
import { Toolbar, type Tool } from './ui/toolbar';
import { formatNumber } from './utils/format';

const TICK = 0.1; // le noyau avance par pas fixes de 100 ms
const AUTOSAVE_MS = 30_000;
const app = document.querySelector<HTMLDivElement>('#app')!;

const world = new World(app);
let game = new Game(loadLocal() ?? undefined);
const city = new CityView(world.scene, game.grid.width, game.grid.depth);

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
});

showCity();
toolbar.refresh(game);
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
  if (e.key === 'r' || e.key === 'R') {
    rotation = (rotation + 1) % 4;
    refreshHover();
  }
  if (e.key === 'Escape') toolbar.select(null);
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
  acc += Math.min((now - last) / 1000, 1);
  uiAcc += now - last;
  last = now;
  while (acc >= TICK) {
    game.tick(TICK);
    acc -= TICK;
  }
  if (uiAcc > 200) {
    toolbar.refresh(game);
    if (tool && tool !== 'demolish') refreshHover();
    uiAcc = 0;
  }
  city.update(now);
  world.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
