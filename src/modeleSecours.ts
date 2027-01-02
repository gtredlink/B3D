// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Caisses des véhicules de secours : ambulance sur grand fourgon, fourgon pompe-tonne à double cabine, camion-citerne feux de forêt.
 * Même méthode que les utilitaires du trafic (peaux galbées de modeleUtilitaire.ts), plus un vrai poste de conduite pour la vue intérieure.
 */
import * as THREE from "three";
import type { Caisse, Options } from "./autoCaisse.ts";
import { M, Soupe, type Carene } from "./autoCoque.ts";
import type { Habitacle } from "./autoHabitacle.ts";
import { coter, tracer, type Mesures } from "./autoStyles.ts";
import { detailsNez, entre, matiereNez, nezFourgon, outils, passageRoue, peau, type Anneau } from "./modeleUtilitaire.ts";
import { autobus } from "./modeleAutobus.ts";
import { NEZ_LOURDS, PNEUS_LOURDS } from "./voituresBus.ts";
import { NEZ_SECOURS } from "./voituresSecours.ts";

const NOIR = 0x0c0e11, BRUT = 0x1b1d21, ROUGE = 0xc4161c, ALU = 0xc3c8ce, GRIS = 0x8d949c, BLANC = 0xf4f6f7, JAUNE = 0xe6e11c, BLEU = 0x1f4fa8, VERRE_PHARE = 0xdde4ea;
const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

/** Gyrophare : centre du socle et longueur du feu (rampe) selon x. */
export interface Gyro { x: number; y: number; z: number; l: number }
/** Poste de conduite d'une cabine carrée. Toutes les cotes dans le repère de la caisse. */
export interface Poste { /** Poste d'autobus : ouvert sur la salle, porte à droite. */ bus?: boolean; x: number; demi: number; plancher: number; assise: number; oeil: number; zOeil: number; zPlanche: number; yPlanche: number; toit: number; fond: number; incl: number; baie: number }
export interface EquipementSecours { gyros: Gyro[]; poste: Poste; /** Buse de la lance. */ lance: [number, number, number] }

// --- Lettrage : police 5 × 7, une ligne de points par octet. ---
export const LETTRES: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [15, 16, 16, 16, 16, 16, 15], E: [31, 16, 16, 30, 16, 16, 31], I: [14, 4, 4, 4, 4, 4, 14], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], U: [17, 17, 17, 17, 17, 17, 14], T: [31, 4, 4, 4, 4, 4, 4],
  F: [31, 16, 16, 30, 16, 16, 16], G: [15, 16, 16, 19, 17, 17, 15], Z: [31, 1, 2, 4, 8, 16, 31], D: [30, 17, 17, 17, 17, 17, 30], "1": [4, 12, 4, 4, 4, 4, 14], "5": [31, 16, 30, 1, 1, 17, 14], "8": [14, 17, 17, 14, 17, 17, 14],
};
/** Écrit `texte`, haut de `h`, centré ; `ry` : 0 = lu de derrière le véhicule, π = lu de devant, ±π/2 = flancs. */
export function ecrire(so: Soupe, texte: string, h: number, x: number, y: number, z: number, ry: number, teinte: number) {
  const p = h / 7, total = (texte.length * 6 - 1) * p, repere = place(x, y, z, 0, ry);
  [...texte].forEach((ch, i) => (LETTRES[ch] ?? []).forEach((ligne, r) => {
    for (let c = 0; c < 5; c++) {
      if (!(ligne & (16 >> c))) continue;
      let n = 1; while (c + n < 5 && ligne & (16 >> (c + n))) n++;
      so.geo(new THREE.PlaneGeometry(n * p, p * 1.02), M.LAQUE, teinte, repere.clone().multiply(place(-total / 2 + (i * 6 + c + n / 2) * p, h / 2 - (r + 0.5) * p, 0)));
      c += n;
    }
  }));
}
/** Chevrons obliques rétroréfléchissants, de part et d'autre de l'axe, sur la face arrière. */
function chevrons(so: Soupe, x0: number, x1: number, y0: number, y1: number, z: number, a: number, b: number) {
  const pas = 0.19, H = y1 - y0;
  for (const s of [-1, 1]) for (let k = -Math.ceil(H / pas); k * pas < x1 - x0; k++) {
    // Bande penchée à 45°, découpée au rectangle.
    const u = (y: number, d: number) => Math.min(x1, Math.max(x0, x0 + k * pas + d + (y - y0))), n = 5;
    for (let i = 0; i < n; i++) {
      const ya = y0 + (H * i) / n, yb = y0 + (H * (i + 1)) / n, q = [[u(ya, 0), ya], [u(ya, pas), ya], [u(yb, pas), yb], [u(yb, 0), yb]].map(([x, y]) => [s * x, y, z, 0, 0, 1, 0, 0, 0]);
      if (q[1][0] === q[0][0] && q[2][0] === q[3][0]) continue;
      const c = (k & 1) === 0 ? a : b, [o, p, r, t] = s > 0 ? q : [q[1], q[0], q[3], q[2]];
      so.facette(o, p, r, M.LAQUE, c); so.facette(o, r, t, M.LAQUE, c);
    }
  }
}

function ambulance(so: Soupe, m: Mesures, coul: number): EquipementSecours {
  const { boite, tube } = outils(so), D = m.L / 2, w = m.l / 2, r = m.r, R = r + 0.075, av = -D + NEZ_SECOURS.ambulance, ar = av + m.emp, h = m.h - 0.12, hv = 2.12;
  // Celle des pompiers est rouge : bande et lettres blanches, appel au 18.
  const rouge = m.id === "secours_vsav", TRAIT = rouge ? BLANC : BLEU;
  const porte: [number, number] = [-D + 1.32, -D + 2.28], lat: [number, number] = [porte[1] + 0.06, porte[1] + 1.2], nez = matiereNez(coul, hv), A: Anneau[] = nezFourgon(hv + 0.36), rec = A[A.length - 1][2], vit: [number, number] = [lat[0] + 0.14, lat[1] - 0.14];
  const c = peau(so, {
    z0: -D, z1: D, w, rav: 0.28, rar: 0.12, arches: [av, ar], R, r, ceinture: 1.03,
    zs: [porte[0], porte[1], lat[1]].flatMap((z) => [z, z + 0.012]).concat(vit, -D + 1.38, porte[1] - 0.08, vit[1] + 0.3, D - 0.5, Array.from({ length: 9 }, (_, k) => -D + 1.1 + k * 0.1)),
    A: [...A, [h - 0.2, 0.085, rec + 0.16, 0.05], [h - 0.08, 0.13, rec + 0.4, 0.08], [h - 0.02, 0.24, rec + 0.68, 0.17], [h, 0.42, rec + 1.0, 0.35]],
    toit: [M.PEINTURE, coul],
    matiere: (y, z, zone, s, u) => {
      // Montant étroit entre pare-brise et déflecteur vitré : la route se voit dans les virages.
      if (entre(y, 1.32, hv) && (zone === "coinAv" && u > 0.4 || zone === "flanc" && z < porte[0])) return [M.VERRE, 0];
      const q = nez(y, zone, u); if (q) return q;
      if (y < 0.6) return [M.PLASTIQUE, zone === "flanc" && y > 0.38 ? BRUT : NOIR];
      if (zone === "flanc") {
        if (entre(z, porte[0], porte[1] - 0.08) && entre(y, 1.32, hv)) return [M.VERRE, 0];
        if (y < hv + 0.05 && (entre(z, porte[1], porte[1] + 0.012) || entre(z, porte[0], porte[0] + 0.012) && y < 1.32 || s > 0 && entre(z, lat[1], lat[1] + 0.012))) return [M.LAQUE, NOIR];
        // Cellule : vitres dépolies, large bande bleue et damier réfléchissant à la ceinture.
        if ((entre(z, ...vit) || s < 0 && entre(z, vit[1] + 0.3, D - 0.5)) && entre(y, 1.6, hv - 0.02)) return [M.LAQUE, 0xb9c6cf];
        if (entre(y, 1.08, 1.29) && z > porte[0] + 0.02) return [M.LAQUE, TRAIT];
        if (entre(y, 0.81, 1.03) && z > porte[1] + 0.02) return [M.LAQUE, JAUNE];
      }
      if (zone === "coinAr") { if (entre(y, 0.8, 1.1)) return [M.FEU, ROUGE]; if (entre(y, 1.1, 1.3)) return [M.CLIGNO, 0]; if (entre(y, 1.3, 1.62)) return [M.FEU, ROUGE]; }
      return [M.PEINTURE, coul];
    },
  });
  for (const a of [av, ar]) passageRoue(so, w, a, r, R);
  detailsNez(so, D, w, c.nez, porte[0] + 0.08);
  // Cellule sanitaire : cloison, plancher.
  boite(m.l - 0.16, h - 0.62, 0.03, 0, 0.3 + (h - 0.5) / 2, porte[1] + 0.05, M.PLASTIQUE, 0xd4dade); boite(m.l - 0.12, 0.06, m.L - 0.3, 0, 0.36, 0, M.PLASTIQUE, NOIR);
  for (const s of [-1, 1]) {
    boite(0.024, 0.036, 0.16, s * (w + 0.004), 1.14, porte[1] - 0.14, M.PLASTIQUE, NOIR);
    const x = s * (c.x(1.45) + 0.004), ry = (s * Math.PI) / 2;
    ecrire(so, rouge ? "POMPIERS" : "AMBULANCE", 0.2, x, 1.46, lat[1] + 0.86, ry, TRAIT); ecrire(so, rouge ? "18" : "15", 0.24, s * (c.x(1.9) + 0.012), 1.92, D - 0.3, ry, rouge ? BLANC : ROUGE);
    // Croix bleue pleine sur la porte.
    boite(0.012, 0.1, 0.34, s * (c.x(1.0) + 0.001), 0.94, porte[0] + 0.45, M.LAQUE, TRAIT); boite(0.012, 0.34, 0.1, s * (c.x(1.0) + 0.001), 0.94, porte[0] + 0.45, M.LAQUE, TRAIT);
  }
  boite(0.02, 0.05, 1.35, c.x(1.45) + 0.004, 1.32, lat[1] + 0.72, M.PLASTIQUE, GRIS); boite(0.024, 0.036, 0.16, w + 0.002, 1.14, lat[0] + 0.14, M.PLASTIQUE, NOIR);
  // Portes arrière vitrées, marchepied.
  boite(0.012, h - 0.85, 0.012, 0, 0.62 + (h - 0.85) / 2, D - 0.004, M.LAQUE, NOIR, -0.012); boite(0.05, 0.2, 0.03, 0.07, 1.3, D + 0.006, M.PLASTIQUE, NOIR); boite(0.52, 0.11, 0.02, -0.42, 0.72, D + 0.006, M.PLASTIQUE, 0xf2f2ee);
  for (const s of [-1, 1]) boite(0.6, 0.46, 0.014, s * 0.42, 1.86, c.dos(1.86) + 0.004, M.LAQUE, 0xb9c6cf, -0.02);
  chevrons(so, 0.02, w - 0.14, 0.84, 1.2, D + 0.006, JAUNE, rouge ? ROUGE : BLEU);
  boite(m.l - 0.1, 0.16, 0.2, 0, 0.5, D + 0.02, M.PLASTIQUE, BRUT); boite(1.2, 0.02, 0.2, 0, 0.59, D + 0.03, M.ALU, GRIS);
  // Climatiseur de toit et rampe.
  boite(0.9, 0.09, 0.7, 0, h + 0.03, 0.7, M.PLASTIQUE, 0xdfe4e8); tube(0.02, 0.3, 0.5, h + 0.015, 1.6, M.PLASTIQUE, NOIR, "z", 6);
  const zR = -D + 2.75;
  boite(1.4, 0.05, 0.24, 0, h + 0.005, zR, M.PLASTIQUE, 0x2a2f36); ecrire(so, rouge ? "POMPIERS" : "AMBULANCE", 0.1, 0, 0.955, -D + 0.028, Math.PI, TRAIT);
  for (const s of [-1, 1]) boite(0.16, 0.05, 0.16, s * 0.72, h - 0.005, D - 0.5, M.PLASTIQUE, 0x2a2f36);
  return {
    gyros: [{ x: -0.42, y: h + 0.03, z: zR, l: 0.5 }, { x: 0.42, y: h + 0.03, z: zR, l: 0.5 }, { x: -0.72, y: h + 0.02, z: D - 0.5, l: 0.13 }, { x: 0.72, y: h + 0.02, z: D - 0.5, l: 0.13 }],
    poste: { x: -m.l * 0.23, demi: w - 0.12, plancher: 0.56, assise: 1.0, oeil: 1.8, zOeil: -D + 1.98, zPlanche: -D + 1.36, yPlanche: 1.3, toit: 2.36, fond: porte[1] + 0.02, incl: 0.62, baie: c.nez(1.33) },
    lance: [0, h, 0],
  };
}

interface Cab { D: number; w: number; zc: number; av: number; r: number; R: number; dy: number; /** Vitre arrière de la double cabine. */ arriere: [number, number]; coul: number }
/** Cabine avancée, vitrée sur deux rangs, commune aux deux camions. `dy` : hauteur ajoutée par le châssis. */
function cabine(so: Soupe, { D, w, zc, av, r, R, dy, arriere, coul }: Cab) {
  const { boite, galbe } = outils(so), vit: [number, number] = [-D + 0.5, -D + 1.42], j1 = -D + 1.52, y = (v: number) => v + dy;
  const joints = [-D + 0.36, j1, arriere[1] + 0.08];
  const cab = peau(so, {
    z0: -D, z1: zc, w, rav: 0.3, rar: 0.1, arches: [av], R, r, ceinture: y(1.2), zs: [...vit, ...arriere, ...joints.flatMap((z) => [z, z + 0.014])],
    A: ([[0.42, 0.05, 0.07, 0.02], [0.5, 0.01, 0.015, 0], [0.7, 0, 0, 0], [0.71, 0, 0.004, 0], [0.93, 0, 0.006, 0], [0.94, 0, 0.01, 0], [1.02, 0, 0.012, 0], [1.2, 0, 0.016, 0], [1.42, 0.004, 0.034, 0], [1.47, 0.008, 0.045, 0], [1.8, 0.024, 0.1, 0.004], [2.22, 0.05, 0.18, 0.008], [2.27, 0.054, 0.19, 0.01], [2.4, 0.075, 0.24, 0.02], [2.5, 0.13, 0.34, 0.05], [2.55, 0.22, 0.5, 0.12], [2.57, 0.36, 0.7, 0.24]] as Anneau[]).map(([a, b, c, d]) => [y(a), b, c, d] as Anneau),
    toit: [M.PEINTURE, coul],
    matiere: (yy, z, zone, _s, u) => {
      const v = yy - dy;
      if (v < 0.7) return zone === "face" || zone === "coinAv" ? [M.LAQUE, 0xe9ecee] : [M.PLASTIQUE, NOIR];
      if ((zone === "face" && u > 0.72 || zone === "coinAv" && u < 0.62) && entre(v, 0.71, 0.93)) return zone === "coinAv" && u > 0.35 ? [M.CLIGNO, 0] : [M.PHARE, VERRE_PHARE];
      if (zone === "face" && (entre(v, 0.93, 1.2) && u < 0.72 || entre(v, 0.71, 0.93))) return [M.LAQUE, NOIR];
      if (zone === "face" && entre(v, 1.47, 2.22)) return [M.VERRE, 0];
      if (zone === "face" && entre(v, 1.42, 2.3)) return [M.LAQUE, NOIR];
      if (zone === "coinAv" && entre(v, 1.47, 2.22)) return u > 0.55 ? [M.VERRE, 0] : [M.LAQUE, NOIR];
      if (zone === "flanc") {
        if (v < 2.3 && joints.some((q) => entre(z, q, q + 0.014))) return [M.LAQUE, NOIR];
        for (const f of [vit, arriere]) if (entre(z, ...f)) { if (entre(v, 1.47, 2.22)) return [M.VERRE, 0]; if (entre(v, 1.42, 2.27)) return [M.LAQUE, NOIR]; }
        if (entre(v, 1.02, 1.2)) return [M.LAQUE, BLANC];
      }
      return [M.PEINTURE, coul];
    },
  });
  passageRoue(so, w, av, r, R);
  boite(2 * w - 0.2, 0.05, zc + D - 0.14, 0, y(1.02), (zc - D) / 2 + 0.02, M.PLASTIQUE, NOIR);
  for (let k = 0; k < 3; k++) boite(1.36, 0.028, 0.03, 0, y(1.0) + k * 0.065, -D + 0.012, M.ALU, GRIS);
  boite(0.52, 0.11, 0.02, 0, y(0.58), -D - 0.002, M.PLASTIQUE, 0xf2f2ee);
  for (const x of [-0.62, 0.12]) boite(0.72, 0.016, 0.02, x + 0.1, y(1.54), cab.nez(y(1.54)) - 0.004, M.PLASTIQUE, NOIR, 0, 0, 0.12);
  ecrire(so, "POMPIERS", 0.13, 0, y(1.325), cab.nez(y(1.3)) - 0.012, Math.PI, BLANC);
  for (const s of [-1, 1]) {
    boite(0.2, 0.05, 0.48, s * (w - 0.1), y(0.5), -D + 0.5, M.ALU, GRIS);
    for (const z of [-D + 1.34, arriere[1] - 0.08]) boite(0.03, 0.035, 0.17, s * (w + 0.008), y(1.3), z, M.PLASTIQUE, NOIR);
    for (const v of [1.72, 2.24]) so.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6), M.PLASTIQUE, NOIR, place(s * (w + 0.1), y(v), -D + 0.24, 0, 0, Math.PI / 2 + s * 0.15));
    galbe(0.09, 0.34, s * (w + 0.21), y(2.0), -D + 0.24, M.PLASTIQUE, NOIR); boite(0.13, 0.4, 0.012, s * (w + 0.21), y(2.0), -D + 0.335, M.ALU, 0xaab4bd);
  }
  return cab;
}
/** Volet roulant d'aluminium sur un flanc : panneau, lames, poignée. */
function volet(so: Soupe, x: number, y0: number, y1: number, z0: number, z1: number) {
  const { boite } = outils(so), s = Math.sign(x), H = y1 - y0, L = z1 - z0, zm = (z0 + z1) / 2, n = Math.max(3, Math.round(H / 0.16));
  boite(0.02, H, L, x, y0 + H / 2, zm, M.ALU, 0xc9ced4);
  for (let k = 1; k < n; k++) boite(0.024, 0.012, L, x + s * 0.001, y0 + (H * k) / n, zm, M.PLASTIQUE, 0x7f868e);
  for (const z of [z0, z1]) boite(0.03, H + 0.04, 0.03, x, y0 + H / 2, z, M.ALU, 0x9aa1a8);
  boite(0.04, 0.035, L * 0.5, x + s * 0.004, y0 + 0.07, zm, M.PLASTIQUE, NOIR);
}
const barreaux = (so: Soupe, x: number, y: number, z0: number, z1: number, l: number, n: number) => {
  for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.035, 0.055, z1 - z0), M.ALU, ALU, place(x + (s * l) / 2, y, (z0 + z1) / 2));
  for (let k = 0; k < n; k++) so.geo(new THREE.CylinderGeometry(0.014, 0.014, l, 6), M.ALU, ALU, place(x, y, z0 + ((k + 0.5) * (z1 - z0)) / n, 0, 0, Math.PI / 2));
};
/** Canon à eau : socle, coude et tube pointé vers l'avant. Rend la buse. */
function canon(so: Soupe, x: number, y: number, z: number): [number, number, number] {
  const { tube } = outils(so);
  so.geo(new THREE.CylinderGeometry(0.09, 0.12, 0.16, 12), M.PLASTIQUE, 0x2a2f36, place(x, y + 0.08, z)); so.geo(new THREE.SphereGeometry(0.1, 12, 8), M.LAQUE, ROUGE, place(x, y + 0.2, z));
  so.geo(new THREE.CylinderGeometry(0.04, 0.065, 0.6, 12), M.ALU, ALU, place(x, y + 0.26, z - 0.3, -Math.PI / 2 + 0.2)); tube(0.05, 0.12, x, y + 0.32, z - 0.62, M.PLASTIQUE, NOIR, "z", 12);
  return [x, y + 0.33, z - 0.7];
}
function chassisLourd(so: Soupe, m: Mesures, D: number, ar: number, jumelees: boolean, y: number) {
  const { boite, tube } = outils(so), w = m.l / 2, r = m.r;
  for (const s of [-1, 1]) for (const k of [-1, 1]) boite(0.09, 0.2, (m.L - 1.2) / 2, s * 0.42, y, 0.2 + (k * (m.L - 1.2)) / 4, M.PLASTIQUE, BRUT);
  for (const z of [ar - m.emp + 0.5, ar - m.emp / 2, ar - 0.6]) boite(0.9, 0.24, 0.12, 0, y + 0.1, z, M.PLASTIQUE, BRUT);
  tube(0.06, m.l - 0.5, 0, r, ar, M.PLASTIQUE, NOIR); tube(0.19, 0.36, 0, r, ar, M.PLASTIQUE, NOIR, "z"); tube(0.06, m.l - 0.5, 0, r, ar - m.emp, M.PLASTIQUE, NOIR);
  if (!jumelees) { tube(0.17, 0.34, 0, r, ar - m.emp, M.PLASTIQUE, NOIR, "z"); tube(0.05, m.emp - 0.3, 0, r + 0.04, ar - m.emp / 2, M.PLASTIQUE, NOIR, "z", 8); }
  if (jumelees) for (const s of [-1, 1]) tube(r - 0.005, 0.26, s * (w - 0.52), r, ar, M.PLASTIQUE, 0x141518, "x", 24);
  boite(m.l - 0.24, 0.13, 0.07, 0, y - 0.24, D - 0.1, M.PLASTIQUE, BRUT);
  for (const s of [-1, 1]) boite(0.08, 0.34, 0.06, s * 0.42, y - 0.12, D - 0.12, M.PLASTIQUE, BRUT);
}
function feuxArriere(so: Soupe, w: number, y: number, z: number) {
  const { boite } = outils(so);
  boite(2 * w - 0.2, 0.17, 0.05, 0, y, z - 0.03, M.PLASTIQUE, NOIR);
  for (const s of [-1, 1]) { boite(0.2, 0.12, 0.03, s * (w - 0.24), y, z, M.FEU, ROUGE); boite(0.12, 0.12, 0.03, s * (w - 0.42), y, z, M.CLIGNO, 0); boite(0.08, 0.12, 0.03, s * (w - 0.53), y, z, M.PLASTIQUE, 0xe9ebee); }
  boite(0.52, 0.11, 0.02, 0, y, z + 0.004, M.PLASTIQUE, 0xf2f2ee);
}
const posteCamion = (m: Mesures, D: number, w: number, dy: number, fond: number, baie: number): Poste =>
  ({ x: -m.l * 0.25, demi: w - 0.1, plancher: 1.06 + dy, assise: 1.34 + dy, oeil: 2.08 + dy, zOeil: -D + 1.22, zPlanche: -D + 0.62, yPlanche: 1.5 + dy, toit: 2.5 + dy, fond, incl: 0.75, baie });

/** Fourgon pompe-tonne : cabine à six places, coffres à volets d'aluminium, échelle et canon sur le toit. */
function pompeTonne(so: Soupe, m: Mesures, coul: number): EquipementSecours {
  const { boite, tube } = outils(so), D = m.L / 2, w = m.l / 2, wc = w - 0.05, r = m.r, R = r + 0.1, av = -D + NEZ_SECOURS.fpt, ar = av + m.emp, zc = -D + 2.86, haut = m.h - 0.3, dy = 0.12;
  const cab = cabine(so, { D, w: wc, zc, av, r, R, dy, arriere: [-D + 1.98, -D + 2.66], coul });
  chassisLourd(so, m, D, ar, true, 0.82);
  const b0 = zc + 0.05, b1 = D - 0.03, trous: [number, number][] = [[b0 + 0.1, ar - R - 0.08], [ar - R + 0.02, ar + R - 0.02], [ar + R + 0.08, b1 - 0.12]];
  peau(so, {
    z0: b0, z1: b1, w, rav: 0.06, rar: 0.06, arches: [ar], R, r, ceinture: 1.15, A: [[0.62, 0.02, 0, 0], [0.66, 0, 0, 0], [1.02, 0, 0, 0], [1.15, 0, 0, 0], [1.28, 0, 0, 0], [1.3, 0, 0, 0], [haut - 0.26, 0, 0, 0], [haut - 0.24, 0, 0, 0], [haut - 0.03, 0, 0, 0], [haut, 0.03, 0.03, 0.03]],
    toit: [M.ALU, 0xaab0b6], fond: [M.PLASTIQUE, NOIR],
    matiere: (y, _z, zone) => (zone !== "dos" && zone !== "face" && entre(y, 1.15, 1.28) ? [M.LAQUE, BLANC] : zone !== "face" && entre(y, haut - 0.24, haut - 0.03) ? [M.LAQUE, BLANC] : [M.PEINTURE, coul]),
  });
  passageRoue(so, w, ar, r, R);
  for (const s of [-1, 1]) {
    const x = s * (w + 0.002);
    trous.forEach(([a, b], i) => { if (b - a > 0.3) volet(so, x, i === 1 ? 1.34 : 0.76, haut - 0.32, a, b); });
    ecrire(so, "SAPEURS POMPIERS", 0.15, x + s * 0.004, haut - 0.135, (b0 + b1) / 2, (s * Math.PI) / 2, ROUGE); ecrire(so, "18", 0.2, s * (wc + 0.004), 1.0, -D + 2.32, (s * Math.PI) / 2, BLANC);
    for (let z = b0 + 0.4; z < b1; z += 1.1) if (Math.abs(z - ar) > R) boite(0.012, 0.045, 0.1, s * (w + 0.004), 0.7, z, M.CLIGNO, 0);
    // Rambarde de toit.
    tube(0.02, b1 - b0 - 0.2, s * (w - 0.08), haut + 0.13, (b0 + b1) / 2, M.ALU, ALU, "z", 8); for (let k = 0; k < 5; k++) so.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 6), M.ALU, ALU, place(s * (w - 0.08), haut + 0.065, b0 + 0.12 + ((b1 - b0 - 0.24) * k) / 4));
  }
  // Arrière : volet de pompe, chevrons, échelle d'accès, dévidoirs.
  boite(1.15, 1.35, 0.02, 0, 1.95, b1 + 0.006, M.ALU, 0xc9ced4); for (let k = 1; k < 8; k++) boite(1.15, 0.012, 0.024, 0, 1.275 + k * 0.168, b1 + 0.007, M.PLASTIQUE, 0x7f868e);
  chevrons(so, 0.6, w - 0.05, 1.22, haut - 0.3, b1 + 0.008, JAUNE, ROUGE);
  feuxArriere(so, w, 0.94, D - 0.01);
  for (const s of [-1, 1]) { so.geo(new THREE.TorusGeometry(0.26, 0.075, 8, 20), M.PLASTIQUE, 0x2c6b3a, place(s * 0.3, 1.0, D + 0.02)); so.geo(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10), M.ALU, ALU, place(s * 0.3, 1.0, D, Math.PI / 2)); }
  barreaux(so, -0.52, haut + 0.16, b0 + 0.3, b1 + 0.05, 0.4, 10); for (const z of [b0 + 0.6, b1 - 0.4]) boite(0.6, 0.1, 0.05, -0.52, haut + 0.05, z, M.ALU, GRIS);
  boite(0.7, 0.16, 1.5, 0.62, haut + 0.08, b1 - 1.1, M.ALU, 0xb4bac1);
  const lance = canon(so, 0.35, haut, b0 + 0.75), hC = 2.57 + dy;
  boite(1.7, 0.05, 0.26, 0, hC + 0.01, -D + 1.15, M.PLASTIQUE, 0x2a2f36);
  for (const s of [-1, 1]) boite(0.16, 0.06, 0.16, s * (w - 0.22), haut + 0.03, b1 - 0.12, M.PLASTIQUE, 0x2a2f36);
  return {
    gyros: [{ x: -0.52, y: hC + 0.035, z: -D + 1.15, l: 0.6 }, { x: 0.52, y: hC + 0.035, z: -D + 1.15, l: 0.6 }, { x: -(w - 0.22), y: haut + 0.06, z: b1 - 0.12, l: 0.13 }, { x: w - 0.22, y: haut + 0.06, z: b1 - 0.12, l: 0.13 }, { x: -0.5, y: 0.97 + dy, z: -D - 0.03, l: 0.12 }, { x: 0.5, y: 0.97 + dy, z: -D - 0.03, l: 0.12 }],
    poste: posteCamion(m, D, wc, dy, zc - 0.04, cab.nez(1.5 + dy)), lance,
  };
}

/** Camion-citerne feux de forêt : châssis haut à quatre roues motrices, arceaux, treuil, citerne apparente. */
function citerne(so: Soupe, m: Mesures, coul: number): EquipementSecours {
  const { boite, tube } = outils(so), D = m.L / 2, w = m.l / 2, wc = w - 0.08, r = m.r, R = r + 0.13, av = -D + NEZ_SECOURS.ccf, ar = av + m.emp, zc = -D + 2.62, dy = 0.3, hC = 2.57 + dy;
  const cab = cabine(so, { D: D - 0.12, w: wc, zc, av, r, R, dy, arriere: [-D + 1.86, -D + 2.4], coul });
  chassisLourd(so, m, D, ar, false, 1.05);
  // Pare-chocs d'acier, treuil, grilles de phares.
  boite(m.l - 0.2, 0.26, 0.2, 0, 0.88, -D + 0.1, M.LAQUE, 0xe9ecee); tube(0.09, 0.5, 0, 0.88, -D + 0.02, M.PLASTIQUE, 0x24272c, "x", 14); for (const s of [-1, 1]) { boite(0.1, 0.12, 0.1, s * 0.62, 0.88, -D - 0.02, M.PLASTIQUE, ROUGE); boite(0.3, 0.1, 0.03, s * 0.86, 0.9, -D - 0.005, M.PHARE, VERRE_PHARE); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) boite(0.014, 0.24, 0.014, s * (0.86 + (k - 1.5) * 0.08), 1.12, -D + 0.08, M.PLASTIQUE, NOIR);
  // Arceaux de cabine : deux cadres et leurs entretoises.
  const xa = wc + 0.05, ha = hC + 0.09, arc = (z: number, bas: number) => { for (const s of [-1, 1]) so.geo(new THREE.CylinderGeometry(0.036, 0.036, ha - bas, 10), M.PLASTIQUE, 0x23262b, place(s * xa, (ha + bas) / 2, z)); tube(0.036, 2 * xa, 0, ha, z, M.PLASTIQUE, 0x23262b, "x", 10); for (const s of [-1, 1]) so.geo(new THREE.SphereGeometry(0.036, 8, 6), M.PLASTIQUE, 0x23262b, place(s * xa, ha, z)); };
  const z1 = -D + 1.72, z2 = zc + 0.09; arc(z1, 1.5); arc(z2, 1.1); for (const s of [-1, 1]) { tube(0.036, z2 - z1, s * xa, ha, (z1 + z2) / 2, M.PLASTIQUE, 0x23262b, "z", 10); boite(0.12, 0.05, 0.08, s * (wc + 0.02), 1.52, z1, M.PLASTIQUE, 0x23262b); }
  // Coffres bas, garde-boue et citerne.
  const b0 = zc + 0.2, b1 = D - 0.05, yT = 1.42;
  peau(so, {
    z0: b0, z1: b1, w, rav: 0.05, rar: 0.05, arches: [ar], R, r, ceinture: yT, A: [[0.86, 0.02, 0, 0], [0.9, 0, 0, 0], [1.2, 0, 0, 0], [yT, 0, 0, 0], [yT + 0.09, 0, 0, 0], [yT + 0.12, 0.02, 0.02, 0.02]],
    toit: [M.ALU, 0x9aa1a8], fond: [M.PLASTIQUE, NOIR], matiere: (y) => (y > yT ? [M.LAQUE, BLANC] : [M.PEINTURE, coul]),
  });
  passageRoue(so, w, ar, r, R);
  const c0 = b0 + 0.05, c1 = b1 - 0.75, wT = 0.98, hT = 2.72;
  peau(so, {
    z0: c0, z1: c1, w: wT, rav: 0.18, rar: 0.18, A: [[yT + 0.1, 0.1, 0.02, 0.02], [yT + 0.22, 0.02, 0, 0], [yT + 0.34, 0, 0, 0], [yT + 0.62, 0, 0, 0], [yT + 0.9, 0, 0, 0], [hT - 0.2, 0.03, 0, 0], [hT - 0.07, 0.13, 0.05, 0.05], [hT, 0.32, 0.14, 0.14]],
    toit: [M.PEINTURE, coul], matiere: (y, _z, zone) => (entre(y, yT + 0.62, yT + 0.9) && zone !== "face" ? [M.LAQUE, BLANC] : [M.PEINTURE, coul]),
  });
  for (const z of [c0 + 0.35, c1 - 0.35]) for (const s of [-1, 1]) boite(0.03, 1.02, 0.06, s * (wT + 0.004), yT + 0.6, z, M.ALU, GRIS);
  so.geo(new THREE.CylinderGeometry(0.24, 0.26, 0.09, 18), M.ALU, ALU, place(0, hT + 0.04, (c0 + c1) / 2 + 0.3));
  for (const s of [-1, 1]) {
    ecrire(so, "POMPIERS", 0.2, s * (wT + 0.008), yT + 0.76, (c0 + c1) / 2, (s * Math.PI) / 2, ROUGE); ecrire(so, "18", 0.19, s * (wc + 0.004), 1.24, -D + 2.12, (s * Math.PI) / 2, BLANC);
    volet(so, s * (w + 0.002), 0.98, yT - 0.06, b0 + 0.06, ar - R - 0.06);
    // Ridelle tubulaire autour du plateau.
    tube(0.02, b1 - c1 - 0.05, s * (w - 0.05), 2.3, (b1 + c1) / 2, M.ALU, ALU, "z", 8); for (const z of [c1 + 0.03, b1 - 0.04]) so.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.78, 8), M.ALU, ALU, place(s * (w - 0.05), 1.92, z));
  }
  // Poste arrière : dévidoir couché, motopompe, échelle.
  tube(0.3, 0.8, 0.45, 1.88, c1 + 0.4, M.PLASTIQUE, 0x2c6b3a, "x", 20); for (const x of [0.03, 0.87]) tube(0.37, 0.03, x, 1.88, c1 + 0.4, M.LAQUE, ROUGE, "x", 20); boite(0.9, 0.08, 0.3, 0.45, 1.56, c1 + 0.4, M.PLASTIQUE, NOIR);
  boite(0.7, 0.62, 0.5, -0.6, 1.85, c1 + 0.38, M.ALU, 0xb4bac1); boite(0.42, 0.2, 0.02, -0.6, 1.98, c1 + 0.64, M.LAQUE, NOIR); for (const x of [-0.72, -0.6, -0.48]) tube(0.035, 0.02, x, 1.98, c1 + 0.655, M.LAQUE, BLANC, "z", 12);
  tube(0.02, m.l - 0.1, 0, 2.3, b1 - 0.04, M.ALU, ALU, "x", 8);
  chevrons(so, 0.02, w - 0.04, 1.14, yT + 0.08, b1 + 0.006, JAUNE, ROUGE); feuxArriere(so, w, 1.0, D);
  const lance = canon(so, 0, hC - 0.01, zc - 0.42);
  boite(1.5, 0.05, 0.26, 0, hC + 0.01, -D + 1.25, M.PLASTIQUE, 0x2a2f36);
  for (const s of [-1, 1]) boite(0.16, 0.05, 0.16, s * (w - 0.18), yT + 0.14, b1 - 0.14, M.PLASTIQUE, 0x2a2f36);
  return {
    gyros: [{ x: -0.46, y: hC + 0.035, z: -D + 1.25, l: 0.5 }, { x: 0.46, y: hC + 0.035, z: -D + 1.25, l: 0.5 }, { x: -(w - 0.18), y: yT + 0.165, z: b1 - 0.14, l: 0.13 }, { x: w - 0.18, y: yT + 0.165, z: b1 - 0.14, l: 0.13 }],
    poste: posteCamion(m, D - 0.12, wc, dy, zc - 0.04, cab.nez(1.5 + dy)), lance,
  };
}

/** Caisse complète d'un véhicule de secours, dans le repère de la caisse (z = 0 au milieu de l'empattement) ; null pour les autres. */
export function assemblerSecours(m: Mesures, couleur: number, o: Options): Caisse | null {
  const cle = m.id === "secours_vsav" ? "ambulance" : m.id, dessin = { ambulance, fpt: pompeTonne, ccf: citerne, citybus: autobus, carscolaire: autobus }[cle];
  if (!dessin) return null;
  const so = new Soupe(), eq = dessin(so, m, couleur), dz = -m.emp / 2 - (-m.L / 2 + NEZ_LOURDS[cle]);
  for (let i = 0; i < so.nt * 27; i += 9) so.v[i + 2] += dz;
  const p = eq.poste; p.zOeil += dz; p.zPlanche += dz; p.fond += dz; p.baie += dz; eq.lance[2] += dz; for (const g of eq.gyros) g.z += dz;
  const t = tracer(m); Object.assign(t, { pneu: PNEUS_LOURDS[cle], jante: "tole", evase: 0, corps: "fourgon", garde: p.plancher - 0.07 });
  const c = coter(m, t), zAv = -m.emp / 2 - NEZ_LOURDS[cle]; Object.assign(c, { zAv, zAr: zAv + m.L, zBaie: p.baie, zHaut: p.zOeil - 0.3, zSommet: p.zOeil });
  const carene = { demi: () => m.l / 2, flanc: () => m.l / 2, haut: () => p.yPlanche, surDessus: (z: number, x: number, v: THREE.Vector3) => v.set(x, p.toit + 0.05, z) } as unknown as Carene;
  return { so, carene, t, c, m, couleur, zPorte: p.zPlanche, zMontant: p.fond, zPorteAr: p.fond, o, secours: eq };
}

/** Poste de conduite des véhicules de secours : grand volant, planche large, sièges, console de commande des gyrophares. */
export function posteSecours(ca: Caisse, geometries: (so: Soupe) => { opaque: THREE.BufferGeometry; pieces: Habitacle["pieces"]["fixe"] }): Habitacle {
  const p = ca.secours!.poste, so = new Soupe(), lum = new Soupe(), vo = new Soupe(), ai = new Soupe(), { boite } = outils(so), camion = ca.m.id !== "ambulance" && ca.m.id !== "secours_vsav", R = camion ? 0.23 : 0.2;
  const zB = p.zPlanche, yB = p.yPlanche, prof = Math.max(0.2, zB - p.baie - 0.1), W = 2 * p.demi - 0.06;
  boite(2 * p.demi, 0.04, p.fond - p.baie - 0.2, 0, p.plancher, (p.fond + p.baie) / 2 + 0.1, M.TISSU, 0x1c1e22);
  // Planche : dessus incliné, façade, genoux.
  boite(W, 0.05, prof, 0, yB - 0.03, zB - prof / 2, M.PLASTIQUE, 0x24272c, 0.05); boite(W, 0.2, 0.05, 0, yB - 0.14, zB - 0.02, M.PLASTIQUE, 0x3b4048, -0.12); boite(W, 0.26, 0.05, 0, yB - 0.36, zB - 0.09, M.PLASTIQUE, 0x24272c, 0.2);
  for (const x of [-p.demi + 0.12, -0.1, 0.32, p.demi - 0.12]) { boite(0.13, 0.055, 0.012, x, yB - 0.085, zB + 0.012, M.PLASTIQUE, NOIR, -0.12); for (const k of [-1, 0, 1]) boite(0.12, 0.005, 0.014, x, yB - 0.085 + k * 0.015, zB + 0.016, M.PLASTIQUE, 0x4a4f57, -0.12); }
  // Combiné sous casquette.
  const zC = zB + 0.02, yC = yB + 0.045, cadrans: THREE.Vector3[] = [];
  boite(0.38, 0.17, 0.05, p.x, yC, zC - 0.03, M.PLASTIQUE, 0x16181c); boite(0.4, 0.02, 0.08, p.x, yC + 0.092, zC - 0.03, M.PLASTIQUE, 0x1c1e22, 0.06);
  for (const s of [-1, 1]) {
    const x = p.x + s * 0.088, q = new THREE.Vector3(x, yC, zC); cadrans.push(q);
    so.geo(new THREE.CircleGeometry(0.066, 26), M.LAQUE, 0x0a0c10, place(x, yC, zC - 0.003)); so.geo(new THREE.TorusGeometry(0.067, 0.004, 5, 26), M.ALU, GRIS, place(x, yC, zC - 0.002));
    lum.geo(new THREE.RingGeometry(0.064, 0.067, 26), 0, 0x9fc4ff, place(x, yC, zC + 0.003));
    for (let k = 0; k <= 8; k++) { const a = 3.93 - (k / 8) * 4.71, t = s < 0 && k >= 7 ? 0xff4030 : 0xe8edf4, mat = () => place(x + Math.cos(a) * 0.055, yC + Math.sin(a) * 0.055, zC + 0.002, 0, 0, a); so.geo(new THREE.PlaneGeometry(0.014, 0.0035), M.TISSU, t, mat()); lum.geo(new THREE.PlaneGeometry(0.014, 0.0035), 0, t, mat().setPosition(x + Math.cos(a) * 0.055, yC + Math.sin(a) * 0.055, zC + 0.004)); }
  }
  // Console de secours : boutons bleus et rouges, radio, écran de navigation.
  const xCo = p.x + 0.52; boite(0.3, 0.13, 0.03, xCo, yB - 0.03, zB + 0.02, M.PLASTIQUE, 0x16181c, -0.2);
  for (let k = 0; k < 6; k++) { const x = xCo - 0.105 + (k % 3) * 0.105, y = yB - 0.005 - Math.floor(k / 3) * 0.05, t = [0x2f7bff, 0x2f7bff, 0xff7a1a, 0xd23a30, 0xe8edf4, 0x35c26a][k]; boite(0.07, 0.03, 0.012, x, y, zB + 0.038, M.LAQUE, t, -0.2); lum.geo(new THREE.PlaneGeometry(0.05, 0.006), 0, t, place(x, y - 0.012, zB + 0.047)); }
  boite(0.24, 0.15, 0.02, xCo + 0.34, yB + 0.06, zB, M.PLASTIQUE, NOIR, -0.1); so.geo(new THREE.PlaneGeometry(0.21, 0.125), M.LAQUE, 0x16324a, place(xCo + 0.34, yB + 0.061, zB + 0.012, -0.1)); lum.geo(new THREE.PlaneGeometry(0.2, 0.004), 0, 0x59b8ff, place(xCo + 0.34, yB + 0.03, zB + 0.016));
  // Sièges : deux à l'avant, banquette arrière en double cabine.
  const zS = p.zOeil + 0.08, siege = (x: number, z: number, l: number) => { boite(l, 0.13, 0.48, x, p.assise - 0.06, z - 0.2, M.TISSU, 0x2b3038); boite(l - 0.04, 0.62, 0.12, x, p.assise + 0.3, z + 0.08, M.TISSU, 0x2b3038, 0.14); boite(l * 0.5, 0.17, 0.09, x, p.assise + 0.72, z + 0.15, M.TISSU, 0x2b3038, 0.14); boite(l - 0.1, Math.max(0.06, p.assise - p.plancher - 0.12), 0.36, x, (p.assise + p.plancher - 0.12) / 2, z - 0.18, M.PLASTIQUE, NOIR); };
  siege(p.x, zS, 0.5); if (!p.bus) siege(-p.x, zS, 0.5); if (camion && !p.bus) { for (const x of ca.m.id === "fpt" ? [-0.72, 0, 0.72] : [-0.5, 0.5]) siege(x, p.fond - 0.22, 0.46); }
  // Un bus reste ouvert sur la salle : demi-cloison derrière le siège, valideur près de la porte.
  if (p.bus) { boite(0.95, 1.25, 0.04, p.x, p.plancher + 0.62, p.fond - 0.02, M.PLASTIQUE, 0x565c64); boite(0.05, 1.0, 0.05, 0.12, p.plancher + 0.5, zB + 0.35, M.LAQUE, 0xf0b429); boite(0.16, 0.22, 0.09, 0.12, p.plancher + 1.06, zB + 0.35, M.PLASTIQUE, 0x2f7de0); }
  else { boite(2 * p.demi, p.toit - p.plancher - 0.1, 0.03, 0, (p.toit + p.plancher) / 2 - 0.03, p.fond - 0.01, M.PLASTIQUE, 0x565c64); boite(2 * p.demi - 0.26, 0.02, Math.max(0.3, p.fond - p.zOeil + 0.25), 0, p.toit - 0.03, (p.fond + p.zOeil - 0.25) / 2, M.TISSU, 0xb9bec4); }
  for (const [dx, l] of [[-0.02, 0.09], [0.16, 0.12]]) boite(0.07, l, 0.02, p.x + dx, p.plancher + 0.16, zB - 0.14, M.PLASTIQUE, NOIR, -0.5);
  for (const dx of [-0.02, 0.16]) boite(0.02, yB - p.plancher - 0.5, 0.02, p.x + dx, (yB + p.plancher - 0.2) / 2, zB - 0.14, M.PLASTIQUE, NOIR);
  boite(0.12, p.assise - p.plancher + 0.12, 0.4, 0, (p.assise + p.plancher) / 2 + 0.03, zB + 0.3, M.PLASTIQUE, 0x24272c);
  // Volant et colonne.
  vo.geo(new THREE.TorusGeometry(R, 0.016, 8, 30), M.TISSU, 0x101114); vo.geo(new THREE.CylinderGeometry(0.06, 0.07, 0.035, 18).rotateX(Math.PI / 2), M.PLASTIQUE, 0x17181b, place(0, 0, 0.004));
  for (const a of [0.12, Math.PI - 0.12, -Math.PI / 2]) vo.geo(new THREE.BoxGeometry(R - 0.05, 0.032, 0.014), M.PLASTIQUE, 0x1f2126, place(Math.cos(a) * (R + 0.04) * 0.5, Math.sin(a) * (R + 0.04) * 0.5, 0.004, 0, 0, a));
  const pos = new THREE.Vector3(p.x, yB - 0.13, zB + 0.2); so.geo(new THREE.CylinderGeometry(0.035, 0.05, 0.36, 10), M.PLASTIQUE, NOIR, place(p.x, yB - 0.23, zB + 0.08, p.incl));
  ai.geo(new THREE.BoxGeometry(0.052, 0.004, 0.003), M.PLASTIQUE, 0xff5a2c, place(0.02, 0, 0)); ai.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12).rotateX(Math.PI / 2), M.PLASTIQUE, 0x0a0a0c);
  const f = geometries(so), n = geometries(lum);
  return { banquette: null, pieds: { sol: p.plancher, z: zB - 0.12, x: [-0.14, 0.14] }, pieces: { fixe: f.pieces, nuit: n.pieces }, fixe: f.opaque, volant: geometries(vo).opaque, posVolant: pos, inclVolant: p.incl, jante: R, aiguille: geometries(ai).opaque, cadrans, disques: cadrans.map((q) => ({ x: q.x, y: q.y, z: q.z, r: 0.071, principal: true })), suralim: null, echelles: { tours: camion ? 3000 : 0, vitesse: camion ? 140 : 200 }, nuit: n.opaque, oeil: [p.x, p.oeil, p.zOeil], toit: p.toit, siege: [p.assise, zS] };
}
