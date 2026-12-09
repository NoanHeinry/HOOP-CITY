import { ICON } from './icons';

/** Liste affichée dans l'aide (H ou ?). Les touches de déplacement suivent la disposition du clavier. */
export const SHORTCUTS: { group: string; keys: { keys: string[]; text: string }[] }[] = [
  {
    group: 'Construire',
    keys: [
      { keys: ['B'], text: 'Ouvrir ou fermer le catalogue' },
      { keys: ['1', '…', '9'], text: 'Choisir un bâtiment (ordre du catalogue)' },
      { keys: ['R'], text: 'Pivoter le bâtiment à poser' },
      { keys: ['X'], text: 'Outil démolition' },
      { keys: ['Échap'], text: 'Annuler l’outil, fermer une fenêtre' },
    ],
  },
  {
    group: 'Ville',
    keys: [
      { keys: ['U'], text: 'Améliorer le bâtiment dont la fiche est ouverte' },
      { keys: ['Maj', 'U'], text: 'Améliorer tous ceux du même type' },
    ],
  },
  {
    group: 'Vue',
    keys: [
      { keys: ['Z', 'Q', 'S', 'D'], text: 'Déplacer la vue (ou les flèches, ou W A S D)' },
      { keys: ['+', '−'], text: 'Zoomer, dézoomer' },
      { keys: ['C'], text: 'Recentrer sur le centre-ville' },
    ],
  },
  {
    group: 'Franchise',
    keys: [
      { keys: ['F'], text: 'Ouvrir ou fermer l’écran Franchise' },
      { keys: ['←', '→'], text: 'Onglet précédent, suivant (Franchise ouverte)' },
      { keys: ['J'], text: 'Avant-match : choisir sa tactique et lancer le prochain match' },
    ],
  },
  {
    group: 'Général',
    keys: [
      { keys: ['M'], text: 'Réglages' },
      { keys: ['H'], text: 'Cette aide (ou ?)' },
    ],
  },
];

/** Fenêtre d'aide qui liste les raccourcis clavier. */
export class ShortcutHelp {
  private readonly el: HTMLDivElement;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'keys-help';
    this.el.hidden = true;
    const kbd = (k: string) => (k === '…' ? '<span class="to">à</span>' : `<kbd>${k}</kbd>`);
    this.el.innerHTML = `<section class="keys-panel" role="dialog" aria-label="Raccourcis clavier">
      <header><div><small>Hoop City</small><h2>Raccourcis clavier</h2></div>
        <button class="round" data-close aria-label="Fermer">${ICON.close(18)}</button></header>
      <div class="keys-groups">${SHORTCUTS.map(
        (g) => `<div class="keys-group"><h5>${g.group}</h5><ul>${g.keys
          .map((k) => `<li><span class="combo">${k.keys.map(kbd).join('')}</span><span>${k.text}</span></li>`)
          .join('')}</ul></div>`,
      ).join('')}</div>
    </section>`;
    root.appendChild(this.el);
    this.el.addEventListener('pointerdown', (e) => {
      if (e.target === this.el) this.toggle(false);
    });
    this.el.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.toggle(false);
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  toggle(force?: boolean): void {
    this.el.hidden = !(force ?? this.el.hidden);
  }
}
