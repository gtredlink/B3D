// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Vitres fissurées (verre feuilleté) et givrées en petits grains (verre trempé).
 * - Une seule texture partagée 512×512 générée au premier choc (zéro coût si intact).
 * - Aucune géométrie de fissure, zéro appel de dessin en plus sur le vitrage.
 */
import * as THREE from "three";
import { variante } from "./variantes.ts";
import { enregistrerVitre, VERRE } from "./autoMatieres.ts";
import type { EtatVitres, NomVitre } from "./degats.ts";

export const ORDRE_VITRES: readonly NomVitre[] = ["pareBrise", "lunette", "gauche", "droite"];
const TAILLE_ATLAS = 512;
const DEMI = 256;

let atlasPartage: THREE.DataTexture | null = null;
let matTraficPartage: THREE.MeshPhysicalMaterial | null = null;

function creerAlea(graine: number): () => number {
  let g = (Math.abs(Math.floor(graine * 7919 + 419)) % 2147483647) || 1;
  return () => {
    g = (g * 16807) % 2147483647;
    return g / 2147483647;
  };
}

/** Pose un pixel anti-aliasé (mode max sur l'alpha) dans un cadran 256×256 de l'atlas. */
function poserPixel(data: Uint8Array, ox: number, oy: number, x: number, y: number, a: number, r = 232, v = 244, b = 252) {
  if (x < 0 || x >= DEMI || y < 0 || y >= DEMI || a <= 0.004) return;
  const idx = ((oy + y) * TAILLE_ATLAS + (ox + x)) * 4;
  const alpha = Math.min(255, Math.round(a * 255));
  if (alpha > data[idx + 3]) {
    data[idx] = r;
    data[idx + 1] = v;
    data[idx + 2] = b;
    data[idx + 3] = alpha;
  }
}

/** Trace un segment fin anti-aliasé (largeur ~1 à 1,5 px). */
function tracerSegment(
  data: Uint8Array,
  ox: number,
  oy: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  epaisseur: number,
  alpha: number,
) {
  const dx = x1 - x0, dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-4) return;
  const r = Math.ceil(epaisseur + 1.5);
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - r));
  const maxX = Math.min(DEMI - 1, Math.ceil(Math.max(x0, x1) + r));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - r));
  const maxY = Math.min(DEMI - 1, Math.ceil(Math.max(y0, y1) + r));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
      const px = x0 + t * dx, py = y0 + t * dy;
      const d = Math.hypot(x - px, y - py);
      if (d < epaisseur + 1) {
        const cov = Math.max(0, Math.min(1, 1 - (d - epaisseur * 0.45) / (epaisseur * 0.55 + 0.85)));
        poserPixel(data, ox, oy, x, y, alpha * cov);
      }
    }
  }
}

/** Cadran (0, 0) : réseau fin tuilable sans couture de grains de verre trempé. */
function dessinerGrainsTrempe(data: Uint8Array, ox: number, oy: number) {
  const N = 26; // ~9,8 px par grain
  const alea = creerAlea(2026);
  const sx = new Float32Array(N * N);
  const sy = new Float32Array(N * N);
  const voile = new Float32Array(N * N);
  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      const i = gy * N + gx;
      sx[i] = gx + 0.16 + alea() * 0.68;
      sy[i] = gy + 0.16 + alea() * 0.68;
      voile[i] = 0.08 + alea() * 0.18;
    }
  }
  const invPas = N / DEMI;
  for (let y = 0; y < DEMI; y++) {
    const py = y * invPas;
    const cy = Math.floor(py);
    for (let x = 0; x < DEMI; x++) {
      const px = x * invPas;
      const cx = Math.floor(px);
      let d1 = 1e9, d2 = 1e9, cell = 0;
      for (let oy0 = -1; oy0 <= 1; oy0++) {
        const ny = (cy + oy0 + N) % N;
        for (let ox0 = -1; ox0 <= 1; ox0++) {
          const nx = (cx + ox0 + N) % N;
          const idx = ny * N + nx;
          let dx = sx[idx] - px;
          let dy = sy[idx] - py;
          if (dx > N * 0.5) dx -= N; else if (dx < -N * 0.5) dx += N;
          if (dy > N * 0.5) dy -= N; else if (dy < -N * 0.5) dy += N;
          const d2c = dx * dx + dy * dy;
          if (d2c < d1) { d2 = d1; d1 = d2c; cell = idx; }
          else if (d2c < d2) d2 = d2c;
        }
      }
      // Joint cristallin très fin entre grains (en pixels).
      const bord = (Math.sqrt(d2) - Math.sqrt(d1)) / invPas;
      const ligne = bord < 1.35 ? Math.max(0, 1 - bord / 1.35) : 0;
      const alpha = Math.min(0.92, voile[cell] + ligne * 0.78);
      poserPixel(data, ox, oy, x, y, alpha, 214, 232, 240);
    }
  }
}

/**
 * Dessine une étoile de fissure feuilletée réaliste dans un cadran 256×256 :
 * - point d'impact écrasé et blanchi (petit)
 * - 4 à 8 rayons fins et irréguliers qui bifurquent à des longueurs différentes
 * - 1 ou 2 arcs concentriques incomplets près de l'impact seulement
 * - parfois une longue fissure isolée filant vers un bord
 * La plus grande partie du verre reste parfaitement transparente.
 */
function dessinerEtoileFeuilletee(data: Uint8Array, ox: number, oy: number, graine: number, longueFissure: boolean) {
  const alea = creerAlea(graine);
  const cx = DEMI * 0.5 + (alea() - 0.5) * 14;
  const cy = DEMI * 0.5 + (alea() - 0.5) * 14;

  // Point d'impact écrasé et blanchi, irrégulier.
  const rImpact = 4.2 + alea() * 2.4;
  const rMax = Math.ceil(rImpact + 5);
  for (let y = Math.max(0, Math.floor(cy - rMax)); y <= Math.min(DEMI - 1, Math.ceil(cy + rMax)); y++) {
    for (let x = Math.max(0, Math.floor(cx - rMax)); x <= Math.min(DEMI - 1, Math.ceil(cx + rMax)); x++) {
      const a = Math.atan2(y - cy, x - cx);
      const irr = 0.8 + 0.32 * Math.sin(a * 5 + graine) + 0.18 * Math.cos(a * 9 - graine * 0.7);
      const d = Math.hypot(x - cx, y - cy) / (rImpact * irr);
      if (d < 1.25) {
        const cov = d < 0.55 ? 0.92 : Math.max(0, 0.92 * (1 - (d - 0.55) / 0.7));
        poserPixel(data, ox, oy, x, y, cov, 240, 248, 255);
      }
    }
  }

  // Angles de 5 à 7 rayons répartis de manière irrégulière (jamais une toile symétrique).
  const nbRayons = 5 + Math.floor(alea() * 3);
  const angles: number[] = [];
  let ang = alea() * Math.PI * 2;
  for (let i = 0; i < nbRayons; i++) {
    const pas = ((Math.PI * 2) / nbRayons) * (0.58 + alea() * 0.88);
    ang += pas;
    angles.push(ang);
  }
  angles.sort((a, b) => a - b);

  const tracerBranche = (x0: number, y0: number, a0: number, long: number, ep0: number, al0: number, peutBifurquer: boolean) => {
    let x = x0, y = y0, a = a0, parcouru = 0;
    const pas = 8 + alea() * 7;
    while (parcouru < long) {
      const rest = Math.min(pas, long - parcouru);
      a += (alea() - 0.5) * 0.24;
      const nx = x + Math.cos(a) * rest;
      const ny = y + Math.sin(a) * rest;
      const u = parcouru / long;
      const ep = Math.max(0.55, ep0 * (1 - 0.45 * u));
      const al = Math.max(0.18, al0 * (1 - 0.35 * u * u));
      tracerSegment(data, ox, oy, x, y, nx, ny, ep, al);
      if (peutBifurquer && u > 0.32 && u < 0.68 && alea() < 0.38) {
        peutBifurquer = false;
        const sens = alea() < 0.5 ? -1 : 1;
        tracerBranche(nx, ny, a + sens * (0.38 + alea() * 0.35), long * (0.32 + alea() * 0.28), 0.72, al * 0.85, false);
      }
      x = nx; y = ny; parcouru += rest;
      if (x < 2 || x > DEMI - 3 || y < 2 || y > DEMI - 3) break;
    }
  };

  for (let i = 0; i < angles.length; i++) {
    const estLong = longueFissure && i === 0;
    const long = estLong ? 104 + alea() * 20 : 32 + alea() * 68;
    const ep = estLong ? 1.35 : 0.95 + alea() * 0.5;
    const xStart = cx + Math.cos(angles[i]) * (rImpact * 0.55);
    const yStart = cy + Math.sin(angles[i]) * (rImpact * 0.55);
    tracerBranche(xStart, yStart, angles[i], long, ep, estLong ? 0.98 : 0.9, !estLong && alea() < 0.55);
  }

  // 1 ou 2 arcs concentriques brisés entre rayons voisins, près du point d'impact seulement.
  const nbArcs = 1 + (alea() < 0.65 ? 1 : 0);
  for (let k = 0; k < nbArcs; k++) {
    const idx = Math.floor(alea() * angles.length);
    const a1 = angles[idx];
    const a2 = idx + 1 < angles.length ? angles[idx + 1] : angles[0] + Math.PI * 2;
    const rayon = (k === 0 ? 15 : 27) + alea() * 8;
    const segs = 4;
    let px = cx + Math.cos(a1) * rayon;
    let py = cy + Math.sin(a1) * rayon;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const a = a1 + (a2 - a1) * t;
      const r = rayon + (alea() - 0.5) * 2.5;
      const nx = cx + Math.cos(a) * r;
      const ny = cy + Math.sin(a) * r;
      tracerSegment(data, ox, oy, px, py, nx, ny, 0.7, 0.68 - k * 0.12);
      px = nx; py = ny;
    }
  }
}

/** Retourne l'atlas unique partagé 512×512 (généré paresseusement au premier choc). */
export function atlasVitres(): THREE.DataTexture {
  if (atlasPartage) return atlasPartage;
  const data = new Uint8Array(TAILLE_ATLAS * TAILLE_ATLAS * 4);
  dessinerGrainsTrempe(data, 0, 0);
  dessinerEtoileFeuilletee(data, DEMI, 0, 17, true);
  dessinerEtoileFeuilletee(data, 0, DEMI, 53, false);
  dessinerEtoileFeuilletee(data, DEMI, DEMI, 91, true);
  const tex = new THREE.DataTexture(data, TAILLE_ATLAS, TAILLE_ATLAS, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.flipY = false;
  tex.needsUpdate = true;
  atlasPartage = tex;
  return tex;
}

export interface DonneesVitresGeo {
  /** Masque des sommets appartenant à chaque vitre (pour masquer une vitre éclatée). */
  sommetsParVitre: [number[], number[], number[], number[]];
  /** Nombre total de sommets de la géométrie. */
  nombreSommets: number;
}

/**
 * Classe paresseusement les triangles d'un maillage verre en 4 vitres (pare-brise, lunette, gauche, droite)
 * et ajoute `aVitreUv` (vec2) et `aVitreId` (float) sans changer l'ordre des sommets ni ajouter de triangle.
 */
export function preparerVitres(geo: THREE.BufferGeometry): DonneesVitresGeo {
  const exist = geo.userData.donneesVitres as DonneesVitresGeo | undefined;
  if (exist) return exist;

  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const n = pos.count;
  const ids = new Uint8Array(n);
  const triId = new Uint8Array(Math.floor(n / 3));
  let zMin = Infinity, zMax = -Infinity;
  for (let i = 0; i < n; i++) {
    const z = pos.getZ(i);
    if (z < zMin) zMin = z;
    if (z > zMax) zMax = z;
  }
  const zMil = (zMin + zMax) * 0.5;

  const sommetsParVitre: [number[], number[], number[], number[]] = [[], [], [], []];
  const minU = [Infinity, Infinity, Infinity, Infinity];
  const maxU = [-Infinity, -Infinity, -Infinity, -Infinity];
  const minV = [Infinity, Infinity, Infinity, Infinity];
  const maxV = [-Infinity, -Infinity, -Infinity, -Infinity];

  for (let i = 0; i < n; i += 3) {
    const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
    const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
    const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const mx = (ax + bx + cx) / 3;
    const mz = (az + bz + cz) / 3;

    let id: number;
    if (Math.abs(nx) / l > 0.5) id = mx < 0 ? 2 : 3;
    else id = mz < zMil ? 0 : 1;

    triId[i / 3] = id;
    for (let k = 0; k < 3; k++) {
      const si = i + k;
      ids[si] = id;
      sommetsParVitre[id].push(si);
      const u = id < 2 ? pos.getX(si) : pos.getZ(si);
      const v = pos.getY(si);
      if (u < minU[id]) minU[id] = u;
      if (u > maxU[id]) maxU[id] = u;
      if (v < minV[id]) minV[id] = v;
      if (v > maxV[id]) maxV[id] = v;
    }
  }

  const uv = new Float32Array(n * 2);
  const idAttr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const id = ids[i];
    idAttr[i] = id;
    const spanU = Math.max(0.05, maxU[id] - minU[id]);
    const spanV = Math.max(0.05, maxV[id] - minV[id]);
    const u = id < 2 ? pos.getX(i) : pos.getZ(i);
    const v = pos.getY(i);
    uv[i * 2] = (u - minU[id]) / spanU;
    uv[i * 2 + 1] = (v - minV[id]) / spanV;
  }
  geo.setAttribute("aVitreUv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("aVitreId", new THREE.BufferAttribute(idAttr, 1));
  const donnees: DonneesVitresGeo = { sommetsParVitre, nombreSommets: n };
  geo.userData.donneesVitres = donnees;
  return donnees;
}

export interface MateriauVitreJoueur {
  material: THREE.MeshPhysicalMaterial;
  uniforms: {
    uAtlasVitre: { value: THREE.DataTexture };
    uEtats: { value: THREE.Vector4 };
    uImp: { value: THREE.Vector4[] };
    uInterieur: { value: number };
  };
  maj(etat: EtatVitres, pareBriseFeuillete: boolean): void;
  liberer(): void;
}

/** Crée le matériau de vitre abîmée pour la voiture du joueur (1 seul appel de dessin). */
export function creerMateriauVitreJoueur(): MateriauVitreJoueur {
  const mat = VERRE.clone();
  const uniforms = {
    uAtlasVitre: { value: atlasVitres() },
    uEtats: { value: new THREE.Vector4(0, 0, 0, 0) },
    uImp: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 2)] },
    uInterieur: { value: 0 },
  };
  mat.customProgramCacheKey = () => "verre-joueur-v1";
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec2 aVitreUv;\nattribute float aVitreId;\nvarying vec2 vVitreUv;\nvarying float vVitreId;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvVitreUv = aVitreUv;\nvVitreId = aVitreId;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform sampler2D uAtlasVitre;
uniform vec4 uEtats;
uniform vec4 uImp[3];
uniform float uInterieur;
varying vec2 vVitreUv;
varying float vVitreId;
float motifImpact(vec2 uv, vec4 imp) {
  if (imp.z <= 0.0) return 0.0;
  vec2 p = (uv - imp.xy) * imp.z + 0.5;
  if (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0) return 0.0;
  float t = mod(imp.w, 3.0);
  if (imp.w >= 3.0) p.x = 1.0 - p.x;
  vec2 off = t < 0.5 ? vec2(0.5, 0.0) : t < 1.5 ? vec2(0.0, 0.5) : vec2(0.5, 0.5);
  return texture2D(uAtlasVitre, off + p * 0.484 + 0.008).a;
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
int vid = int(floor(vVitreId + 0.5));
float vet = vid == 0 ? uEtats.x : vid == 1 ? uEtats.y : vid == 2 ? uEtats.z : uEtats.w;
if (vet > 2.5) discard;
if (vet > 1.5) {
  vec2 ec = vid < 2 ? vec2(6.0, 3.2) : vec2(7.5, 2.8);
  float g = texture2D(uAtlasVitre, fract(vVitreUv * ec) * 0.484 + 0.008).a;
  float k = uInterieur > 0.5 ? 0.55 : 0.9;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 0.95), g * k);
  diffuseColor.a = max(diffuseColor.a, g * (uInterieur > 0.5 ? 0.44 : 0.88));
} else if (vet > 0.5) {
  float f = max(motifImpact(vVitreUv, uImp[0]), max(motifImpact(vVitreUv, uImp[1]), motifImpact(vVitreUv, uImp[2])));
  float k = uInterieur > 0.5 ? 0.82 : 1.0;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), min(1.0, f * 1.15) * k);
  diffuseColor.a = max(diffuseColor.a, f * (uInterieur > 0.5 ? 0.78 : 0.98));
}`,
      );
  };

  const liberer = enregistrerVitre((dedans, opacity) => {
    mat.opacity = opacity;
    uniforms.uInterieur.value = dedans ? 1 : 0;
  });

  const maj = (etat: EtatVitres, pareBriseFeuillete: boolean) => {
    const code = (nom: NomVitre, s: number) => (s === 0 ? 0 : s === 2 ? 3 : nom === "pareBrise" && pareBriseFeuillete ? 1 : 2);
    uniforms.uEtats.value.set(
      code("pareBrise", etat.pareBrise),
      code("lunette", etat.lunette),
      code("gauche", etat.gauche),
      code("droite", etat.droite),
    );
    for (let i = 0; i < 3; i++) {
      const imp = etat.impacts[i];
      if (imp) uniforms.uImp.value[i].set(imp.u, imp.v, 1 / imp.taille, imp.graine % 6);
      else uniforms.uImp.value[i].set(0, 0, 0, 0);
    }
  };

  return { material: mat, uniforms, maj, liberer };
}

/** Matériau unique partagé pour toutes les voitures abîmées de la circulation (intact, givré ou absent). */
export function materiauVitreTrafic(): THREE.MeshPhysicalMaterial {
  if (matTraficPartage) return matTraficPartage;
  const mat = VERRE.clone();
  const atlas = atlasVitres();
  mat.customProgramCacheKey = () => "verre-trafic-v1";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAtlasVitre = { value: atlas };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aVitreUv;\nvarying vec2 vVitreUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvVitreUv = aVitreUv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uAtlasVitre;\nvarying vec2 vVitreUv;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if (vVitreUv.x > -0.5) {
  float g = texture2D(uAtlasVitre, fract(vVitreUv * vec2(6.0, 3.0)) * 0.484 + 0.008).a;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 0.95), g * 0.88);
  diffuseColor.a = max(diffuseColor.a, g * 0.84);
}`,
      );
  };
  matTraficPartage = mat;
  return mat;
}

let echantillons: THREE.Group | null = null;
/** Deux vitres abîmées jamais affichées : leurs matières et leurs textures sont prêtes avant le premier bris. Gardées, pour que la carte graphique ne les oublie pas. */
export function echantillonsVitres(): THREE.Group {
  if (echantillons) return echantillons;
  const g = new THREE.BufferGeometry(), poser = (nom: string, n: number) => g.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  poser("position", 3); poser("normal", 3); poser("uv", 2); poser("color", 4); poser("aVitreUv", 2); poser("aVitreId", 1);
  echantillons = new THREE.Group(); for (const m of [materiauVitreTrafic(), creerMateriauVitreJoueur().material]) for (const face of ["dos", "face"] as const) echantillons.add(new THREE.Mesh(g, variante(m, face)));
  return echantillons;
}
