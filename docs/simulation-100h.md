# Simulation de 100 h de jeu actif

Joueur automatique : achète le meilleur rapport production/prix, recrute, entraîne, suit le conseil du coach, gère ses contrats sous le plafond, débloque les quartiers, choisit à la draft, améliore ses bâtiments et déménage quand ça rapporte au moins la moitié des trophées déjà gagnés. Calcul : 454558 ms.

Achats : 22819, attente médiane entre deux achats : 0 s.

Réglages : prix × 1.25 par exemplaire, amélioration = prix de base × 10 × 1.15^(niveau − 1), étoiles aux niveaux 10, 25, 50, 100 (production × 2 chacune), niveau max par ligue 24 / 49 / 74 / 99 / 1000, 2,00 Md fans pour le 1er trophée, 0.003 $/s par fan assis (500 places de base).

Le joueur automatique joue sans pause et sans hésiter : un humain mettra plutôt 1,5 à 2 fois plus de temps pour chaque étape.

## Étapes

| Moment | Étape |
|---|---|
| 0 min 00 | 1er bâtiment : Playground |
| 1 min 30 | 1er bâtiment : Stand de snacks |
| 2 min 30 | Équipe fondée |
| 3 min 50 | 1er bâtiment : Boutique de maillots |
| 4 min 40 | 1er bâtiment : Gymnase |
| 4 min 40 | 1er bâtiment : Bar sportif |
| 4 min 40 | 1re victoire |
| 6 min 40 | 1re amélioration de bâtiment |
| 8 min 30 | 1re étoile ★ |
| 10 min 30 | 1er bâtiment : Radio locale |
| 10 min 30 | Quartier débloqué : Le Port |
| 13 min 00 | 1er bâtiment : Arena |
| 13 min 00 | 1re arena |
| 13 min 10 | 1er bâtiment : Centre d'entraînement |
| 13 min 10 | 1re saison terminée |
| 25 min 20 | Quartier débloqué : Le Campus |
| 25 min 20 | 1er titre |
| 25 min 20 | Montée en Ligue régionale |
| 25 min 20 | 1re étoile ★★ |
| 37 min 30 | Montée en Nationale B |
| 37 min 30 | 1re étoile ★★★ |
| 49 min 40 | Montée en Nationale A |
| 1 h 01 | Montée en Ligue Urbaine de Basket |
| 1 h 05 | Déménagement n° 1 |
| 1 h 05 | Tous les objectifs guidés |
| 2 h 15 | Déménagement n° 2 |
| 3 h 47 | Déménagement n° 3 |
| 5 h 20 | Déménagement n° 4 |
| 7 h 22 | Déménagement n° 5 |
| 8 h 51 | 1re étoile ★★★★ |
| 9 h 25 | Déménagement n° 6 |
| 12 h 48 | Déménagement n° 7 |
| 16 h 54 | Déménagement n° 8 |
| 22 h 59 | Déménagement n° 9 |
| 31 h 29 | Déménagement n° 10 |
| 44 h 45 | Déménagement n° 11 |
| 64 h 08 | Déménagement n° 12 |
| 93 h 23 | Déménagement n° 13 |

## Heure par heure

| Heure | Achats | Plus longue attente | $/s | Fans | Ligue | Note | Trophées gagnés | Marketing | Déménagements | Bâtiments | Améliorations |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 740 | 1 min 30 | 2,28 M | 1,66 Md | Nationale A | 75 | 0 | 0 | 0 | 118 | 5,09 k |
| 2 | 799 | 2 min 20 | 1,12 M | 1,30 Md | Ligue régionale | 59 | 1 | 1 | 1 | 115 | 9,71 k |
| 3 | 447 | 7 min 59 | 166 k | 249 M | Ligue de quartier | 49 | 2 | 1 | 2 | 86 | 11,8 k |
| 4 | 782 | 35 min 40 | 213 k | 64,8 M | Ligue régionale | 54 | 3 | 1 | 3 | 103 | 16,9 k |
| 5 | 587 | 2 min 40 | 2,59 M | 4,88 Md | Nationale B | 71 | 3 | 1 | 3 | 118 | 20,1 k |
| 6 | 792 | 2 min 50 | 1,86 M | 1,48 Md | Ligue régionale | 56 | 5 | 2 | 4 | 121 | 25,1 k |
| 7 | 222 | 1 min 50 | 5,79 M | 11,9 Md | Nationale A | 77 | 5 | 2 | 4 | 121 | 25,4 k |
| 8 | 801 | 7 min 00 | 2,07 M | 2,22 Md | Ligue régionale | 59 | 8 | 3 | 5 | 124 | 31,0 k |
| 9 | 244 | 1 min 30 | 6,91 M | 19,6 Md | Ligue Urbaine de Basket | 87 | 8 | 3 | 5 | 124 | 31,4 k |
| 10 | 502 | 17 min 59 | 428 k | 549 M | Ligue de quartier | 49 | 12 | 4 | 6 | 86 | 34,2 k |
| 11 | 560 | 19 min 50 | 7,14 M | 13,7 Md | Nationale B | 65 | 12 | 4 | 6 | 121 | 37,9 k |
| 12 | 526 | 1 min 00 | 11,4 M | 40,2 Md | Ligue Urbaine de Basket | 88 | 12 | 4 | 6 | 121 | 40,4 k |
| 13 | 446 | 2 min 20 | 361 k | 107 M | Ligue de quartier | 43 | 18 | 5 | 7 | 86 | 42,5 k |
| 14 | 763 | 5 min 40 | 15,9 M | 20,5 Md | Nationale A | 68 | 18 | 5 | 7 | 121 | 47,5 k |
| 15 | 371 | 1 min 50 | 29,5 M | 51,6 Md | Ligue Urbaine de Basket | 85 | 18 | 5 | 7 | 121 | 48,6 k |
| 16 | 234 | 1 min 40 | 27,7 M | 101 Md | Ligue Urbaine de Basket | 98 | 18 | 5 | 7 | 121 | 49,0 k |
| 17 | 331 | 2 min 49 | 65,8 k | 9,77 M | Ligue de quartier | 44 | 27 | 6 | 8 | 46 | 50,4 k |
| 18 | 623 | 20 min 10 | 11,5 M | 11,1 Md | Nationale B | 63 | 27 | 6 | 8 | 121 | 54,7 k |
| 19 | 455 | 2 min 10 | 23,1 M | 47,8 Md | Ligue Urbaine de Basket | 93 | 27 | 6 | 8 | 121 | 56,9 k |
| 20 | 209 | 1 min 30 | 27,9 M | 105 Md | Ligue Urbaine de Basket | 97 | 27 | 6 | 8 | 121 | 57,4 k |
| 21 | 167 | 2 min 50 | 44,0 M | 186 Md | Ligue Urbaine de Basket | 100 | 27 | 6 | 8 | 121 | 57,8 k |
| 22 | 89 | 3 min 10 | 43,3 M | 280 Md | Ligue Urbaine de Basket | 102 | 27 | 6 | 8 | 121 | 58,0 k |
| 23 | 138 | 2 min 40 | 196 | 1,05 k | Ligue de quartier | 51 | 41 | 7 | 9 | 13 | 58,3 k |
| 24 | 997 | 3 min 10 | 11,0 M | 24,0 Md | Nationale A | 83 | 41 | 7 | 9 | 124 | 65,6 k |
| 25 | 302 | 1 min 40 | 45,5 M | 75,7 Md | Ligue Urbaine de Basket | 92 | 41 | 7 | 9 | 124 | 66,3 k |
| 26 | 183 | 3 min 00 | 42,9 M | 154 Md | Ligue Urbaine de Basket | 95 | 41 | 7 | 9 | 124 | 66,7 k |
| 27 | 151 | 2 min 30 | 51,0 M | 244 Md | Ligue Urbaine de Basket | 98 | 41 | 7 | 9 | 124 | 67,0 k |
| 28 | 130 | 2 min 10 | 65,7 M | 357 Md | Ligue Urbaine de Basket | 101 | 41 | 7 | 9 | 124 | 67,4 k |
| 29 | 101 | 2 min 10 | 59,6 M | 490 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 124 | 67,5 k |
| 30 | 119 | 2 min 20 | 56,8 M | 633 Md | Ligue Urbaine de Basket | 107 | 41 | 7 | 9 | 124 | 67,8 k |
| 31 | 72 | 3 min 00 | 45,2 M | 800 Md | Ligue Urbaine de Basket | 109 | 41 | 7 | 9 | 124 | 67,9 k |
| 32 | 831 | 3 min 00 | 13,3 M | 10,8 Md | Nationale B | 69 | 62 | 8 | 10 | 124 | 73,5 k |
| 33 | 527 | 1 min 00 | 19,1 M | 48,0 Md | Ligue Urbaine de Basket | 88 | 62 | 8 | 10 | 124 | 76,0 k |
| 34 | 213 | 1 min 50 | 33,7 M | 105 Md | Ligue Urbaine de Basket | 94 | 62 | 8 | 10 | 124 | 76,4 k |
| 35 | 143 | 3 min 00 | 49,1 M | 186 Md | Ligue Urbaine de Basket | 98 | 62 | 8 | 10 | 124 | 76,6 k |
| 36 | 133 | 2 min 10 | 62,4 M | 281 Md | Ligue Urbaine de Basket | 101 | 62 | 8 | 10 | 124 | 77,0 k |
| 37 | 103 | 2 min 20 | 70,0 M | 400 Md | Ligue Urbaine de Basket | 103 | 62 | 8 | 10 | 124 | 77,2 k |
| 38 | 107 | 2 min 10 | 61,0 M | 540 Md | Ligue Urbaine de Basket | 106 | 62 | 8 | 10 | 124 | 77,4 k |
| 39 | 84 | 2 min 30 | 42,4 M | 702 Md | Ligue Urbaine de Basket | 109 | 62 | 8 | 10 | 124 | 77,5 k |
| 40 | 108 | 2 min 50 | 50,6 M | 868 Md | Ligue Urbaine de Basket | 109 | 62 | 8 | 10 | 124 | 77,6 k |
| 41 | 133 | 2 min 40 | 59,3 M | 1,07 Bn | Ligue Urbaine de Basket | 109 | 62 | 8 | 10 | 124 | 78,0 k |
| 42 | 172 | 2 min 10 | 76,4 M | 1,27 Bn | Ligue Urbaine de Basket | 109 | 62 | 8 | 10 | 124 | 78,5 k |
| 43 | 147 | 2 min 50 | 88,1 M | 1,49 Bn | Ligue Urbaine de Basket | 109 | 62 | 8 | 10 | 124 | 78,8 k |
| 44 | 9 | 11 min 10 | 94,9 M | 1,75 Bn | Ligue Urbaine de Basket | 109 | 62 | 8 | 10 | 124 | 78,8 k |
| 45 | 579 | 13 min 30 | 6,02 M | 1,60 Md | Ligue régionale | 56 | 93 | 10 | 11 | 124 | 84,1 k |
| 46 | 601 | 1 min 30 | 15,6 M | 44,0 Md | Nationale A | 74 | 93 | 10 | 11 | 124 | 87,0 k |
| 47 | 313 | 1 min 50 | 30,8 M | 97,1 Md | Ligue Urbaine de Basket | 86 | 93 | 10 | 11 | 124 | 87,6 k |
| 48 | 178 | 3 min 00 | 58,4 M | 175 Md | Ligue Urbaine de Basket | 94 | 93 | 10 | 11 | 124 | 88,0 k |
| 49 | 106 | 2 min 00 | 71,6 M | 292 Md | Ligue Urbaine de Basket | 100 | 93 | 10 | 11 | 124 | 88,2 k |
| 50 | 115 | 1 min 40 | 83,5 M | 430 Md | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 124 | 88,3 k |
| 51 | 123 | 1 min 40 | 81,9 M | 612 Md | Ligue Urbaine de Basket | 104 | 93 | 10 | 11 | 124 | 88,5 k |
| 52 | 138 | 1 min 40 | 77,9 M | 810 Md | Ligue Urbaine de Basket | 107 | 93 | 10 | 11 | 124 | 88,8 k |
| 53 | 187 | 1 min 50 | 81,2 M | 1,03 Bn | Ligue Urbaine de Basket | 108 | 93 | 10 | 11 | 124 | 89,2 k |
| 54 | 164 | 2 min 50 | 93,8 M | 1,27 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,6 k |
| 55 | 24 | 9 min 30 | 104 M | 1,57 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 56 | 5 | 16 min 00 | 99,8 M | 1,86 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 57 | 2 | 22 min 59 | 107 M | 2,15 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 58 | 3 | 30 min 00 | 108 M | 2,44 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 59 | 1 | 33 min 30 | 116 M | 2,73 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 60 | 2 | 41 min 40 | 116 M | 3,04 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 61 | 1 | 51 min 10 | 120 M | 3,35 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 62 | 1 | 52 min 30 | 125 M | 3,63 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 63 | 17 | 59 min 50 | 147 M | 3,98 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 64 | 8 | 10 min 39 | 148 M | 4,37 Bn | Ligue Urbaine de Basket | 109 | 93 | 10 | 11 | 124 | 89,7 k |
| 65 | 1002 | 11 min 10 | 23,9 M | 30,4 Md | Ligue Urbaine de Basket | 80 | 140 | 12 | 12 | 121 | 97,2 k |
| 66 | 238 | 2 min 00 | 44,5 M | 111 Md | Ligue Urbaine de Basket | 96 | 140 | 12 | 12 | 121 | 97,7 k |
| 67 | 164 | 2 min 50 | 68,4 M | 233 Md | Ligue Urbaine de Basket | 102 | 140 | 12 | 12 | 121 | 98,2 k |
| 68 | 144 | 2 min 10 | 59,5 M | 392 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 98,6 k |
| 69 | 96 | 2 min 40 | 48,9 M | 570 Md | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 98,8 k |
| 70 | 90 | 2 min 50 | 54,2 M | 771 Md | Ligue Urbaine de Basket | 107 | 140 | 12 | 12 | 121 | 98,9 k |
| 71 | 82 | 2 min 30 | 60,2 M | 987 Md | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 99,1 k |
| 72 | 133 | 2 min 20 | 67,9 M | 1,22 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 99,3 k |
| 73 | 195 | 2 min 00 | 85,7 M | 1,50 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 99,9 k |
| 74 | 160 | 3 min 09 | 110 M | 1,83 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 75 | 10 | 10 min 30 | 111 M | 2,16 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 76 | 4 | 17 min 40 | 120 M | 2,49 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 77 | 3 | 23 min 30 | 120 M | 2,82 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 78 | 2 | 30 min 00 | 129 M | 3,13 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 79 | 1 | 38 min 09 | 129 M | 3,44 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 80 | 2 | 43 min 50 | 137 M | 3,76 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 81 | 1 | 49 min 20 | 138 M | 4,09 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 82 | 51 | 54 min 30 | 147 M | 4,50 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 83 | 19 | 8 min 30 | 158 M | 4,90 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 84 | 5 | 15 min 30 | 321 M | 5,31 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 85 | 2 | 21 min 19 | 164 M | 5,76 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 86 | 3 | 28 min 40 | 165 M | 6,20 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 87 | 1 | 34 min 50 | 174 M | 6,65 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 88 | 8 | 41 min 50 | 183 M | 7,11 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 89 | 11 | 8 min 00 | 193 M | 7,62 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 90 | 5 | 17 min 10 | 194 M | 8,06 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 91 | 3 | 25 min 20 | 203 M | 8,52 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 92 | 2 | 29 min 30 | 203 M | 9,02 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 100 k |
| 93 | 39 | 39 min 00 | 209 M | 9,55 Bn | Ligue Urbaine de Basket | 109 | 140 | 12 | 12 | 121 | 101 k |
| 94 | 915 | 5 min 50 | 30,0 M | 27,8 Md | Nationale B | 73 | 210 | 16 | 13 | 121 | 108 k |
| 95 | 373 | 1 min 20 | 34,5 M | 98,2 Md | Ligue Urbaine de Basket | 88 | 210 | 16 | 13 | 121 | 109 k |
| 96 | 191 | 2 min 30 | 88,8 M | 242 Md | Ligue Urbaine de Basket | 92 | 210 | 16 | 13 | 121 | 109 k |
| 97 | 142 | 1 min 20 | 122 M | 445 Md | Ligue Urbaine de Basket | 94 | 210 | 16 | 13 | 121 | 110 k |
| 98 | 176 | 1 min 10 | 138 M | 702 Md | Ligue Urbaine de Basket | 94 | 210 | 16 | 13 | 121 | 110 k |
| 99 | 308 | 0 min 50 | 243 M | 1,06 Bn | Ligue Urbaine de Basket | 97 | 210 | 16 | 13 | 121 | 111 k |
| 100 | 77 | 7 min 00 | 257 M | 1,45 Bn | Ligue Urbaine de Basket | 100 | 210 | 16 | 13 | 121 | 111 k |
