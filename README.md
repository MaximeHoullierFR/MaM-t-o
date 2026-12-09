# Politique de confidentialité

Application « Ma Météo » (Android, et sa version web) · mise à jour le 9 décembre 2026

> **En bref :** l'application n'a ni compte, ni publicité, ni mesure d'audience. Pour afficher la météo, elle
> demande les prévisions à Open-Meteo et le fond des cartes à l'IGN, directement, avec le lieu choisi (ses
> coordonnées, ou le nom que vous cherchez). La carte de pluie et les relevés de Météo-France passent par le
> serveur de l'application, qui ne reçoit que le lieu arrondi à une trentaine de kilomètres près ou l'identifiant
> d'une station, et ne garde rien de qui les demande. Elle lit aussi sur GitHub le bilan de la France et les relevés de
> la station la plus proche. Comme toute connexion à un site web, chaque demande porte l'adresse IP de votre
> appareil.

## Ce que l'application garde sur votre appareil

- le dernier lieu choisi : son nom et ses coordonnées, pour le retrouver au prochain lancement ;
- les lieux que vous mettez en favoris : leur nom et leurs coordonnées, jusqu'à ce que vous les retiriez ;
- le dernier écran ouvert (Prévisions, Pluie ou France et régions) et le thème choisi (automatique, clair ou
  sombre) ;
- les normales de saison des quatre derniers lieux éloignés des stations de Météo-France, pour ne pas les
  retélécharger ;
- les relevés des 12 derniers mois des quatre dernières stations consultées.

Ces informations ne quittent pas l'appareil, sauf par la sauvegarde d'Android : si elle est activée, Android peut
les inclure dans la sauvegarde de votre compte Google, selon ses propres règles. Elles sont effacées quand vous
désinstallez l'application ou effacez ses données. Les prévisions reçues sont gardées en mémoire quelques minutes,
le temps de l'utilisation, et jamais enregistrées.

Dans la version web, ces informations sont gardées de la même façon par le navigateur (le stockage du site), et
effacées avec les données du site.

## Votre position

L'application ne demande la position de l'appareil que si vous touchez « Ma position ». Android (ou le navigateur,
dans la version web) vous demande alors l'autorisation, la première fois. La position est lue une seule fois, à ce moment-là, sans chercher la
meilleure précision possible, et jamais en arrière-plan. Elle devient le lieu choisi : elle est gardée sur
l'appareil comme décrit plus haut, et envoyée aux services ci-dessous, avec une précision d'une dizaine de mètres,
pour obtenir le nom de la commune et les prévisions. Si vous refusez, rien d'autre ne change : vous pouvez
chercher une ville par son nom, et seules les coordonnées de cette ville sont alors envoyées.

## Les services appelés

Les demandes partent de votre appareil vers ces services, chiffrées (HTTPS), sans identifiant. L'application
n'appelle aucun autre serveur.

### Open-Meteo

`api.open-meteo.com`, `ensemble-api.open-meteo.com` et `geocoding-api.open-meteo.com` reçoivent les coordonnées
du lieu choisi, pour les prévisions (modèles de Météo-France et du Centre européen ECMWF), et le texte que vous
tapez dans la recherche, pour trouver les villes hors de France. Pour un lieu loin de toute station de
Météo-France (à l'étranger), `archive-api.open-meteo.com` reçoit ses coordonnées une fois, pour les trente ans
de températures d'où l'application tire les normales de saison ; en France, ces normales sont celles des
stations de Météo-France, intégrées à l'application, et rien n'est envoyé.
Open-Meteo indique qu'il peut conserver les
adresses IP et les coordonnées demandées dans les journaux de ses serveurs, pour la maintenance et contre les
abus, et qu'il les efface au bout de 90 jours
([conditions et confidentialité d'Open-Meteo](https://open-meteo.com/en/terms#privacy)).

### IGN (Géoplateforme)

`data.geopf.fr`, le service public de l'Institut national de l'information géographique et forestière, reçoit :

- le texte que vous tapez dans la recherche, pour trouver les communes françaises ;
- votre position, si vous touchez « Ma position », pour trouver le nom de la commune ;
- les limites de la zone affichée sur la carte de pluie, pour en dessiner le fond ;
- les limites de la carte « D'où viennent les données », autour du lieu choisi et des stations voisines, pour en
  dessiner le fond.

Voir les [données à caractère personnel à l'IGN](https://www.ign.fr/institut/donnees-caractere-personnel).

### Le serveur de Ma Météo

`mameteo.my1stwebpage.workers.dev`, le serveur de l'application, hébergé par Cloudflare, demande à Météo-France
la carte de pluie et les relevés des stations, avec la clé d'accès de l'application, que le téléphone n'a pas.
Il reçoit :

- pour la carte de pluie, la zone affichée : la France entière, ou une région de quelques centaines de
  kilomètres dont le centre est arrondi au quart de degré (une maille d'une trentaine de kilomètres), et non le
  lieu choisi ;
- pour la pluie des deux prochaines heures, sur l'écran Prévisions, ce même point arrondi : le serveur renvoie la
  prévision de tout le carré d'un quart de degré qui l'entoure, et l'application y lit elle-même celle du lieu
  choisi ;
- pour les relevés, l'identifiant de la station de Météo-France la plus proche du lieu (à moins de 25 km), et
  la période voulue : les heures déjà écoulées du jour (une fois par heure au plus), et, si GitHub ne les a pas,
  les 12 derniers mois (une fois par jour au plus).

Il garde chaque carte et chaque fichier de relevés quelques minutes à quelques heures, pour les servir à toutes
les personnes qui demandent la même zone ou la même station, sans noter qui les a demandés : le développeur ne
tient aucun journal des demandes ni des adresses IP. Cloudflare reçoit l'adresse IP de l'appareil, comme pour
toute page web, et la traite selon sa
[politique de confidentialité](https://www.cloudflare.com/fr-fr/privacypolicy/). La version web de l'application
est servie, par Cloudflare aussi, à `mameteo.pages.dev`.

### Météo-France

`public-api.meteofrance.fr` n'est plus appelé par l'appareil depuis la version 0.4.8 : le serveur de l'application lui transmet la zone de
la carte de pluie, le carré de la pluie des deux prochaines heures et l'identifiant de la station, sans l'adresse IP de l'appareil ni rien d'autre
([politique de confidentialité de Météo-France](https://meteofrance.com/politique-de-confidentialite)).

### GitHub

`raw.githubusercontent.com` sert deux sortes de fichiers, refaits plusieurs fois par jour automatiquement à
partir des relevés publics de Météo-France (data.gouv.fr) :

- le bilan de la France et des régions depuis le 1er janvier, le même fichier pour tout le monde, demandé à
  l'ouverture de l'écran « France et régions », une fois par heure au plus ;
- les relevés des 12 derniers mois de la station la plus proche du lieu choisi, un fichier par station : son
  nom de fichier est l'identifiant de la station, une fois par jour au plus.

Aucun autre élément du lieu choisi ni aucun identifiant n'est envoyé. GitHub reçoit, comme pour toute page web,
l'adresse IP de l'appareil ; il ne la communique pas au développeur
([déclaration de confidentialité de GitHub](https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement)).

## Ce que l'application ne fait pas

- pas de compte, pas d'inscription ;
- pas de publicité, et pas d'identifiant publicitaire ;
- pas de mesure d'audience ni de rapport d'erreur envoyé ;
- aucune donnée vendue ni partagée par le développeur, qui n'en garde aucune.

## Enfants

Le développeur ne garde aucune donnée, y compris de la part d'enfants.

## Modifications

Toute modification de cette politique sera publiée sur cette page, avec sa nouvelle date.

## Contact

Pour toute question : [maxou.houllier@gmail.com](mailto:maxou.houllier@gmail.com)
