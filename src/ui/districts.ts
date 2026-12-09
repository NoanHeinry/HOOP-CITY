import * as THREE from 'three';
import type { Game } from '../core/game';
import type { DistrictId } from '../data/buildings';
import { formatNumber } from '../utils/format';
import { ICON } from './icons';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Étiquettes des quartiers encore fermés : nom, avantage, conditions et bouton de déblocage.
 * Cachées par défaut : une seule s'affiche, quand le joueur clique sur le terrain bloqué.
 * Elle suit la caméra (position projetée à l'écran).
 */
export class DistrictTags {
  private readonly layer: HTMLDivElement;
  private readonly tags = new Map<DistrictId, HTMLDivElement>();
  private readonly anchors = new Map<DistrictId, THREE.Vector3>();
  private game: Game;
  private lastKey = '';
  /** Quartier dont l'étiquette est ouverte (un seul à la fois). */
  private shown: DistrictId | null = null;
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
      if ((e.target as HTMLElement).closest('[data-close]')) {
        this.hide();
        return;
      }
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-unlock]');
      if (btn && !btn.disabled) this.onUnlock(btn.dataset.unlock as DistrictId);
    });
    this.layer.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  setGame(game: Game): void {
    this.game = game;
    this.shown = null;
    this.lastKey = '';
  }

  /** Ouvre l'étiquette d'un quartier fermé (après un clic sur son terrain). Renvoie false s'il est déjà ouvert. */
  show(id: DistrictId): boolean {
    if (!this.tags.has(id) || this.game.state.districts.includes(id)) return false;
    this.shown = id;
    this.lastKey = '';
    this.refresh();
    return true;
  }

  hide(): void {
    if (this.shown === null) return;
    this.shown = null;
    this.lastKey = '';
    this.refresh();
  }

  get open(): boolean {
    return this.shown !== null;
  }

  /** Contenu des étiquettes (seulement s'il a changé). */
  refresh(): void {
    const list = this.game.districts().filter((d) => d.def.id !== 'centre');
    const key = this.shown + ';' + list.map((d) => `${d.def.id}:${d.status.unlocked}:${d.status.missing.join('|')}`).join(';');
    if (key === this.lastKey) return;
    this.lastKey = key;
    for (const { def, status } of list) {
      const tag = this.tags.get(def.id)!;
      if (status.unlocked && this.shown === def.id) this.shown = null;
      tag.hidden = status.unlocked || this.shown !== def.id;
      if (tag.hidden) continue;
      tag.innerHTML = `<button class="x" data-close aria-label="Fermer">×</button><span class="lock">${ICON.lock(14)}</span>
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
