import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { DEFAULT_IDENTITY, sanitizeIdentity, teamName, type TeamIdentity } from '../src/core/identity';
import { createSeason, ME } from '../src/core/season';
import { createRandom } from '../src/utils/random';
import { deserialize, serialize } from '../src/save/save';
import { CITIES } from '../src/data/cities';
import names from '../src/data/names.json';

const mine: TeamIdentity = { ...DEFAULT_IDENTITY, city: 'Port-Lune', nick: 'Requins', abbr: 'PLU', primary: '#14213d', secondary: '#f2b705' };

describe('identité de la franchise', () => {
  it('le nom complet élide devant une voyelle', () => {
    expect(teamName({ nick: 'Loups', city: 'Ombreval' })).toBe('Loups d’Ombreval');
    expect(teamName({ nick: 'Hoopers', city: 'Hoop City' })).toBe('Hoopers de Hoop City');
    expect(teamName({ nick: 'Requins', city: 'Port-Lune' })).toBe('Requins de Port-Lune');
  });

  it('une identité abîmée est corrigée', () => {
    const id = sanitizeIdentity({ city: 'Paris', nick: '<b>', abbr: 'x', primary: 'red', shape: 'triangle', showAbbr: 'oui' })!;
    expect(id.city).toBe(DEFAULT_IDENTITY.city);
    expect(id.nick).toBe('b');
    expect(id.abbr).toBe(DEFAULT_IDENTITY.abbr);
    expect(id.primary).toBe(DEFAULT_IDENTITY.primary);
    expect(id.shape).toBe(DEFAULT_IDENTITY.shape);
    expect(id.showAbbr).toBe(true);
    expect(sanitizeIdentity(null)).toBeNull();
  });

  it('toutes les villes de la ligue sont sur la carte', () => {
    for (const c of names.cities) expect(CITIES.some((x) => x.name === c)).toBe(true);
  });

  it('aucun club adverse dans ta ville ni avec ton surnom', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = createSeason(createRandom(seed), 1, 0, 45, mine);
      expect(s.clubs[ME].name).toBe('Requins de Port-Lune');
      for (const c of s.clubs.slice(1)) {
        expect(c.name.endsWith('Port-Lune')).toBe(false);
        expect(c.nick).not.toBe('Requins');
      }
    }
  });

  it('changer d’identité en cours de saison renomme ton club et libère ta ville', () => {
    const g = new Game();
    g.state.fans = 200;
    g.tick(0.1);
    expect(g.teamFounded()).toBe(true);
    const rival = { ...g.state.season!.clubs[1] };
    const city = names.cities.find((c) => rival.name.endsWith(c))!;
    g.setIdentity({ ...mine, city, nick: rival.nick });
    const s = g.state.season!;
    expect(s.clubs[ME].nick).toBe(rival.nick);
    expect(s.clubs[1].nick).not.toBe(rival.nick);
    const names2 = s.clubs.map((c) => c.name);
    expect(new Set(names2).size).toBe(names2.length);
    for (const c of s.clubs.slice(1)) expect(c.name.endsWith(city)).toBe(false);
  });

  it('l’identité est sauvegardée et gardée au déménagement', () => {
    const g = new Game();
    g.setIdentity(mine);
    const back = deserialize(serialize(g.state));
    expect(back.identity).toEqual(sanitizeIdentity(mine));
    g.state.totalFans = 1e9;
    g.relocate();
    expect(g.state.identity?.nick).toBe('Requins');
  });
});
