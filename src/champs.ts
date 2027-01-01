// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Champs cultivés : parcelles groupées autour des fermes, des hameaux et des maisons seules, au bord d'une route, d'un chemin ou d'une autre parcelle.
 * Données pures ; le décor est dans `modeleChamps.ts`. Les tirages sont à part : rien de ce qui est déjà posé ne bouge.
 * Repère d'une parcelle : origine au centre, les rangs suivent x.
 */
import type { Obstacle } from "./chocs.ts";
import type { Biome, Carte } from "./carte/types.ts";
import type { Reseau } from "./chemins.ts";
import { alea } from "./hasard.ts";
import { localDe, mondeDe, type Repere } from "./fondLieux.ts";

export type Culture = "ble" | "colza" | "tournesol" | "mais" | "lavande" | "vigne" | "olivier" | "verger" | "labour" | "chaume";
/** Écart entre les rangs et entre les plants d'un rang (m). `arbre` : tronc solide. */
export const CULTURES: Record<Culture, { rang: number; plant: number; arbre?: boolean }> = {
  ble: { rang: 1.1, plant: 1.5 }, colza: { rang: 1.1, plant: 1.4 }, tournesol: { rang: 1.3, plant: 0.9 }, mais: { rang: 1.2, plant: 1.1 }, lavande: { rang: 1.7, plant: 1 },
  vigne: { rang: 2.6, plant: 1.7 }, olivier: { rang: 7.5, plant: 7.5, arbre: true }, verger: { rang: 5.5, plant: 5, arbre: true }, labour: { rang: 1, plant: 0 }, chaume: { rang: 1, plant: 0 },
};
const SOLS: Partial<Record<Biome, readonly Culture[]>> = {
  plaine: ["ble", "vigne", "colza", "olivier", "tournesol", "lavande", "mais", "labour", "vigne", "chaume", "verger", "ble", "lavande", "olivier"], cote: ["vigne", "olivier", "lavande", "verger", "ble", "vigne", "tournesol"],
  foret: ["verger", "mais", "chaume", "labour", "ble"], canyon: ["vigne", "olivier", "lavande"],
};
export interface Parcelle { l: Repere; /** Coins en repère, dans l'ordre : quadrilatère convexe. */ coins: readonly (readonly [number, number])[]; x0: number; x1: number; z0: number; z1: number; culture: Culture; graine: number; x: number; z: number; r: number }
/** Tracteur et son outil. `boucle` : allers et retours le long des rangs, ou null à l'arrêt. */
export interface Engin { p: Parcelle; modele: number; outil: "charrue" | "semoir" | "remorque" | "pulverisateur"; teinte: number; x: number; z: number; cap: number; vit: number; s: number; boucle: { cx: number; cz: number; demi: number; rayon: number } | null }
export interface Champs { /** De quoi ranger ce semis, et s'il vient déjà du rangement. */ poses: ChampsPoses; rejoue: boolean; parcelles: readonly Parcelle[]; engins: readonly Engin[]; en: (x: number, z: number) => Parcelle | null; bottes: ReadonlyMap<Parcelle, readonly { x: number; z: number; cap: number }[]> }

/** Distance au bord de la parcelle, positive dedans (repère de la parcelle). */
export const dedans = (p: Parcelle, u: number, w: number) => { let d = Infinity; for (let i = 0; i < 4; i++) { const [ax, az] = p.coins[i], [bx, bz] = p.coins[(i + 1) & 3], L = Math.hypot(bx - ax, bz - az) || 1; d = Math.min(d, ((bx - ax) * (w - az) - (bz - az) * (u - ax)) / L); } return d; };
const melanger = (g: number, i: number, j: number) => { let h = Math.imul(g ^ Math.imul(i + 911, 0x5bd1e995), 0x9e3779b1) ^ Math.imul(j + 577, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
/** Plants d'une parcelle dans un cercle : même place à chaque appel. `f(x, z, hasard, rang)`. */
export function plants(p: Parcelle, x: number, z: number, R: number, f: (x: number, z: number, h: number, i: number) => void) {
  const c = CULTURES[p.culture]; if (!c.plant) return; const o = localDe(p.l, x, z), s = Math.sin(p.l.cap), k = Math.cos(p.l.cap);
  for (let i = Math.max(Math.ceil(p.z0 / c.rang), Math.ceil((o.z - R) / c.rang)); i * c.rang < Math.min(p.z1, o.z + R); i++) { const w = i * c.rang, D = Math.sqrt(Math.max(0, R * R - (w - o.z) ** 2)); for (let j = Math.max(Math.ceil(p.x0 / c.plant), Math.ceil((o.x - D) / c.plant)); j * c.plant < Math.min(p.x1, o.x + D); j++) {
    const h = melanger(p.graine, i, j), u = j * c.plant + (h - 0.5) * c.plant * 0.3; if (dedans(p, u, w) < 1.2 || (c.arbre && h > 0.94)) continue; f(p.l.x + k * u - s * w, p.l.z + s * u + k * w, h, i);
  } }
}

/** Parcelle rangée d'avance : centre x et z, sens, longueur, largeur, culture (rang dans `CULTURES`), coins rognés, graine. */
export type Semis = readonly [x: number, z: number, cap: number, dx: number, dz: number, culture: number, c0: number, c1: number, c2: number, c3: number, graine: number];
/** Semis d'une île et empreinte de ses habitations : si elles bougent, on resème pour de bon. */
export interface ChampsPoses { empreinte: string; semis: readonly Semis[] }
const NOMS = Object.keys(CULTURES) as Culture[], arrondi = (v: number, n: number) => Math.round(v * n) / n;
function parcelle([x, z, cap, dx, dz, c, c0, c1, c2, c3, graine]: Semis): Parcelle {
  const a = dx / 2, b = dz / 2; return { l: { x, z, cap }, coins: [[-a + c0 * dx, -b], [a, -b + c1 * dz], [a - c2 * dx, b], [-a, b - c3 * dz]], x0: -a, x1: a, z0: -b, z1: b, culture: NOMS[c], graine, x, z, r: Math.hypot(a, b) };
}
const semisDe = (p: Parcelle): Semis => { const dx = p.x1 - p.x0, dz = p.z1 - p.z0, c = p.coins; return [p.x, p.z, p.l.cap, dx, dz, NOMS.indexOf(p.culture), arrondi((c[0][0] - p.x0) / dx, 1000), arrondi((c[1][1] - p.z0) / dz, 1000), arrondi((p.x1 - c[2][0]) / dx, 1000), arrondi((p.z1 - c[3][1]) / dz, 1000), p.graine]; };

export interface Voisins { /** Semis rangé d'avance, s'il y en a un. */ poses: ChampsPoses | null; h: () => number; reseau: Reseau; facette: (x: number, z: number) => number; foret: (x: number, z: number) => boolean; graine: number; sites: readonly { x: number; z: number; cap: number; n: number }[] }
export function semerChamps(carte: Carte, V: Voisins): Champs {
  const { reseau: R } = V; let { h } = V; const parcelles: Parcelle[] = [], engins: Engin[] = [], bottes = new Map<Parcelle, { x: number; z: number; cap: number }[]>();
  const empreinte = `${V.sites.length}:${Math.round(V.sites.reduce((n, s, i) => n + (s.x * 3 + s.z * 7) * ((i % 13) + 1), 0))}`, rejoue = V.poses?.empreinte === empreinte;
  const essayer = (l0: Repere, dx0: number, dz0: number, culture: Culture, coupe: readonly number[]): Parcelle | null => {
    const p = parcelle([arrondi(l0.x, 100), arrondi(l0.z, 100), arrondi(l0.cap, 1e4), arrondi(dx0, 100), arrondi(dz0, 100), NOMS.indexOf(culture), ...(coupe.map((c) => arrondi(c, 1000)) as [number, number, number, number]), Math.floor(h() * 1e9)]), { l, coins } = p, dx = p.x1 - p.x0, dz = p.z1 - p.z0, a = dx / 2, b = dz / 2;
    // D'abord neuf points : la plupart des places prises s'écartent là
    const pris = (x: number, z: number) => { if (R.presRoute(x, z) || !R.degage(x, z, 1.6)) return true; const c = R.pres(x, z); return c !== null && c.hors < 1; };
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = mondeDe(l, i * a * 0.82, j * b * 0.85); if (V.facette(q.x, q.z) < 4.4 || pris(q.x, q.z)) return null; }
    const n = Math.ceil(dx / 7), m = Math.ceil(dz / 7); let bas = 1e9, haut = -1e9, acces = false; const rang: number[] = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const u = -a + (dx * i) / n, w = -b + (dz * j) / m, q = mondeDe(l, u, w), y = V.facette(q.x, q.z);
      if ((i && Math.abs(y - rang[j]) > (0.17 * dx) / n) || (j && Math.abs(y - rang[j - 1]) > (0.17 * dz) / m)) return null; rang[j] = y;
      if (dedans(p, u, w) < -0.5) continue; if (y < 4.4 || pris(q.x, q.z) || V.foret(q.x, q.z)) return null; bas = Math.min(bas, y); haut = Math.max(haut, y);
    }
    if (haut - bas > 10) return null;
    // Une lisière, un bord de route ou un chemin passent entre les mailles : contrôle serré
    for (let u = -a; u <= a; u += 3) for (let w = -b; w <= b; w += 3) if (dedans(p, u, w) >= -0.5) { const q = mondeDe(l, u, w); if (V.foret(q.x, q.z) || pris(q.x, q.z)) return null; }
    // Desservie : route, chemin ou autre parcelle à moins de quelques mètres d'un bord
    for (let k = 0; k < 4 && !acces; k++) for (let t = 0.1; t < 1 && !acces; t += 0.2) { const [ax, az] = coins[k], [bx, bz] = coins[(k + 1) & 3], q = mondeDe(l, (ax + (bx - ax) * t) * 1.08, (az + (bz - az) * t) * 1.1); acces = carte.bordRoute!(q.x, q.z) < 14 || (R.pres(q.x, q.z)?.hors ?? 99) < 6 || parcelles.some((o) => { if (Math.hypot(o.x - q.x, o.z - q.z) > o.r + 8) return false; const v = localDe(o.l, q.x, q.z); return dedans(o, v.x, v.z) > -7; }); }
    return acces ? p : null;
  };
  if (rejoue) for (const s of V.poses!.semis) parcelles.push(parcelle(s)); else for (const s of V.sites) {
    const cap = s.cap + (h() - 0.5) * 0.3, D1 = 74 + h() * 46, D2 = 48 + h() * 34, l0 = { x: s.x, z: s.z, cap }, ordre: [number, number, number][] = []; for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) if (i || j) ordre.push([i, j, Math.hypot(i * D1, j * D2) * (0.8 + 0.5 * h())]);
    let n = 0, avant: Culture | null = null;
    for (const [i, j] of ordre.sort((p, q) => p[2] - q[2]).slice(0, 18)) {
      if (n >= s.n) break; const u = (i + (h() - 0.5) * 0.16) * D1, w = (j + (h() - 0.5) * 0.16) * D2, c = mondeDe(l0, u, w), S = SOLS[carte.lireBiome!(c.x, c.z)], t = h(), tour = h() < 0.35 ? Math.PI / 2 : 0, coupe = [h() * 0.16, h() * 0.12, h() * 0.16, h() * 0.12]; if (!S) continue;
      let culture = S[Math.floor(t * S.length)]; if (culture === avant) culture = S[(Math.floor(t * S.length) + 1) % S.length]; const dx = D1 - 6, dz = D2 - 5;
      // Trop grande pour le terrain : on essaie la moitié
      for (const k of [1, 0.55]) { const l = { x: c.x, z: c.z, cap: cap + tour }, p = tour ? essayer(l, dz * k, dx * k, culture, coupe) : essayer(l, dx * k, dz * k, culture, coupe); if (!p) continue; parcelles.push(p); R.occuper({ l: p.l, rect: [p.x0, p.x1, p.z0, p.z1] }); avant = culture; n++; break; }
    }
  }
  h = alea(V.graine); // la suite ne dépend pas de la façon dont le semis a été obtenu
  // Bottes rondes sur les chaumes
  for (const p of parcelles) if (p.culture === "chaume") { const l: { x: number; z: number; cap: number }[] = []; for (let i = 0; i < 26 && l.length < 9; i++) { const u = p.x0 + h() * (p.x1 - p.x0), w = p.z0 + h() * (p.z1 - p.z0), a = h(); if (dedans(p, u, w) < 5) continue; const q = mondeDe(p.l, u, w); if (l.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > 11)) l.push({ ...q, cap: p.l.cap + (a - 0.5) * 0.8 }); } bottes.set(p, l); }
  // Un tracteur pour cinq parcelles environ, là où l'on peut passer entre les rangs
  for (const p of parcelles) {
    const t = h(), k = h(), m = h(), g = h(), long = p.x1 - p.x0, large = p.z1 - p.z0; if (t > 0.34 || CULTURES[p.culture].arbre || p.culture === "vigne" || p.culture === "mais" || p.culture === "tournesol") continue;
    const outil = p.culture === "labour" ? (k < 0.6 ? "charrue" : "semoir") : p.culture === "chaume" ? "remorque" : "pulverisateur", rayon = 6, demi = long * 0.36 - rayon, roule = m < 0.9 && demi > 10 && large > 34 && p.culture === "labour", w = (g - 0.5) * large * 0.3;
    const e: Engin = { p, modele: Math.floor(k * 997) % 3, outil, teinte: Math.floor(g * 997) % 4, x: 0, z: 0, cap: 0, vit: 0, s: g * 100, boucle: roule ? { cx: 0, cz: 0, demi, rayon } : null };
    if (roule) placerEngin(e); else { const q = mondeDe(p.l, (g - 0.5) * long * 0.5, w); if ((bottes.get(p) ?? []).some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 7)) continue; Object.assign(e, q, { cap: p.l.cap + Math.PI / 2 }); }
    engins.push(e);
  }
  const grille = new Map<number, Parcelle[]>(), cle = (i: number, j: number) => (i + 1024) * 4096 + j + 1024;
  for (const p of parcelles) for (let i = Math.floor((p.x - p.r) / 64); i <= Math.floor((p.x + p.r) / 64); i++) for (let j = Math.floor((p.z - p.r) / 64); j <= Math.floor((p.z + p.r) / 64); j++) { const k = cle(i, j), l = grille.get(k); if (l) l.push(p); else grille.set(k, [p]); }
  return { poses: { empreinte, semis: parcelles.map(semisDe) }, rejoue, parcelles, engins, bottes, en: (x, z) => { for (const p of grille.get(cle(Math.floor(x / 64), Math.floor(z / 64))) ?? []) { const q = localDe(p.l, x, z); if (dedans(p, q.x, q.z) > 0) return p; } return null; } };
}

/** Longueur d'attelage : demi-longueur et demi-largeur de l'obstacle, décalé vers l'arrière de `recul`. */
export const GABARIT_ENGIN = { dL: 4, dl: 1.15, recul: 1.9 };
/** Place un tracteur au travail sur sa boucle : deux rangs et deux demi-tours. */
export function placerEngin(e: Engin) {
  const b = e.boucle; if (!b) return; const D = 2 * b.demi, A = Math.PI * b.rayon, s = ((e.s % (2 * D + 2 * A)) + 2 * D + 2 * A) % (2 * D + 2 * A); let u: number, w: number, a: number; // a : direction dans le repère
  if (s < D) { u = -b.demi + s; w = -b.rayon; a = 0; } else if (s < D + A) { const t = (s - D) / b.rayon; u = b.demi + b.rayon * Math.sin(t); w = -b.rayon * Math.cos(t); a = t; } else if (s < 2 * D + A) { u = b.demi - (s - D - A); w = b.rayon; a = Math.PI; } else { const t = (s - 2 * D - A) / b.rayon; u = -b.demi - b.rayon * Math.sin(t); w = b.rayon * Math.cos(t); a = Math.PI + t; }
  const q = mondeDe(e.p.l, b.cx + u, b.cz + w), d = e.p.l.cap + a; e.x = q.x; e.z = q.z; e.cap = Math.atan2(Math.cos(d), -Math.sin(d));
}
/** Avance les tracteurs proches ; ils s'arrêtent devant un véhicule. */
export function avancerEngins(c: Champs, dt: number, x: number, z: number, menaces: readonly { x: number; z: number }[]) {
  for (const e of c.engins) { if (!e.boucle || Math.abs(e.x - x) > 420 || Math.abs(e.z - z) > 420) continue; const s = Math.sin(e.cap), k = Math.cos(e.cap), gene = menaces.some((m) => { const dx = m.x - e.x, dz = m.z - e.z, lo = dx * s - dz * k; return lo > -7 && lo < 13 && Math.abs(dx * k + dz * s) < 4; }); e.vit += Math.max(-2.5 * dt, Math.min(0.8 * dt, (gene ? 0 : 1.8) - e.vit)); e.s += e.vit * dt; placerEngin(e); }
}

/** Terre des champs : [sec, pluie], adhérence puis résistance. Meuble : elle freine et vole plus que la terre d'un chemin. */
export const TERRE_CHAMP = [[0.5, 0.16], [0.31, 0.12]] as const;
export function avecChamps(carte: Carte, C: Champs, pluie: () => boolean): Carte {
  if (!C.parcelles.length) return carte;
  const vegetal = (o: Obstacle) => o.forme === undefined && (o.nom === "un arbre" || o.nom === "un rocher");
  return {
    ...carte,
    lireSol: (x, z, y) => { const sol = carte.lireSol(x, z, y); if (!C.en(x, z)) return sol; const [mu, roulement] = TERRE_CHAMP[pluie() ? 1 : 0]; return { ...sol, mu, roulement, gras: pluie(), champ: true }; },
    autour: (x, z) => {
      const l = carte.autour(x, z), ici = new Set<Parcelle>(); for (const [a, b] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]]) { const p = C.en(x + a, z + b); if (p) ici.add(p); }
      let r = l; for (const p of ici) { if (r === l) r = l.filter((o) => !vegetal(o) || !C.en((o as { x: number }).x, (o as { z: number }).z)); if (CULTURES[p.culture].arbre) plants(p, x, z, 7, (X, Z) => { r.push({ x: X, z: Z, r: 0.18, nom: "un arbre" }); }); for (const b of C.bottes.get(p) ?? []) if (Math.hypot(b.x - x, b.z - z) < 7) r.push({ x: b.x, z: b.z, r: 0.8, nom: "les ballots de paille" }); }
      for (const e of C.engins) if (Math.abs(e.x - x) < 14 && Math.abs(e.z - z) < 14) { if (r === l) r = [...l]; const G = GABARIT_ENGIN; r.push({ forme: "boite", x: e.x - Math.sin(e.cap) * G.recul, z: e.z + Math.cos(e.cap) * G.recul, cap: e.cap, dl: G.dl, dL: G.dL, nom: "le tracteur" }); }
      return r;
    },
    plante: carte.plante && ((ix, iz) => { const p = carte.plante!(ix, iz); return p && C.en(p.x, p.z) ? null : p; }),
  };
}
