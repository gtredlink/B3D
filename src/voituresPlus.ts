/**
 * Extension du catalogue voitures. Chaque modèle part d'une architecture de référence de voitures.ts,
 * puis masse, dimensions et puissance redimensionnent inerties, suspensions, freins, pneus et transmission.
 */
import { voixDe } from "./audio/voix.ts";
import { COURANTES } from "./voituresCourantes.ts";
import type { FicheVoiture, VisuelVoiture } from "./voitures.ts";

type Reference = "CITADINE" | "GTI" | "COUPE" | "BERLINE_L6" | "MUSCLE_V8" | "RALLYE" | "GT3_RS" | "SUPERCAR" | "QUATRE4" | "VOITURE_ELEC";

export interface Modele {
  ref: Reference;
  id: string; nom: string; categorie: string; architecture: string; description: string;
  ch: number; masse: number;
  L: number; l: number; h: number; emp: number;
  roue?: number;
  /** Régime maximal par rapport à la référence. */
  regime?: number;
  /** Démultiplication finale par rapport à la référence. */
  finale?: number;
  grip?: number;
  scx?: number;
  cg?: number;        // hauteur du centre de gravité, m
  visuel: Omit<VisuelVoiture, "hauteur">;
  plus?: Partial<FicheVoiture>;
}

const puissance = (c: FicheVoiture["couple"]) => c.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);
/** Courbe type d'un turbo diesel (part du couple maximal) : tout arrive dès 1 500 tr/min, plus rien après 4 200. */
const DIESEL = { couple: [[0, 0.45], [900, 0.66], [1400, 0.92], [1750, 1], [2800, 1], [3600, 0.88], [4100, 0.74], [4600, 0.42], [4900, 0.2]], ralenti: 780, zoneRouge: 4400, rupteur: 4700, rapports: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], marcheArriere: 3.3, finale: 2.65 } as const;
const arrondi = (x: number, n = 0) => Math.round(x * 10 ** n) / 10 ** n;

function deriver(origine: FicheVoiture, m: Modele): FicheVoiture {
  // Un diesel ne tourne pas comme l'essence dont il emprunte le châssis : courbe, régimes et démultiplication propres.
  const diesel = /diesel/i.test(m.architecture);
  const b: FicheVoiture = diesel ? { ...origine, ...DIESEL, couple: DIESEL.couple.map(([t, n]) => [t, n * Math.max(...origine.couple.map((c) => c[1]))] as const), inertieMoteur: origine.inertieMoteur * 1.25 } : origine;
  const k = m.regime ?? 1, fc = m.ch / puissance(b.couple) / k, fm = m.masse / b.masse, fe = m.emp / b.empattement, fv = m.l / b.largeur;
  const g = m.grip ?? 1, rayon = m.roue ?? b.rayonRoue, fr = rayon / b.rayonRoue;
  const pneu = (p: FicheVoiture["pneuAvant"]) => ({ ...p, mu: arrondi(p.mu * g, 3), chargeRef: Math.round(p.chargeRef * fm) });
  const voix = voixDe(m.architecture, "voiture");
  return {
    ...b,
    id: m.id, nom: m.nom, categorie: m.categorie, architecture: m.architecture, description: m.description,
    visuel: { ...m.visuel, hauteur: m.h },
    masse: m.masse, empattement: m.emp, voie: arrondi(b.voie * fv, 3), longueur: m.L, largeur: m.l,
    cgHauteur: m.cg ?? arrondi(b.cgHauteur * (0.4 + 0.6 * (m.h / b.visuel.hauteur)), 3), cgArriere: arrondi(b.cgArriere * fe, 3),
    inertieRoulis: Math.round(b.inertieRoulis * fm * fv * fv), inertieTangage: Math.round(b.inertieTangage * fm * fe * fe), inertieLacet: Math.round(b.inertieLacet * fm * fe * fe),
    rayonRoue: rayon, inertieRoue: arrondi(b.inertieRoue * fr * fr, 3),
    raideurAvant: Math.round(b.raideurAvant * fm), raideurArriere: Math.round(b.raideurArriere * fm),
    amortAvant: Math.round(b.amortAvant * fm), amortArriere: Math.round(b.amortArriere * fm),
    barreAvant: Math.round(b.barreAvant * fm), barreArriere: Math.round(b.barreArriere * fm),
    scx: m.scx ?? arrondi(b.scx * ((m.l * m.h) / (b.largeur * b.visuel.hauteur)), 3),
    couple: b.couple.map(([t, n]) => [Math.round(t * k), arrondi(n * fc, 1)] as const),
    ralenti: Math.round(b.ralenti * Math.sqrt(k)), zoneRouge: Math.round((b.zoneRouge ?? b.rupteur * 0.94) * k), rupteur: Math.round(b.rupteur * k),
    inertieMoteur: arrondi(b.inertieMoteur * Math.sqrt(fc), 4),
    finale: arrondi(b.finale * k * fr * (m.finale ?? 1), 3),
    coupleEmbrayage: Math.round(b.coupleEmbrayage * Math.max(fc, 0.6)),
    // Des freins à la mesure de la masse, de l'adhérence et du rayon de roue
    freinAvant: Math.round(b.freinAvant * fm * fr * Math.max(1, g)), freinArriere: Math.round(b.freinArriere * fm * fr * Math.max(1, g)), freinMain: Math.round(b.freinMain * fm * fr),
    pneuAvant: pneu(b.pneuAvant), pneuArriere: pneu(b.pneuArriere),
    typeSon: voix.type, doubleEmbrayage: false,
    // Un compresseur mécanique ne siffle ni ne tarde ; un turbo, si.
    turbo: diesel ? { boost: 0.5, tempsReponse: 0.34, seuilRpm: 1500 } : /turbo/i.test(m.architecture) ? b.turbo ?? { boost: 0.7, tempsReponse: 0.32, seuilRpm: 2300 } : undefined,
    ...m.plus,
  };
}

const ALU = 0xb4bcc8, NOIR = 0x1d2028, ANTHRACITE = 0x2b2f3a, OR = 0xc99c38, BLANC = 0xeef1f5;
const UTILITAIRE = { tailleMax: "XL", emplacements: 12, poidsMaxKg: 900 } as const, BENNE = { tailleMax: "XL", emplacements: 9, poidsMaxKg: 750 } as const;
const BREAK = { tailleMax: "XL", emplacements: 7, poidsMaxKg: 380 } as const, FAMILIALE = { tailleMax: "L", emplacements: 6, poidsMaxKg: 320 } as const;
const PETIT = { tailleMax: "M", emplacements: 2, poidsMaxKg: 60 } as const;

const MODELES: readonly Modele[] = [
  // --- Citadines
  { ref: "CITADINE", id: "puce", nom: "Mame 660", categorie: "Citadine", architecture: "3 cyl 660 Turbo • Traction", description: "Micro-citadine carrée de 3,40 m. Se gare partout, adore les ruelles de Port-Azur.",
    ch: 64, masse: 830, L: 3.40, l: 1.48, h: 1.62, emp: 2.52, roue: 0.27, regime: 1.15, finale: 1.15, scx: 0.85, visuel: { carrosserie: "monospace", couleur: 0x9fd0c4, jantes: BLANC }, plus: { reservoir: 27, emport: PETIT } },
  { ref: "CITADINE", id: "luciole", nom: "Luciole 1.2", categorie: "Citadine", architecture: "3 cyl 1.2 • Traction", description: "Citadine populaire, sobre et facile. Idéale pour débuter les livraisons.",
    ch: 83, masse: 1045, L: 4.06, l: 1.75, h: 1.43, emp: 2.54, visuel: { carrosserie: "citadine", couleur: 0xe9b93a, jantes: ALU }, plus: { turbo: undefined } },
  { ref: "VOITURE_ELEC", id: "libellule", nom: "Tonbo électrique", categorie: "Citadine", architecture: "Électrique 136 ch • Traction", description: "Petite électrique au style rétro, vive en ville et silencieuse.",
    ch: 136, masse: 1480, L: 3.92, l: 1.77, h: 1.50, emp: 2.54, finale: 1.55, grip: 0.9, scx: 0.72, visuel: { carrosserie: "citadine", couleur: 0x62b36b, bandes: NOIR, jantes: BLANC }, plus: { transmission: "traction", reservoir: 52, emport: { tailleMax: "M", emplacements: 4, poidsMaxKg: 160 } } },
  { ref: "CITADINE", id: "colibri", nom: "Colibri 165", categorie: "Citadine", architecture: "4 cyl 1.4 Turbo • Traction", description: "Pot de yaourt survitaminé : 165 ch pour une tonne, échappement bavard.",
    ch: 165, masse: 1070, L: 3.66, l: 1.627, h: 1.485, emp: 2.3, regime: 1.02, finale: 0.93, grip: 1.08, visuel: { carrosserie: "citadine", couleur: 0xf2f3f5, bandes: 0xc92a2a, aileron: true, jantes: ANTHRACITE }, plus: { emport: PETIT } },
  // --- Compactes
  { ref: "GTI", id: "mistral", nom: "Tarn 1.5", categorie: "Compacte", architecture: "4 cyl 1.5 Turbo • Traction", description: "La compacte raisonnable : confortable, coffre pratique, 150 ch suffisants.",
    ch: 150, masse: 1305, L: 4.258, l: 1.79, h: 1.47, emp: 2.62, finale: 0.95, grip: 0.92, visuel: { carrosserie: "compacte", couleur: 0x7b838e, jantes: ALU } },
  { ref: "GTI", id: "zephyr_r", nom: "Hayate 330", categorie: "Compacte", architecture: "4 cyl 2.0 Turbo 330 ch • Traction", description: "La traction la plus radicale : autobloquant agressif et grand aileron.",
    ch: 330, masse: 1385, L: 4.55, l: 1.88, h: 1.40, emp: 2.74, grip: 1.09, regime: 1.02, finale: 0.93, visuel: { carrosserie: "compacte", couleur: BLANC, aileron: true, jantes: NOIR }, plus: { appuiAero: 0.5, autobloquant: 130 } },
  { ref: "RALLYE", id: "altair", nom: "Kobalt 400", categorie: "Compacte", architecture: "5 cyl 2.5 Turbo 400 ch • Intégrale", description: "Hyper-compacte intégrale : départs canon, pluie comprise.",
    ch: 400, masse: 1545, L: 4.40, l: 1.85, h: 1.42, emp: 2.63, grip: 1.05, finale: 0.93, visuel: { carrosserie: "compacte", couleur: 0x7fb23a, aileron: true, jantes: NOIR }, plus: { adherenceTerre: undefined } },
  // --- Sportives anciennes
  { ref: "CITADINE", id: "chamois", nom: "Chamois 1300", categorie: "Classique", architecture: "4 cyl 1.3 atmo • Traction", description: "Petite légende des rallyes : 690 kg, roues aux quatre coins, sensations garanties.",
    ch: 78, masse: 690, L: 3.054, l: 1.41, h: 1.346, emp: 2.036, roue: 0.255, regime: 1.02, grip: 0.93, scx: 0.8, visuel: { carrosserie: "classique", couleur: 0x2f6b46, bandes: BLANC, jantes: ALU }, plus: { turbo: undefined, reservoir: 34, emport: PETIT } },
  { ref: "COUPE", id: "berlinette", nom: "Berlinette 1600", categorie: "Classique", architecture: "4 cyl 1.6 • Propulsion arrière", description: "Moteur arrière et 715 kg : reine du Col des Cimes, à mener en glisse.",
    ch: 138, masse: 715, L: 3.85, l: 1.55, h: 1.13, scx: 0.544, emp: 2.1, roue: 0.30, grip: 0.92, visuel: { carrosserie: "classique", couleur: 0x1d5bbf, jantes: ALU }, plus: { cgArriere: 0.93, emport: PETIT, passagers: 1 } },
  { ref: "COUPE", id: "berlinette250", nom: "Berlinette 250", categorie: "Coupé", architecture: "4 cyl 1.8 Turbo central arrière • Propulsion", description: "Coupé deux places tout aluminium de 1 103 kg : 1.8 turbo central arrière de 252 ch, 320 N·m, double embrayage 7 rapports et agilité de berlinette.",
    ch: 252, masse: 1103, L: 4.18, l: 1.798, h: 1.252, emp: 2.419, roue: 0.317, scx: 0.621, grip: 1.05, visuel: { carrosserie: "coupe", couleur: 0x1655bd, jantes: 0xc5ccd4 },
    plus: { doubleEmbrayage: true, turbo: { boost: 0.85, tempsReponse: 0.28, seuilRpm: 2000 }, ralenti: 850, zoneRouge: 6500, rupteur: 6800,
      rapports: [3.62, 2.37, 1.68, 1.27, 1.0, 0.82, 0.67], marcheArriere: 3.25, finale: 3.85, reservoir: 45, appuiAero: 0.2, passagers: 1, emport: PETIT, prix: 58_500 } },
  { ref: "VOITURE_ELEC", id: "braise", nom: "Braise 220", categorie: "Citadine", architecture: "Électrique 220 ch • Traction", description: "Petite sportive électrique cinq portes de 220 ch et 300 N·m : batterie de 52 kWh, ailes élargies, freins à quatre pistons et cinq niveaux de récupération.",
    ch: 220, masse: 1479, L: 3.997, l: 1.823, h: 1.512, emp: 2.534, roue: 0.331, finale: 1.47, scx: 0.72, grip: 0.94, visuel: { carrosserie: "citadine", couleur: 0x1d58bd, jantes: 0x252932 },
    plus: { transmission: "traction", reservoir: 52, emport: { tailleMax: "M", emplacements: 4, poidsMaxKg: 190 }, prix: 45_700 } },
  { ref: "MUSCLE_V8", id: "bronco68", nom: "Palomino 68", categorie: "Classique", architecture: "V8 6.4 • Propulsion", description: "Pony car de 1968 : couple énorme, freins et pneus d'époque.",
    ch: 325, masse: 1580, L: 4.663, l: 1.801, h: 1.311, emp: 2.743, regime: 0.8, grip: 0.84, finale: 0.95, visuel: { carrosserie: "muscle", couleur: 0x2c4a36, jantes: 0x8d96a3 }, plus: { rapports: [2.78, 1.93, 1.36, 1.0] } },
  { ref: "COUPE", id: "hachi", nom: "Hachi 1600", categorie: "Classique", architecture: "4 cyl 1.6 16S • Propulsion", description: "Petit coupé des années 80, léger et joueur. L'école de la dérive.",
    ch: 130, masse: 940, L: 4.20, l: 1.63, h: 1.33, emp: 2.40, roue: 0.295, grip: 0.9, visuel: { carrosserie: "coupe", couleur: BLANC, jantes: NOIR } },
  { ref: "RALLYE", id: "groupeb", nom: "Ur-Kobalt Spéciale", categorie: "Classique", architecture: "5 cyl 2.1 Turbo 480 ch • Intégrale", description: "Monstre de rallye des années 80 : temps de réponse, puis déferlement.",
    ch: 480, masse: 1090, L: 4.24, l: 1.86, h: 1.344, emp: 2.224, regime: 1.02, finale: 1.02, visuel: { carrosserie: "rallye", couleur: BLANC, aileron: true, jantes: BLANC }, plus: { turbo: { boost: 1.2, tempsReponse: 0.75, seuilRpm: 3400, voix: 4 }, appuiAero: 0.6 } },
  // --- Roadsters et cabriolets
  { ref: "COUPE", id: "brise", nom: "Soyo 2.0", categorie: "Cabriolet", architecture: "4 cyl 2.0 atmo • Propulsion", description: "Deux places, une tonne, cheveux au vent. Équilibre parfait.",
    ch: 184, masse: 1030, L: 3.92, l: 1.73, h: 1.23, emp: 2.31, roue: 0.305, visuel: { carrosserie: "cabriolet", couleur: 0x9a121c, jantes: ANTHRACITE }, plus: { emport: PETIT, passagers: 1 } },
  { ref: "BERLINE_L6", id: "riviera", nom: "Kurfürst V8 Cabriolet", categorie: "Cabriolet", architecture: "V8 4.0 Turbo • Propulsion", description: "Grand cabriolet pour longer la corniche au couchant.",
    ch: 503, masse: 1790, L: 4.75, l: 1.88, h: 1.40, emp: 2.84, grip: 1.05, finale: 0.88, visuel: { carrosserie: "cabriolet", couleur: 0x23406e, jantes: ALU }, plus: { emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 120 } } },
  { ref: "COUPE", id: "criquet", nom: "Criquet 2.0", categorie: "Cabriolet", architecture: "4 cyl 2.0 • Propulsion", description: "Un moteur, quatre roues, rien d'autre : 263 ch pour 530 kg.",
    ch: 263, masse: 560, L: 3.1, l: 1.575, h: 1.09, emp: 2.225, roue: 0.29, regime: 1.12, grip: 1.12, scx: 0.74, visuel: { carrosserie: "cabriolet", couleur: 0xf26419, jantes: NOIR }, plus: { reservoir: 36, emport: { tailleMax: "S", emplacements: 1, poidsMaxKg: 15 }, passagers: 1 } },
  { ref: "SUPERCAR", id: "fleuret430", nom: "Fleuret 430", categorie: "Piste", architecture: "V6 3.5 compresseur central arrière • Propulsion", description: "Coupé de piste anglais de 1 095 kg : V6 3.5 à compresseur central arrière de 436 ch et 440 N·m, boîte manuelle 6 à tringlerie apparente, grand aileron, lame avant et 220 kg d'appui.",
    ch: 436, masse: 1095, L: 4.084, l: 1.802, h: 1.129, emp: 2.370, roue: 0.314, scx: 0.72, cg: 0.37, grip: 1.05, visuel: { carrosserie: "supercar", couleur: 0x1a5c3a, aileron: true, jantes: NOIR },
    plus: { ralenti: 850, zoneRouge: 7000, rupteur: 7200, rapports: [3.538, 1.913, 1.407, 1.091, 0.831, 0.738], marcheArriere: 3.831, finale: 3.777, reservoir: 48, appuiAero: 0.55, autobloquant: 120, passagers: 1, emport: PETIT, prix: 128_500 } },
  { ref: "COUPE", id: "sylphe", nom: "Sylphe 1.8", categorie: "Cabriolet", architecture: "4 cyl 1.8 atmo central arrière • Propulsion", description: "Roadster plume de 1996 : 735 kg tout mouillé, châssis aluminium collé, 4 cylindres 1.8 atmosphérique central arrière de 120 ch et 165 N·m, sans direction assistée ni aide électronique.",
    ch: 120, masse: 735, L: 3.726, l: 1.701, h: 1.148, emp: 2.300, roue: 0.300, scx: 0.61, cg: 0.38, grip: 0.98, visuel: { carrosserie: "cabriolet", couleur: 0xd9a81e, jantes: ALU },
    plus: { ralenti: 850, zoneRouge: 6800, rupteur: 7000, rapports: [3.167, 1.842, 1.308, 1.033, 0.765], marcheArriere: 3.0, finale: 3.938, voie: 1.440, reservoir: 40, passagers: 1, emport: { tailleMax: "S", emplacements: 1, poidsMaxKg: 25 }, prix: 28_500 } },
  { ref: "SUPERCAR", id: "alcyon", nom: "Alcyon V6", categorie: "Coupé", architecture: "V6 3.5 compresseur central arrière • Propulsion", description: "Coupé moderne à moteur central arrière de 1 405 kg : V6 3.5 à compresseur de 405 ch et 420 N·m, boîte manuelle 6 à tringlerie apparente, silhouette sculptée et grand tourisme sportif.",
    ch: 405, masse: 1405, L: 4.412, l: 1.895, h: 1.225, emp: 2.575, roue: 0.341, scx: 0.65, cg: 0.40, grip: 0.96, visuel: { carrosserie: "coupe", couleur: 0x1d688a, jantes: 0xbec4cc },
    plus: { ralenti: 800, zoneRouge: 6800, rupteur: 7000, rapports: [3.538, 1.913, 1.407, 1.091, 0.831, 0.738], marcheArriere: 3.831, finale: 3.777, reservoir: 52, appuiAero: 0.14, autobloquant: 90, passagers: 1, emport: PETIT, prix: 98_500 } },
  // --- Coupés et GT
  { ref: "COUPE", id: "onyx", nom: "Onyx 2.4", categorie: "Coupé", architecture: "Boxer 4 2.4 • Propulsion", description: "Boîte manuelle, centre de gravité au ras du sol, 234 ch pour apprendre.",
    ch: 234, masse: 1275, L: 4.27, l: 1.78, h: 1.31, emp: 2.58, grip: 1.03, visuel: { carrosserie: "coupe", couleur: 0xc4332b, aileron: true, jantes: ANTHRACITE }, plus: {} },
  { ref: "BERLINE_L6", id: "kitsune", nom: "Kitsune 400", categorie: "Coupé", architecture: "V6 3.0 biturbo • Propulsion", description: "Coupé japonais au long capot, V6 rageur et ligne néo-rétro.",
    ch: 405, masse: 1570, L: 4.38, l: 1.85, h: 1.32, emp: 2.55, visuel: { carrosserie: "coupe", couleur: 0xe6b422, jantes: ANTHRACITE }, plus: { emport: PETIT, passagers: 1 } },
  { ref: "BERLINE_L6", id: "kitsune_370", nom: "Kitsune 370", categorie: "Coupé", architecture: "V6 3.7 atmo • Propulsion", description: "La génération d'avant : V6 atmosphérique de 332 ch, empattement court, hanches larges et train arrière qui répond au gaz.",
    ch: 332, masse: 1500, L: 4.25, l: 1.845, h: 1.315, emp: 2.55, regime: 1.06, grip: 1.03, visuel: { carrosserie: "coupe", couleur: 0x8e1b22, jantes: ALU }, plus: { emport: PETIT, passagers: 1 } },
  { ref: "BERLINE_L6", id: "kitsune_240", nom: "Kitsune 240", categorie: "Classique", architecture: "6 cyl ligne 2.4 • Propulsion", description: "L'aïeule de 1970 : capot interminable, une tonne tout rond et un six en ligne à carburateurs qui chante jusqu'à 7 000 tours.",
    ch: 151, masse: 1045, L: 4.14, l: 1.63, h: 1.285, emp: 2.305, roue: 0.31, finale: 1.12, grip: 0.84, scx: 0.70, visuel: { carrosserie: "coupe", couleur: 0xd9641e, jantes: ALU }, plus: { emport: PETIT, reservoir: 60, passagers: 1 } },
  // --- Mythiques et populaires : cotes, masses, puissances et étagements relevés sur les fiches d'usine des modèles d'inspiration
  { ref: "CITADINE", id: "griffe19", nom: "Griffe 1.9", categorie: "Classique", architecture: "4 cyl 1.9 atmo • Traction", description: "La sacrée numéro des années 80 : 130 ch, 880 kg, et un arrière qui passe devant si on lève le pied au mauvais moment.",
    ch: 130, masse: 880, L: 3.705, l: 1.572, h: 1.355, emp: 2.42, roue: 0.283, grip: 0.88, scx: 0.62, visuel: { carrosserie: "citadine", couleur: 0xb3141c, jantes: 0x8f959d },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 50, autobloquant: 8, ralenti: 850, zoneRouge: 6400, rupteur: 6800, rapports: [2.92, 1.85, 1.36, 1.07, 0.87], finale: 3.69, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 120 },
      couple: [[0, 64.4], [1000, 99.8], [2600, 136.8], [4750, 161], [6000, 152.2], [6800, 121.7], [7100, 68.5]] } },
  { ref: "CITADINE", id: "tarn1800", nom: "Tarn 1800", categorie: "Classique", architecture: "4 cyl 1.8 atmo • Traction", description: "Celle qui a inventé le genre : un liseré rouge, un pommeau en balle de golf et 112 ch pour 840 kg.",
    ch: 112, masse: 840, L: 3.815, l: 1.63, h: 1.39, emp: 2.4, roue: 0.281, grip: 0.86, scx: 0.68, visuel: { carrosserie: "citadine", couleur: 0xaeb4b8, jantes: 0x9aa0a8 },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 40, autobloquant: 8, ralenti: 850, zoneRouge: 6300, rupteur: 6700, rapports: [3.45, 2.12, 1.44, 1.13, 0.91], finale: 3.65, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 120 },
      couple: [[0, 61.2], [1000, 94.9], [1900, 130], [3500, 153], [4600, 142.8], [5800, 135.6], [6700, 108.5], [7000, 61]] } },
  { ref: "CITADINE", id: "tarn16s", nom: "Tarn II 16S", categorie: "Classique", architecture: "4 cyl 1.8 16S atmo • Traction", description: "Seconde génération à seize soupapes : caisse arrondie, quatre phares ronds cerclés de rouge, 139 ch et un moteur qui chante jusqu'à 7 200 tr/min.",
    ch: 139, masse: 960, L: 3.985, l: 1.665, h: 1.40, emp: 2.475, roue: 0.292, grip: 0.88, scx: 0.68, visuel: { carrosserie: "citadine", couleur: 0xdce0e2, jantes: 0xb8bec6 },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 55, autobloquant: 10, ralenti: 900, zoneRouge: 6800, rupteur: 7200, rapports: [3.45, 1.94, 1.37, 1.03, 0.85], finale: 3.67, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 120 },
      couple: [[0, 62], [1000, 102], [2200, 134], [3500, 152], [4600, 168], [5500, 165], [6100, 160], [6800, 144], [7200, 128], [7500, 72]] } },
  { ref: "CITADINE", id: "tarn28", nom: "Tarn III V6", categorie: "Classique", architecture: "V6 étroit 15° 2.8 12S atmo • Traction", description: "Compacte aux angles adoucis mue par un six-cylindres en V étroit de 2,8 L : 174 ch, feulement rauque et antiblocage de série.",
    ch: 174, masse: 1155, L: 4.02, l: 1.695, h: 1.405, emp: 2.475, roue: 0.296, grip: 0.91, scx: 0.67, visuel: { carrosserie: "compacte", couleur: 0x204d3c, jantes: 0xc2c7cf },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 55, autobloquant: 12, ralenti: 750, zoneRouge: 6200, rupteur: 6500, rapports: [3.30, 1.94, 1.31, 1.03, 0.84], finale: 3.39, emport: { tailleMax: "M", emplacements: 4, poidsMaxKg: 140 },
      couple: [[0, 96], [1000, 148], [2200, 196], [3200, 222], [4200, 235], [5000, 226], [5800, 211], [6500, 178], [6800, 96]] } },
  { ref: "RALLYE", id: "tarn32", nom: "Tarn IV 3.2", categorie: "Compacte", architecture: "V6 étroit 15° 3.2 24S atmo • Intégrale", description: "Compacte trapue à quatre roues motrices, boîte manuelle 6 et V6 étroit de 3,2 L délivrant 241 ch dans un feulement ample et grave.",
    ch: 241, masse: 1477, L: 4.149, l: 1.735, h: 1.44, emp: 2.511, roue: 0.316, grip: 0.96, scx: 0.72, visuel: { carrosserie: "compacte", couleur: 0x123e96, jantes: 0xc5cad2 },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, reservoir: 62, ralenti: 700, zoneRouge: 6500, rupteur: 6800, rapports: [3.66, 2.28, 1.60, 1.20, 0.95, 0.78], finale: 3.89, emport: { tailleMax: "M", emplacements: 4, poidsMaxKg: 150 },
      couple: [[0, 130], [1000, 210], [2000, 285], [2800, 320], [3400, 318], [4600, 304], [5600, 288], [6250, 271], [6800, 232], [7100, 128]] } },
  { ref: "CITADINE", id: "grenadine16", nom: "Grenadine 16S", categorie: "Classique", architecture: "4 cyl 2.0 16S atmo • Traction", description: "Bleu nuit et jantes dorées : la petite citadine de série limitée devenue une référence de tenue de route.",
    ch: 147, masse: 990, L: 3.712, l: 1.64, h: 1.395, emp: 2.472, roue: 0.287, grip: 0.93, scx: 0.66, visuel: { carrosserie: "citadine", couleur: 0x1b2f6d, jantes: 0xc79a3c },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 43, autobloquant: 10, ralenti: 850, zoneRouge: 6700, rupteur: 7100, rapports: [3.09, 1.86, 1.32, 1.03, 0.82], finale: 3.87, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 120 },
      couple: [[0, 70], [1000, 108.5], [2500, 148.8], [4500, 175], [5300, 170.4], [6100, 169.3], [7100, 135.4], [7400, 76.2]] } },
  { ref: "COUPE", id: "isar23", nom: "Isar 2.3 Homologation", categorie: "Classique", architecture: "4 cyl 2.3 16S atmo • Propulsion", description: "Née pour gagner en tourisme : ailes carrées, quatre-cylindres rageur de 200 ch et le meilleur châssis de son époque.",
    ch: 200, masse: 1200, L: 4.345, l: 1.68, h: 1.32, emp: 2.565, roue: 0.307, grip: 0.92, scx: 0.63, visuel: { carrosserie: "coupe", couleur: 0xe9ebee, jantes: 0xaeb4bc, aileron: true },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 55, autobloquant: 25, ralenti: 850, zoneRouge: 7250, rupteur: 7500, rapports: [3.72, 2.40, 1.77, 1.26, 1.0], finale: 3.25,
      couple: [[0, 96], [1000, 148.8], [2600, 204], [4750, 240], [5800, 221.7], [6750, 208.1], [7500, 166.5], [7800, 93.6]] } },
  { ref: "BERLINE_L6", id: "isar343", nom: "Isar Coupé 343", categorie: "Coupé", architecture: "6 cyl ligne 3.2 atmo • Propulsion", description: "343 ch à 7 900 tr/min sans le moindre turbo : le six-cylindres que tout le monde cite encore.",
    ch: 343, masse: 1570, L: 4.492, l: 1.78, h: 1.372, emp: 2.731, roue: 0.327, grip: 1.0, scx: 0.68, visuel: { carrosserie: "coupe", couleur: 0x2a4d8f, jantes: 0xb4bcc8 },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 63, autobloquant: 40, ralenti: 850, zoneRouge: 8000, rupteur: 8200, rapports: [4.23, 2.53, 1.67, 1.23, 1.0, 0.83], finale: 3.62,
      couple: [[0, 146], [1000, 226.3], [2700, 310.2], [4900, 365], [6400, 331.3], [7900, 304.9], [8200, 244], [8500, 137.2]] } },
  { ref: "BERLINE_L6", id: "kaminari", nom: "Kaminari 3.0", categorie: "Coupé", architecture: "6 cyl ligne 3.0 biturbo • Propulsion", description: "L'icône des années 90 : six-en-ligne biturbo de 330 ch, aileron en arche, et une réserve sans fond côté préparation.",
    ch: 330, masse: 1570, L: 4.515, l: 1.81, h: 1.275, emp: 2.55, roue: 0.325, grip: 0.98, scx: 0.66, visuel: { carrosserie: "coupe", couleur: 0xe0641a, jantes: 0xb4bcc8, aileron: true },
    plus: { doubleEmbrayage: false, turbo: { boost: 0.8, tempsReponse: 0.42, seuilRpm: 2600, voix: 2 }, reservoir: 70, autobloquant: 40, ralenti: 850, zoneRouge: 6800, rupteur: 7100, rapports: [3.83, 2.36, 1.69, 1.31, 1.0, 0.79], finale: 3.27,
      couple: [[0, 176.4], [1000, 220.5], [2200, 344], [4000, 441], [4800, 436.3], [5600, 413.9], [7100, 331.1], [7400, 186.2]] } },
  { ref: "RALLYE", id: "godai34", nom: "Godai 34", categorie: "Coupé", architecture: "6 cyl ligne 2.6 biturbo • Intégrale", description: "La bête de 1999 : un six-en-ligne biturbo qui cache son jeu, quatre roues motrices et quatre feux ronds dans la nuit.",
    ch: 330, masse: 1560, L: 4.6, l: 1.785, h: 1.36, emp: 2.665, roue: 0.33, grip: 1.02, scx: 0.72, visuel: { carrosserie: "coupe", couleur: 0x1c49b8, jantes: 0x8d96a3, aileron: true },
    plus: { doubleEmbrayage: false, turbo: { boost: 0.8, tempsReponse: 0.45, seuilRpm: 3000, voix: 2.5 }, reservoir: 65, ralenti: 850, zoneRouge: 8000, rupteur: 8200, rapports: [3.83, 2.36, 1.69, 1.31, 1.0, 0.79], finale: 3.55,
      couple: [[0, 160], [1000, 200], [2400, 312], [4400, 400], [5600, 378.4], [6800, 340.8], [8200, 272.7], [8500, 153.4]] } },
  { ref: "RALLYE", id: "saetta", nom: "Saetta Integrale", categorie: "Classique", architecture: "4 cyl 2.0 16S Turbo • Intégrale", description: "Six fois championne du monde des rallyes : compacte carrée, ailes bodybuildées et motricité partout, gravier compris.",
    ch: 210, masse: 1300, L: 3.9, l: 1.77, h: 1.365, emp: 2.48, roue: 0.305, grip: 0.95, scx: 0.76, visuel: { carrosserie: "compacte", couleur: 0xb3141c, jantes: 0xdfe2e6, aileron: true },
    plus: { doubleEmbrayage: false, turbo: { boost: 1.0, tempsReponse: 0.45, seuilRpm: 2700, voix: 2.5 }, reservoir: 57, ralenti: 850, zoneRouge: 6500, rupteur: 6900, rapports: [3.50, 2.18, 1.52, 1.16, 0.92], finale: 3.11,
      couple: [[0, 120], [1000, 150], [1900, 234], [3500, 300], [4600, 284.3], [5750, 256.5], [6900, 205.2], [7200, 115.4]] } },
  { ref: "SUPERCAR", id: "raiden", nom: "Raiden V6", categorie: "Supercar", architecture: "V6 3.0 atmo • Propulsion", description: "1990 : la supercar qui démarre tous les matins. Coque en aluminium, V6 qui grimpe à 8 000 tours et visibilité de chasseur.",
    ch: 274, masse: 1370, L: 4.43, l: 1.81, h: 1.17, emp: 2.53, roue: 0.323, grip: 0.93, scx: 0.6, visuel: { carrosserie: "supercar", couleur: 0xb8161e, jantes: 0xb4bcc8 },
    plus: { appuiAero: 0.1, doubleEmbrayage: false, turbo: undefined, reservoir: 70, autobloquant: 30, ralenti: 850, zoneRouge: 8000, rupteur: 8200, rapports: [3.07, 1.73, 1.23, 0.97, 0.77], finale: 4.06, passagers: 1, emport: PETIT,
      couple: [[0, 113.6], [1000, 176.1], [3000, 241.4], [5400, 284], [6200, 274.7], [7100, 271], [8200, 216.8], [8500, 122]] } },
  // --- Hybrides : `couple` est celui de l'ensemble, `hybride` la répartition entre les deux moteurs
  { ref: "GTI", id: "shizuku", nom: "Shizuku V 2.0", categorie: "Compacte", architecture: "4 cyl 2.0 Atkinson hybride • Traction", description: "La goutte d'eau : profil en flèche, feux en crochet et ligne rouge d'une aile à l'autre. En ville, elle roule à l'électricité.",
    ch: 196, masse: 1455, L: 4.60, l: 1.78, h: 1.42, emp: 2.75, roue: 0.339, grip: 0.9, scx: 0.6, visuel: { carrosserie: "compacte", couleur: 0x9aa9b5, jantes: 0x22252a },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, reservoir: 43, autobloquant: 8, ralenti: 900, zoneRouge: 5600, rupteur: 6000, consoSpecifique: 220, emport: FAMILIALE,
      hybride: { kW: 83, thermiqueKW: 112, coupleNm: 350, reduction: 7, batterieWh: 910, batterieKW: 32, seuilVe: 115, boutonVe: 60 },
      couple: [[0, 120], [1000, 190], [2000, 228], [3500, 242], [5600, 245.8], [6000, 224], [6300, 130]] } },
  { ref: "GTI", id: "shizuku_r", nom: "Shizuku V Rechargeable", categorie: "Compacte", architecture: "4 cyl 2.0 Atkinson hybride rechargeable • Traction", description: "La même flèche, avec une prise : 13,6 kWh, une soixantaine de kilomètres sans essence et 223 ch quand les deux moteurs poussent. Branchez-la aux stations, ou rechargez en roulant.",
    ch: 223, masse: 1590, L: 4.60, l: 1.782, h: 1.43, emp: 2.75, roue: 0.339, grip: 0.9, scx: 0.6, visuel: { carrosserie: "compacte", couleur: 0xd2a21c, jantes: 0x22252a },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, reservoir: 40, autobloquant: 8, ralenti: 900, zoneRouge: 5600, rupteur: 6000, consoSpecifique: 220, emport: { tailleMax: "L", emplacements: 4, poidsMaxKg: 280 }, prix: 44_900,
      hybride: { kW: 120, thermiqueKW: 112, coupleNm: 450, reduction: 7, batterieWh: 13_600, batterieKW: 52, seuilVe: 115, boutonVe: 135,
        prise: { kW: 105, recupKW: 85, appelKW: 32, reserve: 0.2, reprise: 0.26, jusqua: 0.8, chargeKW: 16, tamponWh: 910 } },
      couple: [[0, 137], [1000, 216], [2000, 259], [3500, 275], [5600, 279.7], [6000, 255], [6300, 148]] } },
  { ref: "GTI", id: "shizuku2", nom: "Shizuku II 1.5", categorie: "Compacte", architecture: "4 cyl 1.5 Atkinson hybride • Traction", description: "2004 : la première à en faire une habitude. Arche unique du nez au becquet, double vitre arrière et compteur au milieu : tous les chauffeurs de taxi l'ont eue.",
    ch: 113, masse: 1300, L: 4.45, l: 1.725, h: 1.49, emp: 2.70, roue: 0.31, grip: 0.86, scx: 0.58, visuel: { carrosserie: "compacte", couleur: 0xb4bfb7, jantes: ALU },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, reservoir: 45, autobloquant: 8, ralenti: 950, zoneRouge: 5000, rupteur: 5400, consoSpecifique: 232, emport: FAMILIALE, prix: 24_500,
      hybride: { kW: 50, thermiqueKW: 57, coupleNm: 250, reduction: 7, batterieWh: 1310, batterieKW: 21, seuilVe: 70, boutonVe: 50 },
      couple: [[0, 77.4], [1000, 122.7], [2000, 147.3], [3500, 156.3], [5000, 158.7], [5400, 144.6], [5700, 84.1]] } },
  { ref: "GTI", id: "shizuku3", nom: "Shizuku III 1.8", categorie: "Compacte", architecture: "4 cyl 1.8 Atkinson hybride • Traction", description: "2009 : la même arche aux arêtes plus vives, 1.8 plus calme sur autoroute et trois modes de conduite. Increvable, elle a fait le tour du compteur en taxi.",
    ch: 136, masse: 1395, L: 4.46, l: 1.745, h: 1.49, emp: 2.70, roue: 0.317, grip: 0.86, scx: 0.56, visuel: { carrosserie: "compacte", couleur: 0xe9eae6, jantes: ALU },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, reservoir: 45, autobloquant: 8, ralenti: 950, zoneRouge: 5200, rupteur: 5600, consoSpecifique: 222, emport: FAMILIALE, prix: 26_500,
      hybride: { kW: 60, thermiqueKW: 73, coupleNm: 235, reduction: 7, batterieWh: 1310, batterieKW: 27, seuilVe: 74, boutonVe: 50 },
      couple: [[0, 89.6], [1000, 142], [2000, 170.5], [3500, 180.9], [5200, 183.7], [5600, 167.4], [5900, 97.4]] } },
  { ref: "GTI", id: "yamaneko", nom: "Yamaneko 2.0", categorie: "SUV", architecture: "4 cyl 2.0 Atkinson hybride • Traction", description: "Le chat sauvage des villes : coupé surélevé, hanches marquées et feux en boomerang. Silencieux au démarrage.",
    ch: 184, masse: 1485, L: 4.39, l: 1.80, h: 1.56, emp: 2.64, roue: 0.345, grip: 0.9, visuel: { carrosserie: "suv", couleur: 0x1f8a86, jantes: ANTHRACITE },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, reservoir: 43, autobloquant: 8, ralenti: 900, zoneRouge: 5600, rupteur: 6000, consoSpecifique: 222, emport: FAMILIALE,
      hybride: { kW: 80, thermiqueKW: 112, coupleNm: 345, reduction: 7, batterieWh: 910, batterieKW: 24, seuilVe: 110, boutonVe: 60 },
      couple: [[0, 112], [1000, 178], [2000, 214], [3500, 228], [5600, 230.8], [6000, 210], [6300, 120]] } },
  { ref: "GTI", id: "kotori", nom: "Kotori 1.5", categorie: "Citadine", architecture: "3 cyl 1.5 Atkinson hybride • Traction", description: "Le petit oiseau des villes : elle quitte le trottoir sans un bruit et boude les pompes. Reine de l'éco-conduite.",
    ch: 116, masse: 1125, L: 3.94, l: 1.745, h: 1.5, emp: 2.56, roue: 0.31, grip: 0.88, scx: 0.64, visuel: { carrosserie: "citadine", couleur: 0xb8202a, jantes: ALU },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, autobloquant: 8, ralenti: 950, zoneRouge: 5500, rupteur: 5900, reservoir: 36, consoSpecifique: 206,
      hybride: { kW: 59, thermiqueKW: 68, coupleNm: 215, reduction: 7, batterieWh: 760, batterieKW: 20, seuilVe: 125, boutonVe: 60 },
      couple: [[0, 74.1], [1000, 115.5], [2000, 137.8], [3500, 145.9], [5500, 148.1], [5900, 134.8], [6200, 78.5]] } },
  { ref: "GTI", id: "minato", nom: "Minato Break 1.8", categorie: "Taxi", architecture: "4 cyl 1.8 Atkinson hybride • Traction", description: "Le break que les taxis usent jusqu'à la corde : coffre long, moteur feutré, un plein pour la semaine. Courses payées 25 % de plus.",
    ch: 140, masse: 1410, L: 4.65, l: 1.79, h: 1.435, emp: 2.7, roue: 0.316, grip: 0.88, scx: 0.62, visuel: { carrosserie: "break", couleur: 0xe4e7ea, jantes: ALU, taxi: true },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, autobloquant: 8, ralenti: 950, zoneRouge: 5200, rupteur: 5600, reservoir: 43, consoSpecifique: 220, emport: BREAK, passagers: 4,
      hybride: { kW: 70, thermiqueKW: 72, coupleNm: 260, reduction: 7, batterieWh: 910, batterieKW: 31, seuilVe: 115, boutonVe: 60 },
      couple: [[0, 94.5], [1000, 147.5], [2000, 175.9], [3500, 186.3], [5200, 189.1], [5600, 172.1], [5900, 100.2]] } },
  { ref: "GTI", id: "hayama", nom: "Hayama 2.5", categorie: "SUV", architecture: "4 cyl 2.5 Atkinson hybride • Traction", description: "Le grand familial des hybrides : arêtes franches, coffre de vacances et 218 ch qui restent polis.",
    ch: 218, masse: 1620, L: 4.6, l: 1.855, h: 1.685, emp: 2.69, roue: 0.36, grip: 0.88, scx: 0.83, visuel: { carrosserie: "suv", couleur: 0x5b6b73, jantes: ANTHRACITE },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, autobloquant: 8, ralenti: 950, zoneRouge: 5700, rupteur: 6100, reservoir: 55, consoSpecifique: 220, emport: BREAK,
      hybride: { kW: 88, thermiqueKW: 131, coupleNm: 365, reduction: 7, batterieWh: 1100, batterieKW: 32, seuilVe: 120, boutonVe: 60 },
      couple: [[0, 134.3], [1000, 209.5], [2000, 249.8], [3500, 264.6], [5700, 268.6], [6100, 244.4], [6400, 142.4]] } },
  { ref: "GTI", id: "kazoku", nom: "Kazoku 7", categorie: "Familiale", architecture: "4 cyl 1.8 Atkinson hybride • Traction", description: "Sept places et le silence d'une bibliothèque : la préférée des chauffeurs qui comptent leurs pleins.",
    ch: 136, masse: 1530, L: 4.645, l: 1.775, h: 1.575, emp: 2.78, roue: 0.326, grip: 0.88, scx: 0.68, visuel: { carrosserie: "monospace", couleur: 0x8c98a4, jantes: ALU },
    plus: { doubleEmbrayage: false, turbo: undefined, adherenceTerre: undefined, autobloquant: 8, ralenti: 950, zoneRouge: 5200, rupteur: 5600, reservoir: 45, consoSpecifique: 220, emport: BREAK, passagers: 6,
      hybride: { kW: 60, thermiqueKW: 73, coupleNm: 270, reduction: 7, batterieWh: 1000, batterieKW: 27, seuilVe: 75, boutonVe: 45 },
      couple: [[0, 91.8], [1000, 143.3], [2000, 170.8], [3500, 180.9], [5200, 183.7], [5600, 167.2], [5900, 97.4]] } },
  { ref: "BERLINE_L6", id: "m4", nom: "Isar Coupé 510", categorie: "Coupé", architecture: "6 cyl ligne 3.0 biturbo • Propulsion", description: "510 ch, train avant tranchant et arrière prêt à dériver.",
    ch: 510, masse: 1650, L: 4.79, l: 1.89, h: 1.39, emp: 2.86, grip: 1.1, finale: 0.9, visuel: { carrosserie: "coupe", couleur: 0x3fa35b, aileron: true, jantes: NOIR }, plus: { appuiAero: 0.5 } },
  { ref: "RALLYE", id: "godai", nom: "Godai 570", categorie: "Coupé", architecture: "V6 3.8 biturbo • Intégrale", description: "La tueuse de supercars : intégrale savante et 570 ch.",
    ch: 570, masse: 1720, L: 4.71, l: 1.90, h: 1.37, emp: 2.78, roue: 0.345, grip: 1.12, finale: 0.84, visuel: { carrosserie: "coupe", couleur: 0x8a93a3, aileron: true, jantes: NOIR }, plus: { appuiAero: 0.9, adherenceTerre: undefined } },
  { ref: "MUSCLE_V8", id: "gransport", nom: "Dodici 800", categorie: "GT", architecture: "V12 6.5 atmo • Propulsion", description: "Grand tourisme à moteur avant et 800 ch chantants. Traverser l'île d'une traite.",
    ch: 800, masse: 1630, L: 4.66, l: 1.97, h: 1.28, scx: 0.83, emp: 2.72, regime: 1.22, grip: 1.14, finale: 0.88, visuel: { carrosserie: "coupe", couleur: 0xa3121f, jantes: ALU }, plus: { appuiAero: 0.9, emport: PETIT, passagers: 1 } },
  { ref: "MUSCLE_V8", id: "sterling", nom: "Sterling V8", categorie: "GT", architecture: "V8 4.0 biturbo • Propulsion", description: "L'élégance britannique avec la voix d'un orage.",
    ch: 535, masse: 1605, L: 4.465, l: 1.942, h: 1.273, emp: 2.704, grip: 1.08, finale: 0.9, visuel: { carrosserie: "coupe", couleur: 0x1f5c3e, jantes: NOIR }, plus: { emport: PETIT, passagers: 1 } },
  { ref: "MUSCLE_V8", id: "bramwell_s", nom: "Bramwell S", categorie: "Sportive", architecture: "V8 4.0 biturbo • Propulsion", description: "Coupé deux places aux ailes musclées : V8 4.0 biturbo de 680 ch et 800 N·m, capot ajouré, becquet arrière et quatre sorties rageuses.",
    ch: 680, masse: 1670, L: 4.495, l: 1.980, h: 1.275, emp: 2.705, roue: 0.348, grip: 1.12, finale: 0.92, scx: 0.72, visuel: { carrosserie: "coupe", couleur: 0x8e969e, aileron: true, jantes: 0x22252a },
    plus: { prix: 225000, reservoir: 73, ralenti: 680, zoneRouge: 6800, rupteur: 7000, appuiAero: 0.22, turbo: { boost: 1.2, tempsReponse: 0.26, seuilRpm: 1900 }, emport: PETIT, passagers: 1 } },
  { ref: "MUSCLE_V8", id: "belgrave", nom: "Belgrave GT", categorie: "GT", architecture: "V8 4.0 biturbo • Propulsion", description: "Grand coupé 2+2 à l'interminable capot : V8 4.0 biturbo de 680 ch et 800 N·m, habitacle cuir et souffle souverain.",
    ch: 680, masse: 1788, L: 4.725, l: 1.980, h: 1.295, emp: 2.805, roue: 0.350, grip: 1.09, finale: 0.90, scx: 0.72, visuel: { carrosserie: "coupe", couleur: 0x0f4938, jantes: 0xc4cad2 },
    plus: { prix: 240000, reservoir: 78, ralenti: 650, zoneRouge: 6800, rupteur: 7100, appuiAero: 0.08, turbo: { boost: 1.1, tempsReponse: 0.28, seuilRpm: 1950 }, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 110 }, passagers: 3 } },
  // --- Muscle
  { ref: "MUSCLE_V8", id: "vipere", nom: "Vandale 717", categorie: "Muscle", architecture: "V8 6.2 compresseur • Propulsion", description: "717 ch sur les roues arrière. Doser l'accélérateur n'est pas facultatif.",
    ch: 717, masse: 1995, L: 5.027, l: 1.923, h: 1.461, scx: 0.923, emp: 2.946, roue: 0.355, grip: 1.05, finale: 0.8, visuel: { carrosserie: "muscle", couleur: 0x583a8a, bandes: NOIR, aileron: true, jantes: NOIR } },
  { ref: "MUSCLE_V8", id: "stingray", nom: "Kestrel V8", categorie: "Muscle", architecture: "V8 5.5 atmo vilebrequin plat • Propulsion", description: "Sportive américaine à moteur hurleur : 8 600 tr/min et un appétit de circuit.",
    ch: 670, masse: 1560, L: 4.69, l: 2.025, h: 1.234, scx: 0.98, emp: 2.723, regime: 1.19, grip: 1.12, visuel: { carrosserie: "muscle", couleur: 0xe6b422, jantes: NOIR }, plus: { cgArriere: 1.36, emport: PETIT, passagers: 1 } },
  // --- Petites sportives
  { ref: "GTI", id: "gti7", nom: "Tarn Sport 220", categorie: "Compacte", architecture: "4 cyl 2.0 Turbo • Traction", description: "La sportive de tous les jours : 220 ch, 350 N·m dès 1 500 tr/min, double embrayage, liseré rouge et sièges écossais.",
    ch: 220, masse: 1370, L: 4.27, l: 1.80, h: 1.44, emp: 2.63, roue: 0.318, visuel: { carrosserie: "compacte", couleur: 0xf2f3f4, jantes: 0x3a3e46, signature: "gti7" },
    plus: { doubleEmbrayage: true, reservoir: 50, autobloquant: 30, zoneRouge: 6200, rupteur: 6600,
      couple: [[0, 95], [1000, 190], [1500, 350], [3000, 350], [4400, 350], [5300, 291], [6200, 249], [6700, 170]] } },
  // Garde l'id de l'ancienne compacte de 260 ch : les parties enregistrées et leurs préparations restent valables.
  { ref: "RALLYE", id: "gti", nom: "Tarn X 320", categorie: "Compacte", architecture: "4 cyl 2.0 Turbo 320 ch • Intégrale", description: "La grande sœur de la Sport 220 : 320 ch, 420 N·m, quatre roues motrices, quatre sorties d'échappement. Rapide par tous les temps.",
    ch: 320, masse: 1550, L: 4.29, l: 1.79, h: 1.46, emp: 2.63, roue: 0.322, cg: 0.50, scx: 0.70, visuel: { carrosserie: "compacte", couleur: 0x1f4fb0, jantes: 0x3a3e46 },
    plus: { doubleEmbrayage: true, reservoir: 55, autobloquant: 60, adherenceTerre: undefined, zoneRouge: 6500, rupteur: 6900, turbo: { boost: 0.7, tempsReponse: 0.32, seuilRpm: 2000 },
      couple: [[0, 110], [1000, 210], [1600, 330], [2100, 420], [3500, 420], [5350, 420], [6000, 370], [6500, 335], [7000, 220]] } },
  { ref: "GTI", id: "s16", nom: "Griffe 16S", categorie: "Citadine", architecture: "4 cyl 2.0 16S atmo • Traction", description: "La petite lionne : 137 ch, une tonne et un train arrière qui aide à tourner quand on lève le pied.",
    ch: 137, masse: 1050, L: 3.84, l: 1.67, h: 1.43, emp: 2.44, roue: 0.29, grip: 0.92, scx: 0.67, visuel: { carrosserie: "citadine", couleur: 0x86abc2, jantes: ALU, signature: "s16" },
    plus: { doubleEmbrayage: false, turbo: undefined, reservoir: 50, autobloquant: 8, zoneRouge: 6500, rupteur: 6900, emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 120 },
      couple: [[0, 70], [1000, 118], [2000, 158], [3000, 176], [4100, 190], [5000, 181], [6000, 160.4], [6600, 138], [7000, 90]] } },
  { ref: "CITADINE", id: "swift", nom: "Tsubame 1.6", categorie: "Citadine", architecture: "4 cyl 1.6 atmo • Traction", description: "136 ch à 6 900 tr/min pour 1 040 kg : il faut la cravacher, et c'est tout le plaisir.",
    ch: 136, masse: 1040, L: 3.89, l: 1.70, h: 1.51, emp: 2.43, roue: 0.30, grip: 1.05, scx: 0.79, visuel: { carrosserie: "citadine", couleur: 0xf0c419, jantes: ANTHRACITE, signature: "swift" },
    plus: { turbo: undefined, reservoir: 42, zoneRouge: 7000, rupteur: 7300, rapports: [3.62, 2.21, 1.56, 1.22, 1.0, 0.81], emport: { tailleMax: "M", emplacements: 3, poidsMaxKg: 110 },
      couple: [[0, 58], [1000, 98], [2000, 130], [3000, 147], [4400, 160], [5500, 152], [6900, 138.4], [7300, 115], [7600, 70]] } },
  { ref: "COUPE", id: "mx", nom: "Soyo 1.6", categorie: "Cabriolet", architecture: "4 cyl 1.6 16S • Propulsion", description: "Phares escamotables, 955 kg, boîte courte et capote pliée : le sourire à 80 km/h.",
    ch: 115, masse: 955, L: 3.98, l: 1.68, h: 1.23, emp: 2.27, roue: 0.29, grip: 0.92, scx: 0.79, visuel: { carrosserie: "cabriolet", couleur: 0xc0202a, jantes: ALU, signature: "mx" },
    plus: { reservoir: 45, zoneRouge: 7000, rupteur: 7200, emport: PETIT, passagers: 1, rapports: [3.14, 1.89, 1.33, 1.0, 0.81],
      couple: [[0, 52], [1000, 88], [2000, 112], [3000, 122], [4000, 128], [5500, 135], [6500, 124.3], [7000, 108], [7400, 70]] } },
  // --- Taxis : courses majorées
  { ref: "BERLINE_L6", id: "taxi_diesel", nom: "Kontor Diesel Taxi", categorie: "Taxi", architecture: "4 cyl 2.0 Turbo Diesel • Propulsion", description: "Un demi-million de kilomètres et toujours prête : 136 ch tranquilles, confort moelleux, courses payées 25 % de plus.",
    ch: 136, masse: 1690, L: 4.868, l: 1.854, h: 1.471, emp: 2.874, grip: 0.92, visuel: { carrosserie: "berline", couleur: BLANC, jantes: ALU, taxi: true }, plus: { emport: FAMILIALE, passagers: 4, reservoir: 66 } },
  { ref: "VOITURE_ELEC", id: "taxi_elec", nom: "Elek Taxi", categorie: "Taxi", architecture: "Électrique 204 ch • Propulsion", description: "Silence à bord et couple immédiat : les clients notent bien. Courses payées 25 % de plus.",
    ch: 204, masse: 1940, L: 4.80, l: 1.87, h: 1.47, emp: 2.92, roue: 0.335, finale: 1.4, grip: 0.92, scx: 0.62, visuel: { carrosserie: "berline", couleur: 0x20262e, jantes: ALU, taxi: true }, plus: { transmission: "propulsion", reservoir: 77, emport: FAMILIALE, passagers: 4 } },
  // --- Berlines
  { ref: "BERLINE_L6", id: "ambassade", nom: "Kontor 197", categorie: "Berline", architecture: "4 cyl 2.0 Turbo • Propulsion", description: "La berline des taxis : silencieuse, douce, clients ravis.",
    ch: 197, masse: 1680, L: 4.88, l: 1.85, h: 1.46, emp: 2.94, grip: 0.94, finale: 1.02, visuel: { carrosserie: "berline", couleur: 0x1c2028, jantes: ALU }, plus: { emport: FAMILIALE } },
  { ref: "BERLINE_L6", id: "quadri", nom: "Fortuna V6", categorie: "Berline", architecture: "V6 2.9 biturbo • Propulsion", description: "Berline italienne de 510 ch, direction ultra-rapide.",
    ch: 510, masse: 1620, L: 4.64, l: 1.86, h: 1.43, emp: 2.82, grip: 1.08, finale: 0.92, visuel: { carrosserie: "berline", couleur: 0x8f1720, jantes: ANTHRACITE }, plus: { braquage: 0.62 } },
  { ref: "VOITURE_ELEC", id: "plaid", nom: "Foudre Triphase", categorie: "Électrique", architecture: "Trimoteur 1020 ch • Intégrale", description: "Berline familiale plus rapide qu'une supercar. Accrochez les passagers.",
    ch: 1020, masse: 2160, L: 4.97, l: 1.96, h: 1.43, emp: 2.96, roue: 0.35, finale: 0.78, grip: 1.12, visuel: { carrosserie: "berline", couleur: 0xa3121f, jantes: NOIR }, plus: { reservoir: 95, emport: FAMILIALE } },
  { ref: "VOITURE_ELEC", id: "eclair_sr", nom: "Arc Propulsion", categorie: "Électrique", architecture: "Électrique 283 ch • Propulsion", description: "La version sage : un seul moteur, plus légère, la plus sobre de la gamme.",
    ch: 283, masse: 1765, L: 4.72, l: 1.86, h: 1.44, emp: 2.875, roue: 0.335, finale: 1.12, grip: 0.95, visuel: { carrosserie: "berline", couleur: 0x2c5fa8, jantes: 0x9aa2ad }, plus: { transmission: "propulsion", reservoir: 60, emport: FAMILIALE } },
  { ref: "VOITURE_ELEC", id: "arc_perf", nom: "Arc Performance", categorie: "Électrique", architecture: "Bimoteur électrique 535 ch • Intégrale", description: "La berline restylée en version affûtée : deux moteurs, jantes de 20 pouces plus larges à l'arrière, étriers rouges, châssis ferme à amortissement piloté et becquet.",
    ch: 535, masse: 1851, L: 4.72, l: 1.85, h: 1.43, emp: 2.875, roue: 0.336, finale: 1.5, grip: 1.04, scx: 0.5, cg: 0.43, visuel: { carrosserie: "berline", couleur: 0xe9ecf0, jantes: 0x1a1c21 }, plus: { reservoir: 79, zoneRouge: 21000, rupteur: 22000, emport: FAMILIALE, prix: 57_490 } },
  { ref: "VOITURE_ELEC", id: "eclair_y", nom: "Arc Cross", categorie: "Électrique", architecture: "Électrique 384 ch • Intégrale", description: "Crossover familial : pavillon vitré, coffre géant et relances de sportive.",
    ch: 384, masse: 1995, L: 4.77, l: 1.92, h: 1.62, emp: 2.89, roue: 0.355, finale: 1.05, grip: 0.98, scx: 0.62, visuel: { carrosserie: "suv", couleur: 0xb9c0c8, jantes: NOIR }, plus: { reservoir: 78, emport: BREAK } },
  { ref: "VOITURE_ELEC", id: "foudre_x", nom: "Foudre Cross", categorie: "Électrique", architecture: "Trimoteur électrique 1020 ch • Intégrale", description: "Grand SUV familial de 2,5 tonnes qui laisse les supercars au feu vert.",
    ch: 1020, masse: 2455, L: 5.04, l: 2.00, h: 1.68, emp: 2.965, roue: 0.375, finale: 0.84, grip: 1.08, scx: 0.68, visuel: { carrosserie: "suv", couleur: 0x1d232c, jantes: ANTHRACITE }, plus: { reservoir: 95, emport: BREAK, passagers: 5 } },
  { ref: "VOITURE_ELEC", id: "monolithe", nom: "Monolithe", categorie: "Électrique", architecture: "Trimoteur électrique 845 ch • Intégrale", description: "Pick-up en tôle d'acier brut, tout en plans et en arêtes : 3,1 tonnes, 0 à 100 en moins de 3 secondes.",
    ch: 845, masse: 3100, L: 5.68, l: 2.03, h: 1.79, emp: 3.64, roue: 0.44, finale: 1.0, grip: 1.02, scx: 1.0, cg: 0.62, visuel: { carrosserie: "pickup", couleur: 0xa9adb1, jantes: NOIR }, plus: { reservoir: 123, emport: BENNE } },
  { ref: "VOITURE_ELEC", id: "eclair_roadster", nom: "Éclair", categorie: "Électrique", architecture: "Électrique 292 ch • Propulsion", description: "Le petit roadster qui a tout lancé : 1 300 kg, deux places, cheveux au vent et silence.",
    ch: 292, masse: 1305, L: 3.95, l: 1.80, h: 1.13, emp: 2.35, roue: 0.305, finale: 1.1, grip: 1.05, scx: 0.62, visuel: { carrosserie: "cabriolet", couleur: 0xb3202a, jantes: 0xb9bec6 }, plus: { transmission: "propulsion", reservoir: 53, passagers: 1 } },
  { ref: "VOITURE_ELEC", id: "eclair_r2", nom: "Éclair II", categorie: "Hypercar", architecture: "Bimoteur électrique arrière 1360 ch • Propulsion", description: "Le retour du roadster, en avance sur sa sortie : un coin tendu, bulle de verre noir et 1 360 ch sur les seules roues arrière.",
    ch: 1360, masse: 1700, L: 4.62, l: 2.00, h: 1.15, emp: 2.825, roue: 0.345, finale: 0.70, grip: 1.24, scx: 0.52, cg: 0.38, visuel: { carrosserie: "supercar", couleur: 0xa80f1c, jantes: NOIR }, plus: { transmission: "propulsion", reservoir: 100, appuiAero: 0.9, passagers: 1 } },
  // --- Breaks, monospaces, SUV
  { ref: "RALLYE", id: "avant_rs", nom: "Basalt Break 600", categorie: "Familiale", architecture: "V8 4.0 biturbo • Intégrale", description: "Un déménagement à 280 km/h : V8 biturbo de 600 ch, quatre roues motrices, ailes élargies et coffre immense.",
    ch: 600, masse: 2070, L: 4.99, l: 1.95, h: 1.48, emp: 2.93, roue: 0.36, grip: 1.08, finale: 0.84, visuel: { carrosserie: "break", couleur: 0x7b838e, jantes: NOIR }, plus: { adherenceTerre: undefined, reservoir: 73, emport: BREAK } },
  { ref: "BERLINE_L6", id: "fjord", nom: "Fjord Break 2.3", categorie: "Familiale", architecture: "4 cyl 2.3 • Propulsion", description: "La brique suédoise : increvable, carrée, coffre sans fin.",
    ch: 131, masse: 1340, L: 4.79, l: 1.71, h: 1.46, emp: 2.65, roue: 0.315, regime: 0.88, grip: 0.86, scx: 0.92, visuel: { carrosserie: "break", couleur: 0xb9aa84, jantes: ALU }, plus: { emport: BREAK } },
  { ref: "GTI", id: "tribu", nom: "Tribu 7", categorie: "Familiale", architecture: "4 cyl 1.5 Turbo • Traction", description: "Monospace spacieux : groupes de taxi et gros colis bienvenus.",
    ch: 160, masse: 1610, L: 4.527, l: 1.829, h: 1.659, emp: 2.786, roue: 0.33, grip: 0.86, visuel: { carrosserie: "monospace", couleur: 0x4d6f9e, jantes: ALU }, plus: { emport: BREAK, reservoir: 58, passagers: 5 } },
  { ref: "RALLYE", id: "massif", nom: "Bergen 4×4", categorie: "SUV", architecture: "4 cyl 2.0 Turbo • Intégrale", description: "SUV familial à l'aise sur les pistes de l'île comme en ville.",
    ch: 218, masse: 1690, L: 4.486, l: 1.839, h: 1.643, emp: 2.681, roue: 0.355, grip: 0.9, visuel: { carrosserie: "suv", couleur: 0x365a66, jantes: ALU }, plus: { emport: BREAK, reservoir: 60 } },
  { ref: "QUATRE4", id: "urus", nom: "Bisonte V8", categorie: "SUV", architecture: "V8 4.0 biturbo • Intégrale", description: "2,2 tonnes et 650 ch : l'absurde rendu très rapide.",
    ch: 650, masse: 2200, L: 5.10, l: 2.00, h: 1.66, emp: 3.00, roue: 0.385, regime: 1.08, grip: 1.18, finale: 0.70, scx: 1.05, visuel: { carrosserie: "suv", couleur: 0xe6b422, jantes: NOIR }, plus: { adherenceTerre: 0.25, emport: BREAK } },
  // --- Tout-terrain et utilitaires
  { ref: "QUATRE4", id: "mulet", nom: "Mulet 4×4", categorie: "4×4", architecture: "4 cyl 1.5 • Intégrale", description: "Petit franchisseur léger : passe où les autres renoncent.",
    ch: 102, masse: 1110, L: 3.48, l: 1.645, h: 1.725, emp: 2.25, roue: 0.345, grip: 0.98, scx: 1.05, visuel: { carrosserie: "4x4", couleur: 0xb9c94a, jantes: 0x4d5158 }, plus: { raideurAvant: 24500, raideurArriere: 25500, amortAvant: 3500, amortArriere: 3650, barreAvant: 17500, barreArriere: 10500, reservoir: 40, emport: { tailleMax: "L", emplacements: 4, poidsMaxKg: 230 } } },
  { ref: "QUATRE4", id: "baroudeur", nom: "Mesa Désert", categorie: "Utilitaire", architecture: "4 cyl 2.0 biturbo diesel • Intégrale", description: "Benne d'une tonne et transmission 4×4 : le roi des livraisons de montagne.",
    ch: 213, masse: 2130, L: 5.363, l: 2.028, h: 1.873, emp: 3.22, finale: 1.2, scx: 1.3, visuel: { carrosserie: "pickup", couleur: 0x2f5f9a, jantes: ANTHRACITE }, plus: { emport: BENNE } },
  { ref: "QUATRE4", id: "colosse", nom: "Colosse V8", categorie: "Utilitaire", architecture: "V8 5.2 compresseur 700 ch • Intégrale", description: "Pick-up de désert : débattements géants, sauts recommandés.",
    ch: 700, masse: 2650, L: 5.908, l: 2.2, h: 2.04, emp: 3.691, roue: 0.45, regime: 1.05, finale: 0.78, scx: 1.55, visuel: { carrosserie: "pickup", couleur: 0xf26419, bandes: NOIR, jantes: NOIR }, plus: { reservoir: 125, emport: BENNE } },
  { ref: "CITADINE", id: "facteur", nom: "Facteur 1.5", categorie: "Utilitaire", architecture: "4 cyl 1.5 turbo diesel • Traction", description: "La fourgonnette des artisans : sobre, maniable, 3 m³.",
    ch: 102, masse: 1390, L: 4.282, l: 1.829, h: 1.805, emp: 2.697, roue: 0.32, finale: 1.15, scx: 0.98, visuel: { carrosserie: "fourgon", couleur: 0xe6b422, jantes: 0x8d96a3 }, plus: { reservoir: 50, emport: UTILITAIRE, passagers: 1 } },
  { ref: "BERLINE_L6", id: "atelier", nom: "Kasten 2.2", categorie: "Utilitaire", architecture: "4 cyl 2.2 turbo diesel • Propulsion", description: "Le plus grand volume du catalogue. Prend le vent, pas les virages.",
    ch: 170, masse: 2180, L: 5.531, l: 2.059, h: 2.55, emp: 3.3, roue: 0.35, finale: 1.35, grip: 0.84, scx: 1.45, cg: 0.80, visuel: { carrosserie: "fourgon", couleur: BLANC, jantes: 0x8d96a3 }, plus: { reservoir: 80, emport: { tailleMax: "XL", emplacements: 18, poidsMaxKg: 1300 }, passagers: 2 } },
  { ref: "CITADINE", id: "emissaire", nom: "Émissaire 2.0", categorie: "Utilitaire", architecture: "4 cyl 2.0 turbo diesel • Traction", description: "Le fourgon compact du réseau AD : 5,3 m³ de pièces à livrer, 145 ch et 340 N·m pour ne jamais être en retard.",
    ch: 145, masse: 1750, L: 4.98, l: 1.92, h: 1.9, emp: 3.275, roue: 0.343, finale: 1.15, scx: 1.05, cg: 0.72, visuel: { carrosserie: "fourgon", couleur: BLANC, jantes: 0x9aa2ac }, plus: { reservoir: 69, emport: { tailleMax: "XL", emplacements: 15, poidsMaxKg: 1100 }, passagers: 2 } },
  { ref: "VOITURE_ELEC", id: "emissaire_elec", nom: "Émissaire électrique", categorie: "Utilitaire", architecture: "Électrique 136 ch • Traction", description: "Le même fourgon AD sans bruit ni fumée : batterie de 75 kWh, couple immédiat et 130 km/h, pas un de plus.",
    ch: 136, masse: 2050, L: 4.98, l: 1.92, h: 1.9, emp: 3.275, roue: 0.343, finale: 1.5, scx: 1.05, cg: 0.60, visuel: { carrosserie: "fourgon", couleur: BLANC, jantes: 0x9aa2ac }, plus: { transmission: "traction", reservoir: 69, emport: { tailleMax: "XL", emplacements: 15, poidsMaxKg: 1000 }, passagers: 2 } },
  { ref: "CITADINE", id: "musette", nom: "Musette 1.8 D", categorie: "Utilitaire", architecture: "4 cyl 1.8 diesel atmosphérique • Traction", description: "Fourgonnette de 1989 aux couleurs de l'ancienne enseigne AD : 60 ch, 970 kg, increvable et jamais pressée.",
    ch: 60, masse: 970, L: 3.995, l: 1.636, h: 1.801, emp: 2.74, roue: 0.285, finale: 1.25, scx: 0.95, cg: 0.64, visuel: { carrosserie: "fourgon", couleur: 0xf1efe8, jantes: 0xb9bcc0 }, plus: { turbo: undefined, rapports: [3.45, 1.87, 1.28, 0.95, 0.75], marcheArriere: 3.33, finale: 4.08, reservoir: 47, emport: { tailleMax: "XL", emplacements: 9, poidsMaxKg: 550 }, passagers: 1 } },
  // --- Supercars et piste
  { ref: "SUPERCAR", id: "corsaire", nom: "Corsaro V8", categorie: "Supercar", architecture: "V8 3.9 biturbo vilebrequin plat • Propulsion", description: "Berlinette à moteur central, 720 ch et précision de scalpel.",
    ch: 720, masse: 1435, L: 4.611, l: 1.979, h: 1.206, scx: 0.8, emp: 2.65, finale: 0.95, grip: 1.03, visuel: { carrosserie: "supercar", couleur: 0xc92a2a, jantes: ALU }, plus: { appuiAero: 1.25, turbo: { boost: 0.8, tempsReponse: 0.3, seuilRpm: 3000 }, passagers: 1, emport: PETIT } },
  { ref: "SUPERCAR", id: "quaranta", nom: "Quaranta", categorie: "Supercar", architecture: "V8 2.9 biturbo vilebrequin plat • Propulsion", description: "Née en 1987 pour la route et taillée pour la course : 1 235 kg, 478 ch, aucune aide. Les turbos se font attendre, puis tout arrive d'un coup.",
    ch: 478, masse: 1235, L: 4.358, l: 1.97, h: 1.124, scx: 0.72, emp: 2.45, roue: 0.325, regime: 0.87, visuel: { carrosserie: "supercar", couleur: 0xc4121a, aileron: true, jantes: 0xb9bfc8 }, plus: { ralenti: 1000, zoneRouge: 7400, rupteur: 7750, rapports: [2.77, 1.72, 1.23, 0.96, 0.77], finale: 3.35, marcheArriere: 2.6, turbo: { boost: 0.8, tempsReponse: 0.55, seuilRpm: 3600, voix: 3.1, aigu: 0.0035 }, appuiAero: 1.1, reservoir: 120, passagers: 1, emport: { tailleMax: "S", emplacements: 1, poidsMaxKg: 25 }, prix: 400_000 } },
  { ref: "SUPERCAR", id: "belcanto", nom: "Belcanto Targa", categorie: "Supercar", architecture: "V8 3.5 40 soupapes vilebrequin plat • Propulsion", description: "Cinq soupapes par cylindre et 8 500 tr/min : la plus belle voix du parc. Toit noir amovible, six rapports à grille.",
    ch: 380, masse: 1450, L: 4.25, l: 1.90, h: 1.17, scx: 0.66, emp: 2.45, roue: 0.326, regime: 0.955, visuel: { carrosserie: "supercar", couleur: 0xe3b20c, jantes: 0xc3c9d1 }, plus: { couple: [[0, 130], [1500, 235], [3000, 295], [4500, 338], [6000, 363], [7200, 350], [8250, 323], [8600, 285], [8900, 180]], ralenti: 1000, zoneRouge: 8250, rupteur: 8500, rapports: [3.07, 2.16, 1.61, 1.27, 1.03, 0.84], finale: 3.56, marcheArriere: 2.9, turbo: undefined, appuiAero: 0.5, reservoir: 82, passagers: 1, emport: PETIT, prix: 130_000 } },
  { ref: "COUPE", id: "cantata", nom: "Cantata 62", categorie: "Classique", architecture: "V12 3.0 à 60° · 6 carbus • Propulsion", description: "Berlinette de 1962 taillée pour l'endurance : V12 3.0 à six carburateurs double corps, 300 ch à 7 500 tr/min, 294 N·m, 920 kg, essieu arrière rigide et aucune aide.",
    ch: 300, masse: 920, L: 4.325, l: 1.60, h: 1.22, scx: 0.65, emp: 2.40, roue: 0.32, grip: 0.86, visuel: { carrosserie: "classique", couleur: 0xa81018, jantes: 0xc9cfd6 }, plus: { couple: [[0, 110], [1200, 165], [2500, 215], [4000, 260], [5500, 294], [6500, 290], [7500, 281], [7900, 245], [8200, 140]], ralenti: 1050, zoneRouge: 7500, rupteur: 7900, rapports: [2.94, 1.98, 1.45, 1.17, 1.0], marcheArriere: 3.1, finale: 3.22, voie: 1.354, cgHauteur: 0.44, cgArriere: 1.20, raideurAvant: 30000, raideurArriere: 34000, amortAvant: 3060, amortArriere: 3060, barreAvant: 17000, barreArriere: 13000, autobloquant: 45, freinMoteur: 1.05, doubleEmbrayage: false, turbo: undefined, reservoir: 130, consoSpecifique: 280, passagers: 1, emport: PETIT, prix: 2_800_000 } },
  { ref: "SUPERCAR", id: "tempete", nom: "Burrasca V12", categorie: "Supercar", architecture: "V12 6.5 atmo • Intégrale", description: "Lame de rasoir de 770 ch, hurlement à 8 700 tr/min.",
    ch: 770, masse: 1600, L: 4.943, l: 2.098, h: 1.136, scx: 0.786, emp: 2.7, finale: 0.93, grip: 1.04, visuel: { carrosserie: "supercar", couleur: 0x7fb23a, aileron: true, jantes: NOIR }, plus: { transmission: "integrale", appuiAero: 1.6, passagers: 1, emport: { tailleMax: "S", emplacements: 1, poidsMaxKg: 25 } } },
  { ref: "SUPERCAR", id: "absolue", nom: "Absolue W16", categorie: "Hypercar", architecture: "W16 8.0 quadriturbo • Intégrale", description: "1 500 ch. La ligne droite de l'A1 devient trop courte.",
    ch: 1500, masse: 1995, L: 4.544, l: 2.038, h: 1.212, scx: 0.789, emp: 2.711, roue: 0.35, regime: 0.8, finale: 0.70, grip: 1.12, visuel: { carrosserie: "supercar", couleur: 0x1d5bbf, jantes: ALU }, plus: { transmission: "integrale", turbo: { boost: 1.1, tempsReponse: 0.55, seuilRpm: 2400 }, appuiAero: 0.9, reservoir: 100, passagers: 1, emport: { tailleMax: "S", emplacements: 1, poidsMaxKg: 25 } } },
  { ref: "VOITURE_ELEC", id: "nevada", nom: "Bura électrique", categorie: "Hypercar", architecture: "4 moteurs 1914 ch • Intégrale", description: "Un moteur par roue et 0 à 100 en moins de deux secondes.",
    ch: 1914, masse: 2150, L: 4.75, l: 1.99, h: 1.21, emp: 2.75, roue: 0.35, finale: 0.70, grip: 1.24, scx: 0.52, cg: 0.38, visuel: { carrosserie: "supercar", couleur: 0x1a9fa6, aileron: true, jantes: NOIR }, plus: { appuiAero: 1.1, reservoir: 120, coupleEmbrayage: 4500, passagers: 1, emport: { tailleMax: "S", emplacements: 1, poidsMaxKg: 25 } } },
  // Identifiant d'origine conservé : les parties sauvegardées le connaissent.
  { ref: "GT3_RS", id: "endurance", nom: "Boxer Biturbo", categorie: "Sportive", architecture: "Flat-6 3.6 biturbo hybride • Intégrale", description: "La grande routière de la famille : 711 ch, quatre roues motrices, ailes élargies à prises d'air. Tout va très vite, sans jamais hausser le ton.",
    ch: 711, masse: 1725, L: 4.55, l: 1.90, h: 1.30, emp: 2.45, regime: 0.80, finale: 0.98, grip: 1.03, scx: 0.70, visuel: { carrosserie: "gt3rs", couleur: 0x39424e, jantes: ANTHRACITE }, plus: { transmission: "integrale", doubleEmbrayage: true, appuiAero: 0.7, turbo: { boost: 1.0, tempsReponse: 0.16, seuilRpm: 2000 }, freinMoteur: 0.9, reservoir: 63, passagers: 1, emport: PETIT } },
  { ref: "GT3_RS", id: "heritage", nom: "Héritage 4.0", categorie: "Sportive", architecture: "Flat-6 4.0 Atmo • Propulsion", description: "Une sportive des années 90 entièrement refaite à la main : 1 250 kg, six cylindres à plat atmosphérique, carrosserie en carbone et poupe fuyante.",
    ch: 395, masse: 1250, L: 4.25, l: 1.80, h: 1.28, emp: 2.272, roue: 0.325, regime: 0.82, finale: 1.0, grip: 0.88, scx: 0.66, visuel: { carrosserie: "gt3rs", couleur: 0xd98a2b, jantes: ALU }, plus: { appuiAero: 0.15, reservoir: 65, passagers: 1, emport: PETIT } },
];

export const voituresDerivees = (refs: Record<Reference, FicheVoiture>): FicheVoiture[] => [...MODELES, ...COURANTES].map((m) => deriver(refs[m.ref], m));
