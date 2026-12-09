import { BUILDINGS, type BuildingDef, type BuildingId } from '../data/buildings';
import type { Game } from '../core/game';
import type { LightPreset, Quality } from '../render/scene';
import { formatNumber } from '../utils/format';
import { VERSION } from '../config';
import { buildingIcon, ICON } from './icons';
import { avatar } from './avatar';

export type Tool = BuildingId | 'demolish' | null;

export interface ToolbarCallbacks {
  onTool: (tool: Tool) => void;
  onPreset: (preset: LightPreset) => void;
  onQuality: (quality: Quality) => void;
  quality: Quality;
  onAnimations: (on: boolean) => void;
  animations: boolean;
  onSfx: (on: boolean) => void;
  sfx: boolean;
  onMusic: (on: boolean) => void;
  music: boolean;
  onExport: () => string;
  onImport: (code: string) => string | null;
  onReset: () => void;
  onFranchise: () => void;
  /** Ouvre l'avant-match (bouton « Match prêt »). */
  onPreMatch: () => void;
  onTutorial: () => void;
  onFeedback: () => void;
  onShortcuts: () => void;
}

type Category = 'revenus' | 'fans' | 'salles' | 'boutiques' | 'bonus' | 'deco';
const CATEGORY_LABEL: Record<Category, string> = { revenus: 'Revenus', fans: 'Fans', salles: 'Salles', boutiques: 'Boutiques', bonus: 'Bonus', deco: 'Déco' };

/** Familles d'un bâtiment, pour les filtres du catalogue (un bâtiment peut en avoir deux). */
function categories(b: BuildingDef): Category[] {
  if (b.family === 'salle') return ['salles'];
  if (b.family === 'boutique') return ['boutiques'];
  if (b.productionBonus || b.teamRating) return ['bonus'];
  const c: Category[] = [];
  if (b.dollarsPerSec) c.push('revenus');
  if (b.fansPerSec) c.push('fans');
  return c.length ? c : ['deco'];
}

/** Avantages chiffrés affichés en pastilles sur la carte. */
function perks(b: BuildingDef): [string, string][] {
  const out: [string, string][] = [];
  if (b.dollarsPerSec) out.push([`+${formatNumber(b.dollarsPerSec)}`, '$ / s']);
  if (b.fansPerSec) out.push([`+${formatNumber(b.fansPerSec)}`, 'fans / s']);
  if (b.productionBonus) out.push([`+${Math.round(b.productionBonus * 100)} %`, 'production']);
  if (b.teamRating) out.push([`+${b.teamRating}`, 'note équipe']);
  out.push([`${b.size}×${b.size}`, 'cases']);
  return out;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Bons voisins d'un bâtiment, sur une ligne : « Arena +25 % · Gymnase +10 % ». */
function neighborsLine(b: BuildingDef): string {
  // Une gêne (bonus négatif) s'affiche avec son signe : « Bar sportif −30 % ».
  const pct = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(Math.round(v * 100))} %`;
  const list = Object.entries(b.neighbors ?? {}).map(([id, v]) => `${esc(BUILDINGS.find((x) => x.id === id)!.name)} ${pct(v as number)}`);
  return list.length ? `<p class="nb"><b>Voisins</b> ${list.join(' · ')}</p>` : '';
}

/**
 * Interface du jeu : ressources en haut, un gros bouton « Construire » en bas
 * qui ouvre le catalogue en incrustation, et le reste dans des menus.
 */
export class Toolbar {
  private readonly cards = new Map<BuildingId, HTMLElement>();
  private readonly cb: ToolbarCallbacks;
  private readonly q: <T extends HTMLElement = HTMLElement>(sel: string) => T;
  private toastTimer = 0;
  private tool: Tool = null;
  private lastGame: Game | null = null;
  private thumbs = new Map<BuildingId, string>();
  private filter: Category | 'tous' = 'tous';
  private readonly root: HTMLElement;

  constructor(root: HTMLElement, cb: ToolbarCallbacks) {
    this.cb = cb;
    this.root = root;
    this.q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
    root.insertAdjacentHTML(
      'beforeend',
      `<header class="hud">
         <div class="chips">
           <div class="chip" title="Dollars"><i class="dot">${ICON.coins(15)}</i><b id="dollars">0</b><small id="dollarRate"></small></div>
           <div class="chip" title="Fans"><i class="dot">${ICON.fans(15)}</i><b id="fans">0</b><small id="fanRate"></small></div>
           <div class="chip" id="hype" title="Hype : bonus de production gagné par les victoires" hidden><i class="dot hot">${ICON.hype(15)}</i><b></b></div>
           <div class="chip" id="night" title="Soir de match : après une victoire à domicile, bars et boutiques rapportent plus jusqu'au match suivant" hidden><i class="dot">${ICON.night(15)}</i><b>Soir de match</b><small></small></div>
         </div>
         <div class="hud-right">
           <button class="match-ready" data-act="prematch" id="matchReady" title="Ton match est prêt : choisis ta tactique et lance-le (J)" hidden>${ICON.trophy(15)}<span>Match prêt</span></button>
           <button class="pill dark" data-act="franchise" title="Équipe, saison, recrutement, héritage (F)">${ICON.trophy(16)}<span class="faces" id="faces"></span><span id="teamLine">Franchise</span></button>
           <button class="round" data-act="feedback" title="Donner mon avis sur l'alpha" aria-label="Donner mon avis">${ICON.feedback(18)}</button>
           <button class="round" data-act="menu" title="Réglages (M)" aria-label="Réglages">${ICON.settings(18)}</button>
         </div>
       </header>
       <button class="objective" id="objective" title="Objectif en cours"></button>
       <div class="dock">
         <button class="round dark" data-act="demolish" title="Démolir, rembourse 50 % (X)" aria-label="Démolir">${ICON.demolish(18)}</button>
         <button class="cta big" data-act="catalog" title="Catalogue (B)">${ICON.build(18)}<span>Construire</span></button>
       </div>
       <div class="placing" hidden></div>
       <div class="catalog" hidden>
         <section class="catalog-panel" role="dialog" aria-label="Catalogue de construction">
           <header>
             <div class="catalog-title"><small>Hoop City</small><h2>Catalogue</h2></div>
             <nav class="filters">
               <button data-filter="tous" class="on">Tous</button>
               ${(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => `<button data-filter="${c}">${CATEGORY_LABEL[c]}</button>`).join('')}
             </nav>
             <button class="round" data-act="close-catalog" aria-label="Fermer">${ICON.close(18)}</button>
           </header>
           <div class="grid"></div>
         </section>
       </div>
       <div class="menu" hidden>
         <section><h5>Ambiance</h5><div class="seg">
           <button data-preset="auto" class="on">${ICON.auto(14)}Auto</button><button data-preset="day">${ICON.day(14)}Jour</button><button data-preset="sunset">${ICON.sunset(14)}Soir</button><button data-preset="night">${ICON.night(14)}Nuit</button>
         </div><small>Auto : le jour et la nuit se succèdent (une journée dure 8 minutes).</small></section>
         <section><h5>Animations</h5><div class="seg">
           <button data-anim="on">${ICON.sparkles(14)}Activées</button><button data-anim="off">Coupées</button>
         </div><small>Foule, bateaux et voitures. Coupe-les si le jeu rame.</small></section>
         <section><h5>Effets sonores</h5><div class="seg">
           <button data-sfx="on">Activés</button><button data-sfx="off">Coupés</button>
         </div></section>
         <section><h5>Musique</h5><div class="seg">
           <button data-music="on">Activée</button><button data-music="off">Coupée</button>
         </div><small>Sons et musique sont créés par le jeu lui-même : rien à télécharger.</small></section>
         <section><h5>Qualité graphique</h5><div class="seg">
           <button data-quality="low">Basse</button><button data-quality="medium">Moyenne</button><button data-quality="high">Haute</button>
         </div><small>Basse : plus fluide. Haute : reflets dans l'eau, halo et ombrage doux.</small></section>
         <section><h5>Partie</h5>
           <button class="row" data-act="export">${ICON.download(15)}Exporter la sauvegarde</button>
           <button class="row" data-act="import">${ICON.upload(15)}Importer une sauvegarde</button>
           <button class="row" data-act="feedback-menu">${ICON.feedback(15)}Donner mon avis</button>
           <button class="row" data-act="tutorial">${ICON.target(15)}Revoir le tutoriel</button>
           <button class="row" data-act="shortcuts"><span class="kbd-ico">H</span>Raccourcis clavier</button>
           <button class="row danger" data-act="reset">${ICON.reset(15)}Nouvelle partie</button>
           <small id="saved"></small>
           <small class="version">Hoop City · version ${VERSION}</small>
         </section>
         <section><h5>Commandes</h5>
           <dl><dt>B</dt><dd>catalogue</dd><dt>Clic</dt><dd>construire</dd><dt>Glisser</dt><dd>déplacer la vue</dd><dt>Clic droit</dt><dd>tourner la vue</dd><dt>Molette</dt><dd>zoom</dd><dt>R</dt><dd>pivoter le bâtiment</dd><dt>Échap</dt><dd>annuler</dd></dl>
         </section>
       </div>
       <div class="toast" id="toast"></div>
       <dialog class="hud-dialog"><form method="dialog"><h3></h3><p></p><textarea rows="5" spellcheck="false"></textarea><div class="dialog-actions"></div></form></dialog>`,
    );

    const grid = this.q('.grid');
    BUILDINGS.forEach((b, i) => {
      const card = document.createElement('article');
      card.className = 'bcard';
      card.dataset.id = b.id;
      card.dataset.cat = categories(b).join(' ');
      card.innerHTML = `<div class="plate"><div class="art"></div><span class="owned"></span>${i < 9 ? `<kbd class="hot" title="Raccourci clavier">${i + 1}</kbd>` : ''}</div>
        <div class="bbody">
          <span class="tag">${b.goods ? `Boutique · ${esc(b.goods)}` : b.family === 'salle' ? 'Salle' : categories(b).map((c) => CATEGORY_LABEL[c]).join(' · ')}</span>
          <h3>${esc(b.name)}</h3>
          <p>${esc(b.description)}</p>
          <ul class="perks">${perks(b).map(([v, l]) => `<li><b>${v}</b><small>${l}</small></li>`).join('')}</ul>
          ${b.team ? `<p class="fx team"><b>Équipe</b>${esc(b.team)}</p>` : ''}
          ${b.perk ? `<p class="fx brand"><b>Marque</b>${esc(b.perk)}</p>` : ''}
          ${neighborsLine(b)}
          <button class="cta buy" data-buy="${b.id}"></button>
        </div>`;
      grid.appendChild(card);
      this.cards.set(b.id, card);
    });
    grid.addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('.bcard');
      if (!card || card.classList.contains('locked')) return;
      this.toggleCatalog(false);
      this.select(card.dataset.id as BuildingId);
    });

    root.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.onclick = () => {
        this.filter = btn.dataset.filter as Category | 'tous';
        root.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('on', b === btn));
        this.cards.forEach((c) => (c.hidden = this.filter !== 'tous' && !c.dataset.cat!.split(' ').includes(this.filter)));
      };
    });
    root.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.quality === cb.quality);
      btn.onclick = () => {
        root.querySelectorAll('[data-quality]').forEach((b) => b.classList.toggle('on', b === btn));
        cb.onQuality(btn.dataset.quality as Quality);
      };
    });
    for (const [attr, value, fn] of [
      ['sfx', cb.sfx, cb.onSfx],
      ['music', cb.music, cb.onMusic],
    ] as const) {
      root.querySelectorAll<HTMLButtonElement>(`[data-${attr}]`).forEach((btn) => {
        btn.classList.toggle('on', (btn.dataset[attr] === 'on') === value);
        btn.onclick = () => {
          root.querySelectorAll(`[data-${attr}]`).forEach((b) => b.classList.toggle('on', b === btn));
          fn(btn.dataset[attr] === 'on');
        };
      });
    }
    root.querySelectorAll<HTMLButtonElement>('[data-anim]').forEach((btn) => {
      btn.classList.toggle('on', (btn.dataset.anim === 'on') === cb.animations);
      btn.onclick = () => {
        root.querySelectorAll('[data-anim]').forEach((b) => b.classList.toggle('on', b === btn));
        cb.onAnimations(btn.dataset.anim === 'on');
      };
    });
    root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.onclick = () => {
        root.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('on'));
        btn.classList.add('on');
        cb.onPreset(btn.dataset.preset as LightPreset);
      };
    });
    const on = (act: string, fn: () => void) => (this.q<HTMLButtonElement>(`[data-act=${act}]`).onclick = fn);
    on('franchise', () => cb.onFranchise());
    on('prematch', () => cb.onPreMatch());
    on('menu', () => this.toggleMenu());
    on('export', () => this.openExport());
    on('import', () => this.openImport());
    on('reset', () => this.openReset());
    on('feedback', () => cb.onFeedback());
    on('feedback-menu', () => {
      this.toggleMenu(false);
      cb.onFeedback();
    });
    on('tutorial', () => {
      this.toggleMenu();
      cb.onTutorial();
    });
    on('shortcuts', () => {
      this.toggleMenu(false);
      cb.onShortcuts();
    });
    on('demolish', () => this.select(this.tool === 'demolish' ? null : 'demolish'));
    on('catalog', () => this.toggleCatalog());
    on('close-catalog', () => this.toggleCatalog(false));
    this.q('.catalog').addEventListener('pointerdown', (e) => {
      if (e.target === e.currentTarget) this.toggleCatalog(false);
    });
    this.q('.placing').addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-place]')?.dataset.place;
      if (act === 'cancel') this.select(null);
      if (act === 'catalog') this.toggleCatalog(true);
      if (act === 'rotate') window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
    });
    this.q('#objective').onclick = () => this.q('#objective').classList.toggle('open');
    document.addEventListener('pointerdown', (e) => {
      const menu = this.q('.menu');
      if (!menu.hidden && !(e.target as HTMLElement).closest('.menu, [data-act=menu]')) menu.hidden = true;
    });
  }

  /** Ouvre ou ferme le menu des réglages (raccourci M). */
  toggleMenu(force?: boolean): void {
    const menu = this.q('.menu');
    menu.hidden = !(force ?? !!menu.hidden);
  }

  /** Ouvre ou ferme le catalogue de construction. */
  get catalogOpen(): boolean {
    return !this.q('.catalog').hidden;
  }

  toggleCatalog(force?: boolean): void {
    const cat = this.q('.catalog');
    const open = force ?? !!cat.hidden;
    cat.hidden = !open;
    this.q('[data-act=catalog]').classList.toggle('on', open);
    if (open) {
      this.toggleMenu(false);
      if (this.lastGame) this.refresh(this.lastGame);
    }
  }

  /** Compatibilité avec l'ancienne interface : Échap ferme le catalogue. */
  toggleTray(force?: boolean): void {
    if (force === false) this.toggleCatalog(false);
  }

  select(tool: Tool): void {
    this.tool = tool;
    this.q('[data-act=demolish]').classList.toggle('on', tool === 'demolish');
    const bar = this.q('.placing');
    bar.hidden = tool === null;
    if (tool === 'demolish') {
      bar.innerHTML = `<i class="thumb danger">${ICON.demolish(22)}</i><div><b>Démolition</b><small>Clique sur un bâtiment · 50 % remboursés</small></div><button class="pill" data-place="cancel">Terminer</button>`;
    } else if (tool) {
      const b = BUILDINGS.find((x) => x.id === tool)!;
      bar.innerHTML = `<i class="thumb">${this.pic(b.id, 48)}</i><div><b>${esc(b.name)}</b><small>Clique sur la ville pour poser · <span id="placeCost"></span></small></div>
        <button class="round" data-place="rotate" title="Pivoter (R)" aria-label="Pivoter">${ICON.rotate(16)}</button>
        <button class="pill" data-place="catalog">Catalogue</button><button class="pill dark" data-place="cancel">Terminer</button>`;
    }
    this.cb.onTool(tool);
    if (this.lastGame) this.refresh(this.lastGame);
  }

  /** Photos 3D des bâtiments (rendues au démarrage) à la place des icônes. */
  setThumbnails(thumbs: Map<BuildingId, string>): void {
    this.thumbs = thumbs;
    this.cards.forEach((card, id) => (card.querySelector('.art')!.innerHTML = this.pic(id, 160)));
    if (this.tool && this.tool !== 'demolish') this.select(this.tool);
  }

  private pic(id: BuildingId, size: number): string {
    const url = this.thumbs.get(id);
    return url ? `<img src="${url}" width="${size}" height="${size}" alt="" draggable="false">` : buildingIcon(id, Math.round(size * 0.5));
  }

  /** Met à jour compteurs et cartes (appelé quelques fois par seconde). */
  refresh(game: Game): void {
    this.lastGame = game;
    const r = game.rates();
    const st = game.state;
    const set = (sel: string, text: string) => {
      const el = this.q(sel);
      if (el && el.textContent !== text) el.textContent = text;
    };
    set('#dollars', `${formatNumber(st.dollars)} $`);
    set('#dollarRate', `+${formatNumber(r.dollarsPerSec)}/s`);
    set('#fans', formatNumber(st.fans));
    set('#fanRate', `+${formatNumber(r.fansPerSec)}/s`);
    this.q('#hype').hidden = st.hype < 0.005;
    set('#hype b', `+${Math.round(st.hype * 100)} %`);
    this.q('#night').hidden = !st.matchNight;
    // Le soir de match dure jusqu'au match suivant.
    const s = st.season;
    const ready = game.matchReady() && !game.autoOn();
    if (st.matchNight) set('#night small', ready || !game.autoOn() ? 'boutiques ×1,5 · jusqu’au prochain match' : `boutiques ×1,5 · ${Math.ceil(st.nextMatchIn)} s`);
    this.q('#matchReady').hidden = !ready;
    set(
      '#teamLine',
      !s
        ? 'Franchise'
        : game.guidedOffseason()
          ? 'Intersaison · à toi de jouer'
          : game.draftOpen()
          ? `Draft ouverte · ${Math.ceil(st.draft!.timer)} s`
          : s.phase === 'terminée'
            ? `Saison · ${Math.ceil(st.nextMatchIn)} s`
            : st.identity === null
              ? 'Crée ton équipe'
              : ready
                ? `Note ${game.rating()}`
                : `Note ${game.rating()} · ${game.autoOn() ? 'match' : 'repos'} ${Math.ceil(st.nextMatchIn)} s`,
    );
    const faces = this.q('#faces');
    const five = game.starters();
    const ids = five.map((p) => `${p.id}${p.rarity}`).join();
    if (faces.dataset.ids !== ids) {
      faces.dataset.ids = ids;
      faces.innerHTML = five.map((p) => `<i class="face">${avatar(p)}</i>`).join('');
    }

    const o = game.currentObjective();
    const obj = this.q('#objective');
    obj.hidden = !o;
    if (o) {
      const [done, total] = o.progress(game);
      const html = `<small>Objectif · ${formatNumber(done)} / ${formatNumber(total)}</small><b>${esc(o.text)}</b>${
        o.reward ? `<span class="reward">+${formatNumber(o.reward)} $</span>` : ''
      }<i class="bar" style="--p:${Math.round((100 * done) / total)}%"></i>`;
      if (obj.dataset.html !== html) {
        obj.dataset.html = html;
        obj.innerHTML = html;
      }
    }

    if (this.tool && this.tool !== 'demolish') {
      const id = this.tool;
      set('#placeCost', game.canAfford(id) ? `${formatNumber(game.nextCost(id))} $` : `il manque ${formatNumber(game.nextCost(id) - st.dollars)} $`);
    }

    if (this.q('.catalog').hidden) return;
    for (const b of BUILDINGS) {
      const card = this.cards.get(b.id)!;
      const unlocked = game.isUnlocked(b.id);
      const afford = unlocked && game.canAfford(b.id);
      card.classList.toggle('locked', !unlocked);
      card.classList.toggle('poor', unlocked && !afford);
      card.classList.toggle('on', this.tool === b.id);
      const owned = game.owned(b.id);
      const ownedEl = card.querySelector('.owned')!;
      const ownedTxt = owned ? `×${owned}` : '';
      if (ownedEl.textContent !== ownedTxt) ownedEl.textContent = ownedTxt;
      const buy = card.querySelector<HTMLButtonElement>('.buy')!;
      const html = unlocked
        ? `<span>${afford ? 'Construire' : 'Trop cher'}</span><b>${formatNumber(game.nextCost(b.id))} $</b>`
        : `${ICON.lock(14)}<span>Débloqué à ${formatNumber(b.unlockFans)} fans</span>`;
      if (buy.dataset.html !== html) {
        buy.dataset.html = html;
        buy.innerHTML = html;
      }
      buy.disabled = !unlocked;
    }
  }

  private achQueue: { name: string; text: string; label: string }[] = [];
  private achBusy = false;

  /** Carte « Succès débloqué » en haut à droite ; plusieurs succès d'affilée passent l'un après l'autre. */
  achievement(name: string, text: string, bonus: string, label = 'Succès débloqué'): void {
    this.achQueue.push({ name, text: `${text} · ${bonus}`, label });
    if (!this.achBusy) this.nextAchievement();
  }

  private nextAchievement(): void {
    const next = this.achQueue.shift();
    if (!next) {
      this.achBusy = false;
      return;
    }
    this.achBusy = true;
    const el = document.createElement('div');
    el.className = 'ach-pop';
    el.innerHTML = `<i>${ICON.trophy(20)}</i><div><small>${esc(next.label)}</small><b>${esc(next.name)}</b><span>${esc(next.text)}</span></div>`;
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    window.setTimeout(() => {
      el.classList.remove('show');
      window.setTimeout(() => {
        el.remove();
        this.nextAchievement();
      }, 300);
    }, 3800);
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
      b.className = label === 'Fermer' ? 'pill' : 'cta';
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
    this.dialog('Pendant ton absence', `Ta ville a tourné ${duree} sans toi : +${formatNumber(dollars)} $ et +${formatNumber(fans)} fans.`, null, []);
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
