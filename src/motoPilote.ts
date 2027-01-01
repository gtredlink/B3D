// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Motard articulé : un seul maillage dont chaque sommet suit un os (buste, casque, membres), donc un seul appel de dessin. */
import { CARBONE, Forge, GOMME, matiere, type Matiere } from "./motoFormes.ts";
import type { Gabarit } from "./motoGabarit.ts";
import { casque, type TypeCasque } from "./motoCasque.ts";

/** Une teinte trop claire se confondrait avec la base blanche du casque. */
const sombreOuClair = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255) > 600 ? 0x202227 : c;

export const OS = ["buste", "casque", ...["G", "D"].flatMap((c) => ["bras", "avant", "cuisse", "tibia", "genou", "coude", "main", "botte"].map((n) => n + c))];
/** Longueurs de modelage des membres : bras, avant-bras, cuisse, tibia. */
export const MEMBRES = { bras: 0.3, avant: 0.29, cuisse: 0.44, tibia: 0.43 };
export const EPAULE: [number, number, number] = [0.185, 0, 0.38], HANCHE: [number, number, number] = [0.1, -0.02, -0.08];

/** Géométrie du pilote, chaque partie modelée dans le repère de son os. `veste` vient de la fiche, comme pour le pantin éjecté. */
export function pilote(G: Gabarit, veste: number) {
  const F = new Forge(), sport = G.genre === "sport", cuir = sport || G.genre === "sm" || G.genre === "naked";
  const V: Matiere = matiere(veste, cuir ? 0.5 : 0.82, 0, cuir ? 0.25 : 0), P = matiere(0x3a3f4c, cuir ? 0.55 : 0.85), N = matiere(0x1c1d22, 0.5, 0, 0.2), CASQUE = matiere(0xe4e8ee, 0.22, 0, 1);
  const os = (n: string) => { F.osCourant = OS.indexOf(n); };
  // Buste : z le long de la colonne vertébrale, y vers le dos.
  os("buste");
  F.de(V).coque([[-0.17, -0.08, 0.085, 0.12, 3], [-0.08, -0.1, 0.1, 0.165, 3], [0.06, -0.09, 0.092, 0.15, 3], [0.2, -0.112, 0.105, 0.182, 3], [0.33, -0.1, 0.112, 0.198, 3.2], [0.405, -0.07, 0.09, 0.14, 3], [0.45, -0.05, 0.06, 0.066, 2.6]],
    { n: 20, sub: 4, facette: (u, v) => u < 1.25 / 6 ? P : u < 1.5 / 6 ? N : Math.abs(Math.cos(v * 6.2832)) > 0.8 && u < 3.25 / 6 ? N : u > 3.5 / 6 && u < 3.75 / 6 && Math.sin(v * 6.2832) < 0.35 ? CASQUE : null });
  if (sport) F.de(V).coque([[0.16, 0.08, 0.1, 0.04, 2.6], [0.26, 0.08, 0.15, 0.07, 2.8], [0.38, 0.08, 0.165, 0.075, 2.8], [0.45, 0.06, 0.11, 0.04, 2.6]], { n: 12, sub: 3, facette: (u, v) => Math.abs(v - 0.25) < 1 / 12 ? CASQUE : null });
  F.de(N).tour([[0.425, 0.07], [0.47, 0.066], [0.478, 0.05]], { seg: 14, rot: [0, -Math.PI / 2, 0], p: [0, 0.005, 0] });
  for (const c of [-1, 1]) {
    // Tête d'épaule de la couleur de la manche : le raccord avec le bras reste lisse.
    F.de(V).bille(0.074, [c * 0.183, 0, 0.375], [1, 1, 1], [0, 0, 0], 14);
    F.de(P).bille(0.092, [c * 0.098, -0.02, -0.08], [1, 1, 1], [0, 0, 0], 12);
  }
  // Casque intégral : calotte, mentonnière, visière, aérations.
  os("casque");
  const typeCasque: TypeCasque = G.variante === "cafe" ? "retro" : sport || G.variante === "street" ? "sport" : G.genre === "trail" || G.genre === "sm" ? "trail" : G.genre === "retro" || G.genre === "custom" || G.genre === "scrambler" ? "jet" : "route";
  // Le joueur porte toujours l'intégral blanc à écran bleu irisé ; les motards de la circulation ont le leur, de toutes les couleurs.
  const autre = G.f.visuel.casque;
  if (autre === undefined) casque(F, "route", 0xf3f5f7, 0xf3f5f7, 0xf3f5f7, true); else casque(F, typeCasque, autre, G.f.visuel.couleur, sombreOuClair(G.f.visuel.accent));
  // Membres : cônes galbés le long de y, de l'articulation haute (y négatif) à la basse.
  const fuseau = (l: number, r: number[]) => F.tube(r.map((_, i) => [0, -l / 2 + (l * i) / (r.length - 1), 0]), r, { n: 10, sub: 2 });
  for (const c of ["G", "D"]) {
    os("bras" + c); F.de(V); fuseau(MEMBRES.bras, [0.062, 0.06, 0.052, 0.046]);
    os("avant" + c); F.de(V); fuseau(MEMBRES.avant, [0.046, 0.05, 0.042, 0.036]);
    F.de(N).tube([[0, 0.04, 0], [0, 0.1, 0], [0, 0.15, 0]], [0.043, 0.042, 0.038], { n: 10, sub: 2 });
    os("cuisse" + c); F.de(P); fuseau(MEMBRES.cuisse, [0.086, 0.09, 0.078, 0.066]);
    os("tibia" + c); F.de(P); fuseau(MEMBRES.tibia, [0.064, 0.068, 0.056, 0.046]);
    F.de(N).tube([[0, 0.0, 0], [0, 0.1, 0], [0, 0.22, 0]], [0.06, 0.058, 0.054], { n: 10, sub: 2 });
    os("genou" + c); F.de(cuir ? N : P).bille(0.068, [0, 0, 0], [1, 1, 1], [0, 0, 0], 12);
    if (sport) F.de(matiere(0xd8d8d2, 0.5)).bille(0.04, [(c === "G" ? -1 : 1) * 0.04, 0, -0.03], [0.6, 1, 1], [0, 0, 0], 8);
    os("coude" + c); F.de(cuir ? N : V).bille(0.05, [0, 0, 0], [1, 1, 1], [0, 0, 0], 10);
    os("main" + c); F.de(N).galet([0.092, 0.056, 0.105], [0, 0.004, 0], [0, 0, 0], 0.024, 2).de(CARBONE).galet([0.08, 0.02, 0.04], [0, 0.032, -0.028], [0, 0, 0], 0.008, 1);
    os("botte" + c);
    F.de(N).coque([[-0.175, -0.04, 0.02, 0.03, 3], [-0.12, -0.045, 0.046, 0.046, 3.4], [-0.01, -0.045, 0.075, 0.05, 3.4], [0.07, -0.045, 0.1, 0.048, 3.4], [0.105, -0.04, 0.09, 0.03, 3]], { n: 10, sub: 3 });
    F.de(GOMME).galet([0.096, 0.016, 0.285], [0, -0.05, -0.035], [0, 0, 0], 0.007, 1);
    if (sport) F.de(matiere(0xd8d8d2, 0.5)).galet([0.03, 0.02, 0.05], [(c === "G" ? -1 : 1) * 0.045, -0.01, -0.13], [0, 0, 0], 0.008, 1);
  }
  return F.geometrie(true);
}
