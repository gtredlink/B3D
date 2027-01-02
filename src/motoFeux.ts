// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Signatures de feu arrière : chaque moto moderne a sa forme de lampe, et les roadsters leur coque, leur bavette de plaque et leurs clignotants.
 * La lampe reste une seule géométrie (une matière : position, stop, nuit, casse et froissage s'en occupent comme avant) posée là où l'habillage
 * a placé le feu ; un boîtier sombre fondu dans la caisse la détache de la tôle.
 */
import * as THREE from "three";
import { NOIRBRILLANT, matiere, type Forge, type P3 } from "./motoFormes.ts";

type P = [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, de = 0, a = 2 * Math.PI, n = 14): P[] => Array.from({ length: n + 1 }, (_, i) => { const t = de + ((a - de) * i) / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
const disque = (cx: number, cy: number, rx: number, ry = rx) => arc(cx, cy, rx, ry, 0, 2 * Math.PI, 14).slice(0, -1);
const bande = (a: P, b: P, e: number): P[] => { const dx = b[0] - a[0], dy = b[1] - a[1], k = e / 2 / Math.hypot(dx, dy), x = -dy * k, y = dx * k; return [[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]; };
const miroir = (l: P[]): P[] => l.map(([x, y]) => [-x, y] as P).reverse();
const pair = (l: P[]) => [l, miroir(l)];
const forme = (l: P[], trou?: P[]) => { const s = new THREE.Shape(l.map(([x, y]) => new THREE.Vector2(x, y))); if (trou) s.holes.push(new THREE.Path(trou.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };

/** Contours dans un cadre de 1 × 1 (largeur × hauteur), origine au centre ; chacun est mis à la taille de la lampe. */
const FORMES = {
  rond: () => [forme(disque(0, 0, 0.5))],
  ovale: () => [forme(disque(0, 0, 0.5))],
  anneau: () => [forme(disque(0, 0, 0.5), disque(0, 0, 0.27).reverse())],
  anneaux: () => [-0.26, 0.26].map((x) => forme(disque(x, 0, 0.24, 0.5), disque(x, 0, 0.11, 0.24).reverse())),
  deuxRonds: () => [-0.29, 0.29].map((x) => forme(disque(x, 0, 0.21, 0.5))),
  x: () => [forme([[-0.5, 0.5], [-0.24, 0.5], [0, 0.18], [0.24, 0.5], [0.5, 0.5], [0.16, 0], [0.5, -0.5], [0.24, -0.5], [0, -0.18], [-0.24, -0.5], [-0.5, -0.5], [-0.16, 0]])],
  v: () => [forme([[-0.5, 0.5], [-0.26, 0.5], [0, -0.06], [0.26, 0.5], [0.5, 0.5], [0.11, -0.5], [-0.11, -0.5]])],
  aile: () => pair([[0.04, -0.12], [0.3, 0.06], [0.5, 0.5], [0.44, -0.06], [0.25, -0.38], [0.04, -0.5]]).map((l) => forme(l)),
  barre: () => [forme([[-0.5, -0.2], [-0.42, -0.5], [0.42, -0.5], [0.5, -0.2], [0.5, 0.2], [0.42, 0.5], [-0.42, 0.5], [-0.5, 0.2]])],
  biBarre: () => [-0.3, 0.3].map((y) => forme([[-0.5, y - 0.17], [0.5, y - 0.17], [0.42, y + 0.17], [-0.42, y + 0.17]])),
  biVertical: () => pair([[0.16, -0.5], [0.34, -0.5], [0.4, 0.5], [0.22, 0.5]]).map((l) => forme(l)),
  goutte: () => [forme([...arc(0, 0.12, 0.5, 0.38, 0, Math.PI, 12), [-0.3, -0.18], [0, -0.5], [0.3, -0.18]])],
  losange: () => [forme([[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]])],
  triangle: () => [forme([[-0.5, 0.5], [0, -0.5], [0.5, 0.5]])],
  z: () => [forme([[-0.5, 0.5], [0.5, 0.5], [0.5, 0.2], [-0.04, -0.2], [0.5, -0.2], [0.5, -0.5], [-0.5, -0.5], [-0.5, -0.2], [0.04, 0.2], [-0.5, 0.2]])],
  t: () => [forme([[-0.5, 0.5], [0.5, 0.5], [0.42, 0.12], [0.11, 0.12], [0.08, -0.5], [-0.08, -0.5], [-0.11, 0.12], [-0.42, 0.12]])],
  y: () => [forme([[-0.5, 0.5], [-0.27, 0.5], [0, 0.14], [0.27, 0.5], [0.5, 0.5], [0.12, -0.05], [0.12, -0.5], [-0.12, -0.5], [-0.12, -0.05]])],
  u: () => [forme([[-0.5, 0.5], [-0.3, 0.5], [-0.26, -0.08], [-0.14, -0.2], [0.14, -0.2], [0.26, -0.08], [0.3, 0.5], [0.5, 0.5], [0.44, -0.22], [0.22, -0.5], [-0.22, -0.5], [-0.44, -0.22]])],
  chevrons: () => [0.5, -0.04].map((h) => forme([[-0.5, h], [-0.28, h], [0, h - 0.2], [0.28, h], [0.5, h], [0, h - 0.46]])),
  croissant: () => [forme([...arc(0, 0.4, 0.5, 0.9, Math.PI * 1.08, Math.PI * 1.92), ...arc(0, 0.5, 0.42, 0.55, Math.PI * 1.92, Math.PI * 1.08)])],
  fentes: () => pair([[0.08, -0.5], [0.3, -0.5], [0.5, 0.5], [0.34, 0.5]]).map((l) => forme(l)),
  crochets: () => pair([[0.08, 0.5], [0.5, 0.5], [0.5, -0.5], [0.08, -0.5], [0.08, -0.22], [0.3, -0.22], [0.3, 0.22], [0.08, 0.22]]).map((l) => forme(l)),
  trapeze: () => [forme([[-0.5, 0.5], [0.5, 0.5], [0.24, -0.5], [-0.24, -0.5]])],
  hexa: () => [forme([[-0.5, 0], [-0.28, 0.5], [0.28, 0.5], [0.5, 0], [0.28, -0.5], [-0.28, -0.5]])],
  biRect: () => [-0.27, 0.27].map((x) => forme([[x - 0.22, -0.5], [x + 0.22, -0.5], [x + 0.22, 0.5], [x - 0.22, 0.5]])),
  peigne: () => [-0.37, 0, 0.37].map((x) => forme(bande([x, -0.5], [x, 0.5], 0.2))),
  arche: () => [forme([...arc(0, -0.5, 0.5, 1, 0, Math.PI, 14), ...arc(0, -0.5, 0.28, 0.56, Math.PI, 0, 10)])],
} satisfies Record<string, () => THREE.Shape[]>;

export type FormeFeu = keyof typeof FORMES;
/** `plate` : longue et basse ; `pointue` : courte, qui s'affine et monte ; `relevee` : haute et cambrée. */
export type Coque = "pointue" | "plate" | "relevee";
/** Support de plaque : long sous la coque (d'origine), court, sans bras sous la selle, ou au ras du pneu, déporté par un bras (`roue` : seulement si le vrai modèle le porte au bras oscillant ; un support de coque vendu en accessoire prouve le contraire). */
export type Bavette = "longue" | "courte" | "selle" | "roue";
/** Clignotants arrière : sur le support de plaque (d'origine) ou sur les flancs de la coque. */
export type Clignos = "plaque" | "coque";
export interface Signature { forme: FormeFeu; l: number; h: number; coque?: Coque; bavette: Bavette; clignos?: Clignos; poignees?: boolean; dy?: number; dz?: number;
  /** Boîtier en simple pavé, pour les motos au ras du budget de triangles. */
  sobre?: boolean }

type Extra = Omit<Signature, "forme" | "l" | "h" | "bavette">;
const s = (forme: FormeFeu, l: number, h: number, bavette: Bavette = "longue", o: Extra = {}): Signature => ({ forme, l: l / 100, h: h / 100, bavette, ...o });

/** Motos anciennes ou néo-rétro : leur lampe d'époque (celle de l'habillage) leur va. */
export const ANCIENNES: ReadonlySet<string> = new Set(["mono500", "alouette350", "hirondelle", "butor500", "mainate", "rollier", "bonneville", "fleetway", "brightway", "trail", "merle", "quatuor750", "goeland900", "luchs1200", "coyote", "mammouth", "hibou", "custom", "goliath", "lutin125", "sapajou125"]);

/** Cotes en centimètres. */
export const SIGNATURES: Readonly<Record<string, Signature>> = {
  // Roadsters.
  mono125: s("triangle", 8, 4.2, "courte", { coque: "pointue" }),
  roadster: s("fentes", 11, 4.6, "longue", { coque: "pointue", clignos: "coque" }),
  mesange_mt18: s("trapeze", 10.5, 5.2, "longue", { coque: "pointue" }),
  cuiniao675r: s("chevrons", 9, 4.6, "courte"),
  cuiniao675n: s("y", 9, 4.6, "longue", { coque: "pointue" }),
  kongque450r: s("biVertical", 8.5, 4.2, "courte"),
  kongque450rl: s("barre", 8, 3.6, "longue"),
  kongque800: s("u", 10, 4.4, "longue"),
  cuiniao450t: s("hexa", 10, 4.4, "longue"),
  mesange_mt: s("v", 9.5, 4.6, "longue", { coque: "pointue" }),
  mesange_mt14: s("trapeze", 10.1, 5.1, "longue", { coque: "pointue" }),
  mesange_mt25: s("v", 10.5, 5, "longue", { coque: "pointue" }),
  mesange_mt25a: s("v", 10.4, 4.9, "longue", { coque: "pointue" }),
  nobushi600: s("biRect", 13, 4.4, "longue", { coque: "plate", poignees: true }),
  burle_rs: s("hexa", 13, 4.4, "longue"),
  burle_cr: s("trapeze", 8.5, 4.2, "longue", { coque: "plate" }),
  burle_sc: s("barre", 9, 4.6, "longue"),
  burle_ss: s("ovale", 9, 4.4, "longue"),
  burle_mn: s("barre", 10, 2.6, "longue", { coque: "plate" }),
  burle_gn: s("biRect", 9, 2.8, "longue", { coque: "plate" }),
  guepier600: s("ovale", 10.5, 4.8, "courte", { coque: "relevee", poignees: true, clignos: "coque" }),
  fauvette650: s("trapeze", 9, 4, "selle", { coque: "relevee" }),
  bourdon: s("u", 11, 4.8, "longue", { coque: "pointue" }),
  triple: s("losange", 7.5, 4.8, "roue"),
  guepard: s("biBarre", 9, 3.8, "courte"),
  autour: s("croissant", 10, 4.4, "longue", { clignos: "coque" }),
  milan900: s("z", 8, 4.6, "courte"),
  loup1290: s("chevrons", 8, 5, "longue"),
  renard390: s("crochets", 9.5, 4.4, "longue"),
  sterne800: s("biVertical", 8, 5, "courte"),
  grillon: s("barre", 8, 2.2, "longue"),
  vagabonde: s("anneau", 6.6, 6.6, "selle", { clignos: "coque" }),
  // Sportives.
  moineau: s("trapeze", 10, 3.6, "longue"),
  martinet125: s("biRect", 12, 4.2, "longue"),
  colibri125: s("deuxRonds", 11, 4.2, "courte"),
  crecerelle250: s("biBarre", 11, 4.4, "longue"),
  libellule_400: s("anneaux", 11, 4.6, "longue"),
  supersport600: s("t", 8, 4.2, "courte", { dz: 0.022 }),
  sportive: s("fentes", 9, 3.6, "courte"),
  r1_cp4: s("v", 8, 3.4, "longue"),
  panigale_v4: s("crochets", 10, 3.6, "longue"),
  daytona: s("triangle", 7, 4.4, "courte"),
  pelerin: s("y", 7.5, 4.4, "longue"),
  gypaete: s("goutte", 6.4, 4.8, "longue"),
  hobereau: s("hexa", 8.5, 4, "longue"),
  circaete: s("chevrons", 7.5, 4.6, "longue"),
  aspic: s("aile", 12, 4.4, "courte"),
  ouragan: s("z", 8, 3.8, "longue"),
  busard: s("trapeze", 16, 4.2, "longue", { dz: 0.025, sobre: true }),
  hayase700: s("losange", 8.5, 4.4, "courte"),
  hayase900: s("arche", 10, 4, "longue"),
  primadonna: s("deuxRonds", 12, 4.6, "longue"),
  cormoran750: s("biRect", 15, 5, "longue"),
  albatros1100: s("biRect", 17, 4, "longue"),
  fulmar800: s("biVertical", 7, 4.6, "courte"),
  tiercelet650: s("u", 9, 4, "longue"),
  tiercelet650_24: s("trapeze", 10, 4.6, "longue"),
  // Électriques.
  electrique: s("barre", 11, 1.6, "courte"),
  etincelle: s("goutte", 6, 4.6, "longue", { coque: "pointue" }),
  energica: s("barre", 13, 2, "longue"),
  klassiker: s("rond", 6, 6, "selle"),
  vidyut: s("x", 7.5, 4.6, "roue"),
  shanfeng: s("anneau", 6, 6, "longue"),
  costaud: s("hexa", 9.5, 4.2, "courte"),
  ovale: s("barre", 12, 2.4, "roue"),
  castorel: s("aile", 11, 3.6, "courte"),
  // Trails, supermotards, routières.
  gerboise: s("barre", 7, 2.6, "courte"),
  gipfel990: s("fentes", 9, 4, "longue"),
  chamois1200: s("biBarre", 9, 4.4, "longue"),
  epervier: s("y", 8.5, 4.6, "longue"),
  bouquetin: s("deuxRonds", 9, 3.6, "longue"),
  mouflon: s("losange", 10, 4, "longue"),
  gerfaut: s("aile", 12, 4, "longue"),
  caravane750: s("biRect", 14, 4.6, "longue"),
  courlis500: s("goutte", 7, 4.6, "longue"),
  supermotard: s("goutte", 5.5, 4, "longue"),
  chacal: s("trapeze", 7.5, 3, "courte"),
  hyper950: s("crochets", 10, 3.4, "courte"),
  gt: s("ovale", 14, 3.6, "longue"),
  grue: s("arche", 11, 3.6, "courte"),
  cigogne: s("barre", 24, 2.6, "longue"),
  nagare560: s("t", 14, 4, "longue"),
};

const EPAISSEUR = 0.012;
/** Extrusion des contours d'une signature, face avant de la lampe en z = +`ep`/2. */
function extruder(f: FormeFeu, l: number, h: number, ep: number) {
  return new THREE.ExtrudeGeometry(FORMES[f](), { depth: ep, bevelEnabled: false }).translate(0, 0, -ep / 2).scale(l, h, 1);
}
const position = (p: P3, g: Signature): P3 => [p[0], p[1] + (g.dy ?? 0), p[2] + (g.dz ?? 0)];

/** Lampe de la moto `id`, centrée sur l'origine, et sa place ; `undefined` : la lampe d'origine de l'habillage. */
export function lampe(id: string, stop: P3): { geo: THREE.BufferGeometry; p: P3 } | undefined {
  const g = SIGNATURES[id]; if (!g) return;
  const [x, y, z] = position(stop, g);
  return { geo: extruder(g.forme, g.l, g.h, EPAISSEUR), p: [x, y, z + 0.004] };
}

const BOITIER = matiere(0x1a0506, 0.2, 0.2, 1);
/** Boîtier sombre derrière la lampe : le même contour un peu plus large, noyé dans la coque. */
export function boitierFeu(F: Forge, id: string, stop: P3) {
  const g = SIGNATURES[id]; if (!g) return;
  const [x, y, z] = position(stop, g);
  if (g.sobre) { F.de(BOITIER).boite([g.l + 0.016, g.h + 0.016, 0.03], [x, y, z - 0.016]); return; }
  const geo = new THREE.ExtrudeGeometry(forme([[-0.34, -0.5], [0.34, -0.5], [0.5, -0.22], [0.5, 0.22], [0.34, 0.5], [-0.34, 0.5], [-0.5, 0.22], [-0.5, -0.22]]), { depth: 0.03, bevelEnabled: false });
  F.de(g.forme === "rond" || g.forme === "anneau" ? NOIRBRILLANT : BOITIER).ajouter(geo.translate(0, 0, -0.03).scale(g.l + 0.016, g.h + 0.016, 1).translate(x, y, z - 0.001));
}
