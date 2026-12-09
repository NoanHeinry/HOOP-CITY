# Progression : étoiles des bâtiments (simulation)

Mesures faites avec le joueur automatique (`scripts/autoplay.ts`), version 0.5 contre version avec étoiles.
Relancer : `npm run simulate` (100 h, `docs/simulation-100h.md`), `npx vitest run --config vitest.sim.config.ts scripts/baseline.sim.ts` (parts de production, 12 h) et `scripts/place.sim.ts` (valeur du placement).

| Mesure | Version 0.5 | Avec les étoiles | Objectif |
|---|---|---|---|
| Achats par heure (moyenne sur 100 h) | 800 à 1 500 | 228 | 100 à 300 |
| Heures où l'attente dépasse 10 min (sur 100) | presque toutes (20 à 57 min) | 33, dont 22 en fin de partie (Ligue Urbaine, au moment de déménager) | 10 min au plus |
| Production perdue sans snacks, playgrounds et boutiques | 3 % (leur propre production) | 35 à 59 % (voisinage compris) | 20 % au moins |
| Part de la billetterie dans l'argent | 60 à 90 % | 9 à 17 % | 50 % au plus |
| Placement réfléchi contre hasard (même ville, mêmes niveaux) | non mesuré | +21 à +46 % (joueur automatique), +36 à +61 % (ville optimisée) | +40 % |
| 1re étoile | sans objet | 8 min 30 | avant 10 min |
| 1er Monument (★4) | sans objet | 8 h 51 | entre 5 et 10 h |
| 1er déménagement | 1 h 22 | 1 h 05 | 1 h à 1 h 30 |

## Ce qui a changé

- **Étoiles** aux niveaux 10, 25, 50 et 100 : production × 2, nouveau nom, nouveau look (fanion, panneau sur le toit ou gradins, bandeau lumineux et projecteurs, trophée doré).
  Chaque étoile verse une prime d'inauguration (10 min de production du bâtiment).
- **Niveau max par ligue** : 24 / 49 / 74 / 99, puis sans limite en Ligue Urbaine. Monter de ligue ouvre l'étoile suivante.
  Prix d'un niveau : prix de base × 10 × 1,15^(niveau − 1).
- **Voisinage** : chaque voisin compte (plus seulement un par type), le bonus d'un voisin grandit de +50 % par étoile,
  un ensemble complet (tous les voisins favorables) donne +100 %, et certains voisins gênent (bar près d'un playground ou d'un centre d'entraînement, snack près d'une boutique).
- **Billetterie** : seuls les fans assis paient. Places : 500 de base, puis playgrounds, bars, gymnases et arenas (× leur niveau).
- **Ballons d'or** toutes les 2 à 4 min (25 s pour cliquer) : 2 min de production, des fans, ou production × 2 pendant 30 s.
- **Album** (gardé après un déménagement) : +10 % par colonne complète, +5 % pour un bâtiment à ★4, et son premier exemplaire arrive à ★ dans les villes suivantes.
- **Effets à ★3** : snack × 2 les soirs de victoire à domicile, playground +1 de progression aux moins de 24 ans, boutique +5 % par titre,
  bar +20 % de hype, gymnase +1 séance, radio +25 % de fans par match, centre d'entraînement +1 à la note, arena +20 % de récompense par match.
  Le bonus de la radio grandit aussi de 25 % par étoile.

## Limites connues

- En fin de partie (au-delà de 55 h), la ville plafonne avant que le joueur automatique ne déménage : de longues attentes, le signal qu'il faut déménager.
- Le joueur automatique place ses bâtiments un par un, sans réorganiser : un humain qui planifie fait mieux (ville optimisée : jusqu'à +61 %).
- Déplacer un bâtiment sans perdre ses niveaux n'existe pas encore : ce serait utile maintenant que l'emplacement compte.
