# Simulation de 100 h de jeu actif

Joueur automatique : achète le meilleur rapport production/prix, recrute, entraîne, débloque les quartiers, choisit à la draft améliore ses bâtiments et déménage quand ça rapporte au moins la moitié des trophées déjà gagnés. Calcul : 23643 ms.

Achats : 60172, attente médiane entre deux achats : 0 s.

Réglages : prix × 1.25 par exemplaire, amélioration = prix de base × 6 × 1.4^(niveau − 1), production × 2 tous les 10 niveaux, 5 niveaux par ligue, 50,0 M fans pour le 1er trophée, 0.003 $/s par fan.

Le joueur automatique joue sans pause et sans hésiter : un humain mettra plutôt 1,5 à 2 fois plus de temps pour chaque étape.

## Étapes

| Moment | Étape |
|---|---|
| 0 min 00 | 1er bâtiment : Playground |
| 1 min 30 | 1er bâtiment : Stand de snacks |
| 2 min 50 | Équipe fondée |
| 4 min 10 | 1er bâtiment : Boutique de maillots |
| 4 min 10 | 1re victoire |
| 4 min 50 | 1er bâtiment : Gymnase |
| 5 min 20 | 1er bâtiment : Bar sportif |
| 6 min 40 | 1re amélioration de bâtiment |
| 9 min 40 | 1er bâtiment : Radio locale |
| 11 min 50 | Quartier débloqué : Le Port |
| 14 min 50 | 1re saison terminée |
| 14 min 50 | 1er titre |
| 14 min 50 | Montée en Ligue régionale |
| 15 min 40 | 1er bâtiment : Centre d'entraînement |
| 35 min 10 | Quartier débloqué : Le Campus |
| 35 min 20 | 1er bâtiment : Arena |
| 35 min 20 | 1re arena |
| 37 min 40 | Montée en Nationale B |
| 1 h 12 | Montée en Nationale A |
| 1 h 23 | Déménagement n° 1 |
| 1 h 23 | Tous les objectifs guidés |
| 2 h 43 | Déménagement n° 2 |
| 3 h 49 | Déménagement n° 3 |
| 5 h 37 | Montée en Ligue Urbaine de Basket |
| 5 h 43 | Déménagement n° 4 |
| 8 h 09 | Déménagement n° 5 |
| 10 h 37 | Déménagement n° 6 |
| 14 h 00 | Déménagement n° 7 |
| 17 h 41 | Déménagement n° 8 |
| 22 h 35 | Déménagement n° 9 |
| 29 h 13 | Déménagement n° 10 |
| 37 h 34 | Déménagement n° 11 |
| 48 h 42 | Déménagement n° 12 |
| 64 h 34 | Déménagement n° 13 |
| 83 h 10 | Déménagement n° 14 |

## Heure par heure

| Heure | Achats | Plus longue attente | $/s | Fans | Ligue | Note | Trophées gagnés | Marketing | Déménagements | Bâtiments | Améliorations |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1555 | 1 min 30 | 158 k | 12,9 M | Nationale B | 70 | 0 | 0 | 0 | 126 | 1,43 k |
| 2 | 920 | 8 min 49 | 22,1 k | 1,86 M | Ligue de quartier | 52 | 1 | 1 | 1 | 96 | 2,25 k |
| 3 | 1457 | 21 min 20 | 3,11 k | 192 k | Ligue régionale | 48 | 2 | 1 | 2 | 71 | 3,61 k |
| 4 | 1834 | 0 min 40 | 728 | 36,1 k | Ligue de quartier | 44 | 3 | 1 | 3 | 46 | 5,35 k |
| 5 | 1458 | 12 min 50 | 655 k | 48,9 M | Nationale B | 66 | 3 | 1 | 3 | 121 | 6,73 k |
| 6 | 1202 | 19 min 40 | 4,29 k | 215 k | Ligue de quartier | 47 | 5 | 2 | 4 | 70 | 7,86 k |
| 7 | 1342 | 13 min 20 | 1,25 M | 82,3 M | Nationale B | 72 | 5 | 2 | 4 | 123 | 9,15 k |
| 8 | 535 | 38 min 30 | 5,66 M | 372 M | Nationale A | 83 | 5 | 2 | 4 | 123 | 9,69 k |
| 9 | 2074 | 33 min 30 | 990 k | 63,1 M | Nationale B | 73 | 8 | 3 | 5 | 118 | 11,6 k |
| 10 | 515 | 35 min 20 | 6,54 M | 404 M | Nationale A | 84 | 8 | 3 | 5 | 118 | 12,2 k |
| 11 | 1377 | 34 min 10 | 22,1 k | 1,44 M | Ligue de quartier | 47 | 12 | 4 | 6 | 88 | 13,4 k |
| 12 | 765 | 49 min 10 | 1,07 M | 44,3 M | Nationale B | 69 | 12 | 4 | 6 | 124 | 14,2 k |
| 13 | 1455 | 21 min 10 | 10,4 M | 553 M | Ligue Urbaine de Basket | 97 | 12 | 4 | 6 | 124 | 15,6 k |
| 14 | 1055 | 4 min 40 | 41,5 M | 1,79 Md | Ligue Urbaine de Basket | 104 | 12 | 4 | 6 | 124 | 16,7 k |
| 15 | 1578 | 16 min 00 | 2,85 M | 116 M | Nationale B | 70 | 18 | 5 | 7 | 121 | 18,1 k |
| 16 | 1040 | 22 min 00 | 18,5 M | 804 M | Ligue Urbaine de Basket | 89 | 18 | 5 | 7 | 121 | 19,2 k |
| 17 | 1093 | 13 min 20 | 56,1 M | 2,31 Md | Ligue Urbaine de Basket | 99 | 18 | 5 | 7 | 121 | 20,3 k |
| 18 | 642 | 2 min 00 | 33,4 k | 1,88 M | Ligue de quartier | 48 | 27 | 6 | 8 | 83 | 20,8 k |
| 19 | 1184 | 21 min 30 | 4,74 M | 171 M | Nationale B | 73 | 27 | 6 | 8 | 121 | 22,0 k |
| 20 | 1030 | 26 min 49 | 29,1 M | 1,06 Md | Ligue Urbaine de Basket | 93 | 27 | 6 | 8 | 121 | 23,0 k |
| 21 | 1245 | 32 min 00 | 95,1 M | 3,44 Md | Ligue Urbaine de Basket | 100 | 27 | 6 | 8 | 121 | 24,3 k |
| 22 | 343 | 1 min 50 | 198 M | 7,17 Md | Ligue Urbaine de Basket | 103 | 27 | 6 | 8 | 121 | 24,6 k |
| 23 | 1243 | 3 min 29 | 932 k | 30,8 M | Ligue régionale | 71 | 41 | 7 | 9 | 118 | 25,7 k |
| 24 | 1995 | 14 min 00 | 23,7 M | 907 M | Ligue Urbaine de Basket | 97 | 41 | 7 | 9 | 118 | 27,7 k |
| 25 | 695 | 1 min 50 | 77,5 M | 2,87 Md | Ligue Urbaine de Basket | 100 | 41 | 7 | 9 | 118 | 28,4 k |
| 26 | 394 | 1 min 50 | 172 M | 6,39 Md | Ligue Urbaine de Basket | 103 | 41 | 7 | 9 | 118 | 28,8 k |
| 27 | 278 | 2 min 10 | 292 M | 10,8 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 118 | 29,1 k |
| 28 | 199 | 2 min 50 | 420 M | 15,5 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 118 | 29,3 k |
| 29 | 95 | 6 min 00 | 562 M | 20,6 Md | Ligue Urbaine de Basket | 106 | 41 | 7 | 9 | 118 | 29,4 k |
| 30 | 2175 | 9 min 10 | 8,80 M | 269 M | Nationale A | 84 | 62 | 8 | 10 | 124 | 31,4 k |
| 31 | 1050 | 31 min 10 | 54,3 M | 1,71 Md | Ligue Urbaine de Basket | 99 | 62 | 8 | 10 | 124 | 32,5 k |
| 32 | 972 | 22 min 00 | 165 M | 5,27 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 124 | 33,5 k |
| 33 | 390 | 1 min 50 | 329 M | 10,4 Md | Ligue Urbaine de Basket | 105 | 62 | 8 | 10 | 124 | 33,8 k |
| 34 | 229 | 2 min 20 | 507 M | 16,1 Md | Ligue Urbaine de Basket | 105 | 62 | 8 | 10 | 124 | 34,1 k |
| 35 | 114 | 5 min 00 | 713 M | 22,5 Md | Ligue Urbaine de Basket | 105 | 62 | 8 | 10 | 124 | 34,2 k |
| 36 | 159 | 4 min 30 | 1,00 Md | 31,5 Md | Ligue Urbaine de Basket | 105 | 62 | 8 | 10 | 124 | 34,3 k |
| 37 | 147 | 5 min 10 | 1,33 Md | 41,7 Md | Ligue Urbaine de Basket | 105 | 62 | 8 | 10 | 124 | 34,5 k |
| 38 | 1307 | 6 min 20 | 2,32 M | 59,5 M | Nationale B | 83 | 93 | 10 | 11 | 116 | 35,7 k |
| 39 | 2122 | 10 min 40 | 60,5 M | 1,66 Md | Ligue Urbaine de Basket | 100 | 93 | 10 | 11 | 116 | 37,8 k |
| 40 | 515 | 1 min 20 | 201 M | 5,57 Md | Ligue Urbaine de Basket | 105 | 93 | 10 | 11 | 116 | 38,3 k |
| 41 | 376 | 1 min 30 | 426 M | 11,7 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 38,7 k |
| 42 | 258 | 2 min 00 | 637 M | 18,5 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 39,0 k |
| 43 | 76 | 4 min 10 | 935 M | 27,0 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 39,0 k |
| 44 | 195 | 3 min 50 | 1,34 Md | 38,5 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 39,2 k |
| 45 | 116 | 4 min 10 | 1,82 Md | 51,7 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 39,3 k |
| 46 | 143 | 4 min 10 | 2,37 Md | 66,9 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 39,5 k |
| 47 | 111 | 4 min 30 | 2,94 Md | 82,7 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 39,6 k |
| 48 | 95 | 5 min 10 | 3,54 Md | 98,8 Md | Ligue Urbaine de Basket | 106 | 93 | 10 | 11 | 116 | 39,7 k |
| 49 | 1144 | 4 min 40 | 1,01 M | 19,5 M | Ligue régionale | 77 | 140 | 12 | 12 | 121 | 40,7 k |
| 50 | 2373 | 10 min 30 | 63,8 M | 1,48 Md | Ligue Urbaine de Basket | 106 | 140 | 12 | 12 | 121 | 43,1 k |
| 51 | 716 | 1 min 10 | 258 M | 6,07 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 43,8 k |
| 52 | 395 | 1 min 30 | 557 M | 13,1 Md | Ligue Urbaine de Basket | 106 | 140 | 12 | 12 | 121 | 44,2 k |
| 53 | 211 | 3 min 50 | 896 M | 21,0 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 44,4 k |
| 54 | 166 | 3 min 30 | 1,31 Md | 32,5 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 44,6 k |
| 55 | 177 | 3 min 40 | 1,98 Md | 46,4 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 44,8 k |
| 56 | 179 | 3 min 50 | 2,57 Md | 63,2 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 44,9 k |
| 57 | 140 | 4 min 00 | 3,30 Md | 80,6 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,1 k |
| 58 | 104 | 4 min 30 | 4,05 Md | 98,6 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,2 k |
| 59 | 83 | 5 min 10 | 4,83 Md | 117 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,3 k |
| 60 | 84 | 6 min 00 | 5,63 Md | 135 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,3 k |
| 61 | 88 | 7 min 00 | 6,45 Md | 154 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,4 k |
| 62 | 18 | 13 min 10 | 7,37 Md | 175 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,4 k |
| 63 | 8 | 11 min 30 | 8,44 Md | 200 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,5 k |
| 64 | 64 | 10 min 30 | 9,69 Md | 228 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 45,5 k |
| 65 | 1448 | 9 min 10 | 5,50 M | 96,3 M | Nationale B | 85 | 210 | 16 | 13 | 124 | 46,8 k |
| 66 | 2339 | 10 min 30 | 165 M | 3,01 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 49,2 k |
| 67 | 826 | 1 min 00 | 612 M | 11,2 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 50,0 k |
| 68 | 320 | 3 min 00 | 1,17 Md | 21,4 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 50,3 k |
| 69 | 249 | 2 min 40 | 2,04 Md | 37,2 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 50,6 k |
| 70 | 229 | 2 min 50 | 3,16 Md | 57,3 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 50,8 k |
| 71 | 157 | 3 min 00 | 4,22 Md | 80,2 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,0 k |
| 72 | 162 | 3 min 30 | 5,48 Md | 104 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,1 k |
| 73 | 135 | 4 min 00 | 6,80 Md | 128 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,3 k |
| 74 | 93 | 4 min 30 | 8,15 Md | 153 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,4 k |
| 75 | 34 | 9 min 50 | 9,67 Md | 180 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,4 k |
| 76 | 9 | 8 min 40 | 11,5 Md | 213 Md | Ligue Urbaine de Basket | 105 | 210 | 16 | 13 | 124 | 51,4 k |
| 77 | 146 | 7 min 30 | 13,7 Md | 252 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,5 k |
| 78 | 24 | 9 min 00 | 16,1 Md | 294 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,6 k |
| 79 | 117 | 9 min 40 | 18,5 Md | 338 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,7 k |
| 80 | 32 | 9 min 20 | 19,9 Md | 383 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,7 k |
| 81 | 70 | 2 min 20 | 23,8 Md | 434 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,8 k |
| 82 | 82 | 9 min 50 | 25,6 Md | 487 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,9 k |
| 83 | 37 | 9 min 10 | 28,6 Md | 542 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 124 | 51,9 k |
| 84 | 2258 | 10 min 30 | 45,3 M | 692 M | Ligue Urbaine de Basket | 101 | 315 | 20 | 14 | 124 | 54,0 k |
| 85 | 2105 | 10 min 30 | 490 M | 7,55 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 56,1 k |
| 86 | 507 | 1 min 40 | 1,22 Md | 18,8 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 56,6 k |
| 87 | 260 | 2 min 30 | 2,35 Md | 36,1 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 56,9 k |
| 88 | 223 | 2 min 30 | 3,94 Md | 60,0 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 57,1 k |
| 89 | 257 | 2 min 30 | 5,74 Md | 86,9 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 57,4 k |
| 90 | 116 | 3 min 20 | 7,24 Md | 115 Md | Ligue Urbaine de Basket | 105 | 315 | 20 | 14 | 124 | 57,5 k |
| 91 | 140 | 3 min 50 | 9,09 Md | 143 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 57,6 k |
| 92 | 68 | 8 min 20 | 11,1 Md | 174 Md | Ligue Urbaine de Basket | 105 | 315 | 20 | 14 | 124 | 57,7 k |
| 93 | 56 | 7 min 20 | 13,6 Md | 213 Md | Ligue Urbaine de Basket | 105 | 315 | 20 | 14 | 124 | 57,8 k |
| 94 | 114 | 7 min 40 | 16,7 Md | 258 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 57,9 k |
| 95 | 87 | 7 min 10 | 19,9 Md | 307 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 58,0 k |
| 96 | 68 | 8 min 10 | 23,4 Md | 359 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 58,0 k |
| 97 | 57 | 6 min 40 | 27,3 Md | 417 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 58,1 k |
| 98 | 89 | 8 min 00 | 31,6 Md | 480 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 58,2 k |
| 99 | 73 | 7 min 40 | 33,8 Md | 543 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 58,3 k |
| 100 | 87 | 8 min 40 | 40,0 Md | 608 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 124 | 58,3 k |
