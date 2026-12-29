---
name: b3d-contribuer
description: Modifier B3D, jeu de moto et de voiture dans le navigateur (TypeScript, three.js) — ajouter ou corriger un véhicule, un son, la carte, la circulation, une mission, puis vérifier. À charger pour toute modification de ce dépôt.
---

# Contribuer à B3D

## Principes du jeu
- Graphisme un peu low poly mais soigné ; physique, circulation et sons réalistes, amusants, jamais frustrants. Il tourne sur téléphone et console portable : le coût par image compte.
- On reconnaît le genre du véhicule visé, sans copie. **Noms inventés**, aucune vraie marque (même en commentaire), aucun logo, image ni modèle 3D récupéré. Les garages AD sont la seule exception, voulue.
- Sons ronds et propres : ni souffle, ni sifflement, ni « clochette ».
- Code, textes et messages en français ; traductions dans `src/langues/`.

## Méthode
1. **Se documenter** avant de toucher à un véhicule : cotes, masse, puissance, couple, boîte, sonorité, comportement. Au moins deux sources qui concordent.
2. **Chercher la cause**, puis corriger à la source commune, pas modèle par modèle.
3. **Rendre la correction durable** : un test (`tests/`) ou une règle d'outil (`outils/fiches.ts`), pas une retouche isolée.
4. **Vérifier selon la nature du travail** : une cote, une physique, un spectre se mesurent ; un dessin et un son se regardent et s'écoutent. Un test vert ne juge pas un dessin.

## Commandes
| Besoin | Commande |
|---|---|
| Jouer en local | `npm run dev` |
| Types et construction | `npx tsc --noEmit`, `npm run build` |
| Un test ciblé | `node --test --test-name-pattern="motif" tests/x.test.ts` |
| Tout tester | `npm test` (long) |
| Contrôler un véhicule en texte | `npm run vehicule -- id` |
| Refaire la photo d'une fiche | `npm run miniatures -- id`, serveur lancé, après tout changement de forme |
| Visibilité au volant | `node outils/visibilite.ts id` |
| Textes sans traduction | `node outils/langues.ts en` |
| Places des décors de taxi | `node outils/poserFonds.ts`, après tout changement de la génération de l'île |

## Où agir
- **Voiture** : fiche `voituresPlus.ts`, type `autoGabarits.ts`, style `autoStyles.ts`, dessin `portraits/`, habitacle `interieurs.ts`, calage sur essais `voituresReglages.ts`, nom `marques.ts`, pays `pays.ts`.
- **Moto** : fiche `motosPlus.ts`, dessin `portraitsMoto/` et `moto*.ts`.
- **Moteur, son** : la voix vient du texte de l'architecture (`audio/voix.ts`). `audio/moteurDsp.ts` contient deux copies du calcul, la classe et le processeur audio : corriger les deux, un test les compare.
- **Flammes et pétarades** : `petarades.ts`, un tempérament par mécanique.
- **Carte** : `carte/mondeProcedural.ts` (tracé), `carte/renduMonde.ts` (image). Les lieux existants ne bougent pas : des parties sauvegardées en dépendent.
- **Circulation** : `trafic.ts` ; chocs `physique/collisions.ts` ; piétons et animaux `pietons.ts`, `animaux.ts`.
- **Boucle de jeu et menus** : `main.ts` ; affichage de conduite `hud.ts`.
- **Autoroutes et limites** : `carte/autoroutes.ts` (chaussées séparées, échangeurs ; test `carte.test.ts`), `carte/limites.ts` (`limiteLegale`, règle unique des limitations ; `autoroutes.test.ts`).
- **Pneus** : `pneusVoitures.ts`, largeurs et gomme de chaque voiture (tenue sous la pluie) ; toute nouvelle voiture y a sa ligne (`adherence.test.ts`).
- **Équipements d'origine et ABS** : `physique/equipements.ts`, électronique de chaque fiche et cadence d'antiblocage ; toute nouvelle fiche s'y inscrit. Son dans `audio/freinage.ts` (`equipements.test.ts`).
- **Régulateur** : `physique/regulateur.ts`, équipement par fiche, suivi et freinage d'urgence (`regulateur.test.ts`).
- **Énergie** : `physique/energie.ts`, modes, récupération, une pédale (`energie.test.ts`, `reglagesEnergie.test.ts`) ; `autonomie.ts`, consommation moyenne et autonomie (`autonomie.test.ts`).
- **Karting** : `karts.ts`, `traficKarts.ts`, `courseKart.ts` (`kartLocation.test.ts`) ; piste `carte/karting.ts`, `carte/renduKarting.ts`.
- **Motos pliées** : `motoPli.ts`, fourche et cadre (`modelesMoto.test.ts`).
- **Site** : `miseAJour.ts`, chargement de la dernière version en ligne (`miseAJour.test.ts`).

## Pièges
- Node lit le TypeScript directement : imports avec `.ts`, pas d'`enum`, pas de propriété déclarée dans un constructeur.
- Repère : avant = (sin cap, −cos cap), soit −z dans une caisse ; droite = +x.
- Tout hasard qui touche la carte ou les tests part d'une graine.
- Les tests de durée échouent sur une machine chargée : les relancer seuls avant de chercher un défaut.
- Ni secret, ni nom de personne, ni chemin personnel dans un fichier du dépôt.

## Avant de proposer un changement

- `node outils/readme.ts --ecrire` met à jour les tableaux de véhicules du README ; `tests/readme.test.ts` échoue s'ils sont périmés ou si une ligne du journal est répétée d'une version à l'autre.
- Un nouveau son extérieur se branche sur le bus `dehors` de `src/son.ts`, étouffé en vue intérieure (`src/audio/habitacle.ts`).
- Une nouvelle clé de stockage `b3d.*` se déclare dans `tests/sauvegardes.test.ts`.
