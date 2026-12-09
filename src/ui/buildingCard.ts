import type { Game } from '../core/game';
import type { Placement } from '../core/grid';
import { BALANCE, districtAt, evolutionName, getBuilding, type BuildingId } from '../data/buildings';
import { nextStarLevel, starsOf } from '../core/adjacency';
import { LEAGUES } from '../core/season';
import { formatNumber } from '../utils/format';
import { buildingIcon, ICON } from './icons';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface BuildingCardCallbacks {
  /** Monte le bâtiment jusqu'au niveau `target` (autant que l'argent le permet). */
  onLevel: (placementId: number, target: number) => void;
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
      if (b.dataset.a === 'lvl') this.cb.onLevel(this.placement.id, Number(b.dataset.to));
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
    const stars = starsOf(level);
    const url = this.thumbs.get(def.id);
    const pic = url ? `<img src="${url}" width="64" height="64" alt="" draggable="false">` : buildingIcon(def.id, 32);
    const starRow = def.evolutions ? `<span class="stars">${[1, 2, 3, 4].map((k) => `<i class="${k <= stars ? 'on' : ''}">★</i>`).join('')}</span>` : '';
    const head = `<button class="x" data-a="close" aria-label="Fermer">×</button>
      <div class="bh"><i class="thumb${stars >= 4 ? ' gold' : ''}">${pic}</i><div><small>${def.id === 'tree' ? 'Décoration' : `${starRow} Niveau ${level}${max < 1000 ? ` <span>/ ${max}</span>` : ''}`}</small><b>${esc(evolutionName(def.id, stars))}</b>${stars ? `<em class="was">${esc(def.name)}</em>` : ''}</div></div>`;
    if (def.id === 'tree') {
      return `${head}<p class="bd">Un peu de verdure : les playgrounds et les centres d'entraînement qui le touchent produisent plus.</p>`;
    }

    // Jauge vers la prochaine étoile.
    const prevStar = stars ? BALANCE.starLevels[stars - 1] : 1;
    const nextStar = nextStarLevel(level);
    const gauge = nextStar
      ? `<div class="stargauge"><div class="lvbar" style="--v:${Math.min(100, ((level - prevStar) / (nextStar - prevStar)) * 100)}%"><i></i></div><small>${'★'.repeat(stars + 1)} <b>${esc(evolutionName(def.id, stars + 1))}</b> au niveau ${nextStar}${nextStar > max ? ` · ${ICON.lock(11)} ${LEAGUES[Math.min(game.state.tier + 1, LEAGUES.length - 1)]}` : ''}</small></div>`
      : `<div class="stargauge"><small class="mon">Monument : +${Math.round(BALANCE.monumentBonus * 100)} % à toute la ville</small></div>`;

    const now = game.outputOf(p);
    const next = cost !== null ? game.outputOf(p, level + 1) : null;
    const line = (icon: string, unit: string, a: number, b: number | undefined) =>
      `<li>${icon}<b>${formatNumber(a)}</b><small>${unit}</small>${b !== undefined && b > a ? `<em>→ ${formatNumber(b)}</em>` : ''}</li>`;
    const prod: string[] = [];
    if (def.dollarsPerSec) prod.push(line(ICON.coins(14), '$/s', now.dollarsPerSec, next?.dollarsPerSec));
    if (def.fansPerSec) prod.push(line(ICON.fans(14), 'fans/s', now.fansPerSec, next?.fansPerSec));
    if (def.seats) prod.push(`<li>${ICON.fans(14)}<b>${formatNumber(def.seats * Math.pow(2, stars) * level)}</b><small>places (billetterie)</small></li>`);
    if (def.productionBonus) prod.push(`<li>${ICON.sparkles(14)}<b>+${Math.round(def.productionBonus * (1 + 0.25 * stars) * 100)} %</b><small>de toute la production</small></li>`);
    if (def.teamRating) prod.push(`<li>${ICON.trophy(14)}<b>+${def.teamRating}</b><small>à la note d'équipe</small></li>`);

    // Voisinage : qui l'aide, qui le gêne, ensemble complet.
    const bonus = game.bonusOf(p);
    const d = districtAt(p.x, p.z);
    const chips: string[] = [];
    for (const id of bonus.from) chips.push(`<span class="nb ok">${esc(getBuilding(id).name)}</span>`);
    for (const id of bonus.nuisances) chips.push(`<span class="nb bad">${esc(getBuilding(id).name)}</span>`);
    const wanted = Object.entries(def.neighbors ?? {}).filter(([, v]) => (v ?? 0) > 0).map(([k]) => k as BuildingId);
    const missing = wanted.filter((id) => !bonus.from.includes(id));
    // Marques : Campus, titres, équipementier ; soir de match.
    const brand = game.brandBonusOf(p);
    const extra =
      (brand.bonus > 0 ? ` · ${p.buildingId === game.sponsorOf() ? 'équipementier, ' : ''}marque +${Math.round(brand.bonus * 100)} %` : '') +
      (brand.night > 1 ? ` · soir de match ×${String(brand.night).replace('.', ',')}` : '');
    const near = `<div class="bnear"><p><b class="${bonus.bonus > 0 ? 'up' : bonus.bonus < 0 ? 'down' : ''}">${bonus.bonus >= 0 ? '+' : ''}${Math.round(bonus.bonus * 100)} %</b> voisinage${bonus.combo ? ` <span class="combo">Ensemble complet</span>` : ''}${d?.dollarsBonus && def.dollarsPerSec ? ` · ${esc(d.name)} +${Math.round(d.dollarsBonus * 100)} %` : ''}${d?.fansBonus && def.fansPerSec ? ` · ${esc(d.name)} +${Math.round(d.fansBonus * 100)} %` : ''}${extra}</p>${chips.length ? `<p>${chips.join('')}</p>` : ''}${
      missing.length && wanted.length > 1 ? `<p class="hint">Pour l'ensemble complet (+${Math.round(BALANCE.comboBonus * 100)} %), il manque : ${missing.map((id) => esc(getBuilding(id).name)).join(', ')}</p>` : ''
    }</div>`;
    const perk = def.starPerk ? `<p class="perk ${stars >= 3 ? 'on' : ''}">★★★ ${esc(def.starPerk)}</p>` : '';

    let actions: string;
    if (cost === null) {
      const nextLeague = game.state.tier < LEAGUES.length - 1 ? LEAGUES[game.state.tier + 1] : null;
      actions = `<p class="bmax">${ICON.lock(14)} Niveau max en ${LEAGUES[game.state.tier]}. ${nextLeague ? `Gagne le titre pour monter en ${nextLeague} et débloquer ${'★'.repeat(Math.min(4, stars + 1))}.` : ''}</p>`;
    } else {
      const money = game.state.dollars;
      const ten = Math.min(level + 10, max);
      const tenCost = game.levelUpToCost(p.id, ten).cost;
      const starTo = game.nextStarTarget(p.id);
      const star = nextStar && starTo && starTo > level + 1 && starTo !== ten ? game.levelUpToCost(p.id, starTo) : null;
      const starLabel = starTo && nextStar === starTo ? `Jusqu'à ${'★'.repeat(stars + 1)}` : `Niveau ${starTo}`;
      actions = `<div class="bact">
        <button class="cta small" data-a="lvl" data-to="${level + 1}" ${money < cost ? 'disabled' : ''}>+1 · ${formatNumber(cost)} $</button>
        ${ten > level + 1 ? `<button class="pill" data-a="lvl" data-to="${ten}" ${money < cost ? 'disabled' : ''} title="Achète jusqu'à 10 niveaux, tant que l'argent suit">+${ten - level} · ${formatNumber(tenCost)} $</button>` : ''}
      </div>
      <div class="bact">
        ${star ? `<button class="pill star" data-a="lvl" data-to="${starTo}" ${money < cost ? 'disabled' : ''} title="Achète niveau par niveau jusqu'au palier, tant que l'argent suit">${starLabel} · ${formatNumber(star.cost)} $</button>` : ''}
        ${all.count > 1 ? `<button class="pill" data-a="all" ${money < Math.min(cost, all.cost) ? 'disabled' : ''} title="Améliore d'un niveau tous les bâtiments de ce type, tant que l'argent suit">Tous +1 (${all.count}) · ${formatNumber(all.cost)} $</button>` : ''}
      </div>`;
    }
    const fx = def.team
      ? `<p class="bfx"><b>Équipe</b>${esc(def.team)}${game.owned(def.id) > 1 ? ' (déjà actif : les suivantes rapportent des fans)' : ''}</p>`
      : def.perk
        ? `<p class="bfx brand"><b>Marque</b>${esc(def.perk)}</p>`
        : '';
    return `${head}
      ${gauge}
      <ul class="bprod">${prod.join('')}</ul>
      ${fx}
      ${near}
      ${perk}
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
