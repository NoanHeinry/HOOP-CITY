import { describe, expect, it } from 'vitest';
import { Game, MAX_ROSTER, TEAM_UNLOCK_FANS } from '../src/core/game';
import { createDraft, DRAFT_SECONDS, onTheClock, runAiPicks } from '../src/core/draft';
import { age, generatePlayer } from '../src/core/players';
import { createSeason, ME, playNext } from '../src/core/season';
import { createRandom } from '../src/utils/random';

function finishedSeason() {
  const rnd = createRandom(5);
  const s = createSeason(rnd, 1, 0, 45);
  const me = { players: (['MEN', 'ARR', 'AIL', 'AF', 'PIV'] as const).map((pos, i) => generatePlayer(rnd, i + 1, 38, pos)), rating: 45 };
  while (s.phase !== 'terminée') playNext(s, rnd, me);
  return { s, rnd };
}

function gameAtSeasonEnd(): Game {
  const g = new Game();
  g.state.fans = TEAM_UNLOCK_FANS;
  g.tick(0.1);
  for (let i = 0; i < 20 && g.state.season!.phase !== 'terminée'; i++) g.playMatch();
  return g;
}

describe('draft', () => {
  it('le moins bien classé choisit en premier, et les adversaires choisissent jusqu’à ton tour', () => {
    const { s, rnd } = finishedSeason();
    let id = 1000;
    const d = createDraft(s, rnd, () => id++);
    expect(d.pool).toHaveLength(12);
    expect(d.order).toHaveLength(8);
    expect(d.clubs[d.order[0]].rank).toBe(8);
    runAiPicks(d, rnd);
    expect(onTheClock(d)).toBe(ME);
    expect(d.picks).toHaveLength(d.order.indexOf(ME));
    for (const p of d.pool) {
      expect(p.age).toBeGreaterThanOrEqual(19);
      expect(p.age).toBeLessThanOrEqual(21);
      expect(p.grade).toBeDefined();
    }
  });

  it('s’ouvre en fin de saison, attend ton choix, puis la saison suivante commence', () => {
    const g = gameAtSeasonEnd();
    expect(g.draftOpen()).toBe(true);
    const before = g.state.roster.length;
    g.playMatch();
    expect(g.state.season!.number).toBe(1); // la saison suivante attend la draft
    const choice = g.state.draft!.pool[0];
    expect(g.draftPick(choice.id)).toBe('ok');
    expect(g.state.draft!.done).toBe(true);
    expect(g.state.draft!.picks).toHaveLength(8);
    expect(g.state.roster).toHaveLength(before + 1);
    expect(g.state.roster.at(-1)!.drafted?.season).toBe(1);
    g.playMatch();
    expect(g.state.season!.number).toBe(2);
    expect(g.state.history[0].pick?.name).toBe(choice.name);
  });

  it('choisit tout seul quand le temps est écoulé, ou passe si l’effectif est complet', () => {
    const g = gameAtSeasonEnd();
    g.tick(DRAFT_SECONDS + 1);
    expect(g.state.draft!.done).toBe(true);
    expect(g.state.draft!.picks.find((p) => p.club === ME)!.player).not.toBeNull();

    const full = gameAtSeasonEnd();
    while (full.state.roster.length < MAX_ROSTER) full.state.roster.push(generatePlayer(createRandom(full.state.roster.length), 500 + full.state.roster.length, 30));
    expect(full.draftPick(full.state.draft!.pool[0].id)).toBe('full');
    full.tick(DRAFT_SECONDS + 1);
    expect(full.state.draft!.picks.find((p) => p.club === ME)!.player).toBeNull();
  });

  it('un jeune à fort potentiel progresse plus vite', () => {
    const rnd = createRandom(2);
    const a = generatePlayer(createRandom(1), 1, 40);
    const b = structuredClone(a);
    a.age = b.age = 20;
    b.growth = 5;
    for (let i = 0; i < 4; i++) {
      age(a, rnd);
      age(b, rnd);
    }
    const sum = (p: typeof a) => Object.values(p.stats).reduce((x, y) => x + y, 0);
    expect(sum(b)).toBeGreaterThan(sum(a));
  });
});
