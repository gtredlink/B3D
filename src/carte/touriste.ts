// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Accès des tours touristes, le long de la grande ligne droite : parking, trois couloirs de barrière, voie d'accès, voie de sortie.
 * Tout est repéré par (s, d) : abscisse dans le tour et mètres à droite de l'axe. Le sol prolonge celui de la piste, donc sans marche.
 * Positions : OpenStreetMap (voies, barrières, clôtures, limitations, pont) et orthophotographie publique (portique, couloirs, bâtiments).
 * Sans DOM : l'état des barrières et des cônes vit ici, `renduTouriste.ts` ne fait que le dessiner.
 */
import type { Obstacle } from "../chocs.ts";
import { tirerVehicule, type VehiculeGare } from "../gares.ts";
import { borne, lisse } from "../physique/maths.ts";
import type { PointsCircuit } from "./circuit.ts";

type SD = readonly [number, number];
/** Chrono « du pont au portique » : pont du chemin forestier, puis portique au début de la ligne droite. */
export const PONT_CHRONO = 19841, PORTIQUE_CHRONO = 18110;
/** Barrières : abscisse, axe des couloirs, îlots qui les séparent. */
export const PEAGE = { s: 19357, couloirs: [11.3, 15, 18.7], ilots: [9.45, 13.15, 16.85, 20.55], demiIlot: 0.32, long: 6.5 } as const;
const DEPART_SD: SD = [19315.6, 61];
/** Bord extérieur du revêtu, dans le sens de la marche ; entre deux points, tout est roulable depuis la piste. */
const BORD: readonly SD[] = [[19168, 6], [19186, 9], [19203, 14], [19218.6, 14], [19219, 40], [19231.5, 54.4], [19262, 64.4], [19306.2, 66.4], [19306.6, 83], [19319.4, 83], [19319.8, 66.4], [19362, 68.4], [19370.4, 60], [19371.2, 28.4], [19380, 26.2], [19392.6, 19.6], [19402.6, 12.8], [19420, 8.8], [19446, 6]];
/** Ce qui ferme les abords : glissières le long des voies, clôture autour des parkings, muret entre la piste et la voie d'accès. */
export const GLISSIERES: readonly (readonly SD[])[] = [[[19152, 8.6], [19170, 8.7], [19186, 10.4], [19203, 14.7], [19218.2, 14.7]], [[19393, 20.3], [19403, 13.5], [19421, 9.6], [19440, 8.7], [19458, 8.6]]];
export const CLOTURES: readonly (readonly SD[])[] = [[[19218.2, 14.7], [19218.4, 40.3], [19231, 55], [19261.8, 65.1], [19305.8, 67.1], [19305.9, 82.4], [19320.1, 82.4], [19320.2, 67.1], [19362.4, 69.1], [19371.1, 60.4], [19371.9, 29], [19380.4, 26.9], [19393, 20.3]], [[19218.2, 14.7], [19297, 14.7]]];
export const MURET: readonly SD[] = [[19222, 7.4], [19391, 7.4]];
export const PORTAIL = { s0: 19306.4, s1: 19319.6, d: 82.4 } as const;
/** Bâtiments : centre, taille le long de la piste, taille en travers, hauteur. */
export const RESTAURANT = { s: 19300, d: 42.2, long: 15.6, larg: 17, haut: 5 } as const, PAVILLON = { s: 19278.9, d: 49.6, r: 5.4 } as const, GUICHET = { s: 19356.6, d: 26.7, long: 13.4, larg: 6.6, haut: 3.6 } as const, KIOSQUE = { s: 19336.7, d: 29.3, long: 3.4, larg: 2.6, haut: 2.6 } as const;
/** Axes des voies, pour la mini-carte. */
const VOIES: readonly (readonly SD[])[] = [[[19175, 4], [19203, 10.5], [19222, 11.4], [19300, 11.4], [19387, 13], [19403, 9], [19440, 4]], [[19313, 82], [19313, 22], [19322, 15]], [[19303, 12], [19304, 20], [19296, 24], [19236, 24], [19236, 42], [19266, 42]], [[19313, 32], [19343, 32], [19343, 62], [19313, 62]]];
export const TERRASSE = { s0: 19284.6, s1: 19292, d0: 34.4, d1: 47 } as const, PARASOLS: readonly SD[] = [[19287.4, 37.4], [19287.4, 41], [19287.4, 44.6]], DRAPEAUX: readonly SD[] = [19322.5, 19327.5, 19332.5, 19342, 19347].map((s) => [s, 22.6]), TOTEM: SD = [19299.2, 16.4];
/** Rangées de places : abscisses, écarts, et véhicule dans le sens de la piste ou en travers. */
export const PLACES: { s: number; d: number; travers: boolean }[] = [
  ...Array.from({ length: 19 }, (_, i) => ({ s: 19236 + i * 2.8, d: 17.7, travers: true })),
  ...[30, 35.2].flatMap((d) => Array.from({ length: 11 }, (_, i) => ({ s: 19241 + i * 2.8, d, travers: true }))),
  ...[19324.4, 19337].flatMap((s) => Array.from({ length: 8 }, (_, i) => ({ s, d: 36.6 + i * 2.8, travers: false }))),
];
/** Pompe au fond du parking, en retrait du péage et du guichet ; bornes de recharge nez à la clôture, à côté (première place, puis les suivantes en s'éloignant de la piste). Atelier au bout de l'autre, derrière le restaurant, côté arrivée : hors de tout passage, il sort tout droit le long de la dernière rangée. `sens` : quarts de tour depuis le sens de la piste. */
export const SERVICES = { station: { s: 19350, d: 51.5, sens: 1 }, bornes: { s: 19367, d: 36, sens: 0 }, garage: { s: 19242, d: 45, sens: 0 } } as const;
const MOTOS_GAREES = ["roadster", "hyper950", "supersport600", "guepier600", "trail"] as const;
/** Un tour touriste finit toujours par le parking : une file de cônes rabat toute la piste vers la voie de droite, puis des barrières la ferment d'un bord à l'autre
 * jusqu'après le péage. Une fois la barrière passée, la voie d'accès débouche librement et trois biais courts, qui avancent vers le passage ouvert, font serpenter. */
const RABAT: readonly SD[] = [[19072, -5.7], [19168, 0.4], [19188, 3.2], [19206, 6.6], [19221, 7.1]];
export const CONES: readonly SD[] = [
  ...Array.from({ length: 24 }, (_, i): SD => { const s = 19072 + i * 6.45; let k = 0; while (k < RABAT.length - 2 && RABAT[k + 1][0] < s) k++; const [a, b] = [RABAT[k], RABAT[k + 1]]; return [s, a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0])]; }),
  ...([[19440, -1], [19492, 1], [19544, -1]] as const).flatMap(([s, c]) => Array.from({ length: 4 }, (_, i): SD => [s + i * 4, c * (5.6 - i * 1.1)])),
];
/** Barrières de chantier en travers de la piste, en tour touriste : de part et d'autre du tronçon fermé. */
export const FERMETURES = [{ s: 19225, d0: -6.4, d1: 7.2 }, { s: 19388, d0: -6.4, d1: 7.2 }] as const;
/** Allure de la file dans la voie de sortie, puis au péage (m/s). */
export const VOIE_TOURISTE: readonly (readonly [s: number, d: number, v: number])[] = [[18980, 0, 30], [19070, 1, 19], [19130, 2.6, 14], [19175, 4.6, 10], [19203, 10.6, 8.3], [19222, 11.3, 8.3], [19320, 11.3, 8.3], [19344, 11.3, 2.6], [19362, 11.3, 3], [19384, 12.4, 7], [19403, 8.9, 8.3], [19422, 5.4, 9], [19446, 2.6, 12.5], [19498, -2.6, 12.5], [19550, 2.6, 12.5], [19610, 0.5, 12.5]];
export type Motif = "130" | "90" | "70" | "50" | "30" | "fin" | "ralentir" | "sortie" | "ferme" | "cartes";
/** Panneaux face aux conducteurs. Limitations après le portique et au pont du village : celles de la carte publique ; 130 et 30 : usage rapporté. */
export const PANNEAUX: readonly { s: number; d: number; motif: Motif; tour?: boolean }[] = [
  ...([[7682, "90"], [7874, "70"], [8049, "50"], [18270, "130"], [18684, "90"], [18936, "70"], [19057, "50"], [19186, "30"]] as const).map(([s, motif]) => ({ s, d: s > 19180 ? 12.4 : s < 9000 ? 8.4 : 9.9, motif })),
  { s: 8174, d: 8.4, motif: "fin" }, { s: 18400, d: 10.4, motif: "ralentir" }, { s: 19020, d: 10.4, motif: "sortie" }, { s: 19186, d: 1.2, motif: "ferme", tour: true }, { s: 19224.4, d: 0, motif: "ferme", tour: true }, { s: 19331, d: 8, motif: "cartes" },
];

/** Largeur d'une pancarte et place de ses pieds. Celle des cartes tient sur un seul pied, abrité contre le muret : elle surplombe, elle n'empiète pas. */
export function pancarte(p: (typeof PANNEAUX)[number], rond: boolean): { l: number; pieds: number[]; bas: number } {
  if (p.motif === "cartes") return { l: 1.7, pieds: [MURET[0][1] + 0.22], bas: 2.3 };
  const l = rond ? 0.95 : p.tour ? 2.4 : 3.2; return { l, pieds: rond ? [p.d] : [p.d - l * 0.36, p.d + l * 0.36], bas: p.tour ? 0.7 : 1.7 };
}

/** Montée douce du parking vers l'entrée, mesurée sur le relief : 1,2 m à 45 m de l'axe, 2,2 m à 66 m. */
const talus = (d: number) => { const u = Math.max(0, d - 13.5); return (0.05 * u * u) / (u + 10); };
/** Bord extérieur à l'abscisse `s`. */
export const bordEn = (s: number) => { if (s <= BORD[0][0] || s >= BORD[BORD.length - 1][0]) return 0; let i = 0; while (BORD[i + 1][0] < s) i++; const [a, b] = [BORD[i], BORD[i + 1]]; return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]); };

export interface Bras { couloir: number; ouverture: number; etat: "ferme" | "lecture" | "leve"; attente: number; obstacle: Obstacle }
export interface Cone { s: number; d: number; x: number; z: number; y: number; x0: number; z0: number; vx: number; vz: number; h: number; vh: number; couche: number }
interface Mobile { x: number; z: number; vitesse: number; u: number; v: number; cap: number; gabarit: { demiLongueur: number; demiLargeur: number } }

export class AireTouriste {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly c: PointsCircuit; readonly obstacles: Obstacle[] = []; readonly bras: Bras[]; readonly cones: Cone[];
  readonly garees: (VehiculeGare & { x: number; z: number; cap: number })[] = []; readonly motos: { id: string; x: number; z: number; cap: number }[] = [];
  /** Tour touriste choisi : les cônes sont posés. Un tour complet garde toute la piste. */
  enPlace = false; bouge = true;
  readonly voies: readonly (readonly { x: number; z: number }[])[];
  private centre: { x: number; z: number }; private fermetures: Obstacle[];

  /** Portail sur la route ouvert (la région est là) : ni barrière ni clôture en travers. */
  readonly ouvert: boolean; readonly clotures: readonly (readonly SD[])[];

  constructor(c: PointsCircuit, ouvert = false) {
    this.ouvert = ouvert; const k0 = CLOTURES[0].findIndex(([s, d]) => s < PORTAIL.s0 && d === PORTAIL.d); this.clotures = ouvert ? [CLOTURES[0].slice(0, k0 + 1), CLOTURES[0].slice(k0 + 1), ...CLOTURES.slice(1)] : CLOTURES;
    this.c = c; const m = this.en(19310, 40); this.centre = { x: m[0], z: m[1] }; this.voies = VOIES.map((l) => l.map(([s, d]) => { const [x, z] = this.en(s, d); return { x, z }; }));
    const seg = (l: readonly SD[], r: number, nom: string) => { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20)); for (let k = 0; k < n; k++) { const p = (t: number) => this.en(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), [x1, z1] = p(k / n), [x2, z2] = p((k + 1) / n); this.obstacles.push({ forme: "segment", x1, z1, x2, z2, r, nom }); } } };
    const boite = (s: number, d: number, long: number, larg: number, nom: string) => { const [x, z] = this.en(s, d); this.obstacles.push({ forme: "boite", x, z, cap: this.cap(s), dl: larg / 2, dL: long / 2, nom }); }, mat = ([s, d]: SD, r: number, nom: string) => { const [x, z] = this.en(s, d); this.obstacles.push({ x, z, r, nom }); };
    for (const l of GLISSIERES) seg(l, 0.22, "le rail de sécurité"); for (const l of this.clotures) seg(l, 0.12, "la clôture"); seg(MURET, 0.22, "le muret");
    boite(RESTAURANT.s, RESTAURANT.d, RESTAURANT.long, RESTAURANT.larg, "le restaurant"); boite(GUICHET.s, GUICHET.d, GUICHET.long, GUICHET.larg, "le guichet"); boite(KIOSQUE.s, KIOSQUE.d, KIOSQUE.long, KIOSQUE.larg, "le kiosque"); mat([PAVILLON.s, PAVILLON.d], PAVILLON.r, "le pavillon");
    { const t = TERRASSE; seg([[t.s1, t.d0], [t.s0, t.d0], [t.s0, t.d1]], 0.3, "une jardinière"); }
    for (const q of DRAPEAUX) mat(q, 0.09, "un mât"); mat(TOTEM, 0.4, "le totem"); mat([MURET[0][0] - 0.5, MURET[0][1]], 0.35, "l'amortisseur");
    for (const d of PEAGE.ilots) boite(PEAGE.s - PEAGE.long / 2 + 0.6, d, PEAGE.long, PEAGE.demiIlot * 2, "l'îlot du péage");
    // Véhicules garés : une place sur trois, toujours les mêmes, et six carrosseries seulement qui reviennent : chacune se bâtit une fois, l'arrivée reste fluide.
    const parc: VehiculeGare[] = []; for (let k = 0; parc.length < 6; k++) { const v = tirerVehicule("auto", "stade", 700 + k, parc.map((q) => q.fiche)); if (!parc.some((q) => q.fiche === v.fiche)) parc.push(v); }
    PLACES.forEach((p, i) => {
      const h = (Math.imul(i + 11, 0x9e3779b1) >>> 0) / 2 ** 32; if (h > 0.34) return; const [x, z] = this.en(p.s, p.d), v = parc[this.garees.length % parc.length], cap = this.cap(p.s) + (p.travers ? Math.PI / 2 : 0) + (h > 0.3 ? Math.PI : 0);
      this.garees.push({ ...v, x, z, cap }); this.obstacles.push({ forme: "boite", x, z, cap, dl: v.l / 2, dL: v.L / 2, nom: "une voiture garée" });
    });
    MOTOS_GAREES.forEach((id, i) => { const s = 19294.5 + i * 1.5, [x, z] = this.en(s, 31.9), cap = this.cap(s) - Math.PI / 2 + 0.25; this.motos.push({ id, x, z, cap }); this.obstacles.push({ forme: "boite", x, z, cap, dl: 0.3, dL: 1, nom: "une moto garée" }); });
    this.bras = PEAGE.couloirs.map((_, k) => { const [x1, z1] = this.en(PEAGE.s, PEAGE.ilots[k]), [x2, z2] = this.en(PEAGE.s, PEAGE.ilots[k + 1]); return { couloir: k, ouverture: 0, etat: "ferme", attente: 0, obstacle: { forme: "segment", x1, z1, x2, z2, r: 0.08, nom: "la barrière", souple: 1.2 } }; });
    this.fermetures = FERMETURES.map((f) => { const [x1, z1] = this.en(f.s, f.d0), [x2, z2] = this.en(f.s, f.d1); return { forme: "segment", x1, z1, x2, z2, r: 0.25, nom: "la barrière de chantier" }; });
    this.cones = CONES.map(([s, d]) => { const [x, z] = this.en(s, d), y = this.hauteurEn(s, d); return { s, d, x, z, y, x0: x, z0: z, vx: 0, vz: 0, h: 0, vh: 0, couche: 0 }; });
  }

  contour(): readonly SD[] { return BORD; }
  /** Surlargeur de chaque côté d'une route de demi-largeur `demi` qui part du portail : elle prend la largeur du passage, puis s'affine en 7 m. */
  evasement(x: number, z: number, demi: number): number { const q = this.lire(x, z), { s0, s1, d } = PORTAIL; if (!q || q.s < s0 || q.s > s1 || q.d < d - 3) return 0; return Math.max(0, (s1 - s0) / 2 - 0.3 - demi) * (1 - lisse(0, 7, q.d - d)); }
  bordEn(s: number) { return bordEn(s); }
  hauteurEnXZ(x: number, z: number) { const q = this.lire(x, z); return q ? this.hauteur(q.i, q.t, q.d) : 0; }
  private point(s: number) { const n = this.c.points.length, i = ((Math.round(s / this.c.pas) % n) + n) % n; return this.c.points[i]; }
  /** Point du plan à l'abscisse `s`, `d` mètres à droite de l'axe. */
  en(s: number, d: number): [number, number] { const p = this.point(s), t = s - p.s; return [p.x + p.tx * t - p.tz * d, p.z + p.tz * t + p.tx * d]; }
  cap(s: number) { const p = this.point(s); return Math.atan2(p.tx, -p.tz); }
  /** Repère de l'aire, ou null loin d'elle : point `i`, fraction `t` vers le suivant, abscisse et écart. */
  lire(x: number, z: number): { i: number; t: number; s: number; d: number } | null {
    if (Math.abs(x - this.centre.x) > 185 || Math.abs(z - this.centre.z) > 185) return null;
    const P = this.c.points, a = this.point(19310), av = (k: number) => (x - P[k].x) * P[k].tx + (z - P[k].z) * P[k].tz; let i = Math.floor((a.s + (x - a.x) * a.tx + (z - a.z) * a.tz) / this.c.pas), fa = av(i), fb = av(i + 1);
    for (let k = 0; k < 8 && (fa < 0 || fb >= 0); k++) { i += fa < 0 ? -1 : 1; fa = av(i); fb = av(i + 1); }
    const t = borne(fa / (fa - fb), 0, 1), p = P[i], q = P[i + 1], tx = p.tx + (q.tx - p.tx) * t, tz = p.tz + (q.tz - p.tz) * t, l = Math.hypot(tx, tz);
    return { i, t, s: p.s + (q.s - p.s) * t, d: ((x - p.x - (q.x - p.x) * t) * -tz + (z - p.z - (q.z - p.z) * t) * tx) / l };
  }
  /** Distance (m) au revêtu, négative dessus ; Infinity au-delà de l'aire. */
  dist(s: number, d: number): number {
    if (d < 0) return Infinity; const b = bordEn(s); let m = Infinity;
    for (let i = 1; i < BORD.length; i++) { const [a, q] = [BORD[i - 1], BORD[i]], u = q[0] - a[0], w = q[1] - a[1], t = borne(((s - a[0]) * u + (d - a[1]) * w) / (u * u + w * w), 0, 1); m = Math.min(m, Math.hypot(s - a[0] - u * t, d - a[1] - w * t)); }
    return d <= b ? -m : m;
  }
  bord(x: number, z: number): number { const q = this.lire(x, z); return q ? this.dist(q.s, q.d) : Infinity; }
  /** Sur le parking ou une voie d'accès, hors de la piste. */
  dedans(x: number, z: number): boolean { const q = this.lire(x, z); return q !== null && q.d > 6.8 && this.dist(q.s, q.d) < 0; }
  private hauteur(i: number, t: number, d: number): number {
    const c = this.c, n = c.points.length, a = c.points[i], b = c.points[(i + 1) % n], h = c.pas, t2 = t * t, t3 = t2 * t, w = c.demi[i] + (c.demi[(i + 1) % n] - c.demi[i]) * t;
    return (2 * t3 - 3 * t2 + 1) * a.y + (t3 - 2 * t2 + t) * c.pentes[i] * h + (3 * t2 - 2 * t3) * b.y + (t3 - t2) * c.pentes[(i + 1) % n] * h + (a.devers + (b.devers - a.devers) * t) * borne(d, -w, w) + talus(d);
  }
  hauteurEn(s: number, d: number) { const n = this.c.points.length, i = ((Math.floor(s / this.c.pas) % n) + n) % n; return this.hauteur(i, borne((s - this.c.points[i].s) / this.c.pas, 0, 1), d); }
  /** Sol de l'aire en (x, z) et son poids : 1 sur le revêtu et 1,6 m autour, puis raccord au relief en 9 m. */
  sol(x: number, z: number): { y: number; poids: number; dist: number } | null { const q = this.lire(x, z); if (!q) return null; const dist = this.dist(q.s, q.d); return dist > 11 ? null : { y: this.hauteur(q.i, q.t, q.d), poids: 1 - lisse(1.6, 9, dist), dist }; }

  services() { const ou = (q: { s: number; d: number; sens: number }): [number, number, number] => [...this.en(q.s, q.d), this.cap(q.s) + (q.sens * Math.PI) / 2]; return { station: ou(SERVICES.station), garage: ou(SERVICES.garage), bornes: ou(SERVICES.bornes) }; }
  /** Passage fermé : quelqu'un qu'on remettrait sur le tronçon barré repart dans la voie d'accès, avant le bras s'il ne l'a pas encore franchi. */
  horsFermeture(x: number, z: number): { x: number; z: number; cap: number } | null {
    const q = this.enPlace ? this.lire(x, z) : null; if (!q || q.s < FERMETURES[0].s - 12 || q.s > FERMETURES[1].s + 6 || q.d > MURET[0][1]) return null;
    const s = q.s > PEAGE.s + 4 ? Math.max(q.s, PEAGE.s + 10) : borne(q.s, FERMETURES[0].s, PEAGE.s - 14), [a, b] = this.en(s, PEAGE.couloirs[0]); return { x: a, z: b, cap: this.cap(s) };
  }
  depart() { const [s, d] = DEPART_SD, [x, z] = this.en(s, d); return { x, z, cap: this.cap(s) - Math.PI / 2 }; }
  /** Obstacles mobiles : les bras baissés, et la piste barrée pendant un tour touriste. */
  fermes(): Obstacle[] { const l = this.bras.filter((b) => b.ouverture < 0.6).map((b) => b.obstacle); return this.enPlace ? l.concat(this.fermetures) : l; }
  poserCones(oui: boolean) { this.enPlace = oui; this.bouge = true; for (const q of this.cones) Object.assign(q, { x: q.x0, z: q.z0, vx: 0, vz: 0, h: 0, vh: 0, couche: 0 }); }

  /** Arrêté devant une barrière, prêt à payer. */
  devantPeage(v: Mobile) { const q = this.lire(v.x, v.z), e = q ? PEAGE.s - q.s : -1; return q !== null && e > 0 && e < 12 && v.vitesse < 4 && PEAGE.couloirs.some((d) => Math.abs(q.d - d) < 1.75); }
  /** Barrières et cônes pendant `dt` secondes. `paye` faux : la carte du joueur est refusée. Rend vrai quand elle vient d'être acceptée. */
  suivre(dt: number, v: Mobile, autres: readonly Mobile[] = [], paye = true): boolean {
    let accepte = false; const q = this.lire(v.x, v.z), L = v.gabarit.demiLongueur, places = autres.map((o) => ({ o, q: this.lire(o.x, o.z), L: o.gabarit.demiLongueur }));
    for (const b of this.bras) {
      // Présent dans le couloir, du bon côté : le bras se lève après lecture ; il attend que tout le véhicule soit passé pour redescendre.
      const lire = (m: Mobile, q: { s: number; d: number } | null, L: number) => { const ici = q !== null && Math.abs(q.d - PEAGE.couloirs[b.couloir]) < 1.75, e = q ? PEAGE.s - q.s : 0; return { devant: ici && e > 0 && e - L < 7.5 && Math.cos(m.cap - this.cap(PEAGE.s)) > 0.5 && m.vitesse < 9, dessous: ici && Math.abs(e) < L + 1.6 }; };
      const moi = lire(v, q, L), eux = places.map((p) => lire(p.o, p.q, p.L)), devant = (moi.devant && (paye || b.etat === "leve")) || eux.some((p) => p.devant), dessous = moi.dessous || eux.some((p) => p.dessous);
      if (b.etat === "ferme" && devant) { b.etat = "lecture"; b.attente = 0.45; }
      else if (b.etat === "lecture" && (b.attente -= dt) <= 0) { b.etat = "leve"; b.attente = 1.2; accepte ||= moi.devant && paye; }
      else if (b.etat === "leve") { if (devant || dessous) b.attente = 1.2; else if ((b.attente -= dt) <= 0) b.etat = "ferme"; }
      const vise = b.etat === "leve" ? 1 : 0; if (b.ouverture !== vise) b.ouverture = vise ? Math.min(1, b.ouverture + dt / 0.9) : Math.max(0, b.ouverture - dt / 1.4);
    }
    if (this.enPlace) {
      const si = Math.sin(v.cap), co = Math.cos(v.cap), l = v.gabarit.demiLargeur + 0.16;
      for (const k of this.cones) {
        const dx = k.x - v.x, dz = k.z - v.z; if (Math.abs(dx) > 60 || Math.abs(dz) > 60) continue; const av = dx * si - dz * co, la = dx * co + dz * si;
        if (k.h < 0.5 && v.vitesse > 0.4 && Math.abs(av) < L + 0.16 && Math.abs(la) < l) { const w = Math.min(14, v.vitesse * 0.75 + 0.8), o = Math.sign(la || 1) * (1 + v.vitesse * 0.12); k.vx = si * w * Math.sign(v.u || 1) + co * o; k.vz = -co * w * Math.sign(v.u || 1) + si * o; k.vh = Math.min(4, 1 + v.vitesse * 0.12); k.couche = Math.max(k.couche, 0.01); }
        if (!k.couche || (k.couche >= 1 && !k.vx && !k.vz)) continue;
        k.x += k.vx * dt; k.z += k.vz * dt; k.h = Math.max(0, k.h + k.vh * dt); k.vh = k.h > 0 ? k.vh - 9.81 * dt : 0; k.couche = Math.min(1, k.couche + dt * 5); if (!k.h) { const f = Math.exp(-dt * 3.5); k.vx *= f; k.vz *= f; if (Math.hypot(k.vx, k.vz) < 0.2) k.vx = k.vz = 0; } this.bouge = true;
      }
    }
    return accepte;
  }
}
