import { BALANCE, evolutionName, getBuilding, STAR_BUILDINGS } from '../data/buildings';
import { isBrand, isSession, type Session } from '../core/facilities';
import { currentIdentity, teamName } from '../core/identity';
import { albumBonus, MAX_ROSTER, TEAM_UNLOCK_FANS, type Game } from '../core/game';
import { ACHIEVEMENT_BONUS, ACHIEVEMENTS, GROUP_NAMES, type AchievementGroup } from '../core/achievements';
import { overall, POSITION_NAMES, POSITIONS, STAT_KEYS, teamProfile, type Player, type StatKey } from '../core/players';
import { UPGRADES } from '../core/prestige';
import { fmt1, LEAGUES, perGame, pct, TEAM_NAME } from '../core/season';
import { formatNumber } from '../utils/format';
import { ICON } from './icons';
import { avatar } from './avatar';
import { crest } from './playerArt';
import { draftedBy, myPickNumber, onTheClock, type Draft } from '../core/draft';
import { badge } from './league';
import { renderMatch, type MatchUi } from './matchView';
import { currentRound, renderHistory, renderMatches, renderSeasonReport } from './seasonView';
import { benchDeal, cityRow, contractLine, dealTag, pctText, perMin, renderContracts, salaryRow, sessionPicker, tacticRow } from './teamView';
import { preferredYears } from '../core/contracts';
import type { Dim, Tactic } from '../core/tactics';
import { morph } from './morph';

type Tab = 'equipe' | 'contrats' | 'matchs' | 'saison' | 'recrutement' | 'palmares' | 'heritage';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const STAT_LABEL: Record<StatKey, string> = { tir: 'Tir', defense: 'Défense', passe: 'Passe', rebond: 'Rebond', physique: 'Physique' };
const RARITY_CLASS: Record<Player['rarity'], string> = { commun: 'commun', rare: 'rare', épique: 'epique', légende: 'legende' };

const hex = (value: number | string) =>
  `<span class="hex"><svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2l17 10v20L20 42 3 32V12z"/></svg><b>${value}</b></span>`;

/** Change un texte seulement s'il a changé (évite un recalcul de mise en page toutes les 200 ms). */
function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function split(name: string): [string, string] {
  const i = name.indexOf(' ');
  return i < 0 ? ['', name] : [name.slice(0, i), name.slice(i + 1)];
}

/**
 * Écran « Franchise » plein écran : composition en cartes de joueurs
 * (5 titulaires, banc, note d'équipe), saison, recrutement et héritage.
 */
export class FranchisePanel {
  private readonly el: HTMLElement;
  private readonly body: HTMLElement;
  private readonly timer: HTMLElement;
  private tab: Tab = 'equipe';
  private shownRevision = -1;
  private selected: number | null = null;
  /** Séance d'entraînement choisie dans la fiche joueur. */
  private session: Session = 'generale';
  /** Journée affichée dans l'onglet Matchs (null = la plus récente). */
  private round: number | null = null;
  /** Match ouvert (index dans les détails de la saison) et son onglet. */
  private match: number | null = null;
  private matchSeason = 0;
  private mui: MatchUi = { tab: 'resume', period: 0, filter: [0, 0] };
  private game: Game;
  /** Sections repliables ouvertes dans l'Effectif (la tactique est ouverte au départ). */
  private readonly folds = new Set<string>(['tactique']);
  private readonly onRelocate: () => void;
  /** Ouvre l'éditeur d'identité (clic sur le logo et le nom). */
  onEditIdentity?: () => void;
  /** Ouvre l'avant-match (boutons « Jouer »). */
  onPlay?: () => void;
  private shownIdentity = '';
  private readonly toast: (text: string, kind?: 'info' | 'bad' | 'good') => void;

  constructor(root: HTMLElement, game: Game, onRelocate: () => void, toast: (text: string, kind?: 'info' | 'bad' | 'good') => void) {
    this.game = game;
    this.onRelocate = onRelocate;
    this.toast = toast;
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="franchise" hidden>
        <section class="fr-panel" role="dialog" aria-label="Franchise">
          <header class="fr-head">
            <button class="fr-team" data-act="identity" title="Modifier l’identité de la franchise"><span class="fr-crest">${crest(40)}</span><div><small id="frLeague"></small><h2 id="frName">${esc(TEAM_NAME)}</h2></div><span class="fr-edit">${ICON.edit(14)}</span></button>
            <nav class="fr-tabs">
              <button data-tab="equipe" class="on">Effectif</button><button data-tab="contrats" hidden>Contrats</button><button data-tab="matchs">Matchs</button><button data-tab="saison">Saison</button><button data-tab="recrutement">Recrutement</button><button data-tab="palmares">Palmarès</button><button data-tab="heritage">Héritage</button>
            </nav>
            <div class="next-match"><span id="matchTimer"></span><button data-act="play">Jouer</button></div>
            <button class="round" data-act="close" aria-label="Fermer">${ICON.close(18)}</button>
          </header>
          <div class="fr-body"></div>
        </section>
      </div>`,
    );
    this.el = root.querySelector('.franchise')!;
    this.body = this.el.querySelector('.fr-body')!;
    this.timer = this.el.querySelector('#matchTimer')!;
    this.el.addEventListener('pointerdown', (e) => {
      if (e.target === this.el) this.toggle(false);
    });
    // Un seul écouteur pour tout l'écran : le contenu est redessiné sans perdre les clics.
    this.el.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button, [data-pick], [data-match]');
      if (!t) return;
      if (t.dataset.tab) {
        this.setTab(t.dataset.tab as Tab);
        if (this.tab === 'matchs') this.match = null;
        this.redraw(true);
        return;
      }
      if (t.dataset.match) {
        this.showMatch(Number(t.dataset.match));
        return;
      }
      if (t.dataset.mtab) {
        this.mui.tab = t.dataset.mtab as MatchUi['tab'];
        this.redraw();
        return;
      }
      if (t.dataset.period) {
        this.mui.period = Number(t.dataset.period);
        this.redraw();
        return;
      }
      if (t.dataset.round) {
        this.round = Number(t.dataset.round);
        this.redraw();
        return;
      }
      if (t.dataset.pick) {
        this.pick(Number(t.dataset.pick));
        return;
      }
      this.act(t.dataset.act ?? '', Number(t.dataset.id), t);
    });
    // Sections repliables : on garde l'état ouvert / fermé d'un redessin à l'autre.
    this.el.addEventListener(
      'toggle',
      (e) => {
        const d = e.target as HTMLDetailsElement;
        if (!d.dataset?.fold) return;
        if (d.open) this.folds.add(d.dataset.fold);
        else this.folds.delete(d.dataset.fold);
      },
      true,
    );
    // Échap ferme d'abord la fiche du joueur choisi.
    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.selected !== null) {
        this.selected = null;
        this.redraw();
        e.stopPropagation();
      }
    });
    // Filtre par joueur de la carte des tirs.
    this.el.addEventListener('change', (e) => {
      const sel = e.target as HTMLSelectElement;
      if (!sel.dataset.shooter) return;
      this.mui.filter[Number(sel.dataset.shooter) as 0 | 1] = Number(sel.value);
      this.redraw();
    });
  }

  private setTab(tab: Tab): void {
    this.tab = tab;
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    this.selected = null;
  }

  private showMatch(detail: number): void {
    this.match = detail;
    this.matchSeason = this.game.state.season?.number ?? 0;
    this.mui = { tab: 'resume', period: 0, filter: [0, 0] };
    this.redraw(true);
  }

  /** Ouvre l'écran d'un de tes matchs (depuis la carte d'après-match). */
  openMatch(detail: number): void {
    this.setTab('matchs');
    this.el.hidden = false;
    this.showMatch(detail);
  }

  setGame(game: Game): void {
    this.game = game;
    this.selected = null;
    this.match = null;
    this.round = null;
    this.shownRevision = -1;
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  /** Onglet affiché (le coach s'en sert pour guider l'intersaison). */
  get currentTab(): string {
    return this.tab;
  }

  toggle(force?: boolean): void {
    this.el.hidden = !(force ?? !!this.el.hidden);
    this.selected = null;
    this.redraw();
  }

  /** Onglet suivant (dir = 1) ou précédent (dir = -1), en sautant ceux qui sont cachés. Raccourcis ← et →. */
  cycleTab(dir: 1 | -1): void {
    const tabs = [...this.el.querySelectorAll<HTMLElement>('[data-tab]')].filter((b) => !b.hidden);
    const i = tabs.findIndex((b) => b.dataset.tab === this.tab);
    tabs[(i + dir + tabs.length) % tabs.length].click();
  }

  /** Bouton « Jouer » du bandeau (raccourci J). */
  playNext(): void {
    const btn = this.el.querySelector<HTMLButtonElement>('[data-act=play]');
    if (btn && !btn.hidden && !btn.disabled) btn.click();
  }

  private redraw(top = false): void {
    this.shownRevision = -1;
    this.refresh();
    if (top) this.body.scrollTop = 0;
  }

  /** Premier clic : sélectionne un joueur. Second clic sur un autre : échange les deux. */
  private pick(id: number): void {
    if (this.selected === null || this.selected === id) {
      this.selected = this.selected === id ? null : id;
      this.redraw();
      return;
    }
    const ok = this.game.swap(this.selected, id);
    if (!ok) this.selected = id;
    else {
      this.selected = null;
      this.toast('Composition modifiée', 'good');
    }
    this.redraw();
  }

  private act(action: string, id: number, el?: HTMLElement): void {
    const g = this.game;
    switch (action) {
      case 'tactic':
        if (el?.dataset.dim && el.dataset.val) g.setTactic(el.dataset.dim as Dim, el.dataset.val as Tactic[Dim]);
        break;
      case 'advice':
        if (g.applyAdvice()) this.toast('Conseil du coach appliqué', 'good');
        break;
      case 'years':
        g.setDecision(id, Number(el?.dataset.y));
        break;
      case 'let-go':
        if (!g.setDecision(id, 0)) this.toast('Il faut garder au moins 5 joueurs', 'bad');
        break;
      case 'keep': {
        const p = g.state.roster.find((x) => x.id === id);
        if (p) g.setDecision(id, preferredYears(p));
        break;
      }
      case 'to-draft':
        g.confirmContracts();
        this.setTab('recrutement');
        this.redraw(true);
        return;
      case 'to-team':
        g.confirmContracts();
        this.setTab('equipe');
        this.redraw(true);
        return;
      case 'close':
        this.toggle(false);
        return;
      case 'play':
        // Pendant la draft, le bouton mène au choix du jeune joueur.
        if (g.draftOpen()) {
          this.setTab('recrutement');
          this.redraw(true);
          return;
        }
        // Première intersaison : on valide d'abord les contrats, puis on lance la saison à la main.
        if (g.offseasonStep() === 'contracts') {
          this.setTab('contrats');
          this.redraw(true);
          return;
        }
        if (g.offseasonStep() === 'launch') {
          g.launchSeason();
          this.setTab('equipe');
          this.toast(`La saison ${g.state.season?.number ?? ''} commence !`, 'good');
          break;
        }
        this.onPlay?.();
        return;
      case 'draft': {
        const r = g.draftPick(id);
        if (r === 'full') this.toast(`Effectif complet (${MAX_ROSTER} joueurs max) : libère un joueur ou passe ton tour`, 'bad');
        if (r === 'ok') {
          const p = g.state.roster.at(-1);
          this.toast(p ? `${p.name} rejoint les ${currentIdentity().nick} !` : 'Draft terminée', 'good');
        }
        break;
      }
      case 'draft-pass':
        g.draftPick(null);
        this.toast('Tour passé', 'info');
        break;
      case 'auto':
        g.autoLineup();
        this.selected = null;
        break;
      case 'deselect':
        this.selected = null;
        break;
      case 'matches':
        this.match = null;
        this.redraw(true);
        return;
      case 'session':
        if (isSession(el?.dataset.s)) this.session = el.dataset.s;
        break;
      case 'sponsor': {
        const b = el?.dataset.b;
        if (!isBrand(b)) break;
        const r = g.setSponsor(b === g.state.sponsor ? null : b);
        if (r === 'shop') this.toast('Construis d’abord une boutique de cette marque', 'bad');
        if (r === 'season') this.toast('Un seul changement d’équipementier par saison', 'bad');
        if (r === 'ok' && g.state.sponsor) this.toast(`${getBuilding(g.state.sponsor).name} devient ton équipementier`, 'good');
        break;
      }
      case 'train':
        if (!g.train(id, g.sessionOpen(this.session) ? this.session : 'generale')) {
          const p = g.state.roster.find((x) => x.id === id);
          this.toast(p && g.trainingsLeft(p) === 0 ? 'Plus de séance pour ce joueur : attends la saison prochaine' : 'Pas assez de dollars pour cet entraînement', 'bad');
        }
        break;
      case 'sign': {
        const r = g.sign(id);
        if (r === 'money') this.toast('Pas assez de dollars pour ce contrat', 'bad');
        if (r === 'full') this.toast(`Effectif complet (${MAX_ROSTER} joueurs max) : libère un joueur`, 'bad');
        if (r === 'cap') this.toast('Plafond salarial atteint : libère un joueur ou attends la fin d’un contrat', 'bad');
        if (r === 'ok') this.toast('Contrat signé !', 'good');
        break;
      }
      case 'release':
        if (!g.release(id)) this.toast(g.state.roster.length <= 5 ? 'Il faut garder au moins 5 joueurs' : 'Pas assez de dollars pour l’indemnité de départ', 'bad');
        else this.selected = null;
        break;
      case 'scout':
        if (g.state.dollars < this.scoutCost()) {
          this.toast('Pas assez de dollars', 'bad');
          return;
        }
        g.state.dollars -= this.scoutCost();
        g.refreshFreeAgents();
        break;
      case 'upgrade':
        if (!g.buyUpgrade(UPGRADES[id].id)) this.toast('Pas assez de trophées', 'bad');
        break;
      case 'relocate':
        this.onRelocate();
        break;
      case 'identity':
        this.onEditIdentity?.();
        return;
    }
    this.redraw();
  }

  private scoutCost(): number {
    return 100 * Math.pow(3, this.game.state.tier);
  }

  /** Appelé souvent : ne redessine que si l'état a changé. */
  refresh(): void {
    if (this.el.hidden) return;
    const g = this.game;
    const s = g.state.season;
    const playBtn = this.el.querySelector<HTMLButtonElement>('[data-act=play]')!;
    const idKey = JSON.stringify(currentIdentity());
    if (idKey !== this.shownIdentity) {
      this.shownIdentity = idKey;
      this.el.querySelector('.fr-crest')!.innerHTML = crest(40);
      this.el.querySelector('#frName')!.textContent = teamName(currentIdentity());
    }
    setText(this.el.querySelector('#frLeague')!, `${LEAGUES[g.state.tier]} · ${g.state.stats.wins} V – ${g.state.stats.losses} D`);
    if (!s) {
      this.timer.textContent = `Équipe fondée à ${TEAM_UNLOCK_FANS} fans`;
      playBtn.hidden = true;
    } else {
      playBtn.hidden = false;
      const label = g.draftOpen() ? 'Draft' : s.phase === 'terminée' ? 'Nouvelle saison' : s.phase === 'playoffs' ? (s.bracket?.semis.length ? 'Finale' : 'Demi-finales') : `Journée ${s.round + 1}/${s.rounds.length}`;
      const left = g.draftOpen() ? g.state.draft!.timer : g.state.nextMatchIn;
      const step = g.offseasonStep();
      const ready = !g.draftOpen() && g.matchReady();
      // Première intersaison : pas de compte à rebours, le jeu attend tes choix.
      this.timer.textContent = g.guidedOffseason()
        ? step === 'contracts' ? 'Intersaison · contrats à décider' : step === 'draft' ? 'Intersaison · à toi de choisir' : 'Intersaison · tout est prêt'
        : g.state.identity === null ? `${label} · crée ton équipe` : ready ? `${label} · match prêt` : `${label} · ${Math.max(0, Math.ceil(left))} s`;
      playBtn.classList.toggle('ready', ready);
      playBtn.textContent = step === 'contracts' ? 'Contrats' : g.draftOpen() ? 'Choisir' : step === 'launch' ? `Lancer la saison ${s.number + 1}` : 'Jouer';
    }
    this.el.querySelector('[data-tab=recrutement]')!.classList.toggle('alert', g.draftOpen());
    // Onglet Contrats : seulement entre deux saisons, quand des contrats se terminent.
    const ct = this.el.querySelector<HTMLElement>('[data-tab=contrats]')!;
    const ctOpen = g.contractsOpen();
    ct.hidden = !ctOpen;
    ct.classList.toggle('alert', ctOpen && g.state.contractsDone !== s?.number && g.expiring().some((p) => p.decision === undefined));
    if (!ctOpen && this.tab === 'contrats') this.setTab('equipe');
    const dt = this.el.querySelector('#draftTimer');
    if (dt && g.state.draft) dt.textContent = `${Math.max(0, Math.ceil(g.state.draft.timer))} s`;
    if (this.shownRevision === g.revision) return;
    this.shownRevision = g.revision;
    // Mise à jour fine du DOM : pas de clignotement, le défilement et le survol restent en place.
    morph(this.body, this.render());
  }

  private render(): string {
    const g = this.game;
    if (this.tab === 'heritage') return this.renderLegacy();
    if (this.tab === 'palmares') return renderHistory(g);
    if (!g.teamFounded()) {
      return `<div class="fr-empty">${crest(72)}<h3>Pas encore d'équipe</h3><p>Atteins ${TEAM_UNLOCK_FANS} fans pour fonder ta franchise : tu choisiras sa ville, son nom, ses couleurs et son logo, et 5 joueurs t'attendent.</p></div>`;
    }
    const s = g.state.season!;
    if (this.tab === 'saison') return renderSeasonReport(g, s);
    if (this.tab === 'matchs') {
      // Le match ouvert appartient à une saison terminée : retour à la liste.
      if (this.match !== null && (this.matchSeason !== s.number || !s.details[this.match])) this.match = null;
      if (this.match !== null) return renderMatch(s, s.details[this.match], this.mui);
      const details = new Map(s.details.map((d, i) => [d.game, i]));
      return renderMatches(g, s, this.round ?? currentRound(s), details);
    }
    if (this.tab === 'recrutement') return this.renderMarket();
    if (this.tab === 'contrats' && g.contractsOpen()) return renderContracts(g, s);
    return this.renderTeam();
  }

  // ---------- Cartes ----------

  /** Grande carte verticale : note, illustration, postes et nom. */
  private bigCard(p: Player, opts: { team: boolean; pick?: boolean; footer?: string }): string {
    const [first, last] = split(p.name);
    const sel = this.selected === p.id ? ' selected' : '';
    return `<div class="pcard r-${RARITY_CLASS[p.rarity]}${sel}" data-key="p${p.id}" ${opts.pick ? `data-pick="${p.id}"` : ''}>
      <div class="pc-frame">
        <div class="pc-bg"></div>
        ${hex(overall(p))}
        <span class="pc-rarity">${p.rarity}</span>
        ${p.trait ? `<span class="pc-trait">${esc(p.trait)}</span>` : ''}
        <div class="pc-art">${avatar(p, opts.team)}</div>
        <div class="pc-name"><span class="pc-pos">${p.position}</span><div><small>${esc(first)}</small><b>${esc(last)}</b></div>${crest(22, opts.team)}</div>
      </div>
      ${opts.footer ?? ''}
    </div>`;
  }

  /** Carte horizontale compacte pour le banc. */
  private benchCard(p: Player): string {
    const [first, last] = split(p.name);
    const sel = this.selected === p.id ? ' selected' : '';
    return `<div class="bench r-${RARITY_CLASS[p.rarity]}${sel}" data-key="p${p.id}" data-pick="${p.id}">
      ${hex(overall(p))}<span class="bn-face">${avatar(p)}</span><span class="pc-pos">${p.position}</span>
      <div class="bn-name"><small>${esc(first)}</small><b>${esc(last)}</b></div>${p.salary !== undefined ? benchDeal(this.game, p) : crest(20)}
    </div>`;
  }

  /** Moyennes du joueur cette saison (s'il a joué). */
  private seasonLine(id: number): string {
    const l = this.game.state.season?.stats[id];
    if (!l || !l.gp) return '<p class="fr-hint">Pas encore de match joué cette saison.</p>';
    const items: [string, string][] = [
      [fmt1(perGame(l, 'pts')), 'pts'],
      [fmt1(perGame(l, 'reb')), 'reb'],
      [fmt1(perGame(l, 'ast')), 'pd'],
      [`${fmt1(pct(l.fgm, l.fga))} %`, 'aux tirs'],
      [String(l.gp), 'matchs'],
    ];
    return `<div class="season-line"><small>Cette saison</small>${items.map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
  }

  private statBars(p: Pick<Player, 'stats'>): string {
    return STAT_KEYS.map(
      (k) => `<li><span>${STAT_LABEL[k]}</span><i style="--v:${p.stats[k]}%"></i><b>${p.stats[k]}</b></li>`,
    ).join('');
  }

  // ---------- Onglets ----------

  /** Section repliable de l'Effectif ; on se souvient de celles que le joueur a ouvertes ou fermées. */
  private fold(id: string, title: string, note: string, body: string): string {
    const open = this.folds.has(id);
    return `<details class="ros-fold" data-fold="${id}"${open ? ' open' : ''}><summary><span>${title}</span>${note}<i class="chev" aria-hidden="true"></i></summary>${body}</details>`;
  }

  /**
   * Effectif : un bandeau de synthèse, puis les cartes (titulaires et banc) à gauche
   * et, à droite, la fiche du joueur choisi (ou les attributs d'équipe) qui reste visible.
   * Tactique, ville et salaires détaillés sont dans des sections repliables en dessous.
   */
  private renderTeam(): string {
    const g = this.game;
    const five = g.starters();
    const ids = new Set(five.map((p) => p.id));
    const bench = g.state.roster.filter((p) => !ids.has(p.id)).sort((a, b) => overall(b) - overall(a));
    const prof = teamProfile(five);
    const rating = g.rating();
    const covered = new Set(five.map((p) => p.position)).size === 5;
    const sel = g.state.roster.find((p) => p.id === this.selected) ?? null;
    if (!sel) this.selected = null;
    const pay = g.payroll();
    const cap = g.salaryCap();
    const over = pay > cap + 1e-9;

    const summary = `<div class="ros-sum">
        <div class="rs-note"><div class="ring" style="--p:${Math.min(100, rating)}"><div><small>Note</small><b>${rating}</b></div></div>
          <div class="rs-ad"><div><small>Attaque</small><b>${prof.off}</b></div><div><small>Défense</small><b>${prof.def}</b></div></div></div>
        <div class="rs-cell"><small>Postes</small><b class="${covered ? 'ok' : 'warn'}">${covered ? '5/5 · +3' : 'Incomplets'}</b></div>
        <div class="rs-cell"><small>Effectif</small><b>${g.state.roster.length}<span>/ ${MAX_ROSTER}</span></b></div>
        <div class="rs-cell rs-pay${over ? ' over' : ''}"><small>Masse salariale</small><b>${perMin(g, pay)}<span>/min</span></b>
          <i class="rs-bar"><i style="width:${Math.min(100, (pay / (cap / 0.8)) * 100).toFixed(1)}%"></i><em style="left:80%"></em></i>
          <small class="sub">${over ? `Taxe de luxe : −${perMin(g, 2 * (pay - cap))}/min` : `Marge : ${perMin(g, cap - pay)}/min`}</small></div>
        <button class="pill" data-act="auto" title="Le meilleur joueur à chaque poste">${ICON.trophy(14)} Composition auto</button>
      </div>`;

    const slots = five
      .map((p, i) => {
        const off = p.position !== POSITIONS[i];
        return `<div class="slot" data-key="slot-${i}"><h4>${POSITIONS[i]}${off ? '<em title="Joue hors de son poste : il joue moins bien">!</em>' : ''}</h4>${this.bigCard(p, { team: true, pick: true, footer: p.salary !== undefined ? dealTag(g, p) : '' })}</div>`;
      })
      .join('');
    const benchHtml = bench.length
      ? bench.map((p) => this.benchCard(p)).join('')
      : `<p class="fr-hint ros-empty">Banc vide : recrute des agents libres dans l'onglet Recrutement (jusqu'à ${MAX_ROSTER} joueurs).</p>`;

    const attrs = (keys: StatKey[]) => keys.map((k) => `<li><span>${STAT_LABEL[k]}</span><i style="--v:${prof.stats[k]}%"></i><b>${prof.stats[k]}</b></li>`).join('');
    const side = sel
      ? `<aside class="ros-side fr-detail r-${RARITY_CLASS[sel.rarity]}" data-key="p${sel.id}">
          <div class="det-head"><span class="det-face r-${RARITY_CLASS[sel.rarity]}">${avatar(sel)}</span>${hex(overall(sel))}<div><small>${POSITION_NAMES[sel.position]} · ${sel.age} ans · ${sel.rarity}${sel.trait ? ` · ${esc(sel.trait)}` : ''}</small><h3>${esc(sel.name)}</h3></div>
            <button class="round small" data-act="deselect" aria-label="Fermer la fiche">${ICON.close(14)}</button></div>
          ${sel.salary !== undefined ? contractLine(g, sel) : ''}
          <ul class="bars">${this.statBars(sel)}</ul>
          ${this.seasonLine(sel.id)}
          <p class="ros-swap">${ICON.edit(13)} Clique sur un autre joueur pour l'échanger avec ${esc(split(sel.name)[1])}.</p>
          ${sessionPicker(g, sel, this.session, `${formatNumber(g.trainCost(sel))} $`)}
          ${g.state.roster.length > 5 ? `<button class="pill ros-release" data-act="release" data-id="${sel.id}" title="Indemnité : la moitié du salaire qu’il reste à lui verser">Libérer${g.releaseCost(sel) ? ` · ${formatNumber(g.releaseCost(sel))} $` : ''}</button>` : ''}
        </aside>`
      : `<aside class="ros-side fr-attrs" data-key="team">
          <h3>Attributs d'équipe</h3>
          <h5>Attaque</h5><ul class="bars">${attrs(['tir', 'passe'])}</ul>
          <h5>Défense</h5><ul class="bars">${attrs(['defense', 'rebond'])}</ul>
          <h5>Physique</h5><ul class="bars">${attrs(['physique'])}</ul>
          <p class="fr-hint">${covered ? '5 postes couverts : +3 de note.' : 'Un joueur hors de son poste : pas de bonus de postes.'}${g.trainingCenters() ? ` Entraînement −${Math.min(60, 15 * g.trainingCenters())} %.` : ''}</p>
          <p class="ros-tip">Clique sur un joueur pour voir sa fiche, l'entraîner ou l'échanger.</p>
        </aside>`;

    const tactic = tacticRow(g, five);
    return `${summary}
      <div class="ros${sel ? ' picking' : ''}">
        <div class="ros-main">
          <div class="ros-label"><span>Titulaires</span><small>Le 5 qui commence chaque match</small></div>
          <div class="starters">${slots}</div>
          <div class="ros-label"><span>Banc</span><small>${bench.length} remplaçant${bench.length > 1 ? 's' : ''} · ${g.state.roster.length}/${MAX_ROSTER} joueurs</small></div>
          <div class="benches">${benchHtml}</div>
        </div>
        ${side}
      </div>
      ${this.fold('tactique', 'Tactique', '<small>Réglages pour le prochain match</small>', tactic)}
      ${this.fold('ville', 'Ville', '<small>Ce que tes bâtiments apportent à l’équipe</small>', cityRow(g))}
      ${this.fold('salaires', 'Salaires', `<small>${perMin(g, pay)}/min sur ${perMin(g, cap)} de plafond</small>`, salaryRow(g, five, bench))}`;
  }

  /** La draft, façon Parquet : ordre des choix à gauche, jeunes disponibles à droite. */
  private renderDraft(d: Draft): string {
    const g = this.game;
    const clock = onTheClock(d);
    const mine = myPickNumber(d);
    const rows = d.order
      .map((club, i) => {
        const c = d.clubs[club];
        const pick = d.picks[i];
        const p = pick ? draftedBy(d, pick) : undefined;
        const state = pick
          ? p
            ? `<div class="dr-player" title="${esc(p.origin ?? '')}"><b>${esc(p.name)}</b><small>${POSITION_NAMES[p.position]} · ${p.age} ans</small></div><span class="grade g-${(p.grade ?? 'C').replace('+', 'p')}">${p.grade}</span><b class="dr-ovr">${overall(p)}</b>`
            : '<div class="dr-player"><small>Tour passé</small></div>'
          : club === clock
            ? `<div class="dr-player"><b class="now">${club === 0 ? 'À toi de choisir' : 'Choix en cours…'}</b></div>`
            : '<div class="dr-player"><small>À venir</small></div>';
        return `<li class="${club === 0 ? 'me' : ''}${club === clock ? ' clock' : ''}"><span class="dr-no">${i + 1}</span>${badge(c, club === 0, 26)}<span class="dr-club">${esc(c.nick)}<small>${c.rank}e de la saison</small></span>${state}</li>`;
      })
      .join('');
    const pool = d.pool
      .map((p) =>
        this.bigCard(p, {
          team: false,
          footer: `<div class="prospect"><span class="grade g-${(p.grade ?? 'C').replace('+', 'p')}">Potentiel ${p.grade}</span><small>${p.age} ans · ${esc(p.origin ?? '')}</small></div><ul class="bars mini">${this.statBars(p)}</ul>${
            clock === 0 ? `<button class="cta" data-act="draft" data-id="${p.id}">Choisir</button>` : ''
          }`,
        }),
      )
      .join('');
    const open = !d.done;
    return `<div class="page-head">
        <div><small class="eyebrow">Fin de la saison ${d.season} · ${LEAGUES[d.tier]}</small><h2 class="giant">Draft</h2></div>
        <div class="hero-kpis draft-kpis">
          <div><small>Ton choix</small><b>${mine}<span>/ ${d.order.length}</span></b></div>
          <div><small>Choix faits</small><b>${d.picks.length}<span>/ ${d.order.length}</span></b></div>
          ${open ? (g.learned().draft ? `<div><small>Choix automatique dans</small><b id="draftTimer">${Math.ceil(d.timer)} s</b></div>` : '<div><small>Temps</small><b>Libre</b></div>') : ''}
        </div>
      </div>
      <p class="fr-hint">${
        open
          ? `Les jeunes sont moins forts que tes titulaires, mais progressent vite jusqu'à 24 ans : potentiel A+ = +5 par saison, C = +2. Effectif : ${g.state.roster.length}/${MAX_ROSTER}. ${g.learned().draft ? 'Sans choix de ta part, le meilleur jeune est pris pour toi.' : 'Prends ton temps : la saison attend ton choix.'}`
          : g.offseasonStep() === 'launch' ? 'La draft est terminée : lance la nouvelle saison quand tu es prêt.' : 'La draft est terminée : la nouvelle saison commence bientôt.'
      }</p>
      <div class="draft ${open ? '' : 'done'}">
        <section class="box draft-order"><h3>Ordre des choix</h3><ol>${rows}</ol>${clock === 0 ? '<button class="pill small" data-act="draft-pass">Passer mon tour</button>' : ''}</section>
        ${open ? `<div class="market draft-pool">${pool}</div>` : ''}
      </div>`;
  }

  private renderMarket(): string {
    const g = this.game;
    const d = g.state.draft;
    const draft = d && (!d.done || d.season === g.state.season?.number) ? this.renderDraft(d) : '';
    const cards = g.state.freeAgents
      .map((p) =>
        this.bigCard(p, {
          team: false,
          footer: (() => {
            const o = g.offer(p);
            const capped = o.share > g.capRoom() + 1e-9;
            return `<div class="fa-deal"><b>${perMin(g, o.share)}/min</b><small>${pctText(o.share)} des revenus · ${o.years} saison${o.years > 1 ? 's' : ''}</small></div><ul class="bars mini">${this.statBars(p)}</ul><button class="cta${capped ? ' poor' : ''}" data-act="sign" data-id="${p.id}">${capped ? 'Au-delà du plafond' : `Signer · ${formatNumber(g.signCost(p))} $`}</button>`;
          })(),
        }),
      )
      .join('');
    return `${draft}<div class="market-head"><div><h3>Agents libres</h3><p class="fr-hint">Effectif : ${g.state.roster.length}/${MAX_ROSTER} · marge sous le plafond : ${perMin(g, Math.max(0, g.capRoom()))}/min. Les nouveaux joueurs arrivent sur le banc, avec un contrat à la durée qu’ils préfèrent.</p></div>
        <button class="pill dark" data-act="scout">Nouveaux agents · ${formatNumber(this.scoutCost())} $</button></div>
      <div class="market">${cards || '<p class="fr-hint">Plus personne cette saison.</p>'}</div>`;
  }

  private renderLegacy(): string {
    const g = this.game;
    const gain = g.trophiesIfRelocating();
    const ups = UPGRADES.map((u, i) => {
      const level = g.state.upgrades[u.id];
      const cost = g.upgradeCost(u.id);
      return `<div class="upgrade">
        <div class="up-level"><b>${level}</b><small>/ ${u.max}</small></div>
        <h4>${u.name}</h4><p>${u.description}</p>
        ${cost === null ? '<span class="pill small">Max</span>' : `<button class="cta ${g.state.trophies < cost ? 'poor' : ''}" data-act="upgrade" data-id="${i}">${ICON.trophy(15)} ${cost}</button>`}
      </div>`;
    }).join('');
    return `<div class="kpis">
        <div><small>Trophées</small><b>${g.state.trophies}</b></div>
        <div><small>Déménagements</small><b>${g.state.relocations}</b></div>
        <div><small>Fans gagnés ici</small><b>${formatNumber(g.state.totalFans)}</b></div>
      </div>
      <div class="relocate">
        <div><h3>Déménager la franchise</h3><p>Repars dans une plus grande ville : la ville, l'argent, les fans et l'équipe sont effacés, mais tu gagnes des trophées selon les fans gagnés ici.</p></div>
        <button class="cta" data-act="relocate" ${gain < 1 ? 'disabled' : ''}>${gain < 1 ? `Il faut ${formatNumber(BALANCE.prestigeFans)} fans` : `Déménager · +${gain} ${ICON.trophy(15)}`}</button>
      </div>
      <h3 class="sec">Bonus permanents</h3>
      <div class="upgrades">${ups}</div>
      ${this.renderAlbum()}
      ${this.renderAchievements()}`;
  }

  /** Album des évolutions : une ligne par bâtiment, une carte par étoile atteinte (gardé après un déménagement). */
  private renderAlbum(): string {
    const album = this.game.state.album ?? {};
    const ids = STAR_BUILDINGS();
    let cards = 0;
    const rows = ids.map((id) => {
      const got = album[id] ?? 0;
      cards += got;
      const cells = [1, 2, 3, 4]
        .map((k) => `<li class="${k <= got ? 'got' : ''}${k === 4 ? ' mon' : ''}"><i>${'★'.repeat(k)}</i><b>${k <= got ? esc(evolutionName(id, k)) : '?'}</b><small>niv. ${BALANCE.starLevels[k - 1]}</small></li>`)
        .join('');
      return `<div class="alb-row${got >= 4 ? ' done' : ''}"><h5>${esc(getBuilding(id).name)}${got >= 4 ? ' <span>Plan + 5 %</span>' : ''}</h5><ul>${cells}</ul></div>`;
    });
    const cols = [1, 2, 3, 4].filter((k) => ids.every((id) => (album[id] ?? 0) >= k)).length;
    return `<div class="eyebrow-title" id="album"><span>Album des évolutions</span><small>${cards}/${ids.length * 4} cartes · +${Math.round(albumBonus(album) * 100)} % de production</small></div>
      <p class="fr-hint">Chaque étoile atteinte ajoute une carte, pour toujours. Tous les bâtiments à la même étoile : +10 % de toute la production (${cols}/4). Un bâtiment à ★★★★ : +5 % pour ce type, et son premier exemplaire arrive à ★ dans les villes suivantes.</p>
      <div class="album">${rows.join('')}</div>`;
  }

  /** Succès : la liste complète, débloqués en couleur, avec leur bonus total. */
  private renderAchievements(): string {
    const got = new Set(this.game.state.achievements);
    const groups = (Object.keys(GROUP_NAMES) as AchievementGroup[]).map((grp) => {
      const list = ACHIEVEMENTS.filter((a) => a.group === grp);
      const tiles = list
        .map((a) => `<li class="${got.has(a.id) ? 'got' : ''}"><i>${got.has(a.id) ? ICON.trophy(16) : ICON.lock(14)}</i><div><b>${esc(a.name)}</b><small>${esc(a.text)}</small></div></li>`)
        .join('');
      return `<div class="ach-group"><h5>${GROUP_NAMES[grp]} <small>${list.filter((a) => got.has(a.id)).length}/${list.length}</small></h5><ul class="ach">${tiles}</ul></div>`;
    });
    return `<div class="eyebrow-title" id="succes"><span>Succès</span><small>${got.size}/${ACHIEVEMENTS.length} · +${Math.round(got.size * ACHIEVEMENT_BONUS * 100)} % de production</small></div>
      <p class="fr-hint">Chaque succès donne +${Math.round(ACHIEVEMENT_BONUS * 100)} % de toute la production, pour toujours (même après un déménagement).</p>
      <div class="ach-groups">${groups.join('')}</div>`;
  }
}
