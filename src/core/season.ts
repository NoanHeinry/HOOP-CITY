import names from '../data/names.json';
import { DEFAULT_IDENTITY, isLight, teamName, type TeamIdentity } from './identity';
import { generatePlayer, overall, POSITIONS, STAT_KEYS, starters, teamRating, TIER_LEVEL, type Player, type StatKey } from './players';
import { emptyLine, playGame, playerOfGame, type BoxLine, type Ev, type GameSim, type Lineup } from './match';
import { DEFAULT_TACTIC, STYLE_STATS, STYLE_TACTIC, STYLES, styleOfRoster, tacticEdge, type Style, type TacticEdge } from './tactics';

export const LEAGUES = ['Ligue de quartier', 'Ligue régionale', 'Nationale B', 'Nationale A', 'Ligue Urbaine de Basket'];
export const TEAM_NAME = names.teamName;
export const TEAM_ABBR = 'HC';
export const TEAM_COLOR = '#12b886';

/** Fiche « club » de ta franchise d'après son identité (nom, sigle, couleur des graphiques). */
export function myClubInfo(id: TeamIdentity): Pick<Club, 'name' | 'nick' | 'abbr' | 'color'> {
  // Une couleur trop claire ne se verrait pas sur les graphiques : on prend alors la secondaire.
  const color = isLight(id.primary) ? (isLight(id.secondary) ? TEAM_COLOR : id.secondary) : id.primary;
  return { name: teamName(id), nick: id.nick, abbr: id.abbr, color };
}
/** Index 0 = l'équipe du joueur. */
export const ME = 0;
/** Matchs joués pour figurer dans les classements individuels et les trophées. */
export const MIN_GAMES = 5;
/** Combien de tes derniers matchs gardent le détail action par action. */
const KEEP_LOGS = 8;

export type Stage = 'saison' | 'demi-finale' | 'finale';

export interface Club {
  name: string;
  /** Surnom seul (« Requins ») et sigle (« VAL »). */
  nick: string;
  abbr: string;
  color: string;
  rating: number;
  wins: number;
  losses: number;
  /** Points marqués et encaissés en saison régulière. */
  pf: number;
  pa: number;
  /** Résultats dans l'ordre, « V » ou « D ». */
  form: string;
  /** Effectif des adversaires (vide pour ton équipe : c'est celui de la franchise). */
  roster: Player[];
  /** Style de jeu (adversaires) ; déduit de l'effectif pour les saisons d'avant les tactiques. */
  style?: Style;
}

/** Un match de la ligue, résumé. */
export interface GameRecord {
  /** Journée (0 à 13), puis 14 = demi-finales, 15 = finale. */
  round: number;
  stage: Stage;
  home: number;
  away: number;
  hs: number;
  as: number;
  /** Nombre de prolongations. */
  ot: number;
  /** Joueur du match. */
  top: { id: number; name: string; club: number; pts: number; reb: number; ast: number };
}

/** Tout le détail d'un de tes matchs. */
export interface MatchDetail {
  /** Index dans `games`. */
  game: number;
  periods: [number[], number[]];
  box: [BoxLine[], BoxLine[]];
  /** Action par action ; effacé pour les plus anciens matchs (sauvegarde légère). */
  log: Ev[] | null;
}

/** Statistiques cumulées d'un joueur sur la saison régulière. */
export interface SeasonLine extends BoxLine {
  club: number;
  gp: number;
  age: number;
}

export type NightKind = 'pts' | 'reb' | 'ast' | 'tpm';
/** Meilleures performances de la dernière journée. */
export interface NightStat {
  kind: NightKind;
  id: number;
  name: string;
  club: number;
  value: number;
  game: number;
}

export type AwardKind = 'mvp' | 'scorer' | 'defense' | 'rookie';
export const AWARD_NAMES: Record<AwardKind, { title: string; sub: string; short: string }> = {
  mvp: { title: 'MVP', sub: 'Meilleur joueur de la saison', short: 'MVP' },
  scorer: { title: 'Meilleur marqueur', sub: 'Plus de points par match', short: 'PTS' },
  defense: { title: 'Défenseur de l’année', sub: 'Interceptions, contres et rebonds', short: 'DEF' },
  rookie: { title: 'Révélation', sub: 'Meilleur joueur de 22 ans ou moins', short: 'REV' },
};
export interface AwardEntry {
  id: number;
  name: string;
  club: number;
  /** Note du classement, ramenée sur 100 pour le premier. */
  score: number;
  line: string;
}
export interface Award {
  kind: AwardKind;
  entries: AwardEntry[];
}

export interface Bracket {
  /** Les 4 qualifiés, du 1er au 4e. */
  seeds: number[];
  /** Index des matchs dans `games` (1er contre 4e, 2e contre 3e). */
  semis: number[];
  final: number | null;
}

export interface Season {
  number: number;
  tier: number;
  clubs: Club[];
  /** Matchs aller-retour : rounds[i] = paires [domicile, extérieur]. */
  rounds: [number, number][][];
  round: number;
  phase: 'saison' | 'playoffs' | 'terminée';
  champion: number | null;
  bracket: Bracket | null;
  games: GameRecord[];
  details: MatchDetail[];
  stats: Record<number, SeasonLine>;
  night: NightStat[];
  awards: Award[] | null;
}

/** Calendrier « en cercle » : chaque équipe rencontre toutes les autres, à l'aller puis au retour. */
function roundRobin(n: number): [number, number][][] {
  const ids = Array.from({ length: n }, (_, i) => i);
  const rounds: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) pairs.push(r % 2 === 0 ? [ids[i], ids[n - 1 - i]] : [ids[n - 1 - i], ids[i]]);
    rounds.push(pairs);
    ids.splice(1, 0, ids.pop()!);
  }
  return [...rounds, ...rounds.map((pairs) => pairs.map(([a, b]) => [b, a] as [number, number]))];
}

const OVR_WEIGHT: Record<StatKey, number> = { tir: 0.3, defense: 0.2, passe: 0.15, rebond: 0.15, physique: 0.2 };

/** Renforce les qualités du style et retire un peu ailleurs : la note du joueur ne bouge presque pas. */
function applyStyle(p: Player, style: Style): void {
  const add = STYLE_STATS[style];
  let gain = 0;
  let rest = 0;
  for (const k of STAT_KEYS) {
    if (add[k]) gain += add[k]! * OVR_WEIGHT[k];
    else rest += OVR_WEIGHT[k];
  }
  const cut = Math.round(gain / rest);
  for (const k of STAT_KEYS) p.stats[k] = Math.max(1, Math.min(99, p.stats[k] + (add[k] ?? -cut)));
}

/** Effectif adverse : un joueur par poste et trois remplaçants, autour du niveau visé, marqués par le style du club. */
function opponentRoster(rnd: () => number, club: number, level: number, style: Style): Player[] {
  const roster: Player[] = [];
  for (let i = 0; i < 8; i++) {
    // Ids négatifs : jamais confondus avec ceux de ta franchise.
    const id = -(club * 10 + i + 1);
    const p = generatePlayer(rnd, id, i < 5 ? level : level - 4, i < 5 ? POSITIONS[i] : undefined);
    applyStyle(p, style);
    roster.push(p);
  }
  return roster;
}

/**
 * Ton identité a changé en cours de saison : un club adverse de ta ville (ou avec ton surnom)
 * prend une autre ville ou un autre surnom libre, pour qu'il n'y ait jamais deux clubs pareils.
 */
export function makeRoomFor(s: Season, me: TeamIdentity): void {
  const cityOf = (c: Club) => names.cities.findIndex((x) => c.name.endsWith(` de ${x}`) || c.name.endsWith(`d’${x}`));
  const usedCities = new Set(s.clubs.slice(1).map(cityOf));
  const usedNicks = new Set(s.clubs.slice(1).map((c) => c.nick));
  for (const c of s.clubs.slice(1)) {
    let ci = cityOf(c);
    let nick = c.nick;
    if (ci >= 0 && names.cities[ci] === me.city) {
      const free = names.cities.findIndex((x, i) => !usedCities.has(i) && x !== me.city);
      if (free >= 0) {
        usedCities.add(free);
        ci = free;
        c.abbr = names.cityAbbr[free];
      }
    }
    if (nick === me.nick) {
      const free = names.nicknames.find((x) => !usedNicks.has(x) && x !== me.nick);
      if (free) {
        usedNicks.add(free);
        nick = free;
      }
    }
    if (ci >= 0) {
      c.nick = nick;
      c.name = `${nick} de ${names.cities[ci]}`;
    }
  }
}

export function createSeason(rnd: () => number, number: number, tier: number, myRating: number, me: TeamIdentity = DEFAULT_IDENTITY): Season {
  const cities = new Set<number>();
  const nicks = new Set<number>();
  const clubs: Club[] = [{ ...myClubInfo(me), rating: myRating, wins: 0, losses: 0, pf: 0, pa: 0, form: '', roster: [] }];
  // Chaque style est présent au moins une fois dans la ligue.
  const styles = [...STYLES, ...STYLES];
  for (let i = styles.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [styles[i], styles[j]] = [styles[j], styles[i]];
  }
  while (clubs.length < 8) {
    const c = Math.floor(rnd() * names.cities.length);
    const n = Math.floor(rnd() * names.nicknames.length);
    // Pas de club adverse dans ta ville ni avec ton surnom.
    if (cities.has(c) || nicks.has(n) || names.cities[c] === me.city || names.nicknames[n] === me.nick) continue;
    cities.add(c);
    nicks.add(n);
    // La ligue de quartier reste accueillante ; au-dessus, les clubs sont un peu plus forts (la tactique compte).
    const target = TIER_LEVEL[tier] + (rnd() - (tier === 0 ? 0.4 : 0.3)) * 14;
    const style = styles[clubs.length - 1];
    const roster = opponentRoster(rnd, clubs.length, Math.round(target - 4), style);
    clubs.push({
      name: `${names.nicknames[n]} de ${names.cities[c]}`,
      nick: names.nicknames[n],
      abbr: names.cityAbbr[c],
      color: names.colors[n],
      rating: teamRating(roster),
      wins: 0,
      losses: 0,
      pf: 0,
      pa: 0,
      form: '',
      roster,
      style,
    });
  }
  return { number, tier, clubs, rounds: roundRobin(8), round: 0, phase: 'saison', champion: null, bracket: null, games: [], details: [], stats: {}, night: [], awards: null };
}

/** Probabilité de victoire : 10 points d'écart ≈ 80 % de chances, +3 à domicile. */
export function winChance(rating: number, opponent: number, home: boolean): number {
  return 1 / (1 + Math.pow(10, (opponent - rating - (home ? 3 : -3)) / 16));
}

const diff = (c: Club) => c.pf - c.pa;

export function standings(s: Season): number[] {
  return s.clubs.map((_, i) => i).sort((a, b) => s.clubs[b].wins - s.clubs[a].wins || diff(s.clubs[b]) - diff(s.clubs[a]) || s.clubs[b].rating - s.clubs[a].rating);
}

export function myRank(s: Season): number {
  return standings(s).indexOf(ME) + 1;
}

/** Style de jeu d'un club adverse. */
export function clubStyle(c: Club): Style {
  return c.style ?? styleOfRoster(starters(c.roster));
}

/** Composition d'un club adverse : ses 5 meilleurs titulaires, puis le banc, et la tactique de son style. */
export function clubLineup(c: Club): Lineup {
  const five = starters(c.roster);
  const bench = c.roster.filter((p) => !five.includes(p)).sort((a, b) => overall(b) - overall(a));
  return { players: [...five, ...bench], rating: c.rating, tactic: STYLE_TACTIC[clubStyle(c)] };
}

/** Effet de ta tactique contre un club (style adverse et accord avec ton effectif). */
export function matchupEdge(me: Lineup, opp: Club): TacticEdge {
  const e = tacticEdge(me.players.slice(0, 5), me.players.slice(5), me.tactic ?? DEFAULT_TACTIC, clubStyle(opp));
  // Salle vidéo : le staff a décortiqué l'adversaire, un bon plan de jeu rapporte un point de plus.
  return me.tacticBonus && e.total > 0 ? { ...e, total: e.total + me.tacticBonus } : e;
}

/** Prochain match de l'équipe du joueur : adversaire, domicile ou non, et tour. */
export function nextFixture(s: Season): { opp: number; home: boolean; stage: Stage } | null {
  if (s.phase === 'saison') {
    const pair = s.rounds[s.round]?.find(([h, a]) => h === ME || a === ME);
    return pair ? { opp: pair[0] === ME ? pair[1] : pair[0], home: pair[0] === ME, stage: 'saison' } : null;
  }
  const b = s.bracket;
  if (s.phase !== 'playoffs' || !b) return null;
  if (b.semis.length === 0) {
    const i = b.seeds.indexOf(ME);
    if (i < 0) return null;
    const opp = b.seeds[3 - i];
    return { opp, home: i < 2, stage: 'demi-finale' };
  }
  const [f1, f2] = b.semis.map((i) => winner(s.games[i]));
  if (f1 !== ME && f2 !== ME) return null;
  const opp = f1 === ME ? f2 : f1;
  return { opp, home: b.seeds.indexOf(ME) < b.seeds.indexOf(opp), stage: 'finale' };
}

function addLine(s: Season, club: number, l: BoxLine, age: number): void {
  const t = (s.stats[l.id] ??= { ...emptyLine({ id: l.id, name: l.name, position: l.pos }), club, gp: 0, age });
  t.club = club;
  t.name = l.name;
  if (l.min > 0) t.gp++;
  for (const k of ['min', 'pts', 'reb', 'oreb', 'ast', 'stl', 'blk', 'tov', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'pf'] as const) t[k] += l[k];
}

/** Joue un match, met à jour le classement et les statistiques, et garde le détail si c'est le tien. */
function playOne(s: Season, rnd: () => number, h: number, a: number, stage: Stage, me: Lineup, ages: Map<number, number>): { index: number; sim: GameSim } {
  const mine = h === ME || a === ME;
  // Ta note du match : celle de l'effectif, plus ou moins l'effet de ta tactique contre ce club.
  // Plus l'avantage du terrain de ta ville quand tu reçois (Arena, équipementier).
  const mineRated = mine ? { ...me, rating: me.rating + matchupEdge(me, s.clubs[h === ME ? a : h]).total + (h === ME ? (me.homeBonus ?? 0) : 0) } : me;
  const lineup = (i: number) => (i === ME ? mineRated : clubLineup(s.clubs[i]));
  const sim = playGame(rnd, lineup(h), lineup(a), mine);
  const [hs, as] = sim.score;
  if (stage === 'saison') {
    const H = s.clubs[h];
    const A = s.clubs[a];
    H.pf += hs;
    H.pa += as;
    A.pf += as;
    A.pa += hs;
    (hs > as ? H : A).wins++;
    (hs > as ? A : H).losses++;
    H.form += hs > as ? 'V' : 'D';
    A.form += hs > as ? 'D' : 'V';
    for (const l of sim.box[0]) addLine(s, h, l, ages.get(l.id) ?? 25);
    for (const l of sim.box[1]) addLine(s, a, l, ages.get(l.id) ?? 25);
  }
  const potm = playerOfGame(sim);
  const index = s.games.length;
  s.games.push({
    round: stage === 'saison' ? s.round : stage === 'demi-finale' ? s.rounds.length : s.rounds.length + 1,
    stage,
    home: h,
    away: a,
    hs,
    as,
    ot: sim.periods[0].length - 4,
    top: { id: potm.line.id, name: potm.line.name, club: potm.side === 0 ? h : a, pts: potm.line.pts, reb: potm.line.reb, ast: potm.line.ast },
  });
  if (mine) {
    s.details.push({ game: index, periods: sim.periods, box: sim.box, log: sim.log });
    for (let i = 0; i < s.details.length - KEEP_LOGS; i++) s.details[i].log = null;
  }
  return { index, sim };
}

/** Meilleures performances d'un lot de matchs (la journée qui vient de se jouer). */
function nightStats(s: Season, played: { index: number; sim: GameSim }[]): NightStat[] {
  const out: NightStat[] = [];
  for (const kind of ['pts', 'reb', 'ast', 'tpm'] as NightKind[]) {
    let best: NightStat | null = null;
    for (const { index, sim } of played) {
      const g = s.games[index];
      for (const side of [0, 1] as const) {
        for (const l of sim.box[side]) {
          if (!best || l[kind] > best.value) best = { kind, id: l.id, name: l.name, club: side === 0 ? g.home : g.away, value: l[kind], game: index };
        }
      }
    }
    if (best) out.push(best);
  }
  return out;
}

function ageMap(s: Season, me: Lineup): Map<number, number> {
  const m = new Map<number, number>();
  for (const p of me.players) m.set(p.id, p.age);
  for (const c of s.clubs) for (const p of c.roster) m.set(p.id, p.age);
  return m;
}

/**
 * Joue la prochaine journée (ou le prochain tour de playoffs).
 * Renvoie l'index de ton match dans `details`, ou null si tu ne jouais pas.
 */
export function playNext(s: Season, rnd: () => number, me: Lineup): number | null {
  s.clubs[ME].rating = me.rating;
  const ages = ageMap(s, me);
  const before = s.details.length;
  if (s.phase === 'saison') {
    const played = s.rounds[s.round].map(([h, a]) => playOne(s, rnd, h, a, 'saison', me, ages));
    s.night = nightStats(s, played);
    s.round++;
    if (s.round >= s.rounds.length) startPlayoffs(s, rnd, me, ages);
  } else if (s.phase === 'playoffs' && s.bracket) {
    playBracket(s, rnd, me, ages);
  }
  return s.details.length > before ? s.details.length - 1 : null;
}

export const winner = (g: GameRecord) => (g.hs > g.as ? g.home : g.away);

/** Un tour de playoffs : les deux demi-finales, puis la finale. Sans toi, la suite se joue d'un coup. */
function playBracket(s: Season, rnd: () => number, me: Lineup, ages: Map<number, number>): void {
  const b = s.bracket!;
  if (b.semis.length === 0) {
    const [a, bb, c, d] = b.seeds;
    const played = [playOne(s, rnd, a, d, 'demi-finale', me, ages), playOne(s, rnd, bb, c, 'demi-finale', me, ages)];
    b.semis = played.map((x) => x.index);
    s.night = nightStats(s, played);
    // Toujours en course : la finale attendra le prochain match.
    if (b.semis.some((i) => winner(s.games[i]) === ME)) return;
  }
  const [f1, f2] = b.semis.map((i) => winner(s.games[i]));
  // Le mieux classé reçoit.
  const [h, a] = b.seeds.indexOf(f1) < b.seeds.indexOf(f2) ? [f1, f2] : [f2, f1];
  const fin = playOne(s, rnd, h, a, 'finale', me, ages);
  b.final = fin.index;
  if (h === ME || a === ME) s.night = nightStats(s, [fin]);
  s.champion = winner(s.games[fin.index]);
  s.phase = 'terminée';
}

function startPlayoffs(s: Season, rnd: () => number, me: Lineup, ages: Map<number, number>): void {
  s.awards = computeAwards(s);
  s.bracket = { seeds: standings(s).slice(0, 4), semis: [], final: null };
  s.phase = 'playoffs';
  // Pas qualifié : les playoffs se jouent sans toi, d'un coup.
  if (!s.bracket.seeds.includes(ME)) playBracket(s, rnd, me, ages);
}

// ---------- Moyennes et trophées ----------

export const perGame = (l: SeasonLine, k: keyof BoxLine) => (l.gp ? (l[k] as number) / l.gp : 0);
export const pct = (made: number, att: number) => (att ? Math.round((made / att) * 1000) / 10 : 0);
export const fmt1 = (v: number) => v.toFixed(1).replace('.', ',');

export function statLine(l: SeasonLine): string {
  return `${fmt1(perGame(l, 'pts'))} pts · ${fmt1(perGame(l, 'reb'))} reb · ${fmt1(perGame(l, 'ast'))} pd`;
}

/** Classement d'une statistique par match (joueurs avec assez de matchs). */
export function leaders(s: Season, value: (l: SeasonLine) => number, n = 5): SeasonLine[] {
  const minGp = Math.min(MIN_GAMES, Math.max(1, Math.floor(s.round / 2)));
  return Object.values(s.stats)
    .filter((l) => l.gp >= minGp)
    .sort((a, b) => value(b) - value(a))
    .slice(0, n);
}

export function computeAwards(s: Season): Award[] {
  const winPct = (club: number) => {
    const c = s.clubs[club];
    return c.wins + c.losses ? c.wins / (c.wins + c.losses) : 0;
  };
  const rate = (l: SeasonLine, k: keyof BoxLine) => perGame(l, k);
  const formulas: Record<AwardKind, { value: (l: SeasonLine) => number; filter?: (l: SeasonLine) => boolean; line: (l: SeasonLine) => string }> = {
    mvp: {
      value: (l) => (rate(l, 'pts') + 1.1 * rate(l, 'reb') + 1.4 * rate(l, 'ast') + 1.8 * (rate(l, 'stl') + rate(l, 'blk')) - rate(l, 'tov')) * (0.55 + winPct(l.club)),
      line: (l) => `${statLine(l)} · ${Math.round(winPct(l.club) * 100)} % de victoires`,
    },
    scorer: { value: (l) => rate(l, 'pts'), line: (l) => `${fmt1(rate(l, 'pts'))} pts · ${fmt1(pct(l.fgm, l.fga))} % aux tirs · ${l.tpm} à 3 pts` },
    defense: {
      value: (l) => 2 * (rate(l, 'stl') + rate(l, 'blk')) + 0.5 * rate(l, 'reb') - 0.3 * rate(l, 'pf'),
      line: (l) => `${fmt1(rate(l, 'stl'))} int · ${fmt1(rate(l, 'blk'))} ctr · ${fmt1(rate(l, 'reb'))} reb`,
    },
    rookie: { value: (l) => rate(l, 'pts') + rate(l, 'reb') + rate(l, 'ast'), filter: (l) => l.age <= 22, line: statLine },
  };
  return (Object.keys(formulas) as AwardKind[])
    .map((kind) => {
      const f = formulas[kind];
      const list = Object.values(s.stats)
        .filter((l) => l.gp >= MIN_GAMES && (!f.filter || f.filter(l)))
        .sort((a, b) => f.value(b) - f.value(a))
        .slice(0, 3);
      const top = list.length ? f.value(list[0]) : 1;
      return { kind, entries: list.map((l) => ({ id: l.id, name: l.name, club: l.club, score: Math.round((100 * f.value(l)) / (top || 1)), line: f.line(l) })) };
    })
    .filter((a) => a.entries.length > 0);
}

/** Club déjà qualifié pour le top 4, déjà éliminé, ou encore en course. */
export function raceStatus(s: Season, club: number): 'qualifié' | 'éliminé' | null {
  if (s.phase !== 'saison') return s.bracket?.seeds.includes(club) ? 'qualifié' : 'éliminé';
  const left = s.rounds.length - s.round;
  const order = standings(s);
  const w = s.clubs[club].wins;
  // Qualifié : moins de 4 équipes peuvent encore le rattraper.
  const chasers = order.filter((i) => i !== club && s.clubs[i].wins + left >= w).length;
  if (chasers < 4) return 'qualifié';
  // Éliminé : 4 équipes ont déjà plus de victoires qu'il ne peut en avoir.
  const ahead = order.filter((i) => i !== club && s.clubs[i].wins > w + left).length;
  if (ahead >= 4) return 'éliminé';
  return null;
}
