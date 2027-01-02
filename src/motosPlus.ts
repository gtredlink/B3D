// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Extension du catalogue motos : mêmes principes que voituresPlus.ts, à partir des 13 motos de référence. */
import { voixDe } from "./audio/voix.ts";
import { monterLigne, type IdLigne } from "./echappements.ts";
import type { FicheMoto, VisuelMoto } from "./motos.ts";

type Reference = "MONO125" | "SUPERMOTARD" | "MONO500" | "ROADSTER" | "TRAIL" | "CUSTOM" | "TRIPLE" | "SUPERSPORT600" | "SPORTIVE" | "R1_CP4" | "PANIGALE_V4" | "GT" | "MOTO_ELEC";

interface Modele {
  ref: Reference;
  id: string; nom: string; categorie: string; architecture: string; description: string;
  ch: number; masse: number;
  regime?: number; finale?: number; grip?: number;
  visuel: Partial<VisuelMoto>;
  /** Ligne d'accessoiriste livrée avec la moto ; masse et couple de la ligne restent ceux de la ligne de série. */
  ligne?: IdLigne;
  plus?: Partial<FicheMoto>;
}

const puissance = (c: FicheMoto["couple"]) => c.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);
const arrondi = (x: number, n = 0) => Math.round(x * 10 ** n) / 10 ** n;

function deriver(b: FicheMoto, m: Modele): FicheMoto {
  // L'équipage compte pour un tiers de la masse roulante : les réglages suivent la masse totale.
  const k = m.regime ?? 1, fc = m.ch / puissance(b.couple) / k, fm = (m.masse + b.pilote) / (b.masse + b.pilote), g = m.grip ?? 1;
  const pneu = (p: FicheMoto["pneuAvant"]) => ({ ...p, mu: arrondi(p.mu * g, 3), chargeRef: Math.round(p.chargeRef * fm) });
  const voix = voixDe(m.architecture, "moto");
  return {
    ...b,
    id: m.id, nom: m.nom, categorie: m.categorie, architecture: m.architecture, description: m.description,
    visuel: { ...b.visuel, ...m.visuel },
    masse: m.masse,
    inertieRoulis: arrondi(b.inertieRoulis * fm, 1), inertieTangage: arrondi(b.inertieTangage * fm, 1), inertieLacet: arrondi(b.inertieLacet * fm, 1),
    raideurAvant: Math.round(b.raideurAvant * fm), raideurArriere: Math.round(b.raideurArriere * fm),
    amortAvant: Math.round(b.amortAvant * fm), amortArriere: Math.round(b.amortArriere * fm),
    couple: b.couple.map(([t, n]) => [Math.round(t * k), arrondi(n * fc, 1)] as const),
    ralenti: Math.round(b.ralenti * Math.sqrt(k)), zoneRouge: Math.round((b.zoneRouge ?? b.rupteur * 0.94) * k), rupteur: Math.round(b.rupteur * k),
    inertieMoteur: arrondi(b.inertieMoteur * Math.sqrt(fc), 4),
    finale: arrondi(b.finale * k * (m.finale ?? 1), 3),
    coupleEmbrayage: Math.round(b.coupleEmbrayage * Math.max(fc, 0.6)),
    freinAvant: Math.round(b.freinAvant * fm * Math.max(1, g)), freinArriere: Math.round(b.freinArriere * fm),
    pneuAvant: pneu(b.pneuAvant), pneuArriere: pneu(b.pneuArriere),
    typeSon: voix.type,
    ...m.plus,
  };
}

/** V-twin 72° de 996 cm³ : boîte, embrayage et inerties communs à toute la famille. */
const V72 = {
  ralenti: 1250, inertieMoteur: 0.027, freinMoteur: 1.15, primaire: 1.811, rapports: [2.733, 2.053, 1.619, 1.333, 1.154, 1.036], coupleEmbrayage: 180, cgHauteur: 0.61, cgArriere: 0.71, consoSpecifique: 275,
} satisfies Partial<FicheMoto>;
/** Deux réglages : l'un garde son souffle jusqu'à 9 000 tr/min, l'autre est plus plein au milieu et finit mille tours plus tôt. */
const V72_LIBRE: FicheMoto["couple"] = [[0, 44], [1500, 68], [2500, 80], [4000, 88], [5000, 92], [6200, 98], [7500, 91], [9000, 78], [9600, 68], [10200, 42]];
const V72_ROND: FicheMoto["couple"] = [[0, 44], [1500, 70], [2500, 82], [4000, 90], [6500, 95], [7300, 93], [8000, 87.5], [8600, 79], [9300, 66], [9900, 40]];

const MODELES: readonly Modele[] = [
  { ref: "MONO125", id: "moineau", nom: "Moineau 250", categorie: "Sportive A2", architecture: "Twin 180° 249 cm³", description: "Petit bicylindre carréné qui grimpe à 13 000 tr/min : l'école du pilotage.", ch: 38, masse: 167, regime: 1.34, finale: 0.746, grip: 1.05, visuel: { couleur: 0x4aa32b, accent: 0x1c2028, jantes: 0x1c2028 }, plus: { couple: [[0, 9], [3000, 14.2], [5500, 18.5], [8000, 22], [10000, 23.5], [11200, 23], [12500, 21.5], [13300, 18], [14200, 8]], ralenti: 1400, zoneRouge: 13000, rupteur: 13600, empattement: 1.40, angleColonne: 0.43, chasse: 0.094, rayonAvant: 0.298, rayonArriere: 0.312, reservoir: 17 } },
  { ref: "MONO125", id: "grillon", nom: "Sora 300", categorie: "Roadster A2", architecture: "Mono 300 cm³", description: "Le gabarit d'une 125, le double de couple. Parfaite en ville.", ch: 31, masse: 146, regime: 1.02, finale: 0.8, visuel: { couleur: 0xf26419, accent: 0x1d2028, jantes: 0x1d2028 }, plus: { scx: 0.43, inertieMoteur: 0.006, freinAvant: 520, freinArriere: 340, rayonAvant: 0.30, rayonArriere: 0.312 } },
  { ref: "SUPERMOTARD", id: "gerboise", nom: "Gerboise 250", categorie: "Tout-terrain", architecture: "Mono 250 cm³", description: "Enduro légère à crampons : le gravier et la terre sont son terrain.", ch: 42, masse: 116, regime: 1.35, finale: 1.12, grip: 0.92, visuel: { couleur: 0x1c4fa3, accent: 0xf4efe2, jantes: 0x1d2028 }, plus: { rapports: [2.42, 1.97, 1.64, 1.39, 1.18, 1.02], scx: 0.55, adherenceTerre: 0.8, empattement: 1.475, angleColonne: 0.47, chasse: 0.115, rayonAvant: 0.36, rayonArriere: 0.34, reservoir: 7.5 } },
  { ref: "SUPERMOTARD", id: "chacal", nom: "Schakal 690", categorie: "Supermotard", architecture: "Mono 690 cm³", description: "Le gros mono qui lève à chaque vitesse. Terreur des épingles.", ch: 74, masse: 160, visuel: { couleur: 0xf3761f, accent: 0x1a1c22, jantes: 0x1a1c22 }, plus: { scx: 0.57, couple: [[0, 26], [1500, 44], [3000, 58], [4500, 68], [6500, 73.5], [7500, 69.5], [8000, 65], [8600, 52], [9200, 28]], zoneRouge: 8500, rupteur: 8800, primaire: 2.194, rapports: [2.5, 1.75, 1.333, 1.095, 0.957, 0.87], finale: 2.625, empattement: 1.47, angleColonne: 0.46, chasse: 0.107, rayonAvant: 0.305, rayonArriere: 0.315, reservoir: 13.5 } },
  // Trois autrichiennes : gros roadster V-twin à 75°, petit roadster mono léger et trail rallye à phares superposés.
  { ref: "TRIPLE", id: "loup1290", nom: "Wolf 1290", categorie: "Roadster+", architecture: "V-Twin 75° 1 301 cm³", description: "Gros V-twin à 75° de 180 ch dans un treillis orange, monobras et phare fendu : 140 N·m et une rage brute à chaque rotation de la poignée.", ch: 180, masse: 200, grip: 1.07,
    visuel: { style: "roadster", couleur: 0xf3761f, accent: 0x161b26, jantes: 0x1a1c22, piloteCouleur: 0x1d1f24 },
    plus: {
      couple: [[0, 56], [1500, 92], [3000, 114], [4500, 125], [6000, 134], [8000, 140], [9000, 137], [9500, 133.1], [10200, 112], [10800, 62]],
      ralenti: 1350, zoneRouge: 10200, rupteur: 10500, inertieMoteur: 0.026, freinMoteur: 1.25,
      primaire: 1.90, rapports: [2.50, 1.88, 1.50, 1.25, 1.08, 0.96], finale: 2.235, coupleEmbrayage: 240,
      empattement: 1.497, angleColonne: 0.433, chasse: 0.108, rayonAvant: 0.300, rayonArriere: 0.326, reservoir: 16, scx: 0.405, freinAvant: 1280, freinArriere: 450,
    } },
  { ref: "ROADSTER", id: "renard390", nom: "Fuchs 390", categorie: "Roadster A2", architecture: "Mono 373 cm³", description: "149 kg, 44 ch et un treillis bicolore : un monocylindre vif qui grimpe à 9 500 tr/min et enchaîne les virages comme un vélo.", ch: 44, masse: 149, grip: 0.96,
    visuel: { style: "roadster", couleur: 0xf3761f, accent: 0xf2f2ee, jantes: 0xf3761f, piloteCouleur: 0x262930 },
    plus: {
      couple: [[0, 14], [1500, 22], [3000, 28], [5000, 33.5], [7000, 37], [8200, 35.5], [9500, 32.5], [10100, 27], [10700, 12]],
      ralenti: 1500, zoneRouge: 10000, rupteur: 10500, inertieMoteur: 0.008, freinMoteur: 1.20,
      primaire: 2.667, rapports: [2.667, 1.857, 1.421, 1.143, 0.957, 0.840], finale: 3.00, coupleEmbrayage: 95,
      empattement: 1.357, cgHauteur: 0.60, cgArriere: 0.67, angleColonne: 0.436, chasse: 0.095, rayonAvant: 0.293, rayonArriere: 0.306, reservoir: 13.4, scx: 0.42, consoSpecifique: 265, freinAvant: 780, freinArriere: 360,
    } },
  { ref: "TRAIL", id: "gipfel990", nom: "Gipfel 990", categorie: "Trail rallye", architecture: "V-Twin 75° 999 cm³", description: "Né des pistes du désert : V-twin à 75° de 115 ch, double réservoir latéral de 22 litres, phares superposés, grandes roues à rayons et deux silencieux hauts.", ch: 115, masse: 224, grip: 0.98,
    visuel: { style: "trail", couleur: 0x181a1f, accent: 0xf3761f, jantes: 0x181a1f, piloteCouleur: 0x262930 },
    plus: {
      couple: [[0, 40], [1500, 66], [3000, 82], [4500, 91], [5500, 96], [6750, 100], [7800, 97], [8750, 92.3], [9300, 78], [9900, 42]],
      ralenti: 1350, zoneRouge: 9300, rupteur: 9600, inertieMoteur: 0.024, freinMoteur: 1.30, adherenceTerre: 0.72,
      primaire: 1.914, rapports: [2.75, 2.05, 1.62, 1.33, 1.14, 1.00], finale: 2.625, coupleEmbrayage: 180,
      empattement: 1.570, cgHauteur: 0.66, cgArriere: 0.77, angleColonne: 0.464, chasse: 0.119, rayonAvant: 0.348, rayonArriere: 0.334, reservoir: 22, scx: 0.56, freinAvant: 1020, freinArriere: 450,
    } },
  { ref: "SUPERMOTARD", id: "hyper950", nom: "Acrobata 950", categorie: "Supermotard", architecture: "V-Twin 90° 937 cm³", description: "Supermotard XXL de 114 ch : roue avant facultative.", ch: 114, masse: 200, visuel: { couleur: 0xc81c1c, accent: 0xf4efe2, jantes: 0x1c1f26 }, plus: { scx: 0.47, inertieMoteur: 0.02, couple: [[0, 35], [1500, 62], [3000, 80], [5000, 88], [7250, 96], [8200, 93], [9000, 89], [9600, 72], [10200, 40]], zoneRouge: 9300, rupteur: 9800, primaire: 1.848, rapports: [2.467, 1.765, 1.4, 1.182, 1.043, 0.958], finale: 2.69, reservoir: 14, empattement: 1.493, angleColonne: 0.43, chasse: 0.095, rayonAvant: 0.305, rayonArriere: 0.316 } },
  // Deux-temps des années 90 : rien sous 6 000 tr/min, puis tout arrive d'un coup ; presque pas de frein moteur.
  { ref: "MONO125", id: "martinet125", nom: "Martinet 125", categorie: "125", architecture: "Mono 2 temps 125 cm³", description: "Deux-temps des années 90 : creux en bas, puis la soupape s'ouvre à 7 000 tr/min et ça part.", ch: 26, masse: 120, grip: 1.05,
    visuel: { couleur: 0xf2f3f5, accent: 0x1d3fae, jantes: 0xf2f3f5, piloteCouleur: 0x1d3fae },
    plus: {
      freinMoteur: 0.35, empattement: 1.33, angleColonne: 0.436, chasse: 0.095, rayonAvant: 0.292, rayonArriere: 0.298, reservoir: 12, scx: 0.3, consoSpecifique: 420,
      couple: [[0, 5], [2000, 7.5], [4000, 8.8], [5500, 10], [6200, 12.6], [7000, 16.4], [8000, 18.9], [9000, 19.4], [10200, 17.9], [10700, 14], [11300, 6]],
      ralenti: 1400, zoneRouge: 10600, rupteur: 11000, inertieMoteur: 0.0045, primaire: 3.1, rapports: [2.75, 1.85, 1.4, 1.17, 1.01, 0.9], finale: 2.6, coupleEmbrayage: 80,
    } },
  { ref: "MONO125", id: "colibri125", nom: "Colibri 125", categorie: "125", architecture: "Mono 2 temps 125 cm³", description: "La petite Italienne qui se prend pour une grande : 34 ch à 12 000 tr/min, sept rapports et une plage utile large comme la main.", ch: 34, masse: 137, grip: 1.1,
    visuel: { couleur: 0xc8141c, accent: 0xf0f1f3, jantes: 0x2b2d32, piloteCouleur: 0xb3161c },
    plus: {
      freinMoteur: 0.35, empattement: 1.375, angleColonne: 0.436, chasse: 0.098, rayonAvant: 0.294, rayonArriere: 0.306, reservoir: 14, scx: 0.32, consoSpecifique: 440,
      couple: [[0, 5], [2500, 7.5], [5000, 9], [6800, 12.5], [8000, 17], [9200, 20.6], [10300, 21.6], [11200, 21.2], [12000, 19.9], [12500, 14], [13000, 6]],
      ralenti: 1500, zoneRouge: 12300, rupteur: 12700, inertieMoteur: 0.0045, primaire: 3.1, rapports: [2.75, 1.95, 1.52, 1.27, 1.1, 0.98, 0.89], finale: 2.9, coupleEmbrayage: 95,
    } },
  { ref: "MONO125", id: "crecerelle250", nom: "Crécerelle 250", categorie: "Sportive 2 temps", architecture: "V-twin 90° 2 temps 249 cm³", description: "Réplique de Grand Prix : 58 ch, 155 kg pleins faits, rien puis la catapulte à 8 000 tr/min.", ch: 58, masse: 155, grip: 1.15,
    visuel: { couleur: 0xf2f4f7, accent: 0x1347b8, jantes: 0xf2f4f7, piloteCouleur: 0x1347b8 },
    plus: {
      freinMoteur: 0.4, empattement: 1.38, angleColonne: 0.445, chasse: 0.096, rayonAvant: 0.293, rayonArriere: 0.306, reservoir: 16, scx: 0.32, consoSpecifique: 430,
      couple: [[0, 9], [2500, 14], [4500, 17], [6200, 22], [7200, 30], [8200, 38], [9200, 40.5], [10300, 38.6], [11000, 37], [11600, 28], [12200, 10]],
      ralenti: 1400, zoneRouge: 11400, rupteur: 11800, inertieMoteur: 0.007, primaire: 2.75, rapports: [2.6, 1.78, 1.38, 1.17, 1.03, 0.93], finale: 2.45, coupleEmbrayage: 150,
    } },
  { ref: "MONO500", id: "alouette350", nom: "Alouette 350", categorie: "Néo-rétro", architecture: "Mono 350 cm³ longue course", description: "La petite sœur de l'Alouette 500 : réservoir rond, selle longue, 29 N·m dès 3 000 tr/min et le poum-poum le plus paisible du catalogue.", ch: 21, masse: 178,
    visuel: { couleur: 0x9da197, accent: 0x202225, jantes: 0x17181b, piloteCouleur: 0x3a3d40 },
    plus: {
      freinMoteur: 1.4, empattement: 1.44, angleColonne: 0.48, chasse: 0.12, rayonAvant: 0.331, rayonArriere: 0.321, reservoir: 15, scx: 0.45, freinAvant: 640, freinArriere: 400,
      couple: [[0, 15], [1000, 23], [2000, 27.6], [3000, 29], [4000, 28.6], [5000, 27.6], [5500, 26.8], [5900, 22], [6400, 9]],
      ralenti: 1000, zoneRouge: 5800, rupteur: 6200, inertieMoteur: 0.024, primaire: 2.1, rapports: [3.07, 1.95, 1.41, 1.1, 0.9], finale: 2.5, coupleEmbrayage: 90,
    } },
  { ref: "MONO500", id: "hirondelle", nom: "Hirondelle 350", categorie: "Classique", architecture: "Mono 350 cm³ longue course", description: "Vingt chevaux, un poum-poum paisible et tout le temps devant soi.", ch: 20, masse: 186, regime: 0.92, finale: 1.12, visuel: { couleur: 0x5c1f2a, accent: 0xd8b25a }, plus: { scx: 0.6, freinAvant: 600, freinArriere: 440, empattement: 1.39, angleColonne: 0.46, chasse: 0.106, rayonAvant: 0.33, rayonArriere: 0.32, reservoir: 13 } },
  // Grosse culbutée française de la fin des années 1930 : tambours, pneus étroits, arrière sans suspension, long couple dès le ralenti.
  { ref: "MONO500", id: "butor500", nom: "Butor 500", categorie: "Classique", architecture: "Mono 500 cm³ longue course", description: "Grosse culbutée française des années 1930 : fourche à parallélogramme, arrière rigide et selle à ressorts. 20 ch, 34 N·m dès 2 600 tr/min et un poum-poum que l'on compte. Freins à tambour : anticipez.", ch: 20, masse: 168, grip: 0.9,
    visuel: { couleur: 0x111113, accent: 0xc9a553, jantes: 0xd9dde2, piloteCouleur: 0x5a4632 },
    plus: {
      prix: 13500, freinMoteur: 1.7, empattement: 1.43, angleColonne: 0.47, chasse: 0.105, rayonAvant: 0.337, rayonArriere: 0.337, reservoir: 13, scx: 0.56, angleMax: 0.76, freinAvant: 470, freinArriere: 360,
      raideurAvant: 19000, raideurArriere: 52000, amortAvant: 1150, amortArriere: 2300,
      couple: [[0, 17], [700, 24], [1500, 31.5], [2600, 34], [3500, 32.8], [4200, 31.2], [4800, 29.3], [5200, 25], [5500, 20], [5800, 8]],
      ralenti: 620, zoneRouge: 5100, rupteur: 5500, inertieMoteur: 0.042, primaire: 2.2, rapports: [2.75, 1.75, 1.26, 1], finale: 2.3, coupleEmbrayage: 95,
    } },
  // Deux Indiennes modernes : puissance, couple, masse tous pleins faits, cotes, réservoir et pneus de la fiche technique ; chronos des essais publiés.
  { ref: "ROADSTER", id: "mainate", nom: "Mainate 450", categorie: "Roadster A2", architecture: "Mono 450 cm³", description: "Mono moderne à eau et double arbre : 40 ch, 40 N·m, un cadre peint, un compteur rond et la bonne humeur des petites routes.", ch: 40, masse: 184, grip: 0.98,
    visuel: { style: "roadster", couleur: 0xe9ebec, accent: 0x1c86ac, jantes: 0x1c86ac, piloteCouleur: 0x2b5f74 },
    plus: {
      prix: 5690, freinMoteur: 1.15, empattement: 1.44, angleColonne: 0.38, chasse: 0.097, rayonAvant: 0.3, rayonArriere: 0.312, reservoir: 11, scx: 0.5, freinAvant: 820, freinArriere: 400, consoSpecifique: 285,
      couple: [[0, 17], [1500, 29], [3000, 36], [4200, 38.8], [5500, 40], [6500, 39], [7400, 37], [8000, 35.1], [8500, 30], [9100, 13]],
      ralenti: 1300, zoneRouge: 8400, rupteur: 8800, inertieMoteur: 0.012, primaire: 2.028, rapports: [3.08, 2.05, 1.53, 1.23, 1.06, 0.96], finale: 3, coupleEmbrayage: 90,
    } },
  { ref: "ROADSTER", id: "rollier", nom: "Rollier 650", categorie: "Café racer", architecture: "Twin parallèle 650 · 270°", description: "Bracelets, selle à dosseret et deux silencieux chromés : un twin à air calé à 270°, 47 ch, 52 N·m, qui roule sa cadence boiteuse sans se presser.", ch: 47.4, masse: 212, grip: 0.96,
    visuel: { style: "retro500", couleur: 0x96121b, accent: 0xf1efe8, jantes: 0x17181b, piloteCouleur: 0x2a2c31 },
    plus: {
      prix: 7690, freinMoteur: 1.1, empattement: 1.398, angleColonne: 0.419, chasse: 0.1, rayonAvant: 0.319, rayonArriere: 0.32, reservoir: 12.5, scx: 0.45, freinAvant: 880, freinArriere: 420, consoSpecifique: 280,
      couple: [[0, 24], [1200, 34], [2500, 43], [4000, 50], [5150, 52.3], [6200, 50], [7250, 46], [7600, 40], [8000, 18]],
      ralenti: 1200, zoneRouge: 7400, rupteur: 7700, inertieMoteur: 0.026, primaire: 2.051, rapports: [2.615, 1.813, 1.429, 1.19, 1.04, 0.962], finale: 2.533, coupleEmbrayage: 115,
    } },
  { ref: "MONO500", id: "bonneville", nom: "Saltway 900", categorie: "Classique", architecture: "Twin parallèle 900 · 270°", description: "Bicylindre néo-rétro : couple généreux et chromes assumés.", ch: 65, masse: 228, regime: 1.05, finale: 0.72, grip: 1.05, visuel: { couleur: 0x20435c, accent: 0xd8dce2 }, plus: { couple: [[0, 40], [1200, 64], [2500, 77], [3750, 80], [5000, 77], [6200, 70], [7400, 61.7], [7700, 48], [8100, 24]], zoneRouge: 7400, scx: 0.596, reservoir: 14, empattement: 1.45, angleColonne: 0.445, chasse: 0.104, rayonAvant: 0.315, rayonArriere: 0.315 } },
  // Les deux grandes sœurs 1200 calées à 270° : roadster et café racer. Puissance, couple, masse tous pleins faits, empattement, colonne et réservoir d'origine.
  { ref: "ROADSTER", id: "fleetway", nom: "Fleetway 1200", categorie: "Roadster néo-rétro", architecture: "Twin parallèle 1200 · 270°", description: "La classique qui a pris des muscles : 112 N·m dès 4 250 tr/min, jantes à bâtons, double disque et deux silencieux noirs qui grondent.", ch: 105, masse: 216, grip: 1.04,
    visuel: { style: "retro500", couleur: 0xa9b0b7, accent: 0x1b1d21, jantes: 0x1b1c20 },
    plus: {
      empattement: 1.413, angleColonne: 0.389, chasse: 0.0916, reservoir: 14.5, scx: 0.52,
      couple: [[0, 52], [1500, 86], [2500, 103], [4250, 112], [5500, 109], [6500, 104], [7250, 100], [7750, 95.2], [8200, 78], [8700, 42]],
      ralenti: 1050, zoneRouge: 8000, rupteur: 8300, inertieMoteur: 0.032, finale: 2.3,
    } },
  { ref: "ROADSTER", id: "brightway", nom: "Brightway 1200", categorie: "Café racer", architecture: "Twin parallèle 1200 · 270°", description: "Bracelets, dosseret et mégaphones relevés : le même gros twin, réglé pour filer d'un café à l'autre.", ch: 105, masse: 217, grip: 1.08,
    visuel: { style: "retro500", couleur: 0x8c1a1e, accent: 0xc9ced4, jantes: 0xc3c8ce },
    plus: {
      empattement: 1.415, angleColonne: 0.398, chasse: 0.092, reservoir: 14.5, scx: 0.46,
      couple: [[0, 52], [1500, 86], [2500, 104], [4250, 112], [5500, 110], [6500, 106], [7500, 98.3], [8100, 80], [8700, 42]],
      ralenti: 1050, zoneRouge: 8000, rupteur: 8300, inertieMoteur: 0.030, finale: 2.3,
    } },
  // Roadster CP2 : masse, empattement, colonne, chasse, réservoir, couple et étagement d'origine du modèle dont il s'inspire.
  { ref: "ROADSTER", id: "mesange_mt", nom: "Mésange 700 (2021)", categorie: "Roadster", architecture: "Twin CP2 689 cm³", description: "Bicylindre calé à 270° : 67 N·m dès 6 500 tr/min, 184 kg, une roue avant joueuse et un grand sourire.", ch: 73.4, masse: 184,
    visuel: { style: "mt", couleur: 0x15171b, accent: 0x5a616b, jantes: 0x1b1d21 },
    plus: {
      empattement: 1.40, angleColonne: 0.433, chasse: 0.09, reservoir: 14, scx: 0.4,
      couple: [[0, 26], [1500, 44], [3000, 57], [4000, 62], [5000, 65], [6500, 67], [7500, 64.5], [8750, 58.9], [9500, 51], [10500, 34]],
      ralenti: 1300, zoneRouge: 10000, rupteur: 10300, inertieMoteur: 0.014,
      primaire: 1.925, rapports: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], finale: 2.688,
    } },
  { ref: "ROADSTER", id: "mesange_mt18", nom: "Mésange 700 (2018)", categorie: "Roadster", architecture: "Twin CP2 689 cm³", description: "La génération 2018 : grand phare taillé en facettes, écopes grillagées, tout en noir, avec une ligne complète à silencieux court en titane. 76 ch, 180 kg avec le plein.", ch: 74.8, masse: 182, ligne: "skarabec",
    visuel: { style: "mt", couleur: 0x17181b, accent: 0x15171b, jantes: 0x16171a },
    plus: {
      empattement: 1.40, angleColonne: 0.4276, chasse: 0.09, reservoir: 14, scx: 0.41,
      couple: [[0, 26], [1500, 44], [3000, 57.5], [4000, 63], [5000, 66], [6500, 68], [7500, 65.5], [9000, 58.3], [9600, 51], [10500, 34]],
      ralenti: 1300, zoneRouge: 10000, rupteur: 10300, inertieMoteur: 0.014,
      primaire: 1.925, rapports: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], finale: 2.688,
    } },
  { ref: "ROADSTER", id: "mesange_mt14", nom: "Mésange 700 (2014)", categorie: "Roadster", architecture: "Twin CP2 689 cm³", description: "La première : 75 ch, 182 kg, une roue avant qui se lève toute seule et un petit prix. Phare en écu et platines claires.", ch: 74.8, masse: 182,
    visuel: { style: "mt", couleur: 0x8f959c, accent: 0x15171b, jantes: 0x1b1d21 },
    plus: {
      empattement: 1.40, angleColonne: 0.4276, chasse: 0.09, reservoir: 14, scx: 0.415,
      couple: [[0, 26], [1500, 44], [3000, 57.5], [4000, 63], [5000, 66], [6500, 68], [7500, 65.5], [9000, 58.3], [9600, 51], [10500, 34]],
      ralenti: 1300, zoneRouge: 10000, rupteur: 10300, inertieMoteur: 0.014,
      primaire: 1.925, rapports: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], finale: 2.688,
    } },
  { ref: "ROADSTER", id: "mesange_mt25", nom: "Mésange 700 (2025)", categorie: "Roadster", architecture: "Twin CP2 689 cm³", description: "La quatrième génération : fourche inversée, freins radiaux, museau à deux projecteurs et écran couleur, pour le même bicylindre calé à 270°.", ch: 73.4, masse: 183,
    visuel: { style: "mt", couleur: 0xd9dcdf, accent: 0x24262a, jantes: 0x1f8fe0 },
    plus: {
      empattement: 1.40, angleColonne: 0.4276, chasse: 0.09, reservoir: 14, scx: 0.4,
      couple: [[0, 26], [1500, 44], [3000, 57], [4000, 62], [5000, 65], [6500, 67], [7500, 64.5], [8750, 58.9], [9500, 51], [10500, 34]],
      ralenti: 1300, zoneRouge: 10000, rupteur: 10300, inertieMoteur: 0.014,
      primaire: 1.925, rapports: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], finale: 2.688,
    } },
  { ref: "ROADSTER", id: "mesange_mt25a", nom: "Mésange 700 robotisée (2025)", categorie: "Roadster", architecture: "Twin CP2 689 cm³", description: "La même sans levier d'embrayage ni sélecteur : la boîte passe ses rapports toute seule, ou du bout du doigt.", ch: 73.4, masse: 186,
    visuel: { style: "mt", couleur: 0x1d3f9e, accent: 0x24262a, jantes: 0x1f5fe0 },
    plus: {
      empattement: 1.40, angleColonne: 0.4276, chasse: 0.09, reservoir: 14, scx: 0.4,
      couple: [[0, 26], [1500, 44], [3000, 57], [4000, 62], [5000, 65], [6500, 67], [7500, 64.5], [8750, 58.9], [9500, 51], [10500, 34]],
      ralenti: 1300, zoneRouge: 10000, rupteur: 10300, inertieMoteur: 0.014, passage: 0.7,
      primaire: 1.925, rapports: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], finale: 2.688,
    } },
  { ref: "TRIPLE", id: "guepard", nom: "Guépard 765", categorie: "Roadster", architecture: "3 cyl 765 cm³", description: "Trois-cylindres de 130 ch qui hurle jusqu'à 12 500 tr/min, châssis de supersport, double optique au regard perçant.", ch: 130, masse: 188, grip: 1.04,
    visuel: { style: "triple", couleur: 0xc4c9cf, accent: 0xc62828, jantes: 0x1b1d22 },
    plus: {
      empattement: 1.399, angleColonne: 0.405, chasse: 0.0969, reservoir: 15,
      couple: [[0, 26], [1500, 44], [3000, 60], [4500, 69], [6500, 74], [8000, 78], [9500, 80], [11000, 79], [12000, 76.1], [12600, 60], [13200, 38]],
      ralenti: 1300, zoneRouge: 12500, rupteur: 12700, inertieMoteur: 0.016, finale: 3.35, scx: 0.47,
    } },
  { ref: "TRAIL", id: "chamois1200", nom: "Gämse 1200", categorie: "Trail", architecture: "Boxer 1170 cm³", description: "Flat-twin, cardan et 20 litres : 125 N·m, un équilibre déroutant pour 238 kg et des pneus mixtes.", ch: 125, masse: 238, grip: 1.05,
    visuel: { style: "trail", couleur: 0xe9ecef, accent: 0x23314a, jantes: 0x2a2d33 },
    plus: {
      scx: 0.6, primaire: 1.65, rapports: [2.438, 1.714, 1.296, 1.059, 0.943, 0.848], finale: 2.91,
      empattement: 1.507, reservoir: 20,
      couple: [[0, 50], [1200, 82], [2500, 104], [4000, 115], [5000, 121], [6500, 125], [7750, 113.3], [8500, 92], [9200, 55]],
      ralenti: 1150, zoneRouge: 8700, rupteur: 9000, inertieMoteur: 0.036,
    } },
  { ref: "TRAIL", id: "vagabonde", nom: "Vagabonda 800", categorie: "Scrambler", architecture: "V-Twin 90° 803 cm³", description: "Scrambler italien : réservoir en goutte jaune soleil, guidon large, bicylindre en L qui claque et 186 kg pleins faits. La plage, le bitume, le chemin, dans cet ordre.", ch: 73, masse: 186, grip: 1.03, visuel: { couleur: 0xf2b417, accent: 0xb9bec6, jantes: 0x1b1d21 }, plus: { scx: 0.4, inertieMoteur: 0.02, couple: [[0, 28], [1500, 47], [3000, 59], [4500, 64], [5750, 66.2], [7000, 65], [8250, 62.2], [8700, 50], [9200, 28]], zoneRouge: 8600, rupteur: 8900, primaire: 1.848, rapports: [2.462, 1.667, 1.333, 1.13, 1.0, 0.923], finale: 3.067, empattement: 1.445, reservoir: 13.5 } },
  { ref: "ROADSTER", id: "merle", nom: "Merlo 1000", categorie: "Café racer", architecture: "V-Twin 90° 992 cm³", description: "Guidons bracelets, dosseret, tête de fourche ronde et gros V-twin qui tambourine : le bar est à huit kilomètres, on y va vite.", ch: 92, masse: 206, grip: 1.03,
    visuel: { style: "retro500", couleur: 0x143d2c, accent: 0xd1a54a, jantes: 0xb9bec6 },
    plus: {
      empattement: 1.44, angleColonne: 0.425, chasse: 0.098, reservoir: 16,
      couple: [[0, 38], [1500, 66], [2800, 81], [4000, 88], [6000, 91], [7000, 87.5], [8000, 80.8], [8600, 65], [9200, 38]],
      ralenti: 1100, zoneRouge: 8600, rupteur: 8900, inertieMoteur: 0.030, finale: 2.45, scx: 0.51,
    } },
  { ref: "ROADSTER", id: "autour", nom: "Astore 937", categorie: "Roadster", architecture: "V-Twin 90° 937 cm³", description: "Roadster italien : bicylindre en V plein à mi-régime.", ch: 111, masse: 188, grip: 1.04, visuel: { couleur: 0xc92a2a, accent: 0x1c2028, jantes: 0x1c2028 }, plus: { scx: 0.43, couple: [[0, 36], [1500, 64], [3000, 80], [4500, 88], [6500, 93], [8000, 90], [9250, 84.3], [9800, 66], [10400, 36]], zoneRouge: 9500, rupteur: 10000, primaire: 1.848, rapports: [2.467, 1.765, 1.4, 1.182, 1.043, 0.958], finale: 2.87, empattement: 1.47, angleColonne: 0.43, chasse: 0.096, rayonAvant: 0.30, rayonArriere: 0.315, reservoir: 14 } },
  { ref: "TRAIL", id: "epervier", nom: "Harrier 800", categorie: "Trail", architecture: "3 cyl 800 cm³", description: "Trail trois-cylindres : souple sur route, sûr sur la piste, sonorité à part.", ch: 95, masse: 215, regime: 1.35, visuel: { couleur: 0x8d96a3, accent: 0xe6b422 }, plus: { couple: [[0, 32], [1500, 50], [3000, 66], [5000, 74], [6500, 77], [8050, 79], [9000, 74.5], [9500, 70.3], [10000, 58], [10600, 30]], ralenti: 1200, zoneRouge: 9700, rupteur: 10100, scx: 0.53, inertieMoteur: 0.018, primaire: 1.85, rapports: [2.7, 1.95, 1.55, 1.28, 1.1, 0.98], finale: 3.18, empattement: 1.54, angleColonne: 0.43, chasse: 0.09, rayonAvant: 0.345, rayonArriere: 0.32, reservoir: 19 } },
  { ref: "TRIPLE", id: "bourdon", nom: "Bourdon 1200", categorie: "Roadster+", architecture: "3 cyl 1160 cm³", description: "180 ch sans carénage : le vent fait office d'antivol.", ch: 180, masse: 198, finale: 0.863, grip: 1.07, visuel: { couleur: 0x1c2028, accent: 0xc92a2a }, plus: { couple: [[0, 50], [1500, 78], [3500, 102], [5500, 114], [7500, 122], [9000, 125], [10000, 121.5], [10750, 117.6], [11150, 98], [11700, 50]], zoneRouge: 10900, rupteur: 11150, scx: 0.55, empattement: 1.445, angleColonne: 0.425, chasse: 0.10, rayonAvant: 0.30, rayonArriere: 0.32, reservoir: 15.5 } },
  { ref: "TRAIL", id: "bouquetin", nom: "Bouquetin 700", categorie: "Trail", architecture: "Twin CP2 689 cm³", description: "Trail léger taillé pour la spéciale gravier et les pistes du canyon.", ch: 73, masse: 204, visuel: { couleur: 0x1d5bbf, accent: 0xf4efe2 }, plus: { scx: 0.57, couple: [[0, 26], [1500, 44], [3000, 57], [4000, 62], [5000, 65], [6500, 67], [7500, 64.5], [8750, 58.9], [9500, 51], [10500, 34]], ralenti: 1300, zoneRouge: 10000, rupteur: 10300, inertieMoteur: 0.014, primaire: 1.925, rapports: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], finale: 3.067, adherenceTerre: 0.7, empattement: 1.59, angleColonne: 0.46, chasse: 0.105, rayonAvant: 0.355, rayonArriere: 0.335, reservoir: 16 } },
  { ref: "TRAIL", id: "mouflon", nom: "Mufflon 1250", categorie: "Trail", architecture: "Boxer 1254 cm³", description: "Le tour du monde commence au Col des Cimes. Bagages compris.", ch: 136, masse: 249, grip: 1.05, visuel: { couleur: 0xe8edf2, accent: 0x1d5bbf }, plus: { couple: [[0, 60], [1200, 98], [2500, 121], [4000, 133], [5200, 139], [6250, 143], [7000, 134.5], [7750, 123.3], [8500, 97], [9200, 55]], ralenti: 1100, zoneRouge: 8700, rupteur: 9000, scx: 0.62, primaire: 1.65, rapports: [2.438, 1.714, 1.296, 1.059, 0.943, 0.848], finale: 2.91, reservoir: 20, empattement: 1.525, angleColonne: 0.45 } },
  { ref: "CUSTOM", id: "coyote", nom: "Coyote 883", categorie: "Custom", architecture: "V-Twin 45° 883 cm³", description: "Petit bobber dépouillé pour cruiser sur le front de mer.", ch: 52, masse: 247, finale: 1.12, visuel: { couleur: 0x1c2028, accent: 0xc99c38, jantes: 0x1c2028 }, plus: { scx: 0.56, empattement: 1.52, angleColonne: 0.52, chasse: 0.12, rayonAvant: 0.335, rayonArriere: 0.33, reservoir: 12.5 } },
  { ref: "CUSTOM", id: "mammouth", nom: "Mammoth 1900", categorie: "Custom", architecture: "V-Twin 45° 1 923 cm³", description: "Un moteur de tracteur chromé : 170 N·m et des repose-pieds qui frottent.", ch: 105, masse: 312, visuel: { couleur: 0x6b1f2b, accent: 0xd8dce2, jantes: 0x33363d }, plus: { couple: [[0, 80], [900, 130], [2000, 158], [3500, 168], [4300, 161], [5020, 147], [5500, 118], [5900, 70]], ralenti: 800, zoneRouge: 5250, rupteur: 5500, primaire: 1.353, rapports: [3.34, 2.3, 1.71, 1.41, 1.18, 1.0], finale: 2.1, reservoir: 18, scx: 0.76, empattement: 1.69, angleColonne: 0.58, chasse: 0.14, rayonAvant: 0.345, rayonArriere: 0.325 } },
  // Softail à silhouette d'après-guerre : 136 N·m et 18,9 litres relevés dans la presse, masse et empattement du modèle 2016.
  { ref: "CUSTOM", id: "hibou", nom: "Owl 1800", categorie: "Custom", architecture: "V-Twin 45° 1 801 cm³", description: "Vert olive mat, étoile blanche sur le réservoir, guidon large et selle solo : le bobber en uniforme.", ch: 88, masse: 321, visuel: { couleur: 0x4d4f2c, accent: 0xe9e7dc, jantes: 0x17181b }, plus: { couple: [[0, 66], [900, 104], [2000, 126], [3000, 136], [3750, 133], [4500, 125], [5200, 112], [5600, 66]], ralenti: 850, zoneRouge: 5300, rupteur: 5600, primaire: 1.353, rapports: [3.34, 2.3, 1.71, 1.41, 1.18, 1.0], finale: 2.06, reservoir: 18.9, scx: 0.74, empattement: 1.635, angleColonne: 0.541, chasse: 0.128, rayonAvant: 0.325, rayonArriere: 0.325 } },
  { ref: "SUPERSPORT600", id: "libellule_400", nom: "Libellule 400", categorie: "Supersport", architecture: "4 cyl 400 cm³", description: "Un quatre-cylindres miniature qui hurle, à la portée de tous.", ch: 78, masse: 188, regime: 0.98, finale: 1.18, visuel: { couleur: 0x2f9644, accent: 0x16181c }, plus: { couple: [[0, 12], [3000, 20], [6000, 28], [9000, 34], [11000, 37], [13000, 39], [14500, 37.3], [15300, 31], [16300, 14]], scx: 0.355 } },
  { ref: "SUPERSPORT600", id: "daytona", nom: "Sirocco 675", categorie: "Supersport", architecture: "3 cyl 675 cm³", description: "La plus agile des sportives de moyenne cylindrée.", ch: 128, masse: 184, regime: 0.92, visuel: { couleur: 0xeef1f5, accent: 0x1d5bbf }, plus: { couple: [[0, 26], [2500, 42], [5000, 58], [7500, 66], [9500, 70.5], [11900, 74], [12500, 71.9], [13500, 58], [14400, 40], [15000, 20]], zoneRouge: 13900, rupteur: 14400, scx: 0.36, finale: 2.72 } },
  { ref: "PANIGALE_V4", id: "gerfaut", nom: "Girifalco V4", categorie: "GT", architecture: "V4 90° 1 158 cm³", description: "V4 de grand tourisme : confort, valises et 170 ch pour avaler l'île.", ch: 170, masse: 243, regime: 0.8, finale: 1.2, visuel: { couleur: 0x1c2028, accent: 0xc92a2a, jantes: 0xc92a2a }, plus: { empattement: 1.565, angleColonne: 0.44, chasse: 0.108, rayonAvant: 0.30, rayonArriere: 0.32, reservoir: 22, scx: 0.61, appuiAero: 0.04 } },
  // Quatre superbikes d'un litre et la dernière 750 : puissance, masse tous pleins faits, empattement et réservoir d'origine.
  { ref: "SPORTIVE", id: "pelerin", nom: "Pèlerin 1000", categorie: "Superbike", architecture: "4 cyl 1 000 cm³ super-carré", description: "Moteur très super-carré qui respire à 14 500 tr/min, prise d'air au milieu du nez, ailettes en conduit : la piste avec une plaque.", ch: 217, masse: 201, regime: 1.04, finale: 1.02, visuel: { couleur: 0xc8202a, accent: 0x1f4fa0, jantes: 0x1b1d21 }, plus: { couple: [[0, 42], [2500, 62], [5000, 81], [7500, 95], [10000, 107], [12500, 113], [13500, 110], [14500, 105.1], [15000, 90], [15600, 48]], vmaxBride: 300, empattement: 1.455, reservoir: 16.1, appuiAero: 0.2 } },
  { ref: "SPORTIVE", id: "gypaete", nom: "Gypaète 1000", categorie: "Superbike", architecture: "4 cyl 1 000 cm³ calage variable", description: "Quatre-cylindres plein à mi-régime et rageur en haut, sans aileron ni fioriture : la sportive d'un litre à l'ancienne.", ch: 202, masse: 203, regime: 0.99, finale: 1.0, visuel: { couleur: 0x1d49b8, accent: 0xe9edf2, jantes: 0x1d49b8 }, plus: { vmaxBride: 300, empattement: 1.42, reservoir: 16, appuiAero: 0.05 } },
  { ref: "SPORTIVE", id: "hobereau", nom: "Hobereau 750", categorie: "Supersport", architecture: "4 cyl 750 cm³", description: "La cylindrée que tous les autres ont abandonnée : l'agilité d'une 600, le coffre d'une 1000.", ch: 150, masse: 190, regime: 0.98, finale: 1.1, visuel: { couleur: 0xe9edf2, accent: 0x1d49b8, jantes: 0x1b1d21 }, plus: { zoneRouge: 14300, rupteur: 14700, scx: 0.345, empattement: 1.39, reservoir: 17, appuiAero: 0.03 } },
  { ref: "SPORTIVE", id: "circaete", nom: "Circaète 1000", categorie: "Superbike", architecture: "4 cyl 998 cm³", description: "Verte, stable et longue en épingle rapide : championne du monde à force de régularité.", ch: 203, masse: 207, regime: 0.96, finale: 1.03, visuel: { couleur: 0x4fae2c, accent: 0x16181c, jantes: 0x16181c }, plus: { vmaxBride: 300, empattement: 1.45, reservoir: 17, appuiAero: 0.16 } },
  { ref: "PANIGALE_V4", id: "aspic", nom: "Aspide 1100", categorie: "Superbike", architecture: "V4 65° 1 099 cm³", description: "V4 étroit à la voix rauque, triple optique et châssis au millimètre : la plus joueuse des grosses.", ch: 217, masse: 202, regime: 0.94, finale: 1.04, visuel: { couleur: 0x17191d, accent: 0xc8202a, jantes: 0xc8202a }, plus: { vmaxBride: 302, empattement: 1.436, reservoir: 17.9 } },
  { ref: "SPORTIVE", id: "ouragan", nom: "Ouragan Kompressor", categorie: "Superbike", architecture: "4 cyl 998 compresseur", description: "Compresseur centrifuge et 231 ch : l'accélération devient abstraite.", ch: 231, masse: 238, regime: 0.94, finale: 1.03, visuel: { couleur: 0x1b1d24, accent: 0x7fb23a, jantes: 0x1c2028 }, plus: { vmaxBride: 302, appuiAero: 0.2, empattement: 1.45, reservoir: 17 } },
  { ref: "SPORTIVE", id: "busard", nom: "Busard 1340", categorie: "Sport-GT", architecture: "4 cyl 1 340 cm³", description: "Hyper-routière : longue, stable, plus de 290 km/h sur l'A1.", ch: 197, masse: 264, regime: 0.78, finale: 1.0, visuel: { couleur: 0x1c2028, accent: 0xc99c38, jantes: 0xc99c38 }, plus: { couple: [[0, 62], [1500, 95], [3000, 120], [4500, 134], [6000, 148], [7200, 155], [8500, 151], [9500, 145.7], [10300, 124], [11000, 98], [11700, 50]], zoneRouge: 10700, rupteur: 11000, vmaxBride: 297, primaire: 1.596, rapports: [2.615, 1.937, 1.526, 1.285, 1.136, 1.043], finale: 2.389, reservoir: 20, scx: 0.30, empattement: 1.48 } },
  { ref: "GT", id: "cigogne", nom: "Cigogne 1800", categorie: "Routière", architecture: "Flat-6 1 833 cm³", description: "Le salon roulant : six cylindres, valises et confort absolu.", ch: 126, masse: 367, regime: 0.65, finale: 1.35, visuel: { couleur: 0x5c1f2a, accent: 0xd8dce2 }, plus: { vmaxBride: 181, reservoir: 21, scx: 0.65, empattement: 1.69, angleColonne: 0.53, chasse: 0.109, rayonAvant: 0.325, rayonArriere: 0.32 } },
  { ref: "GT", id: "grue", nom: "Kranich 1000", categorie: "Routière", architecture: "4 cyl 999 cm³", description: "Crossover sportif : position haute, 165 ch, valises.", ch: 165, masse: 226, regime: 1.15, finale: 1.003, grip: 1.07, visuel: { couleur: 0xc92a2a, accent: 0xeef1f5 }, plus: { couple: [[0, 46], [1500, 70], [3000, 88], [5000, 99], [7000, 107], [9250, 114], [10200, 110], [11000, 105.4], [11600, 88], [12400, 45]], zoneRouge: 11500, rupteur: 12000, scx: 0.52, reservoir: 20, empattement: 1.552, angleColonne: 0.455 } },
  // Grandes populaires et légendes : chiffres d'usine (puissance, couple, masse tous pleins faits, empattement, colonne, étagement) des machines dont elles s'inspirent.
  { ref: "SUPERSPORT600", id: "hayase700", nom: "Hayase 700", categorie: "Supersport", architecture: "Twin CP2 689 cm³", description: "La sportive raisonnable : bicylindre calé à 270°, 188 kg et une carène étroite. Le plaisir commence bien avant la prison.", ch: 73, masse: 188, grip: 1.2,
    visuel: { style: "supersport", couleur: 0x1b3fa0, accent: 0x15171b, jantes: 0x1b1d21 },
    plus: {
      empattement: 1.395, angleColonne: 0.408, chasse: 0.09, reservoir: 13, scx: 0.318, primaire: 1.925, rapports: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], finale: 2.7, ralenti: 1300, zoneRouge: 10000, rupteur: 10300, inertieMoteur: 0.014,
      couple: [[0, 30], [1500, 42], [3500, 58], [6500, 67], [7500, 62.3], [8750, 58.6], [10000, 46.9], [10700, 23.4]],
    } },
  { ref: "SUPERSPORT600", id: "hayase900", nom: "Hayase 900", categorie: "Supersport", architecture: "3 cyl 890 cm³", description: "Le trois-cylindres coupleux dans une partie-cycle de course : ailerons, 195 kg et 93 N·m partout.", ch: 119, masse: 195, grip: 1.27,
    visuel: { style: "supersport", couleur: 0x1540a8, accent: 0xe9edf2, jantes: 0x1d4bc4 },
    plus: {
      empattement: 1.42, angleColonne: 0.394, chasse: 0.094, reservoir: 14, scx: 0.335, appuiAero: 0.08, primaire: 1.68, rapports: [2.571, 1.947, 1.619, 1.381, 1.19, 1.037], finale: 2.72, ralenti: 1250, zoneRouge: 10800, rupteur: 11500, inertieMoteur: 0.019, coupleEmbrayage: 170,
      couple: [[0, 42], [1500, 58], [3750, 80], [7000, 93], [8500, 87.6], [10000, 83.6], [10800, 66.9], [11900, 33.4]],
    } },
  { ref: "ROADSTER", id: "nobushi600", nom: "Nobushi 600", categorie: "Roadster", architecture: "4 cyl 600 cm³", description: "Année 2002 : phare rond, double berceau et quatre-cylindres à air et huile. La première grosse moto de toute une génération.", ch: 78, masse: 224, grip: 1.0,
    visuel: { style: "roadster", couleur: 0xa8141c, accent: 0xa8141c, jantes: 0xb9bec5 },
    plus: {
      empattement: 1.43, angleColonne: 0.434, chasse: 0.1, reservoir: 20, scx: 0.43, primaire: 1.744, rapports: [3.083, 2.062, 1.647, 1.4, 1.227, 1.095], finale: 3.45, ralenti: 1200, zoneRouge: 11500, rupteur: 12000, inertieMoteur: 0.015, freinMoteur: 0.75,
      couple: [[0, 24], [1500, 33], [5250, 46], [9500, 54], [10000, 52.7], [10500, 52.2], [11500, 41.7], [12400, 20.9]],
    } },
  { ref: "ROADSTER", id: "guepier600", nom: "Guêpier 600", categorie: "Roadster", architecture: "4 cyl 599 cm³", description: "Un moteur de supersport dans un petit roadster à échappement haut : il ne dit rien jusqu'à 7 000, puis il pique.", ch: 96, masse: 198, grip: 1.06,
    visuel: { style: "roadster", couleur: 0xd9a514, accent: 0xd9a514, jantes: 0x25272b },
    plus: {
      empattement: 1.42, angleColonne: 0.44, chasse: 0.098, reservoir: 17, scx: 0.405, primaire: 1.863, rapports: [2.928, 2.062, 1.647, 1.368, 1.2, 1.086], finale: 2.95, ralenti: 1300, zoneRouge: 13000, rupteur: 13500, inertieMoteur: 0.011, freinMoteur: 0.7,
      couple: [[0, 28], [1500, 39], [5250, 54], [9500, 63], [10750, 59.1], [12000, 56.2], [13000, 45.0], [13900, 22.5]],
    } },
  { ref: "ROADSTER", id: "fauvette650", nom: "Fauvette 650", categorie: "Roadster", architecture: "V-Twin 90° 645 cm³", description: "Petit V-twin rond comme une bille, cadre treillis en aluminium : l'école de la trajectoire.", ch: 72, masse: 192, grip: 1.03,
    visuel: { style: "roadster", couleur: 0xb3202a, accent: 0xb3202a, jantes: 0x2a2c30 },
    plus: {
      empattement: 1.43, angleColonne: 0.436, chasse: 0.1, reservoir: 17, scx: 0.395, primaire: 2.088, rapports: [2.461, 1.777, 1.38, 1.125, 0.961, 0.851], finale: 3.05, ralenti: 1300, zoneRouge: 10500, rupteur: 11000, inertieMoteur: 0.014,
      couple: [[0, 29], [1500, 40], [4000, 55], [7200, 64], [8000, 59.6], [9000, 56.2], [10500, 45.0], [11400, 22.5]],
    } },
  { ref: "MONO500", id: "quatuor750", nom: "Quatuor 750", categorie: "Classique", architecture: "4 cyl 736 cm³", description: "1969 : quatre cylindres, quatre pots, un disque devant. La moto qui a changé toutes les autres.", ch: 67, masse: 235, grip: 0.94,
    visuel: { couleur: 0x1f6f78, accent: 0xd6b25a, jantes: 0xc3c8ce },
    plus: {
      empattement: 1.455, angleColonne: 0.471, chasse: 0.095, rayonAvant: 0.33, rayonArriere: 0.325, reservoir: 17, scx: 0.434, primaire: 1.985, rapports: [2.5, 1.708, 1.333, 1.097, 0.939], finale: 2.75, ralenti: 1000, zoneRouge: 8500, rupteur: 9000, inertieMoteur: 0.03, freinMoteur: 0.8, freinAvant: 760, freinArriere: 430, coupleEmbrayage: 150,
      couple: [[0, 27], [1500, 37], [3750, 52], [7000, 60], [7500, 59.0], [8000, 58.8], [8500, 47.1], [9400, 23.5]],
    } },
  { ref: "MONO500", id: "goeland900", nom: "Goéland 900", categorie: "Classique", architecture: "4 cyl 903 cm³", description: "1973 : la reine de Tokyo. 82 chevaux, une croupe en canard et un châssis qui discute dans les courbes rapides.", ch: 82, masse: 246, grip: 0.94,
    visuel: { couleur: 0x5a2a17, accent: 0xd8741f, jantes: 0xc3c8ce },
    plus: {
      empattement: 1.49, angleColonne: 0.454, chasse: 0.09, rayonAvant: 0.33, rayonArriere: 0.325, reservoir: 18, scx: 0.435, primaire: 1.73, rapports: [3.166, 2.19, 1.601, 1.27, 1.03], finale: 2.4, ralenti: 1000, zoneRouge: 9000, rupteur: 9400, inertieMoteur: 0.032, freinMoteur: 0.8, freinAvant: 800, freinArriere: 450, coupleEmbrayage: 180,
      couple: [[0, 33], [1500, 46], [3750, 63], [7000, 73.5], [7750, 70.1], [8500, 67.8], [9000, 54.2], [9800, 27.1]],
    } },
  { ref: "PANIGALE_V4", id: "primadonna", nom: "Primadonna 900", categorie: "Superbike", architecture: "V-Twin 90° 916 cm³", description: "1994 : deux yeux fendus, deux pots sous la selle, un monobras. Peut-être la plus belle sportive jamais dessinée.", ch: 114, masse: 210, grip: 1.0,
    visuel: { style: "v4", couleur: 0xc4141b, accent: 0xf2f2f2, jantes: 0xc9a13b },
    plus: {
      empattement: 1.44, angleColonne: 0.427, chasse: 0.097, reservoir: 17, scx: 0.34, appuiAero: 0, primaire: 2.0, rapports: [2.466, 1.765, 1.35, 1.091, 0.958, 0.857], finale: 2.4, ralenti: 1100, zoneRouge: 10000, rupteur: 10500, inertieMoteur: 0.022,
      couple: [[0, 40], [1500, 56], [3750, 77], [7000, 90], [8000, 88.8], [9000, 89.0], [10000, 71.2], [10900, 35.6]],
    } },
  { ref: "TRAIL", id: "caravane750", nom: "Caravane 750", categorie: "Trail rallye", architecture: "V-Twin 52° 742 cm³ · 270°", description: "Double phare rond, réservoir de 23 litres et suspensions de désert : elle a appris l'Afrique à toute une époque.", ch: 60, masse: 229, grip: 1.0,
    visuel: { style: "trail", couleur: 0xf0f1f3, accent: 0x2746a6, jantes: 0xc9a13b },
    plus: {
      typeSon: "ltwin", empattement: 1.565, angleColonne: 0.489, chasse: 0.113, reservoir: 23, scx: 0.49, primaire: 1.763, rapports: [3.083, 2.062, 1.55, 1.272, 1.083], finale: 2.85, ralenti: 1200, zoneRouge: 8000, rupteur: 8500, inertieMoteur: 0.026,
      couple: [[0, 28], [1500, 39], [3250, 54], [6000, 62.7], [6750, 59.0], [7500, 56.2], [8000, 45.0], [8900, 22.5]],
    } },
  { ref: "CUSTOM", id: "goliath", nom: "Goliath 1200", categorie: "Power cruiser", architecture: "V4 70° 1 198 cm³", description: "Un dragster immatriculé : V4 de 145 chevaux, fausses écopes d'aluminium et une roue arrière qui n'a jamais demandé pardon.", ch: 145, masse: 283, grip: 1.1,
    visuel: { style: "custom", couleur: 0x17181b, accent: 0xb9bdc3, jantes: 0xb4b9c0 },
    plus: {
      empattement: 1.59, angleColonne: 0.506, chasse: 0.119, reservoir: 15, scx: 0.6, primaire: 1.776, rapports: [2.529, 1.773, 1.348, 1.115, 0.93], finale: 2.95, ralenti: 1000, zoneRouge: 9500, rupteur: 9800, inertieMoteur: 0.032, freinAvant: 1150, coupleEmbrayage: 230,
      couple: [[0, 54], [1500, 75], [4000, 104], [7500, 121], [8250, 116.2], [9000, 113.2], [9500, 90.5], [10200, 45.3]],
    } },
  { ref: "MOTO_ELEC", id: "etincelle", nom: "Étincelle 11 kW", categorie: "Électrique", architecture: "Électrique 11 kW", description: "L'équivalent 125 en électrique : silencieuse et vive jusqu'à 100 km/h.", ch: 24, masse: 142, finale: 1.55, visuel: { couleur: 0xf4efe2, accent: 0xe6b422 }, plus: { vmaxBride: 131, scx: 0.46, reservoir: 7, empattement: 1.34, angleColonne: 0.43, rayonAvant: 0.30, rayonArriere: 0.30 } },
  { ref: "MOTO_ELEC", id: "energica", nom: "Eclissi", categorie: "Électrique", architecture: "Électrique 171 ch", description: "Superbike électrique : 230 N·m dès le premier tour de roue.", ch: 171, masse: 258, grip: 1.05, visuel: { couleur: 0x1c2028, accent: 0x7fb23a }, plus: { vmaxBride: 241, scx: 0.44, couple: [[0, 230], [2500, 230], [5200, 230], [6000, 203], [7000, 172], [8500, 138], [10200, 100]], zoneRouge: 9400, rupteur: 9800, finale: 4.7, reservoir: 22 } },
  // Quatre deux-roues courants en France : maxi-scooter à variateur, roadster quatre-cylindres, trail accessible et roadster néo-rétro flat-twin.
  { ref: "GT", id: "nagare560", nom: "Nagare 560", categorie: "Maxi-scooter", architecture: "Twin 360° 562 cm³", description: "Maxi-scooter sportif à bicylindre horizontal de 48 ch et variateur automatique : cadre aluminium, grand carénage protecteur, position assise jambes devant et tenue de cap de routière.", ch: 48, masse: 220, grip: 0.96,
    visuel: { style: "gt", couleur: 0x3b4048, accent: 0x181a1f, jantes: 0xc99c38, piloteCouleur: 0x262934 },
    plus: {
      empattement: 1.575, cgHauteur: 0.56, cgArriere: 0.77, angleColonne: 0.454, chasse: 0.098, rayonAvant: 0.282, rayonArriere: 0.288, angleMax: 0.84,
      reservoir: 15, scx: 0.46, consoSpecifique: 255, freinMoteur: 0.55, freinAvant: 1020, freinArriere: 480, coupleEmbrayage: 130,
      ralenti: 1200, zoneRouge: 7800, rupteur: 8250, inertieMoteur: 0.018, primaire: 1.0, rapports: [1.0], finale: 5.20, variateur: 2.35,
      couple: [[0, 26], [1500, 36], [3000, 46], [4200, 52], [5250, 55.7], [6200, 52.5], [7000, 48.2], [7500, 45.0], [8000, 36], [8500, 18]],
    } },
  { ref: "ROADSTER", id: "milan900", nom: "Milan 900", categorie: "Roadster", architecture: "4 cyl 948 cm³", description: "Roadster vif au quatre-cylindres de 125 ch : cadre treillis vert apparent, face avant ramassée, ligne tendue et allonge rageuse jusqu'à 10 500 tr/min.", ch: 125, masse: 212, grip: 1.04,
    visuel: { style: "roadster", couleur: 0x1b1d22, accent: 0x3ea828, jantes: 0x1a1c20, piloteCouleur: 0x22252b },
    plus: {
      empattement: 1.45, cgHauteur: 0.61, cgArriere: 0.71, angleColonne: 0.428, chasse: 0.103, rayonAvant: 0.30, rayonArriere: 0.318,
      reservoir: 17, scx: 0.45, consoSpecifique: 262, freinMoteur: 0.80, freinAvant: 1120, freinArriere: 430, coupleEmbrayage: 185,
      ralenti: 1200, zoneRouge: 10200, rupteur: 10800, inertieMoteur: 0.018, primaire: 1.627, rapports: [2.692, 2.059, 1.65, 1.409, 1.222, 1.034], finale: 2.933,
      couple: [[0, 34], [1500, 56], [3000, 74], [5000, 88], [6500, 95], [7700, 98.6], [8500, 96.5], [9500, 92.4], [10300, 80], [11200, 44]],
    } },
  { ref: "TRAIL", id: "courlis500", nom: "Courlis 500", categorie: "Trail", architecture: "Twin 180° 471 cm³", description: "Trail routier accessible de 48 ch : bicylindre 180° sobre, roue avant de 19 pouces, fourche inversée, double disque et bulle haute pour avaler les kilomètres.", ch: 48, masse: 199, grip: 1.0,
    visuel: { style: "trail", couleur: 0x3b4d3b, accent: 0x1a1c20, jantes: 0x1c1e22, piloteCouleur: 0x2f353d },
    plus: {
      empattement: 1.445, cgHauteur: 0.64, cgArriere: 0.71, angleColonne: 0.48, chasse: 0.108, rayonAvant: 0.329, rayonArriere: 0.312, adherenceTerre: 0.45,
      reservoir: 17.5, scx: 0.51, consoSpecifique: 235, freinMoteur: 1.05, freinAvant: 960, freinArriere: 420, coupleEmbrayage: 110,
      ralenti: 1200, zoneRouge: 8900, rupteur: 9300, inertieMoteur: 0.013, primaire: 2.029, rapports: [3.285, 2.105, 1.6, 1.3, 1.15, 1.043], finale: 2.733,
      couple: [[0, 18], [1500, 29], [3000, 36], [4500, 40.5], [6500, 43], [7500, 41.5], [8600, 39.2], [9100, 34], [9600, 16]],
    } },
  { ref: "ROADSTER", id: "luchs1200", nom: "Luchs 1200", categorie: "Roadster néo-rétro", architecture: "Boxer 1 170 cm³", description: "Roadster classique au flat-twin à air et huile de 110 ch : réservoir bicolore à flancs brossés, fourche dorée, jantes à rayons, cardan et double échappement superposé à gauche.", ch: 110, masse: 221, grip: 1.04,
    visuel: { style: "retro500", couleur: 0x16181c, accent: 0xc9ced6, jantes: 0x1a1c20, piloteCouleur: 0x3b2f26 },
    plus: {
      empattement: 1.487, cgHauteur: 0.59, cgArriere: 0.73, angleColonne: 0.445, chasse: 0.105, rayonAvant: 0.30, rayonArriere: 0.318,
      reservoir: 18, scx: 0.47, consoSpecifique: 258, freinMoteur: 1.25, freinAvant: 1140, freinArriere: 450, coupleEmbrayage: 195,
      ralenti: 1100, zoneRouge: 8400, rupteur: 8800, inertieMoteur: 0.034, primaire: 1.737, rapports: [2.375, 1.696, 1.296, 1.065, 0.939, 0.848], finale: 2.91,
      couple: [[0, 48], [1200, 78], [2500, 98], [4000, 108], [5000, 113], [6000, 116], [7250, 106.6], [8000, 92], [8600, 68], [9100, 34]],
    } },
  // Sept japonaises : deux minis à roues de 12 pouces, les deux premières sportives « cul carré », la paire de 776 cm³ et la 650 à quatre cylindres carénée.
  { ref: "MONO125", id: "sapajou125", nom: "Sapajou 125", categorie: "125", architecture: "Mono 125 cm³", description: "Mini rétro à gros pneus ballon de 12 pouces : selle épaisse, pot haut chromé, un sourire à chaque feu rouge.", ch: 9.4, masse: 104, grip: 0.96,
    visuel: { style: "retro500", couleur: 0xf2b418, accent: 0xeceae2, jantes: 0x17181b, piloteCouleur: 0x3b4a5c },
    plus: {
      empattement: 1.155, cgHauteur: 0.58, cgArriere: 0.56, angleColonne: 0.436, chasse: 0.082, rayonAvant: 0.248, rayonArriere: 0.256, arrondiPneu: 0.056, angleMax: 0.82, inertieRoueAvant: 0.14, inertieRoueArriere: 0.2,
      reservoir: 5.6, scx: 0.46, consoSpecifique: 260, freinMoteur: 0.65, freinAvant: 380, freinArriere: 220, coupleEmbrayage: 45,
      ralenti: 1400, zoneRouge: 8200, rupteur: 8800, inertieMoteur: 0.006, primaire: 3.35, rapports: [2.5, 1.65, 1.29, 1.045, 0.875], finale: 2.71,
      couple: [[0, 5], [1500, 8.6], [3500, 10.4], [5500, 11], [6750, 9.8], [7500, 8.6], [8500, 6.6], [9200, 4]],
    } },
  { ref: "MONO125", id: "lutin125", nom: "Lutin 125", categorie: "125", architecture: "Mono 125 cm³", description: "Mini roadster sur jantes de 12 pouces : 103 kg, fourche inversée, cinq rapports. La moto d'atelier que toute une génération prépare.", ch: 9.8, masse: 103,
    visuel: { style: "125", couleur: 0xc61f24, accent: 0x17181b, jantes: 0x17181b, piloteCouleur: 0x2b3038 },
    plus: {
      empattement: 1.2, cgHauteur: 0.575, cgArriere: 0.585, angleColonne: 0.436, chasse: 0.082, rayonAvant: 0.236, rayonArriere: 0.243, arrondiPneu: 0.054, angleMax: 0.86, inertieRoueAvant: 0.14, inertieRoueArriere: 0.2,
      reservoir: 6, scx: 0.43, consoSpecifique: 250, freinMoteur: 0.65, freinAvant: 400, freinArriere: 220, coupleEmbrayage: 45,
      ralenti: 1400, zoneRouge: 8600, rupteur: 9200, inertieMoteur: 0.006, primaire: 3.35, rapports: [2.5, 1.65, 1.29, 1.045, 0.875], finale: 2.53,
      couple: [[0, 5], [1500, 8.2], [3500, 10], [5750, 10.5], [7250, 9.5], [8000, 8.4], [9000, 6.4], [9600, 4]],
    } },
  { ref: "SPORTIVE", id: "cormoran750", nom: "Cormoran 750", categorie: "Youngtimer sportive", architecture: "4 cyl 749 cm³ air-huile", description: "1985 : la première des courses-répliques de série. Cadre aluminium, 176 kg à sec, 100 ch refroidis à l'air et à l'huile, flancs droits et cul carré.", ch: 100, masse: 199, grip: 0.9,
    visuel: { style: "sportive", couleur: 0xeef0f2, accent: 0x1d3f9c, jantes: 0x17181b, piloteCouleur: 0x1d3f9c },
    plus: {
      appuiAero: 0, empattement: 1.43, cgHauteur: 0.6, cgArriere: 0.7, angleColonne: 0.454, chasse: 0.107, rayonAvant: 0.317, rayonArriere: 0.327, angleMax: 0.86, vmaxBride: undefined,
      reservoir: 19, scx: 0.36, consoSpecifique: 290, freinMoteur: 0.9, freinAvant: 900, freinArriere: 380, coupleEmbrayage: 140,
      ralenti: 1300, zoneRouge: 11000, rupteur: 11500, inertieMoteur: 0.013, primaire: 1.744, rapports: [2.857, 2.052, 1.652, 1.4, 1.227, 1.095], finale: 2.93,
      couple: [[0, 20], [2000, 36], [4000, 49], [6000, 60], [8000, 70], [9000, 70.5], [10500, 67], [11000, 61], [12000, 35]],
    } },
  { ref: "SPORTIVE", id: "albatros1100", nom: "Albatros 1100", categorie: "Youngtimer sportive", architecture: "4 cyl 1 052 cm³ air-huile", description: "1986 : la recette de la 750 en grand. 130 ch à air et huile, cinq rapports seulement tant le couple suffit, et plus de 260 km/h.", ch: 130, masse: 224, grip: 0.92,
    visuel: { style: "sportive", couleur: 0x1f47a6, accent: 0xeef0f2, jantes: 0x17181b, piloteCouleur: 0x20242c },
    plus: {
      appuiAero: 0, empattement: 1.46, cgHauteur: 0.6, cgArriere: 0.72, angleColonne: 0.454, chasse: 0.116, rayonAvant: 0.317, rayonArriere: 0.334, angleMax: 0.85, vmaxBride: undefined,
      reservoir: 19, scx: 0.37, consoSpecifique: 295, freinMoteur: 1.0, freinAvant: 1000, freinArriere: 400, coupleEmbrayage: 180,
      ralenti: 1200, zoneRouge: 10000, rupteur: 10500, inertieMoteur: 0.022, primaire: 1.565, rapports: [2.385, 1.632, 1.25, 1.045, 0.913], finale: 3.0,
      couple: [[0, 38], [2000, 68], [4000, 86], [6000, 97], [8000, 103], [9500, 96.5], [10000, 87], [10800, 55]],
    } },
  { ref: "ROADSTER", id: "sterne800", nom: "Sterne 800", categorie: "Roadster", architecture: "Twin 270° 776 cm³", description: "Roadster bicylindre de 83 ch calé à 270° : couple franc dès les bas régimes, optiques hexagonales empilées et queue effilée.", ch: 83, masse: 202, grip: 1.02,
    visuel: { style: "roadster", couleur: 0x1666c4, accent: 0x16171a, jantes: 0x1a4f9e, piloteCouleur: 0x22262e },
    plus: {
      empattement: 1.465, cgHauteur: 0.61, cgArriere: 0.72, angleColonne: 0.436, chasse: 0.104, rayonAvant: 0.30, rayonArriere: 0.315,
      reservoir: 14, scx: 0.43, consoSpecifique: 240, freinMoteur: 1.05, freinAvant: 1080, freinArriere: 420, coupleEmbrayage: 130,
      ralenti: 1300, zoneRouge: 9500, rupteur: 10000, inertieMoteur: 0.018, primaire: 1.675, rapports: [3.071, 2.2, 1.7, 1.416, 1.23, 1.107], finale: 2.764,
      couple: [[0, 30], [1500, 50], [3000, 66], [4500, 73], [6800, 78], [8500, 68.6], [9500, 57], [10400, 30]],
    } },
  { ref: "SUPERSPORT600", id: "fulmar800", nom: "Fulmar 800", categorie: "Sport-GT", architecture: "Twin 270° 776 cm³", description: "La Sterne 800 habillée pour la route : même bicylindre de 83 ch, carénage complet et bracelets sages.", ch: 83, masse: 205, grip: 1.03,
    visuel: { style: "supersport", couleur: 0x1456c8, accent: 0x16171a, jantes: 0xc4c8ce, piloteCouleur: 0x1c2744 },
    plus: {
      empattement: 1.465, cgHauteur: 0.6, cgArriere: 0.715, angleColonne: 0.436, chasse: 0.104, rayonAvant: 0.30, rayonArriere: 0.315,
      reservoir: 14, scx: 0.36, consoSpecifique: 240, freinMoteur: 1.05, freinAvant: 1080, freinArriere: 420, coupleEmbrayage: 130,
      ralenti: 1300, zoneRouge: 9500, rupteur: 10000, inertieMoteur: 0.018, primaire: 1.675, rapports: [3.071, 2.2, 1.7, 1.416, 1.23, 1.107], finale: 2.764,
      couple: [[0, 30], [1500, 50], [3000, 66], [4500, 73], [6800, 78], [8500, 68.6], [9500, 57], [10400, 30]],
    } },
  { ref: "SUPERSPORT600", id: "tiercelet650", nom: "Tiercelet 650 (2019)", categorie: "Supersport", architecture: "4 cyl 649 cm³", description: "Sportive de tous les jours : quatre cylindres de 95 ch qui montent à 12 000 tr/min, double optique à LED et quatre collecteurs à l'air libre.", ch: 95, masse: 208, grip: 1.04,
    visuel: { style: "supersport", couleur: 0xc4161c, accent: 0xe9e9ec, jantes: 0x18191c, piloteCouleur: 0x26282e },
    plus: {
      empattement: 1.45, cgHauteur: 0.6, cgArriere: 0.71, angleColonne: 0.445, chasse: 0.101, rayonAvant: 0.30, rayonArriere: 0.315,
      reservoir: 15.4, scx: 0.355, consoSpecifique: 255, freinMoteur: 0.9, freinAvant: 1150, freinArriere: 420, coupleEmbrayage: 120,
      ralenti: 1300, zoneRouge: 12000, rupteur: 12600, inertieMoteur: 0.012, primaire: 1.69, rapports: [3.071, 2.353, 1.889, 1.56, 1.37, 1.214], finale: 2.8,
      couple: [[0, 22], [1500, 36], [3000, 45], [5000, 52], [7000, 57], [9500, 63], [11000, 60], [12000, 55.6], [13000, 40]],
    } },
  { ref: "SUPERSPORT600", id: "tiercelet650_24", nom: "Tiercelet 650 (2024)", categorie: "Supersport", architecture: "4 cyl 649 cm³", description: "La sportive de tous les jours au regard redessiné : 95 ch, écran couleur et embrayage piloté, qui se passe du levier au démarrage comme aux changements de rapport.", ch: 95, masse: 211, grip: 1.04,
    visuel: { style: "supersport", couleur: 0xc4161c, accent: 0x1d3fa6, jantes: 0x18191c, piloteCouleur: 0x26282e },
    plus: {
      empattement: 1.45, cgHauteur: 0.6, cgArriere: 0.71, angleColonne: 0.445, chasse: 0.101, rayonAvant: 0.30, rayonArriere: 0.315, passage: 0.75,
      reservoir: 15.4, scx: 0.355, consoSpecifique: 255, freinMoteur: 0.9, freinAvant: 1150, freinArriere: 420, coupleEmbrayage: 120,
      ralenti: 1300, zoneRouge: 12000, rupteur: 12600, inertieMoteur: 0.012, primaire: 1.69, rapports: [3.071, 2.353, 1.889, 1.56, 1.37, 1.214], finale: 2.8,
      couple: [[0, 22], [1500, 36], [3000, 45], [5000, 52], [7000, 57], [9500, 63], [11000, 60], [12000, 55.6], [13000, 40]],
    } },
  // Six chinoises qui percent en Europe : deux trois-cylindres, un petit quatre qui hurle, un rallye-raid et deux trails.
  { ref: "SUPERSPORT600", id: "cuiniao675r", nom: "Flèche 675", categorie: "Supersport", architecture: "3 cyl 675 cm³", description: "La sportive chinoise à trois cylindres : 90 ch à 11 000 tr/min, ailerons, regard effilé et échappement sous le moteur.", ch: 89.7, masse: 189, grip: 1.04,
    visuel: { style: "supersport", couleur: 0x17191e, accent: 0x12b3ad, jantes: 0x18191c, piloteCouleur: 0x1c2230 },
    plus: {
      empattement: 1.40, cgHauteur: 0.6, cgArriere: 0.685, angleColonne: 0.414, chasse: 0.093, rayonAvant: 0.30, rayonArriere: 0.316, reservoir: 15, scx: 0.36, consoSpecifique: 250, freinMoteur: 1.05, freinAvant: 1150, freinArriere: 420, coupleEmbrayage: 130,
      ralenti: 1400, zoneRouge: 11500, rupteur: 12000, inertieMoteur: 0.012, primaire: 1.85, rapports: [2.75, 2.06, 1.65, 1.39, 1.22, 1.1], finale: 2.75,
      couple: [[0, 20], [2000, 38], [4000, 53], [6000, 63], [8250, 68], [9500, 65.5], [11000, 57.3], [12000, 47], [12800, 24]],
    } },
  { ref: "TRIPLE", id: "cuiniao675n", nom: "Fronde 675", categorie: "Roadster", architecture: "3 cyl 675 cm³", description: "Le même trois-cylindres de 90 ch déshabillé : petit masque anguleux, écopes taillées à la serpe et un prix de mi-cylindrée.", ch: 89.7, masse: 189, grip: 1.03,
    visuel: { style: "roadster", couleur: 0xd9dde1, accent: 0x12b3ad, jantes: 0x18191c, piloteCouleur: 0x23272f },
    plus: {
      empattement: 1.40, cgHauteur: 0.6, cgArriere: 0.69, angleColonne: 0.414, chasse: 0.093, rayonAvant: 0.30, rayonArriere: 0.316, reservoir: 15, scx: 0.44, consoSpecifique: 250, freinMoteur: 1.05, freinAvant: 1150, freinArriere: 420, coupleEmbrayage: 130,
      ralenti: 1400, zoneRouge: 11500, rupteur: 12000, inertieMoteur: 0.012, primaire: 1.85, rapports: [2.75, 2.06, 1.65, 1.39, 1.22, 1.1], finale: 2.87,
      couple: [[0, 20], [2000, 38], [4000, 53], [6000, 63], [8250, 68], [9500, 65.5], [11000, 57.3], [12000, 47], [12800, 24]],
    } },
  { ref: "SUPERSPORT600", id: "kongque450r", nom: "Quatre 450", categorie: "Sportive", architecture: "4 cyl 443 cm³", description: "Quatre petits cylindres et 13 000 tr/min pour 70 ch : ça ne pousse pas en bas, ça chante tout en haut.", ch: 70, masse: 165, grip: 1.04,
    visuel: { style: "supersport", couleur: 0xc31622, accent: 0xf2f2f0, jantes: 0x18191c, piloteCouleur: 0x8f1620 },
    plus: {
      empattement: 1.385, cgHauteur: 0.58, cgArriere: 0.68, angleColonne: 0.43, chasse: 0.095, rayonAvant: 0.30, rayonArriere: 0.309, reservoir: 17, scx: 0.30, consoSpecifique: 270, freinMoteur: 0.8, freinAvant: 950, freinArriere: 340, coupleEmbrayage: 80,
      ralenti: 1600, zoneRouge: 13800, rupteur: 14500, inertieMoteur: 0.008, primaire: 2.1, rapports: [2.85, 2.14, 1.75, 1.5, 1.32, 1.2], finale: 3.0,
      couple: [[0, 8], [3000, 22], [6000, 29], [8500, 33.5], [11000, 39], [13000, 37.8], [13800, 32], [14800, 18]],
    } },
  { ref: "TRAIL", id: "kongque450rl", nom: "Rallye 450", categorie: "Trail rallye", architecture: "Mono 449 cm³", description: "Une machine de rallye-raid avec une plaque : tour de navigation, 30 litres, 30 cm de débattement et une selle perchée.", ch: 42, masse: 170, grip: 0.9,
    visuel: { style: "trail", couleur: 0xeef0f2, accent: 0xd3202c, jantes: 0x16171a, piloteCouleur: 0xb3202a },
    plus: {
      empattement: 1.51, cgHauteur: 0.7, cgArriere: 0.74, angleColonne: 0.47, chasse: 0.117, rayonAvant: 0.348, rayonArriere: 0.335, angleMax: 0.9, reservoir: 30, scx: 0.52, consoSpecifique: 290, freinMoteur: 1.2, freinAvant: 980, freinArriere: 380, coupleEmbrayage: 80, adherenceTerre: 0.8,
      ralenti: 1500, zoneRouge: 9800, rupteur: 10300, inertieMoteur: 0.01, primaire: 2.5, rapports: [2.5, 1.85, 1.45, 1.17, 0.98, 0.86], finale: 3.2,
      couple: [[0, 14], [1500, 23], [3000, 29], [5000, 33.5], [6500, 35.5], [8500, 34.7], [9500, 29], [10500, 12]],
    } },
  { ref: "TRAIL", id: "kongque800", nom: "Steppe 800", categorie: "Trail", architecture: "Twin 270° 799 cm³", description: "Bicylindre de 95 ch pour 190 kg tous pleins faits : roue de 21 pouces, jantes dorées à rayons et bec pointu.", ch: 94.5, masse: 190, grip: 0.97,
    visuel: { style: "trail", couleur: 0xeef0f2, accent: 0xc9252d, jantes: 0xc39a3e, piloteCouleur: 0x2a2e36 },
    plus: {
      empattement: 1.52, cgHauteur: 0.67, cgArriere: 0.75, angleColonne: 0.46, chasse: 0.112, rayonAvant: 0.348, rayonArriere: 0.33, reservoir: 19, scx: 0.52, consoSpecifique: 250, freinMoteur: 1.15, freinAvant: 1300, freinArriere: 440, coupleEmbrayage: 140, adherenceTerre: 0.74,
      ralenti: 1300, zoneRouge: 9800, rupteur: 10300, inertieMoteur: 0.019, primaire: 1.93, rapports: [2.85, 2.08, 1.63, 1.33, 1.12, 0.98], finale: 2.9,
      couple: [[0, 30], [1500, 50], [3000, 64], [5000, 73], [7500, 80], [9000, 73.7], [9800, 62], [10500, 35]],
    } },
  { ref: "TRAIL", id: "cuiniao450t", nom: "Sentier 450", categorie: "Trail A2", architecture: "Twin 270° 449 cm³", description: "Le petit trail qui se vend comme des pains : bicylindre de 43 ch, roue de 21 pouces, bulle haute et moins de 6 000 €.", ch: 43.5, masse: 194, grip: 0.96,
    visuel: { style: "trail", couleur: 0x2a4f8f, accent: 0x9fa6ad, jantes: 0x17181b, piloteCouleur: 0x262d3a },
    plus: {
      empattement: 1.505, cgHauteur: 0.64, cgArriere: 0.74, angleColonne: 0.47, chasse: 0.108, rayonAvant: 0.348, rayonArriere: 0.327, reservoir: 17.5, scx: 0.52, consoSpecifique: 260, freinMoteur: 1.1, freinAvant: 1000, freinArriere: 380, coupleEmbrayage: 95, adherenceTerre: 0.72,
      ralenti: 1350, zoneRouge: 9700, rupteur: 10200, inertieMoteur: 0.012, primaire: 2.09, rapports: [2.86, 2.05, 1.6, 1.33, 1.15, 1.04], finale: 3.2,
      couple: [[0, 16], [1500, 28], [3000, 37], [4500, 42], [6250, 44], [7500, 40.5], [8500, 36], [9500, 29], [10500, 14]],
    } },
  // Famille à V-twin 72° : un moteur, trois démultiplications et six façons de l'habiller.
  { ref: "ROADSTER", id: "burle_rs", nom: "Burle 1000 Nue", categorie: "Roadster", architecture: "V-Twin 72° 996 cm³", description: "La française des années 2000 : V-twin à 72° porteur entre deux gros tubes, 100 ch, un phare à part et un couple rond qui relance sans changer de rapport.", ch: 100, masse: 205, grip: 0.98,
    visuel: { style: "roadster", couleur: 0x43474d, accent: 0xf2a01c, jantes: 0xb9bdc2, piloteCouleur: 0x2a2d33 },
    plus: { ...V72, couple: V72_LIBRE, zoneRouge: 9600, rupteur: 10000, finale: 2.444,
      empattement: 1.444, angleColonne: 0.445, chasse: 0.1, rayonAvant: 0.300, rayonArriere: 0.317, reservoir: 18.5, scx: 0.415, freinAvant: 1150, freinArriere: 420,
    } },
  { ref: "ROADSTER", id: "burle_cr", nom: "Burle 1000 Café", categorie: "Café racer", architecture: "V-Twin 72° 996 cm³", description: "Demi-carénage à deux phares ronds, selle monoplace à dosseret et bracelets : la même mécanique, le buste couché et 235 km/h.", ch: 100, masse: 223, grip: 0.99,
    visuel: { style: "roadster", couleur: 0xee8a12, accent: 0x17191f, jantes: 0x3a3c42, piloteCouleur: 0x1d1f24 },
    plus: { ...V72, couple: V72_LIBRE, zoneRouge: 9600, rupteur: 10000, finale: 2.444,
      empattement: 1.455, angleColonne: 0.428, chasse: 0.097, rayonAvant: 0.300, rayonArriere: 0.317, reservoir: 18.5, scx: 0.385, freinAvant: 1190, freinArriere: 420,
    } },
  { ref: "ROADSTER", id: "burle_sc", nom: "Burle 1000 Terre", categorie: "Scrambler", architecture: "V-Twin 72° 996 cm³", description: "Roues à rayons, grand guidon, pot relevé à droite et moteur assagi à 85 ch : du couple dès 2 500 tr/min, sur la route comme sur les chemins.", ch: 85, masse: 225, grip: 0.95,
    visuel: { style: "roadster", couleur: 0xd9651c, accent: 0xc3c7cc, jantes: 0xb9bdc2, piloteCouleur: 0x4b3d30 },
    plus: { ...V72, couple: [[0, 42], [1500, 69], [2500, 82], [4000, 88], [6000, 90], [7000, 84], [7500, 79.5], [8300, 66], [9200, 40]], zoneRouge: 8800, rupteur: 9200, finale: 2.444, adherenceTerre: 0.55,
      empattement: 1.49, cgHauteur: 0.63, cgArriere: 0.69, angleColonne: 0.445, chasse: 0.102, rayonAvant: 0.332, rayonArriere: 0.321, reservoir: 14.5, scx: 0.5, freinAvant: 1120, freinArriere: 400,
    } },
  { ref: "ROADSTER", id: "burle_ss", nom: "Burle 1000 Ville", categorie: "Scrambler", architecture: "V-Twin 72° 996 cm³", description: "Le châssis sportif sous l'allure du scrambler : jantes de 17 pouces, deux silencieux superposés à droite et 100 ch pour filer entre deux feux.", ch: 100, masse: 215, grip: 0.98,
    visuel: { style: "roadster", couleur: 0xf3c31a, accent: 0x17181c, jantes: 0x17181b, piloteCouleur: 0x262930 },
    plus: { ...V72, couple: V72_ROND, zoneRouge: 9300, rupteur: 9700, finale: 2.444,
      empattement: 1.465, angleColonne: 0.43, chasse: 0.099, rayonAvant: 0.300, rayonArriere: 0.317, reservoir: 14.5, scx: 0.535, freinAvant: 1150, freinArriere: 420,
    } },
  { ref: "ROADSTER", id: "burle_mn", nom: "Burle 1000 Minuit", categorie: "Roadster", architecture: "V-Twin 72° 996 cm³", description: "Réservoir d'aluminium brossé aux soudures apparentes, selle étroite gansée de rouge et collecteurs percés qui montent jusqu'à deux gros silencieux sous la selle.", ch: 98, masse: 220, grip: 1,
    visuel: { style: "roadster", couleur: 0xc4c8cc, accent: 0x17181c, jantes: 0x17181b, piloteCouleur: 0x1d1f24 },
    plus: { ...V72, couple: V72_ROND, zoneRouge: 9300, rupteur: 9700, finale: 2.278,
      empattement: 1.475, angleColonne: 0.431, chasse: 0.098, rayonAvant: 0.300, rayonArriere: 0.317, reservoir: 21, scx: 0.435, freinAvant: 1170, freinArriere: 420,
    } },
  { ref: "ROADSTER", id: "burle_gn", nom: "Burle 1000 Gravenoire", categorie: "Café racer", architecture: "V-Twin 72° 996 cm³", description: "Série limitée habillée pour la piste : tête de fourche ronde, flancs noir mat à ouïes, fourche dorée et étriers rouges autour du même V-twin.", ch: 100, masse: 214, grip: 1.03,
    visuel: { style: "roadster", couleur: 0x24262b, accent: 0xb9bdc2, jantes: 0x17181b, piloteCouleur: 0x1d1f24 },
    plus: { ...V72, couple: V72_ROND, zoneRouge: 9300, rupteur: 9700, finale: 2.278,
      empattement: 1.475, angleColonne: 0.431, chasse: 0.098, rayonAvant: 0.300, rayonArriere: 0.317, reservoir: 21, scx: 0.35, freinAvant: 1230, freinArriere: 420,
    } },
  // Six électriques de plus : couple au moteur, démultiplication fixe ; le moteur-roue est rendu par sa démultiplication équivalente.
  { ref: "MOTO_ELEC", id: "klassiker", nom: "Klassiker 9", categorie: "Électrique", architecture: "Électrique 29 ch", description: "Roadster néo-rétro suédois au moteur logé dans la roue arrière : ni chaîne ni boîte, toute sa poussée dès l'arrêt et une ville avalée en silence.", ch: 29, masse: 160, grip: 1.0,
    visuel: { couleur: 0x20262b, accent: 0xb9bfc4, jantes: 0x17181b },
    plus: { prix: 13000, vmaxBride: 122, scx: 0.5, reservoir: 8.5, empattement: 1.408, angleColonne: 0.445, chasse: 0.096, rayonAvant: 0.309, rayonArriere: 0.312, cgHauteur: 0.56, cgArriere: 0.69, finale: 7, zoneRouge: 7500, rupteur: 7700, inertieMoteur: 0.0114, coupleEmbrayage: 300,
      couple: [[0, 55.7], [1830, 55.7], [3660, 55.7], [4670, 43.1], [5680, 35.0], [6690, 29.3], [7700, 25.1], [8600, 10.0]] } },
  { ref: "MOTO_ELEC", id: "vidyut", nom: "Vidyut 30", categorie: "Électrique", architecture: "Électrique 41 ch", description: "Sportive dépouillée venue d'Inde : 100 N·m dès l'arrêt, batterie haute dans le cadre et une autonomie qui fait la différence en ville.", ch: 41, masse: 207, grip: 1.0,
    visuel: { couleur: 0xd8dde2, accent: 0x1f6fe0, jantes: 0x17181b },
    plus: { prix: 10490, vmaxBride: 157, scx: 0.48, reservoir: 10.3, empattement: 1.34, angleColonne: 0.43, chasse: 0.098, rayonAvant: 0.293, rayonArriere: 0.306, cgHauteur: 0.6, cgArriere: 0.67, finale: 5.6, zoneRouge: 8300, rupteur: 8500, inertieMoteur: 0.0231, coupleEmbrayage: 300,
      couple: [[0, 100], [1440, 100], [2880, 100.0], [4280, 63.9], [5690, 45.5], [7090, 34.5], [8500, 27.1], [9400, 10.8]] } },
  { ref: "MOTO_ELEC", id: "shanfeng", nom: "Café 125", categorie: "Électrique", architecture: "Électrique 7 ch", description: "Petit café racer électrique à l'allure d'autrefois : 5 kW de pointe, 100 km/h au mieux et une batterie qui se recharge en une nuit sur la prise.", ch: 7, masse: 120, grip: 1.0,
    visuel: { couleur: 0x1b1d20, accent: 0xd2a23a, jantes: 0x17181b },
    plus: { prix: 4990, vmaxBride: 101, scx: 0.29, reservoir: 3.2, empattement: 1.325, angleColonne: 0.45, chasse: 0.092, rayonAvant: 0.288, rayonArriere: 0.293, cgHauteur: 0.56, cgArriere: 0.64, finale: 4, zoneRouge: 4200, rupteur: 4400, inertieMoteur: 0.0263, coupleEmbrayage: 300,
      couple: [[0, 45], [550, 45], [1090, 45.1], [1920, 25.3], [2750, 17.4], [3570, 13.3], [4400, 10.6], [5300, 4.2]] } },
  { ref: "MOTO_ELEC", id: "costaud", nom: "Costaud 125", categorie: "Électrique", architecture: "Électrique 20 ch", description: "Roadster 125 électrique trapu : gros pneus, larges flancs et 14 kW de pointe qui le propulsent à 50 km/h en moins de quatre secondes.", ch: 20, masse: 153, grip: 1.0,
    visuel: { couleur: 0x2c2f33, accent: 0xe8541c, jantes: 0x17181b },
    plus: { prix: 7490, vmaxBride: 121, scx: 0.42, reservoir: 6.6, empattement: 1.4, angleColonne: 0.44, chasse: 0.095, rayonAvant: 0.296, rayonArriere: 0.3, cgHauteur: 0.57, cgArriere: 0.69, finale: 5, zoneRouge: 5700, rupteur: 5900, inertieMoteur: 0.0215, coupleEmbrayage: 300,
      couple: [[0, 66], [1060, 66], [2130, 65.9], [3070, 45.8], [4010, 35.0], [4960, 28.3], [5900, 23.8], [6800, 9.5]] } },
  { ref: "MOTO_ELEC", id: "ovale", nom: "Ovale", categorie: "Électrique", architecture: "Électrique 86 ch", description: "Flat-track électrique des États-Unis : grandes roues de 19 pouces, guidon large, courroie et 100 km/h en un peu plus de 3 secondes.", ch: 86, masse: 198, grip: 1.0,
    visuel: { couleur: 0xd9601c, accent: 0x1a1b1f, jantes: 0x17181b },
    plus: { prix: 20190, vmaxBride: 168, scx: 0.62, reservoir: 9.5, empattement: 1.454, angleColonne: 0.45, chasse: 0.105, rayonAvant: 0.345, rayonArriere: 0.35, cgHauteur: 0.6, cgArriere: 0.73, finale: 3.8, zoneRouge: 6100, rupteur: 6300, inertieMoteur: 0.0481, coupleEmbrayage: 300, freinMoteur: 1.6,
      couple: [[0, 263], [1150, 263], [2300, 262.6], [3300, 183.0], [4300, 140.5], [5300, 114.0], [6300, 95.9], [7200, 38.4]] } },
  { ref: "MOTO_ELEC", id: "castorel", nom: "Onde", categorie: "Électrique", architecture: "Électrique 48 ch", description: "Roadster électrique canadien : profil effilé, moteur au milieu du cadre, chaîne et recharge rapide à la borne en courant alternatif.", ch: 48, masse: 177, grip: 1.0,
    visuel: { couleur: 0xe8ecef, accent: 0x1c9e8a, jantes: 0x17181b },
    plus: { prix: 16999, vmaxBride: 130, scx: 0.5, reservoir: 8.9, empattement: 1.412, angleColonne: 0.43, chasse: 0.098, rayonAvant: 0.293, rayonArriere: 0.306, cgHauteur: 0.57, cgArriere: 0.69, finale: 11.5, zoneRouge: 13500, rupteur: 13700, inertieMoteur: 0.008, coupleEmbrayage: 300,
      couple: [[0, 72], [2340, 72], [4680, 72], [6500, 51.5], [8300, 40.3], [10100, 33.1], [11900, 28.1], [13700, 24.4], [14600, 9.8]] } },
];

export const motosDerivees = (refs: Record<Reference, FicheMoto>): FicheMoto[] => MODELES.map((m) => monterLigne(deriver(refs[m.ref], m), m.ligne));
