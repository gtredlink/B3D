// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Assemblage d'une caisse : coque maillée, passages de roue, vitrages, ouvrants, puis conversion en géométries. */
import * as THREE from "three";
import { type Bouche } from "./flammes.ts";
import { Carene, M, N, P, Soupe } from "./autoCoque.ts";
import { accessoires, faces, JOINT_RELEVE, jointsBoucliers } from "./autoDetails.ts";
import { Outils, portraitDe } from "./autoPortraits.ts";
import { assemblerSecours, type EquipementSecours } from "./modeleSecours.ts";
import { peindreService, equiperToit } from "./modeleLivree.ts";
import type { Service } from "./livrees.ts";
import { poserMoteur } from "./autoMoteur.ts";
import { uPalette } from "./autoMatieres.ts";
import { coter, griffe2, planDe, tracer, type Cotes, type Mesures, type Trace } from "./autoStyles.ts";

export const TEINTE_VITRE = 0x5b727c, NOIR = 0x0b0c0e, BRUT = 0x1d1e21;

export interface Caisse {
  so: Soupe; carene: Carene; t: Trace; c: Cotes; m: Mesures; couleur: number;
  /** Avant de la porte avant, montant central, arrière de la dernière porte. */
  zPorte: number; zMontant: number; zPorteAr: number; o: Options;
  /** Bouts des tubes d'échappement, notés par qui les dessine : les flammes partent de là. */
  bouches?: Bouche[];
  /** Demi-écart entre les coquilles des passages de roue arrière : une banquette tient dedans. */
  coquilleAr?: number;
  /** Gyrophares, poste de conduite et lance d'un véhicule de secours ; un autobus n'en a que le poste. */
  secours?: EquipementSecours;
  /** Rampe bleue et lance posées par une livrée de service. */
  toitService?: Pick<EquipementSecours, "gyros" | "lance">;
}

/** Point du pare-brise : `sc` = cote sur l'axe, `q` = part de demi-largeur (le verre est cintré, sa rive est plus en arrière). */
export function rivePareBrise(carene: Carene, sc: number, q = 0.985): { x: number; y: number; z: number } {
  let s = sc;
  for (let i = 0; i < 4; i++) s = sc + carene.p.cintre(s) * q * q;
  const x = carene.vitre(s, carene.rive(s)) * q;
  return { x, y: carene.dessus(s, x), z: s };
}
/** Sommet de travail : 9 nombres. */
const S = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [x, y, z, nx, ny, nz, 0, 0, 0];

export interface Options { bandes?: number; aileron?: boolean; taxi?: boolean; service?: Service }

export function assembler(m: Mesures, couleur: number, q = 1, o: Options = {}): Caisse {
  const s0 = assemblerSecours(m, couleur, o); if (s0) return s0;
  const t = tracer(m), c = coter(m, t), carene = new Carene(planDe(m, t, c, q)), so = carene.mailler(couleur), v = () => so.v;
  const nappe = (n: number) => (k: number) => so.n[k] === n && so.m[k] !== M.VIDE;
  const flanc = nappe(N.FLANC), vitre = nappe(N.VITRE), dessus = nappe(N.DESSUS);
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette", barquette = t.corps === "barquette";

  // Passages de roue : découpe ronde, retour de tôle et coquille sombre (aucune sur une barquette : les roues sont hors de la caisse).
  let xiAr: number | undefined;
  for (let ri = 0; ri < carene.p.roues.length; ri++) {
    const r = carene.p.roues[ri];
    if (t.corps === "barquette") continue;
    so.couper((k) => Math.hypot(v()[k + 2] - r.z, v()[k + 1] - r.r) - r.arche, flanc, (k) => { so.m[k] = M.VIDE; });
    if (t.baroud && !portraitDe(m)?.archesPeintes) so.couper((k) => Math.hypot(v()[k + 2] - r.z, v()[k + 1] - r.r) - r.arche - 0.065, flanc, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
    const lisere = portraitDe(m)?.lisereArche;
    if (lisere) so.couper((k) => Math.hypot(v()[k + 2] - r.z, v()[k + 1] - r.r) - r.arche - lisere, flanc, (k) => { if (so.m[k] !== M.VIDE) { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; } });
    const yb = carene.p.bas(r.z), a0 = Math.asin(Math.min(0.95, Math.max(-0.95, (yb - r.r) / r.arche))), nb = Math.max(8, Math.round(18 * q)), 
      // Derrière, la coquille s'arrête au dos du pneu quand une banquette vient entre les roues.
      xi = Math.max(0.12, carene.demi(r.z) - (ri % 2 && r.z > 0 && t.corps !== "cabriolet" && !t.baroud ? 0.30 : 0.44));
    if (ri % 2) xiAr = xi;
    const pt = new THREE.Vector3(), pf = portraitDe(m), pleine = Boolean(pf) && pf!.archesPleines !== false;
    let prec: number[][] | null = null;
    for (let i = 0; i <= nb; i++) {
      const a = a0 + ((Math.PI - 2 * a0) * i) / nb, ca = Math.cos(a), sa = Math.sin(a), z = r.z - ca * (r.arche - 0.01), y = r.r + sa * (r.arche - 0.022);
      const x = Math.max(xi + 0.05, carene.surFlanc(z, y, pt).x - 0.014);
      // Bord de tôle, retour vers l'intérieur, fond de coquille.
      const cour = [S(x, y, z, 0, -sa, ca), S(x - 0.028, y, z, 0, -sa, ca), S(xi, y, z, 0, -sa, ca), S(xi, r.r, r.z, 1, 0, 0)];
      if (pleine) { const zb = r.z - ca * (r.arche + 0.004), yb = Math.max(carene.p.bas(zb), r.r + sa * (r.arche + 0.004)); cour.push(S(carene.surFlanc(zb, yb, pt).x - 0.003, yb, zb, 0.5, -sa, ca)); }
      if (prec) {
        const A = prec, B = cour, brute = (t.baroud && !pf?.archesPeintes) || pf?.levreBrute, lip = brute ? M.PLASTIQUE : M.PEINTURE, cl = brute ? BRUT : couleur, plat = (n: number[]) => [n[0], n[1], n[2], 1, 0, 0, 0, 0, 0];
        so.facette(A[0], A[1], B[1], lip, cl); so.facette(A[0], B[1], B[0], lip, cl);
        so.facette(A[1], A[2], B[2], M.PLASTIQUE, NOIR); so.facette(A[1], B[2], B[1], M.PLASTIQUE, NOIR);
        // Le retour part du bord même de la découpe, dans la teinte de l'aile : pas de filet noir entre les deux.
        if (pleine) { so.facette(A[4], A[0], B[0], lip, cl); so.facette(A[4], B[0], B[4], lip, cl); }
        so.facette(plat(A[3]), plat(A[2]), plat(B[2]), M.PLASTIQUE, NOIR);
      }
      prec = cour;
    }
  }
  if (t.baroud) so.couper((k) => v()[k + 7] - 0.11, flanc, (k) => { if (so.m[k] === M.PEINTURE) { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; } });

  // Ouvrants : portes, capot, malle, boucliers. Les joints sont découpés dans la tôle.
  const ouv = portraitDe(m)?.ouvertures, nu = portraitDe(m)?.nu;
  const zPorte = ouv ? c.zAv + ouv[0] : Math.max(c.zEssAv + c.arche + 0.07, c.zBaie - 0.14), finPortes = ouv ? c.zAv + ouv[2] : Math.min(c.zEssAr - c.arche + 0.14, t.corps === "pickup" ? c.zFin + 0.02 : 1e9);
  const zMontant = ouv ? c.zAv + ouv[1] : portraitDe(m)?.porte ? c.zAv + portraitDe(m)!.porte! : t.portes === 4 ? zPorte + (finPortes - zPorte) * 0.53 : Math.min(finPortes - 0.12, zPorte + Math.min(1.22, m.emp * 0.47)), zPorteAr = t.portes === 4 ? finPortes : zMontant;
  const pente = t.pb / Math.max(0.2, m.h - t.capot), JEU = 0.0041;
  const basPorte = portraitDe(m)?.basPorte;
  const porte = (z0: number, z1: number, avant: boolean) => {
    so.ouvrant([(k) => z0 - v()[k + 2], (k) => v()[k + 2] - z1, (k) => 0.05 - v()[k + 7], ...(basPorte ? [(k: number) => basPorte - v()[k + 1]] : [])], flanc, JEU, (k) => { so.p[k] = P.PORTE; });
    if (!decouvert) so.ouvrant([(k) => z0 + (avant ? pente * v()[k + 7] : 0) - v()[k + 6], (k) => v()[k + 6] - z1], vitre, JEU, (k) => { so.p[k] = P.PORTE; });
  };
  if (t.corps !== "barquette") {
    porte(zPorte, zMontant, true);
    if (t.portes === 4) porte(zMontant, zPorteAr, false);
  }
  so.ouvrant([(k) => c.zAv + t.aAv * 0.22 - v()[k + 7], (k) => v()[k + 7] - (c.zBaie - 0.04), (k) => 0.05 - v()[k + 8]], dessus, JEU, (k) => { so.p[k] = P.CAPOT; }, portraitDe(m)?.capotAiles ? null : undefined);
  if (t.corps === "tricorps" || decouvert) so.ouvrant([(k) => c.zPied + 0.05 - v()[k + 7], (k) => v()[k + 7] - (c.zAr - 0.13), (k) => 0.06 - v()[k + 8]], dessus, JEU, (k) => { so.p[k] = P.COFFRE; });
  // Phares escamotables : trappes affleurantes sur le capot (mx, hachi).
  if (t.optique === "escamotable" && t.corps !== "barquette") {
    const tr = portraitDe(m)?.trappes, x0 = tr?.[2] ?? m.l * 0.24, x1 = tr?.[3] ?? m.l * 0.42, z0 = c.zAv + (tr?.[0] ?? t.aAv * 0.24), z1 = tr ? c.zAv + tr[1] : z0 + 0.24;
    const zm = (z0 + z1) / 2, xm = (x0 + x1) / 2, rz = (z1 - z0) / 2, rx = (x1 - x0) / 2;
    const ovale = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, nx = Math.cos(a) / rx, nz = Math.sin(a) / rz, n = Math.hypot(nx, nz); return (k: number) => ((v()[k] - xm) * nx + (v()[k + 7] - zm) * nz - 1) / n; });
    so.ouvrant(portraitDe(m)?.trappesOvales ? ovale : [(k) => z0 - v()[k + 7], (k) => v()[k + 7] - z1, (k) => x0 - v()[k], (k) => v()[k] - x1], dessus, JEU, (k) => { so.p[k] = P.CAPOT; });
  }
  for (const [r, sens, piece] of [[carene.p.roues[0], -1, P.PC_AV], [carene.p.roues[1], 1, P.PC_AR]] as const) {
    const jb = portraitDe(m)?.bouclier?.[sens < 0 ? 0 : 1], bout = sens < 0 ? c.zAv : c.zAr;
    // Joint du bouclier relevé sur le modèle ; sans relevé, il est posé après les optiques (`jointsBoucliers`).
    so.ouvrant([(k) => (jb ? v()[k + 1] - jb[0] - (jb[1] - jb[0]) * (v()[k + 2] - r.z - sens * r.arche) / (bout - r.z - sens * r.arche) : v()[k + 1] - (r.r + r.arche * 0.74) + 0.16 * sens * (v()[k + 2] - r.z)), (k) => r.arche * 0.5 - sens * (v()[k + 2] - r.z)], flanc, JEU, (k) => { so.p[k] = piece; }, jb ? JOINT_RELEVE : null, M.PLASTIQUE, (k) => Math.abs(so.v[k * 27]) > m.l * 0.36);
  }

  // Vitrages : pare-brise, vitres latérales avec montants, lunette. Le joint fait le tour de chaque vitre.
  const verre = (k: number) => { so.m[k] = M.VERRE; so.c[k] = TEINTE_VITRE; };
  const JONC = 0.011;
  so.ouvrant([(k) => c.zBaie + (barquette ? 0.018 : 0.035) - v()[k + 7], (k) => v()[k + 7] - (c.zHaut - (barquette ? 0.02 : decouvert ? 0.035 : 0.05)), (k) => (decouvert ? 0.03 : 0.052) - v()[k + 8]], dessus, barquette ? 0.004 : JONC, verre, NOIR, M.LAQUE);
  if (!decouvert) {
    const fourgon = t.corps === "fourgon";
    const portrait = portraitDe(m), dessin = portrait?.vitres ? new Outils({ so, carene, t, c, m, couleur, zPorte, zMontant, zPorteAr, o }, null).coupes(-1, { cote: portrait.vitres }) : null;
    const finVitre = t.corps === "pickup" ? c.zFin - 0.1 : fourgon ? (t.troisGlaces ? c.zFin + t.custode : zMontant - 0.06) : c.zFin + t.custode;
    if (dessin) so.ouvrant([(k) => 0.004 - v()[k + 7], (k) => 0.012 - v()[k + 8], ...dessin], vitre, JONC, verre, portrait!.jonc ?? NOIR, portrait!.jonc === undefined ? M.LAQUE : M.CHROME);
    else so.ouvrant([(k) => 0.022 - v()[k + 7], (k) => t.cadre - v()[k + 8], (k) => c.zBaie + 0.1 - v()[k + 6], (k) => v()[k + 6] + t.penteCustode * v()[k + 7] - finVitre,
    ], vitre, JONC, verre, NOIR, M.LAQUE);
    const sansMontantB = ["supercar", "gt3rs"].includes(m.carrosserie) || m.id === "stingray" || m.id === "berlinette";
    const demiMont = t.portes === 2 ? 0.022 : 0.045;
    const montants = [
      ...(sansMontantB ? [] : [fourgon && t.troisGlaces ? zMontant + 0.028 : zMontant]),
      ...(t.troisGlaces ? [fourgon ? zMontant + 0.028 : zPorteAr + 0.05] : []),
    ];
    // Montants inclinés relevés sur le modèle : [bas, haut].
    if (portrait?.montants) for (const [b, h, w = demiMont, peint] of portrait.montants) so.inter(new Outils({ so, carene, t, c, m, couleur, zPorte, zMontant, zPorteAr, o }, null).coupes(-1, { cote: [[b - w, 0.8], [b + w, 0.8], [h + w, m.h], [h - w, m.h]] }), (k) => vitre(k) && so.m[k] === M.VERRE, 0, (k) => { so.m[k] = peint ? M.PEINTURE : M.LAQUE; so.c[k] = peint ? couleur : NOIR; });
    else for (const z of montants) so.inter([(k) => z - demiMont - v()[k + 6], (k) => v()[k + 6] - z - demiMont], (k) => vitre(k) && so.m[k] === M.VERRE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
    const piedDroit = m.id === "fjord" || m.id === "tribu" || fourgon || t.corps === "pickup";
    // Parois quasi verticales (hayon de break carré, monospace, fourgon) : la vitre se découpe en hauteur réelle,
    // la tôle du bas de hayon reste peinte.
    if (portrait?.lunette) so.ouvrant([(k) => c.zHaut + 0.2 - v()[k + 2], (k) => 0.012 - v()[k + 8], ...new Outils({ so, carene, t, c, m, couleur, zPorte, zMontant, zPorteAr, o }, null).coupes(1, portrait.lunette)], dessus, JONC, verre, NOIR, M.LAQUE);
    else if (piedDroit) {
      const yToit = m.h - t.chuteToit, zBas = c.zFin - 0.30;
      if (m.id === "atelier") {
        const y0 = t.pied + 0.30 * (yToit - t.pied), y1 = t.pied + 0.80 * (yToit - t.pied);
        so.ouvrant([(k) => y0 - v()[k + 1], (k) => v()[k + 1] - y1, (k) => 0.085 - v()[k + 8], (k) => zBas - v()[k + 2]], dessus, JONC, verre, NOIR, M.LAQUE);
        so.inter([(k) => 0.060 - v()[k], (k) => v()[k] - 0.060], (k) => dessus(k) && so.m[k] === M.VERRE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
        // Fente centrale des deux portes arrière, du vitrage au bas du hayon.
        const yJt = t.garde + t.releveAr;
        so.inter([(k) => yJt + 0.06 - v()[k + 1], (k) => v()[k + 1] - (yToit - 0.01), (k) => v()[k] - 0.009, (k) => (c.zFin - 0.01) - v()[k + 2]], (k) => dessus(k) && so.m[k] !== M.VIDE, 0, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = 0x15161a; });
      } else {
        const fB = t.corps === "pickup" ? 0.24 : m.id === "fjord" ? 0.10 : m.id === "tribu" ? 0.08 : 0.09, fH = t.corps === "pickup" ? 0.86 : m.id === "fjord" ? 0.94 : 0.93;
        const y0 = t.pied + fB * (yToit - t.pied), y1 = t.pied + fH * (yToit - t.pied);
        so.ouvrant([(k) => y0 - v()[k + 1], (k) => v()[k + 1] - y1, (k) => (m.id === "fjord" ? 0.075 : 0.085) - v()[k + 8], (k) => zBas - v()[k + 2]], dessus, JONC, verre, NOIR, M.LAQUE);
      }
    } else if (c.zPied - c.zFin > 0.16) {
      so.ouvrant([(k) => c.zFin + 0.07 - v()[k + 7], (k) => v()[k + 7] - (c.zPied - 0.05), (k) => 0.075 - v()[k + 8]], dessus, JONC, verre, NOIR, M.LAQUE);
    }
    // Hayon droit : la lunette est taillée dans la face arrière, au-dessus de la ceinture.
    else if (t.corps === "break") so.ouvrant([(k) => 0.035 - v()[k + 7], (k) => 0.075 - v()[k + 8], (k) => c.zAr - t.aAr * 0.5 - v()[k + 6], (k) => v()[k] - m.l * 0.37], vitre, JONC, verre, NOIR, M.LAQUE);
    else if (t.corps === "pickup") so.ouvrant([(k) => 0.04 - v()[k + 7], (k) => 0.09 - v()[k + 8], (k) => c.zFin - 0.18 - v()[k + 6], (k) => v()[k] - m.l * 0.34], vitre, JONC, verre, NOIR, M.LAQUE);
  } else {
    // Découvert : plus de vitres latérales ni de pavillon ; il reste le pare-brise, les appuis de porte et le pont arrière.
    const derriere = (k: number) => v()[k + 6] - c.zFin;
    so.inter([(k) => c.zBaie - 0.02 - v()[k + 6], derriere], vitre, 0, (k) => { so.m[k] = M.VIDE; });
    so.inter([(k) => c.zHaut - 0.012 - v()[k + 7], derriere], dessus, 0, (k) => { so.m[k] = M.VIDE; });
    // Le tube du cadre remplace la fine lèvre de tôle qui dépassait dehors (aspect de double montant).
    so.inter([(k) => c.zBaie + 0.05 - v()[k + 7], (k) => v()[k + 7] - c.zHaut, (k) => v()[k + 8] - 0.012], dessus, 0, (k) => { so.m[k] = M.VIDE; });
    // Derrière le montant, les bouts de verre et de cadre restés au coin haut pendaient au-dessus de la portière.
    const montant = Array.from({ length: 9 }, (_, i) => rivePareBrise(carene, c.zBaie + ((c.zHaut - 0.016 - c.zBaie) * i) / 8));
    const zMont = (y: number) => { let i = 1; while (i < 8 && montant[i].y < y) i++; const a = montant[i - 1], b = montant[i], k = (y - a.y) / Math.max(1e-4, b.y - a.y); return a.z + (b.z - a.z) * k; };
    for (const n of [dessus, vitre]) so.inter([(k) => zMont(v()[k + 1]) + 0.004 - v()[k + 2], (k) => montant[0].y + 0.03 - v()[k + 1], (k) => v()[k + 2] - montant[8].z - 0.12, (k) => montant[8].x * 0.6 - v()[k]], n, 0, (k) => { so.m[k] = M.VIDE; });
    // Encadrement du pare-brise noir : la tôle restante autour du verre disparaît sous le cadre tubulaire.
    so.inter([(k) => c.zBaie + 0.02 - v()[k + 7], (k) => v()[k + 7] - c.zHaut], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
  }
  // Benne ouverte des pick-ups : fond creusé en plastique brut et parois intérieures.
  if (t.corps === "pickup") {
    const zB0 = c.zPied + 0.06, zB1 = c.zAr - 0.14, xRid = Math.max(0.45, m.l / 2 - 0.11), benne: number[] = [];
    if (zB1 - zB0 > 0.4) {
      so.inter([(k) => zB0 - v()[k + 7], (k) => v()[k + 7] - zB1, (k) => v()[k] - xRid], dessus, 0, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; benne.push(k); });
      const yTop = t.pied, yBot = yTop - 0.34;
      so.enfoncer(benne, () => 0.34);
      // Parois internes de la benne (avant, arrière, latérale ; le miroir ajoute le côté opposé).
      const addQuad = (a: number[], b: number[], d: number[], e: number[], nx: number, ny: number, nz: number) => {
        const P0 = S(a[0], a[1], a[2], nx, ny, nz), P1 = S(b[0], b[1], b[2], nx, ny, nz), P2 = S(d[0], d[1], d[2], nx, ny, nz), P3 = S(e[0], e[1], e[2], nx, ny, nz);
        so.facette(P0, P1, P2, M.PLASTIQUE, NOIR); so.facette(P0, P2, P3, M.PLASTIQUE, NOIR);
      };
      addQuad([0, yBot, zB0], [xRid, yBot, zB0], [xRid, yTop, zB0], [0, yTop, zB0], 0, 0, 1);
      addQuad([0, yBot, zB1], [xRid, yBot, zB1], [xRid, yTop, zB1], [0, yTop, zB1], 0, 0, -1);
      addQuad([xRid, yBot, zB0], [xRid, yBot, zB1], [xRid, yTop, zB1], [xRid, yTop, zB0], -1, 0, 0);
      // Habillage noir plastique des rives de benne.
      so.inter([(k) => zB0 - 0.04 - v()[k + 2], (k) => v()[k + 2] - (c.zAr - 0.09), (k) => xRid - 0.02 - v()[k]], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
    }
  }
  // Montants de pare-brise noirs « toit flottant » (swift).
  if (t.montantNoir) so.inter([(k) => c.zBaie - 0.02 - v()[k + 7], (k) => v()[k + 7] - (c.zHaut + 0.02), (k) => v()[k + 8] - 0.095], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
  // Griffe 16S : gouttières noires le long du pavillon.
  if (griffe2(m) && !decouvert) so.inter([(k) => 0.030 - v()[k + 8], (k) => v()[k + 8] - 0.042, (k) => c.zHaut - v()[k + 7], (k) => v()[k + 7] - (c.zFin - 0.30)], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = 0x22252a; });
  // Fjord 240 : large baguette de protection noire sur le flanc.
  if (m.id === "fjord" && !nu) {
    const yS = t.garde + 0.40, z0 = Math.max(zPorte - 0.05, c.zEssAv + c.arche + 0.03), z1 = c.zEssAr - c.arche - 0.03;
    so.inter([(k) => yS - 0.024 - v()[k + 1], (k) => v()[k + 1] - (yS + 0.024), (k) => z0 - v()[k + 2], (k) => v()[k + 2] - z1], (k) => flanc(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
  }
  // Fourgons : rail noir de porte coulissante sur le flanc arrière et fente de porte.
  if (t.corps === "fourgon" && !nu) {
    const yR = t.ceintAr - 0.22, z0 = zMontant + 0.06, z1 = c.zFin - 0.14;
    if (z1 - z0 > 0.2) so.inter([(k) => yR - 0.020 - v()[k + 1], (k) => v()[k + 1] - (yR + 0.020), (k) => z0 - v()[k + 2], (k) => v()[k + 2] - z1], (k) => flanc(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
    const zG = Math.max(zMontant + 0.10, c.zEssAr - c.arche - 0.14);
    so.inter([(k) => zG - 0.006 - v()[k + 2], (k) => v()[k + 2] - (zG + 0.006), (k) => t.garde + 0.10 - v()[k + 1], (k) => v()[k + 1] - (t.ceintAr - 0.06)], (k) => flanc(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = 0x15161a; });
  }
  // Livrée bicolore « panda » (hachi) : bas de caisse/pare-chocs bas noir + fine baguette latérale sur la ligne de caractère.
  if (t.panda) {
    so.couper((k) => v()[k + 1] - (carene.p.bas(v()[k + 6]) + 0.24), (k) => flanc(k) && so.m[k] === M.PEINTURE, (k) => { so.m[k] = M.LAQUE; so.c[k] = 0x14161a; });
    so.inter([(k) => carene.p.caractere(v()[k + 6]) - 0.024 - v()[k + 1], (k) => v()[k + 1] - (carene.p.caractere(v()[k + 6]) + 0.024)], (k) => flanc(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = 0x14161a; });
  }
  // Groupe B : bande latérale rouge de livraison d'usine (filet sombre au-dessus), sans marque ni inscription.
  if (m.id === "groupeb" && !portraitDe(m)?.pieces) {
    const yBas = (z: number) => carene.p.bas(z), z0 = c.zEssAv - c.arche - 0.04, z1 = c.zAr - t.aAr * 0.72;
    const peint = (t: number) => flanc(t) && so.m[t] === M.PEINTURE;
    const zs = [(k: number) => z0 - v()[k + 6], (k: number) => v()[k + 6] - z1];
    so.inter([(k) => yBas(v()[k + 6]) + 0.40 - v()[k + 1], (k) => v()[k + 1] - (yBas(v()[k + 6]) + 0.53), ...zs], peint, 0, (t) => { so.m[t] = M.LAQUE; so.c[t] = 0xc92a2a; });
    so.inter([(k) => yBas(v()[k + 6]) + 0.555 - v()[k + 1], (k) => v()[k + 1] - (yBas(v()[k + 6]) + 0.585), ...zs], peint, 0, (t) => { so.m[t] = M.LAQUE; so.c[t] = 0x1b1d21; });
    so.inter([(k) => yBas(v()[k + 6]) + 0.345 - v()[k + 1], (k) => v()[k + 1] - (yBas(v()[k + 6]) + 0.365), ...zs], peint, 0, (t) => { so.m[t] = M.LAQUE; so.c[t] = 0x2f6b3c; });
  }
  // Toit carbone noir brillant des coupés sportifs (M4).
  if (m.id === "m4") so.inter([(k) => Math.abs(v()[k]) - m.l * 0.31, (k) => c.zHaut + 0.10 - v()[k + 7], (k) => v()[k + 7] - (c.zFin - 0.06)], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
  // Bandes de capot et de pavillon (ou toit contrasté complet pour Chamois), filet de taxi.
  if (o.bandes !== undefined) {
    if (m.id === "chamois") {
      so.inter([(k) => c.zHaut - 0.02 - v()[k + 7], (k) => v()[k + 7] - (c.zFin + 0.06)], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.c[k] = o.bandes!; });
      // Bandes blanches de capot, classiques sur les Mini Cooper.
      so.inter([(k) => c.zAv + 0.10 - v()[k + 7], (k) => v()[k + 7] - (c.zBaie - 0.015), (k) => 0.10 - v()[k], (k) => v()[k] - 0.24], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.c[k] = o.bandes!; });
    }
    // Sportive en deux teintes : tout ce qui est en arrière d'une coupe oblique, de la porte arrière au pavillon, prend la seconde.
    else if (/^estu2_s/.test(m.id)) so.inter([(k) => c.zEssAr - 0.62 + 0.28 * v()[k + 1] - v()[k + 2]], (k) => so.m[k] === M.PEINTURE, 0, (k) => { so.c[k] = o.bandes!; });
    else if (m.id === "libellule") so.inter([(k) => c.zHaut - 0.03 - v()[k + 7], (k) => v()[k + 7] - (c.zFin + 0.04)], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = o.bandes!; });
    else so.inter([(k) => 0.11 - v()[k], (k) => v()[k] - 0.27], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.c[k] = o.bandes!; });
  }
  if (o.service) peindreService(so, carene, c, o.service);
  else if (o.taxi) so.inter([(k) => 0.13 - v()[k + 8], (k) => v()[k + 8] - 0.155], (k) => flanc(k) && so.m[k] === M.PEINTURE && so.p[k] === P.PORTE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = 0xf1c40f; });
  // Supercars modernes : bas de caisse carbone entre les arches, et livrée deux tons de l'Absolue (arrière carbone nuit).
  if (["supercar", "corsaire", "tempete", "absolue", "nevada", "eclair_r2"].includes(m.id)) {
    const ySill = t.garde + 0.085, zS0 = c.zEssAv + c.arche - 0.02, zS1 = c.zEssAr - c.arche + 0.02;
    so.inter([(k) => v()[k + 1] - ySill, (k) => zS0 - v()[k + 2], (k) => v()[k + 2] - zS1], (k) => flanc(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = 0x13151a; });
  }
  if (m.id === "absolue" && !portraitDe(m)?.pieces) {
    const zCoup = c.zFin + t.custode + 0.04;
    for (let k = 0; k < so.nt; k++) {
      if (so.m[k] === M.PEINTURE && ((so.v[k * 27 + 2] + so.v[k * 27 + 11] + so.v[k * 27 + 20]) / 3 > zCoup || so.n[k] === N.VITRE)) so.c[k] = 0x101827;
    }
  }
  const ca: Caisse = { so, carene, t, c, m, couleur, zPorte, zMontant, zPorteAr, o, coquilleAr: xiAr };
  faces(ca);
  jointsBoucliers(ca);
  so.miroir();
  accessoires(ca);
  if (o.service && o.service !== "taxi") ca.toitService = equiperToit(ca);
  // Écopes, ouïes et prises d'air posées sur le capot : elles partent avec lui.
  const pt = new THREE.Vector3();
  for (let k = 0; k < so.nt; k++) {
    if (so.n[k] !== N.AJOUT || so.p[k] !== P.AUCUN || so.m[k] === M.VIDE) continue;
    let sur = true;
    for (let s = 0; s < 3 && sur; s++) { const o = k * 27 + s * 9, x = Math.abs(v()[o]), y = v()[o + 1], z = v()[o + 2], h = z > c.zAv + 0.3 && z < c.zBaie - 0.08 && x < carene.demi(z) * 0.72 ? carene.surDessus(z, x, pt).y : 9; sur = y > h - 0.02 && y < h + 0.14; }
    if (sur) so.p[k] = P.CAPOT;
  }
  if (m.moteur) poserMoteur(ca, m.moteur);
  return ca;
}

export interface Geometries {
  opaque: THREE.BufferGeometry; verre: THREE.BufferGeometry | null; feu: THREE.BufferGeometry | null; phare: THREE.BufferGeometry | null;
  clignos: [THREE.BufferGeometry | null, THREE.BufferGeometry | null];
  /** Plages de sommets de chaque pièce détachable dans la géométrie opaque et dans le verre : [début, nombre]. */
  pieces: Map<string, { opaque: [number, number]; verre: [number, number] }>;
}

const NOMS: Record<number, string> = { [P.CAPOT]: "capot", [P.PC_AV]: "pareChocsAv", [P.PC_AR]: "pareChocsAr", [P.COFFRE]: "coffre", [P.AILERON]: "aileron", [P.MOTEUR]: "moteur" };
/** Nom de la pièce d'un triangle (les portes et rétroviseurs se distinguent par leur côté). */
function pieceDe(so: Soupe, t: number) {
  const p = so.p[t];
  if (p === P.PORTE || p === P.RETRO) {
    const o = t * 27, x = so.v[o] + so.v[o + 9] + so.v[o + 18], avant = p === P.PORTE ? "porte" : "retro";
    return avant + (x < 0 ? "G" : "D");
  }
  return NOMS[p] ?? "";
}

/** Couleurs converties une fois en espace linéaire. */
const lineaires = new Map<number, THREE.Color>(), BLANC_LIN = new THREE.Color(1, 1, 1);
function lineaire(hex: number) { let c = lineaires.get(hex); if (!c) lineaires.set(hex, (c = new THREE.Color(hex))); return c; }

/** Range la soupe en géométries par matériau ; dans chacune, les triangles d'une même pièce se suivent. */
export function geometries(so: Soupe): Geometries {
  const lots: { opaque: number[]; verre: number[]; feu: number[]; phare: number[]; cg: number[]; cd: number[] } = { opaque: [], verre: [], feu: [], phare: [], cg: [], cd: [] };
  const noms: string[] = new Array(so.nt);
  for (let t = 0; t < so.nt; t++) {
    const m = so.m[t];
    if (m === M.VIDE) continue;
    noms[t] = pieceDe(so, t);
    if (m < 8) lots.opaque.push(t); else if (m === M.VERRE) lots.verre.push(t); else if (m === M.FEU) lots.feu.push(t); else if (m === M.PHARE) lots.phare.push(t);
    else if (m === M.CLIGNO) (so.v[t * 27] + so.v[t * 27 + 9] + so.v[t * 27 + 18] < 0 ? lots.cg : lots.cd).push(t);
  }
  const pieces: Geometries["pieces"] = new Map();
  let coul = BLANC_LIN;
  const faire = (tris: number[], genre: "opaque" | "verre" | "simple") => {
    if (!tris.length) return null;
    if (genre !== "simple") tris.sort((a, b) => (noms[a] < noms[b] ? -1 : noms[a] > noms[b] ? 1 : a - b));
    const n = tris.length * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * (genre === "verre" ? 4 : 3)), uv = genre === "opaque" ? new Float32Array(n * 2) : null;
    tris.forEach((t, i) => {
      const nom = noms[t];
      if (nom && genre !== "simple") {
        let e = pieces.get(nom);
        if (!e) pieces.set(nom, (e = { opaque: [0, 0], verre: [0, 0] }));
        const plage = e[genre];
        if (!plage[1]) plage[0] = i * 3;
        plage[1] += 3;
      }
      coul = lineaire(so.c[t]);
      const clair = so.c[t] !== TEINTE_VITRE;
      for (let s = 0; s < 3; s++) {
        const o = t * 27 + s * 9, d = (i * 3 + s) * 3;
        pos[d] = so.v[o]; pos[d + 1] = so.v[o + 1]; pos[d + 2] = so.v[o + 2]; nor[d] = so.v[o + 3]; nor[d + 1] = so.v[o + 4]; nor[d + 2] = so.v[o + 5];
        if (genre === "verre") { const e = (i * 3 + s) * 4; col[e] = coul.r; col[e + 1] = coul.g; col[e + 2] = coul.b; col[e + 3] = clair ? 0.16 : 0.30; }
        else { col[d] = coul.r; col[d + 1] = coul.g; col[d + 2] = coul.b; }
        if (uv) { uv[(i * 3 + s) * 2] = uPalette(so.m[t]); uv[(i * 3 + s) * 2 + 1] = 0.5; }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, genre === "verre" ? 4 : 3));
    if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  };
  return { opaque: faire(lots.opaque, "opaque")!, verre: faire(lots.verre, "verre"), feu: faire(lots.feu, "simple"), phare: faire(lots.phare, "simple"), clignos: [faire(lots.cg, "simple"), faire(lots.cd, "simple")], pieces };
}
