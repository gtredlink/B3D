// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Matières des voitures : peinture vernie, verre teinté, chrome, plastiques et gomme, réglées pour la carte d'environnement de la scène. */
import * as THREE from "three";
import { rayable } from "./rayures.ts";
import { deuxFaces } from "./variantes.ts";

/** Palette : une colonne par matière opaque. Rouge = vernis, vert = rugosité, bleu = métal. */
const REGLAGES: [number, number, number][] = [
  [1, 0.36, 0.42],   // peinture métallisée vernie
  [1, 0.16, 0.0],    // laque noire
  [0, 0.78, 0.0],    // plastique grainé
  [0, 0.07, 1.0],    // chrome
  [0, 0.93, 0.0],    // gomme
  [0.6, 0.3, 0.9],   // alliage de jante
  [0, 1.0, 0.0],     // tissu, moquette
  [0, 0.48, 0.75],   // fonte, acier brossé
];
const palette = (() => {
  const d = new Uint8Array(8 * 4);
  REGLAGES.forEach(([v, r, m], i) => { d[i * 4] = v * 255; d[i * 4 + 1] = r * 255; d[i * 4 + 2] = m * 255; d[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(d, 8, 1, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();
/** Abscisse de texture d'une matière dans la palette. */
export const uPalette = (m: number) => (m + 0.5) / 8;

/** Tout ce qui est opaque : la matière vient de la palette, la teinte des couleurs de sommet. */
export const OPAQUE = rayable(new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness: 1, metalness: 1, roughnessMap: palette, metalnessMap: palette,
  clearcoat: 1, clearcoatMap: palette, clearcoatRoughness: 0.06, envMapIntensity: 1.1,
}));
/** Envers de la tôle, vu par les vitres et les ouvrants arrachés (reculé en profondeur pour ne jamais traverser la tôle froissée). */
export const ENVERS = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.95, metalness: 0, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
/** Vu de l'intérieur, on regarde la route et non la vitre : elle s'efface presque ; de dehors, elle garde ses reflets et assombrit l'habitacle comme en vrai. */
const VITRE_DEHORS = 1.7;
const ecouteursVitres = new Set<(dedans: boolean, opacity: number) => void>();
let vitresDedans = false;
export function enregistrerVitre(cb: (dedans: boolean, opacity: number) => void) {
  ecouteursVitres.add(cb);
  cb(vitresDedans, VERRE.opacity);
  return () => { ecouteursVitres.delete(cb); };
}
export function eclaircirVitres(dedans: boolean) {
  vitresDedans = dedans;
  VERRE.opacity = dedans ? 0.3 : VITRE_DEHORS;
  for (const cb of ecouteursVitres) cb(dedans, VERRE.opacity);
}
/** Vitrage : teinte et opacité par sommet (une vitre étoilée blanchit, une vitre brisée disparaît). */
export const VERRE = deuxFaces(new THREE.MeshPhysicalMaterial({
  vertexColors: true, transparent: true, opacity: VITRE_DEHORS, roughness: 0.07, metalness: 0, envMapIntensity: 1.15, depthWrite: false, side: THREE.DoubleSide,
  specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.06,
}));

/** Feux arrière : sombres au repos, vifs au freinage ; la nuit relève le repos (feux de position), toujours bien au-dessous du stop. */
export const FEU = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0.66, 0.66, 0.66) }), STOP = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 2, 1.8), toneMapped: false });
/** Éclat du freinage (`feuxStop.ts`) : visible en plein jour, plus large la nuit. */
export const STOP_HALO = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
/** Appel de phares ou pleins phares d'un autre joueur : éclat blanc, visible en plein jour. */
export const APPEL_HALO = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
/** Teinte réservée au troisième feu dessiné par un portrait : rouge sombre au repos, il ne s'allume qu'au freinage. */
export const TROISIEME = 0x3d0c0f;
/** Projecteurs et feux de jour. */
export const PHARE = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xf0f5fc });
export const CLIGNO_ETEINT = new THREE.MeshBasicMaterial({ color: 0xb86614 }), CLIGNO_ALLUME = new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false });

/** Optiques sans courant : verre terne, de jour comme de nuit. */
export const PHARE_MORT = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x565b63 }), FEU_MORT = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x4a4a4a });
const VACILLE = 650;
/** Feux d'un véhicule, un bit par coin (avant gauche 1, avant droit 2, arrière gauche 4, arrière droit 8) : seuls ceux qu'un choc a touchés vacillent puis s'éteignent, jusqu'à la réparation. */
export class CircuitFeux {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private coupures = [0, 0, 0, 0];
  casses = 0;
  casser(zones: number, t = performance.now()) { for (let i = 0; i < 4; i++) if (zones & (1 << i) && !this.coupures[i]) this.coupures[i] = Math.max(1, t); this.casses |= zones; }
  retablir() { this.coupures.fill(0); this.casses = 0; }
  /** Coins éclairés en ce moment (15 = tous). */
  vivants(t = performance.now()) {
    if (!this.casses) return 15;
    let m = 0;
    for (let i = 0; i < 4; i++) { const c = this.coupures[i], age = t - c; if (!c || (age < VACILLE && (age % 170) > 60 + age * 0.12)) m |= 1 << i; }
    return m;
  }
}
/** Range les triangles d'un maillage par coin du véhicule, sans les déplacer : chaque coin peut alors avoir sa matière. */
function decouperParCoin(g: THREE.BufferGeometry) {
  if (g.userData.coins) return;
  const p = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i);
  let debut = 0, avant = -1;
  for (let i = 0; i <= n; i += 3) {
    const c = i >= n ? -2 : (p.getZ(at(i)) + p.getZ(at(i + 1)) + p.getZ(at(i + 2)) > 0 ? 2 : 0) + (p.getX(at(i)) + p.getX(at(i + 1)) + p.getX(at(i + 2)) > 0 ? 1 : 0);
    if (c === avant) continue;
    if (avant >= 0) g.addGroup(debut, i - debut, avant);
    debut = i; avant = c;
  }
  g.userData.coins = true;
}
const RIEN = new THREE.MeshBasicMaterial({ visible: false });
/** Donne à un maillage de feux sa matière allumée, sauf aux coins éteints. `mort` absent : le coin disparaît (halos). `bout` : tout le maillage est à l'avant (0) ou à l'arrière (2). */
export function vestirFeux(m: THREE.Mesh, vivants: number, vif: THREE.Material, mort: THREE.Material = RIEN, bout?: 0 | 2) {
  if (vivants === 15) { m.material = vif; return; }
  decouperParCoin(m.geometry);
  m.material = [0, 1, 2, 3].map((i) => (vivants & (1 << (bout === undefined ? i : bout + (i & 1))) ? vif : mort));
}

/** La nuit, feux de position et projecteurs s'allument. */
export function eclairer(nuit: number) {
  FEU.toneMapped = nuit < 0.45; STOP_HALO.opacity = 0.5 + 0.5 * nuit;
  PHARE.color.setScalar(0.95 + 0.65 * nuit); PHARE.toneMapped = nuit < 0.25;
}

/** Aiguilles de compteur : lisibles de jour comme de nuit. */
export const AIGUILLE = new THREE.MeshBasicMaterial({ color: 0xff5a2c, fog: false, toneMapped: false });
export const AIGUILLE_JAUNE = new THREE.MeshBasicMaterial({ color: 0xffd21f, fog: false, toneMapped: false });
/** Tableau de bord éclairé : invisible de jour (aucun appel de dessin), il monte avec la nuit. */
export const TABLEAU = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
TABLEAU.visible = false;
/** Halos de phares et de feux, plus la tache de lumière devant : matière additive dosée par la nuit. */
export const HALO = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
HALO.visible = false;
/** Lueur du phare des motos, allumé de jour comme de nuit ; vue de l'avant seulement, elle ne gêne pas le pilote. */
export const HALO_MOTO = HALO.clone(); HALO_MOTO.visible = true; HALO_MOTO.side = THREE.BackSide; HALO_MOTO.opacity = 0.09;
// Optiques encastrées : la pointe du nez dépasse le plan de la lueur. Sa profondeur est avancée de 16 cm vers l'œil, sinon le nez y découpe une tache sombre.
HALO_MOTO.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvec4 pres = projectionMatrix * vec4(mvPosition.xyz * (1. - min(0.5, 0.16 / length(mvPosition.xyz))), 1.);\ngl_Position.z = pres.z / pres.w * gl_Position.w;"); };
HALO_MOTO.customProgramCacheKey = () => "halo-moto";
/** Feu arrière de moto : toujours allumé, le stop reste nettement plus vif. */
export const FEU_MOTO = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
let nuitCourante = -1;
export const nuitActuelle = () => Math.max(0, nuitCourante);
export function eclairerTout(nuit: number) {
  if (nuit === nuitCourante) return;
  nuitCourante = nuit;
  eclairer(nuit);
  TABLEAU.opacity = Math.min(1, nuit * 1.6); TABLEAU.visible = nuit > 0.02;
  HALO.opacity = nuit; HALO.visible = nuit > 0.02; HALO_MOTO.opacity = 0.09 + 0.91 * nuit;
}

/** Centre d'une optique et, quand on les connaît, sa demi-largeur et sa demi-hauteur. */
export type Optique = THREE.Vector3 & { l?: number; h?: number };
/** Halos posés sur les optiques réelles : centres des phares et des feux, à gauche et à droite. Une optique de taille connue rayonne à sa forme, bandeau compris. */
export function geoHalos(phares: Optique[], feux: Optique[], tache: number | null, rPhare = 0.24, rFeu = 0.15): THREE.BufferGeometry {
  const pos: number[] = [], coul: number[] = [], n = 14;
  const disque = (c: THREE.Vector3, a: [number, number, number], b: [number, number, number], t: [number, number, number]) => {
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      pos.push(c.x, c.y, c.z);
      for (const u of [t0, t1]) pos.push(c.x + a[0] * Math.cos(u) + b[0] * Math.sin(u), c.y + a[1] * Math.cos(u) + b[1] * Math.sin(u), c.z + a[2] * Math.cos(u) + b[2] * Math.sin(u));
      coul.push(...t, 0, 0, 0, 0, 0, 0);
    }
  };
  // Même surface éclairée qu'un halo rond ; le bord s'arrondit, le cœur suit l'optique.
  const forme = (c: Optique, t: [number, number, number], marge: number) => {
    const L = c.l!, h = c.h!, e = 0.85, pt = (u: number, x: number, y: number) => { const q = Math.cos(u), r = Math.sin(u); return [c.x + x * Math.sign(q) * Math.abs(q) ** e, c.y + y * Math.sign(r) * Math.abs(r) ** e, c.z]; }, vif = t.map((q) => q * 0.42);
    for (let i = 0; i < n; i++) {
      const u = (i / n) * Math.PI * 2, w = ((i + 1) / n) * Math.PI * 2, a = pt(u, L, h), b = pt(w, L, h), A = pt(u, L + marge, h + marge), B = pt(w, L + marge, h + marge);
      pos.push(c.x, c.y, c.z, ...a, ...b, ...a, ...A, ...B, ...a, ...B, ...b); coul.push(...t, ...vif, ...vif, ...vif, 0, 0, 0, 0, 0, 0, ...vif, 0, 0, 0, ...vif);
    }
  };
  for (const p of phares) if (p.l) forme(p, [0.8, 0.76, 0.62], rPhare * 0.7); else disque(p, [rPhare, 0, 0], [0, rPhare, 0], [1, 0.95, 0.78]);
  for (const p of feux) if (p.l) forme(p, [0.6, 0.04, 0.024], rFeu); else disque(p, [rFeu * 1.6, 0, 0], [0, rFeu * 1.2, 0], [0.75, 0.05, 0.03]);
  if (tache !== null) disque(new THREE.Vector3(0, 0.07, tache - 4.6), [3.6, 0, 0], [0, 0, 5.4], [0.42, 0.39, 0.30]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(coul, 3));
  return g;
}

/** Optiques d'une géométrie, une par côté (x < 0, x > 0), décalées de `avance` en z. Médianes et non moyennes : un antibrouillard ou un catadioptre isolé ne déplace ni n'étire le halo du feu principal. */
export function centres(g: THREE.BufferGeometry | null, avance: number): Optique[] {
  if (!g) return [];
  const p = g.getAttribute("position"), milieu = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1];
  return [-1, 1].flatMap((cote) => {
    const rang: number[] = []; for (let i = 0; i < p.count; i++) if (p.getX(i) < 0 === cote < 0) rang.push(i);
    if (!rang.length) return [];
    const [x, y, z] = [0, 1, 2].map((a) => milieu(rang.map((i) => p.getComponent(i, a)))), etendue = (a: number, c: number) => 1.7 * milieu(rang.map((i) => Math.abs(p.getComponent(i, a) - c)));
    return [Object.assign(new THREE.Vector3(x, y, z + avance), { l: Math.min(0.34, Math.max(0.03, etendue(0, x))), h: Math.min(0.12, Math.max(0.025, etendue(1, y))) })];
  });
}
