import { BUILDINGS, type BuildingDef, type BuildingId } from '../data/buildings';

/** Couleur de la tuile d'icône de chaque bâtiment. */
const COLORS: Record<BuildingId, string> = {
  snack: '#e0702f', playground: '#d99a2b', shop: '#3a8fd9', bar: '#c2553a', gym: '#8a5cd6',
  radio: '#d6457a', training: '#2fa36f', arena: '#c9a227', tree: '#5c9e3a',
};
import type { Game } from '../core/game';
import type { LightPreset, Quality } from '../render/scene';
import { formatNumber } from '../utils/format';
import { buildingIcon, ICON } from './icons';
import { portrait } from './portraits';
import { starters } from '../core/players';

export type Tool = BuildingId | 'demolish' | null;

export interface ToolbarCallbacks {
  onTool: (tool: Tool) => void;
  onPreset: (preset: LightPreset) => void;
  onQuality: (quality: Quality) => void;
  quality: Quality;
  onExport: () => string;
  onImport: (code: string) => string | null;
  onReset: () => void;
  onFranchise: () => void;
}

const CHEVRON = '<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
const UI_KEY = 'hoop-city-ui';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function production(b: BuildingDef): string {
  return (
    [
      b.dollarsPerSec ? `+${formatNumber(b.dollarsPerSec)} $/s` : '',
      b.fansPerSec ? `+${formatNumber(b.fansPerSec)} fans/s` : '',
      b.productionBonus ? `+${Math.round(b.productionBonus * 100)} % de production` : '',
      b.teamRating ? `+${b.teamRating} à la note d'équipe` : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'Décoration'
  );
}

/**
 * Interface façon jeux mobiles de gestion : une barre de ressources fine en haut,
 * un bouton « Construire » qui ouvre un tiroir d'icônes en bas, et le reste dans des menus.
 * La ville garde tout l'écran.
 */
export class Toolbar {
  private readonly cards = new Map<BuildingId, HTMLButtonElement>();
  private readonly cb: ToolbarCallbacks;
  private readonly q: <T extends HTMLElement = HTMLElement>(sel: string) => T;
  private toastTimer = 0;
  private tool: Tool = null;
  private lastGame: Game | null = null;
  private thumbs = new Map<BuildingId, string>();

  constructor(root: HTMLElement, cb: ToolbarCallbacks) {
    this.cb = cb;
    this.q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
    root.insertAdjacentHTML(
      'beforeend',
      `<aside class="col left" data-col="left">
         <button class="tile fold" data-fold="left" title="Replier / déplier" aria-label="Replier ou déplier les ressources">${CHEVRON}</button>
         <div class="tile res" title="Dollars"><i class="ic" style="--c:#c9a227">${ICON.coins(18)}</i><b id="dollars">0</b><small id="dollarRate"></small></div>
         <div class="tile res" title="Fans"><i class="ic" style="--c:#3a8fd9">${ICON.fans(18)}</i><b id="fans">0</b><small id="fanRate"></small></div>
         <div class="tile res" id="hype" title="Hype : bonus de production gagné par les victoires" hidden><i class="ic" style="--c:#e0702f">${ICON.hype(18)}</i><b></b></div>
         <button class="tile res link" data-act="franchise" title="Franchise : équipe, saison, recrutement, héritage"><i class="ic" style="--c:#8a5cd6">${ICON.trophy(18)}</i><b id="teamLine">Franchise</b><span class="faces" id="faces"></span></button>
         <button class="tile res objective" id="objective" title="Objectif en cours"></button>
       </aside>
       <aside class="col right" data-col="right">
         <button class="col-title" data-fold="right" title="Replier / déplier">${ICON.build(14)}<span>Construire</span>${CHEVRON}</button>
         <div class="cards"></div>
         <div class="tip" id="tip" hidden></div>
       </aside>
       <div class="corner">
         <button class="sq danger" data-act="demolish" title="Démolir (rembourse 50 %)" aria-label="Démolir">${ICON.demolish(18)}</button>
         <button class="sq" data-act="menu" title="Réglages" aria-label="Réglages">${ICON.settings(18)}</button>
       </div>
       <div class="menu" hidden>
         <section><h5>Ambiance</h5><div class="seg">
           <button data-preset="day" class="on">${ICON.day(14)}Jour</button><button data-preset="sunset">${ICON.sunset(14)}Soir</button><button data-preset="night">${ICON.night(14)}Nuit</button>
         </div></section>
         <section><h5>Qualité graphique</h5><div class="seg">
           <button data-quality="low">Basse</button><button data-quality="medium">Moyenne</button><button data-quality="high">Haute</button>
         </div><small>Basse : plus fluide. Haute : reflets dans l'eau, halo et ombrage doux.</small></section>
         <section><h5>Partie</h5>
           <button class="row" data-act="export">${ICON.download(14)}Exporter la sauvegarde</button>
           <button class="row" data-act="import">${ICON.upload(14)}Importer une sauvegarde</button>
           <button class="row danger" data-act="reset">${ICON.reset(14)}Nouvelle partie</button>
           <small id="saved"></small>
         </section>
         <section><h5>${ICON.keys(12)} Commandes</h5>
           <dl><dt>Clic</dt><dd>construire</dd><dt>Glisser</dt><dd>déplacer la vue</dd><dt>Clic droit</dt><dd>tourner la vue</dd><dt>Molette</dt><dd>zoom</dd><dt>R</dt><dd>pivoter le bâtiment</dd><dt>Échap</dt><dd>annuler</dd></dl>
         </section>
       </div>
       <div class="toast" id="toast"></div>
       <dialog class="hud-dialog"><form method="dialog"><h3></h3><p></p><textarea rows="5" spellcheck="false"></textarea><div class="dialog-actions"></div></form></dialog>`,
    );

    const cards = this.q('.cards');
    for (const b of BUILDINGS) {
      const card = document.createElement('button');
      card.className = 'card';
      card.dataset.id = b.id;
      card.style.setProperty('--c', COLORS[b.id]);
      card.onclick = () => this.select(this.tool === b.id ? null : b.id);
      card.onmouseenter = () => this.showTip(b.id);
      card.onfocus = () => this.showTip(b.id);
      cards.appendChild(card);
      this.cards.set(b.id, card);
    }
    cards.onmouseleave = () => this.showTip(this.tool && this.tool !== 'demolish' ? this.tool : null);

    root.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.quality === cb.quality);
      btn.onclick = () => {
        root.querySelectorAll('[data-quality]').forEach((b) => b.classList.toggle('on', b === btn));
        cb.onQuality(btn.dataset.quality as Quality);
      };
    });
    root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.onclick = () => {
        root.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('on'));
        btn.classList.add('on');
        cb.onPreset(btn.dataset.preset as LightPreset);
      };
    });
    // Panneaux repliables : l'état est mémorisé d'une partie à l'autre.
    let folded: Record<string, boolean> = {};
    try {
      folded = JSON.parse(localStorage.getItem(UI_KEY) ?? '{}');
    } catch {
      /* état par défaut */
    }
    root.querySelectorAll<HTMLElement>('[data-col]').forEach((col) => col.classList.toggle('folded', !!folded[col.dataset.col!]));
    root.querySelectorAll<HTMLButtonElement>('[data-fold]').forEach((btn) => {
      btn.onclick = () => {
        const col = root.querySelector<HTMLElement>(`[data-col=${btn.dataset.fold}]`)!;
        folded[btn.dataset.fold!] = col.classList.toggle('folded');
        try {
          localStorage.setItem(UI_KEY, JSON.stringify(folded));
        } catch {
          /* non mémorisé */
        }
      };
    });
    const on = (act: string, fn: () => void) => (this.q<HTMLButtonElement>(`[data-act=${act}]`).onclick = fn);
    on('franchise', () => cb.onFranchise());
    on('menu', () => this.toggleMenu());
    on('export', () => this.openExport());
    on('import', () => this.openImport());
    on('reset', () => this.openReset());
    on('demolish', () => this.select(this.tool === 'demolish' ? null : 'demolish'));
    this.q('#objective').onclick = () => this.q('#objective').classList.toggle('open');
    void esc;
    // Un clic ailleurs ferme le menu des réglages.
    document.addEventListener('pointerdown', (e) => {
      const menu = this.q('.menu');
      if (!menu.hidden && !(e.target as HTMLElement).closest('.menu, [data-act=menu]')) menu.hidden = true;
    });
  }

  /** Remplace les icônes des bâtiments par leurs photos 3D. */
  setThumbnails(thumbs: Map<BuildingId, string>): void {
    this.thumbs = thumbs;
    this.cards.forEach((c) => delete c.dataset.html);
    if (this.lastGame) this.refresh(this.lastGame);
  }

  private pic(id: BuildingId, size: number): string {
    const url = this.thumbs.get(id);
    return url ? `<img src="${url}" width="${size}" height="${size}" alt="" draggable="false">` : buildingIcon(id, Math.round(size * 0.55));
  }

  private toggleMenu(force?: boolean): void {
    const menu = this.q('.menu');
    menu.hidden = !(force ?? menu.hidden);
  }

  /** Compatibilité : la colonne de construction reste toujours visible. */
  toggleTray(force?: boolean): void {
    if (force === false) this.select(null);
  }

  select(tool: Tool): void {
    this.tool = tool;
    this.cards.forEach((c, id) => c.classList.toggle('on', id === tool));
    this.q('[data-act=demolish]').classList.toggle('on', tool === 'demolish');
    this.showTip(tool && tool !== 'demolish' ? tool : null);
    this.cb.onTool(tool);
  }

  private showTip(id: BuildingId | null): void {
    const tip = this.q('#tip');
    const g = this.lastGame;
    const b = id ? BUILDINGS.find((x) => x.id === id) : null;
    tip.hidden = !b || !g;
    if (!b || !g) return;
    const unlocked = g.isUnlocked(b.id);
    tip.style.setProperty('--c', COLORS[b.id]);
    tip.innerHTML = `<i class="ic big">${this.pic(b.id, 72)}</i><strong>${esc(b.name)}</strong><span>${production(b)}</span><span class="muted">${esc(b.description)} · ${b.size}×${b.size}${
      unlocked ? '' : ` · se débloque à ${formatNumber(b.unlockFans)} fans`
    }</span>`;
  }

  /** Met à jour compteurs et cartes (appelé quelques fois par seconde). */
  refresh(game: Game): void {
    this.lastGame = game;
    const r = game.rates();
    const st = game.state;
    const set = (sel: string, text: string) => {
      const el = this.q(sel);
      if (el.textContent !== text) el.textContent = text;
    };
    set('#dollars', `${formatNumber(st.dollars)} $`);
    set('#dollarRate', `+${formatNumber(r.dollarsPerSec)}/s`);
    set('#fans', formatNumber(st.fans));
    set('#fanRate', `+${formatNumber(r.fansPerSec)}/s`);
    const hype = this.q('#hype');
    hype.hidden = st.hype < 0.005;
    set('#hype b', `+${Math.round(st.hype * 100)} %`);
    const s = st.season;
    set(
      '#teamLine',
      !s ? 'Franchise' : s.phase === 'terminée' ? `Saison · ${Math.ceil(st.nextMatchIn)} s` : `${game.rating()} · ${Math.ceil(st.nextMatchIn)} s`,
    );

    const faces = this.q('#faces');
    const ids = starters(st.roster).map((p) => `${p.id}${p.rarity}`).join();
    if (faces.dataset.ids !== ids) {
      faces.dataset.ids = ids;
      faces.innerHTML = starters(st.roster).map((p) => portrait(p, 22)).join('');
    }

    const o = game.currentObjective();
    const obj = this.q('#objective');
    obj.hidden = !o;
    if (o) {
      const [done, total] = o.progress(game);
      const html = `<i class="ic" style="--c:#2fa36f">${ICON.target(18)}</i><b>${formatNumber(done)} / ${formatNumber(total)}</b><span class="txt">${esc(o.text)}${
        o.reward ? ` · ${formatNumber(o.reward)} $` : ''
      }</span><i class="bar" style="--p:${Math.round((100 * done) / total)}%"></i>`;
      if (obj.dataset.html !== html) {
        obj.dataset.html = html;
        obj.innerHTML = html;
      }
    }

    for (const b of BUILDINGS) {
      const card = this.cards.get(b.id)!;
      const unlocked = game.isUnlocked(b.id);
      const html = `<i class="ic pic">${this.pic(b.id, 36)}</i><span class="cnt">${game.owned(b.id)}</span><span class="price">${
        unlocked ? `${formatNumber(game.nextCost(b.id))} $` : `${ICON.lock(11)} ${formatNumber(b.unlockFans)} fans`
      }</span><span class="plus">+</span>`;
      if (card.dataset.html !== html) {
        card.dataset.html = html;
        card.innerHTML = html;
        card.setAttribute('aria-label', b.name);
      }
      card.classList.toggle('locked', !unlocked);
      card.classList.toggle('poor', unlocked && !game.canAfford(b.id));
      card.disabled = !unlocked;
    }
  }

  toast(text: string, kind: 'info' | 'bad' | 'good' = 'info'): void {
    const el = this.q('#toast');
    el.textContent = text;
    el.className = `toast show ${kind}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (el.className = 'toast'), 2800);
  }

  setSaved(text: string): void {
    this.q('#saved').textContent = text;
  }

  private dialog(title: string, text: string, value: string | null, actions: [string, () => boolean | void][]): void {
    this.toggleMenu(false);
    const dlg = this.q<HTMLDialogElement>('.hud-dialog');
    dlg.querySelector('h3')!.textContent = title;
    dlg.querySelector('p')!.textContent = text;
    const area = dlg.querySelector('textarea')!;
    area.style.display = value === null ? 'none' : '';
    area.value = value ?? '';
    const box = dlg.querySelector('.dialog-actions')!;
    box.innerHTML = '';
    for (const [label, fn] of [...actions, ['Fermer', () => true] as [string, () => boolean]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => {
        if (fn() !== false) dlg.close();
      };
      box.appendChild(b);
    }
    dlg.showModal();
    if (value !== null) area.select();
  }

  /** Écran de retour : ce que la ville a produit pendant l'absence. */
  showOffline(seconds: number, dollars: number, fans: number): void {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const duree = h > 0 ? `${h} h ${m} min` : `${m} min`;
    this.dialog('Pendant ton absence…', `Ta ville a tourné ${duree} sans toi : +${formatNumber(dollars)} $ et +${formatNumber(fans)} fans.`, null, []);
  }

  confirm(title: string, text: string, label: string, onYes: () => void): void {
    this.dialog(title, text, null, [[label, () => onYes()]]);
  }

  private openExport(): void {
    const code = this.cb.onExport();
    this.dialog('Exporter la partie', 'Garde ce code pour retrouver ta ville sur un autre navigateur.', code, [
      ['Copier', () => {
        navigator.clipboard?.writeText(code).then(() => this.toast('Code copié', 'good'), () => this.toast('Copie refusée : sélectionne le texte', 'bad'));
      }],
    ]);
  }

  private openImport(): void {
    this.dialog('Importer une partie', 'Colle un code exporté. La partie actuelle sera remplacée.', '', [
      ['Importer', () => {
        const area = this.q<HTMLTextAreaElement>('.hud-dialog textarea');
        const error = this.cb.onImport(area.value);
        if (error) {
          this.toast(error, 'bad');
          return false;
        }
        this.toast('Partie importée', 'good');
      }],
    ]);
  }

  private openReset(): void {
    this.dialog('Nouvelle partie', 'Toute la ville et les ressources seront effacées. Exporte d’abord si tu veux garder cette partie.', null, [
      ['Tout recommencer', () => this.cb.onReset()],
    ]);
  }
}
