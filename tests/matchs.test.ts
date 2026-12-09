import { describe, expect, it } from 'vitest';
import { Game, TEAM_UNLOCK_FANS } from '../src/core/game';
import { EV, playGame, type Lineup } from '../src/core/match';
import { generatePlayer, POSITIONS } from '../src/core/players';
import { createSeason, ME, playNext, raceStatus, standings } from '../src/core/season';
import { deserialize, serialize } from '../src/save/save';
import { createRandom } from '../src/utils/random';

function team(rnd: () => number, first: number, level: number): Lineup {
  const players = [...POSITIONS.map((pos, i) => generatePlayer(rnd, first + i, level, pos)), generatePlayer(rnd, first + 5, level - 4)];
  return { players, rating: level + 5 };
}

describe('moteur de match', () => {
  it('est reproductible avec la même graine', () => {
    const a = playGame(createRandom(9), team(createRandom(1), 1, 50), team(createRandom(2), 20, 50), true);
    const b = playGame(createRandom(9), team(createRandom(1), 1, 50), team(createRandom(2), 20, 50), true);
    expect(a).toEqual(b);
  });

  it('le score est la somme des points des joueurs, des quart-temps et des actions', () => {
    const rnd = createRandom(4);
    for (let i = 0; i < 30; i++) {
      const sim = playGame(rnd, team(rnd, 1, 55), team(rnd, 20, 55), true);
      for (const side of [0, 1] as const) {
        const pts = sim.box[side].reduce((s, l) => s + l.pts, 0);
        expect(pts).toBe(sim.score[side]);
        expect(sim.periods[side].reduce((s, v) => s + v, 0)).toBe(sim.score[side]);
        for (const l of sim.box[side]) {
          expect(l.pts).toBe(2 * (l.fgm - l.tpm) + 3 * l.tpm + l.ftm);
          expect(l.fgm).toBeLessThanOrEqual(l.fga);
          expect(l.tpm).toBeLessThanOrEqual(l.tpa);
        }
      }
      expect(sim.score[0]).not.toBe(sim.score[1]);
      const last = sim.log![sim.log!.length - 1];
      expect([last[9], last[10]]).toEqual(sim.score);
    }
  });

  it('donne des scores et des statistiques plausibles', () => {
    const rnd = createRandom(8);
    let pts = 0;
    let fga = 0;
    let threes = 0;
    for (let i = 0; i < 100; i++) {
      const sim = playGame(rnd, team(rnd, 1, 60), team(rnd, 20, 60), true);
      pts += sim.score[0] + sim.score[1];
      fga += sim.box[0].reduce((s, l) => s + l.fga, 0);
      threes += sim.log!.filter((e) => e[3] === EV.three).length;
    }
    expect(pts / 200).toBeGreaterThan(90);
    expect(pts / 200).toBeLessThan(120);
    expect(fga / 100).toBeGreaterThan(70);
    expect(threes / 200).toBeGreaterThan(20);
  });

  it('les tirs sont placés sur le demi-terrain', () => {
    const sim = playGame(createRandom(3), team(createRandom(5), 1, 50), team(createRandom(6), 20, 50), true);
    for (const e of sim.log!) {
      if (e[3] !== EV.two && e[3] !== EV.three) continue;
      expect(e[5]).toBeGreaterThanOrEqual(0);
      expect(e[5]).toBeLessThanOrEqual(100);
      expect(e[6]).toBeGreaterThanOrEqual(0);
      expect(e[6]).toBeLessThanOrEqual(94);
      const dist = Math.hypot(e[5] / 2 - 25, e[6] / 2 - 5.25);
      if (e[3] === EV.three) expect(dist).toBeGreaterThan(21.5);
      else expect(dist).toBeLessThan(23.5);
    }
  });
});

describe('saison complète', () => {
  it('statistiques de toute la ligue, trophées, tableau des playoffs et champion', () => {
    const rnd = createRandom(21);
    const s = createSeason(rnd, 1, 1, 60);
    expect(s.clubs.slice(1).every((c) => c.roster.length === 8 && c.abbr.length === 3)).toBe(true);
    const me = team(rnd, 1, 50);
    let mine = 0;
    for (let i = 0; i < 20 && s.phase !== 'terminée'; i++) if (playNext(s, rnd, me) !== null) mine++;
    expect(s.phase).toBe('terminée');
    expect(s.games.filter((g) => g.stage === 'saison')).toHaveLength(56);
    expect(mine).toBe(s.details.length);
    expect(s.details.length).toBeGreaterThanOrEqual(14);
    // Le classement compte les points marqués de chaque club.
    for (const c of s.clubs) expect(c.wins + c.losses).toBe(14);
    expect(s.awards!.map((a) => a.kind)).toContain('mvp');
    expect(s.bracket!.seeds).toEqual(standings(s).slice(0, 4));
    expect(s.bracket!.semis).toHaveLength(2);
    expect(s.bracket!.final).not.toBeNull();
    expect(s.champion).not.toBeNull();
    // Seuls les derniers matchs gardent l'action par action.
    expect(s.details.filter((d) => d.log).length).toBeLessThanOrEqual(8);
    expect(raceStatus(s, s.bracket!.seeds[0])).toBe('qualifié');
  });
});

describe('palmarès dans le jeu', () => {
  it('une saison terminée laisse un résumé, des records et une carte après chaque match', () => {
    const g = new Game();
    g.state.fans = TEAM_UNLOCK_FANS;
    g.tick(0.1);
    g.events.length = 0;
    g.playMatch();
    const ev = g.events.find((e) => e.kind === 'match');
    expect(ev && ev.kind === 'match' && ev.report.potm.pts).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 20 && g.state.season!.phase !== 'terminée'; i++) g.playMatch();
    g.draftPick(g.state.draft!.pool[0].id);
    g.playMatch();
    expect(g.state.history).toHaveLength(1);
    expect(g.state.history[0].awards.length).toBeGreaterThan(0);
    expect(g.state.records.pts!.value).toBeGreaterThan(0);
    expect(g.state.season!.number).toBe(2);
    // La sauvegarde garde tout.
    const back = deserialize(serialize(g.state));
    expect(back.history).toEqual(g.state.history);
  });

  it('une saison d’une ancienne sauvegarde est recommencée au nouveau format', () => {
    const old = JSON.stringify({
      version: 3,
      savedAt: 0,
      state: { dollars: 10, roster: [generatePlayer(createRandom(1), 1, 40, 'MEN')], season: { number: 3, tier: 1, clubs: [], rounds: [], round: 5, phase: 'saison', results: [] } },
    });
    const g = new Game(deserialize(old));
    expect(g.state.season!.number).toBe(3);
    expect(g.state.season!.games).toEqual([]);
    expect(g.state.season!.clubs).toHaveLength(8);
    expect(g.state.history).toEqual([]);
    expect(ME).toBe(0);
  });
});
