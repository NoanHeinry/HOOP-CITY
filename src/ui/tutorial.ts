import type { Game } from '../core/game';
import { TEAM_UNLOCK_FANS } from '../core/game';
import type { BuildingId } from '../data/buildings';
import { myPickNumber } from '../core/draft';
import { MAX_ROSTER } from '../core/game';

/** Ce que le tutoriel regarde pour savoir où en est le joueur. */
export interface TutorialContext {
  game: Game;
  tool: BuildingId | 'demolish' | null;
  catalogOpen: boolean;
  franchiseOpen: boolean;
  cardOpen: boolean;
  /** Onglet ouvert dans l'écran Franchise. */
  franchiseTab?: string;
}

/** Une bulle des leçons d'intersaison : texte, cible, et bouton « Suivant » si elle n'attend pas d'action. */
interface Lesson {
  key: string;
  text: string;
  target: string | null;
  next?: boolean;
}

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

/**
 * Première intersaison : le jeu attend le joueur (pas de compte à rebours) et le coach
 * explique chaque étape, des contrats à la draft, jusqu'au lancement de la saison suivante.
 * `sub` : sous-étape (bulles « Suivant ») dans l'écran ouvert.
 */
function offseasonLesson(c: TutorialContext, sub: number): Lesson | null {
  const g = c.game;
  if (!g.guidedOffseason()) return null;
  const step = g.offseasonStep();
  const s = g.state.season!;
  if (!c.franchiseOpen) {
    return {
      key: 'open',
      text:
        step === 'launch'
          ? `Tout est prêt pour la saison ${s.number + 1}. Ouvre la <b>Franchise</b> pour la lancer.`
          : `<b>Fin de la saison ${s.number} !</b> Avant la suivante, l'intersaison se joue en étapes : ${g.contractsOpen() && step === 'contracts' ? '<b>contrats</b>, ' : ''}<b>draft</b>, puis lancement. Pas de chrono : le jeu t'attend. Ouvre la <b>Franchise</b>.`,
      target: '[data-act=franchise]',
    };
  }
  if (step === 'contracts') {
    const n = g.expiring().length;
    if (c.franchiseTab !== 'contrats')
      return { key: 'ct-tab', text: `<b>Étape 1 · Contrats.</b> ${plural(n, 'joueur')} ${n > 1 ? 'arrivent' : 'arrive'} en fin de contrat. Ouvre l'onglet <b>Contrats</b>.`, target: '[data-tab=contrats]' };
    const lessons: Lesson[] = [
      {
        key: 'ct-0',
        text: "Chaque ligne est un joueur en fin de contrat. Regarde sa <b>tendance</b> (un jeune progresse, un vétéran décline) et sa <b>demande</b> : le salaire qu'il veut pour la saison prochaine.",
        target: '.ct-row',
        next: true,
      },
      {
        key: 'ct-1',
        text: "<b>Prolonger</b> le garde : choisis la durée, de 1 à 4 saisons. <b>Libérer</b> le laisse partir gratuitement et fait de la place sous le plafond. Sans choix, il prolonge à sa demande.",
        target: '.ct-row .ct-act',
        next: true,
      },
      {
        key: 'ct-2',
        text: 'En bas, ta masse salariale après tes choix : au-delà du plafond, tu paies une taxe et ne peux plus signer d’agent libre. Quand c’est bon, clique sur <b>Valider</b>.',
        target: '.ct-foot .cta',
      },
    ];
    return lessons[Math.min(sub, lessons.length - 1)];
  }
  if (step === 'draft') {
    const d = g.state.draft!;
    const no = myPickNumber(d);
    if (c.franchiseTab !== 'recrutement')
      return {
        key: 'dr-tab',
        text: `<b>${g.contractsOpen() ? 'Étape 2' : 'Étape 1'} · Draft.</b> Chaque club choisit un jeune joueur, le moins bien classé en premier : tu as le <b>${no}${no === 1 ? 'er' : 'e'} choix</b>. Ouvre <b>Recrutement</b>.`,
        target: '[data-tab=recrutement]',
      };
    const full = g.state.roster.length >= MAX_ROSTER;
    const lessons: Lesson[] = [
      { key: 'dr-0', text: "À gauche, l'ordre des choix : les clubs placés avant toi ont déjà pris leur jeune. Les meilleurs partent vite !", target: '.draft-order', next: true },
      full
        ? { key: 'dr-full', text: `Ton effectif est complet (${MAX_ROSTER} joueurs) : clique sur <b>Passer mon tour</b>, ou libère d'abord un joueur dans l'Effectif.`, target: '.draft-order [data-act=draft-pass]' }
        : {
            key: 'dr-1',
            text: 'Les jeunes sont moins forts que tes titulaires, mais progressent chaque saison jusqu’à 24 ans : potentiel <b>A+</b> = +5 par saison, <b>C</b> = +2. Clique sur <b>Choisir</b> sous celui qui te plaît.',
            target: '.draft-pool .pcard',
          },
    ];
    return lessons[Math.min(sub, lessons.length - 1)];
  }
  if (step === 'launch') {
    return {
      key: 'launch',
      text: `<b>Dernière étape.</b> Ton effectif est prêt : clique sur <b>Lancer la saison ${s.number + 1}</b>. Aux prochaines intersaisons, un compte à rebours reviendra (le jeu choisira pour toi si tu tardes).`,
      target: '.next-match [data-act=play]',
    };
  }
  return null;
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
  /** Leçon d'intersaison : clé de la bulle affichée, sous-étape, et masquée par le joueur. */
  private lessonKey = '';
  private lessonGroup = '';
  private lessonSub = 0;
  private lessonHidden = false;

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
      if (b?.dataset.t === 'lesson-next') {
        this.lessonSub++;
        this.lastHtml = '';
      }
      if (b?.dataset.t === 'lesson-hide') {
        this.lessonHidden = true;
        this.hide();
      }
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
    // Première intersaison : le coach passe aux leçons, même si la dernière bulle du début n'a pas été fermée.
    if (this.active && c.game.guidedOffseason()) this.finish();
    if (!this.active) {
      this.updateLesson(c);
      return;
    }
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

  /** Leçons d'intersaison (après le tutoriel du début). */
  private updateLesson(c: TutorialContext): void {
    const lesson = offseasonLesson(c, this.lessonSub);
    if (!lesson) {
      // Intersaison finie : on oublie l'état de la bulle.
      if (this.lessonKey) this.hide();
      this.lessonKey = '';
      this.lessonGroup = '';
      this.lessonSub = 0;
      if (!c.game.guidedOffseason()) this.lessonHidden = false;
      return;
    }
    if (this.lessonHidden) return;
    // Nouvelle étape (contrats → draft…) : les bulles « Suivant » repartent du début.
    const group = lesson.key.replace(/-\d+$|-full$/, '');
    if (group !== this.lessonGroup) {
      this.lessonGroup = group;
      if (this.lessonSub) {
        this.lessonSub = 0;
        this.updateLesson(c);
        return;
      }
    }
    const html = `<div class="tuto-head"><small>Coach · Intersaison</small><button data-t="lesson-hide">Masquer</button></div>
      <p>${lesson.text}</p>${lesson.next ? '<button class="cta small" data-t="lesson-next">Suivant</button>' : ''}<i class="tuto-arrow"></i>`;
    if (html !== this.lastHtml) {
      this.el.innerHTML = html;
      this.lastHtml = html;
    }
    this.el.hidden = false;
    const target = lesson.target ? document.querySelector<HTMLElement>(lesson.target) : null;
    const visible = target && target.offsetParent !== null ? target : null;
    if (lesson.key !== this.lessonKey) {
      this.lessonKey = lesson.key;
      // La cible peut être plus bas dans l'écran : on la fait venir à l'écran.
      visible?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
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
