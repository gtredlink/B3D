# B3D

Jeu de conduite moto et voiture en 3D dans le navigateur (TypeScript, Three.js, Vite).

Jouable en ligne : <https://gtredlink.github.io/b3d/>

## Monde et contenu

- **Grande Île d'Azur** (18,8 × 18,8 km mer comprise, ~157 km de routes, cinq ponts vers les terres de l'Est, le massif du Nord et l'île aux Mouettes, autres îles générées à la demande) : ville côtière dense (Port-Azur), circuit permanent, autoroute A1 et Grand Viaduc, col alpin en lacets, canyon, spéciale gravier et pistes de terre. 31 carrefours à plat, dont 23 giratoires.
- **Piste d'essai** (5,7 km : virages serrés, grande boucle vallonnée, 700 m de ligne droite) accessible depuis le menu.
- **Économie en euros** : livraisons `S` à `XL`, courses de taxi (confort du passager noté), primes de frôlement (plus on va vite, plus ça paie), de haute vitesse et de tonneau retombé sur ses roues, prime de découverte des routes. En face : carburant, préparation et facture de réparation proportionnelle aux dégâts.
- **Stations-service et garages AD** reliés par de vraies bretelles ; préparation mécanique et cosmétique.
- **Entretien** : compteur kilométrique par véhicule, vidange, pneus, freins, amortisseurs et transmission à échéances réelles (×1 à ×1000 au choix, ou aucun). En retard, le véhicule perd en puissance, en freinage et en tenue de route.
- **Circulation de la vraie vie** : flâneurs sous la limite, pressés au-dessus, et parfois deux voitures qui se tirent la bourre sur quelques kilomètres.
- **Gain au kilomètre**, multiplié par la vitesse (jusqu'à ×4), et **défis d'éco-conduite** facultatifs sur les courses et livraisons (+35 % sous la consommation visée).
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

## Véhicules (140)

<details>
<summary>Motos (63)</summary>

| Modèle | Catégorie | Architecture | Puissance | Masse |
|---|---|---|---|---|
| Asahina Sora 125 | 125 | Mono 125 cm³ | 15 ch | 128 kg |
| Vättern Motard 450 | Supermotard | Mono 450 cm³ | 62 ch | 118 kg |
| Asahina Alouette 500 | Néo-rétro | Mono 500 cm³ | 38 ch | 189 kg |
| Felsina Astore 821 | Roadster | V-Twin 90° 821 cm³ | 110 ch | 192 kg |
| Hinksford Rambler 900 | Scrambler | Twin 900 · 270° | 65 ch | 223 kg |
| Milwood Prairie 1200 | Custom | V-Twin 1 200 cm³ | 68 ch | 264 kg |
| Kazehama Triade 900 | Roadster+ | 3 cyl 900 cm³ | 119 ch | 193 kg |
| Kazehama Hayase 600 | Supersport | 4 cyl 600 · 16 200 tr | 122 ch | 186 kg |
| Isarwerk Falke 1000 | Sportive | 4 cyl 1 000 cm³ | 207 ch | 198 kg |
| Kazehama Hayase 1000 | Superbike | 4 cyl Crossplane 998 | 200 ch | 201 kg |
| Felsina Corsa V4 | Superbike | V4 90° 1 103 cm³ | 215 ch | 195 kg |
| Kazehama Tabi 1300 | Routière | 4 cyl 1 300 cm³ | 148 ch | 289 kg |
| Voltane Volute | Électrique | Électrique direct | 111 ch | 231 kg |
| Akashiro Moineau 250 | Sportive A2 | Twin 249 cm³ | 38 ch | 166 kg |
| Asahina Sora 300 | Roadster A2 | Mono 300 cm³ | 31 ch | 146 kg |
| Kazehama Gerboise 250 | Tout-terrain | Mono 250 cm³ | 42 ch | 116 kg |
| Alpkraft Schakal 690 | Supermotard | Mono 690 cm³ | 74 ch | 160 kg |
| Felsina Acrobata 950 | Supermotard | V-Twin 937 cm³ | 114 ch | 200 kg |
| Kazehama Martinet 125 | 125 | Mono 2 temps 125 cm³ | 26 ch | 120 kg |
| Varesina Colibri 125 | 125 | Mono 2 temps 125 cm³ | 34 ch | 137 kg |
| Tsuruga Crécerelle 250 | Sportive 2 temps | V-twin 90° 2 temps 249 cm³ | 58 ch | 155 kg |
| Asahina Alouette 350 | Néo-rétro | Mono 350 cm³ longue course | 21 ch | 178 kg |
| Redditch Hirondelle 350 | Classique | Mono 350 cm³ longue course | 20 ch | 186 kg |
| Hinksford Saltway 900 | Classique | Twin parallèle 900 | 65 ch | 228 kg |
| Hinksford Fleetway 1200 | Roadster néo-rétro | Twin parallèle 1200 | 105 ch | 216 kg |
| Hinksford Brightway 1200 | Café racer | Twin parallèle 1200 | 105 ch | 217 kg |
| Kazehama Mésange 700 | Roadster | Twin CP2 689 cm³ | 73 ch | 184 kg |
| Hinksford Guépard 765 | Roadster | 3 cyl 765 cm³ | 130 ch | 188 kg |
| Isarwerk Gämse 1200 | Trail | Boxer 1170 cm³ | 125 ch | 238 kg |
| Felsina Vagabonda 800 | Scrambler | V-Twin 90° 803 cm³ | 73 ch | 186 kg |
| Felsina Merlo 1000 | Café racer | V-Twin 90° 1 012 cm³ | 95 ch | 206 kg |
| Felsina Astore 937 | Roadster | V-Twin 937 cm³ | 111 ch | 188 kg |
| Hinksford Harrier 800 | Trail | 3 cyl 800 cm³ | 95 ch | 215 kg |
| Hinksford Bourdon 1200 | Roadster+ | 3 cyl 1160 cm³ | 180 ch | 198 kg |
| Kazehama Bouquetin 700 | Trail | Twin 690 cm³ | 73 ch | 204 kg |
| Isarwerk Mufflon 1250 | Trail | Boxer 1254 cm³ | 136 ch | 249 kg |
| Milwood Coyote 883 | Custom | V-Twin 883 cm³ | 52 ch | 247 kg |
| Milwood Mammoth 1900 | Custom | V-Twin 1 923 cm³ | 105 ch | 312 kg |
| Milwood Owl 1800 | Custom | V-Twin 1 801 cm³ | 83 ch | 321 kg |
| Akashiro Libellule 400 | Supersport | 4 cyl 400 cm³ | 78 ch | 188 kg |
| Hinksford Sirocco 675 | Supersport | 3 cyl 675 cm³ | 128 ch | 184 kg |
| Felsina Girifalco V4 | GT | V4 1 158 cm³ | 170 ch | 243 kg |
| Asahina Pèlerin 1000 | Superbike | 4 cyl 1 000 cm³ super-carré | 217 ch | 201 kg |
| Tsuruga Gypaète 1000 | Superbike | 4 cyl 1 000 cm³ calage variable | 202 ch | 203 kg |
| Tsuruga Hobereau 750 | Supersport | 4 cyl 750 cm³ | 150 ch | 190 kg |
| Akashiro Circaète 1000 | Superbike | 4 cyl 998 cm³ | 203 ch | 207 kg |
| Noalese Aspide 1100 | Superbike | V4 65° 1 099 cm³ | 217 ch | 202 kg |
| Akashiro Ouragan Kompressor | Superbike | 4 cyl 998 compresseur | 231 ch | 238 kg |
| Tsuruga Busard 1340 | Sport-GT | 4 cyl 1 340 cm³ | 197 ch | 264 kg |
| Asahina Cigogne 1800 | Routière | Flat-6 1 833 cm³ | 126 ch | 367 kg |
| Isarwerk Kranich 1000 | Routière | 4 cyl 999 cm³ | 165 ch | 226 kg |
| Kazehama Hayase 700 | Supersport | Twin CP2 689 cm³ | 73 ch | 188 kg |
| Kazehama Hayase 900 | Supersport | 3 cyl 890 cm³ | 119 ch | 195 kg |
| Tsuruga Nobushi 600 | Roadster | 4 cyl 600 cm³ | 78 ch | 224 kg |
| Asahina Guêpier 600 | Roadster | 4 cyl 599 cm³ | 96 ch | 198 kg |
| Tsuruga Fauvette 650 | Roadster | V-Twin 90° 645 cm³ | 72 ch | 192 kg |
| Asahina Quatuor 750 | Classique | 4 cyl 736 cm³ | 67 ch | 235 kg |
| Akashiro Goéland 900 | Classique | 4 cyl 903 cm³ | 82 ch | 246 kg |
| Felsina Primadonna 900 | Superbike | V-Twin 90° 916 cm³ | 114 ch | 210 kg |
| Asahina Caravane 750 | Trail rallye | V-Twin 742 cm³ | 60 ch | 229 kg |
| Kazehama Goliath 1200 | Power cruiser | V4 1 198 cm³ | 145 ch | 283 kg |
| Voltane Étincelle 11 kW | Électrique | Électrique 11 kW | 24 ch | 142 kg |
| Motovolta Eclissi | Électrique | Électrique 171 ch | 173 ch | 258 kg |

</details>

<details>
<summary>Voitures (77)</summary>

| Modèle | Catégorie | Architecture | Puissance | Masse |
|---|---|---|---|---|
| Wolfen Piko 1.0 | Citadine | 3 cyl Turbo • Traction | 113 ch | 1070 kg |
| Koromo Kumo 2.0 | Coupé | 4 cyl Atmo • Propulsion | 198 ch | 1240 kg |
| Isarwerk Isar L6 | Berline | 6 cyl ligne • Propulsion | 375 ch | 1670 kg |
| Dearfield Palomino V8 | Muscle | V8 5.0 Atmo • Propulsion | 451 ch | 1680 kg |
| Mutsura Arashi Turbo | Rallye | Boxer 4 Turbo • Intégrale | 270 ch | 1500 kg |
| Zuffen Boxer Piste 4.0 | Piste | Flat-6 4.0 Atmo • Propulsion | 534 ch | 1450 kg |
| Toroni Novillo V10 | Supercar | V10 5.2 • Propulsion | 587 ch | 1510 kg |
| Willow Ridge V6 | 4×4 | V6 3.5 • Intégrale | 259 ch | 2050 kg |
| Faradis Arc Intégrale | Électrique | Électrique • Intégrale | 440 ch | 1844 kg |
| Asahina Mame 660 | Citadine | 3 cyl 660 Turbo • Traction | 60 ch | 830 kg |
| Lionceau Luciole 1.2 | Citadine | 3 cyl 1.2 • Traction | 78 ch | 1000 kg |
| Asahina Tonbo électrique | Citadine | Électrique 136 ch • Traction | 136 ch | 1480 kg |
| Scorza Colibri 165 | Citadine | 4 cyl 1.4 Turbo • Traction | 185 ch | 1110 kg |
| Wolfen Tarn 1.5 | Compacte | 4 cyl Turbo • Traction | 140 ch | 1305 kg |
| Asahina Hayate 330 | Compacte | 4 cyl Turbo 330 ch • Traction | 329 ch | 1430 kg |
| Ringwald Kobalt 400 | Compacte | 5 cyl Turbo 400 ch • Intégrale | 398 ch | 1575 kg |
| Cowley Chamois 1300 | Classique | 4 cyl 1.3 atmo • Traction | 74 ch | 690 kg |
| Dieppoise Berlinette 1600 | Classique | 4 cyl 1.6 • Propulsion arrière | 133 ch | 715 kg |
| Dearfield Palomino 68 | Classique | V8 6.4 • Propulsion | 285 ch | 1580 kg |
| Koromo Hachi 1600 | Classique | 4 cyl 1.6 16S • Propulsion | 126 ch | 940 kg |
| Ringwald Ur-Kobalt Spéciale | Classique | 5 cyl Turbo 480 ch • Intégrale | 478 ch | 1090 kg |
| Hiroka Soyo 2.0 | Cabriolet | 4 cyl 2.0 atmo • Propulsion | 183 ch | 1030 kg |
| Sternau Kurfürst V8 Cabriolet | Cabriolet | V8 4.0 Turbo • Propulsion | 478 ch | 1850 kg |
| Dartley Criquet 2.0 | Cabriolet | 4 cyl 2.0 • Propulsion | 282 ch | 530 kg |
| Koromo Onyx 2.4 | Coupé | Boxer 4 2.4 • Propulsion | 243 ch | 1275 kg |
| Kitano Kitsune 400 | Coupé | V6 3.0 biturbo • Propulsion | 372 ch | 1570 kg |
| Kitano Kitsune 370 | Coupé | V6 3.7 atmo • Propulsion | 338 ch | 1500 kg |
| Kitano Kitsune 240 | Classique | 6 cyl ligne 2.4 • Propulsion | 132 ch | 1045 kg |
| Lionceau Griffe 1.9 | Classique | 4 cyl 1.9 atmo • Traction | 133 ch | 880 kg |
| Wolfen Tarn 1800 | Classique | 4 cyl 1.8 atmo • Traction | 116 ch | 840 kg |
| Valmont Grenadine 16S | Classique | 4 cyl 2.0 16S atmo • Traction | 149 ch | 990 kg |
| Isarwerk Isar 2.3 Homologation | Classique | 4 cyl 2.3 16S atmo • Propulsion | 197 ch | 1200 kg |
| Isarwerk Isar Coupé 343 | Coupé | 6 cyl ligne 3.2 atmo • Propulsion | 343 ch | 1570 kg |
| Koromo Kaminari 3.0 | Coupé | 6 cyl ligne 3.0 biturbo • Propulsion | 330 ch | 1570 kg |
| Kitano Godai 34 | Coupé | 6 cyl ligne 2.6 biturbo • Intégrale | 330 ch | 1560 kg |
| Scorza Saetta Integrale | Classique | 4 cyl 2.0 16S Turbo • Intégrale | 210 ch | 1300 kg |
| Asahina Raiden V6 | Supercar | V6 3.0 atmo • Propulsion | 274 ch | 1370 kg |
| Isarwerk Isar Coupé 510 | Coupé | 6 cyl ligne biturbo • Propulsion | 500 ch | 1725 kg |
| Kitano Godai 570 | Coupé | V6 3.8 biturbo • Intégrale | 638 ch | 1720 kg |
| Cavallari Dodici 800 | GT | V12 6.5 atmo • Propulsion | 800 ch | 1630 kg |
| Ashdown Sterling V8 | GT | V8 4.0 biturbo • Propulsion | 509 ch | 1630 kg |
| Hamtram Vandale 717 | Muscle | V8 6.2 compresseur • Propulsion | 721 ch | 1995 kg |
| Bowman Kestrel V8 | Muscle | V8 5.5 atmo vilebrequin plat • Propulsion | 666 ch | 1660 kg |
| Wolfen Tarn Sport 220 | Compacte | 4 cyl 2.0 Turbo • Traction | 206 ch | 1370 kg |
| Wolfen Tarn X 320 | Compacte | 4 cyl 2.0 Turbo 320 ch • Intégrale | 294 ch | 1550 kg |
| Lionceau Griffe 16S | Citadine | 4 cyl 2.0 16S atmo • Traction | 135 ch | 1050 kg |
| Tsuruga Tsubame 1.6 | Citadine | 4 cyl 1.6 atmo • Traction | 135 ch | 1040 kg |
| Hiroka Soyo 1.6 | Cabriolet | 4 cyl 1.6 16S • Propulsion | 119 ch | 955 kg |
| Sternau Kontor Diesel Taxi | Taxi | 4 cyl 2.0 Turbo Diesel • Propulsion | 139 ch | 1690 kg |
| Wolfen Elek Taxi | Taxi | Électrique 204 ch • Propulsion | 204 ch | 1940 kg |
| Sternau Kontor 197 | Berline | 4 cyl Turbo • Propulsion | 182 ch | 1680 kg |
| Meneghina Fortuna V6 | Berline | V6 2.9 biturbo • Propulsion | 506 ch | 1620 kg |
| Faradis Foudre Triphase | Électrique | Trimoteur 1020 ch • Intégrale | 1020 ch | 2160 kg |
| Faradis Arc Propulsion | Électrique | Électrique 283 ch • Propulsion | 283 ch | 1700 kg |
| Faradis Arc Cross | Électrique | Électrique 384 ch • Intégrale | 384 ch | 1995 kg |
| Faradis Foudre Cross | Électrique | Trimoteur électrique 1020 ch • Intégrale | 1020 ch | 2455 kg |
| Faradis Monolithe | Électrique | Trimoteur électrique 845 ch • Intégrale | 845 ch | 3100 kg |
| Faradis Éclair | Électrique | Électrique 292 ch • Propulsion | 292 ch | 1235 kg |
| Faradis Éclair II | Hypercar | Bimoteur électrique arrière 1360 ch • Propulsion | 1360 ch | 1700 kg |
| Ringwald Basalt Break 600 | Familiale | V8 4.0 biturbo • Intégrale | 573 ch | 2070 kg |
| Norrvik Fjord Break 2.3 | Familiale | 4 cyl 2.3 • Propulsion | 114 ch | 1340 kg |
| Wolfen Tribu 7 | Familiale | 4 cyl Turbo • Traction | 151 ch | 1540 kg |
| Wolfen Bergen 4×4 | SUV | 4 cyl Turbo • Intégrale | 198 ch | 1690 kg |
| Toroni Bisonte V8 | SUV | V8 4.0 biturbo • Intégrale | 657 ch | 2200 kg |
| Tsuruga Mulet 4×4 | 4×4 | 4 cyl 1.5 • Intégrale | 95 ch | 1110 kg |
| Dearfield Mesa Désert | Utilitaire | 4 cyl biturbo diesel • Intégrale | 192 ch | 2400 kg |
| Dearfield Colosse V8 | Utilitaire | V8 compresseur 700 ch • Intégrale | 666 ch | 2756 kg |
| Valmont Facteur 1.5 | Utilitaire | 4 cyl 1.5 turbo diesel • Traction | 91 ch | 1390 kg |
| Sternau Kasten 2.2 | Utilitaire | 4 cyl 2.2 turbo diesel • Propulsion | 145 ch | 2180 kg |
| Cavallari Corsaro V8 | Supercar | V8 3.9 biturbo vilebrequin plat • Propulsion | 679 ch | 1435 kg |
| Cavallari Quaranta | Supercar | V8 2.9 biturbo vilebrequin plat • Propulsion | 482 ch | 1235 kg |
| Cavallari Belcanto Targa | Supercar | V8 3.5 40 soupapes vilebrequin plat • Propulsion | 398 ch | 1450 kg |
| Toroni Burrasca V12 | Supercar | V12 6.5 atmo • Intégrale | 724 ch | 1600 kg |
| Molsac Absolue W16 | Hypercar | W16 8.0 quadriturbo • Intégrale | 1500 ch | 1995 kg |
| Jadran Bura électrique | Hypercar | 4 moteurs 1914 ch • Intégrale | 1914 ch | 2150 kg |
| Zuffen Boxer Biturbo | Sportive | Flat-6 3.6 biturbo hybride • Intégrale | 796 ch | 1725 kg |
| Canto Héritage 4.0 | Sportive | Flat-6 4.0 Atmo • Propulsion | 430 ch | 1250 kg |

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
3. **Contrôler en texte** : `npm run vehicule -- mon_id` donne le type, les cotes, les triangles et chaque défaut avec sa position (hors gabarit, pièce qui flotte, chiffre incohérent de la fiche : couple, puissance au litre, boîte trop courte, réservoir…). Sans identifiant, tout le parc est vérifié et seuls les défauts sont écrits.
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
