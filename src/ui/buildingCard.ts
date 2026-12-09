import type { Game } from '../core/game';
import type { Placement } from '../core/grid';
import { BALANCE, districtAt, getBuilding, type BuildingId } from '../data/buildings';
import { LEAGUES } from '../core/season';
import { formatNumber } from '../utils/format';
import { buildingIcon, ICON } from './icons';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface BuildingCardCallbacks {
  onLevel: (placementId: number) => void;
  onLevelAll: (id: BuildingId) => void;
  onClose: () => void;
}

/**
 * Fiche d'un bâtiment posé : s'ouvre au clic quand aucun outil n'est choisi.
 * Niveau, production, bonus, et boutons pour l'améliorer (lui seul ou tous ceux du même type).
 */
export class BuildingCard {
  readonly el: HTMLDivElement;
  placement: Placement | null = null;
  private thumbs = new Map<BuildingId, string>();
  private key = '';
  private readonly cb: BuildingCardCallbacks;

  constructor(root: HTMLElement, cb: BuildingCardCallbacks) {
    this.cb = cb;
    this.el = document.createElement('div');
    this.el.className = 'bld-card';
    this.el.hidden = true;
    root.appendChild(this.el);
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b || b.disabled || !this.placement) return;
      if (b.dataset.a === 'one') this.cb.onLevel(this.placement.id);
      if (b.dataset.a === 'all') this.cb.onLevelAll(this.placement.buildingId);
      if (b.dataset.a === 'close') this.cb.onClose();
    });
  }

  setThumbnails(thumbs: Map<BuildingId, string>): void {
    this.thumbs = thumbs;
    this.key = '';
  }

  show(game: Game, p: Placement): void {
    this.placement = p;
    this.key = '';
    this.el.hidden = false;
    this.refresh(game);
  }

  hide(): void {
    this.placement = null;
    this.el.hidden = true;
  }

  get open(): boolean {
    return this.placement !== null;
  }

  /** Redessine seulement si quelque chose d'utile a changé (niveau, argent suffisant ou pas…). */
  refresh(game: Game): void {
    const p = this.placement;
    if (!p) return;
    if (!game.state.placements.includes(p)) {
      this.cb.onClose();
      return;
    }
    const cost = game.levelUpCost(p.id);
    const all = game.levelUpAllCost(p.buildingId);
    const money = game.state.dollars;
    const key = [game.revision, p.level ?? 1, cost !== null && money >= cost, all.count && money >= all.cost, Math.floor(game.rates().multiplier * 100)].join('|');
    if (key === this.key) return;
    this.key = key;
    this.el.innerHTML = this.render(game, p, cost, all);
  }

  private render(game: Game, p: Placement, cost: number | null, all: { count: number; cost: number }): string {
    const def = getBuilding(p.buildingId);
    const level = p.level ?? 1;
    const max = game.maxLevel();
    const url = this.thumbs.get(def.id);
    const pic = url ? `<img src="${url}" width="64" height="64" alt="" draggable="false">` : buildingIcon(def.id, 32);
    const head = `<button class="x" data-a="close" aria-label="Fermer">×</button>
      <div class="bh"><i class="thumb">${pic}</i><div><small>${def.id === 'tree' ? 'Décoration' : `Niveau ${level} <span>/ ${max}</span>`}</small><b>${esc(def.name)}</b></div></div>`;
    if (def.id === 'tree') {
      return `${head}<p class="bd">Un peu de verdure : +10 % de fans aux playgrounds qui le touchent.</p>`;
    }

    const now = game.outputOf(p);
    const next = cost !== null ? game.outputOf(p, level + 1) : null;
    const line = (icon: string, unit: string, a: number, b: number | undefined) =>
      `<li>${icon}<b>${formatNumber(a)}</b><small>${unit}</small>${b !== undefined && b > a ? `<em>→ ${formatNumber(b)}</em>` : ''}</li>`;
    const prod: string[] = [];
    if (def.dollarsPerSec) prod.push(line(ICON.coins(14), '$/s', now.dollarsPerSec, next?.dollarsPerSec));
    if (def.fansPerSec) prod.push(line(ICON.fans(14), 'fans/s', now.fansPerSec, next?.fansPerSec));
    if (def.productionBonus) prod.push(`<li>${ICON.sparkles(14)}<b>+${Math.round(def.productionBonus * 100)} %</b><small>de toute la production</small></li>`);
    if (def.teamRating) prod.push(`<li>${ICON.trophy(14)}<b>+${def.teamRating}</b><small>à la note d'équipe</small></li>`);

    const bonus = game.bonusOf(p);
    const d = districtAt(p.x, p.z);
    const notes: string[] = [];
    if (bonus.bonus > 0) notes.push(`voisins +${Math.round(bonus.bonus * 100)} %`);
    if (d?.dollarsBonus && def.dollarsPerSec) notes.push(`${d.name} +${Math.round(d.dollarsBonus * 100)} %`);
    if (d?.fansBonus && def.fansPerSec) notes.push(`${d.name} +${Math.round(d.fansBonus * 100)} %`);
    const brand = game.brandBonusOf(p);
    if (brand.bonus > 0) notes.push(`${p.buildingId === game.state.sponsor ? 'équipementier, ' : ''}marque +${Math.round(brand.bonus * 100)} %`);
    if (brand.night > 1) notes.push(`soir de match ×${String(brand.night).replace('.', ',')}`);
    // Palier de doublement : niveau 10, 20…
    const step = BALANCE.doubleEvery;
    const nextDouble = Math.ceil((level + 1) / step) * step;
    const levelBar = `<div class="lvbar" style="--v:${Math.min(100, (level / max) * 100)}%"><i></i>${Array.from({ length: Math.floor(max / step) }, (_, i) => `<s style="--at:${(((i + 1) * step) / max) * 100}%"></s>`).join('')}</div>`;

    let actions: string;
    if (cost === null) {
      const nextLeague = game.state.tier < LEAGUES.length - 1 ? LEAGUES[game.state.tier + 1] : null;
      actions = `<p class="bmax">${ICON.lock(14)} Niveau max en ${LEAGUES[game.state.tier]}. ${nextLeague ? `Gagne le titre pour monter en ${nextLeague} : niveau ${max + BALANCE.levelsPerTier} débloqué.` : `Chaque titre débloque ${BALANCE.levelsPerTier} niveaux de plus.`}</p>`;
    } else {
      const money = game.state.dollars;
      actions = `<div class="bact">
        <button class="cta small" data-a="one" ${money < cost ? 'disabled' : ''}>Niveau ${level + 1} · ${formatNumber(cost)} $</button>
        ${all.count > 1 ? `<button class="pill" data-a="all" ${money < Math.min(cost, all.cost) ? 'disabled' : ''} title="Améliore d'un niveau tous les bâtiments de ce type, tant que l'argent suit">Tous (${all.count}) · ${formatNumber(all.cost)} $</button>` : ''}
      </div>`;
    }
    const fx = def.team
      ? `<p class="bfx"><b>Équipe</b>${esc(def.team)}${game.owned(def.id) > 1 ? ' (déjà actif : les suivantes rapportent des fans)' : ''}</p>`
      : def.perk
        ? `<p class="bfx brand"><b>Marque</b>${esc(def.perk)}</p>`
        : '';
    return `${head}
      ${levelBar}
      <ul class="bprod">${prod.join('')}</ul>
      ${fx}
      <p class="bd">${notes.length ? `Bonus : ${notes.join(' · ')}. ` : ''}${nextDouble <= max ? `Production ×2 au niveau ${nextDouble}.` : ''}</p>
      ${actions}`;
  }

  /**
   * Suit le bâtiment à l'écran : au-dessus de lui (`top`), ou en dessous (`bottom`) s'il est trop haut,
   * sans jamais sortir de la fenêtre.
   */
  place(x: number, top: number, bottom: number, width: number, height: number): void {
    const w = this.el.offsetWidth;
    const h = this.el.offsetHeight;
    const left = Math.max(8, Math.min(width - w - 8, x - w / 2));
    let y = top - h;
    if (y < 64) y = bottom;
    y = Math.max(64, Math.min(height - h - 8, y));
    this.el.style.transform = `translate(${Math.round(left)}px, ${Math.round(y)}px)`;
  }
}
