import { BASE_HOME_EDGE } from '../core/facilities';
import { RECORD_NAMES, type Game, type RecordKey } from '../core/game';
import { currentIdentity, teamName } from '../core/identity';
import { overall, POSITIONS } from '../core/players';
import {
  AWARD_NAMES,
  clubLineup,
  fmt1,
  leaders,
  LEAGUES,
  ME,
  myRank,
  nextFixture,
  pct,
  perGame,
  raceStatus,
  standings,
  winChance,
  winner,
  type GameRecord,
  type NightKind,
  type Season,
  type SeasonLine,
} from '../core/season';
import { formatNumber } from '../utils/format';
import { badge, clubBadge, esc, jersey, ordinal, record, short } from './league';
import { matchOdds, opponentProfile, previewControls, styleChip } from './teamView';

/*
 * Écrans « Matchs », « Saison » et « Palmarès », dans l'esprit de Parquet :
 * grands titres condensés, chiffres géants en filigrane, listes fines et tableaux lisibles,
 * sur l'interface claire du jeu.
 */

const roundTitle = (s: Season, r: number) => (r < s.rounds.length ? `Journée ${r + 1}` : r === s.rounds.length ? 'Demi-finales' : 'Finale');

/** Dernière journée jouée (ou la prochaine si rien n'est joué). */
export function currentRound(s: Season): number {
  const last = s.games[s.games.length - 1];
  return last ? last.round : 0;
}

export function maxRound(s: Season): number {
  return s.bracket ? s.rounds.length + (s.bracket.final !== null || s.bracket.semis.length ? 1 : 0) : s.rounds.length - 1;
}

// ---------- Matchs ----------

function gameRow(s: Season, g: GameRecord, detail: number | null): string {
  const win = winner(g);
  const team = (club: number, right: boolean) => {
    const c = s.clubs[club];
    const txt = `<div><b>${esc(c.abbr)}</b><small>${esc(c.nick)} · ${record(c)}</small></div>`;
    return `<div class="gr-team ${right ? 'right' : ''}">${right ? `${txt}${clubBadge(s, club, 40)}` : `${clubBadge(s, club, 40)}${txt}`}</div>`;
  };
  const top = g.top;
  const mine = g.home === ME || g.away === ME;
  const color = (club: number) => (club === ME ? 'var(--g1)' : s.clubs[club].color);
  return `<div class="game-row ${mine ? 'mine' : ''}" ${detail !== null ? `data-match="${detail}"` : ''} style="--h:${color(g.home)};--a:${color(g.away)}">
    ${team(g.home, false)}
    <b class="gr-pts ${win === g.home ? 'win' : ''}">${g.hs}</b>
    <span class="gr-status">${g.ot ? 'Prol.' : 'Terminé'}</span>
    <b class="gr-pts ${win === g.away ? 'win' : ''}">${g.as}</b>
    ${team(g.away, true)}
    <div class="gr-top"><span class="gr-face">${jersey(s, top.id, top.name, top.club)}</span><div><b>${esc(top.name)}</b><small>${top.pts} pts · ${top.reb} reb · ${top.ast} pd</small></div></div>
    <span class="gr-go">${detail !== null ? 'Voir le match →' : ''}</span>
  </div>`;
}

function upcomingRow(s: Season, h: number, a: number, myRating?: number, myCourt = 0): string {
  const team = (club: number, right: boolean) => {
    const c = s.clubs[club];
    const txt = `<div><b>${esc(c.abbr)}</b><small>${esc(c.nick)} · ${record(c)}</small></div>`;
    return `<div class="gr-team ${right ? 'right' : ''}">${right ? `${txt}${clubBadge(s, club, 40)}` : `${clubBadge(s, club, 40)}${txt}`}</div>`;
  };
  // Ton prochain match : ta note du jour, tactique comprise.
  // Quand tu reçois, l'avantage du terrain de ta ville (Arena, équipementier) compte aussi.
  const rating = (c: number) => (c === ME && myRating !== undefined ? myRating + (c === h ? myCourt : 0) : s.clubs[c].rating);
  const p = winChance(rating(h), rating(a), true);
  return `<div class="game-row upcoming ${h === ME || a === ME ? 'mine' : ''}" style="--h:${s.clubs[h].color};--a:${s.clubs[a].color}">
    ${team(h, false)}<b class="gr-pts"></b><span class="gr-status">À venir</span><b class="gr-pts"></b>${team(a, true)}
    <div class="gr-top"><small>Pronostic : ${esc(s.clubs[h].abbr)} ${Math.round(p * 100)} % · ${esc(s.clubs[a].abbr)} ${Math.round((1 - p) * 100)} %</small></div><span class="gr-go"></span>
  </div>`;
}

/** Avant-match : chances de victoire (tactique comprise), conseil du coach et face-à-face poste par poste. */
function preview(game: Game, s: Season): string {
  const fx = nextFixture(s);
  if (!fx) return '';
  const opp = s.clubs[fx.opp];
  const me = game.lineup();
  const them = clubLineup(opp);
  const odds = matchOdds(game, opp, fx.home);
  const rows = POSITIONS.map((pos, i) => {
    const a = me.players[i];
    const b = them.players[i];
    if (!a || !b) return '';
    const oa = overall(a);
    const ob = overall(b);
    return `<li><span class="${oa > ob ? 'lead' : ''}">${esc(short(a.name))} <b>${oa}</b></span><em>${pos}</em><span class="${ob > oa ? 'lead' : ''}"><b>${ob}</b> ${esc(short(b.name))}</span></li>`;
  }).join('');
  const stage = fx.stage === 'saison' ? `Journée ${s.round + 1}` : fx.stage === 'finale' ? 'Finale' : 'Demi-finale';
  const edge = (odds.edge ? `<em class="${odds.edge > 0 ? 'up' : 'down'}">tactique ${odds.edge > 0 ? '+' : '−'}${Math.abs(odds.edge)}</em>` : '<em>tactique ±0</em>') + (odds.court > 0 ? `<em class="up" title="Avantage du terrain de ta ville">terrain +${odds.court}</em>` : '');
  const pct = Math.round(odds.p * 100);
  return `<section class="preview">
    <div class="pv-main">
      <small>Prochain match · ${stage} · ${fx.home ? 'à domicile' : 'à l’extérieur'}</small>
      <div class="pv-teams">${clubBadge(s, ME, 48)}<span class="pv-rate"><b>${odds.rating}</b>${edge}</span><span>contre</span><b>${opp.rating}</b>${badge(opp, false, 48)}<div><h3>${esc(opp.name)}</h3><p>${record(opp)} · ${ordinal(standings(s).indexOf(fx.opp) + 1)} · forme ${opp.form.slice(-5) || '–'}</p>${styleChip(opp)}</div></div>
      <div class="pv-odds"><i style="--p:${pct}%"></i><span>${pct} % de chances${odds.tip !== null ? ` <s>· ${Math.round(odds.tip * 100)} % avec le conseil</s>` : ''}</span></div>
      ${previewControls(game, opp)}
      <button class="cta" data-act="play">Jouer maintenant</button>
    </div>
    <div class="pv-duel"><h4>Face-à-face des titulaires</h4><ul>${rows}</ul>${opponentProfile(s, fx.opp)}</div>
  </section>`;
}

export function renderMatches(game: Game, s: Season, round: number, details: Map<number, number>): string {
  const r = Math.max(0, Math.min(round, maxRound(s)));
  const played = s.games.map((g, i) => ({ g, i })).filter((x) => x.g.round === r);
  let rows: string;
  if (played.length) rows = played.map(({ g, i }) => gameRow(s, g, details.get(i) ?? null)).join('');
  else if (r < s.rounds.length) {
    const mine = r === s.round && s.phase === 'saison' ? game.rating() + game.tacticEdge().total : undefined;
    rows = s.rounds[r].map(([h, a]) => upcomingRow(s, h, a, mine, game.homeEdge() - BASE_HOME_EDGE)).join('');
  }
  else rows = '<p class="fr-hint">Les playoffs n’ont pas encore commencé.</p>';
  const showPreview = s.phase !== 'terminée' && (r === s.round || (r >= s.rounds.length && s.phase === 'playoffs'));
  const count = played.length || (r < s.rounds.length ? s.rounds[r].length : 0);
  return `<div class="page-head">
      <div><small class="eyebrow">Saison ${s.number} · ${LEAGUES[s.tier]} · ${count} match${count > 1 ? 's' : ''}</small><h2 class="giant">${roundTitle(s, r)}</h2></div>
      <div class="round-nav"><button class="sq" data-round="${r - 1}" ${r <= 0 ? 'disabled' : ''} aria-label="Journée précédente">‹</button><button class="sq" data-round="${r + 1}" ${r >= Math.max(maxRound(s), s.phase === 'saison' ? s.round : 0) ? 'disabled' : ''} aria-label="Journée suivante">›</button></div>
    </div>
    ${showPreview ? preview(game, s) : ''}
    <div class="games">${rows}</div>
    ${played.length && played.some(({ i }) => details.has(i)) ? '<p class="fr-hint">Clique sur ton match pour voir le box score, l’action par action et la carte des tirs.</p>' : ''}`;
}

// ---------- Saison ----------

const NIGHT: Record<NightKind, string> = { pts: 'Points', reb: 'Rebonds', ast: 'Passes', tpm: 'À 3 points' };

function nightCards(s: Season): string {
  if (!s.night.length) return '';
  const cards = s.night
    .map((n) => {
      const g = s.games[n.game];
      const opp = g.home === n.club ? g.away : g.home;
      const won = winner(g) === n.club;
      return `<div class="night"><span class="ghost">${n.value}</span><span class="night-art">${jersey(s, n.id, n.name, n.club)}</span><small>${NIGHT[n.kind]}</small><b>${esc(n.name)}</b><span>${esc(s.clubs[n.club].abbr)} contre ${esc(s.clubs[opp].abbr)}, ${won ? 'victoire' : 'défaite'}</span></div>`;
    })
    .join('');
  // La journée (ou le tour de playoffs) d'où viennent ces chiffres.
  const last = s.games[s.night[0].game];
  const round = s.games.filter((g) => g.round === last.round);
  const margin = (g: GameRecord) => Math.abs(g.hs - g.as);
  const tight = [...round].sort((a, b) => margin(a) - margin(b))[0];
  const wide = [...round].sort((a, b) => margin(b) - margin(a))[0];
  const line = (g: GameRecord) => `<span class="nl-score">${clubBadge(s, g.home, 24)}<b>${g.hs}-${g.as}</b>${clubBadge(s, g.away, 24)}</span>`;
  const extremes =
    round.length > 1
      ? `<div class="night-extremes"><div><span>Le plus serré</span>${line(tight)}</div><div><span>Le plus large, ${margin(wide)} points d’écart</span>${line(wide)}</div></div>`
      : '';
  return `<section><h3 class="eyebrow-title">${last.stage === 'saison' ? 'La journée en chiffres' : 'Les playoffs en chiffres'} <small>${roundTitle(s, last.round)}</small></h3><div class="nights">${cards}</div>${extremes}</section>`;
}

function standingsTable(s: Season): string {
  const order = standings(s);
  const leader = s.clubs[order[0]];
  const rows = order
    .map((i, rank) => {
      const c = s.clubs[i];
      const gb = (leader.wins - c.wins + (c.losses - leader.losses)) / 2;
      const diff = c.pf - c.pa;
      const form = c.form.slice(-5).split('').map((r) => `<i class="${r === 'V' ? 'w' : 'l'}"></i>`).join('');
      const streak = c.form ? `${c.form.at(-1)}${c.form.length - c.form.replace(new RegExp(`${c.form.at(-1)}+$`), '').length}` : '–';
      const status = raceStatus(s, i);
      return `<tr class="${i === ME ? 'me' : ''}${rank === 3 ? ' cut' : ''}"><td>${rank + 1}</td><td class="tm">${clubBadge(s, i, 22)}<span>${esc(c.name)}</span>${status ? `<em class="st ${status === 'qualifié' ? 'q' : 'x'}">${status === 'qualifié' ? 'Q' : 'É'}</em>` : ''}</td><td class="b">${c.wins}</td><td>${c.losses}</td><td>${c.wins + c.losses ? (c.wins / (c.wins + c.losses)).toFixed(3).replace(/^0/, '') : '–'}</td><td>${gb ? fmt1(gb).replace(',0', '') : '–'}</td><td class="${diff > 0 ? 'pos' : diff < 0 ? 'neg' : ''}">${diff > 0 ? '+' : ''}${diff}</td><td>${streak}</td><td class="form">${form}</td></tr>`;
    })
    .join('');
  return `<section class="box"><h3>Course aux playoffs</h3>
    <div class="scroll-x"><table class="standings big"><thead><tr><th>#</th><th>Équipe</th><th>V</th><th>D</th><th>%</th><th title="Matchs de retard sur le premier">Ret.</th><th title="Points marqués moins encaissés">Diff</th><th>Série</th><th>5 derniers</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="fr-hint">Les 4 premiers jouent les playoffs, le champion monte de ligue. Q : qualifié · É : éliminé.</p></section>`;
}

function leaderBoards(s: Season): string {
  const boards: [string, (l: SeasonLine) => number, (l: SeasonLine) => string][] = [
    ['Points', (l) => perGame(l, 'pts'), (l) => fmt1(perGame(l, 'pts'))],
    ['Rebonds', (l) => perGame(l, 'reb'), (l) => fmt1(perGame(l, 'reb'))],
    ['Passes', (l) => perGame(l, 'ast'), (l) => fmt1(perGame(l, 'ast'))],
    ['Interceptions', (l) => perGame(l, 'stl'), (l) => fmt1(perGame(l, 'stl'))],
    ['Contres', (l) => perGame(l, 'blk'), (l) => fmt1(perGame(l, 'blk'))],
    ['Adresse à 3 pts', (l) => (l.tpa >= l.gp * 2 ? l.tpm / l.tpa : 0), (l) => `${fmt1(pct(l.tpm, l.tpa))} %`],
  ];
  if (!Object.keys(s.stats).length) return '';
  return `<section><h3 class="eyebrow-title">Leaders de la ligue <small>par match, saison régulière</small></h3><div class="boards">${boards
    .map(([title, value, show]) => {
      const list = leaders(s, value, 5);
      return `<div class="board"><h4>${title}</h4><ol>${list
        .map((l, i) => `<li class="${l.club === ME ? 'me' : ''}"><span class="rk">${i + 1}</span><span class="lb-face">${jersey(s, l.id, l.name, l.club)}</span><div><b>${esc(l.name)}</b><small>${esc(s.clubs[l.club].nick)} · ${l.gp} m.</small></div><strong>${show(l)}</strong></li>`)
        .join('')}</ol></div>`;
    })
    .join('')}</div></section>`;
}

function bracketView(s: Season): string {
  const b = s.bracket;
  if (!b) return '';
  const seed = (club: number) => b.seeds.indexOf(club) + 1;
  const card = (gi: number | undefined, pair: [number, number] | null, title: string) => {
    const g = gi !== undefined && gi !== null ? s.games[gi] : null;
    const teams: [number, number] | null = g ? [g.home, g.away] : pair;
    if (!teams) return `<div class="bk-card empty"><small>${title}</small><p>À déterminer</p></div>`;
    const w = g ? winner(g) : -1;
    const row = (club: number, score: number | null) =>
      `<div class="bk-row ${w === club ? 'win' : w >= 0 ? 'out' : ''}"><span class="seed">${seed(club)}</span>${clubBadge(s, club, 22)}<b>${esc(s.clubs[club].abbr)}</b><span>${esc(s.clubs[club].nick)}</span><strong>${score ?? ''}</strong></div>`;
    return `<div class="bk-card ${teams.includes(ME) ? 'mine' : ''}"><small>${title}</small>${row(teams[0], g ? g.hs : null)}${row(teams[1], g ? g.as : null)}</div>`;
  };
  const semis = [card(b.semis[0], [b.seeds[0], b.seeds[3]], 'Demi-finale · 1er contre 4e'), card(b.semis[1], [b.seeds[1], b.seeds[2]], 'Demi-finale · 2e contre 3e')];
  const finalPair: [number, number] | null = b.semis.length ? [winner(s.games[b.semis[0]]), winner(s.games[b.semis[1]])] : null;
  const fin = card(b.final ?? undefined, finalPair, 'Finale');
  const champ =
    s.champion !== null
      ? `<div class="champion ${s.champion === ME ? 'mine' : ''}">${clubBadge(s, s.champion, 44)}<div><small>Champion · ${LEAGUES[s.tier]}</small><b>${esc(s.clubs[s.champion].name)}</b></div></div>`
      : '';
  return `<section><h3 class="eyebrow-title">Playoffs <small>matchs secs, le mieux classé reçoit</small></h3>${champ}<div class="bracket"><div class="bk-col">${semis.join('')}</div><div class="bk-link"></div><div class="bk-col final">${fin}</div></div></section>`;
}

function awardsView(s: Season): string {
  if (!s.awards?.length) return '';
  const cards = s.awards
    .map((a) => {
      const n = AWARD_NAMES[a.kind];
      return `<div class="award"><div class="aw-head"><span class="aw-tag">${n.short}</span><div><h4>${n.title}</h4><small>${n.sub}</small></div></div><ol>${a.entries
        .map(
          (e, i) =>
            `<li class="${e.club === ME ? 'me' : ''} ${i === 0 ? 'first' : ''}"><span class="rk">${i + 1}</span><span class="aw-face">${jersey(s, e.id, e.name, e.club)}</span><div><b>${esc(e.name)}</b><small>${clubBadge(s, e.club, 14)} ${esc(s.clubs[e.club].nick)} · ${e.line}</small></div><i class="aw-bar" style="--p:${e.score}%"></i></li>`,
        )
        .join('')}</ol></div>`;
    })
    .join('');
  return `<section><h3 class="eyebrow-title">Trophées de la saison <small>votés à la fin de la saison régulière</small></h3><div class="awards">${cards}</div></section>`;
}

export function renderSeasonReport(game: Game, s: Season): string {
  const rank = myRank(s);
  const me = s.clubs[ME];
  const title =
    s.phase === 'terminée' ? (s.champion === ME ? 'Champions !' : 'Saison terminée') : s.phase === 'playoffs' ? 'Playoffs' : `Saison ${s.number}`;
  const sentence =
    s.phase === 'terminée'
      ? s.champion === ME
        ? `Les ${esc(currentIdentity().nick)} remportent la ${LEAGUES[s.tier]} et montent de ligue.`
        : `Champion : ${esc(s.clubs[s.champion ?? 0].name)}. ${game.guidedOffseason() ? 'Prépare la suivante : contrats, draft, puis lance-la.' : 'Nouvelle saison dans quelques secondes.'}`
      : s.phase === 'playoffs'
        ? s.bracket?.seeds.includes(ME)
          ? 'Matchs secs : chaque défaite élimine.'
          : 'Tu n’es pas qualifié cette fois.'
        : `${s.rounds.length - s.round} journée${s.rounds.length - s.round > 1 ? 's' : ''} avant les playoffs. Les 4 premiers sont qualifiés.`;
  const diff = me.pf - me.pa;
  const games = me.wins + me.losses;
  const hero = `<section class="hero">
      <span class="ghost">${ordinal(rank)}</span>
      <small class="eyebrow">Saison ${s.number} · ${LEAGUES[s.tier]}</small>
      <h2 class="giant">${title}</h2>
      <p>${sentence}</p>
      <div class="hero-kpis">
        <div><small>Classement</small><b>${ordinal(rank)}<span>/ ${s.clubs.length}</span></b></div>
        <div><small>Bilan</small><b>${record(me)}</b></div>
        <div><small>Points par match</small><b>${games ? fmt1(me.pf / games) : '–'}</b></div>
        <div><small>Différence</small><b>${diff > 0 ? '+' : ''}${diff}</b></div>
        <div><small>Hype</small><b>+${Math.round(game.state.hype * 100)} %</b></div>
      </div>
    </section>`;
  return `${hero}${bracketView(s)}${nightCards(s)}${standingsTable(s)}${awardsView(s)}${leaderBoards(s)}`;
}

// ---------- Palmarès ----------

const RESULT: Record<string, string> = { champion: 'Champion', finale: 'Finaliste', 'demi-finale': 'Demi-finale', saison: 'Saison régulière' };

export function renderHistory(game: Game): string {
  const st = game.state;
  const h = st.history;
  const total = st.stats.wins + st.stats.losses;
  const myAwards = h.flatMap((x) => x.awards.filter((a) => a.mine).map((a) => ({ ...a, season: x.number })));
  const titles = h.filter((x) => x.result === 'champion').length;
  const hero = `<section class="hero">
      <span class="ghost">${titles}</span>
      <small class="eyebrow">${esc(teamName(currentIdentity()))}</small>
      <h2 class="giant">Palmarès</h2>
      <p>${h.length ? `${h.length} saison${h.length > 1 ? 's' : ''} terminée${h.length > 1 ? 's' : ''}, ${titles} titre${titles > 1 ? 's' : ''}.` : 'Termine ta première saison pour écrire l’histoire de la franchise.'}</p>
      <div class="hero-kpis">
        <div><small>Titres</small><b>${titles}</b></div>
        <div><small>Saisons</small><b>${h.length}</b></div>
        <div><small>Victoires</small><b>${st.stats.wins}<span>/ ${total}</span></b></div>
        <div><small>% de victoires</small><b>${total ? Math.round((100 * st.stats.wins) / total) : 0} %</b></div>
        <div><small>Trophées individuels</small><b>${myAwards.length}</b></div>
      </div>
    </section>`;
  const recKeys = Object.keys(RECORD_NAMES) as RecordKey[];
  const records = recKeys
    .filter((k) => st.records[k])
    .map((k) => {
      const r = st.records[k]!;
      return `<div class="rec"><span class="ghost">${r.value}</span><small>${RECORD_NAMES[k]}</small><b>${k === 'margin' ? `+${r.value}` : r.value}</b><span>${esc(r.name)} · saison ${r.season}, contre les ${esc(r.vs.split(' de ')[0])}</span></div>`;
    })
    .join('');
  const seasons = [...h]
    .reverse()
    .map(
      (x) => `<tr class="${x.result === 'champion' ? 'me' : ''}"><td class="b">${x.number}</td><td>${LEAGUES[x.tier]}</td><td>${x.wins}-${x.losses}</td><td>${ordinal(x.rank)}</td><td><em class="res r-${x.result}">${RESULT[x.result]}</em></td><td class="tm">${badge(x.champion, x.champion.mine, 20)}<span>${esc(x.champion.name)}</span>${x.final ? ` <small>${x.final}</small>` : ''}</td><td>${(() => {
        const mvp = x.awards.find((a) => a.kind === 'mvp');
        return mvp ? `${esc(short(mvp.name))} <small>${esc(mvp.abbr)}</small>` : '–';
      })()}</td><td>${x.best ? `${esc(short(x.best.name))} <small>${x.best.line}</small>` : '–'}</td></tr>`,
    )
    .join('');
  const awards = myAwards
    .map((a) => `<li><span class="aw-tag">${AWARD_NAMES[a.kind].short}</span><div><b>${esc(a.name)}</b><small>${AWARD_NAMES[a.kind].title} · saison ${a.season} · ${a.line}</small></div></li>`)
    .join('');
  return `${hero}
    <section><h3 class="eyebrow-title">Records de la franchise <small>sur un match</small></h3>${records ? `<div class="records">${records}</div>` : '<p class="fr-hint">Les records apparaissent après ton premier match.</p>'}</section>
    ${awards ? `<section class="box"><h3>Trophées individuels</h3><ul class="my-awards">${awards}</ul></section>` : ''}
    <section class="box"><h3>Saison par saison</h3>${
      seasons
        ? `<div class="scroll-x"><table class="standings big history"><thead><tr><th>Saison</th><th>Ligue</th><th>Bilan</th><th>Rang</th><th>Parcours</th><th>Champion</th><th>MVP</th><th>Ton meilleur joueur</th></tr></thead><tbody>${seasons}</tbody></table></div>`
        : '<p class="fr-hint">Aucune saison terminée pour l’instant.</p>'
    }</section>
    <p class="fr-hint">Le palmarès suit la franchise, même après un déménagement. Fans gagnés au total : ${formatNumber(st.totalFans)}.</p>`;
}
