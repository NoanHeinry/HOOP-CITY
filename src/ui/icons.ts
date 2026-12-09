import {
  Basketball, Beer, Coins, createElement, Crosshair, Download, Dumbbell, Flame, Footprints, GraduationCap, Hammer, Keyboard, Landmark, Lock, MessageSquareHeart, Moon,
  Palette, Pencil, Popcorn, RadioTower, RotateCcw, RotateCw, Settings, Shirt, Sparkles, Store, Sun, SunMoon, Sunset, Target, Trash2, TreePine, Trophy, Upload, Users,
  Video, Volleyball, Warehouse, Waves, X, type IconNode,
} from 'lucide';
import type { BuildingId } from '../data/buildings';

/** Icônes Lucide (licence ISC) converties en texte SVG pour les insérer dans le HTML. */
const svg = (node: IconNode, size = 20) => {
  const el = createElement(node);
  el.setAttribute('width', String(size));
  el.setAttribute('height', String(size));
  el.setAttribute('aria-hidden', 'true');
  return el.outerHTML;
};

export const ICON = {
  coins: (s?: number) => svg(Coins, s),
  fans: (s?: number) => svg(Users, s),
  hype: (s?: number) => svg(Flame, s),
  target: (s?: number) => svg(Target, s),
  trophy: (s?: number) => svg(Trophy, s),
  settings: (s?: number) => svg(Settings, s),
  build: (s?: number) => svg(Hammer, s),
  demolish: (s?: number) => svg(Trash2, s),
  lock: (s?: number) => svg(Lock, s),
  day: (s?: number) => svg(Sun, s),
  sunset: (s?: number) => svg(Sunset, s),
  night: (s?: number) => svg(Moon, s),
  download: (s?: number) => svg(Download, s),
  upload: (s?: number) => svg(Upload, s),
  reset: (s?: number) => svg(RotateCcw, s),
  keys: (s?: number) => svg(Keyboard, s),
  close: (s?: number) => svg(X, s),
  rotate: (s?: number) => svg(RotateCw, s),
  auto: (s?: number) => svg(SunMoon, s),
  sparkles: (s?: number) => svg(Sparkles, s),
  feedback: (s?: number) => svg(MessageSquareHeart, s),
  edit: (s?: number) => svg(Pencil, s),
  palette: (s?: number) => svg(Palette, s),
};

const BUILDING_ICONS: Record<BuildingId, IconNode> = {
  snack: Popcorn,
  playground: Basketball,
  shop: Shirt,
  bar: Beer,
  gym: Warehouse,
  radio: RadioTower,
  training: Dumbbell,
  arena: Landmark,
  tree: TreePine,
  shooting: Crosshair,
  weights: Dumbbell,
  video: Video,
  recovery: Waves,
  academy: GraduationCap,
  balls: Volleyball,
  street: Store,
  sneakers: Footprints,
  retro: Shirt,
};

export const buildingIcon = (id: BuildingId, size = 26) => svg(BUILDING_ICONS[id], size);
