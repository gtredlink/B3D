# B3D

Jeu de conduite moto et voiture en 3D dans le navigateur (TypeScript, Three.js, Vite).

Jouable en ligne : <https://gtredlink.github.io/b3d/>

## Monde et contenu

- **Grande Île d'Azur** (~121 km², ~100 km de routes) : ville côtière plate (Port-Azur), circuit permanent (Autodrome d'Azur), autoroute A1 à 2×2 voies avec Grand Viaduc, col alpin en lacets (Col des Cimes), canyon ocre, spéciale gravier et pistes de terre.
- **Piste d'essai** (3,1 km) accessible depuis le menu.
- **Stations-service, garages et livraisons** : gestion du carburant/batterie, préparation mécanique (moteur, turbo, poids, pneus, freins, châssis, emport) et cosmétique (peinture, jantes, bandes, aileron), missions de colis `S` à `XL` selon la capacité du véhicule.
- **Physique, circulation et son** : moteurs physiques moto/voiture maison, adhérence par surface, trafic interactif (y compris collisions entre véhicules du trafic), dégâts proportionnels à la vitesse d'impact et synthèse sonore moteur en temps réel (`AudioWorklet`) respectant les angles d'allumage réels.

## Véhicules (23)

### Motos (13)

| Modèle | Catégorie | Architecture | Puissance / Zone rouge |
|---|---|---|---|
| Mésange 125 | 125 | Mono 125 cm³ | 15 ch · 9 000 tr/min |
| Faucon 450 SM | Supermotard | Mono 450 cm³ | 55 ch · 8 800 tr/min |
| Alouette 500 | Classique | Mono 500 cm³ | 34 ch · 6 800 tr/min |
| Vireo 750 R | Roadster | Twin 750 cm³ (270°) | 110 ch · 10 500 tr/min |
| Scrambler 900 | Scrambler | Twin 900 cm³ (270°) | 65 ch · 7 100 tr/min |
| Bison 1200 V | Custom | V-Twin 1 200 cm³ (45°) | 56 ch · 5 200 tr/min |
| Guêpe 900 RS | Roadster+ | 3 cyl 900 cm³ | 131 ch · 11 000 tr/min |
| Frelon 600 RR | Supersport | 4 cyl 600 cm³ | 122 ch · 15 500 tr/min |
| Fauvette 1000 RR | Sportive | 4 cyl 1 000 cm³ | 207 ch · 13 500 tr/min |
| Kaze R1 CP4 | Superbike | 4 cyl Crossplane 998 cm³ | 200 ch · 13 800 tr/min |
| Corsa V4 S | Superbike | V4 1 103 cm³ Twin-Pulse | 216 ch · 14 000 tr/min |
| Albatros 1300 GT | Routière | 4 cyl 1 300 cm³ | 148 ch · 9 400 tr/min |
| Voltige E-R | Électrique | Prise directe | 103 ch · 12 500 tr/min |

### Voitures (10)

| Modèle | Catégorie | Architecture | Puissance / Zone rouge |
|---|---|---|---|
| Pivoine 1.0 T | Citadine | 3 cyl Turbo · Traction | 111 ch · 5 800 tr/min |
| Braise 260 GTI | Compacte | 4 cyl Turbo · Traction DGL | 261 ch · 6 400 tr/min |
| Solano 200 GT | Coupé | 4 cyl Atmo · Propulsion | 195 ch · 7 000 tr/min |
| Valmont 340i | Berline | 6 cyl ligne · Propulsion | 342 ch · 6 700 tr/min |
| Tonnerre V8 5.0 | Muscle | V8 5.0 Atmo · Propulsion | 450 ch · 6 800 tr/min |
| Cimes RS4 | Rallye | Boxer 4 Turbo · Intégrale | 320 ch · 6 800 tr/min |
| Apex GT3 RS | Piste | Flat-6 4.0 Atmo · Propulsion | 525 ch · 8 800 tr/min |
| Vento V10 | Supercar | V10 5.2 · Propulsion | 606 ch · 8 500 tr/min |
| Bivouac 4×4 V6 | 4×4 | V6 3.5 · Intégrale | 246 ch · 5 800 tr/min |
| Éclair EV AWD | Électrique | Bimoteur · Intégrale | 468 ch · 13 500 tr/min |

## Commandes

| Touche | Action |
|---|---|
| `Z` `Q` `S` `D` / Flèches | Accélérer, freiner, diriger |
| `E` / `A` | Passer / rétrograder un rapport |
| `Espace` | Frein arrière / frein à main |
| `M` | Grande carte (téléportation au clic) |
| `G` | Garage |
| `L` | Livraisons |
| `C` | Changer de caméra |
| `V` | Basculer moto / voiture |
| `R` | Replacer et réparer |
| `Échap` | Menu / pause |

### Mobile

- Modes de pilotage dans le menu : **Auto**, **Accéléromètre** (calcul sur le vecteur gravité sans saut à 90°, recalibration manuelle, sensibilité et inversion, HTTPS requis sur mobile), **Boutons**, **Désactivé**.
- Choix d'orientation dans le menu : **Auto**, **Paysage** ou **Portrait**, avec HUD dédié (compteur compact en bas au centre en paysage, bande supérieure partagée et FOV élargi en portrait).

## Structure

- `src/physique/` : dynamique moto et voiture, pneus, aides, collisions.
- `src/carte/` : génération de la Grande Île d'Azur, mémoire des mondes, rendu par tuiles.
- `src/audio/` : synthèse moteur `AudioWorklet`.
- `src/motos.ts`, `src/voitures.ts` : fiches techniques des 23 véhicules.
- `src/modeleMoto.ts`, `src/modeleVoiture.ts` : géométries 3D et déformations.
- `src/mobile.ts`, `src/hud.ts` : contrôles tactiles/accéléromètre et affichage.
- `tests/` : suite de tests unitaires et physiques Node (`node --test`).

## Développement

```sh
npm install
npm run dev      # http://localhost:5180
npm test
npm run build
```

## Licence

Distribué sous licence [GNU GPL v3.0](LICENSE) (`GPL-3.0-only`).
