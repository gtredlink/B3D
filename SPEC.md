# B3D : spécification

État : brouillon du 31 décembre 2026, version publiée 0.1.69. Ce document dit **ce que le jeu doit être et respecter**. Le mode d'emploi est dans `README.md`, l'historique dans `CHANGELOG.md`.

## 1. But

Jeu de moto et de voiture en monde ouvert, dans le navigateur, gratuit et libre (GPLv3). On roule, on livre, on entretient ses véhicules. Le plaisir passe par la crédibilité : conduite, circulation et sons d'abord, image volontairement un peu low poly.

Ordre de priorité permanent :
1. bugs ;
2. stabilité ;
3. performances ;
4. cohérence et propreté du code ;
5. qualité de l'existant, conduite et comportement des usagers en tête ;
6. nouveautés.

## 2. Plateformes

| Cible | Commandes | Contrainte |
|---|---|---|
| Téléphone (navigateur) | inclinaison ou curseur horizontal, pédales tactiles | portrait et paysage, aucun élément superposé |
| PC (navigateur, Windows portable) | clavier, souris, manette | qualités `fluide`, `moyen`, `hd`, `ultra` |
| Steam Deck et Linux (AppImage, tar.gz) | manette et tactile mélangés | textes et boutons lisibles sur petit écran |

Cadence visée : 60 images par seconde sur téléphone et sur Steam Deck, selon la qualité choisie. Sous 55, la finesse de l'image s'allège toute seule.

Site statique, sans serveur ni compte. Sauvegarde locale, exportable en fichier.

## 3. Contenu

- **Cartes** : une seule grande carte (Grande Île d'Azur), la piste d'essai, le karting, les circuits de l'Eifel, du Vermandois et du Tardenois, l'exploration d'un lieu réel en bêta.
- **Véhicules** : toujours plus de voitures que de motos. Un modèle vendu en plusieurs versions tient sur une seule carte du catalogue.
- **Mode carrière** : argent gagné par les missions, objectifs, collections, maisons, entretien chez soi, hôtels, assurance, entretien, pannes, police, revente.
- **Bac à sable** : tout est débloqué, aucune économie, circuits compris.
- **Journée au circuit, en carrière** : avec son propre véhicule ; usure, carburant, dégâts, glissières et torts envers les autres comptent, selon l'assurance prise pour la journée. Le véhicule n'est jamais perdu là-bas ; la remise en piste ne répare rien.
- **Dégâts** : ils restent sur le véhicule jusqu'à une réparation choisie par le joueur ; ni une mission, ni une épreuve, ni un rechargement ne les efface.
- **Assurance** : au devis, le joueur choisit de déclarer ou de payer lui-même ; sans déclaration, pas de malus.
- **Défi éco** : simple bonus, sans chronomètre, cible tenable avec le véhicule conduit.
- **Énergie** : carburant à la station, courant à la borne ; une hybride sans prise ne se recharge pas.

## 4. Règles de jeu

### Conduite
- C1. Aucune aide cachée : ce qui aide le joueur est affiché ou réglable. Le jeu reste jouable et jamais frustrant.
- C2. Accélération, freinage et vitesse de pointe se comparent aux essais publiés du véhicule d'origine.
- C3. Les aides électroniques sont celles de l'époque du véhicule ; elles restent muettes en conduite normale.
- C4. Aucune remise en route automatique après une chute ou un tonneau.
- C5. Quatre niveaux de glisse. Arcade : la voiture contrebraque seule. Accessible et Réaliste : le stick commande l'effort du volant et le tête-à-queue est freiné, un peu en Réaliste, davantage en Accessible. Simulation pure : volant brut. En glisse, roues et volant montrent leur angle réel. Niveau de départ : Réaliste, boîte automatique en D.
- C6. Mêmes calculs pour tous les véhicules et tous les lieux. Une fiche ne se cale que sur une mesure sourcée, jamais sur une impression.
- C7. La réponse du stick, des gaz et du frein se règle, avec retour aux valeurs conseillées.
- C8. Le diagnostic n'enregistre qu'à la demande du joueur et n'envoie rien.

### Usagers
- U1. Ils respectent le code de la route français ; le calme est la règle, la faute l'exception.
- U2. Personne n'apparaît ni ne disparaît sous les yeux du joueur.
- U3. Les véhicules courants dominent ; les modèles exclusifs restent rares.

### Entretien, argent, police
- E1. La station fait le plein, rien d'autre. Les réparations se font au garage ou par la dépanneuse.
- E2. Vidange, usure et casse dépendent du véhicule, de sa préparation et de la façon de conduire.
- E3. Seuls les garages BD affichent leurs prix et font des promotions. Aucun garage BD sur un circuit.
- E4. Aucun compteur trafiqué.
- E5. Un accident dont le joueur n'est pas responsable ne lui coûte rien.
- E6. On ne verbalise que ce que le joueur peut faire dans le jeu : pas les clignotants, qui n'ont pas de commande.
- E7. Tout achat d'atelier passe par un devis accepté par le joueur.
- E8. La fin de la carrière n'arrive que sans argent, sans logement et sans véhicule. Le dernier véhicule ne se vend pas et n'est pas confisqué.
- E9. Le nombre de véhicules dépend des logements ; sans maison, on est locataire, avec une seule place.
- E10. Un accident, un remorquage ou un véhicule détruit n'efface jamais une contravention : la police passe d'abord.
- E11. La police roule avec les mêmes lois physiques que le joueur.
- E12. Aucune assurance ne paie les dégâts d'une fuite devant la police. Police semée ou hors d'usage : poursuite finie, amende majorée par courrier.
- E13. Un barrage n'arrive qu'après cinq minutes de fuite, posé hors de vue. Les agents ne visent que les pneus, et personne n'est jamais blessé.

### Sons
- S1. Jamais stridents, soufflants ni grésillants, même au nom du réalisme.
- S2. Échappement d'origine : une voiture banale ne sonne pas comme une voiture de course.
- S3. Un son validé par le joueur ne change plus sans sa demande.

### Droits
- D1. Noms, logos et livrées inventés, sans marque déposée ni imitation. Le réseau BD est inventé ; l'identité AD reste en réserve (« Charte garage »), sous réserve d'accord.
- D2. Aucune image, aucun son ni modèle 3D récupéré dans le dépôt. Les références restent hors dépôt.
- D3. Données de carte OpenStreetMap et IGN créditées.

### Pneus (voitures)

Huit types et trois gammes (`src/pneumatiques.ts`), rapportés au pneu route de milieu de gamme. Mesuré : 4 saisons 6 % plus long que l'été sur le sec ; éco 28 % de roulement en moins et 16 % plus long sur le mouillé ; semi-slick jusqu'à 10 m de plus sur le mouillé et flottant à 70 km/h au lieu de 80 ([TCS](https://www.tcs.ch/fr/tests-conseils/tests/pneus/pneus-semi-slick.php), [essai de pneus de piste](https://www.tyrereviews.com/Tyre-Tests/2026-AutoBild-Track-Day-Tyre-Test.htm), [comparaison éco et route](https://www.tyrereviews.com/Compare/Multi/Primacy-4-VS-e.Primacy.htm)). Premier prix : environ 19 % plus long sur le mouillé que le haut de gamme ([synthèse d'essais](https://www.tire-reviews.com/Tools/cheap-tyres-worth-it)). Estimé, faute de mesure publique : slick et pluie de course, températures de gomme, rigidités, prix des pneus de course. Un pneu non homologué est interdit sur route ouverte.

## 5. Exigences techniques

- T1. TypeScript et three.js, construits par Vite. Les tests lisent le TypeScript directement avec Node.
- T2. Logique séparée du rendu : circulation, physique, économie et carte se testent sans navigateur.
- T3. Hasard reproductible : une même graine donne la même carte et les mêmes tests.
- T4. Une sauvegarde de n'importe quelle version publiée s'ouvre dans les suivantes.
- T5. Voiture du joueur : 69 500 triangles au plus.
- T6. Tout nouvel élément affiché en conduite s'inscrit au contrôle de chevauchement.
- T7. Cinq langues en plus du français : anglais, allemand, espagnol, italien, portugais.
- T8. Tout nouveau mécanisme est expliqué dans l'onglet Aide.
- T9. La qualité d'image se règle seule selon l'appareil ; le choix du joueur passe avant.
- T10. Chaque préréglage d'image place les curseurs ; le joueur les déplace ensuite. Seul Ultra calcule plus de pixels que l'écran.
- T11. Un gain de performance est mesuré avant et après, sur le même trajet, et ne change ni l'image ni la conduite. Rien n'est calculé pour ce qui est hors champ, sauf le comportement.

## 6. Quand une version est prête

1. Tous les tests passent, sans relance pour masquer un échec.
2. Le jeu démarre et roule sans erreur, sur ordinateur et au format téléphone.
3. Une correction de véhicule est vérifiée sur tout le parc et devient un test.
4. `CHANGELOG.md`, `README.md`, l'aide et les traductions sont à jour.
5. Après publication, le site et les fichiers Linux et Windows sont contrôlés.

## 7. Hors périmètre

Multijoueur, réalité virtuelle, clignotants du joueur, modification du tracé de l'Eifel, réécriture en Rust ou WebAssembly sans décision explicite.

## 8. À trancher

- L'argent et les véhicules peuvent-ils passer entre mode carrière et bac à sable ?
