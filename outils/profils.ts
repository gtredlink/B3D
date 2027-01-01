// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Relevés de profil : points mesurés sur une photo de profil du vrai modèle, pour contrôler la silhouette du jeu.
 * u = abscisse depuis l'essieu avant, en part d'empattement (négatif devant) ; v = hauteur au-dessus du sol, en part de la
 * hauteur hors tout. Relever : contacts des deux roues au sol et haut du pavillon en pixels, puis chaque point de la ligne.
 * Contrôle : `node outils/profils.ts [id]` ; test : tests/profils.test.ts.
 */
import { VOITURES } from "../src/voitures.ts";
import { tracer, coter, planDe } from "../src/autoStyles.ts";
import { portraitDe } from "../src/autoPortraits.ts";
import { Carene } from "../src/autoCoque.ts";

type P = readonly [number, number];
export interface Releve {
  /** Ligne du dessus sur l'axe, du pied de pare-brise au bout arrière. */
  dessus: readonly P[];
  /** Pied et sommet du pare-brise sur l'axe ; bas de lunette ; pied et sommet du montant central ; hauteur de ceinture au milieu de la porte. */
  pareBrise?: readonly [P, P]; lunette?: P; montant?: readonly [P, P]; ceinture?: P;
}
export const RELEVES: Record<string, Releve> = {
  heritage: {
    dessus: [[0.249, 0.707], [0.456, 0.963], [0.603, 1.0], [0.744, 0.989], [0.876, 0.941], [0.967, 0.868], [1.040, 0.804], [1.140, 0.729], [1.184, 0.694], [1.265, 0.627], [1.346, 0.552]],
    pareBrise: [[0.249, 0.707], [0.456, 0.963]], lunette: [1.140, 0.729], montant: [[0.748, 0.675], [0.803, 0.905]], ceinture: [0.60, 0.674],
  },
  gt3rs: { dessus: [[0.431, 0.945], [0.603, 1.0], [0.826, 0.936], [0.945, 0.861], [1.049, 0.807], [1.198, 0.727]] },
  cantata: { dessus: [[0.65, 0.997], [0.70, 0.991], [0.80, 0.977], [0.90, 0.954], [1.00, 0.897], [1.10, 0.840], [1.20, 0.779], [1.30, 0.725], [1.40, 0.696]] },
  fleuret430: { dessus: [[0.083, 0.69], [0.247, 0.85], [0.429, 0.979], [0.585, 1], [0.737, 0.97], [0.914, 0.846], [1.083, 0.8], [1.26, 0.775]] },
  sylphe: { dessus: [[0.19, 0.685], [0.417, 0.974], [0.451, 0.974], [0.738, 0.767], [0.93, 0.758], [1.147, 0.736]] },
  alcyon: { dessus: [[0.094, 0.675], [0.265, 0.853], [0.436, 0.984], [0.591, 1], [0.751, 0.967], [0.925, 0.849], [1.092, 0.8], [1.252, 0.771]] },
  bramwell_s: { dessus: [[0.388, 0.839], [0.525, 0.976], [0.640, 1.000], [0.823, 0.957], [1.002, 0.816], [1.177, 0.733]] },
  belgrave: { dessus: [[0.413, 0.826], [0.549, 0.973], [0.687, 1.000], [0.879, 0.961], [1.047, 0.819], [1.228, 0.730]] },
};
export interface Ecart { point: string; mesure: number; jeu: number; ecart: number }
/** Écarts verticaux (part de la hauteur) entre le relevé et la voiture du jeu ; les abscisses de repères sont comparées ramenées à la hauteur. */
export function comparer(id: string): Ecart[] {
  const f = VOITURES.find((v) => v.id === id)!, r = RELEVES[id];
  const m = { id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L: f.longueur, l: f.largeur, h: f.visuel.hauteur!, emp: f.empattement, r: f.rayonRoue, electrique: Boolean(f.electrique) };
  const t = tracer(m), c = coter(m, t), plan = planDe(m, t, c, 1), ca = new Carene(plan), p = portraitDe(m), out: Ecart[] = [];
  const dit = (point: string, mesure: number, jeu: number) => out.push({ point, mesure, jeu, ecart: Math.abs(mesure - jeu) });
  const haut = (u: number) => ca.surDessus(c.zEssAv + u * m.emp, 0).y / m.h, versH = (z: number) => (z - c.zEssAv) / m.h, k = m.emp / m.h;
  for (const [u, v] of r.dessus) dit(`dessus à ${u}`, v, haut(u));
  if (r.pareBrise) { dit("pied de pare-brise (recul)", r.pareBrise[0][0] * k, versH(c.zBaie)); dit("sommet de pare-brise (recul)", r.pareBrise[1][0] * k, versH(c.zHaut)); }
  if (r.lunette && p?.lunette?.dessus) dit("bas de lunette (recul)", r.lunette[0] * k, versH(c.zAr - Math.min(...p.lunette.dessus.map((q) => q[1]))));
  if (r.montant && p?.montants) { const [b, h] = p.montants[0], d0 = c.zEssAv - c.zAv; dit("pied du montant (recul)", r.montant[0][0] * k, (b - d0) / m.h); dit("sommet du montant (recul)", r.montant[1][0] * k, (h - d0) / m.h); }
  if (r.ceinture) dit("ceinture", r.ceinture[1], ca.haut(c.zEssAv + r.ceinture[0] * m.emp) / m.h);
  return out;
}
if (process.argv[1]?.endsWith("profils.ts")) for (const id of process.argv[2] ? [process.argv[2]] : Object.keys(RELEVES)) {
  console.log(id); for (const e of comparer(id)) console.log(`  ${e.ecart > 0.03 ? "✖" : "✔"} ${e.point.padEnd(32)} vrai ${e.mesure.toFixed(3)}  jeu ${e.jeu.toFixed(3)}  écart ${(e.ecart * 100).toFixed(1)} %`);
}
