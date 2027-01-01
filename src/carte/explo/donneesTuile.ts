// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Tuiles (format `tuile.ts`) -> `DonneesMonde` d'une tuile. Fonction pure, sans DOM ni horloge ni hasard ; les tuiles voisines
 * ne servent qu'au sol et aux raccords.
 */
import { MarquesNettes } from "./marquesNettes.ts";
import { habillerGarages, type IdEnseigne } from "../../enseignes.ts";
import type { Garage } from "../../garage.ts";
import type { PointRelais } from "../../livraisons.ts";
import { borne, lisse, melange } from "../../physique/maths.ts";
import type { Station } from "../../stations.ts";
import { codes, SURFACES, TAILLE_TUILE, type IndexReel, type TuileReelle } from "./tuile.ts";
import type { BatimentMonde, Biome, DonneesMonde, NoeudMonde, PointRoute, TronconRoute } from "../types.ts";

export interface EauReelle { cle?: string; contour: [number, number][]; y: number; x0: number; x1: number; z0: number; z1: number }
/** Ce qu'un lieu réel ajoute au contrat commun ; sa présence règle aussi le terrain fin et les raccords serrés. */
export interface ComplementExplo {
  sources: string[]; centre: { x: number; z: number; nom: string };
  eaux: EauReelle[];
  /** Altitude de l'eau sous (x, z), ou null à terre. */
  niveauEau(x: number, z: number): number | null;
  zoneEn(x: number, z: number): string;
  couleurSol(x: number, z: number): [number, number, number];
  dansBatiment(x: number, z: number, marge: number): boolean;
}
const tirer = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123; return s - Math.floor(s); };
const DEMI_TP = 1.5, AIRES = [{ prof: 12.5, plat: 22, biseau: 12, dec: 7.5 }, { prof: 11.4, plat: 20, biseau: 12, dec: 8 }, { prof: 5.6, plat: 12, biseau: 7, dec: 3.4 }];
const BRIQUES = [0xb9694f, 0xa9583f, 0xc47c5e, 0x9c5442, 0xc98f6e], CLAIRS = [0xe9dcc2, 0xdccbb0, 0xe4e0d6, 0xd2d7da, 0xead9c0], PIERRES = [0xe6ddc8, 0xd9d2c2, 0xdfe1e2, 0xd8b9a0, 0xc99a80], TUILES = [0xa34a36, 0x8f4434, 0x4d5661, 0x59626d, 0x6a4a40], CULTURES: [number, number, number][] = [[0.20, 0.35, 0.085], [0.25, 0.40, 0.10], [0.27, 0.19, 0.11], [0.29, 0.31, 0.12], [0.16, 0.30, 0.07], [0.23, 0.36, 0.09], [0.21, 0.38, 0.11]];

/** `cible` : la seule tuile construite, les huit autour ne servant qu'au sol et aux raccords. */
export function* etapesDonnees(index: IndexReel, tuiles: ReadonlyMap<string, TuileReelle>, cible?: string): Generator<void, DonneesMonde> {
  const { origine } = index, coin = (cle: string) => { const [e, n] = cle.split("_").map(Number); return { x: e * TAILLE_TUILE - origine.e, z: origine.n - (n + 1) * TAILLE_TUILE }; };
  // ----- Relief et occupation du sol, par tuile -----
  const PAS = 20, NB = TAILLE_TUILE / PAS + 1, CASES = 100, C = TAILLE_TUILE / CASES;
  const xs = index.tuiles.map((k) => coin(k)), xMin = Math.min(...xs.map((c) => c.x)), zMin = Math.min(...xs.map((c) => c.z)), cote = index.cote;
  const cartesH: (Float32Array | undefined)[] = [], cartesS: (Uint8Array | undefined)[] = []; let repli = 0, nbH = 0;
  for (const [cle, t] of tuiles) {
    const o = coin(cle), k = Math.round((o.z - zMin) / TAILLE_TUILE) * cote + Math.round((o.x - xMin) / TAILLE_TUILE), h = new Float32Array(NB * NB), s = new Uint8Array(CASES * CASES);
    let v = 0; t.h.forEach((d, i) => { v += d; h[i] = v / 20; repli += v / 20; nbH++; }); let i = 0; for (const m of t.sol.matchAll(/(\d*)([a-z])/g)) { const n = Number(m[1] || 1); s.fill(m[2].charCodeAt(0) - 97, i, i + n); i += n; }
    cartesH[k] = h; cartesS[k] = s; yield;
  }
  repli /= nbH || 1;
  // En zone glissante, les tirages (teintes, arbres, parcelles) suivent les coordonnées réelles : le même lieu se ressemble d'où qu'on arrive.
  const gx = cible ? origine.e % 100_000 : 0, gz = cible ? -(origine.n % 100_000) : 0, hash = (x: number, z: number) => tirer(x, z), H = (x: number, z: number) => tirer(x + gx, z + gz), oC = cible ? coin(cible) : null;
  const pres = (p: { x: number; z: number }, m: number) => !oC || (p.x > oC.x - m && p.x < oC.x + TAILLE_TUILE + m && p.z > oC.z - m && p.z < oC.z + TAILLE_TUILE + m);
  const D = cote * TAILLE_TUILE;
  const reliefBrut = (x: number, z: number) => {
    const u = borne(x - xMin, 0, D - 0.01), w = borne(z - zMin, 0, D - 0.01), i = Math.floor(u / TAILLE_TUILE), j = Math.floor(w / TAILLE_TUILE), h = cartesH[j * cote + i]; if (!h) return repli;
    const fx = (u - i * TAILLE_TUILE) / PAS, fz = (w - j * TAILLE_TUILE) / PAS, a = Math.min(NB - 2, Math.floor(fx)), b = Math.min(NB - 2, Math.floor(fz)), k = b * NB + a;
    return melange(melange(h[k], h[k + 1], fx - a), melange(h[k + NB], h[k + NB + 1], fx - a), fz - b);
  };
  const codeSol = (x: number, z: number): number => { const u = x - xMin, w = z - zMin; if (u < 0 || w < 0 || u >= D || w >= D) return codes.champ; const i = Math.floor(u / TAILLE_TUILE), j = Math.floor(w / TAILLE_TUILE), s = cartesS[j * cote + i]; return s ? s[Math.floor((w - j * TAILLE_TUILE) / C) * CASES + Math.floor((u - i * TAILLE_TUILE) / C)] : codes.champ; };

  // ----- Eaux -----
  const eaux: EauReelle[] = [], grilleEau = new Map<number, EauReelle[]>(), cleEau = (x: number, z: number) => (Math.floor(x / 50) + 2000) * 5000 + Math.floor(z / 50) + 2000;
  for (const [cle, t] of tuiles) { const o = coin(cle); for (const [y, ...r] of t.eaux) { const contour: [number, number][] = []; for (let i = 0; i < r.length; i += 2) contour.push([o.x + r[i] / 10, o.z + r[i + 1] / 10]); const X = contour.map((p) => p[0]), Z = contour.map((p) => p[1]), e: EauReelle = { cle, contour, y: y / 100, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; eaux.push(e); for (let x = Math.floor(e.x0 / 50) * 50; x <= e.x1; x += 50) for (let z = Math.floor(e.z0 / 50) * 50; z <= e.z1; z += 50) { const k = cleEau(x + 1, z + 1), l = grilleEau.get(k); if (l) l.push(e); else grilleEau.set(k, [e]); } } }
  const niveauEau = (x: number, z: number): number | null => {
    for (const e of grilleEau.get(cleEau(x, z)) ?? []) { if (x < e.x0 || x > e.x1 || z < e.z0 || z > e.z1) continue; let d = false; const r = e.contour; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; if (d) return e.y - 0.45; }
    return null;
  };
  const hauteurNaturelle = (x: number, z: number) => { const e = niveauEau(x, z); return e === null ? reliefBrut(x, z) : e - 1.4; };

  // ----- Nœuds et routes -----
  const noeuds: NoeudMonde[] = [], rang = new Map<string, number>(), nbBras = new Map<number, number>();
  for (const [cle, t] of tuiles) { const o = coin(cle); for (const [id, x, z, y, r, anneau, feux, nom, bras, px, pz] of t.noeuds) {
    if (noeuds.length % 100 === 99) yield; if (rang.has(id)) continue; // couture décrite des deux côtés
    const i = noeuds.length, nd: NoeudMonde = { id: i, x: o.x + x / 100, z: o.z + z / 100, y: y / 100, nom: t.noms[nom], rayon: r / 10, ...((px || pz) && { pente: [(px ?? 0) / 1e4, (pz ?? 0) / 1e4] as [number, number] }), ...(oC && { cle: id, voisin: cle !== cible, bras }) }; rang.set(id, i); nbBras.set(i, bras);
    if (anneau) { const m = anneau / 10; nd.giratoire = { rIlot: Math.max(3, m - 3.6), rExt: Math.max(m + 3.8, 10) }; } else if (bras < 3 || !r) { nd.voie = "passage"; nd.rayon = bras === 1 && (oC || Math.max(Math.abs(nd.x), Math.abs(nd.z)) < D / 2 - 5) ? 7 : 0; }
    if (feux) nd.feux = { decalage: oC ? Math.floor(H(nd.x, nd.z) * 42) : (i * 11.3) % 42, groupes: {} }; noeuds.push(nd);
  } }
  /** La limitation qu'un panneau sait montrer, la plus proche de celle relevée. */
  const affichable = (v: number) => [30, 50, 70, 80, 90, 100, 110, 130].reduce((a, b) => (Math.abs(b - v) <= Math.abs(a - v) ? b : a));
  type Morceau = { cle: string; r: TuileReelle["routes"][number]; t: TuileReelle; x: number; z: number };
  const morceaux = new Map<string, Morceau[]>(); for (const [cle, t] of tuiles) { const o = coin(cle); for (const r of t.routes) { const l = morceaux.get(r[0]), m = { cle, r, t, ...o }; if (l) l.push(m); else morceaux.set(r[0], [m]); } }
  yield;
  // Une bretelle longe l'autoroute sur une centaine de mètres : pas de dévers tant que leurs deux chaussées se touchent.
  const plat = (k: number | undefined) => { const nd = noeuds[k ?? -1]; return !nd ? 0 : nd.voie && !nd.rayon && (nbBras.get(k!) ?? 0) > 2 ? 110 : nd.rayon ?? 0; };
  const routes: TronconRoute[] = []; let tour = 0;
  for (const [id, l] of morceaux) {
    if (++tour % 6 === 0) yield;
    l.sort((a, b) => a.r[3] - b.r[3]);
    // Suites de morceaux présents : la route entière si toutes ses tuiles sont là.
    for (let d = 0; d < l.length; ) {
      let f = d; while (f + 1 < l.length && l[f + 1].r[3] === l[f].r[3] + 1) f++;
      const pts: PointRoute[] = []; for (let k = d; k <= f; k++) { let x = 0, y = 0, z = 0, vx = 0, vz = 0, vy = 0; const p = l[k].r[14]; for (let i = 0; i < p.length; i += 3) { if (i) { x += vx += p[i]; z += vz += p[i + 1]; y += vy += p[i + 2]; } else { x = p[0]; z = p[1]; y = p[2]; } if (k > d && i === 0) continue; pts.push({ x: l[k].x + x / 100, z: l[k].z + z / 100, y: y / 100, tx: 0, tz: -1, courbure: 0, devers: 0, s: 0 }); } }
      const [, a, b, , nb, larg, voies, drap, vmax, surf, niveau, importance, nom, lieu] = l[d].r, debut = l[d].r[3] === 0, fin = l[f].r[3] === nb - 1, ville = id.startsWith("ville"), tp = (drap & 2) !== 0;
      const route: TronconRoute = { id: debut && fin ? id : `${id}#${l[d].r[3]}`, nom: l[d].t.noms[nom], zone: l[d].t.noms[lieu], points: pts, largeur: larg / 10 + (tp ? 2.7 : 0), voies, sensUnique: (drap & 1) !== 0, vitesseMax: vmax, affichee: affichable(vmax), surface: SURFACES[surf], niveau, importance, noeudDepart: debut ? rang.get(a) : undefined, noeudArrivee: fin ? rang.get(b) : undefined };
      if (tp) route.terrePlein = { demi: DEMI_TP, coupures: [] };
      if (oC && l[d].cle !== cible) { if (!pts.some((q) => pres(q, 60))) { d = f + 1; continue; } route.voisine = true; }
      if (pts.length >= 3) { deriver(route, ville, plat(route.noeudDepart), plat(route.noeudArrivee)); routes.push(route); }
      d = f + 1;
    }
  }
  if (oC) { // carrefours utiles seulement, renumérotés
    const garde = noeuds.map(() => -1); let nb = 0; for (const r of routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined && garde[n] < 0) garde[n] = nb++;
    const l: NoeudMonde[] = []; noeuds.forEach((n, i) => { if (garde[i] >= 0) { n.id = garde[i]; l[n.id] = n; } }); noeuds.length = 0; noeuds.push(...l);
    for (const r of routes) { if (r.noeudDepart !== undefined) r.noeudDepart = garde[r.noeudDepart]; if (r.noeudArrivee !== undefined) r.noeudArrivee = garde[r.noeudArrivee]; }
  }
  yield; const incidentes: TronconRoute[][] = noeuds.map(() => []); for (const r of routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) incidentes[n].push(r);
  // Pleine voie : la grande route traverse le nœud sans plateau ; ce qui s'en détache ou la rejoint est une bretelle.
  for (const nd of noeuds) if (nd.voie && incidentes[nd.id].length > 2 && incidentes[nd.id].some((r) => r.terrePlein || (r.importance === 1 && r.sensUnique && r.voies >= 2))) for (const r of incidentes[nd.id]) if (r.sensUnique && !(r.importance === 1 && r.voies >= 2 && r.largeur >= 6)) { const part = r.noeudDepart === nd.id; if (part || nd.voie !== "divergence") nd.voie = part ? "divergence" : "insertion"; if (part || !r.bretelle) r.bretelle = part ? "sortie" : "entree"; }
  for (const r of routes) if (r.niveau > 0) { const c = (n: number | undefined) => (n !== undefined && incidentes[n].length > 2 ? noeuds[n].rayon ?? 0 : 0), a = c(r.noeudDepart), b = c(r.noeudArrivee); if (a || b) r.parapet = { s0: a, s1: r.points[r.points.length - 1].s - b }; }
  yield; if (routes.some((r) => r.niveau > 0)) { const m = new MarquesNettes(routes); for (const r of routes) if (r.niveau > 0) m.ouvrirParapets(r); }
  // Feux : les deux bras les plus alignés passent ensemble, les autres après.
  for (const nd of noeuds) if (nd.feux) {
    const bras = incidentes[nd.id].map((r) => { const l = r.points, i = Math.min(l.length - 1, Math.max(1, Math.round((25 / l[l.length - 1].s) * (l.length - 1)))), p = r.noeudDepart === nd.id ? l[i] : l[l.length - 1 - i]; return { id: r.id, cap: Math.atan2(p.x - nd.x, nd.z - p.z) }; });
    let axe = 0, pire = 2; for (const a of bras) for (const b of bras) { const c = Math.cos(a.cap - b.cap); if (c < pire) { pire = c; axe = a.cap; } }
    nd.feux.groupes = Object.fromEntries(bras.map((b) => [b.id, Math.abs(Math.cos(b.cap - axe)) > 0.7 ? 0 : 1]));
  }

  yield;
  // ----- Bâtiments -----
  const batiments: BatimentMonde[] = [], grilleBat = new Map<number, BatimentMonde[]>(), cleBat = (x: number, z: number) => (Math.floor(x / 40) + 2000) * 5000 + Math.floor(z / 40) + 2000;
  const choisir = <T,>(l: readonly T[], h: number) => l[Math.floor(h * l.length)];
  for (const [cle, t] of tuiles) { if (cible && cle !== cible) continue; const o = coin(cle), b = t.bat; for (let i = 0; i < b.length; i += 7) {
    if (i % 700 === 0) yield;
    const x = o.x + b[i] / 10, z = o.z + b[i + 1] / 10, h = H(x, z), h2 = oC ? H(x + 37, z - 19) : hash(z, x), s = b[i + 6], dense = codeSol(x, z) === codes.dense;
    const q: BatimentMonde = { x, z, cap: (b[i + 2] * Math.PI) / 180, largeur: b[i + 3] / 10, profondeur: b[i + 4] / 10, hauteur: b[i + 5] / 10, ilot: 0, style: s === 1 ? "immeuble" : s === 2 ? "hangar" : s === 3 || s === 4 ? "clocher" : "maison", mur: s === 2 ? choisir([0xcfd6d8, 0xb9c2c6, 0xdadcd8, 0xa9b3b8], h) : s >= 3 ? 0xe2d9c4 : s === 1 ? choisir(PIERRES, h) : h2 < (dense ? 0.5 : 0.72) ? choisir(BRIQUES, h) : choisir(CLAIRS, h), toit: s === 2 ? 0x7b858d : s >= 3 ? 0x4b5560 : choisir(TUILES, h2) };
    batiments.push(q); const r = Math.hypot(q.largeur, q.profondeur) / 2; for (let a = Math.floor((x - r) / 40); a <= Math.floor((x + r) / 40); a++) for (let c = Math.floor((z - r) / 40); c <= Math.floor((z + r) / 40); c++) { const k = (a + 2000) * 5000 + c + 2000, l = grilleBat.get(k); if (l) l.push(q); else grilleBat.set(k, [q]); }
  } }
  const dansBatiment = (x: number, z: number, marge: number) => { for (const b of grilleBat.get(cleBat(x, z)) ?? []) { const c = Math.cos(b.cap), s = Math.sin(b.cap), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c + dz * s) < b.largeur / 2 + marge && Math.abs(-dx * s + dz * c) < b.profondeur / 2 + marge) return true; } return false; };

  // ----- Stations, garages, relais : aire revêtue d'un seul côté de la chaussée -----
  const stations: Station[] = [], garages: Garage[] = [], relais: PointRelais[] = [], parId = new Map(routes.map((r) => [r.id, r])), aires: { x: number; z: number; r: number }[] = [];
  for (const [cle, t] of tuiles) if (!cible || cle === cible) t.services.forEach(([genre, idR, i, cote2, nom, extra], n) => {
    const r = parId.get(idR), p = r?.points[i]; if (!r || !p) return; const a = AIRES[genre], nb = r.points.length, cleS = cote2 > 0 ? "surLargeurD" : "surLargeurG", tab = new Float32Array(nb), stab = new Uint8Array(nb);
    for (let k = 0; k < nb; k++) { const e = a.prof * (1 - lisse(a.plat / 2, a.plat / 2 + a.biseau, Math.abs(r.points[k].s - p.s))); if (e > 0) { tab[k] = e; stab[k] = genre === 2 ? 1 : 0; } }
    r[cleS] = tab; r.surLargeurStabilisee = stab;
    const dec = r.largeur / 2 + a.dec, x = p.x - p.tz * dec * cote2, z = p.z + p.tx * dec * cote2, avant = Math.atan2(p.tx, -p.tz), cap = cote2 > 0 ? avant : avant + Math.PI, id = `${["st", "gar", "rel"][genre]}-${cle}-${n}`; aires.push({ x, z, r: genre === 2 ? 11 : 20 });
    if (genre === 0) stations.push({ id, nom, x, z, cap: avant, marque: "Relais", prixEssence: Number(extra) || 1.86, prise: true });
    else if (genre === 1) garages.push({ id, nom, x, z, cap, propre: extra as IdEnseigne, lieu: nom.replace(/^Garage BD /, ""), specialite: extra === "moto" ? "Motos toutes marques" : "Toutes marques" });
    else relais.push({ id, nom, zone: r.zone, x, z, cap, difficulte: Number(extra) || 1 });
  });
  habillerGarages(garages, false);

  // ----- Arbres : semés selon l'occupation du sol, hors chaussées, trottoirs, bâtiments et aires -----
  const M = 4, xA = oC?.x ?? xMin, zA = oC?.z ?? zMin, DA = oC ? TAILLE_TUILE : D, nm = Math.ceil(DA / M), masque = new Uint8Array(nm * nm);
  tour = 0; for (const r of routes) { if (++tour % 20 === 0) yield; const R = r.largeur / 2 + (r.id.startsWith("ville") ? 3.4 : 3.2), k = Math.ceil(R / M); for (const p of r.points) { const i = Math.floor((p.x - xA) / M), j = Math.floor((p.z - zA) / M); for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if (i + a >= 0 && j + b >= 0 && i + a < nm && j + b < nm && Math.hypot(xA + (i + a + 0.5) * M - p.x, zA + (j + b + 0.5) * M - p.z) < R + 2) masque[(j + b) * nm + i + a] = 1; } }
  const arbres: { x: number; z: number; e: number }[] = [], CHANCE = [0.0008, 0.035, 0.012, 0.3, 0.3, 0];
  for (let j = 0; j < DA / C; j++) { if (j % 2 === 0) yield; for (let i = 0; i < DA / C; i++) {
    const cx = xA + i * C, cz = zA + j * C, code = codeSol(cx + 5, cz + 5), h = hash((cx + gx) * 0.37, (cz + gz) * 0.71); if (h > CHANCE[code]) continue;
    const x = cx + hash(cz + gz, cx + gx) * C, z = cz + H(cx + 9, cz) * C; if (masque[Math.min(nm - 1, Math.floor((z - zA) / M)) * nm + Math.min(nm - 1, Math.floor((x - xA) / M))] || dansBatiment(x, z, 2.2) || niveauEau(x, z) !== null || noeuds.some((n) => Math.abs(n.x - x) < 30 && Math.hypot(n.x - x, n.z - z) < (n.rayon ?? 0) + 2) || aires.some((a) => Math.hypot(a.x - x, a.z - z) < a.r)) continue;
    arbres.push({ x, z, e: (code === codes.bois ? 1.25 : code === codes.haie ? 0.85 : 0.8) + H(x, z) * 0.6 });
  } }

  // ----- Ambiance -----
  const lieux = oC ? [...tuiles].flatMap(([k, t]) => { const o = coin(k); return (t.lieux ?? []).map(([nom, x, z, rang]) => ({ nom, x: o.x + x, z: o.z + z, rang })); }) : index.lieux, zoneEn = (x: number, z: number) => { let n = index.nom, v = Infinity; for (const l of lieux) { const d = Math.hypot(l.x - x, l.z - z) * (l.nom === index.nom ? 0.6 : 1); if (l.rang === 1 && d < v) { v = d; n = l.nom; } } return n; };
  const PARCELLE = 190, couleurChamp = (x: number, z: number) => { // parcelles : pavage de Voronoï étiré
    x += gx; z += gz; const u = (x * 0.94 + z * 0.34) / PARCELLE, w = (z * 0.94 - x * 0.34) / (PARCELLE * 1.7), i = Math.floor(u), j = Math.floor(w); let d = Infinity, k = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = Math.abs(i + a + hash(i + a, j + b) - u) + Math.abs(j + b + hash(j + b, i + a) - w); if (q < d) { d = q; k = hash(i + a + 0.5, j + b + 0.5); } } return CULTURES[Math.floor(k * CULTURES.length)]; };
  const couleurSol = (x: number, z: number): [number, number, number] => { const c = codeSol(x, z), v = (hash(Math.round((x + gx) / 5), Math.round((z + gz) / 5)) - 0.5) * 0.03, b: readonly number[] = c === codes.champ ? couleurChamp(x, z) : c === codes.jardin ? [0.20, 0.36, 0.09] : c === codes.dense ? [0.36, 0.34, 0.30] : c === codes.eau ? [0.12, 0.14, 0.09] : [0.12, 0.22, 0.06]; return [b[0] + v, b[1] + v, b[2] + v]; };
  const lireBiome = (x: number, z: number): Biome => { const c = codeSol(x, z); return c === codes.eau ? "mer" : c === codes.bois || c === codes.haie ? "foret" : "plaine"; };
  const c0 = (oC ? lieux.filter((l) => l.rang === 1).sort((a, b) => Math.hypot(a.x - oC.x - 500, a.z - oC.z - 500) - Math.hypot(b.x - oC.x - 500, b.z - oC.z - 500))[0] : lieux.find((l) => l.nom === index.nom)) ?? { x: 0, z: 0 };
  const explo: ComplementExplo = { sources: index.sources, centre: { x: c0.x, z: c0.z, nom: ("nom" in c0 && c0.nom) || index.nom }, eaux: oC ? eaux.filter((e) => e.cle === cible) : eaux, niveauEau, zoneEn, couleurSol, dansBatiment };
  return {
    id: `exploration-${index.id}`, nom: index.nom, graine: 1, rayon: D / 2, altitudeBase: 0, routes, batiments, arbres, stations, garages, relais, departs: index.departs, noeuds,
    longueurTotale: routes.reduce((s, r) => s + r.points[r.points.length - 1].s, 0), hauteurNaturelle, lireBiome, explo, lieux: [], ...(oC && { tuile: { ...oC, cote: TAILLE_TUILE } }),
  };
}

/** Abscisses, tangentes, courbure et dévers d'un tracé à pas constant. */
function deriver(r: TronconRoute, ville: boolean, rA: number, rB: number) {
  const p = r.points, n = p.length; for (let i = 1; i < n; i++) p[i].s = p[i - 1].s + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); const L = p[n - 1].s;
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p[i].tx = (b.x - a.x) / l; p[i].tz = (b.z - a.z) / l; }
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 3)], b = p[Math.min(n - 1, i + 3)]; p[i].courbure = (a.tx * b.tz - a.tz * b.tx) / Math.max(2, b.s - a.s); }
  if (ville || r.niveau) return;
  const brut = p.map((q) => borne(-q.courbure * 2.2, -0.04, 0.04)), k = Math.max(2, Math.round((40 / L) * n)); p.forEach((q, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) { s += brut[j]; c++; } q.devers = (s / c) * Math.min(lisse(rA, rA + 40, q.s), lisse(rB, rB + 40, L - q.s)); });
}

