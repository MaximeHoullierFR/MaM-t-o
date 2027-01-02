# Données de Ma Météo

Lues par l'application Ma Météo, refaites plusieurs fois par jour par la tâche de la branche `main` à
partir des données climatologiques de base quotidiennes de Météo-France (data.gouv.fr, Licence Ouverte
2.0). Ce ne sont pas les chiffres officiels de Météo-France.

- `france-summary.json` : le bilan de la France et des régions, chaque année depuis 2025 du 1er janvier au
  dernier jour connu (indicateur thermique national, écart de chaque région à la normale 1991-2020) ; les
  années finies sont reprises de la copie d'avant.
- `releves/<indicatif>.json` : les relevés quotidiens des 370 derniers jours (minimale, maximale, pluie)
  de chaque station de la métropole qui a des normales, une valeur douteuse comptant comme manquante, et
  les minutes de soleil (l'insolation) de la station la plus proche qui les mesure, à 50 km au plus.
