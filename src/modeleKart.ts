// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Kart de location : châssis ceinturé de pare-chocs, pilote casqué, volant et bras qui suivent les roues avant. Avant vers −z, sol en y = 0. */
import { geoStop } from "./feuxStop.ts";
import { STOP_HALO } from "./autoMatieres.ts";
import * as THREE from "three";
import type { FlammesEchappement } from "./flammes.ts";
import { geoAvantBras, geoCasque, geoGant, poseBras } from "./autoConducteur.ts";
import { Atelier, type P3, toon } from "./formes.ts";
import { matiereMoto } from "./motoFormes.ts";
import { Rayures } from "./rayures.ts";
import type { ModeleVoiture } from "./autoJoueur.ts";
import { KART_LOCATION, LIVREES_KART, type LivreeKart } from "./karts.ts";
import type { Voiture } from "./physique/voiture.ts";
import type { TraficKarts } from "./traficKarts.ts";

/** Ce que le jeu attend d'une voiture du joueur, kart compris. */
export type ModeleAuto = Pick<ModeleVoiture, keyof ModeleVoiture>;

const NOIR = 0x17181b, GOMME = 0x1d1e21, TUBE = 0x8a9098, FONTE = 0x4c5158, SEMELLE = 0x2a2c31;
const MAT = toon({ vertexColors: true, roughness: 0.55, metalness: 0.08 }), STOP = new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false }), STOP_ETEINT = toon({ color: 0x4a1512 });
/** Poste de pilotage : centre du volant et son inclinaison, épaule, tête. */
const VOLANT = new THREE.Vector3(0, 0.53, -0.2), INCLI = 0.72, RAYON = 0.15, EPAULE: P3 = [0.19, 0.64, 0.3], TETE: P3 = [0, 0.9, 0.31], BRAS = 0.29;
const AXE_AV = -(KART_LOCATION.empattement - KART_LOCATION.cgArriere), AXE_AR = KART_LOCATION.cgArriere, VOIE = KART_LOCATION.voie / 2, R = KART_LOCATION.rayonRoue;

/** Chiffres en barrettes, lisibles de loin : a haut, b c droite, d bas, e f gauche, g milieu. */
const BARRES = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
function numero(a: Atelier, n: number, m: THREE.Matrix4, h: number, c: number) {
  const s = String(n), l = h * 0.5, e = h * 0.15;
  [...s].forEach((q, i) => { const x0 = (i - (s.length - 1) / 2) * l * 1.45; for (const b of BARRES[Number(q)]) { const v = "bcef".includes(b), x = x0 + ("bc".includes(b) ? l / 2 : "ef".includes(b) ? -l / 2 : 0), y = b === "a" ? h / 2 : b === "d" ? -h / 2 : "bf".includes(b) ? h / 4 : "ce".includes(b) ? -h / 4 : 0; a.ajouter(new THREE.BoxGeometry(v ? e : l + e * 0.6, v ? h / 2 : e, 0.012), c, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0))); } });
}
const pose = (p: P3, r: P3 = [0, 0, 0]) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, "YXZ")), new THREE.Vector3(1, 1, 1));

type P2 = readonly [number, number];
/** Pièce moulée : contour vu de dessus (x, z), arrondi, monté de `h` depuis `y` avec des arêtes adoucies. `pente` : montée par mètre vers l'arrière. */
function moule(a: Atelier, contour: readonly P2[], y: number, h: number, bord: number, couleur: number, leger: boolean, tension = 0.35, pente = 0) {
  const courbe = new THREE.CatmullRomCurve3(contour.map(([x, z]) => new THREE.Vector3(x, z, 0)), true, "catmullrom", tension), c = courbe.getPoints(contour.length * (leger ? 2 : 4)).slice(0, -1).map((q) => new THREE.Vector2(q.x, q.y)), b = Math.min(bord, h * 0.48);
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(c), { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: leger ? 1 : 3, curveSegments: 1 }).rotateX(Math.PI / 2).translate(0, y + h - b, 0);
  if (pente) { const q = g.getAttribute("position"); for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + q.getZ(i) * pente); g.computeVertexNormals(); }
  a.ajouter(g, couleur);
}
/** Plaque dressée, contour (x, y) épaissi, posée par `m`. */
function plaque(a: Atelier, contour: readonly P2[], e: number, couleur: number, m: THREE.Matrix4, leger: boolean) { const b = e * 0.4; a.ajouter(new THREE.ExtrudeGeometry(new THREE.Shape(new THREE.CatmullRomCurve3(contour.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, "catmullrom", 0.3).getPoints(contour.length * (leger ? 2 : 4)).slice(0, -1).map((q) => new THREE.Vector2(q.x, q.y))), { depth: e - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1 }).translate(0, 0, -e / 2 + b), couleur, m); }
const miroir = (l: readonly P2[], c: number): P2[] => (c > 0 ? [...l] : l.map(([x, z]) => [-x, z] as const).reverse());
/** Contours vus de dessus. Bouclier en arc, qui s'efface devant les roues ; pontons galbés ; arrière qui enveloppe les pneus. */
const NEZ: P2[] = [[-0.6, -0.7], [-0.66, -0.8], [-0.56, -0.92], [-0.3, -0.985], [0, -1.0], [0.3, -0.985], [0.56, -0.92], [0.66, -0.8], [0.6, -0.7], [0.4, -0.735], [0.2, -0.76], [-0.2, -0.76], [-0.4, -0.735]];
const PONTON: P2[] = [[0.4, -0.45], [0.55, -0.49], [0.665, -0.44], [0.705, -0.2], [0.705, 0.1], [0.69, 0.3], [0.62, 0.345], [0.47, 0.31], [0.4, 0.2], [0.385, -0.2]];
const ARRIERE: P2[] = [[-0.68, 0.66], [-0.7, 0.82], [-0.64, 0.95], [-0.4, 1.0], [0, 1.005], [0.4, 1.0], [0.64, 0.95], [0.7, 0.82], [0.68, 0.66], [0.63, 0.66], [0.6, 0.84], [0.35, 0.885], [0, 0.89], [-0.35, 0.885], [-0.6, 0.84], [-0.63, 0.66]];
const enfler = (l: readonly P2[], e: number, cx = 0, cz = 0): P2[] => l.map(([x, z]) => [x + Math.sign(x - cx) * Math.min(e, Math.abs(x - cx)), z + Math.sign(z - cz) * Math.min(e, Math.abs(z - cz))] as const);

/** Vu de loin ou garé : des boîtes à la place des bords arrondis, trois fois moins de faces. */
class AtelierLeger extends Atelier { galet(t: P3, p: P3, couleur: number, r: P3 = [0, 0, 0]) { return this.boite(t, p, couleur, r); } }
/** 125 à boîte : cylindre à ailettes et sa culasse, boîte en alliage, pot de détente ventru le long du siège, radiateur dressé à gauche, levier au volant, disques avant. */
function moteurCourse(a: Atelier) {
  a.galet([0.26, 0.2, 0.3], [0.4, 0.2, 0.3], 0xa9adb3, [0, 0, 0], 0.03).rouleau(0.075, 0.05, [0.545, 0.2, 0.36], 0x5d6168, 14);
  for (let i = 0; i < 5; i++) a.boite([0.17, 0.014, 0.17], [0.4, 0.315 + i * 0.03, 0.27], i % 2 ? 0x7c828a : FONTE); a.galet([0.14, 0.05, 0.14], [0.4, 0.475, 0.27], 0xb63a2e, [0, 0, 0], 0.015).rouleau(0.05, 0.13, [0.5, 0.36, 0.42], NOIR, 12);
  const t: [P3, number][] = [[[0.4, 0.34, 0.17], 0.024], [[0.5, 0.3, 0.02], 0.03], [[0.56, 0.31, 0.2], 0.062], [[0.57, 0.32, 0.42], 0.064], [[0.52, 0.34, 0.62], 0.026]];
  for (let i = 1; i < t.length; i++) a.tube(t[i - 1][0], t[i][0], t[i - 1][1], 0xb5b0a6, t[i][1], 12); a.tube([0.52, 0.34, 0.62], [0.46, 0.35, 0.84], 0.038, 0x2f3238, 0.038, 12).tube([0.46, 0.35, 0.84], [0.45, 0.35, 0.88], 0.014, 0x8f959c);
  a.boite([0.05, 0.4, 0.26], [-0.5, 0.33, 0.2], 0x2f3338, [0, 0, 0.12]).boite([0.056, 0.03, 0.27], [-0.524, 0.525, 0.2], 0xc3c8ce, [0, 0, 0.12]).boite([0.056, 0.03, 0.27], [-0.476, 0.135, 0.2], 0xc3c8ce, [0, 0, 0.12]).tube([-0.45, 0.16, 0.2], [0.34, 0.12, 0.44], 0.014, NOIR);
  a.tube([0.03, 0.42, -0.3], [0.2, 0.5, -0.27], 0.008, 0xc3c8ce).bille(0.018, [0.2, 0.5, -0.27], 0xb63a2e).tube([0.03, 0.42, -0.3], [0.32, 0.13, 0.2], 0.006, 0xc3c8ce);
  for (const c of [-1, 1]) a.rouleau(0.075, 0.01, [c * (VOIE - 0.1), R, AXE_AV], 0xa4abb6, 18).galet([0.04, 0.06, 0.05], [c * (VOIE - 0.1), R + 0.06, AXE_AV], 0xb63a2e, [0, 0, 0], 0.01);
}
function chassis(l: LivreeKart, leger = false, course = false): THREE.BufferGeometry {
  const a = leger ? new AtelierLeger() : new Atelier(), { fond: F, accent: A } = l;
  a.boite([0.66, 0.02, 1.15], [0, 0.055, -0.2], 0x6f757d); for (const c of [-1, 1]) a.tube([c * 0.33, 0.07, -0.72], [c * 0.3, 0.07, 0.72], 0.016, TUBE).tube([c * 0.33, 0.07, AXE_AV], [c * (VOIE - 0.09), R, AXE_AV], 0.014, TUBE);
  // Ceinture de protection : carrosserie moulée, et jonc noir tout autour, là où les karts se touchent.
  moule(a, NEZ, 0.085, 0.15, 0.04, F, leger); moule(a, enfler(NEZ, 0.012, 0, -0.8), 0.125, 0.06, 0.02, NOIR, leger);
  moule(a, [[-0.3, -0.7], [-0.36, -0.86], [-0.2, -0.945], [0, -0.955], [0.2, -0.945], [0.36, -0.86], [0.3, -0.7], [0, -0.66]], 0.215, 0.06, 0.028, A, leger, 0.35, 0);
  for (const c of [-1, 1]) {
    moule(a, miroir(PONTON, c), 0.075, 0.17, 0.045, F, leger); moule(a, miroir(enfler(PONTON, 0.012, 0.55, -0.07), c), 0.12, 0.065, 0.02, NOIR, leger);
    moule(a, miroir([[0.45, -0.36], [0.58, -0.4], [0.64, -0.3], [0.655, 0.05], [0.62, 0.24], [0.5, 0.22], [0.44, 0]], c), 0.225, 0.045, 0.02, A, leger);
    numero(a, l.numero, pose([c * 0.722, 0.153, -0.06], [0, c * (Math.PI / 2), 0]), 0.055, 0xf4f2ea);
  }
  moule(a, ARRIERE, 0.13, 0.15, 0.03, NOIR, leger, 0.3); moule(a, [[-0.56, 0.88], [-0.52, 0.955], [0, 0.985], [0.52, 0.955], [0.56, 0.88], [0, 0.9]], 0.26, 0.04, 0.018, F, leger); for (const c of [-1, 1]) a.tube([c * 0.28, 0.09, 0.68], [c * 0.4, 0.19, 0.9], 0.016, TUBE);
  // Protège-colonne et sa plaque de numéro, colonne, réservoir entre les jambes
  plaque(a, [[-0.15, 0.17], [-0.17, 0.05], [-0.13, -0.12], [-0.09, -0.2], [0.09, -0.2], [0.13, -0.12], [0.17, 0.05], [0.15, 0.17], [0, 0.205]], 0.03, F, pose([0, 0.37, -0.46], [0.42, 0, 0]), leger);
  a.boite([0.21, 0.19, 0.012], [0, 0.369, -0.481], 0xf4f2ea, [0.42, 0, 0]); numero(a, l.numero, pose([0, 0.374, -0.49], [0, Math.PI, 0]).multiply(pose([0, 0, 0], [-0.42, 0, 0])), 0.125, 0x15171b);
  a.tube([0, 0.1, -0.58], VOLANT.toArray() as P3, 0.012, TUBE).galet([0.2, 0.18, 0.2], [0, 0.16, -0.33], 0xd9d6cc, [0, 0, 0], 0.03).rouleau(0.03, 0.03, [0, 0.262, -0.33], NOIR, 10);
  // Baquet : coque d'une pièce, flancs échancrés qui remontent jusqu'aux épaules
  a.galet([0.38, 0.04, 0.36], [0, 0.112, 0.14], 0x26282d, [0.12, 0, 0], 0.018).galet([0.38, 0.52, 0.04], [0, 0.37, 0.435], 0x26282d, [0.36, 0, 0], 0.018);
  // Contour en (z, y) : la plaque tourne d'un quart de tour, son x devient −z.
  for (const c of [-1, 1]) plaque(a, [[0.03, 0.085], [0.04, 0.2], [-0.1, 0.25], [-0.24, 0.31], [-0.4, 0.5], [-0.5, 0.63], [-0.56, 0.6], [-0.47, 0.38], [-0.34, 0.12], [-0.2, 0.075]], 0.03, NOIR, pose([c * 0.2, 0, 0], [0, Math.PI / 2, 0]), leger);
  if (course) moteurCourse(a);
  else {
    // Moteur à droite du siège : bloc à ailettes, lanceur, filtre, échappement couché derrière ; couronne sur l'essieu.
    a.galet([0.24, 0.24, 0.26], [0.4, 0.24, 0.32], FONTE, [0, 0, 0], 0.03).rouleau(0.115, 0.08, [0.55, 0.27, 0.32], 0xb63a2e, 16).rouleau(0.05, 0.02, [0.595, 0.27, 0.32], NOIR, 10).galet([0.17, 0.12, 0.18], [0.38, 0.42, 0.34], NOIR, [0, 0, 0], 0.03); for (let i = 0; i < 4; i++) a.boite([0.2, 0.012, 0.2], [0.36, 0.2 + i * 0.045, 0.52], 0x7c828a);
    a.tube([0.34, 0.26, 0.6], [0.2, 0.25, 0.72], 0.022, 0x9b8f84).ajouter(new THREE.CylinderGeometry(0.062, 0.062, 0.4, 12), 0xa9adb3, pose([-0.02, 0.26, 0.75], [0, 0, Math.PI / 2])).tube([-0.21, 0.26, 0.75], [-0.29, 0.25, 0.79], 0.018, 0x5d6168);
  }
  a.rouleau(0.022, VOIE * 2 - 0.12, [0, R, AXE_AR], TUBE, 8).rouleau(0.09, 0.012, [0.22, R, AXE_AR], 0x3a3d43, 18).rouleau(0.085, 0.014, [-0.2, R, AXE_AR], 0xa4abb6, 18);
  // Arceau d'appui-tête bas et attache du feu
  a.tube([-0.2, 0.2, 0.72], [-0.16, 0.6, 0.56], 0.014, TUBE).tube([0.2, 0.2, 0.72], [0.16, 0.6, 0.56], 0.014, TUBE).tube([-0.16, 0.6, 0.56], [0.16, 0.6, 0.56], 0.014, TUBE);
  // Jambes : elles restent visibles en vue casque.
  for (const c of [-1, 1]) { const h: P3 = [c * 0.1, 0.19, 0.12], g: P3 = [c * 0.2, 0.36, -0.29], p: P3 = [c * 0.17, 0.15, -0.63]; a.tube(h, g, 0.085, l.tenue, 0.064, 10).bille(0.066, g, l.tenue).tube(g, p, 0.06, l.tenue, 0.044, 10).galet([0.09, 0.09, 0.24], [p[0], p[1] + 0.02, p[2] - 0.06], SEMELLE, [0.5, 0, 0], 0.03); }
  return a.geometrie();
}
/** Buste, caché en vue casque : combinaison, col, empiècements de couleur aux épaules et ceinture. */
function pilote(l: LivreeKart): THREE.BufferGeometry {
  const a = new Atelier();
  a.tube([0, 0.17, 0.2], [0, 0.42, 0.3], 0.15, l.tenue, 0.17, 14).tube([0, 0.42, 0.3], [0, 0.66, 0.335], 0.17, l.tenue, 0.13, 14).bille(0.13, [0, 0.66, 0.33], l.tenue, [1.5, 0.6, 0.85]).tube([0, 0.68, 0.33], [0, 0.78, 0.325], 0.062, NOIR);
  for (const c of [-1, 1]) a.bille(0.074, [c * 0.165, 0.672, 0.325], l.accent, [1.05, 0.72, 1.02]); a.tube([0, 0.5, 0.311], [0, 0.545, 0.32], 0.1665, l.accent, 0.1575, 14).ajouter(new THREE.TorusGeometry(0.072, 0.02, 6, 14), l.tenue, pose([0, 0.735, 0.328], [Math.PI / 2, 0, 0]));
  return a.geometrie();
}
/** Casque vu de loin : une coque et sa visière. */
const casqueLoin = (c: number) => garde(`casqueLoin${c}`, () => new Atelier().bille(0.14, [0, 0, 0], c, [0.9, 1, 1.08]).bille(0.128, [0, 0.012, -0.03], 0x1a5fd8, [0.9, 0.42, 1.0]).geometrie());
function roueKart(l: number): THREE.BufferGeometry {
  const a = new Atelier();
  a.ajouter(new THREE.LatheGeometry([[0.066, -l / 2], [0.108, -l / 2], [R - 0.008, -l / 2 + 0.012], [R, -l / 2 + 0.03], [R, l / 2 - 0.03], [R - 0.008, l / 2 - 0.012], [0.108, l / 2], [0.066, l / 2]].map(([r, y]) => new THREE.Vector2(r, y)), 20), GOMME, new THREE.Matrix4().makeRotationZ(Math.PI / 2));
  a.rouleau(0.07, l * 0.8, [0, 0, 0], 0x9aa0a8, 14).rouleau(0.03, l * 0.92, [0, 0, 0], 0x4c5158, 8); for (let i = 0; i < 3; i++) { const t = (i / 3) * Math.PI * 2; a.rouleau(0.009, l * 0.86, [0, Math.cos(t) * 0.05, Math.sin(t) * 0.05], 0x33373d, 6); }
  return a.geometrie();
}
function volant(): THREE.BufferGeometry {
  const a = new Atelier(); a.ajouter(new THREE.TorusGeometry(RAYON, 0.014, 8, 28), NOIR).ajouter(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), 0x3a3d43, new THREE.Matrix4().makeRotationX(Math.PI / 2)); for (const t of [0, Math.PI, -Math.PI / 2]) a.tube([Math.cos(t) * 0.02, Math.sin(t) * 0.02, 0], [Math.cos(t) * RAYON, Math.sin(t) * RAYON, 0], 0.009, 0x8a9098, 0.009, 6);
  return a.geometrie();
}
/** Os modelé le long de −z depuis l'origine. */
const os = (l: number, r0: number, r1: number, c: number) => new Atelier().tube([0, 0, 0], [0, 0, -l], r0, c, r1, 9).bille(r0, [0, 0, 0], c).geometrie();

const CACHE = new Map<string, THREE.BufferGeometry>();
const garde = (k: string, f: () => THREE.BufferGeometry) => { let g = CACHE.get(k); if (!g) { g = f(); g.userData.partage = true; CACHE.set(k, g); } return g; };
/** Kart au repos, sans pilote ni bras : un seul maillage, pour les rangées des stands. */
export function geoKartRepos(rang: number): THREE.BufferGeometry {
  return garde(`repos${rang}`, () => {
    const l = LIVREES_KART[rang % LIVREES_KART.length], P: [THREE.BufferGeometry, THREE.Matrix4][] = [[chassis({ ...l, tenue: NOIR }, true), new THREE.Matrix4()], [garde("volant", volant), pose(VOLANT.toArray() as P3, [-INCLI, 0, 0])]];
    for (const c of [-1, 1]) P.push([garde("avant", () => roueKart(0.12)), pose([c * VOIE, R, AXE_AV])], [garde("arriere", () => roueKart(0.19)), pose([c * VOIE, R, AXE_AR])]);
    const s: Record<string, number[]> = { position: [], normal: [], color: [] };
    for (const [g, m] of P) { const q = g.clone().applyMatrix4(m), h = q.index ? q.toNonIndexed() : q; for (const k in s) for (const v of h.getAttribute(k).array) s[k].push(v); }
    const g = new THREE.BufferGeometry(); for (const k in s) g.setAttribute(k, new THREE.Float32BufferAttribute(s[k], 3)); return g;
  });
}

/** Pose d'un kart à montrer, celui du joueur comme les autres. */
export interface PoseKart { braquage: number; tour: number; freine: boolean; interieur: boolean }
/** Kart complet et articulé. */
export class CorpsKart {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  private buste: THREE.Mesh; private roues: { pivot: THREE.Group; roue: THREE.Mesh; avant: boolean }[] = []; private volant = new THREE.Group(); private feu: THREE.Mesh; private eclat: THREE.Mesh;
  private bras: { c: number; haut: THREE.Mesh; bas: THREE.Mesh; main: THREE.Mesh }[] = []; private angle = NaN; private m = new THREE.Matrix4(); private rang: number; private course: boolean; private leger = false;
  private tete: THREE.Mesh; private casques: [THREE.BufferGeometry, THREE.BufferGeometry];
  /** `joueur` : casque tout blanc, comme dans les autres véhicules ; sinon mêmes casques aux couleurs de la livrée. */
  constructor(rang: number, joueur = false, course = false) {
    this.course = course; const k = this.rang = rang % LIVREES_KART.length, l = LIVREES_KART[k], maille = (g: THREE.BufferGeometry, p: THREE.Object3D = this.groupe) => { const o = new THREE.Mesh(g, MAT); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    maille(garde(`chassis${course ? "125-" : ""}${k}`, () => chassis(l, false, course))); this.buste = maille(garde(`pilote${k}`, () => pilote(l)));
    this.casques = [joueur ? geoCasque() : geoCasque(l.casque, l.accent, l.fond), casqueLoin(joueur ? 0xf3f5f7 : l.casque)]; this.tete = maille(this.casques[0]); this.tete.material = matiereMoto(); this.tete.position.set(...TETE); this.tete.rotation.x = -0.06;
    for (const [z, avant] of [[AXE_AV, true], [AXE_AR, false]] as const) for (const c of [-1, 1]) { const pivot = new THREE.Group(); pivot.position.set(c * VOIE, R, z); this.groupe.add(pivot); this.roues.push({ pivot, avant, roue: maille(garde(avant ? "avant" : "arriere", () => roueKart(avant ? 0.12 : 0.19)), pivot) }); }
    this.volant.position.copy(VOLANT); this.volant.rotation.x = -INCLI; this.groupe.add(this.volant); maille(garde("volant", volant), this.volant);
    this.feu = new THREE.Mesh(garde("feu", () => new THREE.BoxGeometry(0.16, 0.035, 0.02)), STOP_ETEINT); this.feu.position.set(0, 0.6, 0.578); this.eclat = new THREE.Mesh(garde("eclat", () => geoStop([new THREE.Vector3(0, 0.6, 0.6)])), STOP_HALO); this.eclat.visible = false; this.groupe.add(this.feu, this.eclat);
    for (const c of [-1, 1]) this.bras.push({ c, haut: maille(garde(`haut${k}`, () => os(BRAS, 0.062, 0.048, l.tenue))), bas: maille(geoAvantBras(l.tenue)), main: maille(geoGant(true)) });
    for (const b of this.bras) { b.main.material = b.bas.material = matiereMoto(); b.main.scale.x = b.c; }
    this.poser({ braquage: 0, tour: 0, freine: false, interieur: false });
  }
  /** Au loin : châssis simplifié et plus d'ombre portée. */
  alleger(oui: boolean) {
    if (oui === this.leger) return; this.leger = oui; const k = this.rang;
    (this.groupe.children[0] as THREE.Mesh).geometry = oui ? garde(`leger${k}`, () => chassis(LIVREES_KART[k], true)) : garde(`chassis${this.course ? "125-" : ""}${k}`, () => chassis(LIVREES_KART[k], false, this.course));
    this.tete.geometry = this.casques[oui ? 1 : 0]; this.tete.material = oui ? MAT : matiereMoto();
    this.groupe.traverse((o) => { if (o !== this.feu) o.castShadow = !oui; });
  }
  poser(p: PoseKart) {
    this.buste.visible = this.tete.visible = !p.interieur; this.feu.material = p.freine ? STOP : STOP_ETEINT; this.eclat.visible = p.freine;
    for (const r of this.roues) { r.roue.rotation.x = -p.tour; if (r.avant) r.pivot.rotation.y = -p.braquage; }
    // Direction très directe : un peu plus d'un quart de tour de volant d'une butée à l'autre.
    const a = -p.braquage * 2.2; if (Math.abs(a - this.angle) < 0.004) return; this.angle = a;
    this.volant.children[0].rotation.z = a; this.m.makeRotationX(-INCLI).setPosition(VOLANT); const Z = new THREE.Vector3(0, 0, -1);
    for (const b of this.bras) {
      const q = poseBras(this.m, RAYON, new THREE.Vector3(b.c * EPAULE[0], EPAULE[1], EPAULE[2]), b.c, a, -INCLI);
      b.main.position.copy(q.main); b.main.quaternion.copy(q.rotation);
      b.haut.position.copy(q.epaule); b.haut.quaternion.setFromUnitVectors(Z, q.coude.clone().sub(q.epaule).normalize()); b.haut.scale.z = q.etire;
      b.bas.position.copy(q.coude); b.bas.quaternion.setFromUnitVectors(Z, q.poignet.clone().sub(q.coude).normalize()); b.bas.scale.z = q.etire;
    }
  }
}

/** Kart du joueur : même interface que `ModeleVoiture`. Ses pare-chocs encaissent tout, rien ne plie ni ne se détache. */
export class ModeleKart implements ModeleAuto {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  temps = 0; readonly airbags = null;
  racine = new THREE.Group(); repereCaisse = new THREE.Group(); corpsMesh: THREE.Mesh; flammes: FlammesEchappement | null = null; gyrophares = null; lance = null; feuxVivants = 15; occupants: THREE.Object3D[] = [];
  private corps: CorpsKart;
  constructor(v: Voiture, rang = 0) {
    this.corps = new CorpsKart(rang, true, v.fiche.rapports.length > 1); this.repereCaisse.add(this.corps.groupe); this.repereCaisse.rotation.order = "YXZ"; this.racine.add(this.repereCaisse); this.corpsMesh = this.corps.groupe.children[0] as THREE.Mesh;
    // Vue casque basse, les yeux juste derrière la visière ; vue avant au ras du bouclier.
    Object.assign(this.repereCaisse.userData, { hauteur: v.fiche.visuel.hauteur, oeil: [0, TETE[1] + 0.01, TETE[2] - 0.1], capot: [0, 0.6, -0.8] });
  }
  readonly cabosse = false; readonly rayures = new Rayures(2, 1.3); rayer() {} deformer() {} racler() {} pulveriser() {} detacherRoue() {} casserAileron() {} appliquerVitres() {} clignoter() {} taxiOccupe() {} transporter() {} retirerPiece() {} reparer() {} montrerDegats() {} liberer() {}
  pieces() { return []; }
  suivre(v: Voiture, freine: boolean, interieur: boolean) {
    const c = this.repereCaisse; this.racine.position.set(v.x, v.y, v.z); c.rotation.set(v.tangage, -v.cap, -v.roulis); c.position.set(0, -v.fiche.cgHauteur, 0).applyEuler(c.rotation);
    this.corps.poser({ braquage: v.braquage, tour: v.roues[2].tour, freine, interieur });
  }
}

/** Les autres karts : un modèle par pilote, construit à raison d'un par image. */
export class VueKarts {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private l: { k: CorpsKart; livree: number }[] = []; private scene: THREE.Scene;
  constructor(scene: THREE.Scene) { this.scene = scene; }
  vider() { for (const q of this.l) this.scene.remove(q.k.groupe); this.l.length = 0; }
  suivre(t: TraficKarts, x: number, z: number) {
    const n = t.pilotes.length; while (this.l.length > n) this.scene.remove(this.l.pop()!.k.groupe);
    // Personne ne porte la livrée du joueur.
    const livree = (i: number) => (i >= t.livreeJoueur ? i + 1 : i) % LIVREES_KART.length; if (this.l.length < n) { const i = this.l.length, k = new CorpsKart(livree(i)); k.groupe.rotation.order = "YXZ"; this.scene.add(k.groupe); this.l.push({ k, livree: livree(i) }); }
    this.l.forEach((q, i) => {
      const v = t.pilotes[i].v, g = q.k.groupe; if (q.livree !== livree(i)) { this.scene.remove(g); const k = new CorpsKart(livree(i)); k.groupe.rotation.order = "YXZ"; this.scene.add(k.groupe); this.l[i] = { k, livree: livree(i) }; return; }
      const d = Math.hypot(v.x - x, v.z - z); g.visible = d < 380; if (!g.visible) return; q.k.alleger(d > 35);
      g.rotation.set(v.tangage, -v.cap, -v.roulis); g.position.set(0, -v.fiche.cgHauteur, 0).applyEuler(g.rotation); g.position.x += v.x; g.position.y += v.y; g.position.z += v.z;
      q.k.poser({ braquage: v.braquage, tour: v.roues[2].tour, freine: t.usagers[i].freine, interieur: false });
    });
  }
}
