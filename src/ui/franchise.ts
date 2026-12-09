import { MAX_ROSTER, TEAM_UNLOCK_FANS, type Game } from '../core/game';
import { overall, POSITION_NAMES, POSITIONS, STAT_KEYS, teamProfile, type Player, type StatKey } from '../core/players';
import { UPGRADES } from '../core/prestige';
import { LEAGUES, ME, myRank, standings, TEAM_NAME } from '../core/season';
import { formatNumber } from '../utils/format';
import { ICON } from './icons';
import { crest, playerFigure } from './playerArt';
import { renderPlayerPhotos } from '../render/players3d';

/** Photos 3D des joueurs déjà rendues, par « id:équipe ». */
const photos = new Map<string, string>();
const pending = new Set<string>();

type Tab = 'equipe' | 'saison' | 'recrutement' | 'heritage';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const STAT_LABEL: Record<StatKey, string> = { tir: 'Tir', defense: 'Défense', passe: 'Passe', rebond: 'Rebond', physique: 'Physique' };
const RARITY_CLASS: Record<Player['rarity'], string> = { commun: 'commun', rare: 'rare', épique: 'epique', légende: 'legende' };

const hex = (value: number | string) =>
  `<span class="hex"><svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2l17 10v20L20 42 3 32V12z"/></svg><b>${value}</b></span>`;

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
  private game: Game;
  private readonly onRelocate: () => void;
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
            <div class="fr-team">${crest(40)}<div><small id="frLeague"></small><h2>${esc(TEAM_NAME)}</h2></div></div>
            <nav class="fr-tabs">
              <button data-tab="equipe" class="on">Effectif</button><button data-tab="saison">Saison</button><button data-tab="recrutement">Recrutement</button><button data-tab="heritage">Héritage</button>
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
      const t = (e.target as HTMLElement).closest<HTMLElement>('button, [data-pick]');
      if (!t) return;
      if (t.dataset.tab) {
        this.tab = t.dataset.tab as Tab;
        this.el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === t));
        this.selected = null;
        this.redraw();
        return;
      }
      if (t.dataset.pick) {
        this.pick(Number(t.dataset.pick));
        return;
      }
      this.act(t.dataset.act ?? '', Number(t.dataset.id));
    });
  }

  setGame(game: Game): void {
    this.game = game;
    this.selected = null;
    this.shownRevision = -1;
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  toggle(force?: boolean): void {
    this.el.hidden = !(force ?? !!this.el.hidden);
    this.selected = null;
    this.redraw();
  }

  private redraw(): void {
    this.shownRevision = -1;
    this.refresh();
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

  private act(action: string, id: number): void {
    const g = this.game;
    switch (action) {
      case 'close':
        this.toggle(false);
        return;
      case 'play':
        g.playMatch();
        break;
      case 'auto':
        g.autoLineup();
        this.selected = null;
        break;
      case 'deselect':
        this.selected = null;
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
    this.el.querySelector('#frLeague')!.textContent = `${LEAGUES[g.state.tier]} · ${g.state.stats.wins} V – ${g.state.stats.losses} D`;
    if (!s) {
      this.timer.textContent = `Équipe fondée à ${TEAM_UNLOCK_FANS} fans`;
      playBtn.hidden = true;
    } else {
      playBtn.hidden = false;
      const label = s.phase === 'terminée' ? 'Nouvelle saison' : s.phase === 'playoffs' ? `Playoffs, ${s.playoffStage}` : `Journée ${s.round + 1}/${s.rounds.length}`;
      this.timer.textContent = `${label} · ${Math.max(0, Math.ceil(g.state.nextMatchIn))} s`;
    }
    if (this.shownRevision === g.revision) return;
    this.shownRevision = g.revision;
    const scroll = this.body.scrollTop;
    this.body.innerHTML = this.render();
    this.body.scrollTop = scroll;
    this.loadPhotos();
  }

  private render(): string {
    const g = this.game;
    if (this.tab === 'heritage') return this.renderLegacy();
    if (!g.teamFounded()) {
      return `<div class="fr-empty">${crest(72)}<h3>Pas encore d'équipe</h3><p>Atteins ${TEAM_UNLOCK_FANS} fans pour fonder les ${esc(TEAM_NAME)} : 5 joueurs t'attendent.</p></div>`;
    }
    if (this.tab === 'saison') return this.renderSeason();
    if (this.tab === 'recrutement') return this.renderMarket();
    return this.renderTeam();
  }

  // ---------- Cartes ----------

  /** Grande carte verticale : note, illustration, postes et nom. */
  private bigCard(p: Player, opts: { team: boolean; pick?: boolean; footer?: string }): string {
    const [first, last] = split(p.name);
    const sel = this.selected === p.id ? ' selected' : '';
    return `<div class="pcard r-${RARITY_CLASS[p.rarity]}${sel}" ${opts.pick ? `data-pick="${p.id}"` : ''}>
      <div class="pc-frame">
        <div class="pc-bg"></div>
        ${hex(overall(p))}
        <span class="pc-rarity">${p.rarity}</span>
        ${p.trait ? `<span class="pc-trait">${esc(p.trait)}</span>` : ''}
        <div class="pc-art">${this.photo(p, opts.team)}</div>
        <div class="pc-name"><span class="pc-pos">${p.position}</span><div><small>${esc(first)}</small><b>${esc(last)}</b></div>${crest(22, opts.team)}</div>
      </div>
      ${opts.footer ?? ''}
    </div>`;
  }

  /** Photo 3D du joueur si elle est prête ; sinon le dessin, et on lance le rendu en arrière-plan. */
  private photo(p: Player, team: boolean): string {
    const key = `${p.id}:${team ? 1 : 0}`;
    const url = photos.get(key);
    if (url) return `<img class="photo" src="${url}" alt="" draggable="false">`;
    this.wanted.push({ player: p, team });
    return playerFigure(p, team);
  }

  private wanted: { player: Player; team: boolean }[] = [];

  /** Rend les photos manquantes par lots, puis redessine l'écran. */
  private loadPhotos(): void {
    const todo = this.wanted.filter(({ player, team }) => !pending.has(`${player.id}:${team ? 1 : 0}`));
    this.wanted = [];
    if (!todo.length) return;
    for (const { player, team } of todo) pending.add(`${player.id}:${team ? 1 : 0}`);
    renderPlayerPhotos(todo)
      .then((m) => {
        m.forEach((v, k) => photos.set(k, v));
        this.redraw();
      })
      .catch((e) => {
        // Le dessin vectoriel reste affiché.
        console.warn('Photos 3D des joueurs indisponibles', e);
      });
  }

  /** Carte horizontale compacte pour le banc. */
  private benchCard(p: Player): string {
    const [first, last] = split(p.name);
    const sel = this.selected === p.id ? ' selected' : '';
    return `<div class="bench r-${RARITY_CLASS[p.rarity]}${sel}" data-pick="${p.id}">
      ${hex(overall(p))}<span class="pc-pos">${p.position}</span>
      <div class="bn-name"><small>${esc(first)}</small><b>${esc(last)}</b></div>${crest(20)}
    </div>`;
  }

  private statBars(p: Pick<Player, 'stats'>): string {
    return STAT_KEYS.map(
      (k) => `<li><span>${STAT_LABEL[k]}</span><i style="--v:${p.stats[k]}%"></i><b>${p.stats[k]}</b></li>`,
    ).join('');
  }

  // ---------- Onglets ----------

  private renderTeam(): string {
    const g = this.game;
    const five = g.starters();
    const ids = new Set(five.map((p) => p.id));
    const bench = g.state.roster.filter((p) => !ids.has(p.id)).sort((a, b) => overall(b) - overall(a));
    const prof = teamProfile(five);
    const rating = g.rating();
    const covered = new Set(five.map((p) => p.position)).size === 5;
    const sel = g.state.roster.find((p) => p.id === this.selected) ?? null;

    const slots = five
      .map((p, i) => {
        const off = p.position !== POSITIONS[i];
        return `<div class="slot"><h4>${POSITIONS[i]}${off ? '<em title="Joue hors de son poste">!</em>' : ''}</h4>${this.bigCard(p, { team: true, pick: true })}</div>`;
      })
      .join('');
    const benchHtml = bench.length
      ? bench.map((p) => this.benchCard(p)).join('')
      : `<p class="fr-hint">Banc vide : recrute des agents libres (jusqu'à ${MAX_ROSTER} joueurs).</p>`;

    const side = sel
      ? `<div class="fr-detail r-${RARITY_CLASS[sel.rarity]}">
          <div class="det-head">${hex(overall(sel))}<div><small>${POSITION_NAMES[sel.position]} · ${sel.age} ans · ${sel.rarity}${sel.trait ? ` · ${esc(sel.trait)}` : ''}</small><h3>${esc(sel.name)}</h3></div></div>
          <ul class="bars">${this.statBars(sel)}</ul>
          <p class="fr-hint">Clique sur un autre joueur pour l'échanger avec ${esc(split(sel.name)[1])}.</p>
          <div class="det-actions">
            <button class="cta" data-act="train" data-id="${sel.id}">Entraîner · ${formatNumber(g.trainCost(sel))} $</button>
            ${g.state.roster.length > 5 ? `<button class="pill" data-act="release" data-id="${sel.id}">Libérer</button>` : ''}
            <button class="pill" data-act="deselect">Fermer</button>
          </div>
        </div>`
      : `<div class="fr-attrs">
          <h3>Attributs d'équipe</h3>
          <div class="attr-cols">
            <div><h5>Attaque</h5><ul class="bars"><li><span>Tir</span><i style="--v:${prof.stats.tir}%"></i><b>${prof.stats.tir}</b></li><li><span>Passe</span><i style="--v:${prof.stats.passe}%"></i><b>${prof.stats.passe}</b></li></ul></div>
            <div><h5>Défense</h5><ul class="bars"><li><span>Défense</span><i style="--v:${prof.stats.defense}%"></i><b>${prof.stats.defense}</b></li><li><span>Rebond</span><i style="--v:${prof.stats.rebond}%"></i><b>${prof.stats.rebond}</b></li></ul></div>
            <div><h5>Physique</h5><ul class="bars"><li><span>Physique</span><i style="--v:${prof.stats.physique}%"></i><b>${prof.stats.physique}</b></li></ul>
              <p class="fr-hint">${covered ? '5 postes couverts : +3' : 'Postes incomplets : pas de bonus'}${g.trainingCenters() ? ` · entraînement −${Math.min(60, 15 * g.trainingCenters())} %` : ''}</p></div>
          </div>
        </div>`;

    return `<div class="lineup">
        <div class="row-label"><span>Titulaires</span><button class="pill small" data-act="auto" title="Le meilleur joueur à chaque poste">Auto</button></div>
        <div class="starters">${slots}</div>
      </div>
      <div class="bench-row"><div class="row-label"><span>Banc</span><small>${g.state.roster.length}/${MAX_ROSTER}</small></div><div class="benches">${benchHtml}</div></div>
      <div class="fr-bottom">
        <div class="overall">
          <h3>Note d'équipe</h3>
          <div class="ovr-row">
            <div><small>Att</small><b>${prof.off}</b></div>
            <div class="ring" style="--p:${Math.min(100, rating)}"><div><small>Note</small><b>${rating}</b></div></div>
            <div><small>Déf</small><b>${prof.def}</b></div>
          </div>
        </div>
        ${side}
      </div>`;
  }

  private renderSeason(): string {
    const s = this.game.state.season!;
    const rows = standings(s)
      .map((i, rank) => {
        const c = s.clubs[i];
        return `<tr class="${i === ME ? 'me' : ''}${rank === 3 ? ' cut' : ''}"><td>${rank + 1}</td><td>${i === ME ? crest(16) : ''}${esc(c.name)}</td><td>${c.wins}</td><td>${c.losses}</td><td>${i === ME ? this.game.rating() : c.rating}</td></tr>`;
      })
      .join('');
    const results = [...s.results]
      .reverse()
      .slice(0, 8)
      .map((r) => {
        const meHome = r.home === ME;
        const won = meHome ? r.homeScore > r.awayScore : r.awayScore > r.homeScore;
        const opp = s.clubs[meHome ? r.away : r.home].name;
        const score = meHome ? `${r.homeScore} – ${r.awayScore}` : `${r.awayScore} – ${r.homeScore}`;
        return `<li class="${won ? 'win' : 'loss'}"><b>${won ? 'V' : 'D'}</b><span class="score">${score}</span><span>${meHome ? 'contre' : 'chez'} ${esc(opp)}</span>${r.stage !== 'saison' ? `<em>${r.stage}</em>` : ''}</li>`;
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
    const win = this.game.matchReward(true);
    return `<div class="kpis">
        <div><small>Saison ${s.number}</small><b>${LEAGUES[s.tier]}</b></div>
        <div><small>Classement</small><b>${myRank(s)}<sup>e</sup> / ${s.clubs.length}</b></div>
        <div><small>Hype</small><b>+${Math.round(this.game.state.hype * 100)} %</b></div>
        <div><small>Victoire</small><b>+${formatNumber(win.fans)} fans</b></div>
      </div>
      <p class="fr-hint">${phase}</p>
      <div class="season-grid">
        <div class="box"><h3>Classement</h3><table class="standings"><thead><tr><th>#</th><th>Équipe</th><th>V</th><th>D</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="box"><h3>Derniers matchs</h3>${results ? `<ul class="results">${results}</ul>` : '<p class="fr-hint">Aucun match joué.</p>'}</div>
      </div>`;
  }

  private renderMarket(): string {
    const g = this.game;
    const cards = g.state.freeAgents
      .map((p) =>
        this.bigCard(p, {
          team: false,
          footer: `<ul class="bars mini">${this.statBars(p)}</ul><button class="cta" data-act="sign" data-id="${p.id}">Signer · ${formatNumber(g.signCost(p))} $</button>`,
        }),
      )
      .join('');
    return `<div class="market-head"><div><h3>Agents libres</h3><p class="fr-hint">Effectif : ${g.state.roster.length}/${MAX_ROSTER}. Les nouveaux joueurs arrivent sur le banc.</p></div>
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
        <button class="cta" data-act="relocate" ${gain < 1 ? 'disabled' : ''}>${gain < 1 ? 'Il faut 50 k fans' : `Déménager · +${gain} ${ICON.trophy(15)}`}</button>
      </div>
      <h3 class="sec">Bonus permanents</h3>
      <div class="upgrades">${ups}</div>`;
  }
}
