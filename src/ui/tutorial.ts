import type { Game } from '../core/game';
import { TEAM_UNLOCK_FANS } from '../core/game';
import type { BuildingId } from '../data/buildings';

/** Ce que le tutoriel regarde pour savoir où en est le joueur. */
export interface TutorialContext {
  game: Game;
  tool: BuildingId | 'demolish' | null;
  catalogOpen: boolean;
  franchiseOpen: boolean;
  cardOpen: boolean;
}

interface Step {
  text: (c: TutorialContext) => string;
  /** Élément à montrer (sélecteur CSS), ou null : bulle en haut au centre. */
  target: (c: TutorialContext) => string | null;
  done: (c: TutorialContext) => boolean;
  /** Bouton pour passer à la suite quand l'étape n'attend pas d'action. */
  button?: string;
  /** L'étape parle de l'écran Franchise : sinon la bulle se cache tant qu'il est ouvert. */
  franchise?: boolean;
}

/** Montre le bouton Construire tant que le catalogue est fermé, sinon la carte du bâtiment. */
const pickIn = (id: BuildingId) => (c: TutorialContext) =>
  c.tool === id ? null : c.catalogOpen ? `[data-buy=${id}]` : c.tool ? '.placing [data-place=catalog]' : '[data-act=catalog]';

const STEPS: Step[] = [
  {
    text: () => "Bienvenue à <b>Hoop City</b> ! Tu bâtis la ville d'une franchise de basket : les bâtiments rapportent des dollars et des fans, et ton équipe monte de ligue. Ouvre le catalogue.",
    target: () => '[data-act=catalog]',
    done: (c) => c.catalogOpen || c.tool !== null || c.game.state.placements.length > 0,
  },
  {
    text: (c) => (c.tool === 'snack' ? 'Clique sur une case libre de la ville pour poser le stand. <kbd>R</kbd> le tourne, un glissé déplace la vue.' : 'Le <b>stand de snacks</b> rapporte des dollars en continu. Choisis-le.'),
    target: pickIn('snack'),
    done: (c) => c.game.owned('snack') > 0,
  },
  {
    text: (c) =>
      c.tool === 'playground'
        ? 'Pose-le <b>contre le stand</b> : la bulle verte montre les bonus de voisinage gagnés.'
        : 'Les dollars tombent tout seuls. Ajoute un <b>playground</b> : il attire des fans, et les fans rapportent aussi des dollars.',
    target: pickIn('playground'),
    done: (c) => c.game.owned('playground') > 0 || c.game.teamFounded(),
  },
  {
    text: (c) =>
      c.cardOpen
        ? `Chaque niveau augmente la production ; le niveau max dépend de la ligue de ton équipe. À <b>${TEAM_UNLOCK_FANS} fans</b>, l'équipe est fondée.`
        : `En attendant les <b>${TEAM_UNLOCK_FANS} fans</b> qui fondent ton équipe : clique sur un bâtiment posé (sans outil choisi) pour ouvrir sa fiche et l'<b>améliorer</b>.`,
    target: (c) => (c.cardOpen ? '.bld-card [data-a=one]' : null),
    done: (c) => c.game.teamFounded(),
  },
  {
    text: () => "Ton équipe est née ! C'est toi qui lances ses matchs : quand <b>Match prêt</b> s'allume, regarde l'adversaire, choisis ta tactique et joue. Chaque victoire rapporte des fans. Ouvre la <b>Franchise</b> pour voir l'effectif.",
    target: () => '[data-act=franchise]',
    done: (c) => c.franchiseOpen,
  },
  {
    text: () => 'Ici : ton cinq de départ, les matchs, la saison et le recrutement. Gagne le titre pour monter de ligue. Les objectifs en haut à gauche te guident ensuite. Bon match !',
    target: () => '.fr-tabs',
    done: () => false,
    button: "C'est parti",
    franchise: true,
  },
];

const KEY = 'hoop-city-tutorial';

/** Petit coach pour les premières minutes : une bulle qui montre quoi faire, étape par étape. */
export class Tutorial {
  private readonly el: HTMLDivElement;
  private step: number;
  private glow: Element | null = null;
  private lastHtml = '';

  /** `fresh` : nouvelle partie (sinon le tutoriel ne démarre pas pour une sauvegarde existante). */
  constructor(root: HTMLElement, fresh: boolean) {
    this.el = document.createElement('div');
    this.el.className = 'tuto';
    this.el.hidden = true;
    root.appendChild(this.el);
    const saved = Tutorial.read();
    this.step = saved ?? (fresh ? 0 : -1);
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (b?.dataset.t === 'skip') this.finish();
      if (b?.dataset.t === 'next') this.advance();
    });
  }

  private static read(): number | null {
    try {
      const v = localStorage.getItem(KEY);
      return v === null ? null : Number(v);
    } catch {
      return null;
    }
  }

  private write(): void {
    try {
      localStorage.setItem(KEY, String(this.step));
    } catch {
      /* pas de mémoire : le tutoriel reprendra au début */
    }
  }

  get active(): boolean {
    return this.step >= 0 && this.step < STEPS.length;
  }

  restart(): void {
    this.step = 0;
    this.lastHtml = '';
    this.write();
  }

  finish(): void {
    this.step = -1;
    this.write();
    this.hide();
  }

  private advance(): void {
    this.step++;
    if (this.step >= STEPS.length) this.finish();
    else this.write();
    this.lastHtml = '';
  }

  private hide(): void {
    this.el.hidden = true;
    this.glow?.classList.remove('tuto-glow');
    this.glow = null;
  }

  /** Appelé quelques fois par seconde : passe les étapes faites, puis place la bulle. */
  update(c: TutorialContext): void {
    if (!this.active) return;
    while (this.active && STEPS[this.step].done(c)) this.advance();
    if (!this.active) return;
    const s = STEPS[this.step];
    if (c.franchiseOpen && !s.franchise) {
      this.hide();
      return;
    }
    const html = `<div class="tuto-head"><small>Coach · ${this.step + 1}/${STEPS.length}</small><button data-t="skip">Passer le tutoriel</button></div>
      <p>${s.text(c)}</p>${s.button ? `<button class="cta small" data-t="next">${s.button}</button>` : ''}<i class="tuto-arrow"></i>`;
    if (html !== this.lastHtml) {
      this.el.innerHTML = html;
      this.lastHtml = html;
    }
    this.el.hidden = false;
    const sel = s.target(c);
    const target = sel ? document.querySelector(sel) : null;
    const visible = target && (target as HTMLElement).offsetParent !== null ? target : null;
    if (visible !== this.glow) {
      this.glow?.classList.remove('tuto-glow');
      visible?.classList.add('tuto-glow');
      this.glow = visible;
    }
    this.place(visible);
  }

  private place(target: Element | null): void {
    const w = this.el.offsetWidth;
    const h = this.el.offsetHeight;
    const vw = window.innerWidth;
    if (!target) {
      this.el.dataset.side = 'none';
      this.el.style.transform = `translate(${Math.round((vw - w) / 2)}px, 84px)`;
      return;
    }
    const r = target.getBoundingClientRect();
    const below = r.top + r.height / 2 < window.innerHeight / 2;
    const cx = r.left + r.width / 2;
    const x = Math.max(12, Math.min(vw - w - 12, cx - w / 2));
    const y = below ? r.bottom + 14 : r.top - h - 14;
    this.el.dataset.side = below ? 'below' : 'above';
    this.el.style.setProperty('--ax', `${Math.round(cx - x)}px`);
    this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
}
