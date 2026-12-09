import * as THREE from 'three';
import type { Game } from '../core/game';
import type { DistrictId } from '../data/buildings';
import { formatNumber } from '../utils/format';
import { ICON } from './icons';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Étiquettes posées sur les quartiers encore fermés : nom, avantage, conditions et bouton de déblocage.
 * Elles suivent la caméra (position projetée à l'écran).
 */
export class DistrictTags {
  private readonly layer: HTMLDivElement;
  private readonly tags = new Map<DistrictId, HTMLDivElement>();
  private readonly anchors = new Map<DistrictId, THREE.Vector3>();
  private game: Game;
  private lastKey = '';
  private readonly onUnlock: (id: DistrictId) => void;

  constructor(root: HTMLElement, game: Game, anchor: (id: DistrictId) => THREE.Vector3, onUnlock: (id: DistrictId) => void) {
    this.game = game;
    this.onUnlock = onUnlock;
    this.layer = document.createElement('div');
    this.layer.className = 'district-layer';
    root.appendChild(this.layer);
    for (const { def } of game.districts()) {
      if (def.id === 'centre') continue;
      const tag = document.createElement('div');
      tag.className = 'district-tag';
      tag.dataset.id = def.id;
      this.layer.appendChild(tag);
      this.tags.set(def.id, tag);
      this.anchors.set(def.id, anchor(def.id).setY(1.2));
    }
    this.layer.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-unlock]');
      if (btn && !btn.disabled) this.onUnlock(btn.dataset.unlock as DistrictId);
    });
  }

  setGame(game: Game): void {
    this.game = game;
    this.lastKey = '';
  }

  /** Contenu des étiquettes (seulement s'il a changé). */
  refresh(): void {
    const list = this.game.districts().filter((d) => d.def.id !== 'centre');
    const key = list.map((d) => `${d.def.id}:${d.status.unlocked}:${d.status.missing.join('|')}`).join(';');
    if (key === this.lastKey) return;
    this.lastKey = key;
    for (const { def, status } of list) {
      const tag = this.tags.get(def.id)!;
      tag.hidden = status.unlocked;
      if (status.unlocked) continue;
      tag.innerHTML = `<span class="lock">${ICON.lock(14)}</span>
        <small>Quartier à débloquer</small><b>${esc(def.name)}</b><p>${esc(def.description)}</p>
        <button class="cta" data-unlock="${def.id}" ${status.canUnlock ? '' : 'disabled'}>${
          status.canUnlock ? `Débloquer · ${formatNumber(def.cost)} $` : `Manque : ${esc(status.missing.join(', '))}`
        }</button>`;
    }
  }

  /** Replace les étiquettes à l'écran (à chaque mouvement de caméra). */
  place(camera: THREE.Camera, width: number, height: number): void {
    const v = new THREE.Vector3();
    this.tags.forEach((tag, id) => {
      if (tag.hidden) return;
      v.copy(this.anchors.get(id)!).project(camera);
      const off = v.z > 1 || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2;
      tag.style.visibility = off ? 'hidden' : 'visible';
      // L'étiquette reste entièrement à l'écran, même quand son quartier est au bord.
      const w = tag.offsetWidth;
      const h = tag.offsetHeight;
      const x = Math.min(Math.max(((v.x + 1) / 2) * width, w / 2 + 12), width - w / 2 - 12);
      const y = Math.min(Math.max(((1 - v.y) / 2) * height, h + 70), height - 110);
      tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    });
  }
}
