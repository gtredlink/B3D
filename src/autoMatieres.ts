/** Matières des voitures : peinture vernie, verre teinté, chrome, plastiques et gomme, réglées pour la carte d'environnement de la scène. */
import * as THREE from "three";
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
export const OPAQUE = new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness: 1, metalness: 1, roughnessMap: palette, metalnessMap: palette,
  clearcoat: 1, clearcoatMap: palette, clearcoatRoughness: 0.06, envMapIntensity: 1.1,
});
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
/** Ombre des vitres : pleine comme celle de la tôle, sauf là où la vitre est brisée (transparente au sommet). */
const OMBRE_VITRE = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
OMBRE_VITRE.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 color; varying float vPlein;\nvoid main() {\n  vPlein = color.a;");
  s.fragmentShader = s.fragmentShader.replace("void main() {", "varying float vPlein;\nvoid main() {\n  if (vPlein < 0.05) discard;");
};
/** Sans elle, le soleil traverse l'habitacle et l'ombre au sol est creuse au milieu. */
const PLANCHER = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), PLANCHER_OMBRE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
PLANCHER.userData.partage = true;
/** Plancher plein, invisible : il ne sert qu'à l'ombre, que les passages de roue et les bas de caisse laisseraient trouée. Même règle pour toute voiture ; `etroit` : ailes séparées de la caisse. */
export function plancherOmbre(largeur: number, longueur: number, etroit = false): THREE.Mesh {
  const m = new THREE.Mesh(PLANCHER, PLANCHER_OMBRE); m.name = "plancher d'ombre"; m.scale.set(largeur * (etroit ? 0.5 : 0.84), 1, longueur * 0.9); m.position.y = 0.3; m.castShadow = true; m.receiveShadow = false; return m;
}
export function ombrerVitre(m: THREE.Mesh) { m.castShadow = true; m.customDepthMaterial = OMBRE_VITRE; }

/** Feux arrière : sombres au repos, vifs au freinage ; la nuit relève le repos (feux de position). */
export const FEU = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb8b8b8 }), STOP = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff, toneMapped: false });
/** Projecteurs et feux de jour. */
export const PHARE = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xf0f5fc });
export const CLIGNO_ETEINT = new THREE.MeshBasicMaterial({ color: 0xb86614 }), CLIGNO_ALLUME = new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false });

/** Optiques sans courant : verre terne, de jour comme de nuit. */
export const PHARE_MORT = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x565b63 }), FEU_MORT = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x4a4a4a });
const VACILLE = 650;
/** Feux d'un véhicule, un bit par coin (avant gauche 1, avant droit 2, arrière gauche 4, arrière droit 8) : seuls ceux qu'un choc a touchés vacillent puis s'éteignent, jusqu'à la réparation. */
export class CircuitFeux {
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
  FEU.color.setScalar(0.74 + 0.42 * nuit); FEU.toneMapped = nuit < 0.45;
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

/** Halos posés sur les optiques réelles : centres des phares et des feux, à gauche et à droite. */
export function geoHalos(phares: THREE.Vector3[], feux: THREE.Vector3[], tache: number | null, rPhare = 0.24): THREE.BufferGeometry {
  const pos: number[] = [], coul: number[] = [], n = 14;
  const disque = (c: THREE.Vector3, a: [number, number, number], b: [number, number, number], t: [number, number, number]) => {
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      pos.push(c.x, c.y, c.z);
      for (const u of [t0, t1]) pos.push(c.x + a[0] * Math.cos(u) + b[0] * Math.sin(u), c.y + a[1] * Math.cos(u) + b[1] * Math.sin(u), c.z + a[2] * Math.cos(u) + b[2] * Math.sin(u));
      coul.push(...t, 0, 0, 0, 0, 0, 0);
    }
  };
  for (const p of phares) disque(p, [rPhare, 0, 0], [0, rPhare, 0], [1, 0.95, 0.78]);
  for (const p of feux) disque(p, [0.24, 0, 0], [0, 0.18, 0], [0.75, 0.05, 0.03]);
  if (tache !== null) disque(new THREE.Vector3(0, 0.07, tache - 4.6), [3.6, 0, 0], [0, 0, 5.4], [0.42, 0.39, 0.30]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(coul, 3));
  return g;
}

/** Centre des sommets d'une géométrie de chaque côté (x < 0, x > 0), décalé de `avance` en z. */
export function centres(g: THREE.BufferGeometry | null, avance: number): THREE.Vector3[] {
  if (!g) return [];
  const p = g.getAttribute("position"), s = [new THREE.Vector3(), new THREE.Vector3()], n = [0, 0];
  for (let i = 0; i < p.count; i++) { const k = p.getX(i) < 0 ? 0 : 1; s[k].x += p.getX(i); s[k].y += p.getY(i); s[k].z += p.getZ(i); n[k]++; }
  return s.filter((_, k) => n[k] > 0).map((v, k) => v.divideScalar(n[n[0] > 0 ? k : 1]).add(new THREE.Vector3(0, 0, avance)));
}
