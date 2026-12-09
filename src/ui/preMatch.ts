import type { Game } from '../core/game';
import { currentIdentity } from '../core/identity';
import { overall, POSITIONS } from '../core/players';
import { clubLineup, clubStyle, LEAGUES, ME, nextFixture, standings, type Season } from '../core/season';
import { COUNTER, COUNTER_WHY, DIM_NAMES, DIMS, OPTION_NAMES, STYLE_TACTIC, type Dim, type Tactic } from '../core/tactics';
import { badge, clubBadge, esc, ordinal, record, short } from './league';
import { matchOdds, opponentProfile, previewControls, styleChip } from './teamView';
import './preMatch.css';

/** « Requins de Lysandre » → « Lysandre ». */
function cityOf(name: string, nick: string): string {
  const rest = name.replace(nick, '').trim();
  return rest.replace(/^(de |d’|d')/, '').trim() || name;
}

/**
 * Avant-match : s'ouvre quand le joueur lance son match.
 * On y voit l'adversaire (forces, style, ce qui marche contre lui), on règle sa tactique,
 * puis on joue. Les matchs automatiques (débloqués plus tard) s'activent ici aussi.
 */
export class PreMatch {
  private readonly dlg: HTMLDialogElement;
  private readonly body: HTMLElement;
  private shown = '';
  private readonly game: Game;
  private readonly hooks: { played: () => void; toast: (text: string, kind?: 'info' | 'bad' | 'good') => void };

  constructor(root: HTMLElement, game: Game, hooks: PreMatch['hooks']) {
    this.game = game;
    this.hooks = hooks;
    this.dlg = document.createElement('dialog');
    this.dlg.className = 'hud-dialog prematch';
    this.dlg.setAttribute('aria-label', 'Avant-match');
    this.dlg.innerHTML = '<div class="pm-body"></div>';
    this.body = this.dlg.querySelector('.pm-body')!;
    root.appendChild(this.dlg);
    // Clic sur le fond : on ferme.
    this.dlg.addEventListener('pointerdown', (e) => {
      if (e.target === this.dlg) this.close();
    });
    this.dlg.addEventListener('click', (e) => this.onClick(e));
  }

  get open(): boolean {
    return this.dlg.open;
  }

  show(): void {
    const s = this.game.state.season;
    if (!s || !nextFixture(s)) return;
    this.shown = '';
    this.refresh();
    if (!this.dlg.open) this.dlg.showModal();
  }

  close(): void {
    if (this.dlg.open) this.dlg.close();
  }

  /** Appelé quelques fois par seconde : redessine si quelque chose a changé (repos, tactique…). */
  refresh(): void {
    if (!this.dlg.open && this.shown) return;
    const g = this.game;
    const s = g.state.season;
    const fx = s ? nextFixture(s) : null;
    if (!s || !fx) {
      this.close();
      return;
    }
    const key = `${g.revision}|${Math.ceil(g.state.nextMatchIn)}|${g.matchBlocker()}`;
    if (key === this.shown) return;
    this.shown = key;
    const scroll = this.body.scrollTop;
    this.body.innerHTML = this.render(s);
    this.body.scrollTop = scroll;
  }

  private onClick(e: MouseEvent): void {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button, [data-act]');
    if (!t) return;
    const g = this.game;
    switch (t.dataset.act) {
      case 'close':
        this.close();
        return;
      case 'tactic':
        if (t.dataset.dim && t.dataset.val) g.setTactic(t.dataset.dim as Dim, t.dataset.val as Tactic[Dim]);
        break;
      case 'advice':
        if (g.applyAdvice()) this.hooks.toast('Conseil du coach appliqué', 'good');
        break;
      case 'auto':
        if (!g.setAutoPlay(!g.state.autoPlay)) this.hooks.toast('Matchs automatiques : débloqués à ta première montée de ligue', 'info');
        else this.hooks.toast(g.state.autoPlay ? 'Matchs automatiques activés : ta tactique actuelle sera gardée' : 'Matchs automatiques coupés : tu lances chaque match', 'info');
        break;
      case 'play':
        if (g.playNextMatch()) {
          this.close();
          this.hooks.played();
          return;
        }
        break;
      default:
        return;
    }
    this.shown = '';
    this.refresh();
  }

  private render(s: Season): string {
    const g = this.game;
    const fx = nextFixture(s)!;
    const opp = s.clubs[fx.opp];
    const odds = matchOdds(g, opp, fx.home);
    const pct = Math.round(odds.p * 100);
    const stage = fx.stage === 'saison' ? `Journée ${s.round + 1}/${s.rounds.length}` : fx.stage === 'finale' ? 'Finale' : 'Demi-finale';
    const rank = (c: number) => ordinal(standings(s).indexOf(c) + 1);
    const me = s.clubs[ME];
    const edge =
      (odds.edge ? `<em class="${odds.edge > 0 ? 'up' : 'down'}">tactique ${odds.edge > 0 ? '+' : '−'}${Math.abs(odds.edge)}</em>` : '<em>tactique ±0</em>') +
      (odds.court > 0 ? `<em class="up">terrain +${odds.court}</em>` : '');

    // Leur façon de jouer, et le bon choix sur chaque axe.
    const style = clubStyle(opp);
    const plays = STYLE_TACTIC[style];
    const counters = DIMS.map((d) => {
      const [good, bad] = COUNTER[style][d];
      const mine = g.state.tactic[d];
      const state = mine === good ? 'ok' : mine === bad ? 'bad' : '';
      return `<li class="${state}"><small>${DIM_NAMES[d]}</small><b>${OPTION_NAMES[good]}</b><span>${COUNTER_WHY[style][d]}${bad ? ` · évite ${OPTION_NAMES[bad].toLowerCase()}` : ''}</span></li>`;
    }).join('');

    const us = g.lineup().players;
    const them = clubLineup(opp).players;
    const duel = POSITIONS.map((pos, i) => {
      const a = us[i];
      const b = them[i];
      if (!a || !b) return '';
      const oa = overall(a);
      const ob = overall(b);
      return `<li><span class="${oa > ob ? 'lead' : ''}">${esc(short(a.name))} <b>${oa}</b></span><em>${pos}</em><span class="${ob > oa ? 'lead' : ''}"><b>${ob}</b> ${esc(short(b.name))}</span></li>`;
    }).join('');

    const blocker = g.matchBlocker();
    const left = Math.ceil(g.state.nextMatchIn);
    const play =
      blocker === null
        ? '<button class="cta big" data-act="play">Jouer le match</button>'
        : blocker === 'rest'
          ? `<button class="cta big" disabled>Repos des joueurs · ${left} s</button>`
          : blocker === 'identity'
            ? '<button class="cta big" disabled>Crée d’abord ton équipe</button>'
            : '<button class="cta big" disabled>Pas de match pour l’instant</button>';
    const auto = g.autoUnlocked()
      ? `<button class="pm-auto${g.state.autoPlay ? ' on' : ''}" data-act="auto" role="switch" aria-checked="${!!g.state.autoPlay}"><i></i><span><b>Matchs automatiques</b><small>${g.state.autoPlay ? 'Chaque match se joue dès qu’il est prêt, avec ta tactique actuelle' : 'Ton coach adjoint peut lancer les matchs à ta place'}</small></span></button>`
      : '<p class="pm-lock"><b>Matchs automatiques</b> : se débloquent à ta première montée de ligue. D’ici là, c’est toi qui lances chaque match.</p>';

    return `<header class="pm-head">
        <div><small class="eyebrow">${LEAGUES[s.tier]} · ${stage} · ${fx.home ? 'à domicile' : 'à l’extérieur'}</small><h3>Avant-match</h3></div>
        <button class="pm-x" data-act="close" aria-label="Fermer">×</button>
      </header>
      <section class="pm-versus" style="--opp:${opp.color}">
        <div class="pm-club">${clubBadge(s, ME, 56)}<div><small>${esc(currentIdentity().city)}</small><b>${esc(currentIdentity().nick)}</b><span>${record(me)} · ${rank(ME)}</span></div></div>
        <div class="pm-score"><span class="pv-rate"><b>${odds.rating}</b>${edge}</span><em>contre</em><span class="pv-rate"><b>${opp.rating}</b></span></div>
        <div class="pm-club right"><div><small>${esc(cityOf(opp.name, opp.nick))}</small><b>${esc(opp.nick)}</b><span>${record(opp)} · ${rank(fx.opp)} · forme ${opp.form.slice(-5) || '–'}</span></div>${badge(opp, false, 56)}</div>
        <div class="pv-odds pm-odds"><i style="--p:${pct}%"></i><span>${pct} % de chances de gagner${odds.tip !== null ? ` · ${Math.round(odds.tip * 100)} % avec le conseil du coach` : ''}</span></div>
      </section>
      <div class="pm-grid">
        <section class="pm-card pm-opp">
          <h4>Leurs forces ${styleChip(opp)}</h4>
          ${opponentProfile(s, fx.opp)}
          <p class="pm-plays">Ils jouent : ${DIMS.map((d) => `<b>${OPTION_NAMES[plays[d]]}</b>`).join(' · ')}</p>
          <h5>Ce qui marche contre eux</h5>
          <ul class="pm-counter">${counters}</ul>
        </section>
        <section class="pm-card pm-tac">
          <h4>Ta tactique</h4>
          ${previewControls(g, opp)}
          <h5>Face-à-face des titulaires</h5>
          <ul class="pm-duel">${duel}</ul>
        </section>
      </div>
      <footer class="pm-foot">${auto}${play}</footer>`;
  }
}
