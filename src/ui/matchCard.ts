import type { MatchReport } from '../core/game';
import { currentIdentity } from '../core/identity';
import { TEAM_ABBR } from '../core/season';
import { formatNumber } from '../utils/format';
import { avatar } from './avatar';
import { badge, esc } from './league';

/**
 * Carte d'après-match, discrète, en bas à gauche : score, joueur du match
 * et un bouton pour ouvrir l'écran complet du match. Elle s'efface seule.
 */
export class MatchCard {
  private readonly el: HTMLElement;
  private timer = 0;
  private detail = -1;

  constructor(root: HTMLElement, onOpen: (detail: number) => void) {
    root.insertAdjacentHTML('beforeend', '<aside class="match-card" hidden aria-live="polite"></aside>');
    this.el = root.querySelector('.match-card')!;
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.dataset.open) onOpen(this.detail);
      this.hide();
    });
    // Survolée : elle reste affichée.
    this.el.addEventListener('pointerenter', () => clearTimeout(this.timer));
    this.el.addEventListener('pointerleave', () => this.arm(4000));
  }

  private arm(ms: number): void {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), ms);
  }

  hide(): void {
    this.el.classList.remove('show');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => (this.el.hidden = true), 250);
  }

  show(r: MatchReport, fans: number): void {
    this.detail = r.detail;
    const [us, them] = r.home ? [r.game.hs, r.game.as] : [r.game.as, r.game.hs];
    const star = r.won ? r.potm : r.best;
    const stage = r.game.stage === 'saison' ? `Journée ${r.game.round + 1}` : r.game.stage === 'finale' ? 'Finale' : 'Demi-finale';
    this.el.innerHTML = `
      <div class="mcd-head"><span class="mcd-res ${r.won ? 'win' : 'loss'}">${r.won ? 'Victoire' : 'Défaite'}</span><small>${stage} · ${r.home ? 'à domicile' : 'à l’extérieur'}${r.game.ot ? ' · prol.' : ''}</small><button class="mcd-x" aria-label="Fermer">×</button></div>
      <div class="mcd-score">${badge({ abbr: TEAM_ABBR, color: '' }, true, 30)}<b class="${r.won ? 'w' : ''}">${us}</b><span>–</span><b class="${r.won ? '' : 'w'}">${them}</b>${badge(r.opp, false, 30)}<small>${esc(r.opp.nick)}</small></div>
      <div class="mcd-potm"><span class="mcd-face">${avatar({ id: star.id, name: star.name }, true)}</span><div><small>${r.won ? 'Joueur du match' : `Meilleur des ${esc(currentIdentity().nick)}`}</small><b>${esc(star.name)}</b><span>${star.pts} pts · ${star.reb} reb · ${star.ast} pd</span></div></div>
      <div class="mcd-foot"><span>+${formatNumber(fans)} fans</span><button class="cta small" data-open="1">Voir le match</button></div>`;
    this.el.hidden = false;
    requestAnimationFrame(() => this.el.classList.add('show'));
    this.arm(9000);
  }
}
