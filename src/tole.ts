// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Calcul de la tôle froissée, sans rien de l'affichage : le même code tourne dans un second fil en jeu (`toleOuvrier.ts`) et sur place ailleurs.
 */
/** Bruit de valeur lissé, entre -1 et 1, fonction de la seule position. */
function bruit(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const h = (i: number, j: number, k: number) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), fx), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), fx), fy),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), fx), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), fx), fy), fz);
}

/** Soudure des sommets confondus d'une géométrie non indexée : un groupe par position de repos. */
interface Soudure {
  groupe: Uint32Array; nb: number;
  /** Position de repos de chaque groupe. */
  repos: Float32Array;
  /** Faces de chaque groupe, rangées à la suite : debut[g] .. debut[g + 1]. */
  debut: Uint32Array; faces: Uint32Array;
}
function souder(p: Float32Array): Soudure {
  const n = p.length / 3;
  const groupe = new Uint32Array(n), ids = new Map<number, number>(), repos: number[] = [];
  for (let i = 0; i < n; i++) {
    // Pas de 2 mm sur ±40 m : la clé tient dans un entier exact.
    const cle = (Math.round(p[i * 3] * 500) + 20000) * 1600000000 + (Math.round(p[i * 3 + 1] * 500) + 20000) * 40000 + Math.round(p[i * 3 + 2] * 500) + 20000;
    let g = ids.get(cle);
    if (g === undefined) { g = ids.size; ids.set(cle, g); repos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); }
    groupe[i] = g;
  }
  const nb = ids.size, debut = new Uint32Array(nb + 1);
  for (let i = 0; i < n; i++) debut[groupe[i] + 1]++;
  for (let g = 0; g < nb; g++) debut[g + 1] += debut[g];
  const curseur = debut.slice(0, nb), faces = new Uint32Array(n);
  for (let i = 0; i < n; i++) faces[curseur[groupe[i]]++] = (i / 3) | 0;
  return { groupe, nb, repos: new Float32Array(repos), debut, faces };
}

/** Cinq bruits par groupe (3 pour les plis, 2 pour grain/rayure de peinture), calculés une fois. */
function bruits(s: Soudure) {
  const b = new Float32Array(s.nb * 5);
    for (let g = 0; g < s.nb; g++) {
      const x = s.repos[g * 3], y = s.repos[g * 3 + 1], z = s.repos[g * 3 + 2];
      b[g * 5] = bruit(x * 1.6 + 11, y * 1.6, z * 1.6);
      b[g * 5 + 1] = bruit(x * 1.6, y * 1.6 + 7, z * 1.6 + 3);
      b[g * 5 + 2] = bruit(x * 2.5, y * 2.5, z * 2.5);
      b[g * 5 + 3] = 0.5 + 0.5 * bruit(x * 17, y * 17, z * 17);
      b[g * 5 + 4] = 0.5 + 0.5 * bruit(x * 2.5, y * 38, z * 2.5);
    }
  return b;
}

/** Pavillon écrasé par le sol pendant un tonneau : point (x, z), enfoncement vers le bas. */
export interface Tassement { x: number; z: number; prof: number }
export interface Choc { x: number; z: number; nx: number; nz: number; prof: number; rayon: number; total: boolean; forme?: FormeChoc }
/** Ce qui a été touché : un mur aplatit, un poteau entaille en V, le reste bosselle. */
export type FormeChoc = "mur" | "poteau";
/** Panneau qui joue sur ses fixations après le choc. */
export interface Panneau { nom: string; debut: number; nombre: number; geste: "capot" | "coffre" | "pendre"; angle: number }
const METAL = [0.42, 0.44, 0.47], SUIE = [0.14, 0.14, 0.16], ETOILE = [0.64, 0.69, 0.72], TROU = [0.04, 0.042, 0.046];
// Seuil de pli vif relevé (~58°) pour des bosses douces sans facettes miroir.
const COS_PLI = Math.cos(1.02);
/** Tôle peinte, vitrage à opacité par sommet, ou optique qui s'éteint. */
export type Genre = "tole" | "verre" | "feu";

/** Étendue de la caisse, dans le repère des chocs. */
export interface Boite { x0: number; x1: number; y1: number; z0: number; z1: number }
/** Une pièce au repos : tout ce dont le calcul a besoin, une fois pour toutes. */
export interface ToleRepos { pos0: Float32Array; norm0: Float32Array | null; coul0: Float32Array | null; uv0: Float32Array | null; dz: number; genre: Genre }
/** Ce que la caisse a subi depuis qu'elle est neuve. */
export interface EtatTole { chocs: Choc[]; toits: Tassement[]; boite: Boite; cellule: [number, number]; vitres: [number, number, number][] }
export interface ToleFaite { pos: Float32Array; norm: Float32Array | null; coul: Float32Array | null; uv: Float32Array | null; centre: [number, number, number, number] }
/** Pièce soudée et tableaux de travail, gardés d'un choc à l'autre. */
export interface Travail extends ToleRepos {
  s: Soudure; b: Float32Array; dep: Float32Array; usure: Float32Array; suie: Float32Array; crete: Float32Array; bouge: Uint8Array; fn: Float32Array; fu: Float32Array; mat: Uint8Array;
}
/** Soude une pièce et tire ses bruits : le plus long du premier choc. `modele` : même pièce déjà préparée sur une autre voiture. */
export function preparerTole(r: ToleRepos, modele?: { s: Soudure; b: Float32Array }): Travail {
  const s = modele?.s ?? souder(r.pos0), nb = s.nb, nf = r.pos0.length / 9;
  return { ...r, s, b: modele?.b ?? bruits(s), dep: new Float32Array(nb * 3), usure: new Float32Array(nb), suie: new Float32Array(nb), crete: new Float32Array(nb), bouge: new Uint8Array(nb),
    fn: new Float32Array(nf * 3), fu: new Float32Array(nf * 3), mat: new Uint8Array(r.uv0 ? r.pos0.length / 3 : 0) };
}

function plierPanneau(p: Travail, a: Float32Array, q: Panneau, usure: Float32Array) {
  const i0 = q.debut * 3, i1 = i0 + q.nombre * 3;
  let zA = Infinity, zB = -Infinity, xA = Infinity, xB = -Infinity, yM = 0, n = 0;
  for (let i = i0; i < i1; i += 3) { zA = Math.min(zA, a[i + 2]); zB = Math.max(zB, a[i + 2]); xA = Math.min(xA, a[i]); xB = Math.max(xB, a[i]); }
  if (q.geste === "pendre") {
    // Tient encore d'un côté : l'autre bout descend vers le sol.
    const pivot = q.angle > 0 ? xA : xB, sens = Math.sign(q.angle), t = Math.abs(q.angle);
    for (let i = i0; i < i1; i += 3) { const d = (a[i] - pivot) * sens; a[i + 1] = Math.max(0.03, a[i + 1] - d * Math.sin(t)); a[i] = pivot + sens * d * Math.cos(t); }
  } else {
    // Charnière au pied du pare-brise (capot) ou de la lunette (coffre), pli au milieu pour le capot.
    const av = q.geste === "capot", zP = av ? zB : zA, sens = av ? -1 : 1, L = zB - zA, bord = L * 0.12;
    for (let i = i0; i < i1; i += 3) if ((a[i + 2] - zP) * sens < bord) { yM += a[i + 1]; n++; }
    yM /= Math.max(1, n);
    const pli = av ? L * 0.52 : L * 2, S = Math.sin(q.angle), C = Math.cos(q.angle), b2 = av ? -q.angle * 0.75 : 0, S2 = Math.sin(b2), C2 = Math.cos(b2);
    for (let i = i0; i < i1; i += 3) {
      const d = Math.max(0, (a[i + 2] - zP) * sens), h = a[i + 1] - yM, d1 = Math.min(d, pli), d2 = d - d1;
      a[i + 1] = yM + d1 * S + d2 * S2 + h * (d2 > 0 ? C2 : C); a[i + 2] = zP + sens * (d1 * C + d2 * C2 - h * (d2 > 0 ? S2 : S));
    }
  }
  for (let i = q.debut; i < q.debut + q.nombre; i++) { const g = p.s.groupe[i]; p.bouge[g] = 1; usure[g] = Math.max(usure[g], 0.08); }
}

/** Profondeur utile d'un choc : la cellule habitacle ne cède que du tiers de ce qui la dépasse. */
export function utile(c: Choc, B: Boite, cellule: readonly [number, number]) {
  const L = B.z1 - B.z0, l = B.x1 - B.x0, cz = (B.z0 + B.z1) / 2, cx = (B.x0 + B.x1) / 2;
  const a = l * cellule[1], b = L * cellule[0];
  // Intersection du rayon (point, normale) avec l'ellipse de la cellule.
  const px = (c.x - cx) / a, pz = (c.z - cz) / b, dx = c.nx / a, dz = c.nz / b;
  const A = dx * dx + dz * dz, M = px * dx + pz * dz, C = px * px + pz * pz - 1, delta = M * M - A * C;
  let libre = delta > 0 ? (-M - Math.sqrt(delta)) / A : Math.hypot(L, l) * 0.35;
  libre = Math.max(0.1, libre) * 0.82;
  // De côté, longerons, pieds milieu et barres de porte tiennent bien mieux que les zones programmées pour se plisser devant et derrière.
  return (c.prof <= libre ? c.prof : libre + (c.prof - libre) * 0.3) * (1 - 0.4 * c.nx * c.nx);
}

/** Forme, reflets et peinture d'une pièce après tous les chocs subis ; null si rien n'a bougé. */
export function calculerTole(p: Travail, E: EtatTole, panneaux: readonly Panneau[]): ToleFaite | null {
  const B = E.boite;
  const h = B.y1, cxm = (B.x0 + B.x1) / 2, czm = (B.z0 + B.z1) / 2, yAxe = h * 0.42, yCeinture = h * 0.62;
  const prep = E.chocs.map((c) => {
    const D = utile(c, B, E.cellule), Lc = Math.max(2.4 * D, 0.9);
    // Grands plis doux (longueur d'onde augmentée) pour éviter l'aspect froissé en éclats.
    return { c, D, Lc, R: c.total ? Math.max(c.rayon, (B.x1 - B.x0) * 0.9) : c.rayon, lambda: 0.34 + 0.12 * D, sMil: (cxm - c.x) * c.nx + (czm - c.z) * c.nz, flanc: c.nx * c.nx, max: (c.total ? 1.35 : 0.8) * (1 - 0.45 * c.nx * c.nx) };
  });
const { s, dep, usure, suie, crete, bouge, b } = p, nb = s.nb;
  const estVerre = p.genre === "verre";
  dep.fill(0); usure.fill(0); suie.fill(0); crete.fill(0); bouge.fill(0);
  let bougeQuelque = false;
  for (let g = 0; g < nb; g++) {
    const ox = s.repos[g * 3], oy = s.repos[g * 3 + 1], oz = s.repos[g * 3 + 2] + p.dz;
    let dx = 0, dy = 0, dz = 0, borneMax = 0.4;
    for (let ci = 0; ci < prep.length; ci++) {
      const pr = prep[ci], c = pr.c;
      const rx = ox - c.x, rz = oz - c.z;
      const sl = rx * c.nx + rz * c.nz;
      if (sl < -0.3 || (sl > pr.Lc * 1.3 && !(c.total && oy > yCeinture))) continue;
      // La garniture de porte suit la tôle qui la porte : elle ne doit pas la traverser.
      const slp = Math.max(0, sl - (p.genre === "feu" ? 0.17 * pr.flanc : 0));
      const u = -rx * c.nz + rz * c.nx;
      if (!c.total && Math.abs(u) > pr.R * 2.15) continue;
      const wl = c.total ? 0.45 + 0.55 * Math.exp(-((u / pr.R) ** 2)) : Math.exp(-((u / pr.R) ** 2));
      if (wl < 0.01) continue;
      const D = pr.D, Lc = pr.Lc, lambda = pr.lambda, sMil = pr.sMil;
      const b1 = b[g * 5], b2 = b[g * 5 + 1], b3 = b[g * 5 + 2];
      borneMax = Math.max(borneMax, pr.max);
      // Le flanc se creuse à hauteur de porte ; bas de caisse et pavillon le retiennent.
      const hy = oy / h, tenue = 1 - pr.flanc * (hy < 0.45 ? 0.55 * (1 - hy / 0.45) : 0.6 * Math.min(1, (hy - 0.45) / 0.5));
      const q = Math.max(0, 1 - slp / Lc), recul = D * wl * q * q * tenue;
      const zone = Math.max(0, 1 - slp / (Lc * 1.25)) * wl;
      const av = recul * (1 + 0.16 * b1 * q);
      dx += c.nx * av; dz += c.nz * av;
      // Plis en accordéon doux, fortement amortis sur le vitrage.
      const serre = (2 * D * wl * q) / Lc;
      const et = -(ox - cxm) * c.nz + (oz - czm) * c.nx, ey = oy - yAxe, en = 1 / Math.sqrt(et * et + ey * ey + 0.06);
      const phase = (slp / lambda) * 6.283 + 1.8 * b2 + 0.55 * b3;
      let pli = (lambda / 3.4) * Math.sqrt(Math.min(1, serre)) * (Math.sin(phase) + 0.2 * Math.sin(phase * 1.5 + b1)) * (1 - 0.72 * pr.flanc);
      if (estVerre) pli *= 0.22;
      const lat = pli * et * en + 0.14 * D * zone * b2 * (estVerre ? 0.3 : 1);
      dx += -c.nz * lat; dz += c.nx * lat;
      dy += pli * ey * en + 0.12 * D * zone * b1 * (estVerre ? 0.3 : 1) + (oy > yAxe ? 0.09 * recul : -0.04 * recul);
      // Épave : le bout écrasé n'est plus porté par ses roues, il s'affaisse vers le sol.
      if (c.total) dy -= 0.22 * zone;
      // Pavillon : il flambe au milieu de la cellule et les montants se couchent du côté du choc.
      if (oy > yCeinture && D > 0.4) {
        const k = (oy - yCeinture) / Math.max(0.05, h - yCeinture), f = (D - 0.4) * (c.total ? 1 : 0.6) * (0.5 + 0.5 * wl);
        const bosse = Math.exp(-(((slp - sMil) / 0.46) ** 2)), couche = Math.max(0, 1 - slp / (Math.abs(sMil) * 2 + 0.2));
        dy += f * k * (0.18 * bosse * (0.65 + 0.35 * b2) - 0.24 * couche);
        dx += c.nx * f * k * 0.28 * couche; dz += c.nz * f * k * 0.28 * couche;
      }
      usure[g] = Math.max(usure[g], zone * Math.min(1, D / 0.35));
      crete[g] = Math.max(crete[g], Math.sqrt(Math.min(1, serre)) * Math.max(0, Math.sin(phase)));
      suie[g] = Math.max(suie[g], Math.max(0, 1 - Math.hypot(rx, rz) / (0.5 + D)) * Math.min(1, D / 0.6));
    }
    // Tonneau : le pavillon s'affaisse là où il a porté, les montants suivent, le haut des portes se gondole.
    // Deux coups voisins ne s'additionnent pas : le plus fort décide.
    let toit = 0;
    if (oy > yCeinture) for (const t of E.toits) {
      const k = Math.min(1, (oy - yCeinture) / Math.max(0.05, h - yCeinture)), u = (ox - t.x) / 0.55, w = (oz - t.z) / 0.85, poids = Math.exp(-u * u - w * w);
      if (poids < 0.02) continue;
      const b1 = b[g * 5], b2 = b[g * 5 + 1], b3 = b[g * 5 + 2], mou = estVerre ? 0.3 : 1, e = t.prof * poids * k;
      toit = Math.max(toit, e * (1 + 0.45 * b3 * mou) - 0.16 * t.prof * k * poids * b1 * mou);
      dx -= Math.sign(t.x) * e * 0.5 * (1 + 0.3 * b2); dz += e * 0.3 * b1 * mou;
      usure[g] = Math.max(usure[g], poids * (0.25 + 0.75 * k) * Math.min(1, t.prof / 0.16));
      crete[g] = Math.max(crete[g], poids * k * Math.max(0, b3));
    }
    dy -= toit;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      if (d > borneMax) { const k = borneMax / d; dx *= k; dy *= k; dz *= k; }
      if (oy + dy < Math.min(oy, 0.1)) dy = Math.min(oy, 0.1) - oy;
      dep[g * 3] = dx; dep[g * 3 + 1] = dy; dep[g * 3 + 2] = dz;
      bouge[g] = 1; bougeQuelque = true;
    }
  }
  if (!bougeQuelque) return null;
  const a = new Float32Array(p.pos0), n = a.length / 3;
  for (let i = 0; i < n; i++) { const gr = s.groupe[i], g = gr * 3; if (bouge[gr]) { a[i * 3] += dep[g]; a[i * 3 + 1] += dep[g + 1]; a[i * 3 + 2] += dep[g + 2]; } }
  for (const q of panneaux) plierPanneau(p, a, q, usure);
  const norm = lisser(p, a, bouge, usure), peint = p.coul0 ? peindre(p, E.vitres, usure, suie, crete) : null;
  return { pos: a, norm, coul: peint?.c ?? null, uv: peint?.uv ?? null, centre: englober(a) };
}
/** Sphère englobante : milieu de l'étendue, puis point le plus éloigné. */
function englober(a: Float32Array): [number, number, number, number] {
  const m = [Infinity, Infinity, Infinity], M = [-Infinity, -Infinity, -Infinity]; let r = 0;
  for (let i = 0; i < a.length; i++) { const k = i % 3; if (a[i] < m[k]) m[k] = a[i]; if (a[i] > M[k]) M[k] = a[i]; }
  const [x, y, z] = m.map((v, k) => (v + M[k]) / 2); for (let i = 0; i < a.length; i += 3) r = Math.max(r, (a[i] - x) ** 2 + (a[i + 1] - y) ** 2 + (a[i + 2] - z) ** 2);
  return [x, y, z, Math.sqrt(r)];
}

/** Normales lissées uniquement sur les sommets déplacés ; vitrage entièrement lissé sans cassure de facettes. */
function lisser(p: Travail, a: Float32Array, bouge: Uint8Array, usure: Float32Array) {
  if (!p.norm0) return null;
  const { s, fn, fu } = p, nf = a.length / 9, out = new Float32Array(p.norm0.length), n0 = p.norm0;
  const seuil = p.genre === "verre" ? -1.01 : COS_PLI;
  for (let f = 0; f < nf; f++) {
    const i0 = f * 3;
    if (!bouge[s.groupe[i0]] && !bouge[s.groupe[i0 + 1]] && !bouge[s.groupe[i0 + 2]]) continue;
    const i = f * 9, ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    fn[f * 3] = x; fn[f * 3 + 1] = y; fn[f * 3 + 2] = z; fu[f * 3] = x / l; fu[f * 3 + 1] = y / l; fu[f * 3 + 2] = z / l;
  }
  for (let i = 0; i < nf * 3; i++) {
    const g = s.groupe[i], k = i * 3;
    if (!bouge[g]) { out[k] = n0[k]; out[k + 1] = n0[k + 1]; out[k + 2] = n0[k + 2]; continue; }
    const f = ((i / 3) | 0) * 3, ux = fu[f], uy = fu[f + 1], uz = fu[f + 2];
    let x = 0, y = 0, z = 0;
    for (let j = s.debut[g]; j < s.debut[g + 1]; j++) {
      const o = s.faces[j] * 3;
      if (fu[o] * ux + fu[o + 1] * uy + fu[o + 2] * uz > seuil) { x += fn[o]; y += fn[o + 1]; z += fn[o + 2]; }
    }
    const l = Math.hypot(x, y, z);
    let nx = l > 1e-12 ? x / l : ux, ny = l > 1e-12 ? y / l : uy, nz = l > 1e-12 ? z / l : uz;
    // Mélange doux avec la normale de repos dans la zone de transition (zéro cassure visuelle).
    const u = usure[g];
    if (u < 0.08) {
      const t = p.genre === "verre" ? 0.35 : u / 0.08;
      nx = n0[k] + (nx - n0[k]) * t; ny = n0[k + 1] + (ny - n0[k + 1]) * t; nz = n0[k + 2] + (nz - n0[k + 2]) * t;
      const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
    } else if (p.genre === "verre") {
      nx = n0[k] * 0.5 + nx * 0.5; ny = n0[k + 1] * 0.5 + ny * 0.5; nz = n0[k + 2] * 0.5 + nz * 0.5;
      const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
    }
    out[k] = nx; out[k + 1] = ny; out[k + 2] = nz;
  }
  return out;
}

/** Peinture éraflée (mate plus tôt) jusqu'au métal sur les plis, suie près du choc, vitres étoilées puis absentes. */
function peindre(p: Travail, vitres: readonly (readonly number[])[], usure: Float32Array, suie: Float32Array, crete: Float32Array) {
  const c0 = p.coul0!, c = new Float32Array(c0.length), { s, b: br, mat } = p, pas = c0.length / (p.pos0.length / 3), n = c.length / pas;
  const uv = p.uv0 ? new Float32Array(p.uv0) : null;
  if (uv) mat.fill(0);
  for (let i = 0; i < n; i++) {
    const g = s.groupe[i], u = usure[g], k = i * pas;
    if (u <= 0.01) {
      c[k] = c0[k]; c[k + 1] = c0[k + 1]; c[k + 2] = c0[k + 2];
      if (pas === 4) c[k + 3] = c0[k + 3];
      continue;
    }
    let r = c0[k], v = c0[k + 1], b = c0[k + 2], a = pas === 4 ? c0[k + 3] : 1;
    {
      const grain = br[g * 5 + 3], rayure = br[g * 5 + 4], varV = br[g * 5 + 2];
      if (p.genre === "verre") {
        // Les vitres (fissures feuilletées, grains trempés, éclatement) sont pilotées par src/vitres.ts.
        c[k] = c0[k]; c[k + 1] = c0[k + 1]; c[k + 2] = c0[k + 2];
        if (pas === 4) c[k + 3] = c0[k + 3];
        continue;
      } else if (p.genre === "tole" && vitres.some((t) => Math.abs(t[0] - r) + Math.abs(t[1] - v) + Math.abs(t[2] - b) < 0.02)) {
        // Ancien fallback de vitres peintes dans la tôle.
        const parti = u > 0.32 + 0.1 * varV;
        const t = parti ? TROU : ETOILE, m = parti ? 1 : u > 0.04 ? Math.min(0.85, (u - 0.04) * 3.0) * (0.55 + 0.45 * grain) : 0;
        r += (t[0] - r) * m; v += (t[1] - v) * m; b += (t[2] - b) * m;
        if (pas === 4) a = parti ? 0 : a + (0.86 - a) * m;
      } else if (p.genre === "feu") {
        // Optique : elle s'éteint en s'enfonçant.
        const e = 1 - Math.min(1, u * 1.8) * 0.9; r *= e; v *= e; b *= e;
      } else {
        const nu = Math.max(0, Math.min(1, (u * (0.55 + 0.12 * crete[g]) - 0.12 - grain * 0.55 - rayure * 0.38) * 5.5));
        const terne = Math.min(0.48, u * 0.36), gris = (r + v + b) / 3 * 0.85;
        r += (gris - r) * terne; v += (gris - v) * terne; b += (gris - b) * terne;
        r += (METAL[0] - r) * nu * 0.75; v += (METAL[1] - v) * nu * 0.75; b += (METAL[2] - b) * nu * 0.75;
        const noir = Math.max(0, Math.min(0.38, suie[g] * (0.4 + 0.45 * grain) - 0.2));
        r += (SUIE[0] - r) * noir; v += (SUIE[1] - v) * noir; b += (SUIE[2] - b) * noir;
        if (uv) mat[i] = nu > 0.42 ? 2 : u > 0.18 + 0.22 * grain ? 1 : 0;
      }
    }
    c[k] = r; c[k + 1] = v; c[k + 2] = b;
    if (pas === 4) c[k + 3] = a;
  }
  if (uv && p.uv0) {
    // Matière par triangle : la peinture vernie devient mate/râpée là où elle est touchée, métal nu là où elle est partie.
    const t = uv, u0 = p.uv0, VERNIE = 0.5 / 8;
    for (let f = 0; f < n / 3; f++) {
      const i = f * 3, etat = Math.max(mat[i], mat[i + 1], mat[i + 2]), peint = Math.abs(u0[i * 2] - VERNIE) < 0.01;
      const u = peint && etat === 2 ? 7.5 / 8 : peint && etat === 1 ? 2.5 / 8 : -1;
      for (let k = 0; k < 3; k++) t[(i + k) * 2] = u < 0 ? u0[(i + k) * 2] : u;
    }
  }
  return { c, uv };
}
