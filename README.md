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

## Véhicules (119)

<details>
<summary>Motos (51)</summary>

| Modèle | Catégorie | Architecture | Puissance | Masse |
|---|---|---|---|---|
| Hondo CB 125 R | 125 | Mono 125 cm³ | 15 ch | 128 kg |
| Huskvarna FS 450 S | Supermotard | Mono 450 cm³ | 62 ch | 118 kg |
| Hondo GB 500 TT | Néo-rétro | Mono 500 cm³ | 38 ch | 189 kg |
| Ducatti Monstra 821 | Roadster | V-Twin 90° 821 cm³ | 110 ch | 192 kg |
| Triomph Scrambler 900 | Scrambler | Twin 900 · 270° | 65 ch | 223 kg |
| Harvey-Davison Sportstar 1200 | Custom | V-Twin 1 200 cm³ | 68 ch | 264 kg |
| Yamada MT-09 S | Roadster+ | 3 cyl 900 cm³ | 119 ch | 193 kg |
| Yamada YZF-R6 X | Supersport | 4 cyl 600 · 16 200 tr | 122 ch | 186 kg |
| BMV S 1000 RX | Sportive | 4 cyl 1 000 cm³ | 207 ch | 198 kg |
| Yamada YZF-R1 X | Superbike | 4 cyl Crossplane 998 | 200 ch | 201 kg |
| Ducatti Panigala V4 S | Superbike | V4 1 103 cm³ · Desmo | 215 ch | 195 kg |
| Yamada FJX 1300 | Routière | 4 cyl 1 300 cm³ | 148 ch | 289 kg |
| Zeno SR/E | Électrique | Électrique direct | 111 ch | 231 kg |
| Kawazaki Ninjo 250 | Sportive A2 | Twin 249 cm³ | 38 ch | 166 kg |
| Hondo CB 300 R | Roadster A2 | Mono 300 cm³ | 31 ch | 146 kg |
| Yamada WR 250 E | Tout-terrain | Mono 250 cm³ | 42 ch | 116 kg |
| KTN 690 SMK R | Supermotard | Mono 690 cm³ | 74 ch | 160 kg |
| Ducatti Hypermotarde 950 | Supermotard | V-Twin 937 cm³ | 114 ch | 200 kg |
| Yamada TZX 125 | 125 | Mono 2 temps 125 cm³ | 26 ch | 120 kg |
| Cagliva Mitto 125 | 125 | Mono 2 temps 125 cm³ | 34 ch | 137 kg |
| Suzuka RGX 250 Gamma | Sportive 2 temps | V-twin 90° 2 temps 249 cm³ | 58 ch | 155 kg |
| Hondo GB 350 S | Néo-rétro | Mono 350 cm³ longue course | 21 ch | 178 kg |
| Royal Anfield Classique 350 | Classique | Mono 350 cm³ longue course | 20 ch | 186 kg |
| Triomph Bonnevilla T100 | Classique | Twin parallèle 900 | 65 ch | 228 kg |
| Yamada MT-07 N | Roadster | Twin CP2 689 cm³ | 73 ch | 184 kg |
| Triomph Street Tripla 765 | Roadster | 3 cyl 765 cm³ | 130 ch | 188 kg |
| BMV R 1200 GX | Trail | Boxer 1170 cm³ | 125 ch | 238 kg |
| Ducatti Scrambla 800 | Scrambler | V-Twin 90° 803 cm³ | 73 ch | 186 kg |
| Ducatti Sport 1000 Café | Café racer | V-Twin 90° 1 012 cm³ | 95 ch | 206 kg |
| Ducatti Monstra 937 | Roadster | V-Twin 937 cm³ | 111 ch | 188 kg |
| Triomph Tigre 800 XC | Trail | 3 cyl 800 cm³ | 95 ch | 215 kg |
| Triomph Speed Tripla 1200 | Roadster+ | 3 cyl 1160 cm³ | 180 ch | 198 kg |
| Yamada Ténérif 700 | Trail | Twin 690 cm³ | 73 ch | 204 kg |
| BMV R 1250 GX | Trail | Boxer 1254 cm³ | 136 ch | 249 kg |
| Harvey-Davison Irone 883 | Custom | V-Twin 883 cm³ | 52 ch | 247 kg |
| Harvey-Davison Breakaut 117 | Custom | V-Twin 1 923 cm³ | 105 ch | 312 kg |
| Harvey-Davison Softel Slim S | Custom | V-Twin 1 801 cm³ | 83 ch | 321 kg |
| Kawazaki Ninjo ZX-4 RX | Supersport | 4 cyl 400 cm³ | 78 ch | 188 kg |
| Triomph Daytonia 675 | Supersport | 3 cyl 675 cm³ | 128 ch | 184 kg |
| Ducatti Multistrata V4 | GT | V4 1 158 cm³ | 170 ch | 243 kg |
| Hondo CBZ 1000 RR-R | Superbike | 4 cyl 1 000 cm³ super-carré | 217 ch | 201 kg |
| Suzuka GSX-1000 R | Superbike | 4 cyl 1 000 cm³ calage variable | 202 ch | 203 kg |
| Suzuka GSX-750 R | Supersport | 4 cyl 750 cm³ | 150 ch | 190 kg |
| Kawazaki Ninjo ZX-10 X | Superbike | 4 cyl 998 cm³ | 203 ch | 207 kg |
| Aprilla RSV4 1100 X | Superbike | V4 65° 1 099 cm³ | 217 ch | 202 kg |
| Kawazaki Ninjo H2 K | Superbike | 4 cyl 998 compresseur | 231 ch | 238 kg |
| Suzuka Hayabuza 1340 | Sport-GT | 4 cyl 1 340 cm³ | 197 ch | 264 kg |
| Hondo Goldwind 1800 | Routière | Flat-6 1 833 cm³ | 126 ch | 367 kg |
| BMV S 1000 XL | Routière | 4 cyl 999 cm³ | 165 ch | 226 kg |
| Zeno FXE 11 kW | Électrique | Électrique 11 kW | 24 ch | 142 kg |
| Enerjica Égo | Électrique | Électrique 171 ch | 173 ch | 258 kg |

</details>

<details>
<summary>Voitures (68)</summary>

| Modèle | Catégorie | Architecture | Puissance | Masse |
|---|---|---|---|---|
| Volkstadt Hop! 1.0 T | Citadine | 3 cyl Turbo • Traction | 113 ch | 1070 kg |
| Toyama GT 86 S | Coupé | 4 cyl Atmo • Propulsion | 198 ch | 1240 kg |
| BMV M340 is | Berline | 6 cyl ligne • Propulsion | 375 ch | 1670 kg |
| Fordham Mustango GT 5.0 | Muscle | V8 5.0 Atmo • Propulsion | 451 ch | 1680 kg |
| Subara Imprezza WRX | Rallye | Boxer 4 Turbo • Intégrale | 270 ch | 1500 kg |
| Porscha 911 GT3 RS | Piste | Flat-6 4.0 Atmo • Propulsion | 534 ch | 1450 kg |
| Lamborgino Huracano V10 | Supercar | V10 5.2 • Propulsion | 587 ch | 1510 kg |
| Jipp Wranglar V6 | 4×4 | V6 3.5 • Intégrale | 259 ch | 2050 kg |
| Telsa Modèle 3 AWD | Électrique | Électrique • Intégrale | 440 ch | 1844 kg |
| Hondo N-Uno 660 | Citadine | 3 cyl 660 Turbo • Traction | 60 ch | 830 kg |
| Pigeot 2.8 PureTek | Citadine | 3 cyl 1.2 • Traction | 78 ch | 1000 kg |
| Hondo é | Citadine | Électrique 136 ch • Traction | 136 ch | 1480 kg |
| Abarto 595 Turisma | Citadine | 4 cyl 1.4 Turbo • Traction | 185 ch | 1110 kg |
| Volkstadt Golfe VII 1.5 | Compacte | 4 cyl Turbo • Traction | 140 ch | 1305 kg |
| Hondo Civix Type-X | Compacte | 4 cyl Turbo 330 ch • Traction | 329 ch | 1430 kg |
| Audax SR3 400 | Compacte | 5 cyl Turbo 400 ch • Intégrale | 398 ch | 1575 kg |
| Minny Couper 1300 S | Classique | 4 cyl 1.3 atmo • Traction | 74 ch | 690 kg |
| Alpyne A 1600 S | Classique | 4 cyl 1.6 • Propulsion arrière | 133 ch | 715 kg |
| Fordham Mustango 68 Fastback | Classique | V8 6.4 • Propulsion | 285 ch | 1580 kg |
| Toyama Truena 86 | Classique | 4 cyl 1.6 16S • Propulsion | 126 ch | 940 kg |
| Audax Quattra S1 Groupe B | Classique | 5 cyl Turbo 480 ch • Intégrale | 478 ch | 1090 kg |
| Mazuta MX-V RS | Cabriolet | 4 cyl 2.0 atmo • Propulsion | 183 ch | 1030 kg |
| Merkedes C 63 Cabriolet | Cabriolet | V8 4.0 Turbo • Propulsion | 478 ch | 1850 kg |
| Caterhan Sept R500 | Cabriolet | 4 cyl 2.0 • Propulsion | 282 ch | 530 kg |
| Toyama GR 86 X | Coupé | Boxer 4 2.4 • Propulsion | 243 ch | 1275 kg |
| Nissar Z 400 | Coupé | V6 3.0 biturbo • Propulsion | 372 ch | 1570 kg |
| Nissar 370 ZX | Coupé | V6 3.7 atmo • Propulsion | 338 ch | 1500 kg |
| Dattsun 240 ZS | Classique | 6 cyl ligne 2.4 • Propulsion | 132 ch | 1045 kg |
| BMV M4 C | Coupé | 6 cyl ligne biturbo • Propulsion | 500 ch | 1725 kg |
| Nissar GT-X R35 | Coupé | V6 3.8 biturbo • Intégrale | 638 ch | 1720 kg |
| Ferrano 812 Superfasta | GT | V12 6.5 atmo • Propulsion | 800 ch | 1630 kg |
| Asten Marvin V8 Vantaja | GT | V8 4.0 biturbo • Propulsion | 509 ch | 1630 kg |
| Dodger Challengeur Hellkat | Muscle | V8 6.2 compresseur • Propulsion | 721 ch | 1995 kg |
| Chevrolay Corvetta Z06 | Muscle | V8 5.5 atmo vilebrequin plat • Propulsion | 666 ch | 1660 kg |
| Volkstadt Golfe VII GTI | Compacte | 4 cyl 2.0 Turbo • Traction | 206 ch | 1370 kg |
| Volkstadt Golfe VIII R | Compacte | 4 cyl 2.0 Turbo 320 ch • Intégrale | 294 ch | 1550 kg |
| Pigeot 2.6 S16 | Citadine | 4 cyl 2.0 16S atmo • Traction | 135 ch | 1050 kg |
| Suzuka Swifty Sport 1.6 | Citadine | 4 cyl 1.6 atmo • Traction | 135 ch | 1040 kg |
| Mazuta MX-V 1.6 | Cabriolet | 4 cyl 1.6 16S • Propulsion | 119 ch | 955 kg |
| Merkedes E 200 D Taxi | Taxi | 4 cyl 2.0 Turbo Diesel • Propulsion | 139 ch | 1690 kg |
| Volkstadt ID Taxi | Taxi | Électrique 204 ch • Propulsion | 204 ch | 1940 kg |
| Merkedes E 200 | Berline | 4 cyl Turbo • Propulsion | 182 ch | 1680 kg |
| Alva Romeo Julia Quadrifoglia | Berline | V6 2.9 biturbo • Propulsion | 506 ch | 1620 kg |
| Telsa Modèle S Triphase | Électrique | Trimoteur 1020 ch • Intégrale | 1020 ch | 2160 kg |
| Telsa Modèle 3 Propulsion | Électrique | Électrique 283 ch • Propulsion | 283 ch | 1700 kg |
| Telsa Modèle Y | Électrique | Électrique 384 ch • Intégrale | 384 ch | 1995 kg |
| Telsa Modèle X Triphase | Électrique | Trimoteur électrique 1020 ch • Intégrale | 1020 ch | 2455 kg |
| Telsa Cybertrack | Électrique | Trimoteur électrique 845 ch • Intégrale | 845 ch | 3100 kg |
| Telsa Roadstar | Électrique | Électrique 292 ch • Propulsion | 292 ch | 1235 kg |
| Telsa Roadstar II | Hypercar | Bimoteur électrique arrière 1360 ch • Propulsion | 1360 ch | 1700 kg |
| Audax SR6 Break | Familiale | V8 4.0 biturbo • Intégrale | 573 ch | 2070 kg |
| Volvar 240 Break | Familiale | 4 cyl 2.3 • Propulsion | 114 ch | 1340 kg |
| Volkstadt Tourane 7 | Familiale | 4 cyl Turbo • Traction | 151 ch | 1540 kg |
| Volkstadt Tiguar 4×4 | SUV | 4 cyl Turbo • Intégrale | 198 ch | 1690 kg |
| Lamborgino Urux S | SUV | V8 4.0 biturbo • Intégrale | 657 ch | 2200 kg |
| Suzuka Jimnik 4×4 | 4×4 | 4 cyl 1.5 • Intégrale | 95 ch | 1110 kg |
| Fordham Rangers Raptar | Utilitaire | 4 cyl biturbo diesel • Intégrale | 192 ch | 2400 kg |
| Fordham F-155 Raptar R | Utilitaire | V8 compresseur 700 ch • Intégrale | 666 ch | 2756 kg |
| Renaut Kangou | Utilitaire | 4 cyl 1.5 turbo diesel • Traction | 91 ch | 1390 kg |
| Merkedes Sprintor | Utilitaire | 4 cyl 2.2 turbo diesel • Propulsion | 145 ch | 2180 kg |
| Ferrano F8 Tributa | Supercar | V8 3.9 biturbo vilebrequin plat • Propulsion | 679 ch | 1435 kg |
| Ferrano F-40 | Supercar | V8 2.9 biturbo vilebrequin plat • Propulsion | 482 ch | 1235 kg |
| Ferrano F-355 GTS | Supercar | V8 3.5 40 soupapes vilebrequin plat • Propulsion | 398 ch | 1450 kg |
| Lamborgino Aventadora SV | Supercar | V12 6.5 atmo • Intégrale | 724 ch | 1600 kg |
| Bugassi Chirona W16 | Hypercar | W16 8.0 quadriturbo • Intégrale | 1500 ch | 1995 kg |
| Rimek Nevara | Hypercar | 4 moteurs 1914 ch • Intégrale | 1914 ch | 2150 kg |
| Porscha 911 Turbo S | Sportive | Flat-6 3.6 biturbo hybride • Intégrale | 796 ch | 1725 kg |
| Zinger 911 Héritage 4.0 | Sportive | Flat-6 4.0 Atmo • Propulsion | 430 ch | 1250 kg |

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
| `M` | Grande carte : un clic pose un repère et le GPS y guide (téléportation en bac à sable seulement) |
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
