# B3D

Jeu de conduite moto et voiture en 3D dans le navigateur (TypeScript, Three.js, Vite).

Jouable en ligne : <https://gtredlink.github.io/b3d/>

## Contenu

- Grande Île d'Azur (~121 km²) : ville côtière (Port-Azur), Autodrome, autoroute A1 avec viaduc, col alpin en lacets, canyon, spéciale gravier et pistes de terre. La piste d'essai de 3,1 km reste aussi accessible depuis le menu.
- 20 véhicules (10 motos et 10 voitures) avec physique dédiée, synthèse sonore moteur en temps réel (`AudioWorklet`), usure de carburant et dégâts progressifs selon la vitesse d'impact.
- Stations-service, garages (pièces performance et cosmétique) et missions de livraison (tailles S à XL selon l'emport du véhicule).
- Clavier, manette et commandes mobiles (tactile et accéléromètre).

## Commandes

| Touche | Action |
|---|---|
| `Z` `Q` `S` `D` / Flèches | Accélérer, freiner, diriger |
| `M` | Grande carte (téléportation au clic) |
| `G` | Garage |
| `L` | Livraisons |
| `C` | Changer de caméra |
| `V` | Basculer moto / voiture |
| `R` | Replacer et réparer |
| `Échap` | Menu / pause |

## Développement

```sh
npm install
npm run dev      # http://localhost:5180
npm test
npm run build
```
