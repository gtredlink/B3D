// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Calage de chaque voiture sur les mesures de la presse : 0 à 100, vitesse maximale, freinage de 100 à 0, tenue latérale.
 * Les fiches de voitures.ts et voituresPlus.ts donnent le caractère et le gabarit ; ici, seulement les chiffres de performance.
 * Contrôle : tests/performances.test.ts.
 */
import type { FicheVoiture } from "./voitures.ts";

export interface Reglage {
  /** Masse à vide, kg. Suspensions, barres et inerties suivent. */
  masse?: number;
  /** Puissance maximale, ch. */
  ch?: number;
  /** Couple maximal d'un moteur suralimenté ou électrique, N.m : plateau, puis puissance constante. */
  nm?: number;
  /** Régime où commence le plateau de couple. */
  plein?: number;
  /** Part du poids sur les roues avant, à l'arrêt. */
  avant?: number;
  /** Adhérence en virage par rapport à la fiche, puis adhérence en ligne rapportée à celle en virage. */
  grip?: number; long?: number;
  /** Motricité rapportée à l'adhérence en virage ; `long` si absent. */
  motricite?: number;
  scx?: number;
  /** Limiteur de vitesse d'usine, km/h. */
  bride?: number;
  /** Démultiplication finale par rapport à la fiche. */
  finale?: number;
  doubleEmbrayage?: boolean;
  /** Puissance de la fiche commerciale, ch : `ch` est calée sur les chronos, la différence passe dans le rendement de la transmission. */
  annonce?: number;
  /** Régime à 130 km/h sur un rapport de plus, long, pour rouler tranquille : les boîtes modernes en ont sept ou huit. */
  croisiere?: number;
  /** Courbe de couple du moteur dont la voiture s'inspire, quand celle du modèle de référence met la puissance ou le couple au mauvais régime. */
  courbe?: FicheVoiture["couple"];
  /** Zone rouge et rupteur ; la démultiplication suit, chaque rapport garde sa vitesse. */
  regimes?: readonly [number, number];
  /** Nombre de rapports de la vraie boîte : première et dernière restent, les autres se resserrent ou s'écartent. */
  boite?: number;
}

export const crete = (c: FicheVoiture["couple"]) => c.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);
const dix = (x: number) => Math.round(x * 10) / 10;

/** Plateau de couple puis puissance constante, comme un turbo moderne ou un moteur électrique. */
function plateau(f: FicheVoiture, ch: number, nm: number, plein: number): FicheVoiture["couple"] {
  const p = ch * 7023.5, base = p / nm, rouge = Math.max(base * 1.02, f.electrique ? f.rupteur * 0.75 : (f.zoneRouge ?? f.rupteur * 0.94)), c: [number, number][] = [];
  if (f.electrique) c.push([0, nm]); else c.push([0, nm * 0.28], [plein * 0.6, nm * 0.52], [Math.min(plein, base * 0.96), nm]);
  c.push([base, nm]);
  for (let i = 1; i <= 5; i++) { const t = base + ((rouge - base) * i) / 5; c.push([t, p / t]); }
  c.push([Math.max(f.rupteur, rouge * 1.01), (p / Math.max(f.rupteur, rouge)) * (f.electrique ? 0.72 : 0.88)], [Math.max(f.rupteur, rouge) * 1.05, (p / f.rupteur) * 0.5]);
  return c.map(([t, n]) => [Math.round(t), dix(n)] as const);
}

/** Même première, même dernière, même progression, avec `n` rapports. */
function reetager(r: readonly number[], n: number): number[] {
  return Array.from({ length: n }, (_, i) => { const x = (i / (n - 1)) * (r.length - 1), k = Math.min(r.length - 2, Math.floor(x)); return Math.round(r[k] * (r[k + 1] / r[k]) ** (x - k) * 1000) / 1000; });
}

/** Applique le réglage à la fiche, sur place : les constantes de voitures.ts et le catalogue restent les mêmes objets. */
export function regler(f: FicheVoiture, r: Reglage | undefined): void {
  if (!r) return;
  if (r.masse) {
    const k = r.masse / f.masse;
    for (const c of ["inertieRoulis", "inertieTangage", "inertieLacet", "raideurAvant", "raideurArriere", "amortAvant", "amortArriere", "barreAvant", "barreArriere", "freinAvant", "freinArriere", "freinMain"] as const) f[c] = Math.round(f[c] * k);
    for (const p of ["pneuAvant", "pneuArriere"] as const) f[p] = { ...f[p], chargeRef: Math.round(f[p].chargeRef * k) };
    f.masse = r.masse;
  }
  if (r.avant) f.cgArriere = Math.round(r.avant * f.empattement * 1000) / 1000;
  if (r.regimes) { f.finale = Math.round((f.finale * r.regimes[1] / f.rupteur) * 1000) / 1000; [f.zoneRouge, f.rupteur] = r.regimes; }
  const avantCouple = Math.max(...f.couple.map((c) => c[1]));
  if (r.courbe) f.couple = r.courbe;
  if (r.nm) f.couple = plateau(f, r.ch ?? crete(f.couple), r.nm, r.plein ?? f.turbo?.seuilRpm ?? 2000);
  else if (r.ch) { const k = r.ch / crete(f.couple); f.couple = f.couple.map(([t, n]) => [t, dix(n * k)] as const); }
  // L'embrayage suit le couple, avec de la marge.
  const pic = Math.max(...f.couple.map((c) => c[1]));
  f.coupleEmbrayage = Math.round(Math.max(f.coupleEmbrayage * Math.max(1, pic / avantCouple), pic * 1.4));
  if (r.annonce) { const k = r.annonce / crete(f.couple); f.couple = f.couple.map(([t, n]) => [t, dix(n * k)] as const); f.coupleEmbrayage = Math.round(f.coupleEmbrayage * Math.max(1, k)); f.rendement = 1 / k; }
  // Le turbo est en pression là où le couple est annoncé plein.
  if (f.turbo && r.plein && r.plein < f.turbo.seuilRpm) f.turbo = { ...f.turbo, seuilRpm: r.plein };
  if (r.croisiere) { const der = f.rapports[f.rapports.length - 1], tr = (130 / 3.6 / f.rayonRoue) * 9.549 * f.finale * der, k = Math.max(0.74, r.croisiere / tr); if (k < 0.95) f.rapports = [...f.rapports, Math.round(der * k * 1000) / 1000]; }
  if (r.boite) f.rapports = reetager(f.rapports, r.boite);
  if (r.finale) f.finale = Math.round(f.finale * r.finale * 1000) / 1000;
  if (r.scx) f.scx = r.scx;
  if (r.bride) f.bride = r.bride;
  if (r.doubleEmbrayage) f.doubleEmbrayage = true;
  for (const p of ["pneuAvant", "pneuArriere"] as const) f[p] = { ...f[p], mu: Math.round(f[p].mu * (r.grip ?? 1) * 1000) / 1000, long: r.long ?? 1, ...(r.motricite ? { motricite: r.motricite } : {}) };
  // Des freins capables de bloquer les roues sur le sec : c'est le pneu qui fait la distance, pas le couple de freinage.
  const besoin = 0.68 * ((f.pneuAvant.mu + f.pneuArriere.mu) / 2) * (r.long ?? 1) * (f.masse + f.pilote) * 9.81 * f.rayonRoue, k = besoin / (f.freinAvant + f.freinArriere);
  if (k > 1) { f.freinAvant = Math.round(f.freinAvant * k); f.freinArriere = Math.round(f.freinArriere * k); }
}

export const REGLAGES: Record<string, Reglage> = {
  // Électriques courantes : chiffres constructeur.
  // Réduction unique plus courte que celle du modèle de référence, calée sur le 0 à 100 ; `annonce` rétablit puissance et couple constructeur.
  embrun: { annonce: 286, ch: 287, nm: 547, avant: 0.48, grip: 0.77, long: 1.19, bride: 180, finale: 1.1 },
  dorade: { ch: 156, nm: 220, avant: 0.57, grip: 0.755, long: 1.19, bride: 150, regimes: [15750, 16240], finale: 1.25 },
  otarie: { annonce: 313, ch: 350, nm: 403, avant: 0.49, grip: 0.8, long: 1.17, bride: 180, regimes: [17930, 18480], finale: 1.25 },
  comete: { annonce: 190, ch: 199, nm: 367, avant: 0.49, grip: 0.79, long: 1.18, bride: 180, regimes: [17380, 17920], finale: 1.25 },
  iris: { annonce: 228, ch: 236, nm: 362, avant: 0.49, grip: 0.77, long: 1.19, bride: 185, regimes: [17380, 17920], finale: 1.25 },
  esker: { annonce: 204, ch: 215, nm: 298, avant: 0.57, grip: 0.77, long: 1.19, bride: 170, regimes: [19010, 19600], finale: 1.25 },
  // Tarn 7 : chiffres constructeur de chaque couple moteur et boîte. `ch` cale les chronos ; `nm` vaut le couple vrai × ch / annonce, que `annonce` rétablit.
  tarn7_10: { annonce: 110, nm: 185, plein: 2000, ch: 102, avant: 0.62, grip: 0.787, long: 1.227, motricite: 1.2, scx: 0.61 },
  tarn7_10a: { annonce: 110, nm: 176, plein: 2000, ch: 97, avant: 0.62, grip: 0.787, long: 1.258, motricite: 1.2, scx: 0.57, boite: 7, croisiere: 2700 },
  tarn7_16d: { annonce: 115, nm: 239, plein: 1500, ch: 110, avant: 0.63, grip: 0.787, long: 1.168, motricite: 1.2, scx: 0.55, boite: 5, croisiere: 2400 },
  tarn7_16da: { annonce: 115, nm: 215, plein: 1500, ch: 99, avant: 0.63, grip: 0.787, long: 1.196, motricite: 1.1, scx: 0.53, boite: 7, croisiere: 2200 },
  tarn7_20d: { annonce: 150, nm: 311, plein: 1750, ch: 137, avant: 0.63, grip: 0.787, long: 1.252, motricite: 1.2, scx: 0.62 },
  tarn7_20da: { annonce: 150, nm: 290, plein: 1750, ch: 128, avant: 0.63, grip: 0.787, long: 1.286, motricite: 1.2, scx: 0.58, boite: 7, croisiere: 2050 },
  gti7_m: { annonce: 220, ch: 206, avant: 0.6, grip: 0.916, long: 1.039, motricite: 1.1, scx: 0.661 },
  gti7_230m: { annonce: 230, ch: 215, avant: 0.6, grip: 0.922, long: 1.032, motricite: 1.1, scx: 0.655 },
  gti7_230: { boite: 6, annonce: 230, croisiere: 2600, ch: 215, avant: 0.6, grip: 0.922, long: 1.063, motricite: 1.1, scx: 0.655 },
  gti7_245m: { annonce: 245, ch: 226, avant: 0.6, grip: 0.925, long: 1.029, motricite: 1.1, scx: 0.66, bride: 250 },
  gti7_245: { boite: 7, annonce: 245, croisiere: 2400, ch: 226, avant: 0.6, grip: 0.925, long: 1.063, motricite: 1.1, scx: 0.66, bride: 250 },
  tarn7_x: { annonce: 310, nm: 333, plein: 2000, ch: 272, avant: 0.59, grip: 0.95, long: 0.995, motricite: 1.07, scx: 0.62, bride: 250 },
  tarn7_xa: { annonce: 310, nm: 359, plein: 2000, ch: 278, avant: 0.59, grip: 0.95, long: 1.009, motricite: 1.07, scx: 0.63, boite: 7, croisiere: 2400, bride: 250 },
  tarn7_15a: { annonce: 150, doubleEmbrayage: true, croisiere: 2250, boite: 7, ch: 134, nm: 224, plein: 1500, avant: 0.6, grip: 0.86, long: 1.27, motricite: 1.146, scx: 0.628 },
  tarn7_15sw: { annonce: 150, doubleEmbrayage: true, croisiere: 2250, boite: 7, ch: 137, nm: 229, plein: 1500, avant: 0.59, grip: 0.85, long: 1.274, motricite: 1.146, scx: 0.64 },
  tarn7_20sw: { annonce: 150, nm: 299, plein: 1750, ch: 132, avant: 0.6, grip: 0.787, long: 1.26, motricite: 1.2, scx: 0.59, boite: 7, croisiere: 2050 },
  tarn7_gtdm: { annonce: 184, nm: 355, plein: 1750, ch: 172, avant: 0.62, grip: 0.90, long: 1.034, motricite: 1.12, scx: 0.63 },
  tarn7_gtd: { boite: 6, annonce: 184, nm: 345, plein: 1750, ch: 167, avant: 0.62, grip: 0.90, long: 1.075, motricite: 1.12, scx: 0.62, croisiere: 2050 },
  gti7_265m: { annonce: 265, ch: 244, avant: 0.6, grip: 0.95, long: 1.1, scx: 0.67, bride: 250 },
  gti7_265: { boite: 6, annonce: 265, croisiere: 2600, ch: 244, avant: 0.6, grip: 0.95, long: 1.1, scx: 0.67, bride: 250 },
  gti7_290: { boite: 7, annonce: 290, croisiere: 2400, ch: 268, avant: 0.6, grip: 0.97, long: 1.1, scx: 0.67, bride: 260 },
  tarn7_elec: { nm: 290, avant: 0.55, grip: 0.84, long: 1.15, bride: 150 },
  tarn7_xsw: { annonce: 310, nm: 365, plein: 2000, ch: 284, avant: 0.57, grip: 0.94, long: 1.07, scx: 0.64, boite: 7, croisiere: 2400, bride: 250 },
  griffe19: { annonce: 130, ch: 133, avant: 0.62, grip: 1.070, long: 0.998, motricite: 1.2 },
  tarn1800: { annonce: 112, ch: 116, avant: 0.62, grip: 1.05, long: 0.95, motricite: 1.35, scx: 0.74 },
  tarn16s: { ch: 139, avant: 0.62, grip: 1.07, long: 0.96, motricite: 1.25, scx: 0.68 },
  tarn28: { ch: 174, avant: 0.63, grip: 1.040, long: 1.020, motricite: 0.96, scx: 0.65 },
  tarn32: { annonce: 241, ch: 222, avant: 0.60, grip: 0.86, long: 1.08, motricite: 0.85, scx: 0.64 },
  grenadine16: { ch: 149, avant: 0.62, grip: 1.07, long: 0.94, motricite: 1.2 },
  isar23: { ch: 197, avant: 0.51, grip: 0.97, long: 1.0, scx: 0.69 },
  isar321: { ch: 321, avant: 0.5, grip: 0.875, long: 1.03, motricite: 1.1, bride: 250 },
  isar343: { ch: 343, avant: 0.5, grip: 0.875, long: 1.05, motricite: 1.1, bride: 250 },
  kaminari: { courbe: [[0, 130], [1200, 220], [2200, 330], [3000, 400], [4000, 432], [4800, 441], [5600, 413.9], [6400, 350], [7100, 280], [7400, 170]], ch: 330, avant: 0.53, grip: 0.95, long: 1.01, motricite: 1.1, bride: 250 },
  godai34: { ch: 330, avant: 0.55, grip: 0.83, long: 1.08, bride: 250 },
  saetta: { ch: 210, avant: 0.57, grip: 0.87, long: 1.03, scx: 0.9 },
  raiden: { ch: 274, avant: 0.42, grip: 0.84, long: 1.0, motricite: 1.15, scx: 0.62 },
  shizuku: { ch: 196, avant: 0.6, grip: 0.900, long: 1.095, motricite: 1.05, scx: 0.6, bride: 178 },
  shizuku_r: { ch: 223, avant: 0.59, grip: 0.900, long: 1.107, motricite: 1.06, scx: 0.6, bride: 177 },
  shizuku2: { ch: 113, avant: 0.6, grip: 0.854, long: 1.131, motricite: 1.03, scx: 0.58, bride: 170 },
  shizuku3: { ch: 136, avant: 0.61, grip: 0.884, long: 1.06, scx: 0.56, bride: 180 },
  yamaneko: { ch: 184, avant: 0.6, grip: 0.9, long: 1.135, motricite: 1.05, scx: 0.72, bride: 180 },
  kotori: { ch: 116, avant: 0.62, grip: 0.886, long: 1.125, motricite: 1.05, scx: 0.64, bride: 175 },
  minato: { ch: 140, avant: 0.6, grip: 0.88, long: 1.163, motricite: 1.05, scx: 0.62, bride: 180 },
  hayama: { ch: 218, avant: 0.59, grip: 0.875, long: 1.121, motricite: 1.05, scx: 0.83, bride: 180 },
  kazoku: { ch: 136, avant: 0.6, grip: 0.860, long: 1.104, motricite: 1.05, scx: 0.68, bride: 165 },
  muscle_v8: { masse: 1680, ch: 451, avant: 0.53, grip: 0.953, long: 0.984, motricite: 1.109, bride: 250 },
  "4x4": { avant: 0.51, annonce: 285, regimes: [6400, 6600], courbe: [[0, 150], [1000, 245], [2200, 312], [3500, 340], [4800, 353], [5600, 340], [6400, 312.8], [6700, 260], [7000, 180]], ch: 272, grip: 0.884, long: 1.038, bride: 182 },
  libellule: { avant: 0.57, nm: 640, grip: 0.856, long: 1.235, motricite: 1.5, bride: 145 },
  altair: { croisiere: 2500, masse: 1575, ch: 398, nm: 497, plein: 2300, avant: 0.58, grip: 0.926, long: 1.024, bride: 290, doubleEmbrayage: true },
  hachi: { avant: 0.53, annonce: 124, boite: 5, regimes: [7500, 7700], courbe: [[0, 55], [1000, 88], [2500, 120], [4000, 136], [5200, 142], [6000, 138], [6600, 132], [7500, 108], [8000, 68]], ch: 116, grip: 0.931, long: 0.988, scx: 0.8 },
  criquet: { annonce: 263, masse: 530, ch: 282, avant: 0.46, grip: 1.125, long: 0.861, motricite: 1.5, scx: 0.983 },
  kitsune_240: { avant: 0.52, annonce: 132, boite: 5, regimes: [6800, 7000], courbe: [[0, 85], [1000, 125], [2500, 163], [4400, 178], [5000, 174], [5600, 165.6], [6500, 136], [7000, 112], [7400, 65]], ch: 127, grip: 0.905, long: 0.941, scx: 0.73 },
  sterling: { boite: 8, masse: 1630, ch: 509, nm: 684, plein: 2100, avant: 0.49, grip: 0.946, long: 1.002, motricite: 1.117, scx: 0.795, doubleEmbrayage: true },
  bramwell_s: { boite: 8, croisiere: 2050, masse: 1670, ch: 680, nm: 800, plein: 2100, avant: 0.50, grip: 1.04, long: 0.91, motricite: 1.13, scx: 0.90, doubleEmbrayage: true },
  belgrave: { boite: 8, croisiere: 2000, masse: 1788, ch: 680, nm: 800, plein: 2100, avant: 0.52, grip: 0.99, long: 0.91, motricite: 1.15, scx: 0.86, doubleEmbrayage: true },
  tirreno_s: { masse: 1880, courbe: [[0, 220], [1000, 325], [2000, 395], [3000, 445], [4000, 478], [4750, 490], [5500, 480], [6250, 464], [7000, 441.5], [7350, 415], [7500, 390], [7800, 220]], avant: 0.47, grip: 0.96, long: 1.02, motricite: 1.12, scx: 0.72 },
  sirio_v6: { croisiere: 1720, masse: 1500, courbe: [[0, 210], [1000, 310], [2000, 520], [3000, 730], [4500, 730], [5500, 730], [6500, 680], [7500, 590], [7850, 540], [8000, 505], [8300, 260]], avant: 0.41, grip: 0.88, long: 0.96, motricite: 1.32, scx: 0.90, doubleEmbrayage: true },
  gti: { annonce: 320, croisiere: 2550, ch: 294, avant: 0.58, grip: 0.961, long: 1.02, motricite: 1.061, bride: 250 },
  taxi_diesel: { avant: 0.52, annonce: 136, ch: 139, grip: 0.887, long: 1.13, scx: 0.659 },
  plaid: { nm: 2113, avant: 0.48, grip: 0.92, long: 0.914, motricite: 1.032, bride: 322 },
  monolithe: { nm: 2439, avant: 0.49, grip: 0.696, long: 1.236, motricite: 1.5, bride: 209 },
  fjord: { avant: 0.53, annonce: 114, boite: 5, regimes: [5800, 6100], courbe: [[0, 90], [1000, 140], [1800, 176], [2500, 185], [3500, 179], [4500, 166], [5400, 148.3], [5900, 120], [6300, 70]], ch: 107, grip: 0.871, long: 1.056, scx: 0.79, finale: 1.06 },
  abisko: { annonce: 240, nm: 330, plein: 2400, avant: 0.61, ch: 230, grip: 0.94, long: 1.0, motricite: 1.08, scx: 0.74 },
  solvik: { annonce: 100, avant: 0.53, ch: 91, grip: 0.90, long: 1.04, scx: 0.78 },
  nordmark: { annonce: 250, nm: 350, plein: 1800, avant: 0.56, ch: 245, grip: 0.90, long: 1.19, motricite: 1.08, scx: 0.86, bride: 180 },
  mulet: { avant: 0.53, annonce: 102, regimes: [6200, 6500], courbe: [[0, 60], [1000, 92], [2200, 118], [4000, 130], [5000, 126], [6000, 119.4], [6500, 95], [6800, 55]], ch: 103, grip: 0.87, long: 1.011, scx: 1.285 },
  atelier: { avant: 0.54, boite: 6, ch: 145, grip: 0.808, long: 1.208, bride: 160 },
  emissaire: { boite: 6, courbe: [[0, 150], [1000, 225], [1500, 315], [2000, 340], [2750, 332], [3250, 303], [3750, 271.6], [4200, 218], [4600, 140], [4900, 70]], annonce: 145, ch: 145, avant: 0.58, grip: 0.86, long: 1.059, motricite: 1.1, bride: 182 },
  emissaire_elec: { nm: 245, avant: 0.53, grip: 0.70, long: 1.18, bride: 130 },
  musette: { regimes: [4750, 5000], courbe: [[0, 60], [900, 88], [1400, 106], [2000, 112], [2800, 110], [3600, 103], [4200, 97], [4600, 91.6], [4900, 78], [5200, 40]], annonce: 60, ch: 60, avant: 0.60, grip: 0.82, long: 1.05 },
  nevada: { nm: 3514, avant: 0.48, grip: 0.858, long: 1.068, motricite: 1.283, finale: 0.84, bride: 412 },
  citadine: { croisiere: 2800, masse: 1070, ch: 113, nm: 196, plein: 2000, avant: 0.62, grip: 1.021, long: 1.048, scx: 0.658 },
  rallye: { masse: 1500, ch: 270, nm: 366, plein: 3200, avant: 0.58, grip: 0.932, long: 0.992, scx: 0.77 },
  electrique: { masse: 1844, ch: 440, nm: 701, avant: 0.48, grip: 0.896, long: 0.994, bride: 233 },
  colibri: { annonce: 165, masse: 1110, ch: 185, nm: 258, plein: 2600, avant: 0.62, grip: 0.981, long: 1.004, scx: 0.742 },
  chamois: { avant: 0.62, annonce: 76, boite: 4, regimes: [6200, 6500], courbe: [[0, 55], [1000, 84], [2000, 102], [3000, 107], [4200, 104], [5000, 99], [5800, 92], [6300, 78], [6800, 45]], ch: 83, grip: 1.012, long: 0.872, scx: 0.94 },
  groupeb: { annonce: 480, regimes: [7800, 8200], courbe: [[0, 110], [2000, 190], [3400, 330], [4500, 450], [5500, 480], [6500, 470], [7500, 448], [8100, 380], [8600, 220]], ch: 505, avant: 0.5, grip: 1.052, long: 0.875, motricite: 1.03, scx: 1.213, finale: 1.22 },
  onyx: { annonce: 234, courbe: [[0, 110], [1000, 165], [2500, 225], [3700, 250], [4700, 239], [5700, 241], [7000, 234.8], [7500, 200], [7800, 125]], ch: 243, avant: 0.53, grip: 1.008, long: 0.998, scx: 0.91 },
  m4: { annonce: 510, boite: 8, croisiere: 2250, masse: 1725, ch: 500, nm: 637, plein: 2500, avant: 0.52, grip: 0.923, long: 1.006, motricite: 1.224, bride: 290, doubleEmbrayage: true },
  vipere: { annonce: 717, regimes: [6100, 6200], courbe: [[0, 400], [1200, 640], [2500, 790], [4000, 875], [4800, 889], [5500, 868], [6000, 839], [6200, 790], [6600, 450]], ch: 748, avant: 0.56, grip: 0.898, long: 0.98, motricite: 1.32, scx: 1.02 },
  // Griffe II (familles.ts) : chronos et vitesses des essais ou estimés ; les diesels pèsent plus sur l'avant.
  griffe2_11: { avant: 0.62, annonce: 60, ch: 60.1, grip: 0.900, long: 1.014, motricite: 0.98, scx: 0.571 },
  griffe2_14: { avant: 0.62, annonce: 75, ch: 70.5, grip: 0.900, long: 1.014, motricite: 0.98, scx: 0.615 },
  griffe2_14v: { avant: 0.625, annonce: 88, ch: 83.3, grip: 0.900, long: 1.028, motricite: 0.99, scx: 0.637 },
  griffe2_16: { avant: 0.63, annonce: 110, ch: 103.7, grip: 0.920, long: 1.026, motricite: 1, scx: 0.616 },
  griffe2_16a: { avant: 0.63, annonce: 110, ch: 95.5, grip: 0.920, long: 1.026, motricite: 1, scx: 0.604 },
  griffe2_rc: { avant: 0.63, annonce: 177, ch: 184.1, grip: 0.980, long: 1.030, motricite: 1, scx: 0.514 },
  griffe2_sw14: { avant: 0.6, annonce: 75, ch: 71.2, grip: 0.900, long: 1.011, motricite: 0.98, scx: 0.630 },
  griffe2_sw16: { avant: 0.6, annonce: 110, ch: 103.8, grip: 0.920, long: 1.021, motricite: 1, scx: 0.653 },
  griffe2_cc16: { avant: 0.605, annonce: 110, ch: 104.5, grip: 0.905, long: 1.023, motricite: 1, scx: 0.613 },
  griffe2_cc16a: { avant: 0.6, annonce: 110, ch: 96.4, grip: 0.92, long: 1.0, scx: 0.594 },
  griffe2_cc20: { avant: 0.6, annonce: 137, ch: 127.6, grip: 0.94, long: 1.0, scx: 0.685 },
  griffe2_14d: { avant: 0.64, annonce: 70, ch: 66.1, nm: 151, plein: 2000, grip: 0.890, long: 1.026, motricite: 0.98, scx: 0.617 },
  griffe2_20d: { avant: 0.65, annonce: 90, ch: 76.6, nm: 179, plein: 2000, grip: 0.900, long: 1.035, motricite: 0.98, scx: 0.539 },
  griffe2_sw20d: { avant: 0.64, annonce: 90, ch: 79.9, nm: 187, plein: 2000, grip: 0.900, long: 1.032, motricite: 0.98, scx: 0.610 },
  griffe2_16d: { avant: 0.65, annonce: 110, ch: 105.5, nm: 230, plein: 1750, grip: 0.910, long: 1.038, motricite: 1, scx: 0.688 },
  griffe2_cc16d: { avant: 0.62, annonce: 110, ch: 98.4, nm: 215, plein: 1750, grip: 0.92, long: 1.0, scx: 0.638 },
  s16: { avant: 0.63, annonce: 137, boite: 5, ch: 135, grip: 0.936, long: 1.016, scx: 0.654 },
  taxi_elec: { avant: 0.48, nm: 350, grip: 0.846, long: 1.167, bride: 160 },
  arc_perf: { masse: 1851, ch: 535, nm: 741, avant: 0.48, grip: 0.92, long: 0.98, motricite: 1.5, bride: 261 },
  eclair_sr: { masse: 1700, nm: 458, avant: 0.47, grip: 0.879, long: 1.07, bride: 225 },
  eclair_roadster: { masse: 1235, nm: 538, avant: 0.36, grip: 0.913, long: 0.955, bride: 201 },
  tribu: { croisiere: 2450, masse: 1540, ch: 151, nm: 252, plein: 1700, avant: 0.58, grip: 0.943, long: 1.132, scx: 0.758 },
  baroudeur: { avant: 0.55, annonce: 213, courbe: [[0, 212], [900, 320], [1400, 465], [1750, 500], [2000, 500], [2800, 465], [3600, 416], [4100, 349], [4600, 198], [4900, 94]], boite: 10, masse: 2400, ch: 192, grip: 0.836, long: 1.028, bride: 170, finale: 1.05 },
  corsaire: { boite: 7, regimes: [7950, 8050], annonce: 720, ch: 679, nm: 726, plein: 3000, avant: 0.415, grip: 0.937, long: 0.981, motricite: 1.17, scx: 0.889, doubleEmbrayage: true },
  maelstrom: { courbe: [[0, 180], [1000, 240], [2000, 330], [3000, 520], [3800, 622], [4500, 644], [5500, 622], [6300, 586], [7200, 536.5], [7400, 515], [7700, 330]], annonce: 550, grip: 0.86, long: 0.93, ch: 590, avant: 0.43, motricite: 1.02, scx: 0.60 },
  quaranta: { grip: 0.897, long: 0.914, ch: 482, nm: 582, plein: 4000, avant: 0.42, motricite: 0.93, scx: 0.696 },
  quaranta_lm: { grip: 1.166, long: 0.862, motricite: 0.924, ch: 720, nm: 706, plein: 4800, avant: 0.42, scx: 0.696 },
  belcanto: { annonce: 380, grip: 0.889, long: 0.927, ch: 398, avant: 0.43, scx: 0.717 },
  selkie_r: { courbe: [[0, 270], [1000, 465], [1800, 610], [2500, 674], [3500, 680], [5000, 677], [5500, 664], [6000, 636], [6500, 594.5], [6800, 510], [7100, 290]], annonce: 550, ch: 590, avant: 0.52, grip: 0.935, long: 0.97, motricite: 1.28, scx: 0.675, bride: 300 },
  ravenscar: { courbe: [[0, 250], [1000, 430], [1800, 565], [2500, 625], [4000, 624], [5500, 620], [6000, 585], [6250, 573], [6500, 545], [6750, 480], [7000, 280]], annonce: 510, ch: 560, avant: 0.52, grip: 0.90, long: 0.97, motricite: 1.17, scx: 0.70, bride: 250 },
  selkie42: { annonce: 265, avant: 0.51, ch: 244, grip: 0.855, long: 0.95, motricite: 0.9, scx: 0.676 },
  cantata: { annonce: 300, avant: 0.50, ch: 300, grip: 0.96, long: 0.96, motricite: 1.0, scx: 0.65 },
  endurance: { boite: 8, annonce: 711, ch: 796, nm: 896, plein: 2300, avant: 0.39, grip: 0.953, long: 1.002, scx: 1.173 },
  crotale1: { avant: 0.49, annonce: 406, ch: 422, grip: 0.905, long: 0.909, motricite: 1.065, scx: 1.101 }, crotale2: { avant: 0.49, annonce: 456, ch: 474, grip: 0.907, long: 0.902, motricite: 1.049, scx: 0.854 }, crotale3: { avant: 0.49, annonce: 507, ch: 527, grip: 0.938, long: 0.949, motricite: 1.027, scx: 0.888 },
  crotale4: { avant: 0.49, annonce: 608, ch: 632, grip: 0.92, long: 0.966, motricite: 1.056, scx: 0.875 }, crotale4_piste: { avant: 0.49, annonce: 608, ch: 632, grip: 0.902, long: 0.984, motricite: 1.065, scx: 1.085 }, crotale5: { avant: 0.49, annonce: 649, ch: 675, grip: 0.934, long: 0.953, motricite: 1.089, scx: 0.883 },
  crotale5_piste: { avant: 0.49, annonce: 654, ch: 680, grip: 0.948, long: 0.946, motricite: 1.075, scx: 1.262 }, kanade: { avant: 0.48, annonce: 560, ch: 582, grip: 0.811, long: 1.014, motricite: 1.216, scx: 0.801 }, kanade_piste: { avant: 0.48, annonce: 571, ch: 594, grip: 0.797, long: 0.996, motricite: 1.179, scx: 0.809 },
  boxer1_t: { avant: 0.39, annonce: 130, ch: 109, grip: 0.678, long: 0.928, motricite: 0.85, scx: 0.565 }, boxer1_s: { avant: 0.39, annonce: 190, ch: 168, grip: 0.698, long: 0.94, motricite: 0.85, scx: 0.622 }, boxer1_rs: { avant: 0.39, annonce: 210, ch: 193, grip: 0.731, long: 0.888, motricite: 0.904, scx: 0.634 },
  boxer2_30: { avant: 0.39, annonce: 204, ch: 188, grip: 0.712, long: 0.990, motricite: 0.85, scx: 0.675 }, boxer2_32: { avant: 0.39, annonce: 231, ch: 213, grip: 0.716, long: 0.994, motricite: 0.898, scx: 0.676 }, boxer2_t: { avant: 0.39, annonce: 300, ch: 276, grip: 0.743, long: 0.986, scx: 0.743 },
  boxer3_c: { avant: 0.39, grip: 0.755, long: 0.996, scx: 0.651 }, boxer3_rs: { avant: 0.39, annonce: 260, ch: 254, grip: 0.816, long: 0.912, scx: 0.666 }, boxer3_t: { avant: 0.39, annonce: 360, ch: 336, grip: 0.793, long: 0.984, scx: 0.715 },
  boxer4_c: { avant: 0.39, annonce: 285, ch: 267, grip: 0.778, long: 0.994, scx: 0.589 }, boxer4_rs: { avant: 0.39, annonce: 300, ch: 276, grip: 0.844, long: 0.907, scx: 0.614 }, boxer4_t: { avant: 0.39, annonce: 408, ch: 375, grip: 0.838, long: 0.958, scx: 0.723 }, boxer4_clubt: { avant: 0.39, annonce: 430, ch: 396, grip: 0.855, long: 0.912, motricite: 0.876, scx: 0.719 },
  boxer5_c: { avant: 0.39, annonce: 300, ch: 276, grip: 0.772, long: 1.025, motricite: 0.975, scx: 0.592 }, boxer5_club: { avant: 0.39, annonce: 381, ch: 355, grip: 0.872, long: 0.914, scx: 0.585 }, boxer5_t: { avant: 0.39, annonce: 420, ch: 386, grip: 0.841, long: 0.973, motricite: 0.85, scx: 0.622 }, boxer5_clubt: { avant: 0.39, annonce: 462, ch: 425, grip: 0.881, long: 0.917, motricite: 0.939, scx: 0.599 },
  boxer6_c: { avant: 0.39, annonce: 325, ch: 299, grip: 0.806, long: 0.98, motricite: 0.949, scx: 0.598 }, boxer6_s: { avant: 0.39, annonce: 355, ch: 327, grip: 0.837, long: 0.961, motricite: 0.936, scx: 0.588 }, boxer6_sa: { avant: 0.39, annonce: 385, ch: 354, grip: 0.831, long: 0.984, motricite: 0.972, scx: 0.496 }, boxer6_club: { avant: 0.39, annonce: 415, ch: 382, grip: 0.899, long: 0.926, scx: 0.594 }, boxer6_t: { avant: 0.39, annonce: 480, ch: 442, grip: 0.863, long: 0.974, motricite: 0.85, scx: 0.672 },
  boxer7_s: { avant: 0.39, annonce: 400, ch: 368, grip: 0.867, long: 0.953, scx: 0.562 }, boxer7_sa: { avant: 0.39, annonce: 400, ch: 368, grip: 0.874, long: 0.95, scx: 0.634 }, boxer7_s2: { avant: 0.39, annonce: 420, ch: 411, grip: 0.872, long: 0.968, motricite: 0.981, scx: 0.608 }, boxer7_club: { avant: 0.39, annonce: 500, ch: 560, grip: 0.924, long: 0.959, motricite: 1.047, scx: 0.821 }, boxer7_clubt: { avant: 0.39, annonce: 700, ch: 784, grip: 0.978, long: 0.935, motricite: 1.14, scx: 0.855 },
  boxer8_c: { avant: 0.39, grip: 0.866, long: 0.974, scx: 0.69 }, boxer8_s: { avant: 0.39, annonce: 450, ch: 504, grip: 0.883, long: 0.97, motricite: 1.081, scx: 0.82 }, boxer8_gts: { avant: 0.39, annonce: 480, ch: 538, grip: 0.9, long: 0.968, motricite: 1.12, scx: 0.738 }, boxer8_club: { avant: 0.39, annonce: 510, ch: 561, grip: 0.949, long: 0.963, motricite: 1.022, scx: 0.821 }, boxer8_ts: { avant: 0.39, annonce: 650, ch: 728, grip: 0.916, long: 0.986, motricite: 1.061, scx: 0.847 },
  berline_l6: { boite: 8, croisiere: 2200, masse: 1670, ch: 375, nm: 502, plein: 1900, avant: 0.51, grip: 0.966, long: 0.992, motricite: 1.198, bride: 250, doubleEmbrayage: true },
  supercar: { boite: 7, masse: 1510, ch: 587, avant: 0.41, grip: 0.951, long: 1, motricite: 1.098, scx: 0.816, doubleEmbrayage: true },
  mirabelle: { annonce: 90, ch: 79, nm: 128, plein: 2300, boite: 5, avant: 0.62, grip: 0.93, long: 1.126, motricite: 1.06, scx: 0.61 },
  pastille: { annonce: 82, ch: 76, nm: 112, plein: 2750, boite: 5, avant: 0.62, grip: 0.915, long: 1.05, scx: 0.655 },
  codru: { annonce: 90, ch: 86, nm: 137, plein: 2250, boite: 5, avant: 0.61, grip: 0.89, long: 1.213, motricite: 1.03, scx: 0.71 },
  // Estuaire II et III, Arceau : chronos et vitesses des fiches ; `annonce` est la puissance commerciale.
  estu2_12: { nm: 230, plein: 1750, boite: 6, avant: 0.61, grip: 0.821, scx: 0.655, annonce: 130, ch: 120, long: 1.094, motricite: 0.926 },
  estu2_12a: { nm: 230, plein: 1750, boite: 8, doubleEmbrayage: false, avant: 0.61, grip: 0.819, scx: 0.629, annonce: 130, ch: 120, long: 1.101, motricite: 0.928 },
  estu2_15d: { nm: 300, plein: 1750, boite: 8, avant: 0.62, grip: 0.838, scx: 0.66, annonce: 130, ch: 125, long: 1.094 },
  estu2_sw: { nm: 300, plein: 1750, boite: 8, avant: 0.59, grip: 0.816, scx: 0.692, long: 1.095 },
  estu2_thp: { nm: 285, plein: 1750, boite: 6, avant: 0.62, grip: 0.862, scx: 0.681, annonce: 205, ch: 190, long: 1.077, motricite: 0.981 },
  estu2_gtd: { nm: 400, plein: 2000, boite: 6, avant: 0.63, grip: 0.849, scx: 0.73, annonce: 180, ch: 166, long: 1.101, motricite: 0.939 },
  estu2_s250: { nm: 330, plein: 1900, boite: 6, avant: 0.62, grip: 0.857, scx: 0.56, bride: 250, long: 1.051, motricite: 1.12 },
  estu2_s270: { nm: 330, plein: 1900, boite: 6, avant: 0.62, grip: 0.842, scx: 0.569, bride: 250, long: 1.066, motricite: 1.15 },
  estu2_s263: { nm: 340, plein: 2000, boite: 6, avant: 0.62, grip: 0.863, scx: 0.566, bride: 250, long: 1.042, motricite: 1.15 },
  estu3_12: { nm: 230, plein: 1750, boite: 8, avant: 0.61, grip: 0.821, scx: 0.591, annonce: 130, ch: 120, long: 1.111 },
  estu3_15d: { nm: 300, plein: 1750, boite: 8, avant: 0.62, grip: 0.817, scx: 0.609, annonce: 130, ch: 120, long: 1.118, motricite: 0.894 },
  estu3_sw: { nm: 230, plein: 1750, boite: 8, avant: 0.59, grip: 0.819, scx: 0.641, annonce: 130, ch: 124, long: 1.095, motricite: 0.978 },
  estu3_hr180: { avant: 0.57, grip: 0.843, scx: 0.533, bride: 225, annonce: 180, ch: 197, long: 1.088 },
  estu3_hr225: { avant: 0.57, grip: 0.845, scx: 0.708, bride: 235, long: 1.083 },
  estu3_elec: { nm: 260, avant: 0.55, grip: 0.87, bride: 170, scx: 0.476, annonce: 156, ch: 152, long: 1.097 },
  arceau_200: { nm: 275, plein: 1700, boite: 6, avant: 0.62, grip: 0.862, scx: 0.65, annonce: 200, ch: 187, long: 1.053 },
  arceau_r: { nm: 330, plein: 1900, boite: 6, avant: 0.62, grip: 0.865, scx: 0.566, bride: 250, long: 1.034, motricite: 1.18 },
  estuaire: { annonce: 120, ch: 114, nm: 282, plein: 1750, boite: 6, avant: 0.61, grip: 0.825, long: 1.10, scx: 0.65 },
  belvedere: { annonce: 130, ch: 123, nm: 224, plein: 1750, boite: 6, avant: 0.61, grip: 0.815, long: 1.10, scx: 0.71 },
  versant: { annonce: 130, ch: 114, nm: 280, plein: 1750, boite: 6, avant: 0.61, grip: 0.81, long: 1.10, scx: 0.68 },
  plai: { annonce: 115, ch: 112, nm: 260, plein: 1750, boite: 6, avant: 0.60, grip: 0.77, long: 1.188, motricite: 1.07, scx: 0.70 },
  biglia: { annonce: 69, ch: 67, boite: 5, regimes: [6000, 6300], courbe: [[0, 48], [1000, 74], [2000, 94], [3000, 102], [4000, 98], [5000, 92], [5500, 88.1], [6000, 78], [6300, 64], [6600, 38]], avant: 0.63, grip: 0.900, long: 1.091, motricite: 1.04, scx: 0.66 },
  rainette: { annonce: 55, ch: 56, boite: 5, regimes: [5600, 6000], courbe: [[0, 44], [1000, 68], [2000, 84], [2800, 90], [3600, 86], [4500, 80], [5300, 72.9], [5700, 64], [6000, 54], [6300, 32]], avant: 0.62, grip: 0.870, long: 1.004, motricite: 0.99, scx: 0.66 },
  noisette: { annonce: 68, ch: 65, boite: 5, regimes: [6200, 6500], courbe: [[0, 42], [1000, 64], [2000, 80], [3600, 93], [4800, 88], [5500, 84], [6000, 79.6], [6300, 70], [6500, 60], [6800, 34]], avant: 0.62, grip: 0.890, long: 1.066, motricite: 1.03, scx: 0.66 },
  luciole: { avant: 0.62, masse: 1000, ch: 78, grip: 0.978, long: 1.047, scx: 0.64 },
  zephyr_r: { masse: 1430, ch: 329, nm: 420, plein: 2600, avant: 0.61, grip: 0.93, long: 1.025, motricite: 1.075, scx: 0.748 },
  bronco68: { ch: 285, avant: 0.56, grip: 0.88, long: 0.951, motricite: 1.131, scx: 1.69 },
  riviera: { boite: 9, croisiere: 2100, masse: 1850, ch: 478, nm: 655, plein: 1900, avant: 0.53, grip: 0.919, long: 1.005, motricite: 1.21, bride: 280, doubleEmbrayage: true },
  kitsune_370: { annonce: 332, courbe: [[0, 150], [1000, 240], [2500, 315], [4000, 350], [5200, 363], [6200, 350], [7000, 333], [7500, 295], [7900, 180]], ch: 338, avant: 0.54, grip: 0.916, long: 1.048, motricite: 1.096, bride: 250 },
  gransport: { boite: 7, regimes: [8800, 8900], courbe: [[0, 300], [1500, 440], [3500, 575], [5000, 660], [7000, 718], [8000, 690], [8500, 661], [8900, 600], [9300, 360]], avant: 0.47, grip: 0.937, long: 0.999, motricite: 1.3, scx: 0.951, doubleEmbrayage: true },
  gti7: { boite: 6, annonce: 220, croisiere: 2600, ch: 206, avant: 0.6, grip: 0.916, long: 1.071, motricite: 1.1, scx: 0.661 },
  mx: { avant: 0.51, ch: 119, grip: 0.984, long: 0.98, scx: 0.839 },
  quadri: { annonce: 510, boite: 8, croisiere: 2250, ch: 506, nm: 596, plein: 2500, avant: 0.5, grip: 0.936, long: 1.05, motricite: 1.185, scx: 0.85, doubleEmbrayage: true },
  foudre_x: { nm: 1797, avant: 0.49, grip: 0.84, long: 0.986, motricite: 1.026, bride: 262 },
  avant_rs: { boite: 8, annonce: 600, croisiere: 2200, ch: 573, nm: 765, plein: 2100, avant: 0.55, grip: 0.877, long: 1.001, bride: 280 },
  urus: { boite: 8, ch: 657, nm: 860, plein: 2250, avant: 0.55, grip: 0.997, long: 1.051, scx: 1.123, doubleEmbrayage: true },
  facteur: { avant: 0.6, boite: 5, ch: 91, grip: 0.915, long: 1.194, motricite: 1.142, scx: 0.883 },
  absolue: { boite: 7, ch: 1500, nm: 1600, plein: 2100, avant: 0.43, grip: 0.855, long: 0.978, bride: 420, doubleEmbrayage: true, motricite: 0.92, scx: 0.8 },
  coupe: { avant: 0.53, ch: 198, grip: 0.953, long: 0.98, scx: 0.722 },
  gt3rs: { avant: 0.39, masse: 1450, ch: 534, grip: 1.056, long: 0.948, scx: 0.923, doubleEmbrayage: true },
  puce: { avant: 0.62, annonce: 64, nm: 97.5, plein: 2600, ch: 60, grip: 0.876, long: 1.039, bride: 140 },
  mistral: { annonce: 150, boite: 6, croisiere: 2450, ch: 140, nm: 234, plein: 1700, avant: 0.6, grip: 0.923, long: 1.146, scx: 0.628 },
  berlinette: { avant: 0.43, annonce: 125, boite: 5, regimes: [6700, 7000], courbe: [[0, 60], [1000, 95], [2500, 132], [4000, 146], [5000, 150], [6000, 146.3], [6600, 128], [7000, 110], [7400, 65]], ch: 121, grip: 0.984, long: 0.88, scx: 0.53 },
  berlinette250: { ch: 252, nm: 320, plein: 2000, avant: 0.44, grip: 0.98, long: 1.04, motricite: 1.12, scx: 0.621, bride: 250, doubleEmbrayage: true },
  // Berlinette II (familles.ts) : chronos et vitesses du constructeur ; freinage et tenue estimés hors de la version d'origine.
  berl2_252l: { ch: 252, nm: 320, plein: 2000, avant: 0.44, grip: 0.98, long: 1.04, motricite: 1.12, scx: 0.621, bride: 250, doubleEmbrayage: true },
  berl2_252v: { ch: 252, nm: 320, plein: 2000, avant: 0.44, grip: 0.98, long: 1.04, motricite: 1.12, scx: 0.621, bride: 250, doubleEmbrayage: true },
  berl2_292: { ch: 292, nm: 320, plein: 2000, avant: 0.44, grip: 1.01, long: 1.04, motricite: 1.12, scx: 0.621, bride: 260, doubleEmbrayage: true },
  berl2_292v: { ch: 292, nm: 320, plein: 2000, avant: 0.44, grip: 0.98, long: 1.04, motricite: 1.12, scx: 0.621, bride: 250, doubleEmbrayage: true },
  berl2_300v: { ch: 300, nm: 340, plein: 2400, avant: 0.44, grip: 0.98, long: 1.04, motricite: 1.12, scx: 0.621, bride: 250, doubleEmbrayage: true },
  berl2_300: { ch: 300, nm: 340, plein: 2400, avant: 0.44, grip: 1.01, long: 1.04, motricite: 1.12, scx: 0.621, bride: 260, doubleEmbrayage: true },
  berl2_300a: { ch: 300, nm: 340, plein: 2400, avant: 0.44, grip: 1.01, long: 1.04, motricite: 1.12, scx: 0.621, bride: 275, doubleEmbrayage: true },
  berl2_300s: { ch: 300, nm: 340, plein: 2400, avant: 0.44, grip: 1.01, long: 1.04, motricite: 1.12, scx: 0.621, bride: 275, doubleEmbrayage: true },
  berl2_300p: { ch: 300, nm: 340, plein: 2400, avant: 0.44, grip: 1.09, long: 0.97, motricite: 1.12, scx: 0.621, bride: 285, doubleEmbrayage: true },
  berl2_300c: { ch: 300, nm: 340, plein: 2400, avant: 0.44, grip: 1.09, long: 0.97, motricite: 1.12, scx: 0.621, bride: 285, doubleEmbrayage: true },
  berl2_300e: { ch: 300, nm: 340, plein: 2400, avant: 0.44, grip: 1.09, long: 0.97, motricite: 1.12, scx: 0.621, bride: 285, doubleEmbrayage: true },
  berl2_345: { ch: 345, nm: 420, plein: 3200, avant: 0.44, grip: 1.13, long: 0.97, motricite: 1.12, scx: 0.621, bride: 280, doubleEmbrayage: true },
  berl2_270k: { ch: 270, nm: 320, plein: 2000, avant: 0.44, grip: 1.2, long: 0.97, motricite: 1.12, scx: 0.621 },
  berl2_350k: { ch: 350, nm: 420, plein: 3200, avant: 0.44, grip: 1.2, long: 0.97, motricite: 1.12, scx: 0.621 },
  farallon: { annonce: 150, boite: 6, croisiere: 2400, ch: 142, nm: 244, plein: 1500, avant: 0.6, grip: 0.86, long: 1.151, motricite: 1.151, scx: 0.75, bride: 204 },
  farallon_a: { annonce: 150, doubleEmbrayage: true, boite: 7, croisiere: 2250, ch: 130, nm: 240, plein: 1500, avant: 0.6, grip: 0.86, long: 1.088, motricite: 1.05, scx: 0.75, bride: 204 },
  farallon_hr: { annonce: 245, ch: 225, avant: 0.57, grip: 0.9, long: 1.02, scx: 0.73, bride: 210 },
  farallon_x: { annonce: 310, nm: 400, plein: 2000, ch: 290, avant: 0.59, grip: 0.95, long: 1.02, motricite: 1.07, scx: 0.77, boite: 7, croisiere: 2400, bride: 250 },
  farallon_c: { annonce: 390, nm: 480, plein: 2250, ch: 352, avant: 0.58, grip: 0.97, long: 1.02, motricite: 1.07, scx: 0.78, boite: 7, croisiere: 2400, bride: 250, regimes: [6800, 7100] },
  braise: { ch: 220, nm: 300, avant: 0.57, grip: 0.930, long: 0.966, motricite: 1.35, scx: 0.72, bride: 170 },
  fleuret430: { courbe: [[0, 210], [1000, 320], [2000, 405], [2800, 438], [4000, 442], [5500, 441], [6500, 440], [6950, 440.6], [7150, 415], [7500, 260]], avant: 0.39, grip: 1.04, long: 0.81, motricite: 1.18, scx: 0.81 },
  sylphe: { annonce: 120, courbe: [[0, 75], [1000, 120], [2000, 152], [3000, 165], [4200, 161], [5500, 153.2], [6200, 134], [6800, 114], [7000, 104], [7300, 72]], ch: 132, avant: 0.39, grip: 1.070, long: 0.920, motricite: 1.25, scx: 0.75 },
  alcyon: { courbe: [[0, 195], [1000, 300], [2000, 380], [3500, 420], [5000, 420], [6000, 419], [6800, 418.3], [7000, 392], [7350, 240]], avant: 0.39, grip: 0.98, long: 0.91, motricite: 1.16, scx: 0.80 },
  brise: { avant: 0.52, grip: 0.965, long: 0.985, scx: 0.715 },
  brise_rf: { avant: 0.52, grip: 0.96, long: 0.965, scx: 0.70 },
  sorano2000: { avant: 0.50, grip: 0.96, long: 1.00, motricite: 1.05, scx: 0.78 },
  kitsune: { annonce: 405, croisiere: 2300, ch: 372, nm: 437, plein: 1900, avant: 0.55, grip: 0.926, long: 1.027, motricite: 1.13, bride: 250, doubleEmbrayage: true },
  godai: { annonce: 570, ch: 638, nm: 713, plein: 3000, avant: 0.54, grip: 0.892, long: 1.02, scx: 0.97, doubleEmbrayage: true },
  stingray: { annonce: 670, boite: 8, regimes: [8500, 8600], courbe: [[0, 260], [1500, 400], [3500, 540], [5000, 600], [6300, 623], [7500, 598], [8400, 560], [8600, 520], [9000, 320]], masse: 1660, ch: 692, avant: 0.4, grip: 1.095, long: 0.883, motricite: 1.135, scx: 1.05, doubleEmbrayage: true },
  swift: { avant: 0.62, ch: 135, grip: 1.01, long: 1.077, motricite: 1.02, scx: 0.76 },
  ambassade: { avant: 0.51, annonce: 197, boite: 9, croisiere: 2200, ch: 182, nm: 296, plein: 1700, grip: 0.92, long: 1.177, motricite: 1.13, scx: 0.59 },
  eclair_y: { nm: 701, avant: 0.48, grip: 0.867, long: 1.058, motricite: 1.005, bride: 217 },
  eclair_r2: { nm: 2011, avant: 0.42, grip: 0.892, long: 0.977, motricite: 1.211, finale: 0.84, bride: 400 },
  massif: { croisiere: 2500, ch: 198, nm: 314, plein: 1700, avant: 0.57, grip: 0.935, long: 1.126, scx: 0.853 },
  colosse: { boite: 10, courbe: [[0, 420], [1200, 650], [2500, 800], [4250, 868], [5200, 855], [6000, 819.4], [6500, 700], [6800, 420]], annonce: 700, masse: 2756, ch: 692, avant: 0.57, grip: 0.823, long: 1.055, motricite: 1.144, bride: 183, doubleEmbrayage: true },
  tempete: { boite: 7, regimes: [8600, 8700], courbe: [[0, 270], [1500, 420], [3500, 580], [5500, 690], [6750, 720], [7800, 682], [8500, 636], [8700, 590], [9100, 360]], annonce: 770, ch: 724, avant: 0.43, grip: 0.968, long: 0.983, scx: 0.801 },
  heritage: { avant: 0.39, boite: 6, ch: 430, grip: 1, long: 0.968, motricite: 1.084, scx: 0.99 },
  clairiere: { nm: 300, avant: 0.57, grip: 0.87, long: 1.05, motricite: 1.2, scx: 0.6, bride: 170 },
  grelot: { nm: 192, avant: 0.57, grip: 0.85, long: 1.1, motricite: 1.2, scx: 0.58, bride: 130 },
  genette: { nm: 155, avant: 0.57, grip: 0.84, long: 1.1, motricite: 1.2, scx: 0.69, bride: 132 },
  lucane: { nm: 260, avant: 0.57, grip: 0.89, long: 1.0, motricite: 1.25, scx: 0.53, bride: 150 },
  mugur: { nm: 147, avant: 0.57, grip: 0.82, long: 1.1, motricite: 1.2, scx: 0.61, bride: 125 },
  tison: { nm: 262, avant: 0.57, grip: 0.89, long: 1.02, motricite: 1.25, scx: 0.58, bride: 150 },
};
