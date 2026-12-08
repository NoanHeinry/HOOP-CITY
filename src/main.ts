import * as THREE from 'three';
import './style.css';
import { CityGrid } from './core/grid';
import { getBuilding, type BuildingId } from './data/buildings';
import { CityView } from './render/cityView';
import { World } from './render/scene';
import { Toolbar, type Tool } from './ui/toolbar';

const GRID = 10;
const app = document.querySelector<HTMLDivElement>('#app')!;

const grid = new CityGrid(GRID, GRID);
const world = new World(app);
const city = new CityView(world.scene, GRID, GRID);

let tool: Tool = null;
let rotation = 0;
const pointer = new THREE.Vector2();
let pointerInside = false;
let downAt: { x: number; y: number } | null = null;

const toolbar = new Toolbar(app, {
  onTool: (t) => {
    tool = t;
    city.showGhost(null);
    city.hideHighlight();
    refreshHover();
  },
  onPreset: (p) => world.setPreset(p),
});

// Une petite ville de départ pour juger du rendu dès l'ouverture.
const starter: [BuildingId, number, number, number][] = [
  ['arena', 4, 3, 0], ['playground', 1, 1, 0], ['gym', 7, 6, 0], ['snack', 4, 6, 0], ['shop', 5, 6, 0],
  ['snack', 7, 2, 1], ['tree', 0, 8, 0], ['tree', 1, 9, 0], ['tree', 3, 0, 0], ['tree', 9, 0, 0],
  ['tree', 2, 6, 0], ['playground', 1, 3, 0], ['tree', 8, 3, 0], ['shop', 3, 7, 0],
];
for (const [id, x, z, r] of starter) {
  const p = grid.place(id, x, z, getBuilding(id).size, r);
  if (p) city.add(p, false);
}
toolbar.setCount(grid.count);

function refreshHover(): void {
  if (!pointerInside || tool === null) {
    city.hideGhost();
    city.hideHighlight();
    return;
  }
  if (tool === 'demolish') {
    const cell = city.pick(pointer, world.camera, 1);
    const target = cell ? grid.at(cell.cellX, cell.cellZ) : null;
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
  const ok = grid.canPlace(cell.x, cell.z, size);
  city.showGhost(tool, cell.x, cell.z, size, rotation, ok);
  city.showHighlight(cell.x, cell.z, size, !ok);
}

function act(): void {
  if (tool === null) return;
  if (tool === 'demolish') {
    const cell = city.pick(pointer, world.camera, 1);
    const target = cell ? grid.at(cell.cellX, cell.cellZ) : null;
    if (target) {
      grid.remove(target.id);
      city.remove(target);
    }
  } else {
    const size = getBuilding(tool).size;
    const cell = city.pick(pointer, world.camera, size);
    const p = cell ? grid.place(tool, cell.x, cell.z, size, rotation) : null;
    if (p) city.add(p);
  }
  toolbar.setCount(grid.count);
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

function loop(now: number): void {
  city.update(now);
  world.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
