import { BUILDINGS, type BuildingId } from '../data/buildings';
import type { LightPreset } from '../render/scene';

export type Tool = BuildingId | 'demolish' | null;

export interface ToolbarCallbacks {
  onTool: (tool: Tool) => void;
  onPreset: (preset: LightPreset) => void;
}

/** Interface HTML par-dessus la scène 3D : barre de construction, ambiance, aide. */
export class Toolbar {
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly counter: HTMLElement;
  private tool: Tool = null;
  private readonly cb: ToolbarCallbacks;

  constructor(root: HTMLElement, cb: ToolbarCallbacks) {
    this.cb = cb;
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="hud-title"><strong>Hoop City</strong><span>Prototype visuel · J0</span><span id="count">0 bâtiment</span></div>
       <div class="hud-presets"><button data-preset="day" class="on">Jour</button><button data-preset="sunset">Coucher de soleil</button><button data-preset="night">Nuit</button></div>
       <div class="hud-help">Clic : construire · Glisser : déplacer · Clic droit + glisser : tourner · Molette : zoom · R : pivoter · Échap : annuler</div>
       <div class="hud-bar"></div>`,
    );
    this.counter = root.querySelector('#count')!;
    const bar = root.querySelector('.hud-bar')!;
    for (const b of BUILDINGS) {
      const btn = document.createElement('button');
      btn.innerHTML = `<strong>${b.name}</strong><small>${b.size} × ${b.size}</small>`;
      btn.title = b.description;
      btn.onclick = () => this.select(this.tool === b.id ? null : b.id);
      bar.appendChild(btn);
      this.buttons.set(b.id, btn);
    }
    const demolish = document.createElement('button');
    demolish.className = 'danger';
    demolish.innerHTML = '<strong>Démolir</strong><small>clic sur un bâtiment</small>';
    demolish.onclick = () => this.select(this.tool === 'demolish' ? null : 'demolish');
    bar.appendChild(demolish);
    this.buttons.set('demolish', demolish);

    root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.onclick = () => {
        root.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('on'));
        btn.classList.add('on');
        cb.onPreset(btn.dataset.preset as LightPreset);
      };
    });
  }

  select(tool: Tool): void {
    this.tool = tool;
    this.buttons.forEach((btn, id) => btn.classList.toggle('on', id === tool));
    this.cb.onTool(tool);
  }

  setCount(n: number): void {
    this.counter.textContent = `${n} bâtiment${n > 1 ? 's' : ''}`;
  }
}
