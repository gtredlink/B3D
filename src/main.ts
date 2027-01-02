// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { dansTunnel, rueAutour } from "./audio/echo.ts";
import { reposer } from "./carte/plaisir.ts";
import { MusiqueMenu } from "./audio/musique.ts";
import { GOMME_COMMUNE, VerrouGomme } from "./multi/gomme.ts";
import { actualiserPannes } from "./modeleBorne.ts";
import { chevauche, descendre, monter, placer as placerZone, type Zone } from "./agencement.ts";
import { AIDE, BOUTON_ECRAN } from "./aide.ts";
import { regrouper } from "./familles.ts";
import { paletteUsine } from "./teintesUsine.ts";
import { elementLogo } from "./logos.ts";
import { paysDe } from "./pays.ts";
import { chargerDerniereVersion, nouvelleVersion, rechargerPour, versionPubliee } from "./miseAJour.ts";
import { surveillerContexte, Temoin as TemoinArret, veiller } from "./secoursDemarrage.ts";
import { lireErreur, Rattrapage, resumer, retenir } from "./erreurs.ts";
import { accueilAffiche, accueilErreur, accueilImage, jeuFige } from "./accueil.ts";
import { blessure, equivalentChoc, gMoyen, pire } from "./blessures.ts";
import { airbagsPour, declencher, declencherTonneau, subie } from "./airbags.ts";
import { terrainDe, type Terrain } from "./physique/terrains.ts";
import type { Obstacle } from "./chocs.ts";
import { type Contact2D, corpsDe, partChoc, rendre } from "./physique/collisions.ts";
import type { Frotteur } from "./rayures.ts";
import "./style.css";
import * as THREE from "three";
import { Camera } from "./camera.ts";
import { CLE_MEMOIRE_MONDES, MemoireMondes, type MondeMemo } from "./carte/memoire.ts";
import { construireCarteMonde, genererMonde, marquagesDeRoute, type MarquageRoute, MONDES_PRETS } from "./carte/mondeProcedural.ts";
import { nomReleve, serrer, Telemetrie } from "./telemetrie.ts";
import { ID_REGION, NOM_REGION } from "./carte/region/types.ts";
import { CIRCUITS_CARRIERE, departCircuit, mondeReel, MONDES_REELS, telechargerCarteReelle } from "./carte/mondeReel.ts";
import type { Exploration } from "./carte/explo/session.ts";
import type { ZoneGlissante } from "./carte/explo/zoneGlissante.ts";
import { suivrePeages } from "./carte/explo/renduPeage.ts";
import type { DonneesMonde } from "./carte/types.ts";
import { DecorProcedural } from "./carte/renduMonde.ts";
import type { BatimentMonde, Carte, PointDepart } from "./carte/types.ts";
import { centreObstacle, chocs, type InfoImpact } from "./chocs.ts";
import { SystemeDebris } from "./debris.ts";
import { CircuitFeux, eclaircirVitres } from "./autoMatieres.ts";
import { estimer } from "./revente.ts";
import { auxPlaquettes, type Carnet, carnetNeuf, carnetOccasion, decote, ECHELLES, type Echelle, effets as effetsUsure, ENTRETIEN_NEUF, lireEchelle, LISTE_ELECS, LISTE_ORGANES, type Organe, deraper, frottement, rouler, USURE_CIRCUIT, usureEnVigueur } from "./usure.ts";
import { BLOC_TOUCHE, appliquerImpactDegats, encaisserReception, chocMoto, creerDegats, heurterPareBrise, ECLATEMENT_MOTO, enfoncementChoc, feuxTouches, ROBUSTESSE, SEUIL_TOLE, raclerDegats, garderDegats, reparerDegats, reprendreDegats } from "./degats.ts";
import { ACTIONS, Entrees, type Action, nomManette } from "./entrees.ts";
import {
  CLE_GARAGE,
  appliquerPreparationMoto,
  appliquerPreparationVoiture,
  CATEGORIES_PIECES,
  COULEURS_ACCENT,
  COULEURS_JANTES,
  COULEURS_PEINTURE,
  garageProche,
  GestionnaireGarage,
  nomNiveau,
  PRIX_ACCENT,
  PRIX_AILERON, PRIX_CONDUITE_AUTO,
  PRIX_JANTES,
  PRIX_PEINTURE,
  LIVREES,
  PRIX_LIVREE,
  RAYON_GARAGE,
  type Garage,
  type CategoriePiece,
} from "./garage.ts";
import { LIGNES, LIGNES_POUR, lireEchappement } from "./echappements.ts";
import { Frolements } from "./frolements.ts";
import { cadrerVue, carteAgrandie, deplacerVue, surCadrage, dessinerGrandeCarte, Hud, lieuxSurCarte, rayonCarte, surDeplacementRepere } from "./hud.ts";
import { avancerItineraire, Decouverte, Guide, poserRepere, primeRoute, RAYON_ARRIVEE_REPERE, type Itineraire, type Repere } from "./itineraire.ts";
import { CopieDisque, pont } from "./copieDisque.ts";
import { SILHOUETTES } from "./carte/silhouettes.ts";
import { type PontMaj, SuiviMaj } from "./majBureau.ts";
import { effacerPartie, exporterPartie, importerPartie, lireObjet, lirePartie, mettreDeCote, nomFichier, partieDeCote, plusRecente, reprendreDeCote, separerModes, stockageEcrit, type Suffixe } from "./sauvegarde.ts";
import { CATEGORIES, CLE_MEDAILLES, Epreuve, lieu, Medailles, MONDE_SCENARIOS, NOMS_MEDAILLES, SCENARIOS, tempsReference, texteMesure, texteSeuil, texteTemps, type Categorie, type Scenario } from "./scenarios.ts";
import { GENRES, type LieuTaxi, profilDe, PROFILS } from "./lieux.ts";
import { cibleEco, reliefDe } from "./eco.ts";
import { BONUS_ECO, consoEco, type DefiEco, emportVehicule, estTaxi, GestionnaireLivraisons, peutEmbarquer, type MissionLivraison } from "./livraisons.ts";
import { lirePluie, Meteo, Temps, tenueHumide, viseeMeteo } from "./meteo.ts";
import { coutAutrui, juger, SUITE_ACCIDENT, type Temoignage, type Verdict } from "./responsabilite.ts";
import { enCours, FORMULES, formuleDe, inutile, renouveler, resilier, souscrire, tarifAbonne } from "./abonnements.ts";
import { avancerPolice, choisirFormule, cotisation, declarer, estAssure, JOURNEE, siDeclare, texteCoef } from "./assurance.ts";
import { ASSURANCES, BASCULES_PERSO, BORNES_PERSO, DIFFICULTES, lirePerso, reglerPerso, aPrelever, baremePour, CHOC_GRAVE, coutHopital, coutRemorquage, coutSurPlace, factureReparation, franchiseDe, grosDegats, horsService, joursHopital, JERRICAN, SUR_PLACE, majorationNuit, partTiers, prixRemplacement, prixReprise, prixVehicule, type Assurance, type Difficulte } from "./valeur.ts";
import { aideRefusCapteur, ICONE_MISSIONS, zoneDesPouces } from "./mobile.ts";
import type { ModeMobile, OrientationMobile } from "./mobile.ts";
import { ModeleMoto } from "./modeleMoto.ts";
import { ModelePantin } from "./modelePantin.ts";
import { ModeleVelo } from "./modeleVelo.ts";
import { avecFourgons } from "./fourgonsAd.ts";
import { ateliersPour, ENSEIGNES, enseigneDe, entretienIci, estStands, estTuning, garagesPour, preparationIci, habillerGarages, offresAd, remiser, tarifOrgane, tarifsDe } from "./enseignes.ts";
import { AppuisSecrets, charte, cheminMiniature, demanderCharte, type Charte } from "./charte.ts";
import { dessinerLogoAd } from "./logoAd.ts";
import { dessinerBadgeBd } from "./logoBd.ts";
import { avecFonds, Flaneurs } from "./fondLieux.ts";
import { avecCampagne } from "./campagne.ts";
import { VieCampagne } from "./vieCampagne.ts";
import { estRadar, MesureEnRoulant } from "./voitureRadar.ts";
import { DENSITES, lireDensite, NOMS_DENSITE } from "./carte/radars.ts";
import { SecoursReels, type Service } from "./secoursReels.ts";
import { lieuCircuit, lieuReseau } from "./secoursChemins.ts";
import { VueSecours } from "./vieSecoursReels.ts";
import { ViePolice } from "./viePolice.ts";
import { avantAchat, aiguille, besoinDe, type Chantier, chantiers, etapesDe, LISTE_OUTILS, nomsOutils, OUTILS, type Outil, peutGonfler, peutSceller, SECONDES_HEURE, type Travail, ZONE_VERTE } from "./atelierMaison.ts";
import { ETAPES, RECAPITULATIF } from "./assistant.ts";
import { hotelProche, prixNuit } from "./hotels.ts";
import { ChasseBonus, NOMBRE_BONUS, PRIME_BONUS } from "./bonus.ts";
import { atteindre, collectionsDe, facturesDuMois, joursAvantFactures, LOYER, MOIS, OBJECTIFS, objectifsVus, passerJours, PLACES_LOCATAIRE, placesDe, placesLogement, rangDe, totalFactures, surprise, type Bilan, type Objectif } from "./carriere.ts";
import { modelerPorte } from "./modeleAppart.ts";
import { appartDe, logementProche, logementsDe, REVENTE_MAISON, SORTES_VENDUES, type Logement } from "./logements.ts";
import { degatsPolice, factureCircuit, factureTour, aPayer, choisirSaisie, delai, dette, ECHEANCE, ENCHERES, type Lettre, nouvelleLettre, recue, REDUIT, RELANCE, RETENUE, SAISIE, recours, soldeImpaye, vieillirCourrier } from "./courrier.ts";
import { CodeRoute, FAUTES } from "./codeRoute.ts";
import { confisque, avancerPermis, BOITIER, ECOLE, etudier, faireStage, PRIX_ECOLE, fraisFourriere, MAJOREE, POINTS, REFUS, retirer, SANS_ASSURANCE, sanctionner, STAGE, stagePossible, prixBoitier, proposerBoitier } from "./permis.ts";
import type { EvenementPolice } from "./police.ts";
import { auNom, estMoto as deuxRoues, type FichePolice, parcPolice } from "./voituresPolice.ts";
import { dessinerAutoEcole, type Examen, tirerExamen } from "./autoEcole.ts";
import { GIBIER, type ChocGibier } from "./gibier.ts";
import { ModelePietons } from "./modelePietons.ts";
import { Pietons, type Menace } from "./pietons.ts";
import { VueConstat } from "./vueConstat.ts";
import { BalisesLivraison } from "./modeleRelais.ts";
import { Froisseur } from "./autoFroissage.ts";
import { assezDeMemoire, ouvrirFilQuartiers } from "./carte/filQuartiers.ts";
import { ouvrirFilTole } from "./filTole.ts";
import { echantillonsVitres } from "./vitres.ts";
import { echantillonsVitrages } from "./variantes.ts";
import { verreMoto } from "./motoFormes.ts";
import { ombresSolMobiles } from "./ombres.ts";
import { eclaireurs } from "./eclairage.ts";
import { aShifter, claquementShifter, flammeShifter, petaradesDe, Petarades } from "./petarades.ts";
import { aise } from "./cadence.ts";
import { Champ as ChampVu } from "./champ.ts";
import { commandeUsager, Provisoires } from "./provisoires.ts";
import { battre, ouvrirUsine, prete } from "./usine.ts";
import { codeInvite, fenetreMulti, inviter, lignesJoueurs, tableauMulti } from "./multi/ecran.ts";
import { DRAPEAUX } from "./multi/etat.ts";
import type { Coup } from "./multi/convoi.ts";
import { encaisser } from "./multi/contact.ts";
import { JeuMulti, tempsCourt } from "./multi/jeu.ts";
import { direCode, nouveauCode } from "./multi/liaison.ts";
import { lireLieu, GRANDE_CARTE, lireSalle, mondeLieu, lireNom, type Bosse, type Casse, type Joueur, type Salle } from "./multi/partie.ts";
import { allumerFeux, creerUsager, ModeleVoiture, type UsagerVisible } from "./modeleVoiture.ts";
import { Effets, Monde } from "./monde.ts";
import { limiteEn, limiteRelevee, limiteLegale } from "./carte/limites.ts";
import { motoParId, MOTOS } from "./motos.ts";
import { OmbreContact } from "./ombres.ts";
import { naviguer } from "./manette.ts";
import { animation, rue, VIES } from "./rythmeLieux.ts";
import { affluence, avancerHeure, DUREES_CYCLE, MODES_HEURE, texteHeure, type ModeHeure } from "./heure.ts";
import { PanneauRegulateur } from "./panneauRegulateur.ts";
import { etatAides, PanneauAides, type AidePanneau } from "./panneauAides.ts";
import { ecrireMessage, svgVoyant, type Niveau, type Temoin } from "./temoins.ts";
import { AppuiLong, equipementDe, Regulateur, type LecteurVoie, vehiculeDevant } from "./physique/regulateur.ts";
import { creerLecteurVoie, creerOeil, vueVoie } from "./carte/voies.ts";
import { MaintienVoie } from "./physique/maintienVoie.ts";
import { ALLURES, ConduiteAuto, MODELES_AUTONOMES, NOM_CONDUITE_AUTO } from "./physique/conduiteAuto.ts";
import { Trajet } from "./autonomie.ts";
import { garderEnergie, PanneauEnergie, rappelerEnergie, type BoutonEnergie } from "./panneauEnergie.ts";
import { MODES_ENERGIE } from "./physique/energie.ts";
import { AIDES_EQUIPEMENT, adopterOrigine, separerCabrage, suivreAdherence, GRIP, VERSION_GRIP, NIVEAU_DEPART, NIVEAUX, type Aides } from "./physique/aides.ts";
import { cranDe, cransDe, cranSuivant, direCran, mettreCran, relireCrans } from "./physique/crans.ts";
import { cadenceAbs, electroniqueDe, manquesDe } from "./physique/equipements.ts";
import { bruitsTole, oublierChoc, SEUIL_ORGANES, userParChoc } from "./usureChoc.ts";
import { forceSirene } from "./audio/sirene.ts";
import { fatigueDe, SANS_BRUIT } from "./audio/usure.ts";
import { retourManette } from "./retourManette.ts";
import { MODES_BOITE, type ModeBoite } from "./physique/boite.ts";
import { AUTO_DORIGINE, MemoireBoite } from "./boiteOrigine.ts";
import { type Concession, concessionSous, occasionDe, occasionsDepart, occasionsSures } from "./concessions.ts";
import { rendrePneus } from "./boutiquePneus.ts";
import { prixTrain, TYPES_PNEUS } from "./pneumatiques.ts";
import { accepterProjet, apercu, type Champ, type Choix, choixDe, choixOrigine, habiller, lignesProjet, nomLigne, peindre, totalProjet } from "./projetAtelier.ts";
import { chercherBruits, type Constat } from "./bruits.ts";
import { AU_CHOIX, choixConseille, etablirDevis, type LigneDevis, nomElement, totalDevis, URGENCES } from "./devis.ts";
import { fiabiliteDe } from "./fiabilite.ts";
import { annoncesDe, type Parc } from "./parcs.ts";
import { acceptes, ancien, APRES_VIDANGE, CARBURANTS, type Carburant, conseille, disponible, effetCuve, enRupture, estDiesel, jourCourant, peutConvertir, prixCarburant, PRIX_ETHANOL, SURCONSO_E85, reglerJour, troubleDe, userCuve, vend, verser } from "./carburants.ts";
import type { Station } from "./stations.ts";
import { DIRE_CUVE, elecsDe, direVoyant, NOMS_VOYANTS, panneFranche, VOYANTS_ROUGES, Pannes, relancer, userSursis, presser, SANS_ENNUI, vieillir, type Voyant, voyantsDe } from "./pannes.ts";
import { irreparable, pertePossible, reglerPerte } from "./epave.ts";
import { AccidentPiste, ATELIERS_PADDOCK, type Couverture, COUVERTURES, DEPANNAGE_CIRCUIT, type FactureCircuit, franchiseCircuit, garantieCircuit, LISTE_COUVERTURES, PLEIN_PADDOCK, prixCouverture, prixTour } from "./journeeCircuit.ts";
import { creerVueEpave } from "./vueEpave.ts";
import { Alerte, exigible, situation } from "./faillite.ts";
import { garageDirect, parDistance, pointArrivee, texteDistance, type Destination } from "./acces.ts";
import { cadrer, departMouvement, type EtatVue, VueArrivee } from "./vueArrivee.ts";
import { type Calque, type Cible, CALQUES, calquesVisibles, ciblesDe, maisonsCarte } from "./reperesCarte.ts";
import { lieuPres, placePres } from "./multi/pres.ts";
import { MenuSession, type ActionSession, type CleSession, type VueSession } from "./session.ts";
import { ouvrirShowroom, showroomOuvert } from "./showroom.ts";
import { initLangues, t as traduit } from "./langues.ts";
import { borne } from "./physique/maths.ts";
import { Moto, zoneVerte } from "./physique/moto.ts";
import { dansEau, FLOTTEURS, gerbe } from "./eau.ts";
import { Flaques, fluidesPerdus, Fuites } from "./flaques.ts";
import { doserFrein, doserGachette, doserStick, REPONSE_CONSEILLEE } from "./manette.ts";
import { Pantin } from "./physique/pantin.ts";
import { COMMANDES_NEUTRES, PAS, type Commandes, type Vehicule } from "./physique/vehicule.ts";
import { sansLevier, Stationnement } from "./physique/stationnement.ts";
import { Voiture } from "./physique/voiture.ts";
import { SuiviPiste, tempsPiste } from "./pisteEpreuve.ts";
import { ChronoCircuit, CLE_CHRONOS, ecartTexte, type FiltreTours, listerTours, meilleurTour, planTouriste, type PlanCircuit, projeterCircuit, rangerTour, tempsTexte, surPiste } from "./chrono.ts";
import { SpectateursCircuit } from "./spectateurs.ts";
import { PEAGE, PONT_CHRONO, PORTIQUE_CHRONO } from "./carte/touriste.ts";
import { creerCartePiste, LARGEUR as LARGEUR_PISTE, LONGUEUR, mettrePluie, mouille, PISTE, projeter } from "./piste.ts";
import { pointsCircuitBoucle, pointsCircuitPiste, type PointsCircuit } from "./carte/circuit.ts";
import { Rendu, type Qualite } from "./rendu.ts";
import { surBureau, accorder, circulationTenue, composer, CURSEURS_IMAGE, type Graphismes, lireGraphismes, lireResolution, QualiteAuto, qualiteDepart, reprendreQualite, RESOLUTION, resolutionMax, usagersUrgence, usagersVoulus } from "./qualite.ts";
import { Finesse } from "./finesse.ts";
import { choixGlaces, type ChoixRetro, CURSEURS_RETRO, glacesParDefaut, lireRetro, PASSANT, ranger, RAPPORT_VIRTUEL, reglageRetro, Retroviseurs } from "./retroviseurs.ts";
import { photographier } from "./vignette.ts";
import { Son } from "./son.ts";
import { matiereObstacle, type MatiereChoc } from "./audio/froissement.ts";
import { PRIX_ENERGIE, ravitailler } from "./stations.ts";
import { aPrise, aReservoir, type Borne, charger, dureeCharge, dureeReelle, type EtatCharge, GRACE, niveauDe, plafond, pointProche, pointsEnergie, RESEAUX, tarif, enPanne, horsService as borneEnPanne, trancheDe } from "./recharge.ts";
import { contrainte, programmeDe } from "./programmes.ts";
import { PoseSuivie } from "./poseSuivie.ts";
import { heurterBordure, nomRoue, roueAPlat, SuiviPneus } from "./crevaison.ts";
import { MargeVoix, mecaniqueDe, PORTEE_FORTE, type Mecanique, type Voisin } from "./audio/voisins.ts";
import { souffleMoteur, SuiviMoteur } from "./surregime.ts";
import { ballant, cloue, Trafic, TraficReseau, poserEpaves, TYPES, type Usager } from "./trafic.ts";
import { CONDUITES_KARTS, NIVEAUX_KARTS, TraficKarts } from "./traficKarts.ts";
import { CourseKart, TOURS_COURSE } from "./courseKart.ts";
import { KART_LOCATION, KARTS, LIVREES_KART } from "./karts.ts";
import { type ModeleAuto, ModeleKart, VueKarts } from "./modeleKart.ts";
import { TraficCircuit } from "./traficCircuit.ts";
import { Commissaires } from "./commissaires.ts";
import { convient, SERVICES, servicesDe } from "./livrees.ts";
import { secoursDe, VieSecours } from "./vieSecours.ts";
import { VieBus } from "./vieBus.ts";
import { voitureParId, VOITURES, VOITURES_EN_VENTE } from "./voitures.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const rendu = new Rendu($("jeu"));
const monde = new Monde();
const camera = new Camera();
const entrees = new Entrees();
const hud = new Hud($("hud"));
const son = new Son(); son.tactile = matchMedia("(pointer: coarse)").matches; son.petitHp = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 620;
const effets = new Effets(monde.scene), flaques = new Flaques(monde.scene), fuites = new Fuites(flaques);
/** Secondes passées dans l'eau par le véhicule du joueur, −1 au sec. */
let noyade = -1;
const NOYE = { ...COMMANDES_NEUTRES };
const enMer = (x: number, z: number) => Boolean(carteActive.estDansEau?.(x, z));
const debris = new SystemeDebris(monde.scene);
const frolements = new Frolements();
// Motard éjecté lors d'une chute à moto
const pantin = new Pantin();
const modelePantin = new ModelePantin(monde.scene);
/** Passants de la ville : nombre visé selon la qualité, moins la nuit et sous la pluie. */
const modelePietons = new ModelePietons(150, true); monde.scene.add(modelePietons.racine); ranger(modelePietons.racine, PASSANT);
/** Spectateurs du circuit, posés avec sa carte. */
let spectateurs: SpectateursCircuit | null = null;
/** Où l'on flâne : rez-de-chaussée commerçant des immeubles, et lieux qui attirent du monde. */
const commercesDe = (carte: Carte, batiments: readonly BatimentMonde[]) => [...batiments.filter((b) => b.style === "immeuble").map((b) => { const c = Math.abs(Math.cos(b.cap)), s = Math.abs(Math.sin(b.cap)), l = b.largeur / 2, p = b.profondeur / 2; return { x: b.x, z: b.z, dx: l * c + p * s, dz: l * s + p * c }; }), ...(carte.lieux ?? []).filter((l) => VIES[l.genre].attrait >= 0.6).map((l) => ({ x: l.x, z: l.z, dx: 12, dz: 12 }))];
let pietons: Pietons | null = null, flaneurs: Flaneurs | null = null; const campagne = new VieCampagne(monde.scene);
const menaces: Menace[] = [], constats = new VueConstat();
function animerPassants(dt: number) {
  if (!pietons) {
    const visibles = spectateurs ? spectateurs.pas(dt, v.x, v.z, heure, mouille, Math.random, moyens.foule) : [];
    modelePietons.racine.visible = visibles.length > 0;
    if (visibles.length) modelePietons.suivre(visibles, temps, mouille, champPassants, monde.ombresFoule(camera.cam));
    return;
  }
  modelePietons.racine.visible = true;
  menaces.length = 0;
  const s = Math.sin(v.cap), c = Math.cos(v.cap);
  menaces.push({ x: v.x, z: v.z, vx: v.u * s + v.v * c, vz: -v.u * c + v.v * s, cap: v.cap, dl: v.gabarit.demiLargeur, dL: v.gabarit.demiLongueur });
  for (const o of traficActif.usagers) if (Math.abs(o.x - v.x) < 170 && Math.abs(o.z - v.z) < 170) menaces.push(o);
  const flic = police.mobile; if (flic && Math.abs(flic.x - v.x) < 170 && Math.abs(flic.z - v.z) < 170) menaces.push(flic);
  const part = (1 - 0.6 * monde.nuit) * (mouille ? 0.6 : 1);
  pietons.heure = heure; if (flaneurs) flaneurs.heure = heure;
  if (dt > 0) { pietons.pas(Math.min(0.05, dt), v.x, v.z, Math.round(moyens.passants * Math.min(1, rue(heure) + 0.4 * animationIci) * (mouille ? 0.6 : 1)), menaces, v.cap); flaneurs?.pas(Math.min(0.05, dt), v.x, v.z, (mouille ? 0.6 : 1) * moyens.flaneurs, menaces); }
  campagne.pas(Math.min(0.05, dt), v.x, v.z, menaces, style, part, monde.nuit, heure);
  bus.image(dt, temps, v, part, menaces);
  constats.suivre(traficActif.usagers, dt, solVu);
  modelePietons.suivre(constats.gens.length || flaneurs?.gens.length || campagne.gens.length || bus.gens.length || police.gens.length ? [...constats.gens, ...police.gens, ...bus.gens, ...pietons.gens, ...(flaneurs?.gens ?? []), ...campagne.gens] : pietons.gens, temps, mouille, champPassants, monde.ombresFoule(camera.cam));
}
function rangerPantin() {
  pantin.arreter();
  modeleMoto.montrerPilote(true);
  camera.cible = null;
}
entrees.mobile.monter($("tactile")); $("bloc-mobile").hidden = surBureau;
const panneauEnergie = new PanneauEnergie($("tactile"), (b) => { if (!pause && !panneauOuvert()) reglerEnergie(b); });
/** Téléphone : range les boutons d'aides et d'énergie à côté du curseur de gaz quand la pile d'informations les y ferait descendre, sinon au bord. */
function rangerAides() {
  const r = $("regul"), z = $("tactile"), g = $("curseur-gaz").getBoundingClientRect(), l = r.offsetWidth, s = document.documentElement.style;
  const haut = hautDroite + $("hud").getBoundingClientRect().top, bas = haut + r.offsetHeight + 6;
  s.setProperty("--haut-droite", `${Math.round(haut)}px`); s.setProperty("--energie-y", `${Math.round(r.hidden ? haut : bas)}px`); s.setProperty("--regul-l", `${l}px`);
  z.classList.toggle("aides-cote", g.height > 0 && haut + 48 > g.top); z.classList.toggle("energie-cote", g.height > 0 && (r.hidden ? haut : bas) + 42 > g.top); z.classList.toggle("regul-large", l > 200 || r.offsetHeight > 60);
}
requestAnimationFrame(() => { const o = new ResizeObserver(rangerAides); o.observe($("regul")); o.observe($("curseur-gaz")); });
const panneauAides = new PanneauAides($("tactile"), (a) => { if (!pause && !panneauOuvert()) basculerAide(a); }, () => placerMessage());
const panneauRegul = new PanneauRegulateur($("tactile"), (b) => { if (!pause && !panneauOuvert()) agir(b === "regul" ? "regul" : b === "reprise" ? "regulReprise" : b === "voie" ? "voie" : b === "autonome" ? "autonome" : "regulEcart"); });
/** Régulateur du véhicule conduit ; un nouveau véhicule arrive sans vitesse en mémoire. */
let regul = new Regulateur(equipementDe("moto", "")), regulDe: unknown = null, voieDe: unknown = null, lireVoie: LecteurVoie | null = null;
const appuiRegul = new AppuiLong();

if (entrees.mobile.supportTactile) ($("bloc-touches") as HTMLDetailsElement).open = false;

// --- État de dégâts
const degatsVoiture = creerDegats();
const degatsMoto = creerDegats();
const degatsActifs = () => (v === voiture ? degatsVoiture : degatsMoto);
/** Dégâts lus à l'atelier : une caisse marquée compte toujours, même quand la mécanique n'a rien. */
function degatsAtelier() { const d = degatsActifs(); if (v === voiture && modeleVoiture.cabosse && d.total <= 0) d.total = 0.004; return d; }
/** Courant des feux du véhicule conduit. */
declare const __VERSION__: string;
document.getElementById("version")!.textContent = `Balade 3D · ${__VERSION__}`;
const circuitJoueur = new CircuitFeux();
const FEUX_NOMS: [number, string][] = [[3, "Phares"], [12, "Feux arrière"], [1, "Phare gauche"], [2, "Phare droit"], [4, "Feu arrière gauche"], [8, "Feu arrière droit"]];

// --- Cartes, mémoire persistante, fil d'Ariane et circulation
let traceMonde: [number, number][] = [];
let timerMemo = 0;
const cartePiste = creerCartePiste(monde.autour);
let carteActive: Carte = cartePiste;
const traficPiste = new Trafic();
let traficActif: Trafic | TraficReseau | TraficKarts | TraficCircuit = traficPiste;
/** Pilotes additionnels sur l'Autodrome d'Azur et la piste d'essai. */
let pilotesPiste: TraficCircuit | null = null;
let pisteVue = false, pisteVueA = -1;
/** Joueur à moins de 1,2 km de la piste : au-delà, les pilotes de l'autodrome attendent sans rien coûter. Revu deux fois par seconde. */
function pisteEnVue() {
  if (Math.abs(temps - pisteVueA) > 0.5) { pisteVueA = temps; pisteVue = pointsCircuitSecondaire !== null && projeterCircuit(pointsCircuitSecondaire, v.x, v.z).bord < 1200; }
  return pisteVue;
}
let pointsCircuitSecondaire: PointsCircuit | null = null;
/** Une région réelle entoure son circuit : ses règles (chrono, session, stands, ni missions ni conduite autonome) s'arrêtent à la piste et au parking. */
let dansEnceinte = true, prochaineEnceinte = 0;
const circuitIci = () => (dansEnceinte || !carteActive.enceinte ? carteActive.circuit : undefined);
function suivreEnceinte(tout = false) {
  if (!carteActive.enceinte || (!tout && temps < prochaineEnceinte && temps > prochaineEnceinte - 1)) return; prochaineEnceinte = temps + 0.2;
  const dedans = carteActive.enceinte(v.x, v.z, v.y, dansEnceinte); if (dedans === dansEnceinte) return;
  dansEnceinte = dedans; if (!dedans) abandonnerTour(); nommerBoutonTour();
}
let tousUsagers: Usager[] = [];
function syncUsagers() {
  const p = pilotesPiste?.usagers;
  tousUsagers = p && p.length ? [...traficActif.usagers, ...p] : traficActif.usagers;
  if (usagers.length !== tousUsagers.length) {
    usagers.forEach((m) => m && retirerModele(m.racine));
    usagers = tousUsagers.map(() => null);
  }
}
function libererUsager(o: Usager) {
  if (pilotesPiste && pilotesPiste.usagers.includes(o)) pilotesPiste.liberer(o);
  else traficActif.liberer(o);
}

// --- Réglages persistants
const CLE = "b3d.reglages.1";
const stockage = (() => { try { return localStorage; } catch { return null; } })();
const lus: any = lireObjet(stockage, CLE), lusTels = { ...lus };
const aides: Aides = { ...NIVEAUX[NIVEAU_DEPART].aides };
for (const k of Object.keys(aides) as (keyof Aides)[]) if (typeof lus.aides?.[k] === typeof aides[k]) Object.assign(aides, { [k]: typeof aides[k] === "number" ? borne(lus.aides[k], 0, k === "chocs" ? 30 : 3) : lus.aides[k] });
if (!Object.hasOwn(MODES_BOITE, aides.modeBoite)) aides.modeBoite = "route";
aides.crans = relireCrans(lus.aides?.crans);
if (lus.aides) separerCabrage(aides, lus.aides);
if (lus.aides && lus.grip !== VERSION_GRIP) suivreAdherence(aides, lus.grip);
if (lus.aides) adopterOrigine(aides, lus.aides);
const memoireBoite = new MemoireBoite().lire(lus.boites);
/** Mode carrière (argent, primes, accidents payants) ou bac à sable (tout offert) : deux sauvegardes séparées. */
type Mode = "carriere" | "bac";
let mode: Mode = lus.mode === "bac" ? "bac" : "carriere";
const suffixe = (): Suffixe => (mode === "bac" ? ".bac" : "");
separerModes(stockage);
/** Dernières positions du mode en cours. */
let memoire = new MemoireMondes(stockage, CLE_MEMOIRE_MONDES + suffixe());
const garageStore = new GestionnaireGarage();
if (mode === "bac") garageStore.utiliser(CLE_GARAGE + suffixe(), true);
let medailles = new Medailles(stockage, CLE_MEDAILLES + suffixe());
/** Épreuve en cours et tout ce qu'il faut remettre en place ensuite. */
let epreuve: Epreuve | null = null, retour: { genre: "moto" | "voiture"; motoId: string; voitureId: string; monde: { graine: number; id: string; nom: string } | null; exploration: { lat: number; lon: number; nom: string; cap: number } | null; x: number; y: number; z: number; cap: number; carburants: [number, number, number]; circulation: string; conso: string; abimes?: [unknown, unknown] } | null = null;
const livraisons = new GestionnaireLivraisons(Date.now()); livraisons.trajet = (a, b) => guide?.tracer(a.x, a.z, b.x, b.z) ?? null;
// Missions en cours, par monde : un rechargement de page ne les perd plus.
const CLE_MISSIONS = "b3d.missions.1";
function sauverMissions() {
  if (epreuve || partieRemplacee || chargement) return;
  try {
    const tout = lireObjet(stockage, CLE_MISSIONS + suffixe());
    if (livraisons.actives.length) tout[carteActive.id] = livraisons.exporter();
    else delete tout[carteActive.id];
    localStorage.setItem(CLE_MISSIONS + suffixe(), JSON.stringify(tout));
  } catch { /* stockage refusé ou illisible */ }
}
function reprendreMissions() {
  livraisons.restaurer(lireObjet(stockage, CLE_MISSIONS + suffixe())[carteActive.id]);
  syncCargaison();
}
// GPS et routes découvertes du monde actif
let guide: Guide | null = null, itineraire: Itineraire | null = null, cibleGuide = "", prochainGuide = 0;
let decouverte: Decouverte | null = null, prochaineSauvegarde = 0;
const CLE_DECOUVERTE = "b3d.decouverte.1";
const lireDecouvertes = () => lireObjet(stockage, CLE_DECOUVERTE + suffixe());
/** Une sauvegarde vient d'être reprise : plus rien ne doit la recouvrir avant le rechargement. */
let partieRemplacee = false;
function sauverDecouverte() {
  if (!decouverte || epreuve || partieRemplacee) return;
  try {
    const tout = lireDecouvertes();
    tout[carteActive.id] = decouverte.exporter();
    localStorage.setItem(CLE_DECOUVERTE + suffixe(), JSON.stringify(tout));
  } catch { /* stockage refusé */ }
}
// Repère du joueur : un par monde et par mode
const CLE_REPERE = "b3d.repere.1";
let repere: Repere | null = null;
const lireReperes = () => lireObjet(stockage, CLE_REPERE + suffixe()) as Record<string, Repere>;
function reprendreRepere() {
  const r = carteActive.estPiste ? null : lireReperes()[carteActive.id];
  repere = r && Number.isFinite(r.x) && Number.isFinite(r.z) ? { x: r.x, z: r.z, nom: String(r.nom).slice(0, 40) } : null;
}
function changerRepere(r: Repere | null) {
  repere = r; itineraire = null; cibleGuide = ""; prochainGuide = 0;
  try { const tout = lireReperes(); if (r) tout[carteActive.id] = r; else delete tout[carteActive.id]; localStorage.setItem(CLE_REPERE + suffixe(), JSON.stringify(tout)); } catch { /* stockage refusé */ }
  suivreReseau();
  if (carteOuverte) dessinerCarte();
}
/** Attente devant un accident, telle que le GPS la compte, s : il propose un détour quand il fait gagner du temps. */
const RETARD_ACCIDENT = { leger: 0, moyen: 90, lourd: 180 } as const;
/** Triangles des accidents et zones de contrôle, sur la mini-carte et la grande. */
const zonesCarte = () => { const l = scenes?.signales; return l?.length ? [...police.zones, ...l.map((s) => ({ x: s.x, z: s.z, r: 40, accident: true }))] : police.zones; };
let accidentsVus = "";
/** Tient le guidage au courant des accidents ; rend de quoi reconnaître un changement. */
function signalerAccidents(): string {
  const l = scenes?.signales ?? [], cle = l.map((s) => `${Math.round(s.x)},${Math.round(s.z)}${s.palier};`).join("");
  if (cle !== accidentsVus) { accidentsVus = cle; guide?.gener(l.map((s) => ({ x: s.x, z: s.z, retard: RETARD_ACCIDENT[s.palier] }))); } return cle;
}
function suivreReseau() {
  if (!guide) return;
  if (epreuve) {
    const b = epreuve.arrivee; if (!b || epreuve.s.piste) { itineraire = null; return; }
    const ecart = itineraire ? avancerItineraire(itineraire, v.x, v.z) : Infinity;
    if (ecart > 70 && temps > prochainGuide) { prochainGuide = temps + 3; itineraire = guide.tracer(v.x, v.z, b.x, b.z); }
    return;
  }
  if (carteActive.circuit?.karting) return;
  const paliers = decouverte?.passer(v.x, v.z) ?? 0;
  const finies = decouverte?.finies.splice(0) ?? [];
  if (paliers > 0 || finies.length || temps > prochaineSauvegarde) { prochaineSauvegarde = temps + 15; sauverDecouverte(); }
  // Carrière : une route parcourue de bout en bout rapporte une prime, une seule fois. Rien ne couvre les messages d'une poursuite.
  for (const f of finies) { const recu = gagner(primeRoute(f.metres)); if (recu && !traque()) dire(`Route découverte : ${f.nom}${plus(recu)}`, 3); }
  const m = enService() ? enMission()[0] : livraisons.suivie;
  if (repere && Math.hypot(repere.x - v.x, repere.z - v.z) < RAYON_ARRIVEE_REPERE) { dire(`Arrivé : ${repere.nom}`, 2.2); changerRepere(null); return; }
  // Le repère du joueur passe avant la mission ; sans lui, le GPS mène à la mission en cours.
  const cible = repere ?? (m ? (m.statut === "en_cours" ? m.arrivee : m.depart) : null);
  if (!cible) { itineraire = null; cibleGuide = ""; return; }
  const but = repere ? `repere${repere.x},${repere.z}` : `${m?.id}${cible.nom}${m?.statut}`, cle = signalerAccidents() + but;
  const ecart = itineraire ? avancerItineraire(itineraire, v.x, v.z) : Infinity;
  if (cle !== cibleGuide || (ecart > 70 && temps > prochainGuide)) {
    const avant = cibleGuide.endsWith(but) ? itineraire : null; cibleGuide = cle; prochainGuide = temps + 3;
    itineraire = (repere ? null : bus.tracer(v)) ?? guide.tracer(v.x, v.z, cible.x, cible.z);
    for (const s of scenes?.signales ?? []) {
      if (s.dit) continue; s.dit = true; const d = guide.avant(avant ?? itineraire, s.x, s.z); if (d === null || d < 60 || traque()) continue;
      dire(guide.avant(itineraire, s.x, s.z) === null ? `Accident à ${euroKm(d)} sur votre trajet : le GPS passe par une autre route` : `Accident à ${euroKm(d)} sur votre trajet : ralentissez`, 5);
    }
  }
}
const balises = new BalisesLivraison(monde.scene);
let garageOuvert = false;
let livraisonsOuvertes = false;
let garageActif: Garage | null = null;
/** En épreuve, le véhicule prêté est d'origine : tout le monde part avec le même. */
let pret = false;
/** Carrière, journée au circuit avec son propre véhicule : tout s'use, s'abîme et se paie, mais l'assurance est celle prise pour la journée. */
let sejour: { monde: string; couverture: Couverture } | null = null;
const accidentPiste = new AccidentPiste();
/** Projet de préparation en cours à l'atelier : montré sur le véhicule, ni monté ni payé avant l'accord. */
let projet: { genre: "moto" | "voiture"; id: string; choix: Choix; ouvert: boolean; tarifPneus: number } | null = null;
const prepVue = (genre: "moto" | "voiture", id: string) => { const p = garageStore.preparation(genre, id); return projet?.genre === genre && projet.id === id ? apercu(p, projet.choix) : p; };
const ficheMotoPrep = (id: string) => pret ? motoParId(id) : appliquerPreparationMoto(motoParId(id), prepVue("moto", id));
const ficheVoiturePrep = (id: string) => pret ? voitureParId(id) : appliquerPreparationVoiture(voitureParId(id), prepVue("voiture", id));
const capaciteActuelle = () => {
  const genre = v === moto ? "moto" : "voiture";
  const prep = garageStore.preparation(genre, v.fiche.id);
  return emportVehicule(genre, v.fiche.id, prep.pieces.emport ?? 0);
};
/** Véhicules de la personne pendant qu'elle conduit un véhicule prêté (secours, bus). */
let service: { genre: "moto" | "voiture"; motoId: string; voitureId: string; carburants: [number, number, number]; abimes: [unknown, unknown] } | null = null;
/** Les colis et courses en cours attendent la fin de l'intervention. */
const enService = () => service !== null || secours.encours !== null || bus.encours !== null;
const enMission = () => bus.encours ? bus.affichage() : secours.affichage();
const finirService = () => { bus.finService(); secours.finService(); };
/** Au volant de ce véhicule : celui qu'on conduit s'il convient, le sien, sinon un prêt. */
function prendreService(id: string, convenir: (f: typeof voiture.fiche) => boolean): boolean {
  if (epreuve) { dire("Pas pendant une épreuve", 1.4); return false; }
  if (secours.encours || bus.encours) { dire("Terminez ou abandonnez d'abord la mission en cours", 2.2); return false; }
  if (v === voiture && convenir(voiture.fiche)) return true;
  if (proposerDepannage()) return false;
  if (!service && garageStore.possede("voiture", id)) { selectionnerVoiture(id); return true; }
  if (!service) {
    // Son propre véhicule attend tel quel, avec ses dégâts ; le prêt, lui, est gratuit.
    noterDegats(); const abimes: [unknown, unknown] = [garderDegats(degatsMoto), garderDegats(degatsVoiture)]; for (const w of [moto, voiture]) effacerDegats(w);
    service = { genre: v.genre, motoId: moto.fiche.id, voitureId: voiture.fiche.id, carburants: [moto.carburant, voiture.carburant, voiture.batterie], abimes };
  }
  solderPolice(); pret = true; selectionnerVoiture(id); voiture.carburant = voiture.capaciteReservoir; return true;
}
const secours = new VieSecours(monde.scene, {
  dire: (t, s) => dire(t, s), gagner: (x) => gagner(x), compter: () => compterMission(), plus: (x) => `+${euros(selonNiveau(x))}`, montant: (x) => euros(selonNiveau(x)), loin: (x, z) => { const metres = metresJusqua(x, z); return { metres, texte: texteEloignement(metres) }; },
  possede: (id) => garageStore.possede("voiture", id), prete: () => service !== null, trafic: () => (traficActif instanceof TraficKarts ? traficPiste : traficActif),
  prendre: (m) => { if (!prendreService(m.vehicule, (f) => convient(f, m))) return false; solderPolice(); return true; },
  traque: () => traque(),
  rendre: (ou) => {
    const r = service; if (!r) return;
    solderPolice();
    reparerVehicule(v); service = null; pret = false; voiture.fiche = { ...voiture.fiche, id: "" };
    if (r.genre === "moto") { selectionnerVoiture(r.voitureId); selectionnerMoto(r.motoId); } else selectionnerVoiture(r.voitureId);
    moto.carburant = Math.min(moto.capaciteReservoir, r.carburants[0]); voiture.carburant = Math.min(voiture.capaciteReservoir, r.carburants[1]); rendreCharge(r.carburants[2]);
    for (const w of [moto, voiture]) effacerDegats(w);
    rendreDegats(moto, r.abimes[0] ?? null); rendreDegats(voiture, r.abimes[1] ?? null); syncCargaison(); garder(); if (ou) { blesse = false; chocGrave = -Infinity; attenteDepannage = 0; placerPoint(ou.x, ou.z, ou.cap, 0, ou.y); } dire(`Vous retrouvez : ${v.fiche.nom}`, 2);
  },
});
const bus = new VieBus(monde.scene, {
  dire: (t, s) => dire(t, s), gagner: (x) => gagner(x), compter: () => compterMission(), plus: (x) => `+${euros(selonNiveau(x))}`, montant: (x) => euros(selonNiveau(x)), loin: (x, z) => { const metres = metresJusqua(x, z); return { metres, texte: texteEloignement(metres) }; },
  possede: (id) => garageStore.possede("voiture", id), prete: () => service !== null, heure: () => heure, prendre: (id) => prendreService(id, (f) => f.id === id),
});
const syncCargaison = () => {
  if (epreuve || pret) return;
  const retirees = livraisons.verifierCapacite(capaciteActuelle());
  v.masseCargaison = livraisons.masseTotaleEnCours();
  if (retirees.length > 0) dire(`${retirees.length} mission${retirees.length > 1 ? "s" : ""} annulée${retirees.length > 1 ? "s" : ""} : véhicule trop petit`, 2.6);
};

/** Un véhicule que l'on prend démarre avec un demi-plein : la première station fait partie du voyage. */
const DEMI_PLEIN = 0.5, CHARGE_NEUVE = 0.75;
/** Rechargeable : la grosse batterie se garde comme le plein d'essence ; celle d'une hybride simple se refait seule. */
function rendreCharge(charge: number) { if (voiture.prise) voiture.batterie = charge; }
/** Au moins un demi-plein, et la moitié de la batterie d'une rechargeable. */
function demiPlein() { v.carburant = Math.max(v.carburant, v.capaciteReservoir * DEMI_PLEIN); if (v === voiture) rendreCharge(Math.max(voiture.batterie, DEMI_PLEIN)); }
let moto = new Moto(ficheMotoPrep(typeof lus.motoId === "string" ? lus.motoId : "roadster"));
let voiture = new Voiture(ficheVoiturePrep(typeof lus.voitureId === "string" ? lus.voitureId : "coupe"));
moto.carburant = moto.capaciteReservoir * DEMI_PLEIN; voiture.carburant = voiture.capaciteReservoir * DEMI_PLEIN; rendreCharge(CHARGE_NEUVE);
voiture.degats = degatsVoiture;
moto.degats = degatsMoto;
let modeleMoto = new ModeleMoto(moto.fiche).allegerOmbre();
/** Karts : réglages de la piste, numéro choisi et course en cours. */
const reglageKarts = { nombre: 5, allure: "melange", conduite: "corrects", livree: 0, ...(lus.karts && typeof lus.karts === "object" ? lus.karts as Record<string, never> : {}) };
if (!NIVEAUX_KARTS[reglageKarts.allure]) reglageKarts.allure = "melange"; if (!CONDUITES_KARTS[reglageKarts.conduite]) reglageKarts.conduite = "corrects"; reglageKarts.livree = Math.abs(Math.floor(Number(reglageKarts.livree) || 0)) % LIVREES_KART.length; reglageKarts.nombre = Math.min(12, Math.max(0, Math.floor(Number(reglageKarts.nombre) || 0)));
let courseKart: CourseKart | null = null; let vueKarts: VueKarts | null = null;
const auKart = () => v === voiture && Boolean(voiture.fiche.kart);
const modelerVoiture = (w: Voiture): ModeleAuto => w.fiche.kart ? new ModeleKart(w, reglageKarts.livree) : new ModeleVoiture(w);
let modeleVoiture = modelerVoiture(voiture);
const ombreMoto = new OmbreContact("moto", 1.12, 2.35);
const ombreVoiture = new OmbreContact("voiture", voiture.fiche.largeur * 1.14, voiture.fiche.longueur * 1.07);
monde.scene.add(modeleMoto.racine, modeleVoiture.racine, ombreMoto.mesh, ombreVoiture.mesh);
moto.aides = voiture.aides = aides;
const temoinArret = new TemoinArret(stockage, surBureau, surBureau && location.search === "?arret"); veiller(temoinArret);
// Qualité automatique tant que le joueur n'en a pas choisi une lui-même ; un appareil qui a changé (écran, version du jeu) est essayé de nouveau.
const appareil = `${screen.width}×${screen.height}×${devicePixelRatio}×${navigator.hardwareConcurrency ?? 0}${surBureau ? "×bureau2" : ""}`;
const repris = reprendreQualite(lus, appareil, surBureau, temoinArret.brutal, qualiteDepart(matchMedia("(pointer: coarse)").matches, navigator.hardwareConcurrency ?? 8, (navigator as { deviceMemory?: number }).deviceMemory ?? 8, surBureau));
/** Rétroviseurs au choix du joueur : glaces du véhicule en vue intérieure, et rétroviseur virtuel en haut de toutes les vues. Jamais en Fluide. */
const retros = {
  choix: choixGlaces(lus.retroGlaces, lus.retroChoisi), virtuel: lus.retroVirtuel === true,
  /** Image allégée après un arrêt brutal : seulement si le joueur les a demandés. */
  get glaces() { return this.choix ?? (glacesParDefaut(style) && !allege); }, set glaces(x: boolean) { this.choix = x; },
}, retroviseurs = new Retroviseurs(); let choixRetro: ChoixRetro = lireRetro(repris.ailleurs ? null : lus.choixRetro);
let styleAuto: boolean = repris.auto;
const qualiteAuto = new QualiteAuto(repris.plafond), styleChoisi = repris.style;
/** Après un arrêt brutal, l'image est allégée pour cette partie ; le réglage du joueur est gardé. */
let allege = temoinArret.brutal && styleChoisi !== "fluide";
let style: Qualite = allege ? "fluide" : styleChoisi;
/** Ce que le joueur a changé au préréglage, et ce qui en résulte. Mis de côté, sans être perdu, le temps d'une partie allégée. */
let graphismes: Graphismes = lireGraphismes(repris.ailleurs ? null : lus.graphismes), moyens = composer(style, allege ? {} : graphismes);
const CIRCULATIONS: Record<string, [string, number]> = { aucune: ["Aucune", 0], legere: ["Légère", 10], normale: ["Normale", 23], dense: ["Dense", 28], ultra: ["Ultra dense", 60] };
/** Tempérament des conducteurs du monde ouvert (TraficReseau.erreurs). */
const CONDUITES: Record<string, [string, number, string]> = {
  prudents: ["Prudents", 0, "Ils respectent tout : clignotants, distances, priorités."],
  realistes: ["Réalistes", 1, "Clignotants parfois oubliés, angles morts, quelques fautes, de rares accidents."],
  imprudents: ["Imprudents", 3, "Ils collent, klaxonnent, zigzaguent, doublent en face, forcent les priorités et grillent des feux. Attendez-vous à des accidents."],
  tresImprudents: ["Très imprudents", 5, "Excès de vitesse, priorités à droite refusées et feux grillés sont courants. La plupart passent, mais gardez de la marge partout."],
};
let conduite: string = Object.hasOwn(CONDUITES, lus.conduite) ? lus.conduite : "realistes";
let circulation: string = Object.hasOwn(CIRCULATIONS, lus.circulation) ? lus.circulation : "normale";
/** Sur un circuit, réglages à part, normale par défaut (`roulage: 2` : choix faits depuis, les anciens repartent de là). Pilotes présents autour du joueur, sur 2,9 km. */
const PILOTES: Record<string, number> = { aucune: 0, legere: 6, normale: 13, dense: 24, ultra: 40 };
const CONDUITES_CIRCUIT: Record<string, string> = {
  prudents: "Ils connaissent les usages : les plus lents serrent à droite et laissent passer. Les erreurs sont très rares.",
  realistes: "Du débutant à l'habitué très rapide. Quelques touchettes et sorties de piste, un accident de temps en temps.",
  imprudents: "Ils attaquent, collent, doublent à droite et ferment la porte. Touchettes, sorties de piste et accidents sont bien plus fréquents.",
};
/** Le même réglage que sur la route ; mais, sur un circuit, même les prudents se trompent parfois. */
const erreursCircuit = (c: string) => CONDUITES[c][1] || 1 / 3;
let circulationCircuit: string = lus.roulage === 2 && Object.hasOwn(PILOTES, lus.circulationCircuit) ? lus.circulationCircuit : "normale", circulationPiste: string = lus.roulage === 2 && Object.hasOwn(PILOTES, lus.circulationPiste) ? lus.circulationPiste : "normale", conduiteCircuit: string = Object.hasOwn(CONDUITES_CIRCUIT, lus.conduiteCircuit) ? lus.conduiteCircuit : "realistes";
const commissaires = new Commissaires(); monde.scene.add(commissaires.groupe); let jauneVu = -1; let bleuVu = -1;
const CONSOS: Record<string, [string, number]> = { infini: ["Infini", 0], realiste: ["Réaliste (×1)", 1], rapide: ["Rapide (×3)", 3], intense: ["Intense (×6)", 6] };
let consoCle: string = Object.hasOwn(CONSOS, lus.conso) ? lus.conso : "realiste";
moto.consoFacteur = voiture.consoFacteur = CONSOS[consoCle][1];
if (typeof lus.volume === "number" && Number.isFinite(lus.volume)) son.volume = borne(lus.volume, 0, 1);
const musique = new MusiqueMenu(surBureau); if (typeof lus.musique === "number" && Number.isFinite(lus.musique)) musique.volume = borne(lus.musique, 0, 1);
// Le son du jeu s'ouvre au premier geste, au menu, volume à zéro : ses processeurs sont créés et chauds avant de prendre la route, au lieu de naître au premier mètre.
for (const g of ["pointerup", "keydown"]) addEventListener(g, () => son.demarrer(), { once: true, capture: true });
if (surBureau) setTimeout(() => son.demarrer(), 1500); // jeu installé : aucun geste exigé, la manette suffit
/** Menu principal, nouvelle partie et réglages de départ ; choix d'un véhicule seulement s'il est ouvert depuis le menu. Jamais au volant ni dans une fenêtre ouverte en jeu. */
const musiqueVoulue = () => pause && !chargement && (["menu", "campagne", "assistant"].some((i) => !$(i).hidden) || (musique.joue && !$("showroom").hidden));
let v: Vehicule = lus.vehicule === "voiture" ? voiture : moto;
if (garageStore.ancienne) garageStore.convertir([["moto", moto.fiche.id], ["voiture", voiture.fiche.id]]);
let resolution = lireResolution(repris.ailleurs ? 0 : lus.resolution);
const finesse = new Finesse(); rendu.resolution = allege ? 0 : resolution; rendu.regler(style); debris.fluide = style === "fluide"; monde.permettreEclaireurs(style === "hd" || style === "ultra"); monde.ombresLointaines(moyens.ombresLoin); monde.regler(moyens); monde.preparerReflets(rendu.gl);
/** Averses occasionnelles du mode carrière ; un choix « Sèche » ou « Mouillée » les remplace. */
let averses = lus.averses !== false;
let partPluie = lirePluie(lus.partPluie);
const meteo = new Meteo(lus.prochaineAverse, Math.random, partPluie);
/** Mode carrière : radars fixes et police, à activer ou couper à tout moment. Les deux coupés, plus de permis à points. */
/** Secours réels : en solo seulement, les scènes d'accident ne se partagent pas encore à plusieurs. */
let secoursReels = lus.secoursReels !== false;
interface Controles { fixes: boolean; mobiles: boolean; police: boolean }
/** Chaque mode garde ses contrôles. En bac à sable ils ne coûtent rien, et le boîtier d'alerte est compris. */
const controlesCarriere: Controles = { fixes: lus.radarsFixes === true, mobiles: lus.voituresRadar === true, police: lus.police === true }, controlesBac: Controles = { fixes: lus.controlesBac?.fixes === true, mobiles: lus.controlesBac?.mobiles === true, police: lus.controlesBac?.police === true };
let boitierBac = lus.controlesBac?.boitier !== false;
let { fixes: radarsFixes, mobiles: voituresRadar, police: policeActive } = lus.mode === "bac" ? controlesBac : controlesCarriere;
const rangerControles = () => Object.assign(mode === "bac" ? controlesBac : controlesCarriere, { fixes: radarsFixes, mobiles: voituresRadar, police: policeActive });
let rappelsCode = lus.rappelsCode !== false, densiteRadars = lireDensite(lus.densiteRadars), densitePolice = lireDensite(lus.densitePolice);
const averseActive = () => averses && partPluie > 0 && mode === "carriere";
let meteoGardee = 0;
/** Ciel, gouttes et eau au sol, qui changent peu à peu. `voulue` : pluie choisie par le joueur, hors averses. */
const temporel = new Temps(); let voulue = false, changementVoulu = false, manuel = false;
function suivreCiel(dt: number) {
  const auto = averseActive() && !epreuve && !pret && !manuel, c = auto ? viseeMeteo(meteo) : { ciel: voulue ? 1 : 0, pluie: voulue ? 1 : 0 };
  temporel.pas(dt, c.ciel, c.pluie, changementVoulu); if (changementVoulu && temporel.sol === (voulue ? 1 : 0) && temporel.ciel === (voulue ? 1 : 0)) changementVoulu = false;
  monde.mettrePluie(temporel.ciel, temporel.pluie);
  const m = temporel.mouille(mouille); if (m === mouille) return;
  mouillerRoute(m); if (auto && m) dire("Averse : route mouillée, freinez plus tôt", 4);
}
function suivreMeteo(dt: number) {
  suivreCiel(dt);
  if (!averseActive() || epreuve || pret) return;
  if ((meteoGardee += dt) > 60) { meteoGardee = 0; garder(); }
  const b = meteo.pas(dt); if (!b) return;
  if (b === "gouttes") { dire("Quelques gouttes : la route va devenir glissante", 4); return; }
  voulue = changementVoulu = manuel = false; if (b === "fin") dire("L'averse est passée", 4); garder();
}
/** Coupe l'averse en cours : épreuve, bac à sable ou choix du joueur. */
function finirAverse() { const mouillee = meteo.averse || (averseActive() && !manuel && temporel.ciel > 0); if (meteo.averse) meteo.arreter(); if (mouillee) pluie(false); }
let echelleUsure: Echelle = lireEchelle(lus.usure);
const foisUsure = () => usureEnVigueur(echelleUsure, mode === "carriere", Boolean(circuitIci()));
if (Object.hasOwn(ASSURANCES, lus.assurance)) garageStore.formuleInitiale = lus.assurance;
const formule = (): Assurance => (regles().assurance && !degatsDeFuite() && !couvertureCircuit() ? garageStore.police.formule : "aucune");
/** Assurance circuit qui vaut pour ces dégâts : celle du jour où ils ont été faits, sinon celle du séjour. `null` : on est sur la route. */
const couvertureCircuit = (): Couverture | null => (epreuve || pret || garageStore.illimite || !garageStore.possede(v.genre, v.fiche.id) ? null : garageStore.carnet(v.genre, v.fiche.id).piste ?? sejour?.couverture ?? null);
/** Contrat qui s'applique aux réparations de ce véhicule. */
const garantie = () => { const c = degatsDeFuite() ? null : couvertureCircuit(); return c ? garantieCircuit(c) : formule(); };
const estCouvert = () => estAssure(formule()) || (!degatsDeFuite() && couvertureCircuit() === "dommages");
/** Dégâts d'une fuite devant la police : aucun contrat ne les couvre. */
const degatsDeFuite = () => !epreuve && !pret && garageStore.possede(v.genre, v.fiche.id) && garageStore.carnet(v.genre, v.fiche.id).fuite === true;
camera.teteMobile = lus.teteMobile !== false;
/** Mini-carte orientée dans le sens de la marche. */
let carteTournante = lus.carteTournante !== false;
if (lus.vueVerrouillee === true) camera.verrouillee = true;
// Cycle jour-nuit lent par défaut ; une ancienne sauvegarde y passe une fois, sauf si l'on y avait choisi autre chose que les valeurs d'alors.
if (lus.cycleLent !== true) { if (lus.heure === "jour") delete lus.heure; if (lus.dureeCycle === 24) delete lus.dureeCycle; }
reglerJour(lus.jour);
let dureeCycle: number = DUREES_CYCLE.some(([m]) => m === lus.dureeCycle) ? lus.dureeCycle : 60;
let difficulte: Difficulte = Object.hasOwn(DIFFICULTES, lus.difficulte) ? lus.difficulte : "moyen";
reglerPerso(lus.perso);
const regles = () => DIFFICULTES[difficulte];
/** Gain affiché et versé, selon la difficulté. */
const selonNiveau = (x: number) => Math.round(x * DIFFICULTES[difficulte].gains);
function gagner(x: number): number { if (epreuve || sejour || garageStore.illimite) return 0; const g = selonNiveau(x); garageStore.ajouterCredits(g); retenirGain(g); return g; }
/** « (+120 €) » si quelque chose a été gagné, rien sinon. */
const plus = (g: number) => (g > 0 ? ` (+${euros(g)})` : "");
const virgule = (x: number) => x.toFixed(1).replace(".", ",");
const badgeEco = (e: DefiEco) => {
  const b = document.createElement("span"), c = consoEco(e); b.className = "badge-eco";
  b.textContent = c === null ? `Défi éco ≤ ${virgule(e.cible)} L/100 : +${Math.round(BONUS_ECO * 100)} %` : `Éco ${virgule(c)} / ${virgule(e.cible)} L/100`;
  b.title = "Facultatif : un véhicule sobre et une conduite souple rapportent un bonus, l'échec ne coûte rien";
  return b;
};
// --- Compteur et usure
let kmGardes = 0, alerteUsure = "";
const prixActif = () => prixVehicule(v === voiture ? voiture.fiche : moto.fiche);
/** Fin d'une journée de conduite : bonus éventuel, puis cotisation de la suivante. */
function suivreAssurance(dt: number, m: number) {
  const p = garageStore.police, avant = p.coef, refus = p.refus; if (!avancerPolice(p, dt, m)) return;
  const prix = cotisation(p.formule, prixActif(), p.coef, difficulte, garageStore.credits); garageStore.depenser(prix); garageStore.garderPolice();
  if (refus && !p.refus) dire("Les assureurs vous acceptent de nouveau", 5);
  const boitier = preleverBoitier();
  if (boitier && !estAssure(p.formule)) dire(boitier, 5);
  if (estAssure(p.formule)) dire(`${boitier ? `${boitier} • ` : ""}Assurance : −${euros(prix)} pour la journée • ${texteCoef(p.coef)}${p.coef < avant ? " • Journée sans accident" : ""}`, 5);
}
/** Abonnement du boîtier d'alerte : prélevé avec la cotisation d'assurance, résilié si le compte est vide. */
function preleverBoitier(): string {
  const q = garageStore.permis; if (!q.abonne) return "";
  if (!garageStore.depenser(BOITIER.abonnement)) { q.abonne = false; garageStore.garderPermis(); return "Boîtier d'alerte : abonnement résilié, compte insuffisant"; }
  return `Boîtier d'alerte : −${euros(BOITIER.abonnement)}`;
}
let jourBoitier = 0;
const trajet = new Trajet();
/** Le carburant du réservoir compte, sauf sur un véhicule prêté. */
const cuveSuivie = () => !epreuve && !pret && !enService() && !auKart() && !v.electrique;
let cuveDite = "";
/** Mauvais mélange dans le réservoir : ratés, puis arrêt après quelques centaines de mètres là où la dépanneuse peut venir. */
function suivreCuve(dt: number, m: number): { gaz: number; ralenti: number; conso: number; cale: boolean } | null {
  if (!cuveSuivie()) return null; const c = garageStore.carnet(v.genre, v.fiche.id), u = c.cuve; if (!u) return null;
  const diesel = estDiesel(v), converti = v === voiture && Boolean(voiture.fiche.ethanol), t = troubleDe(u, diesel, converti), cle = t ? `${v.fiche.id}:${t.quoi}` : "";
  if (calable() && dt < 0.2 && userCuve(u, m, t)) { garageStore.garderCarnets(); cuveDite = cle; dire("Mauvais carburant : le moteur s'arrête. La dépanneuse viendra dès l'arrêt", 5); }
  else if (cle !== cuveDite && (!t || v.vitesse > 2)) { cuveDite = cle; if (t && u.mal < 1) dire(DIRE_CUVE[t.quoi], 5); }
  return { ...effetCuve(u, diesel, converti, temps), cale: calable() && u.mal >= 1 };
}
/** Litres versés dans le réservoir, déjà comptés dans `v.carburant`. */
function noterVerse(litres: number, k: Carburant) {
  if (litres <= 0 || !cuveSuivie()) return; const c = garageStore.carnet(v.genre, v.fiche.id), r = verser(c.cuve, v.carburant - litres, litres, k, estDiesel(v)); if (r) c.cuve = r; else delete c.cuve;
}
/** Plein du bon carburant : jerricane, stands, remise en route. */
function remplirBien(litres: number) { const mis = v.remplir(litres); if (!v.electrique) noterVerse(mis, estDiesel(v) ? "gazole" : "e10"); }
/** Pannes du véhicule conduit : électronique présente, ratés en cours et voyants allumés. */
const pannes = new Pannes();
/** Un moteur ne cale que là où la dépanneuse peut venir. */
const calable = () => !garageStore.illimite && regles().remorquage && !carteActive.estPiste;
const immobilise = () => horsService(degatsActifs()) || Boolean(v.ennuis.cale);
let pannesDe: unknown = null, elecs = elecsDe("moto", ""), voyants: Voyant[] = [], voyantsDits = "";
const suiviMoteur = new SuiviMoteur(); let programme = programmeDe("moto", moto.fiche), effortMoteur = 1;
/** Zone rouge, moteur froid, vidange en retard : le moteur s'use, prévient, puis casse. */
function suivreMoteur(dt: number, m: number, fois: number) {
  if (v.electrique || dt > 0.2) return;
  const c = garageStore.carnet(v.genre, v.fiche.id), avant = c.moteur ?? 0;
  const e = suiviMoteur.pas(dt, c, { regime: v.tours / v.fiche.rupteur, gaz: pedales.gaz, metres: m, tourne: v.tours > 300 && !v.panneSeche, genre: v.genre, fois, vidange: programme.revision, contrainte: effortMoteur, cassable: calable() });
  if (e === "souffre") dire("Le moteur souffre au rupteur : levez le pied", 3);
  if (avant < 0.85 && c.moteur! >= 0.85 && !c.casse) dire("Le moteur cogne : passez au garage avant la casse", 5);
  if (e === "casse") { son.choc(5, { matiere: "sol" }); entrees.vibrer(0.8, 0.8, temps); garageStore.garderCarnets(); dire("Moteur cassé : la dépanneuse viendra dès l'arrêt", 6); }
}
const suiviPneus = new SuiviPneus(); let frotteGomme = 0;
function annoncerPneu(e: string | null, c: Carnet) {
  if (e === "eclate") { son.eclater(); entrees.vibrer(0.7, 0.9, temps); }
  if (e === "eclate" || e === "creve") { garageStore.garderCarnets(); dire(`${e === "eclate" ? "Pneu éclaté" : "Pneu crevé"} (${nomRoue(c.creve!.roue, v === moto)}) : roulez au pas ou appelez la dépanneuse`, 6); }
}
/** Crevaison, éclatement, puis jante et aile si l'on insiste. */
function suivrePneus(dt: number, m: number) {
  if (dt > 0.2 || v.chute) return; const c = garageStore.carnet(v.genre, v.fiche.id), aile = c.creve?.aile ?? 0, terre = lireVu(v.x, v.z).roulement > 0.03;
  const e = suiviPneus.pas(dt, c, { genre: v.genre, metres: m, vitesse: v.vitesse, lateral: v.accelLat, frein: Math.max(pedales.freinAvant, pedales.freinArriere), frotte: frotteGomme * (terre ? 0.2 : 1), arriere: v === moto || voiture.fiche.transmission !== "traction", terre, hasard: calable() && !circuitIci() });
  annoncerPneu(e, c);
  for (const t of v.bordures.splice(0)) if (!vientDePoser()) annoncerPneu(heurterBordure(c, t), c);
  if (e === "jante") dire("Vous roulez sur la jante : arrêtez-vous avant d'abîmer la carrosserie", 5);
  // Lambeaux et bas de caisse : la carrosserie du côté de la roue s'abîme à son tour, sans jamais immobiliser.
  if (c.creve && c.creve.aile > aile) { const d = degatsActifs(), x = (c.creve.aile - aile) * 0.22; if (v === moto) d.arriere = Math.min(0.3, d.arriere + x); else if (c.creve.roue % 2) d.droite = Math.max(d.droite, Math.min(0.3, d.droite + x)); else d.gauche = Math.max(d.gauche, Math.min(0.3, d.gauche + x)); d.total = Math.min(1, d.total + x); }
}
function suivrePannes(dt: number, m: number) {
  if (pannesDe !== v.fiche) { suiviMoteur.oublier(); suiviPneus.oublier(); const p = garageStore.preparation(v.genre, v.fiche.id).pieces; programme = programmeDe(v.genre, v.fiche, p); effortMoteur = contrainte(p); pannesDe = v.fiche; elecs = elecsDe(v.genre, v.fiche.id); pannes.oublier(); }
  const fois = foisUsure();
  const melange = suivreCuve(dt, m > 0 && m < 20 ? m : 0);
  if (epreuve || pret || !fois) { v.ennuis = melange ? { ...SANS_ENNUI, ...melange } : SANS_ENNUI; voyants = melange && melange.gaz < 1 ? ["moteur"] : []; v.bordures.length = 0; return; }
  const c = garageStore.carnet(v.genre, v.fiche.id);
  if (m > 0 && m < 20) vieillir(c, m, v.genre, fois, elecs, Math.random, fiabiliteDe(v.genre, v.fiche.id), !v.electrique);
  v.ennuis = pannes.suivre(dt, c, { gaz: pedales.gaz, frein: Math.max(pedales.freinAvant, pedales.freinArriere, pedales.freinMain), lateral: v.accelLat, rapport: v.rapport, electrique: v.electrique, sansBoite: sansEmbrayage(v.fiche), elecs });
  if (calable() && userSursis(c, m < 20 ? m : 0, pedales.freinAvant + pedales.freinArriere < 0.05 && Math.abs(v.accelLat) < 2.5)) { garageStore.garderCarnets(); dire("Moteur calé, il ne repart plus : la dépanneuse viendra dès l'arrêt", 5); }
  suivreMoteur(dt, m < 20 ? m : 0, fois); suivrePneus(dt, m < 20 ? m : 0);
  if (c.creve) v.ennuis = { ...v.ennuis, plat: roueAPlat(c, v.genre) };
  if (calable() && (c.cale || c.casse)) v.ennuis = { ...v.ennuis, cale: true };
  if (melange) v.ennuis = { ...v.ennuis, gaz: v.ennuis.gaz * melange.gaz, ralenti: v.ennuis.ralenti * melange.ralenti, conso: v.ennuis.conso * melange.conso, cale: v.ennuis.cale || melange.cale };
  if (pannes.craque) { son.choc(0.6, { matiere: "sol" }); entrees.vibrer(0.3, 0.6, temps); }
  const abime = degatsActifs(); voyants = voyantsDe(c, elecs, v.electrique, abime.moteurCasse || abime.bloc > BLOC_TOUCHE);
  // « abs » puis « abs! » : la panne passagère, puis la panne franche, chacune annoncée une fois.
  const etats = voyants.map((k) => (panneFranche(c, k) ? `${k}!` : k)), cle = `${v.fiche.id}:${etats.join()}`;
  if (cle !== voyantsDits && !equipementQuand && temps > equipementFin) {
    const deja = voyantsDits.startsWith(`${v.fiche.id}:`) ? voyantsDits.slice(v.fiche.id.length + 1).split(",") : [], neufs = voyants.filter((k, i) => !(k === "entretien" && c.creve) && !(k === "pneus" && c.creve) && !(k === "moteur" && c.casse) && !deja.includes(etats[i]) && !deja.includes(`${etats[i]}!`)); voyantsDits = cle;
    if (neufs.length) dire(neufs.length === 1 ? direVoyant(c, neufs[0]) : `Voyant allumé : ${neufs.map((k) => NOMS_VOYANTS[k]).join(", ")}. Faites faire un diagnostic au garage`, 5);
  }
  if (melange && melange.gaz < 1 && !voyants.includes("moteur")) voyants = [...voyants, "moteur"]; // déjà annoncé par `suivreCuve`
}
/** Relevé de conduite, à la demande du joueur (`telemetrie.ts`). */
const boiteNoire = new Telemetrie(); let contexteQuand = 0;
function marquerReleve() { if (!boiteNoire.actif) return; boiteNoire.noter("marque"); dire("Instant marqué", 1.2); }
function pastilleReleve() { const b = balise("button", "● Marquer", "diag-pastille") as HTMLButtonElement; b.type = "button"; b.title = "Marquer cet instant dans le diagnostic"; b.onclick = () => { marquerReleve(); b.blur(); }; return b; }
/** Lieu réel exploré : ni son nom ni ses coordonnées, seulement la position relative. Le joueur le dit s'il le souhaite. */
function suivreReleve(dt: number, cmd: Commandes, stick: number) {
  if (!boiteNoire.actif) return;
  if (temps > contexteQuand) contexteQuand = temps + 1, boiteNoire.contexte({ version: __VERSION__, carte: enExploration ? "exploration" : carteActive.id, mode, vehicule: `${v.genre}/${v.fiche.id}`, preparation: pret ? null : garageStore.preparation(v.genre, v.fiche.id), aides, crans: v.electronique, reponse: entrees.reponse, commande: entrees.auPad ? "manette" : entrees.mobile.supportTactile ? "tactile" : "clavier", degats: Math.round(degatsActifs().total * 100) / 100, pluie: meteo.averse });
  boiteNoire.pas(dt, v, cmd, { stick, mu: lireVu(v.x, v.z).mu, ips, msPhys });
}
/** Une erreur de chargement cite l'adresse de la tuile, donc l'endroit. */
const sansAdresse = (x: unknown) => String(x).replace(/\b(?:https?|blob|file):\S+/g, "[adresse]").replace(/-?\d+\.\d{3,}/g, "[nombre]").slice(0, 200);
addEventListener("error", (e) => boiteNoire.noter("erreur", sansAdresse(e.message)));
addEventListener("unhandledrejection", (e) => boiteNoire.noter("erreur", sansAdresse(e.reason)));
function direReleve() {
  const min = Math.floor(boiteNoire.duree / 60), s = Math.floor(boiteNoire.duree % 60), a = boiteNoire.actif, k = boiteNoire.lignes > 0;
  $("diag-lancer").textContent = a ? "Arrêter" : "Démarrer"; $("diag-fichier").hidden = !k; $("diag-info").textContent = a || k ? `${a ? "Enregistrement en cours" : "Enregistrement arrêté"} : ${min} min ${s} s` : "";
}
setInterval(() => { if (!$("menu").hidden && ($("diagnostic") as HTMLDetailsElement).open) direReleve(); }, 500);
$("diag-lancer").onclick = () => { if (boiteNoire.actif) boiteNoire.arreter(); else boiteNoire.demarrer(); direReleve(); };
$("diag-fichier").onclick = () => void serrer(boiteNoire.exporter({ navigateur: navigator.userAgent, ecran: `${innerWidth}×${innerHeight}`, densite: devicePixelRatio, qualite: style, derniereErreur: lireErreur(stockage) })).then(({ blob, serre }) => {
  const nom = nomReleve(new Date(), serre), u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000);
  $("diag-info").textContent = `Fichier ${nom} enregistré dans les téléchargements.`;
});
/** Signalement prérempli : le joueur relit, joint son fichier et publie lui-même. */
$("diag-signaler").onclick = () => {
  const corps = `**Ce qui s'est passé :**\n\n**Ce que j'attendais :**\n\n**Fichier de diagnostic :** (à glisser ici)\n\n---\nVersion ${__VERSION__} · ${v.fiche.nom} · ${entrees.auPad ? "manette" : entrees.mobile.supportTactile ? "tactile" : "clavier"} · carte ${enExploration ? "exploration" : carteActive.nom} · coupures de son : ${son.coupures ?? "?"}`;
  window.open(`https://github.com/gtredlink/B3D/issues/new?${new URLSearchParams({ title: `[${__VERSION__}] `, body: corps })}`, "_blank", "noopener");
};
let voyantsVus = "", voyantsForces: Voyant[] | null = null; // forcés : essais d'affichage en développement
function afficherVoyants() {
  if (voyantsForces) voyants = voyantsForces; const cle = pause || panneauOuvert() ? "" : [...voyants, ...(boiteNoire.actif ? ["diag"] : [])].join(); if (cle === voyantsVus) return;
  voyantsVus = cle; $("voyants").hidden = !cle; $("voyants").replaceChildren(...(cle ? voyants.map((k) => { const e = balise("span", ""); e.innerHTML = svgVoyant(k); e.title = NOMS_VOYANTS[k]; e.setAttribute("aria-label", `Voyant ${NOMS_VOYANTS[k]}`); if (VOYANTS_ROUGES.includes(k)) e.className = "rouge"; return e; }) : []), ...(cle && boiteNoire.actif ? [pastilleReleve()] : [])); placerMessage();
}
/** Où était le joueur un peu plus d'une seconde avant un choc : par quelle rue il arrivait, dans quelle file. */
let traces: { x: number; z: number; cap: number }[] = [], traceT = 0;
function suivreTrace(dt: number) {
  const d = traces.at(-1); if (d && Math.hypot(d.x - v.x, d.z - v.z) > 60) traces = [];
  if ((traceT -= dt) > 0 && traces.length) return; traceT = 0.4; traces.push({ x: v.x, z: v.z, cap: v.cap }); if (traces.length > 4) traces.shift();
}
/** Choc encaissé par un autre (m/s) qui fait d'une fuite une mise en danger. */
const GROS_CHOC = 6;
/** Accident en cours et torts du joueur ; `constat` : relevé juste avant le choc. */
let accident: Verdict & { t: number; dit: boolean } | null = null, constat: { o: Usager; verdict: Verdict } | null = null;
/** La facture de ce véhicule compte : mode carrière, hors épreuve et hors prêt. */
const accidentPayant = () => !epreuve && !pret && !garageStore.illimite && !enService();
function temoignerChoc(o: Usager) {
  constat = null; if (!accidentPayant()) return;
  const avant = traces[0] ?? v, T = traficActif instanceof TraficReseau && traficActif.usagers.includes(o) ? traficActif : null;
  const temoin: Temoignage = T ? T.temoigner(o, avant) : { epave: o.libre > 0, faute: null, axe: null, deboite: false, noeud: null };
  lireLesVoies();
  const a = lireVoie?.(avant.x, avant.z, v.y), b = lireVoie?.(v.x, v.z, v.y), s = Math.sin(v.cap), c = Math.cos(v.cap), g = v.gabarit;
  constat = { o, verdict: juger({ joueur: { x: v.x, z: v.z, cap: v.cap, vx: v.u * s + v.v * c, vz: -v.u * c + v.v * s, dl: g.demiLargeur, dL: g.demiLongueur }, autre: { ...o }, temoin, deporteJ: Boolean(a && b && a.route === b.route && Math.abs(a.d - b.d) > 1.3), horsRoute: !a }) };
  if (police.patrouille.enFuite) constat.verdict = { part: 1, motif: parForce("vous fuyiez la police") };
}
/** Dégâts causés à autrui sans assurance, par véhicule touché, jusqu'à la fin de l'accident. */
const autrui = new Map<Usager, number>(); let autruiT = 0, autruiFuite = false;
const dePolice = (o: Usager) => police.estElle(o) || police.barrages.autos.some((a) => a.corps === o);
function compterAutrui(o: Usager | undefined, vn: number) {
  if (sejour) { if (o && accident?.part && accidentPayant()) { const T = TYPES[o.type]; accidentPiste.autrui(o, coutAutrui(vn, { lourd: T?.lourd, deux: Boolean(T?.deux) }) * accident.part); } return; }
  const fuite = police.patrouille.enFuite; if (!o || dePolice(o) || !accident?.part || !accidentPayant() || !regles().assurance || (!fuite && estAssure(garageStore.police.formule))) return; if (fuite) autruiFuite = true;
  const T = TYPES[o.type]; autrui.set(o, Math.max(autrui.get(o) ?? 0, coutAutrui(vn, { lourd: T?.lourd, deux: Boolean(T?.deux), velo: Boolean(T?.velo) }) * accident.part)); autruiT = temps;
}
function reclamerAutrui() {
  if (!autrui.size || temps - autruiT < SUITE_ACCIDENT) return; const du = Math.round([...autrui.values()].reduce((a, b) => a + b, 0)); const fuite = autruiFuite; autrui.clear(); autruiFuite = false; if (du < 50) return;
  garageStore.courrier.push(recours(du, fuite)); garageStore.garderPermis(); dire(`${fuite ? "Dégâts de votre fuite" : "Sans assurance"} : ${euros(du)}${fuite ? "" : " de dégâts"} à rembourser à l'autre conducteur`, 7);
}
/** Met à la charge de l'assureur d'en face sa part des dégâts de ce choc. `ajout` : coût de réparation qu'il a causé. */
function imputerChoc(o: Usager | undefined, vn: number, ajout: number) {
  if (!accidentPayant()) { accident = null; return; }
  if (!accident || temps - accident.t > SUITE_ACCIDENT) accident = o && constat?.o === o ? { ...constat.verdict, t: temps, dit: false } : null;
  if (!accident) return; accident.t = temps; compterTiers(ajout);
  if (accident.dit || vn < 1.5 || !ajout) return; accident.dit = true;
  dire(accident.part === 0 ? `Accident non responsable : ${accident.motif}. Réparations gratuites` : accident.part === 1 ? `Accident responsable : ${accident.motif}` : "Accident : torts partagés, la moitié des réparations est remboursée", 5);
}
function compterTiers(ajout: number) { const d = degatsActifs(); if (ajout > 0) d.tiers = (d.tiers ?? 0) + ajout * (1 - accident!.part); coutVu = coutDegats(); totalVu = d.total; }
/** Glissade d'une moto couchée, tonneau, pièce qui lâche : ce qui s'abîme dans la foulée appartient au même accident. */
let coutVu = 0, totalVu = 0;
const noteCircuit = (f: FactureCircuit) => { const k = DIFFICULTES[difficulte].casse; return { total: Math.round(f.total * k), du: Math.round(f.aPayer * k), quoi: [f.metres ? `${f.metres} m de glissière` : "", f.autrui ? "dégâts à un autre véhicule" : ""].filter(Boolean).join(", ") }; };
/** Page cachée ou fermée en pleine poursuite, ou juste après un accident de circuit : recharger n'efface rien. L'amende arrive au tarif normal, le jeu a pu être fermé par le téléphone. */
function mettreEnSuspens() {
  if (garageStore.illimite || partieRemplacee) return; const l: Lettre[] = [];
  if (police.patrouille.engagee) { const b = bilanPolice(), n = coutPolice(); if (b.amende || b.points) l.push(nouvelleLettre(b.refus ? "Refus d'obtempérer" : parForce("Contrôle de police"), lieuActuel(), b.amende, b.points, b.grave)); if (n) l.push(degatsPolice(n, police.patrouille.service)); }
  const f = sejour && accidentPayant() ? accidentPiste.apercu(sejour.couverture) : null; if (f) { const { total, du, quoi } = noteCircuit(f); if (total >= 10 && du) l.push(factureCircuit(du, quoi)); }
  garageStore.suspendre(l);
}
function leverSuspens() { if (!partieRemplacee) garageStore.suspendre([]); }
/** Accident terminé sur circuit : glissières pliées et torts envers les autres pilotes, sur une seule facture. */
function reclamerCircuit(dt: number) {
  if (!sejour) return; const f = accidentPiste.suivre(dt, sejour.couverture); if (!f || !accidentPayant()) return;
  const { total, du, quoi } = noteCircuit(f); if (total < 10) return;
  if (du) { garageStore.courrier.push(factureCircuit(du, quoi)); garageStore.garderPermis(); }
  dire(du ? `Facture du circuit : ${euros(du)} (${quoi}), à régler par courrier` : `Frais de circuit : ${euros(total)} (${quoi}), payés par votre assurance`, 7);
}
function suivreSuites() { reclamerAutrui(); if (!accident) return; if (temps - accident.t > SUITE_ACCIDENT || !accidentPayant()) accident = null; else if (degatsActifs().total !== totalVu) compterTiers(coutDegats() - coutVu); }
const coutDegats = () => factureReparation(degatsActifs(), baremePour(v === voiture ? voiture.fiche : moto.fiche)).total;
/** Ce que le ralentissement en cours demande aux plaquettes : la récupération d'une hybride ou d'une électrique passe avant elles. */
function freinsUses(): { recupere: boolean; frein: number } {
  const h = v === voiture ? voiture.fiche.hybride : undefined, a = Math.max(0, -v.accelLong); if (!h && !v.electrique) return { recupere: false, frein: borne(a / 9, 0, 1) };
  const kW = h ? h.prise?.recupKW ?? h.batterieKW : Math.min(250, puissanceCh(v.fiche.couple) * 0.7355 * 0.55), charge = h ? voiture.batterie : v.carburant / v.capaciteReservoir;
  return { recupere: true, frein: borne(auxPlaquettes(a, v.vitesse, v.fiche.masse, kW, charge) / 9, 0, 1) };
}
function suivreRoute(dt: number) {
  trajet.suivre(v, v.chute ? 0 : v.vitesse * dt); suivreTrace(dt); suivreSuites(); reclamerCircuit(dt);
  suivrePannes(dt, v.chute ? 0 : v.vitesse * dt); afficherVoyants();
  if (epreuve || pret) { v.entretien = ENTRETIEN_NEUF; return; }
  const c = garageStore.carnet(v.genre, v.fiche.id), m = v.chute ? 0 : v.vitesse * dt, avant = LISTE_ORGANES.filter((k) => c.use[k] >= 1).length;
  frotteGomme = v.chute ? 0 : frottement(v.u, v.v, v === moto ? [moto.chargeAv > 0 ? moto.roueAv * moto.fiche.rayonAvant : v.u, moto.chargeAr > 0 ? moto.roueAr * moto.fiche.rayonArriere : v.u] : voiture.roues.filter((r) => r.charge > 0).map((r) => r.w * voiture.fiche.rayonRoue));
  if (dt < 0.2) deraper(c, frotteGomme * dt, v.genre, foisUsure(), lireVu(v.x, v.z).mu < 0.75 ? 0.2 : 1, programme);
  if (m > 0 && m < 20) {
    // Une partie d'avant ce relevé part au moins des routes déjà découvertes.
    if (enCarriere()) garageStore.carriere.metres = (garageStore.carriere.metres ?? Math.round((decouverte?.km ?? 0) * 1000)) + m;
    if (!garageStore.illimite && regles().assurance && !sejour) suivreAssurance(dt, m);
    // Sans assurance dans les règles choisies, l'abonnement garde le même rythme.
    else if (!garageStore.illimite && (jourBoitier += dt) >= JOURNEE) { jourBoitier = 0; const t = preleverBoitier(); if (t) dire(t, 4); }
    rouler(c, m, v.genre, foisUsure(), { ...freinsUses(), regime: borne(v.tours / v.fiche.rupteur, 0, 1), glisse: borne((Math.abs(v.accelLat) - 3) / 7, 0, 1), secousses: lireVu(v.x, v.z).mu < 0.8 ? 0.7 : 0.05 }, fiabiliteDe(v.genre, v.fiche.id), programme);
    for (const o of garageStore.suivreAnnonces(dt)) dire(`Offre reçue pour ${(o.genre === "moto" ? motoParId(o.id) : voitureParId(o.id)).nom} : voir Mes véhicules`, 5);
    // Bouchons et feux rouges ne se choisissent pas : seul ce qui est dépensé en roulant compte.
    if (v === vuDepense.v && v.vitesse > 1) livraisons.consommer(v.depense - vuDepense.l, m);
    kmGardes += m / 1000;
    if (kmGardes > 0.5) { kmGardes = 0; garageStore.garderCarnets(); }
  }
  vuDepense.v = v; vuDepense.l = v.depense;
  const dus = LISTE_ORGANES.filter((k) => foisUsure() > 0 && c.use[k] >= 1), cle = `${v.fiche.id}:${dus.join()}`;
  if (dus.length > avant && cle !== alerteUsure) { alerteUsure = cle; dire(`Entretien à faire : ${dus.map((k) => nomOrgane(k).toLowerCase()).join(", ")}. Passez au garage`, 4); }
  v.entretien = foisUsure() ? effetsUsure(c, v.electrique) : ENTRETIEN_NEUF;
  if (v.entretien !== ENTRETIEN_NEUF && !v.electrique) v.entretien.puissance *= souffleMoteur(c);
}
function texteCompteur() {
  if (epreuve || pret) return "";
  const jour = enCarriere() ? ` · jour ${garageStore.carriere.jours + 1}` : "";
  const c = garageStore.carnet(v.genre, v.fiche.id), du = foisUsure() > 0 && LISTE_ORGANES.some((k) => c.use[k] >= 1);
  return ` · ${c.km < 1000 ? virgule(c.km) : Math.round(c.km).toLocaleString("fr-FR")} km${jour}${du ? " · entretien" : ""}`;
}
/** Cible éco d'une mission pas encore chargée : celle du véhicule en main sur ce trajet. */
function viserEco(m: MissionLivraison) {
  if (!m.eco || m.statut === "en_cours") return;
  const t = guide?.tracer(m.depart.x, m.depart.z, m.arrivee.x, m.arrivee.z);
  m.eco.cible = cibleEco(v, m.poidsKg, t ? reliefDe(t.points, t.longueur) : { longueur: m.distanceM * 1.3, montee: 0, descente: 0 });
}
function texteEco() {
  const m = epreuve ? undefined : livraisons.actives.find((q) => q.eco && q.statut === "en_cours"), c = m?.eco ? consoEco(m.eco) : null;
  return { eco: m?.eco ? `Éco ${c === null ? "–" : virgule(c)} / ${virgule(m.eco.cible)}` : "", ecoTenu: c === null || c <= m!.eco!.cible };
}
let prochainCiel = 0;
let modeHeure: ModeHeure = Object.hasOwn(MODES_HEURE, lus.heure) ? lus.heure : "cycle";
let heure: number = modeHeure === "cycle" && Number.isFinite(lus.horloge) ? borne(lus.horloge, 0, 23.99) : MODES_HEURE[modeHeure].heure;
monde.permettreNuit(modeHeure !== "jour"); monde.reglerHeure(heure);
/** Ce que les lieux voisins amènent de monde, à cette heure : terrasses à midi, plage l'après-midi. */
let animationIci = 0;
const partTrafic = () => { animationIci = animation(carteActive.lieux ?? [], v.x, v.z, heure); return Math.min(1, affluence(heure) + 0.25 * animationIci); };
/** Circulation renforcée le temps d'une urgence : part du nombre habituel parmi les usagers posés, `null` sans renfort. */
let renfort: number | null = null, urgenceVue = false;
/** L'urgence finie, les usagers en trop s'effacent hors de vue. */
function suivreRenfort() { if (secours.urgence === urgenceVue) return; urgenceVue = secours.urgence; if (urgenceVue && renfort === null && !epreuve && traficActif instanceof TraficReseau) reglerCirculation(circulation, false, true); else suivreAffluence(); }
function suivreAffluence() { if (!(traficActif instanceof TraficReseau)) return; traficActif.part = epreuve ? 1 : partTrafic() * (renfort !== null && !secours.urgence ? renfort : 1); traficActif.sortieVelos = heure > 7 && heure < 20.5 && !mouille; }
function reglerHeure(m: ModeHeure) {
  if (multi.actif && !multi.estHote) { dire("L'hôte de la partie choisit l'heure et la météo", 3); return; }
  // Passer en cycle continue depuis l'heure affichée.
  if (m !== "cycle") heure = MODES_HEURE[m].heure;
  modeHeure = m; suivreAffluence();
  monde.permettreNuit(m !== "jour"); monde.reglerHeure(heure); partagerAmbiance();
  garder();
}
const garder = () => {
  if (partieRemplacee) return;
  rangerControles();
  try {
    localStorage.setItem(CLE, JSON.stringify({
      ...lusTels, aides: { ...aides, adherence: verrouGomme.propre(aides) }, boites: memoireBoite, grip: VERSION_GRIP, ...(surBureau && styleAuto ? { style: repris.depart, stylePlafond: repris.depart } : { style: allege ? styleChoisi : style, stylePlafond: qualiteAuto.plafond }), styleAuto, styleAppareil: appareil, conduite, mode, onglet, circulationCircuit, circulationPiste, roulage: 2, conduiteCircuit,
      circulation: retour?.circulation ?? circulation, conso: retour?.conso ?? consoCle, vehicule: (retour ?? service)?.genre ?? v.genre, motoId: (retour ?? service)?.motoId ?? moto.fiche.id, voitureId: (retour ?? service)?.voitureId ?? voiture.fiche.id, volume: son.volume, musique: musique.volume, heure: modeHeure, horloge: heure, jour: jourCourant(), dureeCycle, densiteRadars, densitePolice, partPluie, cycleLent: true, teteMobile: camera.teteMobile, retroGlaces: retros.glaces, retroChoisi: retros.choix !== null, retroVirtuel: retros.virtuel, resolution, graphismes, choixRetro, carteTournante, vueVerrouillee: camera.verrouillee, assurance: garageStore.formuleInitiale, difficulte, perso: lirePerso(), radarsFixes: controlesCarriere.fixes, voituresRadar: controlesCarriere.mobiles, police: controlesCarriere.police, controlesBac: { ...controlesBac, boitier: boitierBac }, secoursReels, rappelsCode, averses, prochaineAverse: meteo.attente, usure: echelleUsure, maintienVoie: voieVoulue, karts: reglageKarts,
    }));
  } catch { /* stockage refusé ou plein : le jeu continue sans mémoriser */ }
};
/** Retire un modèle de la scène et libère ses géométries (les matériaux sont partagés ; ceux propres au véhicule du joueur sont rendus par `dispose` ou `liberer`). */
function retirerModele(racine: THREE.Object3D) {
  monde.scene.remove(racine);
  racine.traverse((o) => { if (o instanceof THREE.Mesh && !o.geometry.userData.partage) o.geometry.dispose(); });
}
/** Mobilier couché par un choc : remis debout quand le joueur est loin. */
let decorActif: { abattre?(o: Obstacle): THREE.Object3D | null; relever?(o: Obstacle): void; revetirGarages?(): void } | null = null;
const couches: { o: Obstacle; objet: THREE.Object3D | null }[] = [];
let pleinPhare = false;
function releverMobilier(partout = false) {
  if (multi.actif) return; // à plusieurs, ce qui est couché le reste pour tous
  for (let i = couches.length - 1; i >= 0; i--) {
    const { o, objet } = couches[i];
    if (o.forme === "boite") continue;
    const c = centreObstacle(o); if (!partout && Math.hypot(c.x - v.x, c.z - v.z) < 350) continue;
    o.tombe = false; if (objet) debris.ramasser(objet);
    decorActif?.relever?.(o); couches.splice(i, 1);
  }
}
let imagesEcho = 0;
/** Saut (dôme de giratoire, bosse) : vitesse de chute la plus forte en l'air, puis dégâts au contact selon elle. */
let chuteLibre = 0;
function surveillerSaut() {
  const vy = v === moto ? moto.vy : voiture.vy;
  const vol = v.y - v.fiche.cgHauteur - solVu(v.x, v.z);
  if (vol > 0.3) { chuteLibre = Math.min(chuteLibre, vy); return; }
  if (chuteLibre === 0 || (vy < chuteLibre * 0.5 && vol > -0.12)) return;
  const force = -chuteLibre; chuteLibre = 0;
  if (force < 3.2) return;
  camera.secouer(borne(force / 9, 0.2, 1)); son.choc(Math.min(9, force), "sol");
  const intensite = 2.6 + (force - 3.2) * 1.3, res = encaisserReception(degatsActifs(), v.gabarit.demiLongueur, force, intensite, v === moto);
  if (res.delta <= 0) return;
  if (v === moto) modeleMoto.appliquerDegats(degatsMoto.total);
  else modeleVoiture.deformer(0, -v.gabarit.demiLongueur, 0, 1, borne((force - 3) * 0.06, 0.04, 0.4));
  dire("Atterrissage brutal", 1.4);
}
/** Le véhicule et la circulation roulent dans les débris. Rend la violence du choc ressenti (m/s). */
let dernierRaclage = 0;
function roulerDebris(): number {
  for (const o of traficActif.usagers) if (Math.abs(o.x - v.x) < 90 && Math.abs(o.z - v.z) < 90 && (o.vit > 1 || o.libre > 0)) debris.heurter({ ...o }, solVu(o.x, o.z, o.y === undefined ? undefined : o.y + 0.5));
  const k = corpsDe(v), c = debris.heurter(k, v.y - v.fiche.cgHauteur);
  if (!c) return 0;
  const u0 = v.u, v0 = v.v, w0 = v.lacet; rendre(v, k);
  // Une aile froissée se sent à peine, une roue secoue, un moteur arrêté au milieu de la route casse.
  const ressenti = (c.vn * c.masse * 1.6) / (c.masse + v.masse * 0.25);
  v.subirChoc(v.u - u0, v.v - v0, v.lacet - w0, ressenti);
  if (c.vn > 2 && c.masse > 3) { camera.secouer(borne(ressenti / 6, 0.05, 0.9)); son.choc(borne(c.vn * Math.sqrt(c.masse) * 0.06, 0.9, 8), "poteau"); }
  if (ressenti > 2.6) {
    const s = Math.sin(v.cap), co = Math.cos(v.cap), dx = c.x - v.x, dz = c.z - v.z, xL = dx * co + dz * s, zL = -(dx * s - dz * co);
    const res = appliquerImpactDegats(degatsActifs(), xL, zL, ressenti, v === moto);
    if (res.delta > 0) { if (v === moto) modeleMoto.appliquerDegats(degatsMoto.total); else modeleVoiture.deformer(xL, zL, 0, zL < 0 ? 1 : -1, borne(ressenti * 0.05, 0.04, 0.5), "poteau"); }
    dire(`Vous avez percuté ${c.nom}`, 1.6);
  }
  if (v === moto && ressenti > v.aides.chocs) moto.tomber(`choc contre ${c.nom}`);
  return ressenti;
}
/** Le véhicule entre dans l'eau : elle le porte un peu, freine sa course, et il s'enfonce sans hâte. */
function baigner(dt: number) {
  const e = { x: v.v, y: v.vy, z: v.u }; dansEau(e, v.y, v === moto ? FLOTTEURS.moto : FLOTTEURS.voiture, dt); v.v = e.x; v.vy = e.y; v.u = e.z; v.lacet *= Math.exp(-1.5 * dt);
}
/** Gerbe, anneau d'écume et bruit de ce qui perce la surface. */
function eclabousser(x: number, z: number, vChute: number, largeur: number) {
  const { gouttes, haut } = gerbe(vChute, largeur), loin = Math.hypot(x - v.x, z - v.z); if (loin > 160) return;
  for (let i = 0; i < gouttes; i++) { const a = Math.random() * 6.283, r = largeur * (0.3 + Math.random() * 0.5), e = (0.4 + Math.random()) * haut * 0.35; effets.projeter(x + Math.cos(a) * r, 0.05, z + Math.sin(a) * r, [Math.cos(a) * e, haut * (0.4 + Math.random() * 0.6), Math.sin(a) * e], ECUME); }
  for (let i = 0; i < Math.min(28, gouttes); i++) { const a = (i / Math.min(28, gouttes)) * 6.283, e = 0.8 + largeur * 0.9; effets.souffler(x + Math.cos(a) * largeur * 0.5, 0.12, z + Math.sin(a) * largeur * 0.5, [Math.cos(a) * e, 0.1, Math.sin(a) * e], ECUME); }
  son.plouf(largeur > 0.7, Math.min(1, 0.35 + vChute * 0.09) * (1 - loin / 170));
}
debris.plouf = (x, z, vChute, rayon) => { if (vChute > 0.8) eclabousser(x, z, vChute, Math.max(0.25, rayon)); };
/** Froisse la moto et sème ce qui s'en arrache. `n` : poussée vers l'intérieur, repère de la moto. */
function jeterPiecesMoto(x: number, z: number, nx: number, nz: number, vit: number, vx: number, vz: number) {
  const f = borne(vit * 0.22, 0.8, 5), h = () => (Math.random() - 0.5) * f;
  // Au-delà de 160 km/h encaissés, la moto éclate : roues, fourche, réservoir, selle et carénages partent chacun de leur côté.
  if (vit >= ECLATEMENT_MOTO) {
    const morceaux = modeleMoto.pulveriser();
    if (morceaux.length) {
      const F = borne(vit * 0.2, 4, 9), e = () => (Math.random() - 0.5) * 2 * F;
      for (const p of morceaux) debris.projeterPiece(p.objet, vx * (0.3 + Math.random() * 0.4) + e() * 0.7, 1.8 + Math.random() * F * 0.6, vz * (0.3 + Math.random() * 0.4) + e() * 0.7, p.roue ?? Math.min(0.12, p.rayon * 0.4), p.roue ? "roue" : "plat", p.roue ? "roue" : "retro", { masse: p.masse, rayon: p.rayon });
      debris.pulveriser(moto.x, moto.y, moto.z, vx, vz, vit, moto.fiche.visuel.couleur, false, true);
      ralentiFin = performance.now() + 650;
      return;
    }
  }
  for (const p of modeleMoto.froisser(x, z, nx, nz, vit)) debris.projeterPiece(p.objet, vx * 0.6 + h(), 0.8 + Math.random() * f * 0.7, vz * 0.6 + h(), 0.05, "plat", "retro", p);
}
function faucherMobilier(o: Obstacle, vx: number, vz: number, vitesse: number) {
  if (o.forme === "boite" || !o.casse) return;
  const c = centreObstacle(o); multi.p?.annoncerCasse({ x: c.x, z: c.z, vx, vz, vitesse });
  const objet = decorActif?.abattre?.(o) ?? null;
  couches.push({ o, objet });
  // Un panneau à deux mâts tombe d'un bloc.
  for (const b of o.forme === "segment" ? [] : carteActive.autour(o.x, o.z)) {
    if (b === o || b.forme === "segment" || b.forme === "boite" || !b.mobilier || !o.mobilier || b.tombe) continue;
    if (b.mobilier.famille === o.mobilier.famille && b.mobilier.i === o.mobilier.i) { b.tombe = true; couches.push({ o: b, objet: null }); }
  }
  if (objet) debris.faucher(objet, o.casse.hauteur, o.casse.masse, vx, vz);
  const d = Math.hypot(c.x - v.x, c.z - v.z);
  if (d < 80) son.choc(Math.min(vitesse, 9) * (o.casse.masse > 8 ? 0.8 : 0.35) * (1 - d / 80), { matiere: matiereObstacle(o.nom, "poteau") });
}

function puissanceCh(couple: readonly (readonly [number, number])[]): number {
  let max = 0;
  for (const [rpm, nm] of couple) max = Math.max(max, (nm * rpm) / 7023.5);
  return Math.round(max);
}

// --- Circulation à l'image
let usagers: (UsagerVisible | null)[] = [];
const provisoires = new Provisoires(); monde.scene.add(provisoires.groupe);
ouvrirUsine(); // second fil : les carrosseries ne figent plus l'image
/** Motards de la circulation tombés : trois corps au plus, le plus ancien laisse sa place. */
const motards = [0, 1, 2].map(() => ({ corps: new Pantin(), modele: new ModelePantin(monde.scene) }));
let motardSuivant = 0;
/** Tôle plus tendre que celle du joueur : ses propres dégâts se voient au compteur, ceux des autres doivent se lire sur la carrosserie. */
const TENDRE = 1.25;
/** Abîme un usager touché en (px, pz) à `vn` m/s encaissés : tôle froissée, pièces arrachées, fumée, motard jeté. */
function blesserUsager(i: number, px: number, pz: number, nx: number, nz: number, vn: number, rel = vn, autre?: number) {
  const o = tousUsagers[i]; if (!o || vn < SEUIL_TOLE * 0.7) return;
  const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = px - o.x, dz = pz - o.z, q: Coup = { x: dx * c + dz * s, z: dz * c - dx * s, nx: nx * c + nz * s, nz: nz * c - nx * s, vn };
  o.choc = Math.max(o.choc ?? 0, vn); { const T = TYPES[o.type], deux = T?.deux, qui = !deux ? "voiture" : T.velo ? "velo" : "moto"; o.blessure = pire(o.blessure, blessure(deux ? rel : equivalentChoc(subie(rel, o.m, autre), q.nx, q.nz), qui)); }
  if (cloue(vn, q.z / o.dL)) o.immobile = true;
  // À plusieurs, la bosse va au journal commun : chacun la pose d'après lui, celui qui l'a provoquée aussi.
  if (toleCommune(i)) multi.abimerPilote(i, q); else bosseler(i, q, true);
}
const toleCommune = (i: number) => multi.actif && multi.avecPilotes && traficActif instanceof TraficCircuit && i < traficActif.usagers.length;
/** Bosses déjà posées sur chaque modèle de la circulation commune. */
const poses = new WeakMap<object, { l: readonly Coup[]; n: number }>();
/** Ramène la tôle d'un pilote au journal commun : une bosse par image, et tout à neuf s'il a changé de véhicule. */
function suivreTole(i: number) {
  const m = usagers[i]!, o = tousUsagers[i], l = multi.convoi.coups(i); let p = poses.get(m);
  if (p && p.l !== l && (l.length < p.n || p.l.slice(0, p.n).some((c, k) => c.x !== l[k].x || c.z !== l[k].z || c.vn !== l[k].vn))) p = undefined;
  if (!p) { if (m.endommage) m.reparer(); poses.set(m, (p = { l, n: 0 })); } p.l = l; if (p.n >= l.length) return;
  const c = l[p.n++]; if (cloue(c.vn, c.z / o.dL)) o.immobile = true; bosseler(i, c, multi.instant - (c.quand ?? -1e9) < 1500);
}
/** Pose une bosse sur un usager. `vif` : elle vient d'arriver, avec ses débris, ses fluides et son motard jeté. */
function bosseler(i: number, { x, z, nx: ax, nz: az, vn }: Coup, vif: boolean) {
  const o = tousUsagers[i], m = usagers[i]; if (!m) return; const s = Math.sin(o.cap), c = Math.cos(o.cap), px = o.x + x * c - z * s, pz = o.z + x * s + z * c;
  if (vn >= (m.moto ? ECLATEMENT_MOTO : 38)) m.pulveriser(x, z, ax, az, vn); else m.deformer(x, z, ax, az, enfoncementChoc(SEUIL_TOLE + 0.2 + vn * TENDRE));
  const pres = vif && Math.hypot(o.x - v.x, o.z - v.z) < 140, g = TYPES[o.type];
  if (pres) fuites.ouvrir(() => ({ x: o.x, z: o.z, cap: o.cap, vx: o.vx, vz: o.vz }), m.moto ? 0 : g.L * 0.33, fluidesPerdus(vn, Boolean(m.moto), Boolean(g.fiche && voitureParId(g.fiche).electrique), vn > 20, vn >= (m.moto ? ECLATEMENT_MOTO : 38)));
  const h = () => Math.random() - 0.5;
  for (const p of m.arracher(x, z, vn * ROBUSTESSE)) if (pres) debris.projeterPiece(p.objet, o.vx * 0.6 + h() * 4, 1.6 + Math.random() * Math.min(3, vn * 0.2), o.vz * 0.6 + h() * 4, 0.08, "plat", p.nom.replace(/[GD]$/, "").replace(/^pareChocs.*/, "bouclier").replace("porte", "coffre"));
  m.casserFeux(feuxTouches(x, z, vn, Boolean(m.moto), TYPES[o.type].L / 2));
  if (!m.moto && m.abimerVitres(x, z, vn) && vif && Math.hypot(o.x - v.x, o.z - v.z) < 60) {
    debris.projeterVerre(px, solVu(px, pz) + 0.4, pz, o.vx * 0.6, o.vz * 0.6, vn);
  }
  if (m.moto && vn > 2 && m.ejecter() && pres) jeterMotard({ x: o.x, z: o.z, y: o.y, cap: o.cap, vx: Math.sin(o.cap) * o.vit * 0.9 + o.vx * 0.1, vz: -Math.cos(o.cap) * o.vit * 0.9 + o.vz * 0.1 }, m.roulis, vn, m.veste, m instanceof ModeleVelo ? m.casque : undefined);
}
function jeterMotard(o: { x: number; z: number; y?: number; cap: number; vx: number; vz: number }, roulis: number, vn: number, veste: number, casqueVelo?: number) {
  const q = motards[motardSuivant++ % motards.length], y = solVu(o.x, o.z, o.y === undefined ? undefined : o.y + 0.5);
  q.corps.lancer({ x: o.x, y, z: o.z, cap: o.cap, roulis, tangage: 0, vx: o.vx, vy: Math.min(2.5, vn * 0.12), vz: o.vz, choc: vn }); q.modele.teinter(veste, casqueVelo);
}
function animerMotards(dt: number) {
  for (const q of motards) {
    if (!q.corps.actif) continue;
    const t = q.corps.centre();
    if (Math.hypot(t.x - v.x, t.z - v.z) > 250) q.corps.arreter();
    else if (dt > 0) {
      // Joueur et circulation le poussent au lieu de lui passer au travers.
      const s = Math.sin(v.cap), c = Math.cos(v.cap), pres = (x: number, z: number) => Math.abs(x - t.x) < 7 && Math.abs(z - t.z) < 7;
      const boites = tousUsagers.filter((o) => pres(o.x, o.z)).map((o) => ({ x: o.x, z: o.z, cap: o.cap, dl: o.dl, dL: o.dL, h: TYPES[o.type]?.h ?? 1.2, vx: o.libre ? o.vx : Math.sin(o.cap) * o.vit, vz: o.libre ? o.vz : -Math.cos(o.cap) * o.vit }));
      if (pres(v.x, v.z)) boites.push({ x: v.x, z: v.z, cap: v.cap, dl: v.gabarit.demiLargeur, dL: v.gabarit.demiLongueur, h: 1.2, vx: v.u * s + v.v * c, vz: v.v * s - v.u * c });
      if (boites.some((b) => Math.hypot(b.vx, b.vz) > 0.3)) q.corps.reveiller();
      if (!q.corps.repos) q.corps.avancer(dt, { sol: solVu, autour: carteActive.autour, boites, eau: enMer });
    }
    q.modele.suivre(q.corps);
  }
}
// --- Multijoueur (bêta) : bac à sable, sur circuit, circulation commune (`multi/`)
const CLE_NOM_MULTI = "b3d.multi.1", CLE_NOMS_VUS = "b3d.noms.1";
/** Sans nom choisi, un numéro évite deux « Joueur » dans la même partie. */
const NOM_TIRE = `Joueur ${10 + Math.floor(Math.random() * 90)}`;
const nomMulti = () => { try { const n = stockage?.getItem(CLE_NOM_MULTI); return n ? lireNom(n) : NOM_TIRE; } catch { return NOM_TIRE; } };
/** Cartes d'une partie à plusieurs : l'île, les circuits, la région. */
const cartesMulti = () => [...MONDES_PRETS, ...MONDES_REELS, { id: ID_REGION, nom: NOM_REGION }].map((m) => ({ id: m.id, nom: m.nom }));
const multi: JeuMulti = new JeuMulti({
  scene: monde.scene, retirer: (o) => retirerModele(o), dire: (t, s) => dire(t, s), vehicule: () => v,
  sol: (x, z, y) => solVu(x, z, y + 0.5),
  fiche: (genre, id) => (genre === "moto" ? MOTOS.find((m) => m.id === id) : [...VOITURES, ...KARTS].find((f) => f.id === id)) ?? null,
  gabarit: (genre, f) => { const q = genre === "moto" ? new Moto(f as typeof moto.fiche) : new Voiture(f as typeof voiture.fiche), g = q.gabarit; return { m: q.masse, I: g.inertie, dl: g.demiLargeur, dL: g.demiLongueur, coin: g.coin }; },
  lent: () => ({ pneus: garageStore.possede(v.genre, v.fiche.id) && !pret ? Math.max(0, 1 - garageStore.carnet(v.genre, v.fiche.id).use.pneus) : 1, energie: v.carburant / Math.max(0.1, v.capaciteReservoir), degats: Math.min(1, degatsActifs().total) }),
  version: __VERSION__,
  // À plusieurs, tout le monde joue avec la dernière version : le site se recharge seul, le jeu installé dit quoi faire.
  aJour: async (code) => {
    if (surBureau) { if ((await majBureau?.chercher())?.genre === "prete") return `La version ${majBureau!.etat.version} est prête : relancez le jeu depuis le menu pour jouer à plusieurs.`; const n = await versionPubliee(); return n && plusRecente(n, __VERSION__) ? `La version ${n} est sortie : mettez le jeu à jour pour jouer à plusieurs (vous avez la ${__VERSION__}).` : ""; }
    return (await nouvelleVersion()) && rechargerPour(code) ? "Nouvelle version du jeu : la page se recharge…" : "";
  },
  mettreAJour: (code) => (rechargerPour(code) ? "Nouvelle version du jeu : la page se recharge…" : surBureau ? "L'hôte a une version plus récente : mettez le jeu à jour pour le rejoindre." : "L'hôte a une version plus récente : rechargez la page dans une minute."),
  presentation: () => ({ nom: nomMulti(), genre: v.genre, vehicule: v.fiche.id, couleur: auKart() ? reglageKarts.livree : v === moto ? moto.fiche.visuel.couleur : voiture.fiche.visuel.couleur, mobile: matchMedia("(pointer: coarse)").matches }),
  entrer: (s) => {
    if (!avantMulti) avantMulti = { modeHeure, heure, pluie: voulue };
    if ((lieuCharge ?? carteActive.id) === s.monde && !chargement) { if (s.monde === ID_REGION) lieuCharge = ID_REGION; reglerCirculation(circulationCircuit); if (!surIle()) placerDepart(departTour ?? undefined); reparerVehicule(v, true); $("depannage").hidden = true; ambianceMulti(s, true); serrerDepart(); mettrePause(false); allerVersHote(); }
    else if (s.monde === ID_REGION || lireLieu(s.monde)) entrerLieu(s);
    else { const m = [...MONDES_PRETS, ...MONDES_REELS].find((q) => q.id === s.monde); if (m) activerMonde(m.graine, m.id, m.nom, { reprendrePos: !m.id.startsWith("reel-") }); else { multi.quitter(); dire("Ce circuit demande une version plus récente du jeu : rechargez la page", 6); } }
  },
  ambiance: (s) => ambianceMulti(s, false),
  sortir: () => {
    verrouGomme.suivre(aides, undefined); const a = avantMulti; avantMulti = null; if (!a) return; heure = a.heure; reglerHeure(a.modeHeure); pluie(a.pluie); if (carteActive.id === ID_REGION || surIle()) reglerCirculation(circulation); else if (carteActive.circuit) reglerCirculation(circulationCircuit);
  },
  bosse: (j, b) => abimerJoueur(j, b), casse: (c) => briserAussi(c),
  circulation: () => ((traficActif instanceof TraficCircuit || traficActif instanceof TraficReseau) && !chargement ? traficActif : null), ouverte: () => traficActif instanceof TraficReseau,
  convoiChange: () => { usagers.forEach((m) => m && retirerModele(m.racine)); usagers = []; provisoires.vider(); frolements.vider(); syncUsagers(); },
  rafraichir: () => { tableauMulti($("multi-hud"), multi, { nom: nomMulti }); if (multiOuvert && !$("depannage").hidden && vuMulti !== etatMulti()) ouvrirMulti(codeVu); },
});
/** Lieu réel de la partie à plusieurs : celui qui est chargé, et celui qu'on charge pour elle. */
let lieuCharge: string | null = null, lieuVoulu: string | null = null, /** Joueur à rejoindre dès que la carte autour de lui est lue. */ versJoueur = "";
/** L'hôte change de carte : la partie le suit. Annoncé avant le chargement, car un jeu qui charge se fige et le jeton d'hôte peut passer à un autre. Rend faux si cette carte ne se joue pas à plusieurs. */
let salleAvant: Salle | null = null;
function emmener(monde: string, lieu?: string): boolean {
  const s = multi.p?.salle; if (mode !== "bac" || epreuve || multi.phase !== "partie" || !multi.estHote || !s || !lireSalle({ ...s, monde })) return false;
  salleAvant = s; multi.p!.reglerSalle({ ...s, monde, lieu: lireLieu(monde) ? lieu : undefined }); multi.proteger(); return true;
}
/** Carte manquée ou chargement annulé : l'hôte ramène tout le monde où il est resté ; les autres quittent la partie. */
function renoncerMulti() {
  const a = salleAvant, s = multi.p?.salle; salleAvant = null; if (!multi.actif || !s || s.monde === (lieuCharge ?? carteActive.id)) return;
  if (a && multi.estHote && a.monde === (lieuCharge ?? carteActive.id)) multi.p!.reglerSalle({ ...s, monde: a.monde, lieu: a.lieu }); else multi.quitter();
}
/** Carte en place : l'hôte qui a emmené tout le monde reprend la main, une fois lus les messages arrivés pendant le chargement. */
function arriverMulti() {
  const s = multi.p?.salle, mien = salleAvant !== null; salleAvant = null; if (!mien || !s) return;
  setTimeout(() => { if (multi.phase === "partie" && multi.p?.salle?.monde === s.monde && !chargement) multi.p.reprendre(); }, 1500);
}
function entrerLieu(s: Salle) {
  const l = lireLieu(s.monde); lieuVoulu = s.monde; multi.proteger(true);
  void ouvrirExploration().then((e) => { if (lieuVoulu === s.monde && multi.p?.salle?.monde === s.monde) return l ? e.explorer(l.lat, l.lon, s.lieu || "Lieu réel") : e.explorerRegion(null, false); }).catch(() => { multi.quitter(); dire("Le lieu réel n'a pas pu s'ouvrir", 4); });
}
/** Lieu réel où l'on roule, proposé pour une partie à plusieurs. */
const lieuIci = () => { if (!enExploration || !exploration || carteActive.id === ID_REGION) return null; if (lieuCharge && multi.phase === "partie") return { id: lieuCharge, nom: carteActive.nom }; exploration.noter(); const p = exploration.registre.dernierePlace; return p ? { id: mondeLieu(p.lat, p.lon), nom: p.nom } : null; };
const verrouGomme = new VerrouGomme();
let avantMulti: { modeHeure: ModeHeure; heure: number; pluie: boolean } | null = null, multiOuvert = false, vuMulti = "", codeVu: string | undefined;
/** Ce qui oblige à redessiner la fenêtre : jamais pendant qu'on y écrit. */
const etatMulti = () => JSON.stringify([multi.phase, multi.panne, multi.estHote, multi.p?.salle?.monde, multi.p?.id, [...(multi.p?.joueurs.values() ?? [])].map((j) => [j.p?.nom, j.tours, multi.qualite(j).endsWith("ms")])]);
const pointsMulti = () => [...multi.p!.joueurs.values()].flatMap((j) => (j.distant?.etat ? [j.distant.corps as unknown as Usager] : []));
/** Circulation de la partie, et caractère des pilotes : un réglage inconnu (autre version) vaut « aucune ». */
const pilotesMulti = (s: Salle) => (Object.hasOwn(PILOTES, s.pilotes ?? "") ? s.pilotes! : "aucune"), conduiteMulti = (s: Salle) => (Object.hasOwn(CONDUITES_CIRCUIT, s.conduite ?? "") ? s.conduite! : conduiteCircuit);
const cadenceHeure = () => (modeHeure === "cycle" ? avancerHeure(0, 1, dureeCycle) : 0);
/** Heure et météo de l'hôte, au même instant chez tous. */
function partagerAmbiance() { const s = multi.p?.salle; if (s && multi.estHote) multi.p!.reglerSalle({ ...s, heure, t: multi.p!.horloge.maintenant(), cadence: cadenceHeure(), pluie: voulue }); }
function ambianceMulti(s: Salle, dabord: boolean) { if (dabord) pluie(s.pluie); else if (s.pluie !== voulue) { voulue = s.pluie; changementVoulu = true; }
  if (traficActif instanceof TraficCircuit || traficActif instanceof TraficReseau) { const e = traficActif instanceof TraficCircuit ? erreursCircuit(conduiteMulti(s)) : CONDUITES[conduiteMulti(s)][1]; if (traficActif.erreurs !== e) { if (traficActif instanceof TraficCircuit) traficActif.changerErreurs(e); else traficActif.erreurs = e; } if (pilotesMulti(s) === "aucune" ? traficActif.usagers.length : multi.estHote && !traficActif.usagers.length) reglerCirculation(""); }
}
try { multi.vue.noms = stockage?.getItem(CLE_NOMS_VUS) !== "non"; } catch { /* noms affichés */ }
/** Arrivée dans une partie à plusieurs : garé, frein serré, le temps que chacun soit prêt. Les stands sont souvent en pente. */
function serrerDepart() {
  stationnement.garer(v); setTimeout(() => { if (v.parking) dire("Frein serré : accélérez pour partir", 5); }, 1200);
}
const surIle = () => carteActive.id === GRANDE_CARTE;
/** L'île est grande : l'invité arrive près de l'hôte, dès que sa place est connue et tant qu'il n'a pas démarré. */
let versHote = 0, essaiHote = 0;
function allerVersHote() { versHote = surIle() && !multi.estHote ? performance.now() + 15000 : 0; }
/** Seul loin de l'hôte, sa circulation ne nous parvient pas : on calcule la sienne, qui s'efface en le retrouvant. */
let seulQuand = 0;
function suivreIle() {
  const t = performance.now(), p = multi.p; if (!p || multi.phase !== "partie" || chargement || multi.estHote || !surIle()) return;
  if (versHote) {
    const h = p.hote && p.joueurs.get(p.hote)?.distant?.etat ? p.hote : ""; if (t > versHote || !v.parking && v.vitesse > 2) versHote = 0;
    else if (h && t > essaiHote) { essaiHote = t + 400; if (retrouverJoueur(h, true)) versHote = 0; } return; // sa place n'est sûre qu'après quelques messages
  }
  if (t < seulQuand) return; seulQuand = t + 2000;
  if (multi.seul && traficActif instanceof TraficReseau && !traficActif.usagers.length && multi.avecPilotes) reglerCirculation(pilotesMulti(p.salle!), true);
}
/** Première place libre en remontant depuis le départ : on n'arrive jamais sur un autre. */
function placeLibre<D extends { x: number; z: number; cap: number }>(d: D): D {
  const l = [...multi.p!.joueurs.values()].flatMap((j) => (j.distant?.etat ? [j.distant.corps] : [])), rang = multi.p!.ids.sort().indexOf(multi.p!.id), s = Math.sin(d.cap), c = Math.cos(d.cap), g = v.gabarit;
  for (let k = 0; k < 12; k++) {
    const n = (k + rang) % 12, x = d.x - s * n * 8, z = d.z + c * n * 8; if (l.some((q) => Math.hypot(q.x - x, q.z - z) < 6.5) || carteActive.autour(x, z).some((o) => { const q = o.forme === "boite" ? o : centreObstacle(o); return Math.hypot(q.x - x, q.z - z) < g.demiLongueur + 0.6; })) continue;
    return { ...d, x, z };
  }
  return d;
}
/** Mobilier qu'un autre a renversé. */
function briserAussi(c: Casse) { for (const o of carteActive.autour(c.x, c.z)) { if (o.forme === "boite" || !o.casse || o.tombe) continue; const q = centreObstacle(o); if (Math.hypot(q.x - c.x, q.z - c.z) < 0.4) { o.tombe = true; faucherMobilier(o, c.vx, c.vz, c.vitesse); } } }
/** Tôle d'un autre joueur : froissée comme chez lui, pièces et fluides compris. */
function abimerJoueur(j: Joueur, b: Bosse) {
  const m = multi.vue.bosse(j, b), c = j.distant?.corps; if (!m || !c) return; const f = j.p && multiFiche(j), moto = Boolean(m.moto), h = () => Math.random() - 0.5, pres = j.distant!.etat !== null && Math.hypot(c.x - v.x, c.z - v.z) < 140;
  m.casserFeux(feuxTouches(b.x, b.z, b.vn, moto, c.dL)); const parties = m.arracher(b.x, b.z, b.vn * ROBUSTESSE); if (!m.moto) m.abimerVitres(b.x, b.z, b.vn); if (!pres) return;
  for (const p of parties) debris.projeterPiece(p.objet, c.vx * 0.6 + h() * 4, 1.6 + Math.random() * Math.min(3, b.vn * 0.2), c.vz * 0.6 + h() * 4, 0.08, "plat", p.nom.replace(/[GD]$/, "").replace(/^pareChocs.*/, "bouclier"));
  fuites.ouvrir(() => ({ x: c.x, z: c.z, cap: c.cap, vx: c.vx, vz: c.vz }), moto ? 0 : c.dL * 0.66, fluidesPerdus(b.vn, moto, Boolean(f && "electrique" in f && f.electrique), b.vn > 20, b.vn >= (moto ? ECLATEMENT_MOTO : 38)));
}
/** Moteur entendu pour les véhicules sans équivalent à conduire. */
const MOTEUR_SANS_FICHE: Record<string, string> = { bus: "citybus", porteur: "citybus" }, mecaniques = new Map<string, Mecanique>();
/** Mécanique d'un modèle croisé, calculée une fois. */
function mecaniqueVoisine(genre: "moto" | "voiture", id: string): Mecanique {
  const k = `${genre}:${id}`; let m = mecaniques.get(k);
  if (!m) { if (genre === "moto") { const f = motoParId(id); m = mecaniqueDe("moto", f, (r) => f.primaire * f.rapports[r - 1] * f.finale); } else { const f = [...VOITURES, ...KARTS].find((q) => q.id === id) ?? voitureParId(id); m = mecaniqueDe("voiture", f, (r) => f.rapports[r - 1] * f.finale); } mecaniques.set(k, m); }
  return m;
}
const multiFiche = (j: Joueur) => (j.p!.genre === "moto" ? MOTOS : VOITURES).find((f) => f.id === j.p!.vehicule);
/** Code reçu par un lien d'invitation, à ouvrir dès que le jeu est prêt. */
let invitation = codeInvite();
function ouvrirMulti(code?: string) {
  if (epreuve || courseKart) return dire("Terminez d'abord l'épreuve en cours", 2.4);
  // Invité dès sa première visite : le choix d'une partie passe derrière, et revient s'il renonce.
  $("campagne").hidden = true; const fermer = () => { multiOuvert = false; $("depannage").hidden = true; mettrePause(true); };
  if (multi.phase === "partie") { multiOuvert = false; $("depannage").hidden = true; mettrePause(false); session.ouvrir(true); return; }
  const lieu = lieuIci(); multiOuvert = true; codeVu = code; vuMulti = etatMulti(); $("menu").hidden = true;
  const boite = document.createElement("div"); boite.className = "multi-fenetre"; boite.append(...fenetreMulti(multi, {
    invite: code, circuits: [...(lieu ? [{ id: lieu.id, nom: `Lieu réel : ${lieu.nom}` }] : []), ...cartesMulti()], circuit: lieu?.id ?? carteActive.id, circulations: Object.keys(PILOTES).map((id) => ({ id, nom: CIRCULATIONS[id][0] })), circulation: "legere", vehicule: v.fiche.nom, nom: nomMulti, dire: (t, s) => dire(t, s),
    choisirVehicule: () => { enBac(); multiOuvert = false; $("depannage").hidden = true; choisirPour(() => ouvrirMulti(code)); },
    nommer: (n) => { try { stockage?.setItem(CLE_NOM_MULTI, lireNom(n)); } catch { /* stockage refusé : le nom ne sera pas retenu */ } },
    creer: (c, pilotes, memeGomme) => { enBac(); montrerSession = true; void multi.ouvrir(nouveauCode(), { monde: c, lieu: c === lieu?.id ? lieu.nom : undefined, heure, t: performance.now(), cadence: cadenceHeure(), pluie: voulue, pilotes, conduite: conduiteCircuit, gomme: memeGomme ? GOMME_COMMUNE : undefined }); }, rejoindre: (c) => { enBac(); void multi.ouvrir(c, null); },
    quitter: () => { multi.quitter(); ouvrirMulti(code); },
  }));
  vueDepannage("Multijoueur (Bêta)", "Roulez à plusieurs au même endroit, chocs compris", [boite], fermer);
}
/** Le multijoueur se joue en bac à sable ; la carrière garde sa propre sauvegarde. */
const enBac = () => { if (mode !== "bac") changerMode("bac"); };
/** Choix d'un véhicule depuis la piste ou la fenêtre de partie : on y revient, sans repasser par le menu. */
let apresChoix: (() => void) | null = null, montrerSession = false;
function choisirPour(suite: () => void) { apresChoix = suite; montrerShowroom(); }

// --- Menu de session : en haut de l'écran, le jeu continue
const session = new MenuSession(document.body, {
  vue: (): VueSession => {
    const q = multi.phase === "partie" ? multi.p : null, s = q?.salle, bac = mode === "bac" && !epreuve, regle = !epreuve && (q ? multi.estHote : true), r: VueSession["reglages"] = [];
    if (regle && bac) r.push({ cle: "circuit", nom: enExploration || surIle() ? "Changer de carte" : "Circuit ou carte", valeur: carteActive.id, choix: [...(enExploration && carteActive.id !== ID_REGION ? [{ id: carteActive.id, nom: carteActive.nom }] : []), ...cartesMulti()] });
    if (regle && (traficActif instanceof TraficCircuit || (s && traficActif instanceof TraficReseau))) r.push({ cle: "circulation", nom: "Circulation", valeur: s ? pilotesMulti(s) : circulationCircuit, choix: Object.keys(PILOTES).map((id) => ({ id, nom: CIRCULATIONS[id][0] })) });
    if (regle && bac) r.push({ cle: "heure", nom: "Heure", valeur: modeHeure, choix: (Object.keys(MODES_HEURE) as ModeHeure[]).map((id) => ({ id, nom: MODES_HEURE[id].nom })) }, { cle: "meteo", nom: "Météo", valeur: voulue ? "pluie" : "sec", choix: [{ id: "sec", nom: "Sec" }, { id: "pluie", nom: "Pluie" }] });
    if (s && regle) { const g = s.gomme, l = [...new Set([...Object.values(NIVEAUX).map((n) => n.aides.adherence), verrouGomme.propre(aides), ...(g ? [g * GRIP] : [])].map((x) => Math.round((x / GRIP) * 100)))].sort((a, b) => a - b); r.push({ cle: "gomme", nom: "Adhérence des pneus", valeur: g ? String(Math.round(g * 100)) : "libre", choix: [...l.map((n) => ({ id: String(n), nom: `${n} % pour tous` })), { id: "libre", nom: "Libre, chacun la sienne" }] }); }
    if (q) r.push({ cle: "noms", nom: "Noms des joueurs", valeur: multi.vue.noms ? "oui" : "non", choix: [{ id: "oui", nom: "Affichés" }, { id: "non", nom: "Masqués" }] });
    return { titre: carteActive.nom, circuit: Boolean(circuitIci()), vehicule: bac && !courseKart ? v.fiche.nom : null, stands: !epreuve && carteActive.departs.some((d) => d.id === "stands"), inviter: bac && !courseKart, reglages: r,
      partie: q ? { code: direCode(multi.code), hote: multi.estHote, joueurs: lignesJoueurs(multi, { nom: nomMulti }).map((j) => ({ id: j.id, nom: j.nom, hote: j.hote, liaison: j.liaison, dernier: tempsCourt(j.dernier), meilleur: tempsCourt(j.meilleur), present: Boolean(q.joueurs.get(j.id)?.distant?.etat) && !epreuve })) } : null };
  },
  agir: agirSession, regler: reglerSession, exclure: (id, tous) => multi.exclure(id, tous), retrouver: retrouverJoueur, bouge: () => $("session").classList.toggle("tactile", entrees.mobile.actif),
});
/** Se poser sur la route près d'un autre joueur, derrière lui si la place est libre, frein serré. Vaut pour toute carte. */
function retrouverJoueur(id: string, muet = false): boolean {
  const j = multi.p?.joueurs.get(id), q = j?.distant?.etat ? j.distant.corps : null; if (!j || !q || teleportationBloquee()) return false;
  // Lieu réel : il roule hors de la carte chargée ici. Elle s'ouvre autour de lui, dans le même repère, puis on se pose près de lui.
  if (enExploration && exploration && lieuCharge && !exploration.charge(q.x, q.z)) { if (versJoueur) return false; versJoueur = id; lieuVoulu = lieuCharge; session.ouvrir(false); multi.proteger(true); void exploration.allerEn(q.x, q.z, q.cap, j.p?.nom ?? "Un joueur"); return true; }
  const lieu = lieuPres(q, carteActive, carteActive.departs); if (lieu) { placerDepart(lieu); departTour = lieu; serrerDepart(); sauverPositionCourante(); return true; }
  const d = placePres(q, carteActive, [...multi.p!.joueurs.values()].flatMap((o) => (o.distant?.etat ? [o.distant.corps] : [])).concat(tousUsagers as never[]), v.gabarit.demiLongueur, multi.p!.ids.filter((k) => k !== id).sort().indexOf(multi.p!.id));
  if (!d) { if (!muet) dire("Pas de place libre près de ce joueur : réessayez dans un instant", 3); return false; }
  placerPoint(d.x, d.z, d.cap, 0, d.y); multi.proteger(true); serrerDepart(); sauverPositionCourante(); return true;
}
function agirSession(a: ActionSession) {
  if (a === "inviter") { void inviter(multi.code, { dire: (t, s) => dire(t, s) }); return; }
  session.ouvrir(false);
  if (a === "vehicule") { choisirPour(() => mettrePause(false)); }
  else if (a === "tour") recommencerTour();
  else if (a === "stands") { if (teleportationBloquee()) return; const d = carteActive.departs.find((q) => q.id === "stands")!; placerDepart(d); departTour = d; if (sejour) garerAuPaddock(); else { replacer(v); if (standsCircuit()) fairePlein(); } sauverPositionCourante(); dire(d.nom, 2); }
  else if (a === "menu") mettrePause(true);
  else if (a === "multi") ouvrirMulti();
  else if (a === "quitter") { multi.quitter(); dire("Vous avez quitté la partie", 2.5); }
}
function reglerSession(c: CleSession, x: string) {
  const s = multi.p?.salle;
  if (c === "circuit") {
    const m = x === ID_REGION ? { graine: 0, id: ID_REGION, nom: NOM_REGION } : [...MONDES_PRETS, ...MONDES_REELS].find((q) => q.id === x); if (!m || m.id === carteActive.id) return;
    if (s && !multi.estHote) return; if (x === ID_REGION) void ouvrirExploration().then((e) => e.explorerRegion(s ? null : undefined)); else { sauverPositionCourante(); activerMonde(m.graine, m.id, m.nom, { reprendrePos: m.id === GRANDE_CARTE }); }
  } else if (c === "circulation") choisirCirculation(x);
  else if (c === "gomme") { if (s && multi.estHote) multi.p!.reglerSalle({ ...s, gomme: x === "libre" ? undefined : Number(x) / 100 }); }
  else if (c === "noms") { multi.vue.noms = x === "oui"; try { stockage?.setItem(CLE_NOMS_VUS, x); } catch { /* stockage refusé : valable jusqu'au rechargement */ } }
  else if (c === "heure") reglerHeure(x as ModeHeure); else fixerPluie(x === "pluie");
}
/** Route sèche ou mouillée ; à plusieurs, l'hôte en décide pour tous. */
const fixerPluie = (p: boolean) => { if (multi.actif) { if (!multi.estHote) { dire("L'hôte de la partie choisit l'heure et la météo", 3); return; } voulue = changementVoulu = p; changementVoulu = true; mouillerRoute(p); partagerAmbiance(); return; } averses = averses && mode === "bac"; if (meteo.averse) meteo.arreter(); pluie(p); garder(); };
let tempsVu = 0;
/** Réglages communs : à plusieurs, seul l'hôte les change, et le changement vaut pour tous. */
const communRefuse = () => { if (!multi.actif || multi.estHote) return false; dire("L'hôte de la partie choisit la circulation", 3); return true; };
function choisirCirculation(c: string) {
  if (communRefuse()) return; const s = multi.p?.salle;
  if (s) multi.p!.reglerSalle({ ...s, pilotes: c, conduite: conduiteMulti(s) }); reglerCirculation(c); syncUsagers(); garder();
}
/** Caractère des conducteurs : celui de la partie à plusieurs, sinon le sien, sur circuit ou sur route. */
function choisirConduite(c: string, circuit: boolean) {
  if (communRefuse()) return; const s = multi.p?.salle;
  if (s) { multi.p!.reglerSalle({ ...s, conduite: c }); ambianceMulti(multi.p!.salle!, false); return; }
  if (circuit) conduiteCircuit = c; else conduite = c;
  if (traficActif instanceof TraficReseau || traficActif instanceof TraficCircuit) traficActif.changerErreurs(circuit ? erreursCircuit(c) : CONDUITES[c][1]); garder();
}
function reglerCirculation(c: string, seul = false, accidents = false) {
  if (traficActif instanceof TraficCircuit) { if (!multi.actif) circulationCircuit = c; } else if (!multi.actif) circulation = c;
  // À plusieurs sur route ouverte : le choix de l'hôte, calculé chez lui seul.
  if (multi.actif && traficActif instanceof TraficReseau) { const s = multi.p?.salle; c = s && (multi.estHote || seul) ? pilotesMulti(s) : "aucune"; }
  // Les accidentés gardés gardent aussi leur carrosserie froissée.
  const avant = accidents ? new Map(tousUsagers.map((o, i) => [o, usagers[i]])) : null; if (!avant) usagers.forEach((m) => m && retirerModele(m.racine));
  if (traficActif instanceof Trafic) {
    traficActif.regler(Math.round(CIRCULATIONS[c][1] * LONGUEUR / 3100), projeter(v.x, v.z)?.s ?? 0);
  } else if (traficActif instanceof TraficKarts) {
    reglerKarts(); return;
  } else if (traficActif instanceof TraficCircuit) {
    const s = multi.p?.salle; traficActif.erreurs = erreursCircuit(s ? conduiteMulti(s) : conduiteCircuit); traficActif.regler(epreuve ? 0 : s ? (multi.estHote ? PILOTES[pilotesMulti(s)] : 0) : PILOTES[c], v.x, v.z);
  } else {
    traficActif.pluie = mouille;
    traficActif.part = epreuve ? 1 : partTrafic(); // une épreuve garde la circulation prévue, quelle que soit l'heure
    // Le réglage donne une heure moyenne : un tiers de plus en pointe, presque personne au cœur de la nuit.
    const M = moyens, crans = Object.keys(CIRCULATIONS), tenu = circulationTenue(c, moyens.circulation, crans), n = CIRCULATIONS[tenu][1], urgent = secours.urgence && !epreuve;
    traficActif.cyclistes = epreuve ? 0 : M.cyclistes; traficActif.voituresRadar = voituresRadar && !epreuve ? densiteRadars : 0; suivreAffluence();
    const base = usagersVoulus(n, M.usagers), plus = urgent ? usagersUrgence(crans.map((k) => CIRCULATIONS[k][1]), crans.indexOf(tenu), M.usagers) : base;
    renfort = urgent ? base / Math.max(1, plus) : null;
    traficActif.regler(epreuve ? n : plus, v.x, v.z, accidents);
  }
  frolements.vider();
  if (pilotesPiste) { pilotesPiste.erreurs = erreursCircuit(conduiteCircuit); pilotesPiste.regler(epreuve || multi.actif ? 0 : PILOTES[circulationPiste], v.x, v.z); }
  provisoires.vider(); usagers = [];
  syncUsagers(); // modelés un par image dans montrerCirculation, sans figer l'écran
  if (avant) { usagers = tousUsagers.map((o) => { const m = avant.get(o) ?? null; avant.delete(o); return m; }); for (const m of avant.values()) if (m) retirerModele(m.racine); }
  garder();
}
function reglerPilotesPiste(c: string) {
  circulationPiste = c;
  if (!pilotesPiste) return;
  pilotesPiste.erreurs = erreursCircuit(conduiteCircuit);
  pilotesPiste.regler(epreuve || multi.actif ? 0 : PILOTES[c], v.x, v.z);
  frolements.vider();
  usagers.forEach((m) => m && retirerModele(m.racine)); usagers = []; provisoires.vider();
  syncUsagers();
  garder();
}
const devant = new ChampVu(), derriere = new ChampVu(); const miroir = { decor: 0, vehicules: 0, passants: 0 };
/** Ce que montrent la caméra et, jusqu'à la distance réglée pour cette famille, les rétroviseurs. */
const vuPar = (quoi: keyof typeof miroir) => ({ /** Rayon toujours posé autour du joueur, ombres lointaines non comptées. */ proche: 40, voit: (x: number, z: number, r: number, pres?: number) => devant.voit(x, z, r, pres) || (miroir[quoi] > 0 && Math.hypot(x - v.x, z - v.z) < miroir[quoi] + r && derriere.voit(x, z, r)) });
const champ = vuPar("decor"), champVehicules = vuPar("vehicules"), champPassants = vuPar("passants");
/** Avant d'habiller usagers et passants : ce que l'image peut montrer. Les ombres lointaines d'Ultra regardent aussi derrière. */
function reglerChamp() {
  const R = reglageRetro(style, choixRetro);
  const M = R && (retros.virtuel || (retros.glaces && camera.interieure)) ? R : null; miroir.decor = M?.portee ?? 0; miroir.vehicules = Math.min(miroir.decor, M?.vehicules ?? 0); miroir.passants = Math.min(miroir.decor, M?.passants ?? 0); if (M) { retroviseurs.cam.updateMatrixWorld(); derriere.regler(retroviseurs.cam, v.x, v.z); }
  devant.pres = Math.max(champ.proche, moyens.ombresLoin ? 260 : 0); camera.cam.updateMatrixWorld(); devant.regler(camera.cam, v.x, v.z);
}
/** Frottement en cours, cumulé puis reporté sur la peinture cinq fois par seconde. */
let rayureEnCours: { x: number; z: number; nx: number; nz: number; metres: number; quoi: Frotteur; court: boolean; usager?: Usager; ux: number; uz: number; unx: number; unz: number } | null = null, rayureQuand = 0, rayureVue = 0;
function noterRayure(vt: number, nom: string, forme: InfoImpact["forme"], c: Contact2D, u?: Usager) {
  const dt = Math.min(0.05, Math.max(0, temps - rayureVue)); rayureVue = temps; if (v !== voiture || voiture.fiche.kart) return;
  const loc = (x: number, z: number, cap: number) => { const s = Math.sin(cap), k = Math.cos(cap); return [x * k + z * s, z * k - x * s]; }, m = matiereObstacle(nom, forme, false, Boolean(u));
  const w = u ? Math.abs((v.u * Math.sin(v.cap) + v.v * Math.cos(v.cap) - u.vx) * c.nz - (-v.u * Math.cos(v.cap) + v.v * Math.sin(v.cap) - u.vz) * c.nx) : vt, quoi: Frotteur = m === "vegetation" ? "branches" : forme === "mur" && !/rail|glissière|barrière|clôture/.test(nom) ? "mur" : "lisse";
  if (rayureEnCours && (rayureEnCours.usager !== u || rayureEnCours.quoi !== quoi || forme === "poteau")) rayer();
  const [x, z] = loc(c.px - v.x, c.pz - v.z, v.cap), [nx, nz] = loc(c.nx, c.nz, v.cap), [ux, uz] = u ? loc(c.px - u.x, c.pz - u.z, u.cap) : [0, 0], [unx, unz] = u ? loc(-c.nx, -c.nz, u.cap) : [0, 0];
  rayureEnCours = { x, z, nx, nz, metres: (rayureEnCours?.metres ?? 0) + w * dt, quoi, court: forme === "poteau" || (!u && forme === undefined), usager: u, ux, uz, unx, unz };
}
function rayer() {
  const r = rayureEnCours; rayureEnCours = null; rayureQuand = temps; if (!r) return;
  modeleVoiture.rayer(r.x, r.z, r.nx, r.nz, r.metres, r.quoi, r.court); degatsVoiture.rayures = modeleVoiture.rayures.texte;
  const m = r.usager && usagers[tousUsagers.indexOf(r.usager)]; if (m && "rayer" in m) m.rayer(r.ux, r.uz, r.unx, r.unz, r.metres, "lisse");
}
/** Scènes d'accident du monde en cours (`secoursReels.ts`) ; null quand l'option est décochée, à plusieurs, et là où personne ne vient : piste d'essai, karts. */
let scenes: SecoursReels | null = null, scenesDe: TraficReseau | TraficCircuit | null = null;
const vueSecours = new VueSecours(monde.scene, (x, z, y) => solVu(x, z, y));
/** D'où part chaque service : hôpital pour les secours, aire de service pour la patrouille d'autoroute ; ailleurs, le garage le plus proche fait foi. */
function baseSecours(q: Service, x: number, z: number): number | undefined {
  const l = q === "ambulance" || q === "pompiers" ? carteActive.lieux.filter((o) => o.genre === "hopital") : q === "patrouille" ? (carteActive.aires ?? []).map((a) => carteActive.stations.find((s) => s.id === a.station)).filter((s) => s !== undefined) : [];
  return l.length ? Math.min(...l.map((o) => Math.hypot(o.x - x, o.z - z))) : undefined;
}
function suivreSecours(dt: number) {
  const t = secoursReels && !multi.actif && (traficActif instanceof TraficReseau || traficActif instanceof TraficCircuit) ? traficActif : null;
  if (scenesDe !== t) {
    scenes?.arreter(); if (scenesDe) { scenesDe.secours = false; if (scenesDe instanceof TraficReseau) { scenesDe.passagesSecours.length = 0; scenesDe.sirenes = scenesDe.lignesSecours = []; } } scenes = null; scenesDe = t;
    if (t) {
      const nettoyer = (x: number, z: number, r: number) => { fuites.retirer(x, z, r); debris.ramasserAutour(x, z, r); }, autour = (x: number, z: number) => [...carteActive.autour(x, z)], c = carteActive.circuit?.points; t.secours = true;
      if (t instanceof TraficReseau) scenes = new SecoursReels(lieuReseau(t, carteActive.garages ?? [], autour, () => v, nettoyer, { base: baseSecours, fuite: (x, z) => flaques.essence(x, z, 20), tenu: (q) => secours.urgence && (q === (secoursDe(v)?.role === "ambulance" ? "ambulance" : "pompiers")) }));
      else if (c) { const d = carteActive.departs.find((q) => q.id === "stands") ?? carteActive.departs[0]; scenes = new SecoursReels(lieuCircuit(t, c, projeterCircuit(c, d.x, d.z).s, autour, nettoyer, (carteActive.acces ?? []).map((q) => q.s))); }
    }
  }
  if (!scenes) return; scenes.plafond = son.tactile || style === "fluide" ? 3 : 4; if (t instanceof TraficReseau) { t.sirenes = scenes.prioritaires.map((c) => c.corps); t.lignesSecours = scenes.lignes; }
  scenes.pas(dt, [{ x: v.x, z: v.z, y: v.y, cap: v.cap, vx: Math.sin(v.cap) * v.vitesse, vz: -Math.cos(v.cap) * v.vitesse, dl: v.gabarit.demiLargeur, dL: v.gabarit.demiLongueur }]);
}
const corpsSecours = (): Usager[] => scenes?.corps ?? [];
function montrerCirculation() {
  // Usagers en sommeil : rien à poser ni à dessiner.
  const hSol = solVu, dtVu = Math.min(0.1, Math.max(0, temps - tempsVu)); tempsVu = temps;
  if (traficActif instanceof TraficKarts) { vueKarts?.suivre(traficActif, v.x, v.z); return; }
  animerMotards(dtVu); suivrePeages(tousUsagers, v, monde.nuit, dtVu);
  // Un modèle posé par image au plus ; en attendant que l'usine l'ait bâti, sa silhouette roule à sa place.
  let pose = battre() % 8 > 0 && !aise();
  tousUsagers.forEach((o, i) => {
    let m = usagers[i];
    if (!m && (TYPES[o.type].velo || prete(commandeUsager(o.type, o.teinte), Math.min(1e5, Math.hypot(o.x - v.x, o.z - v.z)))) && !pose) { m = usagers[i] = creerUsager(o.type, o.teinte); monde.scene.add(m.racine); pose = true; }
    // De loin en Fluide, la silhouette suffit ; la nuit ses phares manqueraient, et un véhicule accidenté garde ses bosses.
    const dv = Math.hypot(o.x - v.x, o.z - v.z), fin = moyens.usagerFin, simple = Boolean(m) && monde.nuit < 0.35 && !o.libre && !o.vol && !TYPES[o.type].velo && dv > (m!.racine.visible ? fin * 1.12 : fin);
    provisoires.montrer(i, m && !simple ? null : o, v.x, v.z, hSol); if (!m) return;
    if (simple) { m.racine.visible = false; return; }
    if ("approcher" in m) m.approcher(dv);
    if (toleCommune(i)) suivreTole(i); else if (o.libre === 0 && m.endommage && !o.cabosse) m.reparer(); if (dv > 350 && "oublierRayures" in m) m.oublierRayures();
    if (o.porte) { m.racine.visible = vueSecours.porter(o, m.racine); return; } // tirée puis posée sur la dépanneuse
    if (m.moto) m.pencher(o.cap, o.vit, o.libre > 0, dtVu, ballant(o));
    // Hors champ : ni pose ni feux à régler, tout est repris dès qu'il revient. La nuit, ses phares portent devant lui.
    const g = m.racine, s = Math.sin(o.cap), c = Math.cos(o.cap);
    g.visible = dv < 900 && (o.libre > 0 || Boolean(o.vol) || champVehicules.voit(o.x, o.z, monde.nuit > 0.02 ? 60 : 16)); if (!g.visible) return;
    const h = (a: number, l: number) => hSol(o.x + s * a + c * l, o.z - c * a + s * l, o.y === undefined ? undefined : o.y + 0.5);
    const av = h(-m.av, 0), ar = h(-m.ar, 0), e = m.ar - m.av;
    g.position.set(o.x, ar + ((av - ar) * m.ar) / e, o.z);
    g.rotation.set(Math.atan2(av - ar, e), -o.cap, Math.atan2(h(0, o.dl) - h(0, -o.dl), 2 * o.dl));
    if (o.vol) {
      if (o.vol.coup) { m.poserSurLaTole(o.vol.roulis, o.vol.coup); if (Math.hypot(o.x - v.x, o.z - v.z) < 90) debris.projeter(o.x, hSol(o.x, o.z) + 0.2, o.z, o.vx * 0.7, o.vz * 0.7, Math.min(10, o.vol.coup * 1.5), m.couleur, true, true); o.vol.coup = 0; }
      // Pivote autour du centre de la caisse, posée sur l'arête qui touche.
      const t = -o.vol.roulis, d = 0.72 * Math.sin(t);
      g.position.x += c * d; g.position.z += s * d; g.position.y += o.vol.y + 0.72 * (1 - Math.cos(t));
      g.rotation.z += t;
    }
    if (m.fume && dtVu > 0 && Math.random() < dtVu * 14 && Math.hypot(o.x - v.x, o.z - v.z) < 130) effets.souffler(o.x + s * o.dL * 0.7, g.position.y + 0.8, o.z - c * o.dL * 0.7, [(Math.random() - 0.5) * 0.7, 1.3 + Math.random(), (Math.random() - 0.5) * 0.7], FUMEE);
    m.freiner(o.freine); if ("vider" in m) m.vider(o.dehors !== undefined);
    m.clignoter(temps % 0.7 < 0.38 ? (o.libre > 0 || o.detresse ? 2 : o.clignotant) : 0);
    m.tourner(o.tour, o.libre > 0 ? 0 : o.braquage ?? 0);
  });
}

let choc = 0;
let pause = true, carteOuverte = false, temps = 0, reste = 0;
let dtTrafic = 0;
let attenteRepart = 0;
let tour: ChronoCircuit | null = null, rangTour = -1, cleTour = "", departTour: PointDepart | null = null;
let ralentiFin = 0;
let enRavitaillement = false, litresPlein = 0, kWhPlein = 0, coutPlein = 0, messagePanne = false;
/** Ce qui vient d'être pris à la station : « 21,4 L », « 38,0 kWh », ou les deux pour une rechargeable. */
const quantitePlein = () => { const n = (x: number) => x.toFixed(1).replace(".", ","); return v.electrique ? `${n(litresPlein)} kWh` : [litresPlein > 0.1 && `${n(litresPlein)} L`, kWhPlein > 0.05 && `${n(kWhPlein)} kWh`].filter(Boolean).join(", "); };
let teleporterDepuisCarte: ((cx: number, cy: number) => { x: number; z: number }) | null = null;

const virgule2 = (x: number) => x.toFixed(2).replace(".", ",");
const euros = (x: number) => `${x.toLocaleString("fr-FR")} €`;

/** Remet la carrosserie à neuf à l'écran et dans la physique, sans compte ni carnet. */
/** Dit après les voyants du choc, pour ne pas être couvert. */
let avisAirbags = 0;
const equipementAirbags = () => airbagsPour(voiture.fiche, voiture.electronique.annee);
/** Coussins qui partent : détonation, toile dehors, et plus rien jusqu'à leur remplacement au garage. */
function partirAirbags(bits: number) {
  if (!bits) return; degatsVoiture.airbags |= bits; modeleVoiture.airbags?.gonfler(bits); son.airbag(camera.interieure);
  avisAirbags = temps + 3.1;
}
function effacerDegats(w: Vehicule) {
  if (w === v) multi.p?.annoncerReparation();
  if (w === voiture) { reparerDegats(degatsVoiture); modeleVoiture.reparer(); }
  else { reparerDegats(degatsMoto); modeleMoto.reparer(); }
}
/** Le carnet garde les dégâts du véhicule conduit : page rechargée, il revient dans l'état où on l'a laissé. */
function noterDegats() {
  if (epreuve || pret || garageStore.illimite || !degatsRepris || !garageStore.possede(v.genre, v.fiche.id)) return;
  const c = garageStore.carnet(v.genre, v.fiche.id), d = garderDegats(degatsActifs());
  if (JSON.stringify(d) === JSON.stringify(c.abime)) return;
  if (d) { c.abime = d; if (sejour) c.piste = sejour.couverture; } else { delete c.abime; delete c.piste; }
  garageStore.garderCarnets();
}
let degatsRepris = false;
/** Rend ses dégâts au véhicule : ceux de `garde`, ou ceux de son carnet. */
function rendreDegats(w: Vehicule, garde: unknown = garageStore.illimite ? undefined : garageStore.carnet(w.genre, w.fiche.id).abime) {
  if (!garde) return;
  if (w === voiture) { reprendreDegats(degatsVoiture, garde); modeleVoiture.montrerDegats(degatsVoiture, voiture.fiche.largeur, voiture.fiche.longueur); }
  else {
    reprendreDegats(degatsMoto, garde); modeleMoto.appliquerDegats(degatsMoto.total);
    if (degatsMoto.avant > 0.05) modeleMoto.froisser(0, -moto.fiche.empattement / 2, 0, 1, degatsMoto.avant * 14);
    if (degatsMoto.arriere > 0.05) modeleMoto.froisser(0, moto.fiche.empattement / 2, 0, -1, degatsMoto.arriere * 14);
  }
}

/** En carrière, rien ne répare un véhicule à la place de l'atelier : ni changer de véhicule, ni se replacer, ni tomber à l'eau. */
const gardeSesDegats = (w: Vehicule) => !epreuve && !pret && !garageStore.illimite && garageStore.perte === null && garageStore.possede(w.genre, w.fiche.id);
/** Avant de monter un autre modèle : le carnet du véhicule quitté garde ses dégâts, l'écran repart d'une tôle neuve. */
function quitterVehicule(w: Vehicule): string {
  if (!gardeSesDegats(w)) return reparerVehicule(w);
  if (w === v) noterDegats();
  effacerDegats(w); return "";
}
/** Les dégâts du véhicule que l'on prend, relus au carnet. */
const retrouverDegats = (w: Vehicule) => { if (garageStore.illimite) garageStore.remettreEtat(w.genre, w.fiche.id); /* bac à sable : toujours pris en bon état, même quitté abîmé à la dernière visite */ if (degatsRepris && gardeSesDegats(w)) rendreDegats(w); };
/** Véhicule replacé ailleurs : réparé au bac à sable, laissé en l'état en carrière. */
const replacer = (w: Vehicule) => { if (!gardeSesDegats(w) || !depanneuse()) return reparerVehicule(w); blesse = false; return ""; };

/** Répare et facture selon les dégâts. Rend le texte de la facture, vide si le véhicule était intact. */
let dernierOrgane = -Infinity;
function reparerVehicule(w: Vehicule, offert = false, remise = 1, sansAssurance = false): string {
  blesse = false;
  const f = factureReparation(w === voiture ? degatsVoiture : degatsMoto, baremePour(w === voiture ? voiture.fiche : moto.fiche), sansAssurance ? "aucune" : garantie());
  const couverte = estAssure(formule()), gratuit = offert || epreuve !== null || pret || garageStore.illimite || garageStore.perte !== null;
  const paye = gratuit ? 0 : Math.min(garageStore.credits, aPrelever(f, sansAssurance ? Infinity : garageStore.credits, difficulte, remise));
  if (paye > 0) garageStore.depenser(paye);
  effacerDegats(w);
  if (degatsRepris && !epreuve && !pret && garageStore.possede(w.genre, w.fiche.id)) { const c = garageStore.carnet(w.genre, w.fiche.id); if (c.abime || c.fuite || c.piste) { delete c.abime; delete c.fuite; delete c.piste; garageStore.garderCarnets(); } }
  if (garageStore.illimite) garageStore.remettreEtat(w.genre, w.fiche.id); // bac à sable : pneus, mécanique et électronique comme neufs
  if (!epreuve && !pret && garageStore.possede(w.genre, w.fiche.id)) oublierChoc(garageStore.carnet(w.genre, w.fiche.id));
  if (!f.total || gratuit) return "";
  const detail = [...f.lignes].sort((a, b) => b.cout - a.cout).slice(0, 3).map((l) => `${l.nom} ${euros(l.cout)}`).join(", ");
  const tiers = f.tiers ?? 0, reste = f.total - paye - tiers, couvert = estCouvert() && !sansAssurance ? "assurance" : "offert", malus = couverte && !sansAssurance && declarer(garageStore.police, f, regles().resiliation); if (malus) garageStore.garderPolice();
  return `${f.epave ? "Remise à neuf" : "Réparation"} −${euros(paye)} (${detail}${f.lignes.length > 3 ? "…" : ""})${tiers > 0 ? `, assureur adverse ${euros(tiers)}` : ""}${reste > 0 ? `, ${couvert} ${euros(reste)}` : ""}${malus ? garageStore.police.refus ? " • Trop de malus : assurance résiliée" : ` • ${texteCoef(garageStore.police.coef)}` : ""}`;
}
/** Coefficients de prix du garage à cet instant (tarif réseau et promotions BD). */
const tarifsGarage = (g: Garage | null) => tarifsDe(enseigneDe(g), Date.now(), g?.id);
let logoAd = "";
/** Sigle BD en image, dessiné une seule fois. */
function imageAd() {
  if (!logoAd) { const c = document.createElement("canvas"); const x = c.getContext("2d")!; c.width = 220; c.height = 118; if (charte() === "bd") { c.width = 156; dessinerBadgeBd(x, 2, 0, 152); } else dessinerLogoAd(x, 2, 2, 216); logoAd = c.toDataURL(); }
  const i = new Image(); i.src = logoAd; i.alt = charte().toUpperCase(); return i;
}
/** Dernier choc assez violent pour envoyer le conducteur à l'hôpital. */
let blesse = false, joursSoins = 2, gSubi = 0;
/** Heure du dernier choc très violent : la blessure n'est retenue que si l'on ne repart pas aussitôt. */
let chocGrave = -Infinity;
/** Changer de véhicule ou de monde en laissant une épave : le remorquage reste dû. */
function rapatrier() {
  const d = devisDepannage()[0]; blesse = false; chocGrave = -Infinity; $("depannage").hidden = true;
  if (d) garageStore.depenser(d.cout);
}
// --- Carrière : objectifs libres et maisons (carriere.ts, logements.ts)
const enCarriere = () => mode === "carriere" && !epreuve && !pret && !garageStore.illimite;
function compterMission() { if (mode !== "carriere" || epreuve || garageStore.illimite) return; garageStore.carriere.missions++; garageStore.garderPermis(); }
const maMaison = (id: string) => garageStore.carriere.maisons.some((m) => m.id === id);
maisonsCarte.liste = () => mode !== "carriere" || garageStore.illimite ? [] : logementsDe(carteActive).map((l) => ({ x: l.x, z: l.z, cap: l.cap, mienne: chezMoi(l), nom: chezMoi(l) ? `Chez vous : ${l.nom}` : `${l.nom}, ${placesLogement(l.id)} places, ${euros(l.prix)}` }));
/** Chez soi : maison achetée, ou appartement tant qu'on le loue. */
const chezMoi = (l: Logement) => maMaison(l.id) || (l.sorte === "appart" && garageStore.carriere.bail !== undefined);
let porteAppart: { carte: Carte; objet: THREE.Object3D } | null = null;
/** La porte de l'immeuble n'existe qu'en carrière, sur la grande carte. */
function montrerPorte() {
  const l = enCarriere() ? appartDe(carteActive) : null; if (porteAppart && (!l || porteAppart.carte !== carteActive)) { retirerModele(porteAppart.objet); porteAppart = null; }
  if (l && !porteAppart) { const objet = modelerPorte(l, carteActive.hauteurSol(l.porte!.x, l.porte!.z)); monde.scene.add(objet); porteAppart = { carte: carteActive, objet }; }
}
/** Loyer et factures du mois : prélevés, ou réclamés par courrier s'il manque de l'argent. Dit un peu plus tard, pour ne pas couvrir le réveil. */
let motFactures = "", attenteFactures = 0;
function suivreFactures(n: number) {
  if (!enCarriere()) return;
  const c = garageStore.carriere, e = passerJours(c, n), l = facturesDuMois(c), total = totalFactures(l), nom = c.maisons.length ? "Factures du mois" : "Loyer et factures"; garageStore.garderPermis();
  if (!e) { suivreAbonnements(); return; } attenteFactures = 4;
  if (e === "rappel") { motFactures = `${nom} demain : ${euros(total)}`; suivreAbonnements(); return; }
  if (garageStore.depenser(total)) { motFactures = `${nom} : −${euros(total)}`; suivreAbonnements(); return; }
  garageStore.courrier.push({ ...soldeImpaye("Factures du mois impayées", total), detail: l.map((f) => f.nom).join(", "), lu: false }); garageStore.garderPermis(); motFactures = "Factures impayées : la relance est dans votre courrier"; suivreAbonnements();
}
/** Abonnements de recharge en cours ; aucun hors du mode carrière. */
const abosActifs = () => (enCarriere() ? enCours(garageStore.carriere.abos ?? [], garageStore.carriere.jours) : []);
const prixBorne = (b: Borne) => tarifAbonne(b, v, abosActifs(), heure).prix, aboDe = (b: Borne) => tarifAbonne(b, v, abosActifs(), heure).par;
/** Ce que l'abonnement vient d'épargner sur ces kWh. */
function noterGain(b: Borne, cout: number) { const { prix, par } = tarifAbonne(b, v, abosActifs(), heure); if (par) par.gain += cout * (tarif(b, v, heure) / prix - 1); }
function suivreAbonnements() {
  const c = garageStore.carriere, l = c.abos; if (!l?.length) return;
  const { preleve, coupes } = renouveler(l, c.jours, (n) => garageStore.depenser(n)); if (!l.length) delete c.abos; if (!preleve && !coupes.length) return;
  const t = coupes.length ? `${coupes[0]} : abonnement arrêté, compte insuffisant` : `Abonnements de recharge : −${euros(preleve)}`; motFactures = motFactures ? `${motFactures} • ${t}` : t; attenteFactures = 4; garageStore.garderPermis();
}
function ouvrirAbonnements(retour?: () => void) {
  const c = garageStore.carriere, jour = c.jours, l = c.abos ?? []; if (!retour) { fermerLieux(); basculerGrandeCarte(false); }
  const revenir = retour ?? (() => { $("depannage").hidden = true; });
  vueDepannage("Abonnements de recharge", `Prélevés tous les ${MOIS} jours, sans engagement. Sans carte, vous payez le prix affiché.`, FORMULES.map((f) => {
    const a = l.find((q) => q.id === f.id && q.fin > jour), j = a ? a.fin - jour : 0, apres = `${j} jour${j > 1 ? "s" : ""}`, r = f.reseaux.map((k) => RESEAUX[k].nom).join(", ");
    const lignes: [string, string?][] = [[f.detail], [f.prix ? `${r} : ${virgule2(f.prix)} € le kWh au lieu de ${virgule2(RESEAUX[f.reseaux[0]].prix)} €` : `${r} : −${Math.round((f.remise ?? 0) * 100)} %`]];
    if (a && !f.mensuel) lignes.push([`Économisé : ${euros(Math.round(a.gain))}`]); else if (a) lignes.push([a.suite ? `Renouvelé dans ${apres}` : `S'arrête dans ${apres}`], [`Économisé : ${euros(Math.round(a.gain))}`]); else if (inutile(f, v)) lignes.push(["Ce véhicule a déjà ce tarif"]);
    return carteDepannage(f.nom, lignes, a && !f.mensuel ? "Active" : a ? (a.suite ? "Arrêter" : "Reprendre") : f.mensuel ? euros(f.mensuel) : "Gratuit", balise("b", "⚡", "taxi"), () => {
      const m = c.abos ?? (c.abos = []);
      if (a && !f.mensuel) return;
      if (a?.suite) resilier(m, f.id); else if (!a && garageStore.credits < f.mensuel) { dire("Pas assez d'argent", 2); return; } else { const du = souscrire(m, f.id, jour); if (du) garageStore.depenser(du); }
      garageStore.garderPermis(); ouvrirAbonnements(revenir);
    }, false);
  }), revenir);
}
function direFactures(dt: number) { if (motFactures && (attenteFactures -= dt) <= 0) { dire(motFactures, 6); motFactures = ""; } }
/** Jour en cours et prochain prélèvement, dit chez soi. */
const texteMois = () => { const c = garageStore.carriere, j = joursAvantFactures(c), t = totalFactures(facturesDuMois(c)); return `Jour ${c.jours + 1} • ${euros(t)} à payer dans ${j} jour${j > 1 ? "s" : ""}`; };
function ouvrirFactures(l: Logement) {
  const c = garageStore.carriere, F = facturesDuMois(c);
  vueDepannage("Factures du mois", texteMois(), F.map((f) => { const b = carteDepannage(f.nom, [], euros(f.montant), pictoMaison("€"), () => {}) as HTMLButtonElement; b.disabled = true; b.className = "facture"; return b; }), () => ouvrirMaison(l));
}
/** Collections et meilleure préparation du parc. */
function bilanParc(): Pick<Bilan, "collections" | "pieces"> {
  const collections: Bilan["collections"] = { france: 0, italie: 0, japon: 0, allemagne: 0, anciennes: 0, annees90: 0, electriques: 0, motos: 0 }; let pieces = 0;
  for (const p of garageStore.parc) {
    const f = p.genre === "moto" ? motoParId(p.id) : voitureParId(p.id); pieces = Math.max(pieces, Object.values(garageStore.preparation(p.genre, p.id).pieces).filter((n) => n >= 3).length);
    for (const c of collectionsDe({ genre: p.genre, pays: paysDe(p.genre, f), annee: electroniqueDe(p.genre, p.id).annee, electrique: Boolean(f.electrique) })) collections[c]++;
  }
  return { collections, pieces };
}
const chasseBonus = new ChasseBonus(monde.scene);
function bilanCarriere(): Bilan {
  const m = garageStore.carriere.maisons;
  return { missions: garageStore.carriere.missions, medailles: medailles.total, routes: decouverte?.part ?? 0, km: decouverte?.km ?? 0, vehicules: garageStore.parc.length, cote: Math.max(0, ...garageStore.parc.map((p) => prixVehicule(p.genre === "moto" ? motoParId(p.id) : voitureParId(p.id)))), maisons: m.length, bastides: m.filter((x) => x.id.startsWith("bastide:")).length, chateaux: m.filter((x) => x.id.startsWith("chateau:")).length, bonus: garageStore.carriere.bonus.length, economie: garageStore.carriere.economie, ...bilanParc() };
}
function texteAvancement(o: Objectif, b: Bilan): string { const u = (x: number) => (o.unite === "€" ? euros(x) : o.unite ? `${x} ${o.unite}` : String(x)); return `${u(Math.min(o.cible, o.compte(b)))} sur ${u(o.cible)}`; }
let attenteCarriere = 2, maisonVue: Logement | null = null, hotelVu: LieuTaxi | null = null;
/** Un objectif atteint ne fait qu'un message et une prime : rien n'interrompt la conduite. */
function suivreCarriere(dt: number) {
  montrerPorte(); const libre = enCarriere() && !enService(), trouve = chasseBonus.suivre(libre ? carteActive : null, garageStore.carriere.bonus, v.x, v.z, dt);
  if (trouve) { const recu = gagner(PRIME_BONUS); garageStore.carriere.bonus.push(trouve.id); garageStore.garderPermis(); dire(`Bonus trouvé : ${garageStore.carriere.bonus.length} sur ${NOMBRE_BONUS}${plus(recu)}`, 3); }
  if (!libre || traque()) { maisonVue = null; return; }
  suivreMaison(); direFactures(dt); suivreCompte();
  if ((attenteCarriere -= dt) > 0) return; attenteCarriere = 2;
  const l = atteindre(garageStore.carriere, bilanCarriere());
  if (!l.length) {
    const id = surprise(garageStore.carriere, (q) => garageStore.possede("voiture", q)), f = id && VOITURES.find((q) => q.id === id); if (!f) return;
    garageStore.offrir("voiture", f.id); garageStore.garderPermis(); dire(`Tous les objectifs sont atteints. Un cadeau vous attend dans vos véhicules : ${f.nom}`, 10); return;
  }
  attenteCarriere = 5;
  const recu = gagner(l.reduce((t, o) => t + o.prime, 0)); garageStore.garderPermis(); dire(l.length === 1 && l[0].unite === "km" ? `${l[0].nom}${plus(recu)}` : `Objectif atteint : ${l.length > 1 ? l.length : l[0].nom}${plus(recu)}`, 4);
}
/** Début de carrière : le premier véhicule attend devant l'appartement. */
let rentrerChezSoi = false;
function garerChezSoi() {
  const l = appartDe(carteActive); if (!l || garageStore.carriere.bail === undefined) return;
  placerPoint(l.x, l.z, l.cap); maisonVue = l; sauverPositionCourante(); equipementFin = temps + 8; equipementQuand = 0; /* les voyants du véhicule attendent la fin de cette phrase */ dire(`Vous êtes chez vous : un vieux deux-pièces, ${euros(LOYER)} de loyer par mois`, 7);
}
function suivreMaison() {
  const l = logementProche(carteActive, v.x, v.z), h = l ? null : hotelProche(carteActive.lieux, v.x, v.z); if (!h) hotelVu = null;
  // L'hôtel ne s'impose pas à qui dépose un client ou un colis.
  if (h && h !== hotelVu && v.vitesse < 0.5 && !v.chute && $("depannage").hidden && !livraisons.actives.length) { hotelVu = h; ouvrirHotel(h); }
  if (!l) { maisonVue = null; return; }
  if (l === maisonVue || v.vitesse > 0.5 || v.chute || !$("depannage").hidden) return;
  maisonVue = l; ouvrirMaison(l);
}
/** Jours écoulés : les pompes à sec sont livrées, d'autres manquent. */
function changerJour(n: number) { if (n <= 0) return; reglerJour(jourCourant() + n); actualiserPannes(); suivreFactures(n); }
let jourFige = 0;
/** Le temps passe, au lit ou à l'atelier ; `h` : heure d'arrivée. */
function passerTemps(h: number, texte: string, nuit = false) {
  // Heure figée par le joueur : dormir relance le cycle, un travail d'atelier ne le change pas.
  if (nuit && modeHeure !== "cycle") reglerHeure("cycle");
  changerJour(h >= 24 ? Math.floor(h / 24) : h < heure ? 1 : 0);
  if (modeHeure === "cycle") { heure = ((h % 24) + 24) % 24; monde.reglerHeure(heure); suivreAffluence(); } livraisons.rafraichirOffres(); $("depannage").hidden = true; garder(); dire(texte, 3);
  const n = balise("div", "", "voile-nuit"); n.onanimationend = () => n.remove(); setTimeout(() => n.remove(), 2500); document.body.append(n);
}
const REVEIL = 6.5, jusquAuMatin = () => passerTemps(REVEIL, `Bonjour ! Il est ${texteHeure(REVEIL)}`, true);
const pictoMaison = (t: string) => { const b = balise("b", t); b.className = "taxi"; return b; };
function ouvrirHotel(h: LieuTaxi) {
  const prix = prixNuit(h, carteActive.lieux), manque = prix - garageStore.credits;
  vueDepannage(h.nom, `Il est ${texteHeure(heure)}`, [carteDepannage("Passer la nuit", [[`Réveil à ${texteHeure(REVEIL)}`]], manque > 0 ? `Il manque ${euros(manque)}` : euros(prix), pictoMaison("☾"), () => { if (manque > 0 || !garageStore.depenser(prix)) { $("depannage").hidden = true; return; } jusquAuMatin(); }, manque <= 0)], true);
}
const outilsIci = (l: Logement) => new Set([...garageStore.carriere.outils, ...(garageStore.carriere.maisons.find((m) => m.id === l.id)?.equipe ?? [])] as Outil[]);
const etatVehicule = () => ({ genre: v.genre, electrique: v.electrique, sansEmbrayage: sansEmbrayage(v.fiche) });
/** Entretien fait soi-même : les pièces seules, et le temps qu'il faut. */
function ouvrirAtelier(l: Logement) {
  const retour = () => ouvrirMaison(l), L = chantiers(dresserDevis(true), etatVehicule(), outilsIci(l));
  vueDepannage("Entretien fait soi-même", L.length ? "Vous payez les pièces, pas la main-d'œuvre" : "Rien à faire sur ce véhicule", L.map((c) => {
    const bloque = c.refus || c.manque.length > 0, cher = !bloque && c.prix > garageStore.credits;
    return carteDepannage(c.ligne.nom, c.refus ? [[c.ligne.etat], [c.refus]] : [[c.ligne.etat], ...(c.manque.length ? nomsOutils(c.manque).map((n) => [`Il faut : ${n}`] as [string]) : [[`${texteDuree(c.heures)} de travail`] as [string], [`Main-d'œuvre économisée : ${euros(c.ligne.main)}`, "gain"] as [string, string]])], c.refus ? "Garage" : bloque ? "Outils" : cher ? `Il manque ${euros(c.prix - garageStore.credits)}` : euros(c.prix), pictoMaison(bloque ? "✕" : "✓"), () => {
      if (c.refus) return; if (bloque) { if (l === PADDOCK) dire("Cet outil n'est pas dans votre matériel", 2.4); else ouvrirOutils(l); return; } if (cher) return;
      if (c.ligne.cle === "choc") { if (!garageStore.depenser(c.prix)) return; reparerVehicule(v, true); } else if (!garageStore.entretenir(v.genre, v.fiche.id, c.ligne.cle, c.prix).ok) return;
      garageStore.carriere.economie += c.ligne.main; garageStore.garderPermis(); garder(); travailler(l, c);
    }, !bloque && !cher);
  }), retour);
}
/** Travail en cours : une barre, les gestes, et un coup de main facultatif. Tout est déjà payé et fait : fermer la fenêtre ne perd rien. */
function travailler(l: Logement, c: Chantier) {
  const E = etapesDe(c.ligne.cle, etatVehicule()), duree = (c.heures * SECONDES_HEURE) / E.length, zone = balise("div", "", "chantier"), geste = balise("strong", ""), barre = document.createElement("progress"), cadran = balise("div", "", "chantier-cadran"), vert = balise("i", ""), fleche = balise("b", ""), agirB = document.createElement("button"), dit = balise("small", "Dans le vert, le geste est fini tout de suite");
  let k = -1, reste = 0, t = 0, avant = performance.now(), essaye = false; barre.max = 1; agirB.type = "button"; agirB.className = "principal"; agirB.textContent = "Coup de main";
  vert.style.left = `${ZONE_VERTE[0] * 100}%`; vert.style.width = `${(ZONE_VERTE[1] - ZONE_VERTE[0]) * 100}%`; cadran.append(vert, fleche); zone.append(geste, barre, cadran, agirB, dit);
  const suivante = () => { k++; reste = duree; essaye = false; agirB.disabled = false; if (k < E.length) geste.textContent = E[k]; };
  agirB.onclick = () => { if (essaye) return; essaye = true; agirB.disabled = true; const a = aiguille(t); if (a >= ZONE_VERTE[0] && a <= ZONE_VERTE[1]) { reste = 0; dit.textContent = "Bien joué"; } else dit.textContent = "Raté : le travail continue normalement"; };
  vueDepannage(c.ligne.nom, `${texteDuree(c.heures)} de travail`, [zone]); suivante(); agirB.focus();
  const pas = () => {
    if (!zone.isConnected || $("depannage").hidden) return; const n = performance.now(), dt = Math.min(0.1, (n - avant) / 1000); avant = n; t += dt; reste -= dt; fleche.style.left = `${aiguille(t) * 100}%`;
    if (reste <= 0) suivante();
    if (k >= E.length) { passerTemps(heure + c.heures, `${c.ligne.nom} : fait, ${euros(c.ligne.main)} économisés`); if (enCarriere()) ouvrirAtelier(l); return; }
    barre.value = (k + 1 - Math.max(0, reste) / duree) / E.length; requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
const texteDuree = (h: number) => { const m = Math.round(h * 60); return m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m / 60} h`; };
/** Magasin d'outillage : du plus utile au plus lourd, avec ce qu'il faut avoir avant. */
function ouvrirOutils(l: Logement) {
  const ici = outilsIci(l), reste = LISTE_OUTILS.filter((o) => !ici.has(o) && (l.sorte !== "appart" || o === "gonfleur"));
  vueDepannage("Matériel d'atelier", `Main-d'œuvre économisée jusqu'ici : ${euros(garageStore.carriere.economie)}`, reste.map((o) => {
    const O = OUTILS[o], avant = nomsOutils(avantAchat(o, ici)), place = peutSceller(l.id, o), manque = O.prix - garageStore.credits, non = !place || avant.length > 0 || manque > 0;
    return carteDepannage(O.nom, [[O.role], ...(!place ? [["Impossible dans cette maison"] as [string]] : avant.map((n) => [`D'abord : ${n}`] as [string])), ...(O.fixe && place ? [["Reste dans cette maison"] as [string]] : [])], euros(O.prix), pictoMaison(non ? "✕" : "+"), () => {
      if (non) { if (manque > 0) dire(`Il manque ${euros(manque)}`, 2); return; }
      if (!garageStore.acheterOutil(o, O.prix, O.fixe ? l.id : null)) return; ouvrirOutils(l); dire(`${O.nom} : acheté`, 2);
    }, !non);
  }), () => ouvrirMaison(l));
}
/** Tous les entretiens de ce véhicule, et ce qu'il manque pour chacun. */
function ouvrirBesoins(l: Logement) {
  const ici = outilsIci(l), etat = etatVehicule(), T: Travail[] = [...LISTE_ORGANES, "meche", "creve", ...elecsDe(v.genre, v.fiche.id)];
  vueDepannage("Ce que demande chaque entretien", v.fiche.nom, T.map((k) => {
    const b = besoinDe(k, etat), manque = typeof b === "string" ? [] : nomsOutils(b.groupes.filter((g) => !g.some((o) => ici.has(o))));
    return carteDepannage(k === "creve" ? "Pneu crevé" : k === "meche" ? "Réparation du pneu" : nomElement(k as Organe, etat.electrique, etat.sansEmbrayage), typeof b === "string" ? [[b]] : manque.length ? manque.map((n) => [`Il faut : ${n}`]) : [["Vous avez tout", "gain"]], "", pictoMaison(typeof b === "string" || manque.length ? "✕" : "✓"), () => { if (manque.length) ouvrirOutils(l); });
  }), () => ouvrirMaison(l));
}
/** Devant une maison : visite et achat, ou ce qu'on peut faire chez soi. */
function ouvrirMaison(l: Logement) {
  if (l === PADDOCK) { ouvrirPaddock(); return; }
  const fermer = () => { $("depannage").hidden = true; }, cle = () => { const b = balise("b", "⌂"); b.className = "taxi"; return b; };
  const appart = l.sorte === "appart";
  if (!chezMoi(l)) {
    const manque = l.prix - garageStore.credits, C = garageStore.carriere;
    vueDepannage("À vendre", l.nom, [...(appart && !C.maisons.length ? [carteDepannage("Louer cet appartement", [["Dormir chez vous"], [`Places de garage : ${PLACES_LOCATAIRE}`], [`Loyer et factures tous les ${MOIS} jours`]], `${euros(LOYER)} par mois`, cle(), () => { C.bail = 0; garageStore.garderPermis(); fermer(); dire("Bail signé. Bienvenue chez vous !", 4); })] : []), carteDepannage(manque > 0 ? "Pas encore" : appart ? "Acheter cet appartement" : "Acheter cette maison", [[appart ? "Dormir chez vous, sans loyer" : "Dormir, recharger, entretenir vos véhicules"], [`Places de garage : ${placesLogement(l.id)}`], [`Revente à ${Math.round(REVENTE_MAISON * 100)} % du prix payé`]], manque > 0 ? `Il manque ${euros(manque)}` : euros(l.prix), cle(), () => {
      if (manque > 0) { fermer(); return; }
      const r = garageStore.acheterMaison(l); if (!r.ok) { dire(r.raison!, 2); return; }
      attenteCarriere = 3; garder(); fermer(); dire(appart ? "Appartement acheté. Bienvenue chez vous !" : "Maison achetée. Bienvenue chez vous !", 4);
    }, manque <= 0)], true);
    return;
  }
  const cartes: HTMLElement[] = [], n = outilsIci(l).size;
  cartes.push(carteDepannage("Dormir jusqu'au matin", [[`Réveil à ${texteHeure(REVEIL)}`]], "Gratuit", pictoMaison("☾"), jusquAuMatin, true));
  if (heure > REVEIL && heure < 19) cartes.push(carteDepannage("Se reposer jusqu'au soir", [["Départ à 20 h"]], "Gratuit", pictoMaison("☾"), () => passerTemps(20, "Il est 20 h, bonne soirée", true)));
  cartes.push(carteDepannage("Factures du mois", [[`Prélevées tous les ${MOIS} jours`]], euros(totalFactures(facturesDuMois(garageStore.carriere))), pictoMaison("€"), () => ouvrirFactures(l)));
  if (garageStore.parc.some((p) => p.genre === "moto" ? motoParId(p.id).electrique : voitureParId(p.id).electrique || voitureParId(p.id).hybride?.prise) || abosActifs().length) cartes.push(carteDepannage("Abonnements de recharge", [[abosActifs().map((a) => formuleDe(a.id)!.nom).join(", ") || "Le kWh moins cher sur les bornes"]], "", balise("b", "⚡", "taxi"), () => ouvrirAbonnements(() => ouvrirMaison(l))));
  if (appart && !peutGonfler(outilsIci(l))) cartes.push(carteDepannage("Petit matériel", [["Un gonfleur, pour les pneus"]], "", pictoMaison("⚒"), () => ouvrirOutils(l)));
  if (!appart) cartes.push(carteDepannage("Entretien fait soi-même", [["Les pièces seules, sans main-d'œuvre"]], "", pictoMaison("⚒"), () => ouvrirAtelier(l)), carteDepannage("Matériel d'atelier", [[`${n} sur ${LISTE_OUTILS.length} achetés`]], "", pictoMaison("⚒"), () => ouvrirOutils(l)), carteDepannage("Ce que demande chaque entretien", [["Outils nécessaires, travail par travail"]], "", pictoMaison("?"), () => ouvrirBesoins(l)));
  if (!appart && (v.electrique || (v === voiture && voiture.fiche.hybride?.prise))) cartes.push(carteDepannage(v === voiture ? "Brancher la voiture" : "Brancher la moto", [["Batterie pleine"]], "Gratuit", balise("b", "⚡", "taxi"), () => { if (v.electrique) v.remplir(v.capaciteReservoir); else voiture.brancher(1000); fermer(); garder(); dire("Batterie pleine", 2); }));
  if (pneusMous()) { const o = outilsIci(l), ok = peutGonfler(o); cartes.push(carteDepannage("Regonfler les pneus", [[`Il manque ${virgule(garageStore.carnet(v.genre, v.fiche.id).degonfle ?? 0)} bar`], ...(ok ? [] : [[`Il faut : ${OUTILS.gonfleur.nom}, ${euros(OUTILS.gonfleur.prix)}`] as [string]])], ok ? "Gratuit" : "Outil à acheter", pictoMaison("◎"), () => { if (!ok) { ouvrirOutils(l); return; } regonfler(); fermer(); garder(); })); }
  if (!maMaison(l.id)) {
    const manque = l.prix - garageStore.credits;
    cartes.push(carteDepannage("Acheter cet appartement", [["Plus de loyer à payer"], [`Places de garage : ${placesLogement(l.id)}`], ["Une maison vous en libère aussi"]], manque > 0 ? `Il manque ${euros(manque)}` : euros(l.prix), cle(), () => { if (manque > 0) return; const r = garageStore.acheterMaison(l); if (!r.ok) return; attenteCarriere = 3; garder(); fermer(); dire("Appartement acheté : plus de loyer", 4); }));
    vueDepannage("Chez vous", texteMois(), cartes, true); return;
  }
  const vendre = appart ? "Vendre l'appartement" : "Vendre la maison", trop = garageStore.enTrop(l.id);
  cartes.push(carteDepannage(vendre, [[trop ? `Vendez d'abord ${trop} véhicule${trop > 1 ? "s" : ""} : plus assez de places` : "À confirmer à l'étape suivante"]], "", cle(), () => trop ? dire(`Vendez d'abord ${trop} véhicule${trop > 1 ? "s" : ""} : plus assez de places`, 3) : vueDepannage(vendre, l.nom, [carteDepannage("Confirmer la vente", [["Elle retourne aux annonces"]], `+${euros(Math.round((garageStore.carriere.maisons.find((m) => m.id === l.id)?.paye ?? 0) * REVENTE_MAISON))}`, cle(), () => { const s = garageStore.vendreMaison(l.id, REVENTE_MAISON); fermer(); garder(); dire(`Maison vendue, +${euros(s)}`, 3); })], () => ouvrirMaison(l))));
  vueDepannage("Chez vous", `${texteMois()} • Garage : ${garageStore.parc.length}/${garageStore.places}`, cartes, true);
}

// --- Compte à zéro : vendre un bien, travailler, ou la fin de la partie (faillite.ts)
const alerteCompte = new Alerte(); let venteAttendue = false;
const comptes = () => situation({ credits: garageStore.credits, courrier: garageStore.courrier, vehicules: garageStore.parc.length, maisons: garageStore.carriere.maisons.length });
/** Rien ne s'ouvre en roulant : la fenêtre attend l'arrêt. */
function suivreCompte() {
  if (garageStore.perte || !garageStore.parc.length) return; const s = comptes(), a = alerteCompte.suivre(s); if (s !== "vendre") venteAttendue = false;
  if (a === "vendre") { venteAttendue = true; if (v.vitesse > 0.5) dire("À court d'argent : arrêtez-vous pour vendre un bien", 6); }
  else if (a === "missions") dire("À court d'argent : livraisons et taxi vous remettront à flot", 7);
  if (venteAttendue && v.vitesse < 0.3 && !v.chute && !pause && !panneauOuvert() && !carteOuverte && !police.patrouille.retient) { venteAttendue = false; vendreBien(); }
}
/** Prix de reprise réels. Le véhicule conduit n'est pas proposé, donc le dernier ne l'est jamais ; `apres` : où revenir ensuite. */
function vendreBien(apres?: () => void) {
  const G = garageStore, fermer = () => { $("depannage").hidden = true; }, du = exigible(G.courrier), cle = () => pictoMaison("⌂");
  const conclure = (t: string) => { attenteCarriere = 3; garder(); fermer(); dire(t, 4); if (apres) apres(); else if (G.courrier.some(recue)) ouvrirCourrier(); };
  const confirmer = (nom: string, prix: number, marque: HTMLElement, note: string, oui: () => void) => vueDepannage("Confirmer la vente", nom, [carteDepannage("Vendre", [[note]], `+${euros(prix)}`, marque, oui, true)], () => vendreBien(apres));
  const maisons = G.carriere.maisons.map((m) => {
    const l = logementsDe(carteActive).find((x) => x.id === m.id), nom = l?.nom ?? "Maison", trop = G.enTrop(m.id), prix = Math.round(m.paye * REVENTE_MAISON), reste = G.carriere.maisons.length > 1 ? "Vous gardez vos autres logements" : "Retour à l'appartement en location";
    return carteDepannage(nom, [[trop ? `Vendez d'abord ${trop} véhicule${trop > 1 ? "s" : ""} : plus assez de places` : reste]], `+${euros(prix)}`, cle(), () => { if (trop) dire(`Vendez d'abord ${trop} véhicule${trop > 1 ? "s" : ""} : plus assez de places`, 3); else confirmer(nom, prix, cle(), reste, () => { const s = G.vendreMaison(m.id, REVENTE_MAISON); if (s) conclure(`${nom} : vendu, +${euros(s)}`); }); });
  });
  const autres = G.perte ? [] : G.parc.filter((p) => !(p.genre === v.genre && p.id === v.fiche.id)).flatMap((p) => { const r = revendre(p.genre, p.id); return r ? [{ ...p, r, nom: (p.genre === "moto" ? motoParId(p.id) : voitureParId(p.id)).nom }] : []; });
  const photo = (g: string, id: string) => { const i = new Image(); i.src = cheminMiniature(g, id); i.alt = ""; return i; };
  const vehicules = autres.map((p) => carteDepannage(p.nom, [["Reprise immédiate par un garage"]], `+${euros(p.r.reprise)}`, photo(p.genre, p.id), () => confirmer(p.nom, p.r.reprise, photo(p.genre, p.id), "Le véhicule part avec ses pièces", () => { p.r.vendre(p.r.reprise); conclure(`${p.nom} vendu ${euros(p.r.reprise)}`); })));
  vueDepannage("À court d'argent", !G.parc.length ? "De quoi racheter un véhicule" : `Il vous reste ${euros(G.credits)}${du ? `, et ${euros(du)} de courrier échu à payer` : ""}. Vendez un bien, ou continuez avec les missions.`, [...vehicules, ...maisons], apres ?? true);
}
/** Ni argent, ni logement, ni véhicule. */
function finDePartie() {
  const c = garageStore.carriere;
  vueDepannage("Game over", "Plus d'argent, plus de logement, plus de véhicule : la carrière s'arrête ici.", [carteDepannage("Nouvelle partie", [[`Missions réussies : ${c.missions}`], [`Objectifs atteints : ${c.faits.length}`]], "", pictoMaison("↻"), () => { $("depannage").hidden = true; ouvrirCampagne(); }, true)]);
}

// --- Courrier : contraventions à payer, majoration, saisie (courrier.ts)
const lieuActuel = () => carteActive.zoneEn?.(v.x, v.z) ?? "Route";
function poster(titre: string, detail: string, amende: number, points: number, delit: boolean) { if (garageStore.illimite) return; // bac à sable : sans suite
  garageStore.courrier.push(nouvelleLettre(titre, detail, amende, points, delit)); garageStore.garderPermis(); }
let courrierVu = -1, courrierGarde = 0;
function suivreCourrier(dt: number) {
  const L = garageStore.illimite ? [] : garageStore.courrier, n = mode === "carriere" && !epreuve && !pret ? L.filter(recue).length : 0;
  if (n !== courrierVu) { courrierVu = n; const b = document.getElementById("btn-courrier"); if (b) b.hidden = n === 0; }
  if (!L.length || mode !== "carriere" || epreuve || pret || v.vitesse < 1) return;
  for (const { quoi, lettre } of vieillirCourrier(L, dt)) {
    if (quoi === "avis") dire(`Courrier : ${lettre.titre}, ${euros(aPayer(lettre))} à régler`, 5);
    else if (quoi === "majoree") { retirerPoints(lettre); dire(`Amende majorée : ${euros(aPayer(lettre))}. Voir le courrier`, 6); }
    else if (quoi === "relance") dire("Dernier avis avant saisie d'un véhicule : réglez vos amendes", 7);
    else { saisir(); break; }
  }
  if ((courrierGarde += dt) > 60) { courrierGarde = 0; garageStore.garderPermis(); }
}
function retirerPoints(l: Lettre) { if (!l.retire) { l.retire = true; retirer(garageStore.permis, l.points, l.delit); } garageStore.garderPermis(); }
const retirerLettre = (l: Lettre) => { const i = garageStore.courrier.indexOf(l); if (i >= 0) garageStore.courrier.splice(i, 1); garageStore.garderPermis(); };
/** Solde les lettres échues avec cette somme, la plus ancienne d'abord. Rend ce qui n'a pas servi. */
function solder(somme: number): number {
  for (const l of [...garageStore.courrier].sort((a, b) => b.age - a.age)) {
    const du = aPayer(l); if (l.age < SAISIE || somme <= 0) continue; retirerPoints(l);
    if (somme >= du) { somme -= du; retirerLettre(l); } else { Object.assign(l, soldeImpaye(l.titre, Math.max(1, Math.round((du - somme) / 1.1))), { age: l.age }); somme = 0; }
  }
  garageStore.garderPermis(); return somme;
}
/** Impayé jusqu'au bout : l'argent disponible, puis un véhicule vendu aux enchères. Le dernier reste ; les gains sont alors retenus en partie. */
function saisir() {
  const echues = () => garageStore.courrier.filter((l) => l.age >= SAISIE).reduce((s, l) => s + aPayer(l), 0), pris = Math.min(garageStore.credits, echues()); if (pris > 0) { garageStore.depenser(pris); solder(pris); }
  const du = echues(); if (!du) { dire(`Amendes prélevées d'office : −${euros(pris)}`, 6); return; }
  // Celui qu'on conduit n'est jamais pris sous le pied du joueur.
  const autres = garageStore.parc.filter((p) => !(p.genre === v.genre && p.id === v.fiche.id)).map((p) => ({ ...p, valeur: revendre(p.genre, p.id)?.reprise ?? 0 })), q = choisirSaisie(autres, du);
  if (!q || !garageStore.vendreVehicule(q.genre, q.id, 0)) return;
  const prix = Math.round(q.valeur * ENCHERES), rendu = solder(prix), nom = (q.genre === "moto" ? motoParId(q.id) : voitureParId(q.id)).nom; if (rendu > 0) garageStore.ajouterCredits(rendu);
  // Le reste, s'il y en a, ne coûte pas un autre véhicule dans la foulée.
  for (const l of garageStore.courrier) if (l.age >= SAISIE) l.age = RELANCE + 1; garageStore.garderPermis(); garder();
  dire(`Véhicule saisi : ${nom}, vendu ${euros(prix)} aux enchères${rendu > 0 ? `, ${euros(rendu)} rendus` : ""}`, 8);
}
/** Gain de mission : la moitié est retenue tant qu'une dette échue reste due. */
function retenirGain(g: number) { const du = garageStore.illimite ? 0 : garageStore.courrier.filter((l) => l.age >= SAISIE).reduce((s, l) => s + aPayer(l), 0), r = Math.min(du, Math.round(g * RETENUE), garageStore.credits); if (r > 0) { garageStore.depenser(r); solder(r); dire(`Retenue pour amendes impayées : −${euros(r)}`, 4); } }
function ouvrirCourrier() {
  if (!$("depannage").hidden || garageStore.illimite || epreuve || pret) return;
  const L = garageStore.courrier.filter(recue).sort((a, b) => b.age - a.age), fermer = () => { $("depannage").hidden = true; }; if (!L.length) { dire("Aucun courrier", 2); return; }
  for (const l of L) l.lu = true; garageStore.garderPermis(); const du = dette(L);
  vueDepannage("Courrier", `${L.length > 1 ? `${L.length} courriers à régler, ${euros(du)} en tout. ` : ""}Payée tôt, une amende est réduite ; oubliée, elle est majorée, puis un véhicule est saisi.`, L.map((l) => { const prix = aPayer(l), assez = garageStore.credits >= prix, m = delai(l);
    return carteDepannage(l.titre, [[l.detail], ...(l.points && !l.retire ? [[`Retrait de ${l.points} point${l.points > 1 ? "s" : ""} au paiement`] as [string]] : []),
      [!assez ? "Pas assez d'argent" : l.age >= SAISIE ? "Échéance dépassée" : l.age >= ECHEANCE ? `Saisie dans ${m} min de conduite` : l.age < REDUIT && prix < l.montant ? `Tarif réduit encore ${m} min de conduite` : `Majoration dans ${m} min de conduite`]], euros(prix), balise("b", "AVIS", "police"), () => {
      if (!garageStore.depenser(prix)) { dire("Pas assez d'argent", 2); return; } const points = l.retire ? 0 : l.points; retirerPoints(l); retirerLettre(l); fermer(); dire(points ? `Amende payée : ${texteSanction(prix, points)}` : l.solde ? `Payé : −${euros(prix)}` : `Amende payée : −${euros(prix)}`, 4); if (garageStore.courrier.some(recue)) ouvrirCourrier();
    }); }), fermer);
}
/** Boîtier d'alerte, proposé une fois au premier contrôle croisé et une fois à la première contravention. */
function boutonBoitier(texte: string): HTMLButtonElement {
  const b = document.createElement("button"); b.type = "button"; b.textContent = texte;
  b.onclick = (e) => { e.stopPropagation(); const q = garageStore.permis; if (q.abonne) return; if (!garageStore.depenser(prixBoitier(q))) { dire("Pas assez d'argent", 2); return; } q.boitier = q.abonne = true; garageStore.garderPermis(); b.disabled = true; b.textContent = "Boîtier d'alerte activé"; if (b.closest("#message")) dire("Boîtier d'alerte activé", 3); };
  return b;
}
const tarifBoitier = () => (garageStore.permis.boitier ? `${euros(BOITIER.abonnement)} par journée` : `${euros(BOITIER.prix)}, puis ${euros(BOITIER.abonnement)} par journée`);
const offreBoitier = (occasion: "proposeVue" | "proposePv") => { if (garageStore.illimite || !proposerBoitier(garageStore.permis, occasion, garageStore.credits)) return false; garageStore.garderPermis(); return true; };
/** Ligne ajoutée sous un procès-verbal. */
const ligneBoitier = (): HTMLElement[] => { if (!offreBoitier("proposePv")) return []; const b = boutonBoitier(`S'abonner au boîtier d'alerte : ${tarifBoitier()}`); b.className = "dep-simple"; return [b]; };
function flasherEcran() { const f = $("flash"); f.classList.remove("vu"); void f.offsetWidth; f.classList.add("vu"); }
// --- Radars fixes, police et permis à points (permis.ts, police.ts, viePolice.ts)
const police = new ViePolice(monde.scene, {
  flasher: (k, limite) => {
    const s = sanctionner(k, limite, garageStore.permis.recidive > 0); if (!s) return;
    flasherEcran(); poster("Excès de vitesse", `${lieuActuel()} : ${Math.round(k)} km/h mesurés, ${limite + s.exces} retenus pour ${limite}`, s.amende, s.points, s.delit);
    dire(`Flashé : ${limite + s.exces} km/h retenus sur ${Math.round(k)} mesurés, pour ${limite} : ${garageStore.illimite ? "sans suite en bac à sable" : "l'avis arrivera par courrier"}`, 5);
    if (!garageStore.illimite && offreBoitier("proposePv")) { finMessage += 7000; $("message").append(boutonBoitier(`S'abonner au boîtier d'alerte : ${tarifBoitier()}`)); }
  },
  jeter: (o, roulis, vn) => { if (Math.hypot(o.x - v.x, o.z - v.z) < 140) jeterMotard(o, roulis, vn, parcPolice().moto.visuel.piloteCouleur!); },
  tir: (t) => tirerPneus(t), evenement: (e) => evenementPolice(e), prevenir: (t) => { dire(t, 4); son.signaler(); },
  limite: (p) => { const r = carteActive.routes.find((q) => q.id === p.route); return r ? limiteRelevee(r, p.s, mouille, p.sens) ?? Infinity : p.limite; },
  sol: solVu, lire: lireVu, usagers: () => tousUsagers, liberer: (o) => libererUsager(o), faucher: (o, vx, vz, u) => faucherMobilier(o, vx, vz, u),
  voie: () => { lireLesVoies(); return lireVoie; },
  choc: (i, corps) => {
    if (i.usager) blesserUsager(tousUsagers.indexOf(i.usager), i.px, i.pz, -i.nx, -i.nz, i.vn * partChoc(i.usager.m, corps.m), i.vn, corps.m);
    const d = Math.hypot(i.px - v.x, i.pz - v.z); if (d > 120) return; const y = solVu(i.px, i.pz, corps.y) + 0.45;
    if (i.vn > 3) for (let n = 0; n < Math.min(18, i.vn); n++) effets.souffler(i.px, y, i.pz, [(Math.random() - 0.5) * 8, 1.6 + Math.random() * 4, (Math.random() - 0.5) * 8], ETINCELLE);
    if (i.vn > 4.5) debris.projeter(i.px, y, i.pz, corps.vx * 0.5, corps.vz * 0.5, i.vn, police.patrouille.fiche?.visuel.couleur ?? 0xf3f5f7, true); if (d < 80) son.choc(i.vn * (1 - d / 80), { matiere: "voiture", verre: i.vn > 13 });
  },
});
police.regler(densiteRadars, densitePolice);
const controlesActifs = () => radarsFixes || voituresRadar || policeActive;
const permisEnJeu = () => (mode === "carriere" || !multi.actif) && controlesActifs() && !epreuve && !sejour && !enExploration && (secours.transport || (!pret && !enService())); // urgence et bus : ni radars ni police ; transport en ambulance : comme tout le monde
const texteSanction = (paye: number, points: number) => `−${euros(paye)}${points ? `, −${points} point${points > 1 ? "s" : ""} (reste ${garageStore.permis.points} sur ${garageStore.permis.max})` : ", aucun point retiré"}`;
/** Prélève l'amende, dans la limite de l'argent disponible, et retire les points. Rend le montant payé. */
function infliger(amende: number, points: number, delit: boolean): number {
  if (garageStore.illimite) return 0;
  const paye = Math.min(garageStore.credits, amende); garageStore.depenser(paye); if (amende - paye >= 1 && !garageStore.illimite) garageStore.courrier.push(soldeImpaye("Amende impayée", Math.round(amende - paye))); retirer(garageStore.permis, points, delit); garageStore.garderPermis(); return paye;
}
/** Excès de vitesse relevé par la patrouille, fuite comprise. En France, un même contrôle ne coûte jamais plus de huit points. */
function bilanPolice() {
  const { mesure, limite, refus, danger, fautes } = police.patrouille, vues = fautes.map((f) => FAUTES[f]), recidive = garageStore.permis.recidive > 0, s = sanctionner(mesure, limite, recidive);
  if (!pret && regles().assurance && !estAssure(garageStore.police.formule)) vues.push({ nom: "Défaut d'assurance", points: 0, amende: recidive ? SANS_ASSURANCE.recidive : SANS_ASSURANCE.amende });
  return { mesure, limite, refus, danger, delit: Boolean(s?.delit), recidive, vues, exces: s?.exces ?? 0, amende: vues.reduce((a, f) => a + f.amende, 0) + (s?.amende ?? 0) + (refus ? danger ? REFUS.aggrave : REFUS.amende : 0), points: Math.min(8, vues.reduce((a, f) => a + f.points, 0) + (s?.points ?? 0) + (refus ? REFUS.points : 0)), grave: refus || Boolean(s?.delit) };
}
/** Réparation de la voiture de police abîmée pendant une fuite, 0 pour des éraflures. */
const FACTURE_MINI = 500;
/** Le texte au nom de ceux qui s'occupent du joueur : la gendarmerie sur autoroute, la police ailleurs. */
const parForce = (texte: string) => auNom(texte, police.patrouille.service, police.patrouille.fiche ? deuxRoues(police.patrouille.fiche) : false);
const enseignePolice = () => police.patrouille.service === "police" ? balise("b", "POLICE", "police") : balise("b", "GENDARMERIE", "police gendarmerie");
function coutPolice() {
  const { chasse: c, refus } = police.patrouille; if (!refus) return 0; const cher = (d: typeof degatsVoiture, f: FichePolice) => factureReparation(d, baremePour(f)).total * DIFFICULTES[difficulte].casse;
  const n = Math.round(((c ? cher(c.degats, c.fiche) : 0) + police.touchees.reduce((s, a) => s + cher(a.degats, police.ficheTouchees), 0)) / 10) * 10; return n >= FACTURE_MINI ? n : 0;
}
function facturerPolice() { const n = coutPolice(); police.touchees = []; if (n && !garageStore.illimite) { garageStore.courrier.push(degatsPolice(n, police.patrouille.service)); garageStore.garderPermis(); } return n; }
/** Véhicule détruit pendant la poursuite : plus rien à confisquer, tout arrive par courrier. */
function sanctionnerParCourrier() {
  if (garageStore.illimite) { police.touchees = []; police.patrouille.annuler(); return; }
  const b = bilanPolice(), du = facturerPolice(); if (b.amende || b.points) poster(b.refus ? "Refus d'obtempérer" : parForce("Contrôle de police"), lieuActuel(), b.amende, b.points, b.grave); police.patrouille.annuler();
  if (!b.amende && !b.points) return;
  const titre = parForce("Contrôle de police"), degatsA = parForce("Dégâts du véhicule de police"), enseigne = enseignePolice(); // relevé maintenant : la fenêtre s'ouvre plus tard
  procesVerbal = () => vueDepannage(titre, `${b.exces ? `Mesuré à ${Math.round(b.mesure)} km/h, retenu ${b.limite + b.exces} pour une limite de ${b.limite}.` : ""}${b.refus ? " Vous avez aussi refusé d'obtempérer." : ""}${b.danger ? " Votre fuite a causé un accident grave." : ""}`.trim(), [carteDepannage("Prendre le procès-verbal", [...lignesPolice(b), ...(du ? [[`${degatsA} : ${euros(du)}, facture par courrier`] as [string]] : []), ["À régler par courrier"]], euros(b.amende), enseigne, () => { $("depannage").hidden = true; }, true), ...ligneBoitier()]);
}
/** Départ ailleurs (épreuve, service, autre monde ou autre mode) en pleine poursuite : l'avis arrive par courrier. */
function solderPolice() { if (!police.patrouille.engagee) return; if (garageStore.illimite) { police.patrouille.annuler(); return; } sanctionnerParCourrier(); if (procesVerbal) dire(parForce("La police a relevé votre plaque : l'avis arrivera par courrier"), 5); procesVerbal = null; }
/** Suite d'un véhicule détruit : les agents d'abord, s'ils avaient quelque chose à dire. */
function ouvrirEpave(): boolean { if (garageStore.perte && procesVerbal) { const montrer = procesVerbal; procesVerbal = null; attentePv = 0; montrer(); return true; } return epave.ouvrir(); }
/** Fenêtre des agents, montrée une fois avant la suite de l'accident. */
let procesVerbal: (() => void) | null = null, attentePv = 0;
const lignesPolice = (b: ReturnType<typeof bilanPolice>): [string, string?][] => [
  ...b.vues.map((f) => [f.nom, euros(f.amende)] as [string, string]),
  ...(b.refus ? [[b.danger ? "Refus d'obtempérer avec mise en danger" : "Refus d'obtempérer", euros(b.danger ? REFUS.aggrave : REFUS.amende)] as [string, string]] : []),
  [b.points ? `Retrait de ${b.points} point${b.points > 1 ? "s" : ""} sur ${garageStore.permis.points}` : "Aucun point retiré"],
];
/** Dégâts du joueur à l'ordre d'arrêt : ce qui s'y ajoute pendant la fuite reste à sa charge. */
let degatsAvantFuite = Infinity;
function suivreFuite() {
  if (garageStore.illimite || !police.patrouille.enFuite || degatsActifs().total < degatsAvantFuite + 0.01 || !garageStore.possede(v.genre, v.fiche.id)) return;
  const c = garageStore.carnet(v.genre, v.fiche.id); if (!c.fuite) { c.fuite = true; garageStore.garderCarnets(); }
}
/** Les agents d'un barrage visent les pneus, jamais autre chose. À moto, la roue arrière se dégonfle sans éclater. */
function tirerPneus(t: { x: number; y: number; z: number; touche: boolean }) {
  const d = Math.hypot(t.x - v.x, t.z - v.z); son.tir(1 - d / 160); effets.souffler(t.x, t.y, t.z, [(v.x - t.x) / d * 6, 0.4, (v.z - t.z) / d * 6], ETINCELLE);
  const c = garageStore.carnet(v.genre, v.fiche.id), deux = v === moto; if (garageStore.illimite || !t.touche || c.creve || !garageStore.possede(v.genre, v.fiche.id)) return;
  const droite = (t.x - v.x) * Math.cos(v.cap) + (t.z - v.z) * Math.sin(v.cap) > 0; c.creve = { roue: deux ? 1 : (Math.random() < 0.5 ? 0 : 2) + (droite ? 1 : 0), air: 1, vite: !deux, metres: 0, jante: 0, aile: 0 };
  annoncerPneu(deux ? "creve" : "eclate", c);
}
const limiteDite = (b: { mesure: number; limite: number }) => `${Math.round(b.mesure)} km/h pour ${b.limite}`;
function evenementPolice(e: EvenementPolice) {
  if (e === "ordre") { degatsAvantFuite = degatsActifs().total; dire(parForce(regles().assurance ? "Police : arrêtez-vous sur le côté. En cas de fuite, aucune assurance ne paiera les dégâts" : "Police : rangez-vous sur le côté et arrêtez-vous"), 7); return; }
  if (e === "bouge") { dire("Contrôle en cours : restez à l'arrêt", 5); return; }
  if (e === "refus") { dire("Refus d'obtempérer : arrêtez-vous immédiatement", 6); return; }
  const b = bilanPolice();
  // Bac à sable : on joue au chat et à la souris, puis chacun repart. Ni amende, ni point, ni véhicule saisi.
  if (garageStore.illimite) {
    police.touchees = []; const vu = b.exces ? `${limiteDite(b)}` : b.vues.length ? b.vues.map((f) => f.nom).join(", ") : "";
    if (e === "perdu") dire("Vous avez semé la police", 5); else if (e === "panne") dire(parForce("La voiture de police est hors d'usage"), 5);
    else { if (e !== "releve") police.patrouille.conclure(); dire(`${parForce("Contrôle de police")}${vu ? ` : ${vu}` : ""} • sans suite en bac à sable`, 6); } return;
  }
  // Semée ou hors d'usage : le joueur s'en sort, sans renfort ni barrage. Sa plaque est connue, l'amende arrive majorée.
  if ((e === "perdu" || e === "panne") && b.refus) {
    const du = facturerPolice(), amende = Math.round(b.amende * MAJOREE); poster("Refus d'obtempérer, amende majorée", lieuActuel(), amende, b.points, b.grave);
    dire(parForce(`${e === "perdu" ? "Vous avez semé la police, mais elle a votre plaque" : "La voiture de police est hors d'usage, mais votre plaque est relevée"} : amende majorée de ${euros(amende)} par courrier${du ? ` • Dégâts de la police : ${euros(du)}, facture par courrier` : ""}`), 8); return;
  }
  if (e === "perdu" || e === "panne" || e === "releve") { if (!b.amende && !b.points) return; const paye = infliger(b.amende, b.points, b.grave), du = facturerPolice(); dire(parForce(`${e === "releve" ? "La police a relevé votre plaque" : e === "perdu" ? "Vous avez semé la police, mais votre plaque est relevée" : "La voiture de police ne roule plus, mais votre plaque est relevée"} : ${texteSanction(paye, b.points)}${du ? ` • Dégâts de la police : ${euros(du)}, facture par courrier` : ""}`), 8); return; }
  // Le dernier véhicule n'est jamais confisqué : il part en fourrière, sinon la partie serait bloquée.
  const saisi = !pret && confisque(b) && garageStore.parc.length > 1, soins = blesse && regles().hopital ? coutHopital(0, garageStore.credits, joursSoins) : 0, degatsP = coutPolice(), frais = b.grave && !saisi && !pret ? fraisFourriere() : 0, nom = v.fiche.nom, passe = b.exces ? `Mesuré à ${Math.round(b.mesure)} km/h, retenu ${b.limite + b.exces} pour une limite de ${b.limite}.` : b.vues.length ? "" : "Vous n'avez pas obéi à l'ordre d'arrêt.";
  vueDepannage(parForce("Contrôle de police"), `${passe}${b.refus && (b.exces || b.vues.length) ? " Vous avez aussi refusé d'obtempérer." : ""}${b.recidive && b.grave ? " Vous êtes en récidive." : ""}${b.danger ? " Votre fuite a causé un accident grave." : ""}${soins ? " Les secours vous emmènent à l'hôpital." : ""}`, [
    carteDepannage(saisi ? "Remettre les clés" : frais ? "Payer l'amende et la fourrière" : "Payer l'amende et repartir", [
      ...lignesPolice(b),
      ...(saisi ? [[`Véhicule confisqué : ${nom}`] as [string]] : frais ? [[`Véhicule immobilisé, à reprendre au garage : ${euros(frais)}`] as [string]] : []),
      ...(degatsP ? [[parForce(`Dégâts du véhicule de police : ${euros(degatsP)}, facture par courrier`)] as [string]] : []), ...(soins ? [[`Hôpital, ${joursSoins} jours : ${euros(soins)}`] as [string]] : []),
    ], euros(b.amende + frais + soins), enseignePolice(), () => {
      $("depannage").hidden = true; const paye = infliger(b.amende, b.points, b.grave), dette = Math.min(garageStore.credits, frais + soins); garageStore.depenser(dette); facturerPolice(); police.patrouille.conclure(); attenteDepannage = 0; if (soins) { changerJour(joursSoins); blesse = false; chocGrave = -Infinity; }
      if (!b.grave) { dire(`Amende : ${texteSanction(paye, b.points)}`, 5); return; }
      if (pret) { secours.echouer(`véhicule rendu au service • ${texteSanction(paye + dette, b.points)}`); return; }
      const perdues = perdreCargaison(), g = [...garagesPour(carteActive.garages, v.genre)].sort((p, q) => Math.hypot(p.x - v.x, p.z - v.z) - Math.hypot(q.x - v.x, q.z - v.z))[0];
      if (saisi && garageStore.vendreVehicule(v.genre, v.fiche.id, 0)) { reparerVehicule(v, true); assurerVehicule(); }
      abandonnerTour(); if (g) placerPoint(g.x, g.z, g.cap); sauverPositionCourante(); garder();
      dire(`${saisi ? `Véhicule confisqué : ${nom}` : "Véhicule récupéré à la fourrière"} • ${texteSanction(paye + dette, b.points)}${perdues.length ? " • Mission perdue" : ""}`, 8);
      if (g && !saisi && immobilise()) { attenteDepannage = DELAI_DEPANNAGE; basculerGarage(true, g); diagnostiquer(); } // accidenté : le devis attend à l'atelier
    }, true), ...(b.amende || b.points ? ligneBoitier() : [])]);
}
let code: CodeRoute | null = null, codeDe: Carte | null = null;
/** Code de la route : une faute coûte seulement si les agents ou un appareil la voient ; sinon, un simple rappel. */
let pneusVus = 0;
function suivreCode(dt: number, jeu: boolean) {
  const T = traficActif; if (!jeu || !(T instanceof TraficReseau) || circuitIci() || carteActive.estPiste || v.chute || dt <= 0) { code?.oublier(); return; }
  lireLesVoies();
  if (codeDe !== carteActive || !code) { codeDe = carteActive; const N = carteActive.noeuds ?? [], m = new Map<string, MarquageRoute[]>(); code = new CodeRoute(carteActive.routes, N, (r) => { let l = m.get(r.id); if (!l) m.set(r.id, (l = marquagesDeRoute(r, N))); return l; }); }
  const q = v.vitesse > 1 ? lireVoie?.(v.x, v.z, v.y) ?? null : null, pres = tousUsagers.filter((o) => Math.abs(o.x - v.x) < 60 && Math.abs(o.z - v.z) < 60);
  const l = code.pas(dt, { x: v.x, z: v.z, y: v.y, cap: v.cap, u: v.u, demiL: v.gabarit.demiLongueur, voie: q?.trace ? { r: q.trace.r, d: q.d, s: q.s ?? 0, tx: q.tx, tz: q.tz } : null,
    feu: (route, noeud) => T.feuDe(route, noeud), routeDe: (o) => lireVoie?.(o.x, o.z, o.y)?.route, devant: v.u > 15 ? vehiculeDevant(v, pres, lireVoie) : null, regule: regul.actif || autonome.active, autres: pres });
  // Slicks et pneus de pluie de course : une patrouille qui les voit arrête la voiture, une fois par quart d'heure.
  if ((pneusVus -= dt) <= 0) { pneusVus = 3; if (v === voiture && voiture.fiche.horsRoute && v.vitesse > 5 && policeActive && police.patrouille.temoin("pneus", v, police.monde)) pneusVus = 900; }
  for (const r of l) {
    const f = FAUTES[r.faute];
    if (policeActive && police.patrouille.temoin(r.faute, v, police.monde)) continue;
    else if (rappelsCode) dire(`${f.nom} : personne ne vous a vu`, 3.5);
  }
}
const enRoulant = new MesureEnRoulant();
/** Croisée ou doublée trop vite : ni flash ni message, l'avis arrive par courrier. */
function suivreVoituresRadar(dt: number, jeu: boolean) {
  const m = jeu ? enRoulant.pas(dt, tousUsagers, v) : (enRoulant.oublier(), null); if (!m || (m.face && v === moto)) return; // une moto n'a pas de plaque à l'avant
  const q = lireVoie?.(v.x, v.z, v.y), r = q?.trace?.r, limite = q && r && limiteRelevee(r, q.s ?? 0, mouille, Math.sin(v.cap) * q.tx - Math.cos(v.cap) * q.tz > 0 ? 1 : -1); if (!limite) return;
  const k = v.vitesse * 3.6, s = sanctionner(k, limite, garageStore.permis.recidive > 0, true); if (s) poster("Excès de vitesse", `Voiture-radar, ${lieuActuel()} : ${Math.round(k)} km/h mesurés, ${limite + s.exces} retenus pour ${limite}`, s.amende, s.points, s.delit);
  if (s && garageStore.illimite) dire(`Voiture-radar : ${limite + s.exces} km/h retenus pour ${limite}, sans suite en bac à sable`, 4);
}
function suivrePolice(dt: number) {
  const jeu = permisEnJeu(), q = garageStore.permis, bon = carteActive === carteSurveillee; if (!bon) { if (carteSurveillee) solderPolice(); carteSurveillee = carteActive; police.installer(enExploration ? null : carteActive); }
  police.pas(Math.min(0.05, dt), v, { moto: v === moto, radars: jeu && radarsFixes, police: jeu && policeActive && traficActif instanceof TraficReseau, boitier: garageStore.illimite ? boitierBac : q.abonne, accidents: tousUsagers.filter((o) => o.libre > 2), mobiles: jeu && voituresRadar ? tousUsagers.filter(estRadar) : [] });
  suivreVoituresRadar(Math.min(0.05, dt), jeu && voituresRadar);
  if (jeu && !garageStore.illimite && !q.abonne && !q.proposeVue && performance.now() > finMessage && police.enVue(v) && offreBoitier("proposeVue")) { dire("Contrôle routier dans le secteur. Un boîtier d'alerte prévient avant :", 12); $("message").append(boutonBoitier(`S'abonner : ${tarifBoitier()}`)); }
  if (traficActif instanceof TraficReseau) { const p = police.patrouille; traficActif.police = p.surRoute && p.auto ? p.auto.voiture : null; traficActif.policeSonne = p.sirene; traficActif.barrages = [...police.barrages.autos.map((a) => a.corps), ...corpsSecours()]; }
  suivreFuite();
  suivreCode(Math.min(0.05, dt), jeu); suivreCourrier(Math.min(0.05, dt));
  if (jeu && !garageStore.illimite && v.vitesse > 1) {
    const rendus = avancerPermis(q, dt); if (rendus > 0) { garageStore.garderPermis(); dire(`Permis : ${rendus} point${rendus > 1 ? "s" : ""} récupéré${rendus > 1 ? "s" : ""}, ${q.points} sur ${q.max}`, 5); }
    if ((permisGarde += dt) > 60) { permisGarde = 0; garageStore.garderPermis(); }
  }
}
let carteSurveillee: Carte | null = null, permisGarde = 0;
let examen: Examen | null = null;
/** Zéro point : la partie attend une minute que le pilote repasse son code. */
function suivreEcole(dt: number) {
  const e = $("auto-ecole"), q = garageStore.permis, oui = q.ecole > 0 && permisEnJeu() && !pause && !["depannage", "assistant", "campagne", "showroom", "garage", "livraisons", "grande-carte", "menu"].some((id) => !$(id).hidden);
  if (e.hidden === oui) { e.hidden = !oui; if (oui) { dire("", 0); $("ecole-prix").textContent = `Tests, visite médicale, leçons et examen : ${euros(PRIX_ECOLE)}`; } }
  if (!oui) return;
  const c = $("ecole-toile") as HTMLCanvasElement, d = Math.min(2, devicePixelRatio || 1), W = Math.round(c.clientWidth * d), H = Math.round(c.clientHeight * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  if (W && H) dessinerAutoEcole(c.getContext("2d")!, W, H, q.ecole, (examen ??= tirerExamen()), traduit);
  if (etudier(q, Math.min(0.25, dt))) { e.hidden = true; examen = null; const reste = garageStore.illimite ? 0 : PRIX_ECOLE - Math.min(PRIX_ECOLE, garageStore.credits); garageStore.depenser(PRIX_ECOLE - reste); if (reste >= 1) garageStore.courrier.push(soldeImpaye("Auto-école impayée", Math.round(reste))); garageStore.garderPermis(); placer(projeter(v.x, v.z)?.index ?? 0); dire(`Permis retrouvé : ${q.points} points, période probatoire. Auto-école : ${euros(PRIX_ECOLE)}${reste >= 1 ? ", le reste est dans votre courrier" : ""}`, 7); }
}
const euroKm = (m: number) => `${(m / 1000).toFixed(1).replace(".", ",")} km`;
/** La dépanneuse remplace « repartir » : mode carrière, hors épreuve et hors véhicule prêté. */
const depanneuse = () => !(epreuve || pret || garageStore.illimite || garageStore.perte || !regles().remorquage);
/** Remorquage jusqu'aux garages qui prennent le véhicule, du plus proche au plus lointain par la route. */
function devisGarages(combien = 10) {
  const facture = factureReparation(degatsActifs(), baremePour(v === voiture ? voiture.fiche : moto.fiche), garantie()), credits = garageStore.credits;
  const dist = (g: Garage) => Math.hypot(v.x - g.x, v.z - g.z), l = [...garagesPour(carteActive.garages, v.genre)].sort((a, b) => dist(a) - dist(b)), proches = l.slice(0, combien), ad = l.find((g) => enseigneDe(g) === "ad");
  const autre = l.find((g) => enseigneDe(g) !== "ad"); for (const g of [ad, autre]) if (g && !proches.includes(g)) proches.push(g);
  return proches.map((garage) => {
    const metres = guide?.tracer(v.x, v.z, garage.x, garage.z)?.longueur ?? dist(garage) * 1.3, t = tarifsGarage(garage), cout = Math.round(coutRemorquage(metres, formule(), credits, difficulte, t.remorquage * majorationNuit(heure)) * (1 - partTiers(facture)));
    // Un indépendant n'annonce pas ses prix de réparation : on les découvre au devis.
    return { garage, metres, cout, remise: t.reparation, tiers: partTiers(facture), reparation: aPrelever(facture, credits - cout, difficulte, t.reparation), inconnu: v.genre === "voiture" && enseigneDe(garage) !== "ad", abime: facture.total > 0, gros: grosDegats(degatsActifs(), facture) };
  }).sort((p, q) => p.metres - q.metres);
}
/** Véhicule qui ne roule plus, ou conducteur blessé : la dépanneuse est la seule issue. */
const devisDepannage = () => (depanneuse() && (immobilise() || blesse) ? devisGarages() : []);
type Devis = ReturnType<typeof devisGarages>[number];
/** Prix du dépanneur avant assurance, promotion et difficulté, quand il n'est pas payé en entier : on voit d'où vient la somme. */
function pleinTarif(d: Devis): [string][] { const n = majorationNuit(heure), p = coutRemorquage(d.metres, "aucune", Infinity, "difficile", n); return d.cout < p ? [[n > 1 ? `Tarif de nuit ${euros(p)}, réduit pour vous` : `Tarif ${euros(p)}, réduit pour vous`]] : n > 1 ? [["Tarif de nuit"]] : []; }
type Suite = "reparer" | "occasion" | "neuf";
/** Texte dans une balise, pour les cartes du dépannage. */
const balise = (n: string, t: string, c = "") => { const e = document.createElement(n); e.textContent = t; if (c) e.className = c; return e; };
function carteDepannage(titre: string, lignes: [string, string?][], prix: string, marque: HTMLElement, choisir: () => void, principal = false) {
  const b = document.createElement("button"); b.type = "button"; if (principal) b.className = "principal";
  b.append(marque, balise("strong", titre), ...lignes.map(([t, c]) => balise("small", t, c)), balise("em", prix)); b.onclick = () => { if (performance.now() - ouvertDepannage > 500) choisir(); }; return b;
}
let ouvertDepannage = 0, retourDepannage: (() => void) | null = null;
function vueDepannage(titre: string, info: string, cartes: HTMLElement[], rester: boolean | (() => void) = false) {
  retourDepannage = typeof rester === "function" ? rester : null; $("depannage").firstElementChild!.scrollTop = 0;
  $("dep-titre").textContent = titre; $("dep-info").textContent = info; $("dep-choix").replaceChildren(...cartes); $("dep-rester").hidden = !rester; $("depannage").hidden = false;
  // Aucune carte payante n'a le focus, et un appui déjà en cours ne choisit rien.
  ouvertDepannage = performance.now(); $("depannage").tabIndex = -1; $("depannage").focus();
}
function emblemeGarage(g: Garage): HTMLElement {
  const id = enseigneDe(g), E = ENSEIGNES[id]; if (id === "ad") return imageAd();
  const m = balise("b", E.nom); m.style.background = hexCss(E.auvent); m.style.color = hexCss(E.bandeau); return m;
}
/** Le client ou le colis à bord ne suit pas un véhicule remorqué ou saisi. Rend les missions perdues. */
function perdreCargaison() {
  const l = livraisons.actives.filter((m) => m.statut === "en_cours"); for (const m of l) livraisons.abandonner(m.id);
  if (l.length) { v.masseCargaison = livraisons.masseTotaleEnCours(); sauverMissions(); } return l;
}
const prixSoins = (d: Devis, credits: number) => Math.round(coutHopital(d.metres, credits, joursSoins) * (1 - d.tiers));
/** Blessé en carrière avec les secours réels : l'ambulance l'emmène, et il reprend la route au garage le plus proche. */
const hospitalise = () => blesse && enCarriere() && scenes !== null;
/** Un seul encart pour tout ce que coûte l'accident ; les règles et les prix sont ceux du dépannage ordinaire. */
function hospitaliser(d: Devis): boolean {
  const soins = prixSoins(d, garageStore.credits - d.cout), perdues = livraisons.actives.filter((q) => q.statut === "en_cours").length, suite = !d.abime ? "Contrôle et devis sur place" : d.inconnu ? "Réparation : devis sur place, sans promotion" : `Réparation estimée ${euros(d.reparation)}`;
  vueDepannage("Accident grave", `Les secours vous ont emmené à l'hôpital. Vous reprenez la route au garage le plus proche. Portefeuille : ${euros(garageStore.credits)}.`, [
    carteDepannage(d.garage.nom, [[`${joursSoins} jours d'hospitalisation : ${euros(soins)}`], [`Remorquage sur ${euroKm(d.metres)} : ${d.cout ? euros(d.cout) : "offert"}`], ...pleinTarif(d), ...(perdues ? [["Mission en cours perdue"] as [string]] : []), [suite]], euros(soins + d.cout), emblemeGarage(d.garage), () => choisirSuite(d, () => hospitaliser(d)), true)]);
  return true;
}
/** Dépose le véhicule réparé ou remplacé devant le garage ; remorquage, atelier et, au besoin, hôpital et taxi facturés. */
function depanner(d: Devis, suite: Suite) {
  const genre = v === moto ? "moto" : "voiture", credits = garageStore.credits, soins = blesse, direct = hospitalise();
  garageStore.depenser(d.cout);
  let texte: string;
  // À réparer : le garage établit d'abord le devis, que l'on accepte ou non.
  relancer(garageStore.carnet(genre, v.fiche.id));
  if (suite === "reparer") texte = "Devis à l'atelier";
  else {
    const prix = Math.min(garageStore.credits, aPayerPour(d, suite)); garageStore.depenser(prix);
    if (estAssure(formule())) declarer(garageStore.police, { total: prixActif(), aPayer: prix, tiers: Math.round(prixActif() * d.tiers) }, regles().resiliation); reparerVehicule(v, true);
    // Le même d'occasion après un véhicule bradé reste bradé à la revente, sinon le casser rapporterait.
    const { plafond } = garageStore.carnet(genre, v.fiche.id);
    garageStore.remplacerCarnet(genre, v.fiche.id, suite === "neuf" ? carnetNeuf() : { ...carnetOccasion(genre), ...(plafond ? { plafond } : {}) });
    texte = suite === "neuf" ? `Véhicule neuf −${euros(prix)}` : `Occasion de ${Math.round(garageStore.carnet(genre, v.fiche.id).km).toLocaleString("fr-FR")} km −${euros(prix)}`;
  }
  if (soins) changerJour(joursSoins);
  const taxi = soins ? prixSoins(d, garageStore.credits) : 0; garageStore.depenser(taxi);
  blesse = false; chocGrave = -Infinity; abandonnerTour(); attenteDepannage = suite === "reparer" ? DELAI_DEPANNAGE : 0;
  const entrer = () => { $("depannage").hidden = true; if (suite === "reparer") { basculerGarage(true, d.garage); diagnostiquer(); } };
  const perdues = perdreCargaison();
  placerPoint(d.garage.x, d.garage.z, d.garage.cap); sauverPositionCourante();
  const bilan = `${d.garage.nom} • Remorquage ${euroKm(d.metres)} ${d.cout ? `−${euros(d.cout)}` : "offert"} • ${texte}${perdues.length ? " • Mission perdue" : ""}`;
  if (!soins) { entrer(); dire(bilan, 6); return; }
  if (direct) { entrer(); dire(`${bilan} • Hôpital, ${joursSoins} jours −${euros(taxi)}`, 6); return; } // déjà annoncé par l'encart de `hospitaliser`
  vueDepannage("Hôpital", gSubi ? `Choc violent, environ ${gSubi} g encaissés : ${joursSoins} jours d'hospitalisation. Votre véhicule vous attend, ${d.garage.nom}.` : `Choc violent : ${joursSoins} jours d'hospitalisation. Votre véhicule vous attend, ${d.garage.nom}.`, [
    carteDepannage("Prendre un taxi jusqu'au garage", [["Forfait hospitalier, actes lourds et course"], ["Les soins sont remboursés"]], euros(taxi), balise("b", "TAXI", "taxi"), () => { entrer(); dire(`${bilan} • Dépensé ${euros(credits - garageStore.credits)}`, 6); }, true)]);
}
const aPayerPour = (d: Devis, s: "occasion" | "neuf") => prixRemplacement(prixVehicule(v === voiture ? voiture.fiche : moto.fiche), s, difficulte, formule(), d.remise * (1 - d.tiers));
/** Gros dégâts : réparer, ou repartir avec le même modèle, d'occasion ou neuf. */
function choisirSuite(d: Devis, retour: () => void) {
  if (!d.gros) return depanner(d, "reparer");
  const carte = (s: Suite, titre: string, dire: string, prix: number) => carteDepannage(titre, [[dire]], s === "reparer" && d.inconnu ? "Sur devis" : euros(prix), emblemeGarage(d.garage), () => depanner(d, s), s === "reparer");
  const portee = garageStore.credits - d.cout;
  vueDepannage("Gros dégâts", `${d.garage.nom} vous propose plusieurs solutions. Votre véhicule est très abîmé : gardez-le et faites-le réparer, ou laissez l'épave au garage et repartez avec un autre du même modèle. Vos pièces de préparation sont remontées dans tous les cas.`, [
    carte("reparer", "Réparer mon véhicule", "Devis détaillé à l'atelier, à accepter ou non. Le compteur ne change pas", d.reparation),
    ...(aPayerPour(d, "occasion") <= portee ? [carte("occasion", "Remplacer par le même modèle, d'occasion", "L'épave est reprise. Un autre exemplaire, déjà roulé mais en bon état", aPayerPour(d, "occasion"))] : []),
    ...(aPayerPour(d, "neuf") <= portee ? [carte("neuf", "Remplacer par le même modèle, neuf", "L'épave est reprise. Compteur à zéro, aucun entretien en attente", aPayerPour(d, "neuf"))] : [])], retour);
}
/** Remise sur la route par le dépanneur, ou à la main pour une moto couchée près de la chaussée. Les dégâts restent. */
function surPlace() {
  const r = carteActive.recaler(v.x, v.z, v.y), ecart = Math.max(0, Math.hypot(r.x - v.x, r.z - v.z) - 5), appoint = v.panneSeche;
  const seul = v === moto && v.chute && ecart < 12 && !appoint;
  return { ecart, appoint, seul, cout: seul ? 0 : coutSurPlace(ecart, v.chute, appoint, formule(), garageStore.credits, difficulte, majorationNuit(heure)) };
}
/** Tombé à la mer. Carrière : moteur noyé, la dépanneuse l'emmène au garage. Sinon, repêché et réparé sur place. */
function repecher() {
  if (!gardeSesDegats(v) || !depanneuse()) { const facture = reparerVehicule(v); placer(0); dire(avecFacture("Plouf ! Repêché et réparé", facture), 3.5); return; }
  const d = degatsActifs(); d.moteurCasse = d.noye = true; noterDegats(); placer(0);
  dire("Plouf ! Moteur noyé", 3.5); proposerDepannage();
}
function remettreSurRoute(s: ReturnType<typeof surPlace>) {
  $("depannage").hidden = true; garageStore.depenser(s.cout);
  if (s.appoint) remplirBien(v.electrique ? v.capaciteReservoir * 0.12 : JERRICAN);
  placer(projeter(v.x, v.z)?.index ?? 0); // le chrono continue
  dire(s.seul ? "Moto relevée" : `Remis sur la route ${s.cout ? `−${euros(s.cout)}` : "sans frais"}`, 2.4);
}
/** Panne sèche : remorquage jusqu'à la station la plus proche par la route, ou jusqu'à la borne pour une électrique. */
function versStation() {
  const l = [...pointsEnergie(carteActive, v)].sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z)).slice(0, 4).map((station) => ({ station, metres: guide?.tracer(v.x, v.z, station.x, station.z)?.longueur ?? Math.hypot(station.x - v.x, station.z - v.z) * 1.3 })).sort((a, b) => a.metres - b.metres);
  return l[0] ? { ...l[0], cout: coutRemorquage(l[0].metres, formule(), garageStore.credits, difficulte, majorationNuit(heure)) } : null;
}
function remorquerStation(d: NonNullable<ReturnType<typeof versStation>>) {
  $("depannage").hidden = true; garageStore.depenser(d.cout); abandonnerTour(); const perdues = perdreCargaison();
  placerPoint(d.station.x, d.station.z, d.station.cap); sauverPositionCourante();
  dire(`${d.station.nom} • Remorquage ${euroKm(d.metres)} ${d.cout ? `−${euros(d.cout)}` : "offert"}${perdues.length ? " • Mission perdue" : ""}`, 5);
}
/** Circuit au bac à sable : véhicule accidenté ou en panne sèche, retour sur la piste ou dépannage jusqu'aux stands, gratuits tous les deux. */
const standsCircuit = () => (circuitIci() && !epreuve && garageStore.illimite && !pret ? carteActive.departs?.find((d) => d.id === "stands") ?? null : null);
function proposerCircuit(): boolean {
  const g = standsCircuit(); if (!g || !(v.chute || v.panneSeche || immobilise() || aDegats())) return false;
  const remettre = (plein: number, x: number, z: number, cap: number | null) => {
    $("depannage").hidden = true; blesse = false; chocGrave = -Infinity; attenteDepannage = 0; reparerVehicule(v, true); relancer(garageStore.carnet(v.genre, v.fiche.id)); if (plein === 1) fairePlein(); else if (plein) remplirBien(v.capaciteReservoir * plein);
    if (cap === null) placer(projeter(x, z)?.index ?? 0); else { abandonnerTour(); placerPoint(x, z, cap); }
  };
  vueDepannage("Dépannage", "Au bac à sable, tout est gratuit.", [
    carteDepannage("Me remettre sur la piste", [["Véhicule réparé, le chrono continue"]], "Gratuit", balise("b", "↺", "taxi"), () => { remettre(v.panneSeche ? 0.5 : 0, v.x, v.z, null); dire("Véhicule replacé", 1.4); }, true),
    carteDepannage("Retour aux stands", [["Dépannage jusqu'aux stands"], ["Réparation et plein"]], "Gratuit", balise("b", "STAND", "taxi"), () => { remettre(1, g.x, g.z, g.cap); dire("Aux stands : véhicule réparé, plein fait", 3); })], true);
  return true;
}
/** Journée au circuit : remis sur la piste tel quel, ou remorqué jusqu'aux stands. Facturé, moins cher que sur la route. */
function depannerCircuit(appel = false): boolean {
  const g = carteActive.departs.find((d) => d.id === "stands"), bloque = immobilise() || blesse; if (!g || !(appel || v.chute || v.panneSeche || bloque)) return false;
  if (auPaddock()) { ouvrirPaddock(); return true; }
  if (!bloque && !v.chute && v.vitesse > 3) { dire("Arrêtez-vous pour appeler la dépanneuse", 2); return true; }
  const compris = sejour!.couverture === "dommages", k = DIFFICULTES[difficulte].casse, seul = v === moto && v.chute && !v.panneSeche, prix = (p: number, fixe = 0) => Math.min(garageStore.credits, Math.round((compris ? 0 : p * k) + fixe));
  const soins = blesse ? coutHopital(0, garageStore.credits, joursSoins) : 0, piste = seul ? 0 : prix(DEPANNAGE_CIRCUIT.piste, v.panneSeche ? SUR_PLACE.appoint : 0), stands = prix(DEPANNAGE_CIRCUIT.stands, soins), degats: [string][] = aDegats() ? [["Les dégâts ne sont pas réparés"]] : [];
  const partir = (cout: number) => { $("depannage").hidden = true; garageStore.depenser(cout); attenteDepannage = 0; };
  const cartes = [carteDepannage("Dépannage jusqu'aux stands", [["Ateliers, carburant et recharge sur place"], ...(soins ? [[`Hôpital compris : ${euros(soins)}`] as [string]] : []), ...degats], stands ? euros(stands) : "Compris", balise("b", "STAND", "taxi"), () => { partir(stands); if (soins) changerJour(joursSoins); blesse = false; chocGrave = -Infinity; attenteDepannage = DELAI_DEPANNAGE; abandonnerTour(); placerPoint(g.x, g.z, g.cap); garerAuPaddock(); ouvrirPaddock(); }, bloque)];
  if (!bloque) cartes.unshift(carteDepannage(seul ? "Relever la moto et repartir" : "Me remettre sur la piste", [[v.panneSeche ? "Avec de quoi rejoindre les stands" : "Le chrono continue"], ...degats], piste ? euros(piste) : seul ? "Gratuit" : "Compris", balise("b", "↺", "taxi"), () => { partir(piste); if (v.panneSeche) remplirBien(v.electrique ? v.capaciteReservoir * 0.12 : JERRICAN); placer(projeter(v.x, v.z)?.index ?? 0); dire(`Remis sur la piste${piste ? ` −${euros(piste)}` : ""}`, 2.4); }, true));
  vueDepannage(blesse ? "Accident grave" : "Dépannage", `Portefeuille : ${euros(garageStore.credits)}.`, cartes, !blesse); return true;
}
/** Choix du dépanneur ; rend faux si rien n'immobilise le véhicule. `appel` : le joueur demande la dépanneuse, même s'il peut encore rouler. */
function proposerDepannage(appel = false, tous = false): boolean {
  if (ouvrirEpave()) return true;
  // La police d'abord : ses agents verbalisent avant que la dépanneuse n'emmène quoi que ce soit.
  if (police.patrouille.etat === "attente" || (v.vitesse < 1 && police.patrouille.interpeller(v))) return true;
  if (sejour && !epreuve) return depannerCircuit(appel);
  if (appel && proposerCircuit()) return true;
  const bloque = immobilise() || blesse; if (!depanneuse() || !(bloque || appel)) return false;
  if (appel && !bloque && !v.chute && v.vitesse > 3) { dire("Arrêtez-vous pour appeler la dépanneuse", 2); return true; }
  const l = devisGarages(tous ? 12 : 3), s = bloque ? null : surPlace(); if (!l.length && !s) return false;
  if (hospitalise() && l[0]) return hospitaliser(l[0]);
  // Trois propositions, la plus proche d'abord, dont au moins un garage BD et un indépendant quand le véhicule a le choix.
  const est = (reseau: boolean) => l.find((d) => (enseigneDe(d.garage) === "ad") === reseau), tete = new Set([l[0], est(true), est(false), ...l].filter((d) => d !== undefined).slice(0, 6)), garder = new Set([...tete].slice(0, 3)), courts = tous ? l : l.filter((d) => garder.has(d));
  const cartes = courts.map((d, i) => {
    const reseau = enseigneDe(d.garage) === "ad", promos = reseau ? offresAd(Date.now(), d.garage.id).map((o) => o.promo.texte) : [];
    return carteDepannage(d.garage.nom, [[`Remorquage sur ${euroKm(d.metres)}${i === 0 ? " (le plus proche)" : ""}`], ...pleinTarif(d), [!d.abime ? "Contrôle et devis sur place" : d.inconnu ? "Réparation : devis sur place, sans promotion" : `Réparation estimée ${euros(d.reparation)}`], reseau ? [`Tarif réseau BD${promos.length ? ` et promotion : ${promos.join(" ; ")}` : ""}`, "promo"] : [ENSEIGNES[enseigneDe(d.garage)].devise]], d.cout ? euros(d.cout) : "Offert", emblemeGarage(d.garage), () => choisirSuite(d, () => proposerDepannage(appel, tous)), i === 0 && !s);
  });
  if (s) cartes.unshift(carteDepannage(s.seul ? "Relever la moto et repartir" : s.appoint ? v.electrique ? "Recharge d'appoint sur place" : `Jerricane de ${JERRICAN} litres` : "Me remettre sur la route", [[s.seul ? "Vous la redressez vous-même" : s.appoint ? v.electrique ? "Avec un peu d'énergie, pour rejoindre une borne" : "Versé dans le réservoir : de quoi rejoindre une station" : s.ecart > 1 ? `Treuil depuis ${Math.round(s.ecart)} m de la route` : "Sur la voie la plus proche"], ...(aDegats() ? [["Les dégâts ne sont pas réparés"] as [string]] : [])], s.cout ? euros(s.cout) : "Gratuit", balise("b", "↺", "taxi"), () => remettreSurRoute(s), true));
  // Panne sèche : la station la plus proche, puis les garages.
  const st = s?.appoint ? versStation() : null;
  if (st) cartes.splice(1, 0, carteDepannage(st.station.nom, [[`Remorquage sur ${euroKm(st.metres)} (le plus proche)`], [v.electrique ? "Recharge à la borne, en plus" : "Plein à la pompe, en plus"]], st.cout ? euros(st.cout) : "Offert", balise("b", v.electrique ? "BORNE" : "STATION", "taxi"), () => remorquerStation(st)));
  if (!tous && garagesPour(carteActive.garages, v.genre).length > courts.length) {
    const b = document.createElement("button"); b.type = "button"; b.className = "dep-simple"; b.textContent = "Choisir un autre garage"; b.onclick = () => proposerDepannage(appel, true); cartes.push(b);
  }
  const perdue = livraisons.actives.some((q) => q.statut === "en_cours");
  vueDepannage(blesse ? "Accident grave" : bloque ? degatsActifs().noye ? "Moteur noyé" : "Véhicule hors service" : "Appeler la dépanneuse", `${blesse ? "Les secours vous emmènent à l'hôpital. " : ""}${s ? s.appoint ? v.electrique ? "Dépannage sur place, ou remorquage jusqu'à la borne ou au garage de votre choix." : "Dépannage sur place, ou remorquage jusqu'à la station ou au garage de votre choix." : "Remise sur la route ou remorquage jusqu'au garage de votre choix." : `Où faut-il remorquer votre ${v === moto ? "moto" : "voiture"} ?`} Portefeuille : ${euros(garageStore.credits)}.${perdue ? " Un remorquage annule la mission en cours." : ""}`, cartes, tous ? () => proposerDepannage(appel) : !blesse);
  return true;
}
/** Bouton du haut : flèche de replacement au bac à sable, dépanneuse en mode carrière. */
let boutonDepanneuse: boolean | null = null;
function majBoutonRepartir() {
  const d = depanneuse(); if (d === boutonDepanneuse) return; boutonDepanneuse = d;
  for (const b of document.querySelectorAll<HTMLElement>('#tactile [data-act="repartir"]')) {
    b.innerHTML = d ? '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16V9h6l3 4h10v3h-2M9 16h6M2 16h1M12 13l7-8v4a1.5 1.5 0 0 1-3 0"/><circle cx="6" cy="17" r="2.2"/><circle cx="17" cy="17" r="2.2"/></svg>' : "↺";
    b.title = d ? "Appeler la dépanneuse (Retour arrière)" : "Repartir (Retour arrière)"; b.setAttribute("aria-label", d ? "Appeler la dépanneuse" : "Repartir");
  }
}
const aDegats = () => factureReparation(degatsActifs(), 10_000, "aucune").total > 0;
$("dep-rester").onclick = () => { if (retourDepannage) { retourDepannage(); return; } $("depannage").hidden = true; if (immobilise()) dire("Repartir : pour rappeler la dépanneuse", 2.4); };
/** Véhicule irréparable (epave.ts) : il quitte le garage au moment du choc ; l'hôpital et le taxi suivent (vueEpave.ts). */
function perdreVehicule() {
  const f = v === voiture ? voiture.fiche : moto.fiche, prix = prixVehicule(f), missions = [...livraisons.actives];
  if (!pertePossible({ illimite: garageStore.illimite, epreuve: epreuve !== null, pret, service: enService(), bonus: carteActive.estPiste || Boolean(circuitIci()), depannage: regles().remorquage, possede: garageStore.possede(v.genre, f.id) })) return;
  if (police.patrouille.enFuite && garageStore.possede(v.genre, f.id)) garageStore.carnet(v.genre, f.id).fuite = true;
  const fuite = degatsDeFuite(), couverte = estAssure(formule());
  if (police.patrouille.engagee) sanctionnerParCourrier();
  const p = reglerPerte({ genre: v.genre, id: f.id, prix, decote: decote(garageStore.carnet(v.genre, f.id)), formule: formule(), difficulte, credits: garageStore.credits, hopital: regles().hopital, missions: missions.length, tiers: !fuite && accident && temps - accident.t <= SUITE_ACCIDENT ? 1 - accident.part : 0 });
  garageStore.perdreVehicule(p);
  if (couverte) { declarer(garageStore.police, { total: p.valeur, aPayer: p.valeur - p.assurance, tiers: p.tiers }, regles().resiliation); garageStore.garderPolice(); }
  for (const m of missions) livraisons.abandonner(m.id);
  v.masseCargaison = 0; sauverMissions(); abandonnerTour(); blesse = false; chocGrave = -Infinity;
}
const epave = creerVueEpave({
  store: garageStore, dire: (t, s) => dire(t, s), euros, carte: carteDepannage, embleme: emblemeGarage, montrer: (...a) => { $("menu").hidden = true; vueDepannage(...a); },
  malus: () => (!regles().assurance ? "" : garageStore.police.refus ? "Résilié, trop de malus" : estAssure(formule()) ? texteCoef(garageStore.police.coef) : ""),
  metres: (l) => metresJusqua(l.x, l.z),
  concessions: () => carteActive.concessions ?? [], occasion: (c) => occasionChez(c), fiches: (g) => (g === "moto" ? MOTOS : VOITURES_EN_VENTE), prix: (f) => prixVehicule(f as typeof moto.fiche),
  garage: (g) => garageProche(v.x, v.z, garagesPour(carteActive.garages, g))?.garage ?? null,
  hopital: () => {
    const h = regles().hopital ? carteActive.lieux.filter((l) => l.genre === "hopital").sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0] : undefined, q = h ?? v, r = carteActive.recaler(q.x, q.z);
    placerPoint(r.x, r.z, r.cap, 0, r.y); reparerVehicule(v, true); sauverPositionCourante(); return h?.nom ?? null;
  },
  aller: (c) => { $("depannage").hidden = true; garerDevant(c); sauverPositionCourante(); entrerConcession(c); },
  prendre: (g, id, garage) => {
    garageStore.oublierPerte(); $("depannage").hidden = true;
    if (g === "moto") selectionnerMoto(id, true); else selectionnerVoiture(id, true);
    if (garage) teleporterA(garage); else mettrePause(false);
    sauverPositionCourante(); dire(`Vous voilà au volant : ${v.fiche.nom}`, 3);
  },
  fin: () => { if (comptes() !== "fin") return false; finDePartie(); return true; }, vendre: (retour) => vendreBien(retour),
  recours: (g, id, prix) => { if (!garageStore.acheterVehicule(g, id, prix).ok) return false; garageStore.remplacerCarnet(g, id, carnetOccasion(g, () => 1)); return true; },
});
/** Secondes passées cassé et immobile, avant de proposer la dépanneuse. */
let attenteDepannage = 0;
const DELAI_DEPANNAGE = 2.5;
/** Ajoute la facture à un message, s'il y en a une. */
const avecFacture = (t: string, facture: string) => (facture ? `${t} • ${facture}` : t);

/** Sol au même étage que le véhicule, tant qu'on reste dans ses parages : sous un pont on lit la route, dessus on lit le tablier. */
function etageVu(x: number, z: number) { return Math.hypot(x - v.x, z - v.z) < 160 ? v.y + 0.5 : undefined; }
function solVu(x: number, z: number, y = etageVu(x, z)) { return carteActive.hauteurSol(x, z, y); }
function lireVu(x: number, z: number, y = etageVu(x, z)) {
  const s = lireSec(x, z, y), t = flaques.tenue(x, z, s.hauteur); return t < 1 ? { ...s, mu: s.mu * t, fluide: t } : s;
}
/** Le sol sans les flaques d'accident. */
function lireSec(x: number, z: number, y = etageVu(x, z)) {
  const s = carteActive.lireSol(x, z, y), h = temporel.sol; if ((mouille ? h >= 1 : h <= 0) || monde.abri) return s;
  // Route qui se mouille ou qui sèche : l'adhérence passe de l'une à l'autre sans marche.
  return mouille ? { ...s, mu: tenueHumide(s.mu, h) } : { ...s, mu: s.mu * (tenueHumide(1, h) / tenueHumide(1, 0)) };
}

/** `y` : altitude de la chaussée visée. Sans elle, la plus haute : l'étage du véhicule avant le saut ne dit rien de l'arrivée. */
/** Véhicule posé par le jeu : trois secondes sans dégât ni crevaison, le temps qu'il se cale sur ses roues. */
const REPIT_POSE = 3; let poseQuand = -Infinity; const vientDePoser = () => temps - poseQuand < REPIT_POSE;
const poseSuivie = new PoseSuivie();
const poserRoues = (x: number, z: number, cap: number, y: number | undefined, vitesse = 0) => v.placer(x, z, cap, (a, b) => carteActive.lireSol(a, b, y === undefined ? undefined : y + 0.5), vitesse);
/** Le sol a changé sous le véhicule qu'on vient de poser (la tuile du lieu est arrivée) : ses roues y retournent, sans chute ni dégât. */
function suivrePose() {
  const p = poseSuivie.suivre(carteActive, v, temps); if (!p) return;
  poserRoues(p.x, p.z, p.cap, p.y); poseQuand = temps; stationnement.garer(v); camera.recaler();
}
function placerPoint(x: number, z: number, cap: number, vitesse = 0, y?: number, garderTour = false) {
  if ("fairePlace" in traficActif) traficActif.fairePlace(x, z, cap); else traficActif.degager(x, z);
  pilotesPiste?.fairePlace(x, z, cap);
  v.altitudeBase = carteActive.altitudeBase;
  poserRoues(x, z, cap, y, vitesse); if (vitesse) poseSuivie.oublier(); else poseSuivie.noter(carteActive, x, z, cap, y, temps);
  if (!epreuve) poseQuand = temps; if (multi.actif) multi.proteger(true);
  if (!vitesse && !epreuve) stationnement.garer(v); // garage, stand, départ, dépannage : rien ne roule tout seul
  rangerPantin();
  // Posé dans un garage ou sur le parking d'une concession : on y est déjà, ni vue d'arrivée ni menu ne partent d'eux-mêmes.
  arrivee.oublier(camera); concessionAttendue = null; concessionVisitee = vendeurSous(x, z);
  const la = garageProche(x, z, carteActive.garages); garageVu = la && la.dist <= RAYON_GARAGE ? la.garage : null;
  camera.recaler();
  if (garderTour) tour?.replacer(); else abandonnerTour();
  attenteRepart = 0;
  messagePanne = false;
  ralentiFin = 0;
}

function placerDepart(p?: PointDepart) {
  const dep = multi.actif ? placeLibre(p ?? carteActive.depart()) : p ?? carteActive.depart(); multi.proteger();
  placerPoint(dep.x, dep.z, dep.cap, 0); if (p?.id === "touriste" || multi.actif) carteActive.touriste?.poserCones(true);
}

function placer(i: number, vitesse = 0) {
  if (!carteActive.estPiste) {
    const rec = carteActive.surPlace(v.x, v.z, v.y, v.cap) ?? carteActive.recaler(v.x, v.z, v.y);
    const voie = carteActive.touriste?.horsFermeture(rec.x, rec.z);
    if (voie) placerPoint(voie.x, voie.z, voie.cap, vitesse, undefined, true); else placerPoint(rec.x, rec.z, rec.cap, vitesse, rec.y, true);
    return;
  }
  const idx = (i + PISTE.length) % PISTE.length;
  const p = PISTE[idx];
  placerPoint(p.x - p.tz * 2.25, p.z + p.tx * 2.25, Math.atan2(p.tx, -p.tz), vitesse, undefined, true);
}

function sauverPositionCourante() {
  if (!mondePose || epreuve || partieRemplacee || chargement) return;
  // Lieu réel exploré : sa position est gardée à part, rien ne touche aux mondes ni aux missions enregistrés.
  if (enExploration) return exploration!.noter();
  sauverMissions();
  if (carteActive.estPiste) return;
  memoire.sauverPosition(carteActive.id, {
    x: v.x, z: v.z, y: v.y, cap: v.cap, zone: carteActive.zoneEn(v.x, v.z),
  });
}

function noterTrace() {
  const dern = traceMonde[traceMonde.length - 1];
  if (!dern || Math.hypot(v.x - dern[0], v.z - dern[1]) >= 18) {
    traceMonde.push([v.x, v.z]);
    if (traceMonde.length > 600) traceMonde.shift();
  }
}

function activerMonde(
  graine: number,
  id: string,
  nom: string,
  opts: OptionsMonde = {},
) {
  if (multi.actif && multi.p?.salle?.monde !== id && !emmener(id)) multi.quitter();
  const reelle = mondeReel(id);
  if (!reelle) return installerMonde(genererMonde(graine, id, nom), opts);
  // Carte réelle : ses tuiles arrivent par le réseau ; en cas d'échec, on reste sur le monde en cours.
  // En attendant, le menu reste ouvert et rien n'est enregistré : le joueur n'est encore sur aucune des deux cartes.
  const demande = annulerChargement();
  chargement = true;
  if (!pause) mettrePause(true);
  dire("Chargement de la carte…", 30);
  telechargerCarteReelle(`./cartes/${reelle.dossier}`).then((d) => { if (demande === demandeMonde) installerMonde(d, opts); }).catch((e) => {
    console.warn("Carte réelle indisponible :", e);
    if (demande !== demandeMonde) return;
    chargement = false; renoncerMulti();
    if (sejour && !retour && !carteActive.circuit) sejour = null;
    if (!mondePose) { const p = MONDES_PRETS[0]; activerMonde(p.graine, p.id, p.nom, { reprendrePos: true }); }
    dire("Carte réelle indisponible : vérifiez la connexion", 4); if (opts.rouler && pause) mettrePause(false);
  });
}
/** `rouler` : choisi en jouant, sur la grande carte ; on repart dès que la carte est là. */
interface OptionsMonde { reprendrePos?: boolean; rouler?: boolean }
/** `chargement` : une carte réelle arrive par le réseau. `mondePose` : une première carte est en place. */
let demandeMonde = 0, chargement = false, mondePose = false;
/** Toute autre action sur la carte (piste, épreuve, autre monde) rend caduc un téléchargement en cours. */
function annulerChargement() { chargement = false; exploration?.annuler(); return ++demandeMonde; }

function installerMonde(donnees: DonneesMonde, opts: OptionsMonde = {}) {
  annulerChargement(); mondePose = true;
  finirService(); if (!sejour) rapatrier(); quitterZone();
  const { graine, id, nom } = donnees;
  const nue = construireCarteMonde(donnees, () => mouille), carte = nue.circuit ? nue : avecCampagne(avecFonds(avecFourgons(nue, donnees), donnees, () => mouille), donnees, () => mouille);
  habillerGarages(donnees.garages, mode === "bac");
  const decor = new DecorProcedural(donnees, carte);
  // Les quartiers suivants se calculent à côté du jeu ; une carte réelle, elle, ne se refait pas d'après sa graine.
  if (!donnees.reel && assezDeMemoire((navigator as { deviceMemory?: number }).deviceMemory, navigator.hardwareConcurrency ?? 4, matchMedia("(pointer: coarse)").matches)) decor.fil = ouvrirFilQuartiers({ graine, id, nom });
  sauverDecouverte();
  carteActive = carte;
  couches.length = 0; decorActif = decor;
  monde.utiliserDecorProcedural(decor);
  monde.mettrePluie(temporel.ciel, temporel.pluie, true);
  effets.vider();
  debris.vider(); fuites.vider(); noyade = -1;
  courseKart = null; vueKarts?.vider(); vueKarts = null; const kart = carte.circuit?.karting;
  if (kart) { traficActif = new TraficKarts(carte.circuit!.points, donnees.reel!.trace.ligne, (x, z) => carte.lireSol(x, z), carte.autour); vueKarts = new VueKarts(monde.scene); }
  else if (carte.circuit) traficActif = new TraficCircuit({ points: carte.circuit.points, mouille: () => mouille, cones: () => Boolean(carte.touriste?.enPlace), passage: (k) => (carte.touriste?.bras[k].ouverture ?? 1) > 0.8, decor: (x, z) => carte.autour(x, z) });
  else { const reseau = new TraficReseau(carte.routes, carte.noeuds); reseau.erreurs = CONDUITES[conduite][1]; reseau.decor = (x, z) => carte.autour(x, z); reseau.relief = (x, z, y) => carte.lireSol(x, z, y).hauteur; traficActif = reseau; }
  const boucleAuto = !carte.circuit ? ["circuit-stands", "circuit-esses", "circuit-chicane"].map((id) => carte.routes.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => Boolean(r)) : [];
  pointsCircuitSecondaire = boucleAuto.length === 3 ? pointsCircuitBoucle(boucleAuto, 2) : null;
  pilotesPiste = pointsCircuitSecondaire ? new TraficCircuit({ points: pointsCircuitSecondaire, mouille: () => mouille, decor: (x, z) => carteActive.autour(x, z) }) : null;
  // Circuit : ni passants, ni missions ; le chrono, et d'autres pilotes si on le demande.
  pietons = carte.circuit ? null : new Pietons(carte.routes, (x, z) => carte.hauteurSol(x, z, -1e9), Math.random, carte.lireBiome && ((x, z) => carte.lireBiome!(x, z)), carte.autour); if (pietons) pietons.ecoles = (carte.lieux ?? []).filter((l) => l.genre === "ecole"); if (pietons) pietons.commerces = commercesDe(carte, donnees.batiments); flaneurs = carte.circuit ? null : new Flaneurs(carte); campagne.installer(carte.circuit ? null : carte); departTour = null;
  spectateurs = carte.circuit && !kart ? new SpectateursCircuit(carte, donnees) : null;
  guide = new Guide(carte.routes);
  decouverte = new Decouverte(carte.routes, lireDecouvertes()[id]);
  itineraire = null; cibleGuide = ""; prochaineSauvegarde = 0; reprendreRepere(); secours.installer(carte, donnees.batiments); bus.installer(carte);
  livraisons.definirRelais(carte.relais, carte.lieux);
  reprendreMissions();

  if (kart) prendreKart();
  const existant = memoire.parId(id);
  // Sur un circuit, on commence toujours au parking ou aux stands ; les autres départs se choisissent dans le menu.
  departTour = departCircuit(carte, donnees.departs);
  const posMemoRaw = opts.reprendrePos && !departTour ? existant?.dernierePos : undefined;
  const posMemoSeche = posMemoRaw && !carte.estDansEau?.(posMemoRaw.x, posMemoRaw.z) ? posMemoRaw : undefined;
  // Une droite a pris des courbes depuis la sauvegarde : on repart de la même route, pas du champ d'à côté.
  const posMemo = posMemoSeche && { ...posMemoSeche, ...(carte.bordRoute ? reposer(donnees, carte.bordRoute, posMemoSeche.x, posMemoSeche.z, posMemoSeche.cap) : null) };
  // Garé à contresens sur une autoroute ou une bretelle : on repart dans le sens de la circulation.
  const rec = posMemo && carte.recaler(posMemo.x, posMemo.z, posMemo.y);
  if (posMemo && rec?.separee && Math.cos(rec.cap - posMemo.cap) < 0) placerPoint(rec.x, rec.z, rec.cap, 0, rec.y);
  else if (posMemo) placerPoint(posMemo.x, posMemo.z, posMemo.cap, 0, posMemo.y);
  else placerDepart(departTour ?? undefined);

  reglerCirculation(traficActif instanceof TraficCircuit ? circulationCircuit : circulation);
  if (multi.actif) { for (const c of multi.p!.aTerre) briserAussi(c); $("depannage").hidden = true; ambianceMulti(multi.p!.salle!, true); serrerDepart(); mettrePause(false); allerVersHote(); arriverMulti(); }
  // Aller au circuit ou en revenir : le véhicule arrive comme il est parti.
  if (!sejour) demiPlein();
  const facture = sejour ? "" : replacer(v);
  abandonnerTour();
  traceMonde = [[v.x, v.z]]; nommerBoutonTour();

  memoire.enregistrer({
    id,
    graine,
    nom,
    longueurKm: Math.round((carte.longueurTotale / 1000) * 10) / 10,
    nbRoutes: carte.routes.length,
    nbCarrefours: carte.noeuds?.length ?? 0,
    dernierePos: { x: v.x, z: v.z, y: v.y, cap: v.cap, zone: carte.zoneEn(v.x, v.z) },
  });

  const suffixe = posMemo ? ` (repris : ${posMemo.zone})` : ` — ${(carte.longueurTotale / 1000).toFixed(1).replace(".", ",")} km de routes`;
  dire(avecFacture(`${nom}${suffixe}`, facture), facture ? 4 : 2.6);
  reclamerCircuit(Infinity); accidentPiste.oublier(); if (sejour && !retour && !carte.circuit) sejour = null;
  menu();
  // La carte est choisie : il ne reste qu'à rouler, le bouton est présélectionné.
  if (opts.rouler && pause) mettrePause(false); else if (pause && page === "jeu" && !$("rouler").hidden) $("rouler").focus({ preventScroll: true });
}

// --- Aller au circuit et en revenir
/** Télécharge la carte d'un circuit, jeu en pause, puis appelle `puis`. Rien ne change tant qu'elle n'est pas là. */
function chargerCircuit(id: string, puis: (d: DonneesMonde) => void) {
  const demande = annulerChargement(); if (!pause) mettrePause(true); dire("Chargement du circuit…", 30);
  telechargerCarteReelle(`./cartes/${mondeReel(id)!.dossier}`).then((d) => { if (demande === demandeMonde) puis(d); }).catch((e) => { console.warn("Circuit indisponible :", e); if (demande === demandeMonde) { dire("Circuit indisponible : vérifiez la connexion", 4); if (pause && $("menu").hidden) mettrePause(false); } });
}
/** Choix du circuit, puis de l'assurance de la journée. Rien n'est payé avant l'arrivée. */
const silhouette = (dossier: string) => { const e = balise("b", "", "silhouette"); e.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="${SILHOUETTES[dossier].d}"/></svg>`; return e; };
function allerAuCircuit() {
  if (epreuve || carteActive.circuit || teleportationBloquee()) return;
  basculerGrandeCarte(false); $("menu").hidden = true;
  const retourJeu = () => { $("depannage").hidden = true; if (pause) { $("menu").hidden = false; menu(); } };
  vueDepannage("Aller au circuit", mode === "bac" ? "Retour sur l'île par la carte" : "Avec votre véhicule : l'usure, l'essence et les accidents comptent", CIRCUITS_CARRIERE.map((id, i) => {
    const m = mondeReel(id)!; return carteDepannage(m.nom, [[DIRE_CIRCUITS[id]]], "", silhouette(m.dossier), () => {
      $("depannage").hidden = true;
      if (mode === "bac") { sauverPositionCourante(); activerMonde(m.graine, m.id, m.nom, { rouler: true }); $("menu").hidden = true; } else if (regles().assurance) choisirCouverture(m.nom, (c) => partirAuCircuit(id, c), () => allerAuCircuit()); else partirAuCircuit(id, "aucune");
    }, i === 0);
  }), retourJeu);
}
const DIRE_CIRCUITS: Record<string, string> = { "reel-eifel": "20,8 km, relief et forêt, chaque tour se paie", "reel-vermandois": "2,4 km, plat et rapide à apprendre", "reel-tardenois": "3,3 km, vallonné", "reel-vesle": "8,3 km, très rapide, deux épingles", "reel-rouvraie": "6,6 km, longue descente en forêt", "reel-genevriers": "3,7 km, vallonné, très longue ligne droite" };
function choisirCouverture(nom: string, puis: (c: Couverture) => void, retour: () => void) {
  const prix = prixActif();
  vueDepannage("Assurance de la journée", `${nom} : l'assurance de la route ne vaut pas sur un circuit`, LISTE_COUVERTURES.map((c) => {
    const p = prixCouverture(c, prix), manque = p - garageStore.credits, C = COUVERTURES[c];
    return carteDepannage(C.nom, [...C.dire.map((t) => [t] as [string]), ...(c === "dommages" ? [[`Franchise : ${euros(franchiseCircuit(prix) * DIFFICULTES[difficulte].casse)}`] as [string]] : [])], manque > 0 ? `Il manque ${euros(manque)}` : p ? euros(p) : "Gratuit", pictoMaison(c === "aucune" ? "✕" : "✓"), () => { if (manque <= 0) puis(c); }, c === "tiers" && manque <= 0);
  }), retour);
}
function partirAuCircuit(id: string, couverture: Couverture) {
  $("depannage").hidden = true;
  chargerCircuit(id, (d) => {
    if (epreuve || sejour || mode !== "carriere" || !garageStore.possede(v.genre, v.fiche.id) || teleportationBloquee()) return;
    solderPolice(); finirService(); sauverPositionCourante(); sauverDecouverte(); noterDegats(); garageStore.garderCarnets(); finirAverse();
    const p = prixCouverture(couverture, prixActif()); if (!garageStore.depenser(p)) couverture = "aucune";
    sejour = { monde: id, couverture }; installerMonde(d); garerAuPaddock(); mettrePause(false); garder();
    dire(`${carteActive.nom} • ${COUVERTURES[couverture].nom}${p ? ` −${euros(p)}` : ""}. Le paddock est au parking et aux stands`, 6);
  });
  $("menu").hidden = true; // choisi, on y va : le menu ne revient que si on le demande
}
/** Le paddock d'un circuit : on y répare, on y fait le plein, on en repart. */
const PADDOCK = { id: "paddock", nom: "Paddock", sorte: "maison" } as unknown as Logement;
/** Garé au paddock, souvent en pente. */
const garerAuPaddock = () => stationnement.garer(v);
const auPaddock = () => sejour !== null && !epreuve && v.vitesse < 1 && !v.chute && carteActive.departs.some((d) => (d.id === "touriste" || d.id === "stands") && Math.hypot(d.x - v.x, d.z - v.z) < 45);
function ouvrirPaddock() {
  const s = sejour; if (!s) return; const fermer = () => { $("depannage").hidden = true; }, cartes: HTMLElement[] = [], manque = v.capaciteReservoir - v.carburant, outils = garageStore.carriere.outils.length;
  if (blesse) { depannerBlesse(); return; }
  if (v.vitesse < 1) reclamerCircuit(Infinity); // on ne quitte pas un accident en rentrant au paddock
  cartes.push(carteDepannage("Rentrer sur l'île", [["Retour chez vous"], ...(aDegats() ? [["Les dégâts ne sont pas réparés"] as [string]] : [])], "Gratuit", pictoMaison("⌂"), () => { fermer(); rentrerSurIle(); }));
  if (manque > v.capaciteReservoir * 0.02) {
    const cout = Math.max(1, Math.round(manque * (v.electrique ? PRIX_ENERGIE.kWh : estDiesel(v) ? PRIX_ENERGIE.gazole : PRIX_ENERGIE.essence) * PLEIN_PADDOCK)), cher = cout > garageStore.credits;
    cartes.push(carteDepannage(v.electrique ? "Recharger" : "Faire le plein", [[v.electrique ? "Borne du paddock" : "Pompe du paddock"]], cher ? `Il manque ${euros(cout - garageStore.credits)}` : euros(cout), balise("b", v.electrique ? "⚡" : "⛽", "taxi"), () => { if (cher || !garageStore.depenser(cout)) return; fairePlein(); messagePanne = false; garder(); ouvrirPaddock(); dire(`${v.electrique ? "Recharge" : "Plein"} −${euros(cout)}`, 2); }));
  }
  for (const a of ATELIERS_PADDOCK[v.genre]) { const g: Garage = { id: `paddock-${a.id}`, nom: `${ENSEIGNES[a.id].nom}`, x: v.x, z: v.z, cap: v.cap, enseigne: a.id, lieu: "", specialite: "Paddock" } as Garage; cartes.push(carteDepannage(ENSEIGNES[a.id].nom, [[a.role], ["Réparation, entretien et pneus"]], "", emblemeGarage(g), () => { fermer(); basculerGarage(true, g); }, immobilise() && a === ATELIERS_PADDOCK[v.genre][0])); }
  if (outils) cartes.push(carteDepannage("Votre outillage", [["Freins, vidange, pneus : les pièces seules"], [`Outils apportés : ${outils}`]], "", pictoMaison("⚒"), () => ouvrirAtelier(PADDOCK)));
  if (regles().assurance && !aDegats() && !accidentPiste.ouvert && s.couverture !== "dommages") cartes.push(carteDepannage("Changer d'assurance", [[`Actuelle : ${COUVERTURES[s.couverture].nom}`]], "", pictoMaison("✓"), () => choisirCouverture(carteActive.nom, (c) => { const p = Math.max(0, prixCouverture(c, prixActif()) - prixCouverture(s.couverture, prixActif())); if (!garageStore.depenser(p)) return; s.couverture = c; garder(); ouvrirPaddock(); }, ouvrirPaddock)));
  vueDepannage("Paddock", `${carteActive.nom} • Portefeuille : ${euros(garageStore.credits)}`, cartes, true);
}
/** Blessé alors qu'on est déjà aux stands : l'hôpital d'abord. */
function depannerBlesse() {
  const c = coutHopital(0, garageStore.credits, joursSoins);
  vueDepannage("Accident grave", "Les secours vous emmènent à l'hôpital.", [carteDepannage("Hôpital, puis retour au paddock", [], euros(c), pictoMaison("+"), () => { garageStore.depenser(c); changerJour(joursSoins); blesse = false; chocGrave = -Infinity; ouvrirPaddock(); }, true)]);
}
/** Retour du circuit : chez soi en carrière, à sa dernière place sur l'île sinon. */
function rentrerSurIle() {
  if (epreuve || !carteActive.circuit) return;
  const carriere = sejour !== null; basculerGrandeCarte(false); sauverPositionCourante(); reprendreGrandeCarte();
  const m = garageStore.carriere.maisons, chez = carriere ? logementsDe(carteActive).find((l) => m.some((x) => x.id === l.id)) ?? appartDe(carteActive) : null;
  if (chez) { placerPoint(chez.x, chez.z, chez.cap); maisonVue = chez; sauverPositionCourante(); }
  mettrePause(false); noterDegats(); dire(chez ? "Vous voilà chez vous" : "Retour sur l'île", 3);
}
/** Sur un circuit, le bouton des missions ouvre le menu de session. */
function nommerBoutonTour() { const b = document.querySelector<HTMLElement>('[data-act="livraisons"]'); if (!b) return; const c = Boolean(circuitIci()); if (c) b.textContent = "Session"; else b.innerHTML = ICONE_MISSIONS; b.title = c ? "Session : véhicule, stands, joueurs (L)" : "Missions (L)"; b.setAttribute("aria-label", c ? "Menu de session" : "Missions"); }

// --- Karts : prêtés partout, et d'office à l'arrivée au karting
function prendreKart(fiche = KART_LOCATION) { if (prendreService(fiche.id, (f) => f.id === fiche.id)) { v.carburant = v.capaciteReservoir; v.tempAv = v.tempAr = 55; } }
/** Applique le nombre et le caractère des autres karts ; une course en cours s'arrête. */
function reglerKarts() {
  if (!(traficActif instanceof TraficKarts)) return;
  courseKart = null; Object.assign(traficActif, { attente: false, allure: reglageKarts.allure, conduite: reglageKarts.conduite, adherence: aides.adherence, livreeJoueur: reglageKarts.livree });
  usagers.forEach((m) => m && retirerModele(m.racine)); usagers = []; provisoires.vider(); frolements.vider(); traficActif.regler(multi.actif ? 0 : reglageKarts.nombre, v.x, v.z); syncUsagers(); garder();
}
/** Départ arrêté : le joueur part en fond de grille. */
function lancerCourse(tours: number) {
  const g = carteActive.circuit?.karting?.grille; if (!g || !(traficActif instanceof TraficKarts)) return;
  prendreKart(); if (!auKart()) return; if (!reglageKarts.nombre) reglageKarts.nombre = 5;
  reglerKarts(); const n = reglageKarts.nombre, p = g[n]; traficActif.aligner(n, g, n); syncUsagers(); placerPoint(p.x, p.z, p.cap, 0); v.carburant = v.capaciteReservoir;
  courseKart = new CourseKart(tours, carteActive.circuit!.points.points.length * carteActive.circuit!.points.pas); mettrePause(false); dire(`Course en ${tours} tours, ${n + 1} karts`, 1.6);
}
const progresKarts = () => traficActif instanceof TraficKarts ? traficActif.pilotes.map((p) => ({ nom: p.rang, progres: p.progres((traficActif as TraficKarts).piste) })) : [];
function suivreCourseKart(dt: number) {
  const c = courseKart, q = carteActive.circuit; if (!c || !q || !(traficActif instanceof TraficKarts)) return;
  const s = projeterCircuit(q.points, v.x, v.z, rangTour).s, autres = progresKarts(), L = c.longueur, e = c.avancer(dt, (((s - q.ligne) % L) + L) % L, autres);
  if (e === "feu") { dire(String(Math.ceil(c.compte)), 0.9); son.choc(0.9, "plastique"); }
  else if (e === "depart") { traficActif.attente = false; dire("Partez !", 1.2); }
  else if (e === "tour") dire(c.tour === c.tours ? "Dernier tour" : `Tour ${c.tour}/${c.tours}`, 1.6);
  else if (e === "fin") { const p = c.place(autres); dire(`Arrivée : P${p}/${autres.length + 1} en ${tempsTexte(c.temps, 2)}`, 7); traficActif.pilotes.forEach((o) => { o.arrive = 1; }); }
}
/** Bloc du menu propre à la piste de karting. */
function menuKarts(bouton: (t: string, on: boolean, f: () => void) => HTMLButtonElement) {
  const k = traficActif instanceof TraficKarts; $("bloc-karts").hidden = !k; if (!k) return; const r = reglageKarts;
  $("karts-nombre").replaceChildren(...[0, 3, 5, 8, 12].map((n) => bouton(n ? String(n) : "Aucun", r.nombre === n, () => { r.nombre = n; reglerKarts(); })));
  $("karts-allure").replaceChildren(...Object.keys(NIVEAUX_KARTS).map((n) => bouton(NIVEAUX_KARTS[n][0], r.allure === n, () => { r.allure = n; reglerKarts(); })));
  $("karts-conduite").replaceChildren(...Object.keys(CONDUITES_KARTS).map((n) => bouton(CONDUITES_KARTS[n][0], r.conduite === n, () => { r.conduite = n; reglerKarts(); })));
  $("karts-info").replaceChildren(balise("span", NIVEAUX_KARTS[r.allure][3]), " ", balise("span", CONDUITES_KARTS[r.conduite][2]));
  $("karts-course").replaceChildren(...TOURS_COURSE.map((n) => bouton(`${n} tours`, courseKart?.tours === n, () => lancerCourse(n))), ...(courseKart ? [bouton("Arrêter la course", false, () => reglerKarts())] : []));
  $("karts-livree").replaceChildren(...LIVREES_KART.map((l, i) => { const b = bouton(String(l.numero), r.livree === i, () => { r.livree = i; if (auKart()) reconstruireVehiculeActif(); if (traficActif instanceof TraficKarts) traficActif.livreeJoueur = i; garder(); }); b.style.borderBottom = `4px solid #${l.fond.toString(16).padStart(6, "0")}`; b.setAttribute("aria-label", `Kart numéro ${l.numero}`); return b; }));
}

// ----- Explorer un lieu réel (bêta) : module lu seulement quand on s'en sert, au bac à sable -----
let exploration: Exploration | null = null, chargeExploration: Promise<Exploration> | null = null, enExploration = false, carteManque = false;
let suitesGlissement: (() => void)[] = [];
function ouvrirExploration() {
  return (chargeExploration ??= import("./carte/explo/session.ts").then((m) => (exploration = m.creerExploration({
    dire, mouille: () => mouille, bac: () => mode === "bac", carte: () => carteActive,
    vehicule: () => ({ x: v.x, y: v.y, z: v.z, cap: v.cap, vitesse: v.vitesse, vx: v.u * Math.sin(v.cap) + v.v * Math.cos(v.cap), vz: -v.u * Math.cos(v.cap) + v.v * Math.sin(v.cap), id: v.fiche.id }),
    preparer: (sauver, monde, nom) => { let mene = false; if (multi.actif && !lieuVoulu) { if (emmener(monde, nom)) { lieuVoulu = monde; mene = true; } else multi.quitter(); } if (sauver) sauverPositionCourante(); annulerChargement(); mettrePause(false); return mene; },
    installer: installerZone,
    abandon: () => { lieuVoulu = null; if (versJoueur) { versJoueur = ""; return; } renoncerMulti(); },
    demiTour: () => { v.placer(v.x, v.z, v.cap + Math.PI, carteActive.lireSol, 0); camera.recaler(); dire("Pas de connexion : demi-tour", 3); },
  }))));
}
function quitterZone() { enExploration = false; lieuCharge = lieuVoulu = null; carteManque = false; suitesGlissement = []; exploration?.quitter(); }
function installerZone(z: ZoneGlissante, x: number, zz: number, cap: number | null, nom: string) {
  mondePose = true; finirService(); rapatrier(); releverMobilier(true); sauverDecouverte();
  z.enJeu = true; const carte: typeof z.carte & Pick<Carte, "circuit" | "touriste" | "enceinte"> = z.carte; carteActive = carte; enExploration = true; couches.length = 0; decorActif = z.decor;
  monde.utiliserDecorProcedural(z.decor); monde.mettrePluie(temporel.ciel, temporel.pluie, true); effets.vider(); debris.vider(); fuites.vider(); noyade = -1;
  courseKart = null; vueKarts?.vider(); vueKarts = null; pointsCircuitSecondaire = null; pilotesPiste = null; spectateurs = null; flaneurs = null;
  campagne.installer(null); secours.installer(null); bus.installer(null);
  // Un circuit posé dans la zone : la circulation publique reste dehors, la piste a ses propres pilotes.
  const publiques = () => (carte.circuit ? carte.routes.filter((r) => !r.piste) : carte.routes); if (carte.circuit) { pointsCircuitSecondaire = carte.circuit.points; pilotesPiste = new TraficCircuit({ points: carte.circuit.points, mouille: () => mouille, cones: () => Boolean(carte.touriste?.enPlace), passage: (k) => (carte.touriste?.bras[k].ouverture ?? 1) > 0.8 }); }
  const reseau = new TraficReseau(publiques(), carte.noeuds); reseau.erreurs = CONDUITES[conduite][1]; reseau.decor = (x, z) => carte.autour(x, z); reseau.relief = (x, z, y) => carte.lireSol(x, z, y).hauteur; traficActif = reseau;
  const passants = () => new Pietons(publiques(), (px, pz) => carte.hauteurSol(px, pz, -1e9), Math.random, (px, pz) => carte.lireBiome(px, pz), carte.autour);
  pietons = passants(); guide = new Guide(publiques()); decouverte = null; itineraire = null; cibleGuide = ""; reprendreRepere();
  livraisons.definirRelais(carte.relais, carte.lieux); reprendreMissions();
  // La zone a glissé : une étape par image, la circulation d'abord, puis les passants, puis le GPS et les missions.
  z.surGlissement = () => {
    suitesGlissement = [
      () => reseau.remplacer(publiques(), carte.noeuds, v.x, v.z),
      () => { const avant = pietons; pietons = passants(); if (avant) pietons.reprendre(avant); },
      () => { guide = new Guide(publiques()); livraisons.glisser(carte.relais); if (itineraire) { cibleGuide = ""; prochainGuide = 0; } },
    ];
  };
  // Région : on reprend où l'on était, sur la piste ou au parking à la place exacte, ailleurs sur la route la plus proche.
  const la = z.greffe?.reprise, exacte = la !== undefined && carte.enceinte!(la.x, la.z, la.y, false), p = z.greffe && !la ? carte.depart() : exacte ? { x, z: zz, cap: la.cap } : carte.recaler(x, zz, la?.y); departTour = z.greffe ? carte.departs.find((d) => d.id === "touriste") ?? null : null; if ((!z.greffe || (la && !exacte)) && cap !== null && Math.cos(p.cap - cap) < 0) p.cap += Math.PI;
  placerPoint(p.x, p.z, p.cap, 0, la?.y);
  reglerCirculation(circulation); demiPlein(); const facture = replacer(v); abandonnerTour();
  traceMonde = [[v.x, v.z]]; suivreEnceinte(true); nommerBoutonTour();
  dire(avecFacture(`${nom} : roulez où vous voulez, la carte suit`, facture), 4); menu();
  lieuCharge = lieuVoulu; lieuVoulu = null; arriverMulti();
  if (multi.actif && multi.p?.salle && lieuCharge === multi.p.salle.monde) { placerDepart(!la && departTour || { id: "lieu", nom, zone: nom, x: p.x, z: p.z, cap: p.cap }); $("depannage").hidden = true; ambianceMulti(multi.p.salle, true); serrerDepart(); mettrePause(false); if (versJoueur) { const id = versJoueur; versJoueur = ""; queueMicrotask(() => retrouverJoueur(id)); } }
  else if (exploMulti) { exploMulti = false; queueMicrotask(() => ouvrirMulti()); } // la zone n'est à nous qu'une fois cette pose finie
}

function chargerMondeMemo(m: MondeMemo) {
  activerMonde(m.graine, m.id, m.nom, { reprendrePos: true });
}

function activerPiste() {
  multi.quitter();
  annulerChargement();
  if (carteActive.estPiste && mondePose) return dire("Vous êtes déjà sur la piste d'essai");
  mondePose = true;
  finirService(); rapatrier(); sauverPositionCourante(); releverMobilier(true); quitterZone();
  sauverDecouverte();
  pietons = flaneurs = null; spectateurs = null; campagne.installer(null);
  guide = null; decouverte = null; itineraire = null; cibleGuide = ""; repere = null;
  releverMobilier(true); decorActif = null;
  carteActive = cartePiste; secours.installer(null); bus.installer(null);
  monde.utiliserPiste();
  effets.vider();
  debris.vider(); fuites.vider(); noyade = -1;
  courseKart = null; vueKarts?.vider(); vueKarts = null; traficActif = traficPiste;
  pointsCircuitSecondaire = pointsCircuitPiste(PISTE, LARGEUR_PISTE);
  pilotesPiste = new TraficCircuit({ points: pointsCircuitSecondaire, mouille: () => mouille, decor: (x, z) => carteActive.autour(x, z) });
  livraisons.definirRelais(cartePiste.relais);
  reprendreMissions();
  departTour = null; placerDepart();
  reglerCirculation(circulation);
  demiPlein();
  const facture = replacer(v);
  abandonnerTour();
  traceMonde = [[v.x, v.z]]; nommerBoutonTour();
  dire(avecFacture(cartePiste.nom, facture), facture ? 4 : 1.8);
  menu();
}

// Initialisation du monde en fin de fichier.

function changerVehicule(w: Vehicule) {
  if (w === v || proposerDepannage()) return;
  if (secours.encours || bus.encours) return dire("Terminez ou abandonnez d'abord la mission en cours", 2.2);
  if (service) { finirService(); if (v.genre === w.genre) return; w = v === moto ? voiture : moto; }
  if (!pret && !garageStore.possede(w.genre, w.fiche.id)) {
    // L'autre véhicule en mémoire vient peut-être du bac à sable : on prend celui du garage
    const k = garageStore.parc.find((p) => p.genre === w.genre);
    if (k) { if (k.genre === "moto") selectionnerMoto(k.id); else selectionnerVoiture(k.id); return; }
    dire(`Vous n'avez pas encore de ${w.genre}`, 1.8);
    return;
  }
  const x = v.x, z = v.z, y = v.y;
  v = w; if (garageStore.illimite) reparerVehicule(w);
  v.altitudeBase = carteActive.altitudeBase;
  syncCargaison();
  if (carteActive.estPiste) placer(projeter(x, z)?.index ?? 0);
  else {
    const rec = carteActive.recaler(x, z, y);
    placerPoint(rec.x, rec.z, rec.cap, 0, rec.y);
  }
  abandonnerTour(); garder(); dire(`${v.fiche.nom} (${v.fiche.architecture})`);
}

function selectionnerMoto(id: string, refaire = false) {
  const base = motoParId(id);
  if (moto.fiche.id === base.id && v === moto && !refaire) return;
  const x = v.x, z = v.z, y = v.y, facture = (rapatrier(), quitterVehicule(moto));
  retirerModele(modeleMoto.racine); modeleMoto.dispose();
  moto = new Moto(ficheMotoPrep(base.id)); moto.carburant = moto.capaciteReservoir * DEMI_PLEIN;
  moto.degats = degatsMoto;
  moto.aides = aides;
  moto.consoFacteur = CONSOS[consoCle][1];
  modeleMoto = new ModeleMoto(moto.fiche).allegerOmbre();
  monde.scene.add(modeleMoto.racine);
  v = moto; retrouverDegats(moto);
  syncCargaison();
  if (carteActive.estPiste) placer(projeter(x, z)?.index ?? 0);
  else {
    const rec = carteActive.recaler(x, z, y);
    placerPoint(rec.x, rec.z, rec.cap, 0, rec.y);
  }
  abandonnerTour(); garder(); dire(avecFacture(`${base.nom} (${base.architecture})`, facture), facture ? 4 : 1.8);
}

function selectionnerVoiture(id: string, refaire = false) {
  const base = voitureParId(id);
  if (voiture.fiche.id === base.id && v === voiture && !refaire) return;
  const x = v.x, z = v.z, y = v.y, facture = (rapatrier(), quitterVehicule(voiture));
  retirerModele(modeleVoiture.racine); modeleVoiture.liberer();
  voiture = new Voiture(ficheVoiturePrep(base.id)); voiture.carburant = voiture.capaciteReservoir * DEMI_PLEIN; rendreCharge(CHARGE_NEUVE);
  voiture.aides = aides;
  voiture.consoFacteur = CONSOS[consoCle][1];
  voiture.degats = degatsVoiture;
  modeleVoiture = modelerVoiture(voiture);
  ombreVoiture.reglerTaille(voiture.fiche.largeur * 1.14, voiture.fiche.longueur * 1.07);
  monde.scene.add(modeleVoiture.racine);
  v = voiture; retrouverDegats(voiture);
  syncCargaison();
  if (carteActive.estPiste) placer(projeter(x, z)?.index ?? 0);
  else {
    const rec = carteActive.recaler(x, z, y);
    placerPoint(rec.x, rec.z, rec.cap, 0, rec.y);
  }
  abandonnerTour(); garder(); dire(avecFacture(`${base.nom} (${base.architecture})`, facture), facture ? 4 : 1.8);
}

/** Réapplique instantanément la préparation (pièces + peinture/jantes/aileron) sans déplacer le véhicule. */
function reconstruireVehiculeActif() {
  const x = v.x, z = v.z, cap = v.cap;
  const ratioCarb = v.carburant / Math.max(0.1, v.capaciteReservoir), charge = voiture.batterie;
  if (v === moto) {
    retirerModele(modeleMoto.racine); modeleMoto.dispose();
    moto = new Moto(ficheMotoPrep(moto.fiche.id));
    moto.degats = degatsMoto;
    moto.aides = aides;
    moto.consoFacteur = CONSOS[consoCle][1];
    moto.altitudeBase = carteActive.altitudeBase;
    moto.carburant = moto.capaciteReservoir * ratioCarb;
    moto.placer(x, z, cap, lireVu, 0); stationnement.garer(moto);
    modeleMoto = new ModeleMoto(moto.fiche).allegerOmbre();
    modeleMoto.appliquerDegats(degatsMoto.total);
    monde.scene.add(modeleMoto.racine);
    v = moto;
  } else {
    retirerModele(modeleVoiture.racine); modeleVoiture.liberer();
    voiture = new Voiture(ficheVoiturePrep(voiture.fiche.id));
    voiture.aides = aides;
    voiture.consoFacteur = CONSOS[consoCle][1];
    voiture.degats = degatsVoiture;
    voiture.altitudeBase = carteActive.altitudeBase;
    voiture.carburant = voiture.capaciteReservoir * ratioCarb; rendreCharge(charge);
    voiture.placer(x, z, cap, lireVu, 0); stationnement.garer(voiture);
    modeleVoiture = modelerVoiture(voiture);
    modeleVoiture.montrerDegats(degatsVoiture, voiture.fiche.largeur, voiture.fiche.longueur);
    monde.scene.add(modeleVoiture.racine);
    v = voiture;
  }
  syncCargaison();
}

let finMessage = 0, hautDroite = 0;
/** Jauge affichée roue avant levée : curseur = cabrage, vert = zone à tenir, rouge = derrière le point d'équilibre. */
const jaugeWheeling = $("jauge-wheeling");
function montrerJaugeWheeling() {
  const cabre = v === moto ? moto.tangage - moto.penteLong : 0, voir = v === moto && !moto.chute && moto.chargeAv <= 0 && cabre > 0.08 && moto.u > 1;
  if (jaugeWheeling.hidden === voir) jaugeWheeling.hidden = !voir;
  if (!voir) return;
  const eq = moto.pointEquilibre, [bas, haut] = zoneVerte(eq), pc = (x: number) => String(Math.round(Math.min(1, x / 1.15) * 100));
  for (const [nom, x] of [["--a", bas], ["--b", haut], ["--c", eq + 0.03], ["--x", cabre]] as const) jaugeWheeling.style.setProperty(nom, pc(x));
}
/** Le message suit la mini-carte, dont la taille et la place changent avec l'écran, la vue et le nombre de lignes dessous. */
/** Commandes et panneaux affichés par-dessus la route, en pixels de la toile. Relevé quatre fois par seconde seulement : mesurer la page coûte. */
const SURIMPRESSION = "#voyant-drapeau, #session, #multi-hud, #retro-cadre, #tactile button, #tactile .curseur-dir, #tactile .curseur-gaz, #energie, #voyants, #epreuve-hud, #jauge-wheeling, #charge, body > #btn-menu, body > #btn-plein, body > #btn-livraisons, body > #btn-garage";
/** Rétroviseur virtuel à l'écran : en conduite seulement. */
const retroVoulu = () => retros.virtuel && style !== "fluide" && !pause && !camera.libre && !camera.cible && !carteOuverte && !panneauOuvert();
/** Vue de l'arrière, si un rétroviseur la montre. */
function vueArriere() {
  const modele = v === moto ? modeleMoto : modeleVoiture;
  const dedans = retros.glaces && style !== "fluide" && camera.interieure && (camera.vue === 2 || v === moto), cle = camera.vue === 2 ? "oeil" : "guidon", o = modele.repereCaisse.userData[cle] as number[] | undefined;
  retroviseurs.poser(modele.racine, modele.repereCaisse, dedans && Array.isArray(o) ? o : null);
  if (!(dedans && retroviseurs.glaces) && !placeRetro) { if (!retros.glaces && !retros.virtuel || style === "fluide") retroviseurs.eteindre(); return null; }
  return () => retroviseurs.calculer(rendu.gl, monde.scene, reglageRetro(style, choixRetro), modele.repereCaisse, v.gabarit.demiLongueur + 0.25, v === moto ? 1.15 : Math.min(1.6, voiture.fiche.visuel.hauteur * 0.8), !camera.interieure, (c, p, f) => monde.vueCourte(c, p, f));
}
let releve = 0, placeRetro: Zone | null = null, placeDefi: Zone | null = null, placeMessage: Zone | null = null, placeCharge: Zone | null = null;
const occupesSauf = (...ids: string[]) => [...Object.entries(hud.zones).filter(([n]) => !ids.includes(n)).map(([, z]) => z), ...hud.occupes.filter((o) => !ids.includes(o.id))];
const ecranLibre = () => ({ w: innerWidth, h: innerHeight });
function releverSurimpression(t: number) {
  if (t < releve) return; releve = t + 250;
  const h = $("hud").getBoundingClientRect(), defi = $("epreuve-hud"); hud.occupes = [];
  for (const e of document.querySelectorAll<HTMLElement>(SURIMPRESSION)) { const r = e.getBoundingClientRect(); if (r.width && r.height) hud.occupes.push({ id: e.id, x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }); }
  // Entrée du garage et gonfleur : en bas, au milieu, au-dessus du compteur et des commandes. Dégâts, défi et messages s'écartent de lui, pas l'inverse.
  const bg = $("btn-garage");
  if (!bg.hidden) {
    const w = bg.offsetWidth, k = bg.offsetHeight, X = [(innerWidth - w) / 2, 12, innerWidth - w - 12], l = X.map((x) => monter({ x, y: innerHeight - k - (entrees.mobile.actif ? 30 : 18) - h.top, w, h: k }, occupesSauf("btn-garage", "epreuve-hud", "degats"), innerHeight * 0.35)).filter((z) => z !== null);
    // Le plus bas l'emporte ; à hauteur voisine, le milieu.
    const z = l.reduce<Zone | null>((m, q) => (m && m.y >= q.y - 60 ? m : q), null) ?? { x: X[0], y: innerHeight * 0.45, w, h: k };
    bg.style.top = `${Math.round(h.top + z.y)}px`; bg.style.left = `${Math.round(h.left + z.x)}px`;
    const o = hud.occupes.find((q) => q.id === "btn-garage"); if (o) Object.assign(o, z);
  }
  // Rétroviseur virtuel : au milieu en haut, sous les boutons ; plus petit si la place manque, et caché plutôt que posé sur autre chose ou trop bas.
  const cadre = $("retro-cadre"), pris = occupesSauf("retro-cadre", "epreuve-hud", "degats", "btn-garage", "charge"); placeRetro = null;
  if (retroVoulu()) for (const k of innerWidth < innerHeight ? [0.44, 0.38, 0.33] : [0.25, 0.21, 0.18]) {
    const w = Math.round(Math.min(innerWidth * k, 400)), H = Math.round(w / RAPPORT_VIRTUEL), libre = [0.5, 0.44, 0.56, 0.38, 0.62].map((x) => descendre({ x: Math.round(innerWidth * x - w / 2), y: 8, w, h: H }, pris, innerHeight * 0.5)).filter((z) => z !== null);
    if (libre.length) { placeRetro = libre.reduce((a, b) => (b.y < a.y - 12 ? b : a)); break; }
  }
  cadre.hidden = !placeRetro;
  if (placeRetro) {
    Object.assign(cadre.style, { left: `${Math.round(h.left + placeRetro.x)}px`, top: `${Math.round(h.top + placeRetro.y)}px`, width: `${placeRetro.w}px`, height: `${placeRetro.h}px` });
    hud.occupes = [...hud.occupes.filter((o) => o.id !== "retro-cadre"), { id: "retro-cadre", ...placeRetro }];
  } else hud.occupes = hud.occupes.filter((o) => o.id !== "retro-cadre");
  // Voyant de drapeau : en haut au milieu, sous les boutons et le rétroviseur.
  const fanion = $("voyant-drapeau");
  if (!fanion.hidden) {
    const w = fanion.offsetWidth, k = fanion.offsetHeight, pris = occupesSauf("voyant-drapeau", "epreuve-hud", "degats", "btn-garage", "charge"), l = [0.5, 0.42, 0.58, 0.34, 0.66].map((x) => descendre({ x: Math.round(innerWidth * x - w / 2), y: 10, w, h: k }, pris, innerHeight * 0.5)).filter((z) => z !== null);
    const z = l.length ? l.reduce((a, b) => (b.y < a.y - 12 ? b : a)) : { x: (innerWidth - w) / 2, y: 10, w, h: k }; fanion.style.top = `${Math.round(h.top + z.y)}px`; fanion.style.left = `${Math.round(h.left + z.x)}px`;
    hud.occupes = [...hud.occupes.filter((o) => o.id !== "voyant-drapeau"), { id: "voyant-drapeau", ...z }];
  }
  // Le défi en cours reste au milieu, sous les boutons ; il descend sous ce qui occupe déjà la place.
  const haut = entrees.mobile.actif || !$("tactile").hidden ? 52 : 12, carteCharge = $("charge");
  if (defi.hidden) placeDefi = null; else {
  const w = defi.offsetWidth;
  placeDefi = placerZone([(innerWidth - w) / 2, 62, 8].map((x) => ({ x, y: haut, w, h: defi.offsetHeight })), occupesSauf("epreuve-hud", "degats", "charge"), ecranLibre());
  defi.style.top = `${Math.round(h.top + placeDefi.y)}px`; defi.style.left = `${Math.round(h.left + placeDefi.x + w / 2)}px`;
  // Le relevé date d'avant ce déplacement : les messages s'écartent de la nouvelle place, pas de l'ancienne.
  const releveDefi = hud.occupes.find((o) => o.id === "epreuve-hud"); if (releveDefi) Object.assign(releveDefi, placeDefi);
  }
  if (carteCharge.hidden) { placeCharge = null; return; }
  const lc = carteCharge.offsetWidth; placeCharge = placerZone([(innerWidth - lc) / 2, innerWidth * 0.56 - lc / 2, innerWidth - lc - 12, 8].map((x) => ({ x, y: haut, w: lc, h: carteCharge.offsetHeight })), occupesSauf("charge"), ecranLibre(), placeCharge);
  carteCharge.style.top = `${Math.round(h.top + placeCharge.y)}px`; carteCharge.style.left = `${Math.round(h.left + placeCharge.x)}px`;
  const releveCharge = hud.occupes.find((o) => o.id === "charge"); if (releveCharge) Object.assign(releveCharge, placeCharge);
}
function placerMessage() {
  const h = $("hud").getBoundingClientRect(), z = hud.zoneMinimap, m = $("message"); if (!z.h) return;
  const s = document.documentElement.style, vus = $("voyants"); let y = h.top + hud.basMinimap;
  // Téléphone tenu droit : quelques boutons descendent sous la mini-carte, on passe dessous.
  if (innerWidth < innerHeight) for (const b of document.querySelectorAll<HTMLElement>(".tactile-haut .tactile-secours, #btn-plein-tactile, #btn-pivoter")) { const r = b.getBoundingClientRect(); if (r.height && r.left < h.left + z.x + z.w && r.bottom > y - 4) y = r.bottom + 6; }
  // Le bouton des aides prend la première place ; voyants et messages se rangent dessous, rangée dépliée comprise.
  const panneau = $("panneau-aides"); s.setProperty("--aides-y", `${Math.round(y)}px`); if (panneau.offsetHeight) y += panneau.offsetHeight + 6;
  s.setProperty("--message-x", `${Math.round(h.left + z.x)}px`); s.setProperty("--message-l", `${Math.round(z.w)}px`); s.setProperty("--voyants-y", `${Math.round(y)}px`);
  // Vue embarquée ou petit écran : cartouche réduit à la largeur de la mini-carte, pour laisser la route et le montant du pare-brise dégagés.
  m.classList.toggle("serre", camera.interieure || innerHeight < 560 || innerWidth < 620);
  if (!m.offsetHeight || !m.textContent) return;
  // Sous les voyants, sinon à leur droite, sinon à côté de la mini-carte : jamais sur une commande ni sur les dégâts.
  const x0 = z.x, bas = y - h.top, cote = vus.hidden ? 0 : vus.offsetWidth + 8, pris = occupesSauf();
  const ranger = (largeur: string) => {
    m.style.maxWidth = largeur;
    const w = m.offsetWidth, mh = m.offsetHeight;
    return placerZone([[x0, bas + (vus.hidden ? 0 : vus.offsetHeight + 6)], [x0 + cote, bas], [x0 + z.w + 8, z.y], [(innerWidth - w) / 2, 60], [innerWidth * 0.55, 60]].map(([x, y]) => ({ x, y, w, h: mh })), pris, ecranLibre(), placeMessage);
  };
  // Pas de place à la largeur habituelle : un cartouche plus large est aussi moins haut, et se glisse là où l'autre ne tenait pas.
  const libre = (q: Zone) => !pris.some((o) => chevauche(q, o, 3));
  let q = ranger(m.style.maxWidth);
  if (!libre(q)) for (const largeur of ["", "150px", "180px", "220px"]) if (libre(q = ranger(largeur))) break;
  if (!libre(q)) q = ranger("");
  placeMessage = q;
  m.style.left = `${Math.round(h.left + placeMessage.x)}px`; m.style.top = `${Math.round(h.top + placeMessage.y)}px`;
}
/** Départ canon annoncé prêt : dit une fois par départ. */
let canonDit = false, finCanon = 0;
function dire(t: string, duree = 1.8, temoin?: Temoin, niveau?: Niveau) {
  const m = $("message");
  ecrireMessage(m, t, temoin, niveau); m.style.maxWidth = ""; placerMessage();
  m.classList.add("vu");
  finMessage = performance.now() + duree * 1000;
  resteMessage = 0;
}
/** Nouvelle version du jeu : l'avis reste deux minutes de jeu à l'écran. Tout autre message passe devant, puis il revient. */
const AVIS_VERSION = 120; let avisVersion = { texte: "", reste: 0 };
const annoncerVersion = (texte: string) => { avisVersion = { texte, reste: AVIS_VERSION }; };
function suivreAvis(dt: number) {
  if (avisVersion.reste <= 0 || pause || finMessage || resteMessage) return; const m = $("message");
  if ((avisVersion.reste -= dt) <= 0) { m.classList.remove("vu"); return; }
  if (m.textContent !== avisVersion.texte) ecrireMessage(m, avisVersion.texte); m.classList.add("vu"); placerMessage();
}
/** Un message de conduite attend la fermeture de la grande carte : il couvrirait ses boutons. Ceux qui répondent à un appui sur la carte passent en bas (style.css). */
let resteMessage = 0;
function suspendreMessage(suspendre: boolean) {
  const m = $("message"), t = performance.now();
  if (suspendre && finMessage > t) { resteMessage = finMessage - t; finMessage = 0; m.classList.remove("vu"); }
  else if (!suspendre && resteMessage) { finMessage = t + resteMessage; resteMessage = 0; m.classList.add("vu"); placerMessage(); }
}

/** Appel à reprendre le volant : il s'efface dès que le conducteur répond, sans attendre la fin de sa durée. */
let finAppel = 0;
function appelerMains(t: string, duree: number, niveau?: Niveau) { dire(t, duree, "volant", niveau); finAppel = finMessage; }
function effacerAppel() { if (finAppel && finMessage === finAppel) { $("message").classList.remove("vu"); finMessage = 0; } finAppel = 0; }
/** La commande de direction est tenue : doigt sur le curseur, touche ou stick, même à peine poussé. L'inclinaison du téléphone, elle, bouge toujours un peu et ne prouve rien. */
const doigtVolant = () => entrees.mobile.actif && entrees.mobile.dirCurseur !== null || !(entrees.mobile.actif && entrees.mobile.utiliseAccelero) && Math.abs(entrees.commandes.direction) > 0.02;

// --- Grande carte interactive
function basculerGrandeCarte(ouvrir?: boolean) {
  carteOuverte = ouvrir ?? !carteOuverte;
  $("grande-carte").hidden = !carteOuverte;
  if (carteOuverte) {
    suspendreMessage(true);
    $("carte-titre").textContent = decouverte && !carteActive.estPiste && !carteActive.circuit ? `${carteActive.nom} — ${Math.round(decouverte.part * 100)} % des routes découvertes` : carteActive.nom;
    adapterCalques(); fermerLieux(); $("carte-direct").textContent = circuitIci() ? "Stands" : v.genre === "moto" ? "Garage moto le plus proche" : "Garage BD le plus proche"; $("carte-direct").hidden = epreuve !== null || !garageDirect(carteActive, v.genre, v.x, v.z);
    const b = $("carte-circuit"); b.hidden = epreuve !== null || enService() || (!carteActive.circuit && carteActive.id !== MONDES_PRETS[0].id); b.textContent = carteActive.circuit ? "Rentrer sur l'île" : "Aller au circuit"; b.classList.toggle("vers-circuit", !carteActive.circuit); $("carte-temps").hidden = !carteActive.circuit;
    rendreLegende(); dessinerCarte();
  } else {
    teleporterDepuisCarte = null;
    suspendreMessage(false);
  }
}

/** Bac à sable seulement : l'appui sur la carte téléporte, ou pose un repère comme en mode carrière. */
let carteTeleporte = true;
const teleportationPermise = () => mode === "bac" || sejour !== null || carteActive.estPiste;
function dessinerCarte() {
  teleporterDepuisCarte = dessinerGrandeCarte($("canvas-grande-carte") as HTMLCanvasElement, carteActive, v, multi.actif ? [...tousUsagers, ...pointsMulti()] : tousUsagers, traceMonde, enService() ? enMission() : livraisons.actives, itineraire, decouverte, repere, zonesCarte());
  const tele = teleportationPermise() && carteTeleporte;
  $("carte-aide").textContent = tele ? "Appui : se téléporter • molette ou pincement : agrandir • glisser ou flèches : déplacer" : repere ? "Glissez le repère pour le déplacer, touchez-le pour l'effacer" : "Appui : poser un repère, le GPS y mène • molette ou pincement : agrandir • glisser ou flèches : déplacer";
  $("carte-effacer").hidden = !repere; montrerFleches();
  $("carte-clic").hidden = !teleportationPermise() || carteActive.estPiste;
  $("carte-clic").textContent = carteTeleporte ? "Poser un repère" : "Se téléporter";
}
/** Pompes ou bornes : la carte montre d'abord ce qui sert au véhicule en main ; la légende garde le dernier mot. */
let calquesDe = "";
function adapterCalques() {
  const cle = `${v.genre}:${v.fiche.id}`; if (cle === calquesDe) return; calquesDe = cle;
  calquesVisibles.stations = aReservoir(v); calquesVisibles.bornes = aPrise(v);
}
/** Légende de la carte : chaque bouton montre ou cache un genre de lieu. */
function rendreLegende() {
  const l = ciblesDe(carteActive);
  $("carte-legende").replaceChildren(...(Object.keys(CALQUES) as Calque[]).filter((k) => l[k].length).map((k) => {
    const b = document.createElement("button"), i = document.createElement("i"); b.type = "button"; b.style.setProperty("--teinte", CALQUES[k].teinte);
    b.setAttribute("aria-pressed", String(calquesVisibles[k])); b.append(i, `${CALQUES[k].nom} (${l[k].length})`);
    b.onclick = () => { calquesVisibles[k] = !calquesVisibles[k]; b.setAttribute("aria-pressed", String(calquesVisibles[k])); dessinerCarte(); };
    return b;
  }));
}
const lieuxConnus = () => [...carteActive.stations, ...(carteActive.bornes ?? []), ...carteActive.garages, ...(carteActive.concessions ?? []), ...(carteActive.parcs ?? []), ...carteActive.relais, ...carteActive.lieux, ...carteActive.departs];
const repereEn = (x: number, z: number) => poserRepere(x, z, rayonCarte($("canvas-grande-carte") as HTMLCanvasElement, 16), lieuxConnus(), (a, b) => carteActive.recaler(a, b));
surDeplacementRepere((x, z) => changerRepere(repereEn(x, z)));
$("carte-temps").onclick = () => { basculerGrandeCarte(false); montrerTemps({ circuit: carteActive.id }, () => { $("depannage").hidden = true; }); };
$("ouvrir-temps").onclick = () => { $("menu").hidden = true; montrerTemps({}, () => { $("depannage").hidden = true; $("menu").hidden = false; menu(); }); };
$("carte-circuit").onclick = () => { if (carteActive.circuit) rentrerSurIle(); else allerAuCircuit(); };
$("carte-effacer").onclick = () => changerRepere(null);
$("carte-clic").onclick = () => { carteTeleporte = !carteTeleporte; dessinerCarte(); };

/** Se téléporter avec un colis ou un client à bord livrerait la mission sans rouler. */
/** La police est aux trousses du joueur : garages, stations, bornes, concessions, logements et missions attendent. */
const traque = () => police.patrouille.engagee;
const direTraque = () => dire(parForce("Pas pendant une poursuite : semez la police ou arrêtez-vous"), 2.4);
let refusDit = false;
/** Arrêté devant un service pendant une poursuite : on dit une fois pourquoi rien ne s'ouvre. */
function suivreRefus() {
  if (!traque() || v.vitesse > 1) { refusDit = false; return; }
  const pres = (l: readonly { x: number; z: number }[] | undefined, r: number) => (l ?? []).some((q) => Math.hypot(q.x - v.x, q.z - v.z) < r);
  if (!refusDit && (pres(carteActive.garages, RAYON_GARAGE) || pres(carteActive.stations, 12) || (carteActive.bornes ?? []).some((b) => pres(b.places, 4)))) { refusDit = true; direTraque(); }
}
function teleportationBloquee(): boolean {
  if (traque()) { direTraque(); return true; }
  if (epreuve) { dire("Pas de téléportation pendant une épreuve", 2); return true; }
  if (sejour && (v.chute || v.panneSeche || immobilise() || blesse)) { if (carteOuverte) basculerGrandeCarte(false); mettrePause(false); return depannerCircuit(); }
  // Véhicule hors service : il faut d'abord le faire remorquer.
  if (garageStore.perte || devisDepannage().length) { if (carteOuverte) basculerGrandeCarte(false); mettrePause(false); return proposerDepannage(); }
  if (!livraisons.aBord) return false;
  dire("Mission à bord : terminez-la ou abandonnez-la avant de vous téléporter", 2.8);
  return true;
}

$("fermer-carte").onclick = () => basculerGrandeCarte(false);
$("carte-plus").onclick = () => cadrerVue(1.8); $("carte-moins").onclick = () => cadrerVue(1 / 1.8); $("carte-tout").onclick = () => cadrerVue(0); $("carte-moi").onclick = () => cadrerVue(1, v);
addEventListener("keydown", (e) => {
  if (!carteOuverte || e.ctrlKey || e.metaKey) return;
  if (e.key === "+" || e.key === "=") cadrerVue(1.5); else if (e.key === "-") cadrerVue(1 / 1.5); else if (e.key === "0") cadrerVue(0);
});
const montrerFleches = () => { $("carte-fleches").hidden = !carteAgrandie(); };
surCadrage.suite = montrerFleches;
// Carte agrandie : flèches à l'écran (tenues, elles continuent), flèches ou ZQSD au clavier, stick droit et gâchettes à la manette.
const TOUCHES_CARTE: Readonly<Record<string, [number, number]>> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
addEventListener("keydown", (e) => { const t = TOUCHES_CARTE[e.code]; if (!carteOuverte || !t || e.ctrlKey || e.metaKey || !carteAgrandie()) return; e.preventDefault(); deplacerVue(t[0] * 0.08, t[1] * 0.08); });
for (const b of $("carte-fleches").querySelectorAll<HTMLButtonElement>("[data-dx]")) {
  const [dx, dz] = [Number(b.dataset.dx), Number(b.dataset.dz)]; let tenu = 0, glisse = false; const fin = () => { cancelAnimationFrame(tenu); tenu = 0; };
  b.onclick = () => { if (!glisse) deplacerVue(dx * 0.2, dz * 0.2); glisse = false; };
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); glisse = false; const t0 = performance.now(); let avant = t0; const suite = (t: number) => { if (t - t0 > 280) { glisse = true; deplacerVue(dx * 0.0007 * (t - avant), dz * 0.0007 * (t - avant)); } avant = t; tenu = requestAnimationFrame(suite); }; tenu = requestAnimationFrame(suite); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = fin;
}
$("carte-centre").onclick = () => { const r = $("canvas-grande-carte").getBoundingClientRect(); choisirSurCarte(r.left + r.width / 2, r.top + r.height / 2); };
($("canvas-grande-carte") as HTMLCanvasElement).onclick = (e) => choisirSurCarte(e.clientX, e.clientY);
/** Appui en un point de l'écran : repère, fiche d'un lieu ou téléportation. */
function choisirSurCarte(px: number, py: number) {
  if (!teleporterDepuisCarte) return;
  const { x, z } = teleporterDepuisCarte(px, py), toile = $("canvas-grande-carte") as HTMLCanvasElement, metre = rayonCarte(toile, 1);
  // Repère GPS touché : il s'efface, même posé sur un lieu.
  const surRepere = repere && !epreuve && (!teleportationPermise() || !carteTeleporte) && Math.hypot(repere.x - x, repere.z - z - 14 * metre) < 18 * metre;
  // Un lieu sous le doigt : sa fiche s'ouvre, plutôt que d'agir juste à côté.
  const la = surRepere || epreuve ? [] : lieuxSurCarte(toile, px, py);
  if (la.length) { ficheLieux(la, () => agirIci(x, z, true)); return; }
  if (!$("carte-lieux").hidden) { fermerLieux(); return; }
  agirIci(x, z);
}
/** Action de la carte en un point précis : téléportation, pose ou effacement du repère. */
function agirIci(x: number, z: number, exact = false) {
  if (!teleportationPermise() || (!carteActive.estPiste && !carteTeleporte)) {
    if (epreuve) { dire("Pas de repère pendant une épreuve", 1.6); return; }
    const m = rayonCarte($("canvas-grande-carte") as HTMLCanvasElement, 1);
    if (repere && Math.hypot(repere.x - x, repere.z - z - 14 * m) < 18 * m) { changerRepere(null); return; }
    changerRepere(exact ? poserRepere(x, z, 0, [], (a, b) => carteActive.recaler(a, b)) : repereEn(x, z)); dire(`GPS : ${repere?.nom ?? ""}${itineraire ? `, ${(itineraire.longueur / 1000).toFixed(1).replace(".", ",")} km` : ""}`, 2.2);
    return;
  }
  if (teleportationBloquee()) return;
  // Lieu réel, hors des tuiles présentes : la carte s'ouvre là-bas d'abord, puis le véhicule s'y pose.
  if (enExploration && exploration && lieuCharge && !exploration.charge(x, z)) { lieuVoulu = lieuCharge; multi.proteger(true); basculerGrandeCarte(false); const q = carteActive.enceinte?.(x, z, 1e4, false) ? carteActive.recaler(x, z) : { x, z, cap: v.cap }; void exploration.allerEn(q.x, q.z, q.cap, carteActive.nom); return; }
  const rec = carteActive.recaler(x, z);
  placerPoint(rec.x, rec.z, rec.cap, 0, rec.y);
  const facture = sejour ? "" : replacer(v);
  basculerGrandeCarte(false);
  mettrePause(false);
  dire(avecFacture(`Téléporté : ${carteActive.zoneEn(rec.x, rec.z)}`, facture), facture ? 4 : 2);
}
/** Vue reculée devant un garage ou une concession ; la vue d'avant revient au départ (vueArrivee.ts). */
const arrivee = new VueArrivee(), moinsAnime = matchMedia("(prefers-reduced-motion: reduce)");
addEventListener("keydown", (e) => { if (!e.repeat) camera.interrompre(); }, true);
/** `mode` : « saut » après une téléportation (le mouvement part de l'enseigne), « roule » à l'arrêt (il part de la vue du joueur), « fixe » sous un menu. */
function montrerLieu(l: Destination, mode: "saut" | "roule" | "fixe", avant?: EtatVue) {
  const garage = carteActive.garages.find((g) => g.x === l.x && g.z === l.z), concession = [...(carteActive.concessions ?? []), ...(carteActive.parcs ?? [])].find((c) => c.x === l.x && c.z === l.z);
  if ((!garage && !concession) || camera.cible) return;
  const g = v.gabarit, pose = { x: v.x, z: v.z, cap: v.cap, dl: g.demiLargeur, dL: g.demiLongueur, haut: 1.5 };
  const c = cadrer(garage ? { garage } : { concession: concession! }, pose, carteActive, innerWidth / Math.max(1, innerHeight)), t = mode === "fixe" ? 0 : arrivee.duree(`${carteActive.id}:${(garage ?? concession!).id}`, moinsAnime.matches);
  arrivee.arriver(camera, c, v.x, v.z, avant, t ? departMouvement(c, mode === "roule" ? camera.poseActuelle(12) : null, solVu) : null, t);
}
/** Pose le véhicule à l'arrêt sur l'aire du lieu, dans l'axe, prêt à ouvrir le garage. */
function teleporterA(l: Destination) {
  if (teleportationBloquee()) return;
  const g = v.gabarit, p = pointArrivee(l, carteActive, tousUsagers, g.demiLargeur, g.demiLongueur);
  arrivee.oublier(camera); const avant = camera.lireEtat();
  placerPoint(p.x, p.z, p.cap, 0, p.y);
  // Pas de menu d'office : on arrive sur la vue d'ensemble, un bouton permet d'entrer.
  concessionVisitee = vendeurSous(p.x, p.z);
  const facture = sejour ? "" : replacer(v);
  basculerGrandeCarte(false); mettrePause(false); montrerLieu(l, "saut", avant); garageVu = garageProche(v.x, v.z, carteActive.garages)?.garage ?? null;
  dire(avecFacture(`Téléporté : ${l.nom}`, facture), facture ? 4 : 2);
}
function guiderVers(l: Destination) {
  if (epreuve) { dire("Pas de repère pendant une épreuve", 1.6); return; }
  fermerLieux(); changerRepere({ x: l.x, z: l.z, nom: l.nom });
  dire(`GPS : ${l.nom}${itineraire ? `, ${(itineraire.longueur / 1000).toFixed(1).replace(".", ",")} km` : ""}`, 2.2);
}
function fermerLieux() { $("carte-lieux").hidden = true; $("carte-proches").setAttribute("aria-expanded", "false"); }
/** Rangée d'un lieu : nom, distance, et ce qu'on peut faire (téléportation si elle est permise, GPS toujours, hors piste). */
function rangeeLieu(l: Cible): HTMLElement {
  const d = document.createElement("div"), n = balise("span", l.nom), s = balise("small", texteDistance(Math.hypot(l.x - v.x, l.z - v.z))); d.className = "cl-rangee"; n.className = "cl-nom"; n.append(s); d.append(n);
  if (l.station) {
    const s = l.station, S = carteActive.stations; n.append(balise("small", vend(s, S).filter((k) => !enRupture(s, k, jourCourant(), S)).map((k) => `${CARBURANTS[k].nom} ${prixCarburant(s, k).toFixed(2).replace(".", ",")} €`).join(" • ")));
    const sec = vend(s, S).filter((k) => enRupture(s, k, jourCourant(), S)); if (sec.length) n.append(balise("small", `En rupture : ${sec.map((k) => CARBURANTS[k].nom).join(", ")}`));
    if (s.prise) n.append(balise("small", "Bornes de recharge sur place"));
  }
  if (l.borne) n.append(balise("small", `${String(l.borne.kW).replace(".", ",")} kW • ${prixBorne(l.borne).toFixed(2).replace(".", ",")} € le kWh • Places : ${l.borne.places.length}`));
  if (l.borne) { const q = l.borne, k = q.places.filter((_, i) => enPanne(q, i, jourCourant())).length, h = trancheDe(q.reseau, heure); if (h) n.append(balise("small", MOT_TRANCHE[h])); if (k) n.append(balise("small", k === q.places.length ? "Hors service aujourd'hui" : `Places hors service : ${k}`)); }
  if (l.borne && aPrise(v)) { const w = v as Parameters<typeof dureeCharge>[0], q = l.borne; n.append(balise("small", `Votre véhicule : ${ecrireKW(plafond(w, q).kW)} au plus, de 10 à 80 % en ${Math.round(dureeCharge(w, q, 0.1, 0.8))} s (${ecrireDuree(dureeReelle(w, q, 0.1, 0.8) / 60)} en vrai)`)); }
  const bouton = (t: string, f: () => void, fort = false) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.setAttribute("aria-label", `${t} : ${l.nom}`); if (fort) b.className = "fort"; b.onclick = f; d.append(b); };
  const tele = teleportationPermise();
  if (tele) bouton("S'y téléporter", () => teleporterA(l), true);
  if (!carteActive.estPiste) bouton("Y aller", () => guiderVers(l), !tele);
  return d;
}
function ouvrirLieux(tete: Node[], rangees: Node[], liste: boolean) {
  const p = $("carte-lieux"), t = document.createElement("div"), r = document.createElement("div"), f = document.createElement("button");
  f.type = "button"; f.textContent = "×"; f.setAttribute("aria-label", "Fermer la fiche"); f.onclick = fermerLieux; t.className = "cl-tete"; r.className = "cl-rangees";
  t.append(...tete, f); r.append(...rangees); p.replaceChildren(t, r); p.classList.toggle("liste", liste); p.hidden = false; $("carte-proches").setAttribute("aria-expanded", String(liste));
}
/** Fiche du repère touché ; « Ce point précis » garde l'action habituelle à l'endroit exact de l'appui. */
function ficheLieux(l: readonly Cible[], ici: () => void) {
  const b = document.createElement("button"); b.type = "button"; b.textContent = "Ce point précis"; b.onclick = () => { fermerLieux(); ici(); };
  ouvrirLieux([balise("strong", l.length > 1 ? `${l.length} concessions` : "Lieu"), b], l.map(rangeeLieu), false);
}
let ongletLieux: Calque = "ad";
function listerLieux() {
  const c = ciblesDe(carteActive), genres = (["ad", "garages", "tuning", "concessions", "occasions", "stations", "bornes", "maisons"] as const).filter((k) => c[k].length);
  if (!genres.some((k) => k === ongletLieux)) ongletLieux = genres[0] ?? "ad";
  const onglets = document.createElement("div"); onglets.className = "cl-onglets";
  onglets.append(...genres.map((k) => { const b = document.createElement("button"); b.type = "button"; b.textContent = CALQUES[k].nom; b.setAttribute("aria-pressed", String(k === ongletLieux)); b.onclick = () => { ongletLieux = k; listerLieux(); }; return b; }));
  ouvrirLieux([onglets], parDistance(c[ongletLieux], v.x, v.z).map((e) => rangeeLieu(e.q)), true);
}
$("carte-proches").onclick = () => { if ($("carte-proches").getAttribute("aria-expanded") === "true") fermerLieux(); else listerLieux(); };
$("carte-direct").onclick = () => { const g = garageDirect(carteActive, v.genre, v.x, v.z); if (!g) return; if (teleportationPermise()) teleporterA(g); else guiderVers(g); };
// Regard libre : glisser sur l'image, molette ou pincement pour la distance, double appui pour recentrer.
{
  const zone = $("jeu"), doigts = new Map<number, { x: number; y: number }>();
  let ecart = 0, dernierAppui = 0, bouge = 0;
  zone.style.touchAction = "none";
  zone.addEventListener("pointerdown", (e) => {
    if (pause || carteOuverte || garageOuvert || livraisonsOuvertes) return;
    if (e.pointerType !== "mouse" && zoneDesPouces(e.clientX, e.clientY)) return;
    zone.setPointerCapture(e.pointerId);
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    ecart = 0; bouge = 0;
    camera.tenue = true;
  });
  zone.addEventListener("pointermove", (e) => {
    const d = doigts.get(e.pointerId);
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    bouge += Math.abs(dx) + Math.abs(dy);
    if (doigts.size === 2) {
      const [a, b] = [...doigts.values()], l = Math.hypot(a.x - b.x, a.y - b.y);
      if (ecart > 0 && l > 0) camera.zoomer(ecart / l);
      ecart = l;
    } else camera.tourner((-dx / innerWidth) * 5, (dy / innerHeight) * 2.6);
  });
  const fin = (e: PointerEvent) => {
    if (!doigts.delete(e.pointerId)) return;
    camera.tenue = doigts.size > 0; ecart = 0;
    if (bouge > 8 || e.type !== "pointerup") return;
    if (e.timeStamp - dernierAppui < 350) camera.recentrer();
    dernierAppui = e.timeStamp;
  };
  zone.addEventListener("pointerup", fin);
  zone.addEventListener("pointercancel", fin);
  zone.addEventListener("wheel", (e) => {
    if (pause || carteOuverte || garageOuvert || livraisonsOuvertes) return;
    e.preventDefault(); camera.zoomer(Math.exp(borne(e.deltaY, -200, 200) * 0.0015));
  }, { passive: false });
}

document.addEventListener("pointerdown", (e) => {
  if (pause || carteOuverte || garageOuvert || livraisonsOuvertes) return;
  // En plein écran, les boutons du haut descendent sous la caméra du téléphone, donc sur la mini-carte : ils restent prioritaires.
  if ((e.target as Element | null)?.closest?.("button, #tactile [role=slider]")) return;
  const zm = hud.zoneMinimap, y = e.clientY - $("hud").getBoundingClientRect().top;
  if (e.clientX >= zm.x && e.clientX <= zm.x + zm.w && y >= zm.y && y <= zm.y + zm.h) {
    e.stopPropagation();
    basculerGrandeCarte(true);
  }
});

// --- Livraisons & emport
function basculerLivraisons(ouvrir?: boolean) {
  const etat = ouvrir ?? !livraisonsOuvertes;
  livraisonsOuvertes = etat;
  $("livraisons").hidden = !etat;
  if (etat) {
    basculerGrandeCarte(false);
    basculerGarage(false);
    $("menu").hidden = true;
    $("btn-livraisons").hidden = true;
    rendreLivraisons();
  } else {
    if (!pause) {
      $("btn-menu").hidden = true;
      $("btn-livraisons").hidden = true;
    } else {
      $("menu").hidden = false;
      menu();
    }
  }
}

/** Distance d'ici par la route, m ; à vol d'oiseau majorée si le GPS n'a pas de route. */
const metresJusqua = (x: number, z: number) => guide?.tracer(v.x, v.z, x, z)?.longueur ?? Math.hypot(v.x - x, v.z - z) * 1.3;
const vuDepense: { v: Vehicule | null; l: number } = { v: null, l: 0 };
const texteEloignement = (m: number) => m < 80 ? "Sur place" : m < 950 ? `À ${Math.round(m / 50) * 50} m d'ici` : `À ${(m / 1000).toFixed(1).replace(".", ",")} km d'ici`;
const textePortefeuille = () => (garageStore.illimite ? "Tout est offert" : euros(garageStore.credits));
const chargeMission = (m: MissionLivraison) =>
  estTaxi(m) ? `${m.passagers} passager${m.passagers > 1 ? "s" : ""}` : `${m.poidsKg} kg • ${m.emplacements} pl.`;

/** Taxi : genre du lieu d'arrivée et profil du client, puis la raison du voyage sous les étiquettes. */
function badgesTaxi(m: MissionLivraison, badges: HTMLElement): HTMLElement[] {
  if (!estTaxi(m)) return [];
  const badge = (texte: string, classe: string) => { const b = document.createElement("span"); b.className = classe; b.textContent = texte; badges.append(b); };
  if (m.arrivee.genre) badge(GENRES[m.arrivee.genre].nom, "badge-info");
  if (m.profil) badge(PROFILS[m.profil].nom, m.profil === "touriste" ? "badge-info" : "badge-fragile");
  if (!m.raison) return [];
  const r = document.createElement("div"); r.className = "liv-trajet"; r.style.fontStyle = "italic"; r.textContent = m.raison;
  return [r];
}

function rendreLivraisons() {
  const cap = capaciteActuelle();
  const slots = livraisons.emplacementsUtilises();
  const poids = livraisons.poidsReserveTotal();
  $("liv-credits").textContent = textePortefeuille();
  $("liv-capacite").textContent = `${v.fiche.nom} — Emport max : ${cap.tailleMax} • ${slots}/${cap.emplacements} places • ${poids}/${cap.poidsMaxKg} kg • ${cap.passagers} passager${cap.passagers > 1 ? "s" : ""}`;

  const zone = $("liv-carriere"), but = mode === "carriere" && !garageStore.illimite ? bilanCarriere() : null; zone.hidden = !but;
  if (but) {
    const faits = garageStore.carriere.faits, reste = objectifsVus(faits); $("liv-objectifs-titre").textContent = `${rangDe(faits)} • Objectifs : ${OBJECTIFS.filter((o) => faits.includes(o.id)).length} sur ${OBJECTIFS.length}`;
    $("liv-objectifs").replaceChildren(...reste.map((o) => { const d = document.createElement("p"); d.append(balise("span", o.nom), balise("small", texteAvancement(o, but)), balise("em", `+${euros(selonNiveau(o.prime))}`)); return d; }));
  }

  const contActives = $("liv-actives");
  if (livraisons.actives.length === 0) {
    const p = document.createElement("p");
    p.className = "liv-vide";
    p.textContent = "Aucune mission en cours. Choisissez une course ou un colis ci-dessous.";
    contActives.replaceChildren(p);
  } else {
    contActives.replaceChildren(...livraisons.actives.map((m) => {
      const card = document.createElement("div");
      card.className = "liv-carte active";
      const head = document.createElement("div");
      head.className = "liv-head";
      const t = document.createElement("strong");
      t.textContent = `${m.statut === "a_recuperer" ? "Prise" : estTaxi(m) ? "Course" : "Livraison"} : ${m.titre}`;
      const gain = document.createElement("span");
      gain.className = "liv-gain";
      gain.textContent = euros(selonNiveau(m.recompenseBase));
      head.append(t, gain);

      const badges = document.createElement("div");
      badges.className = "liv-badges";
      const bT = document.createElement("span"); bT.className = `badge-taille taille-${m.taille}`; bT.textContent = estTaxi(m) ? "Taxi" : m.taille;
      const bP = document.createElement("span"); bP.className = "badge-info"; bP.textContent = chargeMission(m);
      const bInt = document.createElement("span"); bInt.className = "badge-info"; bInt.textContent = `${estTaxi(m) ? "Confort" : "État"} ${Math.round(m.integrite)} %`;
      badges.append(bT, bP, bInt);
      const but = m.statut === "a_recuperer" ? m.depart : m.arrivee, bL = document.createElement("span"); bL.className = "badge-loin"; bL.textContent = texteEloignement(metresJusqua(but.x, but.z)); badges.prepend(bL);
      if (m.fragile) { const bf = document.createElement("span"); bf.className = "badge-fragile"; bf.textContent = "Fragile"; badges.append(bf); }
      if (m.eco) badges.append(badgeEco(m.eco));

      const tr = document.createElement("div");
      tr.className = "liv-trajet";
      tr.textContent = m.statut === "a_recuperer"
        ? `Rendez-vous à ${m.depart.nom} (arrêtez-vous < 8 km/h), puis → ${m.arrivee.nom}`
        : `${estTaxi(m) ? "Déposez à" : "Livrez à"} ${m.arrivee.nom}`;

      const ab = document.createElement("button");
      ab.type = "button";
      ab.textContent = "Abandonner";
      ab.onclick = () => {
        livraisons.abandonner(m.id);
        v.masseCargaison = livraisons.masseTotaleEnCours();
        sauverMissions();
        rendreLivraisons();
      };
      const suivie = livraisons.suivie?.id === m.id, sv = document.createElement("button");
      sv.type = "button"; sv.textContent = suivie ? "Suivie par le GPS" : "Suivre avec le GPS"; sv.disabled = suivie && !repere; sv.setAttribute("aria-pressed", String(suivie));
      // Choisir une mission lève le repère posé sur la carte : il passerait devant.
      sv.onclick = () => { livraisons.suivre(m.id); changerRepere(null); sauverMissions(); rendreLivraisons(); };
      if (suivie) card.classList.add("suivie");
      card.append(head, badges, ...badgesTaxi(m, badges), tr, sv, ab);
      return card;
    }));
  }

  const loin = new Map([...livraisons.offres, ...livraisons.taxis].map((m) => [m.id, metresJusqua(m.depart.x, m.depart.z)]));
  const carteOffre = (m: MissionLivraison) => {
    viserEco(m);
    const card = document.createElement("div");
    card.className = "liv-carte";
    const head = document.createElement("div");
    head.className = "liv-head";
    const t = document.createElement("strong");
    t.textContent = m.titre;
    const gain = document.createElement("span");
    gain.className = "liv-gain";
    gain.textContent = euros(selonNiveau(m.recompenseBase));
    head.append(t, gain);

    const badges = document.createElement("div");
    badges.className = "liv-badges";
    const bT = document.createElement("span"); bT.className = `badge-taille taille-${m.taille}`; bT.textContent = estTaxi(m) ? "Taxi" : m.taille;
    const bP = document.createElement("span"); bP.className = "badge-info"; bP.textContent = chargeMission(m);
    const bD = document.createElement("span"); bD.className = "badge-info"; bD.textContent = `Trajet ${(m.distanceM / 1000).toFixed(1).replace(".", ",")} km`;
    const bL = document.createElement("span"); bL.className = "badge-loin"; bL.textContent = texteEloignement(loin.get(m.id)!);
    badges.append(bL, bT, bP, bD);
    if (m.fragile) { const bf = document.createElement("span"); bf.className = "badge-fragile"; bf.textContent = "Fragile"; badges.append(bf); }
    if (m.eco) badges.append(badgeEco(m.eco));

    const tr = document.createElement("div");
    tr.className = "liv-trajet";
    tr.textContent = `${m.depart.nom} → ${m.arrivee.nom}`;

    const btn = document.createElement("button");
    btn.type = "button";
    const resTest = peutEmbarquer(m, livraisons.actives, cap);
    btn.textContent = !resTest.ok ? "Indisponible avec ce véhicule" : estTaxi(m) ? "Prendre la course" : "Accepter la livraison";
    btn.disabled = !resTest.ok;
    btn.onclick = () => {
      const premiere = !livraisons.actives.length, r = livraisons.accepter(m.id, cap);
      if (!r.ok) { dire(r.raison ?? "Emport insuffisant", 2.2); return; }
      if (premiere) { livraisons.suivre(m.id); changerRepere(null); }
      v.masseCargaison = livraisons.masseTotaleEnCours();
      dire(`${estTaxi(m) ? "Client à prendre" : "Colis à récupérer"} : ${m.depart.nom}${m.raison ? ` • ${m.raison}` : ""}`, 2.4);
      sauverMissions();
      rendreLivraisons();
    };

    card.append(head, badges, ...badgesTaxi(m, badges), tr);
    if (!resTest.ok && resTest.raison) {
      const warn = document.createElement("div");
      warn.className = "liv-raison";
      warn.textContent = resTest.raison;
      card.append(warn);
    }
    card.append(btn);
    return card;
  };
  $("liv-bus").replaceChildren(...bus.panneau(() => v, rendreLivraisons, () => { basculerLivraisons(false); mettrePause(false); }));
  $("liv-secours").replaceChildren(...secours.panneau(v, rendreLivraisons, () => { basculerLivraisons(false); mettrePause(false); }));
  // Ce que le véhicule peut prendre d'abord, puis du plus proche au plus loin.
  const possibles = (l: readonly MissionLivraison[]) => [...l].sort((a, b) => Number(peutEmbarquer(b, livraisons.actives, cap).ok) - Number(peutEmbarquer(a, livraisons.actives, cap).ok) || loin.get(a.id)! - loin.get(b.id)!);
  $("liv-taxis").replaceChildren(...possibles(livraisons.taxis).map(carteOffre));
  $("liv-offres").replaceChildren(...possibles(livraisons.offres).map(carteOffre));
  listerDefis();
  trierMissions();
}

/** Une famille de missions à la fois : les colis étaient tout en bas d'une longue liste. */
const ONGLETS_MISSIONS = [["offres", "Colis"], ["taxis", "Taxi"], ["bus", "Bus"], ["secours", "Secours"], ["defis", "Épreuves"]] as const;
let ongletMissions: (typeof ONGLETS_MISSIONS)[number][0] = "offres";
function trierMissions() {
  // Sur un circuit, pas de colis ni de clients : seules les épreuves restent.
  const seules = Boolean(circuitIci()); if (seules) ongletMissions = "defis";
  $("liv-onglets").hidden = seules; $("liv-titre").textContent = seules ? "Épreuves" : "Missions et épreuves";
  $("liv-onglets").replaceChildren(...ONGLETS_MISSIONS.map(([k, nom]) => {
    const b = document.createElement("button"), actif = k === ongletMissions; $(`liv-${k}`).hidden = !actif;
    b.type = "button"; b.textContent = `${nom} (${k === "defis" ? SCENARIOS.length : $(`liv-${k}`).children.length})`; b.setAttribute("aria-pressed", String(actif));
    b.onclick = () => { ongletMissions = k; trierMissions(); $("liv-onglets").querySelector<HTMLElement>('[aria-pressed="true"]')?.focus(); };
    return b;
  }));
}

$("fermer-livraisons").onclick = () => basculerLivraisons(false);
$("btn-livraisons").onclick = () => basculerLivraisons(true);
$("ouvrir-livraisons-menu").onclick = () => basculerLivraisons(true);
$("liv-rafraichir").onclick = () => { secours.proposer(v, true); livraisons.rafraichirOffres(); rendreLivraisons(); };

// --- Atelier / Garage interactif
/** Station où l'on se trouve, carburant choisi, et menu déjà montré : on n'y revient qu'en le demandant. */
let pompeIci: Station | null = null, pompeDe: unknown = null, choixPompe: Carburant | null = null, menuPompeVu = false;
const placeReservoir = () => (v.electrique ? 0 : Math.max(0, v.capaciteReservoir - v.carburant));
const pneusMous = () => { if (epreuve || pret || enService() || foisUsure() <= 0) return false; const c = garageStore.carnet(v.genre, v.fiche.id); return (c.degonfle ?? 0) >= 0.1 && !c.creve; };
/** On choisit son carburant, sauf au volant d'un véhicule prêté : le bon est mis d'office. */
const choisitPompe = () => cuveSuivie();
/** Menu de la pompe : le bon carburant d'abord, puis les autres, et le gonflage des pneus. */
function ouvrirPompe(s: Station) {
  const S = carteActive.stations, j = jourCourant(), place = placeReservoir(), bon = conseille(v, s, j, S), siens = acceptes(v), prixL = (n: number) => n.toFixed(2).replace(".", ","), fermer = () => { $("depannage").hidden = true; };
  const cartes: HTMLElement[] = [], mous = pneusMous(), c = garageStore.carnet(v.genre, v.fiche.id); menuPompeVu = true;
  if (place > 0.1) for (const k of [...vend(s, S)].sort((a, b) => Number(b === bon) - Number(a === bon) || Number(siens.includes(b)) - Number(siens.includes(a)))) {
    const F = CARBURANTS[k], la = disponible(s, k, j, S), va = siens.includes(k), p = prixCarburant(s, k), marque = balise("b", k === "gazole" ? "Gazole" : k.toUpperCase(), "taxi carburant"); marque.style.background = hexCss(F.couleur);
    const avis: [string, string?] = !la ? ["En rupture aujourd'hui"] : k === bon ? ["Conseillé pour ce véhicule", "gain"] : va ? [k === "e10" && ancien(v) ? "Déconseillé avant 2000" : "Convient à ce véhicule"] : k === "e85" && !estDiesel(v) ? ["Sans boîtier éthanol, pas plus d'un tiers du réservoir", "promo"] : [`${F.dire} : ne convient pas à ce véhicule`, "promo"];
    const b = carteDepannage(F.nom, [[`${prixL(p)} € le litre`], avis], la ? `≈ ${euros(Math.round(p * place))}` : "—", marque, () => { if (!la) return; choixPompe = k; fermer(); }, k === bon); b.disabled = !la; cartes.push(b);
  }
  if (foisUsure() > 0) { const g = carteDepannage("Regonfler les pneus", [[mous ? `Il manque ${virgule(c.degonfle ?? 0)} bar` : c.creve ? "Pneu crevé : à faire réparer au garage" : "Pression correcte"]], "Gratuit", balise("b", "BAR", "taxi"), () => { regonfler(); if (place > 0.1) { ouvrirPompe(s); } else fermer(); }, mous && place <= 0.1); g.disabled = !mous; cartes.push(g); }
  vueDepannage(s.nom, place > 0.1 ? `Réservoir : ${Math.round(v.carburant)} L sur ${Math.round(v.capaciteReservoir)}. ${bon ? "Choisissez votre carburant, puis restez à l'arrêt." : "Aucun carburant pour ce véhicule aujourd'hui : voyez une autre station."}` : "Réservoir plein", cartes, true);
  cartes.find((e) => e.classList.contains("principal"))?.focus();
}
/** À l'arrêt devant la pompe, le menu s'ouvre une fois ; repartir l'oublie. */
function suivrePompe(e: ReturnType<typeof ravitailler>) {
  if (!e.enZone || e.station !== pompeIci || pompeDe !== v.fiche.id) { pompeDe = v.fiche.id; pompeIci = e.enZone ? e.station : null; choixPompe = null; menuPompeVu = false; }
  if (pompeIci && !menuPompeVu && !v.electrique && v.vitesse < 0.3 && !v.chute && !pause && !carteOuverte && !panneauOuvert() && choisitPompe() && (placeReservoir() > 1 || pneusMous())) ouvrirPompe(pompeIci);
}
/** Ce que propose le bouton de la station. */
const aLaPompe = () => (pompeIci && v.vitesse < 0.8 && !v.chute && !v.electrique && choisitPompe() && choixPompe === null && (placeReservoir() > 1 || pneusMous()) ? pompeIci : null);
/** Arrêté à la pompe avec des pneus un peu mous : le gonfleur est à côté. */
let auGonfleur = false;
function regonfler() { const c = garageStore.carnet(v.genre, v.fiche.id), b = c.degonfle ?? 0; delete c.degonfle; garageStore.garderCarnets(); auGonfleur = false; dire(`Pneus regonflés : +${virgule(b)} bar`, 3); }
function basculerGarage(ouvrir?: boolean, g?: Garage | null) {
  const etat = ouvrir ?? !garageOuvert;
  // L'atelier remonte le véhicule à l'arrêt : l'ouvrir en roulant annulerait vitesse, saut ou chute.
  if (etat && service) return dire("Véhicule prêté : rendez-le avant d'aller à l'atelier", 2.2);
  if (etat && !g && traque()) return direTraque();
  if (etat && (v.vitesse > 2 || v.chute)) return dire("Arrêtez-vous d'abord pour ouvrir l'atelier", 2.2);
  garageOuvert = etat;
  if (projet) { const perdu = !etat && lignesDuProjet().length > 0; projet = null; if (perdu) { reconstruireVehiculeActif(); dire("Devis non validé : rien n'a été monté ni facturé", 3); } }
  $("garage").hidden = !etat;
  if (etat) {
    // Tout atelier remet les pneus à la bonne pression, sans le facturer.
    const pres = garageProche(v.x, v.z, ateliersPour(carteActive.garages, v.genre));
    if ((g || (pres && pres.dist <= RAYON_GARAGE)) && !epreuve && !pret && garageStore.carnet(v.genre, v.fiche.id).degonfle) { delete garageStore.carnet(v.genre, v.fiche.id).degonfle; garageStore.garderCarnets(); }
    basculerGrandeCarte(false);
    $("menu").hidden = true;
    $("btn-garage").hidden = true;
    const ici = garageProche(v.x, v.z, ateliersPour(carteActive.garages, v.genre));
    garageActif = g ?? (ici && ici.dist <= RAYON_GARAGE ? ici.garage : garageProche(v.x, v.z, garagesPour(carteActive.garages, v.genre))?.garage) ?? null;
    if (garageActif && Math.hypot(garageActif.x - v.x, garageActif.z - v.z) <= RAYON_GARAGE && !arrivee.active) montrerLieu(garageActif, "fixe");
    camera.interrompre();
    devis = null; controle++; controleEnCours = false;
    rendreGarage();
  } else {
    if (!pause) {
      $("btn-menu").hidden = true;
    } else {
      $("menu").hidden = false;
      menu();
    }
  }
}

function hexCss(hex: number) {
  return `#${hex.toString(16).padStart(6, "0")}`;
}

/** Garage BD, en mode carrière : deux occasions à l'état annoncé exact, renouvelées toutes les demi-heures. */
function proposerRevisees() {
  const g = garageActif, b = $("garage-occasions") as HTMLButtonElement; b.hidden = garageStore.illimite || !g || enseigneDe(g) !== "ad" || carteActive.estPiste || Math.hypot(g.x - v.x, g.z - v.z) > RAYON_GARAGE; if (b.hidden || !g) return;
  b.onclick = () => { basculerGarage(false); mettrePause(true); $("menu").hidden = true; montrerShowroom(vendeurAd(g), occasionsSures(g.id, VOITURES_EN_VENTE, prixVehicule, Date.now())); };
}
/** Montre ce que l'enseigne propose ; pour le reste, l'adresse la plus proche et son itinéraire. */
function orienterAtelier() {
  const bac = garageStore.illimite, prepare = preparationIci(garageActif, carteActive.garages, bac), entretient = entretienIci(garageActif, bac), zone = $("garage-orienter");
  document.querySelectorAll<HTMLElement>("#garage [data-atelier]").forEach((e) => { e.hidden = !(e.dataset.atelier === "tuning" ? prepare : entretient); });
  zone.hidden = prepare && entretient; if (zone.hidden) return;
  const g = garageProche(v.x, v.z, prepare ? garagesPour(carteActive.garages, v.genre) : carteActive.garages.filter(estTuning)); if (!g) { zone.hidden = true; return; }
  const b = document.createElement("button"); b.type = "button"; b.className = "principal-petit"; b.textContent = "M'y guider (GPS)"; b.onclick = () => { basculerGarage(false); guiderVers(g.garage); if (pause) mettrePause(false); };
  zone.replaceChildren(balise("strong", prepare ? "Entretien et réparation" : "Préparation, peinture et livrées"), balise("p", `${g.garage.nom}, ${texteDistance(g.dist)}`), b);
}
/** Photo du véhicule à refaire à la prochaine image : l'atelier vient de s'ouvrir ou de changer quelque chose. */
let photoGarage = false;

/** Devis en cours : lignes trouvées et celles que l'on fait faire. */
let devis: { lignes: LigneDevis[]; choix: Set<string>; /** Choc payé de sa poche : l'assureur n'en sait rien. */ sansAssurance?: boolean; /** Recherche de bruit faite : ce qu'elle a trouvé. */ bruits?: Constat[] } | null = null;
/** Contrôle en cours : change à chaque ouverture, pour qu'un ancien contrôle n'écrive pas sur le nouveau. */
let controle = 0, controleEnCours = false;
const ETAPES_CONTROLE = ["Pneus et freins", "Moteur et transmission", "Lecture des calculateurs"];
/** `chezSoi` : sans tarif de garage. */
function dresserDevis(chezSoi = false, sansAssurance = false, bruits?: readonly Constat[]) {
  const f = v === voiture ? voiture.fiche : moto.fiche, neuf = prixVehicule(f), t = chezSoi ? { reparation: 1, entretien: 1, organes: {} } : tarifsGarage(garageActif);
  return etablirDevis({ bruits: bruits && new Set(bruits.map((b) => b.cle)), carnet: garageStore.carnet(v.genre, f.id), elecs: elecsDe(v.genre, f.id), electrique: v.electrique, sansEmbrayage: sansEmbrayage(v.fiche), neuf, genre: v.genre, facture: factureReparation(degatsAtelier(), baremePour(f), sansAssurance ? "aucune" : garantie()), credits: sansAssurance ? Infinity : garageStore.credits, difficulte, tarifs: t, diesel: !v.electrique && estDiesel(v), ethanol: v === voiture && voiture.fiche.ethanol, ...(v === voiture && garageStore.preparation("voiture", f.id).monte ? { train: prixTrain(voitureParId(f.id), garageStore.preparation("voiture", f.id).monte!) } : {}) });
}
/** Bruits que le joueur peut entendre en ce moment sur son véhicule. */
function ecouterVehicule(): Constat[] { const c = garageStore.carnet(v.genre, v.fiche.id); return chercherBruits(c, v.genre, fatigueDe(c, v.genre, foisUsure(), Boolean(v.electrique)), bruitsTole(degatsAtelier())); }
const ETAPES_BRUIT = ["Essai sur route avec vous", "Écoute du moteur et des trains", "Mesure de la compression", ...ETAPES_CONTROLE];
/** `bruit` : le client signale un bruit, l'atelier cherche plus loin que le contrôle ordinaire. */
function diagnostiquer(bruit = false) {
  const etapes = bruit ? ETAPES_BRUIT : ETAPES_CONTROLE;
  if (garageStore.illimite || controleEnCours) return;
  const n = ++controle; controleEnCours = true; devis = null; let k = 0;
  const pas = () => {
    if (n !== controle) return;
    if (k < etapes.length) { $("garage-devis").replaceChildren(balise("p", `Contrôle : ${etapes[k].toLowerCase()}…`, "devis-controle")); k++; setTimeout(pas, 450); return; }
    controleEnCours = false; const bruits = bruit ? ecouterVehicule() : undefined, lignes = dresserDevis(false, false, bruits); devis = { lignes, choix: choixConseille(lignes), bruits }; rendreAtelier();
    ($("garage-devis").querySelector<HTMLElement>(".devis-accepter:not(:disabled)") ?? $("garage-devis").querySelector<HTMLElement>("button"))?.focus();
    $("garage-atelier").scrollIntoView({ block: "nearest" });
  };
  rendreAtelier(); pas();
}
/** Réservoir plein, et batterie des hybrides rechargeables. */
function fairePlein() { remplirBien(v.capaciteReservoir); if (v === voiture && voiture.fiche.hybride?.prise) voiture.brancher(1000); }
/** Bac à sable : tout est remis à neuf, sans devis ni facture. */
function remettreANeuf() {
  const c = garageStore.carnet(v.genre, v.fiche.id); reparerVehicule(v);
  for (const k of LISTE_ORGANES) if (c.use[k] > 0) garageStore.entretenir(v.genre, v.fiche.id, k, 0);
  for (const k of LISTE_ELECS) if (c.elec[k].use > 0) garageStore.entretenir(v.genre, v.fiche.id, k, 0);
  c.casse = true; garageStore.entretenir(v.genre, v.fiche.id, "moteur", 0); delete c.creve;
  const plein = estStands(garageActif); if (plein) fairePlein();
  dire(plein ? "Véhicule remis à neuf, plein fait" : "Véhicule remis à neuf", 2); rendreGarage();
}
function accepterDevis() {
  if (!devis) return;
  const faire = devis.lignes.filter((l) => devis!.choix.has(l.cle)), total = totalDevis(devis.lignes, devis.choix), avant = garageStore.credits;
  if (!faire.length || total > avant) return;
  let facture = "";
  // Le choc d'abord : son prix annoncé dépend du portefeuille du moment.
  if (devis.choix.has("choc")) facture = reparerVehicule(v, false, tarifsGarage(garageActif).reparation, devis.sansAssurance);
  for (const l of faire) if (l.cle !== "choc") { garageStore.entretenir(v.genre, v.fiche.id, l.cle, l.prix); if (l.cle === "cuve") v.carburant = Math.min(v.capaciteReservoir * 0.5, APRES_VIDANGE); }
  devis = null; dire(`Travaux faits −${euros(avant - garageStore.credits)}${facture ? ` • ${facture}` : ""}`, 4); rendreGarage(); $("garage-reparer").focus();
}
function refuserDevis() { devis = null; dire("Devis refusé : rien à payer", 2); rendreAtelier(); $("garage-reparer").focus(); }
/** Faire jouer l'assurance ou payer soi-même : proposé seulement quand déclarer ferait monter le malus. */
function choixAssurance(): HTMLElement[] {
  if (devis?.choix.has("choc") && regles().assurance && degatsDeFuite()) return [balise("p", "Dégâts d'une fuite devant la police : aucune assurance ne les paie.", "info-discret")];
  const circuit = devis?.choix.has("choc") && regles().assurance ? couvertureCircuit() : null;
  if (circuit) return [balise("p", circuit === "dommages" ? `Assurance circuit : franchise de ${euros(franchiseCircuit(prixActif()) * DIFFICULTES[difficulte].casse)}.` : "Dégâts faits sur circuit : votre assurance de la route ne les paie pas.", "info-discret")];
  if (!devis?.choix.has("choc") || !regles().assurance || !estAssure(formule())) return [];
  const f = v === voiture ? voiture.fiche : moto.fiche, facture = factureReparation(degatsAtelier(), baremePour(f), formule()), suite = siDeclare(garageStore.police, facture, regles().resiliation);
  if (!suite) return facture.total > (facture.tiers ?? 0) ? [balise("p", "Réparation trop petite pour l'assurance : aucun malus.", "info-discret")] : [];
  const prix = (sans: boolean) => dresserDevis(false, sans).find((l) => l.cle === "choc")?.prix ?? 0, zone = balise("div", "", "devis-assurance"); zone.setAttribute("role", "radiogroup"); zone.setAttribute("aria-label", "Assurance");
  for (const [sans, nom, dire] of [[false, "Avec l'assurance", suite.resilie ? "Trop de malus : contrat résilié ensuite" : texteCoef(suite.coef)], [true, "Sans l'assurance", `Rien n'est déclaré : ${texteCoef(garageStore.police.coef)}`]] as const) {
    const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(Boolean(devis.sansAssurance) === sans));
    b.append(balise("strong", nom), balise("b", euros(prix(sans))), balise("small", dire));
    b.onclick = () => { devis!.sansAssurance = sans; devis!.lignes = dresserDevis(false, sans, devis!.bruits); rendreAtelier(); $("garage-devis").querySelector<HTMLElement>('.devis-assurance [aria-checked="true"]')?.focus(); }; zone.append(b);
  }
  return [zone];
}
/** Une ligne du devis, cochée ou non d'un appui. */
function ligneDevis(l: LigneDevis, maj: () => void) {
  const b = document.createElement("button"), prix = balise("div", "", "devis-prix"), info = balise("div", "", "devis-info"); b.type = "button"; b.className = `devis-ligne ${l.urgence}`; b.setAttribute("role", "checkbox");
  const cocher = () => b.setAttribute("aria-checked", String(devis!.choix.has(l.cle)));
  info.append(balise("strong", l.nom), balise("em", URGENCES[l.urgence]), balise("span", l.etat), balise("span", l.effet), balise("small", `Pièces ${euros(l.piece)}, main-d'œuvre ${euros(l.main)}`));
  if (l.detail) { const d = balise("div", "", "devis-detail"); for (const x of [...l.detail].sort((p, q) => q.cout - p.cout)) d.append(balise("span", x.nom), balise("b", euros(x.cout))); info.append(d); }
  if (l.remise > 0) info.append(balise("small", `Remise du garage −${euros(l.remise)}`, "devis-moins"));
  if (l.tiers) info.append(balise("small", `Payé par l'assureur de l'autre conducteur −${euros(l.tiers)}`, "devis-moins"));
  if (l.assurance > 0) info.append(balise("small", `${estCouvert() && !devis?.sansAssurance ? "Pris en charge par l'assurance" : "Offert"} −${euros(l.assurance)}`, "devis-moins"));
  prix.textContent = euros(l.prix); b.append(balise("i", ""), info, prix);
  b.dataset.cle = l.cle; b.addEventListener("recocher", cocher);
  b.onclick = () => {
    if (!devis!.choix.delete(l.cle)) { for (const g of AU_CHOIX) if (g.includes(l.cle)) for (const k of g) devis!.choix.delete(k); devis!.choix.add(l.cle); }
    for (const x of b.parentElement?.querySelectorAll(".devis-ligne") ?? []) x.dispatchEvent(new Event("recocher")); maj();
  }; cocher(); return b;
}
/** État général, diagnostic, puis devis : rien de détaillé avant le contrôle. */
function rendreAtelier() {
  const c = garageStore.carnet(v.genre, v.fiche.id), b = $("garage-reparer") as HTMLButtonElement, zone = $("garage-devis"), actif = foisUsure() > 0;
  // Le diagnostic retrouve les kilomètres effacés par un vendeur indélicat.
  $("garage-km").textContent = `Compteur : ${c.km < 100 ? c.km.toFixed(1).replace(".", ",") : Math.round(c.km).toLocaleString("fr-FR")} km`;
  const choc = factureReparation(degatsAtelier(), baremePour(v === voiture ? voiture.fiche : moto.fiche), garantie()).total > 0, allumes = actif ? voyantsDe(c, elecsDe(v.genre, v.fiche.id), v.electrique) : [];
  $("garage-voyants").replaceChildren(...(choc ? [balise("span", "Véhicule accidenté")] : []), ...(allumes.length ? allumes.map((k) => balise("span", `Voyant ${NOMS_VOYANTS[k]}`)) : choc ? [] : [balise("small", "Aucun voyant allumé")]));
  $("garage-bruit").hidden = true;
  if (garageStore.illimite) { b.textContent = estStands(garageActif) ? "Réparer et faire le plein" : "Tout remettre à neuf"; b.disabled = false; b.hidden = false; b.onclick = remettreANeuf; zone.replaceChildren(); return; }
  b.textContent = "Diagnostic"; b.disabled = controleEnCours; b.hidden = devis !== null; b.onclick = () => diagnostiquer();
  const signaler = $("garage-bruit") as HTMLButtonElement; signaler.hidden = !actif || Boolean(devis?.bruits); signaler.disabled = controleEnCours; signaler.onclick = () => diagnostiquer(true);
  if (!devis) { if (!controleEnCours) zone.replaceChildren(balise("p", "Contrôle complet et devis gratuits. Rien n'est fait sans votre accord.", "info-discret")); return; }
  // Compte rendu de l'essai : ce qu'on entend, puis d'où cela vient.
  const rapport = !devis.bruits ? [] : [(() => { const r = balise("div", "", "devis-bruits"); r.append(balise("strong", devis.bruits.length ? "Entendu à l'essai" : "Essai sur route : aucun bruit anormal")); for (const x of devis.bruits) { const p = balise("p", ""); p.append(balise("b", x.bruit), balise("span", x.cause)); r.append(p); } return r; })()];
  if (!devis.lignes.length && devis.bruits) { devis = null; b.hidden = false; signaler.hidden = false; zone.replaceChildren(...rapport); return; }
  if (!devis.lignes.length) { devis = null; b.hidden = false; zone.replaceChildren(balise("p", "Rien à signaler : votre véhicule est en bon état.", "devis-controle")); return; }
  const oui = document.createElement("button"), non = document.createElement("button"), pied = balise("div", "", "devis-pied"); oui.type = non.type = "button"; oui.className = "principal-petit devis-accepter"; non.textContent = "Refuser"; non.onclick = refuserDevis; oui.onclick = accepterDevis;
  const maj = () => {
    const t = totalDevis(devis!.lignes, devis!.choix), manque = t - garageStore.credits;
    oui.disabled = !devis!.choix.size || manque > 0; oui.textContent = manque > 0 ? `Il manque ${euros(manque)}` : devis!.choix.size ? `Accepter le devis : ${euros(t)}` : "Rien de coché";
  };
  const assurance = balise("div", "", "devis-choix-assurance"); assurance.replaceChildren(...choixAssurance());
  pied.append(oui, non); zone.replaceChildren(...rapport, ...devis.lignes.flatMap((l) => (l.cle === "choc" ? [ligneDevis(l, () => { assurance.replaceChildren(...choixAssurance()); maj(); }), assurance] : [ligneDevis(l, maj)])), pied); maj();
}

/** Intervalle d'entretien avec cette pièce montée, si elle le change. */
function effetEntretien(cat: CategoriePiece, n: number): string {
  if (cat === "transmission") { const p = garageStore.preparation(v.genre, v.fiche.id).pieces; return !n ? (p.moteur || p.turbo ? "Rapports d'origine : rupteur possible à fond" : "") : "Rapports adaptés au moteur"; }
  if (v.electrique && (cat === "moteur" || cat === "turbo")) return "";
  const k = cat === "moteur" || cat === "turbo" ? "revision" : cat === "pneus" || cat === "freins" ? cat : null; if (!k || foisUsure() === 0) return "";
  const km = programmeDe(v.genre, v.fiche, { ...garageStore.preparation(v.genre, v.fiche.id).pieces, [cat]: n })[k].toLocaleString("fr-FR");
  return k === "revision" ? `Vidange : ${km} km` : k === "pneus" ? `Durée : ${km} km` : `Plaquettes : ${km} km`;
}

const teinteDe = (genre: "moto" | "voiture", id: string) => (ch: Champ, hex: number) => { const u = paletteUsine(genre, id); return [...(ch === "couleur" ? [...COULEURS_PEINTURE, ...u.couleurs] : ch === "jantes" ? [...COULEURS_JANTES, ...u.jantes] : COULEURS_ACCENT)].find((c) => c.hex === hex)?.nom ?? "Teinte spéciale"; };
const lignesDuProjet = () => (projet ? lignesProjet(garageStore, projet.genre, projet.id, projet.choix, { fiche: projet.genre === "voiture" ? voitureParId(projet.id) : null, tarifPneus: projet.tarifPneus, teinte: teinteDe(projet.genre, projet.id) }) : []);
/** Ajoute un choix au projet et le montre sur le véhicule. Au bac à sable, tout est offert : le choix se monte aussitôt. */
function choisirAtelier(change: (c: Choix) => void) {
  const genre = v === moto ? "moto" as const : "voiture" as const, id = v.fiche.id;
  if (projet?.genre !== genre || projet.id !== id) projet = { genre, id, choix: choixDe(garageStore.preparation(genre, id)), ouvert: false, tarifPneus: tarifOrgane(tarifsGarage(garageActif), "pneus") };
  change(projet.choix);
  if (garageStore.illimite) { const r = accepterProjet(garageStore, lignesDuProjet()); projet = null; if (!r.ok) dire(r.raison ?? "Achat impossible", 2); }
  else if (!lignesDuProjet().length) projet = null;
  reconstruireVehiculeActif(); rendreGarage();
}
/** Devis de la préparation : une barre toujours visible, puis chaque ligne à relire avant d'accepter. */
function rendreProjet() {
  const zone = $("garage-projet"), l = lignesDuProjet(); zone.hidden = !l.length; if (!projet || !l.length) { zone.replaceChildren(); return; }
  const p = projet, total = totalProjet(l), manque = total - garageStore.credits, bouton2 = (t: string, c: string, f: () => void) => { const b = document.createElement("button"); b.type = "button"; b.className = c; b.textContent = t; b.onclick = f; return b; };
  const annuler = bouton2("Tout annuler", "", () => { projet = null; reconstruireVehiculeActif(); rendreGarage(); dire("Devis refusé : rien à payer", 2); }), tete = balise("div", "", "projet-tete"), pied = balise("div", "", "projet-pied");
  tete.append(balise("strong", "Votre devis"), balise("span", l.length > 1 ? `${l.length} travaux` : "1 travail"), balise("b", total ? euros(total) : "Sans frais"));
  if (!p.ouvert) { const voir = bouton2("Voir le devis", "principal-petit", () => { p.ouvert = true; rendreProjet(); zone.querySelector<HTMLElement>(".projet-pied button:not(:disabled)")?.focus(); }); pied.append(voir, annuler); zone.replaceChildren(tete, pied); return; }
  const liste = balise("div", "", "projet-lignes");
  for (const x of l) {
    const d = balise("div", "", "projet-ligne"), info = balise("div", ""), retirer = bouton2("Retirer", "", () => choisirRetrait(x.annuler)); info.append(balise("strong", x.nom)); if (x.vers) { const q = balise("small", ""); if (x.de) q.append(balise("span", x.de), " → "); q.append(balise("span", x.vers)); info.append(q); }
    d.append(info, balise("b", x.prix ? euros(x.prix) : "Sans frais"), retirer); liste.append(d);
  }
  const oui = bouton2(manque > 0 ? `Il manque ${euros(manque)}` : `Accepter le devis : ${euros(total)}`, "principal-petit projet-accepter", () => {
    const avant = garageStore.credits, r = accepterProjet(garageStore, lignesDuProjet()); projet = null; devis = null; reconstruireVehiculeActif(); rendreGarage();
    dire(r.ok ? `Travaux faits −${euros(avant - garageStore.credits)}` : r.raison ?? "Achat impossible", 3);
  });
  oui.disabled = manque > 0; pied.append(oui, bouton2("Continuer mes choix", "", () => { p.ouvert = false; rendreProjet(); }), annuler);
  zone.replaceChildren(tete, liste, balise("small", "Pose comprise. Rien n'est monté ni facturé avant votre accord."), pied);
}
function choisirRetrait(f: () => void) { const ouvert = projet?.ouvert ?? false; choisirAtelier(() => { f(); if (projet) projet.ouvert = ouvert; }); }

/** Rayon pneus : dans tous les garages, pour les voitures. */
function rendreRayonPneus() {
  const zone = $("garage-pneus"); if (v !== voiture || pret) { zone.hidden = true; return; }
  const fiche = voitureParId(voiture.fiche.id), prep = garageStore.preparation("voiture", fiche.id), tarif = tarifOrgane(tarifsGarage(garageActif), "pneus");
  rendrePneus(zone, { fiche, monte: prepVue("voiture", fiche.id).monte, use: garageStore.carnet("voiture", fiche.id).use.pneus, jeux: prep.jeux ?? [], prepares: prep.pieces.pneus, gratuit: garageStore.illimite, prix: (p) => remiser(p, tarif),
    acheter: (m) => choisirAtelier((c) => { c.pneus = { neuf: m }; }), remonter: (i) => choisirAtelier((c) => { c.pneus = { jeu: i }; }),
    jeter: (i) => { garageStore.jeterPneus(fiche.id, i); if (projet?.choix.pneus && "jeu" in projet.choix.pneus) projet.choix.pneus = null; choisirAtelier(() => {}); } });
}

function rendreGarage() {
  photoGarage = true;
  const genre = v === moto ? "moto" : "voiture";
  const id = v.fiche.id;
  const monte = garageStore.preparation(genre, id), prep = prepVue(genre, id);
  const baseMoto = genre === "moto" ? motoParId(id) : null;
  const baseVoit = genre === "voiture" ? voitureParId(id) : null;

  $("garage-titre").textContent = garageActif ? `${garageActif.nom}${garageActif.specialite ? ` — ${garageActif.specialite}` : ""}` : "Atelier de préparation";
  // Sigle du réseau en haut à gauche, dans une partie comme au bac à sable.
  const sigle = $("garage-logo"), chezAd = Boolean(garageActif) && enseigneDe(garageActif) === "ad";
  sigle.hidden = !chezAd; if (chezAd && !sigle.firstChild) sigle.append(imageAd());
  $("garage-vehicule").textContent = `${v.fiche.nom} (${v.fiche.architecture})`;
  $("garage-credits").textContent = textePortefeuille();
  const tarifs = tarifsGarage(garageActif), reseau = !garageStore.illimite && enseigneDe(garageActif) === "ad", promos = reseau ? offresAd(Date.now(), garageActif?.id) : [], bandeau = $("garage-promo");
  garageStore.tarif = tarifs.pieces;
  bandeau.hidden = !reseau;
  if (reseau) {
    const t = document.createElement("div");
    t.textContent = `Tarif réseau BD : réparations −20 %, entretien −15 %. `;
    for (const o of promos) { const p = document.createElement("span"); p.textContent = `Promotion : ${o.promo.texte}, encore ${Math.max(1, Math.round(o.reste / 60000))} min.`; t.append(p, " "); }
    bandeau.replaceChildren(t);
  }

  rendreAtelier();
  orienterAtelier(); proposerRevisees();

  rendreRayonPneus();

  // Pièces performance
  const contPieces = $("garage-pieces");
  contPieces.replaceChildren(...CATEGORIES_PIECES.filter((c) => c.id !== "pneus" || genre === "moto").map((cat) => {
    const carteEl = document.createElement("div");
    carteEl.className = "piece-carte";
    const head = document.createElement("div");
    head.className = "piece-head";
    const title = document.createElement("strong");
    title.textContent = cat.nom;
    const desc = document.createElement("span");
    desc.textContent = cat.description;
    head.append(title, desc);

    const grille = document.createElement("div");
    grille.className = "piece-niveaux";
    for (let n = 0; n <= 3; n++) {
      const b = document.createElement("button");
      b.type = "button";
      const equipe = prep.pieces[cat.id] === n;
      const debloque = n <= prep.debloque[cat.id];
      const prix = garageStore.prixPiece(genre, id, cat.id, n);
      b.setAttribute("aria-pressed", String(equipe));
      if (debloque && !equipe) b.classList.add("debloque");
      const l1 = document.createElement("span");
      l1.textContent = nomNiveau(genre, id, cat.id, n, emportVehicule);
      const l2 = document.createElement("strong");
      l2.textContent = equipe ? (monte.pieces[cat.id] === n ? "Équipé" : "Au devis") : debloque ? "Acquis" : garageStore.illimite ? "Offert" : `${prix.toLocaleString("fr-FR")} €`;
      b.append(l1, l2);
      // Ce que la pièce coûtera à l'usage, dit avant l'achat.
      const effet = effetEntretien(cat.id, n); if (effet) b.append(balise("small", effet, "piece-entretien"));
      b.onclick = () => {
        choisirAtelier((c) => { c.pieces[cat.id] = n; });
      };
      grille.append(b);
    }
    carteEl.append(head, grille);
    return carteEl;
  }));

  // Statistiques en direct
  const f = v === moto ? moto.fiche : voiture.fiche;
  const ch = puissanceCh(f.couple);
  const fBase = baseMoto ?? baseVoit!;
  const chBase = puissanceCh(fBase.couple);
  const ratio = (f.masse / Math.max(1, ch)).toFixed(2).replace(".", ",");
  const dCh = ch - chBase;
  const capG = capaciteActuelle();
  const stats: [string, string][] = [
    ["Puissance", `${ch} ch${dCh > 0 ? ` (+${dCh})` : ""}`],
    ["Masse", `${f.masse} kg${f.masse < fBase.masse ? ` (${f.masse - fBase.masse})` : ""}`],
    ["Poids / ch", `${ratio} kg/ch`],
    ["Grip pneu", `${f.pneuAvant.mu.toFixed(2).replace(".", ",")} µ`],
    ["Freinage", `${Math.round(f.freinAvant)} N·m`],
    ["Emport", `${capG.tailleMax} • ${capG.emplacements} pl. • ${capG.poidsMaxKg} kg`],
  ];
  $("garage-stats").replaceChildren(...stats.map(([lbl, val]) => {
    const d = document.createElement("div");
    d.className = "stat-boite";
    const s1 = document.createElement("span"); s1.textContent = lbl;
    const s2 = document.createElement("strong"); s2.textContent = val;
    d.append(s1, s2);
    return d;
  }));

  // Peinture carrosserie
  const makeReset = (label: string, actif: boolean, fn: () => void) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pastille-texte"; b.textContent = label;
    b.setAttribute("aria-pressed", String(actif)); b.onclick = fn;
    return b;
  };
  const makeSwatch = (nom: string, hex: number, actif: boolean, acquis: boolean, prix: number, fn: () => void) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pastille"; b.style.background = hexCss(hex);
    b.title = `${nom}${acquis ? " (acquis)" : garageStore.illimite ? "" : ` (${prix} €)`}`;
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-pressed", String(actif));
    b.onclick = fn;
    return b;
  };

  $("garage-peinture").replaceChildren(
    makeReset("Origine", prep.couleur == null && !prep.service, () => {
      choisirAtelier((c) => peindre(c, "couleur", null));
    }),
    ...[...COULEURS_PEINTURE, ...teintesAcquises(paletteUsine(genre, id).couleurs, COULEURS_PEINTURE, prep.couleursAchetees)].map((c) => makeSwatch(c.nom, c.hex, prep.couleur === c.hex, prep.couleursAchetees.includes(c.hex), remiser(PRIX_PEINTURE, tarifs.pieces), () => {
      choisirAtelier((q) => peindre(q, "couleur", c.hex));
    })),
  );

  const livrees = LIVREES[id] ?? [], services = baseVoit ? servicesDe(baseVoit) : []; $("garage-livrees-bloc").hidden = !livrees.length && !services.length;
  $("garage-livrees").replaceChildren(...livrees.map((l) => {
    const acquis = garageStore.livreeAcquise(genre, id, l), b = makeSwatch(l.nom, l.couleur, prep.couleur === l.couleur && prep.accent === l.accent && prep.jantes === l.jantes, acquis, remiser(PRIX_LIVREE, tarifs.pieces), () => {
      choisirAtelier((q) => habiller(q, l));
    });
    b.classList.add("livree"); b.style.background = `linear-gradient(115deg, ${hexCss(l.couleur)} 58%, ${hexCss(l.accent)} 58% 80%, ${hexCss(l.jantes)} 80%)`;
    return b;
  }), ...services.map((s) => {
    const l = SERVICES[s], actif = prep.service === s, b = makeReset(`${l.nom}${garageStore.serviceAcquis(id, s) ? "" : ` (${euros(remiser(l.prix, tarifs.pieces))})`}`, actif, () => {
      choisirAtelier((q) => { q.service = actif ? null : s; });
    });
    b.style.borderLeft = `14px solid ${hexCss(l.couleur)}`; return b;
  }));

  $("garage-jantes").replaceChildren(
    makeReset("Origine", prep.jantes == null, () => {
      choisirAtelier((c) => peindre(c, "jantes", null));
    }),
    ...[...COULEURS_JANTES, ...teintesAcquises(paletteUsine(genre, id).jantes, COULEURS_JANTES, prep.jantesAchetees)].map((c) => makeSwatch(c.nom, c.hex, prep.jantes === c.hex, prep.jantesAchetees.includes(c.hex), remiser(PRIX_JANTES, tarifs.pieces), () => {
      choisirAtelier((q) => peindre(q, "jantes", c.hex));
    })),
  );

  $("garage-accent").replaceChildren(
    makeReset("Origine", prep.accent == null, () => {
      choisirAtelier((c) => peindre(c, "accent", null));
    }),
    ...(genre === "voiture" ? [makeReset("Sans bandes", prep.accent === "aucun", () => {
      choisirAtelier((c) => peindre(c, "accent", "aucun"));
    })] : []),
    ...COULEURS_ACCENT.map((c) => makeSwatch(c.nom, c.hex, prep.accent === c.hex, prep.accentsAchetes.includes(c.hex), remiser(PRIX_ACCENT, tarifs.pieces), () => {
      choisirAtelier((q) => peindre(q, "accent", c.hex));
    })),
  );

  const ailBloc = $("garage-aileron-bloc");
  if (genre === "voiture") {
    const h3 = document.createElement("h3"); h3.textContent = "Aérodynamique";
    const row = document.createElement("div"); row.className = "palette";
    const actuelAil = voiture.fiche.visuel.aileron ?? false;
    const bOff = makeReset("Sans aileron", !actuelAil, () => {
      choisirAtelier((c) => peindre(c, "aileron", false));
    });
    const bOn = makeReset(prep.aileronAchete ? "Aileron sport (acquis)" : garageStore.illimite ? "Aileron sport" : `Aileron sport (${remiser(PRIX_AILERON, tarifs.pieces)} €)`, actuelAil, () => {
      choisirAtelier((q) => peindre(q, "aileron", true));
    });
    row.append(bOff, bOn);
    ailBloc.replaceChildren(h3, row);
  } else {
    ailBloc.replaceChildren();
  }

  const echBloc = $("garage-echappement-bloc"), lignes = genre === "moto" ? LIGNES_POUR[id] : undefined;
  if (lignes) {
    const h3 = document.createElement("h3"), row = document.createElement("div"), origine = motoParId(id).echappement ?? "serie", actuelle = lireEchappement(prep.echappement) ?? origine; h3.textContent = "Ligne d'échappement"; row.className = "palette";
    for (const l of ["serie", ...lignes] as const) {
      const nom = nomLigne(id, l), acquise = garageStore.ligneAcquise(id, l);
      row.append(makeReset(l === origine ? `${nom} (d'origine)` : garageStore.illimite || l === "serie" ? nom : acquise ? `${nom} (acquise)` : `${nom} (${remiser(LIGNES[l].prix, tarifs.pieces).toLocaleString("fr-FR")} €)`, actuelle === l, () => choisirAtelier((q) => { q.echappement = l === origine ? null : l; })));
    }
    echBloc.replaceChildren(h3, row);
  } else echBloc.replaceChildren();

  const autoBloc = $("garage-autonome-bloc");
  if (genre === "voiture" && MODELES_AUTONOMES.has(id)) {
    const h3 = document.createElement("h3"); h3.textContent = "Aide à la conduite";
    const row = document.createElement("div"); row.className = "palette";
    const acquise = garageStore.autonomeAcquise(id);
    const b = makeReset(garageStore.illimite ? `${NOM_CONDUITE_AUTO} (offerte)` : acquise ? `${NOM_CONDUITE_AUTO} (acquise)` : `${NOM_CONDUITE_AUTO} (${remiser(PRIX_CONDUITE_AUTO, tarifs.pieces).toLocaleString("fr-FR")} €)`, acquise || prep.autonome === true, () => {
      if (acquise) { dire("Bouton au volant, en bas à droite, ou touche dédiée", 2.4); return; }
      choisirAtelier((q) => { q.autonome = !q.autonome; });
    });
    row.append(b); autoBloc.replaceChildren(h3, row);
  } else autoBloc.replaceChildren();
  const ethBloc = $("garage-ethanol-bloc");
  if (genre === "voiture" && peutConvertir({ genre, fiche: voitureParId(id) }, garageStore.carnet(genre, id).annee)) {
    const h3 = document.createElement("h3"), row = document.createElement("div"), acquis = garageStore.ethanolAcquis(id), monte = prep.ethanol === true; h3.textContent = "Conversion à l'éthanol"; row.className = "palette";
    row.append(makeReset("Essence seule", !monte, () => choisirAtelier((q) => { q.ethanol = false; })), makeReset(garageStore.illimite || acquis ? "Boîtier éthanol E85 (acquis)" : `Boîtier éthanol E85 (${remiser(PRIX_ETHANOL, tarifs.pieces).toLocaleString("fr-FR")} €)`, monte, () => choisirAtelier((q) => { q.ethanol = true; })));
    const gain = Math.round((1 - (CARBURANTS.e85.prix * (1 + SURCONSO_E85)) / CARBURANTS.e10.prix) * 100); ethBloc.hidden = !preparationIci(garageActif, carteActive.garages, garageStore.illimite);
    ethBloc.replaceChildren(h3, balise("p", `Véhicule compatible : environ ${gain} % de moins sur le budget carburant.`), row, balise("small", "Pose et homologation comprises. E85 et essence se mélangent librement ; environ un quart de consommation en plus, sans gain de puissance."));
  } else { ethBloc.hidden = true; ethBloc.replaceChildren(); }
  rendreProjet();
}

$("fermer-garage").onclick = () => basculerGarage(false);
$("btn-garage").onclick = () => { if (ouvrirEpave()) return; const q = aLaPompe(); if (q) ouvrirPompe(q); else if (auPaddock()) ouvrirPaddock(); else if (auGonfleur) regonfler(); else if (concessionVisitee) entrerConcession(concessionVisitee); else basculerGarage(true); };
/** Ce qu'ouvre le bouton d'atelier du menu : partout au bac à sable ; en carrière, seulement le garage ou le logement où l'on est garé. */
function atelierDuMenu(): { nom: string; ouvrir: () => void } | null {
  if (epreuve || sejour) return null;
  if (mode === "bac") return { nom: "Atelier & Tuning", ouvrir: () => basculerGarage(true) };
  const g = garageProche(v.x, v.z, ateliersPour(carteActive.garages, v.genre)); if (g && g.dist <= RAYON_GARAGE) return { nom: "Atelier & Tuning", ouvrir: () => basculerGarage(true, g.garage) };
  const l = logementProche(carteActive, v.x, v.z); return l && chezMoi(l) ? { nom: "Chez vous", ouvrir: () => ouvrirMaison(l) } : null;
}
$("ouvrir-garage-menu").onclick = () => atelierDuMenu()?.ouvrir();
$("garage-reset").onclick = () => {
  const c = garageStore.illimite; choisirAtelier((q) => { Object.assign(q, choixOrigine(q)); }); if (c) dire("Véhicule remis d'origine (pièces achetées conservées)", 2);
};

/** Éco → Route → Sport → Manuelle. */
const ORDRE_BOITE: (ModeBoite | "manuelle")[] = ["eco", "route", "sport", "manuelle"];
const boiteActuelle = () => (aides.boiteAuto ? aides.modeBoite : "manuelle");
const nomBoite = (b: ModeBoite | "manuelle") => (b === "manuelle" ? "Manuelle" : MODES_BOITE[b].nom);
function reglerBoite(b: ModeBoite | "manuelle") {
  memoireBoite.noter(b);
  aides.boiteAuto = b !== "manuelle";
  // En manuel, l'accélérateur garde la réponse vive du mode Sport.
  aides.modeBoite = b === "manuelle" ? "sport" : b;
  entrees.mobile.synchroniserUi(pause, aides.boiteAuto);
  garder();
}
/** La boîte d'origine du véhicule qu'on vient de prendre. */
function suivreBoite() {
  if (memoireBoite.id === v.fiche.id) return;
  const avant = boiteActuelle(), b = memoireBoite.prendre(v.fiche.id, avant);
  if (b !== avant) reglerBoite(b);
}
/** Réglages d'une hybride ou d'une électrique : au bouton, au clavier, aux palettes de la manette. */
function reglerEnergie(quoi: BoutonEnergie | "pedale" | "plus" | "moins") {
  const e = v.energie;
  if (quoi === "boost") return dire(e?.appuyerBoost(v.carburant / Math.max(0.1, v.capaciteReservoir), voiture.rapport > 0) || "Ce véhicule n'a pas ce réglage", 1.6);
  if (!e?.reglable) { if (quoi === "retenue" || quoi === "pedale") dire("Ce véhicule n'a pas ce réglage", 1.4); return; }
  const texte = quoi === "source" || (quoi === "pedale" && e.options.sources) ? e.sourceSuivante((s) => voiture.refusSource(s)) : quoi === "mode" ? e.modeSuivant(v === voiture ? voiture.refusVe : "") : quoi === "retenue" ? e.niveauSuivant() : quoi === "pedale" ? e.basculerPedale() || "Ce véhicule n'a pas ce réglage" : e.palette(quoi === "plus" ? 1 : -1);
  if (texte) dire(texte, 1.8);
  garderEnergie(stockage, v);
}
/** Palettes : sur un véhicule sans rapports, elles règlent la récupération. En manuel, à l'arrêt, elles gardent la marche arrière. */
/** Touches du régulateur, au clavier, à la manette ou à l'écran. */
function reglerRegul(a: Action) {
  const gaz = entrees.commandes.gaz, texte = a === "regul" ? regul.basculer(v, gaz) : a === "regulReprise" ? regul.appuyer(v, gaz) : a === "regulEcart" ? regul.ecartSuivant() : !regul.present || !regul.consigne ? regul.reprendre(v, gaz) : "";
  if (texte) dire(texte, 1.6);
}
/** Maintien de voie du véhicule conduit. Le choix du joueur vaut pour tous ceux qui en ont un. */
let maintien = new MaintienVoie(null), voieVoulue = lus.maintienVoie !== false;
let oeil: ReturnType<typeof creerOeil> | null = null, oeilDe: LecteurVoie | null = null;
function basculerVoie() { const t = maintien.basculer(); if (maintien.type) { voieVoulue = maintien.voulu; garder(); } dire(t, 1.6, "voie", maintien.voulu && maintien.type ? "vert" : "blanc"); }
function tenirVoie(cmd: Commandes, dt: number): Commandes {
  if (!(v === voiture && maintien.type)) return cmd;
  lireLesVoies();
  if (oeilDe !== lireVoie) { oeilDe = lireVoie; oeil = lireVoie && creerOeil(lireVoie); }
  maintien.voulu = voieVoulue;
  // Rien à lire à petite allure, en marche arrière ou en l'air : on s'épargne la recherche.
  const vue = voieVoulue && v.u > 14 && !v.chute ? vueVoie(oeil?.(v.x, v.z, v.y, v.cap) ?? null, carteActive.noeuds ?? [], v.x, v.z, v.cap, v.u) : null, avant = maintien.mains;
  maintien.touche = doigtVolant();
  const direction = maintien.conduire({ volant: cmd.direction, frein: Math.max(pedales.freinAvant, pedales.freinMain), aveugle: meteo.averse, panne: v.ennuis.camera }, { u: v.u, lacet: v.lacet, empattement: voiture.fiche.empattement, demiLargeur: v.gabarit.demiLargeur, course: voiture.butee, sousVirage: voiture.sousVirage }, vue, dt);
  if (!maintien.mains && avant) effacerAppel();
  if (maintien.mains && !avant) { appelerMains("Gardez les mains sur le volant", 3, "orange"); entrees.vibrer(0.2, 0.5, temps); }
  if (maintien.avis) { dire(maintien.avis, 2.6, "voie", "orange"); maintien.avis = ""; }
  return direction === cmd.direction ? cmd : { ...cmd, direction };
}
/** Conduite autonome supervisée : elle prend le pas sur le régulateur et le maintien de voie, qui attendent leur tour. */
const autonome = new ConduiteAuto(), CLE_ALLURE = "b3d.allureAuto";
{ const k = ALLURES.findIndex((a) => a.id === stockage?.getItem(CLE_ALLURE)); if (k >= 0) autonome.allure = k; }
/** Allure de la conduite autonome : plus vive, plus posée, ou la suivante. Retenue d'une partie à l'autre. */
function changerAllure(pas = 0) {
  dire(autonome.changerAllure(pas), 1.6, "volant");
  try { stockage?.setItem(CLE_ALLURE, ALLURES[autonome.allure].id); } catch { /* stockage refusé */ }
}
/** Le régulateur tenait une allure quand elle s'est mise en marche. */
let regulAvant = false;
const autonomeEquipee = () => v === voiture && garageStore.autonomeAcquise(voiture.fiche.id);
function contexteAutonome() {
  lireLesVoies();
  // Vers le repère du joueur ou la mission en cours, comme le GPS ; sans eux, la route.
  const m = enService() ? enMission()[0] : livraisons.suivie;
  const destination = repere ?? (m ? (m.statut === "en_cours" ? m.arrivee : m.depart) : null);
  // Les bêtes qui traversent comptent comme des obstacles ordinaires.
  const betes = campagne.gibier?.betes ?? [], usagers = betes.length ? [...tousUsagers, ...betes.map((b) => ({ x: b.x, z: b.z, y: b.y, cap: b.cap, vx: Math.sin(b.cap) * b.vit, vz: -Math.cos(b.cap) * b.vit, dl: 0.4, dL: 0.8 }) as Usager)] : tousUsagers;
  return { trafic: traficActif as TraficReseau, usagers, destination, pluie: mouille, voie: lireVoie };
}
function basculerAutonome() {
  if (autonome.active) { autonome.couper(); finirAutonome(); dire("Conduite autonome coupée", 1.6, "volant"); return; }
  if (v !== voiture || !MODELES_AUTONOMES.has(voiture.fiche.id)) { dire("Ce véhicule ne propose pas la conduite autonome", 2, "volant"); return; }
  if (!autonomeEquipee()) { dire(`${NOM_CONDUITE_AUTO} : option à prendre au garage`, 2.6, "volant"); return; }
  const lieu = epreuve ? "pendant une épreuve" : courseKart || carteActive.estPiste || circuitIci() || !(traficActif instanceof TraficReseau) ? "sur une piste" : "";
  const refus = lieu || autonome.engager(v, contexteAutonome(), entrees.commandes.direction);
  if (refus) { dire(`Conduite autonome indisponible : ${refus}`, 2.6, "volant", "orange"); return; }
  regulAvant = regul.actif; regul.arreter();
  dire(`${NOM_CONDUITE_AUTO}. Gardez l'attention sur la route`, 3, "volant", "vert");
}
/** Rendre la main : le régulateur reprend s'il tenait une allure et que l'on roule encore assez vite, sans freiner. */
function finirAutonome(freine = false) {
  if (regulAvant && !freine && v.u * 3.6 >= regul.equipement.min) regul.reprendre(v, entrees.commandes.gaz);
  regulAvant = false;
}
function annoncerAutonome() {
  for (const a of autonome.avis.splice(0)) { (autonome.etat === "rappel" || autonome.etat === "alerte" ? appelerMains(a.texte, a.duree, a.niveau) : dire(a.texte, a.duree, "volant", a.niveau)); if (a.niveau === "rouge") entrees.vibrer(1, 1, temps); else if (a.niveau === "orange") entrees.vibrer(0.2, 0.5, temps); }
}
function tenirAutonome(cmd: Commandes, dt: number): Commandes | null {
  if (!autonome.active) return null;
  if (!autonomeEquipee() || epreuve || circuitIci() || !(traficActif instanceof TraficReseau)) { autonome.couper(); regulAvant = false; return null; }
  const attendait = autonome.etat === "rappel" || autonome.etat === "alerte"; autonome.touche = doigtVolant();
  const c = autonome.conduire(cmd, v, dt, contexteAutonome());
  if (attendait && autonome.etat === "active") effacerAppel();
  annoncerAutonome();
  if (autonome.active) return c;
  finirAutonome(Math.max(cmd.freinAvant, cmd.freinArriere, cmd.freinMain) > 0.1);
  return null;
}
/** Limitation là où roule le joueur, relue quatre fois par seconde ; en travers d'un carrefour ou hors de la route, on garde la dernière un court instant. */
let limiteVue: number | null = null, prochaineLimite = 0, limiteVueA = 0;
function suivreLimite() {
  if (temps >= prochaineLimite || temps < prochaineLimite - 1) {
    prochaineLimite = temps + 0.25;
    lireLesVoies();
    const voie = lireVoie?.(v.x, v.z, v.y), id = voie?.route, r = id === undefined ? undefined : carteActive.routes.find((q) => q.id === String(id)), p = r?.points[Math.round(((voie?.s ?? 0) / r.points[r.points.length - 1].s) * (r.points.length - 1))], l = r ? limiteEn(r, voie?.s ?? 0, mouille, p && Math.sin(v.cap) * p.tx - Math.cos(v.cap) * p.tz < 0 ? -1 : 1) : null;
    if (l !== null || (r && limiteLegale(r) === null) || temps - limiteVueA > 3 || temps < limiteVueA) { limiteVue = l; limiteVueA = temps; }
  }
  regul.limite = limiteVue;
}
const lecteurDe = (c: Carte): LecteurVoie => c.estPiste ? (x, z) => { const p = projeter(x, z); return p && Math.abs(p.d) < 9 ? { route: "piste", d: p.d, tx: PISTE[p.index].tx, tz: PISTE[p.index].tz } : null; } : c.lireVoie ?? creerLecteurVoie(c.routes);
function lireLesVoies() { if (voieDe === carteActive) return; voieDe = carteActive; lireVoie = lecteurDe(carteActive); }
/** Aides absentes du modèle : dites une fois en prenant le volant, après le nom du véhicule. */
let equipementDit: unknown = null, equipementQuand = 0, equipementFin = 0;
function suivreEquipement() {
  const cle = aides.origine ? v.fiche : null;
  if (cle === equipementDit) return;
  if (!cle) { equipementDit = null; equipementQuand = 0; return; }
  if (!equipementQuand) { equipementQuand = temps + 2.4; return; }
  if (temps < equipementQuand) return;
  equipementDit = cle; equipementQuand = 0;
  const m = manquesDe(v.genre, v.electronique); if (m) { dire(m, 3.2); equipementFin = temps + 3.2; }
}
/** Interrupteur du panneau des aides : mêmes réglages et même sauvegarde que les cases du menu, et le nom du niveau suit la même règle. */
function basculerAide(a: AidePanneau) {
  const etat = etatAides(v, aides).find((x) => x.aide === a); if (!etat) return;
  if (etat.absente) return dire(`Non équipé : ${a === "abs" ? "ABS" : a === "antipatinage" ? "antipatinage" : a === "cabrage" ? "anti-wheeling" : "antidérapage"}`, 2.4);
  if (a === "abs") aides.abs = !aides.abs; else cranSuivant(aides, a, v.genre, v.fiche.id); garder(); menu();
}
/** Gros gibier : traversées, et ce que la caméra de l'adaptatif en voit. */
function suivreGibier(dt: number) {
  const g = campagne.gibier; if (!g) return;
  if (epreuve) { g.vider(); if (traficActif instanceof TraficReseau) traficActif.betes = []; return; }
  g.pas(Math.min(0.05, dt), v, heure, true, tousUsagers);
  if (traficActif instanceof TraficReseau) traficActif.betes = g.betes;
  const vu = regul.actif && regul.adaptatif ? g.detecter(v, regul.equipement, monde.nuit, dt) : null;
  if (vu) regul.freinerPour(v, vu);
}
/** Le régulateur complète les pédales du joueur. */
function reguler(cmd: Commandes, dt: number): Commandes {
  if (cmd.embrayage && sansEmbrayage(v.fiche)) cmd = { ...cmd, embrayage: 0 };
  // Freins usés : la pédale descend plus loin. Le régulateur, lui, commande directement les freins.
  const course = v.ennuis.course; if (course > 0) cmd = { ...cmd, freinAvant: presser(cmd.freinAvant, course), freinArriere: presser(cmd.freinArriere, course) };
  if (regulDe !== v.fiche) { regulDe = v.fiche; const e = regul.ecart; regul = new Regulateur(equipementDe(v.genre, v.fiche.id)); regul.ecart = e; maintien = new MaintienVoie(equipementDe(v.genre, v.fiche.id).voie ?? null); }
  const seule = tenirAutonome(cmd, dt);
  if (seule) { appuiRegul.suivre(0, dt); return seule; }
  cmd = tenirVoie(cmd, dt);
  const pas = appuiRegul.suivre(panneauRegul.lireSens() || entrees.sensRegul, dt);
  if (pas && regul.consigne) { const t = regul.regler(pas); if (t && !regul.actif) dire(t, 1.2, "regulateur"); }
  if (!regul.present) return cmd;
  if (regul.adaptatif && regul.actif) lireLesVoies();
  const c = regul.conduire(cmd, v, dt, tousUsagers, lireVoie);
  if (regul.avis) { if (regul.alerte) dire(regul.avis, 2.5, "choc", "rouge"); else dire(regul.avis, 2.2, "regulateur", "orange"); if (regul.alerte) { entrees.vibrer(1, 1, temps); son.alerter(); } regul.avis = ""; }
  return c;
}
const palettesEnergie = () => Boolean(v.energie?.reglable) && (aides.boiteAuto || v.u > 2);
function changerBoite() {
  if (v.energie?.options.modes) { reglerEnergie("mode"); return; }
  const b = ORDRE_BOITE[(ORDRE_BOITE.indexOf(boiteActuelle()) + 1) % ORDRE_BOITE.length];
  reglerBoite(b);
  dire(b === "manuelle" ? `Boîte manuelle : ${entrees.mobile.actif ? "touches + et −" : `${nomTouche(entrees.touches.monter[0])} et ${nomTouche(entrees.touches.descendre[0])}`}` : `Boîte automatique, mode ${nomBoite(b)}`, 2);
}

// --- Menu
type Bascule = { [K in keyof Aides]-?: Aides[K] extends boolean ? K : never }[keyof Aides];
type Curseur = Exclude<keyof Aides, Bascule | "modeBoite" | "crans">;
const nomOrgane = (k: Organe) => nomElement(k, v.electrique, sansEmbrayage(v.fiche));
const sansEmbrayage = (f: { electrique?: boolean; hybride?: unknown; sansPedale?: boolean }) => Boolean(f.electrique || f.hybride || f.sansPedale);
const BASCULES: Record<Bascule, string> = {
  origine: "Équipement d'origine : seulement les aides du vrai modèle",
  equilibre: "Pilotage assisté (équilibre à moto, volant en voiture)",
  abs: "ABS",
  antipatinage: "Antipatinage (TC)",
  cabrage: "Anti-wheeling (moto)",
  stabilite: "Antidérapage ESP (voiture)",
  boiteAuto: "Boîte automatique",
  embrayageAuto: "Embrayage automatique",
};
const pourcent = (x: number) => `${Math.round(x * 100)} %`;
const CURSEURS: Record<Curseur, { nom: string; aide: string; min: number; max: number; pas: number; dire: (x: number) => string }> = {
  rattrapage: { nom: "Rattrapage des glissades", aide: "À gauche, aucune aide ; à droite, la glissade est rattrapée plus fort. Au-delà de 100 %, la voiture se redresse presque seule", min: 0, max: 1.5, pas: 0.1, dire: (x) => (x ? pourcent(x) : "aucun") },
  adherence: { nom: "Adhérence des pneus", aide: "100 % : pneus réels. À gauche, moins d'accroche ; à droite, les pneus pardonnent davantage", min: 0.8 * GRIP, max: 2 * GRIP, pas: 0.01 * GRIP, dire: (x) => pourcent(x / GRIP) },
  vivacite: { nom: "Vivacité de direction", aide: "À gauche, direction plus lente ; à droite, plus rapide", min: 0.6, max: 1.6, pas: 0.05, dire: pourcent },
  chocs: { nom: "Choc moto encaissé sans chute", aide: "À gauche, on tombe au moindre choc ; à droite, il faut taper plus fort pour tomber", min: 2, max: 25, pas: 0.5, dire: (x) => `${Math.round(x * 3.6)} km/h` },
};
const STYLES: Record<Qualite, string> = { fluide: "Fluide", moyen: "Moyen", hd: "HD", ultra: "Ultra" };
const MODES_MOBILE: Record<ModeMobile, string> = { auto: "Auto", accelero: "Accéléromètre", tactile: "Curseur", off: "Désactivé" };
const ORIENTATIONS_MOBILE: Record<OrientationMobile, string> = { auto: "Auto", paysage: "Paysage", portrait: "Portrait" };
const AZERTY: Record<string, string> = { KeyW: "Z", KeyA: "Q", KeyQ: "A", KeyZ: "W", Semicolon: "M", Period: ":" };
const nomTouche = (c: string) => ({ ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Space: "Espace", ShiftLeft: "Maj gauche", ShiftRight: "Maj droite", Backspace: "Retour arrière", Escape: "Échap" } as Record<string, string>)[c]
  ?? (disposition?.get(c) ?? (navigator.language.startsWith("fr") ? AZERTY[c] : undefined) ?? (c === "Period" ? "." : c.replace(/^Key|^Digit/, ""))).toUpperCase();
let disposition: Map<string, string> | undefined;
const nav = navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } };
nav.keyboard?.getLayoutMap?.().then((d) => { disposition = d; menu(); }).catch(() => {});

let aRefaire = false; // nouvelle partie : le véhicule en mémoire porte encore l'ancienne préparation
/** Concession sous ce point, ou vendeur d'occasion ; ces derniers sont fermés au bac à sable, où tout est déjà débloqué. */
const vendeurSous = (x: number, z: number) => concessionSous(carteActive.concessions, x, z) ?? (garageStore.illimite ? null : concessionSous(carteActive.parcs, x, z));
const estParc = (c: Concession): c is Parc => "slogan" in c;
/** Concession où le joueur s'est arrêté, temps passé à l'arrêt, et dernière visitée : le menu ne se rouvre qu'après avoir quitté le parking. */
let concessionVisitee: Concession | null = null, arretConcession = 0;
function suivreConcession(dt: number) {
  const c = epreuve || pret || traque() ? null : vendeurSous(v.x, v.z);
  if (!c) { concessionVisitee = null; arretConcession = 0; return; }
  if (c === concessionVisitee) return;
  if (v.vitesse > 0.6 || v.chute || pantin.actif || horsService(degatsActifs())) { if (arretConcession === 0) { arretConcession = 0.001; dire(`${c.nom} : arrêtez-vous pour voir les modèles`, 2.6); } return; }
  arretConcession += dt; if (arretConcession < 0.7) return;
  // À l'arrêt : un court mouvement montre la façade, puis le menu s'ouvre ; repartir l'annule.
  concessionVisitee = c; arretConcession = 0; montrerLieu(c, "roule"); concessionAttendue = c;
}
let concessionAttendue: Concession | null = null, garageVu: Garage | null = null, arretGarage = 0;
/** Arrêt dans la baie d'un garage : la vue d'ensemble se met en place une fois par visite. */
function suivreArrivee(dt: number, gaz: number) {
  arrivee.suivre(camera, v.x, v.z, gaz, moinsAnime.matches);
  if (concessionAttendue && (!concessionVisitee || !arrivee.active)) concessionAttendue = null;
  if (concessionAttendue && !camera.enMouvement) { const c = concessionAttendue; concessionAttendue = null; entrerConcession(c); return; }
  const g = epreuve || sejour || traque() ? null : garageProche(v.x, v.z, carteActive.garages), ici = g && g.dist <= RAYON_GARAGE ? g.garage : null;
  if (!ici) { garageVu = null; arretGarage = 0; return; }
  if (ici === garageVu || v.vitesse > 0.4 || gaz > 0.05 || v.chute || pantin.actif) { arretGarage = 0; return; }
  if ((arretGarage += dt) < 0.6) return;
  garageVu = ici; arretGarage = 0; if (!arrivee.active) montrerLieu(ici, "roule");
}
function entrerConcession(c: Concession) { if (!arrivee.active) montrerLieu(c, "fixe"); camera.interrompre(); mettrePause(true); $("menu").hidden = true; montrerShowroom(c); }
/** Occasion déjà marquée : deux creux dans la tôle, aucun organe touché. */
function cabosser(b: number) {
  const d = degatsActifs(), G = v.gabarit; d.total = Math.max(d.total, b);
  if (v === moto) { modeleMoto.appliquerDegats(b); return; }
  modeleVoiture.deformer(G.demiLargeur, G.demiLongueur * 0.35, -1, 0, 0.12 + b * 0.5); modeleVoiture.deformer(-G.demiLargeur * 0.6, G.demiLongueur, 0, -1, 0.1 + b * 0.4);
}
/** Le véhicule choisi attend sur l'aire de la concession, pas au milieu de la route. */
function garerDevant(c: Concession) {
  const g = v.gabarit, p = pointArrivee(c, carteActive, tousUsagers, g.demiLargeur, g.demiLongueur);
  placerPoint(p.x, p.z, p.cap); concessionVisitee = c;
}
const occasionChez = (c: Concession) => (mode === "bac" ? null : occasionDe(c, c.genre === "moto" ? MOTOS : VOITURES_EN_VENTE, prixVehicule, Date.now()));
/** Vendeur d'occasions sérieuses d'un garage BD, au format d'une concession. */
const vendeurAd = (g: Garage): Concession => ({ id: g.id, nom: g.nom, genre: "voiture", marques: [], couleur: 0xd9000d, accent: 0xffffff, style: "boite", police: "", x: g.x, z: g.z, cap: g.cap, lieu: g.lieu ?? "" });
/** `sures` : les occasions révisées d'un garage BD ; on reste alors dans sa baie. */
/** Teintes d'usine prises à l'achat et absentes du nuancier de l'atelier : on peut y revenir. */
const teintesAcquises = (usine: readonly { nom: string; hex: number }[], atelier: readonly { hex: number }[], acquises: readonly number[]) =>
  usine.filter((c) => acquises.includes(c.hex) && !atelier.some((x) => x.hex === c.hex));
function montrerShowroom(chez?: Concession, sures?: ReturnType<typeof occasionsSures>) {
  const lot = sures ?? (chez && estParc(chez) ? annoncesDe(chez, chez.genre === "moto" ? MOTOS : VOITURES_EN_VENTE, prixVehicule, Date.now()) : undefined), occasion = chez && !lot ? occasionChez(chez) : null, quand = Date.now();
  let bosses = 0, debut = false; // premier véhicule acheté : on part aussitôt, sans repasser par le menu
  ouvrirShowroom({
    chez: chez && { nom: chez.nom, marques: chez.marques, couleur: chez.couleur, occasion, lot },
    annonces: (g) => occasionsDepart(g, g === "moto" ? MOTOS : VOITURES_EN_VENTE, prixVehicule, garageStore.credits, quand),
    motos: MOTOS, voitures: garageStore.parc.length || mode === "bac" ? [...VOITURES, ...KARTS] : VOITURES, prete: (f) => KARTS.some((k) => k.id === f.id), genre: chez?.genre ?? v.genre, actif: () => v.fiche.id, genreActif: () => v.genre, kilometrage: (g, id) => garageStore.kilometres(g, id),
    choisir: (genre, id) => { const kart = genre === "voiture" && KARTS.find((k) => k.id === id); if (kart) { prendreKart(kart); menu(); return; } finirService(); if (garageStore.perte) { garageStore.oublierPerte(); aRefaire = true; } if (genre === "moto") selectionnerMoto(id, aRefaire); else selectionnerVoiture(id, aRefaire); aRefaire = false; if (rentrerChezSoi) { rentrerChezSoi = false; garerChezSoi(); } else if (chez && !sures) garerDevant(chez); if (bosses) { cabosser(bosses); bosses = 0; } menu(); },
    emport: emportVehicule,
    peindre: mode !== "bac" ? undefined : (g, id, c) => { garageStore.choisirUsine(g, id, c); aRefaire = true; },
    fermer: (roule) => { const suite = apresChoix; apresChoix = null; if (suite) { suite(); return; } menu(); if (ouvrirEpave()) return; if (debut) { debut = false; prendreRoute(); } else if (chez) mettrePause(false); else if (roule) prendreRoute(); },
    achat: mode === "bac" ? undefined : {
      credits: () => garageStore.credits, possede: (g, id) => garageStore.possede(g, id), premier: () => garageStore.parc.length === 0 && !garageStore.perte, places: () => ({ pris: garageStore.parc.length, total: garageStore.places }), echange: echangeDe,
      acheter: (g, id, occ, prix, usine) => {
        const f = g === "moto" ? motoParId(id) : voitureParId(id), premier = garageStore.parc.length === 0, rendu = echangeDe(), res = garageStore.acheterVehicule(g, id, occ?.prix ?? prix ?? prixVehicule(f), usine, rendu ?? undefined);
        if (res.ok && rendu) reparerVehicule(v, true);
        if (res.ok && usine) aRefaire = true;
        if (res.ok && occ) { garageStore.remplacerCarnet(g, id, occ.carnet); bosses = occ.bosses ?? 0; }
        if (res.ok && premier) { rentrerChezSoi = debut = true; dire(`${f.nom} est à vous. Pour bien débuter : Menu, Réglages, Aide`, 6); } else dire(res.ok ? `${f.nom} est à vous` : res.raison!, 2.2);
        return res.ok;
      },
      payer: (prix) => garageStore.depenser(prix),
      revente: revendre,
    },
  });
}
/** Nom du véhicule de ce genre qu'on prendra : celui en mémoire s'il est à soi, sinon le premier du garage. */
function aMoi(genre: "moto" | "voiture"): string {
  const f = genre === "moto" ? moto.fiche : voiture.fiche;
  if (garageStore.possede(genre, f.id)) return f.nom;
  const k = garageStore.parc.find((p) => p.genre === genre);
  return k ? (genre === "moto" ? motoParId(k.id) : voitureParId(k.id)).nom : "";
}
/** Se remet au volant d'un véhicule acheté ; sans aucun, la campagne commence par le choix du budget. */
function assurerVehicule() {
  if (ouvrirEpave()) return;
  if (garageStore.possede(v.genre, v.fiche.id)) return;
  const l = garageStore.parc, k = l.find((p) => p.genre === v.genre) ?? l[0];
  if (!k) {
    if (!garageStore.inconnus.length) { if (!pause) mettrePause(true); else menu(); return; } // première visite : l'accueil et ses quatre entrées
    garageStore.offrir(v.genre, v.fiche.id); dire("Vos véhicules n'existent pas dans cette version du jeu : celui-ci vous est offert en attendant", 6); return;
  }
  if (k.genre === "moto") selectionnerMoto(k.id); else selectionnerVoiture(k.id);
}
/** Reprise et prix entre particuliers d'un véhicule du garage. */
function valeurDe(genre: "moto" | "voiture", id: string) {
  const f = genre === "moto" ? motoParId(id) : voitureParId(id), degats = v.genre === genre && v.fiche.id === id ? degatsActifs().total : 0;
  return estimer(genre, id, prixVehicule(f), garageStore.carnet(genre, id), degats, garageStore.valeurPieces(genre, id));
}
/** Garage plein : ce que le vendeur donne du véhicule conduit. */
const echangeDe = () => (garageStore.garagePlein && !pret && !epreuve && garageStore.possede(v.genre, v.fiche.id) ? { genre: v.genre, id: v.fiche.id, nom: v.fiche.nom, prix: valeurDe(v.genre, v.fiche.id).reprise } : null);
/** Ce que rapporte un véhicule du garage ; les dégâts comptent pour celui qu'on conduit. */
function revendre(genre: "moto" | "voiture", id: string) {
  if (garageStore.parc.length < 2 || !garageStore.possede(genre, id)) return null;
  const f = genre === "moto" ? motoParId(id) : voitureParId(id), actif = v.genre === genre && v.fiche.id === id, { reprise, particulier: estime } = valeurDe(genre, id);
  return {
    reprise, estime, annonce: garageStore.annonce(genre, id), annoncer: (oui: boolean) => garageStore.annoncer(genre, id, oui),
    vendre: (prix: number) => {
      if (!garageStore.vendreVehicule(genre, id, prix)) return;
      if (actif) { reparerVehicule(v, true); assurerVehicule(); } garder(); dire(`${f.nom} vendu ${euros(prix)}`, 2.5);
    },
  };
}
/** Secours réels, à côté de la police : cochés d'office en solo, sans effet à plusieurs. */
function menuSecours() {
  const b = document.createElement("button"); b.type = "button"; b.textContent = "Secours réels"; b.disabled = multi.actif; b.setAttribute("aria-pressed", String(secoursReels && !multi.actif));
  b.onclick = () => { secoursReels = !secoursReels; garder(); menuSecours(); }; $("secours-reels").replaceChildren(b);
}
/** Police, radars, permis et boîtier d'alerte, dans l'onglet Partie. */
function menuPermis() {
  const q = garageStore.permis, bouton = (t: string, on: boolean | null, f: () => void, actif = true) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (on !== null) b.setAttribute("aria-pressed", String(on)); b.disabled = !actif; b.onclick = () => { f(); garageStore.garderPermis(); garder(); menu(); }; return b; };
  $("police").replaceChildren(bouton("Ni radars ni police", !controlesActifs(), () => { radarsFixes = voituresRadar = policeActive = false; }), bouton("Radars fixes", radarsFixes, () => { radarsFixes = !radarsFixes; }), bouton("Voitures-radars", voituresRadar, () => { voituresRadar = !voituresRadar; reglerCirculation(circulation); }), bouton("Police", policeActive, () => { policeActive = !policeActive; }), ...(controlesActifs() ? [bouton("Rappels du code", rappelsCode, () => { rappelsCode = !rappelsCode; })] : []), ...(mode === "bac" && controlesActifs() ? [bouton("Boîtier d'alerte", boitierBac, () => { boitierBac = !boitierBac; })] : []));
  $("police-bac").hidden = mode !== "bac";
  for (const [id, actif, valeur, poser] of [["radars", radarsFixes || voituresRadar, densiteRadars, (x: number) => { densiteRadars = x; }], ["controles", policeActive, densitePolice, (x: number) => { densitePolice = x; }]] as const) {
    const c = $(`${id}-part`) as HTMLInputElement, texte = () => { $(`${id}-val`).textContent = NOMS_DENSITE[c.valueAsNumber]; };
    $(`${id}-reglage`).hidden = !actif; c.max = String(DENSITES.length - 1); c.value = String((DENSITES as readonly number[]).indexOf(valeur)); texte();
    c.oninput = texte; c.onchange = () => { poser(DENSITES[c.valueAsNumber]); police.regler(densiteRadars, densitePolice); garder(); };
  }
  const suivi = controlesActifs() && mode !== "bac"; $("bloc-permis").hidden = !suivi;
  $("permis-info").textContent = q.ecole > 0 ? "Permis invalidé : une minute d'auto-école vous attend dès que vous reprenez la route." : `Permis : ${q.points} points sur ${q.max}${q.max < POINTS ? " (période probatoire)" : ""}${q.recidive > 0 ? " • Récidive en cas de nouveau grand excès" : ""}`;
  $("permis-stage").replaceChildren(bouton(`Stage de récupération : +${STAGE.points} points, ${euros(STAGE.prix)}`, null, () => { if (stagePossible(q, garageStore.credits) && garageStore.depenser(STAGE.prix)) { faireStage(q); dire(`Stage effectué : ${q.points} points sur ${q.max}`, 4); } }, stagePossible(q, garageStore.credits)));
  $("stage-info").textContent = q.stage > 0 ? `Prochain stage possible dans ${Math.ceil(q.stage / 60)} min de conduite.` : q.points >= q.max ? "Tous vos points sont là : aucun stage à faire." : "Le stage se règle ici, sans avoir à le suivre. Rouler sans infraction rend aussi des points.";
  $("boitier").replaceChildren(q.boitier
    ? bouton(q.abonne ? "Abonné" : `S'abonner : ${euros(BOITIER.abonnement)} par journée`, q.abonne, () => { if (q.abonne) q.abonne = false; else if (garageStore.depenser(BOITIER.abonnement)) q.abonne = true; else dire("Pas assez d'argent", 2); })
    : bouton(`Acheter et s'abonner : ${euros(BOITIER.prix)}, puis ${euros(BOITIER.abonnement)} par journée`, null, () => { if (garageStore.depenser(BOITIER.prix + BOITIER.abonnement)) q.boitier = q.abonne = true; }, garageStore.credits >= BOITIER.prix + BOITIER.abonnement));
}
// Charte des garages : enseignes, fourgons et textes sont bâtis au démarrage, donc le jeu se recharge.
const appuisCharte = new AppuisSecrets();
function montrerChartes(l: readonly Charte[]) {
  $("charte").replaceChildren(...l.map((c) => {
    const b = document.createElement("button"); b.type = "button"; b.translate = false; b.textContent = c.toUpperCase(); b.setAttribute("aria-pressed", String(c === charte()));
    b.onclick = () => {
      if (c === charte()) { if (l.length === 1 && appuisCharte.appuyer(performance.now())) montrerChartes(["bd", "ad"]); return; }
      try { demanderCharte(sessionStorage, c); } catch { return; } garder(); location.reload();
    }; return b;
  }));
}
montrerChartes(charte() === "bd" ? ["bd"] : ["bd", "ad"]);
$("ecole-menu").onclick = () => mettrePause(true);
// --- Nouvelle partie
let campagneAConfirmer = "", sommeLibre = false;
/** Somme de départ : celle tapée par le joueur vaut pour toutes les difficultés, sinon celle de la carte. `null` : saisie hors bornes, déjà signalée. */
function sommeDepart(d: Difficulte): number | null {
  const c = $("campagne-somme") as HTMLInputElement; if (!sommeLibre && d !== "libre") return DIFFICULTES[d].somme;
  return c.reportValidity() && Number.isFinite(c.valueAsNumber) ? Math.round(c.valueAsNumber) : null;
}
const sansVehicule = () => !garageStore.illimite && !epreuve && garageStore.parc.length === 0 && !garageStore.perte;
/** Un contrat résilié ne le reste pas si les règles ne le prévoient plus. */
function reglesChangees() { const p = garageStore.police; if (p.refus && !regles().resiliation) { p.refus = false; garageStore.garderPolice(); } blesse &&= regles().hopital; }
const pourCent = (x: number) => `${Math.round(x * 100)} %`;
const AIDES_PERSO = {
  gains: "À gauche, missions et primes rapportent moins ; à droite, plus", casse: "À gauche, accidents et assurance coûtent moins ; à droite, plus", plafond: "À gauche, un accident prend peu d'argent ; à droite, il peut tout prendre",
};
const TEXTES_PERSO = {
  gains: "Gains des missions et des primes", casse: "Coût des accidents et de l'assurance", plafond: "Part maximale de l'argent perdue par accident",
  assurance: "Assurance, avec cotisation et bonus-malus", resiliation: "Assurance refusée quand il y a trop de malus", remorquage: "Dépanneuse et garage quand le véhicule est cassé (sinon, il est réparé sur place)", hopital: "Hôpital après un choc très violent",
};
/** Curseurs et cases de la difficulté personnalisée ; `apres` est appelé une fois le réglage changé. */
function champsPerso(apres: () => void): HTMLElement[] {
  const R = DIFFICULTES.libre;
  return [...(Object.keys(BORNES_PERSO) as (keyof typeof BORNES_PERSO)[]).map((k) => {
    const l = document.createElement("label"), i = document.createElement("input"), o = document.createElement("output"), [min, max, pas] = BORNES_PERSO[k];
    l.className = "curseur"; i.type = "range"; i.min = String(min); i.max = String(max); i.step = String(pas); i.value = String(R[k]); i.title = AIDES_PERSO[k]; o.textContent = pourCent(R[k]);
    i.oninput = () => { reglerPerso({ [k]: Number(i.value) }); o.textContent = pourCent(R[k]); }; i.onchange = apres;
    l.append(balise("span", TEXTES_PERSO[k]), i, o); return l;
  }), ...BASCULES_PERSO.map((k) => {
    const l = document.createElement("label"), i = document.createElement("input"); i.type = "checkbox"; i.checked = R[k];
    i.onchange = () => { reglerPerso({ [k]: i.checked }); apres(); }; l.append(i, balise("span", TEXTES_PERSO[k])); return l;
  })];
}
function ouvrirCampagne() {
  const neuve = garageStore.parc.length === 0, budgets = (Object.keys(DIFFICULTES) as Difficulte[]).filter((d) => d !== "libre");
  campagneAConfirmer = ""; sommeLibre = false; ($("campagne-somme") as HTMLInputElement).value = "50000";
  if (!pause) mettrePause(true);
  $("campagne").hidden = false;
  $("campagne-info").textContent = neuve ? "" : "Recommencer efface l'argent, les véhicules, les missions, les médailles et les routes découvertes du mode carrière. Pour la garder, enregistrez-la d'abord dans un fichier (onglet Partie).";
  $("campagne-perso").replaceChildren(...champsPerso(() => {})); { const b = $("campagne-form").querySelector("button")!; b.setAttribute("aria-pressed", "false"); b.textContent = "Commencer"; }
  $("campagne-budgets").replaceChildren(...budgets.map((d) => {
    const b = document.createElement("button"), n = document.createElement("span"), s = document.createElement("strong"), t = document.createElement("small");
    b.type = "button"; n.textContent = DIFFICULTES[d].nom; s.textContent = euros(DIFFICULTES[d].somme); t.textContent = DIFFICULTES[d].dire;
    b.dataset.difficulte = d; b.append(n, s, t); b.onclick = () => commencer(d);
    return b;
  }), (() => {
    const b = document.createElement("button"); b.type = "button"; b.id = "campagne-bac"; b.append(balise("span", "Bac à sable"), balise("strong", "Tout débloqué"), balise("small", "Tous les véhicules, tous les circuits, rien à payer."));
    b.onclick = () => { $("campagne").hidden = true; changerMode("bac"); menu(); }; return b;
  })());
}
function commencer(d: Difficulte) {
  const somme = sommeDepart(d); if (somme === null) return;
  if (garageStore.parc.length && campagneAConfirmer !== `${d}:${somme}`) {
    campagneAConfirmer = `${d}:${somme}`;
    // Le choix en attente se voit : bouton bleu, et la consigne sur le bouton même.
    const libre = d === "libre", envoi = $("campagne-form").querySelector("button")!; envoi.setAttribute("aria-pressed", String(libre)); envoi.textContent = libre ? "Confirmer" : "Commencer";
    for (const b of $("campagne-budgets").querySelectorAll<HTMLElement>("[data-difficulte]")) { const ici = b.dataset.difficulte === d; b.setAttribute("aria-pressed", String(ici)); b.querySelector("small")!.textContent = ici ? "Choisi. Touchez encore pour commencer : la carrière en cours sera effacée." : DIFFICULTES[b.dataset.difficulte as Difficulte].dire; }
    $("campagne-info").textContent = `La carrière en cours sera effacée. Touchez encore pour repartir avec ${euros(somme)}.`;
    return;
  }
  if (sejour) reprendreGrandeCarte(); // nouvelle carrière lancée depuis le circuit
  if (stockage && garageStore.parc.length) mettreDeCote(stockage, __VERSION__);
  difficulte = d; reglesChangees();
  reparerVehicule(v, true);
  reglerBoite(memoireBoite.neuve());
  garageStore.nouvellePartie(somme); aRefaire = true; dureeCycle = 60; reglerHeure("cycle"); averses = true; echelleUsure = "x50"; radarsFixes = voituresRadar = policeActive = rappelsCode = secoursReels = true; circulation = "dense"; if (!(traficActif instanceof TraficCircuit)) reglerCirculation(circulation);
  for (const c of [CLE_MEDAILLES, CLE_DECOUVERTE, CLE_MISSIONS]) try { localStorage.removeItem(c + suffixe()); } catch { /* stockage refusé */ }
  medailles = new Medailles(stockage, CLE_MEDAILLES + suffixe());
  if (guide && !enExploration) decouverte = new Decouverte(carteActive.routes, undefined);
  livraisons.definirRelais(carteActive.relais, carteActive.lieux); reprendreMissions();
  changerRepere(null); itineraire = null; cibleGuide = "";
  $("campagne").hidden = true;
  garder(); montrerSauvegarde(); menu(); $("assistant").hidden = false; allerEtape(0);
}
/** Réglages de départ, un écran à la fois. Chaque écran emprunte les vrais blocs du menu, puis les rend : un seul réglage, deux endroits. */
let etapeAssistant = 0, empruntes: [HTMLElement, Comment][] = [];
const etapesUtiles = () => ETAPES.filter((e) => (!e.assurance || regles().assurance) && (!e.controles || controlesActifs()));
function rendreBlocs() { for (const [e, c] of empruntes) c.replaceWith(e); empruntes = []; }
function allerEtape(n: number) {
  rendreBlocs(); menu(); const L = etapesUtiles(), e = L[n], corps = $("as-corps"); etapeAssistant = n; corps.replaceChildren();
  $("as-etape").textContent = `Étape ${n + 1} sur ${L.length + 1}`; $("as-retour").hidden = n === 0; $("as-passer").hidden = !e; $("as-suite").textContent = e ? "Suivant" : "Choisir mon véhicule";
  $("as-titre").textContent = e ? e.titre : "Tout est prêt"; $("as-texte").textContent = e ? e.texte : "Voici vos réglages.";
  if (e) for (const id of e.blocs) { const b = $(id), c = document.createComment(id); b.replaceWith(c); empruntes.push([b, c]); corps.append(b); }
  else {
    const d = document.createElement("dl"); for (const [nom, id] of RECAPITULATIF) { if (id === "assurances" && !regles().assurance) continue; const l = [...$(id).querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent!); d.append(balise("dt", nom), l.length ? balise("dd", l.join(", ")) : balise("dd", "Aucun")); }
    d.append(balise("dt", "Somme de départ"), balise("dd", euros(garageStore.credits))); corps.append(d);
  }
  $("assistant").scrollTop = $("assistant").firstElementChild!.scrollTop = 0; $("as-suite").focus();
}
function finirAssistant() {
  // Au départ, la formule choisie vaut tout de suite : il n'y a pas de journée en cours.
  rendreBlocs(); const p = garageStore.police; p.formule = p.prochaine; garageStore.garderPolice(); $("assistant").hidden = true; garder(); menu(); montrerShowroom();
}
$("as-suite").onclick = () => { if (etapeAssistant < etapesUtiles().length) allerEtape(etapeAssistant + 1); else finirAssistant(); };
$("as-retour").onclick = () => allerEtape(Math.max(0, etapeAssistant - 1));
$("as-passer").onclick = finirAssistant;
$("campagne-form").onsubmit = (e) => { e.preventDefault(); commencer("libre"); };
$("campagne-somme").oninput = () => { // les cartes montrent la somme avec laquelle on partira vraiment
  const c = $("campagne-somme") as HTMLInputElement; sommeLibre = c.value !== ""; for (const b of $("campagne-budgets").querySelectorAll<HTMLElement>("[data-difficulte]")) b.querySelector("strong")!.textContent = euros(sommeLibre && c.checkValidity() ? Math.round(c.valueAsNumber) : DIFFICULTES[b.dataset.difficulte as Difficulte].somme);
};
$("campagne-annuler").onclick = () => { $("campagne").hidden = true; };
$("campagne-fichier").onclick = () => $("ouvrir-fichier").click();

// --- Onglets
const ONGLETS = { monde: "Carte et départ", jouer: "Bilan", partie: "Partie", conduite: "Conduite", commandes: "Commandes", image: "Image et son", aide: "Aide" } as const;
type Onglet = keyof typeof ONGLETS;
let onglet: Onglet = Object.hasOwn(ONGLETS, lus.onglet) ? lus.onglet : "monde";
/** Écran d'accueil du menu (Solo, Multijoueur, Réglages), choix du mode, puis la page du mode : le jeu et les réglages ont des onglets, l'exploration non. */
type Page = "accueil" | "solo" | "multi" | "jeu" | "explo" | "reglages";
let page: Page = "accueil", /** Lieu réel cherché pour y jouer à plusieurs. */ exploMulti = false, /** Réglages ouverts depuis la partie en cours : « Retour » y ramène. */ reglagesDuJeu = false;
const AVANT: Record<Page, Page> = { accueil: "accueil", solo: "accueil", multi: "accueil", jeu: "accueil", explo: "solo", reglages: "accueil" }, pageAvant = (): Page => (page === "explo" && exploMulti ? "multi" : page === "reglages" && reglagesDuJeu ? "jeu" : AVANT[page]);
const PAGE_DE = (o: Onglet): Page => (o === "monde" || o === "jouer" || o === "partie" ? "jeu" : "reglages");
const dernierOnglet: Record<"jeu" | "reglages", Onglet> = { jeu: "monde", reglages: "conduite" }; if (PAGE_DE(onglet) === "reglages") dernierOnglet.reglages = onglet;
/** Pendant une épreuve, le véhicule, le monde et la partie sont fixés. */
const ongletsVisibles = () => (Object.keys(ONGLETS) as Onglet[]).filter((o) => PAGE_DE(o) === page && (!epreuve || page !== "jeu"));
function allerPage(p: Page) {
  if (p !== "explo") exploMulti = false; reglagesDuJeu = p === "reglages" && page === "jeu"; page = p; if (p === "jeu" || p === "reglages") onglet = dernierOnglet[p]; menu(); ($("menu").querySelector(".panneau") as HTMLElement).scrollTop = 0;
  if (entrees.auPad || document.activeElement === document.body) (p === "solo" || p === "multi" ? $("entrees-menu").querySelector<HTMLElement>("[aria-current], button:not(:disabled)") : p === "explo" ? $("menu-retour") : p === "accueil" ? $("rouler").hidden ? $("entrees-menu").querySelector("button") : $("rouler") : $("onglets").querySelector<HTMLElement>('[aria-selected="true"]'))?.focus();
}
/** Entrée « Carrière » ou « Bac à sable » : change de mode s'il le faut, puis en montre la page. */
function entrerMode(m: Mode) { changerMode(m); if (m === "carriere" && !garageStore.parc.length && !garageStore.inconnus.length) { menu(); ouvrirCampagne(); } else allerPage("jeu"); }
/** Une carrière attend-elle d'être reprise, même depuis le bac à sable ? */
function carriereGardee(): boolean {
  if (mode === "carriere") return garageStore.parc.length > 0;
  try { return (JSON.parse(stockage?.getItem(CLE_GARAGE) ?? "{}").possedes?.length ?? 0) > 0; } catch { return false; }
}
type Entree = [nom: string, dit: string, marque: string, ici: boolean, f: (() => void) | null];
function montrerAccueilMenu() {
  const chezSoi = page === "accueil", choix = chezSoi || page === "solo" || page === "multi", neuf = sansVehicule();
  $("menu").dataset.page = page; $("menu").classList.toggle("neuf", neuf); $("menu").classList.toggle("en-epreuve", Boolean(epreuve)); $("menu-accueil").hidden = !choix; $("menu-exploration").hidden = page !== "explo"; $("explo-multi").hidden = !exploMulti; $("menu-retour").hidden = chezSoi; $("menu-retour").textContent = pageAvant() === "accueil" ? "‹ Menu principal" : "‹ Retour"; $("onglets").hidden = page !== "jeu" && page !== "reglages";
  if (!choix) return;
  const enSalle = multi.phase === "partie", L: Entree[] = [
    ...((epreuve ? [] : page === "solo" ? [
      ["Carrière", carriereGardee() ? "Reprendre où vous en étiez" : "Missions, argent, véhicules à gagner", "", mode === "carriere" && !neuf, () => entrerMode("carriere")],
      ...(carriereGardee() ? [["Nouvelle carrière", "Repartir de zéro", "", false, () => { changerMode("carriere"); menu(); ouvrirCampagne(); }] as Entree] : []),
      ["Bac à sable", "Conduite libre, tout est débloqué", "", mode === "bac" && !enSalle && !enExploration, () => entrerMode("bac")],
      ["Exploration", "Un vrai lieu de votre choix, routes et relief compris", "Bêta", enExploration && !enSalle, () => { enBac(); allerPage("explo"); }],
    ] : page === "multi" ? [
      ["Carrière", "Bientôt : chacun gardera sa propre carrière", "", false, null],
      ["Bac à sable", "Jusqu'à dix sur circuit : créer ou rejoindre une partie", "", enSalle && !enExploration, () => ouvrirMulti()],
      ["Exploration", "Dans un vrai lieu choisi par l'hôte", "Bêta", enSalle && enExploration, () => { if (enExploration || enSalle) ouvrirMulti(); else { enBac(); exploMulti = true; allerPage("explo"); } }],
    ] : [
      ["Solo", "Carrière, bac à sable ou exploration", "", !enSalle && !neuf, () => allerPage("solo")],
      ["Multijoueur", "Entre amis, avec un code ou un lien", "Bêta", enSalle, () => allerPage("multi")],
    ]) as Entree[]),
    ...(chezSoi ? [["Réglages", "Conduite, commandes, image, son et aide", "", false, () => allerPage("reglages")] as Entree] : []),
  ];
  $("entrees-menu").replaceChildren(...L.map(([nom, dit, marque, ici, f]) => {
    const b = document.createElement("button"); b.type = "button"; b.append(balise("strong", nom), balise("small", dit)); if (marque) b.querySelector("strong")!.append(" ", balise("span", marque, "badge-beta"));
    if (ici) b.setAttribute("aria-current", "true"); b.disabled = !f; b.onclick = f; return b;
  }));
}
$("menu-retour").onclick = () => allerPage(pageAvant());
$("ouvrir-reglages").onclick = () => allerPage("reglages"); $("ouvrir-multi-menu").onclick = () => ouvrirMulti();
function changerOnglet(o: Onglet) {
  onglet = o; page = PAGE_DE(o); dernierOnglet[page as "jeu" | "reglages"] = o; garder(); montrerAccueilMenu(); montrerOnglet();
  ($("menu").querySelector(".panneau") as HTMLElement).scrollTop = 0;
}
/** Rubriques d'aide, la première ouverte ; chaque commande avec sa touche du moment et son bouton de manette. */
function montrerAide() {
  const p = $("onglet-aide"), diag = $("diagnostic"), ouvertes = new Set([...p.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.rubrique)), vide = p.childElementCount < 2;
  p.replaceChildren(...AIDE.map((r, i) => {
    const d = document.createElement("details"), s = document.createElement("summary"), h = document.createElement("h2"); d.className = "aide-rubrique"; d.dataset.rubrique = String(i); d.open = vide ? i === 0 : ouvertes.has(String(i));
    h.textContent = r.titre; s.append(h); d.append(s, ...r.texte.map((t) => { const q = document.createElement("p"); q.textContent = t; return q; }));
    if (r.actions.length) {
      const l = document.createElement("div"); l.className = "aide-touches";
      for (const a of r.actions) {
        // Au doigt, le bouton de l'écran remplace la touche ; la manette ne se montre là que si elle est branchée.
        const tactile = entrees.mobile.supportTactile, touche = entrees.touches[a][0], ecran = tactile ? BOUTON_ECRAN[a] ?? "" : touche ? nomTouche(touche) : "", pad = tactile && !entrees.manette ? "" : nomManette(a);
        if (!ecran && !pad) continue;
        const z = document.createElement("span"), n = document.createElement("span"); n.textContent = ACTIONS[a]; z.append(n);
        for (const [nom, classe] of [[ecran, ""], [pad, "aide-pad"]]) if (nom) { const k = document.createElement("kbd"); k.className = classe; k.textContent = nom; z.append(k); }
        l.append(z);
      }
      d.append(l);
    }
    return d;
  }), diag);
}
function montrerOnglet() {
  const l = ongletsVisibles(), actif = l.includes(onglet) ? onglet : l[0] as Onglet | undefined;
  $("onglets").replaceChildren(...l.map((o) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = ONGLETS[o]; b.role = "tab"; b.setAttribute("aria-selected", String(o === actif)); b.setAttribute("aria-controls", `onglet-${o}`);
    b.onclick = () => changerOnglet(o);
    return b;
  }));
  for (const o of Object.keys(ONGLETS)) $(`onglet-${o}`).hidden = o !== actif;
  if (actif === "aide") montrerAide();
}

const MODES: Record<Mode, [string, string]> = {
  carriere: ["Mode carrière", "Livraisons, taxi et épreuves rapportent de l'argent pour acheter et préparer vos véhicules. Les accidents coûtent."],
  bac: ["Bac à sable", "Tous les véhicules sont débloqués, les pièces et peintures sont offertes, les accidents ne coûtent rien et rien ne se gagne. Votre carrière reste intacte."],
};
/** Véhicules qui attendent le joueur à sa première visite du bac à sable ; ensuite, il retrouve les siens. */
const PREMIERS_BAC = { moto: "loup1290", voiture: "gt3rs" };
function changerMode(m: Mode) {
  if (m === mode) return;
  multi.quitter();
  if (sejour) reprendreGrandeCarte();
  solderPolice(); finirService(); noterDegats();
  rapatrier(); sauverPositionCourante(); sauverDecouverte();
  const ici = memoire.parId(carteActive.id);
  rangerControles(); finirAverse(); mode = m; cleTour = ""; ({ fixes: radarsFixes, mobiles: voituresRadar, police: policeActive } = m === "bac" ? controlesBac : controlesCarriere);
  memoire = new MemoireMondes(stockage, CLE_MEMOIRE_MONDES + suffixe()); if (ici) memoire.enregistrer(ici);
  const decouvre = m === "bac" && stockage?.getItem(CLE_GARAGE + suffixe()) === null;
  garageStore.utiliser(CLE_GARAGE + suffixe(), m === "bac");
  habillerGarages(carteActive.garages, m === "bac"); decorActif?.revetirGarages?.();
  medailles = new Medailles(stockage, CLE_MEDAILLES + suffixe());
  if (guide && !enExploration) decouverte = new Decouverte(carteActive.routes, lireDecouvertes()[carteActive.id]);
  effacerDegats(v);
  livraisons.definirRelais(carteActive.relais, carteActive.lieux); reprendreMissions();
  reconstruireVehiculeActif();
  itineraire = null; cibleGuide = ""; reprendreRepere();
  garder(); dire(MODES[m][0], 1.8);
  if (garageStore.ancienne) garageStore.convertir([["moto", moto.fiche.id], ["voiture", voiture.fiche.id]]);
  assurerVehicule(); rendreDegats(v);
  if (decouvre) { selectionnerMoto(PREMIERS_BAC.moto); selectionnerVoiture(PREMIERS_BAC.voiture); }
  // Les cartes bonus sont réservées au bac à sable : le mode carrière reprend sur la grande carte.
  if (m !== "bac" && (chargement || enExploration || exploration?.attend || mondeReel(carteActive.id))) reprendreGrandeCarte();
}
/** Dernière position connue sur la grande carte, ou son départ. */
function reprendreGrandeCarte() { const p = MONDES_PRETS[0]; if (carteActive.id === p.id) annulerChargement(); else activerMonde(p.graine, p.id, p.nom, { reprendrePos: true }); }

// --- Épreuves
/** L'arrivée se montre avec la balise des livraisons. */
let balisesEpreuve: MissionLivraison[] = [], prochainAffichage = 0;
let suiviPiste: SuiviPiste | null = null, horsDit = false;
/** `donnees` : carte du circuit déjà téléchargée ; sans elle, elle arrive d'abord et rien d'autre ne change. */
function lancerEpreuve(s: Scenario, donnees?: DonneesMonde) {
  multi.quitter();
  if (!epreuve && teleportationBloquee()) return;
  if (s.piste && carteActive.id !== s.piste.monde && !donnees) { $("epreuve-fin").hidden = true; chargerCircuit(s.piste.monde, (d) => lancerEpreuve(s, d)); return; }
  reclamerCircuit(Infinity); solderPolice(); finirService();
  $("epreuve-fin").hidden = true;
  if (!retour) {
    sauverPositionCourante(); sauverDecouverte();
    const m = carteActive.estPiste ? null : memoire.parId(carteActive.id);
    retour = { genre: v.genre, motoId: moto.fiche.id, voitureId: voiture.fiche.id, monde: m && { graine: m.graine, id: m.id, nom: m.nom }, exploration: enExploration ? exploration!.registre.dernierePlace : null, x: v.x, y: v.y, z: v.z, cap: v.cap, carburants: [moto.carburant, voiture.carburant, voiture.batterie], circulation, conso: consoCle };
  }
  // Tout est prêté : son propre véhicule attend tel quel, avec ses dégâts, et on le retrouve ainsi.
  if (!pret) { noterDegats(); retour.abimes = [garderDegats(degatsMoto), garderDegats(degatsVoiture)]; for (const w of [moto, voiture]) effacerDegats(w); }
  annulerChargement(); finirAverse(); pret = true; epreuve = null;
  if (s.piste) { if (donnees) installerMonde(donnees); departTour = null; } // sans tour touriste, ni cônes ni barrières sur la piste
  else if (carteActive.id !== MONDE_SCENARIOS) { const p = MONDES_PRETS.find((m) => m.id === MONDE_SCENARIOS)!; activerMonde(p.graine, p.id, p.nom, { reprendrePos: true }); }
  const c = s.piste ? carteActive.circuit!.points : null, surPisteA = (m: number) => { const q = c!.points[Math.round(m / c!.pas) % c!.points.length]; return { nom: "Arrivée", x: q.x, z: q.z, y: q.y, cap: Math.atan2(q.tx, -q.tz) }; };
  const depart = c && surPisteA(s.piste!.de), a = depart ?? lieu(carteActive, s.de)!, b = c ? surPisteA(s.piste!.de + s.piste!.longueur) : s.vers ? lieu(carteActive, s.vers) : null;
  const it = b && guide && !c ? guide.tracer(a.x, a.z, b.x, b.z) : null;
  if (v.genre !== s.genre || v.fiche.id !== s.vehicule || v.fiche !== (s.genre === "moto" ? motoParId(s.vehicule) : voitureParId(s.vehicule))) preparerPret(s);
  suiviPiste = c && new SuiviPiste(c, s.piste!.de); horsDit = false;
  epreuve = new Epreuve(s, b, c ? tempsPiste(c, s.genre, v === moto ? moto.fiche : voiture.fiche, s.piste!) : it ? tempsReference(it, v === moto ? moto.fiche : voiture.fiche, s.charge, carteActive.lireSol) : 0);
  consoCle = s.conso ? consoCle : "realiste"; moto.consoFacteur = voiture.consoFacteur = s.conso ?? 1;
  reparerVehicule(v);
  if (it && it.points.length > 6) {
    // Départ sur la voie de droite, dans le sens du parcours.
    const p = it.points[1], q = it.points[4], cap = Math.atan2(q.x - p.x, -(q.z - p.z)), voie = 1.8;
    placerPoint(p.x + Math.cos(cap) * voie, p.z + Math.sin(cap) * voie, cap);
  } else if (depart) placerPoint(depart.x, depart.z, depart.cap, 0, depart.y);
  else placerPoint(a.x, a.z, carteActive.departs.find((d) => d.nom === s.de)?.cap ?? carteActive.recaler(a.x, a.z).cap);
  reglerCirculation(s.circulation);
  v.carburant = v.capaciteReservoir * (s.carburant ?? 1);
  v.masseCargaison = s.charge ?? 0;
  itineraire = it; cibleGuide = ""; prochainAffichage = 0;
  balisesEpreuve = b ? [{ id: `epreuve-${s.id}`, titre: s.nom, taille: "S", poidsKg: 0, emplacements: 0, fragile: false, passagers: 0, depart: { ...carteActive.relais[0] }, arrivee: { ...carteActive.relais[0], id: s.vers ?? "arrivee", nom: b.nom, x: b.x, z: b.z }, distanceM: s.piste?.longueur ?? it?.longueur ?? 0, recompenseBase: 0, statut: "en_cours", integrite: 100, balise: true } as unknown as MissionLivraison] : [];
  frolements.vider();
  mettrePause(false);
  dire(s.but, 4.5);
}
function preparerPret(s: Scenario) {
  if (s.genre === "moto") { moto.fiche = { ...moto.fiche, id: "" }; selectionnerMoto(s.vehicule); }
  else { voiture.fiche = { ...voiture.fiche, id: "" }; selectionnerVoiture(s.vehicule); }
}
function suivreEpreuve(dt: number) {
  const e = epreuve!, avant = Math.ceil(e.attente);
  if (suiviPiste) { suiviPiste.suivre(v.x, v.z); if (suiviPiste.hors && !horsDit) dire("Hors piste : le temps compte double", 2); horsDit = suiviPiste.hors; }
  const fini = e.avancer(dt, { fait: suiviPiste?.fait, hors: suiviPiste?.hors, coupe: suiviPiste?.coupe, x: v.x, z: v.z, vitesse: v.vitesse, acceleration: accRessentie, carburant: v.carburant / v.capaciteReservoir, degats: degatsActifs().total });
  const n = Math.ceil(e.attente), c = $("compte");
  if (n > 0) { c.hidden = false; c.textContent = String(n); }
  else if (avant > 0) { c.textContent = "Partez !"; setTimeout(() => { c.hidden = true; }, 700); }
  if (fini) return finirEpreuve();
  if (temps < prochainAffichage) return;
  prochainAffichage = temps + 0.1;
  const m = e.s.mesure, k = e.medaille(e.valeur);
  $("epreuve-hud").hidden = false;
  $("ep-titre").textContent = suiviPiste ? `${e.s.nom} • ${virgule(Math.max(0, e.s.piste!.longueur - suiviPiste.fait) / 1000)} km` : e.s.nom;
  $("ep-valeur").textContent = m === "temps" ? texteTemps(e.temps) : texteMesure(m, e.valeur);
  // Au temps, le palier encore accessible ; sinon le prochain à atteindre et le temps qui reste.
  $("ep-seuil").textContent = m === "temps" ? (k ? `${NOMS_MEDAILLES[k]} avant ${texteSeuil(m, e.seuils[k - 1])}` : `Fin à ${texteTemps(e.limite)}`)
    : m === "frolements" || m === "pointe" || m === "allure" ? `${k < 3 ? `${NOMS_MEDAILLES[k + 1]} à ${texteSeuil(m, e.seuils[k])}` : "Or"} • ${texteTemps(e.restant)}` : `${NOMS_MEDAILLES[k]} • ${texteTemps(e.restant)}`;
}
function finirEpreuve() {
  const e = epreuve!, r = e.resultat!, { prime, record } = medailles.noter(e.s, r), gain = garageStore.illimite ? 0 : selonNiveau(prime);
  garageStore.ajouterCredits(gain); retenirGain(gain);
  $("compte").hidden = true; $("epreuve-hud").hidden = true;
  $("fin-nom").textContent = `${e.s.nom} • ${r.raison}`;
  $("fin-medaille").textContent = NOMS_MEDAILLES[r.medaille];
  const suivant = r.medaille < 3 ? `${NOMS_MEDAILLES[r.medaille + 1]} : ${texteSeuil(e.s.mesure, e.seuils[r.medaille])}` : "";
  $("fin-detail").textContent = [`Résultat : ${texteMesure(e.s.mesure, r.valeur)}${record ? ", votre record" : ""}`, suivant, gain ? `Prime : +${euros(gain)}` : r.medaille && garageStore.illimite ? "Bac à sable : pas de prime" : ""].filter(Boolean).join("\n");
  $("epreuve-fin").hidden = false;
  $("btn-menu").hidden = true;
  $("fin-rejouer").focus();
}
function quitterEpreuve() {
  const r = retour;
  $("epreuve-fin").hidden = true; $("epreuve-hud").hidden = true; $("compte").hidden = true;
  if (!r) return;
  reparerVehicule(v);
  epreuve = null; suiviPiste = null; pret = false; retour = null; balisesEpreuve = []; itineraire = null; cibleGuide = "";
  consoCle = r.conso; moto.consoFacteur = voiture.consoFacteur = CONSOS[r.conso][1]; circulation = r.circulation;
  // Les deux véhicules reprennent leur préparation ; celui du joueur en dernier.
  const rendreMoto = () => { moto.fiche = { ...moto.fiche, id: "" }; selectionnerMoto(r.motoId); }, rendreVoiture = () => { voiture.fiche = { ...voiture.fiche, id: "" }; selectionnerVoiture(r.voitureId); };
  if (r.genre === "moto") { rendreVoiture(); rendreMoto(); } else { rendreMoto(); rendreVoiture(); }
  if (r.exploration) void exploration!.explorer(r.exploration.lat, r.exploration.lon, r.exploration.nom, r.exploration.cap, false);
  else if (!r.monde) activerPiste();
  else if (r.monde.id !== carteActive.id) activerMonde(r.monde.graine, r.monde.id, r.monde.nom, { reprendrePos: true });
  else reglerCirculation(traficActif instanceof TraficCircuit ? circulationCircuit : circulation);
  if (!chargement && !r.exploration) placerPoint(r.x, r.z, r.cap, 0, r.y); // carte réelle : replacé à son arrivée
  moto.carburant = Math.min(moto.capaciteReservoir, r.carburants[0]); voiture.carburant = Math.min(voiture.capaciteReservoir, r.carburants[1]); rendreCharge(r.carburants[2]);
  for (const w of [moto, voiture]) effacerDegats(w);
  rendreDegats(moto, r.abimes?.[0] ?? null); rendreDegats(voiture, r.abimes?.[1] ?? null); syncCargaison(); garder();
  // Pas de retour sur la liste des défis : un appui de trop y relançait aussitôt une épreuve.
  onglet = "jouer"; ongletMissions = "defis"; mettrePause(true); dire("Retour à votre partie", 1.6);
}
$("fin-rejouer").onclick = $("epreuve-recommencer").onclick = () => { if (epreuve) lancerEpreuve(epreuve.s); };
$("fin-quitter").onclick = $("epreuve-quitter").onclick = () => quitterEpreuve();
$("fin-suivante").onclick = () => { if (epreuve) lancerEpreuve(SCENARIOS[(SCENARIOS.indexOf(epreuve.s) + 1) % SCENARIOS.length]); };

const resumeDefis = () => `Véhicule prêté, accidents gratuits. ${medailles.total} médaille${medailles.total > 1 ? "s" : ""} sur ${SCENARIOS.length * 3}.${mode === "bac" ? " En bac à sable, elles ne rapportent rien." : " Chaque nouvelle médaille verse sa prime, puis une petite prime à chaque réussite."}`;
/** Défis de la fenêtre des missions, une rubrique par catégorie. */
function listerDefis() {
  const ligne = (n: string, c: string, t: string) => { const e = document.createElement(n); e.className = c; e.textContent = t; return e; };
  const carte = (s: Scenario) => {
    const p = medailles.lire(s.id), b = document.createElement("button");
    b.type = "button"; b.className = "epreuve"; b.dataset.medaille = String(p?.medaille ?? 0);
    b.append(ligne("strong", "", s.nom), ligne("span", "ep-record", p ? `${NOMS_MEDAILLES[p.medaille]}, ${texteMesure(s.mesure, p.valeur)}` : ""), ligne("span", "ep-but", s.but), ...(mode !== "bac" && medailles.reste(s.id) ? [ligne("span", "ep-paliers", `Encore à gagner : ${euros(selonNiveau(medailles.reste(s.id)))}`)] : []),
      ligne("span", "ep-paliers", `${(s.genre === "moto" ? motoParId(s.vehicule) : voitureParId(s.vehicule)).nom}${s.mesure === "temps" ? "" : ` • Or : ${texteSeuil(s.mesure, s.paliers[2])}`}`));
    b.onclick = () => { basculerLivraisons(false); lancerEpreuve(s); };
    return b;
  };
  $("liv-defis").replaceChildren(ligne("p", "info-discret", resumeDefis()), ...(Object.keys(CATEGORIES) as Categorie[]).flatMap((k) => {
    const l = SCENARIOS.filter((s) => s.categorie === k), g = document.createElement("div"), titre = ligne("h3", "defis-titre", CATEGORIES[k].nom);
    titre.append(ligne("small", "", CATEGORIES[k].aide)); g.className = "liv-grille"; g.append(...l.map(carte)); return [titre, g];
  }));
}

// --- Sauvegarde dans un fichier
$("sauver-fichier").onclick = () => {
  if (!stockage) return void ($("sauvegarde-info").textContent = "Ce navigateur refuse de garder des données.");
  garderTout();
  const u = URL.createObjectURL(new Blob([exporterPartie(stockage, __VERSION__)], { type: "application/json" })), a = document.createElement("a");
  a.href = u; a.download = nomFichier(); a.click();
  setTimeout(() => URL.revokeObjectURL(u), 10_000);
  $("sauvegarde-info").textContent = `Fichier ${nomFichier()} enregistré dans les téléchargements.`;
};
// Jeu installé : copie automatique sur le disque, et son chemin dans le menu.
const liaisonBureau = pont(); let cheminCopie = "";
const copie = liaisonBureau && stockage ? new CopieDisque(liaisonBureau, () => exporterPartie(stockage!, __VERSION__), () => direCopie()) : null;
function direCopie() {
  if (!copie) return; $("copie-disque").hidden = false;
  $("copie-info").textContent = copie.erreur ? `Copie sur le disque impossible : ${copie.erreur}` : `Copie automatique sur le disque : ${cheminCopie}${copie.faite ? ` (${new Date(copie.faite).toLocaleTimeString()})` : ""}`;
}
if (copie) { void liaisonBureau!.chemin().then((c) => { cheminCopie = c; direCopie(); void copie.copier(); }); $("copie-ouvrir").onclick = () => void liaisonBureau!.ouvrir(); }
// Jeu installé : la version suivante arrive pendant qu'on joue, et sert au lancement d'après.
const majBureau = liaisonBureau ? new SuiviMaj(liaisonBureau as PontMaj, (e) => {
  const b = $("maj-bureau"), pret = e.genre === "prete"; b.hidden = false; b.textContent = pret ? `Relancer en ${e.version}` : `Télécharger la ${e.version}`;
  b.onclick = () => { if (!pret) { window.open("https://github.com/gtredlink/B3D/releases/latest", "_blank", "noopener"); return; } sauverPositionCourante(); if (multi.actif) multi.quitter(); garderTout(); void (liaisonBureau as PontMaj).relancer?.(); };
  annoncerVersion(pret ? `Version ${e.version} prête : elle sert au prochain lancement` : `Version ${e.version} disponible : à télécharger depuis le menu`);
}) : null;
/** Tout ce qui attend encore d'être écrit, avant un export ou la fermeture. */
function garderTout() {
  garderRoute(); garder();
}
/** Position, routes et kilomètres depuis la dernière écriture. */
function garderRoute() {
  if (partieRemplacee) return;
  sauverPositionCourante(); sauverDecouverte(); noterDegats();
  if (kmGardes > 0) { kmGardes = 0; garageStore.garderCarnets(); }
}
const direSauvegarde = (x: string) => { $("campagne-info").textContent = $("sauvegarde-info").textContent = x; };
/** Fichier contrôlé, en attente de confirmation : son texte. */
let fichierAConfirmer: string | null = null, retourAConfirmer = false, effacementAConfirmer = false;
const DIRE_EFFACEMENT: Record<Mode, string> = {
  carriere: "Seront effacés, en mode carrière seulement : l'argent, les véhicules et leurs carnets d'entretien, l'assurance, les missions, les médailles, les chronos, les routes découvertes, le repère et la position. Restent : le bac à sable et les réglages (commandes, image, son, langue).",
  bac: "Seront effacés, dans le bac à sable seulement : les préparations et les carnets d'entretien, les missions, les médailles, les chronos, les routes découvertes, le repère et la position. Restent : le mode carrière et les réglages (commandes, image, son, langue).",
};
function montrerSauvegarde() {
  const pret = fichierAConfirmer !== null, avant = partieDeCote(stockage);
  $("ouvrir-fichier").textContent = pret ? "Remplacer ma partie" : "Reprendre un fichier";
  $("campagne-fichier").textContent = pret ? "Remplacer ma partie" : "Reprendre une sauvegarde";
  for (const id of ["partie-avant", "campagne-avant"]) { $(id).hidden = !avant; $(id).textContent = avant?.efface !== undefined ? "Annuler l'effacement" : retourAConfirmer ? "Confirmer le retour" : "Revenir à la partie d'avant"; }
  $("effacer-partie").textContent = effacementAConfirmer ? "Confirmer l'effacement" : "Effacer la partie en cours"; $("effacer-non").hidden = !effacementAConfirmer;
  $("effacer-info").textContent = effacementAConfirmer ? DIRE_EFFACEMENT[mode] : "";
}
/** La partie de l'appareil vient de changer : plus rien ne s'écrit et le jeu repart d'elle. */
function remplacer(r: { ok: boolean; raison?: string }) {
  fichierAConfirmer = null; retourAConfirmer = effacementAConfirmer = false; montrerSauvegarde();
  if (!r.ok) return direSauvegarde(`${r.raison}.`);
  partieRemplacee = true; garageStore.geler(); rendu.gl.setAnimationLoop(null); location.reload();
}
$("ouvrir-fichier").onclick = () => {
  if (fichierAConfirmer === null) return $("fichier-partie").click();
  garderTout();
  remplacer(stockage ? importerPartie(stockage, fichierAConfirmer, __VERSION__) : { ok: false, raison: "Ce navigateur refuse de garder des données" });
};
$("fichier-partie").onchange = () => {
  const i = $("fichier-partie") as HTMLInputElement, f = i.files?.[0]; i.value = "";
  if (!f) return;
  void f.text().then((x) => {
    const l = lirePartie(x);
    fichierAConfirmer = l.ok ? x : null; retourAConfirmer = effacementAConfirmer = false; montrerSauvegarde();
    if (!l.ok) return direSauvegarde(`${l.raison}.`);
    direSauvegarde(`« ${f.name} » va remplacer la partie de cet appareil. Touchez « Remplacer ma partie » pour confirmer.`);
    if (plusRecente(l.jeu, __VERSION__)) $("sauvegarde-info").textContent = $("campagne-info").textContent += "\nElle vient d'une version plus récente du jeu : ses nouveautés sont gardées, mais ne servent pas ici.";
  }).catch(() => direSauvegarde("Ce fichier n'est pas une sauvegarde de B3D."));
};
$("partie-avant").onclick = $("campagne-avant").onclick = () => {
  const avant = partieDeCote(stockage), date = avant?.date;
  if (!stockage || !avant || !date) return;
  if (avant.efface === undefined && !retourAConfirmer) {
    retourAConfirmer = true; fichierAConfirmer = null; effacementAConfirmer = false; montrerSauvegarde();
    return direSauvegarde(`La partie du ${new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} va reprendre sa place ; celle en cours sera gardée de côté.`);
  }
  garderTout(); remplacer(reprendreDeCote(stockage, __VERSION__));
};
$("effacer-non").onclick = () => { effacementAConfirmer = false; montrerSauvegarde(); };
$("effacer-partie").onclick = () => {
  if (!stockage) return direSauvegarde("Ce navigateur refuse de garder des données.");
  if (!effacementAConfirmer) { effacementAConfirmer = true; fichierAConfirmer = null; retourAConfirmer = false; return montrerSauvegarde(); }
  garderTout(); remplacer(effacerPartie(stockage, suffixe(), __VERSION__));
};
montrerSauvegarde();
if (!stockageEcrit(stockage)) $("sauvegarde-info").textContent = "Rien ne peut être gardé sur cet appareil (navigation privée ou place épuisée) : la partie sera perdue à la fermeture.";
// Demande au navigateur de ne pas effacer la partie quand la place manque.
void navigator.storage?.persist?.().catch(() => {});

/** Récapitulatif de la carrière en cours, sous le choix du mode. */
function montrerBilan() {
  const boite = $("bilan-partie"); boite.hidden = mode !== "carriere" || !garageStore.parc.length; if (boite.hidden) return;
  const c = garageStore.carriere, b = bilanCarriere(), q = garageStore.permis, mien = retour ? null : v, km = (x: number) => `${Math.round(x).toLocaleString("fr-FR")} km`;
  const L: [string, string][] = [
    ["Argent en poche", euros(garageStore.credits)], ["Jours de jeu", String(c.jours + 1)],
    ["Distance parcourue", km((c.metres ?? b.km * 1000) / 1000)], ...(mien ? [["Compteur du véhicule", km(garageStore.carnet(mien.genre, mien.fiche.id).km)] as [string, string]] : []),
    ["Véhicules", `${garageStore.parc.length} sur ${placesDe(c)}`], ["Logements", c.maisons.length ? String(c.maisons.length) : "Location"],
    ["Missions", String(c.missions)], ["Médailles", `${b.medailles} sur ${SCENARIOS.length * 3}`],
    ["Tours de circuit", String(c.tours ?? 0)], ["Routes découvertes", `${Math.floor(b.routes * 100)} %`],
    ["Objectifs", `${OBJECTIFS.filter((o) => c.faits.includes(o.id)).length} sur ${OBJECTIFS.length}`], ["Bonus trouvés", `${c.bonus.length} sur ${NOMBRE_BONUS}`],
    ...(mode !== "bac" && controlesActifs() ? [["Points de permis", `${q.points} sur ${q.max}`] as [string, string]] : []),
  ];
  const fiches = (l: [string, string][]) => l.map(([nom, valeur]) => { const d = document.createElement("div"), t = document.createElement("dt"), x = document.createElement("dd"); t.textContent = nom; x.textContent = valeur; d.append(t, x); return d; });
  boite.replaceChildren(...fiches(L));
}

/** Petits dessins des cartes sans tracé fermé. */
const DESSINS = {
  lieu: `<path d="M30 54C30 54 48 36 48 23A18 18 0 0 0 12 23C12 36 30 54 30 54Z"/><circle cx="30" cy="23" r="6.5"/>`,
  ile: `<path d="M8 40C6 28 16 24 21 15C26 7 38 9 42 17C46 24 55 28 53 38C51 47 40 46 31 49C22 52 10 50 8 40Z"/><path d="M19 39L28 25L34 33L38 28L45 39"/>`,
  piste: `<path d="M17 14H43A12 12 0 0 1 43 38H33A4 4 0 0 0 33 46H17A16 16 0 0 1 17 14Z"/>`,
};
let carteDuMenu = "";
let circuitsOuverts: boolean | null = null;
function menu() {
  if (epreuve && page !== "accueil" && page !== "reglages") page = "accueil";
  montrerAccueilMenu(); montrerOnglet();
  if (carteDuMenu !== carteActive.id) { carteDuMenu = carteActive.id; ($("plus-pilotes") as HTMLDetailsElement).open = Boolean(carteActive.circuit); } // sur un circuit, c'est le réglage principal
  if (effacementAConfirmer) { effacementAConfirmer = false; montrerSauvegarde(); } // le texte lu ne vaut que pour le mode où on l'a lu
  $("epreuve-recommencer").hidden = $("epreuve-quitter").hidden = !epreuve;
  { const a = atelierDuMenu(); $("ouvrir-garage-menu").hidden = !a; if (a) $("ouvrir-garage-menu").textContent = a.nom; } $("ouvrir-livraisons-menu").hidden = epreuve !== null; $("ouvrir-livraisons-menu").textContent = circuitIci() ? "Épreuves" : "Missions et épreuves (L)"; $("bloc-circulation").hidden = Boolean(carteActive.circuit?.karting); $("bloc-pilotes").hidden = pilotesPiste === null || epreuve !== null; if (!carteActive.circuit?.karting) $("bloc-karts").hidden = true;
  $("rouler").textContent = epreuve || aRoule ? "Reprendre" : page === "accueil" ? "Continuer" : "Rouler"; $("rouler").hidden = sansVehicule(); $("ouvrir-multi-menu").hidden = multi.phase !== "partie";
  if (page === "accueil" && !epreuve) { const s = document.createElement("small"); s.append(balise("span", multi.phase === "partie" ? "Multijoueur" : mode === "bac" ? enExploration ? "Exploration" : "Bac à sable" : "Carrière"), " • ", balise("span", carteActive.nom), ` • ${v.fiche.nom}`); $("rouler").append(s); } // ce que l'on reprend
  $("mode-info").textContent = MODES[mode][1]; montrerBilan();
  $("bloc-argent").hidden = mode === "bac";
  const km = (carteActive.longueurTotale / 1000).toFixed(1).replace(".", ",");
  { const bloc = $("bloc-exploration"); if (page === "explo") void ouvrirExploration().then((e) => e.menu(bloc)).catch((e) => console.warn("[explo]", e)); }
  $("moto").textContent = `${v.fiche.nom}, ${v.fiche.masse} kg • ${carteActive.nom} (${km} km de routes)`; { const m = (v.fiche as { marque?: string }).marque; if (m) $("moto").prepend(elementLogo(m, 24)); }
  const bouton = (t: string, on: boolean, f: () => void) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = t; b.setAttribute("aria-pressed", String(on));
    b.onclick = () => { f(); menu(); };
    return b;
  };
  suivreBoite();
  const pareil = (n: string) => (Object.keys(NIVEAUX[n].aides) as (keyof Aides)[]).every((k) => k === "modeBoite" || k === "boiteAuto" || (k === "adherence" ? verrouGomme.propre(aides) : aides[k]) === NIVEAUX[n].aides[k]);
  const actuel = Object.keys(NIVEAUX).find(pareil);

  /** Véhicule déjà choisi : sa photo au-dessus de son nom. L'appui en prend le volant et ouvre le choix, comme le bouton du dessus. */
  const avecPhoto = (b: HTMLButtonElement, genre: "moto" | "voiture", id: string) => {
    const i = document.createElement("img"); i.src = cheminMiniature(genre, id); i.alt = ""; i.width = 360; i.height = 200; i.onerror = () => i.remove();
    b.classList.add("avec-photo"); b.prepend(i); return b;
  };
  menuKarts(bouton);
  $("vehicules").replaceChildren(
    ...(carteActive.circuit?.karting ? [bouton("Kart de location 14 ch", v === voiture && voiture.fiche.id === KART_LOCATION.id, () => prendreKart())] : []),
    ...(epreuve ? [] : enService() && auKart() ? [bouton("Rendre le kart", false, () => finirService())] : []),
    bouton(mode === "bac" ? `Choisir un véhicule (${regrouper(MOTOS).length + regrouper(VOITURES).length + 1})` : `Garage et achat (${garageStore.parc.length} sur ${MOTOS.length + VOITURES.length})`, false, () => montrerShowroom()),
    ...(aMoi("moto") ? [avecPhoto(bouton(`Moto : ${aMoi("moto")}`, v === moto, () => { if (v !== moto) changerVehicule(moto); montrerShowroom(); }), "moto", moto.fiche.id)] : []),
    ...(aMoi("voiture") ? [avecPhoto(bouton(`Voiture : ${aMoi("voiture")}`, v === voiture, () => { if (v !== voiture) changerVehicule(voiture); montrerShowroom(); }), "voiture", voiture.fiche.id)] : []),
  );
  const f = v === moto ? moto.fiche : voiture.fiche;
  const res = f.electrique ? `${f.reservoir} kWh` : `${f.reservoir} L`;
  const capF = capaciteActuelle();
  $("fiche-vehicule").textContent = `${f.categorie} • ${f.architecture} • ~${puissanceCh(f.couple)} ch • ${f.masse} kg • ${res}${auKart() ? "" : ` • Emport ${capF.tailleMax} (${capF.emplacements} pl., ${capF.poidsMaxKg} kg)`} — ${f.description}`;

  // Cartes : une fiche par monde, avec sa forme et ce qu'on y trouve ; le lieu réel en tête, mis en avant.
  const fiche = (nom: string, dit: string, dessin: string, on: boolean, f: () => void, classe = "") => {
    const b = bouton("", on, f), s = document.createElement("span"); s.className = "carte-dessin"; s.setAttribute("aria-hidden", "true"); s.innerHTML = `<svg viewBox="0 0 60 60">${dessin}</svg>`;
    const t = document.createElement("span"); t.append(balise("strong", nom), balise("small", dit)); b.className = `carte-monde ${classe}`; b.append(s, t); return b;
  }, km1 = (m: number) => `${(m / 1000).toFixed(1).replace(".", ",")} km`;
  const reel = mode === "bac" ? [fiche("Explorer un lieu réel", "Cherchez une ville, un col, votre rue : vraies routes et vrai relief", DESSINS.lieu, enExploration && carteActive.id !== ID_REGION, () => allerPage("explo"), "en-avant")] : []; reel[0]?.querySelector("strong")!.append(" ", balise("span", "Bêta", "badge-beta"));
  // Les circuits, de plus en plus nombreux, se déroulent à part ; le volet garde l'état choisi par le joueur.
  const pistes = mode === "bac" ? MONDES_REELS.map((m) => { const q = SILHOUETTES[m.dossier], b = fiche(m.nom, `${m.dossier === "karting" ? "Karting" : "Circuit"} • ${km1(q.m)}`, `<path d="${q.d}"/>`, carteActive.id === m.id, () => {
      if (carteActive.id === m.id) return dire(`Vous êtes déjà sur ${m.nom}`);
      sauverPositionCourante(); activerMonde(m.graine, m.id, m.nom);
    }); b.title = m.mention; return b; }) : [], volet = document.createElement("details"), rang = document.createElement("div");
  if (pistes.length) {
    const ici = MONDES_REELS.find((m) => m.id === carteActive.id), t = document.createElement("summary"), liste = document.createElement("div");
    t.textContent = ici ? `${traduit("Circuits")} : ${ici.nom}` : `${traduit("Circuits")} (${pistes.length})`; liste.className = "cartes-mondes"; liste.append(...pistes);
    volet.className = "plus"; volet.open = circuitsOuverts ?? Boolean(ici); volet.ontoggle = () => { circuitsOuverts = volet.open; }; volet.append(t, liste); rang.className = "rang-circuits"; rang.append(volet);
  }
  $("cartes").replaceChildren(
    ...MONDES_PRETS.map((m) => fiche(m.nom, "L'île principale du jeu : ville, montagne, autoroute, plages, missions", DESSINS.ile, carteActive.id === m.id, () => {
      if (carteActive.id === m.id) return dire(`Vous êtes déjà sur ${m.nom}`);
      if (sejour) { rentrerSurIle(); return; }
      sauverPositionCourante(); activerMonde(m.graine, m.id, m.nom, { reprendrePos: true });
    }, "principale")),
    ...reel,
    ...(mode === "bac" ? [fiche("Eifel et sa région", "Le circuit et 1 600 km² de routes autour • Essai", `<path d="${SILHOUETTES.eifel.d}"/>`, carteActive.id === ID_REGION, () => { if (carteActive.id === ID_REGION) return dire(`Vous êtes déjà sur ${carteActive.nom}`); void ouvrirExploration().then((x) => x.explorerRegion(multi.actif ? null : undefined)); })] : []),
    ...(mode === "carriere" ? [fiche("Circuits", "Journées payantes, chronos et épreuves", `<path d="${SILHOUETTES.vermandois.d}"/>`, sejour !== null, () => { if (sejour) dire(`Vous êtes déjà sur ${carteActive.nom}`); else allerAuCircuit(); })] : []),
    fiche("Piste d'essai", `Essais et réglages • ${km1(LONGUEUR)}`, DESSINS.piste, carteActive.estPiste, () => { if (sejour) reprendreGrandeCarte(); activerPiste(); }),
    ...(pistes.length ? [rang] : []),
  );
  $("departs").replaceChildren(
    ...(carteActive.estPiste
      ? []
      : carteActive.departs.map((d) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = `↗ ${d.nom}`;
          b.onclick = () => {
            if (!teleportationPermise()) { changerRepere({ x: d.x, z: d.z, nom: d.nom }); mettrePause(false); dire(`GPS : ${d.nom}`, 2.2); return; }
            if (teleportationBloquee()) return; placerDepart(d); departTour = d; const facture = sejour ? "" : replacer(v); if (d.id === "stands" && standsCircuit()) fairePlein(); sauverPositionCourante(); mettrePause(false); dire(avecFacture(d.id === "touriste" ? CONSIGNE_TOURISTE : d.zone, facture), facture || d.id === "touriste" ? 4 : 2); };
          return b;
        })),
  );

  $("carte-info").textContent = carteActive.estPiste
    ? "1 station & 1 garage au paddock (à gauche et à droite après le départ)."
    : circuitIci()
    ? [`Contre la montre, ${km} km, sens unique.`, ...(circuitIci()!.karting ? ["Le kart est prêté : vous retrouvez votre véhicule en quittant la piste"] : []), enTouriste() ? "Tour touriste : le chrono va du pont, après l'entrée, au portique, avant la sortie." : "Le chrono part au passage de la ligne ; un tour vaut s'il reste sur la piste.", "Touche Y, ou menu Session : recommencer", ...(chronoActif()?.meilleur ? [`Meilleur tour avec ce véhicule : ${tempsTexte(tour!.meilleur!.temps / 1000, 2)}`] : []), mondeReel(carteActive.id)?.mention ?? ""].filter(Boolean).join(" • ")
    : `~${Math.round(((carteActive.rayon * 2) / 1000) ** 2)} km² • ${carteActive.routes.length} tronçons (${km} km) • ${carteActive.noeuds?.length ?? 0} carrefours • ${carteActive.stations.length} stations • ${carteActive.bornes?.length ?? 0} sites de recharge • ${carteActive.garages.length} garages • ${carteActive.relais.length} relais • ${carteActive.lieux.length} lieux de taxi. Touches M (carte), G (garage), L (livraisons).`;

  $("niveaux").replaceChildren(...Object.keys(NIVEAUX).map((n) => bouton(NIVEAUX[n].nom, n === actuel, () => { const g = aides.adherence; Object.assign(aides, NIVEAUX[n].aides, { adherence: g }); verrouGomme.choisir(aides, NIVEAUX[n].aides.adherence); reglerBoite(memoireBoite.niveau(boiteActuelle())); })));
  const manques = aides.origine ? manquesDe(v.genre, v.electronique) : "";
  $("niveau").replaceChildren(balise("span", actuel ? "Changez un réglage ci-dessous pour créer le vôtre." : "Réglage personnalisé, gardé pour la prochaine fois."),
    ...(aides.origine ? [document.createElement("br"), balise("span", manques || "Ce modèle a toutes les aides."), ...(manques ? [document.createElement("br"), balise("span", "Décochez « Équipement d'origine » pour les avoir quand même.")] : [])] : []));
  $("boites").replaceChildren(...ORDRE_BOITE.map((b) => bouton(nomBoite(b), b === boiteActuelle(), () => reglerBoite(b))));
  // Électrique ou variation continue : pas d'embrayage, ce réglage n'aurait aucun effet.
  $("aides").replaceChildren(...(Object.keys(BASCULES) as Bascule[]).filter((a) => a === "cabrage" ? v.genre === "moto" : a !== "embrayageAuto" || !sansEmbrayage(v.fiche)).map((a) => {
    const l = document.createElement("label"), i = document.createElement("input");
    const absent = aides.origine && AIDES_EQUIPEMENT[a] && !AIDES_EQUIPEMENT[a](v);
    i.type = "checkbox"; i.checked = aides[a] && !absent; i.disabled = Boolean(absent);
    i.onchange = () => { aides[a] = i.checked; garder(); menu(); };
    l.append(i, balise("span", BASCULES[a])); if (absent) { l.className = "non-equipe"; l.append(balise("em", "non équipé")); }
    // Modèle à plusieurs réglages : le cran se choisit à côté de la case.
    else if ((a === "antipatinage" || a === "stabilite" || a === "cabrage") && aides[a] && cransDe(a, v.genre, v.fiche.id) > 1) {
      const s = document.createElement("select"), n = cransDe(a, v.genre, v.fiche.id), ici = cranDe(aides, a, v.genre, v.fiche.id); s.className = "cran";
      for (let c = n; c >= 1; c--) { mettreCran(aides, a, v.genre, v.fiche.id, c); const o = balise("option", direCran(aides, a, v.genre, v.fiche.id)) as HTMLOptionElement; o.value = String(c); s.append(o); }
      mettreCran(aides, a, v.genre, v.fiche.id, ici); s.value = String(ici); s.onchange = () => { mettreCran(aides, a, v.genre, v.fiche.id, Number(s.value)); garder(); menu(); }; l.append(s);
    } return l;
  }), (() => {
    const l = document.createElement("label"), i = document.createElement("input"), a = equipementDe(v.genre, v.fiche.id).voie !== undefined;
    i.type = "checkbox"; i.checked = voieVoulue && a; i.disabled = !a; i.onchange = () => { voieVoulue = i.checked; garder(); };
    l.append(i, balise("span", "Maintien de voie, sur les modèles qui l'ont")); if (!a) { l.className = "non-equipe"; l.append(balise("em", "non équipé")); } return l;
  })(), ...(Object.keys(CURSEURS) as Curseur[]).map((a) => {
    const c = CURSEURS[a], l = document.createElement("label"), i = document.createElement("input"), o = document.createElement("output"), n = document.createElement("span");
    l.className = "curseur"; i.type = "range"; i.title = c.aide; i.min = String(c.min); i.max = String(c.max); i.step = String(c.pas); i.value = String(aides[a]);
    n.textContent = c.nom; o.textContent = c.dire(aides[a]);
    const commune = a === "adherence" && verrouGomme.bloquee; if (commune) { i.disabled = !multi.estHote; o.textContent += ", commune à la partie"; }
    i.oninput = () => { if (!commune) aides[a] = Number(i.value); o.textContent = c.dire(Number(i.value)); };
    i.onchange = () => { if (commune) reglerSession("gomme", String(Math.round((Number(i.value) / GRIP) * 100))); garder(); menu(); };
    l.append(n, i, o); return l;
  }));
  $("carburant").replaceChildren(...Object.keys(CONSOS).map((k) => bouton(CONSOS[k][0], k === consoCle, () => {
    consoCle = k; moto.consoFacteur = voiture.consoFacteur = CONSOS[k][1]; garder();
  })));
  $("argent").replaceChildren(...(Object.keys(DIFFICULTES) as Difficulte[]).map((d) => bouton(DIFFICULTES[d].nom, difficulte === d, () => { difficulte = d; reglesChangees(); garder(); })));
  $("perso").hidden = difficulte !== "libre"; if (difficulte === "libre") $("perso").replaceChildren(...champsPerso(() => { reglesChangees(); garder(); menu(); }));
  $("bloc-assurance").hidden = !regles().assurance; $("bloc-boitier").hidden = mode !== "carriere"; menuSecours(); menuPermis();
  $("argent-info").textContent = `Vous avez ${euros(garageStore.credits)}. ${DIFFICULTES[difficulte].dire}`;
  $("usures").replaceChildren(...(Object.keys(ECHELLES) as Echelle[]).map((k) => bouton(ECHELLES[k].nom, k === echelleUsure, () => { echelleUsure = k; garder(); })));
  $("usures").hidden = mode !== "carriere";
  const fois = foisUsure(), route = (km: number) => (km / fois).toLocaleString("fr-FR", { maximumFractionDigits: km / fois < 100 ? 1 : 0 });
  $("usure-info").textContent = mode !== "carriere" ? "Bac à sable : usure réaliste, un kilomètre roulé en compte un." : circuitIci() && ECHELLES[echelleUsure].fois > USURE_CIRCUIT ? "Sur circuit, l'usure est limitée à ×10. Votre réglage revient sur la route." : fois === 0 ? "Aucun entretien à faire. Le compteur avance normalement." : `Un kilomètre roulé en compte ${fois} au compteur et use autant. Première vidange après environ ${route(15_000)} km de route, pneus après ${route(40_000)} km. En retard, le véhicule perd en puissance, en freinage et en tenue de route.`;
  const police = garageStore.police, valeur = prixActif(), choix = police.prochaine;
  $("assurances").replaceChildren(...(Object.keys(ASSURANCES) as Assurance[]).map((k) => bouton(ASSURANCES[k].nom, k === choix, () => { if (!choisirFormule(police, k)) dire("Trop de malus : aucun assureur ne vous accepte pour l'instant", 3); garageStore.garderPolice(); garder(); })));
  if (police.refus) for (const [i, k] of (Object.keys(ASSURANCES) as Assurance[]).entries()) if (estAssure(k)) ($("assurances").children[i] as HTMLButtonElement).disabled = true;
  $("assurance-info").textContent = police.refus ? "Trop de malus : plus aucun assureur ne vous accepte. Roulez quelques journées sans accident pour en retrouver un." : ASSURANCES[choix].dire;
  $("assurance-tarif").replaceChildren(...[
    estAssure(choix) ? `Cotisation : ${euros(cotisation(choix, valeur, police.coef, difficulte))} par journée` : "",
    estAssure(choix) ? `Franchise : ${euros(franchiseDe(choix, valeur))}` : "",
    texteCoef(police.coef), `Valeur du véhicule : ${euros(valeur)}`,
    choix !== police.formule ? `Formule actuelle jusqu'à la fin de la journée : ${ASSURANCES[police.formule].nom}` : "",
    `Prochaine journée dans ${Math.max(1, Math.ceil((JOURNEE - police.temps) / 60))} min de conduite`,
  ].filter(Boolean).flatMap((x, i) => (i ? [" • ", balise("span", x)] : [balise("span", x)])));
  const surCircuit = traficActif instanceof TraficCircuit, salle = multi.phase === "partie" ? multi.p?.salle : null, caractere = salle ? conduiteMulti(salle) : surCircuit ? conduiteCircuit : conduite;
  $("circulation").replaceChildren(...Object.keys(CIRCULATIONS).map((c) => {
    const tenue = surCircuit ? c : circulationTenue(c, moyens.circulation, Object.keys(CIRCULATIONS)), b = bouton(CIRCULATIONS[c][0], c === (salle ? pilotesMulti(salle) : surCircuit ? circulationCircuit : circulationTenue(circulation, moyens.circulation, Object.keys(CIRCULATIONS))), () => { if (salle) choisirCirculation(c); else reglerCirculation(c); }); b.disabled = !salle && tenue !== c; return b;
  })); $("circulation-note").hidden = surCircuit || moyens.circulation === "ultra";
  $("conduites").replaceChildren(...Object.keys(surCircuit ? CONDUITES_CIRCUIT : CONDUITES).map((c) => bouton(CONDUITES[c][0], c === caractere, () => choisirConduite(c, surCircuit))));
  $("conduite-info").textContent = surCircuit ? CONDUITES_CIRCUIT[caractere] : CONDUITES[caractere][2] + (traficActif instanceof TraficReseau ? "" : " Sans effet sur la piste d'essai.");
  if (pilotesPiste && epreuve === null) {
    $("pilotes-densite").replaceChildren(...Object.keys(CIRCULATIONS).map((c) => bouton(CIRCULATIONS[c][0], c === circulationPiste, () => reglerPilotesPiste(c))));
    $("pilotes-conduite").replaceChildren(...Object.keys(CONDUITES_CIRCUIT).map((c) => bouton(CONDUITES[c][0], c === conduiteCircuit, () => { conduiteCircuit = c; pilotesPiste?.changerErreurs(erreursCircuit(c)); garder(); })));
    $("pilotes-info").textContent = CONDUITES_CIRCUIT[conduiteCircuit];
  }
  $("heures").replaceChildren(...(Object.keys(MODES_HEURE) as ModeHeure[]).map((m) => bouton(MODES_HEURE[m].nom, m === modeHeure, () => reglerHeure(m))));
  $("bloc-cycle").hidden = modeHeure !== "cycle";
  $("cycle-info").textContent = `Durée d'une journée complète. Il est ${texteHeure(heure)}.`;
  $("durees-cycle").replaceChildren(...DUREES_CYCLE.map(([m, nom]) => bouton(nom, m === dureeCycle, () => { if (multi.actif && !multi.estHote) { dire("L'hôte de la partie choisit l'heure et la météo", 3); return; } dureeCycle = m; partagerAmbiance(); garder(); })));
  $("verrou-vue").replaceChildren(
    bouton("Libre (glisser pour regarder autour)", !camera.verrouillee, () => { camera.verrouillee = false; garder(); }),
    bouton("Verrouillée, sauf en vue libre", camera.verrouillee, () => { camera.verrouillee = true; garder(); }),
  );
  $("tete").replaceChildren(
    bouton("La tête suit le virage", camera.teteMobile, () => { camera.teteMobile = true; garder(); }),
    bouton("Vue fixe", !camera.teteMobile, () => { camera.teteMobile = false; garder(); }),
  );
  $("mini-carte").replaceChildren(
    bouton("Nord en haut", !carteTournante, () => { carteTournante = false; garder(); }),
    bouton("Sens de la marche", carteTournante, () => { carteTournante = true; garder(); }),
  );
  $("retros").replaceChildren(...([["glaces", "Dans l'habitacle"], ["virtuel", "Virtuel en haut de l'écran"]] as const).map(([k, nom]) => {
    const b = bouton(nom, retros[k] && style !== "fluide", () => { retros[k] = !retros[k]; garder(); }); b.disabled = style === "fluide"; return b;
  })); $("retros-note").hidden = style !== "fluide"; $("retros-cout").hidden = style === "fluide";
  const RR = reglageRetro(style, choixRetro), regleRetro = (g: ChoixRetro) => { choixRetro = { ...choixRetro, ...g }; changerStyle(style, false, true); };
  $("retros-reglages").hidden = !RR || !(retros.glaces || retros.virtuel);
  if (RR) {
    $("retros-curseurs").replaceChildren(...(Object.keys(CURSEURS_RETRO) as (keyof typeof CURSEURS_RETRO)[]).map((k) => curseur(`retro-${k}`, CURSEURS_RETRO[k], RR[k], (x) => regleRetro(accorder<ChoixRetro>({ [k]: x }, { ...RR }, "portee", ["vehicules", "arbres", "passants"])))));
    $("retros-origine").replaceChildren(...(Object.keys(choixRetro).length ? [bouton("Remettre les réglages conseillés", false, () => { choixRetro = {}; changerStyle(style, styleAuto, true); })] : []));
    $("retros-contenu").replaceChildren(bouton("Ombres", RR.ombres, () => regleRetro({ ombres: !RR.ombres })), bouton("Petit mobilier", RR.details, () => regleRetro({ details: !RR.details })));
  }
  const perso = !allege && (resolution > 0 || Object.keys(graphismes).length > 0 || Object.keys(choixRetro).length > 0);
  $("styles").replaceChildren(bouton(`Auto (${STYLES[style]})`, styleAuto, () => { if (!styleAuto) { qualiteAuto.plafond = surBureau ? "ultra" : "hd"; changerStyle(surBureau ? "ultra" : style === "ultra" ? "hd" : style, true); } }), ...(Object.keys(STYLES) as Qualite[]).map((s) => bouton(STYLES[s], s === style && !styleAuto && !perso, () => changerStyle(s))));
  const ecran = devicePixelRatio || 1, partRendue = () => rendu.largeur / (innerWidth * ecran), curseurR = $("resolution-part") as HTMLInputElement;
  const direRendu = (bouge = false) => { const c = Number(curseurR.value) / 100, r = bouge || rendu.resolution ? c : partRendue(); $("resolution-val").textContent = `${Math.round(r * 100)} %`; $("resolution-note").textContent = `Image calculée en ${Math.round(innerWidth * ecran * r)} × ${Math.round(innerHeight * ecran * r)}, pixels par point : ${(ecran * r).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}. Plus bas soulage la carte graphique, pas le processeur.`; };
  Object.assign(curseurR, { min: String(RESOLUTION.min * 100), max: String(Math.round(resolutionMax(innerWidth, innerHeight, ecran) * 100)), step: String(RESOLUTION.pas * 100), value: String(Math.round((rendu.resolution || partRendue()) * 100)) });
  curseurR.oninput = () => direRendu(true); curseurR.onchange = () => changerResolution(Number(curseurR.value) / 100); direRendu();
  $("graphismes").replaceChildren(...(Object.keys(CURSEURS_IMAGE) as (keyof typeof CURSEURS_IMAGE)[]).map((k) => curseur(k, CURSEURS_IMAGE[k], moyens[k], (x) => personnaliser(k === "brume" ? accorder<Graphismes>({ [k]: x }, { ...moyens }, "brume", ["arbres"]) : { [k]: x }))));
  $("image-origine").replaceChildren(...(resolution > 0 || Object.keys(graphismes).length ? [bouton("Remettre les réglages conseillés", false, () => { graphismes = {}; resolution = 0; changerStyle(style, styleAuto, true); menu(); })] : []));
  $("ombres").replaceChildren(bouton("Près du véhicule", !moyens.ombresLoin, () => personnaliser({ ombresLoin: false })), bouton("Tout le décor proche", moyens.ombresLoin, () => personnaliser({ ombresLoin: true })));
  $("perso-note").textContent = perso ? `Personnalisé à partir de ${STYLES[style]}. Un préréglage remet tout à sa place.` : "Chaque préréglage place les curseurs ; déplacez-les ensuite à votre goût.";
  const pl = $("pluie-part") as HTMLInputElement, direPluie = () => { $("pluie-val").textContent = partPluie <= 0 ? "Jamais" : partPluie >= 1 ? "Toujours" : `${Math.round(partPluie * 100)} % du temps`; };
  $("pluie-reglage").hidden = mode !== "carriere" || !averses; pl.value = String(Math.round(partPluie * 100)); direPluie();
  pl.oninput = () => { partPluie = pl.valueAsNumber / 100; direPluie(); }; pl.onchange = () => { meteo.regler(partPluie); if (partPluie <= 0) finirAverse(); garder(); menu(); };
  $("route").replaceChildren(...(mode === "carriere" ? [bouton("Temps changeant", averses, () => { averses = true; pluie(meteo.averse); garder(); })] : []),
    bouton("Sèche", !(averses && mode === "carriere") && !mouille, () => fixerPluie(false)), bouton("Mouillée", !(averses && mode === "carriere") && mouille, () => fixerPluie(true)));

  const lVol = document.createElement("label"), iVol = document.createElement("input"), oVol = document.createElement("output"), nVol = document.createElement("span");
  lVol.className = "curseur"; iVol.type = "range"; iVol.min = "0"; iVol.max = "1"; iVol.step = "0.05"; iVol.value = String(son.volume); iVol.title = "À gauche, plus bas ; tout à gauche, son coupé";
  nVol.textContent = "Volume sonore"; oVol.textContent = `${Math.round(son.volume * 100)} %`;
  iVol.oninput = () => { son.volume = Number(iVol.value); oVol.textContent = `${Math.round(son.volume * 100)} %`; };
  iVol.onchange = () => garder();
  lVol.append(nVol, iVol, oVol);

  const mob = entrees.mobile;
  $("mobile-modes").replaceChildren(...(Object.keys(MODES_MOBILE) as ModeMobile[]).map((md) => bouton(MODES_MOBILE[md], mob.mode === md, () => {
    mob.mode = md; mob.sauvegarder();
    // Dans le clic même : iOS n'affiche sa demande qu'à cette condition, et la barre de test répond tout de suite.
    if (mob.mode === "accelero" || (mob.mode === "auto" && mob.supportTactile)) void mob.activerCapteurs().then(() => { if (pause) menu(); });
    mob.synchroniserUi(pause, aides.boiteAuto);
  })));
  $("mobile-pedales").replaceChildren(...([[false, "Gaz et frein : pédales"], [true, "Gaz et frein : curseur"]] as const).map(([c, nom]) => bouton(nom, mob.curseurGaz === c, () => {
    mob.curseurGaz = c; mob.sauvegarder(); mob.synchroniserUi(pause, aides.boiteAuto);
  })));
  $("mobile-orientations").replaceChildren(...(Object.keys(ORIENTATIONS_MOBILE) as OrientationMobile[]).map((or) => bouton(ORIENTATIONS_MOBILE[or], mob.orientationMode === or, () => {
    mob.choisirOrientation(or); mob.synchroniserUi(pause, aides.boiteAuto);
  })));
  const mobOpts: HTMLElement[] = [];
  const montrerAccel = mob.mode === "accelero" || (mob.mode === "auto" && mob.supportTactile);
  $("mobile-jauge-tilt").hidden = !(montrerAccel && mob.capteurEtat === "actif");
  if (montrerAccel) {
    const etatTxt: Record<typeof mob.capteurEtat, string> = {
      inactif: "Capteur non activé",
      attente: "Recherche du capteur…",
      actif: "Capteur actif — penchez pour tester la barre ci-dessus",
      refuse: aideRefusCapteur(mob.estIos),
      indispo: mob.supportTactile && !mob.estIos ? `Aucune mesure reçue. ${aideRefusCapteur(false)}` : "Capteur absent sur cet appareil",
      https: "HTTPS requis pour l'accéléromètre sur mobile",
    };
    const pEtat = document.createElement("p");
    pEtat.className = "info-discret";
    pEtat.textContent = etatTxt[mob.capteurEtat];
    const bCap = document.createElement("button"); bCap.type = "button";
    bCap.textContent = mob.capteurEtat === "actif" ? "Recalibrer le neutre" : "Activer l'accéléromètre";
    bCap.onclick = async () => {
      if (mob.capteurEtat === "actif") { mob.calibrer(); dire("Neutre recalibré"); return; }
      const res = await mob.activerCapteurs();
      dire(res === "ok" ? "Accéléromètre activé" : res === "refuse" ? "Capteurs bloqués par le navigateur" : res === "https" ? "HTTPS requis pour l'accéléromètre" : "Capteur non disponible");
      menu();
    };
    const lSens = document.createElement("label"), iSens = document.createElement("input"), oSens = document.createElement("output"), nSens = document.createElement("span");
    lSens.className = "curseur"; iSens.type = "range"; iSens.min = "16"; iSens.max = "50"; iSens.step = "1"; iSens.value = String(mob.sensibilite);
    iSens.title = "À gauche, une petite inclinaison braque à fond ; à droite, il faut pencher davantage";
    nSens.textContent = "Angle max inclinaison"; oSens.textContent = `${mob.sensibilite}°`;
    iSens.oninput = () => { mob.sensibilite = Number(iSens.value); oSens.textContent = `${mob.sensibilite}°`; };
    iSens.onchange = () => mob.sauvegarder();
    lSens.append(nSens, iSens, oSens);
    const lInv = document.createElement("label"), iInv = document.createElement("input");
    iInv.type = "checkbox"; iInv.checked = mob.inverser;
    iInv.onchange = () => { mob.inverser = iInv.checked; mob.sauvegarder(); };
    lInv.append(iInv, "Inverser l'inclinaison");
    const diag = document.createElement("pre"); diag.className = "diag-capteur"; diag.id = "diag-capteur"; diag.textContent = mob.diagnostic();
    const horizon = document.createElement("div"); horizon.className = "choix";
    horizon.append(...([[false, "Horizon : suit l'écran"], [true, "Horizon : reste de niveau"]] as const).map(([h, nom]) => bouton(nom, mob.horizonFixe === h, () => { mob.horizonFixe = h; mob.sauvegarder(); })));
    mobOpts.push(pEtat, bCap, diag, horizon, lSens, lInv);
  }
  if (mob.supportTactile) ($("bloc-touches") as HTMLDetailsElement).open = false;
  $("mobile-options").replaceChildren(...mobOpts); const lMus = document.createElement("label"), iMus = document.createElement("input"), nMus = balise("span", "Musique du menu"), oMus = document.createElement("output"), direMus = () => { oMus.textContent = musique.volume ? `${Math.round(musique.volume * 100)} %` : "aucune"; };
  lMus.className = "curseur"; iMus.type = "range"; iMus.min = "0"; iMus.max = "1"; iMus.step = "0.05"; iMus.value = String(musique.volume); iMus.title = "À gauche, plus bas ; tout à gauche, pas de musique"; direMus(); iMus.oninput = () => { musique.volume = Number(iMus.value); direMus(); }; iMus.onchange = garder; lMus.append(nMus, iMus, oMus);
  $("volume").replaceChildren(lVol, lMus);

  $("touches").replaceChildren(...(Object.keys(ACTIONS) as Action[]).filter((a) => !surBureau || a !== "pleinEcran").flatMap((a) => {
    const n = document.createElement("span"), b = document.createElement("button"); n.textContent = ACTIONS[a];
    b.type = "button";
    b.textContent = entrees.touches[a].map(nomTouche).join(" ou ") || "Aucune";
    b.setAttribute("aria-label", `Changer la touche : ${ACTIONS[a]}`);
    b.onclick = () => { b.textContent = "Appuyez…"; entrees.capture = (c) => { entrees.changer(a, c); menu(); }; };
    return [n, b];
  }));
}

function changerResolution(r: number) { styleAuto = false; resolution = rendu.resolution = r; finesse.oublier(); rendu.part = 1; rendu.ajuster(); garder(); }
/** Curseur de réglage d'image. `sans` : nom du bout de la course, quand il n'y a plus de limite. */
function curseur(cle: string, c: { nom: string; aide: string; min: number; max: number; pas: number; unite: string; sans?: string; zero?: string }, valeur: number, regler: (x: number) => void): HTMLElement {
  const l = document.createElement("label"), n = document.createElement("span"), i = document.createElement("input"), o = document.createElement("output"); l.className = "curseur"; n.textContent = c.nom;
  Object.assign(i, { type: "range", title: c.aide, min: String(c.min), max: String(c.max), step: String(c.pas), value: String(Math.min(c.max, valeur)) }); i.dataset.reglage = cle;
  const dit = () => { o.textContent = c.sans && i.valueAsNumber >= c.max ? c.sans : c.zero && !i.valueAsNumber ? c.zero : `${i.value}${c.unite}`; }; dit(); i.oninput = dit;
  i.onchange = () => { regler(i.valueAsNumber); menu(); document.querySelector<HTMLElement>(`[data-reglage="${cle}"]`)?.focus(); }; l.append(n, i, o); return l;
}
/** Un curseur touché : le préréglage reste la base, et ne bouge plus tout seul. */
function personnaliser(g: Graphismes) { allege = false; graphismes = { ...graphismes, ...g }; changerStyle(style, false, true); }
/** Préréglage : remet tous les curseurs à leur place, sauf si l'on `garde` ceux du joueur. */
function changerStyle(s: Qualite, auto = false, garde = false) { allege = false; if (!garde) { graphismes = {}; choixRetro = {}; resolution = 0; } moyens = composer(s, graphismes); rendu.resolution = resolution; styleAuto = auto; style = s; finesse.oublier(); rendu.part = 1; rendu.regler(s); debris.fluide = s === "fluide"; monde.permettreEclaireurs(s === "hd" || s === "ultra"); monde.ombresLointaines(moyens.ombresLoin); monde.regler(moyens); if (traficActif instanceof TraficReseau) reglerCirculation(circulation, false, true); else garder(); }
function mouillerRoute(val: boolean) { mettrePluie(val); if (traficActif instanceof TraficReseau) traficActif.pluie = val; }
/** Pluie ou temps sec, tout de suite. */
function pluie(val: boolean) { voulue = val; changementVoulu = manuel = false; temporel.poser(val); mouillerRoute(val); monde.mettrePluie(temporel.ciel, temporel.pluie, true); }
let menuOuvertA = -1e9;
/** Le volant a déjà été pris depuis l'ouverture du jeu : le bouton dit « Reprendre ». */
let aRoule = false;
function mettrePause(val: boolean) {
  if (!val && chargement) return dire("Chargement de la carte…", 30);
  const taxi = garageStore.perte !== null && !epave.absent; // ouvrir le menu juste après le choc mène tout de suite à l'hôpital
  if (val && !pause) { menuOuvertA = performance.now(); page = "accueil"; if (aRoule && !epreuve && !sansVehicule()) { page = "jeu"; onglet = dernierOnglet.jeu; } } // en pleine partie : sa page, pas l'accueil
  if (!val) aRoule = true;
  pause = val;
  if (val) {
    sauverPositionCourante();
    basculerGrandeCarte(false);
  }
  $("menu").hidden = !val;
  // La barre du haut (mobile.ts) porte ces commandes sur tous les appareils.
  $("btn-menu").hidden = $("btn-plein").hidden = $("btn-livraisons").hidden = true;
  entrees.capture = null;
  entrees.mobile.synchroniserUi(val, aides.boiteAuto);
  void entrees.mobile.garderEcranAllume(!val);
  if (val) menu(); else son.demarrer();
  if (val && taxi) ouvrirEpave();
}
{
  // Réponse des commandes analogiques, puis bascule et redressement de la moto, braquage et retour du volant : huit curseurs, leur tracé (doigt en abscisse, dose en ordonnée) et le retour aux valeurs conseillées.
  const champs = (["stick", "gaz", "frein", "douceur", "retour", "attente", "braque", "rend"] as const).map((n) => [n, $(`rep-${n}`) as HTMLInputElement] as const), svg = $("rep-courbes");
  const trace = (f: (x: number) => number, x0: number, classe: string, nom: string) => `<g transform="translate(${x0} 4)"><rect width="60" height="80" /><path class="${classe}" d="${Array.from({ length: 31 }, (_, i) => `${i ? "L" : "M"}${i * 2} ${(80 - 80 * f(i / 30)).toFixed(1)}`).join("")}" /><text x="30" y="95">${nom}</text></g>`;
  // Bascule et braquage se rangent en douceur (−1 à 1, 0 au neutre) et se montrent comme les autres : 100 % au milieu, plus vifs à droite.
  const lu = (n: string, x: number) => (n === "douceur" || n === "braque" ? Math.round((1 - x) * 100) / 100 : x);
  const dire = () => {
    for (const [n, c] of champs) { const x = lu(n, entrees.reponse[n]); c.value = String(x); $(`rep-${n}-val`).textContent = n === "attente" ? (x ? `${String(x).replace(".", ",")} s` : traduit("Aucun")) : (n === "retour" || n === "rend") && !entrees.reponse[n] ? traduit("Aucun") : n === "rend" && entrees.reponse.rend === 2 ? traduit("Immédiat") : `${Math.round(x * 100)} %`; }
    const r = entrees.reponse; svg.innerHTML = trace((x) => doserStick(x, r.stick), 2, "stick", traduit("Stick")) + trace((x) => doserGachette(x, r.gaz), 70, "gaz", traduit("Gaz")) + trace((x) => doserFrein(x, r.frein), 138, "frein", traduit("Frein"));
  };
  for (const [n, c] of champs) c.oninput = () => { entrees.reglerReponse({ [n]: lu(n, Number(c.value)) }); dire(); };
  $("rep-origine").onclick = () => { entrees.reglerReponse(REPONSE_CONSEILLEE); dire(); }; dire();
}
let aideMontree = false, diagT = 0;
{
  const possible = entrees.mobile.pleinEcranPossible, basculer = () => void entrees.mobile.basculerPleinEcran();
  $("btn-plein").onclick = basculer;
  $("plein-menu").onclick = () => {
    if (possible) basculer();
    else dire("Sur iPhone : bouton Partager, puis « Sur l'écran d'accueil ». Le jeu s'ouvre alors en plein écran.", 7);
  };
  $("plein-paysage").hidden = !possible || !matchMedia("(pointer: coarse)").matches;
  $("plein-paysage").onclick = () => void entrees.mobile.pivoter("landscape").then((ok) => {
    if (!ok) dire("Ce navigateur refuse de pivoter l'écran : activez la rotation automatique du téléphone.", 5);
  });
  // Jeu installé : déjà en plein écran (F11 pour une fenêtre). Le bouton sert à quitter, avec confirmation ; la partie s'enregistre à la fermeture.
  if (surBureau) { const b = $("plein-menu"); b.textContent = "Quitter le jeu"; let sur = 0; b.onclick = () => { if (performance.now() - sur < 4000) { sauverPositionCourante(); if (multi.actif) multi.quitter(); garder(); window.close(); return; } sur = performance.now(); b.textContent = "Confirmer : quitter le jeu"; setTimeout(() => { b.textContent = "Quitter le jeu"; }, 4000); }; }
  else document.addEventListener("fullscreenchange", () => { $("plein-menu").textContent = entrees.mobile.pleinEcran ? "Quitter le plein écran" : "Plein écran"; });
  entrees.mobile.ecouterSansGeste();
}
$("rouler").onclick = (e) => {
  if (sansVehicule()) { ouvrirCampagne(); return; }
  // Le doigt qui vient d'ouvrir le menu peut se relever sur ce bouton : ce n'est pas une demande de rouler.
  if (e.timeStamp - menuOuvertA < 350) return;
  prendreRoute();
};
/** Ferme le menu et rend la main ; à appeler dans un geste du joueur, sans quoi le téléphone refuse ses capteurs. */
function prendreRoute() {
  const mob = entrees.mobile;
  if ((mob.mode === "accelero" || (mob.mode === "auto" && mob.supportTactile)) && mob.capteurEtat !== "actif") {
    void mob.activerCapteurs().then((res) => {
      if ((res === "refuse" || (res === "indispo" && mob.supportTactile && !mob.estIos)) && !aideMontree) { aideMontree = true; dire(`Boutons affichés. ${aideRefusCapteur(mob.estIos)}`, 9); }
      else if (res === "https") dire("HTTPS requis pour l'accéléromètre", 2.6);
      mob.synchroniserUi(pause, aides.boiteAuto);
    });
  }
  void mob.appliquerOrientation();
  mettrePause(false);
  ($("rouler") as HTMLButtonElement).blur();
}
$("btn-menu").onclick = () => mettrePause(true);
let cacheDepuis = Date.now();
$("bloc-touches").toggleAttribute("open", !entrees.mobile.supportTactile);
$("origine").onclick = () => { entrees.origine(); menu(); };

document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cacheDepuis = Date.now(); if (!pause) mettrePause(true); mettreEnSuspens(); return; }
  leverSuspens();
  // Onglet retrouvé après un moment : on prévient, sans couper une partie en cours.
  if (Date.now() - cacheDepuis > 600_000) void nouvelleVersion().then((n) => { if (n) annoncerVersion("Nouvelle version disponible : rechargez la page"); });
});
addEventListener("pagehide", garderRoute);
addEventListener("beforeunload", garderRoute);
addEventListener("pagehide", mettreEnSuspens);
// Après les écritures ci-dessus : la copie contient la position et l'argent du moment.
if (copie) addEventListener("pagehide", () => copie.fermer());
addEventListener("pageshow", leverSuspens);

function agir(a: Action) {
  // Croix gauche de la manette : au volant d'un véhicule de secours, elle commande les deux-tons et la lance.
  const enchaine = a === "regulReprise" && entrees.auPad && !entrees.vueTenue && secoursDe(v) !== null; if (enchaine) a = "secours";
  if (a === "marquer") { marquerReleve(); return; }
  if (a === "pleinEcran") { if (!surBureau) void entrees.mobile.basculerPleinEcran(); return; }
  if (!$("depannage").hidden) { if (a === "menu" && !$("dep-rester").hidden) $("dep-rester").click(); return; }
  // Juste après un choc irréparable, ouvrir un panneau mène tout de suite à l'hôpital.
  if (garageStore.perte && !showroomOuvert() && ["garage", "livraisons", "carte", "vehicule"].includes(a)) { ouvrirEpave(); return; }
  if (a === "menu") {
    if (!$("assistant").hidden) { if (etapeAssistant > 0) allerEtape(etapeAssistant - 1); return; }
    if (!$("epreuve-fin").hidden) { quitterEpreuve(); return; }
    if (livraisonsOuvertes) { basculerLivraisons(false); return; }
    if (!$("campagne").hidden) { $("campagne").hidden = true; return; }
    if (showroomOuvert()) { ouvrirShowroom(null); return; }
    if (garageOuvert) { basculerGarage(false); return; }
    if (carteOuverte) { basculerGrandeCarte(false); return; }
    if (session.ouvert) { session.ouvrir(false); return; }
    if (pause && sansVehicule()) return; // rien à conduire encore : l'accueil reste
    return mettrePause(!pause);
  }
  if (!$("assistant").hidden || !$("campagne").hidden || showroomOuvert() || sansVehicule()) return;
  if (epreuve && (a === "livraisons" || a === "garage" || a === "vehicule" || a === "pluie")) { dire("Pas pendant une épreuve", 1.4); return; }
  if (traque() && (a === "livraisons" || a === "garage" || a === "vehicule") && !garageOuvert && !livraisonsOuvertes) { direTraque(); return; }
  if (epreuve && a === "repartir" && !v.chute) { if (!pause) lancerEpreuve(epreuve.s); return; }
  if (a === "recommencer") { recommencerTour(); return; }
  if (a === "livraisons" && circuitIci()) { if (!pause && !carteOuverte && !garageOuvert && $("depannage").hidden) session.ouvrir(); return; }
  if (a === "livraisons") {
    basculerLivraisons();
    return;
  }
  if (a === "garage") {
    const q = aLaPompe(); if (q && !pause && !garageOuvert) { ouvrirPompe(q); return; }
    if (auGonfleur && !pause && !garageOuvert) { regonfler(); return; }
    if (garageOuvert) { basculerGarage(false); return; }
    if (sejour && !pause) { if (auPaddock()) ouvrirPaddock(); else dire("Le paddock est au parking et aux stands", 2.4); return; }
    const gp = garageProche(v.x, v.z, ateliersPour(carteActive.garages, v.genre));
    if (!pause && concessionVisitee && v.vitesse < 2) entrerConcession(concessionVisitee);
    else if (!pause && gp && gp.dist <= RAYON_GARAGE) basculerGarage(true, gp.garage);
    else if (pause) atelierDuMenu()?.ouvrir();
    else if (gp) dire(`Garage le plus proche : ${gp.garage.nom} (${Math.round(gp.dist)} m)`, 2.0);
    return;
  }
  if (a === "courrier") { if (!pause && !carteOuverte && !garageOuvert && !livraisonsOuvertes) ouvrirCourrier(); return; }
  if (a === "carte" && !pause && !garageOuvert && !livraisonsOuvertes) { basculerGrandeCarte(); return; }
  if (pause || carteOuverte || garageOuvert || livraisonsOuvertes || !$("depannage").hidden) return;
  if ((a === "monter" || a === "descendre") && palettesEnergie()) reglerEnergie(a === "monter" ? "moins" : "plus");
  else if (a === "monter") v.changerRapport(1);
  else if (a === "descendre") v.changerRapport(-1);
  else if (a === "retenue" || a === "pedale" || a === "boost") reglerEnergie(a);
  else if (a === "secours") { if (enchaine) secours.enchainer(v); else secours.actionner(v); }
  else if (a === "gyro") secours.basculerGyro(v);
  else if (a === "bloquer") secours.bloquer(v);
  else if (a === "autonome") basculerAutonome();
  else if (autonome.active && a === "regulEcart") changerAllure();
  else if (autonome.active && (a === "regulPlus" || a === "regulMoins")) changerAllure(a === "regulPlus" ? 1 : -1);
  else if (autonome.active && (a.startsWith("regul") || a === "voie")) dire("Conduite autonome en cours", 1.4);
  else if (a.startsWith("regul")) reglerRegul(a);
  else if (a === "voie") basculerVoie();
  else if (a === "vehicule") changerVehicule(v === moto ? voiture : moto);
  else if (a === "camera") dire(`Vue ${camera.suivante(v.genre)}`);
  else if (a === "phares") {
    pleinPhare = !pleinPhare; if (pleinPhare) campagne.gibier?.alerter(v); dire(pleinPhare ? monde.nuit < 0.15 ? "Appel de phares" : "Pleins phares" : monde.nuit < 0.15 ? "Phares éteints" : "Feux de croisement", 1);
  }
  else if (a === "recentrer") { camera.recentrer(); dire("Vue recentrée", 1); }
  else if (a === "boite") changerBoite();
  else if (a === "repartir") {
    if (proposerDepannage(true)) return;
    if (v.panneSeche) remplirBien(v.capaciteReservoir * 0.5);
    const facture = replacer(v);
    placer(projeter(v.x, v.z)?.index ?? 0); // le chrono continue
    dire(avecFacture("Véhicule replacé", facture), facture ? 4 : 1.4);
  }
  else if (a === "pluie") { if (meteo.averse) meteo.arreter(); voulue = changementVoulu ? !voulue : !mouille; changementVoulu = manuel = true; dire(voulue ? "La pluie arrive" : "La pluie s'arrête"); }
  else if (a === "heure") { const l = Object.keys(MODES_HEURE) as ModeHeure[]; reglerHeure(l[(l.indexOf(modeHeure) + 1) % l.length]); dire(`${MODES_HEURE[modeHeure].nom}, ${texteHeure(heure)}`); }
  else if (a === "style") { const l = Object.keys(STYLES) as Qualite[]; changerStyle(l[(l.indexOf(style) + 1) % l.length]); dire(STYLES[style]); }
  else if (a === "son") { son.muet = !son.muet; dire(son.muet ? "Son coupé" : "Son rétabli"); }
  else if (a === "mesures") $("mesures").hidden = !$("mesures").hidden;
}

// --- Tour chronométré : piste d'essai et circuit
function abandonnerTour() { tour?.abandonner(); rangTour = -1; }
/** Dernier départ choisi : l'entrée des touristes. Le chrono va alors du pont au portique, et les cônes sont en place. */
/** À plusieurs, toujours : les cônes, les barrières et le péage sont les mêmes pour tous, et l'hôte y fait passer la circulation. */
const enTouriste = () => departTour?.id === "touriste" || (multi.actif && Boolean(carteActive.touriste));
const CONSIGNE_TOURISTE = "Tour touriste : descendez vers la barrière, à droite. Le chrono part sous le pont";
/** Fin de tour touriste annoncée une fois par passage. */
let sortieAnnoncee = false;
/** Drapeaux jaune et bleu : annoncés une fois par événement, montrés par le voyant, et agités par les commissaires des postes voisins. */
function suivreDrapeau() {
  const karts = traficActif instanceof TraficKarts ? traficActif : null, second = !karts && !(traficActif instanceof TraficCircuit) && pilotesPiste?.usagers.length ? pilotesPiste : null;
  const pts = second ? pointsCircuitSecondaire ?? undefined : circuitIci()?.points, source = karts ?? second ?? (traficActif instanceof TraficCircuit ? traficActif : null), suivi = pts && source ? pts : undefined, lieux = suivi ?? carteActive.circuit?.points; // les commissaires restent là, même sans pilote
  // Les drapeaux ne regardent que la piste : ni la route qui la longe, ni celle qui passe dessus ou dessous.
  const dessus = suivi && surPiste(suivi, v.x, v.y, v.z) ? source : null, j = dessus ? dessus.jaune() : null;
  // Carrière : on roule sur l'autodrome en simple usager, sans drapeau bleu.
  const b = dessus && !j && (circuitIci() || garageStore.illimite) ? dessus.bleu(courseKart ? courseKart.tour - 1 : 0) : null;
  // Au karting, les abscisses partent de la ligne ; les postes, du début du tracé.
  const ligne = karts && suivi ? karts.piste.ligne * suivi.pas : 0;
  commissaires.suivre(lieux, carteActive, Boolean(carteActive.circuit?.karting), suivi && source ? (ligne ? source.dangers.map((d) => ({ s: d.s + ligne })) : source.dangers) : [], b && suivi ? projeterCircuit(suivi, v.x, v.z, rangTour).s : null, v.x, v.z, temps);
  const couleur = j ? "jaune" : b ? "bleu" : ""; if (couleur) { drapeauVu = couleur; drapeauA = temps; } else if (temps - drapeauA > 1.5 || temps < drapeauA || !dessus) drapeauVu = "";
  const f = $("voyant-drapeau"), montre = drapeauVu !== "" && !pause; if (f.hidden === montre || (montre && f.dataset.couleur !== drapeauVu)) { f.hidden = !montre; releve = 0; if (montre) { f.dataset.couleur = drapeauVu; f.setAttribute("aria-label", drapeauVu === "jaune" ? "Drapeau jaune" : "Drapeau bleu"); } }
  if (j) {
    bleuVu = -1; if (scenes) tour?.signalerJaune();
    if (jauneVu < 0 || Math.abs(j.s - jauneVu) > 150) { jauneVu = j.s; dire("Drapeau jaune : véhicule arrêté devant, levez le pied", 3); }
    return;
  }
  jauneVu = -1;
  if (b) { if (bleuVu < 0 || Math.abs(b.s - bleuVu) > 150) { bleuVu = b.s; dire("Drapeau bleu : pilote plus rapide derrière, facilitez le passage", 3); } return; }
  bleuVu = -1;
}
/** Couleur montrée par le voyant, et dernier instant où elle valait. */
let drapeauVu: "" | "jaune" | "bleu" = "", drapeauA = -99;
/** Tour payé et pas encore fini ; dernier refus annoncé. */
let tourPaye = false, refusPeage = -99;
/** Prix du tour en cours, 0 hors carrière ou sur un circuit sans péage. */
const peageDu = () => (sejour && !epreuve && !pret && carteActive.touriste ? prixTour(new Date()) : 0);
/** Départ des stands, piste ouverte : pas de barrière, le tour est compté sur la ligne. */
function payerTourLance() { const p = enTouriste() ? 0 : peageDu(); if (!p) return; if (garageStore.depenser(p)) dire(`Tour : ${euros(p)}`, 1.6); else { garageStore.courrier.push(factureTour(p)); garageStore.garderPermis(); dire(`Tour : ${euros(p)}, à régler par courrier`, 2.4); } garder(); }
function suivreTouriste(dt: number) {
  const a = carteActive.touriste; if (!a) return;
  if (a.enPlace !== enTouriste()) a.poserCones(enTouriste());
  const file = a.enPlace ? [...(traficActif?.usagers ?? []), ...(multi.actif ? pointsMulti().map((o) => { const q = a.lire(o.x, o.z); return { ...o, libre: 0, vit: Math.hypot(o.vx, o.vz), s: q?.s ?? 0 }; }) : [])].filter((o) => !o.libre && o.vit < 9 && Math.abs(o.s - PEAGE.s) < 14).map((o) => ({ x: o.x, z: o.z, vitesse: o.vit, u: o.vit, v: 0, cap: o.cap, gabarit: { demiLongueur: o.dL, demiLargeur: o.dl } })) : [];
  // En carrière, chaque tour se paie à la barrière ; sans l'argent, elle reste baissée.
  const prix = peageDu(), refuse = prix > garageStore.credits && !tourPaye;
  if (a.suivre(dt, v, file, !refuse)) { if (prix && !tourPaye) { garageStore.depenser(prix); tourPaye = true; garder(); dire(`Péage : ${euros(prix)} le tour. Bonne route`, 2.4); } else dire("Carte acceptée, bon tour", 1.6); }
  else if (refuse && temps - refusPeage > 8 && a.devantPeage(v)) { refusPeage = temps; dire(`Carte refusée : le tour coûte ${euros(prix)}`, 3); }
}
function planTour(): PlanCircuit {
  const c = carteActive.circuit; if (!c) return { id: carteActive.id, longueur: LONGUEUR, ligne: PISTE[8].s, secteurs: [PISTE[8].s + LONGUEUR / 3, PISTE[8].s + (LONGUEUR * 2) / 3] };
  const longueur = c.points.points.length * c.points.pas; return enTouriste() ? planTouriste(carteActive.id, longueur, c.secteurs, PONT_CHRONO, PORTIQUE_CHRONO) : { id: carteActive.id, longueur, ligne: c.ligne, secteurs: c.secteurs };
}
/** Nom d'un circuit chronométré, tour touriste compris ; vide pour une carte qui n'existe plus. */
function nomCircuit(id: string): string {
  if (id === "piste") return "Piste d'essai";
  const [monde, touriste] = [id.replace("/touriste", ""), id.endsWith("/touriste")], n = mondeReel(monde)?.nom; return n ? touriste ? `${n}, tour touriste` : n : "";
}
/** Meilleur temps de chaque véhicule sur chaque circuit, avec filtres. La partie et le bac à sable gardent chacun les leurs. */
function montrerTemps(f: FiltreTours, fermer: () => void) {
  const cle = CLE_CHRONOS + suffixe(), tous = listerTours(stockage, {}, cle).filter((t) => nomCircuit(t.circuit)), boite = document.createElement("div"); boite.className = "temps-circuit";
  const nomVehicule = (q: string) => { const [g, id] = q.split("/"); return (g === "moto" ? motoParId(id) : voitureParId(id)).nom; }, unique = (l: string[]) => [...new Set(l)];
  if (f.circuit && !tous.some((t) => t.circuit === f.circuit)) f.circuit = tous.find((t) => t.circuit === `${f.circuit}/touriste`)?.circuit;
  const rendre = () => {
    if (f.vehicule && f.genre && !f.vehicule.startsWith(`${f.genre}/`)) f.vehicule = undefined;
    const choix = (nom: string, valeur: string | undefined, options: [string, string][], poser: (x: string | undefined) => void) => {
      const l = document.createElement("label"), s = document.createElement("select"); l.append(balise("span", nom), s);
      for (const [x, texte] of options) { const o = document.createElement("option"); o.value = x; o.textContent = texte; s.append(o); }
      s.value = valeur ?? ""; s.onchange = () => { poser(s.value || undefined); rendre(); }; return l;
    };
    const filtres = document.createElement("div"); filtres.className = "temps-filtres";
    filtres.append(
      choix("Circuit", f.circuit, [["", "Tous les circuits"], ...unique(tous.map((t) => t.circuit)).map((c) => [c, nomCircuit(c)] as [string, string])], (x) => { f.circuit = x; }),
      choix("Type", f.genre, [["", "Tous"], ["voiture", "Voitures"], ["moto", "Motos"]], (x) => { f.genre = x; }),
      choix("Véhicule", f.vehicule, [["", "Tous les véhicules"], ...unique(tous.filter((t) => !f.genre || t.vehicule.startsWith(`${f.genre}/`)).map((t) => t.vehicule)).map((q) => [q, nomVehicule(q)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]))], (x) => { f.vehicule = x; }),
      choix("Classement", f.tri ?? "temps", [["temps", "Du plus rapide"], ["date", "Du plus récent"]], (x) => { f.tri = x as FiltreTours["tri"]; }));
    const l = listerTours(stockage, f, cle).filter((t) => nomCircuit(t.circuit)), premier: Record<string, number> = {}; for (const t of l) premier[t.circuit] = Math.min(premier[t.circuit] ?? Infinity, t.temps);
    const liste = document.createElement("ol"); let groupe = "", rang = 0;
    for (const t of l) {
      if (f.tri !== "date" && t.circuit !== groupe) { groupe = t.circuit; rang = 0; const h = balise("li", nomCircuit(groupe)); h.className = "temps-titre"; liste.append(h); }
      const li = document.createElement("li"), ecart = (t.temps - premier[t.circuit]) / 1000, detail = t.secteurs.map((x, i) => `S${i + 1} ${tempsTexte((x - (t.secteurs[i - 1] ?? 0)) / 1000, 2)}`).join("  ");
      li.append(balise("b", f.tri === "date" ? "" : String(++rang)), balise("strong", nomVehicule(t.vehicule)), balise("em", tempsTexte(t.temps / 1000, 2)), balise("small", [f.tri === "date" ? nomCircuit(t.circuit) : "", detail, t.jaune ? "drapeau jaune" : ""].filter(Boolean).join(" • ")), balise("small", [ecart > 0 ? ecartTexte(ecart) : "", t.date ? new Date(`${t.date}T12:00`).toLocaleDateString("fr-FR") : ""].filter(Boolean).join(" • ")));
      liste.append(li);
    }
    boite.replaceChildren(filtres, l.length ? liste : balise("p", tous.length ? "Aucun temps avec ces filtres." : "Aucun temps pour l'instant : bouclez un tour valable sur un circuit ou sur la piste d'essai."));
  };
  rendre(); vueDepannage("Meilleurs temps", "Le meilleur tour de chaque véhicule, circuit par circuit", [boite], fermer);
}
/** Chrono de la carte en cours, réglé sur le véhicule en main ; null hors circuit et pendant une épreuve. */
function chronoActif(): ChronoCircuit | null {
  const c = circuitIci(); if (epreuve || (!c && !carteActive.estPiste)) return null;
  const cle = `${v.genre}/${v.fiche.id}`; const id = c && enTouriste() ? `${carteActive.id}/touriste` : carteActive.id; if (tour?.plan.id !== id) { tour = new ChronoCircuit(planTour()); cleTour = ""; }
  if (cleTour !== cle) { cleTour = cle; tour.meilleur = meilleurTour(stockage, id, cle, CLE_CHRONOS + suffixe()); }
  return tour;
}
const MOTIFS = { "hors piste": "sortie de piste", coupe: "piste coupée", contresens: "contresens" } as const;
/** Écart à la ligne de départ au relevé d'avant, m. */
let ligneVue = 1e9;
function chronometrer(dt: number) {
  const t = chronoActif(); if (!t) return; if (v.chute) { t.attendre(dt); return; }
  const c = circuitIci(); let s: number, bord: number;
  if (c) { const p = projeterCircuit(c.points, v.x, v.z, rangTour); rangTour = p.i; s = p.s; bord = p.bord; } else { const p = projeter(v.x, v.z); if (!p) return; s = p.s; bord = -1; }
  if (c && sejour) { const d = s - c.ligne; if (ligneVue < 0 && ligneVue > -60 && d >= 0 && d < 60) payerTourLance(); ligneVue = d; }
  for (const e of t.avancer(dt, s, bord, Math.abs(v.vitesse) * dt * 2, cleTour, new Date().toLocaleDateString("sv"))) {
    if (e.genre === "depart") dire(c && enTouriste() ? "Pont franchi, chrono lancé" : "Tour lancé", 1.4);
    else if (e.genre === "secteur") dire(`Secteur ${e.rang} : ${tempsTexte(e.temps)}${e.ecart === null ? "" : `  (${ecartTexte(e.ecart)})`}`, 2.4);
    else if (e.genre === "nul") dire(`Tour non valable : ${MOTIFS[e.raison]}`, 2.4);
    else if (!e.tour) dire(`Tour non valable (${tempsTexte(e.temps)})`, 3);
    else { if (!epreuve && !garageStore.illimite) garageStore.carriere.tours = (garageStore.carriere.tours ?? 0) + 1; multi.p?.annoncerTour(e.temps, true); if (e.record) rangerTour(stockage, e.tour, CLE_CHRONOS + suffixe()); dire(`Tour en ${tempsTexte(e.temps, 2)}${e.record ? `, meilleur tour${carteActive.estPiste ? plus(gagner(500)) : ""}` : ""}${e.ecart === null ? "" : `  (${ecartTexte(e.ecart)})`}${e.tour.jaune ? " • drapeau jaune" : ""}`, 5); }
  }
  if (c && enTouriste()) { const fin = s > PORTIQUE_CHRONO + 480 && s < PEAGE.s - 200; if (fin) tourPaye = false; if (fin && !sortieAnnoncee) dire("Fin de tour : ralentissez. Piste barrée : parking à droite, puis le péage pour un autre tour", 5); sortieAnnoncee = fin; }
}
/** Ligne du tableau de bord. */
function texteTour(): string {
  const t = chronoActif(); if (!t?.enTour) return "";
  return `Tour ${tempsTexte(t.temps)}${t.ecartPrecedent === null ? "" : `   ${ecartTexte(t.ecartPrecedent)}`}`;
}
/** Pastille du circuit, visible aussi au doigt. */
function tableauTour() {
  const t = chronoActif(); if (!t) return undefined;
  if (courseKart) { const a = progresKarts(), p = courseKart.place(a); return { temps: tempsTexte(courseKart.temps), valide: true, ecart: "", meilleur: `P${p}/${a.length + 1} • tour ${courseKart.tour}/${courseKart.tours}` }; }
  return { temps: tempsTexte(t.enTour ? t.temps : t.dernier ?? 0), valide: t.valide, ecart: t.ecartPrecedent === null ? "" : ecartTexte(t.ecartPrecedent), meilleur: "" };
}
/** Circuit : véhicule remis en état et posé au dernier départ choisi, arrêté ou lancé. */
function recommencerTour() {
  if (epreuve) { lancerEpreuve(epreuve.s); return; }
  if (!circuitIci()) { dire("Le chrono se joue sur le circuit", 1.6); return; }
  if (courseKart) { lancerCourse(courseKart.tours); return; }
  if (sejour && teleportationBloquee()) return; // au volant de son propre véhicule, rien n'est réparé
  placerDepart(departTour ?? undefined); if (!sejour) { reparerVehicule(v, true); demiPlein(); } itineraire = null; if (pause) mettrePause(false); if (enTouriste()) { dire(CONSIGNE_TOURISTE, 4); } else dire(departTour?.nom ?? carteActive.departs[0].nom, 1.4);
}

const FUMEE = new THREE.Color(0xd9dde2);
const FUMEE_NOIRE = new THREE.Color(0x282b33);
const teintesTerre = (motte: number, poussiere: number | null, trace: number) => ({ motte: new THREE.Color(motte), poussiere: poussiere === null ? null : new THREE.Color(poussiere), trace: new THREE.Color(trace) });
/** Ce que la roue arrache, [sec, mouillé] : la poussière ne vole que par temps sec, la neige poudre toujours. */
const TERRES: Record<Terrain, [ReturnType<typeof teintesTerre>, ReturnType<typeof teintesTerre>]> = {
  herbe: [teintesTerre(0x5a4128, 0xa08a68, 0x4a3823), teintesTerre(0x3d2c1b, null, 0x2e2115)],
  sousbois: [teintesTerre(0x46331f, 0x7d6a4e, 0x33261a), teintesTerre(0x2f2216, null, 0x221910)],
  sable: [teintesTerre(0xcdb98a, 0xd8c9a0, 0x8f7f5a), teintesTerre(0x9a8659, null, 0x6f6042)],
  ocre: [teintesTerre(0x8a4f2c, 0xc08a62, 0x6a3c22), teintesTerre(0x6b3a20, null, 0x4c2917)],
  rocaille: [teintesTerre(0x77726a, 0xa8a49b, 0x5c5850), teintesTerre(0x55514b, null, 0x413e39)],
  gravier: [teintesTerre(0xc9bda2, 0xd6ccb4, 0x9c8f74), teintesTerre(0x9d9178, null, 0x7a6f59)],
  neige: [teintesTerre(0xeef3f8, 0xf4f8fc, 0x9fb0bf), teintesTerre(0xd5dee6, null, 0x8796a5)],
}, BRIN = new THREE.Color(0x5f8a3a);
/** Roue dans la terre : mottes et brins d'herbe projetés, poussière par temps sec, ornière derrière. */
function rouerTerre(k: ReturnType<Vehicule["contacts"]>[number], dt: number, s: number, c: number) {
  // Bas-côté et chemin empierrés : bien moins de matière qu'en pleine terre
  const h = Math.random, t: Terrain = k.sol.profond ? "gravier" : k.sol.champ ? "herbe" : terrainDe(carteActive.lireBiome?.(k.x, k.z), k.sol.hauteur), q = TERRES[t][mouille ? 1 : 0], meuble = k.sol.roulement > 0.045 ? 1 : 0.35, patine = Math.min(1.5, Math.max(0, k.usage - 0.7)), vite = Math.min(1, v.vitesse / 22), y = k.sol.hauteur + 0.08;
  if (meuble === 1) effets.trace(k.x, k.sol.hauteur, k.z, v.cap, k.id, q.trace);
  let n = dt * (4 + 26 * vite + 34 * patine) * (k.arriere ? 1.3 : 0.7) * (k.sol.gras ? 1.5 : 1) * (k.sol.profond ? 1.8 : 1) * meuble; n = Math.floor(n) + (h() < n % 1 ? 1 : 0);
  // Par rapport au véhicule, la motte part vers l'arrière et vers l'extérieur ; elle garde une part de sa vitesse
  for (let i = 0; i < n; i++) { const av = v.u * (0.25 + h() * 0.35) - patine * h() * 4, lat = (h() - 0.5) * (1.4 + 2.6 * vite); effets.projeter(k.x + (h() - 0.5) * 0.18, y, k.z + (h() - 0.5) * 0.18, [s * av + c * lat, 1 + h() * (1.6 + 2.4 * vite + 1.4 * patine), -c * av + s * lat], t === "herbe" && h() < 0.22 ? BRIN : q.motte); }
  if (q.poussiere && h() < dt * (6 + 22 * vite)) effets.souffler(k.x, y, k.z, [s * v.u * 0.15 + h() - 0.5, 0.5 + h() * 0.8, -c * v.u * 0.15 + h() - 0.5], q.poussiere);
}
const HUILE = new THREE.Color(0x2e1c0e), EAU = new THREE.Color(0xbccad8), ECUME = new THREE.Color(0xe6f0f4);
Froisseur.anime = true; ouvrirFilTole();
const ETINCELLE = new THREE.Color(0xffc04a);

const petarades = new Petarades(); let vehiculePetarades: Vehicule | null = null, rapportPetarades = 0, regimePetarades = 0;
function effetsRoues(dt: number) {
  const s = Math.sin(v.cap), c = Math.cos(v.cap), h = Math.random;
  v.contacts().forEach((k, i) => {
    // Jante sur le bitume : quelques étincelles, d'autant plus qu'on va vite.
    if (v.ennuis.plat?.jante && v.ennuis.plat.roue === i && k.sol.roulement < 0.03 && !mouille && h() < dt * 3.2 * v.vitesse) effets.projeter(k.x, k.sol.hauteur + 0.04, k.z, [s * v.u * 0.5 + (h() - 0.5) * 2, 0.6 + h() * 1.4, -c * v.u * 0.5 + (h() - 0.5) * 2], ETINCELLE);
    // Le pneu ne marque qu'une fois franchement au-delà de son sommet ; un freinage régulé par l'antiblocage ne laisse rien de visible.
    const glisse = k.usage > (v.abs && v.absActif > 0.05 ? 1.9 : 1.3) && !(v.chute && v.genre === "moto");
    const herbe = k.sol.roulement > 0.03;
    const y = k.sol.hauteur + 0.1;
    const vers: [number, number, number] = [s * v.u * 0.2 + h() - 0.5, 0.6 + h(), -c * v.u * 0.2 + h() - 0.5];
    if (v.burn && glisse && k.arriere !== (v === voiture && voiture.fiche.transmission === "traction")) {
      for (let n = 0; n < 4; n++) {
        effets.souffler(k.x + (h() - 0.5) * 0.3, y, k.z + (h() - 0.5) * 0.3, [-s * h() * 2.4 + (h() - 0.5) * 1.6, 0.5 + h() * 1.3, c * h() * 2.4 + (h() - 0.5) * 1.6], mouille ? EAU : FUMEE);
      }
    }
    if (!herbe && k.sol.huile && (k.sol.sali ?? 0) > 0.15 && v.vitesse > 0.5) effets.trace(k.x, k.sol.hauteur, k.z, v.cap, k.id, HUILE);
    else if (glisse && !herbe) {
      effets.trace(k.x, k.sol.hauteur, k.z, v.cap, k.id);
      if (h() < 0.5) effets.souffler(k.x, y, k.z, vers, mouille ? EAU : FUMEE);
    } else if (herbe && (v.vitesse > 2 || glisse)) {
      rouerTerre(k, dt, s, c);
    } else if (mouille && v.vitesse > 9 && k.arriere && h() < 0.6) {
      effets.souffler(k.x, y, k.z, vers, EAU);
    }
  });
  // Erreurs des pilotes de circuit : fumée et gomme laissée sur la piste.
  if (traficActif instanceof TraficCircuit) traficActif.usagers.forEach((o, q) => {
    if (!((o.glisse ?? 0) > 0.25) || Math.hypot(o.x - v.x, o.z - v.z) > 160) return;
    const so = Math.sin(o.cap), co = Math.cos(o.cap), recule = (o.lacet ? -0.62 : 0.62) * o.dL;
    for (const cote of [-0.8, 0.8]) {
      const x = o.x + so * recule + co * cote * o.dl, z = o.z - co * recule + so * cote * o.dl, y = solVu(x, z);
      effets.trace(x, y, z, o.cap, 100 + q * 2 + (cote > 0 ? 1 : 0)); if (h() < 0.6 * o.glisse!) effets.souffler(x, y + 0.1, z, [h() - 0.5, 0.6 + h(), h() - 0.5], mouille ? EAU : FUMEE);
    }
  });
  if (v.frottement > 0 && v.vitesse > 4) {
    const q = 0.25 * Math.sign(v.roulis), x = v.x + c * q, z = v.z + s * q;
    effets.souffler(x, solVu(x, z) + 0.05, z, [h() - 0.5, 0.6, h() - 0.5], ETINCELLE);
  }
  // Fumée de capot si l'avant est fortement endommagé
  if (v === voiture && degatsVoiture.bloc > 0.35 && h() < (degatsVoiture.moteurCasse ? 0.92 : 0.45)) {
    const fx = v.x + s * 1.45 + (h() - 0.5) * 0.5;
    const fz = v.z - c * 1.45 + (h() - 0.5) * 0.5;
    effets.souffler(fx, v.y + 0.42, fz, [(h() - 0.5) * 0.7, 1.4 + h() * 1.3, (h() - 0.5) * 0.7], degatsVoiture.moteurCasse ? FUMEE_NOIRE : FUMEE);
  }
  effets.avancer(dt, solVu);
  debris.avancer(dt, solVu, enMer); fuites.avancer(dt, solVu, enMer); flaques.avancer(dt);
}

let dernier = performance.now(), ips = 60, msPhys = 0;
const margeVoix = new MargeVoix();
const pos = new THREE.Vector3(), vit = new THREE.Vector3();
let telemetrie = 0;

function payerPlein() {
  if (coutPlein > 0 && !garageStore.illimite && garageStore.credits > 0) garageStore.depenser(Math.min(garageStore.credits, Math.round(coutPlein)));
}

const MOT_TRANCHE = { creuses: "Heures creuses : tarif réduit de 23 h à 6 h", normales: "Tarif normal de 6 h à midi", pointe: "Heures de pointe : tarif majoré de midi à 23 h" } as const;
const ecrireKW = (k: number) => `${k < 20 ? k.toFixed(1).replace(".", ",").replace(",0", "") : Math.round(k)} kW`, ecrireDuree = (m: number) => (m < 90 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")}`);
/** Qui limite la charge en ce moment : la borne, le véhicule, ou la batterie qui se remplit. */
function limiteCharge(b: Borne, kW: number): string { const p = plafond(v as Parameters<typeof plafond>[0], b); return kW < p.kW * 0.97 ? " (batterie)" : p.par === "borne" ? " (borne)" : " (véhicule)"; }
$("ch-abos").onclick = () => { if ($("depannage").hidden) ouvrirAbonnements(); };
/** Recharge à l'écran, place gardée trop longtemps après la charge, et mauvais point pour ce véhicule. */
let placeGardee = 0, occupationDue = 0, conseilDit = "", chargeEcrite = 0;
function suivreCharge(c: EtatCharge | null, station: ReturnType<typeof ravitailler>, dt: number) {
  const boite = $("charge"), b = c?.borne ?? null, arret = v.vitesse < 0.8 && !v.chute, R = b && RESEAUX[b.reseau];
  // Place occupée charge finie : un délai offert, puis le tarif à la minute du réseau.
  if (b && R && c!.pleinFait && arret && R.occupation && v.consoFacteur > 0) { placeGardee += dt; if (placeGardee > GRACE && !garageStore.illimite && !pret) occupationDue += (R.occupation * dt) / 60; }
  else if (placeGardee) {
    const du = Math.round(occupationDue); placeGardee = occupationDue = 0;
    if (du > 0 && garageStore.credits > 0) { garageStore.depenser(Math.min(garageStore.credits, du)); dire(`Place occupée après la charge : −${euros(du)}`, 3); }
  }
  // Devant la mauvaise machine : on le dit une fois, avec la bonne la plus proche.
  const simple = !v.electrique && !aPrise(v) && "hybride" in v.fiche && Boolean(v.fiche.hybride) && arret && (carteActive.bornes ?? []).some((q) => q.places.some((p) => Math.hypot(p.x - v.x, p.z - v.z) < 4)), ici = station.sansPrise && arret ? station.station!.id : simple ? "hybride" : "";
  if (ici && ici !== conseilDit) {
    const p = pointProche(carteActive, v), loin = p && (p.dist >= 1000 ? `${(p.dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(p.dist)} m`);
    dire(simple ? "Cette hybride n'a pas de prise : seulement de l'essence" : p ? `Pas de borne ici, seulement du carburant. Recharge la plus proche : ${p.nom}, ${loin}` : "Pas de borne ici, seulement du carburant", 5);
  }
  if (ici || v.vitesse > 3) conseilDit = ici;
  const montrer = Boolean(b && arret && !pause && !carteOuverte && !panneauOuvert()); if (boite.hidden === montrer) { boite.hidden = !montrer; releve = 0; }
  if (!montrer || !b || !R || !c || performance.now() < chargeEcrite) return; chargeEcrite = performance.now() + 200; $("ch-abos").hidden = !enCarriere();
  const n = niveauDe(v), but = n < 0.795 ? 0.8 : 1, s = Math.ceil(dureeCharge(v as Parameters<typeof dureeCharge>[0], b, n, but === 1 ? 0.995 : but)), prix = `${c.prix.toFixed(2).replace(".", ",")} € le kWh`;
  $("ch-titre").textContent = b.nom; $("ch-valeur").textContent = c.panne ? "Place hors service" : c.pleinFait ? "Batterie pleine" : `${Math.round(n * 100)} % • ${ecrireKW(c.kW)}${limiteCharge(b, c.kW)}`; $("ch-barre").style.width = `${n * 100}%`;
  const autre = c.panne ? pointProche(carteActive, v) : null;
  $("ch-suite").textContent = c.panne ? (!borneEnPanne(b) ? "Essayez la place d'à côté" : autre ? `Borne la plus proche : ${autre.nom}, ${autre.dist >= 1000 ? `${(autre.dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(autre.dist)} m`}` : "Revenez un autre jour") : !c.pleinFait ? `${but === 1 ? "Plein" : "80 %"} dans ${s} s • ${prix}${aboDe(b) ? " (abonnement)" : ""}` : !R.occupation ? "Vous pouvez repartir" : placeGardee < GRACE ? `Libérez la place : ${R.occupation.toFixed(2).replace(".", ",")} € par minute dans ${Math.ceil(GRACE - placeGardee)} s` : `Place occupée : ${occupationDue.toFixed(2).replace(".", ",")} €`;
}

let vxAvant = 0, vzAvant = 0, accRessentie = 0;
/** Accélération horizontale lissée, telle que la sentent les passagers. */
function mesurerConfort(dt: number) {
  const s = Math.sin(v.cap), c = Math.cos(v.cap);
  const vx = v.u * s + v.v * c, vz = -v.u * c + v.v * s;
  const ax = (vx - vxAvant) / Math.max(dt, 1e-3), az = (vz - vzAvant) / Math.max(dt, 1e-3);
  // À moto, on penche avec le virage : le passager est seulement pressé sur la selle, il n'est pas jeté de côté.
  const lat = ax * c + az * s, a = v === moto ? Math.hypot(ax * s - az * c, Math.hypot(9.81, lat) - 9.81) : Math.hypot(ax, az);
  vxAvant = vx; vzAvant = vz;
  // Au-delà de 30 m/s², c'est un choc ou un replacement : les chocs sont comptés à part.
  accRessentie += ((a < 30 ? a : 0) - accRessentie) * (1 - Math.exp(-5 * dt));
  if (!epreuve && !enService()) livraisons.ressentir(accRessentie, dt);
}

/** Réglages déjà relus pour ce véhicule. */
let bruitDit = "";
let energieSuivie: Vehicule["energie"] = null, regulNomme: unknown = null;
/** Mode carrière sans mission, service ni épreuve : liseré rouge autour du bouton des missions. */
let sansMission = false;
function montrerSansMission() {
  const x = !garageStore.illimite && !epreuve && !sejour && !enService() && !livraisons.actives.length;
  if (x !== sansMission) document.body.classList.toggle("sans-mission", sansMission = x);
}
/** Panneau ouvert au premier plan, s'il y en a un. */
const panneauOuvert = () => ["epreuve-fin", "auto-ecole", "depannage", "assistant", "campagne", "showroom", "garage", "livraisons", "grande-carte", "menu"].map((id) => $(id)).find((e) => !e.hidden) ?? null;
function naviguerManette(dt: number) {
  if (entrees.mobile.manetteEnMain !== entrees.auPad) {
    entrees.mobile.manetteEnMain = entrees.auPad;
    document.body.classList.toggle("au-pad", entrees.auPad);
    entrees.mobile.synchroniserUi(pause, aides.boiteAuto);
  }
  const g = entrees.geste, p = panneauOuvert();
  if (g && !p && session.ouvert) { if (g.retour) session.ouvrir(false); else naviguer(session.el, g); return; }
  if (!g || !p) return;
  if (p.id === "grande-carte") { const c = g.carte; if (c.zoom) cadrerVue(Math.exp(c.zoom * 1.6 * dt)); if (c.x || c.y) deplacerVue(c.x * 0.8 * dt, c.y * 0.8 * dt); }
  if (g.onglet && p.id === "menu" && (page === "jeu" || page === "reglages")) { const l = ongletsVisibles(); changerOnglet(l[(l.indexOf(onglet) + g.onglet + l.length) % l.length]); $("onglets").querySelector<HTMLElement>('[aria-selected="true"]')?.focus(); }
  if (g.retour) { if (p.id !== "menu") agir("menu"); else if (page !== "accueil" && !(page === "jeu" && aRoule)) allerPage(pageAvant()); else if (!sansVehicule()) mettrePause(false); }
  else naviguer(p, g);
}

/** Pédales de la dernière image, régulateur compris : feux stop, son et compteur les suivent. */
let pedales: Commandes = entrees.commandes;
const stationnement = new Stationnement(); let auMenu = false;
function avancer(dt: number) {
  entrees.enMenu = panneauOuvert() !== null; entrees.enSession = session.ouvert;
  moto.retour = entrees.reponse.retour; moto.progressif = entrees.reponse.attente; moto.douceur = entrees.reponse.douceur; voiture.mains = autonome.active ? null : { retour: entrees.reponse.rend, douceur: Math.max(0, entrees.reponse.braque) };
  let cmd = entrees.lire(dt, v === voiture, aides.origine && aides.abs && !v.abs ? v.freinTenable : null, v.vitesse * (v === voiture && voiture.fiche.kart ? 1.8 : 1)); // un kart est vif à 60 km/h comme une auto à 110
  { const l = entrees.appuis(); if (l.length) camera.interrompre(); l.forEach(agir); }
  naviguerManette(dt);
  if (pause || carteOuverte || garageOuvert || livraisonsOuvertes || !$("epreuve-fin").hidden || !$("auto-ecole").hidden || !$("depannage").hidden) {
    auMenu = true;
    if (!multi.enPiste || chargement) { son.racler(0, false); return; }
    // À plusieurs, le monde ne s'arrête pas pour un menu : notre véhicule freine et attend.
    const lent = v.vitesse < 1.5; cmd = { ...COMMANDES_NEUTRES, freinAvant: v === voiture && lent ? 0 : 0.45, freinArriere: v === voiture && lent ? 0 : 0.45, freinMain: lent ? 1 : 0 };
  } else if (auMenu) { auMenu = false; if (v.vitesse < 0.5 && (!epreuve || epreuve.lancee)) stationnement.garer(v); } // sorti d'un menu, d'un atelier : on repart frein serré
  if (carteManque) return; // lieu réel : la simulation attend la suite de la carte
  entrees.mobile.synchroniserUi(pause, aides.boiteAuto);
  if (!epreuve || epreuve.lancee) cmd = stationnement.suivre(v, cmd, dt);
  if (stationnement.vient) dire(sansLevier(v) ? v === moto ? "Point mort, frein serré : accélérez pour repartir" : "Parking (P), frein serré : accélérez pour repartir" : "Point mort, frein serré : passez un rapport pour repartir", 3);
  if (v.canon.arme !== canonDit) { canonDit = v.canon.arme; if (canonDit) { dire("Départ canon prêt : lâchez le frein", 3); finCanon = finMessage; } else if (finMessage === finCanon) finMessage = 1; } // parti ou annulé : le mot s'efface
  // Compte à rebours : on peut faire chauffer le moteur, pas partir.
  if (epreuve && !epreuve.lancee) cmd = v === moto ? { ...cmd, gaz: 0, freinAvant: 1, freinArriere: 1 } : { ...cmd, gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 1 }; // pas le frein : à l'arrêt, il passe la marche arrière

  if (courseKart && !courseKart.lancee) cmd = { ...cmd, gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 1 };
  cmd = bus.commandes(secours.commandes(cmd));
  // Contrôle de police : freiné jusqu'au départ des agents ; accélérer franchement, c'est s'enfuir.
  if (police.patrouille.retient && cmd.gaz < 0.3 && v.vitesse < 1.5) cmd = v === moto ? { ...cmd, gaz: 0, freinAvant: 1, freinArriere: 1 } : { ...cmd, gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 1 };
  // Bref ralenti sur choc violent
  const echelleTemps = performance.now() < ralentiFin && !multi.actif ? 0.35 : 1;
  const dte = dt * echelleTemps;
  suivreBoite();
  temps += dte;
  reste += dte;
  const stick = cmd.direction; cmd = pedales = reguler(cmd, dte); suivreReleve(dte, cmd, stick);

  const t0 = performance.now();
  if (!v.chute) attenteRepart = 0; // remis sur ses roues tout seul après un tonneau
  const avaitChute = attenteRepart > 0;
  let fort = 0;
  const enKart = v.genre === "voiture" && Boolean(voiture.fiche.kart);
  let chocMatiere: MatiereChoc = v === moto ? "moto" : "voiture";
  let chocGlisse = 0;
  let chocVerre = false;
  let frottiVitesse = 0;
  let frottiMetal = true;
  const hSol = solVu;
  // Vitesse d'avant le choc : c'est celle que garde le motard.
  const vxLibre = v.u * Math.sin(v.cap) + v.v * Math.cos(v.cap), vzLibre = -v.u * Math.cos(v.cap) + v.v * Math.sin(v.cap);
  const tombait = v.chute;
  suivreGibier(dte); suivrePolice(dte);
  multi.debut(dernier);
  while (reste >= PAS) {
    v.pas(noyade < 0 ? cmd : NOYE, lireVu); reste -= PAS;
    if (noyade >= 0) baigner(PAS);
    const pasChoc = v.vitesse > 50 ? 1 : v.vitesse > 25 ? 2 : 5;
    if (++choc >= pasChoc) {
      choc = 0;
      dtTrafic += pasChoc * PAS;
      if (dtTrafic >= 0.0099 || reste < pasChoc * PAS) {
        const onChocU = (ua: Usager, ub: Usager, c: { px: number; pz: number; nx: number; nz: number }, vn: number) => {
          const y = hSol(c.px, c.pz) + 0.45;
          const abimer = (u: Usager, nSign: number) => {
            const idx = tousUsagers.indexOf(u);
            blesserUsager(idx, c.px, c.pz, c.nx * nSign, c.nz * nSign, vn * partChoc(u.m, (u === ua ? ub : ua).m), vn, (u === ua ? ub : ua).m);
          };
          abimer(ua, 1);
          abimer(ub, -1);
          if (vn > 3.0) {
            const nb = Math.min(18, Math.ceil(vn * 0.9));
            for (let n = 0; n < nb; n++) effets.souffler(c.px, y, c.pz, [(Math.random() - 0.5) * 8, 1.6 + Math.random() * 4, (Math.random() - 0.5) * 8], ETINCELLE);
          }
          if (vn >= 32) debris.pulveriser(c.px, y, c.pz, (ua.vx + ub.vx) * 0.5, (ua.vz + ub.vz) * 0.5, vn, 0x8d96a3, true);
          else if (vn > 4.5) debris.projeter(c.px, y, c.pz, (ua.vx + ub.vx) * 0.5, (ua.vz + ub.vz) * 0.5, vn, 0x8d96a3, true);
          const dist = Math.hypot(c.px - v.x, c.pz - v.z);
          if (dist < 80) son.choc(vn * Math.max(0, 1 - dist / 80), enKart ? "plastique" : { matiere: "voiture", verre: vn > 13 });
        };
        if (multi.actif && traficActif instanceof TraficCircuit) traficActif.pas(dtTrafic, v, onChocU, multi.voisins()); else if (traficActif instanceof TraficCircuit) traficActif.pas(dtTrafic, v, onChocU, corpsSecours()); else { if (traficActif instanceof TraficReseau) { traficActif.joueurs = multi.actif ? multi.voisins() : []; if (multi.actif) traficActif.temps = multi.finImage / 1000 - reste; } traficActif.pas(dtTrafic, v, onChocU); } suivreSecours(dtTrafic); police.rouler(dtTrafic, v);
        if (pilotesPiste?.usagers.length && pisteEnVue()) pilotesPiste.pas(dtTrafic, v, onChocU, traficActif.usagers);
        dtTrafic = 0;
      }
      const vnDebris = roulerDebris(); if (vnDebris > fort) fort = vnDebris;
      let vnBete = 0;
      const surImpact = (info: InfoImpact, bete?: ChocGibier) => {
        if (vientDePoser()) return;
        if (info.vn > 2) boiteNoire.noter("choc", Math.round(info.vn * 3.6));
        // Kart : la ceinture de pare-chocs encaisse, sans tôle à plier ni pièce à perdre.
        if (auKart()) { if (info.vn > 1.5) camera.secouer(borne(info.vn / 9, 0.08, 0.9)); return; }
        const y = hSol(info.px, info.pz) + 0.45;
        if (info.vn > 3.0) {
          const nb = Math.min(26, Math.ceil(info.vn * 1.1));
          for (let n = 0; n < nb; n++) {
            effets.souffler(info.px, y, info.pz, [(Math.random() - 0.5) * 9, 1.8 + Math.random() * 4.2, (Math.random() - 0.5) * 9], ETINCELLE);
          }
        }
        // Conversion du point et de la normale dans le repère local véhicule (x droite, z arrière)
        const s = Math.sin(v.cap), c = Math.cos(v.cap);
        const dx = info.px - v.x, dz = info.pz - v.z;
        const xLoc = dx * c + dz * s;
        const zLoc = -(dx * s - dz * c);
        const nxLoc = info.nx * c + info.nz * s;
        const nzLoc = -(info.nx * s - info.nz * c);
        const estMoto = v === moto;
        const coulV = v === moto ? moto.fiche.visuel.couleur : voiture.fiche.visuel.couleur;
        // Contre un usager, chacun encaisse selon les masses : un bus ne bouge pas, une citadine recule.
        const vnJ = (estMoto ? chocMoto(info.vn, info.vt ?? 0) : info.vn) * partChoc(v.masse, info.usager?.m), vnU = info.usager ? info.vn * partChoc(info.usager.m, v.masse) : 0;
        const suivi = accidentPayant() && (info.usager || accident) ? coutDegats() : null, avantChoc = degatsActifs().total, res = appliquerImpactDegats(degatsActifs(), xLoc, zLoc, vnJ, estMoto, estMoto ? undefined : { annee: voiture.electronique.annee, pays: paysDe("voiture", voiture.fiche) });
        const avaitFace = degatsVoiture.airbags, dv = subie(bete?.vn ?? info.vn, v.masse, info.usager?.m ?? (bete && GIBIER[bete.esp].masse));
        if (!estMoto) partirAirbags(declencher(equipementAirbags(), degatsVoiture.airbags, dv, nxLoc, nzLoc, info.usager || bete ? "vehicule" : info.forme === "poteau" || /arbre|poteau|lampadaire|tronc|pilier|pile/i.test(info.nom) ? "poteau" : "mur"));
        camera.encaisser(nxLoc * dv, nzLoc * dv, avaitFace !== degatsVoiture.airbags && !estMoto);
        if (suivi !== null) imputerChoc(info.usager, vnJ, Math.max(0, coutDegats() - suivi)); compterAutrui(info.usager, vnU);
        if (sejour && !info.usager && /rail|barrière/.test(info.nom)) accidentPiste.glissiere(info.px, info.pz, info.vn, -info.nz, info.nx);
        if (irreparable(v.genre, vnJ, avantChoc)) perdreVehicule();
        const corps = estMoto ? vnJ : equivalentChoc(dv, nxLoc, nzLoc); // le corps, pas la tôle : la portière protège moins que le capot
        if (corps >= CHOC_GRAVE[v.genre] && !epreuve && !pret && !garageStore.illimite && regles().hopital && regles().remorquage) { joursSoins = Math.max(chocGrave > -Infinity ? joursSoins : 0, joursHopital(corps, v.genre)); gSubi = Math.round(gMoyen(dv)); chocGrave = temps; }
        if (!epreuve && !pret && foisUsure() && temps - dernierOrgane > 0.8 && garageStore.possede(v.genre, v.fiche.id) && !horsService(degatsActifs())) {
          const casse = userParChoc(garageStore.carnet(v.genre, v.fiche.id), v.genre, { vn: vnJ, x: xLoc, z: zLoc, demiLongueur: v.gabarit.demiLongueur }, v.electrique);
          if (vnJ >= SEUIL_ORGANES) dernierOrgane = temps;
          if (casse) dire(`Choc : ${nomElement(casse, v.electrique, sansEmbrayage(v.fiche))} à faire contrôler`, 3);
        }
        epreuve?.choc(info.vn); if (vnJ > SEUIL_TOLE * 0.7) multi.p?.annoncerBosse({ x: xLoc, z: zLoc, nx: nxLoc, nz: nzLoc, force: enfoncementChoc(SEUIL_TOLE + 0.2 + vnJ), vn: vnJ });
        secours.choc(info.vn); bus.choc(info.vn);
        const alertesColis = epreuve || enService() ? [] : livraisons.subirChocCargaison(info.vn);
        if (alertesColis.length > 0) dire(alertesColis[0], 2.0);
        const vxM = v.u * s + v.v * c, vzM = -v.u * c + v.v * s;
        const forceDef = enfoncementChoc(vnJ);
        // Frotter un rail ou un mur en roulant ne casse rien, mais raye et creuse le flanc.
        const glisse = Math.abs(vxM * info.nz - vzM * info.nx);
        if (!estMoto && (res.vitresFissurees.length || res.vitresBrisees.length)) {
          modeleVoiture.appliquerVitres(degatsVoiture.vitres);
          if (res.vitresBrisees.length) debris.projeterVerre(info.px, y, info.pz, vxM, vzM, vnJ);
        }
        if (info.vn >= fort) {
          chocMatiere = matiereObstacle(info.nom, info.forme, estMoto, Boolean(info.usager));
          chocGlisse = borne(glisse / Math.max(4, info.vn + glisse), 0, 1);
          chocVerre = !estMoto && res.vitresBrisees.length > 0;
        }
        if (!estMoto && !forceDef && glisse > 4 && Math.abs(nxLoc) > 0.6 && performance.now() - dernierRaclage > 110) {
          dernierRaclage = performance.now();
          modeleVoiture.deformer(xLoc, zLoc, nxLoc, nzLoc, borne(glisse * 0.004, 0.03, 0.09));
          const flanc = nxLoc > 0 ? "gauche" : "droite"; degatsVoiture[flanc] = Math.min(1, degatsVoiture[flanc] + 0.0015); degatsVoiture.total = Math.min(1, degatsVoiture.total + 0.001);
        }
        if (estMoto) jeterPiecesMoto(xLoc, zLoc, nxLoc, nzLoc, vnJ, vxM, vzM);

        if (info.vn > 2.5) {
          camera.secouer(borne(info.vn / 9, 0.15, 1.8));
          if (info.vn > 4 && !res.pulverise) debris.projeter(info.px, y, info.pz, vxM, vzM, info.vn, coulV, !estMoto, !estMoto);
        }

        const lancerPiece = (nom: string, indice?: number, boost = 1) => {
          modeleVoiture.racine.updateMatrixWorld(true);
          const p = modeleVoiture.pieces().find((q) => q.nom === nom && (indice === undefined || q.indice === indice));
          if (!p) return false;
          const obj = p.creer();
          const estRoue = nom === "roue";
          debris.projeterPiece(
            obj,
            vxM * 0.55 + (Math.random() - 0.5) * 6 * boost,
            2.4 + Math.random() * 2.8 * boost,
            vzM * 0.55 + (Math.random() - 0.5) * 6 * boost,
            estRoue ? voiture.fiche.rayonRoue : nom === "moteur" ? 0.2 : 0.08,
            estRoue ? "roue" : "plat", nom.replace(/[GD]$/, "").replace(/^pareChocs.*/, "bouclier").replace("porte", "coffre"),
          );
          if (estRoue && indice !== undefined) modeleVoiture.detacherRoue(indice);
          else modeleVoiture.retirerPiece(nom);
          return true;
        };

        {
          const f = v.fiche, el = Boolean(f.electrique), q = v, bloc = estMoto ? 0 : (voiture.fiche.cgArriere / voiture.fiche.empattement < 0.45 ? -0.36 : 0.36) * 2 * v.gabarit.demiLongueur;
          // Le radiateur est au bout, devant : un choc arrière ne le touche pas.
          if (res.moteurCasse || res.pulverise || (zLoc < 0 && res.delta > 0)) fuites.ouvrir(() => ({ x: q.x, z: q.z, cap: q.cap, vx: q.u * Math.sin(q.cap), vz: -q.u * Math.cos(q.cap) }), bloc, fluidesPerdus(vnJ, estMoto, el, res.moteurCasse, res.pulverise));
        }
        if (res.pulverise) {
          if (!estMoto) {
            modeleVoiture.pulveriser(xLoc, zLoc, nxLoc, nzLoc, vnJ);
            lancerPiece(zLoc <= 0 ? "capot" : "coffre", undefined, 1.3);
            // Au-delà de 125 km/h le bloc s'arrache de ses supports et part devant.
            if (vnJ > 35) lancerPiece("moteur", undefined, 0.7);
            lancerPiece("pareChocsAv", undefined, 1.1);
            lancerPiece("pareChocsAr", undefined, 1.0);
            lancerPiece("aileron", undefined, 1.2);
            for (const rIdx of res.rouesPerdues) {
              if (!lancerPiece("roue", rIdx, 1.2)) modeleVoiture.detacherRoue(rIdx);
            }
          } else {
            modeleMoto.appliquerDegats(1);
          }
          debris.pulveriser(info.px, y, info.pz, vxM, vzM, info.vn, coulV, !estMoto, !estMoto);
          for (let n = 0; n < 24; n++) {
            effets.souffler(info.px, y + 0.4, info.pz, [(Math.random() - 0.5) * 8, 2.5 + Math.random() * 5, (Math.random() - 0.5) * 8], FUMEE_NOIRE);
          }
          camera.secouer(1.8);
          ralentiFin = performance.now() + 650;
          dire(`Véhicule détruit (${Math.round(info.vn * 3.6)} km/h)`, 3.2);
        } else if (!estMoto && res.delta > 0) {
          modeleVoiture.deformer(xLoc, zLoc, nxLoc, nzLoc, forceDef, info.forme);
          if (res.pareChocsAvArrache) lancerPiece("pareChocsAv");
          if (res.pareChocsArArrache) lancerPiece("pareChocsAr");
          if (res.aileronArrache && !lancerPiece("aileron")) {
            modeleVoiture.casserAileron();
            debris.projeterAileron(v.x, v.y, v.z, vxM, vzM, coulV);
          }
          if (res.rouePerdue >= 0 && !lancerPiece("roue", res.rouePerdue)) {
            modeleVoiture.detacherRoue(res.rouePerdue);
            debris.projeterRoue(info.px, y, info.pz, vxM, vzM);
          }
          if (res.zone === "gauche" || res.zone === "droite") {
            const cote = res.zone === "gauche" ? "G" : "D";
            if (vnJ > 6) lancerPiece("retro" + cote);
            if (vnJ > 23) lancerPiece("porte" + cote, undefined, 0.9);
          }
          if (vnJ > 25) lancerPiece(zLoc <= 0 ? "capot" : "coffre", undefined, 1.1);
          if (res.moteurCasse) dire(epreuve || garageStore.illimite || !regles().remorquage ? "Moteur HS ! Station ou Repartir" : "Moteur HS !", 3.2);
          if (info.vn > 15) ralentiFin = performance.now() + 350;
        } else if (estMoto && res.delta > 0) {
          modeleMoto.appliquerDegats(degatsMoto.total);
          if (res.moteurCasse) dire(epreuve || garageStore.illimite || !regles().remorquage ? "Moteur HS ! Station ou Repartir" : "Moteur HS !", 3.2);
          if (info.vn > 15) ralentiFin = performance.now() + 350;
        }

        if (info.usager && police.patrouille.enFuite && !dePolice(info.usager) && vnU > GROS_CHOC) police.patrouille.danger = true;
        if (info.usager && info.usager === flic) police.percuter(info, vnU);
        else if (info.usager && police.percuterBarrage(info.usager, info, vnU)) { /* sa tôle est tenue par viePolice.ts */ }
        else if (info.usager && vnU > SEUIL_TOLE) {
          const idxU = tousUsagers.indexOf(info.usager), mU = usagers[idxU];
          blesserUsager(idxU, info.px, info.pz, -info.nx, -info.nz, vnU, info.vn, v.masse);
          if (mU) {
            if (vnU >= 40) debris.pulveriser(info.usager.x, y, info.usager.z, info.usager.vx, info.usager.vz, info.vn, mU.couleur, true);
          }
        }
        // Une biche, haute sur pattes, bascule sur le capot jusqu'au pare-brise.
        if (bete?.esp === "biche" && !estMoto && bete.vn > 16 && heurterPareBrise(degatsVoiture, xLoc, info.vn, voiture.electronique.annee, paysDe("voiture", voiture.fiche))) {
          modeleVoiture.appliquerVitres(degatsVoiture.vitres); son.verre(0.6);
        }
      };
      const choqueBete = campagne.gibier?.heurter(v);
      if (choqueBete) { vnBete = choqueBete.degats; surImpact({ px: choqueBete.px, pz: choqueBete.pz, nx: choqueBete.nx, nz: choqueBete.nz, vn: choqueBete.degats, nom: choqueBete.esp === "biche" ? "une biche" : "un sanglier" }, choqueBete); }
      poserEpaves(tousUsagers, solVu, v.x, v.z);
      const flic = police.mobile; let flicTouche = false;
      const camions = corpsSecours(), barrages = [...police.barrages.autos.map((a) => a.corps), ...camions], autres = multi.corps(reste); let choque: InfoImpact | null = null;
      let vn = chocs(v, { usagers: autres.length ? [...tousUsagers, ...autres] : flic || barrages.length ? [...tousUsagers, ...barrages, ...(flic ? [flic] : [])] : tousUsagers, liberer: (o) => { if (o !== flic && !autres.includes(o) && !camions.includes(o) && !police.liberer(o)) libererUsager(o); }, toucher: (o, vn, c) => Boolean(pilotesPiste?.toucher(o, vn)) || (traficActif instanceof TraficReseau && traficActif.toucher(o, vn, c)), temoigner: (o) => { if (autres.includes(o)) return; if (o === flic) flicTouche = true; temoignerChoc(o); } }, (x, z) => police.autour(carteActive.autour(x, z), x, z), multi.actif ? (i) => { if (i.usager) choque = i; surImpact(i); } : surImpact, faucherMobilier, (o, c, vn) => blesserUsager(tousUsagers.indexOf(o), c.px, c.pz, c.nx, c.nz, vn), (vt, nom, forme, c, u) => {
        noterRayure(vt, nom, forme, c, u);
        if (vt > frottiVitesse) {
          frottiVitesse = vt;
          const mat = matiereObstacle(nom, forme, v === moto);
          frottiMetal = mat !== "vegetation" && mat !== "sol";
        }
      });
      if (flicTouche) police.rendreCorps(vn);
      if (multi.actif) {
        multi.releve(reste, choque);
        // Choc vu par un autre et que nous n'avions pas senti : le même effet, sur nous seulement.
        for (const { j, c, vieux } of multi.chocsRecus()) { if (multi.estProtege || !j.distant) continue; if (!vieux) encaisser(v, c, j.distant.corps); surImpact({ px: c.px, pz: c.pz, nx: c.nx, nz: c.nz, vn: c.vn, nom: j.p?.nom ?? "un joueur", usager: j.distant.corps as unknown as Usager }); vn = Math.max(vn, c.vn); }
      }
      vn = Math.max(vn, vnBete);
      if (vn > fort) fort = vn;
      surveillerSaut();
    }
  }
  msPhys += (performance.now() - t0 - msPhys) * 0.05;
  // Un choc coupe toutes les aides à la conduite : au conducteur de les remettre.
  if (fort > 1) { const actives = regul.actif || regul.enUrgence || (v === voiture && maintien.type && maintien.voulu && !maintien.choc); regul.arreter(); if (autonome.active) { autonome.couper("choc"); regulAvant = false; annoncerAutonome(); } if (v === voiture) maintien.heurter(); if (actives) dire("Choc : aides à la conduite coupées", 3, "choc", "orange"); }
  if (fort > 0) frolements.choc();
  // Bordure franchie : coup sourd dans les pneus, sous celui de la caisse qui retombe ou d'un vrai choc.
  if (v.chocBord > 0.8) { camera.secouer(borne(v.chocBord / 8, 0.08, 0.9)); if (fort <= 0.8 && v.chocSol <= 0.8) { son.bordure(v.chocBord); entrees.vibrer(borne(v.chocBord / 14, 0.15, 0.8), 0.6, temps); } }
  if (v.chocSol > 0.8) { const coup = Math.min(7, v.chocSol * 0.55); if (coup > fort) fort = coup; camera.secouer(borne(v.chocSol / 6, 0.1, 1.2)); }
  const fortSol = v.chocSol > 0.8 ? Math.min(7, v.chocSol * 0.55) : 0;
  v.chocSol = v.chocBord = 0;
  if (fort > 0.8) {
    son.choc(fort, enKart ? (fort < 2.4 && v.vitesse > 4 && fort !== fortSol ? "eraflure" : "plastique") : fort === fortSol ? { matiere: "sol" } : { matiere: chocMatiere, glisse: chocGlisse, verre: chocVerre });
    entrees.vibrer(borne(fort / 12, 0.2, 1), 1, temps);
  }
  const racleTonneau = v === voiture && voiture.chute && voiture.raclages.length > 0;
  const racleMoto = v === moto && moto.chute && moto.vitesse > 1.2;
  if (rayureEnCours && temps - rayureQuand > 0.2) rayer();
  const vitRacle = frottiVitesse > 1.2 ? frottiVitesse : racleTonneau || racleMoto ? v.vitesse : 0;
  son.racler(vitRacle, vitRacle > 1.2, frottiVitesse > 1.2 && !enKart ? frottiMetal : false);

  // Tonneau : le toit, les montants et les flancs encaissent chaque arête qui cogne.
  if (v === voiture && voiture.raclages.length) {
    const s = Math.sin(v.cap), c = Math.cos(v.cap), vx = v.u * s + v.v * c, vz = -v.u * c + v.v * s, sol = solVu(v.x, v.z), bris = degatsVoiture.toit < 0.3;
    let vitresTonneau = false;
    for (const r of voiture.raclages) {
      const vb = raclerDegats(degatsVoiture, r.cote, r.toit, r.v, voiture.electronique.annee, paysDe("voiture", voiture.fiche));
      if (vb.length) {
        vitresTonneau = true;
        debris.projeterVerre(v.x + c * r.cote * 0.7, sol + 0.45, v.z + s * r.cote * 0.7, vx * 0.7, vz * 0.7, r.v);
      }
      modeleVoiture.racler(r.cote, r.toit, r.v, v.gabarit.demiLargeur * 2); degatsVoiture.rayures = modeleVoiture.rayures.texte;
      if (r.v > 2.5) debris.projeter(v.x + c * r.cote * 0.7, sol + 0.15, v.z + s * r.cote * 0.7, vx * 0.7, vz * 0.7, Math.min(12, r.v * (r.toit && bris ? 1.8 : 1)), voiture.fiche.visuel.couleur, true, true);
    }
    if (vitresTonneau || voiture.raclages.some((r) => r.toit && r.v > 2.5)) {
      modeleVoiture.appliquerVitres(degatsVoiture.vitres);
      if (vitresTonneau) son.verre(0.65);
    }
    if (voiture.raclages.some((r) => r.v > 2)) partirAirbags(declencherTonneau(equipementAirbags(), degatsVoiture.airbags));
    voiture.raclages.length = 0;
  }
  // Chute moto ou tonneau voiture
  if (v.chute) {
    if (!avaitChute) { dire(`${v.genre === "moto" ? "Chute" : "Tonneau"} : ${v.raisonChute}`, 2.6); }
    // Une chute seule secoue aussi le colis et le passager.
    if (!tombait && fort < 1) (epreuve ? (x: number) => epreuve!.choc(x) : (x: number) => livraisons.subirChocCargaison(x))(Math.max(8, v.vitesse * 0.5));
    if (v === moto && !tombait) {
      // Couchée sans rien heurter : le côté qui racle casse son rétroviseur et ses clignotants.
      if (fort < 1 && v.vitesse > 3) { const c = Math.sign(moto.roulis) || 1, si = Math.sin(v.cap), co = Math.cos(v.cap); jeterPiecesMoto(c * 0.35, -0.2, -c, 0, 3.2 + v.vitesse * 0.12, v.u * si + v.v * co, -v.u * co + v.v * si); }
      const vx = v.u * Math.sin(v.cap) + v.v * Math.cos(v.cap), vz = -v.u * Math.cos(v.cap) + v.v * Math.sin(v.cap);
      pantin.lancer({
        x: v.x, y: solVu(v.x, v.z) + Math.max(0, v.y - v.fiche.cgHauteur - solVu(v.x, v.z)), z: v.z,
        cap: v.cap, roulis: v.roulis, tangage: v.tangage, vx: vxLibre, vy: 0, vz: vzLibre, choc: Math.hypot(vx - vxLibre, vz - vzLibre),
      });
      modelePantin.teinter(moto.fiche.visuel.piloteCouleur ?? 0x2d4f7f);
      // Le client tombe aussi, un peu en arrière.
      if (modeleMoto.vesteClient !== null) {
        const q = motards[motardSuivant++ % motards.length], si = Math.sin(v.cap), co = Math.cos(v.cap);
        q.corps.lancer({ x: v.x - si * 0.5, y: solVu(v.x, v.z), z: v.z + co * 0.5, cap: v.cap, roulis: v.roulis, tangage: 0, vx: vxLibre * 0.9, vy: 0.4, vz: vzLibre * 0.9, choc: Math.hypot(vx - vxLibre, vz - vzLibre) }); q.modele.teinter(modeleMoto.vesteClient);
      }
      modeleMoto.montrerPilote(false);
    }
    if (pantin.actif) {
      pantin.avancer(dte, {
        sol: solVu, eau: enMer,
        autour: carteActive.autour,
        boites: tousUsagers.map((o) => ({ x: o.x, z: o.z, cap: o.cap, dl: o.dl, dL: o.dL, h: o.nom ? 0.9 : TYPES[o.type].h, vx: o.vx, vz: o.vz })),
      });
      camera.cible = pantin.centre();
    }
    attenteRepart += dt;
    // Rien ne relève le véhicule à la place du joueur : on rappelle seulement comment repartir.
    if (attenteRepart > 2.6 && performance.now() > finMessage) dire(depanneuse() ? entrees.manette ? "Dépanneuse : bouton X" : "Dépanneuse : bouton du haut ou touche Retour arrière" : entrees.manette ? "Repartir : bouton X" : "Repartir : bouton ↺ ou touche Retour arrière", 1);
  }

  majBoutonRepartir();
  // Sortie dans la mer
  if (noyade >= 0) {
    noyade += dt;
    if (noyade > 2.6) { noyade = -1; if (secours.encours && pret) secours.echouer("véhicule noyé"); else { if (secours.encours) secours.echouer("véhicule noyé"); repecher(); } }
    else if (Math.random() < dt * 14) effets.souffler(v.x + (Math.random() - 0.5) * 1.6, 0.05, v.z + (Math.random() - 0.5) * 2.6, [0, 0.25, 0], EAU); // l'air qui s'échappe
  } else if (v.y < 0.2 && enMer(v.x, v.z)) { noyade = 0; eclabousser(v.x, v.z, Math.max(-v.vy, v.vitesse * 0.35), v === moto ? 0.8 : 1.8); }

  // Véhicule cassé et immobilisé : choix du dépanneur (mode carrière) ; dans le bac à sable, « repartir » relance sur place.
  if (chocGrave > -Infinity) { if (temps - chocGrave > 6) chocGrave = -Infinity; else if (pantin.actif || v.vitesse < 1 || horsService(degatsActifs())) { blesse = true; chocGrave = -Infinity; } }
  if (garageStore.perte && procesVerbal) { if ((attentePv += dt) > 2.5) ouvrirEpave(); }
  else if (garageStore.perte) epave.attendre(dt);
  else if (v.vitesse < 1 && (immobilise() || blesse) && (!pantin.actif || attenteRepart > 3)) {
    const avant = attenteDepannage; attenteDepannage += dt;
    if (avant < DELAI_DEPANNAGE && attenteDepannage >= DELAI_DEPANNAGE && police.patrouille.enApproche(v)) attenteDepannage = avant;
    else if (avant < DELAI_DEPANNAGE && attenteDepannage >= DELAI_DEPANNAGE && !proposerCircuit() && !police.patrouille.interpeller(v)) proposerDepannage(); // les agents d'abord, s'ils poursuivaient
  } else attenteDepannage = 0;

  // Carburant et batterie aux stations : le plein seulement, les réparations se font au garage
  if (v.panneSeche && !messagePanne && !epreuve) {
    messagePanne = true;
    dire(depanneuse() ? v.electrique ? "Batterie vide ! Appelez la dépanneuse" : "Panne sèche ! Appelez la dépanneuse" : v.electrique ? "Batterie vide ! Rejoignez une borne ou appuyez sur Repartir" : "Panne sèche ! Rejoignez une station ou appuyez sur Repartir", 3.5);
  }
  const station = ravitailler(v, epreuve || traque() ? [] : carteActive.stations, dt, choisitPompe() ? choixPompe : undefined), borneIci = station.enCours || epreuve || traque() ? null : charger(v, carteActive.bornes ?? [], dt, prixBorne), rav = borneIci?.enZone ? borneIci : station;
  suivrePompe(station); suivreRefus();
  if (rav.enCours) {
    if (rav === station && choixPompe) noterVerse(rav.litresAjoutes, choixPompe);
    if (!enRavitaillement) {
      enRavitaillement = true; litresPlein = 0; kWhPlein = 0; coutPlein = 0;
    }
    litresPlein += rav.litresAjoutes; kWhPlein += rav.kWhAjoutes;
    coutPlein += rav.coutAjoute; if (borneIci?.enCours && borneIci.borne) noterGain(borneIci.borne, rav.coutAjoute);
    messagePanne = false;
    son.pompe(rav === station && !v.electrique);
    if (rav.pleinFait) {
      payerPlein();
      const recharge = v.electrique || kWhPlein > 0.05, label = recharge && !v.electrique && litresPlein > 0.1 ? "Plein et recharge terminés" : recharge ? "Recharge terminée" : "Plein terminé";
      dire(`${label} (${quantitePlein()} — ${coutPlein.toFixed(2).replace(".", ",")} €)`, 3);
      enRavitaillement = false;
      son.pompe(false);
    }
  } else {
    if (enRavitaillement) {
      payerPlein();
      if (litresPlein + kWhPlein > 0.2) dire(`+${quantitePlein()} (${coutPlein.toFixed(2).replace(".", ",")} €)`, 2.2);
      enRavitaillement = false;
    }
    son.pompe(false);
  }

  suivreCharge(borneIci?.enZone ? borneIci : null, station, dt);
  auGonfleur = station.enZone && v.vitesse < 0.8 && pneusMous(); const pompe = aLaPompe();
  suivreConcession(dt); suivreArrivee(dt, cmd.gaz); suivreCarriere(dt);
  montrerSansMission();
  // Détection de la baie de garage pour bouton tactile
  const gpProche = garageProche(v.x, v.z, ateliersPour(carteActive.garages, v.genre));
  const doigt = entrees.mobile.actif, retourVu = auPaddock(), invite = retourVu && !pompe ? (doigt ? "Paddock" : "Paddock (G)") : pompe ? (doigt ? "Choisir le carburant" : "Choisir le carburant (G)") : auGonfleur ? (doigt ? "Regonfler les pneus" : "Regonfler les pneus (G)") : concessionVisitee ? (doigt ? "Voir les modèles" : "Voir les modèles (G)") : carteActive.circuit ? (doigt ? "Entrer aux stands" : "Entrer aux stands (G)") : doigt ? "Entrer au garage" : "Entrer au garage (G)"; if ($("btn-garage").dataset.texte !== invite) $("btn-garage").textContent = $("btn-garage").dataset.texte = invite;
  $("btn-garage").hidden = !((retourVu || pompe || auGonfleur || concessionVisitee || (!sejour && gpProche && gpProche.dist <= RAYON_GARAGE)) && !traque() && !pause && !carteOuverte && !garageOuvert && !livraisonsOuvertes);

  // Mise à jour des missions de livraison (prise auto & livraison auto à basse vitesse)
  v.masseCargaison = (epreuve ? epreuve.s.charge ?? 0 : enService() ? 0 : livraisons.masseTotaleEnCours()) + secours.masse(v) + bus.masse(); v.masseAssise = epreuve || enService() ? 0 : livraisons.masseAssise();
  mesurerConfort(dte);
  suivreRoute(dte); suivreMeteo(dte); secours.avancer(dte, v, accRessentie); secours.detruit(dte, horsService(degatsActifs())); suivreRenfort(); bus.avancer(dte, v, accRessentie);
  livraisons.majorationTaxi = v === voiture && voiture.fiche.visuel.taxi ? 1.25 : 1;
  for (const m of livraisons.actives) if (m.eco && m.statut === "a_recuperer" && Math.hypot(v.x - m.depart.x, v.z - m.depart.z) < 40 && v.vitesse < 4 && (!m.eco.pour || m.eco.pour !== v.fiche.id)) { viserEco(m); m.eco.pour = v.fiche.id; }
  const evsLiv = epreuve || enService() || traque() ? [] : livraisons.mettreAJour(v.x, v.z, v.vitesse, dte);
  if (evsLiv.length) sauverMissions();
  for (const ev of evsLiv) {
    if (ev.type === "prise") {
      dire(`${estTaxi(ev.mission) ? profilDe(ev.mission.profil).accueil : `Colis chargé (${ev.mission.poidsKg} kg)`} → ${ev.mission.arrivee.nom}`, 2.8);
      v.masseCargaison = livraisons.masseTotaleEnCours();
    } else {
      const recu = gagner(ev.gain); compterMission();
      const taxi = estTaxi(ev.mission);
      const details = [
        ev.bonusRapide > 0 ? `rapide +${selonNiveau(ev.bonusRapide)} €` : "",
        ev.bonusEco > 0 ? `éco-conduite +${selonNiveau(ev.bonusEco)} €` : "",
        ev.bonusIntact > 0 ? `${taxi ? "pourboire" : "intact"} +${selonNiveau(ev.bonusIntact)} €` : "",
        ev.penaliteCasse > 0 ? `${taxi ? "inconfort" : "casse"} −${selonNiveau(ev.penaliteCasse)} €` : "",
      ].filter(Boolean).join(", ");
      const c = ev.mission.eco && !ev.bonusEco ? consoEco(ev.mission.eco) : null;
      const bonusTxt = c !== null && c > ev.mission.eco!.cible ? ` (éco manqué : ${virgule(c)} pour ${virgule(ev.mission.eco!.cible)} L/100${details ? `, ${details}` : ""})` : details ? ` (${details})` : "";
      dire(`${taxi ? "Course terminée" : "Livré"}${plus(recu)}${recu ? bonusTxt : ""}`, 3.4);
      v.masseCargaison = livraisons.masseTotaleEnCours();
    }
  }

  suivreReseau();
  montrerJaugeWheeling();
  // Conduire ne rapporte rien en soi : l'argent vient des missions et des épreuves. Les frôlements ne comptent que dans leur épreuve.
  if (epreuve && !auKart() && frolements.suivre(v, tousUsagers, temps)) epreuve.frole();
  if (epreuve) suivreEpreuve(dte);
  suivreCourseKart(dt);
  chronometrer(dt); suivreTouriste(dte); suivreDrapeau();
  noterTrace();
  if ((timerMemo += dt) >= 3) { timerMemo = 0; noterDegats(); releverMobilier(); sauverPositionCourante(); }
  effetsRoues(dte);
  const petards = petaradesDe(v.fiche.id, !aides.boiteAuto || aides.modeBoite === "sport");
  if (v !== vehiculePetarades) { vehiculePetarades = v; petarades.refroidir(); rapportPetarades = v.rapport; }
  const monte = v.rapport > rapportPetarades && rapportPetarades > 0, shifter = aShifter(v.fiche), cracheur = (v === moto ? modeleMoto : modeleVoiture).flammes;
  if (monte && shifter && !v.panneSeche && !v.chute) {
    // Régime d'avant le passage : la mesure de l'instant a déjà chuté.
    const coup = claquementShifter(entrees.commandes.gaz, regimePetarades, Math.random());
    // Le son du passage vient de `son.ts` ; ici, seulement la rare flamme et sa détonation.
    if (petards && flammeShifter(coup, petarades.chaleur, Math.random())) { son.petarade(0.7 * coup, 0.3 + 0.45 * coup); cracheur?.cracher(petards.force * (0.5 + 0.4 * coup)); }
  }
  regimePetarades = v.tours / v.fiche.rupteur;
  if (petards) {
    const feu = petarades.suivre(dte, v.rapport < 0 ? 0 : entrees.commandes.gaz, v.tours / v.fiche.rupteur, !v.panneSeche && !v.chute && !degatsActifs().moteurCasse, petards, monte && !shifter);
    if (feu > 0) { son.petarade(feu); if (petarades.visible) cracheur?.cracher(feu); }
  }
  rapportPetarades = v.rapport;
  suivreEquipement();
  entrees.sentir(retourManette(v, pedales.gaz, Math.max(pedales.freinAvant, pedales.freinArriere, pedales.freinMain), v.contacts().some((k) => k.sol.roulement > 0.05)), temps);
}

function image(t: number) {
  const ecoule = (t - dernier) / 1000;
  carteManque = exploration ? exploration.suivre(pause ? 0 : Math.min(Math.max(ecoule, 0), 0.05), ecoule) : false;
  suitesGlissement.shift()?.(); suivreEnceinte();
  if (invitation && mondePose && !chargement) { const c = invitation; invitation = null; ouvrirMulti(c); }
  if (!degatsRepris && mondePose && !chargement) { degatsRepris = true; for (const w of [moto, voiture]) retrouverDegats(w); }
  const brut = (t - dernier) / 1000; dernier = t; copie?.avancer(Math.min(brut, 5)); majBureau?.avancer(Math.min(brut, 5)); ips += (1 / Math.max(brut, 1e-3) - ips) * 0.05;
  const dt = Math.min(Math.max(brut, 0), multi.actif ? 0.2 : 0.05); // à plusieurs, une image lente ne doit pas retarder notre voiture sur l'heure commune
  if (!carteManque) suivrePose();
  pedales = entrees.commandes; avancer(dt); const cmd = pedales;
  const modele = v === moto ? modeleMoto : modeleVoiture;
  const freine = Math.max(cmd.freinAvant, cmd.freinArriere) > 0.05;
  modeleMoto.racine.visible = v === moto && !epave.absent;
  modeleVoiture.flammes?.avancer(dt, monde.nuit); modeleMoto.flammes?.avancer(dt, monde.nuit);
  modelePantin.suivre(pantin);
  modeleVoiture.racine.visible = v === voiture && !epave.absent;
  // Les feux touchés par un choc vacillent, puis plus rien jusqu'à la réparation ; les autres restent allumés.
  const casses = degatsActifs().feuxCasses, neufs = casses & ~circuitJoueur.casses;
  if (circuitJoueur.casses & ~casses) circuitJoueur.retablir();
  if (casses !== circuitJoueur.casses) circuitJoueur.casser(casses);
  if (neufs && monde.nuit > 0.15) dire(`${FEUX_NOMS.filter(([m]) => (neufs & m) === m).map(([, nom]) => v === moto ? nom.replace("Phares", "Phare").replace("Feux", "Feu") : nom)[0]} hors service`, 2.6);
  const vivants = modeleMoto.feuxVivants = modeleVoiture.feuxVivants = circuitJoueur.vivants();
  const course = livraisons.actives.find((m) => m.statut === "en_cours" && estTaxi(m));
  if (v === moto) { modeleMoto.transporter(epreuve || enService() ? undefined : course, moto); modeleMoto.suivre(moto, freine, camera.interieure); }
  else {
    if (avisAirbags && temps > avisAirbags) { avisAirbags = 0; if (degatsVoiture.airbags) dire(mode === "bac" ? "Airbags déclenchés" : "Airbags déclenchés : à remplacer au garage", 3); }
    modeleVoiture.temps = temps; modeleVoiture.suivre(voiture, freine && voiture.rapport >= 0, camera.interieure);
    modeleVoiture.clignoter(v === voiture && temps % 0.7 < 0.38 ? (regul.detresse || autonome.detresse || (Math.abs(voiture.vitesse) < 2 && (degatsVoiture.airbags > 0 || degatsVoiture.total >= 0.35 || horsService(degatsVoiture))) ? 2 : autonome.active ? autonome.clignotant : 0) : 0);
    eclaircirVitres(camera.interieure);
    modeleVoiture.taxiOccupe(Boolean(course)); modeleVoiture.transporter(course);
  }
  ombreMoto.mesh.visible = v === moto && !epave.absent;
  ombreVoiture.mesh.visible = v === voiture && !epave.absent;
  const solYOmbre = solVu(v.x, v.z);
  const degagOmbre = Math.max(0, (v.y - v.fiche.cgHauteur) - solYOmbre);
  if (v === moto) ombreMoto.suivre(v.x, v.z, v.cap, solYOmbre, degagOmbre, v.penteLong, v.devers, v.roulis, mouille);
  else ombreVoiture.suivre(v.x, v.z, v.cap, solYOmbre, degagOmbre, v.penteLong, v.devers, 0, mouille);
  modele.racine.updateMatrixWorld(true);
  camera.stick = pause ? 0 : entrees.regard + secours.regard(dt, v); camera.hausse = secours.hausse;
  police.image(temps, monde.nuit); suivreEcole(dt);
  secours.image(temps, v, modeleVoiture, monde.nuit); entrees.mobile.afficherSecours(secours.bouton(v), secours.sirene, secours.gyro, secours.peutBloquer(v), secours.bloque);
  entrees.mobile.afficherBoite(v.energie?.options.modes ? MODES_ENERGIE[v.energie.mode].court : aides.boiteAuto ? MODES_BOITE[aides.modeBoite].lettre : "M");
  if (v.energie !== energieSuivie) {
    energieSuivie = v.energie; rappelerEnergie(stockage, v);
    panneauEnergie.nommerTouches({ boost: nomTouche(entrees.touches.boost[0]), source: nomTouche(entrees.touches.pedale[0]), mode: nomTouche(entrees.touches.boite[0]), retenue: nomTouche(entrees.touches.retenue[0]) });
  }
  if (v.energie?.avis) { dire(v.energie.avis, 2.4); v.energie.avis = ""; }
  panneauEnergie.suivre(v);
  session.suivre(pause || !(circuitIci() || (multi.phase === "partie" && (enExploration || surIle()))) || Boolean(panneauOuvert())); suivreIle(); if (montrerSession && multi.phase === "partie" && !chargement && !pause) { montrerSession = false; session.ouvrir(true); }
  panneauAides.suivre(v, aides, pause || Boolean(panneauOuvert()) || camera.libre);
  if (regulDe !== regulNomme) { regulNomme = regulDe; const t = (a: Action) => nomTouche(entrees.touches[a][0]); panneauRegul.nommerTouches({ regul: t("regul"), moins: t("regulMoins"), plus: t("regulPlus"), reprise: t("regulReprise"), voie: t("voie"), ecart: t("regulEcart"), autonome: t("autonome"), allure: t("regulEcart") }); }
  suivreLimite(); panneauRegul.suivre(regul, v === moto, v === moto ? "absent" : maintien.etat, maintien.mains, !autonomeEquipee() ? "absent" : !autonome.active ? "eteint" : autonome.etat === "rappel" || autonome.etat === "alerte" || autonome.etat === "arret" ? "alerte" : "actif", ALLURES[autonome.allure]);
  camera.devers = entrees.mobile.horizonFixe ? entrees.mobile.penche : 0;
  camera.suivre(v, modele.repereCaisse, dt, solVu, carteActive.tunnelEn); monde.abri = Boolean(carteActive.tunnelEn?.(v.x, v.z, v.y + 0.5));
  reglerChamp(); vueSecours.montrer(scenes, v.x, v.z, temps, monde.nuit, (x, z, r) => champVehicules.voit(x, z, r)); montrerCirculation();
  multi.image(dt, reste, cmd, (monde.nuit > 0.15 ? DRAPEAUX.phares : 0) | (v.rapport < 0 ? DRAPEAUX.recul : 0) | (pleinPhare && (vivants & 3) ? DRAPEAUX.appel : 0), chargement, camera.cam.position);
  animerPassants(pause || carteOuverte || garageOuvert || livraisonsOuvertes || !$("depannage").hidden ? 0 : dt);
  pos.set(v.x, v.y, v.z);
  vit.set(Math.sin(v.cap) * v.u, 0, -Math.cos(v.cap) * v.u);
  if (multi.p?.salle && multi.phase === "partie") { verrouGomme.suivre(aides, multi.p.salle.gomme); heure = multi.heure(multi.p.salle); if (temps > prochainCiel || temps < prochainCiel - 1) { prochainCiel = temps + 0.25; monde.permettreNuit(true); monde.reglerHeure(heure); } }
  else if (modeHeure === "cycle" && !pause) {
    const avant = heure; heure = avancerHeure(heure, dt, dureeCycle); if (heure < avant) changerJour(1);
    if (temps > prochainCiel || temps < prochainCiel - 1) { prochainCiel = temps + 0.25; monde.reglerHeure(heure); suivreAffluence(); }
  }
  // Heure figée : les jours se comptent quand même, au rythme du cycle.
  if (modeHeure !== "cycle" && !pause && (jourFige += dt) >= dureeCycle * 60) { jourFige = 0; changerJour(1); }
  allumerFeux(monde.nuit);
  campagne.phares = (vivants & 3) !== 0;
  if (traficActif instanceof TraficReseau) monde.mettreFeux(traficActif.temps);
  monde.pleinPhare = pleinPhare; entrees.mobile.afficherPhares(true, pleinPhare);
  if (traficActif instanceof TraficReseau || traficActif instanceof TraficCircuit) traficActif.appel = pleinPhare && (vivants & 3) !== 0;
  if (modeHeure !== "jour") monde.eclairer(v.x, v.y, v.z, v.cap, v.gabarit.demiLongueur + 0.1, carteActive.lampadaires ?? [], temps, vivants & 3);
  if (modeHeure !== "jour") {
    const l = tousUsagers;
    monde.eclairerParAutres(monde.nuit > 0.02 ? eclaireurs(l, v.x, v.z, 2, (o) => Boolean((usagers[l.indexOf(o)]?.feuxVivants ?? 0) & 3)).map((e) => ({ ...e, y: solVu(e.o.x, e.o.z) })) : []);
  }
  monde.suivre(pos, camera.cam.position, vit, temps); monde.elaguer(champ);
  const missionsVues = epreuve ? balisesEpreuve : enService() ? enMission() : livraisons.actives;
  balises.suivre(missionsVues, solVu, temps, mouille);
  if (photoGarage) {
    photoGarage = false;
    const g = v.gabarit; photographier(rendu.gl, modele.racine, { x: v.x, z: v.z, ySol: v.y - v.fiche.cgHauteur, cap: v.cap, demiLongueur: g.demiLongueur, demiLargeur: g.demiLargeur, hauteur: v === voiture ? voiture.fiche.visuel.hauteur : 1.4 }, $("garage-vue") as HTMLCanvasElement, modele.occupants, 0xe4ebf3);
  }
  if (!pause && !rendu.resolution && finesse.pas(brut)) { rendu.part = finesse.facteur; rendu.ajuster(); }
  if (!pause && styleAuto && !allege && !document.hidden && v.vitesse > 2) { const q = qualiteAuto.pas(brut, style, finesse.facteur); if (q) { changerStyle(q, true); dire(`Image réglée sur ${STYLES[q]} pour cet appareil`, 3); } }
  rendu.dessiner(monde.scene, camera.cam, mouille, vueArriere(), placeRetro && (() => { const r = $("hud").getBoundingClientRect(), z = placeRetro!; retroviseurs.afficher(rendu.gl, { ...z, x: z.x + r.left, y: z.y + r.top }); }));
  releverSurimpression(performance.now());
  hud.dessiner(
    v, cmd.gaz, Math.max(cmd.freinAvant, cmd.freinArriere),
    carteActive.estPiste ? texteTour() : carteActive.nom,
    camera.interieure,
    {
      carte: carteActive, regulateur: regul, trajet: { moyenne: trajet.moyenne, autonomie: trajet.autonomie(v), batterie: trajet.surBatterie(v) }, kilometrage: epreuve || pret ? null : garageStore.carnet(v.genre, v.fiche.id).km, limite: epreuve || carteActive.estPiste ? null : limiteVue,
      itineraire,
      repere: epreuve ? null : repere,
      usagers: tousUsagers, joueurs: multi.actif ? pointsMulti() : undefined, dangers: zonesCarte(),
      tactileActif: entrees.mobile.actif,
      orientationMobile: entrees.mobile.orientationEffective, bande: entrees.mobile.bandeLibre(temps),
      acceleroActif: entrees.mobile.utiliseAccelero, carteTournante,
      inclinaison: entrees.mobile.directionCourante,
      enRavitaillement,
      credits: garageStore.illimite ? Infinity : garageStore.credits, compteur: texteCompteur(), ...texteEco(),
      degats: degatsActifs(),
      livraisons: missionsVues,
      chrono: circuitIci() ? tableauTour() : undefined,
      capacite: epreuve || circuitIci() ? undefined : capaciteActuelle(),
      slotsUtilises: livraisons.emplacementsUtilises(),
      poidsActuel: livraisons.poidsReserveTotal(),
    },
  );
  let voisin = 0, klaxon = 0;
  const autour: Voisin[] = [], proche = (q: { x: number; z: number }) => Math.hypot(q.x - v.x, q.z - v.z) < PORTEE_FORTE;
  for (const j of multi.p?.joueurs.values() ?? []) { const c = j.distant?.corps; if (c && j.p && j.distant!.etat && proche(c)) { const e = j.distant!.etat, f = multiFiche(j); if (f) autour.push({ cle: j, mecanique: mecaniqueVoisine(j.p.genre, f.id), x: c.x, z: c.z, vx: c.vx, vz: c.vz, regime: e.regime, gaz: e.gaz }); } }
  for (const o of tousUsagers) {
    const d = Math.hypot(o.x - v.x, o.z - v.z), p = Math.max(0, 1 - d / 45);
    if (TYPES[o.type]?.velo) voisin = Math.max(voisin, p * p * 0.08);
    if (o.klaxon > 0) klaxon = Math.max(klaxon, p);
    if (proche(o) && !o.immobile && !o.epave) { const g = TYPES[o.type]; if (o.nom || !g?.velo) autour.push({ cle: o, mecanique: o.nom ? mecaniqueVoisine("voiture", KARTS[0].id) : mecaniqueVoisine(g?.deux ? "moto" : "voiture", g?.fiche ?? MOTEUR_SANS_FICHE[g?.modele ?? ""] ?? "emissaire"), x: o.x, z: o.z, vx: o.libre ? o.vx : Math.sin(o.cap) * o.vit, vz: o.libre ? o.vz : -Math.cos(o.cap) * o.vit }); }
  }
  // On écoute depuis le véhicule, tourné comme le regard. Un téléphone n'en suit que deux : son haut-parleur n'en dirait pas plus.
  const droite = camera.cam.matrixWorld.elements; son.entourer(autour, { x: v.x, z: v.z, vx: Math.sin(v.cap) * v.vitesse, vz: -Math.cos(v.cap) * v.vitesse, dx: droite[0], dz: droite[2] }, margeVoix.suivre(son.tactile ? Math.min(2, moyens.voix) : moyens.voix, ips, dt));
  const loinPolice = police.sirene ? police.sireneA(v.x, v.z) : 0; const engin = scenes?.sirenes.reduce<{ q: Service; d: number } | null>((m, c) => { const d = Math.hypot(c.corps.x - v.x, c.corps.z - v.z); return m && m.d < d ? m : { q: c.service, d }; }, null), loinEngin = engin ? forceSirene(engin.d) : 0;
  // Un seul deux-tons à la fois : le sien, sinon le plus proche.
  son.sirene = secours.deuxTons ? secoursDe(v)?.role ?? null : Math.max(loinPolice, loinEngin) < 0.01 ? null : loinPolice >= loinEngin || engin!.q === "police" ? "police" : engin!.q === "ambulance" ? "ambulance" : "urbain"; son.sireneForce = secours.deuxTons ? 1 : Math.max(loinPolice, loinEngin);
  son.interieur = camera.interieure && (camera.vue === 2 || v === moto); // depuis le capot, on entend le dehors
  const fatigue = epreuve || pret ? SANS_BRUIT : fatigueDe(garageStore.carnet(v.genre, v.fiche.id), v.genre, foisUsure(), Boolean(v.electrique)), tole = bruitsTole(degatsActifs());
  if (Math.max(fatigue.moteur, fatigue.bielle, fatigue.fuite) > 0.1 && bruitDit !== v.fiche.id && enCarriere() && v.vitesse > 4 && !finMessage) { bruitDit = v.fiche.id; dire("Bruit inhabituel : signalez-le à un garage", 4); }
  son.fatigue = { ...fatigue, ...tole, fuite: v.electrique ? 0 : Math.max(fatigue.fuite, tole.fuite) };
  musique.suivre(musiqueVoulue(), son.muet ? 0 : son.volume);
  if (--imagesEcho < 0) { imagesEcho = 20; const t = carteActive.tunnelEn?.(v.x, v.z, v.y + 0.5); son.lieu = t ? dansTunnel(t.lat, t.demi) : rueAutour(v.x, v.z, v.cap, carteActive.autour(v.x, v.z)); }
  son.suivre(v, v.rapport < 0 ? cmd.freinAvant : v.ennuis.gaz < 1 ? Math.max(cmd.gaz * v.ennuis.gaz, Math.min(cmd.gaz, 0.14)) : cmd.gaz, pause || carteManque || carteOuverte || garageOuvert || livraisonsOuvertes || !$("epreuve-fin").hidden || !$("depannage").hidden, voisin, klaxon);
  if (pause && !$("mobile-jauge-tilt").hidden) {
    const val = entrees.mobile.inclinaisonInstant();
    ($("tilt-curseur") as HTMLElement).style.left = `${50 + val * 46}%`;
  }
  if (pause && (diagT += dt) > 0.15) {
    diagT = 0;
    const d = document.getElementById("diag-capteur");
    if (d) d.textContent = entrees.mobile.diagnostic();
    // La première mesure peut arriver après l'ouverture du menu : la barre de test apparaît alors d'elle-même.
    if (d && entrees.mobile.capteurEtat === "actif" && $("mobile-jauge-tilt").hidden) menu();
  }
  if ((finMessage && t <= finMessage) || !$("voyants").hidden) placerMessage();
  if (hud.basDroite !== hautDroite) { hautDroite = hud.basDroite; rangerAides(); }
  if (finMessage && t > finMessage) { $("message").classList.remove("vu"); finMessage = 0; }
  suivreAvis(Math.min(brut, 1));
  if ((telemetrie += dt) > 0.1) {
    telemetrie = 0;
    $("manette").textContent = entrees.manette
      ? `Manette : ${entrees.manette}. ${entrees.manetteStandard ? "RT accélère, LT freine, stick gauche dirige et, à moto, avance ou recule le pilote ; tiré à fond avec les gaz, il lève la roue, A frein arrière, LB et RB rapports, Y vue, X repartir, croix : colis, garage, rappel du régulateur, pleins phares. Dans les menus : croix, A valide, B revient." : "Disposition inconnue de ce navigateur : essayez Chrome."}`
      : "Aucune manette détectée. Appuyez sur un de ses boutons. Steam Deck : ajoutez le navigateur à Steam comme jeu non Steam, lancez-le depuis Steam et choisissez la disposition « Manette » (Gamepad), sinon les boutons imitent le clavier et la souris.";
    if (!$("mesures").hidden) $("mesures").textContent = [
      `Images/s          ${ips.toFixed(0)}   (${rendu.largeur} × ${rendu.hauteur})`,
      `Physique          ${msPhys.toFixed(2)} ms par image`,
      `Objets, triangles ${rendu.gl.info.render.calls}, ${(rendu.gl.info.render.triangles / 1000).toFixed(0)} k`,
      `Zone              ${carteActive.zoneEn(v.x, v.z)}`,
      `Altitude          ${(carteActive.altitudeBase + v.y).toFixed(0)} m`,
      `Dégâts            ${Math.round(degatsActifs().total * 100)} %${degatsVoiture.moteurCasse && v === voiture ? " (MOTEUR HS)" : ""}`,
      `Carburant         ${v.carburant.toFixed(1)} / ${v.capaciteReservoir} ${v.electrique ? "kWh" : "L"} (${v.consoInst.toFixed(1)} ${v.electrique ? "kWh/100" : "L/100"})`,
      `Régime            ${v.tours.toFixed(0)} tr/min`,
      `Angle             ${(v.roulis * 57.3).toFixed(1)}°   tangage ${(v.tangage * 57.3).toFixed(1)}°`,
      v === moto ? `Guidon            ${(moto.guidon * 57.3).toFixed(2)}°   couple ${moto.coupleGuidon.toFixed(0)} N.m` : `Roues avant       ${(voiture.braquage * 57.3).toFixed(1)}°   glissade ${(voiture.glissade * 57.3).toFixed(1)}°`,
      `Charge av / ar    ${v.chargeAv.toFixed(0)} / ${v.chargeAr.toFixed(0)} N`,
      `Glissement av/ar  ${(v.effortAv.usage * 100).toFixed(0)} / ${(v.effortAr.usage * 100).toFixed(0)} %`,
      `Accélération      ${(v.accelLong / 9.81).toFixed(2)} g long, ${(v.accelLat / 9.81).toFixed(2)} g lat`,
      `Pneus av / ar     ${v.tempAv.toFixed(0)} / ${v.tempAr.toFixed(0)} °C`,
      `Pente, dévers     ${(v.penteLong * 57.3).toFixed(1)}°, ${(v.devers * 57.3).toFixed(1)}°`,
    ].join("\n");
  }
}

// Démarrage
initLangues();
const verification = chargerDerniereVersion();
accueilAffiche().then(async () => {
  // Page gardée par le navigateur : la version en ligne est chargée avant les longs calculs. Réseau lent : on n'attend pas plus d'une seconde et demie.
  if (await Promise.race([verification, new Promise<boolean>((ok) => setTimeout(ok, 1500, false))])) return;
  const mondeInitial = memoire.dernier(mode === "bac");
  if (mondeInitial) chargerMondeMemo(mondeInitial);
  else activerMonde(MONDES_PRETS[0].graine, MONDES_PRETS[0].id, MONDES_PRETS[0].nom);
  assurerVehicule();
  if (allege) dire("Le jeu s'était arrêté brusquement : image allégée pour cette partie (réglage dans Image et son)", 7);
  surveillerContexte(rendu.gl.domElement, () => { temoinArret.panne = true; temoinArret.poser(); jeuFige("L'affichage 3D s'est arrêté. Touchez ici pour recharger : votre progression est gardée."); }, () => { rendu.ajuster(); monde.refaireReflets(rendu.gl); });
  setTimeout(() => (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 0)))(() => { verreMoto(); const g = new THREE.Group(); g.add(ombresSolMobiles(1), ...echantillonsVitrages(), ...echantillonsVitres().children, ...monde.echantillons()); rendu.prechauffer(monde.scene, camera.cam, g); }, { timeout: 1500 }), 1200);
  // Une erreur isolée passe à l'image suivante ; répétée, on remet à neuf ce qui peut l'être avant de déclarer la partie bloquée.
  let dites = 0, rendre: (() => number) | null = null, retenu = -1, retenuDe: Vehicule | null = null; const sain = { x: 0, z: 0, cap: 0 };
  const lisible = () => Number.isFinite(v.x + v.z + v.y + v.cap + v.u + v.v);
  const reposer = () => { if (retenuDe === v) rendre?.(); if (sain.x || sain.z) placerPoint(sain.x, sain.z, sain.cap); };
  const rattrapage = new Rattrapage(stockage, [
    () => { if (!lisible()) reposer(); suitesGlissement = []; debris.vider(); effets.vider(); fuites.vider(); itineraire = null; cibleGuide = ""; reglerCirculation(circulation); },
    () => { if (pietons) pietons = new Pietons(carteActive.routes.filter((r) => !r.piste), (x, z) => carteActive.hauteurSol(x, z, -1e9), Math.random, (x, z) => carteActive.lireBiome!(x, z), carteActive.autour); flaneurs = null; guide = new Guide(carteActive.routes.filter((r) => !r.piste)); },
    () => reposer(),
  ], () => ({ version: __VERSION__, carte: carteActive.nom, x: Math.round(v.x), z: Math.round(v.z) }));
  rendu.gl.setAnimationLoop((t) => {
    // Calcul parti en vrille : sans erreur dite, tout deviendrait illisible. L'état d'avant est repris aussitôt.
    if (!lisible()) { rattrapage.noter(new Error("état du véhicule illisible")); reposer(); }
    try { image(t); rattrapage.bonne(); if (lisible() && !v.chute) { sain.x = v.x; sain.z = v.z; sain.cap = v.cap; if (retenuDe !== v || temps > retenu + 2 || temps < retenu) { retenu = temps; retenuDe = v; rendre = retenir(v); } } accueilImage(); }
    catch (e) { if (++dites < 8) { console.error(e); boiteNoire.noter("erreur", sansAdresse(e)); } if (rattrapage.ratee(e)) jeuFige(`Une erreur bloque la partie. Touchez ici pour recharger : votre progression est gardée. (${resumer(e).quoi})`); }
  });
}).catch((e) => { console.error(e); accueilErreur("Le jeu n'a pas pu démarrer. Rechargez la page."); });
if (import.meta.env.DEV) Object.assign(window, {
  passants: () => pietons, flaneurs: () => flaneurs,
  jeu: { SCENARIOS, perdreVehicule, allerAuCircuit, partirAuCircuit, ouvrirPaddock, accidentPiste, rentrerSurIle, get sejour() { return sejour; }, lancerEpreuve, quitterEpreuve, get epreuve() { return epreuve; }, get scenes() { return scenes; }, blesser: () => { chocGrave = temps; blesse = true; joursSoins = 3; },
    get moto() { return moto; },
    get voiture() { return voiture; },
    modele: () => (v === moto ? modeleMoto : modeleVoiture), reglerHeure,
    get trafic() { return traficActif; },
    get carte() { return carteActive; }, get exploration() { return exploration; }, ouvrirExploration, campagne,
    /** Une traversée de gibier devant le joueur : jeu.gibier({ esp: "sanglier", nombre: 3, manege: "fige" }, 80). */
    gibier: (o?: Parameters<NonNullable<typeof campagne.gibier>["forcer"]>[1], loin?: number) => campagne.gibier?.forcer(v, o, loin) ?? false,
    aides, changerVehicule, selectionnerMoto, selectionnerVoiture, MOTOS, VOITURES,
    reglerCirculation, activerMonde, chargerMondeMemo, activerPiste, basculerGrandeCarte, basculerLivraisons, basculerGarage, memoire, livraisons, garageStore,
    get v() { return v; }, get regul() { return regul; }, autonome,
    retros, retroviseurs, camera, arrivee, secours, bus, police, motards, agir, teleporterA, lieuxSurCarte, entrees, monde, rendu, placer, mettrePause, pluie, meteo, changerStyle, changerJour, PISTE, projeter,
    lireSol: (x: number, z: number) => lireVu(x, z),
    get repere() { return repere; },
    get tour() { return tour; }, recommencerTour, changerMode,
    multi, ouvrirMulti,
    dire, hud, voyantsEssai: (l: Voyant[]) => { voyantsForces = l; },
    etat: () => ({ ips, msPhys, chrono: tour?.temps ?? 0, meilleur: (tour?.meilleur?.temps ?? 0) / 1000, pause, degats: degatsActifs() }),
  },
});
// Tout le jeu est chargé : l'application installée peut garder cette version (`bureau/miseajour.cjs`).
if (liaisonBureau) setTimeout(() => void (liaisonBureau as PontMaj).demarree?.(), 1000);
