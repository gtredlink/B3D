/** Assemblage d'une caisse : coque maillée, passages de roue, vitrages, ouvrants, puis conversion en géométries. */
import * as THREE from "three";
import { Carene, M, N, P, Soupe } from "./autoCoque.ts";
import { accessoires, faces } from "./autoDetails.ts";
import { uPalette } from "./autoMatieres.ts";
import { coter, planDe, tracer, type Cotes, type Mesures, type Trace } from "./autoStyles.ts";

export const TEINTE_VITRE = 0x10181c, NOIR = 0x0b0c0e, BRUT = 0x1d1e21;

export interface Caisse {
  so: Soupe; carene: Carene; t: Trace; c: Cotes; m: Mesures; couleur: number;
  /** Avant de la porte avant, montant central, arrière de la dernière porte. */
  zPorte: number; zMontant: number; zPorteAr: number; o: Options;
}

/** Sommet de travail : 9 nombres. */
const S = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [x, y, z, nx, ny, nz, 0, 0, 0];

export interface Options { bandes?: number; aileron?: boolean; taxi?: boolean }

export function assembler(m: Mesures, couleur: number, q = 1, o: Options = {}): Caisse {
  const t = tracer(m), c = coter(m, t), carene = new Carene(planDe(m, t, c, q)), so = carene.mailler(couleur), v = () => so.v;
  const nappe = (n: number) => (k: number) => so.n[k] === n && so.m[k] !== M.VIDE;
  const flanc = nappe(N.FLANC), vitre = nappe(N.VITRE), dessus = nappe(N.DESSUS);
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette";

  // Passages de roue : découpe ronde, retour de tôle et coquille sombre (pas de découpe avant sur barquette à ailes cycle).
  for (let ri = 0; ri < carene.p.roues.length; ri++) {
    const r = carene.p.roues[ri];
    if (t.corps === "barquette" && ri === 0) continue;
    so.couper((k) => Math.hypot(v()[k + 2] - r.z, v()[k + 1] - r.r) - r.arche, flanc, (k) => { so.m[k] = M.VIDE; });
    if (t.baroud) so.couper((k) => Math.hypot(v()[k + 2] - r.z, v()[k + 1] - r.r) - r.arche - 0.065, flanc, (k) => { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; });
    const yb = carene.p.bas(r.z), a0 = Math.asin(Math.min(0.95, Math.max(-0.95, (yb - r.r) / r.arche))), nb = Math.max(8, Math.round(18 * q)), xi = Math.max(0.12, carene.demi(r.z) - 0.44);
    const pt = new THREE.Vector3();
    let prec: number[][] | null = null;
    for (let i = 0; i <= nb; i++) {
      const a = a0 + ((Math.PI - 2 * a0) * i) / nb, ca = Math.cos(a), sa = Math.sin(a), z = r.z - ca * (r.arche - 0.01), y = r.r + sa * (r.arche - 0.022);
      const x = Math.max(xi + 0.05, carene.surFlanc(z, y, pt).x - 0.014);
      // Bord de tôle, retour vers l'intérieur, fond de coquille.
      const cour = [S(x, y, z, 0, -sa, ca), S(x - 0.028, y, z, 0, -sa, ca), S(xi, y, z, 0, -sa, ca), S(xi, r.r, r.z, 1, 0, 0)];
      if (prec) {
        const A = prec, B = cour, lip = t.baroud ? M.PLASTIQUE : M.PEINTURE, cl = t.baroud ? BRUT : couleur, plat = (n: number[]) => [n[0], n[1], n[2], 1, 0, 0, 0, 0, 0];
        so.facette(A[0], A[1], B[1], lip, cl); so.facette(A[0], B[1], B[0], lip, cl);
        so.facette(A[1], A[2], B[2], M.PLASTIQUE, NOIR); so.facette(A[1], B[2], B[1], M.PLASTIQUE, NOIR);
        so.facette(plat(A[3]), plat(A[2]), plat(B[2]), M.PLASTIQUE, NOIR);
      }
      prec = cour;
    }
  }
  if (t.baroud) so.couper((k) => v()[k + 7] - 0.11, flanc, (k) => { if (so.m[k] === M.PEINTURE) { so.m[k] = M.PLASTIQUE; so.c[k] = BRUT; } });

  // Ouvrants : portes, capot, malle, boucliers. Les joints sont découpés dans la tôle.
  const zPorte = Math.max(c.zEssAv + c.arche + 0.07, c.zBaie - 0.14), finPortes = Math.min(c.zEssAr - c.arche + 0.14, t.corps === "pickup" ? c.zFin + 0.02 : 1e9);
  const zMontant = t.portes === 4 ? zPorte + (finPortes - zPorte) * 0.53 : Math.min(finPortes - 0.12, zPorte + Math.min(1.22, m.emp * 0.47)), zPorteAr = t.portes === 4 ? finPortes : zMontant;
  const pente = t.pb / Math.max(0.2, m.h - t.capot), JEU = 0.0045;
  const porte = (z0: number, z1: number, avant: boolean) => {
    so.ouvrant([(k) => z0 - v()[k + 2], (k) => v()[k + 2] - z1, (k) => 0.05 - v()[k + 7]], flanc, JEU, (k) => { so.p[k] = P.PORTE; });
    if (!decouvert) so.ouvrant([(k) => z0 + (avant ? pente * v()[k + 7] : 0) - v()[k + 6], (k) => v()[k + 6] - z1], vitre, JEU, (k) => { so.p[k] = P.PORTE; });
  };
  if (t.corps !== "barquette") {
    porte(zPorte, zMontant, true);
    if (t.portes === 4) porte(zMontant, zPorteAr, false);
  }
  so.ouvrant([(k) => c.zAv + t.aAv * 0.22 - v()[k + 7], (k) => v()[k + 7] - (c.zBaie - 0.04), (k) => 0.05 - v()[k + 8]], dessus, JEU, (k) => { so.p[k] = P.CAPOT; });
  if (t.corps === "tricorps" || decouvert) so.ouvrant([(k) => c.zPied + 0.05 - v()[k + 7], (k) => v()[k + 7] - (c.zAr - 0.13), (k) => 0.06 - v()[k + 8]], dessus, JEU, (k) => { so.p[k] = P.COFFRE; });
  // Phares escamotables : trappes affleurantes sur le capot (mx, hachi).
  if (t.optique === "escamotable" && t.corps !== "barquette") {
    const x0 = m.l * 0.24, x1 = m.l * 0.42, z0 = c.zAv + t.aAv * 0.24, z1 = z0 + 0.24;
    so.ouvrant([(k) => z0 - v()[k + 7], (k) => v()[k + 7] - z1, (k) => x0 - v()[k], (k) => v()[k] - x1], dessus, JEU, (k) => { so.p[k] = P.CAPOT; });
  }
  for (const [r, sens, piece] of [[carene.p.roues[0], -1, P.PC_AV], [carene.p.roues[1], 1, P.PC_AR]] as const) {
    // Joint du bouclier : il part de l'arche et file presque à l'horizontale vers le coin.
    so.ouvrant([(k) => v()[k + 1] - (r.r + r.arche * 0.74) + 0.16 * sens * (v()[k + 2] - r.z), (k) => r.arche * 0.5 - sens * (v()[k + 2] - r.z)], flanc, JEU, (k) => { so.p[k] = piece; }, 0x08090b, M.PLASTIQUE, (k) => Math.abs(so.v[k * 27]) > m.l * 0.36);
  }

  // Vitrages : pare-brise, vitres latérales avec montants, lunette. Le joint fait le tour de chaque vitre.
  const verre = (k: number) => { so.m[k] = M.VERRE; so.c[k] = TEINTE_VITRE; };
  const JONC = 0.011;
  so.ouvrant([(k) => c.zBaie + 0.035 - v()[k + 7], (k) => v()[k + 7] - (c.zHaut - (decouvert ? 0.035 : 0.05)), (k) => 0.052 - v()[k + 8]], dessus, JONC, verre, NOIR, M.LAQUE);
  if (!decouvert) {
    const finVitre = t.corps === "pickup" ? c.zFin - 0.1 : t.corps === "fourgon" ? zMontant - 0.06 : c.zFin + t.custode;
    so.ouvrant([(k) => 0.022 - v()[k + 7], (k) => t.cadre - v()[k + 8], (k) => c.zBaie + 0.1 - v()[k + 6], (k) => v()[k + 6] + t.penteCustode * v()[k + 7] - finVitre], vitre, JONC, verre, NOIR, M.LAQUE);
    const sansMontantB = ["supercar", "gt3rs"].includes(m.carrosserie) || m.id === "stingray" || m.id === "berlinette";
    const demiMont = t.portes === 2 ? 0.022 : 0.045;
    const montants = [...(sansMontantB ? [] : [zMontant]), ...(t.troisGlaces ? [zPorteAr + 0.05] : [])];
    for (const z of montants) so.inter([(k) => z - demiMont - v()[k + 6], (k) => v()[k + 6] - z - demiMont], (k) => vitre(k) && so.m[k] === M.VERRE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
    if (c.zPied - c.zFin > 0.16) so.ouvrant([(k) => c.zFin + 0.07 - v()[k + 7], (k) => v()[k + 7] - (c.zPied - 0.05), (k) => 0.075 - v()[k + 8]], dessus, JONC, verre, NOIR, M.LAQUE);
    // Hayon droit : la lunette est taillée dans la face arrière, au-dessus de la ceinture.
    else if (t.corps === "break") so.ouvrant([(k) => 0.035 - v()[k + 7], (k) => 0.075 - v()[k + 8], (k) => c.zAr - t.aAr * 0.5 - v()[k + 6], (k) => v()[k] - m.l * 0.37], vitre, JONC, verre, NOIR, M.LAQUE);
    else if (t.corps === "pickup") so.ouvrant([(k) => 0.04 - v()[k + 7], (k) => 0.09 - v()[k + 8], (k) => c.zFin - 0.18 - v()[k + 6], (k) => v()[k] - m.l * 0.34], vitre, JONC, verre, NOIR, M.LAQUE);
  } else {
    // Découvert : supprime intégralement les cloisons latérales de la nappe vitre, puis ouvre l'habitacle sur le dessus.
    for (let k = 0; k < so.nt; k++) if (so.n[k] === N.VITRE) so.m[k] = M.VIDE;
    so.inter([(k) => c.zHaut + 0.02 - v()[k + 7], (k) => v()[k + 7] - c.zFin, (k) => 0.06 - v()[k + 8]], dessus, 0, (k) => { so.m[k] = M.VIDE; });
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
    }
  }
  // Montants de pare-brise noirs « toit flottant » (swift).
  if (t.montantNoir) so.inter([(k) => c.zBaie - 0.02 - v()[k + 7], (k) => v()[k + 7] - (c.zHaut + 0.02), (k) => v()[k + 8] - 0.095], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = NOIR; });
  // Livrée bicolore « panda » (hachi) : bas de caisse/pare-chocs bas noir + fine baguette latérale sur la ligne de caractère.
  if (t.panda) {
    so.couper((k) => v()[k + 1] - (carene.p.bas(v()[k + 6]) + 0.24), (k) => flanc(k) && so.m[k] === M.PEINTURE, (k) => { so.m[k] = M.LAQUE; so.c[k] = 0x14161a; });
    so.inter([(k) => carene.p.caractere(v()[k + 6]) - 0.024 - v()[k + 1], (k) => v()[k + 1] - (carene.p.caractere(v()[k + 6]) + 0.024)], (k) => flanc(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = 0x14161a; });
  }
  // Bandes de capot et de pavillon (ou toit contrasté complet pour Chamois), filet de taxi.
  if (o.bandes !== undefined) {
    if (m.id === "chamois") so.inter([(k) => c.zHaut - 0.02 - v()[k + 7], (k) => v()[k + 7] - (c.zFin + 0.06)], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.c[k] = o.bandes!; });
    else so.inter([(k) => 0.11 - v()[k], (k) => v()[k] - 0.27], (k) => dessus(k) && so.m[k] === M.PEINTURE, 0, (k) => { so.c[k] = o.bandes!; });
  }
  if (o.taxi) so.inter([(k) => 0.13 - v()[k + 8], (k) => v()[k + 8] - 0.155], (k) => flanc(k) && so.m[k] === M.PEINTURE && so.p[k] === P.PORTE, 0, (k) => { so.m[k] = M.LAQUE; so.c[k] = 0xf1c40f; });
  const ca: Caisse = { so, carene, t, c, m, couleur, zPorte, zMontant, zPorteAr, o };
  faces(ca);
  so.miroir();
  accessoires(ca);
  return ca;
}

export interface Geometries {
  opaque: THREE.BufferGeometry; verre: THREE.BufferGeometry | null; feu: THREE.BufferGeometry | null; phare: THREE.BufferGeometry | null;
  clignos: [THREE.BufferGeometry | null, THREE.BufferGeometry | null];
  /** Plages de sommets de chaque pièce détachable dans la géométrie opaque et dans le verre : [début, nombre]. */
  pieces: Map<string, { opaque: [number, number]; verre: [number, number] }>;
}

const NOMS: Record<number, string> = { [P.CAPOT]: "capot", [P.PC_AV]: "pareChocsAv", [P.PC_AR]: "pareChocsAr", [P.COFFRE]: "coffre", [P.AILERON]: "aileron" };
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
        if (genre === "verre") { const e = (i * 3 + s) * 4; col[e] = coul.r; col[e + 1] = coul.g; col[e + 2] = coul.b; col[e + 3] = clair ? 0.2 : 0.56; }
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
