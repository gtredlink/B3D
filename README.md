# B3D

Jeu de conduite moto et voiture en 3D dans le navigateur (TypeScript, Three.js, Vite).

Jouable en ligne : <https://gtredlink.github.io/b3d/>

## Monde et contenu

- **Grande Île d'Azur** (18,8 × 18,8 km mer comprise, ~157 km de routes, cinq ponts vers les terres de l'Est, le massif du Nord et l'île aux Mouettes, autres îles générées à la demande) : ville côtière dense (Port-Azur), circuit permanent, autoroute A1 et Grand Viaduc, col alpin en lacets, canyon, spéciale gravier et pistes de terre. 31 carrefours à plat, dont 23 giratoires.
- **Piste d'essai** (5,7 km : virages serrés, grande boucle vallonnée, 700 m de ligne droite) accessible depuis le menu.
- **Économie en dollars** : livraisons `S` à `XL`, courses de taxi (confort du passager noté), primes de frôlement (plus on va vite, plus ça paie), de haute vitesse et de tonneau retombé sur ses roues, prime de découverte des routes. En face : carburant, préparation et facture de réparation proportionnelle aux dégâts.
- **Stations-service et garages AD** reliés par de vraies bretelles ; préparation mécanique et cosmétique.
- **GPS** : itinéraire tracé sur la carte et la minimap vers la mission, la station ou le garage.
- **Heure** : jour, soir, nuit ou cycle complet de 24 minutes, avec phares, feux et éclairage public.

## Modes de jeu

- **Partie normale** : l'argent se gagne et se dépense, trois niveaux de difficulté.
- **Bac à sable** : pièces et peintures offertes, accidents gratuits, sauvegarde séparée de la partie normale.
- **Épreuves** : dix défis d'une à cinq minutes (pli urgent, colis en verre, descente du col, réserve de carburant, frôlements…), véhicule prêté, médailles bronze, argent et or. Chaque médaille verse sa prime une fois.
- **Sauvegarde** : automatique sur l'appareil ; onglet Partie du menu pour l'enregistrer dans un fichier et la reprendre ailleurs.

## Conduite

- Physique maison à 1 000 pas par seconde : pneus, suspensions, transferts de charge, bordures de trottoir, adhérence par surface. L'herbe freine et fait glisser une moto de route, bien moins un trail.
- Boîte automatique en modes **Éco / Route / Sport** (rapports selon la pression et la rapidité d'appui sur l'accélérateur) ou boîte **manuelle**.
- Accidents : tôle déformée, roues voilées, pièces perdues, tonneaux, motard éjecté par une vraie simulation de corps articulé. Arbres, rochers, mobilier et bâtiments sont solides.
- Circulation : distances de sécurité, priorité à droite, cédez-le-passage aux giratoires, clignotants, feux de détresse, contournement d'un véhicule arrêté. Conducteurs prudents, réalistes ou imprudents : clignotants oubliés, angle mort quand on double à droite, dépassements risqués. Densité réglable jusqu'à « Ultra dense ».
- Son moteur synthétisé en temps réel (`AudioWorklet`) à partir des vrais angles d'allumage : du mono au W16, diesel et électrique compris, avec une voix propre à chaque modèle.
- Difficulté : Facile, Moyen, Difficile ou Libre. Elle fixe l'argent de départ, les gains et la part des réparations à votre charge ; la facture dépend de la valeur du véhicule et des dégâts.
- Cycle jour-nuit à vitesse réglable, de 6 minutes au temps réel.
- Taxis thermique et électrique conduisibles, avec des courses mieux payées.

## Véhicules (116)

<details>
<summary>Motos (50)</summary>

| Modèle | Catégorie | Architecture | Puissance | Masse |
|---|---|---|---|---|
| Mésange 125 | 125 | Mono 125 cm³ | 15 ch | 128 kg |
| Faucon 450 SM | Supermotard | Mono 450 cm³ | 62 ch | 118 kg |
| Alouette 500 TT | Néo-rétro | Mono 500 cm³ | 38 ch | 189 kg |
| Vireo 750 R | Roadster | Twin 750 cm³ | 110 ch | 192 kg |
| Scrambler 900 | Scrambler | Twin 900 · 270° | 65 ch | 223 kg |
| Bison 1200 V | Custom | V-Twin 1 200 cm³ | 68 ch | 264 kg |
| Guêpe 900 RS | Roadster+ | 3 cyl 900 cm³ | 119 ch | 193 kg |
| Frelon 600 RR | Supersport | 4 cyl 600 · 16 200 tr | 122 ch | 186 kg |
| Fauvette 1000 RR | Sportive | 4 cyl 1 000 cm³ | 207 ch | 198 kg |
| Kaze R1 CP4 | Superbike | 4 cyl Crossplane 998 | 200 ch | 201 kg |
| Corsa V4 S | Superbike | V4 1 103 cm³ · Desmo | 215 ch | 195 kg |
| Albatros 1300 GT | Routière | 4 cyl 1 300 cm³ | 148 ch | 289 kg |
| Voltige E-R | Électrique | Électrique direct | 111 ch | 231 kg |
| Moineau 250 R | Sportive A2 | Twin 249 cm³ | 38 ch | 166 kg |
| Grillon 300 | Roadster A2 | Mono 300 cm³ | 31 ch | 146 kg |
| Gerboise 250 E | Tout-terrain | Mono 250 cm³ | 42 ch | 116 kg |
| Chacal 690 SM | Supermotard | Mono 690 cm³ | 74 ch | 160 kg |
| Hyène 950 RVE | Supermotard | V-Twin 937 cm³ | 114 ch | 200 kg |
| Passereau 125 R | 125 | Mono 2 temps 125 cm³ | 26 ch | 120 kg |
| Roitelet 125 SP | 125 | Mono 2 temps 125 cm³ | 34 ch | 137 kg |
| Crécerelle 250 V2 | Sportive 2 temps | V-twin 90° 2 temps 249 cm³ | 58 ch | 155 kg |
| Alouette 350 S | Néo-rétro | Mono 350 cm³ longue course | 21 ch | 178 kg |
| Hirondelle 350 | Classique | Mono 350 cm³ longue course | 20 ch | 186 kg |
| Buse 900 T | Classique | Twin parallèle 900 | 65 ch | 228 kg |
| Kaze MT 07 | Roadster | Twin CP2 689 cm³ | 73 ch | 184 kg |
| Guépard 765 RS | Roadster | 3 cyl 765 cm³ | 130 ch | 188 kg |
| Isard 1200 GS | Trail | Boxer 1170 cm³ | 125 ch | 238 kg |
| Vagabonde 800 | Scrambler | V-Twin 90° 803 cm³ | 73 ch | 186 kg |
| Merle 1000 Café | Café racer | V-Twin 90° 1 012 cm³ | 95 ch | 206 kg |
| Autour 937 S | Roadster | V-Twin 937 cm³ | 111 ch | 188 kg |
| Épervier 800 XC | Trail | 3 cyl 800 cm³ | 95 ch | 215 kg |
| Bourdon 1200 RS | Roadster+ | 3 cyl 1160 cm³ | 180 ch | 198 kg |
| Bouquetin 700 Rallye | Trail | Twin 690 cm³ | 73 ch | 204 kg |
| Mouflon 1250 GS | Trail | Boxer 1254 cm³ | 136 ch | 249 kg |
| Coyote 883 | Custom | V-Twin 883 cm³ | 52 ch | 247 kg |
| Mammouth 1900 T | Custom | V-Twin 1 923 cm³ | 105 ch | 312 kg |
| Libellule 400 RR | Supersport | 4 cyl 400 cm³ | 78 ch | 188 kg |
| Sirocco 675 R | Supersport | 3 cyl 675 cm³ | 128 ch | 184 kg |
| Gerfaut V4 Tourer | GT | V4 1 158 cm³ | 170 ch | 243 kg |
| Pèlerin 1000 RR-R | Superbike | 4 cyl 1 000 cm³ super-carré | 217 ch | 201 kg |
| Gypaète 1000 R | Superbike | 4 cyl 1 000 cm³ calage variable | 202 ch | 203 kg |
| Hobereau 750 R | Supersport | 4 cyl 750 cm³ | 150 ch | 190 kg |
| Circaète 10 R | Superbike | 4 cyl 998 cm³ | 203 ch | 207 kg |
| Aspic V4 1100 | Superbike | V4 65° 1 099 cm³ | 217 ch | 202 kg |
| Ouragan H2 K | Superbike | 4 cyl 998 compresseur | 231 ch | 238 kg |
| Busard 1340 R | Sport-GT | 4 cyl 1 340 cm³ | 197 ch | 264 kg |
| Cigogne 1800 Bagger | Routière | Flat-6 1 833 cm³ | 126 ch | 367 kg |
| Grue 1000 XR | Routière | 4 cyl 999 cm³ | 165 ch | 226 kg |
| Étincelle 11 kW | Électrique | Électrique 11 kW | 24 ch | 142 kg |
| Éclipse SBK-E | Électrique | Électrique 171 ch | 173 ch | 258 kg |

</details>

<details>
<summary>Voitures (66)</summary>

| Modèle | Catégorie | Architecture | Puissance | Masse |
|---|---|---|---|---|
| Pivoine 1.0 T | Citadine | 3 cyl Turbo • Traction | 111 ch | 1010 kg |
| Solano 200 GT | Coupé | 4 cyl Atmo • Propulsion | 195 ch | 1240 kg |
| Valmont 340i | Berline | 6 cyl ligne • Propulsion | 342 ch | 1560 kg |
| Tonnerre V8 5.0 | Muscle | V8 5.0 Atmo • Propulsion | 450 ch | 1650 kg |
| Cimes RS4 | Rallye | Boxer 4 Turbo • Intégrale | 320 ch | 1380 kg |
| Apex GT3 RS | Piste | Flat-6 4.0 Atmo • Propulsion | 525 ch | 1450 kg |
| Vento V10 | Supercar | V10 5.2 • Propulsion | 606 ch | 1370 kg |
| Bivouac 4×4 V6 | 4×4 | V6 3.5 • Intégrale | 246 ch | 2050 kg |
| Éclair EV AWD | Électrique | Électrique • Intégrale | 468 ch | 1880 kg |
| Puce 660 | Citadine | 3 cyl 660 Turbo • Traction | 64 ch | 830 kg |
| Luciole 1.2 | Citadine | 3 cyl 1.2 • Traction | 83 ch | 1045 kg |
| Libellule e | Citadine | Électrique 136 ch • Traction | 136 ch | 1480 kg |
| Colibri 500 S | Citadine | 4 cyl 1.4 Turbo • Traction | 165 ch | 1070 kg |
| Mistral 1.5 | Compacte | 4 cyl Turbo • Traction | 150 ch | 1305 kg |
| Zéphyr Type-X | Compacte | 4 cyl Turbo 330 ch • Traction | 330 ch | 1385 kg |
| Altaïr 400 | Compacte | 5 cyl Turbo 400 ch • Intégrale | 400 ch | 1545 kg |
| Chamois 1300 | Classique | 4 cyl 1.3 atmo • Traction | 78 ch | 690 kg |
| Berlinette 1600 | Classique | 4 cyl 1.6 • Propulsion arrière | 138 ch | 715 kg |
| Comète 68 Fastback | Classique | V8 6.4 • Propulsion | 325 ch | 1580 kg |
| Hachi 86 | Classique | 4 cyl 1.6 16S • Propulsion | 130 ch | 940 kg |
| Quattra Groupe B | Classique | 5 cyl Turbo 480 ch • Intégrale | 480 ch | 1090 kg |
| Brise RS Roadster | Cabriolet | 4 cyl 2.0 atmo • Propulsion | 184 ch | 1030 kg |
| Riviera 4.0 Cabriolet | Cabriolet | V8 4.0 Turbo • Propulsion | 503 ch | 1790 kg |
| Criquet R500 | Cabriolet | 4 cyl 2.0 • Propulsion | 263 ch | 560 kg |
| Onyx 86 GR | Coupé | Boxer 4 2.4 • Propulsion | 234 ch | 1275 kg |
| Kitsune Z 400 | Coupé | V6 3.0 biturbo • Propulsion | 405 ch | 1570 kg |
| Kitsune 370 | Coupé | V6 3.7 atmo • Propulsion | 332 ch | 1500 kg |
| Kitsune 240 | Classique | 6 cyl ligne 2.4 • Propulsion | 151 ch | 1045 kg |
| Valmont M4 C | Coupé | 6 cyl ligne biturbo • Propulsion | 510 ch | 1650 kg |
| Godaï R35 | Coupé | V6 3.8 biturbo • Intégrale | 570 ch | 1720 kg |
| Aurélia GT V12 | GT | V12 6.5 atmo • Propulsion | 800 ch | 1630 kg |
| Sterling V8 Vantage | GT | V8 4.0 biturbo • Propulsion | 535 ch | 1605 kg |
| Démon 6.2 S | Muscle | V8 6.2 compresseur • Propulsion | 717 ch | 1995 kg |
| Raie Z06 | Muscle | V8 5.5 atmo vilebrequin plat • Propulsion | 670 ch | 1560 kg |
| Braise VII GTI 220 | Compacte | 4 cyl 2.0 Turbo • Traction | 220 ch | 1370 kg |
| Braise VIII R | Compacte | 4 cyl 2.0 Turbo 320 ch • Intégrale | 320 ch | 1550 kg |
| Fauve S16 | Citadine | 4 cyl 2.0 16S atmo • Traction | 137 ch | 1050 kg |
| Martinet Sport 1.6 | Citadine | 4 cyl 1.6 atmo • Traction | 136 ch | 1040 kg |
| Brise 1.6 Roadster | Cabriolet | 4 cyl 1.6 16S • Propulsion | 115 ch | 955 kg |
| Escale 2.0 D Taxi | Taxi | 4 cyl 2.0 Turbo Diesel • Propulsion | 136 ch | 1690 kg |
| Escale e-Taxi | Taxi | Électrique 204 ch • Propulsion | 204 ch | 1940 kg |
| Ambassade 220 | Berline | 4 cyl Turbo • Propulsion | 197 ch | 1680 kg |
| Quadrifoglio V6 | Berline | V6 2.9 biturbo • Propulsion | 510 ch | 1620 kg |
| Foudre Triphase | Électrique | Trimoteur 1020 ch • Intégrale | 1020 ch | 2160 kg |
| Éclair EV Propulsion | Électrique | Électrique 283 ch • Propulsion | 283 ch | 1765 kg |
| Éclair Y Crossover | Électrique | Électrique 384 ch • Intégrale | 384 ch | 1995 kg |
| Foudre X Triphase | Électrique | Trimoteur électrique 1020 ch • Intégrale | 1020 ch | 2455 kg |
| Monolithe Trimoteur | Électrique | Trimoteur électrique 845 ch • Intégrale | 845 ch | 3100 kg |
| Éclair Roadster | Électrique | Électrique 292 ch • Propulsion | 292 ch | 1305 kg |
| Éclair Roadster II | Hypercar | Bimoteur électrique arrière 1360 ch • Propulsion | 1360 ch | 1700 kg |
| Boréal RS6 Break | Familiale | V8 4.0 biturbo • Intégrale | 600 ch | 2070 kg |
| Fjord 240 Break | Familiale | 4 cyl 2.3 • Propulsion | 131 ch | 1340 kg |
| Tribu 7 | Familiale | 4 cyl Turbo • Traction | 160 ch | 1610 kg |
| Massif 2.0 AWD | SUV | 4 cyl Turbo • Intégrale | 218 ch | 1690 kg |
| Titan V8 S | SUV | V8 4.0 biturbo • Intégrale | 650 ch | 2200 kg |
| Mulet 4×4 court | 4×4 | 4 cyl 1.5 • Intégrale | 102 ch | 1110 kg |
| Baroudeur Pick-up | Utilitaire | 4 cyl biturbo diesel • Intégrale | 213 ch | 2130 kg |
| Colosse V8 Raptor | Utilitaire | V8 compresseur 700 ch • Intégrale | 700 ch | 2650 kg |
| Facteur Fourgonnette | Utilitaire | 4 cyl 1.5 turbo diesel • Traction | 102 ch | 1390 kg |
| Atelier Grand Fourgon | Utilitaire | 4 cyl 2.2 turbo diesel • Propulsion | 170 ch | 2180 kg |
| Corsaire V8 T | Supercar | V8 3.9 biturbo vilebrequin plat • Propulsion | 720 ch | 1435 kg |
| Tempête V12 SV | Supercar | V12 6.5 atmo • Intégrale | 770 ch | 1600 kg |
| Absolue Seize | Hypercar | W16 8.0 quadriturbo • Intégrale | 1500 ch | 1995 kg |
| Néréide EV | Hypercar | 4 moteurs 1914 ch • Intégrale | 1914 ch | 2150 kg |
| Apex Turbo S | Sportive | Flat-6 3.6 biturbo hybride • Intégrale | 711 ch | 1725 kg |
| Apex Héritage 4.0 | Sportive | Flat-6 4.0 Atmo • Propulsion | 395 ch | 1250 kg |

</details>

## Commandes

| Touche | Action |
|---|---|
| `Z` `Q` `S` `D` / Flèches | Accélérer, freiner, diriger |
| `E` / `A` | Passer / rétrograder un rapport |
| `B` | Mode de boîte : Éco, Route, Sport, Manuelle |
| `Espace` | Frein arrière / frein à main |
| `C` | Changer de caméra (dont vue intérieure et vue libre) |
| Souris glissée, molette | Regarder autour, zoomer |
| `H` | Recentrer la vue |
| `U` | Plein écran (sur téléphone : bouton de rotation pour passer en paysage) |
| `J` | Jour, soir, nuit, cycle |
| `X` | Pleins phares, la nuit |
| `M` | Grande carte (téléportation au clic) |
| `G` / `L` | Garage / livraisons et taxi |
| `V` | Basculer moto / voiture |
| `R` | Replacer et réparer |
| `Échap` | Menu / pause |

**Faire glisser une voiture.** Sur une propulsion ou une intégrale, coupez « Antipatinage » dans le menu : gaz bien ouverts (ou un coup de frein à main), l'arrière part et se tient. Volant vers l'intérieur : plus d'angle ; volant droit : dérive douce ; pied levé : la voiture se remet en ligne. En conduite normale, elle reste sur ses pneus.

**Vue intérieure et casque.** Le menu propose une tête qui suit le virage ou une vue fixe. « Vue verrouillée » empêche de déplacer la caméra par mégarde en touchant l'écran.

Toutes les touches se modifient dans le menu.

### Manette et Steam Deck

`RT` accélère, `LT` freine, stick gauche pour diriger, `A` frein arrière, `B` embrayage, `LB`/`RB` rapports, `X` repartir, `Y` vue, `Vue` carte, `Menu` réglages, croix : colis, garage, véhicule, pleins phares. Les menus se parcourent à la croix (`A` valide, `B` revient).

Sur Steam Deck, ajoutez Chrome à Steam comme jeu non Steam, lancez-le depuis Steam et choisissez la disposition « Gamepad ». Sans cela, SteamOS transforme les boutons en clavier et souris. Si Chrome, installé en Flatpak, ne voit pas la manette : `flatpak --user override --filesystem=/run/udev:ro com.google.Chrome`, puis relancez-le.

### Application Linux, Steam Deck et Windows

À télécharger dans les [versions publiées](https://github.com/gtredlink/B3D/releases/latest) ; elle marche hors ligne.

- **Linux et Steam Deck** : `B3D-linux-x64.AppImage` (Propriétés → autoriser l'exécution), ou `B3D-linux-x64.tar.gz` à décompresser, puis lancer `b3d`.
- **Steam Deck** : [mode opératoire pas à pas](STEAM_DECK.md), de l'installation à la mise à jour.
- **Windows** : `B3D-windows-x64.exe`, sans installation. Il n'est pas signé : Windows affiche un avertissement au premier lancement.

`F11` bascule le plein écran, `Ctrl+Q` quitte, `--fenetre` démarre en fenêtre. Les sauvegardes sont séparées de celles du site. Construction : `npm run build`, puis `npm ci && npm run linux` dans `bureau/` ; un tag `v*` publie une version.

### Mobile

- Pilotage au choix dans le menu : **Auto**, **Accéléromètre** (HTTPS requis, autorisation demandée sur iOS), **Boutons**, **Désactivé**.
- Direction au doigt : **flèches** ou **curseur** horizontal progressif.
- Orientation **Auto**, **Paysage** ou **Portrait**. Glisser un doigt sur l'image pour regarder autour, pincer pour zoomer.

## Dessiner ou modifier un véhicule

Quatre étapes, sans relire les gros fichiers de dessin :

1. **Partir du vrai modèle** : longueur, largeur, hauteur, empattement et rayon de roue vont dans la fiche (`src/voituresPlus.ts` ou `src/motosPlus.ts`).
2. **Choisir un type** dans `src/autoGabarits.ts` (`TYPES_MODELES`) : il apporte proportions, portes et places. Seuls les écarts au type vont dans `SILHOUETTES` ; le style (optiques, calandre, jantes) dans `src/autoStyles.ts`. Le moteur sous le capot se déduit du texte `architecture` de la fiche.
3. **Contrôler en texte** : `npm run vehicule -- mon_id` donne le type, les cotes, les triangles et chaque défaut avec sa position (hors gabarit, pièce qui flotte). Sans identifiant, tout le parc est vérifié et seuls les défauts sont écrits.
4. **Regarder une seule planche** pour valider la ligne, puis lancer `npm test`, qui refuse les mêmes défauts.

Un accessoire s'accroche toujours à la coque (`carene.surDessus`, `surFlanc`, `surFace`), jamais à une cote libre : il suit alors les changements de proportions.

## Structure

- `src/physique/` : moto, voiture, pneus, boîte de vitesses, sol et bordures, collisions, corps articulé.
- `src/carte/` : génération du monde, mémoire des mondes, rendu par tuiles.
- `src/audio/` : voix moteur et synthèse `AudioWorklet`.
- `src/trafic.ts`, `src/itineraire.ts` : circulation et GPS.
- `src/autoGabarits.ts` : types de carrosserie, proportions et bornes contrôlées par les tests. Lire son en-tête avant d'ajouter une voiture.
- `src/motos.ts`, `src/motosPlus.ts`, `src/voitures.ts`, `src/voituresPlus.ts` : fiches techniques.
- `src/modeleMoto.ts`, `src/modeleVoiture.ts` : carrosseries, habitacles et déformations.
- `src/livraisons.ts`, `src/frolements.ts`, `src/garage.ts` : missions, primes, préparation.
- `src/heure.ts`, `src/monde.ts`, `src/camera.ts`, `src/mobile.ts`, `src/hud.ts` : ciel, vues, commandes tactiles, affichage.
- `tests/` : tests unitaires et physiques Node (`node --test`).

## Développement

```sh
npm install
npm run dev      # http://localhost:5180
npm test
npm run build
```

## Licence

Distribué sous licence [GNU GPL v3.0](LICENSE) (`GPL-3.0-only`).
