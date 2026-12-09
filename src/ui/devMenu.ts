import * as dev from '../core/dev';
import type { Game } from '../core/game';
import { LEAGUES } from '../core/season';
import { formatNumber } from '../utils/format';
import { ICON } from './icons';
import './devMenu.css';

const DEV_KEY = 'hoop-city-dev';

/**
 * Le menu développeur n'existe qu'en mode développeur :
 * - `npm run dev` (serveur Vite local) ;
 * - une version construite avec VITE_DEV_MENU=1 (versions d'essai) ;
 * - ou une adresse terminée par #debug ou #dev (retenu dans ce navigateur jusqu'à « Quitter le mode dev »).
 * La version publiée pour les joueurs ne l'affiche jamais sans l'un des trois.
 */
export function devEnabled(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_DEV_MENU === '1') return true;
  try {
    if (location.hash === '#debug' || location.hash === '#dev') localStorage.setItem(DEV_KEY, '1');
    return localStorage.getItem(DEV_KEY) === '1';
  } catch {
    return location.hash === '#debug' || location.hash === '#dev';
  }
}

/** Ce que le menu demande au reste du jeu (vitesse du temps, redessiner la ville, messages). */
export interface DevHooks {
  getGame: () => Game;
  speed: () => number;
  setSpeed: (s: number) => void;
  /** La ville a changé (quartiers, niveaux) : on la redessine. */
  redraw: () => void;
  toast: (text: string, kind?: 'info' | 'good' | 'bad') => void;
  refresh: () => void;
}

const SPEEDS = [0, 1, 5, 20, 100];

type Action = { id: string; label: string; hint?: string; kind?: 'money' | 'fans' | 'gold' | 'team' };
const SECTIONS: { title: string; actions: Action[] }[] = [
  {
    title: 'Ressources',
    actions: [
      { id: 'money:1e4', label: '+10 k $', kind: 'money' },
      { id: 'money:1e6', label: '+1 M $', kind: 'money' },
      { id: 'money:1e9', label: '+1 Md $', kind: 'money' },
      { id: 'fans:1e3', label: '+1 k fans', kind: 'fans' },
      { id: 'fans:1e5', label: '+100 k fans', kind: 'fans' },
      { id: 'fans:1e7', label: '+10 M fans', kind: 'fans' },
      { id: 'prod:3600', label: '+1 h de production', hint: 'Argent et fans d’une heure de ville, sans matchs' },
      { id: 'trophies:10', label: '+10 trophées', kind: 'gold', hint: 'Pour tester les bonus de déménagement' },
    ],
  },
  {
    title: 'Ville',
    actions: [
      { id: 'districts', label: 'Débloquer les quartiers', hint: 'Port et Campus, sans condition' },
      { id: 'max', label: 'Bâtiments au niveau max', hint: 'Niveaux offerts, étoiles et primes comprises' },
      { id: 'ball', label: 'Ballon d’or maintenant', kind: 'gold' },
      { id: 'frenzy', label: 'Folie des fans 30 s', kind: 'gold' },
    ],
  },
  {
    title: 'Équipe et saison',
    actions: [
      { id: 'found', label: 'Fonder l’équipe', kind: 'team' },
      { id: 'skip', label: 'Sauter l’attente', hint: 'Prochain match, draft ou saison tout de suite' },
      { id: 'match', label: 'Jouer un match' },
      { id: 'season', label: 'Finir la saison', hint: 'Joue tous les matchs restants, playoffs compris' },
      { id: 'next', label: 'Saison suivante', hint: 'Finit la saison, draft automatique, nouvelle saison' },
      { id: 'tier:1', label: 'Ligue +1', kind: 'team' },
      { id: 'tier:-1', label: 'Ligue −1', kind: 'team' },
      { id: 'train', label: 'Rendre les entraînements', hint: 'Chaque joueur retrouve ses séances de la saison' },
    ],
  },
];

/** Panneau du menu développeur (² ou Maj + D). */
export class DevMenu {
  readonly el: HTMLElement;
  private readonly status: HTMLElement;
  private readonly speedBar: HTMLElement;
  private lastStatus = '';
  private readonly hooks: DevHooks;

  constructor(root: HTMLElement, hooks: DevHooks) {
    this.hooks = hooks;
    this.el = document.createElement('aside');
    this.el.className = 'dev-menu';
    this.el.hidden = true;
    this.el.setAttribute('aria-label', 'Menu développeur');
    this.el.innerHTML = `
      <header><div><small>Mode développeur</small><h2>Menu dev</h2></div>
        <button class="round" data-close aria-label="Fermer" title="Fermer (² ou Maj + D)">${ICON.close(16)}</button></header>
      <div class="dev-status"></div>
      <section><h5>Temps</h5><div class="dev-speed">${SPEEDS.map((s) => `<button data-speed="${s}">${s === 0 ? 'Pause' : `×${s}`}</button>`).join('')}</div></section>
      ${SECTIONS.map(
        (sec) => `<section><h5>${sec.title}</h5><div class="dev-grid">${sec.actions
          .map((a) => `<button data-a="${a.id}" class="${a.kind ?? ''}"${a.hint ? ` title="${a.hint}"` : ''}>${a.label}</button>`)
          .join('')}</div></section>`,
      ).join('')}
      <footer><button data-a="off" title="Le menu ne s'ouvrira plus dans ce navigateur (sauf en npm run dev)">Quitter le mode dev</button><span>² ou Maj + D</span></footer>`;
    root.appendChild(this.el);
    this.status = this.el.querySelector('.dev-status')!;
    this.speedBar = this.el.querySelector('.dev-speed')!;
    this.el.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.toggle(false);
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b) return;
      if (b.dataset.speed !== undefined) {
        this.hooks.setSpeed(Number(b.dataset.speed));
        this.refresh(true);
      } else if (b.dataset.a) this.run(b.dataset.a);
    });
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  toggle(force?: boolean): void {
    this.el.hidden = !(force ?? this.el.hidden);
    if (this.open) this.refresh(true);
  }

  /** État du jeu en direct (appelé 5 fois par seconde par la boucle). */
  refresh(force = false): void {
    if (!this.open) return;
    const g = this.hooks.getGame();
    const st = g.state;
    const s = st.season;
    const draft = st.draft && !st.draft.done;
    const wait = !s ? 'équipe pas encore fondée' : g.matchReady() ? 'match prêt' : g.offseasonStep() ? 'intersaison' : draft ? `draft · ${Math.ceil(st.draft!.timer)}\u00a0s` : `${s.phase === 'terminée' ? 'saison suivante' : 'prochain match'} dans ${Math.max(0, Math.ceil(st.nextMatchIn))}\u00a0s`;
    const html = `<div><b class="money">${formatNumber(st.dollars)} $</b><b class="fans">${formatNumber(st.fans)} fans</b><b class="gold">${formatNumber(st.trophies)} trophées</b></div>
      <p>${LEAGUES[st.tier]}${s ? ` · saison ${s.number} (${s.phase})` : ''} · ${wait}</p>`;
    if (force || html !== this.lastStatus) {
      this.status.innerHTML = html;
      this.lastStatus = html;
    }
    const speed = this.hooks.speed();
    this.speedBar.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === speed));
  }

  private run(id: string): void {
    const g = this.hooks.getGame();
    const [what, arg] = id.split(':');
    const n = Number(arg);
    let msg = '';
    let redraw = false;
    switch (what) {
      case 'money':
        g.devGrant(n, 0);
        msg = `+${formatNumber(n)} $`;
        break;
      case 'fans':
        g.devGrant(0, n);
        msg = `+${formatNumber(n)} fans`;
        break;
      case 'prod': {
        const r = dev.produce(g, n);
        msg = `1 h de production : +${formatNumber(r.dollars)} $, +${formatNumber(r.fans)} fans`;
        break;
      }
      case 'trophies':
        dev.addTrophies(g, n);
        msg = `+${n} trophées`;
        break;
      case 'districts': {
        const k = dev.unlockDistricts(g);
        msg = k ? `${k} quartier${k > 1 ? 's' : ''} débloqué${k > 1 ? 's' : ''}` : 'Tous les quartiers sont déjà ouverts';
        redraw = k > 0;
        break;
      }
      case 'max': {
        const k = dev.maxBuildings(g);
        msg = k ? `+${k} niveaux (max ${g.maxLevel()} en ${LEAGUES[g.state.tier]})` : g.state.placements.length ? 'Déjà au niveau max de la ligue' : 'Aucun bâtiment posé';
        redraw = k > 0;
        break;
      }
      case 'ball':
        msg = dev.spawnBall(g) ? 'Un ballon d’or est apparu' : 'Pose d’abord un bâtiment';
        break;
      case 'frenzy':
        dev.frenzy(g);
        msg = 'Folie des fans : production × 2';
        break;
      case 'found':
        msg = dev.foundTeam(g) ? 'Équipe fondée' : 'L’équipe existe déjà';
        break;
      case 'skip':
        if (!g.state.season) msg = 'Fonde d’abord l’équipe';
        else {
          dev.skipWait(g);
          msg = 'Plus d’attente';
        }
        break;
      case 'match':
        if (!g.state.season) msg = 'Fonde d’abord l’équipe';
        else g.playMatch();
        break;
      case 'season': {
        if (!g.state.season) msg = 'Fonde d’abord l’équipe';
        else {
          const k = dev.finishSeason(g);
          msg = k ? `${k} match${k > 1 ? 's' : ''} joué${k > 1 ? 's' : ''}` : 'La saison est déjà finie';
        }
        break;
      }
      case 'next':
        if (!g.state.season) msg = 'Fonde d’abord l’équipe';
        else msg = dev.nextSeason(g) ? `Saison ${g.state.season!.number} lancée` : 'La saison suivante n’a pas pu démarrer';
        break;
      case 'tier': {
        const before = g.state.tier;
        const name = dev.changeTier(g, n);
        msg = g.state.tier === before ? `Déjà en ${name}` : `${name}${g.state.season ? ' : la saison repart de zéro' : ''}`;
        break;
      }
      case 'train':
        dev.resetTrainings(g);
        msg = 'Entraînements rendus';
        break;
      case 'off':
        try {
          localStorage.removeItem(DEV_KEY);
        } catch {
          /* rien à retirer */
        }
        this.toggle(false);
        msg = 'Mode dev quitté pour ce navigateur';
        break;
    }
    if (redraw) this.hooks.redraw();
    this.hooks.refresh();
    if (msg) this.hooks.toast(msg, 'info');
    this.refresh(true);
  }
}
