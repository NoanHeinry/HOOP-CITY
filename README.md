# Hoop City

City builder idle sur le thème du basket, en 3D low-poly isométrique, jouable dans le navigateur.

## Lancer le projet

```bash
npm install
npm run dev      # serveur de développement
npm test         # tests Vitest du noyau
npm run build    # version de production dans dist/
```

## Organisation

- `src/core/` : logique du jeu, sans affichage (grille, économie, temps)
- `src/data/` : données d'équilibrage (`buildings.json`)
- `src/save/` : sauvegarde versionnée, export et import
- `src/render/` : rendu Three.js (scène, lumières, bâtiments, textures)
- `src/ui/` : interface HTML par-dessus la scène
- `tests/` : tests du noyau

## Avancement

- [x] J0 : prototype visuel
- [x] J1 : boucle idle (dollars, fans, achats, sauvegarde)
- [x] J2 : équipe, matchs, saison, gains hors ligne, prestige, objectifs
- [ ] J3 : ville visuelle (quartiers, adjacence, animations)

Mode debug : ajouter `#debug` à l'adresse, ou Maj + D.

## Crédits

- Personnages 3D : « Animated Characters Protagonists » de Kenney (www.kenney.nl), licence CC0. Fichiers dans `src/assets/characters/`.
