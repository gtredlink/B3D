// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Carte réelle : relief et abords en tuiles, tracé de circuit (formats : `tuileReelle.ts`) -> `DonneesMonde`.
 * Conversion pure, sans DOM ni horloge ni hasard.
 */
import { habillerGarages } from "../enseignes.ts";
import type { Garage } from "../garage.ts";
import { borne, lisse, melange } from "../physique/maths.ts";
import { type Borne, devantPlace, LARGEUR_PLACE, puissanceSite, RESEAUX } from "../recharge.ts";
import type { Station } from "../stations.ts";
import { LARGEUR_BASE, lireTrace, lisiere, surAcces, tronconsCircuit, type PointsCircuit } from "./circuit.ts";
import type { Pose } from "./region/pose.ts";
import { AireTouriste } from "./touriste.ts";
import { dansNappe, placeGrille } from "./karting.ts";
import { type AmenagementKarting, codes, TAILLE_TUILE, type IndexReel, type TraceCircuit, type TuileReelle } from "./tuileReelle.ts";
import type { BatimentMonde, Biome, Carte, DonneesMonde, PointDepart } from "./types.ts";

/** Pose d'un circuit dans un autre repère, avec ce qu'il doit éviter et laisser ouvert. */
export interface Greffon { pose: Pose; evite(x: number, z: number, marge: number): boolean; coupe(x: number, z: number): boolean; /** Hauteur de l'herbe du circuit en un point : elle suit le sol réuni et passe sous toute chaussée publique. */ herbe(x: number, z: number, y: number): number }

/** Ce que les cartes réelles ajoutent au contrat commun ; sa présence règle aussi le terrain fin et les raccords serrés. */
export interface ComplementReel {
  sources: string[]; superficie: number; centre: { x: number; z: number; nom: string };
  circuit: PointsCircuit; trace: TraceCircuit;
  /** Parking, barrières et voies d'accès des tours touristes. */
  touriste?: AireTouriste;
  /** Le circuit est posé dans une zone glissante (`region/`), qui fournit le terrain et l'horizon ; `coupe` : accotement à ne pas dessiner, une route passe dessous. */
  greffe?: Greffon & { x: number; z: number };
  /** Hors des tuiles de la carte. */
  dehors(x: number, z: number): boolean;
  zoneEn(x: number, z: number): string;
  couleurSol(x: number, z: number): [number, number, number];
  codeSol(x: number, z: number): number;
  dansBatiment(x: number, z: number, marge: number): boolean;
}
/** Circuit ouvert au mode carrière : on y va avec son véhicule, sans frais, et on en revient. */
export const CIRCUIT_CARRIERE = "reel-eifel";
/** Circuits où l'on va avec son propre véhicule en carrière. */
export const CIRCUITS_CARRIERE: readonly string[] = [CIRCUIT_CARRIERE, "reel-vermandois", "reel-tardenois", "reel-vesle", "reel-rouvraie", "reel-genevriers"];
/** Cartes bonus, proposées en bac à sable ; `CIRCUITS_CARRIERE` le sont aussi en carrière. L'identifiant commence par « reel- » (mémoire des positions). */
export const MONDES_REELS: readonly { id: string; dossier: string; nom: string; graine: number; mention: string }[] = [
  { id: "reel-eifel", dossier: "eifel", nom: "Boucle de l'Eifel", graine: 20832, get mention() { return MENTION_REELLE; } },
  { id: "reel-karting", dossier: "karting", nom: "Karting des Trois Ormes", graine: 1600, mention: "Karting des Trois Ormes : © les contributeurs d'OpenStreetMap (ODbL) ; orthophotographie et relief © IGN (BD ORTHO, RGE ALTI), Licence Ouverte 2.0 [données modifiées]" },
  { id: "reel-vermandois", dossier: "vermandois", nom: "Circuit du Vermandois", graine: 2700, mention: "Circuit du Vermandois : © les contributeurs d'OpenStreetMap (ODbL) ; orthophotographie et relief © IGN (BD ORTHO, RGE ALTI), Licence Ouverte 2.0 [données modifiées]" },
  { id: "reel-tardenois", dossier: "tardenois", nom: "Circuit du Tardenois", graine: 3500, mention: "Circuit du Tardenois : © les contributeurs d'OpenStreetMap (ODbL) ; orthophotographie et relief © IGN (BD ORTHO, RGE ALTI), Licence Ouverte 2.0 [données modifiées]" },
  { id: "reel-vesle", dossier: "vesle", nom: "Triangle de la Vesle", graine: 8300, mention: "Triangle de la Vesle : © les contributeurs d'OpenStreetMap (ODbL) ; photographies aériennes anciennes et relief © IGN (BD ORTHO Historique, RGE ALTI), Licence Ouverte 2.0 [données modifiées]" },
  { id: "reel-rouvraie", dossier: "rouvraie", nom: "Circuit de la Rouvraie", graine: 6540, mention: "Circuit de la Rouvraie : © les contributeurs d'OpenStreetMap (ODbL) ; photographies aériennes anciennes et relief © IGN (BD ORTHO Historique, RGE ALTI), Licence Ouverte 2.0 [données modifiées]" },
  { id: "reel-genevriers", dossier: "genevriers", nom: "Circuit des Genévriers", graine: 3800, mention: "Circuit des Genévriers : © les contributeurs d'OpenStreetMap (ODbL) ; orthophotographie et relief © IGN (BD ORTHO, RGE ALTI), Licence Ouverte 2.0 [données modifiées]" },
];
export const MENTION_REELLE = "Boucle de l'Eifel : © les contributeurs d'OpenStreetMap (ODbL) ; relief © GeoBasis-DE / LVermGeoRP 2026, dl-de/by-2-0, www.lvermgeo.rlp.de [données modifiées]";
export const mondeReel = (id: string) => MONDES_REELS.find((m) => m.id === id);

/** Départ d'office sur un circuit, à l'arrêt : le parking des tours touristes, sinon les stands. Le karting a sa grille. */
export const departCircuit = (carte: Pick<Carte, "circuit" | "touriste">, departs: readonly PointDepart[]): PointDepart | null =>
  !carte.circuit || carte.circuit.karting ? null : departs.find((d) => d.id === (carte.touriste ? "touriste" : "stands")) ?? null;

/** Clôture d'une piste de karting (m) : les trois premières barrières se suivent et font le tour. */
export const contourKarting = (k: AmenagementKarting): [number, number][] => k.barrieres.slice(0, 3).flatMap((l) => Array.from({ length: l.length / 2 }, (_, i): [number, number] => [l[i * 2] / 10, l[i * 2 + 1] / 10]));
export function dansContour(c: readonly [number, number][], x: number, z: number): boolean {
  let d = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > z !== c[j][1] > z && x < ((c[j][0] - c[i][0]) * (z - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) d = !d; return d;
}

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123; return s - Math.floor(s); };
const AIRE = { station: { prof: 12.5, plat: 22, biseau: 12, dec: 7.5 }, garage: { prof: 11.4, plat: 20, biseau: 12, dec: 8 } };
const MURS = [0xe9e3d4, 0xf0ece2, 0xe4d6bb, 0xdfe1de, 0xe8d3b4], TUILES = [0x4d5661, 0x59626d, 0x3f474f, 0x8f4434, 0x6a4a40], HANGARS = [0xcfd6d8, 0xb9c2c6, 0x9aa88f, 0xa9b3b8];
const TEINTES: Record<number, readonly number[]> = { [codes.champ]: [0.38, 0.37, 0.15], [codes.pre]: [0.20, 0.35, 0.085], [codes.dense]: [0.24, 0.33, 0.13], [codes.bois]: [0.10, 0.17, 0.06], [codes.haie]: [0.15, 0.26, 0.08] };

export function convertirCarteReelle(index: IndexReel, tuiles: ReadonlyMap<string, TuileReelle>, trace: TraceCircuit, greffe?: Greffon): DonneesMonde {
  const pose = greffe?.pose, natif = pose ? pose.depuis : (x: number, z: number): [number, number] => [x, z], { origine, cote, loin } = index, D = cote * TAILLE_TUILE, xMin = -D / 2, coin = (cle: string) => { const [e, n] = cle.split("_").map(Number); return { x: e * TAILLE_TUILE - origine.e, z: origine.n - (n + 1) * TAILLE_TUILE }; };
  // ----- Relief et occupation du sol, par tuile -----
  const PAS = 20, NB = TAILLE_TUILE / PAS + 1, CASES = 100, C = TAILLE_TUILE / CASES, cartesH: (Float32Array | undefined)[] = [], cartesS: (Uint8Array | undefined)[] = [];
  for (const [cle, t] of tuiles) {
    const o = coin(cle), k = Math.round((o.z - xMin) / TAILLE_TUILE) * cote + Math.round((o.x - xMin) / TAILLE_TUILE), h = new Float32Array(NB * NB), s = new Uint8Array(CASES * CASES); let v = 0, i = 0;
    t.h.forEach((d, q) => { v += d; h[q] = v / 20; }); for (const m of t.sol.matchAll(/(\d*)([a-z])/g)) { const n = Number(m[1] || 1); s.fill(m[2].charCodeAt(0) - 97, i, i + n); i += n; } cartesH[k] = h; cartesS[k] = s;
  }
  const bilineaire = (h: ArrayLike<number>, n: number, fx: number, fz: number) => { const a = Math.min(n - 2, Math.floor(fx)), b = Math.min(n - 2, Math.floor(fz)), k = b * n + a; return melange(melange(h[k], h[k + 1], fx - a), melange(h[k + n], h[k + n + 1], fx - a), fz - b); };
  /** Au-delà des tuiles : le relief grossier, raccordé en 200 m à celui du bord. */
  const reliefLoin = (u: number, w: number) => {
    const y = bilineaire(loin.h, D / loin.pas + 1, u / loin.pas, w / loin.pas), i = Math.floor(u / TAILLE_TUILE), j = Math.floor(w / TAILLE_TUILE); let s = 0, p = 0, max = 0;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const h = a >= 0 && b >= 0 && a < cote && b < cote ? cartesH[b * cote + a] : undefined; if (!h) continue; const du = u - a * TAILLE_TUILE, dw = w - b * TAILLE_TUILE, cu = borne(du, 0, TAILLE_TUILE), cw = borne(dw, 0, TAILLE_TUILE), d = Math.hypot(du - cu, dw - cw); if (d > 200) continue; const q = 1 / (d + 0.01) ** 2; s += q * bilineaire(h, NB, cu / PAS, cw / PAS); p += q; max = Math.max(max, 1 - lisse(0, 200, d)); }
    return p ? melange(y, s / p, max) : y;
  };
  const hauteurNaturelle = (x0: number, z0: number) => { const [x, z] = natif(x0, z0), u = borne(x - xMin, 0, D - 0.01), w = borne(z - xMin, 0, D - 0.01), i = Math.floor(u / TAILLE_TUILE), j = Math.floor(w / TAILLE_TUILE), h = cartesH[j * cote + i]; return h ? bilineaire(h, NB, (u - i * TAILLE_TUILE) / PAS, (w - j * TAILLE_TUILE) / PAS) : reliefLoin(u, w); };
  const codeSol = (x0: number, z0: number): number => { const [x, z] = natif(x0, z0), u = x - xMin, w = z - xMin; if (u < 0 || w < 0 || u >= D || w >= D) return codes.bois; const i = Math.floor(u / TAILLE_TUILE), j = Math.floor(w / TAILLE_TUILE), s = cartesS[j * cote + i]; return s ? s[Math.floor((w - j * TAILLE_TUILE) / C) * CASES + Math.floor((u - i * TAILLE_TUILE) / C)] : codes.bois; };
  const prevues = new Set(index.tuiles), dehors = (x0: number, z0: number) => { const [x, z] = natif(x0, z0); return !prevues.has(`${Math.floor((x + origine.e) / TAILLE_TUILE)}_${Math.floor((origine.n - z) / TAILLE_TUILE)}`); };

  // ----- Bâtiments -----
  const batiments: BatimentMonde[] = [], grille = new Map<number, BatimentMonde[]>(), cle = (a: number, b: number) => (a + 2000) * 5000 + b + 2000, choisir = <T,>(l: readonly T[], h: number) => l[Math.floor(h * l.length)];
  for (const [k, t] of tuiles) { const o = coin(k), b = t.bat; for (let i = 0; i < b.length; i += 7) {
    const xn = o.x + b[i] / 10, zn = o.z + b[i + 1] / 10, [x, z] = pose ? pose.vers(xn, zn) : [xn, zn], h = hash(xn, zn), s = b[i + 6], q: BatimentMonde = { x, z, cap: (b[i + 2] * Math.PI) / 180 - (pose?.angle ?? 0), largeur: b[i + 3] / 10, profondeur: b[i + 4] / 10, hauteur: b[i + 5] / 10, ilot: 0, style: s === 1 ? "immeuble" : s === 2 ? "hangar" : s === 3 ? "clocher" : "maison", mur: choisir(s === 2 ? HANGARS : MURS, h), toit: s === 2 ? 0x7b858d : choisir(TUILES, hash(zn, xn)) };
    batiments.push(q); const r = Math.hypot(q.largeur, q.profondeur) / 2; for (let a = Math.floor((x - r) / 40); a <= Math.floor((x + r) / 40); a++) for (let c = Math.floor((z - r) / 40); c <= Math.floor((z + r) / 40); c++) { const l = grille.get(cle(a, c)); if (l) l.push(q); else grille.set(cle(a, c), [q]); }
  } }
  const circuit = lireTrace(trace), touriste = index.id === "eifel" ? new AireTouriste(circuit, Boolean(pose)) : undefined;
  const dansBatiment = (x: number, z: number, marge: number) => (touriste !== undefined && touriste.bord(x, z) < marge + 3) || greffe?.evite(x, z, marge) || (grille.get(cle(Math.floor(x / 40), Math.floor(z / 40))) ?? []).some((b) => { const c = Math.cos(b.cap), s = Math.sin(b.cap), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c + dz * s) < b.largeur / 2 + marge && Math.abs(-dx * s + dz * c) < b.profondeur / 2 + marge; });

  // Les bâtiments de l'entrée ou des stands modélisés sont redessinés à part.
  if (touriste) for (let i = batiments.length - 1; i >= 0; i--) if (touriste.bord(batiments[i].x, batiments[i].z) < 0) batiments.splice(i, 1);
  if (trace.abords) {
    const ab = trace.abords;
    const presAnnexe = (x: number, z: number, m: number) => ab.annexes.some(([, la, l]) => { for (let i = 0; i + 3 < l.length; i += 2) { const x0 = l[i] / 10, z0 = l[i + 1] / 10, dx = l[i + 2] / 10 - x0, dz = l[i + 3] / 10 - z0, t = borne(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - x0 - dx * t, z - z0 - dz * t) < la / 2 + m) return true; } return false; }) || ab.nappes.some(([, l]) => dansNappe(l, x, z));
    for (let i = batiments.length - 1; i >= 0; i--) { const b = batiments[i]; if (ab.boites.some(([, bx, bz, , l, p]) => Math.hypot(bx - b.x, bz - b.z) < Math.hypot(l, p) / 2 + Math.hypot(b.largeur, b.profondeur) / 2 + 2) || presAnnexe(b.x, b.z, Math.hypot(b.largeur, b.profondeur) / 2 + 1)) batiments.splice(i, 1); }
  }

  // Bâtiments remarquables : ils prennent la place des boîtes quelconques posées au même endroit.
  for (const [forme, x, z, cap, largeur, profondeur, hauteur] of trace.monuments ?? []) {
    const k = (cap * Math.PI) / 180, co = Math.cos(k), si = Math.sin(k);
    for (let i = batiments.length - 1; i >= 0; i--) { const b = batiments[i], dx = b.x - x, dz = b.z - z; if (!b.forme && Math.abs(dx * co + dz * si) < largeur / 2 + 4 && Math.abs(-dx * si + dz * co) < profondeur / 2 + 4) batiments.splice(i, 1); }
    const q: BatimentMonde = { x, z, cap: k, largeur, profondeur, hauteur, ilot: 0, style: "hangar", mur: 0xcfd6d8, toit: 0x59626d, forme };
    batiments.push(q); const r = Math.hypot(largeur, profondeur) / 2; for (let a = Math.floor((x - r) / 40); a <= Math.floor((x + r) / 40); a++) for (let c = Math.floor((z - r) / 40); c <= Math.floor((z + r) / 40); c++) { const l = grille.get(cle(a, c)); if (l) l.push(q); else grille.set(cle(a, c), [q]); }
  }
  const surVoie = surAcces(trace.acces ?? []);

  // ----- Piste, aire d'essais, départs -----
  const { routes, noeuds } = tronconsCircuit(trace, circuit), n = circuit.points.length, stations: Station[] = [], garages: Garage[] = [], bornes: Borne[] = [];
  trace.aires.forEach(({ genre, i, cote: c, nom }, k) => {
    const r = routes.find((q) => i >= q.piste!.i0 && i < q.piste!.i0 + q.points.length - 1)!, p = circuit.points[i], a = AIRE[genre], tab = (c > 0 ? r.surLargeurD : r.surLargeurG) as Float32Array, s = p.s - r.piste!.s0;
    r.points.forEach((q, j) => { tab[j] = Math.max(tab[j], r.piste!.demi[j] - LARGEUR_BASE / 2 + a.prof * (1 - lisse(a.plat / 2, a.plat / 2 + a.biseau, Math.abs(q.s - s)))); });
    const d = (circuit.demi[i] + a.dec) * c, x = p.x - p.tz * d, z = p.z + p.tx * d, avant = Math.atan2(p.tx, -p.tz);
    if (genre === "station") stations.push({ id: `st-circuit-${k}`, nom, x, z, cap: avant, marque: "Relais", prixEssence: 1.86, prise: true }); else garages.push({ id: `gar-circuit-${k}`, nom, x, z, cap: c > 0 ? avant : avant + Math.PI, propre: "stands", lieu: "", specialite: "Toutes marques" });
  });
  const services = touriste?.services() ?? trace.abords?.services;
  if (services) {
    const [[sx, sz, sc], [gx, gz, gc]] = [services.station, services.garage];
    stations.push({ id: "st-parking", nom: "Station du parking", x: sx, z: sz, cap: sc, marque: "Relais", prixEssence: 1.86, ...(services.bornes ? {} : { prise: true }) });
    if (services.bornes) bornes.push(rangeeBornes("borne-parking", services.bornes));
    garages.push({ id: "gar-parking", nom: "Stands", x: gx, z: gz, cap: gc, propre: "stands", lieu: "", specialite: "Toutes marques" });
  }
  habillerGarages(garages, false);
  const depart = (id: string, nom: string, i: number): PointDepart => { const p = circuit.points[(i + n) % n]; return { id, nom, x: p.x, z: p.z, cap: Math.atan2(p.tx, -p.tz), zone: index.nom }; }, m = (d: number) => Math.round(d / circuit.pas);
  const kart = trace.karting, ab = trace.abords, departs = kart ? [
    // Grille : première place, sur la ligne ; stands : parmi les karts au repos.
    { ...depart("grille", "Grille de départ", trace.ligne), ...placeGrille(circuit, trace.ligne, kart.grille[0]) }, { ...depart("stands", "Stands", 0), x: kart.stands[0], z: kart.stands[1], cap: kart.stands[2] }, depart("lance", "Départ lancé", trace.ligne - m(260)),
  ] : ab ? [
    { ...depart("stands", "Stands", 0), x: ab.stands[0], z: ab.stands[1], cap: ab.stands[2] }, depart("depart", "Départ arrêté", trace.ligne - m(9)), depart("lance", "Départ lancé", trace.ligne - m(Math.min(450, Math.round(n * circuit.pas * 0.14)))),
  ] : [depart("depart", "Départ arrêté", trace.ligne - m(9)), depart("lance", "Départ lancé", trace.ligne - m(900)), ...garages.slice(0, 1).map((g) => ({ ...depart("stands", "Stands", 0), x: g.x, z: g.z, cap: g.cap })), ...(touriste ? [{ id: "touriste", nom: "Tour touriste", ...touriste.depart(), zone: index.nom }] : []), ...trace.portions.filter(([, nom]) => ["La Plongée", "La Vieille Mine", "La Cuvette", "La Grande Ligne Droite"].includes(nom)).map(([i, nom], k) => depart(`portion-${k}`, nom, i - m(60)))];

  // Karting et petits circuits : ni arbre dans l'enceinte clôturée, ni contre une barrière, des pneus, un bac ou un bâtiment.
  const amg = kart ?? ab, cloture = kart ? contourKarting(kart) : [], loinLigne = (l: readonly number[], x: number, z: number, r: number) => { for (let i = 0; i + 3 < l.length; i += 2) { const x0 = l[i] / 10, z0 = l[i + 1] / 10, dx = l[i + 2] / 10 - x0, dz = l[i + 3] / 10 - z0, t = borne(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - x0 - dx * t, z - z0 - dz * t) < r) return false; } return true; };
  /** Petits circuits : de vrais dégagements ouverts, aucun arbre à moins de quinze mètres de la piste. */
  const loinPiste = (x: number, z: number, m = 15) => circuit.points.every((p, i) => (p.x - x) ** 2 + (p.z - z) ** 2 > (circuit.demi[i] + m) ** 2);
  const horsEnceinte = (x: number, z: number) => !amg || ((!kart || !dansContour(cloture, x, z)) && (amg.barrieres ?? []).every((l) => loinLigne(l, x, z, 3.5)) && (kart ? true : amg.pneus.every((l) => loinLigne(l, x, z, 3.5))) && amg.boites.every(([, bx, bz, , l, p]) => Math.hypot(bx - x, bz - z) > Math.hypot(l, p) / 2 + 4) && amg.annexes.every(([, la, l]) => loinLigne(l, x, z, la / 2 + 4)) && (!ab || (loinPiste(x, z) && [...ab.rails, ...ab.clotures, ...ab.haies].every((l) => loinLigne(l, x, z, 3)) && ab.nappes.every(([, l]) => ![[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => dansNappe(l, x + a, z + b))))));
  const pres = new Set<number>(); circuit.points.forEach((p) => { for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) pres.add(cle(Math.floor(p.x / 40) + a, Math.floor(p.z / 40) + b)); });
  const aires = [...stations, ...bornes, ...garages], arbres = lisiere(circuit, (x, z) => codeSol(x, z) === codes.bois, (x, z) => !dansBatiment(x, z, 2.5) && horsEnceinte(x, z) && !surVoie(x, z, 5) && !aires.some((a) => Math.hypot(a.x - x, a.z - z) < 24), hash);
  // Arbres isolés des haies et des prés, là où on les voit de la piste.
  for (const o of [...tuiles.keys()].sort().map(coin)) for (let j = 0; j < CASES; j++) for (let i = 0; i < CASES; i++) {
    const [cx, cz] = pose ? pose.vers(o.x + i * C, o.z + j * C) : [o.x + i * C, o.z + j * C], code = codeSol(cx + 5, cz + 5), h = hash(cx * 0.37, cz * 0.71); if (h > (code === codes.haie ? 0.3 : code === codes.dense || code === codes.pre ? 0.02 : 0) || !pres.has(cle(Math.floor(cx / 40), Math.floor(cz / 40)))) continue;
    const x = cx + hash(cz, cx) * C, z = cz + hash(cx + 9, cz) * C; if (dansBatiment(x, z, 2.5) || !horsEnceinte(x, z) || surVoie(x, z, 5) || (ab && code !== codes.haie && !loinPiste(x, z, 70)) || aires.some((a) => Math.hypot(a.x - x, a.z - z) < 26)) continue;
    arbres.push({ x, z, e: (code === codes.haie ? 0.9 : 1.5) + hash(x, z) * 0.7 });
  }
  const M = 40, cases = new Map<number, number[]>(); circuit.points.forEach((p, i) => { const k = cle(Math.floor(p.x / M), Math.floor(p.z / M)), l = cases.get(k); if (l) l.push(i); else cases.set(k, [i]); });
  const loinDePiste = (x: number, z: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of cases.get(cle(Math.floor(x / M) + a, Math.floor(z / M) + b)) ?? []) if (Math.hypot(circuit.points[i].x - x, circuit.points[i].z - z) < circuit.demi[i] + 8.6) return false; return true; };

  const couleurSol = (x: number, z: number): [number, number, number] => { const v = (hash(Math.round(x / 5), Math.round(z / 5)) - 0.5) * 0.035 + (hash(Math.floor(x / 160), Math.floor(z / 120)) - 0.5) * 0.05, b = TEINTES[codeSol(x, z)]; return [b[0] + v, b[1] + v, b[2] + v * 0.6]; };
  const lireBiome = (x: number, z: number): Biome => (codeSol(x, z) === codes.bois ? "foret" : "plaine"), fiche = MONDES_REELS.find((q) => q.dossier === index.id), c0 = circuit.points[trace.ligne];
  const reel: ComplementReel = { ...(greffe && { greffe: { ...greffe, x: greffe.pose.vers(0, 0)[0], z: greffe.pose.vers(0, 0)[1] } }), touriste, sources: index.sources, superficie: index.tuiles.length, centre: { x: c0.x, z: c0.z, nom: index.nom }, circuit, trace, dehors, zoneEn: () => index.nom, couleurSol, codeSol, dansBatiment };
  return { id: fiche?.id ?? `reel-${index.id}`, nom: index.nom, graine: fiche?.graine ?? 1, rayon: D / 2, altitudeBase: 0, routes, batiments, arbres: arbres.filter((a) => loinDePiste(a.x, a.z) || a.pin !== undefined), stations, bornes, garages, relais: [], departs, noeuds, longueurTotale: n * circuit.pas, hauteurNaturelle, lireBiome, reel, lieux: [] };
}

/** Nombre de places de recharge au parking d'un circuit. */
const PLACES_RECHARGE = 4;
/** Recharge rapide au parking d'un circuit : places côte à côte, la première donnée, les suivantes à sa droite. */
export function rangeeBornes(id: string, [x, z, cap]: readonly [number, number, number]): Borne {
  const places = Array.from({ length: PLACES_RECHARGE }, (_, k) => ({ ...devantPlace({ x, z, cap }, 0, k * LARGEUR_PLACE), cap }));
  return { id, nom: `${RESEAUX.rapide.nom} du parking`, reseau: "rapide", ...puissanceSite("rapide", id, { aire: true }), ...places[0], places, ecart: 0 };
}

/** Une coupure brève sur un téléphone ne doit pas perdre toute la carte : chaque fichier a droit à un second essai. */
const lireParReseau = async (c: string, reste = 1): Promise<unknown> => { try { const r = await fetch(c); if (!r.ok) throw new Error(`${r.status} ${c}`); return await r.json(); } catch (e) { if (!reste) throw e; await new Promise((f) => setTimeout(f, 600)); return lireParReseau(c, reste - 1); } };

/** Lit l'index, le tracé et toutes les tuiles. Toute erreur (réseau, format) est levée : l'appelant garde le monde courant. */
export async function telechargerCarteReelle(dossier: string, lire: (chemin: string) => Promise<unknown> = (c) => lireParReseau(c)): Promise<DonneesMonde> {
  const [index, trace] = (await Promise.all([lire(`${dossier}/index.json`), lire(`${dossier}/circuit.json`)])) as [IndexReel, TraceCircuit]; if (index?.v !== 1 || !Array.isArray(index.tuiles) || trace?.v !== 1) throw new Error("index de carte illisible");
  const l = await Promise.all(index.tuiles.map(async (k) => { const t = (await lire(`${dossier}/${k}.json`)) as TuileReelle; if (t?.v !== 1) throw new Error(`tuile ${k} illisible`); return [k, t] as const; }));
  return convertirCarteReelle(index, new Map(l), trace);
}
