import { ACHIEVEMENTS } from '../core/achievements';
import type { Game } from '../core/game';
import { LEAGUES } from '../core/season';
import { FEEDBACK_URL, VERSION } from '../config';

/** Durée lisible : « 2 h 05 » ou « 14 min ». */
export function playTimeText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

/** Résumé de la partie joint à l'avis : aide à comprendre où le joueur en était. */
export function progressSummary(g: Game): string {
  const st = g.state;
  const maxLevel = st.placements.reduce((m, p) => Math.max(m, p.level ?? 1), 1);
  const browser = /Firefox\//.test(navigator.userAgent) ? 'Firefox' : /Edg\//.test(navigator.userAgent) ? 'Edge' : /Chrome\//.test(navigator.userAgent) ? 'Chrome' : /Safari\//.test(navigator.userAgent) ? 'Safari' : 'autre navigateur';
  return [
    `Hoop City ${VERSION} · ${browser} · écran ${window.innerWidth}×${window.innerHeight}`,
    `Temps de jeu : ${playTimeText(st.playTime ?? 0)} · ${st.relocations} déménagement(s)`,
    `${g.teamFounded() ? `${LEAGUES[st.tier]}, note ${g.rating()}, ${st.stats.titles} titre(s)` : 'Équipe pas encore fondée'}`,
    `${st.placements.length} bâtiments (niveau max ${maxLevel}) · ${st.districts.length}/3 quartiers · ${st.achievements.length}/${ACHIEVEMENTS.length} succès`,
  ].join('\n');
}

/**
 * Fenêtre « Donner mon avis » : une note, ce qui plaît, ce qui coince.
 * Sans serveur : le texte est copié pour être collé sur la page du jeu (ou ouvert sur FEEDBACK_URL si elle est réglée).
 */
export class FeedbackDialog {
  private readonly dlg: HTMLDialogElement;
  private rating = 0;
  private game: Game;
  private readonly toast: (text: string, kind: 'good' | 'bad') => void;

  constructor(root: HTMLElement, game: Game, toast: (text: string, kind: 'good' | 'bad') => void) {
    this.game = game;
    this.toast = toast;
    this.dlg = document.createElement('dialog');
    this.dlg.className = 'hud-dialog feedback';
    this.dlg.innerHTML = `<form method="dialog">
      <h3>Donner mon avis</h3>
      <p>Merci de tester l'alpha ! Trois lignes suffisent.</p>
      <div class="stars" role="radiogroup" aria-label="Note">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} sur 5">★</button>`).join('')}</div>
      <label>Ce qui t'a plu<textarea rows="2" name="good" spellcheck="true"></textarea></label>
      <label>Ce qui coince (bug, ennui, pas compris…)<textarea rows="3" name="bad" spellcheck="true"></textarea></label>
      <label class="check"><input type="checkbox" name="progress" checked> Joindre ma progression (ligue, bâtiments, temps de jeu, navigateur)</label>
      <small class="fb-hint">${FEEDBACK_URL ? 'Le texte est copié puis la page d’avis s’ouvre : colle-le dans le commentaire.' : 'Le texte est copié : colle-le en commentaire sur la page du jeu ou envoie-le à l’auteur.'}</small>
      <div class="dialog-actions"><button type="button" class="cta" data-fb="send">${FEEDBACK_URL ? 'Copier et ouvrir la page' : 'Copier mon avis'}</button><button type="button" class="pill" data-fb="close">Fermer</button></div>
    </form>`;
    root.appendChild(this.dlg);
    this.dlg.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b) return;
      if (b.dataset.star) this.setRating(Number(b.dataset.star));
      if (b.dataset.fb === 'close') this.dlg.close();
      if (b.dataset.fb === 'send') this.send();
    });
  }

  setGame(game: Game): void {
    this.game = game;
  }

  open(): void {
    this.dlg.showModal();
  }

  private setRating(n: number): void {
    this.rating = n;
    this.dlg.querySelectorAll<HTMLButtonElement>('[data-star]').forEach((b) => b.classList.toggle('on', Number(b.dataset.star) <= n));
  }

  private text(): string {
    const form = this.dlg.querySelector('form')!;
    const good = (form.elements.namedItem('good') as HTMLTextAreaElement).value.trim();
    const bad = (form.elements.namedItem('bad') as HTMLTextAreaElement).value.trim();
    const withProgress = (form.elements.namedItem('progress') as HTMLInputElement).checked;
    return [
      `Avis sur Hoop City${this.rating ? ` : ${'★'.repeat(this.rating)}${'☆'.repeat(5 - this.rating)}` : ''}`,
      good && `👍 ${good}`,
      bad && `🛠 ${bad}`,
      withProgress && `\n${progressSummary(this.game)}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  private send(): void {
    const text = this.text();
    const done = () => {
      this.toast('Avis copié : il ne reste qu’à le coller. Merci !', 'good');
      if (FEEDBACK_URL) window.open(FEEDBACK_URL, '_blank', 'noopener');
      this.dlg.close();
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done, () => this.fallback(text));
    } else this.fallback(text);
  }

  /** Copie refusée (page intégrée, vieux navigateur) : on montre le texte à sélectionner. */
  private fallback(text: string): void {
    const area = this.dlg.querySelector<HTMLTextAreaElement>('textarea[name=bad]')!;
    area.value = text;
    area.rows = 8;
    area.select();
    this.toast('Copie bloquée : le texte est sélectionné, fais Ctrl + C', 'bad');
  }
}
