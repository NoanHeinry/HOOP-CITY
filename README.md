# Hoop City

City builder idle sur le thème du basket, en 3D low-poly isométrique, jouable dans le navigateur.

## Lancer le projet

```bash
npm install
npm run dev      # serveur de développement
npm test         # tests Vitest du noyau
npm run build    # version de production dans dist/
npm run build:essai # version d'essai avec le menu développeur
npm run package  # zip pour itch.io dans release/ (voir docs/itch-page.md)
npm run simulate # joueur automatique sur 100 h, rapport dans docs/simulation-100h.md
```

## Organisation

- `src/core/` : logique du jeu, sans affichage (grille, économie, temps)
- `src/data/` : données d'équilibrage (`buildings.json`)
- `src/save/` : sauvegarde versionnée, export et import
- `src/render/` : rendu Three.js (scène, lumières, bâtiments, textures)
- `src/audio/` : sons et musique générés avec Web Audio (aucun fichier)
- `src/ui/` : interface HTML par-dessus la scène
- `tests/` : tests du noyau
- `scripts/` : joueur automatique (équilibrage) et création du zip itch.io

## Avancement

- [x] J0 : prototype visuel
- [x] J1 : boucle idle (dollars, fans, achats, sauvegarde)
- [x] J2 : équipe, matchs, saison, gains hors ligne, prestige, objectifs
- [x] J3 : ville visuelle (quartiers du Port et du Campus, bonus de voisinage, cycle jour/nuit, foule, bateaux et voitures)
- [x] Matchs et saisons détaillés (inspirés de l'appli Parquet) : moteur action par action, box score, scénario, carte des tirs, statistiques de toute la ligue, course aux playoffs, tableau des playoffs, trophées individuels, palmarès et records
- [x] J4 (alpha) : draft annuelle, niveaux de bâtiments plafonnés par la ligue, entraînement limité par saison, économie réglée sur 100 h simulées, tutoriel, 24 succès, sons et musique, bouton « Donner mon avis », paquet itch.io
- [x] Gestion d'équipe (0.5) : salaires en part des revenus de la ville, plafond et taxe de luxe, contrats de 1 à 4 saisons et écran Contrats entre deux saisons, tactique (rythme, attaque, défense) contre le style de chaque adversaire, conseil du coach. Vérifié par `scripts/compare.sim.ts` (joueur naïf contre joueur malin, voir `docs/simulation-equipe.md`)
- [x] Ville et équipe liées (0.6) : 5 salles spécialisées (shoot, musculation, vidéo, récupération, formation) qui débloquent des séances d'entraînement ciblées et aident l'équipe, 4 boutiques de marques inventées (Panier Percé, Bitume, Semelle d'Or, Rétro 98) avec chacune son avantage, équipementier, avantage du terrain avec l'Arena, soirs de match après une victoire à domicile. Les 9 nouveaux bâtiments ont leurs étoiles, leurs évolutions et un effet ★3, et aident les terrains, gymnases et l'Arena voisins. Vérifié par `scripts/ville.sim.ts` (voir `docs/simulation-ville.md`)

## Menu développeur

Pour tester un ajout sans attendre : touche **²** (ou Maj + D) pour ouvrir le menu.
Argent, fans et trophées, une heure de production, quartiers débloqués, bâtiments au niveau max,
ballon d'or, folie des fans, fonder l'équipe, sauter l'attente, jouer un match, finir la saison,
saison suivante (draft automatique), changer de ligue, rendre les entraînements, vitesse du temps (pause à ×100).

Il n'existe qu'en mode développeur : `npm run dev`, une version `npm run build:essai`,
ou une adresse terminée par `#debug` (retenu dans le navigateur jusqu'à « Quitter le mode dev »).
La version `npm run build` publiée pour les joueurs ne l'affiche pas. Code : `src/core/dev.ts` et `src/ui/devMenu.ts`.

## Crédits

