# Mettre l'alpha sur itch.io

## 1. Préparer le fichier

```
npm run package
```

Le zip est écrit dans `release/hoop-city-<version>-web.zip` (environ 0,5 Mo, `index.html` à la racine, chemins relatifs).
La version se change dans `package.json` et `src/config.ts`.

## 2. Créer la page (itch.io → Dashboard → Create new project)

| Champ | Valeur |
|---|---|
| Title | Hoop City |
| Project URL | hoop-city |
| Short description | Bâtis la ville. Monte ta franchise de basket. |
| Classification | Games |
| Kind of project | **HTML** |
| Release status | Prototype |
| Pricing | No payments |
| Uploads | le zip, case **This file will be played in the browser** cochée |
| Embed options | Embed in page, **1280 × 720**, *Fullscreen button* coché, *Click to launch* laissé coché (le son a besoin d'un clic), *Mobile friendly* décoché |
| Genre | Simulation |
| Tags | idle, incremental, city-builder, basketball, management, low-poly, 3d, singleplayer |
| Cover image | `itch-cover.png` (630 × 500, ici en ×2) |
| Screenshots | les captures `itch-1` à `itch-6` |
| Community | Comments (les avis des joueurs arrivent là) |
| Visibility | **Restricted** pour les amis d'abord (lien secret ou mot de passe), Public plus tard |

Après la mise en ligne : copier l'adresse de la page dans `FEEDBACK_URL` (`src/config.ts`), refaire le zip et le renvoyer.
Le bouton « Donner mon avis » ouvrira alors la page directement.

## 3. Texte de la page

> **Hoop City** est un jeu idle en 3D où tu bâtis la ville d'une franchise de basket… et l'équipe qui va avec.
>
> Pose des stands, des playgrounds, des gymnases et une arena sur des pontons au bord de l'eau. Chaque bâtiment rapporte des dollars et des fans, et ses voisins lui donnent des bonus : la place compte. Améliore-les niveau après niveau.
>
> À 100 fans, ton équipe est fondée. Elle joue un match toutes les 45 secondes, simulé action par action : box score, carte des tirs, joueur du match. Gagne le titre pour monter de ligue, de la Ligue de quartier jusqu'à la Ligue Urbaine de Basket. Recrute des agents libres, entraîne tes joueurs, choisis tes pépites à la draft.
>
> Quand ta ville tourne à plein, déménage la franchise : tu repars de zéro dans une ville plus grande, avec des trophées à dépenser en bonus permanents.
>
> ### Comment jouer
> - **Clic** : construire, ouvrir la fiche d'un bâtiment, l'améliorer
> - **Glisser** : déplacer la vue · **molette** : zoomer · **clic droit glissé** : tourner la vue
> - **R** : tourner le bâtiment à poser · **Échap** : annuler
> - Le jeu continue de produire quand tu le fermes (jusqu'à 8 h)
>
> ### Alpha
> Le jeu est jouable du début à la fin de la première boucle (quelques heures), mais tout peut encore changer.
> Ta partie est sauvegardée dans ton navigateur. Si ton navigateur bloque la sauvegarde dans les pages intégrées,
> utilise **Réglages → Exporter la sauvegarde**.
>
> Un avis ? Le bouton **💬 Donner mon avis** en haut à droite prépare un petit texte à coller dans les commentaires. Merci !
>
> ### Crédits
> Jeu, graphismes 3D et sons faits pour Hoop City. Univers, équipes et joueurs entièrement fictifs.
> Bibliothèques : Three.js (MIT), Lucide (ISC). Polices : Barlow Condensed et Inter (SIL Open Font License).

## 4. Statistiques anonymes (pas encore en place)

Rien n'est envoyé par le jeu aujourd'hui. Les statistiques de la page itch.io (vues, parties lancées) suffisent pour l'alpha entre amis.
Si on veut plus tard savoir où les joueurs s'arrêtent, il faudra un service (par exemple une instance auto-hébergée de Plausible ou Umami),
une mention dans la page, et rien qui identifie la personne.
