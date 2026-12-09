import './identity.css';
import {
  cityAbbr, cleanAbbr, cleanNick, DEFAULT_IDENTITY, isLight, LOGO_PATTERNS, LOGO_SHAPES, LOGO_SYMBOLS, PALETTE, PATTERN_NAMES, SHAPE_NAMES,
  SYMBOL_NAMES, teamName, type TeamIdentity,
} from '../core/identity';
import { CITIES, cityInfo, ISLAND_PATH, LAND_PATH, RIVER_PATH } from '../data/cities';
import { avatar } from './avatar';
import { logoSvg } from './logo';

/*
 * Éditeur d'identité de la franchise, en 4 étapes : ville (sur la carte du pays),
 * nom et sigle, couleurs, logo. Un aperçu à droite montre le logo, le maillot
 * et trois bâtiments aux couleurs choisies.
 */

type Step = 'ville' | 'nom' | 'couleurs' | 'logo';
const STEPS: { id: Step; label: string }[] = [
  { id: 'ville', label: 'Ville' },
  { id: 'nom', label: 'Nom' },
  { id: 'couleurs', label: 'Couleurs' },
  { id: 'logo', label: 'Logo' },
];

/** 'create' : fondation de l'équipe ; 'edit' : depuis la Franchise ; 'relocate' : nouvelle ville après un déménagement. */
export type EditorMode = 'create' | 'edit' | 'relocate';

const COLOR_ROLES = [
  { key: 'primary', label: 'Principale', hint: 'Maillots, toits et façades' },
  { key: 'secondary', label: 'Secondaire', hint: 'Symbole, enseignes, auvents' },
  { key: 'accent', label: 'Détails', hint: 'Liseré du logo et sigle' },
] as const;

/** Combinaisons toutes faites (principale, secondaire, détails). */
const COMBOS: [string, string, string][] = [
  ['#141a21', '#2ee66f', '#ffffff'],
  ['#14213d', '#f2b705', '#ffffff'],
  ['#d62839', '#f4f6f8', '#141a21'],
  ['#6c3fd1', '#f2b705', '#ffffff'],
  ['#1b7f4b', '#d9c39a', '#ffffff'],
  ['#1f4fd1', '#f26b1d', '#ffffff'],
  ['#7a1f3d', '#d9c39a', '#ffffff'],
  ['#f4f6f8', '#21d2c9', '#141a21'],
];

const GENERIC_NICKS = ['Rois', 'Titans', 'Comètes', 'Lynx', 'Ouragans', 'Fusées', 'Panthères', 'Hiboux'];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Distance entre deux couleurs (0 à ~441) : sert à prévenir quand deux couleurs se confondent. */
function distance(a: string, b: string): number {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  return Math.hypot((x >> 16) - (y >> 16), ((x >> 8) & 255) - ((y >> 8) & 255), (x & 255) - (y & 255));
}

export interface EditorHooks {
  /** Appelé à chaque changement : la ville se met aux couleurs ; renvoie des photos de bâtiments. */
  preview: (id: TeamIdentity) => Promise<string[]>;
  /** Identité validée. */
  done: (id: TeamIdentity) => void;
  /** Fermeture sans valider (l'identité d'avant est remise). */
  cancel: () => void;
}

export class IdentityEditor {
  private readonly el: HTMLElement;
  private draft: TeamIdentity = { ...DEFAULT_IDENTITY };
  private step: Step = 'ville';
  private mode: EditorMode = 'create';
  /** Le sigle suit la ville tant que le joueur ne l'a pas tapé lui-même. */
  private abbrTouched = false;
  private hoverCity: string | null = null;
  private previewTimer = 0;
  private previewToken = 0;
  private readonly hooks: EditorHooks;

  constructor(root: HTMLElement, hooks: EditorHooks) {
    this.hooks = hooks;
    root.insertAdjacentHTML('beforeend', '<div class="idx" hidden><section class="idx-panel" role="dialog" aria-label="Identité de la franchise"></section></div>');
    this.el = root.querySelector('.idx')!;
    const panel = this.el.querySelector<HTMLElement>('.idx-panel')!;
    panel.addEventListener('click', (e) => this.onClick(e));
    panel.addEventListener('input', (e) => this.onInput(e));
    panel.addEventListener('pointerover', (e) => {
      const c = (e.target as Element).closest?.('[data-city]') as HTMLElement | null;
      const name = c?.dataset.city ?? null;
      if (name !== this.hoverCity) {
        this.hoverCity = name;
        this.drawCityInfo();
      }
    });
    // Les raccourcis du jeu ne doivent pas se déclencher pendant la saisie.
    panel.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' && this.mode !== 'create') this.close(false);
    });
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  show(current: TeamIdentity, mode: EditorMode): void {
    this.draft = { ...current };
    this.mode = mode;
    this.step = 'ville';
    this.abbrTouched = mode !== 'create' || current.abbr !== cityAbbr(current.city);
    this.el.hidden = false;
    this.render();
    this.schedulePreview(0);
  }

  private close(validate: boolean): void {
    this.el.hidden = true;
    window.clearTimeout(this.previewTimer);
    this.previewToken++;
    if (validate) this.hooks.done({ ...this.draft });
    else this.hooks.cancel();
  }

  // ---------- Événements ----------

  private onClick(e: MouseEvent): void {
    const t = (e.target as Element).closest<HTMLElement | SVGElement>('[data-city], button, [data-step]');
    if (!t) return;
    const d = (t as HTMLElement).dataset;
    if (d.city) {
      this.setCity(d.city);
      return;
    }
    if (d.step) {
      this.step = d.step as Step;
      this.render();
      return;
    }
    if (d.nick) {
      this.draft.nick = d.nick;
      this.render();
      return;
    }
    if (d.color && d.role) {
      (this.draft as unknown as Record<string, string>)[d.role] = d.color;
      this.changed();
      return;
    }
    if (d.combo) {
      const [p, s, a] = COMBOS[Number(d.combo)];
      Object.assign(this.draft, { primary: p, secondary: s, accent: a });
      this.changed();
      return;
    }
    if (d.shape) this.draft.shape = d.shape as TeamIdentity['shape'];
    if (d.symbol) this.draft.symbol = d.symbol as TeamIdentity['symbol'];
    if (d.pattern) this.draft.pattern = d.pattern as TeamIdentity['pattern'];
    if (d.shape || d.symbol || d.pattern) {
      this.changed();
      return;
    }
    switch (d.act) {
      case 'abbr-toggle':
        this.draft.showAbbr = !this.draft.showAbbr;
        this.changed();
        break;
      case 'swap':
        [this.draft.primary, this.draft.secondary] = [this.draft.secondary, this.draft.primary];
        this.changed();
        break;
      case 'random':
        this.randomize();
        break;
      case 'prev':
        this.go(-1);
        break;
      case 'next':
        this.go(1);
        break;
      case 'finish':
        if (this.valid()) this.close(true);
        break;
      case 'close':
        this.close(false);
        break;
    }
  }

  private onInput(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.name === 'nick') {
      const v = cleanNick(input.value);
      if (v !== input.value) input.value = v;
      this.draft.nick = v.trim();
      this.refreshLive();
    } else if (input.name === 'abbr') {
      const v = cleanAbbr(input.value);
      if (v !== input.value) input.value = v;
      this.abbrTouched = true;
      if (v.length >= 2) this.draft.abbr = v;
      this.refreshLive();
    } else if (input.dataset.custom) {
      (this.draft as unknown as Record<string, string>)[input.dataset.custom] = input.value.toLowerCase();
      this.changed(false);
    }
  }

  private setCity(name: string): void {
    this.draft.city = name;
    if (!this.abbrTouched) this.draft.abbr = cityAbbr(name);
    this.render();
  }

  private go(delta: number): void {
    const i = STEPS.findIndex((s) => s.id === this.step);
    const next = STEPS[i + delta];
    if (!next) return;
    if (delta > 0 && this.step === 'nom' && !this.valid()) return;
    this.step = next.id;
    this.render();
  }

  private valid(): boolean {
    return this.draft.nick.trim().length >= 2 && this.draft.abbr.length >= 2;
  }

  private randomize(): void {
    const r = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
    const city = this.mode === 'edit' ? this.draft.city : r(CITIES).name;
    const combo = r(COMBOS);
    this.draft = {
      ...this.draft,
      city,
      nick: r([...cityInfo(city).nicks, ...GENERIC_NICKS]),
      abbr: this.abbrTouched && this.mode === 'edit' ? this.draft.abbr : cityAbbr(city),
      primary: combo[0],
      secondary: combo[1],
      accent: combo[2],
      shape: r(LOGO_SHAPES),
      symbol: r(LOGO_SYMBOLS),
      pattern: r(LOGO_PATTERNS),
    };
    this.render();
    this.schedulePreview();
  }

  /** Un réglage visuel a changé : on redessine et on relance l'aperçu 3D. */
  private changed(full = true): void {
    if (full) this.render();
    else this.refreshLive();
    this.schedulePreview();
  }

  private schedulePreview(delay = 280): void {
    window.clearTimeout(this.previewTimer);
    const token = ++this.previewToken;
    this.previewTimer = window.setTimeout(() => {
      void this.hooks.preview({ ...this.draft }).then((urls) => {
        if (token !== this.previewToken || this.el.hidden) return;
        const box = this.el.querySelector('.idx-buildings');
        if (box && urls.length) box.innerHTML = urls.map((u) => `<img src="${u}" alt="">`).join('');
      });
    }, delay);
  }

  // ---------- Dessin ----------

  private render(): void {
    const panel = this.el.querySelector<HTMLElement>('.idx-panel')!;
    const i = STEPS.findIndex((s) => s.id === this.step);
    const title = this.mode === 'relocate' ? 'Nouvelle ville' : this.mode === 'edit' ? 'Identité de la franchise' : 'Fonde ta franchise';
    const sub =
      this.mode === 'relocate'
        ? 'Ta franchise déménage : choisis sa nouvelle ville. Tu peux aussi changer de nom, de couleurs ou de logo.'
        : this.mode === 'edit'
          ? 'Change la ville, le nom, les couleurs ou le logo quand tu veux. Toute la ville suit.'
          : 'Ton équipe est prête à jouer. Choisis sa ville, son nom, ses couleurs et son logo : tes bâtiments les porteront.';
    const thumbs = this.el.querySelector('.idx-buildings')?.innerHTML ?? '';
    panel.innerHTML = `
      <header class="idx-head">
        <div><small class="idx-eyebrow">${this.mode === 'create' ? 'Nouvelle équipe' : 'Franchise'}</small><h2>${title}</h2><p>${sub}</p></div>
        <nav class="idx-steps">${STEPS.map((s, k) => `<button data-step="${s.id}" class="${s.id === this.step ? 'on' : ''} ${k < i ? 'done' : ''}"><b>${k + 1}</b>${s.label}</button>`).join('')}</nav>
        ${this.mode === 'create' ? '' : '<button class="idx-x" data-act="close" aria-label="Fermer">×</button>'}
      </header>
      <div class="idx-body">
        <div class="idx-main">${this.stepHtml()}</div>
        <aside class="idx-preview">${this.previewHtml(thumbs)}</aside>
      </div>
      <footer class="idx-foot">
        <button class="pill" data-act="random" title="Tout tirer au hasard">🎲 Au hasard</button>
        <span class="idx-grow"></span>
        ${i > 0 ? '<button class="pill" data-act="prev">Retour</button>' : ''}
        ${
          i < STEPS.length - 1
            ? `<button class="${this.mode === 'create' ? 'cta' : 'pill'}" data-act="next" ${this.step === 'nom' && !this.valid() ? 'disabled' : ''}>Suivant</button>`
            : ''
        }
        ${
          i === STEPS.length - 1 || this.mode !== 'create'
            ? `<button class="cta${i === STEPS.length - 1 ? ' big' : ''}" data-act="finish" ${this.valid() ? '' : 'disabled'}>${this.mode === 'create' ? `Fonder les ${esc(this.draft.nick)}` : 'Enregistrer'}</button>`
            : ''
        }
      </footer>`;
    if (this.step === 'nom') {
      const input = panel.querySelector<HTMLInputElement>('input[name=nick]');
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }
  }

  /** Met à jour l'aperçu et les textes sans redessiner l'étape (pendant la saisie). */
  private refreshLive(): void {
    const prev = this.el.querySelector('.idx-preview');
    if (prev) prev.innerHTML = this.previewHtml(this.el.querySelector('.idx-buildings')?.innerHTML ?? '');
    const full = this.el.querySelector('.idx-fullname');
    if (full) full.textContent = teamName(this.draft);
    const next = this.el.querySelector<HTMLButtonElement>('[data-act=next]');
    if (next) next.disabled = this.step === 'nom' && !this.valid();
    const finish = this.el.querySelector<HTMLButtonElement>('[data-act=finish]');
    if (finish) {
      finish.disabled = !this.valid();
      if (this.mode === 'create') finish.textContent = `Fonder les ${this.draft.nick}`;
    }
    this.el.querySelectorAll<HTMLElement>('[data-color][data-role]').forEach((b) => {
      b.classList.toggle('on', (this.draft as unknown as Record<string, string>)[b.dataset.role!] === b.dataset.color);
    });
    this.el.querySelectorAll<HTMLInputElement>('[data-custom]').forEach((inp) => {
      const v = (this.draft as unknown as Record<string, string>)[inp.dataset.custom!];
      inp.parentElement!.style.setProperty('--c', v);
    });
  }

  private previewHtml(thumbs: string): string {
    const d = this.draft;
    const c = cityInfo(d.city);
    return `
      <div class="idx-card" style="--p:${d.primary};--s:${d.secondary}">
        <div class="idx-logo">${logoSvg(d, 150)}</div>
        <small>${esc(c.name)} · ${c.region}</small>
        <h3>${esc(teamName(d))}</h3>
        <div class="idx-jerseys"><span>${avatar({ id: 23, name: `Alex ${d.nick}` }, true)}</span><span>${avatar({ id: 8, name: 'Sam Rivière' }, true)}</span></div>
      </div>
      <div class="idx-city-look"><small>Ta ville à tes couleurs</small><div class="idx-buildings">${thumbs}</div></div>`;
  }

  private stepHtml(): string {
    switch (this.step) {
      case 'ville': return this.cityStep();
      case 'nom': return this.nameStep();
      case 'couleurs': return this.colorStep();
      case 'logo': return this.logoStep();
    }
  }

  private cityStep(): string {
    const mountains = [[250, 95], [290, 70], [320, 96], [380, 72], [440, 92], [470, 70], [180, 84], [150, 70]]
      .map(([x, y]) => `<path class="mt" d="M${x - 14} ${y + 10} L${x} ${y - 10} L${x + 14} ${y + 10} Z"/>`)
      .join('');
    const pins = CITIES.map((c) => {
      const on = c.name === this.draft.city;
      const right = c.x < 470 && !c.left;
      return `<g class="pin ${on ? 'on' : ''} ${c.region === 'Métropole' ? 'metro' : ''}" data-city="${esc(c.name)}" transform="translate(${c.x} ${c.y})">
        <circle class="hit" r="16"/>
        ${on ? '<circle class="ring" r="14"/>' : ''}
        <circle class="dot" r="${c.region === 'Métropole' ? 7 : 5}"/>
        <text x="${right ? 10 : -10}" y="4" text-anchor="${right ? 'start' : 'end'}">${esc(c.name)}</text>
      </g>`;
    }).join('');
    return `
      <div class="idx-map-wrap">
        <svg class="idx-map" viewBox="0 0 600 420">
          <defs><pattern id="idxSea" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 7 Q3.5 4 7 7 T14 7" fill="none" stroke="#bfe3ef" stroke-width="1"/></pattern></defs>
          <rect x="-400" y="-200" width="1400" height="820" fill="#d8eff6"/>
          <rect x="-400" y="-200" width="1400" height="820" fill="url(#idxSea)"/>
          <path class="land shadow" d="${LAND_PATH}" transform="translate(4 6)"/>
          <path class="land" d="${LAND_PATH}"/>
          <path class="land" d="${ISLAND_PATH}"/>
          <path class="forest" d="M150 250 q20 -30 50 -10 q30 -20 40 20 q-10 30 -45 25 q-35 5 -45 -35 Z"/>
          <path class="forest" d="M360 250 q22 -20 45 -4 q18 18 0 40 q-30 10 -45 -36 Z"/>
          ${mountains}
          <path class="river" d="${RIVER_PATH}"/>
          <ellipse class="lake" cx="232" cy="210" rx="18" ry="10"/>
          ${pins}
          <g class="compass" transform="translate(560 40)"><circle r="16"/><path d="M0 -13 L4 0 L0 13 L-4 0 Z"/><text y="-19" text-anchor="middle">N</text></g>
        </svg>
        <div class="idx-cityinfo"></div>
      </div>`.replace('<div class="idx-cityinfo"></div>', `<div class="idx-cityinfo">${this.cityInfoHtml()}</div>`);
  }

  private cityInfoHtml(): string {
    const name = this.hoverCity ?? this.draft.city;
    const c = cityInfo(name);
    const chosen = name === this.draft.city;
    return `<small>${chosen ? 'Ta ville' : 'Clique pour choisir'} · ${c.region}</small><b>${esc(c.name)}</b><p>${esc(c.tagline)}</p>
      ${c.name !== 'Hoop City' ? '<em>Le club de cette ville quittera la ligue : tu prends sa place.</em>' : '<em>La ville de départ, au centre du pays.</em>'}`;
  }

  private drawCityInfo(): void {
    const box = this.el.querySelector('.idx-cityinfo');
    if (box) box.innerHTML = this.cityInfoHtml();
  }

  private nameStep(): string {
    const d = this.draft;
    const sugg = [...new Set([...cityInfo(d.city).nicks, ...GENERIC_NICKS])].slice(0, 9);
    return `
      <div class="idx-form">
        <label class="idx-field"><span>Surnom de l'équipe</span>
          <input name="nick" value="${esc(d.nick)}" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Ex. : Requins">
        </label>
        <div class="idx-chips">${sugg.map((n) => `<button class="chip-btn ${n === d.nick ? 'on' : ''}" data-nick="${esc(n)}">${esc(n)}</button>`).join('')}</div>
        <label class="idx-field short"><span>Sigle (2 à 4 lettres)</span>
          <input name="abbr" value="${esc(d.abbr)}" maxlength="4" autocomplete="off" spellcheck="false">
        </label>
        <div class="idx-fullwrap"><small>Nom complet</small><b class="idx-fullname">${esc(teamName(d))}</b></div>
      </div>`;
  }

  private colorStep(): string {
    const d = this.draft as unknown as Record<string, string>;
    const rows = COLOR_ROLES.map((r) => {
      const sw = PALETTE.map((c) => `<button class="sw ${d[r.key] === c.hex ? 'on' : ''}" style="--c:${c.hex}" data-role="${r.key}" data-color="${c.hex}" title="${c.name}" aria-label="${c.name}"></button>`).join('');
      return `<div class="idx-colorrow"><div class="lbl"><b>${r.label}</b><small>${r.hint}</small></div><div class="sws">${sw}<label class="sw custom" style="--c:${d[r.key]}" title="Autre couleur"><input type="color" data-custom="${r.key}" value="${d[r.key]}"></label></div></div>`;
    }).join('');
    const combos = COMBOS.map((c, i) => `<button class="combo" data-combo="${i}" title="Appliquer">${c.map((x) => `<i style="background:${x}"></i>`).join('')}</button>`).join('');
    const warn = distance(this.draft.primary, this.draft.secondary) < 70 ? '<p class="idx-warn">Tes deux couleurs se ressemblent beaucoup : ton symbole et tes enseignes vont se fondre dans le reste.</p>' : '';
    return `
      <div class="idx-colors">
        ${rows}
        ${warn}
        <div class="idx-combos"><small>Combinaisons</small><div>${combos}<button class="pill small" data-act="swap">Inverser principale et secondaire</button></div></div>
      </div>`;
  }

  private logoStep(): string {
    const d = this.draft;
    const tile = (attr: string, value: string, label: string, id: TeamIdentity, on: boolean) =>
      `<button class="idx-tile ${on ? 'on' : ''}" data-${attr}="${value}">${logoSvg(id, 42, { text: false })}<small>${label}</small></button>`;
    const shapes = LOGO_SHAPES.map((s) => tile('shape', s, SHAPE_NAMES[s], { ...d, shape: s }, s === d.shape)).join('');
    const symbols = LOGO_SYMBOLS.map((s) => tile('symbol', s, SYMBOL_NAMES[s], { ...d, symbol: s }, s === d.symbol)).join('');
    const patterns = LOGO_PATTERNS.map((p) => tile('pattern', p, PATTERN_NAMES[p], { ...d, pattern: p }, p === d.pattern)).join('');
    return `
      <div class="idx-logoedit">
        <h4>Forme</h4><div class="idx-tiles">${shapes}</div>
        <h4>Symbole</h4><div class="idx-tiles">${symbols}</div>
        <h4>Motif</h4><div class="idx-tiles">${patterns}</div>
        <button class="idx-toggle ${d.showAbbr ? 'on' : ''}" data-act="abbr-toggle"><i></i>Afficher le sigle « ${esc(d.abbr)} » sur le logo</button>
      </div>`;
  }
}

/** Couleur de texte lisible sur une couleur donnée. */
export const inkOn = (hex: string) => (isLight(hex) ? '#141a21' : '#ffffff');
