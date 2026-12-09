import type { Player } from '../core/players';

/*
 * Portrait provisoire des joueurs : silhouette neutre (buste), en attendant le style définitif.
 * `team` : tenue sombre des Hoopers, sinon tenue claire d'agent libre.
 */
export function avatar(_p: Pick<Player, 'id' | 'gender'>, team = true): string {
  const body = team ? '#141a21' : '#e3e8ec';
  const head = team ? '#2a333d' : '#c9d1d8';
  return `<svg class="portrait" viewBox="0 0 120 160" aria-hidden="true"><circle cx="60" cy="52" r="26" fill="${head}"/><path d="M14 160c0-40 20-66 46-66s46 26 46 66z" fill="${body}"/></svg>`;
}
