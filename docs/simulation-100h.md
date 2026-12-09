# Simulation de 100 h de jeu actif

Joueur automatique : achète le meilleur rapport production/prix, recrute, entraîne, suit le conseil du coach, gère ses contrats sous le plafond, débloque les quartiers, choisit à la draft, améliore ses bâtiments et déménage quand ça rapporte au moins la moitié des trophées déjà gagnés. Calcul : 25501 ms.

Achats : 61797, attente médiane entre deux achats : 0 s.

Réglages : prix × 1.25 par exemplaire, amélioration = prix de base × 6 × 1.4^(niveau − 1), production × 2 tous les 10 niveaux, 5 niveaux par ligue, 50,0 M fans pour le 1er trophée, 0.003 $/s par fan.

Le joueur automatique joue sans pause et sans hésiter : un humain mettra plutôt 1,5 à 2 fois plus de temps pour chaque étape.

## Étapes

| Moment | Étape |
|---|---|
| 0 min 00 | 1er bâtiment : Playground |
| 1 min 30 | 1er bâtiment : Stand de snacks |
| 2 min 40 | Équipe fondée |
| 4 min 10 | 1er bâtiment : Boutique de maillots |
| 4 min 10 | 1re victoire |
| 4 min 50 | 1er bâtiment : Gymnase |
| 5 min 20 | 1er bâtiment : Bar sportif |
| 6 min 50 | 1re amélioration de bâtiment |
| 10 min 10 | 1er bâtiment : Radio locale |
| 13 min 20 | 1re saison terminée |
| 17 min 20 | Quartier débloqué : Le Port |
| 24 min 40 | 1er bâtiment : Centre d'entraînement |
| 27 min 40 | 1er bâtiment : Arena |
| 27 min 40 | 1re arena |
| 49 min 10 | Quartier débloqué : Le Campus |
| 49 min 10 | 1er titre |
| 49 min 10 | Montée en Ligue régionale |
| 1 h 12 | Montée en Nationale B |
| 1 h 22 | Déménagement n° 1 |
| 1 h 22 | Tous les objectifs guidés |
| 2 h 38 | Déménagement n° 2 |
| 3 h 38 | Déménagement n° 3 |
| 5 h 28 | Déménagement n° 4 |
| 6 h 39 | Montée en Nationale A |
| 6 h 51 | Montée en Ligue Urbaine de Basket |
| 7 h 09 | Déménagement n° 5 |
| 9 h 51 | Déménagement n° 6 |
| 12 h 59 | Déménagement n° 7 |
| 16 h 27 | Déménagement n° 8 |
| 20 h 57 | Déménagement n° 9 |
| 25 h 56 | Déménagement n° 10 |
| 32 h 08 | Déménagement n° 11 |
| 41 h 09 | Déménagement n° 12 |
| 53 h 49 | Déménagement n° 13 |
| 69 h 13 | Déménagement n° 14 |
| 88 h 33 | Déménagement n° 15 |

## Heure par heure

| Heure | Achats | Plus longue attente | $/s | Fans | Ligue | Note | Trophées gagnés | Marketing | Déménagements | Bâtiments | Améliorations |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1034 | 13 min 40 | 140 k | 10,3 M | Ligue régionale | 56 | 0 | 0 | 0 | 121 | 913 |
| 2 | 944 | 9 min 59 | 36,5 k | 3,19 M | Ligue de quartier | 49 | 1 | 1 | 1 | 88 | 1,77 k |
| 3 | 1321 | 22 min 00 | 19,4 k | 1,21 M | Ligue régionale | 54 | 2 | 1 | 2 | 107 | 2,95 k |
| 4 | 799 | 18 min 20 | 16,1 k | 880 k | Ligue de quartier | 46 | 3 | 1 | 3 | 93 | 3,65 k |
| 5 | 1221 | 20 min 19 | 1,55 M | 116 M | Nationale B | 70 | 3 | 1 | 3 | 123 | 4,84 k |
| 6 | 1049 | 48 min 30 | 329 k | 16,2 M | Ligue régionale | 57 | 5 | 2 | 4 | 121 | 5,76 k |
| 7 | 1560 | 20 min 20 | 5,47 M | 328 M | Ligue Urbaine de Basket | 83 | 5 | 2 | 4 | 121 | 7,33 k |
| 8 | 417 | 33 min 59 | 215 k | 13,3 M | Ligue de quartier | 49 | 8 | 3 | 5 | 89 | 7,65 k |
| 9 | 1174 | 45 min 10 | 3,24 M | 194 M | Nationale B | 69 | 8 | 3 | 5 | 123 | 8,79 k |
| 10 | 1307 | 33 min 30 | 7,77 k | 210 k | Ligue de quartier | 44 | 12 | 4 | 6 | 70 | 10,0 k |
| 11 | 811 | 38 min 19 | 4,18 M | 170 M | Ligue régionale | 63 | 12 | 4 | 6 | 124 | 10,8 k |
| 12 | 1060 | 44 min 50 | 12,7 M | 620 M | Nationale A | 74 | 12 | 4 | 6 | 124 | 11,8 k |
| 13 | 1060 | 44 min 50 | 89 | 586 | Ligue de quartier | 40 | 18 | 5 | 7 | 18 | 12,9 k |
| 14 | 922 | 44 min 10 | 855 k | 24,3 M | Ligue régionale | 56 | 18 | 5 | 7 | 124 | 13,7 k |
| 15 | 1171 | 45 min 50 | 12,7 M | 368 M | Nationale A | 72 | 18 | 5 | 7 | 127 | 14,9 k |
| 16 | 1283 | 22 min 40 | 72,0 M | 2,14 Md | Ligue Urbaine de Basket | 92 | 18 | 5 | 7 | 127 | 16,2 k |
| 17 | 947 | 18 min 49 | 209 k | 9,69 M | Ligue de quartier | 45 | 27 | 6 | 8 | 86 | 17,0 k |
| 18 | 640 | 57 min 20 | 5,05 M | 142 M | Ligue régionale | 61 | 27 | 6 | 8 | 121 | 17,6 k |
| 19 | 1515 | 22 min 40 | 39,1 M | 1,12 Md | Ligue Urbaine de Basket | 86 | 27 | 6 | 8 | 121 | 19,1 k |
| 20 | 969 | 33 min 30 | 148 M | 4,30 Md | Ligue Urbaine de Basket | 95 | 27 | 6 | 8 | 121 | 20,1 k |
| 21 | 789 | 2 min 20 | 697 | 12,7 k | Ligue de quartier | 48 | 41 | 7 | 9 | 38 | 20,9 k |
| 22 | 2079 | 32 min 40 | 12,7 M | 389 M | Nationale A | 78 | 41 | 7 | 9 | 124 | 22,9 k |
| 23 | 1060 | 22 min 00 | 90,7 M | 2,80 Md | Ligue Urbaine de Basket | 94 | 41 | 7 | 9 | 124 | 23,9 k |
| 24 | 1002 | 42 min 30 | 228 M | 7,64 Md | Ligue Urbaine de Basket | 101 | 41 | 7 | 9 | 124 | 24,9 k |
| 25 | 414 | 2 min 00 | 348 M | 14,9 Md | Ligue Urbaine de Basket | 102 | 41 | 7 | 9 | 124 | 25,3 k |
| 26 | 300 | 2 min 30 | 3,38 k | 73,6 k | Ligue de quartier | 55 | 62 | 8 | 10 | 46 | 25,6 k |
| 27 | 2535 | 22 min 40 | 26,3 M | 669 M | Ligue Urbaine de Basket | 85 | 62 | 8 | 10 | 124 | 28,0 k |
| 28 | 1223 | 21 min 10 | 166 M | 4,32 Md | Ligue Urbaine de Basket | 94 | 62 | 8 | 10 | 124 | 29,3 k |
| 29 | 644 | 1 min 20 | 417 M | 11,6 Md | Ligue Urbaine de Basket | 97 | 62 | 8 | 10 | 124 | 29,9 k |
| 30 | 294 | 1 min 50 | 735 M | 20,0 Md | Ligue Urbaine de Basket | 96 | 62 | 8 | 10 | 124 | 30,2 k |
| 31 | 80 | 3 min 50 | 1,08 Md | 31,1 Md | Ligue Urbaine de Basket | 98 | 62 | 8 | 10 | 124 | 30,3 k |
| 32 | 258 | 3 min 50 | 1,56 Md | 46,0 Md | Ligue Urbaine de Basket | 98 | 62 | 8 | 10 | 124 | 30,5 k |
| 33 | 1610 | 25 min 39 | 15,0 M | 382 M | Nationale B | 68 | 93 | 10 | 11 | 124 | 32,0 k |
| 34 | 1060 | 45 min 40 | 61,9 M | 1,82 Md | Ligue Urbaine de Basket | 79 | 93 | 10 | 11 | 124 | 33,1 k |
| 35 | 1410 | 32 min 40 | 291 M | 6,44 Md | Ligue Urbaine de Basket | 89 | 93 | 10 | 11 | 124 | 34,5 k |
| 36 | 564 | 1 min 40 | 665 M | 15,2 Md | Ligue Urbaine de Basket | 89 | 93 | 10 | 11 | 124 | 35,1 k |
| 37 | 218 | 3 min 50 | 1,05 Md | 25,2 Md | Ligue Urbaine de Basket | 91 | 93 | 10 | 11 | 124 | 35,3 k |
| 38 | 258 | 3 min 10 | 1,82 Md | 40,6 Md | Ligue Urbaine de Basket | 93 | 93 | 10 | 11 | 124 | 35,5 k |
| 39 | 206 | 3 min 00 | 2,58 Md | 60,8 Md | Ligue Urbaine de Basket | 93 | 93 | 10 | 11 | 124 | 35,7 k |
| 40 | 163 | 3 min 20 | 3,81 Md | 83,3 Md | Ligue Urbaine de Basket | 94 | 93 | 10 | 11 | 124 | 35,9 k |
| 41 | 135 | 3 min 50 | 4,91 Md | 107 Md | Ligue Urbaine de Basket | 96 | 93 | 10 | 11 | 124 | 36,0 k |
| 42 | 2152 | 22 min 00 | 24,3 M | 461 M | Nationale A | 69 | 140 | 12 | 12 | 124 | 38,1 k |
| 43 | 1060 | 33 min 30 | 175 M | 3,20 Md | Ligue Urbaine de Basket | 81 | 140 | 12 | 12 | 124 | 39,1 k |
| 44 | 1017 | 24 min 40 | 516 M | 10,1 Md | Ligue Urbaine de Basket | 94 | 140 | 12 | 12 | 124 | 40,1 k |
| 45 | 639 | 3 min 20 | 892 M | 21,3 Md | Ligue Urbaine de Basket | 99 | 140 | 12 | 12 | 124 | 40,8 k |
| 46 | 179 | 3 min 10 | 1,49 Md | 37,9 Md | Ligue Urbaine de Basket | 101 | 140 | 12 | 12 | 124 | 41,0 k |
| 47 | 175 | 3 min 30 | 1,93 Md | 58,8 Md | Ligue Urbaine de Basket | 102 | 140 | 12 | 12 | 124 | 41,1 k |
| 48 | 157 | 3 min 40 | 2,51 Md | 84,0 Md | Ligue Urbaine de Basket | 104 | 140 | 12 | 12 | 124 | 41,3 k |
| 49 | 146 | 4 min 20 | 2,69 Md | 110 Md | Ligue Urbaine de Basket | 104 | 140 | 12 | 12 | 124 | 41,4 k |
| 50 | 87 | 5 min 10 | 3,27 Md | 137 Md | Ligue Urbaine de Basket | 104 | 140 | 12 | 12 | 124 | 41,5 k |
| 51 | 103 | 5 min 40 | 3,89 Md | 165 Md | Ligue Urbaine de Basket | 105 | 140 | 12 | 12 | 124 | 41,6 k |
| 52 | 86 | 5 min 40 | 4,44 Md | 193 Md | Ligue Urbaine de Basket | 106 | 140 | 12 | 12 | 124 | 41,7 k |
| 53 | 52 | 6 min 50 | 5,12 Md | 221 Md | Ligue Urbaine de Basket | 106 | 140 | 12 | 12 | 124 | 41,8 k |
| 54 | 462 | 6 min 10 | 363 k | 6,31 M | Ligue de quartier | 54 | 210 | 16 | 13 | 86 | 42,1 k |
| 55 | 1628 | 34 min 20 | 46,9 M | 1,01 Md | Nationale A | 72 | 210 | 16 | 13 | 118 | 43,7 k |
| 56 | 1400 | 32 min 00 | 241 M | 4,64 Md | Ligue Urbaine de Basket | 94 | 210 | 16 | 13 | 118 | 45,1 k |
| 57 | 1057 | 15 min 20 | 1,00 Md | 16,5 Md | Ligue Urbaine de Basket | 97 | 210 | 16 | 13 | 118 | 46,2 k |
| 58 | 273 | 2 min 30 | 2,17 Md | 35,4 Md | Ligue Urbaine de Basket | 99 | 210 | 16 | 13 | 118 | 46,5 k |
| 59 | 271 | 2 min 30 | 3,48 Md | 63,5 Md | Ligue Urbaine de Basket | 99 | 210 | 16 | 13 | 118 | 46,7 k |
| 60 | 192 | 2 min 40 | 5,25 Md | 96,6 Md | Ligue Urbaine de Basket | 100 | 210 | 16 | 13 | 118 | 46,9 k |
| 61 | 163 | 3 min 30 | 6,89 Md | 131 Md | Ligue Urbaine de Basket | 101 | 210 | 16 | 13 | 118 | 47,1 k |
| 62 | 102 | 4 min 10 | 8,08 Md | 166 Md | Ligue Urbaine de Basket | 102 | 210 | 16 | 13 | 118 | 47,2 k |
| 63 | 84 | 10 min 50 | 8,36 Md | 203 Md | Ligue Urbaine de Basket | 104 | 210 | 16 | 13 | 118 | 47,3 k |
| 64 | 21 | 10 min 40 | 8,06 Md | 246 Md | Ligue Urbaine de Basket | 105 | 210 | 16 | 13 | 118 | 47,3 k |
| 65 | 40 | 10 min 50 | 8,49 Md | 295 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 118 | 47,3 k |
| 66 | 83 | 9 min 40 | 10,2 Md | 351 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 118 | 47,4 k |
| 67 | 45 | 11 min 30 | 12,5 Md | 411 Md | Ligue Urbaine de Basket | 106 | 210 | 16 | 13 | 118 | 47,5 k |
| 68 | 77 | 9 min 50 | 13,8 Md | 473 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 118 | 47,5 k |
| 69 | 42 | 12 min 00 | 15,8 Md | 537 Md | Ligue Urbaine de Basket | 107 | 210 | 16 | 13 | 118 | 47,6 k |
| 70 | 2068 | 10 min 50 | 43,8 M | 789 M | Nationale A | 63 | 315 | 20 | 14 | 121 | 49,5 k |
| 71 | 510 | 33 min 29 | 202 M | 3,71 Md | Ligue Urbaine de Basket | 85 | 315 | 20 | 14 | 121 | 50,0 k |
| 72 | 1505 | 45 min 00 | 1,12 Md | 14,0 Md | Ligue Urbaine de Basket | 93 | 315 | 20 | 14 | 121 | 51,5 k |
| 73 | 807 | 2 min 00 | 2,40 Md | 39,2 Md | Ligue Urbaine de Basket | 94 | 315 | 20 | 14 | 121 | 52,4 k |
| 74 | 351 | 2 min 10 | 5,71 Md | 74,2 Md | Ligue Urbaine de Basket | 94 | 315 | 20 | 14 | 121 | 52,7 k |
| 75 | 236 | 2 min 10 | 8,74 Md | 116 Md | Ligue Urbaine de Basket | 96 | 315 | 20 | 14 | 121 | 52,9 k |
| 76 | 158 | 3 min 00 | 11,4 Md | 159 Md | Ligue Urbaine de Basket | 98 | 315 | 20 | 14 | 121 | 53,1 k |
| 77 | 71 | 7 min 00 | 13,6 Md | 207 Md | Ligue Urbaine de Basket | 99 | 315 | 20 | 14 | 121 | 53,2 k |
| 78 | 53 | 6 min 10 | 16,9 Md | 269 Md | Ligue Urbaine de Basket | 100 | 315 | 20 | 14 | 121 | 53,2 k |
| 79 | 140 | 6 min 50 | 20,1 Md | 343 Md | Ligue Urbaine de Basket | 101 | 315 | 20 | 14 | 121 | 53,4 k |
| 80 | 100 | 7 min 50 | 22,6 Md | 419 Md | Ligue Urbaine de Basket | 102 | 315 | 20 | 14 | 121 | 53,5 k |
| 81 | 55 | 7 min 30 | 24,5 Md | 502 Md | Ligue Urbaine de Basket | 103 | 315 | 20 | 14 | 121 | 53,5 k |
| 82 | 77 | 9 min 00 | 27,8 Md | 596 Md | Ligue Urbaine de Basket | 103 | 315 | 20 | 14 | 121 | 53,6 k |
| 83 | 59 | 8 min 20 | 30,0 Md | 692 Md | Ligue Urbaine de Basket | 104 | 315 | 20 | 14 | 121 | 53,7 k |
| 84 | 86 | 8 min 20 | 29,6 Md | 790 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 121 | 53,7 k |
| 85 | 33 | 11 min 10 | 33,0 Md | 890 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 121 | 53,8 k |
| 86 | 41 | 10 min 30 | 35,0 Md | 990 Md | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 121 | 53,8 k |
| 87 | 46 | 12 min 00 | 38,8 Md | 1,09 Bn | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 121 | 53,9 k |
| 88 | 22 | 12 min 00 | 42,7 Md | 1,19 Bn | Ligue Urbaine de Basket | 106 | 315 | 20 | 14 | 121 | 53,9 k |
| 89 | 1583 | 10 min 00 | 17,1 M | 200 M | Nationale B | 63 | 473 | 20 | 15 | 121 | 55,3 k |
| 90 | 1020 | 46 min 20 | 137 M | 1,82 Md | Ligue Urbaine de Basket | 81 | 473 | 20 | 15 | 121 | 56,4 k |
| 91 | 1020 | 46 min 20 | 433 M | 6,57 Md | Ligue Urbaine de Basket | 87 | 473 | 20 | 15 | 121 | 57,4 k |
| 92 | 944 | 33 min 30 | 1,48 Md | 21,5 Md | Ligue Urbaine de Basket | 90 | 473 | 20 | 15 | 121 | 58,3 k |
| 93 | 486 | 2 min 20 | 4,30 Md | 50,7 Md | Ligue Urbaine de Basket | 88 | 473 | 20 | 15 | 121 | 58,8 k |
| 94 | 303 | 2 min 10 | 4,87 Md | 87,9 Md | Ligue Urbaine de Basket | 90 | 473 | 20 | 15 | 121 | 59,1 k |
| 95 | 200 | 2 min 40 | 10,2 Md | 128 Md | Ligue Urbaine de Basket | 92 | 473 | 20 | 15 | 121 | 59,3 k |
| 96 | 156 | 3 min 20 | 13,9 Md | 171 Md | Ligue Urbaine de Basket | 92 | 473 | 20 | 15 | 121 | 59,5 k |
| 97 | 26 | 7 min 10 | 16,6 Md | 222 Md | Ligue Urbaine de Basket | 92 | 473 | 20 | 15 | 121 | 59,5 k |
| 98 | 156 | 5 min 50 | 21,3 Md | 290 Md | Ligue Urbaine de Basket | 94 | 473 | 20 | 15 | 121 | 59,7 k |
| 99 | 121 | 5 min 50 | 26,6 Md | 364 Md | Ligue Urbaine de Basket | 95 | 473 | 20 | 15 | 121 | 59,8 k |
| 100 | 65 | 6 min 10 | 34,0 Md | 448 Md | Ligue Urbaine de Basket | 97 | 473 | 20 | 15 | 121 | 59,8 k |
