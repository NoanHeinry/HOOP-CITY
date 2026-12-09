import type { Game } from '../core/game';
import { getBuilding } from '../data/buildings';
import { ARENA_HOME_EDGE, BASE_HOME_EDGE, BRANDS, MATCH_NIGHT_BOOST, sessionDef, SPONSOR_PERK, type Session } from '../core/facilities';
import { MAX_YEARS, preferredYears, trend } from '../core/contracts';
import { overall, POSITION_NAMES, teamProfile, type Player } from '../core/players';
import { clubLineup, clubStyle, fmt1, LEAGUES, perGame, winChance, type Club, type Season } from '../core/season';
import { COUNTER, COUNTER_WHY, DIM_NAMES, DIMS, OPTION_NAMES, OPTIONS, STYLE_NAMES, type Dim, type Style, type Tactic } from '../core/tactics';
import { formatNumber } from '../utils/format';
import { avatar } from './avatar';

/**
 * Gestion d'équipe : salaires (barre de masse salariale, contrat sous chaque carte),
 * panneau Tactique, conseil du coach avant le match et écran Contrats de fin de saison.
 */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const pctText = (share = 0) => `${(share * 100).toFixed(1).replace('.', ',')} %`;
export const perMin = (g: Game, share = 0) => `${formatNumber(g.perMinute(share))} $`;
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');

const hex = (value: number | string) =>
  `<span class="hex"><svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2l17 10v20L20 42 3 32V12z"/></svg><b>${value}</b></span>`;

function split(name: string): [string, string] {
  const i = name.indexOf(' ');
  return i < 0 ? ['', name] : [name.slice(0, i), name.slice(i + 1)];
}

// ---------- Salaires ----------

/** Barre de masse salariale : un segment par joueur, le plafond, puis la zone de taxe. */
function capBar(g: Game, players: Player[], benchIds: Set<number>, total = 0): string {
  const cap = g.salaryCap();
  // Le plafond se place aux 4/5 de la barre : on voit la marge et la zone de taxe.
  const scale = cap / 0.8;
  const segs = players.length
    ? players
        .map((p) => `<i class="${benchIds.has(p.id) ? 'bn' : ''}" style="width:calc(${(((p.salary ?? 0) / scale) * 100).toFixed(2)}% - 2px)" title="${esc(p.name)} · ${pctText(p.salary)}"></i>`)
        .join('')
    : `<i style="width:${Math.min(100, (total / scale) * 100).toFixed(1)}%"></i>`;
  return `<div class="cap-bar" style="--cap:80%"><div class="cap-fill">${segs}</div><span class="tax"></span><span class="lim"><span>Plafond ${perMin(g, cap)}</span></span></div>`;
}

export function salaryRow(g: Game, five: Player[], bench: Player[]): string {
  const pay = g.payroll();
  const cap = g.salaryCap();
  const over = pay > cap + 1e-9;
  const benchIds = new Set(bench.map((p) => p.id));
  const st = five.reduce((s, p) => s + (p.salary ?? 0), 0);
  const r = g.rates();
  return `<div class="cap-row">
      <div class="row-label"><span>Salaires</span><small>Plafond ${Math.round(cap * 100)} %</small></div>
      <div class="cap-box${over ? ' over' : ''}">
        <div class="cap-num"><small>Masse salariale</small><b>${perMin(g, pay)}<em>/min</em></b><small class="sub">${pctText(pay)} des revenus</small></div>
        <div class="cap-mid">
          ${capBar(g, [...five, ...bench], benchIds)}
          <div class="cap-legend"><span>Titulaires ${perMin(g, st)}</span><span class="bn">Banc ${perMin(g, pay - st)}</span><span class="tx">Au-delà : taxe de luxe ×2, plus d’agent libre</span><span class="nob">Revenus de la ville : ${formatNumber(r.grossPerSec * 60)} $/min</span></div>
        </div>
        <div class="cap-side"><small>${over ? 'Taxe de luxe' : 'Marge'}</small><b>${over ? `−${perMin(g, 2 * (pay - cap))}` : perMin(g, cap - pay)}</b></div>
      </div>
    </div>`;
}

const pips = (n: number) => `${Array.from({ length: MAX_YEARS }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}`;

/** Salaire et durée du contrat, sous une carte de titulaire. */
export function dealTag(g: Game, p: Player): string {
  const n = p.contract ?? 1;
  const label = n <= 1 ? '<em>Dernière saison</em>' : p.rookie ? `<em>Rookie · ${n} saisons</em>` : `<span class="yrs">${pips(n)}<em>${n} saisons</em></span>`;
  return `<div class="pc-deal${n <= 1 ? ' last' : ''}${p.rookie ? ' rook' : ''}" title="${pctText(p.salary)} des revenus de la ville"><b>${perMin(g, p.salary)}<small> /min</small></b>${label}</div>`;
}

/** Salaire et durée sur une carte du banc. */
export function benchDeal(g: Game, p: Player): string {
  const n = p.contract ?? 1;
  return `<div class="bn-deal"><b>${perMin(g, p.salary)}</b><small class="${n <= 1 ? 'last' : ''}">${n <= 1 ? 'Dernière saison' : p.rookie ? `Rookie · ${n} s` : `${n} saisons`}</small></div>`;
}

/** Ligne « contrat » de la fiche d'un joueur. */
export function contractLine(g: Game, p: Player): string {
  const n = p.contract ?? 1;
  return `<p class="det-deal"><b>${perMin(g, p.salary)}/min</b> · ${pctText(p.salary)} des revenus · ${n <= 1 ? 'dernière saison' : `${n} saisons`}${p.rookie ? ' (rookie)' : ''}</p>`;
}

// ---------- Tactique ----------

function seg(t: Tactic, dim: Dim, tip?: Tactic): string {
  return `<div class="tseg">${(OPTIONS[dim] as string[])
    .map((o) => `<button data-act="tactic" data-dim="${dim}" data-val="${o}" class="${t[dim] === o ? 'on' : ''}${tip && tip[dim] === o && t[dim] !== o ? ' tip' : ''}">${OPTION_NAMES[o]}</button>`)
    .join('')}</div>`;
}

const fitTag = (v: number) => (v > 0 ? `<small class="up">+${v} adapté</small>` : v < 0 ? `<small class="down">${v} mal adapté</small>` : '');

/** Panneau Tactique de l'onglet Effectif. */
export function tacticRow(g: Game, five: Player[]): string {
  const t = g.state.tactic;
  const e = g.tacticEdge();
  const opp = g.nextOpponent();
  const style = g.opponentStyle();
  const prof = teamProfile(five).stats;
  const inside = Math.round((prof.rebond + prof.physique) / 2);
  const shoot = prof.tir - inside;
  const text: Record<Dim, string> = {
    pace: `<b>Rapide</b> : plus de possessions, ton <b>Physique (${prof.physique})</b> compte. <b>Lent</b> casse le jeu des équipes rapides et des tireurs.`,
    offense: `Ton <b>Tir (${prof.tir})</b> face à ton jeu intérieur (${inside}) : ${shoot >= 4 ? 'l’attaque à <b>3 points</b> te va' : shoot <= -4 ? 'l’attaque en <b>raquette</b> te va' : 'pas de préférence nette'}.`,
    defense: `<b>Individuelle</b> contre les tireurs, <b>Zone</b> contre les équipes physiques ou rapides, <b>Pressing</b> contre les défensives (il faut un banc solide).`,
  };
  const label = opp && style ? `Contre ${esc(opp.nick)} (${STYLE_NAMES[style].toLowerCase()})` : 'Accord avec ton effectif';
  const cls = e.total > 0 ? 'fit' : e.total < 0 ? 'fit bad' : 'fit flat';
  return `<div class="tac-row">
      <div class="row-label"><span>Tactique</span><small>${label}</small><span class="${cls}">${signed(e.total)} de note</span></div>
      <div class="tac-box">${DIMS.map((d) => `<div><h5>${DIM_NAMES[d]} ${fitTag(e.fit[d])}</h5>${seg(t, d)}<p>${text[d]}</p></div>`).join('')}</div>
    </div>`;
}

// ---------- Avant-match ----------

/** Pourquoi le coach conseille ce réglage. */
function reason(style: Style, dim: Dim, from: Tactic, to: Tactic): string {
  if (to[dim] === COUNTER[style][dim][0]) return COUNTER_WHY[style][dim];
  if (from[dim] === COUNTER[style][dim][1]) return `${OPTION_NAMES[from[dim]].toLowerCase()} est le mauvais choix contre eux`;
  return 'colle mieux à ton effectif';
}

export function adviceText(g: Game, opp: Club): string {
  const a = g.advice();
  const style = clubStyle(opp);
  const t = g.state.tactic;
  if (!a) {
    const e = g.tacticEdge();
    return `<p>Les ${esc(opp.nick)} jouent <b>${STYLE_NAMES[style].toLowerCase()}</b>. Ta tactique est la bonne : <b>${signed(e.total)}</b> pour ce match.</p>`;
  }
  const parts = DIMS.filter((d) => a.tactic[d] !== t[d]).map((d) => `<b>${OPTION_NAMES[a.tactic[d]]}</b> (${reason(style, d, t, a.tactic)})`);
  return `<p>Les ${esc(opp.nick)} jouent <b>${STYLE_NAMES[style].toLowerCase()}</b>. Passe en ${parts.join(', ')} : <b>+${a.gain}</b> pour ce match.</p>`;
}

const STYLE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>';

export function styleChip(opp: Club): string {
  return `<span class="style-chip">${STYLE_ICON}Style : ${STYLE_NAMES[clubStyle(opp)].toLowerCase()}</span>`;
}

/** Ta note du match (tactique et avantage du terrain compris), tes chances, et ce que donnerait le conseil. */
export function matchOdds(g: Game, opp: Club, home: boolean): { rating: number; edge: number; court: number; p: number; tip: number | null } {
  const base = g.rating();
  const edge = g.tacticEdge().total;
  const court = home ? g.homeEdge() - BASE_HOME_EDGE : 0;
  const a = g.advice();
  return {
    rating: base + edge + court,
    edge,
    court,
    p: winChance(base + edge + court, opp.rating, home),
    tip: a ? winChance(base + edge + court + a.gain, opp.rating, home) : null,
  };
}

/** Réglages, conseil du coach : la partie « décision » de l'avant-match. */
export function previewControls(g: Game, opp: Club): string {
  const a = g.advice();
  const t = g.state.tactic;
  return `<div class="pv-tac">${DIMS.map((d) => `<small>${DIM_NAMES[d]}</small>${seg(t, d, a?.tactic)}`).join('')}</div>
    <div class="pv-coach${a ? '' : ' ok'}"><div><small>Conseil du coach</small>${adviceText(g, opp)}</div>${a ? '<button class="pill" data-act="advice">Appliquer</button>' : ''}</div>`;
}

/** Profil de l'adversaire : ses qualités (la plus marquée en couleur) et sa part de tirs à 3 points. */
export function opponentProfile(s: Season, oppIndex: number): string {
  const opp = s.clubs[oppIndex];
  const five = clubLineup(opp).players.slice(0, 5);
  const st = teamProfile(five).stats;
  const style = clubStyle(opp);
  const strong: Record<Style, string[]> = { tireurs: ['tir'], physique: ['rebond', 'physique'], rapide: ['passe'], defensif: ['defense'] };
  const rows: [string, string, number][] = [
    ['tir', 'Tir', st.tir],
    ['defense', 'Défense', st.defense],
    ['passe', 'Passe', st.passe],
    ['rebond', 'Rebond', st.rebond],
    ['physique', 'Physique', st.physique],
  ];
  let fga = 0;
  let tpa = 0;
  for (const l of Object.values(s.stats)) {
    if (l.club !== oppIndex) continue;
    fga += l.fga;
    tpa += l.tpa;
  }
  const three = fga > 50 ? `<p class="fr-hint">${Math.round((tpa / fga) * 100)} % de leurs tirs sont à 3 points cette saison.</p>` : '';
  return `<div class="opp-style"><h4>Profil des ${esc(opp.nick)}</h4><ul>${rows
    .map(([k, label, v]) => `<li class="${strong[style].includes(k) ? 'hi' : ''}"><span>${label}</span><i style="--v:${v}%"></i><b>${v}</b></li>`)
    .join('')}</ul>${three}</div>`;
}

// ---------- Écran Contrats ----------

function yearsSeg(p: Player, selected: number): string {
  return `<div class="tseg">${Array.from({ length: MAX_YEARS }, (_, i) => i + 1)
    .map((y) => `<button data-act="years" data-id="${p.id}" data-y="${y}" class="${y === selected ? 'on' : ''}">${y}</button>`)
    .join('')}</div>`;
}

function trendTag(p: Player): string {
  const t = trend(p);
  if (t > 0) return `<span class="trend up">Progresse · +${t} par saison</span>`;
  if (t < 0) return `<span class="trend down">Décline · ${t} par saison</span>`;
  return '<span class="trend flat">Stable</span>';
}

function contractRow(g: Game, p: Player, s: Season): string {
  const [first, last] = split(p.name);
  const pref = preferredYears(p);
  const decided = p.decision;
  const years = decided && decided > 0 ? decided : pref;
  const ask = g.renewalDemand(p, years);
  const delta = p.salary ? Math.round((ask / p.salary - 1) * 100) : 0;
  const l = s.stats[p.id];
  const line = l && l.gp ? `${fmt1(perGame(l, 'pts'))} pts · ${fmt1(perGame(l, 'reb'))} reb · ${fmt1(perGame(l, 'ast'))} pd` : 'pas de match cette saison';
  const t = trend(p);
  const bar = decided === 0 ? '#9aa6b2' : t > 0 ? 'var(--g1)' : t < 0 ? 'var(--danger)' : 'var(--g2)';
  const act =
    decided === 0
      ? '<span class="done gone">Libéré</span><button class="pill small" data-act="keep" data-id="' + p.id + '">Garder</button>'
      : decided
        ? `<span class="done">✓ Prolongé</span><button class="pill small" data-act="let-go" data-id="${p.id}">Libérer</button>`
        : `<button class="pill small" data-act="let-go" data-id="${p.id}">Libérer</button><button class="cta small" data-act="years" data-id="${p.id}" data-y="${years}">Prolonger</button>`;
  return `<div class="ct-row${decided === 0 ? ' gone' : ''}" style="--bar:${bar}">
      ${hex(overall(p))}<span class="ct-face">${avatar(p)}</span>
      <div class="ct-who"><b>${esc(first)} ${esc(last)}</b><small>${POSITION_NAMES[p.position]} · ${p.age} ans · ${line}</small>${trendTag(p)}</div>
      <div class="ct-col"><small>Salaire actuel</small><b>${perMin(g, p.salary)}</b><p>${pctText(p.salary)} des revenus</p></div>
      <div class="ct-col"><small>Demande</small><b>${perMin(g, ask)}<em class="${delta > 0 ? 'up' : delta < 0 ? 'dn' : ''}">${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)} %</em></b><p>Préfère ${plural(pref, 'saison')}</p></div>
      <div class="ct-yrs"><small>Durée</small>${yearsSeg(p, years)}</div>
      <div class="ct-act">${act}</div>
    </div>`;
}

export function renderContracts(g: Game, s: Season): string {
  const expiring = g.expiring();
  const others = g.state.roster.filter((p) => !expiring.includes(p)).sort((a, b) => overall(b) - overall(a));
  const next = g.nextPayroll();
  const cap = g.salaryCap();
  const over = next > cap + 1e-9;
  const nextTier = g.nextTier();
  const under = others
    .map((p) => `<span><b>${overall(p)}</b>${esc(split(p.name)[1])}<em>${p.contract ?? 1} s · ${perMin(g, p.salary)}</em></span>`)
    .join('');
  const pct = Math.min(100, (next / (cap / 0.8)) * 100);
  return `<div class="page-head"><div><small class="eyebrow">Fin de la saison ${s.number} · ${LEAGUES[nextTier]} la saison prochaine</small><h2 class="giant">Contrats</h2></div></div>
    <div class="ct-kpis">
      <div><small>Masse salariale saison ${s.number + 1}</small><b>${perMin(g, next)}</b><p>par minute · ${pctText(next)} des revenus</p></div>
      <div><small>Plafond</small><b>${perMin(g, cap)}</b><p>${Math.round(cap * 100)} % des revenus, dans toutes les ligues</p></div>
      <div><small>${over ? 'Taxe de luxe' : 'Marge'}</small><b class="${over ? 'bad' : 'ok'}">${over ? `−${perMin(g, 2 * (next - cap))}` : perMin(g, cap - next)}</b><p>${over ? 'et plus d’agent libre' : 'pour signer des agents libres'}</p></div>
      <div><small>Revenus de la ville</small><b>${formatNumber(g.rates().grossPerSec * 60)} $</b><p>par minute, avant salaires</p></div>
    </div>
    ${nextTier > g.state.tier ? `<p class="ct-promo">Montée en ${LEAGUES[nextTier]} : le niveau de la ligue monte, tes joueurs valent moins sur le marché et demandent moins. Profites-en pour faire de la place et signer des renforts.</p>` : ''}
    <div class="eyebrow-title">Fin de contrat · ${plural(expiring.length, 'joueur')} <small>Décide avant la nouvelle saison</small></div>
    <div class="ct-list">${expiring.map((p) => contractRow(g, p, s)).join('')}</div>
    <p class="ct-hint">Un jeune qui progresse préfère un contrat court, pour être augmenté vite ; le bloquer longtemps coûte un peu plus mais garde son prix quand il monte. Un vétéran veut un contrat long : risqué s’il décline. Sans décision, le joueur prolonge à sa demande. Un joueur libéré ici part sans indemnité.</p>
    ${others.length ? `<div class="eyebrow-title">Sous contrat · ${plural(others.length, 'joueur')}</div><div class="ct-under">${under}</div>` : ''}
    <div class="ct-foot"><div><small>Après tes choix</small><b>${perMin(g, next)} / ${perMin(g, cap)} par minute</b>
      <div class="cap-bar" style="--cap:80%"><div class="cap-fill"><i style="width:${pct.toFixed(1)}%"></i></div><span class="tax"></span><span class="lim"></span></div></div>
      ${g.draftOpen() ? '<button class="cta" data-act="to-draft">Valider et passer à la draft</button>' : '<button class="cta" data-act="to-team">Valider</button>'}</div>`;
}

// ---------- Ville : ce que les bâtiments apportent à l'équipe ----------

/** Séances, avantage du terrain et équipementier : une ligne sous la tactique. */
export function cityRow(g: Game): string {
  const sessions = g
    .sessions()
    .map(({ id, open }) => {
      const d = sessionDef(id);
      return open
        ? `<span class="ok">${esc(d.name)}</span>`
        : `<span class="off" title="Construis : ${esc(getBuilding(d.building!).name)}">${esc(d.name)} · ${esc(getBuilding(d.building!).name)}</span>`;
    })
    .join('');
  const extra = g.has('recovery') ? '<span class="ok">+1 séance</span>' : '';
  const edge = g.homeEdge();
  const arena = g.has('arena');
  const sponsor = g.sponsorOf();
  const brands = BRANDS.map((b) => {
    const owned = g.owned(b);
    return `<button class="${b === g.state.sponsor ? 'on' : ''} ${owned ? '' : 'no'}" data-act="sponsor" data-b="${b}" title="${owned ? esc(SPONSOR_PERK[b]) : 'Construis une de ses boutiques pour la choisir'}">${esc(getBuilding(b).name)}</button>`;
  }).join('');
  const sponsorText = sponsor
    ? `<b>${esc(getBuilding(sponsor).name)}</b> équipe tes joueurs : tes ${g.owned(sponsor) > 1 ? `${g.owned(sponsor)} boutiques` : 'boutique'} <b>+25 %</b> et <b>${esc(SPONSOR_PERK[sponsor])}</b>.${g.canChangeSponsor() ? '' : ' Prochain changement : saison suivante.'}`
    : 'Choisis une marque dont tu as une boutique : ses boutiques gagnent <b>+25 %</b> et ton équipe un avantage. Un changement par saison.';
  const night = g.state.matchNight ? `<b class="night-on">Soir de match jusqu'au prochain match (${Math.ceil(g.state.nextMatchIn)} s)</b>` : '';
  return `<div class="tac-row city-row">
      <div class="row-label"><span>Ville</span><small>Ce que tes bâtiments apportent à l'équipe</small></div>
      <div class="tac-box city-box">
        <div><h5>Séances</h5><div class="sess">${sessions}${extra}</div>
          <p>Chaque salle de ta ville débloque une séance, à choisir dans la fiche d'un joueur.${g.has('academy') ? ' <b>Centre de formation</b> : meilleurs jeunes, +1 de progression avant 24 ans.' : ''}</p></div>
        <div><h5>Avantage du terrain</h5>
          <div class="home-edge"><b class="big">+${edge}</b><small>${arena ? `<b>Arena</b> : +${ARENA_HOME_EDGE} à domicile` : `Sans Arena : +${BASE_HOME_EDGE}. Avec : +${ARENA_HOME_EDGE}`}${sponsor === 'sneakers' ? ', +1 Semelle d’Or' : ''}.</small></div>
          <p><b>Soir de match</b> : après une victoire à domicile, bars et boutiques ×${String(MATCH_NIGHT_BOOST).replace('.', ',')} jusqu'au match suivant (Semelle d'Or ×2). ${night}</p></div>
        <div><h5>Équipementier</h5><div class="tseg brand-seg">${brands}</div><p>${sponsorText}</p></div>
      </div>
    </div>`;
}

/** Choix de la séance dans la fiche d'un joueur, puis le bouton pour l'entraîner. */
export function sessionPicker(g: Game, p: Player, chosen: Session, cost: string): string {
  const left = g.trainingsLeft(p);
  if (left === 0) return `<button class="cta" disabled>Entraîné à fond cette saison</button>`;
  const pick = g.sessionOpen(chosen) ? chosen : 'generale';
  const buttons = g
    .sessions()
    .map(({ id, open }) => {
      const d = sessionDef(id);
      const where = d.building ? getBuilding(d.building).name : 'Toujours disponible';
      return `<button class="${id === pick ? 'on' : ''} ${open ? '' : 'lock'}" data-act="session" data-s="${id}" ${open ? '' : 'disabled'} title="${open ? '' : `Construis : ${esc(where)}`}"><b>${esc(d.name)}</b><small>${esc(d.text)}</small><em>${open ? esc(where) : `À construire : ${esc(where)}`}</em></button>`;
    })
    .join('');
  return `<div class="seances"><h6>Séance d'entraînement · ${left} / ${g.trainingsPerSeason()} restantes</h6>
      <div class="seance-grid">${buttons}</div>
      <button class="cta" data-act="train" data-id="${p.id}">Entraîner · ${esc(sessionDef(pick).name)} · ${cost}</button></div>`;
}
