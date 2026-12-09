import { clock, EV, gameScore, periodName, periodOf, periodStart, type BoxLine, type Ev, type Side } from '../core/match';
import { POSITION_NAMES } from '../core/players';
import { LEAGUES, ME, TEAM_COLOR, type GameRecord, type MatchDetail, type Season } from '../core/season';
import { clubBadge, esc, jersey, record, short } from './league';

/*
 * Écran d'un match (façon Parquet, en clair) : tableau d'affichage avec le score par quart-temps,
 * puis Résumé (joueur du match, clés, scénario, duel des équipes, meilleurs joueurs),
 * Box score, Action par action et Carte des tirs.
 */

export type MatchTab = 'resume' | 'box' | 'pbp' | 'shots';
export interface MatchUi {
  tab: MatchTab;
  /** Période affichée dans l'action par action. */
  period: number;
  /** Joueur filtré dans la carte des tirs, par équipe (0 = tous). */
  filter: [number, number];
}

const TABS: [MatchTab, string][] = [
  ['resume', 'Résumé'],
  ['box', 'Box score'],
  ['pbp', 'Action par action'],
  ['shots', 'Carte des tirs'],
];

const pct = (m: number, a: number) => (a ? `${Math.round((100 * m) / a)} %` : '–');
const sum = (lines: BoxLine[], k: keyof BoxLine) => lines.reduce((s, l) => s + (l[k] as number), 0);

export function stageLabel(g: GameRecord): string {
  return g.stage === 'saison' ? `Journée ${g.round + 1}` : g.stage === 'finale' ? 'Finale' : 'Demi-finale';
}

/** « le 3e quart-temps », « la prolongation ». */
export const periodText = (n: number) => (n >= 4 ? 'la prolongation' : `le ${n === 0 ? '1er' : `${n + 1}e`} quart-temps`);

const clubOf = (g: GameRecord, side: Side) => (side === 0 ? g.home : g.away);
const colorOf = (s: Season, club: number) => (club === ME ? TEAM_COLOR : s.clubs[club].color);

export function renderMatch(s: Season, d: MatchDetail, ui: MatchUi): string {
  const g = s.games[d.game];
  const tabs = TABS.map(([id, label]) => `<button data-mtab="${id}" class="${ui.tab === id ? 'on' : ''}">${label}</button>`).join('');
  const body =
    ui.tab === 'box' ? renderBox(s, g, d) : ui.tab === 'pbp' ? renderPlays(s, g, d, ui) : ui.tab === 'shots' ? renderShots(s, g, d, ui) : renderSummary(s, g, d);
  return `<div class="mc">
    ${scoreboard(s, g, d)}
    <nav class="mc-tabs">${tabs}</nav>
    <div class="mc-body">${body}</div>
  </div>`;
}

// ---------- Tableau d'affichage ----------

function scoreboard(s: Season, g: GameRecord, d: MatchDetail): string {
  const win: Side = g.hs > g.as ? 0 : 1;
  const team = (side: Side) => {
    const c = s.clubs[clubOf(g, side)];
    return `<div class="mc-team ${side ? 'away' : ''}">${clubBadge(s, clubOf(g, side), 58)}<div><b>${esc(c.abbr)}</b><small>${esc(c.nick)} · ${record(c)}</small></div></div>`;
  };
  const n = d.periods[0].length;
  const head = Array.from({ length: n }, (_, i) => `<th>${periodName(i).replace('Prol.', 'P')}</th>`).join('');
  const row = (side: Side) =>
    `<tr><td>${esc(s.clubs[clubOf(g, side)].abbr)}</td>${d.periods[side].map((v) => `<td>${v}</td>`).join('')}<td class="t">${side ? g.as : g.hs}</td></tr>`;
  const status = g.ot ? `Terminé · ${g.ot > 1 ? `${g.ot} prolongations` : 'prolongation'}` : 'Terminé';
  return `<header class="mc-head">
      <div class="mc-top"><button class="pill small" data-act="matches">← Tous les matchs</button><small>${stageLabel(g)} · Saison ${s.number} · ${LEAGUES[s.tier]}</small></div>
      <div class="mc-score">
        ${team(0)}
        <b class="mc-pts ${win === 0 ? 'win' : ''}">${g.hs}</b>
        <div class="mc-mid"><span class="mc-status">${status}</span>
          <table class="qt"><thead><tr><th></th>${head}<th>T</th></tr></thead><tbody>${row(0)}${row(1)}</tbody></table>
        </div>
        <b class="mc-pts ${win === 1 ? 'win' : ''}">${g.as}</b>
        ${team(1)}
      </div>
    </header>`;
}

// ---------- Résumé ----------

interface Flow {
  /** Écart (domicile − extérieur) après chaque panier, avec le temps. */
  points: [number, number][];
  maxLead: [number, number];
  changes: number;
  ties: number;
  /** Secondes passées en tête par chaque équipe. */
  ahead: [number, number];
  run: { side: Side; pts: number; period: number } | null;
  end: number;
}

function flowOf(log: Ev[], periods: number): Flow {
  const end = periodStart(periods);
  const points: [number, number][] = [[0, 0]];
  const maxLead: [number, number] = [0, 0];
  const ahead: [number, number] = [0, 0];
  let lead = 0;
  let last = 0;
  let changes = 0;
  let ties = 0;
  let leader = 0;
  let runSide: Side = 0;
  let runPts = 0;
  let run: Flow['run'] = null;
  for (const e of log) {
    if (!e[4]) continue;
    const next = e[9] - e[10];
    if (lead > 0) ahead[0] += e[0] - last;
    if (lead < 0) ahead[1] += e[0] - last;
    last = e[0];
    if (next === lead) continue;
    points.push([e[0], next]);
    if (next === 0) ties++;
    const sign = Math.sign(next);
    if (sign !== 0 && leader !== 0 && sign !== leader) changes++;
    if (sign !== 0) leader = sign;
    maxLead[0] = Math.max(maxLead[0], next);
    maxLead[1] = Math.max(maxLead[1], -next);
    const side: Side = next > lead ? 0 : 1;
    runPts = side === runSide ? runPts + Math.abs(next - lead) : Math.abs(next - lead);
    runSide = side;
    if (!run || runPts > run.pts) run = { side, pts: runPts, period: periodOf(e[0]) };
    lead = next;
  }
  if (lead > 0) ahead[0] += end - last;
  if (lead < 0) ahead[1] += end - last;
  return { points, maxLead, changes, ties, ahead, run, end };
}

/** Le « scénario » : l'écart au fil du match, au-dessus quand l'équipe à domicile mène. */
function flowChart(s: Season, g: GameRecord, f: Flow, periods: number): string {
  const W = 1000;
  const H = 240;
  const L = 70;
  const mid = H / 2;
  const top = Math.max(10, Math.ceil(Math.max(f.maxLead[0], f.maxLead[1]) / 10) * 10);
  const x = (t: number) => L + ((W - L - 10) * t) / f.end;
  const y = (lead: number) => mid - (lead / top) * (mid - 12);
  let path = `M${x(0)},${y(0)}`;
  for (const [t, lead] of f.points) path += `H${x(t).toFixed(1)}V${y(lead).toFixed(1)}`;
  path += `H${x(f.end)}`;
  const area = `${path}V${mid}H${x(0)}Z`;
  const homeC = colorOf(s, g.home);
  const awayC = colorOf(s, g.away);
  const ha = s.clubs[g.home].abbr;
  const aa = s.clubs[g.away].abbr;
  const grid = [top, top / 2, 0, -top / 2, -top]
    .map((v) => `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'zero' : ''}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v === 0 ? 'Égalité' : `${v > 0 ? esc(ha) : esc(aa)} +${Math.abs(v)}`}</text>`)
    .join('');
  const quarters = Array.from({ length: periods }, (_, i) => {
    const a = x(periodStart(i));
    const b = x(periodStart(i + 1));
    return `${i ? `<line x1="${a}" x2="${a}" y1="6" y2="${H - 6}"/>` : ''}<text x="${(a + b) / 2}" y="${H + 16}" text-anchor="middle">${periodName(i)}</text>`;
  }).join('');
  return `<svg class="flow" viewBox="0 0 ${W} ${H + 24}" preserveAspectRatio="none" role="img" aria-label="Écart au score pendant le match">
    <defs>
      <clipPath id="flowTop"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath>
      <clipPath id="flowBot"><rect x="0" y="${mid}" width="${W}" height="${mid}"/></clipPath>
    </defs>
    <g class="grid">${grid}${quarters}</g>
    <path d="${area}" fill="${homeC}" opacity="0.18" clip-path="url(#flowTop)"/>
    <path d="${area}" fill="${awayC}" opacity="0.18" clip-path="url(#flowBot)"/>
    <path d="${path}" fill="none" stroke="${homeC}" stroke-width="2.5" clip-path="url(#flowTop)" vector-effect="non-scaling-stroke"/>
    <path d="${path}" fill="none" stroke="${awayC}" stroke-width="2.5" clip-path="url(#flowBot)" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

/** Points marqués par joueur et par période, d'après l'action par action. */
function pointsByPeriod(log: Ev[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of log) if (e[4]) m.set(`${e[2]}:${periodOf(e[0])}`, (m.get(`${e[2]}:${periodOf(e[0])}`) ?? 0) + e[4]);
  return m;
}

function keys(s: Season, g: GameRecord, d: MatchDetail, f: Flow | null): string[] {
  const out: string[] = [];
  const name = (side: Side) => s.clubs[clubOf(g, side)].nick;
  const lines = [...d.box[0].map((l) => ({ l, side: 0 as Side })), ...d.box[1].map((l) => ({ l, side: 1 as Side }))];
  if (f?.run && f.run.pts >= 8) out.push(`Les ${esc(name(f.run.side))} ont signé une série de <b>${f.run.pts}-0</b> dans ${periodText(f.run.period)}.`);
  if (f) {
    const side: Side = f.ahead[0] >= f.ahead[1] ? 0 : 1;
    out.push(`Les ${esc(name(side))} ont mené pendant <b>${Math.round(f.ahead[side] / 60)} min</b> sur ${Math.round(f.end / 60)}${f.changes ? `, avec ${f.changes} changement${f.changes > 1 ? 's' : ''} de leader` : ', sans jamais être rejoints en tête'}.`);
    const byQ = pointsByPeriod(d.log!);
    let best: { id: number; q: number; pts: number } | null = null;
    for (const [k, pts] of byQ) {
      const [id, q] = k.split(':').map(Number);
      if (!best || pts > best.pts) best = { id, q, pts };
    }
    if (best && best.pts >= 10) {
      const who = lines.find((x) => x.l.id === best!.id);
      if (who) out.push(`${esc(who.l.name)} a marqué <b>${best.pts} points</b> dans ${periodText(best.q)}.`);
    }
  }
  const sniper = [...lines].sort((a, b) => b.l.tpm - a.l.tpm)[0];
  if (sniper && sniper.l.tpm >= 4) out.push(`${esc(sniper.l.name)} a réussi <b>${sniper.l.tpm} tirs à 3 points</b> sur ${sniper.l.tpa}.`);
  for (const { l } of lines) {
    const big = [l.pts, l.reb, l.ast, l.stl, l.blk].filter((v) => v >= 10).length;
    if (big >= 2) out.push(`${big >= 3 ? 'Triple' : 'Double'}-double pour ${esc(l.name)} : <b>${l.pts} pts, ${l.reb} reb, ${l.ast} pd</b>.`);
  }
  const blocks = [...lines].sort((a, b) => b.l.blk - a.l.blk)[0];
  if (blocks && blocks.l.blk >= 4) out.push(`${esc(blocks.l.name)} a contré <b>${blocks.l.blk} tirs</b>.`);
  return out.slice(0, 5);
}

function compareBars(s: Season, g: GameRecord, d: MatchDetail): string {
  const [h, a] = d.box;
  const paint = (side: Side) => (d.log ?? []).filter((e) => e[1] === side && e[3] === EV.two && e[4] && Math.hypot(e[5] / 2 - 25, e[6] / 2 - 5.25) <= 8).length * 2;
  const rows: [string, number, number, string, string][] = [
    ['Adresse aux tirs', sum(h, 'fgm') / Math.max(1, sum(h, 'fga')), sum(a, 'fgm') / Math.max(1, sum(a, 'fga')), `${sum(h, 'fgm')}/${sum(h, 'fga')}`, `${sum(a, 'fgm')}/${sum(a, 'fga')}`],
    ['À 3 points', sum(h, 'tpm') / Math.max(1, sum(h, 'tpa')), sum(a, 'tpm') / Math.max(1, sum(a, 'tpa')), `${sum(h, 'tpm')}/${sum(h, 'tpa')}`, `${sum(a, 'tpm')}/${sum(a, 'tpa')}`],
    ['Lancers francs', sum(h, 'ftm') / Math.max(1, sum(h, 'fta')), sum(a, 'ftm') / Math.max(1, sum(a, 'fta')), `${sum(h, 'ftm')}/${sum(h, 'fta')}`, `${sum(a, 'ftm')}/${sum(a, 'fta')}`],
    ['Rebonds', sum(h, 'reb'), sum(a, 'reb'), '', ''],
    ['Passes décisives', sum(h, 'ast'), sum(a, 'ast'), '', ''],
    ['Interceptions', sum(h, 'stl'), sum(a, 'stl'), '', ''],
    ['Contres', sum(h, 'blk'), sum(a, 'blk'), '', ''],
    ['Balles perdues', sum(h, 'tov'), sum(a, 'tov'), '', ''],
    ['Points du banc', h.slice(5).reduce((x, l) => x + l.pts, 0), a.slice(5).reduce((x, l) => x + l.pts, 0), '', ''],
  ];
  if (d.log) rows.splice(3, 0, ['Points dans la raquette', paint(0), paint(1), '', '']);
  const hc = colorOf(s, g.home);
  const ac = colorOf(s, g.away);
  return rows
    .map(([label, hv, av, hs, as]) => {
      const total = hv + av || 1;
      const ratio = label === 'Adresse aux tirs' || label === 'À 3 points' || label === 'Lancers francs';
      const show = (v: number, txt: string) => (ratio ? `${Math.round(v * 100)} %${txt ? ` <small>${txt}</small>` : ''}` : `${v}`);
      // Les balles perdues : moins, c'est mieux.
      const better = label === 'Balles perdues' ? (hv < av ? 0 : hv > av ? 1 : -1) : hv > av ? 0 : hv < av ? 1 : -1;
      return `<li><span class="${better === 0 ? 'lead' : ''}">${show(hv, hs)}</span><div><em>${label}</em><i class="duel"><b style="--w:${(100 * hv) / total}%;--c:${hc}"></b><b style="--w:${(100 * av) / total}%;--c:${ac}"></b></i></div><span class="${better === 1 ? 'lead' : ''}">${show(av, as)}</span></li>`;
    })
    .join('');
}

function bestPlayers(s: Season, g: GameRecord, d: MatchDetail): string {
  const cats: [keyof BoxLine, string][] = [
    ['pts', 'Points'],
    ['reb', 'Rebonds'],
    ['ast', 'Passes'],
  ];
  const col = (side: Side) => {
    const club = clubOf(g, side);
    return `<div class="bp-col"><h4>${clubBadge(s, club, 22)} ${esc(s.clubs[club].nick)}</h4>${cats
      .map(([k, label]) => {
        const l = [...d.box[side]].sort((a, b) => (b[k] as number) - (a[k] as number))[0];
        return `<div class="bp"><span class="bp-face">${jersey(s, l.id, l.name, club)}</span><div><small>${label}</small><b>${esc(l.name)}</b><span>${l.pts} pts · ${l.reb} reb · ${l.ast} pd</span></div><strong>${l[k]}</strong></div>`;
      })
      .join('')}</div>`;
  };
  return `${col(0)}${col(1)}`;
}

function renderSummary(s: Season, g: GameRecord, d: MatchDetail): string {
  const win: Side = g.hs > g.as ? 0 : 1;
  const potm = [...d.box[win]].sort((a, b) => gameScore(b) - gameScore(a))[0];
  const club = clubOf(g, win);
  const f = d.log ? flowOf(d.log, d.periods[0].length) : null;
  const k = keys(s, g, d, f);
  const hero = `<div class="potm">
      <div class="potm-art"><span class="ghost">${potm.pts}</span>${jersey(s, potm.id, potm.name, club)}</div>
      <div class="potm-info">
        <small>Joueur du match</small>
        <h3>${esc(potm.name)}</h3>
        <p>${clubBadge(s, club, 18)} ${esc(s.clubs[club].name)} · ${POSITION_NAMES[potm.pos]}</p>
        <div class="potm-stats"><div><b>${potm.pts}</b><small>pts</small></div><div><b>${potm.reb}</b><small>reb</small></div><div><b>${potm.ast}</b><small>pd</small></div><div><b>${potm.fgm}/${potm.fga}</b><small>aux tirs</small></div></div>
      </div>
    </div>`;
  const facts = f
    ? `<div class="flow-facts">
        <div><small>Plus gros écart</small><b>${esc(s.clubs[g.home].abbr)} +${f.maxLead[0]}</b></div>
        <div><small>Plus gros écart</small><b>${esc(s.clubs[g.away].abbr)} +${f.maxLead[1]}</b></div>
        <div><small>Changements de leader</small><b>${f.changes}</b></div>
        <div><small>Égalités</small><b>${f.ties}</b></div>
      </div>
      ${flowChart(s, g, f, d.periods[0].length)}
      <p class="fr-hint">Au-dessus : ${esc(s.clubs[g.home].nick)} mènent. En dessous : ${esc(s.clubs[g.away].nick)} mènent.</p>`
    : '<p class="fr-hint">Le scénario n’est gardé que pour tes 8 derniers matchs.</p>';
  return `<div class="mc-grid">
      ${hero}
      <div class="box keys"><h3>Les clés du match</h3>${k.length ? `<ul>${k.map((t) => `<li>${t}</li>`).join('')}</ul>` : '<p class="fr-hint">Un match sans fait marquant.</p>'}</div>
    </div>
    <section class="box"><h3>Scénario du match</h3>${facts}</section>
    <div class="mc-grid">
      <section class="box"><h3>Duel des équipes</h3><div class="duel-head">${clubBadge(s, g.home, 26)}<span></span>${clubBadge(s, g.away, 26)}</div><ul class="duels">${compareBars(s, g, d)}</ul></section>
      <section class="box"><h3>Meilleurs joueurs</h3><div class="best-players">${bestPlayers(s, g, d)}</div></section>
    </div>`;
}

// ---------- Box score ----------

function renderBox(s: Season, g: GameRecord, d: MatchDetail): string {
  const table = (side: Side) => {
    const club = clubOf(g, side);
    const lines = d.box[side];
    const row = (l: BoxLine, i: number) =>
      `<tr class="${i === 5 ? 'bench-start' : ''}"><td class="pl">${esc(short(l.name))} <small>${l.pos}</small></td><td>${l.min}</td><td class="b">${l.pts}</td><td>${l.reb}</td><td>${l.ast}</td><td>${l.stl}</td><td>${l.blk}</td><td>${l.tov}</td><td>${l.pf}</td><td>${l.fgm}-${l.fga}</td><td>${l.tpm}-${l.tpa}</td><td>${l.ftm}-${l.fta}</td><td>${Math.round(gameScore(l))}</td></tr>`;
    const t = (k: keyof BoxLine) => sum(lines, k);
    return `<section class="box">
      <h3 class="bx-title">${clubBadge(s, club, 26)} ${esc(s.clubs[club].name)} <small>${side ? g.as : g.hs} pts</small></h3>
      <div class="scroll-x"><table class="boxscore">
        <thead><tr><th class="pl">Joueur</th><th title="Minutes">Min</th><th>Pts</th><th title="Rebonds">Reb</th><th title="Passes décisives">Pd</th><th title="Interceptions">Int</th><th title="Contres">Ctr</th><th title="Balles perdues">BP</th><th title="Fautes">F</th><th>Tirs</th><th>3 pts</th><th title="Lancers francs">LF</th><th title="Évaluation">Éval</th></tr></thead>
        <tbody>${lines.map(row).join('')}</tbody>
        <tfoot><tr><td class="pl">Équipe</td><td></td><td class="b">${t('pts')}</td><td>${t('reb')}</td><td>${t('ast')}</td><td>${t('stl')}</td><td>${t('blk')}</td><td>${t('tov')}</td><td>${t('pf')}</td><td>${pct(t('fgm'), t('fga'))}</td><td>${pct(t('tpm'), t('tpa'))}</td><td>${pct(t('ftm'), t('fta'))}</td><td></td></tr></tfoot>
      </table></div>
    </section>`;
  };
  return `${table(0)}${table(1)}<p class="fr-hint">Les 5 premiers sont les titulaires. Éval : évaluation du match (points, rebonds, passes, tirs manqués…).</p>`;
}

// ---------- Action par action ----------

function names(d: MatchDetail): Map<number, { name: string; side: Side }> {
  const m = new Map<number, { name: string; side: Side }>();
  d.box.forEach((lines, side) => lines.forEach((l) => m.set(l.id, { name: l.name, side: side as Side })));
  return m;
}

function describe(e: Ev, who: Map<number, { name: string; side: Side }>): string {
  const n = (id: number) => `<b>${esc(short(who.get(id)?.name ?? '?'))}</b>`;
  const kind = e[3];
  if (kind === EV.tov) return `Perte de balle de ${n(e[2])}${e[7] ? `, interception de ${n(e[7])}` : ''}`;
  if (kind === EV.ft) return `${n(e[2])} : ${e[4]}/${e[7]} aux lancers francs`;
  const three = kind === EV.three;
  // Distance au panier, en mètres (les coordonnées sont en demi-pieds).
  const feet = Math.hypot(e[5] / 2 - 25, e[6] / 2 - 5.25);
  const m = Math.max(1, Math.round(feet * 0.3048));
  const close = feet <= 4;
  const where = three ? 'à 3 points' : close ? 'près du cercle' : `à ${m} m`;
  if (e[4]) return `${n(e[2])} marque ${three ? 'à 3 points' : close ? 'au cercle' : `à mi-distance (${m} m)`}${e[7] ? `, passe de ${n(e[7])}` : ''}`;
  const reb = e[8] ? `, rebond${who.get(e[8])?.side === e[1] ? ' offensif' : ''} de ${n(e[8])}` : '';
  return `${n(e[2])} manque un tir ${where}${e[7] ? `, contré par ${n(e[7])}` : ''}${reb}`;
}

function renderPlays(s: Season, g: GameRecord, d: MatchDetail, ui: MatchUi): string {
  if (!d.log) return '<p class="fr-hint">L’action par action n’est gardée que pour tes 8 derniers matchs.</p>';
  const n = d.periods[0].length;
  const period = Math.min(ui.period, n - 1);
  const who = names(d);
  const buttons = Array.from({ length: n }, (_, i) => `<button data-period="${i}" class="${i === period ? 'on' : ''}">${periodName(i)}</button>`).join('');
  const rows = d.log
    .filter((e) => periodOf(e[0]) === period)
    .map((e) => {
      const club = clubOf(g, e[1]);
      const scoring = e[4] > 0;
      return `<li class="${scoring ? 'score' : ''}"><time>${clock(e[0])}</time>${clubBadge(s, club, 22)}<p>${describe(e, who)}</p><span class="pbp-score">${scoring ? `<b>${e[9]}-${e[10]}</b>` : `${e[9]}-${e[10]}`}</span></li>`;
    })
    .join('');
  return `<div class="pbp-head"><div class="seg">${buttons}</div><small>${esc(s.clubs[g.home].abbr)} – ${esc(s.clubs[g.away].abbr)} · ${d.periods[0][period]}-${d.periods[1][period]} dans cette période</small></div>
    <ul class="pbp">${rows}</ul>`;
}

// ---------- Carte des tirs ----------

/** Demi-terrain (unités : demi-pieds), panier en haut. */
const COURT = `<rect x="0" y="0" width="100" height="94" class="floor"/>
  <path d="M34 0V38H66V0M50 38m-12 0a12 12 0 0 0 24 0M42 10.5a8 8 0 0 0 16 0M6 0V28.4A47.5 47.5 0 0 0 94 28.4V0M38 94a12 12 0 0 1 24 0M44 8H56" class="lines"/>
  <circle cx="50" cy="10.5" r="1.5" class="rim"/>`;

function court(s: Season, g: GameRecord, d: MatchDetail, side: Side, filter: number): string {
  const color = colorOf(s, clubOf(g, side));
  const who = names(d);
  const marks = (d.log ?? [])
    .filter((e) => e[1] === side && (e[3] === EV.two || e[3] === EV.three) && (!filter || e[2] === filter))
    .map((e) => {
      const tip = `<title>${esc(who.get(e[2])?.name ?? '')} · ${periodName(periodOf(e[0]))} ${clock(e[0])} · ${e[4] ? `${e[4]} pts` : 'manqué'}</title>`;
      const x = e[5];
      const y = e[6];
      return e[4]
        ? `<circle cx="${x}" cy="${y}" r="1.7" fill="${color}" class="made">${tip}</circle>`
        : `<path d="M${x - 1.2} ${y - 1.2}l2.4 2.4m0 -2.4l-2.4 2.4" class="miss">${tip}</path>`;
    })
    .join('');
  return `<svg class="court" viewBox="-1 -1 102 96" role="img" aria-label="Carte des tirs">${COURT}${marks}</svg>`;
}

function renderShots(s: Season, g: GameRecord, d: MatchDetail, ui: MatchUi): string {
  if (!d.log) return '<p class="fr-hint">La carte des tirs n’est gardée que pour tes 8 derniers matchs.</p>';
  const col = (side: Side) => {
    const club = clubOf(g, side);
    const lines = d.box[side];
    const f = ui.filter[side];
    const sel = lines.find((l) => l.id === f);
    const shown = sel ? [sel] : lines;
    const opts = `<option value="0">Tous les joueurs</option>${lines.filter((l) => l.fga).map((l) => `<option value="${l.id}" ${l.id === f ? 'selected' : ''}>${esc(l.name)} (${l.fgm}/${l.fga})</option>`).join('')}`;
    return `<div class="shots-col">
      <div class="shots-head">${clubBadge(s, club, 26)}<b>${esc(s.clubs[club].nick)}</b><small>${sum(shown, 'fgm')}/${sum(shown, 'fga')} aux tirs, ${sum(shown, 'tpm')}/${sum(shown, 'tpa')} à 3 pts</small></div>
      <select data-shooter="${side}">${opts}</select>
      ${court(s, g, d, side, f)}
    </div>`;
  };
  return `<div class="shots">${col(0)}${col(1)}</div><p class="fr-hint"><span class="dot"></span> Tir réussi (couleur de l'équipe) · ✕ Tir manqué · Survole un tir pour voir qui l'a pris et quand.</p>`;
}
