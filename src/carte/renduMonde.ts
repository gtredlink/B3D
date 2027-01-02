// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Rendu 3D par tuiles pour la Grande Île d'Azur (terrain, routes, ville, décor et végétation). */
import { ANGLE_COUPE, coupesLisses, lireTable, pointLisse, tourne } from "./arrondi.ts";
import { PAS_PELOUSE } from "./pelouse.ts";
import { foyers, vitrines } from "../rythmeLieux.ts";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Atelier, AtelierEtale, place, toon } from "../formes.ts";
import type { Obstacle } from "../chocs.ts";
import { DecorCampagne, litiere } from "../modeleCampagne.ts";
import { ombresSolMobiles, placerOmbreSol, rayonCouronne, semerOmbresSol } from "../ombres.ts";
import { type Plants, Semis } from "./semis.ts";
import { echantillon } from "../variantes.ts";
import { BUDGET_IMAGE, BUDGET_RETARD, type Etapes, fermer, finir, IMAGE, libre, mener, ouvrir } from "../cadence.ts";
import { SuiviConcessions } from "../modeleConcession.ts";
import { fourgonsDe } from "../fourgonsAd.ts";
import { construireGarage, etapesGarage } from "../modeleGarage.ts";
import { BLOND, contourLagune, sableEn } from "./rivages.ts";
import { DecorFonds, MAT_VITRE } from "../modeleFonds.ts";
import { dessinerMaison } from "../modeleMaisons.ts";
import { Gares } from "../modeleGares.ts";
import { etapesLieux } from "../modeleLieux.ts";
import { etapesRelais } from "../modeleRelais.ts";
import { etapesStation } from "../modeleStation.ts";
import { etapesBorne } from "../modeleBorne.ts";
import { borne, lisse, melange } from "../physique/maths.ts";
import { brasA, coinsCarrefour, hauteurPlateau, raccordsGiratoire, rayonAnneau, trianglesCarrefour } from "./carrefours.ts";
import { etatFeu, RECUL_LIGNE, type EtatFeu } from "./feux.ts";
import { brasCedants, gabaritPanneau } from "./signalisation.ts";
import { ALTITUDE_VILLE, COURONNE_GIRATOIRE, CREUX_TERRAIN, domeGiratoire, empriseVille, estRueUrbaine, HAUTEUR_TROTTOIR, LARGEUR_TROTTOIR, marquagesDeRoute, type ZoneRect } from "./mondeProcedural.ts";
import type { FilQuartiers } from "./filQuartiers.ts";
import { DecorCircuit } from "./renduCircuit.ts";
import { DecorReel } from "./renduReel.ts";
import { DecorExplo } from "./explo/renduExplo.ts";
import { DecorPeage } from "./explo/renduPeage.ts";
import { MarquesNettes } from "./explo/marquesNettes.ts";
import { eclairerFacades, estMatiereFacades, libererFacades, matiereFacades } from "./explo/facades.ts";
import type { DecorRoutier, NoeudMonde, SchemaCarrefour, SegmentRail, BatimentMonde, Biome, Carte, DonneesMonde, SurfaceRoute, TronconRoute } from "./types.ts";
import { ecartMats } from "./types.ts";
import { limiterArbres, petitsDetails, PIED_ARBRE, ranger, VUE_ARBRES } from "../retroviseurs.ts";

export const TAILLE_CHUNK = 240;
/** Points d'une coupe en travers d'un remblai d'échangeur, en mètres du bord de la chaussée : serrés tant que le profil tourne. */
const PAS_REMBLAI = [1.5, 4, 6.5, 9, 11.5, 14, 17, 20, 23, 26, 32, 38], PAS_RAIDE = [...Array.from({ length: 20 }, (_, k) => 1.5 + k * 0.95), 22, 24.5, 28, 32, 38], PAS_TOUR = PAS_RAIDE.slice(0, 12);
type Colonne = [number, number, number][];
const SEG_CHUNK = 24; // pas de 10 m exactement
const RAYON_ACTIF = 4;
const MAX_CHUNKS_CACHE = 110;

/** Matériau commun à tous les maillages d'Atelier (formes.ts) : il survit aux changements de monde. */
const MATIERE_PARTAGEE = new Atelier().boite([1, 1, 1], [0, 0, 0], 0).maillage().material;
const materiauPartage = (m: THREE.Material) => m === MATIERE_PARTAGEE || estMatiereFacades(m);
/** Profil d'une lisse à deux ondes : [saillie vers la chaussée, hauteur], face avant puis dos. */
const PROFIL_LISSE: readonly [number, number][] = [
  [0, 0.76], [0.075, 0.70], [0.075, 0.655], [0.01, 0.605], [0.075, 0.555], [0.075, 0.51], [0, 0.45], [-0.02, 0.45], [-0.02, 0.76],
];
/** Lisse continue d'un poteau à l'autre : les joints partagent les mêmes points, donc ni marche ni jour, en pente comme en virage. */
function lisseGlissiere(s: SegmentRail): THREE.BufferGeometry {
  const v: number[] = [], n = PROFIL_LISSE.length;
  const pt = (k: number, bout: boolean) => {
    const [d, h] = PROFIL_LISSE[k % n], [nx, nz] = bout ? s.n2 : s.n1, enterre = bout ? s.fin : s.deb;
    return [(bout ? s.x2 : s.x1) + nx * d, (bout ? s.y2 : s.y1) + h - (enterre ? 0.8 : 0), (bout ? s.z2 : s.z1) + nz * d];
  };
  for (let k = 0; k < n; k++) {
    const a = pt(k, false), b = pt(k + 1, false), c = pt(k, true), d = pt(k + 1, true);
    if (s.cote > 0) v.push(...a, ...b, ...c, ...b, ...d, ...c); else v.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
const TAILLE_BLOC = 1500;

const COUL_BIOME: Record<Biome, [number, number, number]> = {
  mer: [0.16, 0.34, 0.42],
  cote: [0.21, 0.34, 0.095], // campagne verte ; le sable (`SABLE`) ne borde que l'eau
  plaine: [0.20, 0.35, 0.085],
  foret: [0.13, 0.25, 0.07],
  canyon: [0.76, 0.48, 0.30],
  montagne: [0.54, 0.53, 0.50],
  neige: [0.94, 0.96, 0.99],
};

/** Plage : une bande au ras de l'eau, puis l'herbe reprend. */
const SABLE = [0.68, 0.58, 0.38] as const, HAUT_PLAGE = [2.6, 5] as const;

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function textureRoute(surface: SurfaceRoute): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  if (surface === "bitume") {
    ctx.fillStyle = "#444952";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const v = 56 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  } else if (surface === "paves") {
    // Dalles de pierre calcaire claire et propre (centre-ville Port-Azur)
    ctx.fillStyle = "#aba598";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const off = (y / 32) % 2 === 0 ? 0 : 24;
      for (let x = -24; x < 256; x += 48) {
        const g = 166 + Math.floor(Math.random() * 18);
        ctx.fillStyle = `rgb(${g + 4},${g + 1},${g - 7})`;
        ctx.fillRect(x + off + 1, y + 1, 46, 30);
      }
    }
    // Joints subtils
    ctx.fillStyle = "rgba(110,104,95,0.22)";
    for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 1);
  } else if (surface === "gravier") {
    ctx.fillStyle = "#b2a186";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5500; i++) {
      const g = 140 + Math.floor(Math.random() * 52);
      ctx.fillStyle = `rgb(${g + 12},${g + 2},${g - 16})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
    }
    ctx.fillStyle = "rgba(120,104,84,0.26)";
    ctx.fillRect(48, 0, 34, 256);
    ctx.fillRect(174, 0, 34, 256);
  } else {
    ctx.fillStyle = "#8a6846";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4800; i++) {
      const g = 92 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${g + 26},${g + 6},${g - 18})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    ctx.fillStyle = "rgba(68,46,26,0.30)";
    ctx.fillRect(52, 0, 38, 256);
    ctx.fillRect(166, 0, 38, 256);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

function textureAutoroute(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#3e434d";
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 50 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

function textureAccotement(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  // Terre et gravillons gagnés par l'herbe, comme sur un vrai bas-côté
  ctx.fillStyle = "#8c8763";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) {
    const herbe = Math.random() < 0.55, v = Math.floor(Math.random() * 40);
    ctx.fillStyle = herbe ? `rgb(${92 + v},${122 + v},${58 + v * 0.6})` : `rgb(${130 + v},${120 + v},${96 + v})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, herbe ? 4 : 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function textureVibreur(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#d23b32";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 32, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function textureEsplanade(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#c0bdb4";
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const g = 185 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${g + 3},${g + 1},${g - 5})`;
      ctx.fillRect(x + 1, y + 1, 62, 62);
    }
  }
  ctx.fillStyle = "rgba(110,108,100,0.20)";
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(i, 0, 2, 256);
    ctx.fillRect(0, i, 256, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/** Petit générateur déterministe : les textures de façade sont identiques d'une session à l'autre. */
function aleaTexture(graine: number) {
  let a = graine >>> 0;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
}

const TRAVEES_FACADE = 8; // la texture couvre 8 travées × 8 étages, décalée d'un immeuble à l'autre
const LARGEUR_TRAVEE = 3.2;
const HAUTEUR_ETAGE = 3.0;
const HAUTEUR_RDC = 3.5;

function finirTexture(c: HTMLCanvasElement, aniso = 4): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = aniso;
  return t;
}

/** Façades d'étage : fenêtres individuelles avec encadrement, quelques balcons et volets ; version nuit ~35 % de fenêtres allumées. */
function texturesFacade(): { jour: THREE.CanvasTexture; nuit: THREE.CanvasTexture } {
  const T = 64, N = TRAVEES_FACADE;
  const cj = document.createElement("canvas"), cn = document.createElement("canvas");
  cj.width = cj.height = cn.width = cn.height = T * N;
  const j = cj.getContext("2d")!, n = cn.getContext("2d")!;
  const rnd = aleaTexture(20261226);
  n.fillStyle = "#000000";
  n.fillRect(0, 0, T * N, T * N);
  for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) {
    const x = tx * T, y = ty * T;
    const g = 226 + Math.floor(rnd() * 12);
    j.fillStyle = `rgb(${g},${g - 2},${g - 6})`;
    j.fillRect(x, y, T, T);
    // Bandeau d'étage et joint de travée
    j.fillStyle = "rgba(120,112,100,0.35)";
    j.fillRect(x, y + T - 3, T, 3);
    j.fillStyle = "rgba(120,112,100,0.14)";
    j.fillRect(x, y, 1, T);
    const volet = rnd() < 0.14, balcon = rnd() < 0.24, large = rnd() < 0.3;
    const fx = x + (large ? 13 : 18), fw = large ? 38 : 28, fy = y + 11, fh = balcon ? 40 : 34;
    // Encadrement clair, puis vitrage ou volets clos
    j.fillStyle = "#f5f2ea";
    j.fillRect(fx - 3, fy - 3, fw + 6, fh + 6);
    j.fillStyle = volet ? "#7f8f86" : "#33475c";
    j.fillRect(fx, fy, fw, fh);
    if (volet) {
      j.fillStyle = "rgba(40,52,48,0.35)";
      for (let k = 2; k < fh; k += 4) j.fillRect(fx, fy + k, fw, 1);
    } else {
      j.fillStyle = "rgba(170,200,225,0.30)";
      j.fillRect(fx + 2, fy + 2, fw * 0.4, fh * 0.45);
      j.fillStyle = "#f5f2ea";
      j.fillRect(fx + fw / 2 - 1, fy, 2, fh);
      j.fillRect(fx, fy + fh * 0.42, fw, 2);
    }
    // Appui de fenêtre ou balcon à barreaudage
    j.fillStyle = "#b9b2a6";
    j.fillRect(fx - 5, fy + fh + 3, fw + 10, 3);
    if (balcon) {
      j.fillStyle = "#3d4450";
      j.fillRect(fx - 9, fy + fh - 12, fw + 18, 2);
      for (let k = 0; k <= fw + 18; k += 4) j.fillRect(fx - 9 + k, fy + fh - 12, 1, 15);
      j.fillRect(fx - 9, fy + fh + 3, fw + 18, 3);
    }
    // Nuit : une fenêtre sur trois environ, teintes chaudes inégales, parfois la lueur bleutée d'un écran
    if (!volet && rnd() < 0.37) {
      const k = 0.55 + rnd() * 0.45, tele = rnd() < 0.1;
      n.fillStyle = tele ? `rgb(${Math.round(120 * k)},${Math.round(150 * k)},${Math.round(210 * k)})` : `rgb(${Math.round(255 * k)},${Math.round(196 * k)},${Math.round(120 * k)})`;
      n.fillRect(fx, fy, fw, fh);
      n.fillStyle = "rgba(0,0,0,0.55)";
      n.fillRect(fx + fw / 2 - 1, fy, 2, fh);
      if (rnd() < 0.4) n.fillRect(fx, fy, fw, fh * (0.2 + rnd() * 0.4)); // store à demi baissé
    }
  }
  return { jour: finirTexture(cj, 8), nuit: finirTexture(cn) };
}

/** Rez-de-chaussée commerçant : quatre boutiques (enseigne colorée, store, vitrine, porte) ; vitrines éclairées la nuit. */
function texturesRdc(): { jour: THREE.CanvasTexture; nuit: THREE.CanvasTexture } {
  const L = 128, H = 80, NB = 4;
  const cj = document.createElement("canvas"), cn = document.createElement("canvas");
  cj.width = cn.width = L * NB;
  cj.height = cn.height = H;
  const j = cj.getContext("2d")!, n = cn.getContext("2d")!;
  n.fillStyle = "#000000";
  n.fillRect(0, 0, L * NB, H);
  const enseignes = ["#b6392f", "#2f6f55", "#2c4f86", "#c9902c"], stores = ["#d8d2c4", "#c5473d", "#3f6d8f", "#e2c58a"];
  for (let b = 0; b < NB; b++) {
    const x = b * L;
    j.fillStyle = "#565b63";
    j.fillRect(x, 0, L, H);
    j.fillStyle = enseignes[b];
    j.fillRect(x + 4, 4, L - 8, 14);
    j.fillStyle = "rgba(255,255,255,0.85)";
    j.fillRect(x + 16, 9, L - 60, 4);
    j.fillStyle = stores[b];
    j.fillRect(x + 6, 20, L - 12, 8);
    j.fillStyle = "#2b3d50";
    j.fillRect(x + 8, 30, L - 44, 40);
    j.fillRect(x + L - 30, 30, 22, 48);
    j.fillStyle = "rgba(170,200,225,0.28)";
    j.fillRect(x + 10, 32, (L - 44) * 0.45, 16);
    j.fillStyle = "#3b4048";
    j.fillRect(x, H - 8, L - 32, 8);
    if (b !== 2) {
      n.fillStyle = b === 1 ? "#c9b48a" : "#f1d29a";
      n.fillRect(x + 8, 30, L - 44, 40);
      n.fillStyle = enseignes[b];
      n.fillRect(x + 4, 4, L - 8, 14);
    }
  }
  return { jour: finirTexture(cj), nuit: finirTexture(cn) };
}

/** Maillage texturé assemblé face par face (positions, normales, uv, couleurs de sommet). */
class Facades {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private c = new THREE.Color();

  /** Face verticale de normale (nx, nz), centrée en (cx, cz), de demi-largeur dl, de y0 à y1. */
  mur(cx: number, cz: number, nx: number, nz: number, dl: number, y0: number, y1: number, u0: number, u1: number, v0: number, v1: number, couleur: number) {
    const rx = nz, rz = -nx; // droite vue de l'extérieur
    const x1 = cx - rx * dl, z1 = cz - rz * dl, x2 = cx + rx * dl, z2 = cz + rz * dl;
    this.pos.push(x1, y0, z1, x2, y0, z2, x2, y1, z2, x1, y0, z1, x2, y1, z2, x1, y1, z1);
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    this.c.set(couleur);
    for (let k = 0; k < 6; k++) { this.nor.push(nx, 0, nz); this.col.push(this.c.r, this.c.g, this.c.b); }
  }

  get vide() { return this.pos.length === 0; }
  get nbSommets() { return this.pos.length / 3; }

  geometrie(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/** Atlas 8 × 6 des panneaux de police : une case par panneau, et les dos gris. Les deux derniers rangs servent aux limites des autres pays. */
const COLS_POLICE = 8, RANGS_POLICE = 6;
const CASES_POLICE: Record<string, readonly [number, number]> = {
  B14_50: [0, 0], B14_70: [1, 0], B14_80: [2, 0], B14_90: [3, 0], B14_110: [0, 1], B14_130: [1, 1], AB25: [2, 1], AB3a: [3, 1],
  dosRond: [0, 2], dosTriangle: [1, 2], dosPointe: [2, 2], J5: [3, 2], dosCarre: [0, 3], A1a: [1, 3], A1b: [2, 3],
  B14_30: [4, 0], B14_100: [5, 0], B33_50: [6, 0], B33_70: [7, 0], B33_90: [4, 1], B33_110: [5, 1], B30: [6, 1], B51: [7, 1], B1: [4, 2], C207: [5, 2], C208: [6, 2], A15b: [3, 3], A13a: [4, 3], M1_300: [5, 3],
  B31: [6, 3], B14_10: [0, 4], B14_20: [1, 4], B14_40: [2, 4], B14_60: [3, 4], B14_120: [4, 4], B33_10: [5, 4], B33_20: [6, 4], B33_30: [7, 4], B33_40: [0, 5], B33_60: [1, 5], B33_80: [2, 5], B33_100: [3, 5], B33_120: [4, 5], B33_130: [5, 5],
};
/** Plaque d'entrée ou de sortie d'agglomération : plus petite et plus basse qu'un panneau de direction. */
const estPlaque = (p: { fond?: string }) => p.fond === "agglo" || p.fond === "finAgglo";
/** Case d'un panneau : son type, précisé par sa valeur pour les limitations. */
export const casePolice = (p: { type: string; valeur?: number }): readonly [number, number] => {
  const k = p.type === "B14" || p.type === "B33" ? `${p.type}_${p.valeur}` : p.type, c = CASES_POLICE[k];
  if (!c) throw new Error(`panneau sans dessin : ${k}`);
  return c;
};
export function texturePanneaux(): THREE.CanvasTexture {
  const T = 128, c = document.createElement("canvas");
  c.width = T * COLS_POLICE; c.height = T * RANGS_POLICE;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, c.width, c.height);
  const rond = (col: number, lig: number, bord: string, fond: string, texte?: string) => {
    const x = col * T + T / 2, y = lig * T + T / 2;
    ctx.fillStyle = bord; ctx.beginPath(); ctx.arc(x, y, T * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fond; ctx.beginPath(); ctx.arc(x, y, T * 0.37, 0, Math.PI * 2); ctx.fill();
    if (texte) { ctx.fillStyle = "#15171c"; ctx.font = `800 ${texte.length > 2 ? 46 : 56}px system-ui, -apple-system, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(texte, x, y + 3); }
  };
  const triangle = (col: number, lig: number, bord: string, fond: string, pointeEnBas: boolean) => {
    const x = col * T + T / 2, y0 = lig * T, s = pointeEnBas ? -1 : 1, yc = y0 + T / 2;
    const tri = (k: number) => { ctx.beginPath(); ctx.moveTo(x, yc - s * T * 0.46 * k); ctx.lineTo(x + T * 0.48 * k, yc + s * T * 0.40 * k); ctx.lineTo(x - T * 0.48 * k, yc + s * T * 0.40 * k); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = bord; tri(1);
    ctx.fillStyle = fond; ctx.save(); ctx.translate(0, s * T * 0.035); tri(0.72); ctx.restore();
  };
  for (const [k, [col, lig]] of Object.entries(CASES_POLICE)) {
    const [type, valeur] = k.split("_");
    if (type === "B14") rond(col, lig, "#c9231e", "#f6f4ee", valeur);
    // B31 : fin de toutes les limitations, disque blanc à fines barres noires
    if (type === "B31") { rond(col, lig, "#15171c", "#15171c"); const x = (col + 0.5) * T, y = (lig + 0.5) * T; ctx.fillStyle = "#f6f4ee"; ctx.beginPath(); ctx.arc(x, y, T * 0.455, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#15171c"; ctx.lineWidth = 5; for (const k of [-16, -8, 0, 8, 16]) { const l = 40 - Math.abs(k) * 0.35; ctx.beginPath(); ctx.moveTo(x + l + k / 1.4, y - l + k / 1.4); ctx.lineTo(x - l + k / 1.4, y + l + k / 1.4); ctx.stroke(); } }
    // B33 : disque blanc à filet noir, chiffres gris barrés d'une bande noire
    if (type === "B33") { rond(col, lig, "#15171c", "#15171c"); const x = (col + 0.5) * T, y = (lig + 0.5) * T; ctx.fillStyle = "#f6f4ee"; ctx.beginPath(); ctx.arc(x, y, T * 0.455, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#7d8288"; ctx.font = `800 ${valeur.length > 2 ? 46 : 56}px system-ui, -apple-system, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(valeur, x, y + 3); ctx.strokeStyle = "#15171c"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x + 40, y - 40); ctx.lineTo(x - 40, y + 40); ctx.stroke(); }
  }
  const carre = (k: string, fond: string, bord: string) => { const [col, lig] = CASES_POLICE[k], x = col * T, y = lig * T; ctx.fillStyle = bord; ctx.fillRect(x + 8, y + 8, T - 16, T - 16); ctx.fillStyle = fond; ctx.fillRect(x + 12, y + 12, T - 24, T - 24); return [x + T / 2, y + T / 2] as const; };
  const barrer = (x: number, y: number, encre: string) => { ctx.strokeStyle = encre; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x + 50, y - 50); ctx.lineTo(x - 50, y + 50); ctx.stroke(); };
  for (const k of ["B30", "B51"]) {
    const [x, y] = carre(k, "#f6f4ee", "#15171c"), fin = k === "B51";
    ctx.fillStyle = fin ? "#7d8288" : "#c9231e"; ctx.beginPath(); ctx.arc(x, y - 12, 35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f6f4ee"; ctx.beginPath(); ctx.arc(x, y - 12, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fin ? "#7d8288" : "#15171c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "800 36px system-ui, -apple-system, sans-serif"; ctx.fillText("30", x, y - 10); ctx.font = "800 24px system-ui, -apple-system, sans-serif"; ctx.fillText("ZONE", x, y + 38);
    if (fin) barrer(x, y, "#15171c");
  }
  for (const k of ["C207", "C208"]) {
    const [x, y] = carre(k, "#1f4f9c", "#f6f4ee");
    // Deux chaussées en perspective, franchies par un pont
    ctx.fillStyle = "#f6f4ee";
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 4, y + 42); ctx.lineTo(x + s * 34, y + 42); ctx.lineTo(x + s * 13, y - 40); ctx.lineTo(x + s * 3, y - 40); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = "#1f4f9c"; ctx.fillRect(x - 46, y - 19, 92, 21); ctx.fillStyle = "#f6f4ee"; ctx.fillRect(x - 44, y - 14, 88, 11);
    if (k === "C208") barrer(x, y, "#c9231e");
  }
  { const [col, lig] = CASES_POLICE.B1; rond(col, lig, "#f6f4ee", "#c9231e"); const x = (col + 0.5) * T, y = (lig + 0.5) * T; ctx.fillStyle = "#c9231e"; ctx.beginPath(); ctx.arc(x, y, T * 0.455, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#f6f4ee"; ctx.fillRect(x - 40, y - 10, 80, 20); }
  triangle(2, 1, "#c9231e", "#f6f4ee", false);
  // AB25 : trois flèches tournant en sens antihoraire
  ctx.strokeStyle = "#15171c"; ctx.lineWidth = 7;
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4; ctx.beginPath(); ctx.arc(2 * T + T / 2, T + T * 0.60, T * 0.14, a, a + 1.4); ctx.stroke(); }
  triangle(3, 1, "#c9231e", "#f6f4ee", true);
  // M1 : panonceau de distance, dans la moitié haute de sa case ; dos gris dessous
  { const [col, lig] = CASES_POLICE.M1_300, x = col * T, y = lig * T; ctx.fillStyle = "#15171c"; ctx.fillRect(x, y, T, 60); ctx.fillStyle = "#f6f4ee"; ctx.fillRect(x + 4, y + 4, T - 8, 52); ctx.fillStyle = "#8d939b"; ctx.fillRect(x, y + 66, T, T - 66);
    ctx.fillStyle = "#15171c"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "800 42px system-ui, -apple-system, sans-serif"; ctx.fillText("300 m", x + T / 2, y + 32, T - 16); }
  // A1a et A1b : virage à droite, à gauche
  for (const [col, s] of [[1, 1], [2, -1]] as const) {
    triangle(col, 3, "#c9231e", "#f6f4ee", false);
    const x = col * T + T / 2, y = 3 * T; ctx.strokeStyle = ctx.fillStyle = "#15171c"; ctx.lineWidth = 9; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(x - s * 9, y + 104); ctx.lineTo(x - s * 9, y + 86); ctx.quadraticCurveTo(x - s * 9, y + 72, x + s * 5, y + 66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + s * 19, y + 60); ctx.lineTo(x + s * 1, y + 54); ctx.lineTo(x + s * 9, y + 76); ctx.closePath(); ctx.fill();
  }
  // A15b : passage d'animaux sauvages, un cerf qui bondit
  {
    const [col, lig] = CASES_POLICE.A15b; triangle(col, lig, "#c9231e", "#f6f4ee", false);
    const x = 0, y = 0; ctx.save(); ctx.translate(col * T + T / 2, lig * T + 85); ctx.scale(0.75, 0.75); ctx.translate(-2, -78); ctx.fillStyle = ctx.strokeStyle = "#15171c"; ctx.lineCap = "round";
    const forme = (p: readonly number[]) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(x + p[i], y + p[i + 1]); ctx.closePath(); ctx.fill(); };
    const trait = (l: number, p: readonly number[]) => { ctx.lineWidth = l; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(x + p[i], y + p[i + 1]); ctx.stroke(); };
    forme([-19, 89, -8, 78, 6, 74, 12, 62, 20, 62, 17, 79, 6, 88, -12, 94]); forme([11, 64, 14, 56, 22, 55, 28, 63, 20, 66]);
    trait(5, [-16, 90, -26, 96, -25, 104]); trait(4, [-11, 91, -17, 101, -13, 105]); trait(5, [8, 85, 20, 88, 26, 82]); trait(4, [4, 87, 14, 95, 22, 93]);
    trait(3, [15, 57, 9, 46, 1, 44]); trait(3, [10, 50, 14, 43]); trait(3, [19, 56, 22, 46, 18, 40]); trait(3, [21, 49, 28, 45]); ctx.restore();
  }
  // A13a : deux enfants qui traversent en courant
  { const [col, lig] = CASES_POLICE.A13a; triangle(col, lig, "#c9231e", "#f6f4ee", false);
    ctx.strokeStyle = ctx.fillStyle = "#15171c"; ctx.lineCap = "round"; ctx.lineWidth = 6;
    for (const [dx, k] of [[-13, 1], [15, 0.76]] as const) {
      const x = col * T + T / 2 + dx, pied = lig * T + 102, h = 50 * k, trait = (a: number, b: number, c: number, d: number) => { ctx.beginPath(); ctx.moveTo(x + a * k, pied - b * k); ctx.lineTo(x + c * k, pied - d * k); ctx.stroke(); };
      ctx.beginPath(); ctx.arc(x + 4 * k, pied - h, 6 * k, 0, Math.PI * 2); ctx.fill();
      trait(2, 40, -2, 22); trait(-2, 22, 10, 12); trait(10, 12, 9, 2); trait(-2, 22, -10, 3); trait(1, 36, 12, 28); trait(1, 36, -12, 30);
    }
    ctx.lineCap = "butt"; }
  rond(0, 2, "#8d939b", "#8d939b");
  triangle(1, 2, "#8d939b", "#8d939b", false);
  triangle(2, 2, "#8d939b", "#8d939b", true);
  // J5 : balise de tête d'îlot, carré bleu à flèche blanche oblique
  ctx.fillStyle = "#1f4f9c"; ctx.fillRect(3 * T + 10, 2 * T + 10, T - 20, T - 20);
  ctx.strokeStyle = "#f6f4ee"; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(3 * T + 36, 2 * T + 40); ctx.lineTo(3 * T + 90, 2 * T + 92); ctx.stroke();
  ctx.fillStyle = "#f6f4ee"; ctx.beginPath(); ctx.moveTo(3 * T + 100, 2 * T + 102); ctx.lineTo(3 * T + 100, 2 * T + 66); ctx.lineTo(3 * T + 64, 2 * T + 102); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8d939b"; ctx.fillRect(10, 3 * T + 10, T - 20, T - 20);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/** Atlas des panneaux de direction : une case par panneau (fond bleu autoroute, vert grands axes, blanc local). */
export const COLS_DIRECTION = 8, RANGS_DIRECTION = 20;
/** Panneaux d'un même atlas, la dernière case restant grise pour les dos. */
export const PLACES_DIRECTION = COLS_DIRECTION * RANGS_DIRECTION - 1;
const rangsDirection = (n: number) => Math.min(RANGS_DIRECTION, Math.ceil((n + 1) / COLS_DIRECTION));
/** Case de 320 × 192 px, pleine pour un panneau à schéma ; un panneau à lignes n'en occupe que les 160 px du haut (2 pour 1). */
const CASE_DIRECTION = { L: 320, H: 192, lignes: 160 } as const;
/** Carrefour vu de qui arrive par le bas : anneau ou croisée, une flèche par sortie et sa destination au bout. */
function dessinerSchema(ctx: CanvasRenderingContext2D, x: number, y: number, s: SchemaCarrefour, encre: string) {
  const { L, H } = CASE_DIRECTION, cx = x + L / 2, cy = y + 112, R = s.giratoire ? 25 : 0, bout = 50;
  ctx.strokeStyle = ctx.fillStyle = encre; ctx.lineCap = "butt"; ctx.lineWidth = 13;
  if (s.giratoire) { ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(cx, cy + R); ctx.lineTo(cx, y + H - 14); ctx.stroke();
  const police = (textes: string[], large: number, p: number) => { do ctx.font = `700 ${p}px system-ui, -apple-system, sans-serif`; while (textes.some((t) => ctx.measureText(t).width > large) && --p > 12); return p; };
  ctx.textBaseline = "middle"; let enHaut = false;
  const cotes: { lignes: string[]; y: number }[][] = [[], []];
  for (const b of s.bras) {
    const ux = Math.sin(b.angle), uy = -Math.cos(b.angle), px = cx + ux * bout, py = cy + uy * bout;
    ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(cx + ux * R, cy + uy * R); ctx.lineTo(px, py); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + ux * 15, py + uy * 15); ctx.lineTo(px - uy * 12, py + ux * 12); ctx.lineTo(px + uy * 12, py - ux * 12); ctx.closePath(); ctx.fill();
    if (Math.abs(b.angle) < 0.5 && !enHaut) { enHaut = true; ctx.textAlign = "center"; police([b.nom], L - 24, 26); ctx.fillText(b.nom, cx, y + 27, L - 24); continue; }
    // Coupé en deux lignes équilibrées si le nom est long
    const mots = b.nom.split(/(?<=[ -])/), coupes = mots.slice(1).map((_, k) => [mots.slice(0, k + 1).join("").trim(), mots.slice(k + 1).join("")]);
    cotes[ux < 0 ? 0 : 1].push({ lignes: b.lignes ?? (b.nom.length > 9 && coupes.length ? coupes.reduce((a, c) => (Math.max(...c.map((t) => t.length)) < Math.max(...a.map((t) => t.length)) ? c : a)) : [b.nom]), y: py });
  }
  // Une même taille des deux côtés ; les noms suivent l'ordre des flèches et s'écartent pour ne jamais se recouvrir
  const tous = cotes.flat().flatMap((q) => q.lignes), haut = y + (enHaut ? 44 : 14), bas = y + H - 12, plein = Math.max(1, ...cotes.map((c) => c.reduce((n, q) => n + q.lignes.length + 0.35, 0)));
  const h = police(tous, L / 2 - bout - 26, Math.min(24, Math.floor((bas - haut) / plein))) + 1;
  cotes.forEach((c, k) => {
    c.sort((a, b) => a.y - b.y); const demi = (q: { lignes: string[] }) => (q.lignes.length * h) / 2;
    c.forEach((q, i) => { q.y = Math.max(q.y, haut + demi(q), i ? c[i - 1].y + demi(c[i - 1]) + demi(q) + h * 0.3 : -Infinity); });
    for (let i = c.length - 1; i >= 0; i--) c[i].y = Math.min(c[i].y, i < c.length - 1 ? c[i + 1].y - demi(c[i + 1]) - demi(c[i]) - h * 0.3 : bas - demi(c[i]));
    ctx.textAlign = k ? "right" : "left";
    for (const q of c) q.lignes.forEach((t, n) => ctx.fillText(t, k ? x + L - 12 : x + 12, q.y + (n - (q.lignes.length - 1) / 2) * h, L / 2 - bout - 26));
  });
}
type FaceDirection = { lignes?: string[]; fond?: string; pays?: "DE"; schema?: SchemaCarrefour };
export const textureDirection = (panneaux: FaceDirection[]): THREE.CanvasTexture => finir(etapesDirection(panneaux));
function* etapesDirection(panneaux: FaceDirection[]): Etapes<THREE.CanvasTexture> {
  if (panneaux.length > PLACES_DIRECTION) throw new Error(`atlas des panneaux de direction : ${panneaux.length} pour ${PLACES_DIRECTION} places`);
  const { L } = CASE_DIRECTION, COLS = COLS_DIRECTION, pasV = CASE_DIRECTION.H;
  const c = document.createElement("canvas");
  c.width = L * COLS;
  c.height = pasV * rangsDirection(panneaux.length);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#8d939b";
  ctx.fillRect(0, 0, c.width, c.height);
  /** Panneau allemand : jaune cerné de noir ; plaque d'entrée, ou de sortie avec la localité suivante au-dessus de celle qu'on quitte. */
  const allemand = (p: FaceDirection, x: number, y: number, H: number) => {
    const noir = "#15171c", ecrire = (t: string, yy: number, taille: number, large = L - 40) => { ctx.font = `700 ${taille}px system-ui, -apple-system, sans-serif`; ctx.fillText(t, x + L / 2, yy, large); };
    ctx.fillStyle = noir; ctx.fillRect(x, y, L, H); ctx.fillStyle = "#f2c21a"; ctx.fillRect(x + 5, y + 5, L - 10, H - 10); ctx.fillStyle = noir; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (p.schema) return dessinerSchema(ctx, x, y, p.schema, noir);
    const [nom, suivante, loin] = p.lignes ?? [""];
    if (p.fond !== "finAgglo") { const mots = nom.split(/(?<=[ -])/), k = Math.ceil(mots.length / 2); if (nom.length > 14 && mots.length > 1) { ecrire(mots.slice(0, k).join("").trim(), y + H * 0.34, 46); ecrire(mots.slice(k).join(""), y + H * 0.68, 46); } else ecrire(nom, y + H / 2 + 3, 58); return; }
    const bas = suivante ? y + H * 0.74 : y + H / 2; if (suivante) { ecrire(`${suivante}  ${loin}`, y + H * 0.27, 36); ctx.fillRect(x + 5, y + H / 2 - 2, L - 10, 4); }
    ecrire(nom, bas, suivante ? 42 : 58); ctx.strokeStyle = "#c9231e"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x + L - 16, suivante ? y + H / 2 + 10 : y + 14); ctx.lineTo(x + 16, y + H - 14); ctx.stroke();
  };
  const dessiner = (p: FaceDirection, i: number) => {
    const x = (i % COLS) * L, y = Math.floor(i / COLS) * pasV, H = p.schema ? pasV : CASE_DIRECTION.lignes;
    if (p.pays && p.fond !== "bleu") return allemand(p, x, y, H);
    const bleu = p.fond === "bleu", vert = p.fond === "vert";
    ctx.fillStyle = "#f6f4ee"; ctx.fillRect(x, y, L, H);
    ctx.fillStyle = bleu ? "#1f4f9c" : vert ? "#1d6b45" : "#f6f4ee"; ctx.fillRect(x + 5, y + 5, L - 10, H - 10);
    if (!bleu && !vert) { ctx.strokeStyle = "#15171c"; ctx.lineWidth = 3; ctx.strokeRect(x + 7, y + 7, L - 14, H - 14); }
    if (p.fond === "agglo" || p.fond === "finAgglo") {
      // Entrée d'agglomération : plaque blanche cernée de rouge ; à la sortie, barrée de rouge
      ctx.fillStyle = "#c9231e"; ctx.fillRect(x, y, L, H); ctx.fillStyle = "#f6f4ee"; ctx.fillRect(x + 11, y + 11, L - 22, H - 22);
      ctx.fillStyle = "#15171c"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "800 58px system-ui, -apple-system, sans-serif"; ctx.fillText(p.lignes?.[0] ?? "", x + L / 2, y + H / 2 + 3, L - 44);
      if (p.fond === "finAgglo") { ctx.strokeStyle = "#c9231e"; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(x + L - 14, y + 14); ctx.lineTo(x + 14, y + H - 14); ctx.stroke(); }
      return;
    }
    ctx.fillStyle = bleu || vert ? "#f6f4ee" : "#15171c";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (p.schema) return dessinerSchema(ctx, x, y, p.schema, bleu || vert ? "#f6f4ee" : "#15171c");
    // Un nom trop long pour tenir avec sa distance passe au-dessus d'elle
    const lignes = (p.lignes ?? []).flatMap((t) => (t.length > 21 && t.includes("  ") && p.lignes!.length < 3 ? t.split("  ") : [t]));
    lignes.forEach((t, k) => {
      const taille = lignes.length >= 3 ? 32 : 40;
      ctx.font = `700 ${t.length > 16 ? taille - 8 : taille}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(t, x + L / 2, y + (H * (k + 1)) / (lignes.length + 1) + 1, L - 22);
    });
  };
  for (let i = 0; i < panneaux.length; i++) { dessiner(panneaux[i], i); yield; }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/**
 * Lot d'éléments fusionnés dans un seul maillage, dont chacun peut être masqué (sommets repliés en un point, seule sa
 * plage est renvoyée au GPU) puis remis en place, et dont on peut extraire une copie autonome.
 */
class LotCassable {
  readonly mesh: THREE.Mesh;
  private plages: [number, number][];
  private sauve = new Map<number, Float32Array>();

  constructor(mesh: THREE.Mesh, plages: [number, number][]) {
    this.mesh = mesh;
    this.plages = plages;
  }

  /** Copie autonome de l'élément i, en coordonnées relatives à (ox, oy, oz). */
  extraire(i: number, ox: number, oy: number, oz: number): THREE.BufferGeometry {
    const [debut, nb] = this.plages[i], src = this.mesh.geometry, g = new THREE.BufferGeometry();
    for (const nom of Object.keys(src.attributes)) {
      const a = src.getAttribute(nom) as THREE.BufferAttribute, t = a.itemSize;
      const tab = (this.sauve.has(i) && nom === "position" ? this.sauve.get(i)! : (a.array as Float32Array).subarray(debut * t, (debut + nb) * t)).slice();
      if (nom === "position") for (let k = 0; k < tab.length; k += 3) { tab[k] -= ox; tab[k + 1] -= oy; tab[k + 2] -= oz; }
      g.setAttribute(nom, new THREE.BufferAttribute(tab, t));
    }
    return g;
  }

  masquer(i: number) {
    if (this.sauve.has(i)) return;
    const [debut, nb] = this.plages[i], pos = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, tab = pos.array as Float32Array;
    this.sauve.set(i, tab.slice(debut * 3, (debut + nb) * 3));
    for (let k = debut; k < debut + nb; k++) { tab[k * 3] = tab[debut * 3]; tab[k * 3 + 1] = tab[debut * 3 + 1] - 500; tab[k * 3 + 2] = tab[debut * 3 + 2]; }
    pos.addUpdateRange(debut * 3, nb * 3);
    pos.needsUpdate = true;
  }

  montrer(i: number) {
    const s = this.sauve.get(i);
    if (!s) return;
    const [debut, nb] = this.plages[i], pos = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    (pos.array as Float32Array).set(s, debut * 3);
    this.sauve.delete(i);
    pos.addUpdateRange(debut * 3, nb * 3);
    pos.needsUpdate = true;
  }
}

/** Côté (m) des tuiles dans lesquelles sont découpés les grands maillages fixes. */
const TUILE = 1500;
/** L'horizon a très peu de triangles : en grandes tuiles, il coûte trois fois moins d'appels de dessin pour la même image. */
const TUILE_HORIZON = 3000;

/** `mergeGeometries` par paquets de vingt : le gros du coût est dans le nombre de morceaux. Libère les morceaux. */
function* reunir(l: THREE.BufferGeometry[]): Etapes<THREE.BufferGeometry | null> {
  while (l.length > 20) { const s: THREE.BufferGeometry[] = []; for (let i = 0; i < l.length; i += 20) { const g = mergeGeometries(l.slice(i, i + 20)); if (g) s.push(g); for (let k = i; k < Math.min(l.length, i + 20); k++) l[k].dispose(); yield; } l = s; }
  const g = l.length === 1 ? l[0] : mergeGeometries(l); if (l.length > 1) for (const q of l) q.dispose(); return g;
}

/** Quadrilatère de ruban (deux triangles) en attente d'assemblage : sans objet three.js, le chargement est bien plus court. */
/** Hauteur de dessin au-dessus du sol des roues, par matière, pour ce qui épouse un carrefour. */
const EPOUSE: Record<string, number> = { bitume: 0.028, autoroute: 0.03, paves: 0.026, gravier: 0.024, terre: 0.022, aire: 0.026, marquage: 0.05 };
interface Quad { p: number[]; uv?: number[]; c?: number[] }
function assemblerQuads(l: readonly Quad[]): THREE.BufferGeometry {
  const n = l.length, pos = new Float32Array(n * 18), nor = new Float32Array(n * 18), uv = l[0].uv && new Float32Array(n * 12), col = l[0].c && new Float32Array(n * 18);
  l.forEach((q, i) => {
    const p = q.p; pos.set(p, i * 18); if (uv) uv.set(q.uv!, i * 12); if (col) col.set(q.c!, i * 18);
    for (let t = 0; t < 18; t += 9) {
      const ax = p[t + 3] - p[t], ay = p[t + 4] - p[t + 1], az = p[t + 5] - p[t + 2], bx = p[t + 6] - p[t], by = p[t + 7] - p[t + 1], bz = p[t + 8] - p[t + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, d = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 9; k += 3) { const o = i * 18 + t + k; nor[o] = x / d; nor[o + 1] = y / d; nor[o + 2] = z / d; }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * Découpe un grand maillage fixe en tuiles, pour que la carte graphique n'ait à dessiner que celles qui sont devant la
 * caméra (ou sous la lumière). Les tuiles partagent les sommets du maillage d'origine : pas de copie, et une
 * retouche des sommets (`LotCassable`) reste visible.
 */
function decouperEnTuiles(m: THREE.Mesh, cote = TUILE): THREE.Mesh[] {
  const geo = m.geometry, pos = geo.getAttribute("position").array, idx = geo.getIndex()?.array;
  const nb = idx ? idx.length : pos.length / 3, tuiles = new Map<string, number[]>();
  for (let i = 0; i < nb; i += 3) {
    const a = idx ? idx[i] : i, b = idx ? idx[i + 1] : i + 1, c = idx ? idx[i + 2] : i + 2;
    const cle = `${Math.floor(pos[a * 3] / cote)},${Math.floor(pos[a * 3 + 2] / cote)}`;
    const l = tuiles.get(cle);
    if (l) l.push(a, b, c); else tuiles.set(cle, [a, b, c]);
  }
  return [...tuiles.values()].map((l) => {
    const g = new THREE.BufferGeometry(), boite = new THREE.Box3(), p = new THREE.Vector3();
    for (const nom of Object.keys(geo.attributes)) g.setAttribute(nom, geo.getAttribute(nom));
    g.setIndex(l);
    for (const i of l) boite.expandByPoint(p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
    g.boundingBox = boite;
    g.boundingSphere = boite.getBoundingSphere(new THREE.Sphere());
    const t = new THREE.Mesh(g, m.material);
    t.name = m.name; t.castShadow = m.castShadow; t.receiveShadow = m.receiveShadow; t.renderOrder = m.renderOrder;
    return t;
  });
}

/** `anses` : plages de cette eau ; le fond y remonte, l'eau s'éclaircit et mousse sur le sable. */
function creerEauShader(calme = false, anses: readonly DonneesMonde["lieux"][number][] = []): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: { ...(calme ? { CALME: 1 } : {}), PLAGES: Math.max(1, anses.length) },
    uniforms: {
      uTemps: { value: 0 },
      uSoleil: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uPluie: { value: 0 },
      uNuit: { value: 0 },
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uPlages: { value: anses.length ? anses.map((l) => new THREE.Vector4(l.x, l.z, l.cap, l.anse!.eau)) : [new THREE.Vector4(1e7, 1e7, 0, 0)] },
    },
    vertexShader: `
      uniform float uTemps;
      varying vec3 vMonde;
      varying float vVague;
      void main() {
        vec4 m = modelMatrix * vec4(position, 1.0);
        float w = sin(m.x * 0.028 + uTemps * 1.1) * 0.4 + cos(m.z * 0.034 - uTemps * 0.85) * 0.35;
        #ifdef CALME
        w = 0.0;
        #endif
        m.y += w * 0.3; // houle courte : la ligne d'eau des plages ne recule que de deux mètres
        vMonde = m.xyz;
        vVague = w;
        gl_Position = projectionMatrix * viewMatrix * m;
      }
    `,
    fragmentShader: `
      uniform float uTemps, fogFar;
      uniform vec3 uSoleil, fogColor;
      uniform float uPluie;
      uniform float uNuit;
      uniform vec4 uPlages[PLAGES];
      varying vec3 vMonde;
      varying float vVague;
      void main() {
        float dist = length(vMonde.xz);
        vec3 n = normalize(vec3(
          cos(vMonde.x * 0.052 + uTemps * 1.3) * 0.14 + sin(vMonde.z * 0.09 - uTemps * 1.9) * 0.06,
          1.0,
          sin(vMonde.z * 0.058 - uTemps * 1.1) * 0.14 + cos(vMonde.x * 0.075 + uTemps * 1.6) * 0.06
        ));
        vec3 vue = normalize(cameraPosition - vMonde);
        float fresnel = pow(1.0 - max(dot(n, vue), 0.0), 3.0);
        vec3 profond = mix(vec3(0.06, 0.28, 0.44), vec3(0.08, 0.19, 0.28), uPluie);
        vec3 ciel = mix(vec3(0.46, 0.72, 0.90), vec3(0.42, 0.48, 0.54), uPluie);
        vec3 eau = mix(profond, ciel, clamp(fresnel * 0.85 + 0.1, 0.0, 1.0));
        float spec = pow(max(dot(reflect(-uSoleil, n), vue), 0.0), 48.0) * (1.0 - uPluie * 0.75);
        float ecume = smoothstep(0.38, 0.65, vVague) * 0.12 + smoothstep(4400.0, 5200.0, dist) * 0.04;
        vec3 col = eau + vec3(1.0, 0.96, 0.86) * spec * 0.85 + vec3(0.88, 0.94, 0.98) * ecume;
        float fond = 0.0, bord = 0.0;
        for (int i = 0; i < PLAGES; i++) {
          vec2 d = vMonde.xz - uPlages[i].xy; if (dot(d, d) > 90000.0) continue;
          float c = cos(uPlages[i].z), s = sin(uPlages[i].z), u = dot(d, vec2(c, s)), w = dot(d, vec2(-s, c));
          #ifdef CALME
          float e = (1.0 - length(vec2((u - 66.0) / 38.0, w / 62.0)) / 0.84) * 40.0; fond = max(fond, 1.0 - smoothstep(4.0, 24.0, e));
          #else
          float e = u - uPlages[i].w; fond = max(fond, (1.0 - smoothstep(4.0, 46.0, e)) * (1.0 - smoothstep(70.0, 130.0, abs(w))));
          #endif
          float dents = abs(fract(w * 0.11 + sin(w * 0.05) * 0.6) - 0.5) * 2.2, va = sin(uTemps * 0.55) * 1.1;
          float ligne = smoothstep(1.7, 1.2, abs(e - 0.4 - va - dents * 0.7)) + 0.55 * smoothstep(0.75, 0.4, abs(e - 8.0 + va * 1.6 - dents * 1.5)) * step(0.25, fract(w * 0.031 + 0.2));
          #ifdef CALME
          ligne *= 0.35;
          #endif
          bord = max(bord, ligne * (1.0 - smoothstep(75.0, 110.0, abs(w))));
        }
        col = mix(col, mix(vec3(0.10, 0.50, 0.56), vec3(0.24, 0.36, 0.38), uPluie), fond * 0.75);
        col = mix(col, vec3(0.93, 0.97, 0.97), clamp(bord, 0.0, 1.0) * 0.85);
        col *= mix(1.0, 0.10, uNuit);
        // Le large se fond avec le reste : vue courte, tout disparaît ensemble ; vue longue, l'horizon garde un peu de bleu.
        float ample = clamp((fogFar - 2400.0) / 1200.0, 0.0, 1.0), brume = smoothstep(fogFar * mix(0.12, 0.667, ample), fogFar * mix(1.0, 1.722, ample), length(cameraPosition - vMonde));
        col = mix(col, fogColor, brume * mix(1.0, 0.88, ample));
        gl_FragColor = vec4(col, max(mix(0.94, 0.80, fond), brume));
      }
    `,
    fog: true,
    transparent: true,
    depthWrite: true,
  });
}

const MAT_LANTERNE = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
function construireBatiment(b: BatimentMonde, hSol: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.x, hSol, b.z);
  g.rotation.y = -b.cap;

  const a = new Atelier();
  if (b.style === "phare") {
    a.rouleau(4.4, 1.2, [0, 0.5, 0], 0x807e7a, 14);
    for (let i = 0; i < 6; i++) {
      const r0 = melange(2.8, 1.8, i / 6), r1 = melange(2.8, 1.8, (i + 1) / 6);
      const y = 1.0 + i * 3.8;
      a.tube([0, y, 0], [0, y + 3.8, 0], r0, i % 2 === 0 ? 0xf4efe2 : 0xc93b2f, r1, 16);
    }
    a.tube([0, 23.8, 0], [0, 24.5, 0], 2.3, 0x262934, 2.3, 16);
    a.bille(1.75, [0, 26.8, 0], 0xc93b2f, [1, 0.72, 1]);
    g.add(a.maillage());
    const lanterne = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 2.2, 14),
      MAT_LANTERNE,
    );
    lanterne.position.y = 25.5;
    g.add(lanterne);
    return g;
  }

  if (b.style === "clocher") {
    a.boite([b.largeur, b.hauteur, b.profondeur], [0, b.hauteur / 2 - 0.5, 0], b.mur);
    a.boite([b.largeur * 1.12, 0.55, b.profondeur * 1.12], [0, b.hauteur - 0.3, 0], 0x3b414c);
    const fleche = new THREE.ConeGeometry(b.largeur * 0.62, 8.2, 4).rotateY(Math.PI / 4);
    a.ajouter(fleche, b.toit, new THREE.Matrix4().makeTranslation(0, b.hauteur + 3.8, 0));
    a.boite([2.4, 2.4, 0.15], [0, b.hauteur - 2.8, b.profondeur / 2 + 0.08], 0xf4efe2);
    a.boite([2.4, 2.4, 0.15], [0, b.hauteur - 2.8, -b.profondeur / 2 - 0.08], 0xf4efe2);
    g.add(a.maillage());
    return g;
  }

  if (b.style === "immeuble") {
    const fond = 2.5;
    a.boite([b.largeur, b.hauteur + fond, b.profondeur], [0, (b.hauteur - fond) / 2, 0], b.mur);
    // Socle commercial sombre au rez-de-chaussée pour ancrage urbain cohérent
    a.boite([b.largeur + 0.25, 3.2, b.profondeur + 0.25], [0, 1.6, 0], 0x525a66);
    a.boite([b.largeur + 0.7, 0.8, b.profondeur + 0.7], [0, b.hauteur + 0.28, 0], b.toit);
    a.boite([b.largeur * 0.42, 1.8, b.profondeur * 0.36], [b.largeur * 0.14, b.hauteur + 1.35, -b.profondeur * 0.12], 0x5c6572);
    const etages = Math.max(2, Math.floor((b.hauteur - 3.6) / 3.1));
    const nbF = Math.max(2, Math.floor(b.largeur / 3.4));
    for (let e = 0; e < etages; e++) {
      const y = 4.5 + e * 3.0;
      if (y > b.hauteur - 1.2) break;
      for (let i = 0; i < nbF; i++) {
        const x = -b.largeur * 0.38 + (nbF > 1 ? (i / (nbF - 1)) * b.largeur * 0.76 : 0);
        const col = (e + i) % 5 === 0 ? 0x6285a6 : 0x2c3f54;
        a.boite([1.45, 1.6, 0.16], [x, y, b.profondeur / 2 + 0.04], col);
        a.boite([1.45, 1.6, 0.16], [x, y, -b.profondeur / 2 - 0.04], col);
      }
    }
    const nbFC = Math.max(2, Math.floor(b.profondeur / 3.4));
    for (let e = 0; e < etages; e++) {
      const y = 4.5 + e * 3.0;
      if (y > b.hauteur - 1.2) break;
      for (let i = 0; i < nbFC; i++) {
        const z = -b.profondeur * 0.38 + (nbFC > 1 ? (i / (nbFC - 1)) * b.profondeur * 0.76 : 0);
        const col = (e + i) % 4 === 0 ? 0x6285a6 : 0x2c3f54;
        a.boite([0.16, 1.6, 1.45], [b.largeur / 2 + 0.04, y, z], col);
        a.boite([0.16, 1.6, 1.45], [-b.largeur / 2 - 0.04, y, z], col);
      }
    }
    g.add(a.maillage());
    return g;
  }
  return g;
}

/** Bloc de décor écarté d'un seul geste quand la caméra ne peut pas le voir : ses objets ne sont alors ni parcourus, ni testés, ni ombrés. */
interface Bloc { groupe: THREE.Group | null; /** Ce qui l'entoure, vu de dessus ; mesuré une fois bâti. */ x?: number; z?: number; r?: number }
interface ChunkEnt extends Bloc {
  groupe: THREE.Group;
  geoTerrain: THREE.BufferGeometry;
  /** Ses plantes, par espèce ; dessinées avec celles des autres tuiles (`semis.ts`). */
  plants: Plants; x: number; z: number; arbres: boolean;
  vu: number;
}

/**
 * Secteur : tout ce qui est posé dans un carré de 1 500 m (chaussées, ouvrages, mobilier, bâtiments, stations, garages, relais, lieux).
 * Il est construit par petites tranches à l'approche du joueur et libéré au loin : mémoire et démarrage ne suivent pas la taille du monde.
 */
/** Maillage à poser : sa géométrie, dans le monde, et le nom de sa matière. Rien d'autre que des données : il peut venir du second fil. */
export interface Piece {
  geo: THREE.BufferGeometry; matiere: string; ombre: boolean; recoit: boolean;
  /** Éléments cassables : famille, rangs, et plage de sommets de chacun. */
  lot?: { famille: string; rangs: number[]; plages: [number, number][] };
}
/** Tout ce qu'il faut calculer pour un secteur ; la pose n'y ajoute que matières, images et maillages instanciés. */
export interface CalculSecteur { pieces: Piece[]; arbres: { x: number; y: number; z: number; e: number; palmier: boolean }[] }
interface Secteur extends Bloc {
  x0: number; z0: number;
  /** Portions de routes, en rangs de points (pairs). */
  troncons: { r: TronconRoute; i0: number; i1: number }[];
  noeuds: NoeudMonde[];
  bornes: number[]; lampadaires: number[]; panneaux: number[];
  zebras: DecorRoutier["zebras"]; separateurs: DecorRoutier["separateurs"]; piliers: DecorRoutier["piliers"]; piles: DecorRoutier["piles"]; rails: DecorRoutier["rails"];
  batiments: BatimentMonde[]; arbres: { x: number; z: number; e: number; palmier?: true }[];
  stations: DonneesMonde["stations"]; recharges: NonNullable<DonneesMonde["bornes"]>; relais: DonneesMonde["relais"]; lieux: DonneesMonde["lieux"]; garages: number[];
  groupe: THREE.Group | null;
  travail: Etapes | null;
  /** Calcul rendu par le second fil, ou « attendu » de lui. */
  calcul?: CalculSecteur | "attendu" | null;
  /** Pas encore noyé dans la brume. */
  montre?: boolean;
  /** Clés de ses éléments cassables dans `lotsMobilier`. */
  cles: string[];
}
const COTE_SECTEUR = 1500;
const BOITE = new THREE.Box3(), SPHERE = new THREE.Sphere();
/** Mesure un bloc fini. La marge laisse bouger ce qui s'y anime ou s'y renverse. */
function entourer(b: Bloc) {
  BOITE.makeEmpty(); b.groupe!.updateWorldMatrix(true, true);
  b.groupe!.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return; const i = o as THREE.InstancedMesh; if (i.isInstancedMesh ? !i.count : !o.geometry.getAttribute("position")?.count) return;
    if (i.isInstancedMesh) { if (!i.boundingSphere) i.computeBoundingSphere(); SPHERE.copy(i.boundingSphere!); } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); SPHERE.copy(o.geometry.boundingSphere!); }
    if (!(SPHERE.radius >= 0)) return; SPHERE.applyMatrix4(o.matrixWorld); BOITE.expandByPoint(SPHERE.center.clone().addScalar(SPHERE.radius)).expandByPoint(SPHERE.center.addScalar(-SPHERE.radius));
  });
  if (BOITE.isEmpty()) { b.x = b.z = 0; b.r = Infinity; return; }
  b.x = (BOITE.min.x + BOITE.max.x) / 2; b.z = (BOITE.min.z + BOITE.max.z) / 2; b.r = Math.hypot(BOITE.max.x - BOITE.min.x, BOITE.max.z - BOITE.min.z) / 2 + 12;
}
/** La brume est complète à 3 600 m : au-delà rien n'est affiché, et plus loin encore le secteur est libéré. */
/** Octets remis à la carte graphique en une image, au plus, quand un secteur entre en scène. */
const ENVOI_MAX = 1.5e6;
const poids = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; if (m instanceof THREE.InstancedMesh) { n += m.instanceMatrix.array.byteLength; return; } for (const a of Object.values(m.geometry.attributes as Record<string, THREE.BufferAttribute>)) n += a.array.byteLength; }); return n; };
const PORTEE_SECTEUR = 3650, OUBLI_SECTEUR = 4700, APRES_BRUME = 50;
/** Au démarrage et après une téléportation, ce rayon est construit d'un coup ; le reste suit, quelques millisecondes par image. */
const SECTEURS_DEMARRAGE = 1200, SECTEURS_IMMEDIATS = 250;

const FEU_VIF = [0xff2a1c, 0xffa31a, 0x2dff86].map((c) => new THREE.Color(c)), FEU_ETEINT = [0x3a0c0a, 0x3a260a, 0x0a3018].map((c) => new THREE.Color(c));

export class DecorProcedural {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group();
  private donnees: DonneesMonde;
  /** Carte réelle : bâtiments, eaux et arbres à part ; terrain à mailles de 5 m. */
  private reel: DecorReel | null = null;
  private circuit: DecorCircuit | null = null;
  private segChunk: number;
  private grilleNoeuds = new Map<string, DonneesMonde["noeuds"]>();
  private carte: Carte;
  private zoneVille: ZoneRect;
  protected matTerrain!: THREE.MeshStandardMaterial;
  private matRoutes!: Record<SurfaceRoute, THREE.MeshStandardMaterial>;
  private matAutoroute!: THREE.MeshStandardMaterial;
  private matAccotement!: THREE.MeshStandardMaterial;
  private matTerrePlein!: THREE.MeshStandardMaterial;
  private matVibreur!: THREE.MeshStandardMaterial;
  private matEsplanade!: THREE.MeshStandardMaterial;
  private matTalus!: THREE.MeshStandardMaterial;
  private matAire!: THREE.MeshStandardMaterial;
  private matAirePaves!: THREE.MeshStandardMaterial;
  private matDecor!: THREE.MeshStandardMaterial;
  private matFacade!: THREE.MeshStandardMaterial;
  private matMarquage!: THREE.MeshStandardMaterial;
  private matPanneaux!: THREE.MeshStandardMaterial;
  private matRdc!: THREE.MeshStandardMaterial;
  private matTetes!: THREE.MeshBasicMaterial;
  private matTeteEteinte!: THREE.MeshStandardMaterial;
  // Mobilier cassable : lots fusionnés avec plages par élément
  /** Clé « borne:12 », « lampadaire:3 », « mat:5 » ou « face:5 » : lot fusionné du secteur chargé, et rang dans ce lot. */
  private lotsMobilier = new Map<string, [LotCassable, number]>();
  private tetes = new Map<number, [THREE.InstancedMesh, number]>();
  private secteurs = new Map<string, Secteur>();
  private enAttente: Secteur[] = [];
  private portee = PORTEE_SECTEUR; private porteeArbres = Infinity;
  /** Qualité d'image : rien au-delà de la brume, arbres isolés près du joueur seulement. */
  regler(m: { brume: number; arbres: number }) { this.portee = Math.min(PORTEE_SECTEUR, m.brume + APRES_BRUME); this.porteeArbres = m.arbres; VUE_ARBRES.value = Math.min(1e6, m.arbres); this.revuX = Infinity; this.trierArbres(true); }
  private centreSol = { value: new THREE.Vector2() };
  private arbresX = Infinity; private arbresZ = Infinity;
  private trierArbres(force = false) {
    if (!force && (this.porteeArbres === Infinity || Math.hypot(this.posX - this.arbresX, this.posZ - this.arbresZ) < 12)) return; this.arbresX = this.posX; this.arbresZ = this.posZ;
    for (const c of this.chunks.values()) { const d = Math.hypot(c.x - this.posX, c.z - this.posZ); c.arbres = d < this.porteeArbres + TAILLE_CHUNK * Math.SQRT1_2; } // la tuile entière reste ; chaque arbre s'arrête à sa propre distance
  }
  /** Écarte les blocs entiers que `champ` ne voit pas. Une caméra détachée du joueur les garde tous. */
  elaguer(champ: { voit(x: number, z: number, r: number): boolean }) {
    let mesures = 0;
    const voir = (b: Bloc, montre: boolean) => {
      if (b.r === undefined) { if (!montre || mesures++) return; entourer(b); }
      b.groupe!.visible = montre && champ.voit(b.x!, b.z!, b.r!);
    };
    for (const s of this.secteurs.values()) if (s.groupe && !s.travail) voir(s, s.montre !== false);
    for (const c of this.chunks.values()) voir(c, true);
    this.semis.suivre(this.chunks.values(), this.posX, this.posZ);
  }
  /** Pins, arbres, cyprès, rochers, puis leurs taches au sol. */
  private semis = new Semis(5, (e, max) => {
    if (e === 4) { const im = ombresSolMobiles(max); ranger(im, PIED_ARBRE); return im; }
    const im = new THREE.InstancedMesh([this.geoPin, this.geoArbre, this.geoCypres, this.geoRoc][e], this.matVeg, max); im.castShadow = im.receiveShadow = true; return im;
  });
  private revuX = Infinity;
  private revuZ = Infinity;
  private lentilles: THREE.InstancedMesh | null = null;
  private etatsFeux: EtatFeu[] = [];
  private geoTete = new THREE.BoxGeometry(0.6, 0.1, 0.3);
  private geometriesAbattues = new Map<string, THREE.BufferGeometry[]>();
  private matriceNulle = new THREE.Matrix4().makeScale(0, 0, 0);
  private matriceTmp = new THREE.Matrix4();
  private geoPinSobre!: THREE.BufferGeometry;
  private geoArbreVille!: THREE.BufferGeometry;
  private geoPalmier!: THREE.BufferGeometry;
  /** Lieux réels : planté à une échelle plus grande. */
  private geoArbreReel!: THREE.BufferGeometry;
  private dernierCx = Infinity;
  private dernierCz = Infinity;
  private resteACreer = false;
  private matVeg!: THREE.MeshStandardMaterial;
  private geoPin!: THREE.BufferGeometry;
  private geoArbre!: THREE.BufferGeometry;
  private geoCypres!: THREE.BufferGeometry;
  private geoRoc!: THREE.BufferGeometry;
  private textures: THREE.Texture[] = [];
  private eau!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private chunks = new Map<string, ChunkEnt>();
  private tick = 0;
  private geometriesDispose: THREE.BufferGeometry[] = [];
  private materiauxDispose: THREE.Material[] = [];

  /** `partage` : décor dont on reprend les matières (tuiles d'un lieu réel), ou « calcul » : sans matière ni image, pour `calculer` seulement. */
  constructor(donnees: DonneesMonde, carte: Carte, partage?: DecorProcedural | "calcul") {
    this.donnees = donnees;
    this.carte = carte;
    this.zoneVille = empriseVille(donnees); this.groupe.add(this.semis.groupe);
    this.segChunk = donnees.reel || donnees.explo ? 48 : SEG_CHUNK;
    for (const nd of donnees.noeuds) { const r = (nd.rayon ?? 0) + 2; for (let i = Math.floor((nd.x - r) / 64); i <= Math.floor((nd.x + r) / 64); i++) for (let j = Math.floor((nd.z - r) / 64); j <= Math.floor((nd.z + r) / 64); j++) { const k = `${i},${j}`, l = this.grilleNoeuds.get(k); if (l) l.push(nd); else this.grilleNoeuds.set(k, [nd]); } }
    if (partage === "calcul") { this.repartirSecteurs(); return; }
    if (partage) { this.partage = partage; for (const k of Object.keys(partage)) if (/^(mat|geo)[A-Z]/.test(k)) (this as unknown as Record<string, unknown>)[k] = (partage as unknown as Record<string, unknown>)[k]; return; }

    this.matTerrain = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.01,
      side: THREE.FrontSide,
    });
    this.matTalus = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.01,
      side: THREE.DoubleSide,
    });
    this.materiauxDispose.push(this.matTerrain, this.matTalus);

    const surfaces: SurfaceRoute[] = ["bitume", "paves", "gravier", "terre"];
    this.matRoutes = {} as Record<SurfaceRoute, THREE.MeshStandardMaterial>;
    for (const s of surfaces) {
      const tex = textureRoute(s);
      this.textures.push(tex);
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: s === "bitume" ? 0.72 : 0.88,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.matRoutes[s] = m;
      this.materiauxDispose.push(m);
    }
    const texA = textureAutoroute();
    const texAcc = textureAccotement();
    const texVib = textureVibreur();
    const texEsp = textureEsplanade();
    this.textures.push(texA, texAcc, texVib, texEsp);
    texEsp.repeat.set(
      (this.zoneVille.xMax - this.zoneVille.xMin) / 24,
      (this.zoneVille.zMax - this.zoneVille.zMin) / 24,
    );

    this.matAutoroute = new THREE.MeshStandardMaterial({
      map: texA, roughness: 0.70, metalness: 0.03,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    this.matAccotement = new THREE.MeshStandardMaterial({
      map: texAcc, roughness: 0.94, metalness: 0.01,
    });
    this.matVibreur = new THREE.MeshStandardMaterial({
      map: texVib, roughness: 0.65, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.matEsplanade = new THREE.MeshStandardMaterial({
      map: texEsp, roughness: 0.90, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
    this.matTerrePlein = toon({ color: 0x74777a, roughness: 0.9, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.matAire = toon({ color: 0x444952, roughness: 0.76, metalness: 0.03, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.matAirePaves = toon({ color: 0xaba598, roughness: 0.88, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.matDecor = toon({ vertexColors: true, roughness: 0.76, metalness: 0.08 });
    const texF = texturesFacade(), texR = texturesRdc();
    this.textures.push(texF.jour, texF.nuit, texR.jour, texR.nuit);
    this.matFacade = new THREE.MeshStandardMaterial({ map: texF.jour, emissiveMap: texF.nuit, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.82, metalness: 0.02 });
    this.matRdc = new THREE.MeshStandardMaterial({ map: texR.jour, emissiveMap: texR.nuit, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.7, metalness: 0.05 });
    this.matTetes = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });
    this.matTeteEteinte = toon({ color: 0x4a4f58, roughness: 0.6 });
    this.materiauxDispose.push(this.matTeteEteinte);
    this.matMarquage = toon({ color: 0xf2f1ea, roughness: 0.62, metalness: 0.0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const texP = texturePanneaux();
    this.textures.push(texP);
    this.matPanneaux = new THREE.MeshStandardMaterial({ map: texP, alphaTest: 0.5, roughness: 0.55, metalness: 0.1 });
    this.materiauxDispose.push(this.matFacade, this.matRdc, this.matTetes, this.matMarquage, this.matPanneaux);
    this.materiauxDispose.push(this.matAutoroute, this.matAccotement, this.matTerrePlein, this.matVibreur, this.matEsplanade, this.matAire, this.matAirePaves, this.matDecor);

    // Géométries partagées pour la végétation par chunk
    const sapin = new Atelier().tube([0, 0, 0], [0, 1.8, 0], 0.28, 0x6b4a35, 0.20, 6);
    for (let i = 0; i < 4; i++) {
      sapin.ajouter(
        new THREE.ConeGeometry(2.6 - i * 0.52, 3.3 - i * 0.22, 8),
        i % 2 ? 0x3f7448 : 0x33623d,
        place([0, 2.8 + i * 1.9, 0], [0, i * 0.6, 0]),
      );
    }
    this.geoPin = sapin.geometrie();

    const feuillu = new Atelier().tube([0, 0, 0], [0.1, 3.2, 0], 0.34, 0x6f5140, 0.22, 6);
    ([[0, 5.0, 0, 2.3, 0x5f9446], [1.3, 4.3, 0.6, 1.55, 0x528540], [-1.3, 4.4, -0.4, 1.6, 0x6ba24c], [0.2, 6.4, -0.3, 1.55, 0x78ae54]] as number[][])
      .forEach(([x, y, z, r, c]) => feuillu.ajouter(new THREE.IcosahedronGeometry(r, 1), c, place([x, y, z], [r, x, 0], [1, 0.86, 1])));
    this.geoArbre = feuillu.geometrie();

    this.geoCypres = new Atelier()
      .tube([0, 0, 0], [0, 1.8, 0], 0.24, 0x5c3e26, 0.18, 6)
      .ajouter(new THREE.ConeGeometry(1.15, 9.2, 7).translate(0, 6.0, 0), 0x264b2e)
      .geometrie();

    const geoRoc = new THREE.DodecahedronGeometry(2.1, 0);
    geoRoc.scale(1.25, 0.78, 1.05);
    const posR = geoRoc.getAttribute("position");
    const colR = new Float32Array(posR.count * 3);
    for (let i = 0; i < posR.count; i++) { colR[i * 3] = 0.56; colR[i * 3 + 1] = 0.51; colR[i * 3 + 2] = 0.47; }
    geoRoc.setAttribute("color", new THREE.BufferAttribute(colR, 3));
    this.geoRoc = geoRoc;

    this.matVeg = limiterArbres(toon({ vertexColors: true, roughness: 0.88, metalness: 0.02 }));
    // Arbre d'alignement : 6 à 8 m le long des rues, une douzaine sur les places ; le houppier commence au-dessus des passants et des panneaux.
    this.geoArbreVille = new Atelier()
      .tube([0, 0, 0], [0, 4.7, 0], 0.22, 0x6f5140, 0.15, 5)
      .ajouter(new THREE.IcosahedronGeometry(2.1, 0), 0x5f9446, place([0, 6.7, 0], [0, 0, 0], [1, 1.35, 1]))
      .geometrie();
    // Palmier du front de mer : stipe un peu penché, palmes en deux morceaux qui montent puis retombent
    const palmier = new Atelier().tube([0, 0, 0], [0.12, 3.6, 0], 0.24, 0x8a7355, 0.17, 6).tube([0.12, 3.6, 0], [0.34, 7, 0], 0.17, 0x927b5c, 0.14, 6).ajouter(new THREE.IcosahedronGeometry(0.34, 0), 0x7a6a3c, place([0.34, 7, 0], [0, 0, 0]));
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2, haut = k % 3 === 0 ? 0.5 : 0.12, vert = k % 2 ? 0x4f8a3e : 0x629c48;
      const palme = (r0: number, y0: number, r1: number, y1: number, l0: number, l1: number) => { const g = new THREE.CylinderGeometry(l1, l0, Math.hypot(r1 - r0, y1 - y0), 4, 1); g.scale(1, 1, 0.16); g.rotateX(Math.PI / 2 - Math.atan2(y1 - y0, r1 - r0)); g.translate(0, (y0 + y1) / 2, (r0 + r1) / 2); g.rotateY(Math.PI / 2 - a); g.translate(0.34, 7.1, 0); return g; };
      palmier.ajouter(palme(0.1, 0, 1.5, haut + 0.3, 0.12, 0.36), vert).ajouter(palme(1.5, haut + 0.3, 2.9, haut - 1.15, 0.36, 0.05), vert);
    }
    this.geoPalmier = palmier.geometrie();
    this.geoArbreReel = new Atelier()
      .tube([0, 0, 0], [0, 2.7, 0], 0.2, 0x6f5140, 0.14, 5)
      .ajouter(new THREE.IcosahedronGeometry(2.1, 0), 0x5f9446, place([0, 4.3, 0], [0, 0, 0], [1, 0.9, 1]))
      .geometrie();
    this.geoPinSobre = new Atelier().tube([0, 0, 0], [0, 1.4, 0], 0.22, 0x5c4433, 0.16, 5)
      .ajouter(new THREE.ConeGeometry(2.1, 4.2, 6).translate(0, 3.2, 0), 0x2f5a37).ajouter(new THREE.ConeGeometry(1.4, 4.4, 6).translate(0, 6.2, 0), 0x3b6b42).geometrie();
    this.geometriesDispose.push(this.geoPinSobre, this.geoPin, this.geoArbre, this.geoCypres, this.geoRoc, this.geoArbreVille, this.geoPalmier, this.geoArbreReel);
    this.materiauxDispose.push(this.matVeg);

    // Mer animée : dépasse le monde d'au moins la portée du brouillard
    const coteEau = Math.max(26000, donnees.rayon * 2 + 9000);
    const geoEau = new THREE.PlaneGeometry(coteEau, coteEau, 64, 64).rotateX(-Math.PI / 2);
    const matEau = creerEauShader(false, donnees.lieux.filter((l) => l.anse && !l.anse.lagune));
    this.eau = new THREE.Mesh(geoEau, matEau);
    this.eau.position.y = 0;
    this.eau.visible = !donnees.reel && !donnees.explo;
    this.groupe.add(this.eau);
    // Lagunes : même eau, sans houle, à l'altitude de leur plage
    for (const l of donnees.lieux) if (l.anse?.lagune) {
      const g = new THREE.ShapeGeometry(new THREE.Shape(contourLagune().map(([u, w]) => new THREE.Vector2(u, -w)))).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, this.matLagune ??= creerEauShader(true, [l]));
      m.position.set(l.x, l.anse.niveau, l.z); m.rotation.y = -l.cap; this.groupe.add(m); this.geometriesDispose.push(g);
    }
    if (this.matLagune) this.materiauxDispose.push(this.matLagune);
    this.geometriesDispose.push(geoEau);
    this.materiauxDispose.push(matEau);

    this.campagne = new DecorCampagne(carte, (this.gares = new Gares(carte)));
    if (!donnees.reel?.greffe) this.construireHorizon();
    if (!donnees.reel && !donnees.explo) this.construireEsplanadeVille();
    this.geometriesDispose.push(this.geoTete);
    finir(this.construireFeux());
    if (donnees.reel) this.construireReel();
    this.repartirSecteurs();
    this.construireRelais();
    for (const m of [...this.groupe.children]) {
      if (!(m instanceof THREE.Mesh) || m instanceof THREE.InstancedMesh || m === this.eau) continue;
      const geo: THREE.BufferGeometry = m.geometry;
      if ((geo.getIndex() ?? geo.getAttribute("position")).count < 9000 || Array.isArray(m.material)) continue;
      const tuiles = decouperEnTuiles(m, donnees.reel || donnees.explo ? 700 : m.name === "horizon" ? TUILE_HORIZON : TUILE);
      if (tuiles.length < 2) { for (const t of tuiles) t.geometry.dispose(); continue; }
      this.groupe.remove(m); this.geometriesDispose.push(geo); this.groupe.add(...tuiles);
    }

    const dep = carte.depart();
    this.suivre(new THREE.Vector3(dep.x, 0, dep.z), 0, true);
  }

  private matLagune?: THREE.ShaderMaterial;
  private eaux() { return this.matLagune ? [this.eau.material, this.matLagune] : [this.eau.material]; }
  private couleurTerrain(x: number, z: number, y: number, pente: number): [number, number, number] {
    if (this.donnees.reel) return this.donnees.reel.couleurSol(x, z);
    if (this.donnees.explo) return this.donnees.explo.couleurSol(x, z);
    const b = this.donnees.lireBiome(x, z, y);
    const base = COUL_BIOME[b];
    const varBruit = (hash2(x * 0.03, z * 0.03) - 0.5) * 0.055;
    let r = base[0] + varBruit, g = base[1] + varBruit, bl = base[2] + varBruit * 0.8;
    if (b === "cote" || b === "plaine" || b === "foret") {
      // Prés plus gras ou plus secs, par larges nappes : l'herbe n'est pas un tapis uni
      const n = Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2.1) * Math.sin(z * 0.013 + Math.sin(x * 0.006) * 1.8), sec = Math.max(0, n), gras = Math.max(0, -n);
      r *= 1 + 0.30 * sec - 0.22 * gras; g *= 1 + 0.10 * sec - 0.12 * gras; bl *= 1 + 0.12 * sec - 0.15 * gras;
    }
    if (y > 16 && pente > 0.44) {
      const k = lisse(0.44, 0.76, pente);
      const rock = b === "canyon" ? [0.60, 0.36, 0.24] : [0.49, 0.48, 0.46];
      r = melange(r, rock[0], k);
      g = melange(g, rock[1], k);
      bl = melange(bl, rock[2], k);
    }
    // La limite de la plage ondule : pas de courbe de niveau tracée à la règle
    const plage = y + Math.sin(x * 0.043 + Math.sin(z * 0.031) * 1.7) * 0.7;
    if (y > 0 && plage < HAUT_PLAGE[1]) {
      const k = lisse(HAUT_PLAGE[0], HAUT_PLAGE[1], plage);
      r = melange(SABLE[0], r, k); g = melange(SABLE[1], g, k); bl = melange(SABLE[2], bl, k);
    }
    const greve = sableEn(this.donnees.lieux, x, z);
    if (greve) { r = melange(r, BLOND[0], greve); g = melange(g, BLOND[1], greve); bl = melange(bl, BLOND[2], greve); }
    const bois = litiere(this.carte, x, z) * (1 - greve);
    if (bois) { r = melange(r, 0.062, bois); g = melange(g, 0.085, bois); bl = melange(bl, 0.034, bois); }
    return [borne(r, 0, 1), borne(g, 0, 1), borne(bl, 0, 1)];
  }

  /** Relief lointain : grille calculée par la carte, garantie sous toutes les chaussées. */
  private construireHorizon() {
    const gh = this.carte.grilleHorizon?.();
    if (!gh) return;
    const geo = new THREE.PlaneGeometry(gh.taille, gh.taille, gh.n - 1, gh.n - 1).rotateX(-Math.PI / 2);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3), creux = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, gh.loin[i]); creux[i] = Math.max(0, gh.loin[i] - gh.ys[i]);
      const [r, g, b] = this.couleurTerrain(x, z, this.donnees.hauteurNaturelle(x, z), 0.14);
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("creux", new THREE.BufferAttribute(creux, 1)); geo.computeVertexNormals();
    // Autour du joueur, le relief grossier s'enfonce sous les tuiles détaillées ; au-delà d'elles, il reprend sa vraie hauteur.
    const mat = this.matTerrain.clone(), centre = this.centreSol, bord = RAYON_ACTIF * TAILLE_CHUNK; this.materiauxDispose.push(mat); mat.customProgramCacheKey = () => "horizon";
    mat.onBeforeCompile = (s) => {
      s.uniforms.centreSol = centre;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float creux; uniform vec2 centreSol;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvec2 ecart = abs((modelMatrix * vec4(position, 1.)).xz - centreSol); transformed.y -= creux * (1. - smoothstep(${(bord + 40).toFixed(1)}, ${(bord + 160).toFixed(1)}, max(ecart.x, ecart.y)));`);
    };
    const m = new THREE.Mesh(geo, mat); m.name = "horizon";
    m.receiveShadow = false;
    this.groupe.add(m);
    this.geometriesDispose.push(geo);
  }

  /** Herbe du pourtour du plateau, fondue dans la dalle. */
  private construirePelouseVille() {
    const p = this.carte.pelouseVille?.(); if (!p) return; const { n, m, cases } = p, W = m + 1, pos = new Float32Array((n + 1) * W * 3), col = new Float32Array((n + 1) * W * 4), idx: number[] = [];
    const plein = (i: number, j: number) => i < 0 || j < 0 || i >= n || j >= m || cases[i * m + j] === 1;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const k = i * W + j, x = p.x0 + (i === n ? this.zoneVille.xMax - p.x0 : i * PAS_PELOUSE), z = p.z0 + (j === m ? this.zoneVille.zMax - p.z0 : j * PAS_PELOUSE), [r, g, b] = this.couleurTerrain(x, z, this.donnees.hauteurNaturelle(x, z), 0.05);
      pos.set([x, ALTITUDE_VILLE + 0.03, z], k * 3); col.set([r, g, b, plein(i, j) && plein(i - 1, j) && plein(i, j - 1) && plein(i - 1, j - 1) ? 1 : 0], k * 4);
      if (i < n && j < m && cases[i * m + j]) idx.push(k, k + 1, k + W + 1, k, k + W + 1, k + W);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.01, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), M = new THREE.Mesh(g, mat);
    M.name = "pelouse-ville"; M.receiveShadow = true; M.renderOrder = -1; this.groupe.add(M); this.geometriesDispose.push(g); this.materiauxDispose.push(mat);
  }

  /** Esplanade urbaine continue de Port-Azur (dalles pierre claire, zéro herbe sous les immeubles). */
  private construireEsplanadeVille() {
    const w = this.zoneVille.xMax - this.zoneVille.xMin;
    const d = this.zoneVille.zMax - this.zoneVille.zMin;
    const cx = (this.zoneVille.xMin + this.zoneVille.xMax) / 2;
    const cz = (this.zoneVille.zMin + this.zoneVille.zMax) / 2;
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.matEsplanade);
    mesh.position.set(cx, ALTITUDE_VILLE + 0.004, cz);
    mesh.receiveShadow = true;
    this.groupe.add(mesh);
    this.geometriesDispose.push(geo);

    this.construirePelouseVille();
    // Bordure périmétrique nette (muret bas entourant le plateau urbain)
    const bord = new Atelier();
    const h = 1.6, e = 1.4;
    bord.boite([w + e * 2, h, e], [cx, ALTITUDE_VILLE - h / 2 - 0.06, this.zoneVille.zMin - e / 2], 0x9b9890);
    bord.boite([w + e * 2, h, e], [cx, ALTITUDE_VILLE - h / 2 - 0.06, this.zoneVille.zMax + e / 2], 0x9b9890);
    bord.boite([e, h, d], [this.zoneVille.xMin - e / 2, ALTITUDE_VILLE - h / 2 - 0.06, cz], 0x9b9890);
    bord.boite([e, h, d], [this.zoneVille.xMax + e / 2, ALTITUDE_VILLE - h / 2 - 0.06, cz], 0x9b9890);
    const gBord = bord.geometrie();
    if (gBord) {
      const mBord = new THREE.Mesh(gBord, toon({ vertexColors: true, roughness: 0.88 }));
      mBord.receiveShadow = true;
      this.groupe.add(mBord);
      this.geometriesDispose.push(gBord);
      this.materiauxDispose.push(mBord.material);
    }
  }

  /** Bâtit une tuile de terrain et ses plantes, une rangée de points par étape. */
  private *creerChunk(cx: number, cz: number): Etapes<ChunkEnt> {
    const groupe = new THREE.Group(), SEG_CHUNK = this.segChunk;
    const x0 = cx * TAILLE_CHUNK, z0 = cz * TAILLE_CHUNK;
    const geo = new THREE.PlaneGeometry(TAILLE_CHUNK, TAILLE_CHUNK, SEG_CHUNK, SEG_CHUNK).rotateX(-Math.PI / 2);
    geo.translate(x0 + TAILLE_CHUNK / 2, 0, z0 + TAILLE_CHUNK / 2);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const nL = SEG_CHUNK + 1, pasG = TAILLE_CHUNK / SEG_CHUNK;
    const terrain = this.carte.hauteurTerrainRendu ?? this.carte.hauteurSol;

    yield; for (let i = 0; i < pos.count; i++) { if (i && i % (nL * 2) === 0) yield; pos.setY(i, terrain(pos.getX(i), pos.getZ(i))); }
    for (let i = 0; i < pos.count; i++) {
      if (i % (nL * 2) === 0) yield;
      // Pente par différences finies sur la grille du chunk (aucun appel de relief supplémentaire)
      const ix = i % nL, iz = (i - ix) / nL;
      const iE = ix < nL - 1 ? i + 1 : i, iO = ix > 0 ? i - 1 : i, iS = iz < nL - 1 ? i + nL : i, iN = iz > 0 ? i - nL : i;
      const pente = Math.hypot((pos.getY(iE) - pos.getY(iO)) / ((iE - iO) * pasG || 1), (pos.getY(iS) - pos.getY(iN)) / (((iS - iN) / nL) * pasG || 1));
      const [r, g, b] = this.couleurTerrain(pos.getX(i), pos.getZ(i), pos.getY(i), pente);
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    yield; geo.computeVertexNormals(); yield;
    const mesh = new THREE.Mesh(geo, this.matTerrain);
    mesh.receiveShadow = true;
    groupe.add(mesh);

    // Végétation streamée O(1) locale au chunk (pas 48 m)
    const matsPin: THREE.Matrix4[] = [];
    const matsArbre: THREE.Matrix4[] = [];
    const matsCypres: THREE.Matrix4[] = [];
    const matsRoc: THREE.Matrix4[] = [];
    const matsOmbre: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const pasVeg = 48;

    // Semis fourni par la carte : l'obstacle de chaque plante est exactement là où elle est affichée
    const nCell = TAILLE_CHUNK / pasVeg;
    if (this.carte.plante) for (let kx = 0; kx < nCell; kx++) for (let kz = 0; kz < nCell; kz++) {
      if (kz === 0) yield;
      const pl = this.carte.plante(cx * nCell + kx, cz * nCell + kz);
      if (!pl) continue;
      // Pied et ombre posés sur la facette affichée, qui coupe les creux et les bosses entre deux points du maillage.
      const fx = Math.min(SEG_CHUNK - 1e-6, Math.max(0, (pl.x - x0) / pasG)), fz = Math.min(SEG_CHUNK - 1e-6, Math.max(0, (pl.z - z0) / pasG)), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, w = fz - iz;
      const h = (i: number, j: number) => pos.getY(j * nL + i), a = h(ix, iz), b = h(ix, iz + 1), c = h(ix + 1, iz + 1), d = h(ix + 1, iz);
      const gx = u + w < 1 ? d - a : c - b, gz = u + w < 1 ? b - a : c - d, ySol = u + w < 1 ? a + u * gx + w * gz : c - (1 - u) * gx - (1 - w) * gz;
      dummy.position.set(pl.x, Math.min(pl.y, ySol), pl.z);
      const geoPl = pl.genre === "pin" ? this.geoPin : pl.genre === "arbre" ? this.geoArbre : pl.genre === "cypres" ? this.geoCypres : this.geoRoc;
      matsOmbre.push(placerOmbreSol(pl.x, ySol, pl.z, rayonCouronne(geoPl) * pl.e * 1.18, -gx / pasG, -gz / pasG));
      dummy.rotation.set(0, pl.rot, 0);
      dummy.scale.setScalar(pl.e);
      dummy.updateMatrix();
      (pl.genre === "pin" ? matsPin : pl.genre === "arbre" ? matsArbre : pl.genre === "cypres" ? matsCypres : matsRoc).push(dummy.matrix.clone());
    }

    yield; const plants: Plants = [matsPin, matsArbre, matsCypres, matsRoc, matsOmbre].map((l) => { if (!l.length) return null; const t = new Float32Array(l.length * 16); l.forEach((m, i) => m.toArray(t, i * 16)); return t; });

    this.groupe.add(groupe);
    // Le demi-carré et de quoi loger les couronnes qui dépassent.
    const x = x0 + TAILLE_CHUNK / 2, z = z0 + TAILLE_CHUNK / 2;
    return { groupe, geoTerrain: geo, plants, x, z, r: TAILLE_CHUNK * Math.SQRT1_2 + 14, arbres: Math.hypot(x - this.posX, z - this.posZ) < this.porteeArbres + TAILLE_CHUNK * Math.SQRT1_2, vu: this.tick };
  }

  /**
   * Coupe du sol depuis (x0, z0), au bord d'une chaussée, vers (ux, uz) : jusqu'au relief, ou jusqu'à la chaussée voisine, sous laquelle
   * elle se glisse. Toutes les coupes ont le même nombre de points.
   */
  private ponts: { r: TronconRoute; x0: number; x1: number; z0: number; z1: number }[] | null = null;
  /** Dessous du tablier de pont à la verticale de (x, z), sinon l'infini : ni remblai de culée ni talus de bretelle ne doivent percer la chaussée. */
  private sousTablier(x: number, z: number): number {
    this.ponts ??= this.donnees.routes.filter((r) => r.niveau > 0).map((r) => { const X = r.points.map((q) => q.x), Z = r.points.map((q) => q.z), m = r.largeur; return { r, x0: Math.min(...X) - m, x1: Math.max(...X) + m, z0: Math.min(...Z) - m, z1: Math.max(...Z) + m }; });
    let bas = Infinity;
    for (const { r, x0, x1, z0, z1 } of this.ponts) {
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const P = r.points; let m = 900, k = -1;
      for (let i = 0; i < P.length; i++) { const e = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (e < m) { m = e; k = i; } }
      if (k < 0) continue;
      const q = P[k], lat = (x - q.x) * -q.tz + (z - q.z) * q.tx, long = (x - q.x) * q.tx + (z - q.z) * q.tz;
      if (Math.abs(lat) < r.largeur / 2 + 0.9 && (k > 0 || long > -0.2) && (k < P.length - 1 || long < 0.2)) bas = Math.min(bas, q.y + q.devers * lat - 0.35);
    }
    return bas;
  }

  private coupeRemblai(id: string, x0: number, y0: number, z0: number, ux: number, uz: number, pas: readonly number[]): Colonne {
    const l: Colonne = [[x0, y0 - 0.006, z0]]; let fini = false, avant = 0;
    const en = (d: number) => [x0 + ux * d, z0 + uz * d] as const, pris = (x: number, z: number) => this.distanceRoute(x, z, id) < 0.05 || this.dansPlateau(x, z, 0.1);
    for (const e of pas) {
      if (fini) { l.push(l[l.length - 1]); continue; }
      let d = e, [x, z] = en(d);
      if (pris(x, z)) { // Bord exact de la chaussée voisine, puis un pan qui plonge dessous
        let a = avant, b = d; for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (pris(...en(m))) b = m; else a = m; }
        d = a; [x, z] = en(d); fini = true;
      }
      l.push([x, Math.min(this.carte.hauteurSol(x, z, -1e9) - 0.03, this.sousTablier(x, z)), z]); avant = d;
      if (fini) { const [u, v] = en(d + 0.8); l.push([u, l[l.length - 1][1] - 0.35, v]); }
    }
    if (!fini) l.push(l[l.length - 1]);
    return l;
  }

  /** Distance au bord revêtu de la route au sol la plus proche. */
  private distanceRoute(x: number, z: number, sauf?: string): number {
    return this.carte.bordRoute ? this.carte.bordRoute(x, z, sauf) : Infinity;
  }

  /** Vrai si (x, z) est sur le plateau d'un carrefour (marge en mètres au-delà du rayon). */
  private dansPlateau(x: number, z: number, marge = 0): boolean {
    for (const nd of this.grilleNoeuds.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []) {
      if (Math.hypot(x - nd.x, z - nd.z) < (nd.rayon ?? 0) + marge) return true;
    }
    return false;
  }

  private secteurEn(x: number, z: number): Secteur {
    const cx = Math.floor(x / COTE_SECTEUR), cz = Math.floor(z / COTE_SECTEUR), k = `${cx},${cz}`;
    let s = this.secteurs.get(k);
    if (!s) this.secteurs.set(k, (s = { x0: cx * COTE_SECTEUR, z0: cz * COTE_SECTEUR, troncons: [], noeuds: [], bornes: [], lampadaires: [], panneaux: [], zebras: [], separateurs: [], piliers: [], piles: [], rails: [], batiments: [], arbres: [], stations: [], recharges: [], relais: [], lieux: [], garages: [], groupe: null, travail: null, cles: [] }));
    return s;
  }

  /** Range chaque élément du monde dans son secteur ; rien n'est construit ici. */
  private repartirSecteurs() {
    const d = this.donnees, decor = this.carte.decor, en = (q: { x: number; z: number }) => this.secteurEn(q.x, q.z);
    for (const r of d.routes) {
      if (r.voisine) continue;
      let dernier: Secteur | null = null;
      for (let i = 0; i < r.points.length - 1; i += 2) {
        const j = Math.min(r.points.length - 1, i + 2), a = r.points[i], b = r.points[j], s = this.secteurEn((a.x + b.x) / 2, (a.z + b.z) / 2);
        if (s === dernier) s.troncons[s.troncons.length - 1].i1 = j; else s.troncons.push({ r, i0: i, i1: j });
        dernier = s;
      }
    }
    for (const nd of d.noeuds) if (!nd.voisin) en(nd).noeuds.push(nd);
    if (decor) {
      decor.bornes.forEach((q, i) => en(q).bornes.push(i));
      decor.lampadaires.forEach((q, i) => en(q).lampadaires.push(i));
      decor.panneaux.forEach((q, i) => en(q).panneaux.push(i));
      for (const q of decor.zebras) this.secteurEn(q[0], q[2]).zebras.push(q);
      for (const q of decor.separateurs) this.secteurEn(q.x1, q.z1).separateurs.push(q);
      for (const q of decor.piliers) en(q).piliers.push(q);
      for (const q of decor.piles) en(q).piles.push(q);
      for (const q of decor.rails) this.secteurEn(q.x1, q.z1).rails.push(q);
    }
    if (!d.reel && !d.explo) { for (const b of d.batiments) en(b).batiments.push(b); for (const q of d.arbres ?? []) en(q).arbres.push(q); }
    for (const q of d.stations) en(q).stations.push(q);
    for (const q of d.bornes ?? []) en(q).recharges.push(q);
    d.garages.forEach((q, i) => en(q).garages.push(i));
    for (const q of d.relais) en(q).relais.push(q);
    for (const q of d.lieux) en(q).lieux.push(q);
  }

  /** Marquages déjà calculés : une route traverse plusieurs secteurs. */
  private marquages = new Map<TronconRoute, ReturnType<typeof marquagesDeRoute>>();

  private nettes: MarquesNettes | null = null;
  /** Construit un secteur ; chaque `yield` est un endroit où l'on peut s'arrêter jusqu'à l'image suivante. */
  private *batirSecteur(s: Secteur): Etapes {
    const groupe = new THREE.Group();
    s.cles = [];
    const calcul = s.calcul && s.calcul !== "attendu" ? s.calcul : yield* this.calculerSecteur(s); s.calcul = null;
    yield* this.poserCalcul(s, calcul, groupe);
    const sol = (x: number, z: number) => this.carte.hauteurSol(x, z);
    for (const q of s.stations) { groupe.add(yield* etapesStation(q, sol, this.donnees.stations)); yield; }
    for (const q of s.recharges) { groupe.add(yield* etapesBorne(q, sol)); yield; }
    for (const i of s.garages) { const m = yield* etapesGarage(this.donnees.garages[i], sol); this.ateliers.set(i, m); groupe.add(m); yield; }
    for (const q of s.relais) { groupe.add(yield* etapesRelais(q, sol)); yield; }
    if (s.lieux.length) groupe.add(yield* etapesLieux(s.lieux, sol)); yield;
    // Le mobilier couché avant que le secteur soit libéré l'est toujours.
    for (const cle of this.geometriesAbattues.keys()) if (s.cles.includes(cle.replace("panneau:", "mat:"))) this.montrerMobilier(cle, false);
    // Mis en scène par paquets : la carte graphique reçoit au plus un ou deux mégaoctets par image.
    const scene = (s.groupe = new THREE.Group()); this.groupe.add(scene); let octets = 0;
    for (const o of [...groupe.children]) { scene.add(o); petitsDetails(o); octets += poids(o); if (octets > ENVOI_MAX) { octets = 0; yield IMAGE; } }
    s.travail = null;
  }

  private *calculerSecteur(s: Secteur): Etapes<CalculSecteur> {
    const c: CalculSecteur = { pieces: [], arbres: [] };
    yield* this.construireRoutesEtOuvrages(s, c.pieces);
    yield* this.construireBatiments(s, c);
    return c;
  }
  /** Le même calcul d'une traite, pour le second fil. */
  calculer(x0: number, z0: number): CalculSecteur { return finir(this.calculerSecteur(this.secteurEn(x0 + 1, z0 + 1))); }

  private matieres = new Map<string, THREE.Material>();
  private matiere(nom: string): THREE.Material {
    if (!this.matieres.size) {
      const { bitume, paves, gravier, terre } = this.matRoutes;
      for (const [k, m] of Object.entries({ bitume, paves, gravier, terre, autoroute: this.matAutoroute, accotement: this.matAccotement, terrePlein: this.matTerrePlein, vibreur: this.matVibreur, talus: this.matTalus, aire: this.matAire, marquage: this.matMarquage, carrefourPaves: this.matAirePaves, decor: this.matDecor, panneaux: this.matPanneaux, facade: this.matFacade, rdc: this.matRdc, piece: MATIERE_PARTAGEE, vitre: MAT_VITRE, lanterne: MAT_LANTERNE })) this.matieres.set(k, m);
    }
    const m = this.matieres.get(nom); if (!m) throw new Error(`matière inconnue : ${nom}`); return m;
  }
  /** Un objet par matière du décor, à préparer d'avance : ville, autoroute ou piste se découvrent en roulant. */
  echantillons(): THREE.Object3D[] { this.matiere("decor"); return [...new Set(this.matieres.values())].filter((m) => !Array.isArray(m)).map((m) => echantillon(m)).concat(echantillon(this.matVeg, 3, true)); }
  /** Met en maillages un secteur calculé, ici ou dans le second fil. */
  private *poserCalcul(s: Secteur, { pieces, arbres }: CalculSecteur, groupe: THREE.Group): Etapes {
    const decor = this.carte.decor;
    for (const p of pieces) {
      let mat: THREE.Material;
      if (p.matiere === "direction") { yield; mat = new THREE.MeshStandardMaterial({ map: yield* etapesDirection(p.lot!.rangs.map((i) => decor!.panneaux[i] as FaceDirection)), roughness: 0.6, metalness: 0.05 }); }
      else mat = this.matiere(p.matiere);
      const m = new THREE.Mesh(p.geo, mat); m.castShadow = p.ombre; m.receiveShadow = p.recoit; groupe.add(m);
      if (p.lot) { const l = new LotCassable(m, p.lot.plages), { famille } = p.lot; p.lot.rangs.forEach((i, j) => { const cle = `${famille}:${i}`; this.lotsMobilier.set(cle, [l, j]); s.cles.push(cle); }); }
    }
    if (decor && s.lampadaires.length > 0) {
      // Têtes lumineuses : un maillage instancié à part, éclairci la nuit
      yield; const im = new THREE.InstancedMesh(this.geoTete, this.matTetes, s.lampadaires.length), d = new THREE.Object3D();
      s.lampadaires.forEach((rang, i) => {
        const l = decor.lampadaires[rang];
        this.tetes.set(rang, [im, i]);
        d.position.set(l.x + l.tz * 1.1 * l.c, l.y + 6.06, l.z - l.tx * 1.1 * l.c);
        d.rotation.set(0, -l.cap, 0);
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      groupe.add(im);
    }
    // Arbres d'alignement et de placette : un seul maillage instancié par secteur
    for (const palmier of [false, true]) {
      const plants = arbres.filter((t) => t.palmier === palmier), forme = palmier ? this.geoPalmier : this.geoArbreVille; if (!plants.length) continue; yield;
      const im = new THREE.InstancedMesh(forme, this.matVeg, plants.length), dummy = new THREE.Object3D(), r = rayonCouronne(forme), ombres: THREE.Matrix4[] = [];
      plants.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, hash2(t.x, t.z) * 6.28, 0);
        dummy.scale.setScalar(t.e);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        ombres.push(placerOmbreSol(t.x, t.y, t.z, r * t.e * 1.2));
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = true;
      const pieds = semerOmbresSol(ombres); ranger(pieds, PIED_ARBRE); groupe.add(im, pieds);
    }
  }

  private libererSecteur(s: Secteur) {
    for (const c of s.cles) { this.lotsMobilier.delete(c); if (c.startsWith("lampadaire:")) this.tetes.delete(Number(c.slice(11))); }
    for (const i of s.garages) this.ateliers.delete(i);
    const partages = new Set<THREE.Material>(this.materiauxDispose);
    s.groupe?.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.InstancedMesh) { o.dispose(); return; } // géométrie commune à tout le monde
      o.geometry.dispose();
      // Seuls les matériaux à image propre (enseigne, panneaux) pèsent ; les autres sont communs à plusieurs secteurs.
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { const map = (m as THREE.MeshStandardMaterial).map; if (map && !partages.has(m) && !materiauPartage(m)) { map.dispose(); m.dispose(); } }
    });
    if (s.groupe) this.groupe.remove(s.groupe);
    s.groupe = null; s.travail = null; s.calcul = null; s.cles = []; s.r = undefined;
  }

  /** Charge ce qui approche, masque ce que la brume cache, libère ce qui est loin. `rayon` : construit sans attendre. */
  private suivreSecteurs(x: number, z: number, rayon: number) {
    const dist = (s: Secteur) => Math.hypot(Math.max(s.x0 - x, 0, x - s.x0 - COTE_SECTEUR), Math.max(s.z0 - z, 0, z - s.z0 - COTE_SECTEUR));
    // Tous les 15 passages, et aussitôt après un saut : la route est là dès la première image.
    if (this.tick % 15 === 1 || rayon > SECTEURS_IMMEDIATS || Math.hypot(x - this.revuX, z - this.revuZ) > 60) {
      this.revuX = x; this.revuZ = z;
      const attente: [Secteur, number][] = [];
      for (const s of this.secteurs.values()) {
        const d = dist(s);
        s.montre = d < this.portee; if (s.groupe) s.groupe.visible = s.montre;
        if (d > OUBLI_SECTEUR) { if (s.groupe || s.travail) this.libererSecteur(s); } else if ((!s.groupe || s.travail) && d < this.portee) attente.push([s, d]);
      }
      this.enAttente = attente.sort((a, b) => a[1] - b[1]).map((q) => q[0]);
    }
    // Les suivants se calculent d'avance dans le second fil, deux à la fois ; ce qui est sous les roues n'attend pas.
    if (this.fil?.pret) for (const s of this.enAttente.slice(0, 2)) if (!s.travail && !s.calcul && dist(s) >= rayon) { s.calcul = "attendu"; this.fil.demander(s.x0, s.z0, (c) => { if (s.calcul === "attendu") s.calcul = c; }); }
    while (this.enAttente.length) {
      // Tant que le second fil répond, rien d'autre ne se calcule ici : sinon le troisième de la file passerait par le fil du jeu.
      const k = this.enAttente.findIndex((s) => s.travail || (s.calcul ? s.calcul !== "attendu" : !this.fil?.pret) || dist(s) < rayon); if (k < 0) return;
      const s = this.enAttente[k], tout = dist(s) < rayon; if (!tout && (rayon > SECTEURS_IMMEDIATS || !libre())) return;
      if (!mener((s.travail ??= this.batirSecteur(s)), tout)) return; this.enAttente.splice(k, 1);
    }
  }

  /** Construit tout de suite ce qui entoure un point (téléportation, essais). */
  chargerAutour(x: number, z: number, rayon = SECTEURS_DEMARRAGE) { this.suivreSecteurs(x, z, Math.max(rayon, SECTEURS_IMMEDIATS + 1)); }

  private montrerMobilier(cle: string, montrer: boolean) {
    const agir = (c: string) => { const l = this.lotsMobilier.get(c); if (l) { if (montrer) l[0].montrer(l[1]); else l[0].masquer(l[1]); } };
    const [famille, rang] = cle.split(":");
    if (famille === "panneau") { agir(`mat:${rang}`); agir(`face:${rang}`); return; }
    agir(cle);
    const t = famille === "lampadaire" ? this.tetes.get(Number(rang)) : undefined, l = this.carte.decor?.lampadaires[Number(rang)];
    if (!t || !l) return;
    t[0].setMatrixAt(t[1], montrer ? this.matriceTmp.makeRotationY(-l.cap).setPosition(l.x + l.tz * 1.1 * l.c, l.y + 6.06, l.z - l.tx * 1.1 * l.c) : this.matriceNulle);
    t[0].instanceMatrix.needsUpdate = true;
  }

  private morceaux: Quad[] = [];
  /** Lieu réel, près d'un carrefour : ce que le sol des roues dit ici, `leve` au-dessus ; `y` sinon. */
  private surSol(x: number, y: number, z: number, leve: number): number {
    for (const n of this.grilleNoeuds.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []) if (n.giratoire && Math.hypot(x - n.x, z - n.z) < n.giratoire.rIlot + 0.7) return y;
    const h = this.carte.hauteurSol(x, z, y + 0.4) + leve; return Math.abs(h - y) < 0.9 ? h : y;
  }
  /**
   * Là où des chaussées en pente se rejoignent, le sol passe de l'une à l'autre en douceur : chaussée et peinture suivent ce sol, celui des roues.
   * Vrai si le quadrilatère a été découpé (dans `morceaux`) ; faux s'il est déjà à sa place.
   */
  private epouser(q: Quad, leve: number): boolean {
    if (!this.donnees.explo) return false; const p = q.p, mx = (p[0] + p[12]) / 2, mz = (p[2] + p[14]) / 2;
    if (!this.donnees.noeuds.some((n) => n.rayon && Math.abs(n.x - mx) < n.rayon + 30 && Math.abs(n.z - mz) < n.rayon + 30)) return false;
    // Coins : gauche et droite au début (A, B), gauche et droite à la fin (C, D).
    const A = [p[0], p[1], p[2]], B = [p[3], p[4], p[5]], C = [p[6], p[7], p[8]], D = [p[12], p[13], p[14]], en = (u: number, v: number, k: number) => melange(melange(A[k], B[k], u), melange(C[k], D[k], u), v);
    const large = Math.max(Math.hypot(A[0] - B[0], A[2] - B[2]), Math.hypot(C[0] - D[0], C[2] - D[2])), long = Math.max(Math.hypot(A[0] - C[0], A[2] - C[2]), Math.hypot(B[0] - D[0], B[2] - D[2]));
    // Au ras du bord, prolongé depuis 15 et 45 cm à l'intérieur : jamais le dessus du trottoir.
    const bord = large > 2 ? 0.15 / large : 0, lu = (u: number, v: number, x: number, y: number, z: number) => { if (!bord || (u > bord && u < 1 - bord)) return this.surSol(x, y, z, leve); const s = u < 0.5 ? 1 : -1, h = [1, 3].map((k) => { const w = u + s * k * bord; return this.surSol(en(w, v, 0), en(w, v, 1), en(w, v, 2), leve); }); return h[0] - (h[1] - h[0]) / 2; };
    // Maille au mètre ; au demi-mètre là où le sol s'écarte franchement de la chaussée tracée.
    let nu = 1, nv = 1, g: number[][] = []; const mailler = (pas: number) => { nu = Math.max(1, Math.ceil(large / pas)); nv = Math.max(1, Math.ceil(long / pas)); g = []; let ecart = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = en(i / nu, j / nv, 0), y = en(i / nu, j / nv, 1), z = en(i / nu, j / nv, 2), h = lu(i / nu, j / nv, x, y, z); g.push([x, h, z]); const a = i / nu, b = j / nv, plat = a + b <= 1 ? A[1] + (B[1] - A[1]) * a + (C[1] - A[1]) * b : D[1] + (C[1] - D[1]) * (1 - a) + (B[1] - D[1]) * (1 - b); ecart = Math.max(ecart, Math.abs(h - plat)); } return ecart; };
    const ecart = mailler(1.2); if (ecart < 0.014) return false; if (ecart > 0.05) mailler(0.6);
    const t = q.uv, uv = (i: number, j: number) => [melange(t![0], t![2], i / nu), melange(t![1], t![5], j / nv)]; this.morceaux = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; this.morceaux.push({ p: [...g[a], ...g[a + 1], ...g[c], ...g[a + 1], ...g[c + 1], ...g[c]], uv: t && [...uv(i, j), ...uv(i + 1, j), ...uv(i, j + 1), ...uv(i + 1, j), ...uv(i + 1, j + 1), ...uv(i, j + 1)] }); }
    return true;
  }
  private *construireRoutesEtOuvrages(s: Secteur, pieces: Piece[]): Etapes {
    const dedans = (x: number, z: number) => x >= s.x0 && x < s.x0 + COTE_SECTEUR && z >= s.z0 && z < s.z0 + COTE_SECTEUR;
    const parBloc = new Map<string, THREE.BufferGeometry[]>();
    const quadsBloc = new Map<string, Quad[]>(), quadsTrottoirs: Quad[] = [];
    const ajoutBloc = (cleMat: string, x: number, z: number, geo: THREE.BufferGeometry | Quad) => {
      const k = `${cleMat}:${Math.floor(x / TAILLE_BLOC)},${Math.floor(z / TAILLE_BLOC)}`;
      if (!(geo instanceof THREE.BufferGeometry)) { if (EPOUSE[cleMat] && this.epouser(geo, EPOUSE[cleMat])) { const l = quadsBloc.get(k); if (l) l.push(...this.morceaux); else quadsBloc.set(k, this.morceaux.slice()); if (!parBloc.has(k)) parBloc.set(k, []); return; } const q = quadsBloc.get(k); if (q) q.push(geo); else quadsBloc.set(k, [geo]); if (!parBloc.has(k)) parBloc.set(k, []); return; }
      const l = parBloc.get(k); if (l) l.push(geo); else parBloc.set(k, [geo]);
    };

    const ouvrages = new AtelierEtale();
    const chevrons = new AtelierEtale();
    const trottoirs = new AtelierEtale();
    const mobilier = new AtelierEtale();
    const noeuds = this.donnees.noeuds;

    const quadRuban = (
      x1L: number, y1L: number, z1L: number,
      x1R: number, y1R: number, z1R: number,
      x2L: number, y2L: number, z2L: number,
      x2R: number, y2R: number, z2R: number,
      v0: number, v1: number,
      uScale = 1,
    ): Quad => ({
      p: [
        x1L, y1L, z1L, x1R, y1R, z1R, x2L, y2L, z2L,
        x1R, y1R, z1R, x2R, y2R, z2R, x2L, y2L, z2L,
      ],
      uv: [
        0, v0, uScale, v0, 0, v1,
        uScale, v0, uScale, v1, 0, v1,
      ],
    });
    /** Quadrilatère orienté vers le haut quel que soit le côté de la route. */
    const quadCote = (
      c: number,
      ax: number, ay: number, az: number, bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number, dx: number, dy: number, dz: number,
      v0: number, v1: number,
    ) => (c > 0
      ? quadRuban(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, v0, v1)
      : quadRuban(bx, by, bz, ax, ay, az, dx, dy, dz, cx, cy, cz, v0, v1));

    const quadTalus = (
      c: number,
      x1L: number, y1L: number, z1L: number,
      x1R: number, y1R: number, z1R: number,
      x2L: number, y2L: number, z2L: number,
      x2R: number, y2R: number, z2R: number,
      c1: [number, number, number],
      c2: [number, number, number],
    ): Quad => ({
      p: c > 0 ? [
        x1L, y1L, z1L, x1R, y1R, z1R, x2L, y2L, z2L,
        x1R, y1R, z1R, x2R, y2R, z2R, x2L, y2L, z2L,
      ] : [
        x1R, y1R, z1R, x1L, y1L, z1L, x2R, y2R, z2R,
        x1L, y1L, z1L, x2L, y2L, z2L, x2R, y2R, z2R,
      ],
      c: [...c1, ...c1, ...c2, ...c1, ...c2, ...c2],
    });

    /** Tend le sol entre deux coupes voisines : accotement au bord de la chaussée, herbe au-delà. */
    const tendre = (c: number, A: Colonne, B: Colonne, x: number, z: number, ca: [number, number, number], cb: [number, number, number], s0: number, s1: number, acc = true, w0 = 1, w1 = 1) => {
      for (let k = 1; k < A.length; k++) {
        const [p, q, u, v] = [A[k - 1], A[k], B[k - 1], B[k]]; if (p === q && u === v) break;
        if (k === 1 && acc) { // Près d'un carrefour l'accotement s'effile (largeurs `w0`, `w1` de 0 à 1) et l'herbe prend le relais
          const mi = (a: Colonne[number], b: Colonne[number], w: number): Colonne[number] => (w >= 1 ? b : [melange(a[0], b[0], w), melange(a[1], b[1], w), melange(a[2], b[2], w)]), m = mi(p, q, w0), o = mi(u, v, w1);
          ajoutBloc("accotement", x, z, quadCote(c, ...p, ...m, ...u, ...o, s0 / 6, s1 / 6)); if (w0 < 1 || w1 < 1) ajoutBloc("talus", x, z, quadTalus(c, ...m, ...q, ...o, ...v, ca, cb));
        } else ajoutBloc("talus", x, z, quadTalus(c, ...p, ...q, ...u, ...v, ca, cb));
      }
    };
    const decor3d = this; // `this` ne traverse pas un générateur interne
    const ajouterRuban = function* (r: TronconRoute, i0: number, i1: number): Etapes {
      const demi = r.largeur / 2;
      const pas = 2;
      const estVille = estRueUrbaine(r.id);
      const estCircuit = r.id.startsWith("circuit-");
      const cleMat = r.surface === "bitume" && r.voies >= 4 ? "autoroute" : r.surface;
      const largAcc = estCircuit ? 2.2 : r.surface === "bitume" ? 1.5 : 0.9;
      const largTalus = 15.0;
      const nPts = r.points.length;
      const total = r.points[nPts - 1].s;
      const nA = r.noeudDepart !== undefined ? noeuds[r.noeudDepart] : undefined;
      const nB = r.noeudArrivee !== undefined ? noeuds[r.noeudArrivee] : undefined;
      // Un simple raccord (rayon nul) n'a pas de plateau : accotement et talus y passent sans coupure
      const rA = nA?.rayon ? nA.rayon + 0.5 : 0, rB = nB?.rayon ? nB.rayon + 0.5 : 0;
      // Les rubans d'un même plateau sont coplanaires : la voie la plus importante passe au-dessus
      const lift0 = 0.018 + (5 - r.importance) * 0.003;
      const PRES = 190;
      const horsPlateau = (p: { s: number }) => p.s >= rA && total - p.s >= rB;
      const pres = (p: { s: number }) => p.s < rA + PRES || total - p.s < rB + PRES;
      let passageDebut = Boolean(nA?.feux || nA?.voie), passageFin = Boolean(nB?.feux || nB?.voie);

      if (i0 > 0) {
        // Passage piéton déjà peint par le secteur précédent
        const p = r.points[i0 - pas], n = r.points[i0], libreAvant = horsPlateau(p) && horsPlateau(n);
        if (libreAvant && p.s < rA + 14) passageDebut = true;
        if (libreAvant && total - n.s < rB + 12) passageFin = true;
      }
const nappe = (p: { x: number; z: number }) => r.niveau === 0 && !estVille && Boolean(decor3d.carte.enRemblai?.(p.x, p.z, 60)), bord: [Colonne | null, Colonne | null] = [null, null];
      /** Tout près du pont, le talus est haut et raide : coupes plus fines. */
      const raide = (p: { x: number; z: number }) => Boolean(decor3d.carte.enRemblai?.(p.x, p.z, -430));
      const coupe = (p: (typeof r.points)[number], c: number, d: number, y: number) => decor3d.coupeRemblai(r.id, p.x - p.tz * d * c, y, p.z + p.tx * d * c, -p.tz * c, p.tx * c, raide(p) ? PAS_RAIDE : PAS_REMBLAI);
      // Bout de l'autoroute à la culée d'un pont : le remblai descend devant et tourne aux deux coins
      if (r.terrePlein) for (const debut of [true, false]) {
        const p = debut ? r.points[0] : r.points[nPts - 1], n = debut ? nA : nB; if ((debut ? i0 > 0 : i1 < nPts - 1) || !n || !nappe(p) || !decor3d.donnees.routes.some((q) => q.niveau > 0 && (q.noeudDepart === n.id || q.noeudArrivee === n.id))) continue;
        const f = debut ? -1 : 1, ax = p.tx * f, az = p.tz * f, coul = decor3d.couleurTerrain(p.x, p.z, p.y, 0.12), cols: Colonne[] = [], y = (d: number) => p.y + p.devers * d + lift0 - 0.004; // d : mètres à droite dans le sens du tronçon
        // Le pont descend ou penche plus vite que le haut du remblai : sous le tablier, l'herbe reste toujours plus basse que la chaussée.
        const poser = (d: number, ux: number, uz: number, bas = 0) => cols.push(decor3d.coupeRemblai(r.id, p.x - p.tz * d, y(d) - bas, p.z + p.tx * d, ux, uz, PAS_RAIDE));
        for (let a = 90; a > 0; a -= 7.5) { const w = (a * Math.PI) / 180; poser(-demi, ax * Math.cos(w) + p.tz * Math.sin(w), az * Math.cos(w) - p.tx * Math.sin(w)); if (cols.length % 4 === 0) yield; }
        for (let k = 0; k <= 16; k++) { poser(-demi + (k * r.largeur) / 16, ax, az, k > 0 && k < 16 ? 0.06 : 0); if (k % 4 === 0) yield; }
        for (let a = 7.5; a <= 90; a += 7.5) { const w = (a * Math.PI) / 180; poser(demi, ax * Math.cos(w) - p.tz * Math.sin(w), az * Math.cos(w) + p.tx * Math.sin(w)); if (cols.length % 4 === 0) yield; }
        for (let k = 1; k < cols.length; k++) { tendre(f, cols[k - 1], cols[k], p.x, p.z, coul, coul, 0, 1, false); if (k % 4 === 0) yield; }
      }
      for (let i = i0; i < i1; i += pas) {
        if ((i - i0) % 8 === 6) yield;
        const j = Math.min(nPts - 1, i + pas);
        const coupes = coupesLisses(r.points, i, j);
        // L'entrée d'un parking s'évase point par point : la dessiner un point sur deux laisserait de l'herbe creuse à sa rive.
        if (decor3d.donnees.explo && j > i + 1 && !coupes.includes(i + 1) && [r.surLargeurD, r.surLargeurG].some((s) => s && Math.abs(s[i + 1] - (s[i] + s[j]) / 2) > 0.1)) { coupes.push(i + 1); coupes.sort((p, q) => p - q); }
        for (let q = 1; q < coupes.length; q++) {
        const ua = coupes[q - 1], ub = coupes[q], ia = Math.floor(ua), ib = Math.ceil(ub);
        const a = pointLisse(r.points, ua), b = pointLisse(r.points, ub);
        const lift = r.niveau > 0 ? 0.04 : lift0;
        const axL = a.x + a.tz * demi, azL = a.z - a.tx * demi, ayL = a.y - a.devers * demi + lift;
        const axR = a.x - a.tz * demi, azR = a.z + a.tx * demi, ayR = a.y + a.devers * demi + lift;
        const bxL = b.x + b.tz * demi, bzL = b.z - b.tx * demi, byL = b.y - b.devers * demi + lift;
        const bxR = b.x - b.tz * demi, bzR = b.z + b.tx * demi, byR = b.y + b.devers * demi + lift;

        const v0 = a.s / 14, v1 = b.s / 14;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        const midY = (a.y + b.y) / 2;
        const cap = Math.atan2(b.x - a.x, -(b.z - a.z));
        const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.3;
        const libre = horsPlateau(a) && horsPlateau(b);

        // Chaussée principale
        // Le tablier d'un pont mord un peu sur la route : pas de fil d'herbe entre les deux
        const m0 = r.niveau > 0 && ua === 0 ? 0.4 : 0, m1 = r.niveau > 0 && ub === nPts - 1 ? 0.4 : 0;
        ajoutBloc(cleMat, mx, mz, quadRuban(axL - a.tx * m0, ayL, azL - a.tz * m0, axR - a.tx * m0, ayR, azR - a.tz * m0, bxL + b.tx * m1, byL, bzL + b.tz * m1, bxR + b.tx * m1, byR, bzR + b.tz * m1, v0, v1));

        // Trottoirs : hauteurs par point fournies par la carte (les mêmes que lit la physique), fondues aux extrémités
        if (estVille && r.niveau === 0) for (const c of [-1, 1]) {
          const tab = c > 0 ? r.trottoirD : r.trottoirG;
          const hA = tab ? lireTable(tab, ua) : 0, hB = tab ? lireTable(tab, ub) : 0;
          if (hA <= 0 && hB <= 0) continue;
          const pt = (p: typeof a, d: number, h: number): [number, number, number] => [p.x - p.tz * d * c, p.y + h, p.z + p.tx * d * c];
          const rive = decor3d.donnees.explo ? -0.6 : 0, dI = demi, dB = demi + 0.3, dO = demi + LARGEUR_TROTTOIR;
          const face = (p1: [number, number, number], p2: [number, number, number], p3: [number, number, number], p4: [number, number, number], coul: number) => {
            // p1,p2 au point a (intérieur, extérieur) ; p3,p4 au point b
            const { p } = c > 0 ? quadRuban(...p1, ...p2, ...p3, ...p4, 0, 1) : quadRuban(...p2, ...p1, ...p4, ...p3, 0, 1), k = new THREE.Color(coul), t = [k.r, k.g, k.b];
            quadsTrottoirs.push({ p, c: [...t, ...t, ...t, ...t, ...t, ...t] });
          };
          face(pt(a, dI, lift), pt(a, dI, hA), pt(b, dI, lift), pt(b, dI, hB), 0xa9a59b);      // face de bordure côté rue
          face(pt(a, dI, hA), pt(a, dB, hA), pt(b, dI, hB), pt(b, dB, hB), 0xb2aea4);          // pierre de bordure
          face(pt(a, dB, hA), pt(a, dO, hA), pt(b, dB, hB), pt(b, dO, hB), 0xd2cec5);          // dalle du trottoir
          face(pt(a, dO, hA), pt(a, dO, rive), pt(b, dO, hB), pt(b, dO, rive), 0xa9a59b);            // rive côté façades
        }

        // Bords : surlargeur d'aire éventuelle, puis trottoir (ville) ou accotement + talus (hors ville)
        const bordE: [number, number] = [0, 0]; // surlargeur moyenne gauche / droite, pour le mobilier
        if (r.niveau === 0) for (const c of [-1, 1]) {
          const sur = c > 0 ? r.surLargeurD : r.surLargeurG;
          const eA = sur ? lireTable(sur, ua) : 0, eB = sur ? lireTable(sur, ub) : 0;
          bordE[c > 0 ? 1 : 0] = Math.max(eA, eB);
          const dAa = demi + eA, dAb = demi + eB;
          const a1x = a.x - a.tz * demi * c, a1z = a.z + a.tx * demi * c, a1y = (c > 0 ? ayR : ayL) - 0.004;
          const b1x = b.x - b.tz * demi * c, b1z = b.z + b.tx * demi * c, b1y = (c > 0 ? byR : byL) - 0.004;
          let aEx = a.x - a.tz * dAa * c, aEz = a.z + a.tx * dAa * c, aEy = a.y + c * a.devers * dAa + lift - 0.004;
          let bEx = b.x - b.tz * dAb * c, bEz = b.z + b.tx * dAb * c, bEy = b.y + c * b.devers * dAb + lift - 0.004;
          if (eA > 0 || eB > 0) {
            const stab = Boolean(r.surLargeurStabilisee && (r.surLargeurStabilisee[ia] || r.surLargeurStabilisee[ib]));
            ajoutBloc(stab ? "accotement" : "aire", mx, mz, quadCote(c, a1x, a1y, a1z, aEx, aEy, aEz, b1x, b1y, b1z, bEx, bEy, bEz, a.s / 6, b.s / 6));
          }
          if (estVille) continue;
          if (decor3d.donnees.explo && (a.s < rA + 32 || total - b.s < rB + 32)) { aEy = decor3d.surSol(aEx, aEy, aEz, 0.02); bEy = decor3d.surSol(bEx, bEy, bEz, 0.02); }
          // Seule la part hors du plateau reçoit accotement et talus ; coupée net au bord du plateau, sans laisser voir le terrain creusé.
          const dt = b.s - a.s || 1, t0 = Math.max(0, (rA - a.s) / dt), t1 = Math.min(1, (total - rB - a.s) / dt); if (t0 >= t1) continue;
          const en = (t: number, p: typeof a): typeof a => (t === 0 || t === 1 ? p : { ...p, x: melange(a.x, b.x, t), y: melange(a.y, b.y, t), z: melange(a.z, b.z, t), tx: melange(a.tx, b.tx, t), tz: melange(a.tz, b.tz, t), devers: melange(a.devers, b.devers, t), s: melange(a.s, b.s, t) });
          const A0 = en(t0, a), B0 = en(t1, b), effile = (s: number) => Math.min(1, rA ? Math.max(0, s - rA) / 8 : 1, rB ? Math.max(0, total - rB - s) / 8 : 1), wa = effile(A0.s), wb = effile(B0.s);
          if (t0 > 0 || t1 < 1) [aEx, aEy, aEz, bEx, bEy, bEz] = [melange(aEx, bEx, t0), melange(aEy, bEy, t0), melange(aEz, bEz, t0), melange(aEx, bEx, t1), melange(aEy, bEy, t1), melange(aEz, bEz, t1)];

          // Accotement stabilisé
          const dA2a = dAa + largAcc * wa, dA2b = dAb + largAcc * wb;
          const a2x = A0.x - A0.tz * dA2a * c, a2z = A0.z + A0.tx * dA2a * c, a2y = aEy - 0.03;
          const b2x = B0.x - B0.tz * dA2b * c, b2z = B0.z + B0.tx * dA2b * c, b2y = bEy - 0.03;
          if (nappe(A0)) { // Remblai d'échangeur : le sol visible suit en travers le profil où roulent les véhicules, jusqu'aux chaussées voisines
            // Coupes tous les 11 m, resserrées dans les courbes et tout près d'une culée, où le remblai tourne
            const n = decor3d.carte.enRemblai?.(A0.x, A0.z, -480) ? 6 : Math.abs(A0.courbure) > 1 / 160 ? 2 : 1, ca = decor3d.couleurTerrain(A0.x, A0.z, A0.y, 0.12), cb = decor3d.couleurTerrain(B0.x, B0.z, B0.y, 0.12);
            const fin = raide(B0) ? PAS_RAIDE : PAS_REMBLAI; let A = bord[c > 0 ? 1 : 0];
            // La coupe gardée ne vaut que si elle vient du segment voisin : après des segments sautés, elle tendrait une nappe d'herbe par-dessus la route.
            if (A?.length !== fin.length + 2 || Math.hypot(A[0][0] - aEx, A[0][2] - aEz) > 0.5) A = decor3d.coupeRemblai(r.id, aEx, aEy, aEz, -A0.tz * c, A0.tx * c, fin);
            for (let k = 1; k <= n; k++) {
              const t = k / n, ux = melange(A0.tx, B0.tx, t), uz = melange(A0.tz, B0.tz, t), l = Math.hypot(ux, uz);
              const B = k === n ? coupe(B0, c, dAb, bEy) : decor3d.coupeRemblai(r.id, melange(aEx, bEx, t), melange(aEy, bEy, t), melange(aEz, bEz, t), (-uz / l) * c, (ux / l) * c, fin);
              tendre(c, A, B, mx, mz, ca, cb, melange(A0.s, B0.s, (k - 1) / n), melange(A0.s, B0.s, t), true, melange(wa, wb, (k - 1) / n), melange(wa, wb, t)); A = B;
              if (n === 6 && k % 2 === 0) yield;
            }
            bord[c > 0 ? 1 : 0] = A;
            if ((i - i0) % 4 === 2) yield;
            continue;
          }
          const proche = pres(A0) || pres(B0) || Boolean(decor3d.carte.longeCircuit?.(A0.x, A0.z));
          if (!proche || (decor3d.distanceRoute(a2x, a2z, r.id) > 0.3 && decor3d.distanceRoute(b2x, b2z, r.id) > 0.3)) {
            ajoutBloc("accotement", mx, mz, quadCote(c, aEx, aEy - 0.006, aEz, a2x, a2y, a2z, bEx, bEy - 0.006, bEz, b2x, b2y, b2z, A0.s / 6, B0.s / 6));
          } else continue;

          // Lieu réel : de près, le terrain arrive à la rive (`SolTuile`) ; de loin il reste plus bas, et cette retombée raide, cachée de près sous l'herbe, ferme le jour.
          if (decor3d.donnees.explo) {
            const retombee = (p: typeof a, d: number): [number, number] => [p.x - p.tz * (d + 0.7) * c, p.z + p.tx * (d + 0.7) * c], [ax, az] = retombee(A0, dA2a), [bx, bz] = retombee(B0, dA2b), ca = decor3d.couleurTerrain(A0.x, A0.z, A0.y, 0.12), cb = decor3d.couleurTerrain(B0.x, B0.z, B0.y, 0.12), creux = (x: number, y: number, z: number) => { const t = decor3d.donnees.explo?.tunnels?.en(x, z, 2), bas = y - borne(y - decor3d.donnees.hauteurNaturelle(x, z) + 2, 3, 14); return t && y > t.y + t.haut ? Math.max(bas, t.y + t.haut + 0.05) : bas; }; // jusqu'au pied d'un remblai
            ajoutBloc("talus", mx, mz, quadTalus(c, a2x, a2y, a2z, ax, creux(ax, a2y, az), az, b2x, b2y, b2z, bx, creux(bx, b2y, bz), bz, ca, cb)); continue;
          }
          // Talus : rejoint le sol physique 15 m plus loin, puis plonge sous le terrain qui prend le relais
          const dTa = dA2a + largTalus, dTb = dA2b + largTalus;
          const a3x = A0.x - A0.tz * dTa * c, a3z = A0.z + A0.tx * dTa * c;
          const b3x = B0.x - B0.tz * dTb * c, b3z = B0.z + B0.tx * dTb * c;
          if (proche) {
            let coupe = false;
            for (const f of [0.35, 0.7, 1]) {
              if (decor3d.distanceRoute(melange(a2x, a3x, f), melange(a2z, a3z, f), r.id) < 0.3 || decor3d.distanceRoute(melange(b2x, b3x, f), melange(b2z, b3z, f), r.id) < 0.3
                || decor3d.dansPlateau(melange(a2x, a3x, f), melange(a2z, a3z, f), 0.5) || decor3d.dansPlateau(melange(b2x, b3x, f), melange(b2z, b3z, f), 0.5)) { coupe = true; break; }
            }
            if (coupe) continue;
          }
          const a3y = decor3d.carte.hauteurSol(a3x, a3z) - CREUX_TERRAIN - 0.08;
          const b3y = decor3d.carte.hauteurSol(b3x, b3z) - CREUX_TERRAIN - 0.08;
          const cA = decor3d.couleurTerrain(A0.x, A0.z, A0.y, 0.12);
          const cB = decor3d.couleurTerrain(B0.x, B0.z, B0.y, 0.12);
          ajoutBloc("talus", mx, mz, quadTalus(c, a2x, a2y, a2z, a3x, a3y, a3z, b2x, b2y, b2z, b3x, b3y, b3z, cA, cB));
        }

        if (estVille && r.niveau === 0 && libre) {
          // Passages piétons : première et dernière travée au-delà des plateaux
          const pa = r.points[i], pb = r.points[j], entiere = q === 1 && horsPlateau(pa) && horsPlateau(pb);
          const premier = entiere && !passageDebut && pa.s < rA + 14;
          const dernier = entiere && !passageFin && total - pb.s < rB + 12;
          if (premier || dernier) {
            if (premier) passageDebut = true;
            if (dernier) passageFin = true;
            const nbBandes = Math.max(4, Math.floor(r.largeur / 1.4));
            for (let k = 0; k < nbBandes; k++) {
              const d = -demi + 1.0 + (k / (nbBandes - 1)) * (r.largeur - 2.0);
              // Peint comme les lignes : la chaussée est tirée vers l'œil (`polygonOffset`) et cacherait de loin une plaque posée dessus.
              const long = pb.s - pa.s, coin = (u: number, e: number): [number, number, number] => {
                const p = pointLisse(r.points, i + (j - i) * (0.5 + (u * 1.5) / long)); return [p.x - p.tz * e, p.y + p.devers * e + lift + 0.012, p.z + p.tx * e];
              };
              ajoutBloc("marquage", mx, mz, quadRuban(...coin(-1, d - 0.275), ...coin(-1, d + 0.275), ...coin(1, d - 0.275), ...coin(1, d + 0.275), 0, 1));
            }
          }
        } else if (r.niveau === 0 && libre) {
          // Vibreurs rouge/blanc sur l'Autodrome en virage
          if (estCircuit && Math.abs(a.courbure) > 0.005) {
            const lVib = 0.95;
            for (const c of [-1, 1]) {
              if (bordE[c > 0 ? 1 : 0] > 0) continue;
              const a1x = a.x - a.tz * demi * c, a1z = a.z + a.tx * demi * c, a1y = (c > 0 ? ayR : ayL) + 0.012;
              const b1x = b.x - b.tz * demi * c, b1z = b.z + b.tx * demi * c, b1y = (c > 0 ? byR : byL) + 0.012;
              const a2x = a.x - a.tz * (demi + lVib) * c, a2z = a.z + a.tx * (demi + lVib) * c;
              const b2x = b.x - b.tz * (demi + lVib) * c, b2z = b.z + b.tx * (demi + lVib) * c;
              ajoutBloc("vibreur", mx, mz, quadCote(c, a1x, a1y, a1z, a2x, a1y, a2z, b1x, b1y, b1z, b2x, b1y, b2z, a.s / 4, b.s / 4));
            }
          }
        }

        // ===== Grand Viaduc : tablier épais, parapets et piles =====
        if (r.niveau > 0) {
          // Boîtes inclinées selon la pente : tablier et parapets continus, sans marches
          const lg = Math.hypot(len, b.y - a.y), incl = new THREE.Euler(Math.atan2(b.y - a.y, len), -cap, Math.atan((a.devers + b.devers) / 2), "YXZ"); // penché comme la chaussée relevée
          const pose = (x: number, y: number, z: number) => new THREE.Matrix4().makeRotationFromEuler(incl).setPosition(x, y, z);
          ouvrages.ajouterTard(() => new THREE.BoxGeometry(r.largeur + 1.8, 1.4, lg), 0x9aa2aa, pose(mx, midY - 0.84, mz));
          if (!r.parapet || (a.s >= r.parapet.s0 && b.s <= r.parapet.s1)) for (const c of [-1, 1]) {
            if (r.parapetOuvert?.has((i - (i % 2)) * 2 + (c > 0 ? 1 : 0))) continue;
            const dec = (demi + 0.65) * c;
            ouvrages.ajouterTard(() => new THREE.BoxGeometry(0.48, 1.15, lg), 0xd8dce2, pose(mx + Math.cos(cap) * dec, midY + ((a.devers + b.devers) / 2) * dec + 0.56, mz + Math.sin(cap) * dec));
          }
        } else if (r.niveau < 0 && !decor3d.donnees.explo && i % 4 === 0 && q === 1 && libre) {
          // Galerie de montagne
          ouvrages.boite([r.largeur + 3.4, 1.0, 22.5], [a.x, a.y + 6.5, a.z], 0x6f747c, [0, -cap, 0]);
        }
        }
      }

    };

    for (const t of s.troncons) { if (t.r.piste) continue; yield* ajouterRuban(t.r, t.i0, t.i1); yield; }

    // ===== Terre-plein central : bande de béton entre les deux chaussées (sans herbe : vue de loin, elle semblait gagner le bitume), hors coupures et plateaux =====
    for (const { r, i0, i1 } of s.troncons) {
      const tp = r.terrePlein;
      if (!tp) continue;
      const nP = r.points.length, tot = r.points[nP - 1].s;
      const marge = (k: number | undefined) => { const nd = noeuds[k ?? -1]; return nd?.voie && !nd.rayon ? 0 : (nd?.rayon ?? 0) + 1; }, sDeb = marge(r.noeudDepart), sFin = tot - marge(r.noeudArrivee);
      const liftTp = (r.niveau > 0 ? 0.04 : 0.018 + (5 - r.importance) * 0.003) + 0.035; // assez haut pour ne pas scintiller avec le tablier d'un pont vu de loin
      for (let i = i0; i < i1; i += 2) {
        const coupes = coupesLisses(r.points, i, Math.min(nP - 1, i + 2));
        for (let q = 1; q < coupes.length; q++) {
        const a = pointLisse(r.points, coupes[q - 1]), b = pointLisse(r.points, coupes[q]);
        if (a.s < sDeb || b.s > sFin || tp.coupures.some((c) => b.s > c.s0 && a.s < c.s1)) continue;
        ajoutBloc("terrePlein", a.x, a.z, quadRuban(
          a.x + a.tz * tp.demi, a.y - a.devers * tp.demi + liftTp, a.z - a.tx * tp.demi, a.x - a.tz * tp.demi, a.y + a.devers * tp.demi + liftTp, a.z + a.tx * tp.demi,
          b.x + b.tz * tp.demi, b.y - b.devers * tp.demi + liftTp, b.z - b.tx * tp.demi, b.x - b.tz * tp.demi, b.y + b.devers * tp.demi + liftTp, b.z + b.tx * tp.demi,
          a.s / 6, b.s / 6));
        }
      }
    }

    // ===== Marquage horizontal : bandes de peinture en géométrie, fusionnées par bloc =====
    for (const r of new Set(s.troncons.map((t) => t.r))) {
      yield;
      let bandes = this.marquages.get(r); if (!bandes) { bandes = marquagesDeRoute(r, noeuds); if (this.donnees.explo) bandes = (this.nettes ??= new MarquesNettes(this.donnees.routes)).nettoyer(r, bandes); this.marquages.set(r, bandes); }
      yield; let faites = 0;
      if (bandes.length === 0) continue;
      const n = r.points.length, total = r.points[n - 1].s, pasR = total / (n - 1);
      const lift = (r.niveau > 0 ? 0.04 : 0.018 + (5 - r.importance) * 0.003) + 0.012;
      const en = (s: number, lat: number): [number, number, number] => {
        const p = pointLisse(r.points, borne(s / pasR, 0, n - 1));
        return [p.x - p.tz * lat, p.y + p.devers * lat + lift, p.z + p.tx * lat];
      };
      for (const m of bandes) {
        if (++faites % 60 === 0) yield;
        // Le pas suit le virage : une bande reste une courbe, pas une ligne brisée.
        for (let sa = m.s0, sb; sa < m.s1 - 1e-6; sa = sb) {
          const u = borne(Math.floor(sa / pasR), 0, n - 2), libre = pasR * (1 - (sa / pasR - u)), tour = Math.max(tourne(r.points, u), libre < 1 && u < n - 2 ? tourne(r.points, u + 1) : 0);
          let fin = tour > ANGLE_COUPE / 2 ? sa + Math.max(0.9, (pasR * ANGLE_COUPE) / tour) : sa + Math.max(0.9, libre);
          if (tour <= ANGLE_COUPE / 4) for (let k = u + 1; k < n - 1 && fin - sa < 14 && tourne(r.points, k) <= ANGLE_COUPE / 4; k++) fin += pasR;
          sb = m.s1 - fin < 0.4 ? m.s1 : fin; const ka = (sa - m.s0) / (m.s1 - m.s0), kb = (sb - m.s0) / (m.s1 - m.s0);
          const la = melange(m.lat, m.lat1 ?? m.lat, ka), lb = melange(m.lat, m.lat1 ?? m.lat, kb), ea = melange(m.larg, m.larg1 ?? m.larg, ka) / 2, eb = melange(m.larg, m.larg1 ?? m.larg, kb) / 2;
          const aG = en(sa, la - ea); if (!dedans(aG[0], aG[2])) continue;
          const aD = en(sa, la + ea), bG = en(sb, lb - eb), bD = en(sb, lb + eb);
          ajoutBloc("marquage", aG[0], aG[2], quadRuban(...aG, ...aD, ...bG, ...bD, 0, 1));
        }
      }
    }

    // Zébras des divergents et convergents
    for (const q of s.zebras) {
      ajoutBloc("marquage", q[0], q[2], quadRuban(q[0], q[1], q[2], q[3], q[4], q[5], q[9], q[10], q[11], q[6], q[7], q[8], 0, 1));
    }

    // ===== Mobilier solide : listes de la carte, donc exactement les obstacles de la physique =====
    const decor = this.carte.decor;
    if (decor) {
      // Chaque famille cassable est fusionnée à part, avec la plage de sommets de chaque élément (36 sommets par boîte)
      const lot = function* (famille: string, rangs: number[], at: AtelierEtale, plages: [number, number][], ombre = true): Etapes {
        if (plages.length) pieces.push({ geo: yield* at.fondre(), matiere: "decor", ombre, recoit: true, lot: { famille, rangs, plages } });
      };
      yield;
      const atBornes = new AtelierEtale(), plBornes: [number, number][] = [];
      s.bornes.forEach((rang, i) => {
        const b = decor.bornes[rang];
        atBornes.boite([0.14, 0.95, 0.08], [b.x, b.y + 0.42, b.z], 0xf0efe8, [0, -b.cap, 0]);
        // Délinéateur J6 : tête blanche à bandeau noir
        atBornes.boite([0.15, 0.16, 0.09], [b.x, b.y + 0.72, b.z], 0x1c1e24, [0, -b.cap, 0]);
        plBornes.push([i * 72, 72]);
      });
      yield* lot("borne", s.bornes, atBornes, plBornes, false);
      yield;
      const atLampes = new AtelierEtale(), plLampes: [number, number][] = [];
      s.lampadaires.forEach((rang, i) => {
        const l = decor.lampadaires[rang];
        atLampes.boite([0.16, 6.2, 0.16], [l.x, l.y + 3.1, l.z], 0x3b424d);
        const bx = l.x + l.tz * 0.75 * l.c, bz = l.z - l.tx * 0.75 * l.c;
        atLampes.boite([1.4, 0.14, 0.24], [bx, l.y + 6.15, bz], 0x3b424d, [0, -l.cap, 0]);
        plLampes.push([i * 72, 72]);
      });
      yield* lot("lampadaire", s.lampadaires, atLampes, plLampes);
      if (s.panneaux.length > 0) {
        // Faces des panneaux : un maillage et un atlas ; mâts fusionnés à part ; plages de sommets par panneau
        const f = new Facades();
        const atMats = new AtelierEtale(), plMats: [number, number][] = [], plFaces: [number, number][] = [], rangsFaces: number[] = [];
        let sMats = 0;
        const tuile = (col: number, lig: number): [number, number, number, number] => [col / COLS_POLICE, (col + 1) / COLS_POLICE, 1 - (lig + 1) / RANGS_POLICE, 1 - lig / RANGS_POLICE];
        // Un atlas par secteur ; s'il débordait, les panneaux en trop iraient sur un second atlas du même secteur.
        const tousD = s.panneaux.filter((i) => decor.panneaux[i].type === "D").map((i) => decor.panneaux[i]), atlas: { d: typeof tousD; faces: Facades; plages: [number, number][]; rangs: number[] }[] = [];
        for (let k = 0; k < tousD.length; k += PLACES_DIRECTION) atlas.push({ d: tousD.slice(k, k + PLACES_DIRECTION), faces: new Facades(), plages: [], rangs: [] });
        let iDir = 0;
        let nbP = 0; for (const rang of s.panneaux) {
          if (++nbP % 8 === 0) yield;
          const p = decor.panneaux[rang];
          const sx = Math.sin(p.cap), sz = -Math.cos(p.cap); // sens de marche des usagers
          if (p.type === "D") {
            // Panneau de direction : 3,4 × 1,7 m sur deux mâts
            const dx = Math.cos(p.cap) * ecartMats(p.fond), dz = Math.sin(p.cap) * ecartMats(p.fond), plaque = estPlaque(p), { d: directions, faces: fd, plages: plDir, rangs: rangsDir } = atlas[Math.floor(iDir / PLACES_DIRECTION)], i = iDir++ % PLACES_DIRECTION;
            const gab = gabaritPanneau(p), hautMat = plaque ? 2.5 : gab.y1;
            for (const k of [-1, 1]) atMats.boite([0.14, hautMat, 0.14], [p.x + dx * k, p.y + hautMat / 2, p.z + dz * k], 0x8d939b);
            plMats.push([sMats, 72]); sMats += 72;
            // À schéma : 4,2 × 2,5 m, 5,6 × 3,4 m sur autoroute, pour lire les destinations en roulant
            const u0 = (i % COLS_DIRECTION) / COLS_DIRECTION, rangs = rangsDirection(directions.length), v1 = 1 - Math.floor(i / COLS_DIRECTION) / rangs, haut = p.schema ? 1 : CASE_DIRECTION.lignes / CASE_DIRECTION.H, dl = gab.l, y1 = p.y + gab.y1, y0 = p.y + gab.y0, debut = fd.nbSommets;
            fd.mur(p.x - sx * 0.09, p.z - sz * 0.09, -sx, -sz, dl, y0, y1, u0, u0 + 1 / COLS_DIRECTION, v1 - haut / rangs, v1, 0xffffff);
            fd.mur(p.x + sx * 0.09, p.z + sz * 0.09, sx, sz, dl, y0, y1, 7.6 / 8, 7.9 / 8, 0.01, 0.03, 0xffffff);
            rangsDir.push(rang);
            plDir.push([debut, 12]);
            continue;
          }
          const debut = f.nbSommets;
          if (p.type === "J5") {
            atMats.boite([0.1, 1.0, 0.1], [p.x, p.y + 0.5, p.z], 0x8d939b);
            f.mur(p.x - sx * 0.06, p.z - sz * 0.06, -sx, -sz, 0.35, p.y + 0.75, p.y + 1.45, ...tuile(...CASES_POLICE.J5), 0xffffff);
            f.mur(p.x + sx * 0.06, p.z + sz * 0.06, sx, sz, 0.35, p.y + 0.75, p.y + 1.45, ...tuile(...CASES_POLICE.dosCarre), 0xffffff);
          } else {
            const disque = p.type === "B14" || p.type === "B33" || p.type === "B31" || p.type === "B1", carre = p.type === "B30" || p.type === "B51" || p.type[0] === "C";
            const gab = gabaritPanneau(p), yc = p.y + gab.y1 - gab.l, demiP = gab.l, panonceau = p.type === "AB25" && p.valeur !== undefined;
            atMats.boite([0.08, yc + 0.4 - p.y, 0.08], [p.x, (p.y + yc + 0.4) / 2, p.z], 0x8d939b);
            const [u0, u1, v0, v1] = tuile(...casePolice(p)), [d0, d1, e0, e1] = tuile(...CASES_POLICE[disque ? "dosRond" : carre ? "dosCarre" : p.type === "AB3a" ? "dosPointe" : "dosTriangle"]);
            f.mur(p.x - sx * 0.06, p.z - sz * 0.06, -sx, -sz, demiP, yc - demiP, yc + demiP, u0, u1, v0, v1, 0xffffff);
            f.mur(p.x + sx * 0.06, p.z + sz * 0.06, sx, sz, demiP, yc - demiP, yc + demiP, d0, d1, e0, e1, 0xffffff);
            if (panonceau) {
              const [m0, m1, n0, n1] = tuile(...CASES_POLICE.M1_300), q = (n1 - n0) / 128, b = p.y + gab.y0;
              f.mur(p.x - sx * 0.06, p.z - sz * 0.06, -sx, -sz, 0.45, b, b + 0.42, m0, m1, n1 - 60 * q, n1, 0xffffff);
              f.mur(p.x + sx * 0.06, p.z + sz * 0.06, sx, sz, 0.45, b, b + 0.42, m0, m1, n0 + 4 * q, n0 + 56 * q, 0xffffff);
            }
          }
          plMats.push([sMats, 36]); sMats += 36;
          rangsFaces.push(rang);
          plFaces.push([debut, f.nbSommets - debut]);
        }
        yield* lot("mat", s.panneaux, atMats, plMats);
        if (!f.vide) pieces.push({ geo: f.geometrie(), matiere: "panneaux", ombre: true, recoit: false, lot: { famille: "face", rangs: rangsFaces, plages: plFaces } });
        // L'image de l'atlas se dessine à la pose, d'après les rangs.
        for (const { faces, plages, rangs } of atlas) { yield; pieces.push({ geo: faces.geometrie(), matiere: "direction", ombre: true, recoit: false, lot: { famille: "face", rangs, plages } }); }
      }
      // Séparateur central en béton : exactement les segments de la collision
      for (const g of s.separateurs) {
        const lenG = Math.hypot(g.x2 - g.x1, g.z2 - g.z1) + 0.05, capG = Math.atan2(g.x2 - g.x1, -(g.z2 - g.z1)), inclG = Math.atan2(g.y2 - g.y1, lenG);
        const poseG = (h: number) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(inclG, -capG, 0, "YXZ")).setPosition((g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2 + h, (g.z1 + g.z2) / 2);
        ouvrages.ajouterTard(() => new THREE.BoxGeometry(0.6, 0.5, lenG), 0xb9bdc2, poseG(0.25));
        ouvrages.ajouterTard(() => new THREE.BoxGeometry(0.26, 0.36, lenG), 0xc9cdd1, poseG(0.66));
      }
      for (const p of s.piliers) ouvrages.boite([1.2, 7.0, 1.4], [p.x, p.y + 3.0, p.z], 0x8a8f96, [0, -p.cap, 0]);
      for (const p of s.piles) ouvrages.boite([2.0, p.yHaut - p.yBas, 2.4], [p.x, (p.yHaut + p.yBas) / 2, p.z], 0x9aa2aa, [0, -p.cap, 0]);
      let nbRails = 0;
      for (const seg of s.rails) {
        if (++nbRails % 8 === 0) yield;
        const rx = (seg.x1 + seg.x2) / 2, rz = (seg.z1 + seg.z2) / 2, ry = (seg.y1 + seg.y2) / 2;
        const capR = Math.atan2(seg.x2 - seg.x1, -(seg.z2 - seg.z1));
        ouvrages.ajouter(lisseGlissiere(seg), 0xc6ccd2);
        // Poteaux : un à chaque joint et un au milieu, plantés derrière la lisse
        for (const f of Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1) > 5 ? [0, 0.5] : [0]) {
          if (seg.deb && f === 0) continue;
          const h = seg.deb || seg.fin ? 0.5 : 0.72, nx = melange(seg.n1[0], seg.n2[0], f), nz = melange(seg.n1[1], seg.n2[1], f);
          ouvrages.boite([0.06, h + 0.7, 0.12], [melange(seg.x1, seg.x2, f) - nx * 0.09, melange(seg.y1, seg.y2, f) + (h - 0.7) / 2, melange(seg.z1, seg.z2, f) - nz * 0.09], 0x7b838d, [0, -capR, 0]);
        }
        if (seg.chevron) {
          const fx = rx - seg.tz * seg.cote * 0.7, fz = rz + seg.tx * seg.cote * 0.7;
          chevrons.boite([0.09, 1.35, 0.09], [fx, ry + 0.65, fz], 0x707782);
          chevrons.boite([1.35, 0.88, 0.06], [fx, ry + 1.55, fz], 0x23305c, [0, -capR, 0]);
          for (const dx of [-0.28, 0.24]) {
            chevrons.boite([0.42, 0.12, 0.08], [fx + dx * Math.cos(capR), ry + 1.69, fz + dx * Math.sin(capR)], 0xf4f1ea, [0, -capR, -0.72]);
            chevrons.boite([0.42, 0.12, 0.08], [fx + dx * Math.cos(capR), ry + 1.41, fz + dx * Math.sin(capR)], 0xf4f1ea, [0, -capR, 0.72]);
          }
        }
      }
    }

    // ===== Carrefours : plateau revêtu commun, ou giratoire (anneau, îlot bordé et planté, cédez-le-passage) =====
    const disque = (rayon: number, x: number, y: number, z: number, rInt = 0) => {
      const g = (rInt > 0 ? new THREE.RingGeometry(rInt, rayon, 36) : new THREE.CircleGeometry(rayon, 36)).rotateX(-Math.PI / 2).translate(x, y, z);
      const plat = g.toNonIndexed();
      g.dispose();
      return plat;
    };
    for (const nd of s.noeuds) {
      yield;
      const incidentes = this.donnees.routes.filter((r) => r.noeudDepart === nd.id || r.noeudArrivee === nd.id);
      const rayon = nd.rayon ?? 0;
      // Deux bras seulement (culées du viaduc, portail de galerie) : simple raccord, pas de place revêtue
      if (incidentes.length < 3 || rayon <= 0) continue;
      // Même matière que les rues qui y arrivent : le carrefour ne se voit pas comme une pièce rapportée.
      const yNd = (x: number, z: number) => hauteurPlateau(nd, x, z);
      const surf = (["bitume", "paves", "gravier", "terre"] as const).find((k) => incidentes.some((r) => r.surface === k)) ?? "bitume", enVille = incidentes.some((r) => estRueUrbaine(r.id));
      const voisin = this.donnees.explo !== undefined && this.donnees.noeuds.some((n) => n !== nd && n.rayon && Math.hypot(n.x - nd.x, n.z - nd.z) < n.rayon + rayon + 8);
      const revetir = (tris: readonly [[number, number], [number, number], [number, number]][]) => {
        const pos: number[] = [], uv: number[] = [];
        for (const [p, q, r] of tris) {
          const haut = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
          // Deux plateaux qui se touchent ont une hauteur commune : le revêtement, découpé fin, la suit.
          const n = voisin ? Math.ceil(Math.max(Math.hypot(p[0] - q[0], p[1] - q[1]), Math.hypot(r[0] - q[0], r[1] - q[1]), Math.hypot(p[0] - r[0], p[1] - r[1])) / 1.5) : 1, [P, Q, S] = haut ? [p, q, r] : [p, r, q];
          const poser = (i: number, j: number) => { const x = P[0] + ((Q[0] - P[0]) * i + (S[0] - P[0]) * j) / n, z = P[1] + ((Q[1] - P[1]) * i + (S[1] - P[1]) * j) / n, y = yNd(x, z) + 0.04; pos.push(x, voisin ? this.surSol(x, y, z, 0.04) : y, z); uv.push(x / 10, z / 14); };
          for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { poser(i, j); poser(i + 1, j); poser(i, j + 1); if (j < n - i - 1) { poser(i + 1, j); poser(i + 1, j + 1); poser(i, j + 1); } }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
        ajoutBloc(surf, nd.x, nd.z, g);
      };
      /** Filet de peinture le long d'une ligne brisée, décalé de `dec` vers la gauche du parcours. */
      const filet = (l: readonly [number, number][], larg: number, dec: number) => {
        const cote = (i: number, d: number): [number, number, number] => {
          const p = l[Math.max(0, i - 1)], q = l[Math.min(l.length - 1, i + 1)], n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          const x = l[i][0] + ((q[1] - p[1]) / n) * d, z = l[i][1] - ((q[0] - p[0]) / n) * d; return [x, yNd(x, z) + 0.054, z];
        };
        for (let i = 0; i < l.length - 1; i++) if (Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) > 0.02) ajoutBloc("marquage", nd.x, nd.z, quadRuban(...cote(i, dec + larg / 2), ...cote(i, dec - larg / 2), ...cote(i + 1, dec + larg / 2), ...cote(i + 1, dec - larg / 2), 0, 1));
      };
      /** Bande en travers ou en long d'un bras : `dist` m du nœud, `d` m à droite en s'en éloignant. */
      const bande = (r: TronconRoute, dist: number, d: number, large: number, long: number, large2 = large) => {
        const leve = 0.018 + (5 - r.importance) * 0.003 + 0.012;
        const coin = (i: number, j: number): [number, number, number] => { const b = brasA(nd, r, dist + j * long), l = d + i * (j < 0 ? large : large2); return [b.x - b.ez * l, Math.max(b.y + b.dev * l + leve, dist + j * long < rayon + 0.5 ? yNd(b.x - b.ez * l, b.z + b.ex * l) + 0.054 : -1e9), b.z + b.ex * l]; };
        ajoutBloc("marquage", nd.x, nd.z, quadRuban(...coin(-0.5, -0.5), ...coin(0.5, -0.5), ...coin(-0.5, 0.5), ...coin(0.5, 0.5), 0, 1));
      };
      // Abords : trottoir en ville, sinon la couleur du terrain alentour. Le relief est creusé sous le plateau, il faut donc le refermer.
      if (enVille) { const g = new THREE.CircleGeometry(rayon - 0.3, 36).rotateX(-Math.PI / 2), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) p.setY(i, yNd(nd.x + p.getX(i), nd.z + p.getZ(i)) - nd.y); trottoirs.ajouter(g, 0xc6c5c1, new THREE.Matrix4().makeTranslation(nd.x, nd.y + 0.015, nd.z)); }
      else {
        // Plus bas que toute chaussée qui en part : une route qui descend dès le bord du plateau ne passe jamais sous cette herbe.
        const g = disque(rayon + 0.5, nd.x, nd.y, nd.z), p = g.getAttribute("position"), c: number[] = [];
        for (let i = 0; i < p.count; i++) p.setY(i, Math.min(yNd(p.getX(i), p.getZ(i)) - 0.035, this.sousTablier(p.getX(i), p.getZ(i))));
        for (let i = 0; i < p.count; i++) c.push(...this.couleurTerrain(p.getX(i), p.getZ(i), nd.y, 0.12));
        g.deleteAttribute("uv"); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); ajoutBloc("talus", nd.x, nd.z, g);
        // Échangeur : le tour du plateau, entre deux bras, suit lui aussi le profil où roulent les véhicules
        if (this.carte.enRemblai?.(nd.x, nd.z)) {
          const coul = this.couleurTerrain(nd.x, nd.z, nd.y, 0.12), nb = Math.ceil((2 * Math.PI * rayon) / 2.4); let avant: Colonne | null = null;
          for (let k = 0; k <= nb; k++) {
            const a = (k / nb) * 2 * Math.PI, ux = Math.sin(a), uz = -Math.cos(a), x = nd.x + ux * (rayon + 0.15), z = nd.z + uz * (rayon + 0.15);
            const col = this.distanceRoute(x, z) < 0 ? null : this.coupeRemblai("", x, Math.min(yNd(x, z), this.sousTablier(x, z)), z, ux, uz, PAS_TOUR);
            if (avant && col) tendre(1, avant, col, nd.x, nd.z, coul, coul, 0, 1, false);
            avant = col; if (k % 6 === 5) yield;
          }
        }
      }
      yield; revetir(trianglesCarrefour(nd, incidentes)); yield;
      const peint = surf === "bitume";
      if (!nd.giratoire) {
        // Croisement : rives arrondies d'un bras à l'autre, cédez-le-passage sur les routes secondaires.
        const bras = incidentes.map((r) => brasA(nd, r, rayon));
        if (peint && !enVille) for (const c of coinsCarrefour(nd, bras)) filet(c, 0.15, -0.3);
        if (peint) for (const r of brasCedants(nd, incidentes)) {
          for (let d = 0.6; d < r.largeur / 2 - 0.2; d += 1) bande(r, rayon - 0.4, -d, 0.5, 0.5);
        }
        if (nd.feux) for (const r of incidentes) {
          // Passage piéton, puis ligne d'arrêt sur la moitié droite de la chaussée.
          const demiR = r.largeur / 2, nb = Math.max(4, Math.floor(r.largeur / 1.1));
          for (let k = 0; k < nb; k++) bande(r, rayon + 2.2, -demiR + 0.7 + (k / (nb - 1)) * (r.largeur - 1.4), 0.5, 2.8);
          bande(r, rayon + RECUL_LIGNE - 0.35, -demiR / 2, demiR - 0.5, 0.5);
        }
        continue;
      }
      const { rIlot, rExt } = nd.giratoire;
      { const g = disque(rayonAnneau(nd), nd.x, nd.y + 0.04, nd.z), p = g.getAttribute("position"), uv: number[] = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 10, p.getZ(i) / 14); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); ajoutBloc(surf, nd.x, nd.z, g); }
      yield;
      // Îlot central : bordure claire, pelouse bombée, trois arbustes
      // Couronne pavée basse (franchissable, même hauteur que la physique) puis massif central planté (obstacle)
      ouvrages.ajouterTard(() => new THREE.CylinderGeometry(rIlot, rIlot, HAUTEUR_TROTTOIR, 28), 0xcfccc3, new THREE.Matrix4().makeTranslation(nd.x, nd.y + HAUTEUR_TROTTOIR / 2, nd.z));
      const rDome = rIlot - COURONNE_GIRATOIRE, profil = Array.from({ length: 11 }, (_, k) => new THREE.Vector2((rDome * (10 - k)) / 10, domeGiratoire(rIlot, (rDome * (10 - k)) / 10)));
      ouvrages.ajouterTard(() => new THREE.LatheGeometry(profil, 28), 0x5d8f49, new THREE.Matrix4().makeTranslation(nd.x, nd.y + HAUTEUR_TROTTOIR + 0.01, nd.z));
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + nd.id, d = rIlot * 0.38;
        ouvrages.ajouterTard(() => new THREE.IcosahedronGeometry(0.42, 1), 0x2f5d38, new THREE.Matrix4().makeTranslation(nd.x + Math.cos(a) * d, nd.y + HAUTEUR_TROTTOIR + domeGiratoire(rIlot, d) + 0.12, nd.z + Math.sin(a) * d));
      }
      yield;
      // Massif : couronne de lavande basse, que l'on peut traverser comme le reste du dôme.
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2, d = rDome * 0.68;
        ouvrages.ajouterTard(() => new THREE.IcosahedronGeometry(0.3, 0), k % 2 ? 0x7d6aa8 : 0x9483bd, new THREE.Matrix4().makeTranslation(nd.x + Math.cos(a) * d, nd.y + HAUTEUR_TROTTOIR + domeGiratoire(rIlot, d) + 0.05, nd.z + Math.sin(a) * d));
      }
      if (!peint) continue;
      const cercle = (r: number, a0: number, a1: number) => {
        const n = Math.max(2, Math.ceil(((a1 - a0) * r) / 1.2));
        return Array.from({ length: n + 1 }, (_, i): [number, number] => { const a = a0 + ((a1 - a0) * i) / n; return [nd.x + Math.cos(a) * r, nd.z + Math.sin(a) * r]; });
      };
      filet(cercle(rIlot + 0.4, 0, Math.PI * 2), 0.15, 0);
      // Rive extérieure : arcs de raccord, puis anneau entre deux bras voisins.
      yield; const rac = raccordsGiratoire(nd, incidentes), R = rayonAnneau(nd), tour = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const pris = (a: number) => rac.some((q) => { const o = rac.find((w) => w.bras === q.bras && w.cote === -q.cote)!; return q.cote < 0 && tour(a - q.angle) < tour(o.angle - q.angle); });
      for (const q of rac) {
        if (!pris(q.angle + q.cote * 0.02)) filet(q.arc, 0.15, -q.cote * 0.3);
        if (q.cote < 0) continue;
        const suite = rac.filter((w) => w.cote < 0 && w.bras !== q.bras).reduce((m, w) => Math.min(m, tour(w.angle - q.angle)), Math.PI * 2);
        if (suite < Math.PI * 1.9 && !pris(q.angle + 0.02)) filet(cercle(R - 0.3, q.angle, q.angle + suite), 0.15, 0);
      }
      for (const r of incidentes) {
        if (r.niveau !== 0) continue;
        const demi = r.largeur / 2, entre = !r.sensUnique || r.noeudArrivee === nd.id;
        // Cédez-le-passage sur la voie qui entre : à gauche en s'éloignant du nœud (toute la chaussée d'une bretelle à sens unique).
        if (entre) for (let d = r.sensUnique ? 0.6 - demi : 0.9; d < demi - 0.2; d += 1) bande(r, R + 0.5, -d, 0.5, 0.5);
        // Îlot séparateur peint entre l'entrée et la sortie, qui s'efface en s'éloignant.
        if (!r.sensUnique && r.voies < 4 && r.largeur >= 7) for (let k = 0; k < 6; k++) { const w = 1.7 - k * 0.27; bande(r, R + 1.6 + k * 1.3, 0, w, 0.6, w - 0.12); }
      }
    }

    for (const [key, geos] of parBloc) {
      yield;
      const matCle = key.split(":")[0];
      const quads = quadsBloc.get(key); if (quads) geos.push(assemblerQuads(quads));
      yield; const merged = yield* reunir(geos);
      if (!merged) continue;
      pieces.push({ geo: merged, matiere: matCle, ombre: false, recoit: true });
    }

    if (quadsTrottoirs.length) pieces.push({ geo: assemblerQuads(quadsTrottoirs), matiere: "decor", ombre: false, recoit: true });
    for (const at of [ouvrages, chevrons, trottoirs, mobilier]) {
      if (at.vide) continue;
      yield;
      pieces.push({ geo: yield* at.fondre(), matiere: "decor", ombre: at !== trottoirs, recoit: true });
    }
  }

  /** Feux tricolores des villes : quelques dizaines, toujours présents, car leurs teintes suivent l'horloge de la circulation. */
  private *construireFeux(): Etapes {
    const decor = this.carte.decor;
    if (!decor) return;
    if (decor.feux.length > 0) {
      // Mât, caisson et visières fixes ; les trois lentilles de chaque feu changent de teinte avec le cycle.
      const at = new AtelierEtale(), lentille = new THREE.InstancedMesh(new THREE.CircleGeometry(0.115, 18), new THREE.MeshBasicMaterial({ toneMapped: false }), decor.feux.length * 6), d = new THREE.Object3D();
      for (const [i, f] of decor.feux.entries()) {
        if (i % 8 === 7) yield;
        const s = Math.sin(f.cap), c = Math.cos(f.cap), rot: [number, number, number] = [0, -f.cap, 0];
        at.boite([0.12, 3.5, 0.12], [f.x, f.y + 1.75, f.z], 0x2b3036);
        // Feu principal en haut, répétiteur à hauteur d'œil pour la première voiture.
        for (const [k, y, e] of [[0, 3.1, 1], [1, 1.75, 0.55]] as const) {
          const px = f.x - s * 0.16, pz = f.z + c * 0.16;
          at.boite([0.34 * e, 1.0 * e, 0.2], [px, f.y + y, pz], 0x15181c, rot);
          for (let n = 0; n < 3; n++) {
            const yl = f.y + y + (1 - n) * 0.31 * e;
            at.boite([0.27 * e, 0.03, 0.17 * e], [px - s * 0.17, yl + 0.135 * e, pz + c * 0.17], 0x15181c, rot);
            d.position.set(px - s * 0.106, yl, pz + c * 0.106); d.rotation.set(0, Math.atan2(-s, c), 0); d.scale.setScalar(e); d.updateMatrix(); lentille.setMatrixAt(i * 6 + k * 3 + n, d.matrix); lentille.setColorAt(i * 6 + k * 3 + n, FEU_ETEINT[n]);
          }
        }
      }
      yield; const m = new THREE.Mesh(yield* at.fondre(), this.matDecor); m.castShadow = true; this.groupe.add(m, lentille);
      lentille.computeBoundingSphere(); this.lentilles = lentille;
    }
  }

  /**
   * Immeuble ou maison de ville : quatre façades texturées (fenêtres individuelles, rez-de-chaussée commerçant pour
   * les immeubles) et un toit en couleur de sommet. Une vingtaine de triangles par bâtiment.
   */
  private ajouterBatimentVille(etages: Facades, rdc: Facades, toits: Atelier, b: BatimentMonde, y: number) {
    const hl = b.largeur / 2, hp = b.profondeur / 2;
    const immeuble = b.style === "immeuble";
    const hRdc = immeuble ? HAUTEUR_RDC : 0;
    const nbEtages = Math.max(1, Math.round((b.hauteur - hRdc) / HAUTEUR_ETAGE));
    const haut = y + hRdc + nbEtages * HAUTEUR_ETAGE;
    const k = Math.abs(Math.round(b.x * 7 + b.z * 13));
    const uDec = k % TRAVEES_FACADE, vDec = (k >> 3) % TRAVEES_FACADE;
    const faces: [number, number, number][] = [[0, 1, hl], [0, -1, hl], [1, 0, hp], [-1, 0, hp]];
    faces.forEach(([nx, nz, dl], f) => {
      const cx = b.x + nx * hl, cz = b.z + nz * hp;
      const nbTravees = Math.max(1, Math.round((dl * 2) / LARGEUR_TRAVEE));
      const u0 = (uDec + f * 3) / TRAVEES_FACADE;
      etages.mur(cx, cz, nx, nz, dl, y + hRdc, haut, u0, u0 + nbTravees / TRAVEES_FACADE, vDec / TRAVEES_FACADE, (vDec + nbEtages) / TRAVEES_FACADE, b.mur);
      if (immeuble) {
        const nbBoutiques = Math.max(1, Math.round((dl * 2) / 6.4)), s0 = (k + f) % 4;
        rdc.mur(cx, cz, nx, nz, dl, y - 0.3, y + hRdc, s0 / 4, (s0 + nbBoutiques) / 4, 0, 1, 0xffffff);
      }
    });
    if (immeuble) {
      toits.boite([b.largeur + 0.5, 0.6, b.profondeur + 0.5], [b.x, haut + 0.2, b.z], b.toit);
      toits.boite([b.largeur * 0.3, 1.6, b.profondeur * 0.3], [b.x + hl * 0.25, haut + 1.2, b.z - hp * 0.2], 0x5c6572);
      return;
    }
    const ht = b.style === "hangar" ? 1.8 : 2.6, hw = b.largeur * 0.56, hpp = b.profondeur * 0.56;
    const toit = new THREE.ConeGeometry(1, ht, 4).rotateY(Math.PI / 4).scale((b.largeur / 2 + 0.4) * Math.SQRT2, 1, (b.profondeur / 2 + 0.4) * Math.SQRT2);
    toits.ajouter(toit, b.toit, new THREE.Matrix4().makeTranslation(b.x, haut + ht / 2, b.z));
  }

  /** Second fil des quartiers, s'il y en a un. */
  fil: FilQuartiers | null = null;
  private partage?: DecorProcedural;
  private explo: DecorExplo | null = null;
  private peages: DecorPeage[] = [];
  /** Tuile d'un lieu réel : routes et ouvrages par secteurs comme partout, puis bâtiments, arbres et eaux. Rien n'est construit avant. */
  *etapesExplo(): Etapes {
    yield* this.construireFeux(); this.repartirSecteurs();
    for (const s of this.secteurs.values()) yield* this.batirSecteur(s);
    this.explo = new DecorExplo(this.donnees, { facade: matiereFacades(), rdc: this.matRdc, decor: this.matDecor, vegetation: this.matVeg, bitume: this.matRoutes.bitume, arbre: this.geoArbreReel });
    this.groupe.add(this.explo.groupe); yield* this.explo.etapes();
    for (const g of this.donnees.peages ?? []) { yield; const d = new DecorPeage(g, this.carte.hauteurSol); this.peages.push(d); this.groupe.add(d.groupe); }
  }
  /** Façades et arbres lointains masqués. */
  cadrer(x: number, z: number) { this.explo?.suivre(x, z); }
  /** Bâtiments proches encore nus, à orner quand l'image a du temps. */
  aOrner(x: number, z: number, vx: number, vz: number) { return this.explo?.aOrner(x, z, vx, vz) ?? null; }

  private construireReel() {
    this.reel = new DecorReel(this.donnees, { facade: matiereFacades(), vitres: this.matFacade, rdc: this.matRdc, decor: this.matDecor, vegetation: this.matVeg, arbre: this.geoArbreReel, pin: this.geoPinSobre });
    this.circuit = new DecorCircuit(this.donnees, this.carte); this.groupe.add(this.reel.groupe, this.circuit.groupe);
  }

  private *construireBatiments(s: Secteur, { pieces, arbres }: CalculSecteur): Etapes {
    const etages = new Facades(), rdc = new Facades(), toits = new AtelierEtale(), seuls: THREE.BufferGeometry[] = [], vitres: THREE.BufferGeometry[] = [];
    const poser = (geo: THREE.BufferGeometry, matiere: string, ombre = true, recoit = true) => { pieces.push({ geo, matiere, ombre, recoit }); };
    let n = 0;
    for (const b of s.batiments) {
      if (++n % 3 === 0) yield;
      const y = this.carte.hauteurSol(b.x, b.z);
      if (b.ilot !== undefined) { this.ajouterBatimentVille(etages, rdc, toits, b, y); continue; }
      // Bâtiments isolés : leurs pièces de même matière sont fondues en un seul maillage par secteur.
      if (b.style === "maison" || b.style === "hangar" || b.style === "refuge") { const m = dessinerMaison(b, this.carte); seuls.push(m.mur); if (m.verre) vitres.push(m.verre); continue; }
      const g = construireBatiment(b, y); g.updateMatrixWorld(true);
      for (const o of g.children as THREE.Mesh[]) { const geo = o.geometry.applyMatrix4(o.matrixWorld); if (o.material === MAT_LANTERNE) poser(geo, "lanterne", false, false); else seuls.push(geo); }
    }
    if (n) yield;
    if (seuls.length) { poser((yield* reunir(seuls))!, "piece"); yield; }
    if (vitres.length) { poser((yield* reunir(vitres))!, "vitre", false); yield; }
    if (!etages.vide) poser(etages.geometrie(), "facade");
    if (!rdc.vide) poser(rdc.geometrie(), "rdc");
    if (!toits.vide) { yield; poser(yield* toits.fondre(), "decor"); }
    yield; for (const t of s.arbres) arbres.push({ x: t.x, y: this.carte.hauteurSol(t.x, t.z), z: t.z, e: t.e, palmier: Boolean(t.palmier) });
  }

  private construireGarage(i: number, groupe: THREE.Object3D) {
    const m = construireGarage(this.donnees.garages[i], (x, z) => this.carte.hauteurSol(x, z)); this.ateliers.set(i, m); groupe.add(m);
  }
  private ateliers = new Map<number, THREE.Group>();
  private concessions: SuiviConcessions | null = null;
  /** Refait les façades après un changement d'enseigne (campagne ↔ bac à sable). */
  revetirGarages() {
    for (const [i, m] of [...this.ateliers]) { const ou = m.parent!; ou.remove(m); m.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const t = o.material as THREE.MeshBasicMaterial; t.map?.dispose(); } }); this.construireGarage(i, ou); }
    this.gares?.semer(fourgonsDe(this.donnees.garages));
  }

  private fonds?: DecorFonds;
  private campagne?: DecorCampagne;
  /** Véhicules garés de toute la carte : lieux, fermes, garages. */
  private gares?: Gares;
  private construireRelais() {
    this.fonds = new DecorFonds(this.carte, (this.gares ??= new Gares(this.carte))); this.gares.semer([...fourgonsDe(this.donnees.garages), ...(this.donnees.reel?.touriste?.garees ?? []), ...(this.donnees.aires ?? []).flatMap((a) => a.garees)]); this.groupe.add(this.fonds.groupe, this.gares.groupe);
    if (this.campagne) this.groupe.add(this.campagne.groupe);
  }

  suivre(pos: THREE.Vector3, temps: number, toutCharger = false) {
    this.tick++; const dx = pos.x - this.posX, dz = pos.z - this.posZ, dl = Math.hypot(dx, dz); this.posX = pos.x; this.posZ = pos.z;
    if (dl > 0.05 && dl < 20) { this.dirX += (dx / dl - this.dirX) * 0.05; this.dirZ += (dz / dl - this.dirZ) * 0.05; }
    if (!toutCharger) ouvrir(this.solManque < 3 || this.secteurProche < 2700 ? BUDGET_RETARD : BUDGET_IMAGE);
    // Les garages lointains, noyés dans la brume, ne sont pas dessinés.
    if (this.tick % 20 === 1 || toutCharger) this.ateliers.forEach((m, i) => { const g = this.donnees.garages[i]; m.visible = Math.hypot(g.x - pos.x, g.z - pos.z) < 1300; });
    for (const m of this.eaux()) m.uniforms.uTemps.value = temps;
    this.reel?.suivre(pos.x, pos.z); this.circuit?.suivre(pos.x, pos.z, temps);
    // Un seul budget pour tous : la route puis le sol dès qu'ils manquent un peu près, sinon chacun commence à son tour.
    const equipes = [
      () => this.suivreSecteurs(pos.x, pos.z, toutCharger ? SECTEURS_DEMARRAGE : SECTEURS_IMMEDIATS), () => { if (!this.donnees.reel?.greffe) this.suivreTerrain(pos, toutCharger); }, () => this.fonds?.suivre(pos.x, pos.z, temps, toutCharger),
      () => { if (!this.donnees.reel?.greffe) this.campagne?.suivre(pos.x, pos.z, toutCharger); }, () => this.gares?.suivre(pos.x, pos.z), () => (this.concessions ??= new SuiviConcessions(this.groupe, [...(this.donnees.concessions ?? []), ...(this.donnees.parcs ?? [])], (x, z) => this.carte.hauteurSol(x, z))).suivre(pos.x, pos.z),
    ];
    const n = equipes.length, premier = toutCharger || (this.secteurProche < SECTEURS_DEMARRAGE) ? 0 : this.solManque < 3.7 ? 1 : this.tick % n;
    equipes[premier](); for (let i = 0; i < n; i++) if (i !== premier) equipes[i]();
    this.trierArbres();
    if (!toutCharger) fermer();
  }
  private posX = 0; private posZ = 0; private dirX = 0; private dirZ = 0; private tuile: { k: string; etapes: Etapes<ChunkEnt> } | null = null;
  /** Distance du premier secteur à bâtir. */
  private get secteurProche() { const s = this.enAttente[0]; return s ? Math.hypot(Math.max(s.x0 - this.posX, 0, this.posX - s.x0 - COTE_SECTEUR), Math.max(s.z0 - this.posZ, 0, this.posZ - s.z0 - COTE_SECTEUR)) : Infinity; }
  /** Éloignement, en tuiles, du plus proche morceau de terrain absent ; en mètres pour les secteurs. Lus par les essais. */
  solManque = Infinity;
  get secteurManque() { let m = Infinity; for (const s of this.secteurs.values()) if (!s.groupe || s.travail) m = Math.min(m, Math.hypot(Math.max(s.x0 - this.posX, 0, this.posX - s.x0 - COTE_SECTEUR), Math.max(s.z0 - this.posZ, 0, this.posZ - s.z0 - COTE_SECTEUR))); return m; }

  private suivreTerrain(pos: THREE.Vector3, toutCharger: boolean) {
    this.centreSol.value.set(pos.x, pos.z); const cx0 = Math.floor(pos.x / TAILLE_CHUNK);
    const cz0 = Math.floor(pos.z / TAILLE_CHUNK);
    let manquants = this.tick % 15 === 0 || toutCharger || cx0 !== this.dernierCx || cz0 !== this.dernierCz || this.resteACreer;
    this.dernierCx = cx0;
    this.dernierCz = cz0;
    if (!manquants) return;

    let crees = 0;
    const aCreer: { cx: number; cz: number; d2: number; k: string }[] = [];
    for (let dx = -RAYON_ACTIF; dx <= RAYON_ACTIF; dx++) {
      for (let dz = -RAYON_ACTIF; dz <= RAYON_ACTIF; dz++) {
        const cx = cx0 + dx, cz = cz0 + dz;
        const k = `${cx},${cz}`;
        const exist = this.chunks.get(k);
        if (exist) exist.vu = this.tick;
        else aCreer.push({ cx, cz, d2: dx * dx + dz * dz, k });
      }
    }
    // Les plus proches d'abord ; à distance égale, devant avant derrière.
    const rang = (c: { cx: number; cz: number; d2: number }) => Math.sqrt(c.d2) - 0.8 * ((c.cx - cx0) * this.dirX + (c.cz - cz0) * this.dirZ > 0 ? 1 : 0);
    aCreer.sort((a, b) => rang(a) - rang(b)); this.solManque = aCreer.reduce((m, c) => Math.min(m, Math.sqrt(c.d2)), Infinity);
    // Sous les roues, une tuile absente est bâtie sans attendre (téléportation) ; les autres avancent avec le budget de l'image.
    if (this.tuile && !toutCharger) { const q = this.tuile, i = aCreer.findIndex((c) => c.k === q.k); if (i < 0) this.tuile = null; else if (aCreer[0].d2 > 2) aCreer.unshift(...aCreer.splice(i, 1)); } // celle qui est commencée se termine
    for (const c of aCreer) {
      const vite = toutCharger || (c.d2 <= 2 && crees < 1); if (!vite && !libre()) break;
      if (this.tuile?.k !== c.k) this.tuile = { k: c.k, etapes: this.creerChunk(c.cx, c.cz) };
      const r = mener(this.tuile.etapes, vite); if (!r) break;
      this.tuile = null; this.chunks.set(c.k, r.fini); this.arbresX = Infinity; crees++;
    }
    this.resteACreer = crees < aCreer.length;
    manquants = this.resteACreer;

    if (this.chunks.size > MAX_CHUNKS_CACHE) {
      const tries = [...this.chunks.entries()].sort((a, b) => a[1].vu - b[1].vu);
      while (this.chunks.size > MAX_CHUNKS_CACHE && tries.length > 0) {
        const [k, ent] = tries.shift()!;
        this.groupe.remove(ent.groupe);
        ent.geoTerrain.dispose();
        this.chunks.delete(k);
      }
    }
  }

  /**
   * Abat un élément de mobilier cassable : il disparaît de son maillage fusionné et l'objet rendu en est la copie
   * autonome complète (mât, tête, face), origine au pied, déjà placée et orientée. Null si l'obstacle n'est pas du mobilier.
   */
  abattre(o: Obstacle): THREE.Object3D | null {
    if (o.forme === "segment" && o.mobilier) return this.campagne?.abattre(o.mobilier.i) ?? null;
    const mob = o.forme === undefined || o.forme === "rond" ? o.mobilier : undefined, decor = this.carte.decor;
    if (!mob || !decor) return null;
    const cle = `${mob.famille}:${mob.i}`;
    if (this.geometriesAbattues.has(cle)) return null; // déjà couché (second mât d'un panneau de direction)
    const g = new THREE.Group(), geos: THREE.BufferGeometry[] = [];
    const piece = (cleLot: string, x: number, y: number, z: number) => {
      const l = this.lotsMobilier.get(cleLot);
      if (!l) return;
      const [lot, i] = l, geo = lot.extraire(i, x, y, z), m = new THREE.Mesh(geo, lot.mesh.material);
      m.castShadow = true;
      geos.push(geo);
      g.add(m);
    };
    if (mob.famille === "borne") {
      const b = decor.bornes[mob.i];
      if (!b) return null;
      g.position.set(b.x, b.y, b.z);
      piece(cle, b.x, b.y, b.z);
    } else if (mob.famille === "lampadaire") {
      const l = decor.lampadaires[mob.i];
      if (!l) return null;
      g.position.set(l.x, l.y, l.z);
      piece(cle, l.x, l.y, l.z);
      if (this.tetes.has(mob.i)) {
        // La tête tombe avec le mât, éteinte ; le lampadaire n'éclaire plus
        const tete = new THREE.Mesh(this.geoTete, this.matTeteEteinte);
        tete.position.set(l.tz * 1.1 * l.c, 6.06, -l.tx * 1.1 * l.c);
        tete.rotation.y = -l.cap;
        g.add(tete);
      }
      const lum = this.carte.lampadaires?.[mob.i];
      if (lum) lum.eteint = true;
    } else {
      const p = decor.panneaux[mob.i];
      if (!p) return null;
      g.position.set(p.x, p.y, p.z);
      piece(`mat:${mob.i}`, p.x, p.y, p.z);
      piece(`face:${mob.i}`, p.x, p.y, p.z);
    }
    this.montrerMobilier(cle, false);
    this.geometriesAbattues.set(cle, geos);
    return g;
  }

  /** Remet en place un élément abattu (l'objet rendu par abattre est à retirer de la scène par l'appelant). */
  relever(o: Obstacle): void {
    if (o.forme === "segment" && o.mobilier) { this.campagne?.relever(o.mobilier.i); return; }
    const mob = o.forme === undefined || o.forme === "rond" ? o.mobilier : undefined, decor = this.carte.decor;
    if (!mob || !decor) return;
    const cle = `${mob.famille}:${mob.i}`, geos = this.geometriesAbattues.get(cle);
    if (!geos) return;
    for (const geo of geos) geo.dispose();
    this.geometriesAbattues.delete(cle);
    this.montrerMobilier(cle, true);
    const lum = mob.famille === "lampadaire" ? this.carte.lampadaires?.[mob.i] : undefined;
    if (lum) lum.eteint = false;
  }

  /** Ambiance nocturne (0 = jour, 1 = nuit) : fenêtres et lampadaires allumés, mer assombrie. Aucune allocation. */
  mettreNuit(nuit: number, astre?: THREE.Vector3, heure = 21) {
    for (const m of this.eaux()) m.uniforms.uNuit.value = nuit;
    this.concessions?.nuit(nuit);
    if (astre) for (const m of this.eaux()) (m.uniforms.uSoleil.value as THREE.Vector3).copy(astre).normalize();
    this.matFacade.emissiveIntensity = nuit * 0.8 * (0.12 + 0.88 * foyers(heure));
    eclairerFacades(this.matFacade.emissiveIntensity); this.fonds?.mettreNuit(nuit, heure);
    this.matRdc.emissiveIntensity = nuit * 0.4 * vitrines(heure);
    const t = 0.42 + 0.58 * nuit;
    this.matTetes.color.setRGB(t, t * 0.94, t * 0.72);
  }

  /** Allume chaque feu tricolore selon l'instant `t` de la circulation, la même horloge que les conducteurs. */
  mettreFeux(t: number) {
    const l = this.carte.decor?.feux, im = this.lentilles;
    if (!l || !im) return;
    let change = false;
    l.forEach((f, i) => {
      const nd = this.donnees.noeuds[f.noeud].feux!, e = etatFeu(nd, f.groupe, t);
      if (this.etatsFeux[i] === e) return;
      this.etatsFeux[i] = e; change = true;
      for (let k = 0; k < 2; k++) for (let n = 0; n < 3; n++) im.setColorAt(i * 6 + k * 3 + n, (["rouge", "orange", "vert"][n] === e ? FEU_VIF : FEU_ETEINT)[n]);
    });
    if (change) im.instanceColor!.needsUpdate = true;
  }

  mettrePluie(v: number) {
    for (const m of this.eaux()) m.uniforms.uPluie.value = v;
  }

  /** Libère toutes les ressources GPU du monde : chunks, routes, ouvrages, bâtiments, stations, garages, relais, lieux. */
  dispose() {
    this.fil?.fermer(); this.fil = null; if (!this.partage) libererFacades();
    this.concessions?.vider(); for (const p of this.peages) { this.groupe.remove(p.groupe); p.dispose(); } this.peages = [];
    // Tuile d'une zone glissante : ce qu'elle emprunte ne lui appartient pas.
    const communs = new Set<unknown>(this.partage ? [...Object.values(this.partage), ...Object.values(this.partage.matRoutes), ...this.partage.materiauxDispose] : []);
    const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), texs = new Set<THREE.Texture>();
    this.groupe.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      geos.add(m.geometry);
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (materiauPartage(mat) || communs.has(mat)) continue;
        mats.add(mat);
        const map = (mat as THREE.MeshStandardMaterial).map;
        if (map) texs.add(map);
      }
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
    for (const g of this.geometriesDispose) geos.add(g);
    for (const m of this.materiauxDispose) mats.add(m);
    for (const t of this.textures) texs.add(t);
    for (const g of geos) if (!communs.has(g)) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    for (const geos of this.geometriesAbattues.values()) for (const g of geos) g.dispose();
    this.geometriesAbattues.clear();
    this.semis.liberer();
    this.groupe.clear();
    this.chunks.clear();
    this.secteurs.clear(); this.enAttente = []; this.lotsMobilier.clear(); this.tetes.clear(); this.ateliers.clear();
    this.geometriesDispose = [];
    this.materiauxDispose = [];
    this.textures = [];
  }
}
