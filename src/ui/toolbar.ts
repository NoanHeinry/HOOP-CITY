import { BUILDINGS, type BuildingId } from '../data/buildings';
import type { Game } from '../core/game';
import type { LightPreset } from '../render/scene';
import { formatNumber } from '../utils/format';

export type Tool = BuildingId | 'demolish' | null;

export interface ToolbarCallbacks {
  onTool: (tool: Tool) => void;
  onPreset: (preset: LightPreset) => void;
  onExport: () => string;
  onImport: (code: string) => string | null;
  onReset: () => void;
  onFranchise: () => void;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Interface HTML par-dessus la scène 3D : ressources, barre de construction, ambiance, sauvegarde. */
export class Toolbar {
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly root: HTMLElement;
  private readonly cb: ToolbarCallbacks;
  private readonly el: Record<'dollars' | 'dollarRate' | 'fans' | 'fanRate' | 'toast' | 'saved' | 'mult' | 'teamLine' | 'objective', HTMLElement>;
  private toastTimer = 0;
  private tool: Tool = null;

  constructor(root: HTMLElement, cb: ToolbarCallbacks) {
    this.root = root;
    this.cb = cb;
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="hud-title">
         <div class="brand"><strong>Hoop City</strong><span>Prototype · J2</span></div>
         <div class="res"><span class="lbl">Dollars</span><b id="dollars">0</b><small id="dollarRate"></small></div>
         <div class="res"><span class="lbl">Fans</span><b id="fans">0</b><small id="fanRate"></small></div>
         <div class="mult" id="mult"></div>
         <button class="franchise-btn" data-act="franchise"><strong>Franchise</strong><small id="teamLine"></small></button>
         <div class="objective" id="objective"></div>
       </div>
       <div class="hud-presets"><button data-preset="day" class="on">Jour</button><button data-preset="sunset">Coucher de soleil</button><button data-preset="night">Nuit</button></div>
       <div class="hud-help">Clic : construire · Glisser : déplacer · Clic droit + glisser : tourner · Molette : zoom · R : pivoter · Échap : annuler
         <div class="save-row"><button data-act="export">Exporter</button><button data-act="import">Importer</button><button data-act="reset">Nouvelle partie</button></div>
         <small id="saved"></small>
       </div>
       <div class="hud-toast" id="toast"></div>
       <div class="hud-bar"></div>
       <dialog class="hud-dialog"><form method="dialog"><h3></h3><p></p><textarea rows="5" spellcheck="false"></textarea><div class="dialog-actions"></div></form></dialog>`,
    );
    const q = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
    this.el = { dollars: q('dollars'), dollarRate: q('dollarRate'), fans: q('fans'), fanRate: q('fanRate'), toast: q('toast'), saved: q('saved'), mult: q('mult'), teamLine: q('teamLine'), objective: q('objective') };

    const bar = root.querySelector('.hud-bar')!;
    for (const b of BUILDINGS) {
      const btn = document.createElement('button');
      btn.title = b.description;
      btn.onclick = () => this.select(this.tool === b.id ? null : b.id);
      bar.appendChild(btn);
      this.buttons.set(b.id, btn);
    }
    const demolish = document.createElement('button');
    demolish.className = 'danger';
    demolish.innerHTML = '<strong>Démolir</strong><small>rembourse 50 %</small>';
    demolish.onclick = () => this.select(this.tool === 'demolish' ? null : 'demolish');
    bar.appendChild(demolish);
    this.buttons.set('demolish', demolish);

    root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.onclick = () => {
        root.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('on'));
        btn.classList.add('on');
        cb.onPreset(btn.dataset.preset as LightPreset);
      };
    });
    root.querySelector<HTMLButtonElement>('[data-act=franchise]')!.onclick = () => cb.onFranchise();
    root.querySelector<HTMLButtonElement>('[data-act=export]')!.onclick = () => this.openExport();
    root.querySelector<HTMLButtonElement>('[data-act=import]')!.onclick = () => this.openImport();
    root.querySelector<HTMLButtonElement>('[data-act=reset]')!.onclick = () => this.openReset();
  }

  select(tool: Tool): void {
    this.tool = tool;
    this.buttons.forEach((btn, id) => btn.classList.toggle('on', id === tool));
    this.cb.onTool(tool);
  }

  /** Met à jour compteurs et boutons (appelé quelques fois par seconde). */
  refresh(game: Game): void {
    const r = game.rates();
    this.el.dollars.textContent = `${formatNumber(game.state.dollars)} $`;
    this.el.dollarRate.textContent = `+${formatNumber(r.dollarsPerSec)} $/s`;
    this.el.fans.textContent = formatNumber(game.state.fans);
    this.el.fanRate.textContent = `+${formatNumber(r.fansPerSec)} /s`;
    const st = game.state;
    this.el.mult.textContent = r.multiplier > 1.001 ? `Production ×${r.multiplier.toFixed(2).replace('.', ',')}${st.hype > 0.001 ? ` · hype +${Math.round(st.hype * 100)} %` : ''}` : '';
    const s = st.season;
    this.el.teamLine.textContent = !s
      ? 'équipe fondée à 100 fans'
      : s.phase === 'terminée'
        ? `nouvelle saison dans ${Math.ceil(st.nextMatchIn)} s`
        : `note ${game.rating()} · prochain match ${Math.ceil(st.nextMatchIn)} s`;
    const o = game.currentObjective();
    if (o) {
      const [done, total] = o.progress(game);
      const html = `<small>Objectif</small><span>${esc(o.text)}</span><div class="bar"><i style="width:${Math.round((100 * done) / total)}%"></i></div>${o.reward ? `<small>Récompense : ${formatNumber(o.reward)} $</small>` : ''}`;
      if (this.el.objective.innerHTML !== html) this.el.objective.innerHTML = html;
    } else this.el.objective.innerHTML = '';
    for (const b of BUILDINGS) {
      const btn = this.buttons.get(b.id)!;
      const unlocked = game.isUnlocked(b.id);
      const affordable = game.canAfford(b.id);
      const prod = [
        b.dollarsPerSec ? `+${formatNumber(b.dollarsPerSec)} $/s` : '',
        b.fansPerSec ? `+${formatNumber(b.fansPerSec)} fans/s` : '',
        b.productionBonus ? `+${Math.round(b.productionBonus * 100)} % prod.` : '',
        b.teamRating ? `+${b.teamRating} note` : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'décoration';
      const html = unlocked
        ? `<strong>${esc(b.name)}</strong><span class="cost">${formatNumber(game.nextCost(b.id))} $</span><small>${prod} · ${b.size}×${b.size}</small>`
        : `<strong>${esc(b.name)}</strong><span class="cost">verrouillé</span><small>à ${formatNumber(b.unlockFans)} fans</small>`;
      if (btn.innerHTML !== html) btn.innerHTML = html;
      btn.classList.toggle('locked', !unlocked);
      btn.classList.toggle('poor', unlocked && !affordable);
      btn.disabled = !unlocked;
    }
  }

  toast(text: string, kind: 'info' | 'bad' | 'good' = 'info'): void {
    this.el.toast.textContent = text;
    this.el.toast.className = `hud-toast show ${kind}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.el.toast.className = 'hud-toast'), 2800);
  }

  setSaved(text: string): void {
    this.el.saved.textContent = text;
  }

  private dialog(title: string, text: string, value: string | null, actions: [string, () => boolean | void][]): void {
    const dlg = this.root.querySelector<HTMLDialogElement>('.hud-dialog')!;
    dlg.querySelector('h3')!.textContent = title;
    dlg.querySelector('p')!.textContent = text;
    const area = dlg.querySelector('textarea')!;
    area.style.display = value === null ? 'none' : '';
    area.value = value ?? '';
    const box = dlg.querySelector('.dialog-actions')!;
    box.innerHTML = '';
    for (const [label, fn] of [...actions, ['Fermer', () => true] as [string, () => boolean]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => {
        if (fn() !== false) dlg.close();
      };
      box.appendChild(b);
    }
    dlg.showModal();
    if (value !== null) area.select();
  }

  /** Écran de retour : ce que la ville a produit pendant l'absence. */
  showOffline(seconds: number, dollars: number, fans: number): void {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const duree = h > 0 ? `${h} h ${m} min` : `${m} min`;
    this.dialog('Pendant ton absence…', `Ta ville a tourné ${duree} sans toi : +${formatNumber(dollars)} $ et +${formatNumber(fans)} fans.`, null, []);
  }

  private openExport(): void {
    const code = this.cb.onExport();
    this.dialog('Exporter la partie', 'Garde ce code pour retrouver ta ville sur un autre navigateur.', code, [
      ['Copier', () => {
        navigator.clipboard?.writeText(code).then(() => this.toast('Code copié', 'good'), () => this.toast('Copie refusée : sélectionne le texte', 'bad'));
      }],
    ]);
  }

  private openImport(): void {
    this.dialog('Importer une partie', 'Colle un code exporté. La partie actuelle sera remplacée.', '', [
      ['Importer', () => {
        const area = this.root.querySelector<HTMLTextAreaElement>('.hud-dialog textarea')!;
        const error = this.cb.onImport(area.value);
        if (error) {
          this.toast(error, 'bad');
          return false;
        }
        this.toast('Partie importée', 'good');
      }],
    ]);
  }

  confirm(title: string, text: string, label: string, onYes: () => void): void {
    this.dialog(title, text, null, [[label, () => onYes()]]);
  }

  private openReset(): void {
    this.dialog('Nouvelle partie', 'Toute la ville et les ressources seront effacées. Exporte d’abord si tu veux garder cette partie.', null, [
      ['Tout recommencer', () => this.cb.onReset()],
    ]);
  }
}
