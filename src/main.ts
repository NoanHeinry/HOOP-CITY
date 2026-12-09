import * as THREE from 'three';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/anton/latin-400.css';
import '@fontsource/oswald/latin-500.css';
import '@fontsource/oswald/latin-600.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import './style.css';
import './theme.css';
import './ui/roster.css';
import { Sound } from './audio/sound';
import { ACHIEVEMENT_BONUS } from './core/achievements';
import { Game } from './core/game';
import { BUILDINGS, districtAt, getBuilding, getDistrict, type DistrictId } from './data/buildings';
import { CityView } from './render/cityView';
import { World, type Quality } from './render/scene';
import { setEvolutionColors } from './render/evolution';
import { renderThumbnails } from './render/thumbnails';
import { clearLocal, exportSave, importSave, loadLocal, saveLocal } from './save/save';
import { BuildingCard } from './ui/buildingCard';
import { DistrictTags } from './ui/districts';
import { ShortcutHelp } from './ui/shortcuts';
import { FranchisePanel } from './ui/franchise';
import { MatchCard } from './ui/matchCard';
import { PreMatch } from './ui/preMatch';
import { Toolbar, type Tool } from './ui/toolbar';
import { Tutorial } from './ui/tutorial';
import { FeedbackDialog } from './ui/feedback';
import { useIdentity, type TeamIdentity } from './core/identity';
import { IdentityEditor } from './ui/identityEditor';
import { logoSvg } from './ui/logo';
import type { BuildingId } from './data/buildings';
import { formatNumber } from './utils/format';

const TICK = 0.1; // le noyau avance par pas fixes de 100 ms
const AUTOSAVE_MS = 30_000;
const app = document.querySelector<HTMLDivElement>('#app')!;

const QUALITY_KEY = 'hoop-city-quality';
const savedQuality = (() => {
  try {
    return localStorage.getItem(QUALITY_KEY) as Quality | null;
  } catch {
    return null;
  }
})();
const world = new World(app, savedQuality ?? 'low');
app.insertAdjacentHTML('beforeend', '<div class="vignette"></div>');
const loaded = loadLocal();
let game = new Game(loaded?.state);
let speed = 1;
const city = new CityView(world.scene, game.grid.width, game.grid.depth);
city.onChange = (shadows) => world.invalidate(shadows);
{
  const b = city.mapBounds();
  world.setBounds(b.x, b.z, b.half);
  const c = city.districtCenter('centre');
  world.focus(c.x, c.z);
}

const ANIM_KEY = 'hoop-city-animations';
const savedAnim = (() => {
  try {
    return localStorage.getItem(ANIM_KEY) !== 'off';
  } catch {
    return true;
  }
})();
city.animate = savedAnim;
world.animating = savedAnim;

const bonusTip = document.createElement('div');
bonusTip.className = 'bonus-tip';
bonusTip.hidden = true;
app.appendChild(bonusTip);

let tool: Tool = null;
let rotation = 0;
const pointer = new THREE.Vector2();
let pointerInside = false;
let downAt: { x: number; y: number } | null = null;

function showCity(): void {
  closeBuilding();
  city.clear();
  for (const p of game.state.placements) city.add(p, false);
  city.setPlacements(game.state.placements);
  city.setDistricts(game.state.districts);
  districtTags?.setGame(game);
}

function save(): void {
  const ok = saveLocal(game.state);
  toolbar.setSaved(ok ? `Sauvegardé à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Sauvegarde indisponible dans ce navigateur : pense à exporter');
}

/** Met la ville, la foule et l'interface aux couleurs d'une identité. */
function applyLook(id: TeamIdentity, done?: () => void): void {
  useIdentity(id);
  city.setTeamLook({ primary: id.primary, secondary: id.secondary, accent: id.accent, abbr: id.abbr, showAbbr: id.showAbbr, logoSvg: logoSvg(id, 256, { text: false }) }, done);
  // Fanions, panneaux et projecteurs des bâtiments étoilés.
  setEvolutionColors(id.primary, id.secondary);
  const root = document.documentElement.style;
  root.setProperty('--team', id.primary);
  root.setProperty('--team-2', id.secondary);
  world.invalidate();
}

let thumbsTimer = 0;
// Les enseignes des boutiques attendent la police du jeu (une seconde et demie au plus).
const fontReady = Promise.race([document.fonts.load('800 40px "Barlow Condensed"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
/** Photos du catalogue refaites aux nouvelles couleurs. */
function refreshThumbnails(): void {
  window.clearTimeout(thumbsTimer);
  thumbsTimer = window.setTimeout(() => {
    void fontReady.then(() => {
      const thumbs = renderThumbnails(BUILDINGS.map((b) => b.id));
      toolbar.setThumbnails(thumbs);
      buildingCard.setThumbnails(thumbs);
    });
  }, 50);
}

function startGame(next: Game): void {
  game = next;
  applyLook(game.identity(), refreshThumbnails);
  feedback.setGame(game);
  districtTags.setGame(game);
  franchise.setGame(game);
  showCity();
  toolbar.refresh(game);
  save();
}

const sound = new Sound();
// Le son ne peut démarrer qu'après un premier geste du joueur.
for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => sound.unlock(), { capture: true });
// Petit clic sur les boutons de l'interface.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest?.('button:not(:disabled)')) sound.play('click');
});

const toolbar = new Toolbar(app, {
  onTool: (t) => {
    tool = t;
    if (t) closeBuilding();
    city.showGhost(null);
    city.hideHighlight();
    refreshHover();
  },
  onPreset: (p) => world.setPreset(p),
  onQuality: (q) => {
    world.setQuality(q);
    try {
      localStorage.setItem(QUALITY_KEY, q);
    } catch {
      /* réglage non mémorisé */
    }
  },
  quality: savedQuality ?? 'low',
  animations: savedAnim,
  onAnimations: (on) => {
    city.animate = on;
    world.animating = on;
    world.invalidate();
    try {
      localStorage.setItem(ANIM_KEY, on ? 'on' : 'off');
    } catch {
      /* réglage non mémorisé */
    }
  },
  onExport: () => exportSave(game.state),
  onImport: (code) => {
    try {
      startGame(new Game(importSave(code)));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Code invalide';
    }
  },
  onReset: () => {
    clearLocal();
    startGame(new Game());
    toolbar.toast('Nouvelle partie : commence par un stand de snacks', 'good');
  },
  onFranchise: () => franchise.toggle(),
  onPreMatch: () => openPreMatch(),
  onTutorial: () => tutorial.restart(),
  onFeedback: () => feedback.open(),
  onShortcuts: () => shortcutHelp.toggle(true),
  sfx: sound.sfxOn,
  onSfx: (on) => sound.setSfx(on),
  music: sound.musicOn,
  onMusic: (on) => sound.setMusic(on),
});

const franchise = new FranchisePanel(
  app,
  game,
  () => {
    const gain = game.trophiesIfRelocating();
    toolbar.confirm(
      'Déménager la franchise ?',
      `Ta ville, ton argent, tes fans et ton équipe repartent de zéro. Tu gagnes ${gain} trophée${gain > 1 ? 's' : ''} à dépenser en bonus permanents.`,
      'Déménager',
      () => {
        game.relocate();
        showCity();
        districtTags.refresh();
        save();
        toolbar.toast(`Nouvelle ville ! +${gain} trophée${gain > 1 ? 's' : ''}`, 'good');
        franchise.toggle(false);
        identityEditor.show(game.identity(), 'relocate');
      },
    );
  },
  (text, kind) => toolbar.toast(text, kind),
);

const PREVIEW_IDS: BuildingId[] = ['shop', 'gym', 'arena'];
const identityEditor = new IdentityEditor(app, {
  // La ville derrière l'éditeur prend les couleurs en direct ; trois photos pour l'aperçu.
  preview: (id) => new Promise((resolve) => applyLook(id, () => resolve(PREVIEW_IDS.map((b) => renderThumbnails([b], 220).get(b) ?? '').filter(Boolean)))),
  done: (id) => {
    const first = game.state.identity === null;
    game.setIdentity(id);
    applyLook(game.identity(), refreshThumbnails);
    franchise.refresh();
    toolbar.refresh(game);
    save();
    sound.play('unlock');
    toolbar.toast(first ? `Les ${game.identity().nick} sont fondés ! Ton premier match est prêt.` : 'Identité de la franchise enregistrée', 'good');
    // Équipe tout juste créée : on montre tout de suite l'avant-match du premier match.
    if (first && game.matchReady()) window.setTimeout(openPreMatch, 400);
  },
  cancel: () => applyLook(game.identity()),
});
franchise.onEditIdentity = () => identityEditor.show(game.identity(), 'edit');
franchise.onPlay = () => openPreMatch();

const preMatch = new PreMatch(app, game, {
  played: () => {
    franchise.refresh();
    toolbar.refresh(game);
    showEvents();
    save();
  },
  toast: (text, kind) => toolbar.toast(text, kind),
});

/** Avant-match : adversaire, tactique, puis « Jouer le match ». */
function openPreMatch(): void {
  if (game.state.identity === null && game.teamFounded()) {
    identityEditor.show(game.identity(), 'create');
    return;
  }
  if (game.draftOpen()) {
    toolbar.toast('La draft est en cours : choisis ton jeune joueur dans Recrutement', 'info');
    return;
  }
  if (!game.state.season || game.state.season.phase === 'terminée') {
    toolbar.toast(game.teamFounded() ? 'Pas de match avant la nouvelle saison' : 'Pas encore d’équipe', 'info');
    return;
  }
  preMatch.show();
}

const feedback = new FeedbackDialog(app, game, (text, kind) => toolbar.toast(text, kind));
const tutorial = new Tutorial(app, !loaded || loaded.state.placements.length === 0);

const matchCard = new MatchCard(app, (detail) => franchise.openMatch(detail));

const buildingCard = new BuildingCard(app, {
  onLevel: (id, target) => {
    const p = game.state.placements.find((x) => x.id === id);
    const cost = game.levelUpCost(id);
    if (!p || cost === null) return;
    if (!game.levelUpTo(id, target)) {
      toolbar.toast(`Il manque ${formatNumber(cost - game.state.dollars)} $`, 'bad');
      sound.play('error');
      return;
    }
    city.pulse(p);
    sound.play('level');
    afterLevel();
  },
  onLevelAll: (id) => {
    const r = game.levelUpAll(id);
    if (!r.count) return;
    for (const p of game.state.placements) if (p.buildingId === id) city.pulse(p);
    sound.play('level');
    toolbar.toast(`${r.count} × ${getBuilding(id).name} +1 niveau : −${formatNumber(r.spent)} $`, 'good');
    afterLevel();
  },
  onClose: () => closeBuilding(),
});

function afterLevel(): void {
  toolbar.refresh(game);
  buildingCard.refresh(game);
  save();
}

function openBuilding(id: number): void {
  const p = game.state.placements.find((x) => x.id === id);
  if (!p) return;
  buildingCard.show(game, p);
  city.showHighlight(p.x, p.z, p.size, false);
  placeBuildingCard();
}

function closeBuilding(): void {
  if (!buildingCard.open) return;
  buildingCard.hide();
  city.hideHighlight();
}

function placeBuildingCard(): void {
  const p = buildingCard.placement;
  if (!p) return;
  const w = app.clientWidth;
  const h = app.clientHeight;
  const top = city.center(p.x, p.z, p.size).setY(1.2 + p.size * 0.6).project(world.camera);
  const foot = city.center(p.x, p.z, p.size).setY(0).project(world.camera);
  buildingCard.place(((top.x + 1) / 2) * w, ((1 - top.y) / 2) * h - 12, ((1 - foot.y) / 2) * h + 28, w, h);
}

const districtTags = new DistrictTags(app, game, (id) => city.districtCenter(id), (id) => {
  if (!game.unlockDistrict(id)) return;
  city.setDistricts(game.state.districts);
  districtTags.refresh();
  toolbar.refresh(game);
  const c = city.districtCenter(id);
  world.focus(c.x, c.z);
  toolbar.toast(`${getDistrict(id).name} est ouvert : de nouvelles cases à construire !`, 'good');
  sound.play('unlock');
  save();
});

// ---------- Ballon d'or ----------
const goldenBall = document.createElement('button');
goldenBall.className = 'golden-ball';
goldenBall.hidden = true;
goldenBall.setAttribute('aria-label', "Ballon d'or : clique pour le ramasser");
goldenBall.title = "Ballon d'or !";
app.appendChild(goldenBall);
goldenBall.addEventListener('pointerdown', (e) => e.stopPropagation());
goldenBall.addEventListener('click', () => {
  const r = game.collectBall();
  goldenBall.hidden = true;
  if (!r) return;
  sound.play('achievement');
  if (r.kind === 'dollars') toolbar.toast(`Ballon d'or : +${formatNumber(r.amount)} $`, 'good');
  else if (r.kind === 'fans') toolbar.toast(`Ballon d'or : +${formatNumber(r.amount)} fans`, 'good');
  else toolbar.toast(`Ballon d'or : folie des fans, production ×2 pendant ${r.seconds} s !`, 'good');
  toolbar.refresh(game);
  save();
});

/** Place le ballon d'or au-dessus de sa case (ou le cache). */
function placeBall(): void {
  const b = game.state.ball;
  goldenBall.hidden = !b;
  if (!b) return;
  const v = city.center(b.x, b.z, 1).setY(2.2).project(world.camera);
  goldenBall.style.transform = `translate(${Math.round(((v.x + 1) / 2) * app.clientWidth)}px, ${Math.round(((1 - v.y) / 2) * app.clientHeight)}px)`;
}

/** Affiche les événements du jeu (matchs, objectifs…) sous forme de messages. */
function showEvents(): void {
  const events = game.events.splice(0);
  // Plusieurs succès d'un coup (ancienne sauvegarde, gros achat) : une seule carte.
  const ach = events.filter((e) => e.kind === 'achievement');
  if (ach.length > 2) {
    sound.play('achievement');
    toolbar.achievement(`${ach.length} succès`, 'Débloqués d’un coup, à voir dans Héritage', `+${Math.round(ach.length * ACHIEVEMENT_BONUS * 100)} % de production`);
  }
  for (const e of events) {
    if (e.kind === 'achievement' && ach.length > 2) continue;
    if (e.kind === 'match') {
      const r = e.report;
      const score = r.home ? `${r.game.hs}-${r.game.as}` : `${r.game.as}-${r.game.hs}`;
      // Écran Franchise ouvert : un simple message ; sinon la carte d'après-match.
      if (franchise.open) toolbar.toast(`${r.won ? 'Victoire' : 'Défaite'} ${score} contre les ${r.opp.nick} · +${formatNumber(e.rewardFans)} fans`, r.won ? 'good' : 'bad');
      else matchCard.show(r, e.rewardFans);
      sound.play(r.won ? 'win' : 'loss');
    } else if (e.kind === 'achievement') {
      toolbar.achievement(e.name, e.text, `+${Math.round(ACHIEVEMENT_BONUS * 100)} % de production`);
      sound.play('achievement');
    } else if (e.kind === 'star') {
      const p = game.state.placements.find((x) => x.id === e.placementId);
      if (p) city.setStars(p);
      const extra = e.fans ? ` et ${formatNumber(e.fans)} fans` : '';
      toolbar.achievement(`${'★'.repeat(e.stars)} ${e.name}`, `${getBuilding(e.buildingId).name} évolue${e.firstTime ? ' : nouvelle carte dans l’album' : ''}`, `Prime d'inauguration : +${formatNumber(e.dollars)} $${extra}`, 'Nouvelle étoile');
      sound.play('achievement');
    } else if (e.kind === 'objective') {
      toolbar.toast(`Objectif atteint : ${e.text}${e.reward ? ` · +${formatNumber(e.reward)} $` : ''}`, 'good');
    } else if (e.kind === 'ready') {
      // Le HUD montre « Match prêt » ; un petit message seulement si rien n'est ouvert.
      if (!preMatch.open) toolbar.toast(`${e.text} : choisis ta tactique et lance-le`, 'info');
    } else if (e.kind === 'team' && game.state.identity === null) {
      // Fondation de l'équipe : le joueur crée son identité (ville, nom, couleurs, logo).
      identityEditor.show(game.identity(), 'create');
      sound.play('unlock');
    } else {
      toolbar.toast(e.text, 'good');
      if (e.kind === 'season' && /Montée|Champion/.test(e.text)) sound.play('unlock');
      if (e.kind === 'draft') sound.play('draft');
    }
  }
}

if (loaded && loaded.away > 60) {
  const g = game.applyOffline(loaded.away);
  if (g.dollars > 0 || g.fans > 0) toolbar.showOffline(g.seconds, g.dollars, g.fans);
}

// Mode debug : ajoute #debug à l'adresse, ou Maj + D.
function toggleDebug(): void {
  let panel = document.querySelector<HTMLElement>('.debug');
  if (panel) {
    panel.remove();
    speed = 1;
    return;
  }
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="debug"><strong>Debug</strong><button data-d="money">+1 M $</button><button data-d="fans">+10 k fans</button><button data-d="speed">Vitesse ×1</button><button data-d="match">Jouer un match</button><button data-d="season">Finir la saison</button></div>`,
  );
  panel = document.querySelector<HTMLElement>('.debug')!;
  panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.d === 'money') game.state.dollars += 1e6;
    if (b.dataset.d === 'fans') game.state.fans += 1e4;
    if (b.dataset.d === 'speed') {
      speed = speed === 1 ? 10 : speed === 10 ? 100 : 1;
      b.textContent = `Vitesse ×${speed}`;
    }
    if (b.dataset.d === 'match') game.playMatch();
    if (b.dataset.d === 'season') for (let i = 0; i < 20 && game.state.season && game.state.season.phase !== 'terminée'; i++) game.playMatch();
    game.revision++;
    toolbar.refresh(game);
  });
}
if (location.hash === '#debug') {
  toggleDebug();
  // Accès console pour tester : hoop.game, hoop.city, hoop.world.
  Object.assign(window, { hoop: { get game() { return game; }, city, world, showCity, sound, renderThumbnails } });
}

showCity();
toolbar.refresh(game);
// Couleurs de la franchise, puis photos 3D des bâtiments (rendues une fois le logo dessiné).
applyLook(game.identity(), refreshThumbnails);
// Partie d'avant l'éditeur d'identité : l'équipe existe déjà, on propose de créer son identité.
if (game.teamFounded() && game.state.identity === null) identityEditor.show(game.identity(), 'create');
if (game.state.placements.length === 0 && !tutorial.active) toolbar.toast('Construis un stand de snacks pour gagner tes premiers dollars', 'info');

function refreshHover(): void {
  if (!pointerInside || tool === null || tool === 'demolish') {
    bonusTip.hidden = true;
    city.showBoosts([]);
  }
  if (!pointerInside || tool === null) {
    city.hideGhost();
    // Sans outil : on surligne le bâtiment survolé (ou celui dont la fiche est ouverte).
    const open = buildingCard.placement;
    const cell = pointerInside && tool === null ? city.pick(pointer, world.camera, 1) : null;
    const over = cell ? game.grid.at(cell.cellX, cell.cellZ) : null;
    const show = over ?? open;
    if (show) city.showHighlight(show.x, show.z, show.size, false);
    else city.hideHighlight();
    canvas.style.cursor = over || (cell && lockedDistrictAt(cell.cellX, cell.cellZ)) ? 'pointer' : '';
    return;
  }
  canvas.style.cursor = '';
  if (tool === 'demolish') {
    const cell = city.pick(pointer, world.camera, 1);
    const target = cell ? game.grid.at(cell.cellX, cell.cellZ) : null;
    if (target) city.showHighlight(target.x, target.z, target.size, true);
    else city.hideHighlight();
    return;
  }
  const size = getBuilding(tool).size;
  const cell = city.pick(pointer, world.camera, size);
  if (!cell) {
    city.hideGhost();
    city.hideHighlight();
    showBonus(null, 0, 0, 1);
    return;
  }
  const free = game.grid.canPlace(cell.x, cell.z, size);
  const ok = free && game.canAfford(tool);
  city.showGhost(tool, cell.x, cell.z, size, rotation, ok);
  city.showHighlight(cell.x, cell.z, size, !ok);
  showBonus(free ? game.preview(tool, cell.x, cell.z) : null, cell.x, cell.z, size);
}

/** « au Gymnase », « à la Boutique… », « à l'Arena ». */
function au(id: Parameters<typeof getBuilding>[0]): string {
  const name = getBuilding(id).name;
  if (id === 'arena') return `à l'${name}`;
  if (id === 'shop' || id === 'radio') return `à la ${name}`;
  return `au ${name}`;
}

/** Bulle au-dessus de l'hologramme : bonus de voisinage gagnés et donnés, bonus du quartier. */
function showBonus(pv: ReturnType<Game['preview']> | null, x: number, z: number, size: number): void {
  const lines: string[] = [];
  if (pv) {
    for (const from of pv.self.from) {
      const v = getBuilding(tool as Exclude<typeof tool, null | 'demolish'>).neighbors?.[from] ?? 0;
      lines.push(`<li class="up">+${Math.round(v * 100)} % grâce ${au(from)}</li>`);
    }
    for (const b of pv.boosts) lines.push(`<li class="give">Donne +${Math.round(b.bonus * 100)} % ${au(b.placement.buildingId)}</li>`);
    if (pv.district) {
      const what = pv.district.dollars ? `+${Math.round(pv.district.dollars * 100)} % d'argent` : `+${Math.round(pv.district.fans * 100)} % de fans`;
      lines.push(`<li class="zone">${pv.district.name} : ${what}</li>`);
    }
    city.showBoosts([...pv.sources, ...pv.boosts.map((b) => b.placement)]);
  } else city.showBoosts([]);
  bonusTip.hidden = lines.length === 0;
  if (!lines.length) return;
  bonusTip.innerHTML = `<ul>${lines.join('')}</ul>`;
  const p = city.center(x, z, size).setY(2.6).project(world.camera);
  const rect = app.getBoundingClientRect();
  bonusTip.style.transform = `translate(${((p.x + 1) / 2) * rect.width}px, ${((1 - p.y) / 2) * rect.height}px) translate(-50%, -100%)`;
}

/** Quartier encore fermé sous une case, ou null. */
function lockedDistrictAt(x: number, z: number): DistrictId | null {
  const d = districtAt(x, z);
  return d && !game.state.districts.includes(d.id) ? d.id : null;
}

function act(): void {
  if (tool === null) {
    const cell = city.pick(pointer, world.camera, 1);
    const target = cell ? game.grid.at(cell.cellX, cell.cellZ) : null;
    if (target && target.id !== buildingCard.placement?.id) openBuilding(target.id);
    else closeBuilding();
    // Terrain d'un quartier fermé : son étiquette (conditions, bouton Débloquer) s'affiche.
    const locked = !target && cell ? lockedDistrictAt(cell.cellX, cell.cellZ) : null;
    if (locked) districtTags.show(locked);
    else districtTags.hide();
    return;
  }
  if (tool === 'demolish') {
    const cell = city.pick(pointer, world.camera, 1);
    const target = cell ? game.grid.at(cell.cellX, cell.cellZ) : null;
    const res = target ? game.demolish(target.id) : null;
    if (res) {
      city.remove(res.placement);
      city.setPlacements(game.state.placements);
      toolbar.toast(`Démoli : +${formatNumber(res.refund)} $`, 'info');
      sound.play('demolish');
    }
  } else {
    const size = getBuilding(tool).size;
    const cell = city.pick(pointer, world.camera, size);
    if (!cell) return;
    const cost = game.nextCost(tool);
    const res = game.build(tool, cell.x, cell.z, rotation);
    if (res.ok) {
      city.add(res.placement);
      city.setPlacements(game.state.placements);
      toolbar.toast(`${getBuilding(tool).name} : −${formatNumber(cost)} $`, 'good');
      sound.play('build');
    } else if (res.reason === 'money') {
      toolbar.toast(`Il manque ${formatNumber(cost - game.state.dollars)} $`, 'bad');
      sound.play('error');
    } else if (res.reason === 'space') {
      sound.play('error');
      const locked = lockedDistrictAt(cell.cellX, cell.cellZ);
      if (locked) districtTags.show(locked);
      toolbar.toast(locked || !game.isBuildable(cell.cellX, cell.cellZ) ? 'Ce quartier est encore fermé' : 'Pas assez de place ici', 'bad');
    }
  }
  toolbar.refresh(game);
  refreshHover();
}

const canvas = world.renderer.domElement;
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  pointerInside = true;
  refreshHover();
});
canvas.addEventListener('pointerleave', () => {
  pointerInside = false;
  refreshHover();
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 0) downAt = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  // Un clic (et non un glissé pour déplacer la vue) construit ou démolit.
  if (e.button === 0 && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6) act();
  downAt = null;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// ---------- Raccourcis clavier (liste complète dans src/ui/shortcuts.ts, aide avec H) ----------
const shortcutHelp = new ShortcutHelp(app);
/** Touches de déplacement de la vue tenues enfoncées (e.code : marche en AZERTY comme en QWERTY). */
const PAN_KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const held = new Set<string>();

/** Ferme la fenêtre du dessus ; renvoie false s'il n'y avait rien à fermer. */
function closeTop(): boolean {
  if (shortcutHelp.open) shortcutHelp.toggle(false);
  else if (franchise.open) franchise.toggle(false);
  else if (toolbar.catalogOpen) toolbar.toggleCatalog(false);
  else if (tool !== null) toolbar.select(null);
  else if (buildingCard.open) closeBuilding();
  else if (districtTags.open) districtTags.hide();
  else return false;
  return true;
}

window.addEventListener('keydown', (e) => {
  const el = e.target as HTMLElement;
  if (el.closest?.('textarea, input, select') || document.querySelector('dialog[open]')) return;
  // L'éditeur d'identité gère ses propres touches (Échap) : pas de raccourci du jeu derrière.
  if (identityEditor.open) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'D' && e.shiftKey) {
    toggleDebug();
    return;
  }
  if (e.key === 'Escape') {
    toolbar.toggleMenu(false);
    closeTop();
    return;
  }
  if (e.key === 'h' || e.key === 'H' || e.key === '?') {
    shortcutHelp.toggle();
    return;
  }
  // Fenêtre d'aide ouverte : les autres touches ne font rien derrière.
  if (shortcutHelp.open) return;

  if (franchise.open) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      franchise.cycleTab(e.key === 'ArrowRight' ? 1 : -1);
      e.preventDefault();
    } else if (e.key === 'j' || e.key === 'J') franchise.playNext();
    else if (e.key === 'f' || e.key === 'F') franchise.toggle(false);
    return;
  }

  if (PAN_KEYS[e.code]) {
    held.add(e.code);
    e.preventDefault();
    return;
  }
  const digit = /^(Digit|Numpad)([1-9])$/.exec(e.code);
  if (digit) {
    const b = BUILDINGS[Number(digit[2]) - 1];
    if (!b) return;
    if (!game.isUnlocked(b.id)) {
      toolbar.toast(`${b.name} : débloqué à ${formatNumber(b.unlockFans)} fans`, 'bad');
      sound.play('error');
      return;
    }
    toolbar.toggleCatalog(false);
    toolbar.select(tool === b.id ? null : b.id);
    return;
  }
  switch (e.key.toLowerCase()) {
    case 'b':
      toolbar.toggleCatalog();
      break;
    case 'r':
      rotation = (rotation + 1) % 4;
      refreshHover();
      break;
    case 'x':
      toolbar.toggleCatalog(false);
      toolbar.select(tool === 'demolish' ? null : 'demolish');
      break;
    case 'f':
      toolbar.toggleCatalog(false);
      franchise.toggle(true);
      break;
    case 'j':
      toolbar.toggleCatalog(false);
      openPreMatch();
      break;
    case 'm':
      toolbar.toggleMenu();
      break;
    case 'c': {
      const c = city.districtCenter('centre');
      world.focus(c.x, c.z);
      break;
    }
    case 'u':
      buildingCard.el.querySelector<HTMLButtonElement>(`[data-a=${e.shiftKey ? 'all' : 'one'}]:not(:disabled)`)?.click();
      break;
    case '+':
    case '=':
      world.zoomBy(1.15);
      break;
    case '-':
    case '_':
      world.zoomBy(1 / 1.15);
      break;
  }
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => held.clear());

/** Déplace la vue tant qu'une touche de direction est tenue (appelé à chaque image). */
function panWithKeys(dt: number): void {
  if (!held.size || franchise.open || shortcutHelp.open) return;
  let right = 0;
  let forward = 0;
  held.forEach((code) => {
    right += PAN_KEYS[code][0];
    forward += PAN_KEYS[code][1];
  });
  if (!right && !forward) return;
  const speed = 22 * dt; // unités 3D par seconde, à zoom 1
  world.pan(right * speed, forward * speed);
}
world.controls.addEventListener('change', refreshHover);
window.addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
});
setInterval(save, AUTOSAVE_MS);

let last = performance.now();
let acc = 0;
let uiAcc = 0;
function loop(now: number): void {
  // Pas de temps fixe : la simulation ne dépend pas du nombre d'images par seconde.
  const frameDt = Math.min((now - last) / 1000, 0.1);
  acc += Math.min((now - last) / 1000, 1) * speed;
  uiAcc += now - last;
  last = now;
  while (acc >= TICK) {
    game.tick(TICK);
    acc -= TICK;
  }
  // Une erreur dans l'interface ne doit jamais arrêter la boucle (le jeu se figerait).
  try {
    if (uiAcc > 200) {
      uiAcc = 0;
      toolbar.refresh(game);
      franchise.refresh();
      preMatch.refresh();
      districtTags.refresh();
      showEvents();
      if (tool && tool !== 'demolish') refreshHover();
      buildingCard.refresh(game);
      tutorial.update({ game, tool, catalogOpen: toolbar.catalogOpen, franchiseOpen: franchise.open, franchiseTab: franchise.currentTab, cardOpen: buildingCard.open });
    }
    // L'écran Franchise couvre la ville : on met la 3D en pause pour que l'interface reste fluide.
    const covered = franchise.open;
    if (covered !== cityPaused) {
      cityPaused = covered;
      if (!covered) world.invalidate();
    }
    if (covered) world.render(now, true);
    else {
      panWithKeys(frameDt);
      city.update(now);
      world.render(now);
      districtTags.place(world.camera, app.clientWidth, app.clientHeight);
      placeBuildingCard();
      placeBall();
    }
  } catch (err) {
    console.error(err);
  }
  requestAnimationFrame(loop);
}
let cityPaused = false;
requestAnimationFrame(loop);
