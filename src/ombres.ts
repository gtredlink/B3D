// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ombres de contact réalistes (ambient occlusion + taches sombres sous chaque pneu)
 * pour ancrer visuellement la moto, la voiture et la circulation sur le sol.
 */
import * as THREE from "three";
import { limiterArbres } from "./retroviseurs.ts";
import { borne } from "./physique/maths.ts";
import { COUCHES } from "./retroviseurs.ts";

/** Calque des objets qui n'existent que dans les ombres portées. */
export const OMBRE_SEULE = 3;
/**
 * Range les ombres par tuile : un objet dont `userData.tuile` vaut `i` n'est dessiné que dans la tuile `i` (0 : la proche ; 1 : la lointaine
 * d'Ultra). Un objet sans tuile suit la règle ordinaire. Ouvre aussi à cette lumière le calque `OMBRE_SEULE` et
 * les couches des petits éléments : dès qu'elle en a un à elle, three.js n'écoute plus ceux de la caméra du joueur.
 */
export function parTuile(ombre: THREE.LightShadow) {
  const o = ombre as THREE.LightShadow & { getFrustum(i?: number): THREE.Frustum }, n = ombre.getViewportCount(); ombre.camera.layers.enable(OMBRE_SEULE); for (const c of COUCHES) ombre.camera.layers.enable(c);
  // Un objet à part, jamais la méthode des `Frustum` : la remplacer empêche le navigateur d'optimiser le tri de toute l'image.
  const tuiles = Array.from({ length: n }, (_, i) => { const f = o.getFrustum(i); return { intersectsObject: (m: THREE.Object3D) => { const t = m.userData.tuile as number | undefined; return t === undefined ? f.intersectsObject(m) : t === i; } } as unknown as THREE.Frustum; });
  o.getFrustum = (i?: number) => tuiles[i ?? 0];
}

let texVoitureCache: THREE.CanvasTexture | null = null;
let texMotoCache: THREE.CanvasTexture | null = null;

function creerTexture(largeur: number, hauteur: number, peindre: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = largeur;
  c.height = hauteur;
  const ctx = c.getContext("2d")!;
  peindre(ctx, largeur, hauteur);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function ovaleDoux(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, alphaCoeur: number, rgb = "6,9,16") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1.0);
  g.addColorStop(0.0, `rgba(${rgb},${alphaCoeur})`);
  g.addColorStop(0.58, `rgba(${rgb},${(alphaCoeur * 0.62).toFixed(3)})`);
  g.addColorStop(1.0, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function textureOmbreVoiture(): THREE.CanvasTexture {
  if (texVoitureCache) return texVoitureCache;
  texVoitureCache = creerTexture(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Grande occlusion ambiante sous le châssis
    ovaleDoux(ctx, w * 0.5, h * 0.5, w * 0.49, h * 0.48, 0.72, "8,12,20");
    // 4 taches de contact plus marquées sous les pneus
    const xs = [w * 0.22, w * 0.78];
    const ys = [h * 0.23, h * 0.77];
    for (const x of xs) for (const y of ys) ovaleDoux(ctx, x, y, w * 0.17, h * 0.12, 0.90, "4,6,12");
  });
  return texVoitureCache;
}

export function textureOmbreMoto(): THREE.CanvasTexture {
  if (texMotoCache) return texMotoCache;
  texMotoCache = creerTexture(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Ombre centrale étroite (moteur + pilote)
    ovaleDoux(ctx, w * 0.5, h * 0.5, w * 0.40, h * 0.46, 0.64, "8,12,20");
    // Contact net pneu avant & pneu arrière
    ovaleDoux(ctx, w * 0.5, h * 0.22, w * 0.22, h * 0.15, 0.92, "4,6,12");
    ovaleDoux(ctx, w * 0.5, h * 0.78, w * 0.24, h * 0.15, 0.92, "4,6,12");
  });
  return texMotoCache;
}

let texFeuillageCache: THREE.DataTexture | null = null;
/** Tache ronde à bord doux et légèrement irrégulier, sans canevas (utilisable hors navigateur). */
function textureOmbreFeuillage(): THREE.DataTexture {
  if (texFeuillageCache) return texFeuillageCache;
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, a = Math.atan2(y, x), r = Math.hypot(x, y) / (0.9 + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 9));
    const bord = borne((1 - r) / 0.42, 0, 1), k = (j * n + i) * 4;
    d[k] = 8; d[k + 1] = 12; d[k + 2] = 18; d[k + 3] = 255 * bord * bord * (3 - 2 * bord) * (0.78 + 0.22 * borne(1 - r * 1.6, 0, 1));
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (texFeuillageCache = t);
}
/** Disque d'ombre posé à plat, partagé par tous les arbres : la carte d'ombres du soleil ne couvre que les abords du véhicule. */
const geoOmbreSol = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
let matOmbreSol: THREE.MeshBasicMaterial | null = null;
const HAUT = new THREE.Vector3(0, 1, 0);
/** Ombre au pied d'un arbre : `rayon` de la couronne, normale du sol (nx, 1, nz). */
export function placerOmbreSol(x: number, y: number, z: number, rayon: number, nx = 0, nz = 0): THREE.Matrix4 {
  const n = new THREE.Vector3(nx, 1, nz).normalize();
  return new THREE.Matrix4().compose(new THREE.Vector3(x + n.x * 0.07, y + n.y * 0.07, z + n.z * 0.07), new THREE.Quaternion().setFromUnitVectors(HAUT, n), new THREE.Vector3(rayon, 1, rayon));
}
export function semerOmbresSol(matrices: THREE.Matrix4[]): THREE.InstancedMesh {
  matOmbreSol ??= limiterArbres(new THREE.MeshBasicMaterial({ map: textureOmbreFeuillage(), transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const im = new THREE.InstancedMesh(geoOmbreSol, matOmbreSol, matrices.length);
  matrices.forEach((m, i) => im.setMatrixAt(i, m));
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.renderOrder = 1;
  return im;
}
/** Taches d'ombre déplacées à chaque image (bêtes), même matière que celles des arbres. */
export function ombresSolMobiles(max: number): THREE.InstancedMesh { const im = semerOmbresSol(Array.from({ length: max }, () => new THREE.Matrix4())); im.count = 0; im.visible = false; im.frustumCulled = false; return im; }
const eOmbre = new THREE.Euler(0, 0, 0, "YXZ"), qOmbre = new THREE.Quaternion(), pOmbre = new THREE.Vector3(), tOmbre = new THREE.Vector3(), mOmbre = new THREE.Matrix4();
/** Tache ovale en (x, y, z) : demi-longueur dans le sens de `cap`, demi-largeur, pente du sol. */
export function placerOmbre(im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, long: number, large: number, cap: number, pente: number) {
  im.setMatrixAt(i, mOmbre.compose(pOmbre.set(x, y + 0.06, z), qOmbre.setFromEuler(eOmbre.set(pente, -cap, 0, "YXZ")), tOmbre.set(large, 1, long)));
}
/** Rayon de la couronne d'un arbre, vu du dessus. */
export function rayonCouronne(g: THREE.BufferGeometry): number {
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!;
  return Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z);
}

export class OmbreContact {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private baseL = 1;
  private baseP = 1;

  constructor(type: "moto" | "voiture", largeur: number, longueur: number) {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: type === "moto" ? textureOmbreMoto() : textureOmbreVoiture(),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    this.mesh.rotation.order = "YXZ";
    this.reglerTaille(largeur, longueur);
  }

  reglerTaille(largeur: number, longueur: number) {
    this.baseL = largeur;
    this.baseP = longueur;
    this.mesh.scale.set(largeur, 1, longueur);
  }

  suivre(
    x: number,
    z: number,
    cap: number,
    solY: number,
    degagement: number,
    penteLong: number,
    devers: number,
    roulis: number,
    estPluie: boolean,
  ) {
    // Léger décalage latéral dans le sens de l'inclinaison à moto
    const decLat = Math.sin(roulis) * 0.22;
    this.mesh.position.set(
      x + Math.cos(cap) * decLat,
      solY + 0.024,
      z + Math.sin(cap) * decLat,
    );
    this.mesh.rotation.set(penteLong, -cap, -devers);

    // Quand le véhicule s'élève (saut / wheeling), l'ombre s'élargit légèrement et s'estompe
    const d = Math.max(0, degagement);
    const kTaille = 1 + Math.min(0.45, d * 0.25);
    this.mesh.scale.set(this.baseL * kTaille, 1, this.baseP * kTaille);
    const opBase = estPluie ? 0.78 : 0.94;
    this.mesh.material.opacity = borne(opBase * Math.exp(-d * 0.65), 0.12, opBase);
  }
}

export function creerOmbreUsager(largeur: number, longueur: number, moto = false): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(largeur, longueur).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: moto ? textureOmbreMoto() : textureOmbreVoiture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.024;
  m.renderOrder = 2;
  return m;
}
