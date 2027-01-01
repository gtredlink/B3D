// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Conducteur assis au volant : le joueur en casque intégral blanc à écran bleu irisé, bras qui suivent le volant ; dans la circulation, des gens tête nue, fondus dans la caisse. */
import * as THREE from "three";
import type { Caisse } from "./autoCaisse.ts";
import { M, type Soupe } from "./autoCoque.ts";
import type { Habitacle } from "./autoHabitacle.ts";
import { casque } from "./motoCasque.ts";
import { Forge, matiere, matiereMoto, type P3 } from "./motoFormes.ts";

const BLANC = 0xf3f5f7, VESTE = 0x2d4f7f, PANTALON = 0x2a2e38, NOIR = 0x17181c;
/** Haut du casque au-dessus du centre de la tête, et longueurs du bras et de l'avant-bras. */
const SOMMET = 0.142, BRAS = 0.29, AVANT = 0.27;

/** Centre de la tête : au niveau des yeux, abaissé au besoin pour que le casque tienne sous le pavillon. */
export const centreTete = (oeil: readonly number[], toit: number): P3 => [oeil[0], Math.min(oeil[1] - 0.01, toit - 0.03 - SOMMET), oeil[2] + 0.07];

const cache = new Map<string, THREE.BufferGeometry>();
const partagee = (nom: string, modeler: (F: Forge) => void) => {
  let g = cache.get(nom);
  if (!g) { const F = new Forge(); modeler(F); g = F.geometrie(); g.userData.partage = true; cache.set(nom, g); }
  return g;
};
/** Casque intégral du jeu, à écran bleu irisé : blanc pour le joueur au volant, d'autres teintes sur la piste de karting. */
export const geoCasque = (base = BLANC, bande = BLANC, flanc = BLANC) => partagee(`casque${base}-${bande}-${flanc}`, (F) => casque(F, "route", base, bande, flanc, true));
const fuseau = (F: Forge, l: number, r: number[]) => F.tube(r.map((_, i) => [0, 0, -(l * i) / (r.length - 1)] as P3), r, { n: 10, sub: 2 });

/** Attache du poignet dans le repère de la main droite. */
const POIGNET: P3 = [0.040, -0.046, 0.062];
/**
 * Main droite gantée qui serre la jante. Repère : jante selon y au travers de l'origine, x vers l'extérieur du volant, z vers le conducteur.
 * La gauche en est le miroir.
 */
const gant = (F: Forge, peau: number, revers: number) => {
  const cuir = matiere(peau, 0.62), dos = matiere(revers, 0.7), lisere = matiere(0x9a2328, 0.6);
  // Main légèrement tournée autour de la jante : le dos se montre au conducteur.
  F.dans(new THREE.Matrix4().makeRotationY(-0.3), () => {
    F.de(cuir).galet([0.032, 0.090, 0.072], [0.033, 0, 0.014], [0, 0.12, 0], 0.015, 2);
    F.de(dos).galet([0.010, 0.060, 0.040], [0.0475, 0.002, 0.018], [0, 0.12, 0], 0.005, 1);
    for (let i = 0; i < 4; i++) {
      // Index en haut, auriculaire en bas : plus court et plus fin. Phalanges enroulées derrière la jante, bout revenu à l'intérieur.
      const y = 0.0345 - i * 0.0228, r = [0.0118, 0.0122, 0.0118, 0.0104][i], f = [0.97, 1, 0.98, 0.9][i];
      F.de(cuir).tube([[0.040, y, -0.008], [0.037, y, -0.028], [0.018, y, -0.040 * f], [-0.006, y, -0.038 * f], [-0.026 * f, y, -0.022], [-0.030 * f, y, 0.000], [-0.024 * f, y, 0.014]], [r, r * 1.04, r, r, r * 0.97, r * 0.92, r * 0.8], { n: 7, sub: 1 });
      F.bille(r * 0.81, [-0.024 * f, y, 0.014], [1, 1, 1], [0, 0, 0], 7);
      F.de(dos).bille(r * 1.05, [0.0445, y, -0.010], [0.8, 0.85, 1.1], [0, 0, 0], 6);
    }
  });
  // Pouce : base charnue, puis couché le long de la jante vers le haut.
  F.de(cuir).tube([[0.030, -0.016, 0.040], [0.020, 0.012, 0.041], [0.006, 0.040, 0.034], [-0.003, 0.060, 0.026], [-0.006, 0.076, 0.021]], [0.019, 0.018, 0.0145, 0.0125, 0.0102], { n: 8, sub: 2 }).bille(0.0103, [-0.006, 0.076, 0.021], [1, 1, 1], [0, 0, 0], 9);
  // Poignet et manchette à liseré rouge, dans le prolongement de l'avant-bras.
  const le = (k: number): P3 => [POIGNET[0] - 0.004 * k, POIGNET[1] + 0.030 * k, POIGNET[2] - 0.030 * k];
  F.tube([[0.031, -0.004, 0.026], le(0.6), le(-0.5)], [0.027, 0.030, 0.0435], { n: 12, sub: 2 });
  F.de(lisere).tube([le(0.12), le(-0.16)], [0.0375, 0.0405], { n: 12, sub: 1 });
};

/** Gant partagé ; clair à dos sombre par défaut, `sombre` pour le karting. */
export const geoGant = (sombre = false) => partagee(sombre ? "gantSombre" : "gant", (F) => gant(F, sombre ? 0x2c2f37 : 0xd3d6da, sombre ? 0x141519 : 0x2b2f37));
/** Avant-bras, le long de −z. */
export const geoAvantBras = (veste: number) => partagee(`avant${veste}`, (F) => { F.de(matiere(veste, 0.6)); fuseau(F, AVANT, [0.047, 0.047, 0.039, 0.031]); });

/** Au-delà, les mains restent en place et le volant glisse entre elles. */
const TENUE = 1.2;
/** Bras d'un côté (`c` : -1 gauche, 1 droite), main sur la jante de rayon `rayon`, volant tourné de `angle`, main penchée de `penche` vers le conducteur. */
export function poseBras(volant: THREE.Matrix4, rayon: number, epaule: THREE.Vector3, c: number, angle: number, penche = -0.36) {
  const t = (c > 0 ? 0.12 : Math.PI - 0.12) + Math.max(-TENUE, Math.min(TENUE, angle));
  const main = new THREE.Vector3(Math.cos(t) * rayon, Math.sin(t) * rayon, 0.012).applyMatrix4(volant), rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(penche, 0, t - (c > 0 ? 0 : Math.PI)));
  const poignet = new THREE.Vector3(c * POIGNET[0], POIGNET[1], POIGNET[2]).applyQuaternion(rotation).add(main), d = poignet.clone().sub(epaule), l = d.length(), etire = Math.max(1, l / (BRAS + AVANT - 0.01));
  // Coude : sur le cercle des deux longueurs, vers le bas et l'extérieur.
  const x = (l * l + (BRAS * etire) ** 2 - (AVANT * etire) ** 2) / (2 * l), h = Math.sqrt(Math.max(0, (BRAS * etire) ** 2 - x * x)); d.normalize();
  const vers = new THREE.Vector3(c * 0.45, -1, 0); vers.addScaledVector(d, -vers.dot(d)).normalize();
  return { main, rotation, poignet, epaule, coude: epaule.clone().addScaledVector(d, x).addScaledVector(vers, h), etire };
}

/** Longueurs de la cuisse et du tibia. */
const CUISSE = 0.44, TIBIA = 0.42;
/** Hanche, genou et cheville d'une jambe (`c` : -1 gauche, 1 droite) : talon au plancher, semelle vers la pédale, genou sous le volant. */
export function articulations(h: Habitacle, hanche: P3, c: number) {
  const H = new THREE.Vector3(...hanche), A = new THREE.Vector3(h.oeil[0] + h.pieds.x[c < 0 ? 0 : 1], h.pieds.sol + 0.095, h.pieds.z + (c < 0 ? 0.09 : 0.12));
  const d = A.clone().sub(H), l = d.length(), plafond = h.posVolant.y - 0.24, G = new THREE.Vector3(); d.normalize();
  // Genou sur le cercle des deux longueurs : il s'écarte, puis la jambe raccourcit un peu, tant qu'il touche le volant.
  for (let i = 0; i < 9; i++) {
    const k = Math.min(1.08, Math.max(i < 5 ? 0.84 : 0.84 - (i - 4) * 0.035, l / (CUISSE + TIBIA - 0.02))), a = CUISSE * k, b = TIBIA * k;
    const x = Math.min(a, (l * l + a * a - b * b) / (2 * l)), haut = Math.sqrt(Math.max(0, a * a - x * x)), vers = new THREE.Vector3(c * (0.2 + 0.13 * Math.min(i, 4)), 1, 0);
    vers.addScaledVector(d, -vers.dot(d)).normalize(); G.copy(H).addScaledVector(d, x).addScaledVector(vers, haut);
    if (G.y <= plafond) break;
  }
  return { H, G, A };
}
function jambe(F: Forge, h: Habitacle, hanche: P3, c: number) {
  const { H, G, A } = articulations(h, hanche, c), p = (u: THREE.Vector3, v: THREE.Vector3, t: number) => u.clone().lerp(v, t).toArray() as P3;
  F.de(matiere(PANTALON, 0.8)).tube([p(H, G, 0), p(H, G, 0.35), p(H, G, 0.7), p(H, G, 1)], [0.088, 0.085, 0.072, 0.061], { n: 9, sub: 1 }).bille(0.061, p(G, G, 0), [1, 1, 1], [0, 0, 0], 8);
  F.tube([p(G, A, 0), p(G, A, 0.3), p(G, A, 0.7), p(G, A, 1)], [0.059, 0.060, 0.047, 0.041], { n: 9, sub: 1 });
  // Chaussure : tige, semelle claire, bout relevé vers la pédale.
  const leve = c < 0 ? 0.45 : 0.55;
  F.dans(new THREE.Matrix4().makeRotationX(leve).setPosition(A.x, A.y, A.z), () => {
    F.de(matiere(NOIR, 0.6)).boite([0.078, 0.080, 0.105], [0, -0.032, 0.002]).galet([0.094, 0.058, 0.185], [0, -0.048, -0.105], [0.06, 0, 0], 0.026, 1);
    F.de(matiere(0xb9bdc2, 0.7)).boite([0.096, 0.014, 0.250], [0, -0.079, -0.074]);
  });
}

export class Conducteur {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  private cache = new THREE.Group();
  private bras: { epaule: THREE.Vector3; haut: THREE.Mesh; bas: THREE.Mesh; main: THREE.Mesh; cote: number }[] = [];
  private tete: THREE.Mesh;
  private rayon: number;
  private volant = new THREE.Matrix4();
  private angle = NaN;

  constructor(h: Habitacle) {
    const mat = matiereMoto(), maille = (g: THREE.BufferGeometry, p: THREE.Object3D) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
    const t = centreTete(h.oeil, h.toit), cou: P3 = [t[0], t[1] - 0.15, t[2] + 0.06], bassin: P3 = [t[0], h.siege[0] + 0.13, h.siege[1] + 0.06];
    this.tete = maille(geoCasque(), this.cache); this.tete.position.set(...t);
    // Buste modelé debout, haut de 1 : il s'étire du bassin au cou.
    const buste = maille(partagee("buste", (F) => {
      F.dans(new THREE.Matrix4().makeRotationX(-Math.PI / 2), () => F.de(matiere(VESTE, 0.6)).coque([[-0.12, -0.1, 0.1, 0.15, 3], [0.1, -0.105, 0.11, 0.158, 3], [0.45, -0.1, 0.12, 0.168, 3], [0.75, -0.095, 0.125, 0.195, 3], [0.9, -0.075, 0.09, 0.15, 3], [1, -0.055, 0.06, 0.07, 2.6]], { n: 18, sub: 3 }));
      F.sym(() => F.de(matiere(NOIR, 0.7)).tube([[0.13, 0.86, -0.1], [0.08, 0.5, -0.135], [0.1, 0.05, -0.12]], 0.022, { n: 6, sub: 2 }));
    }), this.cache);
    const axe = new THREE.Vector3(cou[0] - bassin[0], cou[1] - bassin[1], cou[2] - bassin[2]), haut = Math.max(0.3, axe.length());
    buste.position.set(...bassin); buste.scale.set(1, haut, 1); buste.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axe.normalize());
    // Jambes entières, d'un seul maillage : on les voit jusqu'aux pieds quand une portière manque.
    const F = new Forge();
    for (const c of [-1, 1]) jambe(F, h, [bassin[0] + c * 0.1, bassin[1] - 0.03, bassin[2] - 0.04], c);
    maille(F.geometrie(), this.cache);
    this.racine.add(this.cache);
    const ep = new THREE.Vector3(...bassin).lerp(new THREE.Vector3(...cou), 0.8);
    for (const c of [-1, 1]) this.bras.push({
      cote: c, epaule: new THREE.Vector3(ep.x + c * 0.18, ep.y, ep.z),
      haut: maille(partagee("bras", (F) => { F.de(matiere(VESTE, 0.6)); fuseau(F, BRAS, [0.066, 0.06, 0.052, 0.047]); F.bille(0.066, [0, 0, 0], [1, 1, 1], [0, 0, 0], 8).bille(0.047, [0, 0, -BRAS], [1, 1, 1], [0, 0, 0], 8); }), this.racine),
      bas: maille(geoAvantBras(VESTE), this.racine),
      main: maille(geoGant(), this.racine),
    });
    for (const b of this.bras) b.main.scale.x = b.cote;
    h.volant.computeBoundingBox(); this.rayon = h.volant.boundingBox!.max.x - 0.012;
    this.volant.makeRotationX(-h.inclVolant).setPosition(h.posVolant);
    this.tenir(0, false);
  }

  /** Mains au volant tourné de `angle` ; en vue intérieure, seuls les bras restent visibles. */
  tenir(angle: number, interieur: boolean) {
    this.cache.visible = !interieur;
    const a = Math.max(-TENUE, Math.min(TENUE, angle)), Z = new THREE.Vector3(0, 0, -1);
    if (Math.abs(a - this.angle) < 0.004) return;
    this.angle = a; this.tete.rotation.set(0, a * 0.18, 0);
    for (const b of this.bras) {
      const p = poseBras(this.volant, this.rayon, b.epaule, b.cote, a);
      b.main.position.copy(p.main); b.main.quaternion.copy(p.rotation);
      b.haut.position.copy(b.epaule); b.haut.quaternion.setFromUnitVectors(Z, p.coude.clone().sub(b.epaule).normalize()); b.haut.scale.z = p.etire;
      b.bas.position.copy(p.coude); b.bas.quaternion.setFromUnitVectors(Z, p.poignet.clone().sub(p.coude).normalize()); b.bas.scale.z = p.etire;
    }
  }
}

const VESTES = [0x2d4f7f, 0x7a2f2c, 0x3b4a3c, 0x8a8f96, 0x24262c, 0xb08a4a];
const PEAUX = [0xe8bd9a, 0xd9a67e, 0xf0cbaa, 0xb07a52, 0x7d4f33, 0xc99268, 0x5b3926], CHEVEUX = [0x1c1714, 0x3a281b, 0x6a4527, 0xb98d4f, 0x9d9b97, 0x7c3a20];
const hasard = (graine: number, n: number) => ((Math.imul(graine + 1, 0x9e3779b1) ^ Math.imul(n + 3, 0x85ebca6b)) >>> 7) & 0xffff;
/** Peau d'un occupant : la même pour le visage et les mains. */
export const peauDe = (graine: number) => PEAUX[hasard(graine, 1) % PEAUX.length];
/** Cheveux vraisemblables : bruns à noirs sur une peau foncée (ou gris), toutes les teintes sinon. */
const poilDe = (graine: number) => { const r = hasard(graine, 2), p = hasard(graine, 1) % PEAUX.length; return p === 3 || p === 4 || p === 6 ? [CHEVEUX[0], CHEVEUX[0], CHEVEUX[1], CHEVEUX[4]][r % 4] : CHEVEUX[r % CHEVEUX.length]; };
/** Tête d'un occupant de la circulation : peau, coiffure (courte, longue, chignon, casquette, chauve et barbu), lunettes selon `graine`. */
export function teteTrafic(so: Soupe, x: number, y: number, z: number, graine: number) {
  const h = (n: number) => hasard(graine, n), peau = peauDe(graine), poil = poilDe(graine), genre = h(3) % 6;
  const mettre = (g: THREE.BufferGeometry, m: number, c: number, dx = 0, dy = 0, dz = 0) => so.geo(g, m, c, new THREE.Matrix4().makeTranslation(x + dx, y + dy, z + dz));
  const boule = (rx: number, ry: number, rz: number, w = 8, n = 6, haut = Math.PI) => new THREE.SphereGeometry(1, w, n, 0, Math.PI * 2, 0, haut).scale(rx, ry, rz);
  // Crâne resserré vers le menton, d'une pièce.
  const crane = boule(0.079, 0.120, 0.095, 12, 9), P = crane.getAttribute("position"); for (let i = 0; i < P.count; i++) { const b = Math.max(0, -0.015 - P.getY(i)) / 0.1; P.setX(i, P.getX(i) * (1 - 0.2 * b * b)); if (P.getZ(i) > 0) P.setZ(i, P.getZ(i) * (1 - 0.35 * b)); } crane.computeVertexNormals();
  mettre(crane, M.TISSU, peau); mettre(new THREE.CylinderGeometry(0.046, 0.056, 0.12, 8, 1, true), M.TISSU, peau, 0, -0.13, 0.016);
  mettre(boule(0.012, 0.022, 0.018, 5, 4), M.TISSU, peau, 0, -0.018, -0.094); mettre(boule(0.022, 0.005, 0.007, 5, 3), M.TISSU, new THREE.Color(peau).lerp(new THREE.Color(0x8c3a34), 0.5).getHex(), 0, -0.060, -0.083);
  const soleil = h(4) % 4 === 0, vue = h(4) % 4 === 1;
  for (const s of [-1, 1]) {
    mettre(boule(0.012, 0.024, 0.016, 5, 4), M.TISSU, peau, s * 0.08, -0.008, 0.008);
    if (soleil) mettre(boule(0.03, 0.023, 0.012, 7, 4), M.LAQUE, 0x0b0c0f, s * 0.034, 0.014, -0.087);
    else { mettre(boule(0.012, 0.009, 0.006, 5, 4), M.TISSU, 0x15110f, s * 0.032, 0.013, -0.0875); mettre(boule(0.02, 0.005, 0.008, 5, 3), M.TISSU, poil, s * 0.033, 0.034, -0.086); }
    if (vue) mettre(new THREE.TorusGeometry(0.024, 0.003, 3, 10), M.LAQUE, 0x17181c, s * 0.033, 0.012, -0.095);
    if (soleil || vue) mettre(new THREE.BoxGeometry(0.004, 0.006, 0.09), M.LAQUE, 0x17181c, s * 0.076, 0.014, -0.045);
  }
  // Chevelure inclinée vers l'arrière : front dégagé, nuque couverte ; longue, elle tombe derrière les oreilles.
  const calotte = () => boule(0.0885, 0.116, 0.108, 12, 6, 1.6).rotateX(0.5), longue = genre === 1 || genre === 2;
  if (genre === 4) { mettre(boule(0.092, 0.094, 0.107, 12, 4, 1.57), M.TISSU, VESTES[h(5) % 6], 0, 0.038, 0.004); mettre(boule(0.066, 0.008, 0.066, 8, 4), M.TISSU, VESTES[h(5) % 6], 0, 0.043, -0.112); mettre(boule(0.083, 0.075, 0.062, 8, 5), M.TISSU, poil, 0, 0.004, 0.048); }
  else if (genre !== 5) mettre(calotte(), M.TISSU, poil, 0, 0.018, 0.008);
  else mettre(boule(0.062, 0.046, 0.054, 8, 5), M.TISSU, poil, 0, -0.080, -0.034); // chauve et barbu
  if (longue) mettre(boule(0.084, 0.155, 0.046, 9, 6), M.TISSU, poil, 0, -0.065, 0.066);
  if (genre === 3) mettre(boule(0.042, 0.042, 0.040, 7, 5), M.TISSU, poil, 0, 0.065, 0.115);
}
/** Casque intégral blanc à écran noir d'un autre joueur, en version légère. */
function casqueTrafic(so: Soupe, x: number, y: number, z: number) {
  const mettre = (g: THREE.BufferGeometry, m: number, c: number, dy = 0, dz = 0) => so.geo(g, m, c, new THREE.Matrix4().makeTranslation(x, y + dy, z + dz));
  mettre(new THREE.SphereGeometry(1, 16, 12).scale(0.118, 0.138, 0.136), M.LAQUE, 0xf4f5f6, 0.01, 0.008);
  mettre(new THREE.SphereGeometry(1, 14, 8).scale(0.104, 0.062, 0.110), M.LAQUE, 0xf4f5f6, -0.072, -0.022);
  // Écran : une bande de la même sphère, à peine plus grande, tournée vers l'avant.
  mettre(new THREE.SphereGeometry(1, 14, 4, Math.PI * 1.5 - 1.15, 2.3, 1.22, 0.56).scale(0.126, 0.146, 0.146), M.LAQUE, 0x08090c, 0.01, 0.008);
  mettre(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10, 1, true), M.TISSU, 0xe6e8ea, -0.15, 0.016);
}
/** Conducteur simplifié de la circulation, fondu dans la caisse : aucun appel de dessin de plus. `accompagne` : quelqu'un à côté, mains sur les genoux. `casque` : un autre joueur, en combinaison et casque blancs. */
export function conducteurTrafic(so: Soupe, ca: Caisse, teinte: number, accompagne = false, casque = false) {
  const { c, m, carene } = ca, x = -Math.min(0.4, m.l * 0.205), z = c.zHaut + 0.3;
  // Découverte, la caisse s'arrête à la ceinture : rien au-dessus de la tête, sinon on l'enfouirait sous la tôle.
  const decouvert = ca.t.corps === "cabriolet" || ca.t.corps === "barquette", toit = decouvert ? 99 : carene.surDessus(Math.min(z + 0.07, c.zAr - 0.06), Math.abs(x) + 0.08, new THREE.Vector3()).y;
  const t = centreTete([x, Math.min(m.h - (decouvert ? 0.17 : 0.23), carene.haut(c.zHaut) + 0.36), z], toit);
  const pose = (px: number, py: number, pz: number, rx = 0) => new THREE.Matrix4().makeRotationX(rx).setPosition(px, py, pz);
  const tour = (pts: [number, number][], n: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const membre = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, coul: number) => so.geo(new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 6, 1, true), M.TISSU, coul,
    new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
  const occupant = (cote: number, graine: number, conduit: boolean) => {
    // Chacun sa taille et sa carrure ; manches courtes pour deux sur trois.
    const veste = casque ? 0xe6e8ea : VESTES[hasard(graine, 6) % VESTES.length], peau = casque ? 0xd3d6da : peauDe(graine), nu = !casque && hasard(graine, 7) % 3 > 0, k = 0.92 + (hasard(graine, 8) % 9) / 100, X = cote * t[0], Y = t[1] - (conduit ? 0 : (hasard(graine, 9) % 5) * 0.012), Z = t[2] + (conduit ? 0 : 0.05);
    if (casque) casqueTrafic(so, X, Y, Z - 0.01); else teteTrafic(so, X, Y, Z - 0.01, graine);
    // Buste aux épaules rondes, jusqu'au cou.
    so.geo(tour([[0.14, -0.6], [0.158, -0.42], [0.172, -0.29], [0.15, -0.215], [0.07, -0.165], [0.055, -0.13]], 10).scale(1.16 * k, 1, 0.68), M.TISSU, veste, pose(X, Y, Z + 0.03, -0.14));
    for (const s of [-1, 1]) {
      const V = (px: number, py: number, pz: number) => new THREE.Vector3(X + s * px * k, Y + py, Z + pz), coude = conduit ? V(0.215, -0.47, -0.12) : V(0.205, -0.50, -0.03), main = conduit ? V(0.15, -0.37, -0.37) : V(0.10, -0.58, -0.25);
      membre(V(0.17, -0.26, 0.06), coude, 0.062, 0.048, veste); membre(coude, main, 0.046, 0.032, nu ? peau : veste);
      so.geo(new THREE.SphereGeometry(0.049, 6, 4), M.TISSU, veste, pose(coude.x, coude.y, coude.z));
      so.geo(new THREE.BoxGeometry(0.05, 0.08, 0.06), M.TISSU, peau, conduit ? pose(X + s * 0.155, Y - 0.37, Z - 0.4) : pose(main.x, main.y, main.z - 0.02, 1.2));
    }
    so.geo(new THREE.BoxGeometry(0.44, 0.6, 0.1), M.TISSU, NOIR, pose(X, t[1] - 0.36, t[2] + 0.24, 0.2));
  };
  occupant(1, teinte, true); so.geo(new THREE.TorusGeometry(0.165, 0.013, 4, 12), M.PLASTIQUE, NOIR, pose(t[0], t[1] - 0.375, t[2] - 0.41, -0.36));
  if (accompagne) occupant(-1, (teinte + 11) * 7919, false);
}
