# Simulation de 100 h de jeu actif

Joueur automatique : achète le meilleur rapport production/prix, recrute, entraîne, suit le conseil du coach, gère ses contrats sous le plafond, débloque les quartiers, choisit à la draft, améliore ses bâtiments et déménage quand ça rapporte au moins la moitié des trophées déjà gagnés. Calcul : 378577 ms.

Achats : 23713, attente médiane entre deux achats : 10 s.

Réglages : prix × 1.25 par exemplaire, amélioration = prix de base × 10 × 1.15^(niveau − 1), étoiles aux niveaux 10, 25, 50, 100 (production × 2 chacune), niveau max par ligue 24 / 49 / 74 / 99 / 1000, 2,00 Md fans pour le 1er trophée, 0.003 $/s par fan assis (500 places de base).

Le joueur automatique joue sans pause et sans hésiter : un humain mettra plutôt 1,5 à 2 fois plus de temps pour chaque étape.

## Étapes

| Moment | Étape |
|---|---|
| 0 min 00 | 1er bâtiment : Playground |
| 1 min 30 | 1er bâtiment : Stand de snacks |
| 2 min 30 | Équipe fondée |
| 3 min 00 | 1er bâtiment : Panier Percé |
| 4 min 00 | 1er bâtiment : Boutique de maillots |
| 4 min 40 | 1er bâtiment : Gymnase |
| 4 min 40 | 1er bâtiment : Bar sportif |
| 4 min 40 | 1re victoire |
| 5 min 20 | 1re amélioration de bâtiment |
| 7 min 50 | 1re étoile ★ |
| 8 min 40 | 1er bâtiment : Bitume |
| 9 min 10 | 1er bâtiment : Radio locale |
| 9 min 10 | 1er bâtiment : Semelle d'Or |
| 9 min 20 | 1er bâtiment : Arena |
| 9 min 20 | 1re arena |
| 11 min 30 | Quartier débloqué : Le Port |
| 11 min 40 | 1er bâtiment : Salle de shoot |
| 11 min 40 | 1er bâtiment : Salle de musculation |
| 11 min 40 | 1er bâtiment : Rétro 98 |
| 14 min 40 | 1re saison terminée |
| 26 min 50 | Quartier débloqué : Le Campus |
| 26 min 50 | 1er titre |
| 26 min 50 | Montée en Ligue régionale |
| 26 min 50 | 1re étoile ★★ |
| 27 min 00 | 1er bâtiment : Centre d'entraînement |
| 1 h 14 | Montée en Nationale B |
| 1 h 14 | 1re étoile ★★★ |
| 1 h 43 | Déménagement n° 1 |
| 1 h 43 | Tous les objectifs guidés |
| 2 h 57 | Déménagement n° 2 |
| 4 h 12 | Déménagement n° 3 |
| 5 h 24 | Montée en Nationale A |
| 5 h 48 | Montée en Ligue Urbaine de Basket |
| 6 h 19 | 1re étoile ★★★★ |
| 6 h 42 | Déménagement n° 4 |
| 9 h 45 | Déménagement n° 5 |
| 13 h 47 | Déménagement n° 6 |
| 18 h 47 | Déménagement n° 7 |
| 26 h 51 | Déménagement n° 8 |
| 38 h 44 | Déménagement n° 9 |
| 55 h 25 | Déménagement n° 10 |
| 78 h 25 | Déménagement n° 11 |

## Heure par heure

| Heure | Achats | Plus longue attente | $/s | Fans | Ligue | Note | Trophées gagnés | Marketing | Déménagements | Bâtiments | Améliorations |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1010 | 1 min 30 | 1,34 M | 556 M | Ligue régionale | 60 | 0 | 0 | 0 | 135 | 5,40 k |
| 2 | 894 | 1 min 30 | 721 k | 168 M | Ligue régionale | 52 | 1 | 1 | 1 | 136 | 9,51 k |
| 3 | 560 | 4 min 00 | 289 | 23,6 k | Ligue de quartier | 40 | 2 | 1 | 2 | 31 | 12,2 k |
| 4 | 1070 | 0 min 50 | 2,58 M | 1,52 Md | Nationale B | 69 | 2 | 1 | 2 | 135 | 18,4 k |
| 5 | 962 | 1 min 50 | 2,16 M | 617 M | Nationale B | 55 | 3 | 1 | 3 | 136 | 23,9 k |
| 6 | 288 | 2 min 10 | 3,78 M | 4,31 Md | Ligue Urbaine de Basket | 81 | 3 | 1 | 3 | 136 | 24,7 k |
| 7 | 846 | 1 min 40 | 1,00 M | 264 M | Ligue régionale | 52 | 5 | 2 | 4 | 138 | 30,2 k |
| 8 | 485 | 1 min 40 | 9,00 M | 4,08 Md | Nationale A | 74 | 5 | 2 | 4 | 138 | 31,9 k |
| 9 | 260 | 1 min 20 | 12,4 M | 10,8 Md | Ligue Urbaine de Basket | 95 | 5 | 2 | 4 | 138 | 32,8 k |
| 10 | 471 | 3 min 40 | 276 k | 30,2 M | Ligue de quartier | 45 | 8 | 3 | 5 | 96 | 35,1 k |
| 11 | 771 | 4 min 40 | 4,84 M | 2,48 Md | Nationale B | 63 | 8 | 3 | 5 | 136 | 39,3 k |
| 12 | 325 | 1 min 50 | 5,65 M | 8,93 Md | Ligue Urbaine de Basket | 86 | 8 | 3 | 5 | 136 | 40,7 k |
| 13 | 207 | 1 min 40 | 11,6 M | 19,9 Md | Ligue Urbaine de Basket | 91 | 8 | 3 | 5 | 136 | 41,1 k |
| 14 | 458 | 2 min 20 | 417 k | 53,6 M | Ligue de quartier | 43 | 12 | 4 | 6 | 96 | 43,4 k |
| 15 | 824 | 1 min 50 | 12,6 M | 6,45 Md | Nationale A | 74 | 12 | 4 | 6 | 136 | 48,7 k |
| 16 | 247 | 2 min 00 | 14,2 M | 16,0 Md | Ligue Urbaine de Basket | 89 | 12 | 4 | 6 | 136 | 49,3 k |
| 17 | 234 | 1 min 40 | 16,2 M | 32,2 Md | Ligue Urbaine de Basket | 93 | 12 | 4 | 6 | 136 | 49,7 k |
| 18 | 111 | 3 min 49 | 28,4 M | 53,9 Md | Ligue Urbaine de Basket | 98 | 12 | 4 | 6 | 136 | 49,9 k |
| 19 | 386 | 6 min 00 | 548 k | 42,0 M | Ligue de quartier | 42 | 18 | 5 | 7 | 99 | 52,0 k |
| 20 | 670 | 22 min 40 | 5,19 M | 3,06 Md | Nationale B | 65 | 18 | 5 | 7 | 139 | 56,3 k |
| 21 | 432 | 1 min 20 | 10,5 M | 11,4 Md | Ligue Urbaine de Basket | 82 | 18 | 5 | 7 | 139 | 58,3 k |
| 22 | 208 | 1 min 20 | 17,7 M | 27,0 Md | Ligue Urbaine de Basket | 96 | 18 | 5 | 7 | 139 | 58,7 k |
| 23 | 74 | 6 min 40 | 16,7 M | 48,8 Md | Ligue Urbaine de Basket | 104 | 18 | 5 | 7 | 139 | 58,8 k |
| 24 | 72 | 7 min 50 | 11,0 M | 75,3 Md | Ligue Urbaine de Basket | 104 | 18 | 5 | 7 | 139 | 58,9 k |
| 25 | 42 | 6 min 30 | 19,5 M | 103 Md | Ligue Urbaine de Basket | 104 | 18 | 5 | 7 | 139 | 59,0 k |
| 26 | 30 | 5 min 50 | 20,2 M | 132 Md | Ligue Urbaine de Basket | 104 | 18 | 5 | 7 | 139 | 59,0 k |
| 27 | 354 | 5 min 40 | 199 k | 17,8 M | Ligue de quartier | 43 | 27 | 6 | 8 | 96 | 61,0 k |
| 28 | 526 | 28 min 50 | 2,33 M | 1,60 Md | Ligue régionale | 57 | 27 | 6 | 8 | 136 | 64,9 k |
| 29 | 457 | 1 min 40 | 9,78 M | 8,21 Md | Nationale B | 67 | 27 | 6 | 8 | 136 | 66,7 k |
| 30 | 373 | 1 min 20 | 19,9 M | 20,3 Md | Ligue Urbaine de Basket | 86 | 27 | 6 | 8 | 136 | 67,8 k |
| 31 | 227 | 1 min 40 | 37,8 M | 42,1 Md | Ligue Urbaine de Basket | 91 | 27 | 6 | 8 | 136 | 68,2 k |
| 32 | 104 | 4 min 30 | 49,2 M | 73,4 Md | Ligue Urbaine de Basket | 95 | 27 | 6 | 8 | 136 | 68,5 k |
| 33 | 74 | 3 min 40 | 27,5 M | 109 Md | Ligue Urbaine de Basket | 99 | 27 | 6 | 8 | 136 | 68,5 k |
| 34 | 44 | 4 min 39 | 19,2 M | 151 Md | Ligue Urbaine de Basket | 102 | 27 | 6 | 8 | 136 | 68,6 k |
| 35 | 60 | 5 min 10 | 28,4 M | 191 Md | Ligue Urbaine de Basket | 104 | 27 | 6 | 8 | 136 | 68,7 k |
| 36 | 96 | 5 min 30 | 19,4 M | 239 Md | Ligue Urbaine de Basket | 104 | 27 | 6 | 8 | 136 | 68,8 k |
| 37 | 101 | 4 min 40 | 35,7 M | 288 Md | Ligue Urbaine de Basket | 104 | 27 | 6 | 8 | 136 | 69,0 k |
| 38 | 88 | 4 min 10 | 23,9 M | 347 Md | Ligue Urbaine de Basket | 104 | 27 | 6 | 8 | 136 | 69,1 k |
| 39 | 714 | 4 min 20 | 2,81 M | 531 M | Ligue régionale | 60 | 41 | 7 | 9 | 136 | 74,7 k |
| 40 | 551 | 1 min 20 | 15,4 M | 11,5 Md | Ligue Urbaine de Basket | 82 | 41 | 7 | 9 | 136 | 77,0 k |
| 41 | 268 | 1 min 00 | 36,3 M | 31,1 Md | Ligue Urbaine de Basket | 90 | 41 | 7 | 9 | 136 | 77,6 k |
| 42 | 102 | 4 min 00 | 23,5 M | 56,6 Md | Ligue Urbaine de Basket | 95 | 41 | 7 | 9 | 136 | 77,8 k |
| 43 | 100 | 4 min 00 | 39,0 M | 90,0 Md | Ligue Urbaine de Basket | 99 | 41 | 7 | 9 | 136 | 77,9 k |
| 44 | 59 | 4 min 50 | 18,7 M | 129 Md | Ligue Urbaine de Basket | 102 | 41 | 7 | 9 | 136 | 78,0 k |
| 45 | 34 | 5 min 30 | 24,0 M | 181 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 78,1 k |
| 46 | 63 | 6 min 20 | 16,0 M | 225 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 78,2 k |
| 47 | 47 | 4 min 50 | 28,0 M | 273 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 78,3 k |
| 48 | 102 | 5 min 00 | 31,1 M | 329 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 78,5 k |
| 49 | 121 | 5 min 10 | 35,6 M | 392 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 78,7 k |
| 50 | 118 | 3 min 20 | 26,2 M | 451 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 78,9 k |
| 51 | 101 | 3 min 40 | 45,6 M | 516 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 79,3 k |
| 52 | 130 | 2 min 20 | 34,9 M | 594 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 79,5 k |
| 53 | 120 | 2 min 10 | 38,3 M | 677 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 79,8 k |
| 54 | 127 | 3 min 20 | 66,2 M | 761 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 80,1 k |
| 55 | 63 | 4 min 30 | 44,6 M | 841 Md | Ligue Urbaine de Basket | 104 | 41 | 7 | 9 | 136 | 80,2 k |
| 56 | 899 | 6 min 00 | 16,6 M | 4,16 Md | Nationale B | 63 | 62 | 8 | 10 | 136 | 86,4 k |
| 57 | 449 | 1 min 00 | 14,7 M | 18,9 Md | Ligue Urbaine de Basket | 85 | 62 | 8 | 10 | 136 | 88,6 k |
| 58 | 174 | 3 min 40 | 43,2 M | 47,4 Md | Ligue Urbaine de Basket | 91 | 62 | 8 | 10 | 136 | 88,9 k |
| 59 | 96 | 3 min 30 | 29,8 M | 81,6 Md | Ligue Urbaine de Basket | 94 | 62 | 8 | 10 | 136 | 89,1 k |
| 60 | 84 | 3 min 20 | 50,0 M | 124 Md | Ligue Urbaine de Basket | 97 | 62 | 8 | 10 | 136 | 89,2 k |
| 61 | 121 | 3 min 40 | 27,1 M | 177 Md | Ligue Urbaine de Basket | 101 | 62 | 8 | 10 | 136 | 89,5 k |
| 62 | 112 | 3 min 20 | 35,2 M | 235 Md | Ligue Urbaine de Basket | 103 | 62 | 8 | 10 | 136 | 89,6 k |
| 63 | 135 | 4 min 20 | 23,8 M | 296 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 89,9 k |
| 64 | 98 | 3 min 10 | 42,7 M | 364 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 90,1 k |
| 65 | 97 | 3 min 20 | 30,6 M | 442 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 90,2 k |
| 66 | 118 | 2 min 20 | 55,7 M | 515 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 90,5 k |
| 67 | 103 | 3 min 50 | 41,4 M | 596 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 90,7 k |
| 68 | 136 | 3 min 30 | 45,8 M | 692 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,0 k |
| 69 | 100 | 4 min 29 | 77,7 M | 792 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,2 k |
| 70 | 65 | 5 min 30 | 81,3 M | 889 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,3 k |
| 71 | 20 | 8 min 30 | 88,7 M | 993 Md | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,3 k |
| 72 | 31 | 8 min 10 | 58,3 M | 1,10 Bn | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,4 k |
| 73 | 96 | 3 min 40 | 104 M | 1,22 Bn | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,5 k |
| 74 | 47 | 6 min 40 | 109 M | 1,33 Bn | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,6 k |
| 75 | 115 | 7 min 40 | 73,0 M | 1,45 Bn | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,9 k |
| 76 | 45 | 4 min 50 | 127 M | 1,59 Bn | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 91,9 k |
| 77 | 35 | 6 min 40 | 80,7 M | 1,73 Bn | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 92,0 k |
| 78 | 33 | 5 min 10 | 79,0 M | 1,86 Bn | Ligue Urbaine de Basket | 104 | 62 | 8 | 10 | 136 | 92,0 k |
| 79 | 1072 | 6 min 40 | 18,3 M | 7,47 Md | Nationale B | 63 | 93 | 10 | 11 | 139 | 100 k |
| 80 | 378 | 0 min 50 | 25,2 M | 26,9 Md | Ligue Urbaine de Basket | 75 | 93 | 10 | 11 | 139 | 101 k |
| 81 | 201 | 2 min 40 | 75,4 M | 62,0 Md | Ligue Urbaine de Basket | 90 | 93 | 10 | 11 | 139 | 102 k |
| 82 | 105 | 2 min 10 | 90,2 M | 119 Md | Ligue Urbaine de Basket | 90 | 93 | 10 | 11 | 139 | 102 k |
| 83 | 124 | 1 min 40 | 104 M | 194 Md | Ligue Urbaine de Basket | 93 | 93 | 10 | 11 | 139 | 102 k |
| 84 | 184 | 1 min 30 | 73,5 M | 282 Md | Ligue Urbaine de Basket | 96 | 93 | 10 | 11 | 139 | 102 k |
| 85 | 188 | 2 min 00 | 69,0 M | 398 Md | Ligue Urbaine de Basket | 100 | 93 | 10 | 11 | 139 | 103 k |
| 86 | 148 | 2 min 10 | 94,8 M | 522 Md | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 103 k |
| 87 | 45 | 6 min 20 | 65,3 M | 645 Md | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 103 k |
| 88 | 73 | 6 min 40 | 125 M | 776 Md | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 103 k |
| 89 | 110 | 2 min 50 | 80,3 M | 914 Md | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 103 k |
| 90 | 57 | 6 min 30 | 149 M | 1,08 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 91 | 135 | 2 min 30 | 93,7 M | 1,26 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 92 | 129 | 2 min 50 | 177 M | 1,42 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 93 | 66 | 4 min 40 | 107 M | 1,58 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 94 | 53 | 5 min 00 | 109 M | 1,76 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 95 | 65 | 3 min 40 | 211 M | 1,97 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 96 | 9 | 10 min 50 | 213 M | 2,19 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 97 | 67 | 10 min 30 | 239 M | 2,37 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 98 | 14 | 11 min 10 | 142 M | 2,58 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 104 k |
| 99 | 15 | 9 min 10 | 257 M | 2,79 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 105 k |
| 100 | 5 | 15 min 50 | 148 M | 2,98 Bn | Ligue Urbaine de Basket | 102 | 93 | 10 | 11 | 139 | 105 k |
