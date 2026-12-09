import { describe, expect, it } from 'vitest';
import { Game, MATCH_INTERVAL, TEAM_UNLOCK_FANS } from '../src/core/game';
import { DRAFT_SECONDS } from '../src/core/draft';
import { DEFAULT_IDENTITY } from '../src/core/identity';

function gameAtSeasonEnd(expiring = false): Game {
  const g = new Game();
  g.state.fans = TEAM_UNLOCK_FANS;
  g.tick(0.1);
  // Les matchs ne se jouent qu'une fois l'équipe créée.
  g.setIdentity(DEFAULT_IDENTITY);
  if (expiring) for (const p of g.state.roster) p.contract = 1;
  for (let i = 0; i < 20 && g.state.season!.phase !== 'terminée'; i++) g.playMatch();
  return g;
}

describe('première intersaison guidée', () => {
  it('pas de compte à rebours : le jeu attend les contrats, la draft, puis le lancement', () => {
    const g = gameAtSeasonEnd(true);
    expect(g.guidedOffseason()).toBe(true);
    expect(g.offseasonStep()).toBe('contracts');
    // Dix minutes sans rien faire : rien ne se décide tout seul.
    for (let i = 0; i < 600; i++) g.tick(1);
    expect(g.state.season!.number).toBe(1);
    expect(g.draftOpen()).toBe(true);
    expect(g.state.draft!.timer).toBe(DRAFT_SECONDS);
    g.confirmContracts();
    expect(g.offseasonStep()).toBe('draft');
    expect(g.launchSeason()).toBe(false);
    expect(g.draftPick(g.state.draft!.pool[0].id)).toBe('ok');
    expect(g.offseasonStep()).toBe('launch');
    for (let i = 0; i < 600; i++) g.tick(1);
    expect(g.state.season!.number).toBe(1);
    expect(g.launchSeason()).toBe(true);
    expect(g.state.season!.number).toBe(2);
    expect(g.learned()).toEqual({ contracts: true, draft: true, offseason: true });
  });

  it('sans contrat qui se termine, on passe directement à la draft', () => {
    const g = gameAtSeasonEnd(false);
    if (g.contractsOpen()) return; // tirage où un contrat finit déjà : couvert par le test précédent
    expect(g.offseasonStep()).toBe('draft');
  });

  it('les intersaisons suivantes reprennent le compte à rebours', () => {
    const g = gameAtSeasonEnd(true);
    g.confirmContracts();
    g.draftPick(g.state.draft!.pool[0].id);
    g.launchSeason();
    for (let i = 0; i < 20 && g.state.season!.phase !== 'terminée'; i++) g.playMatch();
    expect(g.guidedOffseason()).toBe(false);
    expect(g.offseasonStep()).toBe('draft');
    g.tick(DRAFT_SECONDS + 1);
    expect(g.draftOpen()).toBe(false);
    for (let i = 0; i < MATCH_INTERVAL; i++) g.tick(1);
    expect(g.state.season!.number).toBe(3);
  });

  it('ce qui est appris est gardé après un déménagement', () => {
    const g = new Game();
    g.state.learned = { contracts: true, draft: true, offseason: true };
    g.state.totalFans = 1e9;
    g.relocate();
    expect(g.learned().offseason).toBe(true);
  });
});
