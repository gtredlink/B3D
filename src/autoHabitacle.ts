// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Habitacle : planche de bord sculptée, combiné, écran, console, volant, sièges galbés, contre-portes et plancher. Le style de chaque modèle vient de interieurs.ts. */
import * as THREE from "three";
import { septBarres, type PlanNumerique, type Segment } from "./compteurNumerique.ts";
import { geometries, type Caisse, type Geometries } from "./autoCaisse.ts";
import { M, P, Soupe } from "./autoCoque.ts";
import { posteSecours } from "./modeleSecours.ts";
import { interieurDe } from "./interieurs.ts";
import { baquetCouture, levierCouture, plancheCouture, porteCouture } from "./habitacleCouture.ts";
import { volantEcusson } from "./volants.ts";
import { plancheTarn, porteTarn, siegeTarn, type StyleTarn, volantTarn } from "./habitacleTarn.ts";
import { electroniqueDe } from "./physique/equipements.ts";
import { plancheIsar, porteIsar, volantIsar } from "./habitacleIsar.ts";
import { signature } from "./habitacleSignatures.ts";
import { arceauPiste, baquetPiste, combinePiste, type Outils, planchePiste, portePiste, volantPiste } from "./habitaclePiste.ts";

const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, ex = 1, ey = 1, ez = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(ex, ey, ez));
/** Boîte à arêtes adoucies, légère : faces planes, chanfreins et coins lissés par les normales (44 triangles). */
function galet(lx: number, ly: number, lz: number, r = 0.03, _seg = 1): THREE.BufferGeometry {
  const h = [lx / 2, ly / 2, lz / 2], c = Math.min(r, Math.min(lx, ly, lz) * 0.45), pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const id = (sx: number, sy: number, sz: number, axe: number) => ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + axe;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let axe = 0; axe < 3; axe++) {
    const s = [sx, sy, sz];
    pos.push(...s.map((v, k) => v * (k === axe ? h[k] : h[k] - c)));
    nor.push(...s.map((v, k) => (k === axe ? v : 0)));
  }
  const quad = (a: number, b: number, d: number, e: number, n: number[]) => {
    const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = P(a), B = P(b), D = P(d);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    const s = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    if (s >= 0) idx.push(a, b, d, a, d, e); else idx.push(a, d, b, a, e, d);
  };
  for (let axe = 0; axe < 3; axe++) {
    const u = (axe + 1) % 3, w = (axe + 2) % 3;
    for (const s of [-1, 1]) {
      const q = (su: number, sw: number) => { const t = [0, 0, 0]; t[axe] = s; t[u] = su; t[w] = sw; return id(t[0], t[1], t[2], axe); }, n = [0, 0, 0]; n[axe] = s;
      quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), n);
      for (const su of [-1, 1]) {
        const e = (sw: number, a: number) => { const t = [0, 0, 0]; t[axe] = s; t[u] = su; t[w] = sw; return id(t[0], t[1], t[2], a); }, m = [0, 0, 0]; m[axe] = s; m[u] = su;
        quad(e(-1, axe), e(1, axe), e(1, u), e(-1, u), m);
      }
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const a = id(sx, sy, sz, 0), b = a + 1, d = a + 2; if (sx * sy * sz > 0) idx.push(a, b, d); else idx.push(a, d, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

/**
 * Coussin en T : demi-largeur `n` sous la cote `v0`, `w` au-dessus, hauteur `h`, épaisseur `ep` (le long de z), arêtes chanfreinées.
 * Le pied étroit passe entre les coquilles de roue, le haut va d'une garniture à l'autre.
 */
function coussin(n: number, w: number, v0: number, h: number, ep: number, b = 0.03): THREE.BufferGeometry {
  const T = v0 > 0.04 && v0 < h - 0.08 && w > n + 0.02, bas = T ? n : v0 >= h - 0.08 ? n : w, haut = T ? w : bas;
  const demi: [number, number][] = T ? [[bas - b, b], [bas - b, v0 + b], [haut - b, v0 + b], [haut - b, h - b]] : [[bas - b, b], [bas - b, h - b]];
  const f = new THREE.Shape([...demi, ...demi.slice().reverse().map(([x, y]) => [-x, y] as [number, number])].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(f, { depth: ep - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 }).translate(0, 0, b - ep / 2);
}

export interface Disque { x: number; y: number; z: number; r: number; principal: boolean }

export interface Habitacle {
  /** Plages de sommets des garnitures de porte dans `fixe` et `nuit`. */
  pieces: { fixe: Geometries["pieces"]; nuit: Geometries["pieces"] };
  /** Géométrie fixe (matériau opaque à palette). */
  fixe: THREE.BufferGeometry;
  /** Volant, centré sur son moyeu, dans son plan (il tourne autour de z). */
  volant: THREE.BufferGeometry; posVolant: THREE.Vector3; inclVolant: number;
  /** Rayon de la jante à 9 h 15, là où se posent les mains. */
  jante: number;
  /** Aiguille, pivot à l'origine, pointe vers +x. */
  aiguille: THREE.BufferGeometry; aiguilleJaune?: boolean; cadrans: THREE.Vector3[];
  /** Combiné tout numérique : segments à allumer, à la place des aiguilles. */
  numerique?: PlanNumerique | null;
  /** Petit cadran vivant de pression de turbo ; pleine échelle du compte-tours (0 : le rupteur) et du tachymètre (km/h). */
  suralim: THREE.Vector3 | null; /** Tous les cadrans ronds dessinés, cerclage compris : contrôlés par outils/cadrans.ts. */ disques: Disque[]; echelles: { tours: number; vitesse: number };
  /** Éclairage de nuit : graduations, écran, liserés (matériau lumineux, couleurs de sommet). */
  nuit: THREE.BufferGeometry;
  oeil: [number, number, number];
  /** Vue dégagée sous l'horizon par-dessus la planche, en degrés (8 par défaut). */
  degage?: number;
  /** Pied du pare-brise sur sa largeur (absent sur une barquette) : aucun jour ne doit rester dessous. */
  piedPareBrise?: number[][];
  /** Dessous du pavillon au-dessus de la tête du conducteur (99 si découvert) ; assise du siège : hauteur et position. */
  toit: number; siege: [number, number];
  /** Dessus du plancher et plan des pédales (z) ; écarts en x, depuis le siège, des pieds gauche et droit. */
  pieds: { sol: number; z: number; x: [number, number] };
  /** Banquette arrière, mesurée par `outils/banquettes.ts` : sommets (x, y, z) de l'assise et du dossier, dos du siège avant ; null sans banquette. */
  banquette: { assise: number[]; dossier: number[]; dosAvant: number } | null;
}

/** Place du zéro sur le cadran de puissance d'une électrique, de 0 à 1. */
export const ZERO_PUISSANCE = 0.2;
export interface OptionsHabitacle { places: number; sport: boolean; ancien: boolean; electrique: boolean; ecossais: boolean; meplat: boolean; fin: number; /** Début de la zone rouge (tr/min), 6 500 à défaut. */ rouge?: number }

export function habitacle(ca: Caisse, o: OptionsHabitacle): Habitacle {
  if (ca.secours) return posteSecours(ca, geometries);
  const { t, c, m, carene } = ca, so = new Soupe(), lum = new Soupe(), it = interieurDe(m, o, ca.couleur), seg = o.fin >= 1 ? 2 : 1;
  const decouvert = t.corps === "cabriolet" || t.corps === "barquette";
  const barquette = t.corps === "barquette";
  const tmpV = new THREE.Vector3();
  const zCl = (z: number) => Math.max(c.zAv + 0.06, Math.min(c.zAr - 0.06, z));
  /** Demi-largeur intérieure sûre à la cote z et à la hauteur y (en deçà de la coque et du vitrage). */
  const demiInt = (z: number, y: number, marge = 0.09): number => {
    const zc = zCl(z);
    const f = carene.flanc(zc, Math.min(y, carene.haut(zc)));
    const vt = carene.vitre(zc, y);
    return Math.max(0.14, Math.min(f, vt) - marge);
  };
  /** Hauteur minimale du dessus de la coque sur la largeur |x|.. et à la cote z. */
  const plafond = (z: number, xAbs: number): number => {
    const zc = zCl(z), d = Math.max(0.02, carene.demi(zc) - 0.02);
    return carene.surDessus(zc, Math.min(Math.abs(xAbs), d), tmpV).y;
  };
  /** Minimum du demi-intérieur sur une plage [z0, z1] à une hauteur y. */
  const demiIntPlage = (z0: number, z1: number, y: number, marge = 0.09): number => {
    let min = Infinity;
    for (let i = 0; i <= 4; i++) min = Math.min(min, demiInt(z0 + ((z1 - z0) * i) / 4, y, marge));
    return min;
  };
  /** Minimum du plafond sur un rectangle [xAbsMin..xAbsMax] × [z0..z1]. */
  const plafondBoite = (z0: number, z1: number, xAbs: number): number => {
    let min = Infinity;
    for (let i = 0; i <= 4; i++) {
      const z = z0 + ((z1 - z0) * i) / 4;
      min = Math.min(min, plafond(z, xAbs), plafond(z, xAbs * 0.5), plafond(z, 0));
    }
    return min;
  };

  const yPl = t.garde + 0.07;
  // Les yeux sont 23 cm sous le toit (crâne, garniture et garde), et jamais perchés à plus de 36 cm au-dessus de la ceinture de caisse.
  const yOeil = Math.min(m.h - (barquette ? 0.14 : decouvert ? 0.17 : 0.23), carene.haut(c.zHaut) + 0.36), 
    // Pare-brise presque droit (4×4, fourgons) : on recule le siège, sinon le volant finit à une main des yeux.
    zOeil = Math.max(c.zHaut + 0.3, Math.min(c.zHaut + 0.62, c.zBaie + (barquette ? 0.1 : 0.26) + 0.56));
  const NOIR = 0x121316, GARNI = it.portes, TAPIS = it.tapis, CUIR = it.sellerie, ALU = 0xb9bdc4;
  const feutre = it.combine === "feutre", couture = it.facade === "couture";
  const regimeRouge = o.rouge ?? 6500;
  const echelles = it.combine === "arc" ? { tours: 9000, vitesse: 280 } : feutre ? { tours: 10000, vitesse: 360 } : it.poste === "piste" ? { tours: 10000, vitesse: 320 } : it.poste === "isar" ? { tours: 9000, vitesse: 300 } : couture ? { tours: 10000, vitesse: 300 } : it.facade === "s16" ? { tours: regimeRouge < 5200 ? 6000 : 8000, vitesse: 240 } : it.facade === "g7" ? { tours: regimeRouge < 5200 ? 6000 : 8000, vitesse: 280 } : { tours: 0, vitesse: 320 };
  let suralim: THREE.Vector3 | null = null;
  const matDecor = it.decor === "alu" ? M.ALU : M.LAQUE;

  // Planche de bord et casquette bornées derrière la baie pour ne jamais traverser le pare-brise des nez courts.
  // Le pare-brise droit d'une barquette laisse avancer la planche, sinon volant et cadrans seraient sous le nez du pilote.
  const recul = barquette ? 0.1 : 0.26, zB = Math.max(c.zBaie + recul, zOeil - 0.62);
  const zCad = Math.max(c.zBaie + recul - 0.02, zB - 0.035);
  // Yeux haut perchés près de la planche (franchisseurs) : elle monte un peu, sinon les cadrans sortent par le bas de l'image.
  const yTablette = carene.haut(c.zBaie + 0.2) + 0.02;
  const yB0 = Math.min(yOeil - 0.22, Math.max(yTablette, Math.min(yTablette + 0.09, yOeil - (zOeil - zCad) * 0.5 - 0.055)));
  const zAv = Math.min(zB - 0.14, c.zBaie + 0.05);
  const zAr = o.places <= 2 || decouvert ? Math.min(zOeil + 0.55, c.zFin + 0.04) : Math.min(c.zPied - 0.08, zOeil + 1.42);
  const zm = (zAv + zAr) / 2;

  // Largeur utile au niveau des sièges, de la planche et du plancher.
  const zSiege = decouvert ? Math.min(zOeil + 0.04, c.zFin - 0.44) : zOeil + 0.05;
  const demiSiege = demiIntPlage(zSiege - 0.2, zSiege + 0.28, yPl + 0.35, 0.095);
  const demiPlanche = demiIntPlage(zAv, zB + 0.06, Math.max(yPl + 0.2, yB0 - 0.08), 0.1);
  const largSiege = barquette ? Math.min(0.38, Math.max(0.28, demiSiege - 0.08)) : Math.min(0.5, Math.max(0.34, demiSiege - 0.14));
  const xC = -Math.min(0.4, m.l * 0.205, Math.max(0.16, Math.min(demiSiege, demiPlanche) - largSiege * 0.5 - 0.04));
  const yCadMax = Math.min(decouvert ? yOeil - 0.18 : 99, plafondBoite(zCad - 0.04, zCad + 0.04, Math.abs(xC) + (barquette ? 0.1 : 0.16)) - (barquette ? 0.055 : 0.105));
  /** Demi-largeur du combiné, bornée par le flanc. */
  const dw = Math.min({ deux: 0.165, tunnels: 0.165, bloc: 0.18, trois: 0.185, cinq: 0.212, dalle: 0.165, central: 0.085, bandeau: 0, feutre: 0.175, ecran: 0, arc: 0.165 }[it.combine], demiInt(zCad, yB0, 0.1) - Math.abs(xC) - 0.03);
  const yCad = Math.max(yPl + 0.28, Math.min(yB0 + 0.055, yCadMax));
  const yB = Math.min(yB0, yCad - 0.058) - it.abaisse;
  const li = Math.min(m.l - 0.22, demiIntPlage(zAv + 0.08, zAr - 0.08, yPl + 0.06, 0.06) * 2);

  // Plancher, tablier, tunnel (largeurs bornées à chaque zone).
  const wPlancher = Math.max(0.3, Math.min(li, demiIntPlage(zAv, zAr, yPl + 0.04, 0.05) * 2));
  so.geo(new THREE.BoxGeometry(wPlancher, 0.04, Math.max(0.2, zAr - zAv)), M.TISSU, TAPIS, place(0, yPl, zm));
  const wTablier = Math.max(0.3, Math.min(wPlancher, demiIntPlage(zAv, zAv + 0.28, yPl + 0.42, 0.09) * 2));
  const hTablier = Math.max(0.2, Math.min(0.46, plafond(zAv + 0.12, wTablier * 0.5) - yPl - 0.08));
  so.geo(new THREE.BoxGeometry(wTablier, hTablier, 0.04), M.TISSU, TAPIS, place(0, yPl + hTablier * 0.5, zAv + (barquette ? 0.02 : 0.12)));
  so.geo(galet(Math.min(0.2, wPlancher * 0.26), 0.15, Math.max(0.2, zAr - zAv - 0.35), 0.045, seg), M.PLASTIQUE, NOIR, place(0, yPl + 0.075, zm + 0.08));

  // Pied du pare-brise, juste sous la tôle.
  const zPied = zCl(c.zBaie + 0.045), demiPied = Math.max(0.02, carene.demi(zPied) - 0.02);
  const piedPareBrise = barquette ? undefined : Array.from({ length: 9 }, (_, i) => { const x = (i / 4 - 1) * Math.min(demiPied, demiPlanche - 0.03) * 0.92, v = carene.surDessus(zPied, Math.abs(x), new THREE.Vector3()); return [x, v.y, v.z]; });

  // Poste de la compacte de septième génération (habitacleTarn.ts).
  const tarn: StyleTarn | null = it.tarn ? { finition: it.tarn, double: it.levier === "selecteur", accent: it.piqure, ambiance: it.ambiance ?? it.lueur, tissu: it.sellerie, bourrelets: it.bourrelets, carreaux: it.carreaux } : null;
  /** Coupé six cylindres (habitacleIsar.ts). */
  const isar = it.poste === "isar";
  // Combiné : deux vrais cadrans portent les aiguilles (compte-tours puis vitesse), quel que soit l'habillage ; strictement sous le pare-brise.
  let numerique: PlanNumerique | null = null;
  const cadrans: THREE.Vector3[] = [], disques: Disque[] = [], clair = it.fond > 0x808080;
  /** Cadran d'aiguille : fond, cerclage, graduations. `plat` : dessiné dans un écran. */
  const cadran = (p: THREE.Vector3, r: number, tours: boolean, plat = false) => {
    if (cadrans.length < 2) cadrans.push(p);
    disques.push({ x: p.x, y: p.y, z: p.z, r: r + (plat ? 0 : 0.0038), principal: true });
    so.geo(new THREE.CircleGeometry(r, 26), M.LAQUE, plat ? 0x070a10 : it.fond, place(p.x, p.y, p.z - 0.004));
    if (plat) so.geo(new THREE.RingGeometry(r * 0.95, r, 26), M.TISSU, it.lueur, place(p.x, p.y, p.z - 0.002));
    else so.geo(new THREE.TorusGeometry(r, 0.0038, 3, tarn ? 20 : 22), feutre ? M.PLASTIQUE : o.ancien ? M.CHROME : M.ALU, feutre ? 0x1f2024 : o.ancien ? 0xdfe3e8 : ALU, place(p.x, p.y, p.z - 0.002));
    const couronne = tours && it.couronne !== null;
    if (couronne) so.geo(new THREE.RingGeometry(r * 0.7, r * 0.96, 26), M.TISSU, it.couronne!, place(p.x, p.y, p.z - 0.002));
    if (feutre || couture || isar || it.facade === "s16" || it.facade === "g7") graduer(p, r, tours);
    else for (let k = 0; k <= 8; k++) {
      const a = 3.93 - (k / 8) * 4.71, rouge = tours && k >= 7, d = r * 0.83, mat = place(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, p.z + 0.003, 0, 0, a);
      so.geo(new THREE.PlaneGeometry(r * 0.2, 0.0038), M.TISSU, rouge && !couronne ? 0xff4030 : couronne ? 0x101114 : clair ? 0x17181b : 0xe8edf4, mat);
      lum.geo(new THREE.PlaneGeometry(r * 0.2, 0.004), 0, rouge ? 0xff4a36 : 0xdfe9ff, mat.clone().setPosition(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, p.z + 0.005));
    }
    lum.geo(new THREE.RingGeometry(r * 0.965, r * 1.01, 22), 0, it.lueur, place(p.x, p.y, p.z + 0.004));
  };
  /** Nombre en segments, comme sérigraphié : `h` hauteur des chiffres. */
  const SEGMENTS = [0b1110111, 0b0010010, 0b1011101, 0b1011011, 0b0111010, 0b1101011, 0b1101111, 0b1010010, 0b1111111, 0b1111011];
  const nombre = (x: number, y: number, z: number, n: number, haut: number, teinte: number) => {
    const s = String(n), l = haut * 0.52, pas = haut * 0.78, e = haut * 0.15;
    [...s].forEach((ch, i) => {
      const cx = x + (i - (s.length - 1) / 2) * pas, m = SEGMENTS[Number(ch)];
      const trait = (dx: number, dy: number, lx: number, ly: number) => { for (const [dest, dz] of [[so, 0], [lum, 0.002]] as const) dest.geo(new THREE.PlaneGeometry(lx, ly), dest === so ? M.TISSU : 0, teinte, place(cx + dx, y + dy, z + dz)); };
      for (const [b, dy] of [[64, haut / 2], [8, 0], [1, -haut / 2]]) if (m & b) trait(0, dy, l + e, e);
      // Montants : d'un seul trait quand les deux moitiés sont allumées.
      for (const [h, b, dx] of [[32, 4, -l / 2], [16, 2, l / 2]]) if (m & h && m & b) trait(dx, 0, e, haut); else if (m & (h | b)) trait(dx, m & h ? haut / 4 : -haut / 4, e, haut / 2);
    });
  };
  /** Cadran de course : graduations fines et chiffrées, zone rouge à sa vraie place. */
  /** Électrique : la récupération en vert sous le zéro, la puissance au-dessus, en dixièmes. */
  const graduerPuissance = (p: THREE.Vector3, r: number) => {
    for (let k = -2; k <= 10; k++) {
      const f = ZERO_PUISSANCE + (k / 10) * (1 - ZERO_PUISSANCE), a = 3.93 - f * 4.71, grand = k % 2 === 0, l = r * (grand ? 0.15 : 0.09), d = r * 0.93 - l / 2, teinte = k < 0 ? 0x3fd07a : 0xe8edf4;
      for (const [dest, dz] of [[so, 0.003], [lum, 0.005]] as const) dest.geo(new THREE.PlaneGeometry(l, grand ? 0.0022 : 0.0014), dest === so ? M.TISSU : 0, teinte, place(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, p.z + dz, 0, 0, a));
      if (grand && k >= 0) nombre(p.x + Math.cos(a) * r * 0.63, p.y + Math.sin(a) * r * 0.63, p.z + 0.003, k, 0.0085, teinte);
    }
    for (const [dest, dz] of [[so, 0.002], [lum, 0.004]] as const) dest.geo(new THREE.RingGeometry(r * 0.94, r * 0.975, 8, 1, 3.93 - 4.71 * ZERO_PUISSANCE, 4.71 * ZERO_PUISSANCE), dest === so ? M.TISSU : 0, 0x2fae62, place(p.x, p.y, p.z + dz));
  };
  const graduer = (p: THREE.Vector3, r: number, tours: boolean) => {
    if (tours && o.electrique) { graduerPuissance(p, r); return; }
    const n = Math.round(tours ? echelles.tours / 500 : echelles.vitesse / 20), rouge = Math.round(regimeRouge / 250) * 250 / echelles.tours, blanc = clair ? 0x17181b : 0xe8edf4;
    for (let k = 0; k <= n; k++) {
      const f = k / n, a = 3.93 - f * 4.71, grand = k % 2 === 0, l = r * (grand ? 0.15 : 0.09), d = r * 0.93 - l / 2, teinte = tours && f >= rouge - 1e-6 ? 0xff4030 : blanc;
      for (const [dest, dz] of [[so, 0.003], [lum, 0.005]] as const) dest.geo(new THREE.PlaneGeometry(l, grand ? 0.0022 : 0.0014), dest === so ? M.TISSU : 0, teinte, place(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, p.z + dz, 0, 0, a));
      if (tours ? grand : k % 3 === 0) nombre(p.x + Math.cos(a) * r * 0.63, p.y + Math.sin(a) * r * 0.63, p.z + 0.003, tours ? k / 2 : k * 20, tours ? 0.0085 : 0.0068, teinte);
    }
    if (tours) for (const [dest, dz] of [[so, 0.002], [lum, 0.004]] as const) dest.geo(new THREE.RingGeometry(r * 0.94, r * 0.975, 10, 1, 3.93 - 4.71, 4.71 * (1 - rouge)), dest === so ? M.TISSU : 0, 0xd8261c, place(p.x, p.y, p.z + dz));
  };
  /** Petit cadran secondaire (température, pression, montre), aiguille fixe. */
  const petit = (x: number, y: number, z: number, r: number, angle: number | null) => {
    disques.push({ x, y, z, r: r * 1.06, principal: false });
    so.geo(new THREE.CircleGeometry(r, 16), M.LAQUE, it.fond, place(x, y, z));
    so.geo(new THREE.RingGeometry(r * 0.92, r * 1.06, 14), o.ancien ? M.CHROME : M.ALU, ALU, place(x, y, z + 0.002));
    lum.geo(new THREE.RingGeometry(r * 0.94, r * 1.02, 14), 0, it.lueur, place(x, y, z + 0.005));
    for (const a of [-0.5, 0.65, Math.PI / 2, 2.5, 3.64]) for (const [dest, dz] of [[so, 0.002], [lum, 0.005]] as const) dest.geo(new THREE.PlaneGeometry(r * 0.24, r * 0.08), dest === so ? M.TISSU : 0, clair ? 0x17181b : 0xdfe9ff, place(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, z + dz, 0, 0, a));
    if (angle !== null) for (const [dest, dz] of [[so, 0.003], [lum, 0.006]] as const) dest.geo(new THREE.PlaneGeometry(r * 0.8, r * 0.09), dest === so ? M.TISSU : 0, 0xff5a2c, place(x + Math.cos(angle) * r * 0.3, y + Math.sin(angle) * r * 0.3, z + dz, 0, 0, angle));
  };
  /** Bande tendue du bord avant de la planche (`av`, d'une porte à l'autre) au pied du pare-brise. */
  const auvent = (av: number[][], mat: number, teinte: number) => {
    const n = av.length - 1, large = av[n][0] + 0.05, v = new THREE.Vector3(), p: number[] = [];
    const pied = av.map((a, i) => { const x = ((i / n) * 2 - 1) * Math.min(demiPied, large); carene.surDessus(zPied, Math.abs(x), v); return [x, Math.max(v.y - 0.014, a[1]), v.z]; });
    for (let i = 0; i < n; i++) p.push(...pied[i], ...av[i], ...av[i + 1], ...pied[i], ...av[i + 1], ...pied[i + 1]);
    const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); so.geo(b, mat, teinte);
  };
  // Poste de piste : planche, combiné, console, volant, baquets et arceau ont leur propre dessin.
  const piste = it.poste === "piste" && !barquette, dedie = piste || isar || tarn !== null, outils: Outils = { so, lum, place, galet, nombre, demiInt, plafond, plafondBoite };
  if (piste) { planchePiste(outils, { zAv, zB, yB, yPl, zOeil, demiPlanche, xC, nx: o.fin >= 1 ? 14 : 8 }); combinePiste(outils, cadrans, xC, yCad, zCad); cadrans.forEach((p, i) => disques.push({ x: p.x, y: p.y, z: p.z, r: i ? 0.0462 : 0.0675, principal: true })); disques.push({ ...disques[1], x: 2 * xC - disques[1].x, principal: false }); }
  // Planche de bord : volume galbé tendu d'une porte à l'autre, chaque sommet borné sous le pare-brise et dans les flancs.
  else if (!tarn && !isar) {
    const liDash = Math.max(0.36, demiPlanche * 2 - 0.04);
    const profil: [number, number][] = [[zAv, yB + 0.02], [(zAv + zB) / 2, yB + 0.042], [zB - 0.06, yB + 0.028], [zB, yB - 0.02], [zB - 0.01, yB - 0.11], [zB - 0.07, yB - 0.2], [zB - 0.16, yB - 0.34]];
    const nx = o.fin >= 1 && !couture ? 14 : 8, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1, x0 = u * liDash * 0.5, creux = 0.07 * u * u + (u > 0.15 ? 0.03 * Math.min(1, (u - 0.15) / 0.3) : 0);
      for (const [z0, y0] of profil) {
        const z = z0 - creux * Math.min(1, Math.max(0, (z0 - zAv) / 0.2));
        const maxY = decouvert && z > c.zHaut ? y0 : plafond(z, Math.abs(x0)) - 0.05;
        const y = Math.max(yPl + 0.1, Math.min(y0 - 0.012 * u * u, maxY));
        const limX = Math.max(0.1, demiInt(z, y, 0.095) - 0.02);
        const x = Math.sign(x0) * Math.min(Math.abs(x0), limX);
        pos.push(x, y, z);
      }
    }
    const np = profil.length;
    for (let i = 0; i < nx; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // Dessus sombre (sans reflet dans le pare-brise), bas de planche à la teinte de la garniture.
    for (const haut of [true, false]) { const part = g.clone(); part.setIndex(idx.filter((_, k) => (Math.floor(k / 6) % (np - 1) < 3) === haut)); so.geo(part, feutre ? M.TISSU : M.PLASTIQUE, haut ? it.planche : it.bas); }
    // Auvent : le dessus de planche monte jusqu'au pied du pare-brise. Sans lui, on voit l'envers du capot et la route par le jour entre les deux.
    if (!barquette) auvent(Array.from({ length: nx + 1 }, (_, i) => pos.slice(i * np * 3, i * np * 3 + 3)), feutre ? M.TISSU : M.PLASTIQUE, it.planche);
    // Bandeau décoratif et aérateurs bornés à la largeur réelle de la planche.
    const wBand = Math.max(0.3, Math.min(liDash * 0.92, demiInt(zB + 0.01, yB - 0.065, 0.1) * 2 - 0.04)), hBand = it.hautDecor;
    const yBand = Math.min(yB - 0.056 - hBand / 2, plafond(zB, wBand * 0.5) - 0.05 - hBand / 2);
    /** Recul de la façade de la planche à l'abscisse x (elle est creusée vers les portes). */
    const creuxDe = (x: number) => { const u = x / (liDash * 0.5); return 0.07 * u * u + (u > 0.15 ? 0.03 * Math.min(1, (u - 0.15) / 0.3) : 0); };
    /** Bandeau tendu sur la façade, qui en suit le creux. */
    const ruban = (y0: number, y1: number, saillie: number, mat: number, teinte: number, dest = so) => {
      const p: number[] = [], pt = (i: number, k: number) => { const x = (i / nx - 0.5) * wBand; p.push(x, k < 2 ? y1 : y0, zB - creuxDe(x) + (k === 1 || k === 2 ? saillie : -0.012)); };
      for (let i = 0; i < nx; i++) for (let k = 0; k < 3; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) pt(i + a, k + b);
      const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); dest.geo(b, mat, teinte);
    };
    if (feutre) {
      // Façade nue tendue de feutre : trois cadrans encastrés, deux boutons rotatifs, trois aérateurs suspendus, trappe vissée, rangée d'interrupteurs.
      const zF = (x: number, dy: number) => zB - creuxDe(x) - Math.max(0, -dy - 0.02) * 0.11 + 0.004, yF = yB - 0.062;
      [[-0.055, 2.3], [0.012, 1.2], [0.079, 2.0]].forEach(([x, a]) => {
        const z = zF(x, -0.062);
        so.geo(new THREE.TorusGeometry(0.029, 0.005, 6, 22), M.TISSU, 0x34353c, place(x, yF, z)); so.geo(new THREE.CircleGeometry(0.028, 22), M.PLASTIQUE, 0x050506, place(x, yF, z + 0.0005)); petit(x, yF, z + 0.002, 0.0235, a);
      });
      const xCle = xC + dw + 0.035; so.geo(new THREE.CylinderGeometry(0.017, 0.019, 0.014, 16).rotateX(Math.PI / 2), M.PLASTIQUE, 0x0c0d0f, place(xCle, yF - 0.03, zF(xCle, -0.09) + 0.004)); so.geo(new THREE.CircleGeometry(0.01, 14), M.ALU, ALU, place(xCle, yF - 0.03, zF(xCle, -0.09) + 0.0115));
      [[-0.02, 0xd9a520], [0.026, 0x2f7fd8]].forEach(([x, teinte]) => {
        const y = yB - 0.118, z = zB - creuxDe(x) - 0.012;
        so.geo(new THREE.BoxGeometry(0.038, 0.034, 0.012), M.PLASTIQUE, 0x0c0d0f, place(x, y, z)); so.geo(new THREE.RingGeometry(0.0115, 0.0145, 14, 1, -0.6, 2.6), M.TISSU, teinte, place(x, y, z + 0.0065)); so.geo(new THREE.CylinderGeometry(0.0095, 0.0105, 0.016, 12).rotateX(Math.PI / 2), M.PLASTIQUE, 0x24262b, place(x, y, z + 0.013));
      });
      for (const x of [-0.07, 0.003, 0.076]) {
        const y = yB - 0.178, z = zB - 0.03;
        so.geo(new THREE.CylinderGeometry(0.034, 0.03, 0.09, 18, 1, true).rotateX(Math.PI / 2), M.PLASTIQUE, 0x101114, place(x, y, z)); so.geo(new THREE.TorusGeometry(0.0325, 0.0035, 5, 18), M.PLASTIQUE, 0x1b1c20, place(x, y, z + 0.045)); so.geo(new THREE.CircleGeometry(0.032, 18), M.PLASTIQUE, 0x050506, place(x, y, z + 0.03));
        for (const dy of [-0.014, 0, 0.014]) so.geo(new THREE.BoxGeometry(0.058 - Math.abs(dy) * 0.8, 0.003, 0.012), M.PLASTIQUE, 0x26282d, place(x, y + dy, z + 0.036, 0.35));
      }
      // Trappe nue à la place de la boîte à gants : elle épouse le creux de la planche.
      const g0 = 0.15, g1 = Math.min(liDash * 0.44, demiInt(zB, yF, 0.1) - 0.04), nG = 5;
      if (g1 - g0 > 0.12) {
        const p: number[] = [], P = (i: number, haut: boolean) => { const x = g0 + ((g1 - g0) * i) / nG; p.push(x, haut ? yB - 0.026 : yB - 0.108, zF(x, haut ? -0.026 : -0.108) + 0.006); };
        for (let i = 0; i < nG; i++) { P(i, false); P(i + 1, false); P(i + 1, true); P(i, false); P(i + 1, true); P(i, true); }
        const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); so.geo(b, M.TISSU, 0x3f4049);
        for (const x of [g0 + 0.012, g1 - 0.012]) for (const dy of [-0.036, -0.098]) so.geo(new THREE.CircleGeometry(0.0042, 8), M.ALU, 0x8d929a, place(x, yB + dy, zF(x, dy) + 0.0085));
      }
      const xI = Math.max(-demiInt(zB, yB - 0.09, 0.1) + 0.03, xC - 0.2);
      for (let i = 0; i < 4; i++) { const x = xI + i * 0.024; so.geo(new THREE.BoxGeometry(0.021, 0.036, 0.012), M.PLASTIQUE, 0x101114, place(x, yB - 0.1, zF(x, -0.1) + 0.002)); so.geo(new THREE.PlaneGeometry(0.009, 0.004), M.TISSU, 0xdfe3e8, place(x, yB - 0.092, zF(x, -0.1) + 0.0088)); }
      // Deux bouches de dégivrage en dôme sur le dessus.
      for (const x of [0.03, 0.27]) { const z = zB - 0.095 - creuxDe(x) * 0.5, y = Math.min(yB + 0.03, plafond(z, x) - 0.05); so.geo(new THREE.SphereGeometry(0.045, 14, 5, 0, Math.PI * 2, 0, 1.1).scale(1, 0.35, 0.8), M.PLASTIQUE, 0x26272c, place(x, y - 0.007, z)); }
    } else if (!couture) ruban(yBand - hBand / 2, yBand + hBand / 2, 0.006, matDecor, it.teinteDecor);
    if (it.piqure !== null && !couture) ruban(yB - 0.0155, yB - 0.0137, 0.004, M.TISSU, it.piqure);
    // Planche épurée à éclairage d'ambiance : un fil de lumière d'une portière à l'autre.
    if (it.epure && it.ambiance !== undefined) ruban(yB - 0.012, yB - 0.006, 0.009, 0, it.ambiance, lum);
    // Bandeau lumineux continu de la génération 8, et filet rouge côté passager de la génération 1 (hors bloc compteur).
    if (it.facade === "g8" && it.ambiance !== undefined) ruban(yB - 0.056, yB - 0.050, 0.007, 0, it.ambiance, lum);
    if (it.facade === "g1" && it.lisere !== undefined) {
      const x0 = xC + dw + 0.02, x1 = wBand * 0.5;
      if (x1 > x0 + 0.05) {
        const p: number[] = [], pt = (i: number, k: number) => { const x = x0 + ((x1 - x0) * i) / 6; p.push(x, k < 2 ? yB - 0.030 : yB - 0.036, zB - creuxDe(x) + (k === 1 || k === 2 ? 0.008 : -0.01)); };
        for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) pt(i + a, k + b);
        const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); so.geo(b, M.TISSU, it.lisere);
      }
    }
    // Aérateurs : jamais sous un écran encastré ou un autoradio.
    const yAer = (x: number, d: number) => Math.min(yB - 0.035, plafond(zB - 0.01, Math.abs(x) + 0.05) - 0.027 - d);
    if (feutre || couture) { /* dessinés à part */ } else if (it.aerateurs === "fente") {
      ruban(yB - 0.05, yB - 0.024, 0.004, M.PLASTIQUE, 0x08090a);
      ruban(yB - 0.039, yB - 0.036, 0.008, M.ALU, ALU);
    } else {
      const aerX = Math.min(liDash * 0.42, wBand * 0.44), rond = it.aerateurs === "ronds";
      // Au milieu : sous la dalle continue, sinon à droite de l'écran ou de l'autoradio.
      const milieu = it.centre ? [] : it.facade === "soyo" ? [xC + dw + 0.052] : it.facade === "s16" ? [] : it.ecran === "continu" ? [xC + 0.29, xC + 0.42] : it.combine === "central" || it.combine === "bandeau" ? [] : [Math.min(aerX - 0.13, 0.2)];
      // Celui du conducteur s'écarte du pied de la casquette quand la porte lui en laisse la place.
      const xG = -Math.max(aerX, Math.min(dw - xC + (rond ? 0.046 : 0.064), demiInt(zB, yB - 0.035, 0.1) - 0.066));
      for (const x of [xG, ...milieu, aerX]) {
        if (Math.abs(x) + 0.065 > demiInt(zB, yB - 0.035, 0.1)) continue;
        const z = zB - creuxDe(x), incl = Math.sign(x) * -0.2 * Math.min(1, Math.abs(x) / 0.3);
        if (rond) {
          so.geo(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 16).rotateX(Math.PI / 2), M.PLASTIQUE, 0x08090a, place(x, yAer(x, 0.036), z + 0.004, 0, incl));
          so.geo(new THREE.TorusGeometry(0.035, 0.004, 4, 16), it.decor === "alu" || o.ancien ? M.CHROME : M.ALU, ALU, place(x, yAer(x, 0.036), z + 0.02, 0, incl));
          for (const a of [0, Math.PI / 2]) so.geo(new THREE.PlaneGeometry(0.064, 0.005), M.PLASTIQUE, 0x4a4d53, place(x, yAer(x, 0.036), z + 0.021, 0, incl, a));
        } else {
          so.geo(galet(0.11, 0.046, 0.02, 0.01, 1), M.PLASTIQUE, 0x08090a, place(x, yAer(x, 0.023), z + 0.003, 0, incl));
          for (const dy of [-0.009, 0.009]) so.geo(new THREE.PlaneGeometry(0.096, 0.004), M.PLASTIQUE, 0x4a4d53, place(x, yAer(x, 0.023) + dy, z + 0.0145, 0, incl));
        }
      }
    }
    const wGant = Math.min(0.34, Math.max(0.14, demiInt(zB - 0.08, yB - 0.2, 0.1) - Math.abs(xC) * 0.5));
    // Boîte à gants : couvercle plaqué sur le bas fuyant de la planche.
    const xGant = Math.min(demiInt(zB - 0.08, yB - 0.2, 0.1) - wGant * 0.5 - 0.02, -xC);
    if (!feutre) so.geo(galet(wGant, 0.1, 0.02, 0.008, 1), M.PLASTIQUE, it.bas, place(xGant, yB - 0.158, zB - 0.042 - creuxDe(xGant), 0.58));
  }

  /** Casquette ronde de demi-largeur `d`, ouverte vers le conducteur. */
  const casquette = (x: number, d: number, tube: number, haut = 0.096) => so.geo(new THREE.TorusGeometry(d, tube, 6, 16, Math.PI).scale(1, haut / d, 1.9), M.PLASTIQUE, 0x17181b, place(x, yCad - 0.022, zCad - 0.008));
  /** Casquette galbée d'une pièce et son fond, assez hautes pour dégager les cadrans ; le fond en suit la courbe et n'en dépasse jamais. */
  const visiere = (d: number, haut = 0.092) => {
    const arc = (l: number, h: number, bas = -0.058) => Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1 - i / 14), cs = Math.cos(a); return new THREE.Vector2(Math.sign(cs) * Math.abs(cs) ** 0.6 * l, bas + (h - bas) * Math.sin(a) ** 0.6); });
    so.geo(new THREE.ExtrudeGeometry(new THREE.Shape([...arc(d + 0.01, haut), ...arc(d - 0.004, haut - 0.014).reverse()]), { depth: 0.064, bevelEnabled: false }), M.PLASTIQUE, it.planche, place(xC, yCad, zCad - 0.048));
    // Fond plein, fermé derrière : une simple face laissait voir les cadrans à travers depuis l'avant de la voiture.
    so.geo(new THREE.ExtrudeGeometry(new THREE.Shape(arc(d - 0.002, haut - 0.012)), { depth: 0.032, bevelEnabled: false }), M.PLASTIQUE, 0x0a0b0d, place(xC, yCad, zCad - 0.046));
  };
  /** Petit affichage texte : trois barrettes. */
  const lignes = (x: number, y: number, z: number, l: number, teintes: number[]) => teintes.forEach((c, i) => { for (const [dest, dz] of [[so, 0], [lum, 0.002]] as const) dest.geo(new THREE.PlaneGeometry(l * (1 - i * 0.18), 0.0045), dest === so ? M.TISSU : 0, c, place(x, y + 0.012 - i * 0.012, z + dz)); });
  const en = (dx: number, dy = 0) => new THREE.Vector3(xC + dx, yCad + dy, zCad);
  const fondCombine = (d: number, haut = 0.125) => so.geo(new THREE.BoxGeometry(d * 2, haut, 0.01), M.PLASTIQUE, 0x050506, place(xC, yCad, zCad - 0.02, -0.12));
  const deuxCadrans = (r: number, e: number, plat = false) => { cadran(en(-e), r, true, plat); cadran(en(e), r, false, plat); };
  if (isar) auvent(plancheIsar(outils, { zAv, zB, yB, yPl, zOeil, demiPlanche, xC, yCad, zCad, nx: o.fin >= 1 ? 12 : 8 }, (dx, r, tours) => cadran(en(dx), r, tours), (dx, dy, r, a) => petit(xC + dx, yCad + dy, zCad - 0.003, r, a), it.decor === "noir"), M.PLASTIQUE, 0x16171a);
  if (tarn) auvent(plancheTarn(outils, { zAv, zB, yB, yPl, zOeil, demiPlanche, xC, yCad, zCad, nx: o.fin >= 1 ? 12 : 8 }, tarn, (dx, r, tours) => cadran(en(dx), r, tours)), M.PLASTIQUE, 0x15161a);
  if (!dedie) switch (it.combine) {
    case "deux":
      if (barquette) {
        // Deux petits compteurs vissés dans la planche nue, au ras du pare-brise.
        so.geo(new THREE.BoxGeometry(0.2, 0.096, 0.01), M.LAQUE, it.teinteDecor, place(xC, yCad, zCad - 0.012));
        deuxCadrans(0.042, 0.048);
        break;
      }
      visiere(dw);
      deuxCadrans(0.058, 0.072);
      if (it.facade === "g7") {
        // Grand afficheur couleur entre les deux compteurs ronds cerclés de chrome.
        so.geo(new THREE.PlaneGeometry(0.034, 0.062), M.LAQUE, 0x101924, place(xC, yCad, zCad - 0.003));
        lum.geo(new THREE.PlaneGeometry(0.031, 0.058), 0, 0x204e7a, place(xC, yCad, zCad));
        lignes(xC, yCad + 0.006, zCad + 0.001, 0.022, [0xdfe9ff, 0x6fd3ff, 0xdfe9ff]);
        for (const s of [-1, 1]) so.geo(new THREE.TorusGeometry(0.0595, 0.003, 5, 22), M.CHROME, 0xd8dce2, place(xC + s * 0.072, yCad, zCad + 0.001));
      } else {
        so.geo(new THREE.PlaneGeometry(0.02, 0.04), M.PLASTIQUE, o.ancien || it.ecran === "aucun" ? 0x101114 : 0x2f5a78, place(xC, yCad, zCad - 0.004));
        if (!o.ancien && it.ecran !== "aucun") lum.geo(new THREE.PlaneGeometry(0.019, 0.038), 0, 0x2b7fae, place(xC, yCad, zCad));
      }
      break;
    case "tunnels":
      for (const s of [-1, 1]) {
        so.geo(new THREE.TorusGeometry(0.0745, 0.009, 5, 18, Math.PI * 1.1).scale(1, 1, 3).rotateZ(-Math.PI * 0.05), M.PLASTIQUE, 0x17181b, place(xC + s * 0.084, yCad + 0.004, zCad));
        so.geo(new THREE.CylinderGeometry(0.0745, 0.0745, 0.03, 22).rotateX(Math.PI / 2), M.PLASTIQUE, 0x101114, place(xC + s * 0.084, yCad, zCad - 0.022));
        if (it.facade === "g4") so.geo(new THREE.TorusGeometry(0.0535, 0.0038, 5, 22), M.CHROME, 0xd8dce2, place(xC + s * 0.084, yCad, zCad + 0.004));
      }
      deuxCadrans(0.052, 0.084);
      if (it.facade === "g4") {
        // Écran central rouge FIS entre les deux tunnels chromés (génération 4).
        so.geo(new THREE.PlaneGeometry(0.026, 0.054), M.LAQUE, 0x1b0b0d, place(xC, yCad, zCad + 0.003));
        lum.geo(new THREE.PlaneGeometry(0.023, 0.048), 0, 0x6a1418, place(xC, yCad, zCad + 0.005));
        lignes(xC, yCad + 0.006, zCad + 0.006, 0.017, [0xff3a30, 0xff5a4a, 0xff3a30]);
      }
      break;
    case "bloc":
      so.geo(galet(dw * 2, 0.02, 0.08, 0.008, 1), M.PLASTIQUE, it.planche, place(xC, yCad + 0.077, zCad - 0.004));
      for (const s of [-1, 1]) so.geo(galet(0.022, 0.15, 0.09, 0.008, 1), M.PLASTIQUE, it.planche, place(xC + s * (dw - 0.011), yCad + 0.004, zCad + 0.004));
      fondCombine(dw - 0.012, 0.14);
      deuxCadrans(0.053, 0.066);
      for (const s of [-1, 1]) lignes(xC + s * (dw - 0.042), yCad, zCad, 0.022, s < 0 ? [0x4fd08a, 0xffb347] : [0xdfe9ff, 0xff4a36]);
      if (it.facade === "g1" && it.lisere !== undefined) {
        // Liseré rouge autour du bloc carré et interrupteurs rectangulaires sur les flancs.
        const lx = dw - 0.014, ly = 0.067;
        for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(lx * 2, 0.004, 0.004), M.TISSU, it.lisere, place(xC, yCad + s * ly, zCad + 0.006));
        for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.004, ly * 2, 0.004), M.TISSU, it.lisere, place(xC + s * lx, yCad, zCad + 0.006));
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) so.geo(new THREE.BoxGeometry(0.014, 0.018, 0.01), M.PLASTIQUE, i === 0 ? 0x2c2f36 : 0x7d1c22, place(xC + s * (dw - 0.008), yCad + 0.02 - i * 0.032, zCad + 0.048));
      } else if (it.facade === "g2") {
        // Afficheur vert numérique entre le bas des deux cadrans et interrupteurs latéraux carrés.
        so.geo(new THREE.PlaneGeometry(0.048, 0.014), M.LAQUE, 0x0c1912, place(xC, yCad - 0.056, zCad - 0.003));
        lum.geo(new THREE.PlaneGeometry(0.044, 0.011), 0, it.lueur, place(xC, yCad - 0.056, zCad));
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) so.geo(new THREE.BoxGeometry(0.016, 0.020, 0.01), M.PLASTIQUE, 0x282b31, place(xC + s * (dw - 0.006), yCad + 0.024 - i * 0.034, zCad + 0.046));
      }
      break;
    case "trois": case "cinq": {
      if (it.facade === "soyo") {
        // Trois puits séparés, cerclés de métal : informations, grand compte-tours, tachymètre. Les cercles ne se touchent pas.
        casquette(xC, dw, 0.016, 0.098); fondCombine(dw - 0.02);
        for (const [dx, dy, r] of [[-0.110, -0.012, 0.046], [0, 0.004, 0.060], [0.110, -0.012, 0.046]]) so.geo(new THREE.CylinderGeometry(r, r + 0.002, 0.020, 26, 1, true).rotateX(Math.PI / 2), M.ALU, 0x9aa0a8, place(xC + dx, yCad + dy, zCad - 0.004));
        cadran(en(0, 0.004), 0.055, true); cadran(en(0.110, -0.012), 0.041, false); petit(xC - 0.110, yCad - 0.012, zCad - 0.003, 0.040, 0.9);
        break;
      }
      visiere(dw);
      const cinq = it.combine === "cinq";
      // Le compte-tours au milieu domine, chaque cadran garde son propre cercle.
      cadran(en(0, 0.002), cinq ? 0.055 : 0.057, true); cadran(en(cinq ? 0.104 : 0.111, -0.004), cinq ? 0.04 : 0.044, false);
      petit(xC - (cinq ? 0.104 : 0.111), yCad - 0.004, zCad - 0.003, cinq ? 0.04 : 0.044, 0.9);
      if (cinq) for (const s of [-1, 1]) petit(xC + s * 0.176, yCad - 0.014, zCad - 0.003, 0.026, s < 0 ? 2.2 : 1.2);
      break;
    }
    case "dalle": {
      // Dalle mince posée sur la planche ; « continu » la prolonge jusqu'au milieu de la voiture.
      const g0 = xC - dw + 0.01, d0 = it.ecran === "continu" ? 0.2 : xC + dw - 0.01, hD = 0.122;
      so.geo(galet(d0 - g0, hD, 0.014, 0.006, 1), M.LAQUE, 0x050608, place((g0 + d0) / 2, yCad, zCad - 0.014));
      deuxCadrans(0.05, 0.088, true);
      lignes(xC, yCad + 0.01, zCad - 0.004, 0.05, [0xdfe9ff, it.lueur, 0x6fd3ff]);
      if (it.ecran === "continu") {
        const x0 = xC + dw + 0.005, l = d0 - 0.012 - x0, cx = x0 + l / 2;
        const baseE = it.facade === "g8" ? place(cx, yCad, zCad + 0.004, 0, -0.11) : place(cx, yCad, zCad);
        const pe = (px: number, py: number, pz: number) => baseE.clone().multiply(place(px, py, pz));
        if (it.facade === "g8") {
          // Écran central incliné vers le conducteur (génération 8).
          so.geo(galet(l + 0.018, hD + 0.008, 0.016, 0.006, 1), M.LAQUE, 0x050608, pe(0, 0, -0.010));
        }
        for (const [dest, dz] of [[so, it.facade === "g8" ? -0.001 : -0.005], [lum, it.facade === "g8" ? 0.0015 : -0.002]] as const) {
          dest.geo(new THREE.PlaneGeometry(l, hD - 0.022), dest === so ? M.TISSU : 0, dest === so ? 0x142231 : 0x16345f, pe(0, 0, dz));
          for (let i = 0; i < 3; i++) dest.geo(new THREE.PlaneGeometry(l * 0.26, 0.026), dest === so ? M.TISSU : 0, [0x6fd3ff, 0xdfe9ff, 0xffb347][i], pe((i - 1) * l * 0.3, -0.026, dz + 0.001));
          dest.geo(new THREE.PlaneGeometry(l * 0.5, 0.036), dest === so ? M.TISSU : 0, dest === so ? 0x2c4438 : 0x1f4a44, pe(-l * 0.19, 0.022, dz + 0.001));
          dest.geo(new THREE.PlaneGeometry(l * 0.24, 0.005), dest === so ? M.TISSU : 0, 0xdfe9ff, pe(l * 0.3, 0.024, dz + 0.001));
        }
        if (it.facade === "g8") {
          // Barre tactile sous l'écran central : volume et climatisation effleurés.
          so.geo(new THREE.BoxGeometry(l + 0.016, 0.016, 0.012), M.LAQUE, 0x090a0e, pe(0, -hD / 2 - 0.011, -0.004));
          for (const [dx, col] of [[-0.06, 0x3a8bff], [0, 0xdfe9ff], [0.06, 0xff4838]] as const) lum.geo(new THREE.PlaneGeometry(0.026, 0.004), 0, col, pe(dx, -hD / 2 - 0.011, 0.003));
        }
      }
      break;
    }
    case "central": {
      // Compte-tours seul sur la colonne ; grand tachymètre et deux petits cadrans sur une platine au milieu de la planche.
      casquette(xC, 0.075, 0.014, 0.092);
      so.geo(new THREE.CylinderGeometry(0.066, 0.066, 0.03, 20).rotateX(Math.PI / 2), M.PLASTIQUE, 0x101114, place(xC, yCad, zCad - 0.022));
      cadran(en(0), 0.058, true);
      const xS = xC + 0.34, y = yCad - 0.012, z = Math.max(zCad, zB + 0.012);
      so.geo(new THREE.CylinderGeometry(0.082, 0.09, 0.05, 24).rotateX(Math.PI / 2).scale(1.75, 1, 1), M.PLASTIQUE, 0x101114, place(xS, y, z - 0.032));
      cadran(new THREE.Vector3(xS, y, z), 0.064, false);
      for (const s of [-1, 1]) petit(xS + s * 0.1, y - 0.008, z - 0.003, 0.028, s < 0 ? 2.2 : 1);
      break;
    }
    case "feutre": {
      // Grande casquette galbée d'une pièce avec la planche, plus haute que large, qui retombe en pente douce.
      const rouge = o.rouge ?? 7500, L = dw + 0.012, H = 0.088, arc = (l: number, h0: number, bas: number, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n), cs = Math.cos(a), sn = Math.sin(a); return new THREE.Vector2(Math.sign(cs) * Math.abs(cs) ** 0.62 * l, bas + (h0 - bas) * sn ** 0.62); });
      const forme = new THREE.Shape([...arc(L + 0.012, H, -0.075), ...arc(L - 0.008, H - 0.014, -0.075).reverse()]);
      so.geo(new THREE.ExtrudeGeometry(forme, { depth: 0.1, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 1 }), M.TISSU, it.planche, place(xC, yCad, zCad - 0.052));
      so.geo(new THREE.ShapeGeometry(new THREE.Shape(arc(L - 0.004, H - 0.01, -0.075))), M.PLASTIQUE, 0x0b0c0e, place(xC, yCad, zCad - 0.016));
      if (it.afficheur) {
        // Afficheur de course : réglette de régime de 0 à 10 000 tr/min en haut, vitesse dans la fenêtre de gauche, essence dans celle de droite.
        const wP = L * 1.72, l = wP * 0.76, yR = yCad + 0.016, yF = yCad - 0.035, n = 40, ETEINT = 0x20241c, VERT = 0xb9e05a, regime: Segment[] = [], carburant: Segment[] = [];
        so.geo(new THREE.BoxGeometry(wP, 0.118, 0.008), M.PLASTIQUE, 0x15161a, place(xC, yCad - 0.006, zCad - 0.011));
        for (let k = 0; k < n; k++) regime.push({ x: xC + ((k + 0.5) / n - 0.5) * l, y: yR, l: (l / n) * 0.7, h: 0.015, a: 0, c: (k + 1) * (10000 / n) > rouge ? 0xff3a24 : VERT });
        for (let d = 0; d <= 10; d++) nombre(xC + (d / 10 - 0.5) * l * 0.985, yR - 0.016, zCad - 0.003, d, 0.0078, d * 1000 > rouge ? 0xff3a24 : 0xe4e7ea);
        for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(wP * 0.38, 0.036, 0.004), M.LAQUE, 0x0a0d09, place(xC + s * wP * 0.2, yF, zCad - 0.007));
        const chiffres = [-1, 0, 1].map((k) => septBarres(xC - wP * 0.2 + k * 0.021, yF, 0.025, VERT));
        for (let i = 0; i < 10; i++) carburant.push({ x: xC + wP * 0.2 + (i - 4.5) * wP * 0.034, y: yF, l: wP * 0.023, h: 0.018, a: 0, c: i < 2 ? 0xff8a2c : VERT });
        for (const q of [...regime, ...carburant]) so.geo(new THREE.PlaneGeometry(q.l, q.h), M.TISSU, ETEINT, place(q.x, q.y, zCad - 0.003));
        numerique = { z: zCad + 0.0005, tours: 10000, regime, chiffres, carburant };
        cadrans.push(new THREE.Vector3(xC - 0.05, yCad, zCad), new THREE.Vector3(xC + 0.05, yCad, zCad));
        break;
      }
      const e = 0.057; cadran(en(e, 0.008), 0.053, true); cadran(en(-e, 0.008), 0.053, false);
      petit(xC - 0.133, yCad - 0.036, zCad, 0.0235, 1.7); petit(xC + 0.133, yCad - 0.036, zCad, 0.0235, null); suralim = new THREE.Vector3(xC + 0.133, yCad - 0.036, zCad + 0.003);
      // Témoins entre les deux grands cadrans.
      [0x4fd08a, 0xff4a36, 0x3a7bff].forEach((teinte, i) => { const y = yCad + [0.058, -0.034, -0.046][i]; so.geo(new THREE.CircleGeometry(0.0052, 10), M.LAQUE, new THREE.Color(teinte).multiplyScalar(0.28).getHex(), place(xC, y, zCad)); });
      break;
    }
    case "bandeau": {
      // Fente sombre tendue au milieu, au pied du pare-brise ; vitesse et puissance en jauges plates, rien derrière le volant.
      const L = 0.40, H = 0.078, z = Math.min(zB - 0.07, zCad - 0.04), x = 0.09;
      const y = Math.min(yB + 0.062, plafondBoite(z - 0.05, z + 0.01, Math.abs(x) + L / 2) - 0.05 - H / 2);
      so.geo(galet(L + 0.05, H + 0.03, 0.1, 0.016, 1), M.PLASTIQUE, it.planche, place(x, y, z - 0.062));
      so.geo(new THREE.BoxGeometry(L, H, 0.006), M.LAQUE, 0x050608, place(x, y, z - 0.010));
      cadran(new THREE.Vector3(x - 0.085, y, z), 0.033, true, true); cadran(new THREE.Vector3(x - 0.005, y, z), 0.033, false, true);
      lignes(x + 0.075, y + 0.006, z, 0.05, [0x4fd08a, it.lueur, 0xdfe9ff]); lignes(x + 0.15, y + 0.006, z, 0.05, [it.lueur, 0xffb347]);
      break;
    }
    case "arc": {
      // Combiné numérique en arc : barregraphe de régime 0-9 000 tr/min (zone rouge 8-9), vitesse numérique et jauges latérales.
      casquette(xC, dw, 0.018, 0.095); fondCombine(dw - 0.012, 0.118);
      const wP = dw * 1.84;
      so.geo(new THREE.BoxGeometry(wP, 0.104, 0.008), M.LAQUE, 0x050608, place(xC, yCad, zCad - 0.010));
      // 27 segments en arc au sommet de la dalle, zone rouge de 8 000 à 9 000 : éteints ici, allumés par `CompteurNumerique`.
      const nSeg = 27, arcL = Math.min(0.228, wP - 0.052), regime: Segment[] = [], ETEINT = 0x24140c;
      for (let k = 0; k < nSeg; k++) {
        const u = k / (nSeg - 1), uNext = (k + 0.5) / (nSeg - 1);
        regime.push({ x: xC + (u - 0.5) * arcL, y: yCad + 0.012 + 0.028 * Math.sin(u * Math.PI), l: (arcL / nSeg) * 0.72, h: 0.010 + 0.005 * (k / nSeg), a: Math.atan2(0.028 * Math.PI * Math.cos(uNext * Math.PI), arcL), c: k >= 24 ? 0xff2a1e : 0xff7820 });
      }
      // Chiffres 0 à 9 nettement dégagés sous l'arc
      for (let d = 0; d <= 9; d++) {
        const u = d / 9, px = xC + (u - 0.5) * arcL, py = yCad - 0.006 + 0.026 * Math.sin(u * Math.PI);
        nombre(px, py, zCad - 0.001, d, 0.0082, d >= 8 ? 0xff3024 : 0xffc680);
      }
      // Vitesse en trois grands chiffres sous l'arc, carburant à droite, température à gauche.
      const chiffres = [-1, 0, 1].map((k) => septBarres(xC + k * 0.0225, yCad - 0.0245, 0.0255, 0xff8a2c)), carburant: Segment[] = [];
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
        const q: Segment = { x: xC + s * (wP * 0.435), y: yCad - 0.038 + i * 0.007, l: 0.011, h: 0.004, a: 0, c: 0xff7c20 };
        if (s > 0) carburant.push(q); else for (const [dest, dz] of [[so, -0.001], [lum, 0.001]] as const) dest.geo(new THREE.PlaneGeometry(q.l, q.h), dest === so ? M.TISSU : 0, i < 3 ? q.c : ETEINT, place(q.x, q.y, zCad + dz));
      }
      for (const q of [...regime, ...carburant]) so.geo(new THREE.PlaneGeometry(q.l, q.h), M.TISSU, ETEINT, place(q.x, q.y, zCad - 0.002, 0, 0, q.a));
      numerique = { z: zCad + 0.0015, tours: 9000, regime, chiffres, carburant };
      cadrans.push(new THREE.Vector3(xC - 0.048, yCad - 0.020, zCad), new THREE.Vector3(xC + 0.060, yCad - 0.020, zCad));
      break;
    }
    case "ecran": break;
  }

  // Petits cadrans au sommet de la planche, tournés vers le conducteur.
  if (it.auxiliaires) {
    const n = it.auxiliaires, r = 0.03, x0 = n === 1 ? xC + 0.27 : 0.03, z = zB - 0.035;
    const y = Math.min(yB + 0.052, plafondBoite(z - 0.05, z + 0.01, Math.abs(x0) + (n - 1) * 0.04 + r) - 0.075);
    for (let i = 0; i < n; i++) {
      const x = x0 + (i - (n - 1) / 2) * 0.08;
      so.geo(new THREE.CylinderGeometry(r + 0.006, r + 0.004, 0.06, 16).rotateX(Math.PI / 2), M.PLASTIQUE, 0x17181b, place(x, y, z - 0.03));
      petit(x, y, z + 0.002, r, 0.7 + i * 0.7);
    }
  }

  // Écran central ou autoradio, et console.
  if (!dedie) {
    const soyo = it.facade === "soyo", x = it.ecran === "horizontal" ? 0.07 : it.ecran === "vertical" ? 0.05 : soyo ? 0.065 : 0.02, avecCadrans = it.combine === "ecran";
    const pose = { tablette: [0.23, 0.13, 0.05, 0.004, -0.16], horizontal: [0.35, 0.2, 0.015, 0.03, 0], vertical: [0.2, 0.25, -0.075, 0.03, avecCadrans ? 0 : -0.14], integre: [0.21, 0.108, -0.066, 0.012, -0.08], epure: [0.375, 0.225, 0.012, 0.035, -0.05] }[(it.epure && it.ecran === "horizontal" ? "epure" : it.ecran) as "tablette"] as number[] | undefined;
    if (pose && !barquette) {
      const [l0, hE, dy0, dz, rx] = pose, l = l0 * (it.largeEcran ?? 1), dy = it.centre === "haut" ? -0.124 : dy0, ry = it.oriente ? -0.12 : it.ecran === "integre" ? -0.1 : 0, z = zB + (it.facade === "g7" ? 0.016 : dz);
      const y = Math.min(yB + dy, yOeil - 0.2 - hE / 2, plafondBoite(z - 0.04, z + 0.02, l / 2 + x) - 0.06 - hE / 2);
      const base = place(x, y, z, rx, ry), sur = (px: number, py: number, pz: number) => base.clone().multiply(place(px, py, pz));
      so.geo(galet(l, hE, 0.018, 0.008, 1), M.LAQUE, 0x050506, base);
      const page = (px: number, py: number, lp: number, hp: number, jour: number, nuit: number, k = 0) => { so.geo(new THREE.PlaneGeometry(lp, hp), M.TISSU, jour, sur(px, py, 0.0098 + k * 0.0012)); lum.geo(new THREE.PlaneGeometry(lp, hp), 0, nuit, sur(px, py, 0.012 + k * 0.0012)); };
      const yBas = -hE / 2 + 0.024;
      if (it.epure) {
        // Carte claire et son itinéraire, volet gris de la voiture vue de dessus, barre de raccourcis.
        const haut = it.ecran === "vertical", L = l - 0.014, H = hE - 0.014, ld = L * 0.36, hb = 0.022, r = 0.036;
        page(0, 0, L, H, 0x0c0e12, 0x0e1624);
        const xm = haut ? 0 : ld / 2, ym = haut ? -H * 0.14 + hb / 2 : hb / 2, lm = haut ? L : L - ld, hm = haut ? H * 0.72 - hb : H - hb;
        page(xm, ym, lm, hm, 0xb9c2c0, 0x2c3a44, 1);
        for (const [u, v, a, b] of [[0, 0.22, 1, 0.022], [0, -0.26, 1, 0.022], [-0.24, 0, 0.02, 1], [0.27, 0, 0.02, 1]]) page(xm + u * lm, ym + v * hm, a * lm, b * hm + (b < 1 ? 0.001 : 0), 0xe6e9e8, 0x4b5a66, 2);
        page(xm - 0.24 * lm, ym - 0.02 * hm, 0.006, 0.48 * hm, 0x3a7bff, 0x4f8cff, 3); page(xm + 0.015 * lm, ym + 0.22 * hm, 0.52 * lm, 0.006, 0x3a7bff, 0x4f8cff, 3);
        if (!haut) { page(-L / 2 + ld / 2, hb / 2, ld, H - hb, avecCadrans ? 0x0a0c10 : 0xd3d6d9, avecCadrans ? 0x0b0f16 : 0x39424c, 1); if (!avecCadrans) { page(-L / 2 + ld / 2, hb / 2, 0.036, 0.082, 0xf3f4f5, 0xaeb8c4, 2); page(-L / 2 + ld / 2, hb / 2 + 0.002, 0.026, 0.040, 0x3c434c, 0x1a2028, 3); } }
        for (let i = 0; i < 6; i++) page((i - 2.5) * L * 0.12, -H / 2 + hb / 2, 0.011, 0.011, [0xdfe9ff, 0x4fd08a, 0x3a7bff, 0xffb347, 0xdfe9ff, 0xff5a4a][i], [0xdfe9ff, 0x4fd08a, 0x3a7bff, 0xffb347, 0xdfe9ff, 0xff5a4a][i], 1);
        if (avecCadrans) for (const s of [-1, 1]) cadran(new THREE.Vector3(x + (haut ? s * 0.045 : -L / 2 + ld / 2), y + (haut ? H / 2 - 0.045 : hb / 2 - s * 0.045), z + 0.019), r, s < 0, true);
      } else if (soyo) {
        // Petit écran posé, presque nu : fond noir, liste claire, ligne choisie en rouge.
        page(0, 0, l - 0.016, hE - 0.018, 0x08090c, 0x0b0d12);
        for (let i = 0; i < 4; i++) page(-l * 0.10 - i * 0.006, hE * 0.26 - i * 0.021, l * (0.52 - i * 0.05), 0.0055, i === 1 ? 0xd03028 : 0x9ba3ad, i === 1 ? 0xff4a3c : 0xc8d2de, 1);
        page(l * 0.34, hE * 0.30, l * 0.14, 0.006, 0xdfe6ee, 0xdfe9ff, 1);
      } else {
      page(0, 0, l - 0.018, hE - 0.018, 0x142231, 0x16345f);
      for (let i = 0; i < 3; i++) page((i - 1) * l * 0.27, yBas, l * 0.22, 0.014, [0x6fd3ff, 0xdfe9ff, 0xffb347][i], [0x6fd3ff, 0xffffff, 0xffb347][i], 1);
      if (avecCadrans) {
        // Les deux cadrans occupent le côté conducteur (ou le haut) de l'écran.
        const r = 0.041, cx = it.ecran === "vertical" ? 0 : -l / 2 + 0.105, cy = it.ecran === "vertical" ? hE / 2 - 0.062 : 0.026;
        for (const s of [-1, 1]) cadran(new THREE.Vector3(x + cx + s * 0.045, y + cy, z + 0.017), r, s < 0, true);
        if (it.ecran === "horizontal") { page(l * 0.27, 0.02, 0.115, 0.115, 0x2c4438, 0x1f4a44, 1); page(l * 0.27, 0.02, 0.008, 0.115, 0x8fd0ff, 0x6fd3ff, 2); }
      } else { page(-l * 0.2, 0.012, l * 0.42, hE * 0.42, 0x2c4438, 0x1f4a44, 1); page(l * 0.24, 0.012, l * 0.3, 0.006, 0xdfe9ff, 0xdfe9ff, 1); }
      }
      if (it.ecran === "horizontal") so.geo(new THREE.BoxGeometry(0.09, 0.05, 0.06), M.PLASTIQUE, NOIR, place(x, y - 0.03, z - 0.035));
    } else if (it.autoradio && !couture && it.ecran === "aucun" && !barquette && it.combine !== "central") {
      const y = yB - 0.066 - Math.max(0, it.hautDecor - 0.05);
      so.geo(galet(0.18, 0.05, 0.02, 0.005, 1), M.PLASTIQUE, 0x0c0d0f, place(0.02, y, zB + 0.004));
      so.geo(new THREE.PlaneGeometry(0.085, 0.018), M.LAQUE, 0x24372f, place(0.02, y + 0.006, zB + 0.0148)); lum.geo(new THREE.PlaneGeometry(0.085, 0.018), 0, it.lueur, place(0.02, y + 0.006, zB + 0.017));
      for (const s of [-1, 1]) so.geo(new THREE.CylinderGeometry(0.012, 0.013, 0.014, 12).rotateX(Math.PI / 2), o.ancien ? M.CHROME : M.ALU, ALU, place(0.02 + s * 0.068, y, zB + 0.02));
      if (it.facade === "g1") {
        // Console basse des anciennes : deux tirettes horizontales de chauffage et trois petits cadrans auxiliaires.
        for (const [dy, col] of [[-0.042, 0x4fd08a], [-0.062, 0xff4a36]] as const) {
          so.geo(new THREE.BoxGeometry(0.14, 0.01, 0.01), M.PLASTIQUE, 0x090a0d, place(0.02, y + dy, zB + 0.008));
          so.geo(new THREE.BoxGeometry(0.014, 0.014, 0.014), M.TISSU, col, place(0.02 + (dy > -0.05 ? -0.03 : 0.02), y + dy, zB + 0.014));
        }
        const yAux = y - 0.105, zAux = zB + 0.018;
        so.geo(galet(0.18, 0.068, 0.028, 0.008, 1), M.PLASTIQUE, 0x101115, place(0.02, yAux, zAux - 0.014));
        for (let i = -1; i <= 1; i++) petit(0.02 + i * 0.052, yAux, zAux + 0.002, 0.021, 1.0 + i * 0.65);
      } else if (it.facade === "g2") {
        // Deux aérateurs rectangulaires encastrés au-dessus de l'autoradio, trois tirettes de chauffage dessous.
        so.geo(galet(0.18, 0.044, 0.02, 0.005, 1), M.PLASTIQUE, 0x101115, place(0.02, y + 0.054, zB + 0.002));
        for (const s of [-1, 1]) {
          so.geo(new THREE.BoxGeometry(0.074, 0.030, 0.008), M.PLASTIQUE, 0x07080a, place(0.02 + s * 0.043, y + 0.054, zB + 0.010));
          for (const dy of [-0.007, 0.007]) so.geo(new THREE.PlaneGeometry(0.068, 0.003), M.PLASTIQUE, 0x45484f, place(0.02 + s * 0.043, y + 0.054 + dy, zB + 0.015));
        }
        for (const [dy, dx, col] of [[-0.042, -0.028, 0x4fd08a], [-0.060, 0.015, 0xff4a36], [-0.078, 0, 0xdfe3e8]] as const) {
          so.geo(new THREE.BoxGeometry(0.14, 0.01, 0.01), M.PLASTIQUE, 0x090a0d, place(0.02, y + dy, zB + 0.008));
          so.geo(new THREE.BoxGeometry(0.014, 0.014, 0.014), M.TISSU, col, place(0.02 + dx, y + dy, zB + 0.014));
        }
      } else if (it.facade === "g3") {
        // Génération 3 : deux aérateurs au-dessus de l'autoradio, trois boutons rotatifs de climatisation dessous.
        so.geo(galet(0.18, 0.042, 0.02, 0.006, 1), M.PLASTIQUE, 0x121318, place(0.02, y + 0.052, zB + 0.002));
        for (const s of [-1, 1]) {
          so.geo(new THREE.BoxGeometry(0.076, 0.028, 0.008), M.PLASTIQUE, 0x07080a, place(0.02 + s * 0.043, y + 0.052, zB + 0.010));
          for (const dy of [-0.007, 0.007]) so.geo(new THREE.PlaneGeometry(0.070, 0.003), M.PLASTIQUE, 0x45484f, place(0.02 + s * 0.043, y + 0.052 + dy, zB + 0.015));
        }
        for (const s of [-1, 0, 1]) {
          so.geo(new THREE.CylinderGeometry(0.016, 0.017, 0.014, 12).rotateX(Math.PI / 2), M.PLASTIQUE, 0x16181d, place(0.02 + s * 0.052, y - 0.056, zB + 0.012));
          lum.geo(new THREE.RingGeometry(0.016, 0.019, 12), 0, it.lueur, place(0.02 + s * 0.052, y - 0.056, zB + 0.010));
        }
      } else if (it.facade === "s16") {
        // Citadine sportive de 2000 : deux bouches ovales au-dessus de la radio, trois molettes à bague claire dessous, afficheur orangé en haut de planche.
        so.geo(galet(0.196, 0.19, 0.02, 0.012, 1), M.PLASTIQUE, 0x17181c, place(0.02, y - 0.004, zB - 0.002));
        for (const s of [-1, 1]) {
          so.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 20).rotateX(Math.PI / 2).scale(1.38, 0.78, 1), M.ALU, ALU, place(0.02 + s * 0.046, y + 0.056, zB + 0.012));
          so.geo(new THREE.CircleGeometry(0.0268, 20).scale(1.38, 0.78, 1), M.PLASTIQUE, 0x07080a, place(0.02 + s * 0.046, y + 0.056, zB + 0.0174));
          for (const dy of [-0.008, 0, 0.008]) so.geo(new THREE.PlaneGeometry(0.058, 0.0028), M.PLASTIQUE, 0x4a4d53, place(0.02 + s * 0.046, y + 0.056 + dy, zB + 0.0182));
        }
        for (const s of [-1, 0, 1]) {
          so.geo(new THREE.CylinderGeometry(0.0165, 0.018, 0.016, 16).rotateX(Math.PI / 2), M.PLASTIQUE, 0x202227, place(0.02 + s * 0.056, y - 0.060, zB + 0.014)); so.geo(new THREE.RingGeometry(0.0172, 0.0215, 18), M.ALU, 0xb9bdc4, place(0.02 + s * 0.056, y - 0.060, zB + 0.0085));
          so.geo(new THREE.PlaneGeometry(0.0026, 0.011), M.TISSU, 0xe8edf4, place(0.02 + s * 0.056, y - 0.055, zB + 0.0224)); lum.geo(new THREE.RingGeometry(0.0172, 0.0195, 18), 0, it.lueur, place(0.02 + s * 0.056, y - 0.060, zB + 0.0105));
        }
        // Afficheur sous sa petite visière.
        const yA = Math.min(yB + 0.05, plafond(zB - 0.05, 0.12) - 0.035), zA = zB - 0.03;
        so.geo(galet(0.17, 0.05, 0.075, 0.014, 1), M.PLASTIQUE, it.planche, place(0.02, yA, zA - 0.032)); so.geo(new THREE.PlaneGeometry(0.128, 0.026), M.LAQUE, 0x1c0f06, place(0.02, yA - 0.002, zA + 0.0062)); lum.geo(new THREE.PlaneGeometry(0.128, 0.026), 0, 0x2a1406, place(0.02, yA - 0.002, zA + 0.0072));
        nombre(-0.012, yA - 0.002, zA + 0.0082, 12, 0.013, 0xff8a2c); nombre(0.016, yA - 0.002, zA + 0.0082, 45, 0.013, 0xff8a2c); for (const dy of [-0.003, 0.003]) so.geo(new THREE.PlaneGeometry(0.0022, 0.0022), M.TISSU, 0xff8a2c, place(0.002, yA - 0.002 + dy, zA + 0.0082)); nombre(0.056, yA - 0.002, zA + 0.0082, 21, 0.009, 0xff8a2c);
      } else if (it.facade === "g4") {
        // Génération 4 : entourage alu brossé autour des aérateurs, de la radio et des 3 molettes de clim rétroéclairées bleu.
        for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.009, 0.168, 0.014), M.ALU, 0xbec3cb, place(0.02 + s * 0.098, y - 0.002, zB + 0.008));
        so.geo(galet(0.184, 0.044, 0.02, 0.006, 1), M.PLASTIQUE, 0x111217, place(0.02, y + 0.054, zB + 0.002));
        for (const s of [-1, 1]) {
          so.geo(new THREE.BoxGeometry(0.076, 0.028, 0.008), M.PLASTIQUE, 0x07080a, place(0.02 + s * 0.043, y + 0.054, zB + 0.010));
          for (const dy of [-0.007, 0.007]) so.geo(new THREE.PlaneGeometry(0.070, 0.003), M.PLASTIQUE, 0x45484f, place(0.02 + s * 0.043, y + 0.054 + dy, zB + 0.015));
        }
        for (const s of [-1, 0, 1]) {
          so.geo(new THREE.CylinderGeometry(0.017, 0.018, 0.014, 12).rotateX(Math.PI / 2), M.ALU, 0xa8aeb8, place(0.02 + s * 0.054, y - 0.056, zB + 0.013));
          lum.geo(new THREE.RingGeometry(0.017, 0.021, 12), 0, it.lueur, place(0.02 + s * 0.054, y - 0.056, zB + 0.010));
        }
      }
    }
  }
  if (!dedie && it.centre) {
    // Façade centrale : panneau laqué bordé de métal, aérateurs ou second écran, rangée de commandes.
    const x = 0.02, z = zB + (it.facade === "g7" ? 0.010 : 0.013), w = 0.25;
    const baseC = it.oriente ? place(x, yB, z, 0, -0.12) : null;
    const poserC = (px: number, py: number, pz = 0, rx = 0) => baseC ? baseC.clone().multiply(place(px - x, py, pz, rx)) : place(px, yB + py, z + pz, rx);
    const boite = (px: number, py: number, l: number, h: number, mat: number, teinte: number, dz = 0) => so.geo(new THREE.BoxGeometry(l, h, 0.008), mat, teinte, poserC(px, py, dz));
    so.geo(new THREE.BoxGeometry(w, 0.24, it.facade === "g7" ? 0.08 : 0.05), M.LAQUE, 0x0b0c0f, poserC(x, -0.136, it.facade === "g7" ? -0.04 : -0.025));
    for (const s of [-1, 1]) boite(x + s * w * 0.5, -0.136, 0.005, 0.243, M.ALU, ALU);
    if (it.centre === "ecran") {
      boite(x, -0.186, w - 0.03, 0.092, M.LAQUE, 0x050608, 0.002);
      for (const [dest, dz] of [[so, 0.0068], [lum, 0.008]] as const) for (let i = 0; i < 4; i++) dest.geo(new THREE.PlaneGeometry(0.04, 0.03), dest === so ? M.TISSU : 0, i === 0 || i === 3 ? 0x8c1a22 : 0x24303f, poserC(x + (i - 1.5) * 0.052, -0.182, dz));
    } else {
      const haut = it.centre === "haut", y = haut ? -0.043 : -0.082 - Math.max(0, it.hautDecor - 0.03), n = it.aerateurs === "ronds" ? (haut ? 2 : 4) : 2;
      for (let i = 0; i < n; i++) {
        const px = x + ((i + 0.5) / n - 0.5) * (w - 0.02), r = haut ? 0.03 : 0.025;
        if (it.aerateurs === "ronds") {
          so.geo(new THREE.CylinderGeometry(r, r, 0.012, 12).rotateX(Math.PI / 2), M.ALU, ALU, poserC(px, y, 0)); so.geo(new THREE.CircleGeometry(r * 0.84, 12), M.PLASTIQUE, 0x08090a, poserC(px, y, 0.0065));
          for (const a of [0, Math.PI / 2]) so.geo(new THREE.PlaneGeometry(r * 1.6, 0.004), M.PLASTIQUE, 0x4a4d53, poserC(px, y, 0.007).multiply(new THREE.Matrix4().makeRotationZ(a)));
        } else {
          boite(px, y, 0.108, 0.044, M.ALU, 0x8d929a); boite(px, y, 0.1, 0.037, M.PLASTIQUE, 0x08090a, 0.002);
          for (const dy of [-0.009, 0.004]) so.geo(new THREE.PlaneGeometry(0.094, 0.004), M.PLASTIQUE, 0x4a4d53, poserC(px, y + dy, 0.0065));
        }
      }
      if (it.facade === "g7") {
        // Bouton de détresse entre les aérateurs hauts, rangée de touches et trois molettes de climatisation.
        so.geo(new THREE.ConeGeometry(0.009, 0.014, 3), M.TISSU, 0xd82026, poserC(x, -0.043, 0.008));
        lum.geo(new THREE.ConeGeometry(0.007, 0.011, 3), 0, 0xff3b30, poserC(x, -0.043, 0.01));
        for (let i = 0; i < 5; i++) boite(x + (i - 2) * 0.036, -0.19, 0.024, 0.011, M.PLASTIQUE, 0x1a1c20, 0.005);
      }
      if (haut) for (const s of [-1, 0, 1]) { so.geo(new THREE.CylinderGeometry(0.018, 0.019, 0.014, 12).rotateX(Math.PI / 2), M.ALU, ALU, poserC(x + s * 0.072, -0.218, 0.006)); lum.geo(new THREE.RingGeometry(0.019, 0.022, 12), 0, it.lueur, poserC(x + s * 0.072, -0.218, 0.004)); }
      else { boite(x, y - 0.045, w - 0.03, 0.02, M.ALU, 0x9aa0a8); for (let i = 0; i < 6; i++) boite(x + (i - 2.5) * 0.034, y - 0.045, 0.028, 0.014, M.PLASTIQUE, 0x1a1c20, 0.002); lum.geo(new THREE.PlaneGeometry(0.19, 0.004), 0, it.lueur, poserC(x, y - 0.045, 0.008)); }
    }
  }
  if (!dedie) {
  so.geo(galet(Math.min(0.19, wPlancher * 0.24), 0.19, 0.32, 0.04, seg), M.PLASTIQUE, 0x1a1b1f, place(0, yPl + 0.19, zB + 0.1, -0.5));
  // Trois grosses molettes de climatisation cerclées de métal.
  if (it.facade === "soyo") for (const x of [-0.068, 0, 0.068]) {
    const y = yB - 0.150, z = zB + 0.026;
    so.geo(new THREE.CylinderGeometry(0.028, 0.029, 0.022, 20).rotateX(Math.PI / 2), M.CHROME, 0xb4bac2, place(x, y, z)); so.geo(new THREE.CylinderGeometry(0.022, 0.024, 0.030, 18).rotateX(Math.PI / 2), M.PLASTIQUE, 0x131417, place(x, y, z + 0.002));
    so.geo(new THREE.PlaneGeometry(0.0035, 0.014), M.TISSU, 0xe2e6ea, place(x, y + 0.010, z + 0.0178)); lum.geo(new THREE.RingGeometry(0.0232, 0.0252, 18), 0, it.lueur, place(x, y, z + 0.0125));
  }
  if (it.facade !== "soyo" && it.ecran !== "horizontal" && it.ecran !== "vertical" && !it.centre && !feutre && !couture && it.facade !== "g8" && it.facade !== "g4" && it.facade !== "s16") for (const x of [-0.045, 0.045]) { so.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), M.ALU, ALU, place(x, yB - 0.188, zB - 0.056, 2.12)); lum.geo(new THREE.RingGeometry(0.02, 0.023, 14), 0, it.lueur, place(x, yB - 0.192, zB - 0.048, 0.55)); }
  if (couture) levierCouture(outils, { xC, yCad, zCad, dw, zB, yB, yPl, zOeil }, CUIR);
  else if (it.pommeau === "balle") {
    // Soufflet plissé et pommeau sphérique façon balle de golf.
    const zL = zOeil - 0.2;
    so.geo(new THREE.CylinderGeometry(0.018, 0.048, 0.07, 12), M.GOMME, 0x141518, place(0, yPl + 0.275, zL));
    so.geo(new THREE.CylinderGeometry(0.007, 0.009, 0.11, 8), M.PLASTIQUE, 0x141518, place(0, yPl + 0.33, zL - 0.008, -0.15));
    so.geo(new THREE.SphereGeometry(0.028, 12, 8), M.PLASTIQUE, 0x121316, place(0, yPl + 0.39, zL - 0.018));
    so.geo(new THREE.CircleGeometry(0.014, 12), M.LAQUE, 0xd8dadf, place(0, yPl + 0.415, zL - 0.022, -1.35));
  } else if (it.pommeau === "double") {
    // Sélecteur de boîte à double embrayage : grille chromée, soufflet cuir et poignée sculptée.
    const zL = zOeil - 0.18;
    so.geo(new THREE.BoxGeometry(0.095, 0.01, 0.135), M.CHROME, 0xc8cdd4, place(0, yPl + 0.256, zL));
    so.geo(new THREE.CylinderGeometry(0.022, 0.042, 0.065, 10), M.GOMME, 0x15161a, place(0, yPl + 0.286, zL));
    so.geo(galet(0.042, 0.078, 0.052, 0.016, 1), M.LAQUE, 0x111216, place(0, yPl + 0.338, zL - 0.012, -0.22));
    so.geo(new THREE.BoxGeometry(0.028, 0.042, 0.01), M.ALU, 0xcbd0d6, place(0, yPl + 0.34, zL - 0.036, -0.22));
    lum.geo(new THREE.PlaneGeometry(0.008, 0.065), 0, it.ambiance ?? it.lueur, place(0.035, yPl + 0.262, zL, -Math.PI / 2));
  } else if (it.pommeau === "bascule") {
    // Minuscule sélecteur basculant encastré dans une platine noir laqué (génération 8).
    const zL = zOeil - 0.18;
    so.geo(galet(0.1, 0.014, 0.14, 0.006, 1), M.LAQUE, 0x090a0d, place(0, yPl + 0.258, zL));
    so.geo(galet(0.028, 0.028, 0.044, 0.009, 1), M.ALU, 0x8e939c, place(0, yPl + 0.278, zL - 0.01, -0.18));
    lum.geo(new THREE.PlaneGeometry(0.014, 0.008), 0, it.ambiance ?? it.lueur, place(0, yPl + 0.266, zL + 0.035, -Math.PI / 2));
  } else if (it.pommeau === "sport") {
    const zL = zOeil - 0.2;
    so.geo(new THREE.CylinderGeometry(0.016, 0.042, 0.06, 10), M.GOMME, 0x15161a, place(0, yPl + 0.272, zL));
    so.geo(new THREE.CylinderGeometry(0.008, 0.01, 0.085, 8), M.ALU, 0xb9bdc4, place(0, yPl + 0.315, zL - 0.006, -0.16));
    so.geo(galet(0.038, 0.042, 0.042, 0.018, 1), M.LAQUE, it.facade === "g4" ? 0xbec3ca : 0x15161a, place(0, yPl + 0.362, zL - 0.014, -0.16));
    so.geo(new THREE.RingGeometry(0.01, 0.014, 12), M.CHROME, 0xd8dce2, place(0, yPl + 0.384, zL - 0.018, -Math.PI / 2));
  } else if (it.pommeau === "tringlerie") {
    // Berceau ajouré en aluminium usiné et tringlerie apparente.
    const zL = zOeil - 0.19, yB0 = yPl + 0.256;
    so.geo(new THREE.BoxGeometry(0.115, 0.010, 0.195), M.PLASTIQUE, 0x0e0f12, place(0, yB0, zL));
    for (const s of [-1, 1]) so.geo(new THREE.BoxGeometry(0.012, 0.036, 0.195), M.ALU, ALU, place(s * 0.052, yB0 + 0.020, zL));
    for (const dz of [-0.092, 0.092]) so.geo(new THREE.BoxGeometry(0.116, 0.032, 0.012), M.ALU, ALU, place(0, yB0 + 0.018, zL + dz));
    // Deux tringles longitudinales en acier chromé et axe transversal de sélection.
    for (const sx of [-0.020, 0.022]) so.geo(new THREE.CylinderGeometry(0.005, 0.005, 0.22, 8).rotateX(Math.PI / 2), M.CHROME, 0xd8dde4, place(sx, yB0 + 0.024, zL + 0.015));
    so.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.095, 8).rotateZ(Math.PI / 2), M.CHROME, 0xd8dde4, place(0, yB0 + 0.030, zL));
    so.geo(new THREE.SphereGeometry(0.018, 12, 8), M.ALU, 0xc3c8cf, place(0, yB0 + 0.030, zL));
    // Tige usinée apparente sans soufflet et pommeau sphérique en aluminium.
    so.geo(new THREE.CylinderGeometry(0.007, 0.009, 0.115, 8), M.CHROME, 0xdfe4ea, place(0, yB0 + 0.086, zL - 0.012, -0.18));
    so.geo(new THREE.SphereGeometry(0.025, 14, 10), M.ALU, 0xcdd2d8, place(0, yB0 + 0.148, zL - 0.024));
    so.geo(new THREE.CircleGeometry(0.011, 12), M.LAQUE, 0x15161a, place(0, yB0 + 0.171, zL - 0.026, -1.35));
  } else if (feutre) {
    // Tunnel tendu de feutre, grille métallique à fentes, tige fine et boule noire, frein à main.
    const zL = zOeil - 0.2, yT = yPl + 0.262, wT = Math.min(0.19, wPlancher * 0.25);
    so.geo(galet(wT, 0.12, 0.5, 0.02, seg), M.TISSU, it.bas, place(0, yT - 0.063, zL + 0.06));
    so.geo(new THREE.BoxGeometry(0.075, 0.006, 0.09), M.ALU, 0xc6cad0, place(0, yT, zL));
    for (const x of [-0.022, 0, 0.022]) so.geo(new THREE.BoxGeometry(0.008, 0.0015, 0.066), M.PLASTIQUE, 0x08090a, place(x, yT + 0.0032, zL)); so.geo(new THREE.BoxGeometry(0.052, 0.0015, 0.008), M.PLASTIQUE, 0x08090a, place(0, yT + 0.0034, zL));
    so.geo(new THREE.CylinderGeometry(0.0048, 0.0056, 0.14, 8), M.CHROME, 0xdfe3e8, place(0, yT + 0.07, zL + 0.004, 0.06)); so.geo(new THREE.SphereGeometry(0.021, 14, 10), M.LAQUE, 0x08090a, place(0, yT + 0.15, zL + 0.009));
    so.geo(new THREE.CylinderGeometry(0.012, 0.014, 0.2, 8).rotateX(Math.PI / 2), M.PLASTIQUE, 0x141518, place(-wT * 0.36, yT + 0.03, zL + 0.2, 0.28));
  } else if (it.levier === "manuel") { so.geo(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 8), M.ALU, ALU, place(0.0, yPl + 0.3, zOeil - 0.2, -0.2)); so.geo(new THREE.SphereGeometry(0.026, 12, 8), M.LAQUE, 0x0c0d0f, place(0, yPl + 0.375, zOeil - 0.215)); }
  else if (it.levier === "selecteur") { so.geo(galet(0.045, 0.08, 0.06, 0.018, 1), M.LAQUE, 0x0c0d0f, place(0, yPl + 0.3, zOeil - 0.18, -0.25)); so.geo(new THREE.BoxGeometry(0.08, 0.008, 0.12), M.ALU, ALU, place(0, yPl + 0.258, zOeil - 0.18)); }
  else if (it.levier === "planche" || it.levier === "pont") {
    // Petit levier de sélection : planté dans la planche à droite du volant, ou sur un pont qui en descend.
    const pont = it.levier === "pont", x = pont ? 0 : xC + 0.24, y = pont ? yB - 0.215 : yB - 0.12, z = pont ? zB + 0.12 : zB + 0.01;
    if (pont) so.geo(galet(0.2, 0.03, 0.36, 0.012, 1), M.PLASTIQUE, it.bas, place(0, y - 0.03, z - 0.01, 0.32));
    so.geo(new THREE.CylinderGeometry(0.026, 0.028, 0.012, 14), M.LAQUE, 0x0c0d0f, place(x, y, z, pont ? 0.32 : 1.1));
    so.geo(new THREE.CylinderGeometry(0.006, 0.007, 0.05, 8), M.ALU, ALU, place(x, y + 0.02, z + 0.012, 0.6)); so.geo(new THREE.SphereGeometry(0.02, 12, 8), M.LAQUE, 0x2f6fa8, place(x, y + 0.045, z + 0.026));
  }
  else so.geo(new THREE.CylinderGeometry(0.028, 0.03, 0.016, 16), M.ALU, ALU, place(0, yPl + 0.262, zOeil - 0.18));
  so.geo(galet(Math.min(0.15, wPlancher * 0.2), 0.06, 0.28, 0.025, seg), M.TISSU, CUIR, place(0, yPl + 0.26, zOeil + 0.12));
  // Console entre les sièges : elle porte le levier et l'accoudoir.
  so.geo(new THREE.BoxGeometry(Math.min(0.12, wPlancher * 0.17), 0.12, 0.26), M.PLASTIQUE, NOIR, place(0, yPl + 0.18, zOeil + 0.12)); so.geo(new THREE.BoxGeometry(Math.min(0.11, wPlancher * 0.16), 0.17, 0.14), M.PLASTIQUE, NOIR, place(0, yPl + 0.17, zOeil - 0.18));
  }

  if (couture) plancheCouture(outils, { xC, yCad, zCad, dw, zB, yB, yPl, zOeil }, it.bas);
  if (!dedie) signature(it.facade, outils, { xC, yCad, zCad, dw, zB, yB, yPl, zOeil });

  // Sièges : assise, dossier galbé à bourrelets, appuie-tête — strictement bornés sous le pavillon/lunette et dans les flancs.
  const appuiTete = (x: number, y: number, z: number, h: number, incl: number) => {
    if (!decouvert && y + h * 0.55 > plafondBoite(z - 0.06, z + 0.08, Math.abs(x) + 0.13) - 0.045) return;
    so.geo(galet(0.22, h, 0.095, 0.04, seg), M.TISSU, it.tetes ?? CUIR, place(x, y, z, incl));
    for (const sx of [-0.045, 0.045]) so.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6), M.ALU, ALU, place(x + sx, y - 0.1, z - Math.sin(incl) * 0.1, incl));
  };
  const siege = (x: number, z: number, large: number) => {
    const yA = Math.max(yPl + 0.12, yOeil - 0.74), incl = 0.24;
    const xEdge = Math.abs(x) + large * 0.5;
    let hd = Math.min(0.58, Math.max(0.32, m.h - yA - 0.44));
    // Plafond réel à l'arrière du haut du dossier et au sommet de l'appuie-tête.
    const zTopDe = (hD: number) => z + 0.2 + Math.sin(incl) * hD;
    const limTop = (hD: number, extraH: number, extraZ: number) => {
      if (decouvert) return 99;
      return plafondBoite(z + 0.12, zTopDe(hD) + extraZ, xEdge) - 0.06 - extraH;
    };
    if (!decouvert) {
      const cap = limTop(hd, 0.21, 0.08);
      if (yA + hd > cap) hd = Math.min(hd, Math.max(0.28, cap - yA));
    }
    // Sur les véhicules découverts, borner aussi sous la ceinture arrière si le dossier recule près de zFin.
    if (decouvert && zTopDe(hd) > c.zFin - 0.08) {
      const yDeck = Math.min(m.h - 0.14, t.pied - 0.02);
      hd = Math.min(hd, Math.max(0.30, yDeck - yA));
    }
    const yAssMax = decouvert ? 99 : plafondBoite(z - 0.28, z + 0.18, xEdge) - 0.14;
    const yAss = Math.min(yA, yAssMax);
    const largeSur = Math.max(0.24, Math.min(large, (demiIntPlage(z - 0.26, z + 0.26, yAss + 0.18, 0.095) - Math.abs(x)) * 2));

    so.geo(galet(largeSur, 0.12, 0.46, 0.05, seg), M.TISSU, CUIR, place(x, yAss, z - 0.06, 0.08));
    // Socle et glissières : l'assise repose sur le plancher.
    if (yAss - 0.05 - yPl > 0.03) so.geo(new THREE.BoxGeometry(largeSur * 0.72, yAss - 0.04 - yPl, 0.34), M.PLASTIQUE, 0x141518, place(x, (yAss - 0.04 + yPl) / 2, z - 0.05));
    so.geo(galet(largeSur * 0.96, hd, 0.12, 0.05, seg), M.TISSU, CUIR, place(x, yAss + 0.04 + hd * 0.5, z + 0.18 + Math.sin(incl) * hd * 0.5, incl));
    for (const sx of [-1, 1]) {
      const xB = x + sx * (largeSur * 0.5 - 0.02);
      so.geo(galet(0.065, 0.1, 0.4, 0.03, seg), M.TISSU, it.bourrelets, place(xB, yAss + 0.03, z - 0.06, 0.08));
      so.geo(galet(0.065, hd * 0.78, 0.11, 0.03, seg), M.TISSU, it.bourrelets, place(xB, yAss + 0.04 + hd * 0.44, z + 0.15 + Math.sin(incl) * hd * 0.44, incl));
    }
    // Appuie-tête posé seulement s'il tient entièrement sous le pavillon / la lunette arrière.
    appuiTete(x, yAss + hd + 0.12, z + 0.20 + Math.sin(incl) * (hd + 0.1), 0.16, incl);
    // Liseré de couleur entre l'assise de tissu et les bourrelets, dos de siège tendu de la teinte des bourrelets.
    if (it.lisere !== undefined) {
      for (const sx of [-1, 1]) { so.geo(new THREE.BoxGeometry(0.009, hd * 0.84, 0.004), M.TISSU, it.lisere, place(x + sx * largeSur * 0.29, yAss + 0.04 + hd * 0.47, z + 0.1185 + Math.sin(incl) * hd * 0.47, incl)); so.geo(new THREE.BoxGeometry(0.009, 0.004, 0.36), M.TISSU, it.lisere, place(x + sx * largeSur * 0.29, yAss + 0.0605, z - 0.07, 0.08)); }
      so.geo(new THREE.BoxGeometry(largeSur * 0.9, hd * 0.9, 0.006), M.TISSU, it.bourrelets, place(x, yAss + 0.04 + hd * 0.5, z + 0.2405 + Math.sin(incl) * hd * 0.5, incl));
    }
    if (it.carreaux) {
      // Motif écossais en vrais carreaux croisés sur dossier et assise.
      const k = it.carreaux;
      for (let i = -2; i <= 2; i++) so.geo(new THREE.BoxGeometry(i % 2 ? 0.010 : 0.014, hd * 0.72, 0.004), M.TISSU, i % 2 ? k.rouge : k.clair, place(x + i * 0.048, yAss + 0.04 + hd * 0.45, z + 0.115 + Math.sin(incl) * hd * 0.45, incl));
      for (let j = 0; j < 4; j++) so.geo(new THREE.BoxGeometry(largeSur * 0.54, j % 2 ? 0.010 : 0.012, 0.0045), M.TISSU, j % 2 ? k.clair : k.rouge, place(x, yAss + 0.08 + hd * (0.16 + j * 0.18), z + 0.116 + Math.sin(incl) * (0.04 + hd * (0.16 + j * 0.18)), incl));
      for (let i = -2; i <= 2; i++) so.geo(new THREE.BoxGeometry(i % 2 ? 0.010 : 0.014, 0.004, 0.34), M.TISSU, i % 2 ? k.rouge : k.clair, place(x + i * 0.048, yAss + 0.062, z - 0.06, 0.08));
      for (let j = -1; j <= 1; j++) so.geo(new THREE.BoxGeometry(largeSur * 0.54, 0.0045, 0.010), M.TISSU, j === 0 ? k.rouge : k.clair, place(x, yAss + 0.063, z - 0.06 + j * 0.09, 0.08));
    } else if (o.ecossais) for (let i = -2; i <= 2; i++) so.geo(new THREE.BoxGeometry(0.012, hd * 0.68, 0.004), M.TISSU, i % 2 ? 0xb5121b : 0xd9dadc, place(x + i * 0.045, yAss + 0.04 + hd * 0.45, z + 0.115 + Math.sin(incl) * hd * 0.45, incl));
    if (it.piqure !== null) so.geo(new THREE.BoxGeometry(largeSur * 0.48, 0.012, 0.004), M.TISSU, it.piqure, place(x, yAss + hd * 0.86, z + 0.11 + Math.sin(incl) * hd * 0.86, incl));
  };
  if (piste || it.harnais) { for (const x of [xC, -xC]) baquetPiste(outils, x, zSiege, largSiege, Math.max(yPl + 0.12, yOeil - 0.74), piste ? undefined : it.sellerie); arceauPiste(outils, { z: zAr - 0.045, zFin: c.zFin, yPl }); }
  else if (tarn) for (const x of [xC, -xC]) siegeTarn(outils, x, zSiege, largSiege, Math.max(yPl + 0.12, yOeil - 0.74), yPl, tarn, plafondBoite(zSiege + 0.1, zSiege + 0.42, Math.abs(x) + 0.2) - 0.03);
  else if (isar) for (const x of [xC, -xC]) siegeTarn(outils, x, zSiege, largSiege, Math.max(yPl + 0.12, yOeil - 0.74), yPl, { finition: "sport", double: false, accent: null, ambiance: it.lueur, tissu: CUIR, bourrelets: it.bourrelets }, plafondBoite(zSiege + 0.1, zSiege + 0.42, Math.abs(x) + 0.2) - 0.03);
  else if (couture) for (const x of [xC, -xC]) baquetCouture(outils, x, zSiege, largSiege, Math.max(yPl + 0.12, yOeil - 0.74), yPl, CUIR);
  else { siege(xC, zSiege, largSiege); siege(-xC, zSiege, largSiege); }

  // Banquette arrière : caisses fermées de plus de deux places. Ses cotes précèdent les garnitures, qui s'arrêtent devant elle.
  /** Pavillon court (coupés 2+2, toits fuyants) : la banquette passe sous la lunette, aussi loin que son dossier garde 42 cm. */
  function glisser() { let z = zMax; while (z > zSiege + 0.5 && plafondBoite(z + 0.05, z + 0.42, 0.52) - 0.06 - Math.max(yPl + 0.12, yOeil - 0.78) < 0.42) z -= 0.03; return z; }
  const INCL = 0.28, EP = 0.13, RP = c.arche + 0.012, yA = Math.max(yPl + 0.12, yOeil - 0.78), zMax = Math.min(zAr - 0.42, zSiege + 0.78), zToit = Math.min(c.zFin - 0.24, zMax), zB0 = zToit - zSiege >= 0.50 ? zToit : glisser(), zAvance = c.zEssAr - RP - (zB0 - 0.29), zBanq = zAvance > 0 && zAvance < 0.1 ? zB0 - 0.1 + zAvance : zB0, zD = zBanq + 0.15, zA0 = zBanq - 0.29, zA1 = zBanq + 0.17;
  const yCap = o.places > 2 && !decouvert && it.banquette !== false ? plafondBoite(zBanq + 0.05, zBanq + 0.42, 0.52) - 0.06 : 0, aBanq = yCap - yA > 0.36 && zBanq - zSiege >= 0.50;
  const hd = Math.min(0.5, Math.max(0.32, m.h - yA - 0.44), (yCap - yA) / Math.cos(INCL)), xi = (ca.coquilleAr ?? 99) - 0.012, dansRoue = (z: number, y: number) => Math.hypot(z - c.zEssAr, y - m.r) < RP;
  /** Demi-écart entre les garnitures de côté, à l'arrière. */
  const garni = (z: number, y: number) => demiInt(z, y, 0.115);

  // Contre-portes : panneau, accoudoir et poignée, strictement à l'intérieur des flancs sur toute leur longueur.
  const debutPortes = so.nt;
  /** Face intérieure des contre-portes, leur fin et leur sommet : la banquette et la garniture de custode s'y raccordent. */
  let panneau = { x: 99, z: -99, y: 0 };
  for (const s of [-1, 1]) {
    // Baie très avancée : la contre-porte reste entre les passages de roue.
    const z0 = it.epure ? Math.max(zAv + 0.12, c.zEssAv + c.arche + 0.17) : zAv + 0.12, z1 = Math.max(z0 + 0.3, Math.min(zAr - 0.06, ca.zPorteAr + 0.22, it.epure ? c.zEssAr - c.arche - 0.17 : 99, aBanq ? zA0 - 0.02 : 99)), zc = (z0 + z1) / 2;
    const hMax = Math.min(carene.haut(zc) - 0.04, plafondBoite(z0, z1, demiIntPlage(z0, z1, yPl + 0.3, 0.095)) - 0.05);
    const hP = Math.max(0.22, hMax - yPl - 0.04);
    const xP = Math.max(0.22, demiIntPlage(z0, z1, yPl + hP * 0.5, 0.095) - 0.025);
    // Au droit de la roue arrière, seul le haut du panneau continue : sa garniture se verrait dans le passage de roue.
    const zArche = Math.max(z0 + 0.3, Math.min(z1, c.zEssAr - c.arche - 0.02)), yHaut = yPl + hP + 0.02, yArche = m.r + c.arche + 0.02;
    so.geo(new THREE.BoxGeometry(0.045, hP, zArche - z0, 1, dedie || couture ? 2 : 3, dedie || couture ? 5 : 8), feutre ? M.LAQUE : M.TISSU, GARNI, place(s * xP, yPl + hP * 0.5 + 0.02, (z0 + zArche) / 2));
    if (z1 - zArche > 0.02 && yHaut - yArche > 0.03) so.geo(new THREE.BoxGeometry(0.045, yHaut - yArche, z1 - zArche + 0.02), M.TISSU, GARNI, place(s * xP, (yHaut + yArche) / 2, (zArche + z1) / 2 - 0.01));
    panneau = { x: xP - 0.0225, z: z1, y: yHaut };
    if (feutre) {
      // Contre-porte de composite nu : creux, cordelette en guise de poignée, manivelle de vitre.
      const xF = s * (xP - 0.0235), zP = Math.min(z1 - 0.25, zOeil), yP = yPl + hP * 0.5;
      so.geo(new THREE.BoxGeometry(0.003, hP * 0.42, 0.36), M.LAQUE, 0x121310, place(xF, yP, zP));
      const p = [new THREE.Vector3(s * (xP - 0.028), yP - 0.06, zP + 0.15), new THREE.Vector3(s * (xP - 0.036), yP - 0.03, zP), new THREE.Vector3(s * (xP - 0.028), yP + 0.03, zP - 0.15)];
      so.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 8, 0.003, 5), M.TISSU, 0xc9ccd2, place(0, 0, 0));
      so.geo(new THREE.BoxGeometry(0.012, 0.014, 0.09), M.PLASTIQUE, 0x141518, place(s * (xP - 0.036), yP + 0.02, zP - 0.24, 0.7)); so.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 8).rotateZ(Math.PI / 2), M.PLASTIQUE, 0x141518, place(s * (xP - 0.05), yP - 0.008, zP - 0.206));
      continue;
    }
    if (piste) { portePiste(outils, s, xP, yPl, hP, z0, z1, zOeil); continue; }
    if (tarn) { porteTarn(outils, s, xP, yPl, hP, z0, z1, zOeil, tarn, P.PORTE); continue; }
    if (isar) { porteIsar(outils, s, xP, yPl, hP, z0, z1, zOeil, it.decor === "noir"); continue; }
    if (couture) porteCouture(outils, s, xP, yPl, hP, z0, z1, zOeil, GARNI);
    so.geo(couture ? new THREE.BoxGeometry(0.076, 0.04, (z1 - z0) * 0.52) : galet(0.08, 0.045, (z1 - z0) * 0.52, 0.02, 1), M.TISSU, CUIR, place(s * (xP - 0.035), yPl + hP * 0.56, Math.min(z1 - 0.2, zOeil + 0.05)));
    if (!couture) so.geo(new THREE.BoxGeometry(0.012, 0.02, 0.085), M.ALU, ALU, place(s * (xP - 0.028), yPl + hP * 0.72, Math.max(z0 + 0.15, zOeil - 0.18)));
    if (!couture) so.geo(new THREE.BoxGeometry(0.01, Math.min(0.03, it.hautDecor), (z1 - z0) * 0.6), matDecor, it.teinteDecor, place(s * (xP - 0.022), yPl + hP * 0.84, zc));
    if (it.lisere !== undefined) so.geo(new THREE.BoxGeometry(0.006, 0.012, (z1 - z0) * 0.8), M.TISSU, it.lisere, place(s * (xP - 0.0235), yPl + hP * 0.93, zc));
    if (it.facade === "g1" || it.facade === "g2") so.geo(new THREE.BoxGeometry(0.012, 0.014, 0.08), M.PLASTIQUE, 0x101114, place(s * (xP - 0.036), yPl + hP * 0.48, Math.max(z0 + 0.14, zOeil - 0.24), 0.7));
    if (!o.ancien && it.facade !== "g1" && it.facade !== "g2" && it.facade !== "g3") lum.geo(new THREE.BoxGeometry(0.004, 0.006, (z1 - z0) * 0.55), 0, it.ambiance ?? it.lueur, place(s * (xP - 0.026), yPl + hP * 0.78, zc), P.PORTE);
  }
  if (aBanq) {
    // Garnitures de custode : du bout de la contre-porte jusqu'au dos du dossier, au-dessus de la coquille de roue.
    const gz0 = panneau.z - 0.01, gz1 = Math.max(panneau.z, zD + Math.sin(INCL) * hd + EP), zr = c.zEssAr - RP, B = (z: number, y: number, s: number, ny = 0) => [s * garni(z, y), y, z, ny ? 0 : -s, ny, 0, 0, 0, 0];
    // Un nœud juste avant la coquille : la garniture descend au plancher jusque-là, puis passe au-dessus.
    const noeuds = Array.from({ length: 9 }, (_, i) => gz0 + ((gz1 - gz0) * i) / 8).filter((q) => Math.abs(q - zr) > 0.02); if (zr > gz0 && zr < gz1) noeuds.push(zr - 0.001, zr); noeuds.sort((a, b) => a - b);
    // Rangs serrés vers le bas, où le flanc rentre.
    const RANGS = [0, 0.12, 0.28, 0.5, 0.75, 1];
    for (const s of [-1, 1]) for (let i = 0; i + 1 < noeuds.length; i++) {
      const z = [noeuds[i], noeuds[i + 1]], dz = z.map((q) => RP * RP - (q - c.zEssAr) ** 2), yb = dz.map((q) => (q >= 0 ? Math.max(yPl, m.r + Math.sqrt(q)) : yPl)), yh = z.map((q) => Math.max(Math.min(carene.haut(q), plafond(q, garni(q, carene.haut(q) - 0.03))) - 0.03, 0));
      if (yh[0] - yb[0] < 0.02 || yh[1] - yb[1] < 0.02) continue;
      for (let j = 0; j < RANGS.length - 1; j++) {
        const q = (k: number, f: number) => B(z[k], yb[k] + (yh[k] - yb[k]) * RANGS[f], s);
        so.facette(q(0, j), q(1, j), q(1, j + 1), M.TISSU, GARNI); so.facette(q(0, j), q(1, j + 1), q(0, j + 1), M.TISSU, GARNI);
      }
      // Rebord sous la vitre : il ferme le jour entre la garniture et la tôle.
      const H = z.map((q, k) => B(q, yh[k], s, 1)), D = z.map((q, k) => [s * demiInt(q, yh[k], 0.03), yh[k], q, 0, 1, 0, 0, 0, 0]);
      so.facette(H[0], H[1], D[1], M.TISSU, GARNI); so.facette(H[0], D[1], D[0], M.TISSU, GARNI);
    }
  }
  // La garniture appartient à la porte : elle part avec elle. Au-delà du montant arrière, le panneau de custode reste en place.
  so.couper((k) => so.v[k + 2] - ca.zPorteAr, (t) => t >= debutPortes, (t) => { so.p[t] = P.PORTE; });

  // Banquette arrière (caisses fermées de plus de deux places) : l'assise et le bas du dossier passent entre les coquilles de roue, le haut du dossier va
  // d'une garniture à l'autre. Tout est borné par la même demi-largeur intérieure : rien ne traverse la tôle, rien ne flotte loin des côtés.
  let banquette: Habitacle["banquette"] = null;
  if (aBanq) {
      /** Bord de la banquette à 1 cm du côté : custode, contre-porte ou coquille de roue, la plus serrée. */
      const bord = (z: number, y: number) => Math.min(garni(z, y) - 0.01, z < panneau.z + 0.01 && y < panneau.y + 0.02 ? panneau.x - 0.01 : 99, dansRoue(z, y) ? xi : 99);
      const poser = (g: THREE.BufferGeometry, mat: number, teinte: number, M4: THREE.Matrix4) => {
        g.applyMatrix4(M4); const p = g.getAttribute("position");
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), l = bord(p.getZ(i), p.getY(i)); if (Math.abs(x) > l) p.setX(i, Math.sign(x) * l); }
        const n0 = so.nt; so.geo(g, mat, teinte); const pts: number[] = [];
        for (let k = n0 * 27; k < so.nt * 27; k += 9) pts.push(so.v[k], so.v[k + 1], so.v[k + 2]);
        return pts;
      };
      // Assise à plat : le coussin en T se couche, pied étroit vers l'arrière. `v` compté du bord arrière.
      const dy = m.r > yA - 0.07 && m.r < yA + 0.07 ? 0 : Math.min(Math.abs(yA - 0.07 - m.r), Math.abs(yA + 0.07 - m.r)), zRoue = c.zEssAr - Math.sqrt(Math.max(0, RP * RP - dy * dy));
      const vA = zA1 - zRoue + 0.012, etroit = Math.min(xi, 1.2), couche = (y: number) => new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, y, zA1);
      const assise = poser(coussin(etroit, 1.2, vA, zA1 - zA0, 0.13, 0.035), M.TISSU, CUIR, couche(yA));
      if (yA - 0.06 - yPl > 0.03) poser(coussin(etroit, 1.2, vA, zA1 - zA0 - 0.05, yA - 0.06 - yPl + 0.02, 0.005), M.TISSU, it.tapis, couche((yA - 0.06 + yPl) / 2));
      // Dossier : son pied reste étroit jusqu'au sommet de la coquille.
      let vD = hd; const y0 = yA + 0.03, dans = (v: number) => [-EP / 2, EP / 2].some((e) => dansRoue(zD + v * Math.sin(INCL) + e, y0 + v * Math.cos(INCL)));
      while (vD > 0 && !dans(vD)) vD -= 0.01;
      vD += 0.02;
      const pose = new THREE.Matrix4().makeRotationX(INCL).setPosition(0, y0, zD);
      const dossier = poser(coussin(etroit, 1.2, vD, hd, EP, 0.035), M.TISSU, CUIR, pose);
      // Coutures qui séparent les places, liseré éventuel.
      const demiD = bord(zD + 0.1, y0 + hd * 0.8), nb = o.places >= 5 && demiD >= 0.54 && !(t.corps === "tricorps" && t.portes === 2) ? 3 : 2, fonce = new THREE.Color(CUIR).multiplyScalar(0.45).getHex(), face = -EP / 2 - 0.0005;
      const trait = (x: number, v: number, l: number, h: number, teinte: number) => so.geo(new THREE.BoxGeometry(l, h, 0.003), M.TISSU, teinte, pose.clone().multiply(place(x, v, face)));
      for (let i = 1; i < nb; i++) { const x = (i / nb - 0.5) * Math.min(etroit, demiD) * 1.9; trait(x, hd * 0.5, 0.008, hd - 0.09, fonce); so.geo(new THREE.BoxGeometry(0.008, 0.003, 0.36), M.TISSU, fonce, place(x, yA + 0.0655, (zA0 + zA1) / 2 - 0.03)); }
      if (it.lisere !== undefined) for (const s of [-1, 1]) trait(s * Math.min(etroit, demiD) * 0.62, hd * 0.5, 0.009, hd - 0.09, it.lisere);
      if (it.tetesAr !== false) for (let i = 0; i < nb; i++) appuiTete(((i + 0.5) / nb - 0.5) * demiD * 1.7, y0 + hd * Math.cos(INCL) + 0.075, zD + Math.sin(INCL) * (hd + 0.08), 0.13, INCL);
      // Coffre : tapis sombre derrière le dossier quand la moquette est de couleur.
      if (it.tapis !== 0x1a1b1e && zAr - zD > 0.1) so.geo(new THREE.BoxGeometry(wPlancher, 0.006, zAr - zD), M.TISSU, 0x1a1b1e, place(0, yPl + 0.024, (zAr + zD) / 2));
      banquette = { assise, dossier, dosAvant: zSiege + 0.24 };
  }

  // Rétroviseur intérieur central collé en haut du pare-brise (strictement sous le pavillon).
  if (!barquette) {
    const zR = decouvert ? c.zHaut + 0.035 : c.zHaut + 0.07;
    const yR = decouvert ? m.h - 0.03 - 0.075 : Math.min(plafond(zR - 0.02, 0.12) - 0.095, yOeil + 0.12);
    const tige = decouvert ? 0.05 : Math.max(0.05, plafond(zR, 0) - 0.02 - yR - 0.01); so.geo(new THREE.BoxGeometry(0.018, tige, 0.018), M.PLASTIQUE, NOIR, place(0, yR + 0.01 + tige / 2, zR));
    so.geo(galet(0.21, 0.06, 0.024, 0.01, 1), M.LAQUE, NOIR, place(0, yR, zR));
    so.geo(new THREE.BoxGeometry(0.19, 0.048, 0.004), M.CHROME, 0x8fa0b0, place(0, yR, zR + 0.013));
  }

  // Tablette arrière et cloison arrière (bornées sous le pavillon/lunette et dans les flancs).
  if (t.corps === "tricorps" && o.places > 2 && c.zPied - zAr > 0.08) {
    const zTab = (zAr + c.zPied) / 2, yTab = Math.min(carene.haut(c.zPied) - 0.07, plafondBoite(zAr, c.zPied, 0.45) - 0.06);
    const wTab = Math.max(0.3, demiIntPlage(zAr, c.zPied, yTab, 0.1) * 2 - 0.08);
    if (yTab > yPl + 0.2) so.geo(new THREE.BoxGeometry(wTab, 0.02, Math.max(0.05, c.zPied - zAr)), M.TISSU, GARNI, place(0, yTab, zTab));
  }
  {
    const wCl = Math.max(0.3, demiInt(zAr + 0.02, yPl + 0.3, 0.1) * 2 - 0.06);
    const yClTop = Math.min(carene.haut(zAr) - 0.06, plafond(zAr + 0.04, wCl * 0.48) - 0.06);
    const hCl = Math.max(0.18, yClTop - yPl - 0.02);
    so.geo(new THREE.BoxGeometry(wCl, hCl, 0.04), M.TISSU, 0x1a1b1e, place(0, yPl + hCl * 0.5 + 0.01, zAr + 0.01));
  }

  // Pédalier.
  for (const [dx, ht] of (tarn?.double ? [[0.0, 0.07], [0.15, 0.12]] : o.electrique ? [[0.06, 0.1], [0.16, 0.12]] : [[-0.09, 0.08], [0.03, 0.08], [0.15, 0.12]]) as [number, number][]) {
    if (Math.abs(xC + dx) < demiInt(zB - 0.02, yPl + 0.17, 0.1)) {
      so.geo(new THREE.BoxGeometry(tarn?.double && dx === 0 ? 0.095 : 0.055, ht, 0.015), M.ALU, 0x8a8f98, place(xC + dx, yPl + 0.17, zB - 0.02, -0.5));
      const bas = yPl + 0.16, top = Math.max(bas + 0.06, Math.min(yB - 0.12, yPl + 0.30)), dz = 0.05, lt = Math.hypot(top - bas, dz);
      so.geo(new THREE.BoxGeometry(0.014, lt, 0.012), M.LAQUE, NOIR, place(xC + dx, (bas + top) / 2, zB - 0.035 - dz / 2, -Math.atan2(dz, top - bas)));
    }
  }

  // Cache sous la planche de bord : il descend jusqu'au-dessus des pédales et masque leurs tiges.
  {
    const yBas = yPl + 0.245, yHautC = yB - Math.max(tarn || isar ? 0.15 : feutre || piste ? 0.05 : 0.062 + it.hautDecor, it.aerateurs === "ronds" ? 0.112 : it.aerateurs === "rect" ? 0.086 : 0), dMax = demiInt(zB - 0.01, yBas, 0.1) - 0.02;
    const xg = Math.max(-dMax, xC - 0.24), xd = Math.min(dMax, xC + (tarn || isar ? 0.2 : 0.24));
    if (yHautC - yBas > 0.05 && xd - xg > 0.2) {
      so.geo(new THREE.BoxGeometry(xd - xg, yHautC - yBas, 0.014), M.PLASTIQUE, NOIR, place((xg + xd) / 2, (yHautC + yBas) / 2, zB - 0.004));
      // Boîtier où les tiges s'articulent, derrière le cache.
      const yT = Math.max(yPl + 0.22, Math.min(yB - 0.12, yPl + 0.30));
      so.geo(new THREE.BoxGeometry(xd - xg, 0.05, 0.1), M.PLASTIQUE, NOIR, place((xg + xd) / 2, yT + 0.005, zB - 0.052));
    }
  }

  // Volant : jante, moyeu, branches, dans le style du modèle. Aligné sur la visée œil → cadrans.
  const vo = new Soupe(), voDedie = dedie || it.dessinVolant !== undefined, R = it.rayonVolant, inclVolant = 0.36, bois = it.volant === "bois", TEINTE = 0x1b1c20;
  if (piste) volantPiste(outils, vo, R);
  else if (isar) volantIsar(outils, vo, R, it.decor === "noir");
  else if (tarn) volantTarn(outils, vo, R, tarn);
  else if (it.dessinVolant === "ecusson") volantEcusson(outils, vo, R, it.piqure);
  else if (it.volant === "demi") {
    // Demi-volant : deux poignées verticales reliées par le bas, rien au-dessus.
    const pts = [[-0.128, 0.088], [-0.166, 0.07], [-0.172, 0], [-0.156, -0.085], [-0.1, -0.118], [0, -0.122], [0.1, -0.118], [0.156, -0.085], [0.172, 0], [0.166, 0.07], [0.128, 0.088]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    vo.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.017, 8), M.TISSU, 0x101114);
    for (const s of [-1, 1]) vo.geo(new THREE.SphereGeometry(0.0172, 8, 6), M.TISSU, 0x101114, place(s * 0.128, 0.088, 0));
  } else {
    const jante = new THREE.TorusGeometry(R, bois ? 0.011 : o.ancien ? 0.012 : 0.016, couture ? 6 : 7, o.fin >= 1 ? 28 : 18), p = jante.getAttribute("position"), aplati = it.volant === "aplati";
    // Méplat : le bas (et le haut) de la jante s'écrase au-delà de 78 % du rayon.
    if (it.meplat || aplati) { const k = R * 0.78; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -k) p.setY(i, -k + (y + k) * 0.25); else if (aplati && y > k + 0.01) p.setY(i, k + 0.01 + (y - k - 0.01) * 0.3); } jante.computeVertexNormals(); }
    vo.geo(jante, bois ? M.LAQUE : M.TISSU, bois ? 0x6a3c1c : 0x101114);
    if (it.repere !== null) vo.geo(new THREE.BoxGeometry(0.012, aplati ? 0.012 : 0.033, 0.034), M.TISSU, it.repere, place(0, aplati ? R * 0.886 : R, 0));
  }
  if (voDedie) { /* tout est dans volantPiste, volantIsar, volantTarn ou volants.ts */ } else if (feutre) {
    // Moyeu plat à bouton jaune uni, six vis.
    vo.geo(new THREE.CylinderGeometry(0.04, 0.046, 0.018, 20).rotateX(Math.PI / 2), M.PLASTIQUE, 0x141518, place(0, 0, 0.01)); vo.geo(new THREE.CylinderGeometry(0.0225, 0.0235, 0.01, 20).rotateX(Math.PI / 2), M.LAQUE, 0xe8b70c, place(0, 0, 0.022));
    for (let i = 0; i < 6; i++) vo.geo(new THREE.CircleGeometry(0.0032, 8), M.ALU, ALU, place(Math.cos(i * 1.047 + 0.52) * 0.032, Math.sin(i * 1.047 + 0.52) * 0.032, 0.0195));
  } else if (it.moyeu === "bol") {
    // Moyeu profond rond des anciennes (sans trous chromés).
    vo.geo(new THREE.CylinderGeometry(0.056, 0.044, 0.038, 18).rotateX(Math.PI / 2), M.PLASTIQUE, 0x141518, place(0, 0, 0.008));
    if (it.facade === "g1") vo.geo(new THREE.TorusGeometry(0.036, 0.0025, 4, 18), M.TISSU, 0xc8161e, place(0, 0, 0.028));
  } else if (it.moyeu === "rond") {
    vo.geo(new THREE.CylinderGeometry(0.056, 0.06, 0.032, 20).rotateX(Math.PI / 2), M.PLASTIQUE, 0x15161a, place(0, -0.004, 0.012));
    vo.geo(new THREE.TorusGeometry(0.044, 0.003, 5, 20), M.CHROME, 0xcbd0d6, place(0, -0.004, 0.028));
  } else if (couture) {
    // Moyeu plat à six vis, bouton de klaxon uni.
    vo.geo(new THREE.CylinderGeometry(0.041, 0.047, 0.016, 14).rotateX(Math.PI / 2), M.PLASTIQUE, 0x17181b, place(0, 0, 0.01)); vo.geo(new THREE.CylinderGeometry(0.0225, 0.024, 0.011, 12).rotateX(Math.PI / 2), M.LAQUE, 0x0a0b0d, place(0, 0, 0.0225)); vo.geo(new THREE.RingGeometry(0.0205, 0.0245, 16), M.CHROME, 0xc9ccd0, place(0, 0, 0.0283));
    for (let i = 0; i < 6; i++) vo.geo(new THREE.CircleGeometry(0.0032, 8), M.ALU, ALU, place(Math.cos(i * 1.047 + 0.52) * 0.033, Math.sin(i * 1.047 + 0.52) * 0.033, 0.0185));
  } else if (bois || o.ancien) vo.geo(new THREE.CylinderGeometry(0.034, 0.042, 0.03, 18).rotateX(Math.PI / 2), M.PLASTIQUE, 0x0c0d0f, place(0, 0, 0.012));
  else vo.geo(galet(0.1, 0.075, 0.035, 0.025, 2), M.PLASTIQUE, 0x17181b, place(0, -0.005, 0.012));
  const annee = electroniqueDe("voiture", m.id).annee, touches = !annee || annee >= 1998;
  const branches = it.volant === "deux" || it.volant === "demi" ? [-0.06, Math.PI + 0.06] : [bois ? 0.2 : 0.12, Math.PI - (bois ? 0.2 : 0.12), -Math.PI / 2];
  if (!voDedie) for (const a of branches) {
    const bas = a === -Math.PI / 2, bout = bas && (it.meplat || it.volant === "aplati") ? R * 0.78 : R, l = bout - 0.032, d = 0.032 + l / 2 - 0.004;
    if (feutre) vo.geo(galet(l + 0.006, 0.036, 0.009, 0.004, 1), M.PLASTIQUE, 0x1a1b1f, place(Math.cos(a) * d, Math.sin(a) * d, 0.006, 0, 0, a));
    else if (it.moyeu === "bol") {
      vo.geo(new THREE.BoxGeometry(l, 0.024, 0.009), M.PLASTIQUE, 0x18191d, place(Math.cos(a) * d, Math.sin(a) * d, 0.004, 0, 0, a));
    } else if (bois || o.ancien) {
      // Branche de tôle polie percée de trois trous.
      vo.geo(new THREE.BoxGeometry(l, couture ? 0.029 : 0.022, 0.006), couture ? M.PLASTIQUE : M.ALU, couture ? 0x1b1c20 : 0xd3d7dd, place(Math.cos(a) * d, Math.sin(a) * d, 0.004, 0, 0, a));
      for (let k = 0; k < 3; k++) { const e = 0.062 + (k * (R - 0.09)) / 2.6; vo.geo(new THREE.CircleGeometry(couture ? 0.0092 - k * 0.0014 : 0.0062 - k * 0.0008, 9), M.PLASTIQUE, couture ? 0x050506 : 0x0a0a0c, place(Math.cos(a) * e, Math.sin(a) * e, 0.0078)); }
    } else {
      vo.geo(new THREE.BoxGeometry(l, it.volant === "deux" ? 0.046 : 0.03, 0.012), M.PLASTIQUE, TEINTE, place(Math.cos(a) * d, Math.sin(a) * d, 0.008, 0, 0, a));
      // Touches et insert de branche : les commandes au volant n'arrivent qu'à la fin des années 90.
      const metal = bas || it.branches;
      if (touches || it.branches) vo.geo(new THREE.BoxGeometry(bas && it.branches ? 0.085 : bas ? 0.05 : 0.045, bas && it.branches ? 0.022 : 0.014, 0.004), metal ? M.ALU : M.LAQUE, metal ? ALU : 0x34373d, place(Math.cos(a) * (bas ? 0.09 : 0.08), Math.sin(a) * (bas ? 0.09 : 0.08), 0.016, 0, 0, a));
      if (bas && it.liseretVolant !== undefined) vo.geo(new THREE.BoxGeometry(0.05, 0.008, 0.0045), M.TISSU, it.liseretVolant, place(0, -0.106, 0.0165));
    }
  }
  if (!voDedie && it.liseretVolant !== undefined) vo.geo(new THREE.BoxGeometry(0.014, 0.032, 0.034), M.TISSU, it.liseretVolant, place(0, R, 0));
  if (!voDedie && it.palettes) for (const s of [-1, 1]) vo.geo(galet(0.044, 0.068, 0.008, 0.004, 1), M.LAQUE, 0x202228, place(s * 0.096, 0.016, -0.026));
  const ai = new Soupe(), L_AIG = piste ? 0.051 : it.combine === "bandeau" ? 0.028 : it.combine === "ecran" || barquette ? 0.037 : it.combine === "cinq" || it.combine === "trois" ? 0.038 : it.combine === "dalle" || feutre ? 0.043 : 0.047;
  ai.geo(new THREE.BoxGeometry(L_AIG, piste ? 0.0034 : 0.004, 0.003), M.PLASTIQUE, 0xff5a2c, place(L_AIG / 2 - 0.0055, 0, 0));
  ai.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12).rotateX(Math.PI / 2), M.PLASTIQUE, 0x0a0a0c);
  const zVol = Math.max(zCad + (barquette ? 0.12 : 0.16), zOeil - 0.42);
  // La visée suit le vrai compte-tours, y compris quand il s'affiche plus bas dans l'écran central : le volant descend d'autant.
  const tVis = (zVol - zOeil) / Math.min(-0.08, cadrans[0].z - zOeil);
  const yRay = yOeil + (cadrans[0].y - yOeil) * tVis;
  const yVol = Math.max(yPl + 0.24, yRay - 0.108);
  // Colonne de direction : du moyeu jusque dans la planche.
  { const a = new THREE.Vector3(xC, yVol, zVol), b = new THREE.Vector3(xC, Math.min(yVol - 0.04, yB - 0.06), zB - 0.06), l = a.distanceTo(b); so.geo(new THREE.CylinderGeometry(0.026, 0.034, l, 8), M.PLASTIQUE, NOIR, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize()), new THREE.Vector3(1, 1, 1))); }
  const gFixe = geometries(so), gNuit = geometries(lum);
  return {
    pieces: { fixe: gFixe.pieces, nuit: gNuit.pieces },
    fixe: gFixe.opaque, volant: geometries(vo).opaque, posVolant: new THREE.Vector3(xC, yVol, zVol), inclVolant, jante: it.volant === "demi" ? 0.172 : R,
    aiguille: geometries(ai).opaque, aiguilleJaune: piste, cadrans, numerique, suralim, disques, echelles, nuit: gNuit.opaque, oeil: [xC, yOeil, zOeil], degage: it.degage, piedPareBrise,
    toit: decouvert ? 99 : plafondBoite(zOeil - 0.06, zOeil + 0.2, Math.abs(xC) + 0.08), siege: [Math.max(yPl + 0.12, yOeil - 0.74), zSiege],
    pieds: { sol: yPl + 0.02, z: zB - 0.02, x: [-0.12, Math.min(0.15, demiInt(zB - 0.02, yPl + 0.17, 0.1) - xC)] },
    banquette,
  };
}
