# Simulation de 100 h de jeu actif

Joueur automatique : achète le meilleur rapport production/prix, recrute, entraîne, suit le conseil du coach, gère ses contrats sous le plafond, débloque les quartiers, choisit à la draft, améliore ses bâtiments et déménage quand ça rapporte au moins la moitié des trophées déjà gagnés. Calcul : 68597 ms.

Achats : 67338, attente médiane entre deux achats : 0 s.

Réglages : prix × 1.25 par exemplaire, amélioration = prix de base × 6 × 1.4^(niveau − 1), production × 2 tous les 10 niveaux, 5 niveaux par ligue, 50,0 M fans pour le 1er trophée, 0.003 $/s par fan.

Le joueur automatique joue sans pause et sans hésiter : un humain mettra plutôt 1,5 à 2 fois plus de temps pour chaque étape.

## Étapes

| Moment | Étape |
|---|---|
| 0 min 00 | 1er bâtiment : Playground |
| 1 min 30 | 1er bâtiment : Stand de snacks |
| 2 min 40 | Équipe fondée |
| 3 min 10 | 1er bâtiment : Panier Percé |
| 4 min 10 | 1er bâtiment : Boutique de maillots |
| 4 min 10 | 1re victoire |
| 4 min 50 | 1er bâtiment : Gymnase |
| 5 min 10 | 1er bâtiment : Bar sportif |
| 6 min 10 | 1re amélioration de bâtiment |
| 7 min 20 | 1er bâtiment : Bitume |
| 8 min 00 | 1er bâtiment : Radio locale |
| 10 min 50 | Quartier débloqué : Le Port |
| 11 min 40 | 1er bâtiment : Salle de shoot |
| 12 min 00 | 1er bâtiment : Salle de musculation |
| 12 min 50 | 1er bâtiment : Semelle d'Or |
| 14 min 10 | 1re saison terminée |
| 16 min 40 | 1er bâtiment : Rétro 98 |
| 22 min 10 | 1er bâtiment : Arena |
| 22 min 10 | 1re arena |
| 26 min 20 | 1er titre |
| 26 min 20 | Montée en Ligue régionale |
| 29 min 00 | Quartier débloqué : Le Campus |
| 49 min 10 | Montée en Nationale B |
| 1 h 01 | Montée en Nationale A |
| 1 h 24 | Déménagement n° 1 |
| 1 h 24 | Tous les objectifs guidés |
| 1 h 38 | 1er bâtiment : Centre d'entraînement |
| 2 h 49 | Déménagement n° 2 |
| 3 h 56 | Déménagement n° 3 |
| 5 h 52 | Déménagement n° 4 |
| 7 h 40 | Montée en Ligue Urbaine de Basket |
| 8 h 07 | Déménagement n° 5 |
| 10 h 41 | Déménagement n° 6 |
| 13 h 56 | Déménagement n° 7 |
| 17 h 47 | Déménagement n° 8 |
| 23 h 00 | Déménagement n° 9 |
| 29 h 37 | Déménagement n° 10 |
| 39 h 03 | Déménagement n° 11 |
| 51 h 22 | Déménagement n° 12 |
| 68 h 39 | Déménagement n° 13 |
| 91 h 18 | Déménagement n° 14 |

## Heure par heure

| Heure | Achats | Plus longue attente | $/s | Fans | Ligue | Note | Trophées gagnés | Marketing | Déménagements | Bâtiments | Améliorations |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1698 | 1 min 30 | 156 k | 16,2 M | Nationale B | 64 | 0 | 0 | 0 | 135 | 1,57 k |
| 2 | 967 | 12 min 29 | 33,1 k | 2,39 M | Ligue de quartier | 50 | 1 | 1 | 1 | 93 | 2,44 k |
| 3 | 962 | 29 min 20 | 1,37 k | 54,6 k | Ligue de quartier | 45 | 2 | 1 | 2 | 57 | 3,31 k |
| 4 | 1812 | 3 min 30 | 247 | 6,25 k | Ligue de quartier | 41 | 3 | 1 | 3 | 38 | 5,00 k |
| 5 | 1184 | 20 min 19 | 607 k | 37,1 M | Ligue régionale | 62 | 3 | 1 | 3 | 135 | 6,09 k |
| 6 | 1384 | 28 min 30 | 1,06 k | 36,3 k | Ligue de quartier | 40 | 5 | 2 | 4 | 53 | 7,42 k |
| 7 | 1754 | 23 min 20 | 1,11 M | 65,8 M | Nationale B | 64 | 5 | 2 | 4 | 138 | 9,10 k |
| 8 | 1479 | 21 min 40 | 5,89 M | 383 M | Ligue Urbaine de Basket | 89 | 5 | 2 | 4 | 138 | 10,6 k |
| 9 | 1956 | 14 min 09 | 1,28 M | 80,8 M | Nationale B | 67 | 8 | 3 | 5 | 135 | 12,4 k |
| 10 | 615 | 45 min 00 | 7,06 M | 378 M | Nationale A | 82 | 8 | 3 | 5 | 135 | 13,0 k |
| 11 | 1556 | 33 min 50 | 59,9 k | 2,29 M | Ligue de quartier | 49 | 12 | 4 | 6 | 90 | 14,5 k |
| 12 | 1448 | 29 min 40 | 3,26 M | 138 M | Nationale B | 68 | 12 | 4 | 6 | 138 | 15,9 k |
| 13 | 1240 | 33 min 50 | 14,7 M | 692 M | Ligue Urbaine de Basket | 88 | 12 | 4 | 6 | 138 | 17,1 k |
| 14 | 1046 | 45 min 20 | 774 | 15,9 k | Ligue de quartier | 44 | 18 | 5 | 7 | 35 | 18,1 k |
| 15 | 1759 | 17 min 30 | 2,90 M | 109 M | Nationale B | 70 | 18 | 5 | 7 | 135 | 19,8 k |
| 16 | 1718 | 33 min 10 | 19,5 M | 753 M | Ligue Urbaine de Basket | 92 | 18 | 5 | 7 | 135 | 21,5 k |
| 17 | 671 | 2 min 10 | 54,0 M | 2,27 Md | Ligue Urbaine de Basket | 98 | 18 | 5 | 7 | 135 | 22,2 k |
| 18 | 732 | 2 min 20 | 38,9 k | 1,20 M | Ligue régionale | 47 | 27 | 6 | 8 | 90 | 22,8 k |
| 19 | 2106 | 18 min 49 | 6,58 M | 322 M | Nationale A | 82 | 27 | 6 | 8 | 138 | 24,9 k |
| 20 | 1222 | 42 min 00 | 36,3 M | 1,29 Md | Ligue Urbaine de Basket | 95 | 27 | 6 | 8 | 138 | 26,1 k |
| 21 | 816 | 2 min 20 | 76,9 M | 3,36 Md | Ligue Urbaine de Basket | 101 | 27 | 6 | 8 | 138 | 26,9 k |
| 22 | 296 | 3 min 00 | 100 M | 6,31 Md | Ligue Urbaine de Basket | 105 | 27 | 6 | 8 | 138 | 27,2 k |
| 23 | 213 | 3 min 40 | 124 M | 9,79 Md | Ligue Urbaine de Basket | 106 | 27 | 6 | 8 | 138 | 27,4 k |
| 24 | 2451 | 17 min 19 | 12,4 M | 363 M | Nationale A | 80 | 41 | 7 | 9 | 135 | 29,8 k |
| 25 | 1649 | 18 min 00 | 48,9 M | 1,77 Md | Ligue Urbaine de Basket | 94 | 41 | 7 | 9 | 135 | 31,4 k |
| 26 | 502 | 2 min 10 | 139 M | 4,51 Md | Ligue Urbaine de Basket | 97 | 41 | 7 | 9 | 135 | 31,9 k |
| 27 | 398 | 2 min 00 | 236 M | 8,59 Md | Ligue Urbaine de Basket | 98 | 41 | 7 | 9 | 135 | 32,3 k |
| 28 | 227 | 2 min 30 | 358 M | 13,1 Md | Ligue Urbaine de Basket | 99 | 41 | 7 | 9 | 135 | 32,5 k |
| 29 | 206 | 2 min 40 | 462 M | 18,3 Md | Ligue Urbaine de Basket | 101 | 41 | 7 | 9 | 135 | 32,7 k |
| 30 | 1284 | 6 min 30 | 1,45 M | 31,8 M | Ligue régionale | 61 | 62 | 8 | 10 | 138 | 33,9 k |
| 31 | 1250 | 32 min 09 | 20,0 M | 563 M | Nationale A | 78 | 62 | 8 | 10 | 138 | 35,1 k |
| 32 | 1792 | 33 min 00 | 74,8 M | 2,21 Md | Ligue Urbaine de Basket | 94 | 62 | 8 | 10 | 138 | 36,9 k |
| 33 | 555 | 1 min 50 | 163 M | 5,68 Md | Ligue Urbaine de Basket | 95 | 62 | 8 | 10 | 138 | 37,5 k |
| 34 | 372 | 1 min 50 | 329 M | 10,2 Md | Ligue Urbaine de Basket | 96 | 62 | 8 | 10 | 138 | 37,9 k |
| 35 | 228 | 2 min 20 | 497 M | 15,4 Md | Ligue Urbaine de Basket | 97 | 62 | 8 | 10 | 138 | 38,1 k |
| 36 | 136 | 5 min 00 | 675 M | 21,6 Md | Ligue Urbaine de Basket | 98 | 62 | 8 | 10 | 138 | 38,2 k |
| 37 | 176 | 5 min 40 | 793 M | 29,3 Md | Ligue Urbaine de Basket | 101 | 62 | 8 | 10 | 138 | 38,4 k |
| 38 | 135 | 6 min 50 | 920 M | 37,6 Md | Ligue Urbaine de Basket | 102 | 62 | 8 | 10 | 138 | 38,5 k |
| 39 | 108 | 1 min 30 | 983 M | 47,4 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 138 | 38,6 k |
| 40 | 2523 | 17 min 29 | 17,5 M | 430 M | Nationale A | 79 | 93 | 10 | 11 | 138 | 41,0 k |
| 41 | 1829 | 21 min 40 | 97,8 M | 2,50 Md | Ligue Urbaine de Basket | 93 | 93 | 10 | 11 | 138 | 42,9 k |
| 42 | 650 | 1 min 30 | 271 M | 6,93 Md | Ligue Urbaine de Basket | 95 | 93 | 10 | 11 | 138 | 43,5 k |
| 43 | 327 | 2 min 00 | 408 M | 12,4 Md | Ligue Urbaine de Basket | 95 | 93 | 10 | 11 | 138 | 43,8 k |
| 44 | 253 | 3 min 00 | 753 M | 18,9 Md | Ligue Urbaine de Basket | 96 | 93 | 10 | 11 | 138 | 44,1 k |
| 45 | 172 | 4 min 40 | 980 M | 27,6 Md | Ligue Urbaine de Basket | 98 | 93 | 10 | 11 | 138 | 44,3 k |
| 46 | 180 | 4 min 50 | 1,23 Md | 37,5 Md | Ligue Urbaine de Basket | 97 | 93 | 10 | 11 | 138 | 44,4 k |
| 47 | 150 | 4 min 50 | 1,74 Md | 49,9 Md | Ligue Urbaine de Basket | 98 | 93 | 10 | 11 | 138 | 44,6 k |
| 48 | 180 | 4 min 00 | 2,15 Md | 63,1 Md | Ligue Urbaine de Basket | 99 | 93 | 10 | 11 | 138 | 44,8 k |
| 49 | 105 | 5 min 20 | 2,51 Md | 76,8 Md | Ligue Urbaine de Basket | 100 | 93 | 10 | 11 | 138 | 44,9 k |
| 50 | 90 | 6 min 10 | 2,70 Md | 90,8 Md | Ligue Urbaine de Basket | 101 | 93 | 10 | 11 | 138 | 45,0 k |
| 51 | 81 | 6 min 29 | 2,71 Md | 105 Md | Ligue Urbaine de Basket | 103 | 93 | 10 | 11 | 138 | 45,0 k |
| 52 | 1887 | 11 min 09 | 5,46 M | 139 M | Nationale B | 72 | 140 | 12 | 12 | 138 | 46,8 k |
| 53 | 1490 | 34 min 30 | 62,7 M | 1,33 Md | Ligue Urbaine de Basket | 94 | 140 | 12 | 12 | 138 | 48,3 k |
| 54 | 1474 | 10 min 10 | 281 M | 5,95 Md | Ligue Urbaine de Basket | 95 | 140 | 12 | 12 | 138 | 49,8 k |
| 55 | 435 | 1 min 40 | 572 M | 12,4 Md | Ligue Urbaine de Basket | 95 | 140 | 12 | 12 | 138 | 50,2 k |
| 56 | 253 | 3 min 50 | 894 M | 20,4 Md | Ligue Urbaine de Basket | 96 | 140 | 12 | 12 | 138 | 50,4 k |
| 57 | 277 | 3 min 30 | 1,28 Md | 31,1 Md | Ligue Urbaine de Basket | 97 | 140 | 12 | 12 | 138 | 50,7 k |
| 58 | 176 | 4 min 10 | 1,75 Md | 44,0 Md | Ligue Urbaine de Basket | 99 | 140 | 12 | 12 | 138 | 50,9 k |
| 59 | 177 | 4 min 40 | 2,24 Md | 59,0 Md | Ligue Urbaine de Basket | 100 | 140 | 12 | 12 | 138 | 51,1 k |
| 60 | 122 | 5 min 00 | 2,74 Md | 74,9 Md | Ligue Urbaine de Basket | 100 | 140 | 12 | 12 | 138 | 51,2 k |
| 61 | 104 | 5 min 40 | 3,12 Md | 91,3 Md | Ligue Urbaine de Basket | 102 | 140 | 12 | 12 | 138 | 51,3 k |
| 62 | 94 | 7 min 00 | 3,27 Md | 108 Md | Ligue Urbaine de Basket | 103 | 140 | 12 | 12 | 138 | 51,4 k |
| 63 | 60 | 2 min 20 | 3,83 Md | 126 Md | Ligue Urbaine de Basket | 103 | 140 | 12 | 12 | 138 | 51,5 k |
| 64 | 98 | 5 min 30 | 4,42 Md | 144 Md | Ligue Urbaine de Basket | 103 | 140 | 12 | 12 | 138 | 51,6 k |
| 65 | 47 | 7 min 20 | 3,97 Md | 164 Md | Ligue Urbaine de Basket | 105 | 140 | 12 | 12 | 138 | 51,6 k |
| 66 | 71 | 8 min 10 | 3,76 Md | 184 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 138 | 51,7 k |
| 67 | 9 | 21 min 30 | 4,13 Md | 205 Md | Ligue Urbaine de Basket | 106 | 140 | 12 | 12 | 138 | 51,7 k |
| 68 | 16 | 19 min 50 | 4,72 Md | 229 Md | Ligue Urbaine de Basket | 106 | 140 | 12 | 12 | 138 | 51,7 k |
| 69 | 1271 | 6 min 30 | 3,78 M | 48,8 M | Ligue régionale | 63 | 210 | 16 | 13 | 138 | 52,8 k |
| 70 | 1860 | 20 min 50 | 75,5 M | 1,35 Md | Ligue Urbaine de Basket | 92 | 210 | 16 | 13 | 138 | 54,7 k |
| 71 | 1604 | 46 min 40 | 274 M | 5,03 Md | Ligue Urbaine de Basket | 95 | 210 | 16 | 13 | 138 | 56,3 k |
| 72 | 619 | 1 min 20 | 767 M | 13,2 Md | Ligue Urbaine de Basket | 96 | 210 | 16 | 13 | 138 | 56,9 k |
| 73 | 329 | 3 min 00 | 1,33 Md | 24,2 Md | Ligue Urbaine de Basket | 97 | 210 | 16 | 13 | 138 | 57,2 k |
| 74 | 228 | 3 min 10 | 1,98 Md | 38,7 Md | Ligue Urbaine de Basket | 99 | 210 | 16 | 13 | 138 | 57,5 k |
| 75 | 214 | 3 min 30 | 2,45 Md | 57,4 Md | Ligue Urbaine de Basket | 102 | 210 | 16 | 13 | 138 | 57,7 k |
| 76 | 173 | 4 min 20 | 3,11 Md | 77,2 Md | Ligue Urbaine de Basket | 102 | 210 | 16 | 13 | 138 | 57,9 k |
| 77 | 122 | 4 min 40 | 3,58 Md | 97,8 Md | Ligue Urbaine de Basket | 104 | 210 | 16 | 13 | 138 | 58,0 k |
| 78 | 92 | 6 min 20 | 4,02 Md | 119 Md | Ligue Urbaine de Basket | 105 | 210 | 16 | 13 | 138 | 58,1 k |
| 79 | 80 | 1 min 50 | 4,17 Md | 141 Md | Ligue Urbaine de Basket | 105 | 210 | 16 | 13 | 138 | 58,2 k |
| 80 | 74 | 7 min 30 | 4,29 Md | 165 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 138 | 58,2 k |
| 81 | 72 | 2 min 20 | 4,90 Md | 190 Md | Ligue Urbaine de Basket | 105 | 210 | 16 | 13 | 138 | 58,3 k |
| 82 | 41 | 12 min 39 | 5,59 Md | 215 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 138 | 58,3 k |
| 83 | 18 | 16 min 00 | 6,48 Md | 245 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 138 | 58,4 k |
| 84 | 54 | 3 min 20 | 7,19 Md | 276 Md | Ligue Urbaine de Basket | 105 | 210 | 16 | 13 | 138 | 58,4 k |
| 85 | 93 | 10 min 50 | 8,09 Md | 309 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 138 | 58,5 k |
| 86 | 39 | 14 min 40 | 8,63 Md | 343 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 138 | 58,5 k |
| 87 | 87 | 3 min 30 | 9,58 Md | 378 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 138 | 58,6 k |
| 88 | 31 | 16 min 19 | 10,5 Md | 414 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 138 | 58,7 k |
| 89 | 38 | 16 min 20 | 11,6 Md | 451 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 138 | 58,7 k |
| 90 | 25 | 3 min 30 | 12,7 Md | 492 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 138 | 58,7 k |
| 91 | 73 | 10 min 29 | 13,9 Md | 537 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 138 | 58,8 k |
| 92 | 1875 | 14 min 29 | 19,7 M | 274 M | Nationale B | 63 | 315 | 20 | 14 | 138 | 60,5 k |
| 93 | 1845 | 32 min 20 | 155 M | 2,23 Md | Ligue Urbaine de Basket | 87 | 315 | 20 | 14 | 138 | 62,4 k |
| 94 | 1475 | 10 min 10 | 699 M | 10,1 Md | Ligue Urbaine de Basket | 94 | 315 | 20 | 14 | 138 | 63,9 k |
| 95 | 365 | 2 min 20 | 1,62 Md | 22,4 Md | Ligue Urbaine de Basket | 94 | 315 | 20 | 14 | 138 | 64,2 k |
| 96 | 332 | 2 min 40 | 2,69 Md | 40,4 Md | Ligue Urbaine de Basket | 95 | 315 | 20 | 14 | 138 | 64,6 k |
| 97 | 293 | 3 min 00 | 4,52 Md | 63,2 Md | Ligue Urbaine de Basket | 96 | 315 | 20 | 14 | 138 | 64,8 k |
| 98 | 198 | 3 min 10 | 5,60 Md | 88,1 Md | Ligue Urbaine de Basket | 97 | 315 | 20 | 14 | 138 | 65,0 k |
| 99 | 143 | 3 min 40 | 7,64 Md | 115 Md | Ligue Urbaine de Basket | 96 | 315 | 20 | 14 | 138 | 65,2 k |
| 100 | 142 | 3 min 50 | 9,53 Md | 144 Md | Ligue Urbaine de Basket | 98 | 315 | 20 | 14 | 138 | 65,3 k |
