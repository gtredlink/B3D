# B3D : spécification
État : 3 janvier 2027, version 0.1.96.

Ce document dit ce que le jeu doit faire et respecter. Le mode d'emploi est dans `README.md`. L'historique est dans `CHANGELOG.md`. Chaque domaine cite le fichier qui porte la règle (dans `src/`) et le test qui la contrôle (dans `tests/`). Quand le code et ce texte divergent, l'un des deux est à corriger.

## Sommaire
| | | |
|---|---|---|
| 1. But et priorités | 11. Accidents, dégâts et usure | 21. Météo et heure |
| 2. Règles de fond | 12. Pannes, crevaisons et entretien | 22. Sons |
| 3. Plateformes | 13. Garages, devis, préparation et pneus | 23. Rendu, qualités d'image et performances |
| 4. Commandes | 14. Marché et revente | 24. Interface, langues et accessibilité |
| 5. Modes de jeu | 15. Argent, assurance, dépannage, hôpital et faillite | 25. Sauvegarde et compatibilité |
| 6. Carte, routes et signalisation | 16. Police, radars, permis et courrier | 26. Exigences techniques |
| 7. Circuits et exploration | 17. Missions | 27. Droits et noms |
| 8. Véhicules et fiches | 18. Carburants et recharge | 28. Publication |
| 9. Physique, aides et pneus | 19. Logements, jours, factures, objectifs et bonus | 29. Hors périmètre et à trancher |
| 10. Énergie, régulateur et conduite autonome | 20. Circulation et vie |  |

## 1. But et priorités
Jeu de moto et de voiture en monde ouvert, dans le navigateur. Il est gratuit et libre (GPLv3). On roule, on livre, on porte secours, on entretient ses véhicules.

Le plaisir passe par la crédibilité. La conduite, la circulation et les sons viennent d'abord. L'image est volontairement un peu low poly.

Ordre de priorité permanent :
1. bugs ;
2. stabilité ;
3. performances ;
4. cohérence et propreté du code ;
5. qualité de l'existant, conduite et comportement des usagers en tête ;
6. nouveautés.

Une correction devient un test ou un outil qui l'empêche de revenir.

## 2. Règles de fond
### Conduite
- C1. Aucune aide cachée. Ce qui aide le joueur est affiché ou réglable.
- C2. Le jeu reste jouable et jamais frustrant.
- C3. Accélération, freinage et vitesse de pointe se comparent aux essais publiés du véhicule d'origine.
- C4. Les aides électroniques sont celles de l'époque du véhicule. Elles restent muettes en conduite normale.
- C5. Aucune remise en route automatique après une chute ou un tonneau.
- C6. Mêmes calculs pour tous les véhicules et tous les lieux. Aucun véhicule ni circuit nommé dans la physique (`universelle.test.ts`).
- C7. Une fiche ne se cale que sur une mesure sourcée, jamais sur une impression.
### Usagers
- U1. Ils respectent le code de la route français. Le calme est la règle, la faute l'exception.
- U2. Personne n'apparaît ni ne disparaît sous les yeux du joueur.
- U3. Les véhicules courants dominent. Les modèles exclusifs restent rares.
### Argent, entretien, police
- E1. Une station fait le plein et regonfle les pneus. Elle ne répare rien.
- E2. Usure et casse dépendent du véhicule, de sa préparation et de la façon de conduire.
- E3. Seuls les garages BD affichent leurs tarifs réduits et font des promotions. Aucun garage BD sur un circuit.
- E4. Aucun compteur kilométrique trafiqué.
- E5. Un accident dont le joueur n'est pas responsable ne lui coûte rien.
- E6. On ne verbalise que ce que le joueur peut faire dans le jeu. Les clignotants n'ont pas de commande : ils ne sont jamais reprochés.
- E7. Tout achat d'atelier passe par un devis accepté.
- E8. La partie ne finit que sans argent, sans logement et sans véhicule.
- E9. Le dernier véhicule ne se vend pas et n'est pas confisqué.
- E10. Un accident ou un remorquage n'efface jamais une contravention.
- E11. La police roule avec les mêmes lois physiques que le joueur.
### Public
Le jeu doit convenir aux enfants, surtout la balade sur l'île. Aucun piéton n'est renversé. Les tirs de police ne visent que les pneus et ne blessent personne.

## 3. Plateformes
| Cible | Commandes | Contrainte |
|---|---|---|
| Téléphone et tablette (navigateur) | inclinaison ou curseur, pédales ou curseur de gaz et frein | portrait et paysage, aucun élément superposé |
| PC (navigateur) | clavier, souris, manette | qualités Fluide, Moyen, HD, Ultra |
| Application Linux (AppImage, tar.gz) et Windows (exécutable portable) | idem PC | fonctionne hors ligne |
| Steam Deck | manette et tactile mêlés | textes et boutons lisibles sur petit écran |

- Le site est statique, sans serveur ni compte.
- Au lancement, le site charge la dernière version en ligne. Un onglet resté ouvert prévient qu'une version plus récente existe (`miseAJour.ts`, `miseAJour.test.ts`).
- L'application de bureau : `F11` bascule le plein écran, `Ctrl+Q` quitte, `--fenetre` démarre en fenêtre, `--essai=image.png` contrôle le démarrage (`bureau/principal.cjs`).
- Les sauvegardes de l'application sont séparées de celles du site.
- Sur Steam Deck, la disposition « Gamepad » est nécessaire (`STEAM_DECK.md`).

## 4. Commandes
Toutes les touches se modifient dans le menu (`entrees.ts`). Les codes sont physiques : les touches ci-dessous sont celles d'un clavier français.
| Action | Clavier | Manette |
|---|---|---|
| Accélérer | Z ou flèche haut | RT |
| Freiner | S ou flèche bas | LT |
| Diriger | Q et D, ou flèches | stick gauche |
| Frein arrière ou frein à main | Espace | A |
| Embrayage | Maj gauche | B |
| Rapport supérieur, inférieur | E, A | RB, LB |
| Poids vers l'avant, vers l'arrière | F ou I, R ou K | stick gauche (moto) |
| Repartir, appeler la dépanneuse | Retour arrière | X |
| Changer de vue, recentrer | C, H | Y, R3 |
| Mode de boîte ou d'énergie | B | L3 |
| Récupération ou position B, une pédale | 1, 2 | palettes pour la récupération |
| Régulateur : marche, moins, plus | 4, 5, 6 | Vue + X, Vue + croix bas et haut |
| Régulateur : reprise, distance ou allure | 7, 8 | croix gauche, Vue + croix droite |
| Maintien de voie | « : » | Vue + Y |
| Conduite autonome | W | Vue + clic du stick droit |
| Gyrophares et deux-tons ou lance, gyrophares seuls, barrage | 3, 9, 0 | croix gauche à bord d'un véhicule de secours |
| Grande carte, garage, missions | M, G, L | Vue, croix bas, croix haut |
| Courrier | « ; » | — |
| Pleins phares, heure | X, J | croix droite (phares) |
| Moto ou voiture | V | — |
| Recommencer le tour | Y | — |
| Pluie, qualité d'image, son, mesures, plein écran | O, P, N, T, U | — |
| Marquer un instant (diagnostic) | F8 | Vue + B |
| Menu | Échap | Menu |

- La réponse du stick, des gaz et du frein se règle. « Réponse conseillée » remet les valeurs d'origine (`manette.ts`, `manette.test.ts`).
- La zone morte du stick est de 10 %. La direction se calme quand l'allure monte.
- À moto, le stick tiré au-delà des 3/4 lève la roue (`manette.ts`).
- Une action ajoutée par une mise à jour ne prend pas une touche déjà donnée par le joueur.
- Les menus se parcourent à la croix : A valide, B revient.
- La manette vibre sur antiblocage, roue bloquée, patinage et début de glisse (`retourManette.ts`).
- Mobile (`mobile.ts`, `mobile.test.ts`) : Auto, Accéléromètre (HTTPS, autorisation demandée sur iOS), Curseur ou Désactivé. Gaz et frein au curseur ou aux pédales. L'écran reste allumé.
- Vues : poursuite, poursuite lointaine, proche, casque ou intérieure, guidon ou capot, libre (`camera.ts`).
- Reculer à moto : à l'arrêt, relâcher le frein puis appuyer de nouveau. Le pilote pousse au pied.
- Frein de stationnement : frein à main (frein arrière à moto) tenu 3 s à l'arrêt (`physique/stationnement.ts`, `stationnement.test.ts`).

## 5. Modes de jeu
| Mode | Règle |
|---|---|
| Carrière | argent gagné et dépensé, garage, pannes, assurance, police au choix, maisons, objectifs |
| Bac à sable | tout est gratuit, rien ne se gagne ; sauvegarde, position et chronos séparés |
| Épreuves | véhicule prêté, un objectif, médaille et prime |
| Exploration (bêta) | bac à sable seulement, routes d'un lieu réel |

- La carrière est libre : ni récit, ni ordre imposé, ni délai global.
- L'argent ne vient que des missions, des épreuves, des primes de découverte, des bonus et des objectifs.
- Le joueur ne perd rien à essayer une épreuve : son véhicule et ses dégâts lui sont rendus tels quels.
### Départ d'une carrière
- Les réglages passent en revue écran par écran (`assistant.ts`) : circulation, conducteurs, niveau, aides, usure, assurance, police, boîtier.
- Valeurs proposées : journée d'une heure, usure ×50, circulation dense, averses, police, radars fixes, voitures-radars et rappels du code activés (`main.ts`).
- Le joueur commence en location, avec une place de garage.
- Le premier véhicule acheté, la partie démarre sans repasser par le menu.
### Difficultés (`valeur.ts`)
| Difficulté | Somme de départ | Gains | Part des réparations | Plafond par accident (part du compte) |
|---|---|---|---|---|
| Facile | 25 000 € | ×2 | 40 % | 8 %, pas de résiliation |
| Moyen | 15 000 € | ×1,3 | 75 % | 20 % |
| Difficile | 5 000 € | ×1 | 100 % | 45 % |
| Personnalisé | 15 000 € | 0,5 à 4 | 0 à 2 | 5 à 100 % |

En Personnalisé, assurance, résiliation, dépanneuse et hôpital se coupent un par un.
### Épreuves (`scenarios.ts`, `scenarios.test.ts`)
- 41 épreuves, en sept catégories : contre la montre, terre et gravier, conduite douce, économie, lourdement chargé, sang-froid, circuit.
- Six épreuves se courent sur la Boucle de l'Eifel. Hors piste, le temps compte double.
- Le temps de référence est celui d'un excellent pilote selon les limites du véhicule, la charge, la pente et le revêtement (`tempsReference`). Or à 1,12 fois ce temps sur route fermée, plus large avec de la circulation.
- Une nouvelle médaille verse sa prime. Une épreuve déjà réussie rapporte ensuite 10 % de la prime. Rien au bac à sable.
- Quitter ramène au menu de sa partie, jamais à la liste des épreuves.
- Compte à rebours de 3 s.
| Médaille | Bronze | Argent | Or |
|---|---|---|---|
| Prime, versée une fois par palier | 400 € | 700 € | 1 200 € |

## 6. Carte, routes et signalisation
### Carte
- Une seule grande carte : la Grande Île d'Azur, 24 km de côté mer comprise (`carte/mondeProcedural.ts`, `carte.test.ts`).
- La génération est déterministe : la même graine donne la même carte.
- Une carte agrandie ne déplace rien de ce qui existe. Les achats et missions enregistrés restent valides.
- Aussi : la piste d'essai de 5,7 km (`piste.ts`, `piste.test.ts`).
- Port-Azur, Port-Mimosa et son front de mer, cols, canyon, spéciales de gravier, pistes de terre, côte sauvage, plages (`carte/littoral.ts`, `littoral.test.ts`, `plages.test.ts`).
- Trois autoroutes : A1, A2, A3, avec 18 échangeurs (`carte/autoroutes.ts`, `autoroutes.test.ts`).
### Routes
- Les carrefours sont plans. Les croisements dénivelés passent sur un pont.
- Voies de campagne de 3,5 m au plus. Le reste de la chaussée est un accotement (`carte/largeurs.ts`).
- Les autoroutes ont un terre-plein central, une bande d'arrêt d'urgence et des voies d'insertion peintes à la française.
- Fin d'autoroute avant un rond-point : panneau vers 500 m, triangle à 300 m, rappel à 150 m. Limite par paliers : 130, 110, 90, 70, 50 (`carte/limites.ts`).
- Limitations françaises partout, abaissées sous la pluie. Circulation, radars, GPS et compteur les suivent.
- L'entrée d'une ville est signalée et passe à 50 avant le premier carrefour.
- Rien n'est invisible et solide. Rien n'est visible et traversable.
- Aires d'autoroute (`carte/aires.ts`, `aires.test.ts`) : axe à 30 m de l'autoroute, décélération, bretelle, station, parking, insertion ; glissière continue. `poserFonds.ts` à relancer après tout changement.

### Signalisation
- Panneaux aux tailles françaises réelles : directions avec schéma, triangles avant virages serrés, chevrons, cédez-le-passage (`carte/signalisation.ts`, `signalisation.test.ts`, `node outils/signalisation.ts`).
- Feux tricolores (`carte/feux.ts`, `feux.test.ts`).
- Marquages : rien dans les carrefours, chaque panneau a son obstacle hors chaussée (`carte.test.ts`).
### GPS et découverte (`itineraire.ts`, `itineraire.test.ts`)
- La grande carte pose un repère d'un clic. La téléportation est réservée au bac à sable.
- Plusieurs missions à la fois, une seule suivie par le GPS.
- Filtres : stations, bornes, garages, vendeurs, relais. La liste va du plus proche au plus loin.
- Une route parcourue en entier rapporte une fois 50 € plus 0,08 € par mètre, arrondis à la dizaine.

## 7. Circuits et exploration
| Lieu | Longueur | Particularités |
|---|---|---|
| Autodrome d'Azur | environ 4,6 km | intégré à l'île, vibreurs |
| Boucle de l'Eifel | 20,8 km | sens unique, chrono par secteurs, trois départs dont le tour touriste (19,05 km) |
| Circuit du Vermandois | 2,4 km | quasi plat, huit bacs à gravier |
| Circuit du Tardenois | 3,3 km | vallonné, sept bacs à gravier |
| Triangle de la Vesle | 8,3 km | routes des années 1950, très rapide, deux épingles |
| Karting des Trois Ormes | 1,5 km | bac à sable seulement, jusqu'à 12 autres karts, courses de 3, 5 ou 10 tours |

Fichiers : `carte/circuit.ts`, `carte/touriste.ts`, `carte/karting.ts`, `chrono.ts`, `pilotes.ts`. Tests : `circuit.test.ts`, `circuitsAisne.test.ts`, `touriste.test.ts`, `karting.test.ts`, `traficCircuit.test.ts`, `pilotes.test.ts`, `courses.test.ts`.
- Le tracé de la Boucle de l'Eifel ne se modifie pas.
- Les abords d'un circuit sont relevés un par un. Aucune glissière n'est inventée.
- Un bac à gravier est un vrai terrain : la roue s'enfonce et la voiture s'arrête court.
- Le kart de location (14 ch) et le kart 125 à boîte sont prêtés. Ils ne se vendent pas et ne circulent pas (`kartLocation.test.ts`).
### Journée au circuit, en carrière (`journeeCircuit.ts`, `journeeCircuit.test.ts`)
- Avec son propre véhicule, à l'Eifel, au Vermandois, au Tardenois ou à la Vesle.
- Usure, carburant, dégâts et torts envers les autres comptent. Le véhicule n'est jamais perdu là-bas.
- L'assurance de la route ne vaut pas. Une assurance à la journée se choisit au départ.
| Formule | Prix de la journée | Effet |
|---|---|---|
| Aucune | 0 € | tout est à payer |
| Responsabilité | 45 € | dégâts causés couverts jusqu'à 10 000 € par accident |
| Tous dommages | 80 € + 0,4 % de la valeur, 1 200 € au plus | en plus, réparations au-delà de 500 € + 8 % de la valeur |

- Glissières : remplacées par éléments de 4 m, pliées à partir de 4 m/s d'impact. Barème : déplacement 150 €, 60,69 € le mètre, support 79 €, sécurité 82 €, TVA 19 %.
- Un accident est clos après 6 s sans nouveau choc.
- Dépannage : 40 € pour la remise en piste, 120 € jusqu'aux stands. La remise en piste ne répare rien.
- Plein ou recharge au paddock : 10 % de plus qu'en ville.
### Multijoueur (bêta, `src/multi/`, `multi.test.ts`)
- Bac à sable et circuits seulement, six joueurs au plus, sans circulation ni pilotes. Jamais d'argent, de mission ni de carrière.
- Sans serveur : liaisons WebRTC directes ; relais publics (`RELAIS`) pour se trouver seulement. Code de huit caractères, d'où sont tirés séparément le nom de la salle et la clé. Rien ne se connecte sans un clic.
- Chacun calcule son véhicule et prolonge ceux des autres à la même horloge (`horloge.ts`, `etat.ts`) : à 30 ms de liaison, 95 % des écarts sous 12 cm en conduite brusque. Pas de fantômes : les chocs comptent pour les deux.
- Choc : seule l'information voyage (point, normale, vitesse, deux mouvements), chaque moteur calcule. Refusé s'il n'est pas vraisemblable. Pneus, énergie et dégâts : une fois par seconde.
- Coupure : on continue en local, place gardée une minute. Hôte absent : le jeton passe à un seul autre joueur.
- Rien de ce qui arrive n'est cru sur parole : bornes, débit limité par joueur, noms par `textContent`, bouton « Ignorer ». Un joueur qui a le code peut encore gêner : recréer une partie. Un serveur réglera ce point.

### Exploration d'un lieu réel (bêta, `carte/explo/`, `exploration.test.ts`)
- Lieu cherché par son nom, ses coordonnées ou sur une carte. Europe de l'Ouest, connexion requise.
- Routes et relief tirés de données publiques (IGN, OpenStreetMap), créditées à l'écran.
- Cartes gardées sur l'appareil : 500 Mo au plus sur ordinateur, 200 Mo sur téléphone, 40 Mo au moins. Un bouton les vide.
- Le diagnostic n'enregistre ni le nom ni les coordonnées du lieu exploré.

## 8. Véhicules et fiches
- 265 véhicules : 179 voitures et 86 motos (`voitures.ts`, `voituresPlus.ts`, `motos.ts`, `motosPlus.ts`, `catalogue.test.ts`). Les tableaux du `README.md` sont générés (`readme.test.ts`).
- Toujours plus de voitures que de motos.
- Un modèle vendu en plusieurs versions tient sur une seule carte du catalogue : moteur, boîte, carrosserie, couleur (`familles.ts`, `familles.test.ts`).
- La cohérence des fiches est contrôlée : couple, puissance au litre, boîte, réservoir (`outils/fiches.ts`, `fiches.test.ts`).
- Toute voiture part d'un type de carrosserie (`autoGabarits.ts`). Le style vit à part (`autoStyles.ts`).
- Rien ne flotte sur une carrosserie. Accessoires, plaques et joints suivent la coque (`modeles.test.ts`, `plaques.test.ts`, `silhouettes.test.ts`).
- Chaque fiche a sa miniature (`miniatures.test.ts`).
- Favoris : une étoile par fiche et un filtre (`favoris.ts`, `favoris.test.ts`).

## 9. Physique, aides et pneus
### Modèle
- Physique maison à 1 000 pas par seconde : pneus, suspensions, transferts de charge, bordures, adhérence par surface (`physique/`, `physique.test.ts`).
- Voiture : `physique/voiture.ts` (`voiture.test.ts`, `tenue.test.ts`, `appui.test.ts`, `suspensions.test.ts`).
- Moto : `physique/moto.ts` (`stabiliteMoto.test.ts`, `resserre.test.ts`, `performancesMotos.test.ts`).
- Freinage de 100 à 0 calé sur des mesures publiées (`freinage100.test.ts`, `freinageMoto.test.ts`).
- Le chargement compte par son poids et sa place : arrière affaissé, avant allégé. Affaissement de référence : 6 cm en voiture, 3 cm à moto (`physique/chargement.ts`, `chargement.test.ts`).
- Une roue qui patine ou bloque garde environ les deux tiers de son adhérence sur le sec (`physique/pneu.ts`, `adherence.test.ts`).
### Terrains hors route (`physique/terrains.ts`, `sol.test.ts`)
| Terrain | Adhérence sec | Adhérence mouillé |
|---|---|---|
| Herbe | 0,52 | 0,33 |
| Sous-bois | 0,50 | 0,31 |
| Sable | 0,46 | 0,50 |
| Ocre | 0,58 | 0,40 |
| Rocaille | 0,60 | 0,47 |
| Gravier de bac | 0,45 | 0,42 |
| Neige | 0,34 | 0,29 |
### Niveaux d'aides (`physique/aides.ts`, `glisse.test.ts`)
| Niveau | Adhérence | Aides | Glisse |
|---|---|---|---|
| Arcade | 134 % | toutes | la voiture contrebraque seule |
| Accessible | 113 % | toutes | tête-à-queue freiné |
| Réaliste (départ) | 104 % | celles du modèle d'origine | tête-à-queue un peu freiné |
| Simulation pure | 100 % | aucune, embrayage manuel | volant brut |

- Le niveau de départ est Réaliste, boîte automatique en mode Route (D).
- Changer une aide rend le réglage personnalisé. Un appui sur un niveau remet ses valeurs.
- En glisse, roues et volant montrent leur angle réel. La loi de glisse validée ne change pas sans demande du joueur.
- En Réaliste et Accessible, le stick commande l'effort sur le volant quand la voiture est en travers.
- « Équipement d'origine » ne donne que l'électronique du modèle : ABS, antipatinage, antidérapage, anticabrage. Ce qui manque est annoncé et barré au compteur (`physique/equipements.ts`, `equipements.test.ts`).
- ABS, antipatinage, antidérapage et anti-wheeling se coupent en roulant. Certains modèles ont plusieurs crans (`physique/crans.ts`, `crans.test.ts`).
- Un choc coupe toutes les aides à la conduite. Le joueur les remet lui-même.
### Boîte (`physique/boite.ts`, `boite.test.ts`, `retrogradage.test.ts`)
Modes automatiques Éco, Route, Sport, ou boîte manuelle. Seuils en part de la plage entre ralenti et rupteur, pied levé puis à fond :
| Mode | Montée | Descente |
|---|---|---|
| Éco | 18 à 58 % | 5 à 26 % |
| Route (voiture) | 13 à 95,5 % | 12 à 47 % |
| Sport | 60 à 97,5 % | 34 à 62 % |

À moto, le mode Route garde le moteur un peu plus haut.

## 10. Énergie, régulateur et conduite autonome
### Hybrides et électriques (`physique/energie.ts`, `energie.test.ts`, `hybride.test.ts`, `rechargeable.test.ts`)
- Chaque modèle propose les réglages de son modèle d'origine. Ils sont mémorisés par véhicule.
- Une hybride n'a pas de rapports. Sa batterie vit entre 40 et 80 %.
- Une hybride sans prise ne se recharge pas. Elle ne prend que de l'essence.
- Une rechargeable a quatre sources : EV, AUTO, HV, CHG.
- Récupération à trois niveaux : faible 0,5 m/s², moyenne 1,2, forte 2,25, avec des variantes par modèle.
- Conduite à une pédale : 2,7 m/s², jusqu'à l'arrêt.
- Le panneau d'énergie dit qui travaille.
### Régulateur (`physique/regulateur.ts`, `regulateur.test.ts`)
- Présent seulement si le vrai modèle l'a. Adaptatif seulement si le vrai modèle l'est.
- Distances : 0,4 s, 0,65 s, 1 s.
- Freinage de l'adaptatif : 3 m/s² au plus en voiture, 2 à moto.
- Freinage d'urgence d'une voiture, adaptatif enclenché : alerte, puis partiel à 5 m/s², puis plein, 9 m/s² au plus, moins sur sol glissant.
- Frein : un effleurement sous 12 % de course est ignoré, au-delà de 30 % la coupure est immédiate.
- Il se coupe aussi à l'embrayage, au point mort, sur perte d'adhérence, chute ou choc. L'accélérateur le dépasse sans le couper.
- À moto, l'adaptatif rend la main au-delà de 0,7 rad d'angle.
### Maintien de voie (`physique/maintienVoie.ts`, `maintienVoie.test.ts`)
- Sur les seuls modèles qui l'ont. Actif à partir de 60 km/h, coupé sous 55.
- Effort limité à 40 % du volant : le conducteur l'emporte toujours.
- Sans geste 25 s, il demande les mains. Sans réponse 10 s après, il s'arrête.
### Conduite autonome supervisée (`physique/conduiteAuto.ts`, `conduiteAuto.test.ts`)
- Option à 7 500 € sur les Tamarack, gratuite en bac à sable.
- Elle suit le GPS. Elle respecte limitations, feux, priorités, ronds-points et insertions.
- Elle demande un geste toutes les 30 s. Sans réponse : alerte, puis arrêt en feux de détresse.
- Frein, coup de volant ou choc rendent la main.
- Elle refuse les pistes, les épreuves et le hors-route.
| Allure | Écart à la limitation | Temps derrière |
|---|---|---|
| Prudente | −8 km/h | 1,8 s |
| Douce | −4 km/h | 1,5 s |
| Normale | −2 km/h | 1,25 s |
| Vive | +5 km/h | 1,1 s |
| Pressée | +15 km/h, 15 % au plus | 1 s |

L'allure ne change jamais les priorités, les feux ni le freinage d'urgence.

## 11. Accidents, dégâts et usure
### Dégâts (`degats.ts`, `chocs.ts`, `degats.test.ts`, `collisions.test.ts`)
- Tôle déformée, roues voilées ou perdues, pièces perdues, vitres fissurées ou éclatées, débris, fluides au sol.
- Motos : fourche et cadre plient selon la vitesse et l'angle. Le motard est éjecté.
- Tonneaux : le toit et les flancs s'écrasent (`tonneau.test.ts`).
- La tôle marque à partir de 1,6 m/s de choc.
- Moteur : touché seulement par un vrai choc de face, à partir de 9,7 m/s (environ 35 km/h) encaissés.
- Rayures sur les flancs, le toit et l'autre véhicule. Elles restent jusqu'au garage (`rayures.ts`, `rayures.test.ts`).
- Les dégâts restent jusqu'à une réparation choisie. Ni mission, ni épreuve, ni rechargement ne les effacent (`degatsGardes.test.ts`).
### Véhicule hors service (`valeur.ts`, `epave.ts`, `epave.test.ts`)
| Cas | Condition |
|---|---|
| Ne roule plus | moteur cassé, dégâts à 95 %, ou deux roues perdues |
| Détruit, quitte le garage (carrière) | choc encaissé de 144 km/h en voiture, 160 à moto ; 75 % de ce seuil si déjà abîmé à 70 % |
| Économiquement irréparable | devis au-delà de 72 % de la valeur |
### Responsabilité (`responsabilite.ts`, `responsabilite.test.ts`)
Le jeu regarde qui a percuté qui, les priorités, les feux, le demi-tour et le côté de la route. En cas de doute, les torts sont partagés.
### Usure (`usure.ts`, `usure.test.ts`)
| Organe | Voiture | Moto | Effet en retard |
|---|---|---|---|
| Vidange et révision | 15 000 km | 10 000 km | moteur moins puissant |
| Pneus | 40 000 km | 12 000 km | moins d'adhérence |
| Freins | 35 000 km | 18 000 km | freinage plus long |
| Amortisseurs | 80 000 km | 40 000 km | tenue floue |
| Embrayage et transmission | 120 000 km | 25 000 km | reprises plus molles |

- Ce sont les bases. Chaque véhicule a son programme, resserré par la préparation (`programmes.ts`).
- Échelle : Aucun, Réaliste, ×10, ×50, ×100, ×500. Elle vaut pour le compteur et pour l'usure.
- Conduite sportive, dérapages et burns usent plus vite.
- Hybrides et électriques : plaquettes environ trois fois plus durables.
- Une usure s'entend : cliquetis, cognement, raclement, « cloc », roulement, chaîne (`audio/usure.ts`, `bruitsUsure.test.ts`).
- Un choc léger peut abîmer une pièce. La réparation du choc la comprend (`usureChoc.ts`).

## 12. Pannes, crevaisons et entretien
### Pannes (`pannes.ts`, `fiabilite.ts`, `pannes.test.ts`, `fiabilite.test.ts`)
- Électronique concernée : ABS, motricité, régulateur, caméra. Seulement si le véhicule en est équipé.
- Une panne va et vient avant d'être franche. Un voyant prévient toujours.
- Une aide ne lâche jamais en plein freinage ni en virage. On peut toujours rejoindre un garage.
- Rien n'arrive à un véhicule entretenu et peu kilométré. Un moteur très kilométré a plus de ratés.
- La fiabilité de chaque modèle va de 0,6 à 1,6 et se lit sur sa fiche.
- La clé orange s'allume à 90 % de l'échéance de révision.
### Moteur (`surregime.ts`, `surregime.test.ts`)
- Zone rouge tenue, gros gaz à froid et vidange oubliée usent le moteur : cliquetis, cognement, perte de puissance, casse.
- Vie de référence : 380 000 km en voiture, 130 000 km à moto.
- « Signaler un bruit », au garage, cherche la cause et propose jeu aux soupapes, réfection ou échange (`bruits.ts`).
### Crevaisons (`crevaison.ts`, `crevaison.test.ts`, `bordures.test.ts`)
- Crevaison spontanée rare : en moyenne 25 000 km en voiture, 50 000 à moto.
- Pneu usé à la corde ou burn sans fin : éclatement.
- Bordure au-delà de 50 km/h : de front (angle de 30° ou plus) le pneu éclate ; en biais il se perce.
- À plat : au-delà de 1 500 m (600 m à moto), on roule sur la jante, puis la carrosserie s'abîme.
- Pression : environ 0,1 bar perdu tous les 1 000 km. Alerte à 0,5 bar de moins. Regonflage gratuit en station, fait à tout passage au garage (`pression.test.ts`).
| Réparation | Condition | Prix |
|---|---|---|
| Mèche | crevaison lente, flanc intact, moins de 300 m roulés à plat | 10 € de pièce, 25 € de main-d'œuvre |
| Un pneu | moto, ou pneus usés à moins de 35 % | selon la monte |
| Deux pneus | au-delà | selon la monte |

Le devis propose aussi les quatre pneus (`devis.ts`).

## 13. Garages, devis, préparation et pneus
### Réseaux (`enseignes.ts`, `concessions.ts`)
| Lieu | Rôle | Tarifs |
|---|---|---|
| Garage BD (voitures) | entretien, réparation, occasions révisées | réparation −20 %, entretien −15 %, pièces −10 %, plus promotions |
| Indépendants inventés | entretien et réparation | plein tarif |
| Bielles & Béquilles (motos) | concession et atelier | plein tarif |
| La Boîte à Fracas | préparation, peinture, livrées | plein tarif |
| Concessions par marque | vente | — |
| Stands | circuits | réparation et plein |

- BD signifie « Bielles & Distribution ». C'est un réseau inventé.
- Les promotions BD changent : campagne nationale toutes les 20 minutes, opération locale toutes les 35 minutes.
### Devis (`devis.ts`, `projetAtelier.ts`, `pieces.ts`)
Tests : `projetAtelier.test.ts`, `pieces.test.ts`, `preparation.test.ts`, `garage.test.ts`.
- Diagnostic gratuit, puis devis ligne par ligne : état, effet, pièces, main-d'œuvre, urgence, part de l'assurance.
- Urgences : à faire maintenant, à faire bientôt, peut attendre.
- On coche, on accepte ou on refuse sans rien payer.
- Réparation chiffrée pièce par pièce, avec un barème propre à chaque véhicule.
- Au devis, le joueur choisit de déclarer à l'assurance ou de payer lui-même.
### Préparation (`garage.ts`)
| Pièce | Niveau 1 (Sport) | Niveau 2 (Compétition) | Niveau 3 (Course) |
|---|---|---|---|
| Moteur | 1 200 € | 3 200 € | 7 500 € |
| Turbo et admission | 1 500 € | 3 800 € | 8 500 € |
| Transmission | 800 € | 2 100 € | 4 600 € |
| Allègement | 900 € | 2 400 € | 5 500 € |
| Pneus | 750 € | 1 900 € | 4 200 € |
| Freins | 700 € | 1 800 € | 4 000 € |
| Châssis et aéro | 850 € | 2 200 € | 4 800 € |
| Emport | 550 € | 1 500 € | 3 400 € |

- Moto : 70 % de ces prix.
- Peinture 450 €, jantes 300 €, accent 200 €, aileron 600 €, livrée 700 €.
- Le choix se voit sur le véhicule avant le devis.
### Pneus de voiture (`pneumatiques.ts`, `boutiquePneus.ts`, `pneumatiques.test.ts`)
Effets rapportés au pneu route de milieu de gamme :
| Type | Sec | Mouillé | Durée | Sur route |
|---|---|---|---|---|
| 4 saisons | 0,95 | 0,97 | 45 000 km | oui |
| Éco | 0,98 | 0,90 | 48 000 km | oui |
| Route | 1,00 | 1,00 | 40 000 km | oui |
| Route sport | 1,07 | 1,05 | 32 000 km | oui |
| Hyper sport | 1,14 | 1,08 | 25 000 km | oui |
| Semi-slick | 1,24 | 0,85 | 10 000 km | oui |
| Slick | 1,45 | 0,45 | 400 km | interdit |
| Pluie piste | 1,10 | 1,25 | 600 km | interdit |
| Tout-terrain | 0,90 | 0,90 | 50 000 km | oui |

- Gammes : premier prix (prix ×0,65, mouillé ×0,86), équilibré, haut de gamme (prix ×1,35, mouillé ×1,06).
- Slick et pluie piste n'ont qu'une gamme. Montage : 18 € par roue.
- Le râtelier garde trois jeux au plus.

## 14. Marché et revente
Fichiers : `marche.ts`, `cotes.ts`, `courbeCote.ts`, `revente.ts`. Tests : `marche.test.ts`, `revente.test.ts`.
- Un modèle en production s'achète neuf, correct ou fatigué. Un modèle arrêté : fatigué, correct, très beau ou restauré.
- L'annonce donne l'année, le kilométrage, ce qui est à prévoir et ce qui a été refait. Le prix suit.
- Une occasion « fatiguée » sur cinq environ cache un moteur maltraité.
- Premier achat : 18 annonces, surtout des modèles populaires, dont au moins trois hybrides.
- Vendeurs douteux : prix bas, défauts tus. Essai gratuit, contrôle payant.
- Un neuf perd environ 20 % à la sortie du garage, 8 % pour une voiture de collection.
- Revente : reprise immédiate, ou annonce à un particulier avec une offre après 4 à 11 minutes de conduite.
- La reprise vaut 86 % du prix d'un particulier.
- Acheter puis revendre sans travail ne rapporte jamais.

## 15. Argent, assurance, dépannage, hôpital et faillite
### Assurance (`assurance.ts`, `valeur.ts`, `assurance.test.ts`)
| Formule | Cotisation de base par journée | Franchise | Reste après franchise | Remorquage à payer |
|---|---|---|---|---|
| Sans assurance | 0 | — | 100 % | 100 % |
| Éco | 8 € + 0,15 % de la valeur | 250 € + 2 % | 40 % | 100 % |
| Confort | 8 € + 0,4 % | 100 € + 0,6 % | 5 % | 50 % |
| Tous risques | 8 € + 0,9 % | aucune | 0 % | 0 % |

- Une journée vaut 30 minutes passées à rouler.
- Cotisation multipliée par le bonus-malus et la difficulté, plafonnée en part du compte.
- Bonus-malus de 0,5 à 2,5 : journée sans accident ×0,95 (3 km au moins), accident ×1,25.
- Un sinistre compte à partir de 150 € payés par l'assureur.
- Au malus maximal, le contrat est résilié.
- Sans assurance, on paie aussi les dégâts causés aux autres.
### Dépannage (`valeur.ts`)
| Prestation | Prix |
|---|---|
| Remorquage | 190 € + 3,50 € par km de route |
| Remise sur la route | 110 € + 1,20 € par mètre hors route (90 € au plus), 35 € pour relever |
| Carburant d'appoint | 15 €, jerrican de 5 litres |
| Nuit, de 20 h à 7 h | déplacement majoré de moitié |

- Assurance et difficulté réduisent la note. L'assurance ne paie jamais le carburant.
- Une moto couchée au bord de la route se relève à la main, gratuitement.
- En bac à sable, « repartir » replace et répare sur place.
- Une noyade perd la mission de secours en cours. En carrière : moteur noyé, dépanneuse et facture. Au bac à sable : véhicule repêché et réparé.
### Hôpital
- Choc grave : 19 m/s en voiture, 13 à moto.
- Séjour de 2 à 15 jours selon le choc : 23 € par jour, 32 € d'actes, taxi 4 € + 2 € par km.
### À court d'argent (`faillite.ts`, `faillite.test.ts`)
- Compte vide ou dettes échues : à l'arrêt, le jeu propose de vendre un véhicule ou un logement de trop.
- Avec un seul véhicule, missions et épreuves suffisent à repartir.
- La partie s'arrête seulement sans argent, sans logement et sans véhicule.

## 16. Police, radars, permis et courrier
### Activation
- En carrière, radars fixes, voitures-radars et police s'activent et se coupent séparément. Tout coupé : plus de permis à points.
- Rien n'est relevé en épreuve, au circuit, en exploration, en urgence de secours ni pendant un service de bus.
- En transport d'ambulance sans urgence, tout est relevé comme pour tout le monde.
### Radars (`carte/radars.ts`, `voitureRadar.ts`, `permis.ts`, `permis.test.ts`, `voitureRadar.test.ts`, `densitePolice.test.ts`)
- Radars fixes : 2 sur autoroute, 2 sur route, 1 en ville à la densité habituelle. Densité réglable de ×0,5 à ×5.
- Chaque radar fixe est annoncé par un panneau. L'amende arrive par courrier.
- La plupart photographient par l'arrière, un sur cinq de face, sans pouvoir identifier une moto.
- Marge : 5 km/h, ou 5 % au-delà de 100.
- Voiture-radar : civile, sans flash, avec deux boîtiers visibles. Marge double : 10 km/h ou 10 %.
| Excès retenu | Amende | Points |
|---|---|---|
| moins de 5 km/h | 68 € (135 € si limite à 50 ou moins) | 0 |
| 5 à 19 | 68 € (135 € si limite à 50 ou moins) | 1 |
| 20 à 29 | 135 € | 2 |
| 30 à 39 | 135 € | 3 |
| 40 à 49 | 135 € | 4 |
| 50 et plus | 300 €, 1 500 € en récidive | 6, fourrière ou confiscation |
### Gendarmerie (`voituresPolice.ts`, `gendarmerie.test.ts`)
- Autoroute : gendarmerie pour la mesure, l'interception et les barrages ; ailleurs : police. Le coupé et la moto d'interception n'existent qu'en gendarmerie. Break 50 %, coupé 25 %, moto 25 %, sans changer la fréquence des contrôles.
- La moto est une vraie `Moto` : percutée, elle tombe et la poursuite s'arrête.

### Poursuite (`police.ts`, `poursuivant.ts`, `barrage.ts`, `poursuite.test.ts`, `barrage.test.ts`)
- Les agents interceptent à partir de 10 km/h retenus au-dessus.
- Le contrôle se fait à l'arrêt. Bouger l'interrompt, partir est un refus.
- La voiture de police a moteur, pneus et freins de son modèle. Elle évite la circulation et peut avoir un accident.
- Sirène : volume selon la distance, éteinte à 900 m.
- Premier barrage entre 2 et 6 minutes de fuite, puis toutes les 90 s. Voitures à leur vraie masse.
- Tirs à 70 m au plus, 5 coups par agent, sur les pneus seulement.
- On sème la police à plus de 5 km et hors de vue.
- Pendant une poursuite, garages, stations, bornes, concessions, logements et missions sont fermés.
| Sanction | Valeur |
|---|---|
| Refus d'obtempérer | 1 500 €, 6 points, véhicule confisqué (sauf le dernier) |
| Refus avec accident grave | 3 000 € |
| Police semée ou hors d'usage | poursuite finie, amende ×1,5 par courrier |
| Défaut d'assurance | 750 €, 1 500 € en récidive |
| Fourrière | environ 246 € |

Aucune assurance ne paie les dégâts d'une fuite. La voiture de police abîmée est facturée par courrier.
### Code de la route (`codeRoute.ts`, `codeRoute.test.ts`)
| Faute | Points | Amende |
|---|---|---|
| Feu rouge, cédez-le-passage, priorité à droite, rond-point, contresens | 4 | 135 € |
| Ligne continue, voie de gauche, distance de sécurité | 3 | 135 € |
| Pneus interdits sur route | 0 | 135 € |

- Une patrouille qui voit la faute arrête le joueur. Certains feux ont un appareil photo.
- « Rappels du code » signale la faute sans amende.
- Une même faute n'est relevée qu'une fois par 15 s.
- Contourner un véhicule arrêté reste permis.
### Permis et boîtier (`permis.ts`, `autoEcole.ts`, `autoEcole.test.ts`)
- 12 points, 6 au permis probatoire. Ils reviennent en roulant sans infraction.
- Stage : 220 €, 4 points.
- À zéro : auto-école d'une minute, 490 €, puis 6 points. Six questions du code par examen, tirées parmi 36 sans répétition.
- Boîtier d'alerte : 90 €, puis 12 € par journée avec l'assurance.
### Courrier (`courrier.ts`, `courrier.test.ts`)
| Temps de conduite depuis l'infraction | Événement |
|---|---|
| 2 min | avis reçu |
| 10 min | fin du tarif réduit (135 € : 90 €) |
| 25 min | majoration (135 € : 375 €) |
| 40 min | relance |
| 60 min | saisie d'un véhicule non conduit ; enchères à 70 % de la cote |

Fermer ou recharger la page n'efface ni amende ni facture.

## 17. Missions
Fenêtre à cinq onglets : Colis, Taxi, Bus, Secours, Épreuves. Chaque mission affiche sa distance par la route. Les plus proches passent en tête. En carrière, le bouton est cerclé de rouge quand aucune mission n'est en cours.
### Colis (`livraisons.ts`, `livraisons.test.ts`)
| Taille | Emplacements |
|---|---|
| S | 1 |
| M | 2 |
| L | 4 |
| XL | 6 |

- Prise et dépose : arrêt dans un rayon de 7,5 m, à 8 km/h au plus.
- Prix de 250 à 4 500 €, selon distance, taille, difficulté. Fragile : +25 %.
- La casse réduit le prix, jusqu'à 25 % de la base. Colis fragile intact : +15 %.
- La capacité d'emport dépend du véhicule et du kit d'emport.
### Taxi (`livraisons.ts`, `passagers.ts`, `biplace.ts`, `passagers.test.ts`, `biplace.test.ts`)
- Prix de 120 à 3 400 €. Un vrai taxi facture 25 % de plus.
- Les clients se plaignent au-delà de 5,2 m/s². Le confort décide du pourboire.
- Ils montent à bord et se voient. À moto, il faut deux places. Malades, familles et bagages préfèrent une voiture.
### Défi éco (`eco.ts`, `eco.test.ts`)
- Facultatif sur courses et livraisons. +35 % sous la consommation visée.
- Sans chronomètre. Cible selon véhicule, charge et relief. Les arrêts ne comptent pas. Raté, il ne coûte rien.
### Bus et transport scolaire (`lignesBus.ts`, `vieBus.ts`, `bus.test.ts`)
- Trois lignes publiques et une tournée scolaire, de 5 à 8 arrêts. Bus ou car prêté.
- Ramassage scolaire le matin, retour l'après-midi.
- Les portes s'ouvrent seules à quai. Ponctualité et douceur sont primées, jusqu'à 25 % chacune.
- Arrêt de 9 s au plus. Un arrêt manqué se passe d'un bouton.
- Chaque arrêt dessert une habitation, un commerce ou une rue bâtie.
### Secours : ambulance et pompiers
Fichiers : `interventions.ts`, `vieSecours.ts`, `incendie.ts`. Tests : `interventions.test.ts`, `secours.test.ts`.

Le véhicule est prêté. La circulation se range.
| Intervention | Véhicule | Déroulé |
|---|---|---|
| Ambulance | ambulance | aller chercher le blessé, le conduire à l'hôpital en douceur |
| Accident de la route | fourgon pompe-tonne | baliser (gyrophares, 3 s), puis éteindre |
| Feu de véhicule, d'habitation | fourgon pompe-tonne | se placer, éteindre |
| Feu de végétation | camion-citerne 4×4 | se placer, éteindre |

Les pompiers sont sur place arrêtés entre 7 et 34 m.
#### Urgence ou transport
| | Urgence (pompiers, ambulance SAMU) | Transport en ambulance sans urgence |
|---|---|---|
| Radars, police, permis | ne comptent pas | comptent |
| Gyrophares et deux-tons | allumés au départ | refusés |
| Circulation | un cran au-dessus du réglage, un quart de plus si déjà au maximum | normale |
| Délai | 2 × durée aux limitations + 30 s | 2,6 × durée aux limitations + 60 s |

- Le délai se calcule depuis le point de départ réel. Il est pondéré par le motif et arrondi à 10 s.
- Il s'affiche avant d'accepter et pendant la mission.
- Le chrono s'arrête sur place pour les pompiers, à l'hôpital pour l'ambulance.
- Retard : chaque tranche de 30 s entamée retire 10 % de la rémunération, 60 % au plus.
- Le retard ne fait jamais échouer la mission.
- La circulation ajoutée s'efface ensuite hors de vue. Elle reste dans la limite d'un quart de plus que le plafond de la qualité d'image.
#### Véhicule détruit
- Véhicule hors service pendant 3 s, noyé ou retiré : mission perdue, sans rémunération.
- Véhicule prêté : le joueur retrouve son véhicule habituel, là où il était à la prise de mission, avec ses dégâts d'alors.
#### Rémunération
| Intervention | Base | Primes |
|---|---|---|
| Ambulance | 260 à 3 800 € selon distance et gravité | rapidité jusqu'à 40 %, douceur jusqu'à 30 % |
| Feu de véhicule | 520 € | rapidité jusqu'à 35 % |
| Accident | 680 € | idem |
| Feu d'habitation | 820 € | idem |
| Feu de végétation | 900 € | idem |

Pompiers : base multipliée par 1,45 au niveau 2 et 2 au niveau 3, plus 0,12 € par mètre (8 km au plus). La prime de rapidité est entière avec un quart du délai d'avance.

## 18. Carburants et recharge
### Carburants (`carburants.ts`, `stations.ts`, `carburants.test.ts`, `carburant.test.ts`)
| Carburant | Prix de référence au litre |
|---|---|
| SP95-E10 | 1,90 € |
| SP98 | 2,00 € |
| Gazole | 1,94 € |
| E85 | 0,88 €, dans une station sur deux |

- Le carburant conseillé est proposé en premier.
- Ruptures : de temps en temps, un à trois jours. Le totem et la carte le disent. Le GPS mène à une station qui a le bon carburant.
- Mauvais carburant : ratés, puis arrêt du moteur. Vidange, et injection sur un diesel. Une petite erreur se dilue.
- Boîtier E85 : 900 €, voitures à essence d'après 2000. Consommation +24 %.
- Consommations calées sur des relevés (`physique/consommation.ts`, `consommation.test.ts`, `autonomie.test.ts`).
### Bornes (`recharge.ts`, `carte/bornes.ts`, `recharge.test.ts`)
| Réseau | Type | Prix du kWh | Puissance |
|---|---|---|---|
| Ampérine | lente | 0,45 € | 7,4, 11 ou 22 kW selon le lieu |
| Caddywatt | commerces | 0,39 € | 50 à 300 kW |
| Grand Volt | haute puissance | 0,61 € | 150 à 400 kW |
| Tamarack Rapide | constructeur | 0,50 €, 0,40 € pour une Tamarack | 150, 250 ou 325 kW |

- La charge part seule sur une place. Elle va au rythme du plus faible : borne, véhicule, batterie. Elle ralentit après 80 %.
- Puissance et durée de 10 à 80 % propres à chaque modèle. Le temps passe en accéléré : 20 s au mieux de 10 à 80 %, deux minutes au pire pour le plein. L’ordre réel entre bornes et véhicules est gardé.
- Sur Grand Volt et Tamarack Rapide, la place se paie à la minute après la charge.
- Heures sur Tamarack Rapide : creuses de 23 h à 6 h (×0,68), pointe de 12 h à 23 h (×1,12).
- Environ une place sur dix est hors service, selon le jour. Le GPS évite une borne entièrement en panne.
- Les stations ne vendent pas de courant, sauf quelques grandes aires d'autoroute.
### Abonnements, en carrière (`abonnements.ts`, `abonnements.test.ts`)
| Formule | Par mois de jeu | Avantage |
|---|---|---|
| Carte Caddywatt | gratuit | 0,29 € sur Caddywatt |
| Passe-Courant | 4 € | −15 % sur Ampérine, Caddywatt, Grand Volt |
| Grand Volt Voyage | 6 € | 0,45 € sur Grand Volt |
| Grand Volt Grande Route | 12 € | 0,37 € sur Grand Volt |
| Tamarack Rapide | 10 € | 0,40 € pour toutes les marques |

Sans engagement. Les remises ne s'ajoutent pas. Le jeu compte l'économie faite.

## 19. Logements, jours, factures, objectifs et bonus
### Logements (`logements.ts`, `habitations.ts`, `biens.test.ts`, `places.test.ts`)
| Logement | Prix de base | Places de garage |
|---|---|---|
| Appartement loué | loyer 1 000 € | 1 |
| Appartement acheté | 52 000 € | 2 |
| Maison de village | 60 000 € | 3 |
| Maison neuve | 110 000 € | 4 |
| Chalet | 160 000 € | 4 |
| Mas | 210 000 € | 6 |
| Villa | 320 000 € | 8 |
| Bastide | 650 000 € | 12 |
| Château | 1 200 000 € | 20 |

- Vingt maisons à vendre, deux ou trois par type, toutes d'aspect différent. Le prix suit l'emplacement.
- Les places de plusieurs logements s'ajoutent. On dort dans celui qu'on veut.
- La revente rend 92 % du prix payé.
- Garage plein : le vendeur reprend le véhicule conduit en échange.
### Jours et factures (`carriere.ts`, `carriere.test.ts`)
- Un mois de jeu vaut cinq jours. Rappel la veille.
- Un long séjour à l'hôpital ne fait tomber qu'un mois.
| Logement | Électricité | Eau | Assurance habitation |
|---|---|---|---|
| Appartement | 61 € | 21 € | 12 € |
| Maison de village | 95 € | 38 € | 18 € |
| Maison neuve | 110 € | 45 € | 22 € |
| Chalet | 140 € | 45 € | 28 € |
| Mas | 170 € | 60 € | 35 € |
| Villa | 260 € | 110 € | 55 € |
| Bastide | 380 € | 160 € | 90 € |
| Château | 900 € | 250 € | 240 € |

Téléphone et internet : 61 € une seule fois. Un propriétaire ne paie pas de loyer.
### Chez soi et à l'hôtel (`atelierMaison.ts`, `hotels.ts`, `atelierMaison.test.ts`)
- Dormir mène au matin ou au soir et recharge une électrique chez soi.
- Outils de 35 € à 5 500 €, avec prérequis. Pont et fosse restent dans la maison.
- On ne paie que les pièces. Moteur, carrosserie et haute tension restent au garage.
- Hôtel : environ 119 € la nuit, 195 € près de la mer, ±15 %.
### Objectifs et bonus (`carriere.ts`, `bonus.ts`)
- Jalons à prime, ouverts sans ordre : missions, médailles, routes, parc, préparation, entretien, maisons, collections.
- Collections : par pays, par époque, électriques, motos.
- Rangs de notoriété, de « Nouveau venu » à « Légende de l'île ».
- 30 bonus au bord des petites routes, absents de la carte, 400 € chacun.
| Routes différentes découvertes | 10 km | 25 | 50 | 100 | 200 | 300 | 400 km |
|---|---|---|---|---|---|---|---|
| Super bonus | 300 € | 750 € | 1 500 € | 3 000 € | 6 000 € | 10 000 € | 15 000 € |

## 20. Circulation et vie
### Densité (`main.ts`, `qualite.ts`, `trafic.ts`)
| Réglage | Aucune | Légère | Normale | Dense | Ultra dense |
|---|---|---|---|---|---|
| Base d'usagers | 0 | 10 | 23 | 28 | 60 |

- La qualité d'image plafonne ce nombre.
- L'affluence suit l'heure : pointes vers 8 h 30 et 17 h 30, routes presque vides la nuit (`heure.ts`).
- Sur circuit, le réglage est séparé.
### Conducteurs (`trafic.ts`)
Tests : `trafic.test.ts`, `circulation.test.ts`, `humain.test.ts`, `voieGauche.test.ts`, `rondsPoints.test.ts`, `blocage.test.ts`, `faceAFace.test.ts`.
- Réglages : Prudents, Réalistes (départ), Imprudents, Très imprudents.
- Caractères individuels : flâneur, tranquille, ordinaire, pressé, sportif.
- Distances, priorité à droite, giratoires, clignotants, feux de détresse, contournement.
- Feu rouge grillé : jamais chez les prudents ; chances de 1/500, 1/80 et 1/15 pour les trois autres réglages.
- Chacun démarre avec son temps de réaction et flotte un peu dans sa voie.
- Voie de gauche : tous ne se rangent pas. Un appel de phares aide, certains restent.
- Carrefour bloqué : un conducteur prend les devants. Les épaves finissent par être enlevées.
- Derrière un accident, les usagers passent par le bas-côté ou par la voie d'en face si elle est libre (`contourner`, `accident.test.ts`).
- Les distances dépendent du caractère, du niveau d'imprudence et du régulateur adaptatif. Elles se resserrent à basse vitesse (`distance`).
- Le boîtier d'alerte montre une voiture-radar comme une zone d'un kilomètre qui la suit, sans sa place exacte (`zoneRadar.test.ts`).
- Les usagers sont des véhicules du catalogue et gardent leurs dégâts.
### Piétons, cyclistes, animaux
- Passants aux tenues variées, qui évitent arbres, mobilier et véhicules (`pietons.ts`, `pietons.test.ts`). Un enfant ne quitte jamais le trottoir.
- Cyclistes de jour. Les usagers attendent la place : 1 m en ville, 1,50 m ailleurs (`cyclistes.test.ts`).
- Gibier : biches et sangliers, rares, surtout à l'aube, au crépuscule et de nuit, en lisière. Jamais sur autoroute, pont, circuit ni en agglomération. Ils apparaissent à 120 m au moins (`gibier.ts`, `gibier.test.ts`).
- Fermes, enclos, troupeaux, tracteurs, champs (`campagne.ts`, `campagne.test.ts`). Une clôture heurtée cède.
### Rythme de vie (`rythmeLieux.ts`, `rythmeLieux.test.ts`)
Chaque genre de lieu a ses heures. Passants, circulation et lumières les suivent.

## 21. Météo et heure
### Pluie (`meteo.ts`, `meteo.test.ts`, `eau.test.ts`)
- Part du temps sous la pluie réglable de jamais à toujours. 5 % au départ.
- Au départ : 50 à 110 min de sec, averses de 2,5 à 5 min.
- Le ciel se couvre 2 min avant, les gouttes arrivent 40 s avant l'averse.
- La route se mouille et sèche peu à peu. L'adhérence suit.
- La mer freine et fait couler. Une roue flotte (`eau.ts`).
### Heure (`heure.ts`, `heure.test.ts`)
- Jour, coucher de soleil, nuit ou cycle complet.
- Journée de 6 min à 24 h réelles. Une heure par défaut.
- La nuit allume phares, feux, lampadaires et fenêtres.

## 22. Sons
- S1. Jamais stridents, soufflants ni grésillants, même au nom du réalisme.
- S2. Échappement d'origine : une voiture banale ne sonne pas comme une voiture de course.
- S3. Un son validé ne change plus sans demande du joueur.
- S4. Moteur synthétisé en temps réel à partir des vrais angles d'allumage, avec une voix par architecture et des retouches par modèle (`audio/moteurDsp.ts`, `audio/voix.ts`, `son.test.ts`).
- S5. Une électrique n'a aucun bruit de moteur à essence (`hybrideSon.test.ts`).
| Bruit | Fichier | Test |
|---|---|---|
| Passage de rapport | `audio/passage.ts` | `passage.test.ts` |
| Pétarades et flammes, selon le tempérament mécanique | `petarades.ts`, `flammes.ts` | `petarades.test.ts`, `flammes.test.ts` |
| Antiblocage | `audio/freinage.ts` | — |
| Gravier | `audio/gravier.ts` | `gravier.test.ts` |
| Chocs et froissement | `audio/impact.ts`, `audio/froissement.ts` | `froissement.test.ts`, `reserveChocs.test.ts` |
| Vue intérieure étouffée | `audio/habitacle.ts` | — |
| Deux-tons | `audio/sirene.ts` | — |

Un avertisseur coincé se tait après 30 s.

## 23. Rendu, qualités d'image et performances
### Qualités (`qualite.ts`, `qualite.test.ts`)
| | Fluide | Moyen | HD | Ultra |
|---|---|---|---|---|
| Affichage jusqu'à | 600 m | 900 m | 1 200 m | 3 600 m |
| Arbres jusqu'à | 300 m | 700 m | 1 200 m | tous |
| Piétons au plus | 6 | 20 | 36 | 70 |
| Véhicules au plus | 5 | 20 | 40 | 60 |
| Véhicules détaillés jusqu'à | 40 m | 160 m | tous | tous |
| Rétroviseurs | aucun | oui | oui | oui |

- Seul Ultra calcule plus de pixels que l'écran et porte les ombres de tout le décor proche.
- Chaque préréglage place les curseurs. Le joueur les déplace ensuite.
- Résolution de 25 à 200 %, ou automatique.
- Au premier lancement, la qualité s'essaie toute seule entre Fluide, Moyen et HD. Ultra reste un choix. Le choix du joueur passe avant.
- La finesse s'allège quand la cadence baisse (`finesse.ts`, `finesse.test.ts`).
- Rétroviseurs : glaces d'habitacle (allumées d'origine en Ultra) et rétroviseur virtuel (`retroviseurs.ts`, `retroviseurs.test.ts`).
### Performances
- Cadence visée : 60 images par seconde sur téléphone et Steam Deck.
- Un gain se mesure avant et après, sur le même trajet. Il ne change ni l'image ni la conduite.
- Rien n'est dessiné ni posé hors champ (`champ.ts`, `champ.test.ts`). Le comportement continue.
- Voiture du joueur : 69 500 triangles au plus (`modeles.test.ts`).
- Arrêt brutal : relance avec une image allégée (`secoursDemarrage.ts`, `secoursDemarrage.test.ts`).
- Tests : `performances.test.ts`, `fluidite.test.ts`, `rendu.test.ts`, `ombres.test.ts`, `visibilite.test.ts`.

## 24. Interface, langues et accessibilité
- Menu à deux niveaux. L'accueil montre quatre entrées (Carrière, Multijoueur, Bac à sable, Réglages), les véhicules en photo et quatre chiffres de la carrière. Carrière et Bac à sable ouvrent « Carte et départ », « Bilan », « Partie » ; Réglages ouvre « Conduite », « Commandes », « Image et son », « Aide ». Les réglages fins se déplient, jamais l'un dans l'autre (`tests/menu.test.ts`). Il met le jeu en pause. Un choix simple est présélectionné, se valide et referme la fenêtre ; curseurs, réglages fins, devis et atelier restent ouverts. En carrière, l'atelier n'est au menu que garé devant un garage ou chez soi (`atelierDuMenu`, `menu.test.ts`).
- Rien ne se recouvre, même avec tout à l'écran. Tout élément affiché en conduite s'inscrit au placement (`agencement.ts`, `agencement.test.ts`).
- Tout nouveau mécanisme est expliqué dans l'onglet Aide (`aide.ts`, `aide.test.ts`).
- Six langues : français, anglais, allemand, espagnol, italien, portugais. La langue du navigateur est choisie, le français à défaut (`langues.ts`, `langues.test.ts`).
- Prix en euros.
- Accessibilité :
  - quatre niveaux d'aide et chaque aide réglable ;
  - touches réassignables, réponse des commandes réglable ;
  - tactile, inclinaison, manette ou clavier ;
  - boutons agrandis sur écran tactile et console portable ;
  - « Vue verrouillée » contre les déplacements par mégarde ;
  - mini-carte nord en haut ou dans le sens de la marche ;
  - difficulté personnalisée.
- Diagnostic « Signaler un comportement étrange » : 30 dernières minutes de conduite, à la demande, rien n'est envoyé seul (`telemetrie.ts`, `telemetrie.test.ts`).

## 25. Sauvegarde et compatibilité
Fichiers : `sauvegarde.ts`, `garage.ts`. Test : `sauvegardes.test.ts`, avec un fichier par version dans `tests/sauvegardes/`.
- Sauvegarde automatique sur l'appareil, exportable et importable en fichier.
- Une sauvegarde de toute version publiée s'ouvre dans les suivantes.
- Un identifiant de véhicule, de lieu ou de bien ne disparaît jamais.
- Carrière et bac à sable sont séparés.
- Un fichier est contrôlé avant toute confirmation. La partie remplacée est mise de côté et peut être reprise.
- Un fichier abîmé ou trafiqué est refusé. Il ne bloque jamais le démarrage.
- Ce qu'une version ne connaît pas est signalé et gardé tel quel.
- Effacer une partie se fait en deux temps et s'annule.

## 26. Exigences techniques
- T1. TypeScript et three.js, construits par Vite. `base: "./"` pour un hébergement statique.
- T2. Les tests lisent le TypeScript directement avec Node : imports en `.ts`, syntaxe effaçable seulement (pas d'`enum`, pas de propriété déclarée dans un constructeur).
- T3. La logique est séparée du rendu : circulation, physique, économie et carte se testent sans navigateur.
- T4. Hasard reproductible : une même graine donne la même carte et les mêmes tests (`tests/graine.ts`).
- T5. Les lieux se posent par règles sur la carte, jamais par indices en dur.
- T6. Les calculs lourds (tôle, quartiers, bruits de choc) vont dans des fils séparés quand c'est possible.
- T7. Après un changement de génération de la carte, les emplacements rangés d'avance sont recalculés (`node outils/poserFonds.ts`).

```sh
npm run dev      # http://localhost:5180
npm test
npm run build    # vérification TypeScript puis dist/
```

## 27. Droits et noms
- D1. Noms, emblèmes et livrées sont inventés, sans marque déposée ni imitation (`marques.ts`, `catalogue.test.ts`, `logos.test.ts`).
- D2. Aucune image, aucun son ni modèle 3D récupéré dans le dépôt. Les références restent hors dépôt.
- D3. Les données de carte sont créditées dans le menu et sur la grande carte : OpenStreetMap (ODbL), IGN (Licence Ouverte), GeoBasis-DE / LVermGeoRP (dl-de/by-2-0). Ces mentions restent.
- D4. Les circuits inspirés de pistes existantes portent un nom inventé.
- D5. Le code est sous GNU GPL v3.0 seulement.

## 28. Publication
Une version est prête quand :
1. Tous les tests passent, sans relance pour masquer un échec.
2. Le jeu démarre et roule sans erreur, sur ordinateur et au format téléphone.
3. Une correction de véhicule est vérifiée sur tout le parc et devient un test.
4. `CHANGELOG.md`, `README.md`, l'aide et les traductions sont à jour.
5. Après publication, le site et les fichiers Linux et Windows sont contrôlés.

- Un envoi sur `main` lance la vérification des types, le build et les tests.
- La mise à jour du site GitHub Pages demande une copie de `dist/` tant que le déploiement automatique n'est pas configuré.
- Une étiquette `v*` construit et publie les applications de bureau.
- La publication n'est finie que lorsque le site sert la nouvelle version.

## 29. Hors périmètre et à trancher
Hors périmètre :
- réalité virtuelle ;
- clignotants du joueur ;
- modification du tracé de la Boucle de l'Eifel ;
- réécriture en Rust ou WebAssembly sans décision explicite.

En cours ou de côté :
- façades de ville, marquages et panneaux français, échangeurs ;
- défauts d'exploration en montagne et en grande ville.

À trancher :
- L'argent et les véhicules peuvent-ils passer entre carrière et bac à sable ?

## Ajouts de la 0.1.85

- Erreur répétée en jeu (`erreurs.ts`) : après cinq images ratées, circulation, effets et trajet sont remis à neuf, puis passants et guidage, puis le véhicule revient à sa dernière position saine. La partie n'est déclarée bloquée qu'après soixante images. La cause, sans adresse, part avec le fichier de diagnostic.
- Petit choc sur route (`constatPnj.ts`) : effleuré, on continue ; petit choc, on se range, le conducteur descend regarder, remonte et repart ; choc franc, règle des accidents. Personne ne descend sur une voie rapide ni ne se gare dans un carrefour.
- Secours réels sur route, autoroute et circuit : ordre d'arrivée, protection, nettoyage et départ décrits dans `secoursReels.ts` ; option au choix.
- Burn : à l'arrêt, gaz et frein sans antipatinage, la roue motrice brûle sa gomme ; un départ canon équipé garde la priorité en voiture.
- Un pilote de circuit paie en adhérence la courbure de sa propre ligne.
- Glace de rétroviseur : posée sur la coquille fermée ; rien ne doit la couvrir depuis l'œil du conducteur. Compteur de moto : une grille de 21 points par vitre doit être visible en vue casque.

## Ajouts de la 0.1.86

- Lieux réels : terrain, bas-côtés, talus et carrefours forment un seul maillage, posé sur la surface où passent les roues (`tests/basCotes.test.ts`, `carrefoursPente.test.ts`). Un pont rejoint sa route sans marche ; sous un autre pont, on reste sur le sien (`outils/ponts.ts`, `tests/exploPonts.test.ts`).
- Lieux réels : une route souterraine est un tunnel (`carte/explo/tunnels.ts`, `modeleTunnel.ts`), une sortie de voie rapide se prend par une voie de décélération (`tests/exploEchangeur.test.ts`) ; la chaussée est assez large pour toutes ses voies. Données converties : version 16.
- Téléportation dans un lieu réel : posée sur la route du point choisi, jamais en l'air.
- Grande Île d'Azur : départementales à 90, double sens, rayon d'au moins 120 m (`tests/plaisir.test.ts`) ; droites assouplies en grandes courbes (`tests/droites.test.ts`). Une sauvegarde posée sur une portion déplacée reprend sur la route.
- Cartes : le triangle d'un accident passe devant tous les lieux.

## Ajouts de la 0.1.91

- Images Steam tirées de `bureau/steam/sources/` ; la mise à jour automatique remplace dans Steam celles qui sont encore les nôtres, jamais une image choisie par le joueur.

## Ajouts de la 0.1.90

- Le son s'ouvre au menu, volume à zéro ; les voix des autres moteurs y sont créées une à une et tournent une seconde à vide.
- Coût d'une voix : la plus basse des trois dernières mesures ; 0,04 (cinq voix) tant que rien n'est mesuré.
- Réserve de son : 70 ms, puis 100 et 130 ms au lancement suivant une partie où des coupures ont été relevées deux fois en roulant.

## Ajouts de la 0.1.89

- Commissaires : postes fixes calculés une fois par circuit (60 à 260 m d'écart, derrière la glissière, hors de toute autre partie du tour). Jaune aux deux postes qui précèdent un danger, bleu au prochain poste devant le joueur ; un drapeau levé le reste 1,5 s.
- Voyant de drapeau en haut de l'écran, jaune ou bleu, sans recouvrir les autres blocs.
- `/deck/` : page d'installation et fichier à double-cliquer en mode Bureau, avec demande d'accord ; il lance l'installeur officiel de la dernière version.

## Ajouts de la 0.1.88

- Menu : l'accueil ne porte que « Continuer » (mode, carte et véhicule de la partie), Solo, Multijoueur, Réglages et le plein écran. Missions, épreuves, atelier, véhicules et accès aux réglages sont sur la page de la partie, ouverte d'office par une pause. Une épreuve garde l'accueil, avec Recommencer et Quitter.
- Solo : « Carrière » reprend la partie gardée, « Nouvelle carrière » repart de zéro après confirmation.
- Cartes : la Grande Île d'Azur en premier, encadrée de rouge.
- Secours réels : sur route à deux sens, les deux lignes d'attente tiennent pendant que la dépanneuse recule, charge et reprend sa voie.

## Ajouts de la 0.1.87

- Région de l'Eifel : le pays choisit la signalisation (plaques de localité, directions, sorties, numéros de route) ; celle de la France est inchangée. Limite : valeur relevée, sinon 50 en localité et 100 dehors, autoroute libre où c'est relevé ; panneau, compteur, circulation, régulateur et police lisent la même valeur (`tests/panneauxRegion.test.ts`). Données converties : version 17.
- Tunnel : un panneau se pose au mur, à hauteur de chaussée, ou pas du tout ; le terrain s'arrête au-dessus du plafond.

## Ajouts de la 0.1.92

- Route barrée d'un bord à l'autre (aucun passage de la largeur d'un camion entre les épaves) : le premier véhicule de secours bloqué plus de dix secondes fait dégager la voie. Les épaves glissent une à une sur le côté droit, la plus lointaine d'abord, sans bond ; une route où il reste un passage n'est pas touchée.
- Circuit, moto touchée par le joueur : même règle que sur route et qu'entre pilotes (jamais de chute sous 5 km/h d'impact, certaine dès 13 km/h).
- Tests publiés : seuls ceux que le changement concerne, toute la suite chaque lundi ou quand la compilation ou les tests eux-mêmes changent ; applications non refaites pour un texte ou une photo.

## Ajouts de la 0.1.93

- Un conducteur arrêté hors de sa voie, ou derrière un obstacle qui ne bouge pas, cherche après quelques secondes (selon son caractère) une petite manœuvre sûre : reculer de 0 à 4,5 m, puis avancer vers sa voie, à côté de l'obstacle ou sur le bas-côté. Faute de place, ceux qui le suivent reculent, le dernier de la file d'abord.

## Ajouts de la 0.1.94

- Un parapet de pont s'interrompt partout où une route aboutissant au même carrefour passe à moins de 0,5 m de lui, à la même hauteur.

## Ajouts de la 0.1.95

- Contrôles par mode : `controlesCarriere` et `controlesBac` (`main.ts`), rangés séparément dans les réglages. Au bac à sable (`garageStore.illimite`) radars et police agissent sans suite : ni amende, ni point, ni courrier, ni pneu crevé, ni saisie ; boîtier d'alerte compris.
- Grande carte agrandie : `deplacerVue`, `carteAgrandie`, `surCadrage` (`hud.ts`), flèches à l'écran, clavier, stick droit et gâchettes (`Geste.carte`, `manette.ts`).

## Ajouts de la 0.1.97

- Son du moteur : chaque état envoyé au processeur de son porte son heure ; il est relu dans l'ordre et interpolé, quel que soit le paquet calculé par le navigateur.
- Passage de rapport à l'embrayage : régime entendu adouci, gaz lâchés puis rendus.
- Secours : sirène en roulant seulement, gyrophares seuls à l'arrêt.
- Multijoueur : arrivées simultanées réparties sur des places distinctes.

## Ajouts de la 0.1.96

- Multijoueur : la Grande Île d'Azur se joue à plusieurs, circulation calculée par l'hôte ; un invité éloigné garde une circulation locale.
- Circulation : devant une voie barrée par un véhicule arrêté, les deux files passent à tour de rôle, par groupes de trois. Celle qui attend s'arrête assez loin pour laisser l'autre se rabattre ; aucun conducteur ne contourne une file arrêtée par l'extérieur.
- Passants : tenues d'été pour adultes, à l'exclusion des enfants.
