import { MAX_ROSTER, TEAM_UNLOCK_FANS, type Game } from '../core/game';
import { overall, POSITION_NAMES, STAT_KEYS, starters, type Player } from '../core/players';
import { UPGRADES } from '../core/prestige';
import { LEAGUES, ME, myRank, standings } from '../core/season';
import { portrait } from './portraits';
import { formatNumber } from '../utils/format';

type Tab = 'equipe' | 'saison' | 'recrutement' | 'heritage';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const STAT_LABEL: Record<string, string> = { tir: 'TIR', defense: 'DÉF', passe: 'PAS', rebond: 'REB', physique: 'PHY' };

/** Panneau « Franchise » : équipe, saison, recrutement et prestige. */
export class FranchisePanel {
  private readonly el: HTMLElement;
  private readonly body: HTMLElement;
  private readonly timer: HTMLElement;
  private tab: Tab = 'equipe';
  private shownRevision = -1;
  private game: Game;
  private readonly onRelocate: () => void;
  private readonly toast: (text: string, kind?: 'info' | 'bad' | 'good') => void;

  constructor(root: HTMLElement, game: Game, onRelocate: () => void, toast: (text: string, kind?: 'info' | 'bad' | 'good') => void) {
    this.game = game;
    this.onRelocate = onRelocate;
    this.toast = toast;
    root.insertAdjacentHTML(
      'beforeend',
      `<aside class="franchise" hidden>
         <header><strong>Franchise</strong><button data-act="close" aria-label="Fermer">×</button></header>
         <nav><button data-tab="equipe" class="on">Équipe</button><button data-tab="saison">Saison</button><button data-tab="recrutement">Recrutement</button><button data-tab="heritage">Héritage</button></nav>
         <div class="next-match"><span id="matchTimer"></span><button data-act="play">Jouer maintenant</button></div>
         <div class="franchise-body"></div>
       </aside>`,
    );
    this.el = root.querySelector('.franchise')!;
    this.body = this.el.querySelector('.franchise-body')!;
    this.timer = this.el.querySelector('#matchTimer')!;
    // Un seul écouteur pour tout le panneau : les boutons sont redessinés sans perdre les clics.
    this.el.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest('button');
      if (!t) return;
      if (t.dataset.tab) {
        this.tab = t.dataset.tab as Tab;
        this.el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === t));
        this.shownRevision = -1;
        this.refresh();
        return;
      }
      this.act(t.dataset.act ?? '', Number(t.dataset.id));
    });
  }

  setGame(game: Game): void {
    this.game = game;
    this.shownRevision = -1;
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  toggle(force?: boolean): void {
    this.el.hidden = !(force ?? this.el.hidden);
    this.shownRevision = -1;
    this.refresh();
  }

  private act(action: string, id: number): void {
    const g = this.game;
    switch (action) {
      case 'close':
        this.toggle(false);
        return;
      case 'play':
        g.playMatch();
        break;
      case 'train':
        if (!g.train(id)) this.toast('Pas assez de dollars pour cet entraînement', 'bad');
        break;
      case 'sign': {
        const r = g.sign(id);
        if (r === 'money') this.toast('Pas assez de dollars pour ce contrat', 'bad');
        if (r === 'full') this.toast(`Effectif complet (${MAX_ROSTER} joueurs max) : libère un joueur`, 'bad');
        if (r === 'ok') this.toast('Contrat signé !', 'good');
        break;
      }
      case 'release':
        if (!g.release(id)) this.toast('Il faut garder au moins 5 joueurs', 'bad');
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
    }
    this.refresh();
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
    if (!s) {
      this.timer.textContent = `L'équipe sera fondée à ${TEAM_UNLOCK_FANS} fans`;
      playBtn.hidden = true;
    } else {
      playBtn.hidden = false;
      const label = s.phase === 'terminée' ? 'Nouvelle saison' : s.phase === 'playoffs' ? `Playoffs, ${s.playoffStage}` : `Journée ${s.round + 1}/${s.rounds.length}`;
      this.timer.textContent = `${label} dans ${Math.max(0, Math.ceil(g.state.nextMatchIn))} s`;
    }
    if (this.shownRevision === g.revision) return;
    this.shownRevision = g.revision;
    this.body.innerHTML = this.render();
  }

  private render(): string {
    const g = this.game;
    if (this.tab === 'heritage') return this.renderLegacy();
    if (!g.teamFounded()) return `<p class="muted">Atteins ${TEAM_UNLOCK_FANS} fans pour fonder ton équipe : 5 joueurs t'attendent.</p>`;
    if (this.tab === 'equipe') return this.renderTeam();
    if (this.tab === 'saison') return this.renderSeason();
    return this.renderMarket();
  }

  private card(p: Player, action: string): string {
    const g = this.game;
    const stats = STAT_KEYS.map((k) => `<span><small>${STAT_LABEL[k]}</small>${p.stats[k]}</span>`).join('');
    const btn =
      action === 'train'
        ? `<button data-act="train" data-id="${p.id}">Entraîner · ${formatNumber(g.trainCost(p))} $</button>${g.state.roster.length > 5 ? `<button class="ghost" data-act="release" data-id="${p.id}">Libérer</button>` : ''}`
        : `<button data-act="sign" data-id="${p.id}">Signer · ${formatNumber(g.signCost(p))} $</button>`;
    return `<article class="player r-${p.rarity === 'épique' ? 'epique' : p.rarity === 'légende' ? 'legende' : p.rarity}">
      <div class="ovr">${portrait(p, 52)}<b>${overall(p)}</b></div>
      <div class="who"><strong>${esc(p.name)}</strong><small>${POSITION_NAMES[p.position]} · ${p.age} ans · ${p.rarity}${p.trait ? ` · ${esc(p.trait)}` : ''}</small></div>
      <div class="stats">${stats}</div>
      <div class="actions">${btn}</div>
    </article>`;
  }

  private renderTeam(): string {
    const g = this.game;
    const five = new Set(starters(g.state.roster).map((p) => p.id));
    const sorted = [...g.state.roster].sort((a, b) => Number(five.has(b.id)) - Number(five.has(a.id)) || overall(b) - overall(a));
    return `<div class="team-head"><div><small>Note de l'équipe</small><b>${g.rating()}</b></div><div><small>Ligue</small><b>${LEAGUES[g.state.tier]}</b></div><div><small>Bilan</small><b>${g.state.stats.wins} V · ${g.state.stats.losses} D</b></div></div>
      <p class="muted">Les 5 titulaires (en haut) jouent les matchs. Couvrir les 5 postes donne +3 à la note.${g.trainingCenters() ? ` Centres d'entraînement : −${Math.min(60, 15 * g.trainingCenters())} % sur l'entraînement.` : ''}</p>
      <h4>Titulaires</h4>${sorted.filter((p) => five.has(p.id)).map((p) => this.card(p, 'train')).join('')}
      ${sorted.length > 5 ? `<h4>Remplaçants</h4>${sorted.filter((p) => !five.has(p.id)).map((p) => this.card(p, 'train')).join('')}` : ''}`;
  }

  private renderSeason(): string {
    const s = this.game.state.season!;
    const rows = standings(s)
      .map((i, rank) => {
        const c = s.clubs[i];
        return `<tr class="${i === ME ? 'me' : ''}${rank === 3 ? ' cut' : ''}"><td>${rank + 1}</td><td>${esc(c.name)}</td><td>${c.wins}</td><td>${c.losses}</td><td>${i === ME ? this.game.rating() : c.rating}</td></tr>`;
      })
      .join('');
    const results = [...s.results]
      .reverse()
      .slice(0, 8)
      .map((r) => {
        const meHome = r.home === ME;
        const won = meHome ? r.homeScore > r.awayScore : r.awayScore > r.homeScore;
        const opp = s.clubs[meHome ? r.away : r.home].name;
        const score = meHome ? `${r.homeScore}-${r.awayScore}` : `${r.awayScore}-${r.homeScore}`;
        return `<li class="${won ? 'win' : 'loss'}"><b>${won ? 'V' : 'D'}</b> ${score} ${meHome ? 'contre' : 'chez les'} ${esc(opp)}${r.stage !== 'saison' ? ` <em>${r.stage}</em>` : ''}</li>`;
      })
      .join('');
    const phase =
      s.phase === 'terminée'
        ? s.champion === ME
          ? 'Champion ! Montée à la prochaine saison.'
          : 'Saison terminée.'
        : s.phase === 'playoffs'
          ? `Playoffs : ${s.playoffStage} contre ${esc(s.clubs[s.playoffOpponent!].name)}`
          : `${myRank(s)}e · les 4 premiers vont en playoffs, le champion monte de ligue`;
    return `<div class="team-head"><div><small>Saison ${s.number}</small><b>${LEAGUES[s.tier]}</b></div><div><small>Hype</small><b>+${Math.round(this.game.state.hype * 100)} %</b></div></div>
      <p class="muted">${phase}</p>
      <table class="standings"><thead><tr><th>#</th><th>Équipe</th><th>V</th><th>D</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table>
      ${results ? `<h4>Derniers matchs</h4><ul class="results">${results}</ul>` : ''}
      <p class="muted">Victoire : +${formatNumber(this.game.matchReward(true).fans)} fans, +${formatNumber(this.game.matchReward(true).dollars)} $ et de la hype (bonus de production).</p>`;
  }

  private renderMarket(): string {
    const g = this.game;
    return `<p class="muted">Agents libres disponibles cette saison. Effectif : ${g.state.roster.length}/${MAX_ROSTER}.</p>
      ${g.state.freeAgents.map((p) => this.card(p, 'sign')).join('') || '<p class="muted">Plus personne cette saison.</p>'}
      <button class="wide" data-act="scout">Nouveaux agents libres · ${formatNumber(this.scoutCost())} $</button>`;
  }

  private renderLegacy(): string {
    const g = this.game;
    const gain = g.trophiesIfRelocating();
    const ups = UPGRADES.map((u, i) => {
      const level = g.state.upgrades[u.id];
      const cost = g.upgradeCost(u.id);
      return `<div class="upgrade"><div><strong>${u.name}</strong> <small>niv. ${level}/${u.max}</small><p>${u.description}</p></div>${cost === null ? '<span class="muted">max</span>' : `<button data-act="upgrade" data-id="${i}" ${g.state.trophies < cost ? 'class="poor"' : ''}>${cost} trophée${cost > 1 ? 's' : ''}</button>`}</div>`;
    }).join('');
    return `<div class="team-head"><div><small>Trophées</small><b>${g.state.trophies}</b></div><div><small>Déménagements</small><b>${g.state.relocations}</b></div></div>
      <p class="muted">Déménager la franchise dans une plus grande ville efface la ville, l'argent, les fans et l'équipe, mais rapporte des trophées selon les fans gagnés ici (${formatNumber(g.state.totalFans)}). Les trophées achètent des bonus permanents.</p>
      <button class="wide danger" data-act="relocate" ${gain < 1 ? 'disabled' : ''}>${gain < 1 ? `Déménager : il faut 50 k fans gagnés ici` : `Déménager et gagner ${gain} trophée${gain > 1 ? 's' : ''}`}</button>
      <h4>Bonus permanents</h4>${ups}`;
  }
}
