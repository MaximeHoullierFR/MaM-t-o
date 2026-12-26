# outil

Le calcul du bilan France et régions de l'application Ma Météo et ses entrées, lancés chaque jour par
[.github/workflows/bilan-france.yml](../.github/workflows/bilan-france.yml). Ils sont générés depuis le dépôt de
l'application (`npm run france:kit`) : ne pas les modifier ici.

- `bilan-france.mjs` : le calcul, en un seul fichier JavaScript sans dépendance (Node 22 ou plus récent) ;
- `entrees.json` : les normales 1991-2020 des stations de la métropole (fiches climatologiques de Météo-France,
  ou calculées depuis ses relevés mensuels) et le tracé simplifié des 13 régions (ADMIN EXPRESS de l'IGN).

Le bilan, publié sur la branche `donnees` : l'indicateur thermique national, moyenne de (minimale + maximale) / 2
sur 30 stations du même poids, et l'écart de chaque région à la normale depuis le 1er janvier, pondéré par la
surface. Les fichiers de data.gouv.fr ne couvrent que l'année en cours et la précédente : chaque jour, le bilan
reprend de la copie publiée (`--previous`) les années finies qu'ils n'ont plus, et les garde ainsi depuis 2025.
La tâche publie aussi les relevés des 370 derniers jours de chaque station (`--readings`, dossier `releves/`), que
l'application lit au lieu de les commander à l'API de Météo-France, avec les minutes de soleil de la station la plus
proche qui les mesure (fichiers « autres paramètres », 170 stations), à 50 km au plus.
Données : Météo-France, data.gouv.fr, Licence Ouverte 2.0. Ce ne sont pas les chiffres officiels de Météo-France.
