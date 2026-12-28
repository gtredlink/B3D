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
export const POIGNET: P3 = [0.038, -0.030, 0.042];
/**
 * Main droite gantée qui serre la jante. Repère : jante selon y au travers de l'origine, x vers l'extérieur du volant, z vers le conducteur.
 * La gauche en est le miroir. Les doigts passent derrière la jante et s'y arrêtent : rien ne revient côté conducteur.
 */
const gant = (F: Forge, peau: number, revers: number) => {
  const cuir = matiere(peau, 0.62), dos = matiere(revers, 0.7);
  // Doigts : quatre boudins jointifs en arc autour de la jante, index en haut, auriculaire plus fin.
  for (let i = 0; i < 4; i++) {
    const y = 0.030 - i * 0.020, r = [0.0112, 0.0115, 0.011, 0.0098][i];
    F.de(cuir).tube([0.05, 0.6, 1.2, 1.75].map((t) => [Math.cos(t) * 0.027 - y * y * 2.8, y, -Math.sin(t) * 0.027] as P3), [r, r, r * 0.95, r * 0.8], { n: 6, sub: 1 });
  }
  // Paume et dos de main d'une pièce, sur le quart extérieur avant ; la plaque sombre marque le dos.
  F.de(cuir).galet([0.022, 0.084, 0.046], [0.025, -0.001, 0.010], [0, -0.55, 0], 0.01, 1);
  F.de(dos).galet([0.007, 0.052, 0.018], [0.0345, 0, 0.016], [0, -0.55, 0], 0.004, 1);
  // Pouce posé sur le dessus de la jante, vers l'intérieur.
  F.de(cuir).tube([[0.026, -0.022, 0.026], [0.012, -0.004, 0.028], [0.001, 0.013, 0.025], [-0.005, 0.029, 0.020]], [0.015, 0.012, 0.011, 0.0095], { n: 6, sub: 1 }).bille(0.0095, [-0.005, 0.029, 0.020], [1, 1, 1], [0, 0, 0], 6);
  // Talon de la main jusqu'à la rotule du poignet : la manchette, elle, suit l'avant-bras.
  F.tube([[0.024, -0.012, 0.016], POIGNET], [0.022, 0.025], { n: 8, sub: 1 }).bille(0.025, POIGNET, [1, 1, 1], [0, 0, 0], 8);
};
/** Gant partagé ; clair à dos sombre par défaut, `sombre` pour le karting. */
export const geoGant = (sombre = false) => partagee(sombre ? "gantSombre" : "gant", (F) => gant(F, sombre ? 0x2c2f37 : 0xd3d6da, sombre ? 0x141519 : 0x2b2f37));
/** Avant-bras terminé par la manchette du gant, le long de −z. */
export const geoAvantBras = (veste: number, sombre = false, long = AVANT) => partagee(`avant${veste}-${sombre}-${long}`, (F) => {
  F.de(matiere(veste, 0.6)); fuseau(F, long - 0.02, [0.037, 0.035, 0.029, 0.025]);
  F.de(matiere(sombre ? 0x2c2f37 : 0xd3d6da, 0.62)).tube([[0, 0, -(long - 0.066)], [0, 0, -(long - 0.004)]], [0.032, 0.027], { n: 10, sub: 1 });
  if (!sombre) F.de(matiere(0x9a2328, 0.6)).tube([[0, 0, -(long - 0.064)], [0, 0, -(long - 0.052)]], [0.033, 0.0315], { n: 10, sub: 1 });
});

/** Angle maximal affiché du volant : au-delà, des bras tenant 9 h 15 ne suivent plus. */
export const ANGLE_VOLANT = 2.1;
/** Angle affiché du volant pour des roues braquées de `braquage` : démultiplié de 6 au centre, adouci vers les butées. L'aspect seulement. */
export const angleVolant = (braquage: number) => -ANGLE_VOLANT * Math.tanh((6 * braquage) / ANGLE_VOLANT);

/** Bras d'un côté (`c` : -1 gauche, 1 droite), mains à 9 h 15 sur la jante de rayon `rayon`, volant tourné de `angle`. */
export function poseBras(volant: THREE.Matrix4, rayon: number, repos: THREE.Vector3, c: number, angle: number) {
  const tour = volant.clone().multiply(new THREE.Matrix4().makeRotationZ(angle));
  const main = new THREE.Vector3(c * rayon, 0, 0).applyMatrix4(tour), rotation = new THREE.Quaternion().setFromRotationMatrix(tour);
  const poignet = new THREE.Vector3(c * POIGNET[0], POIGNET[1], POIGNET[2]).applyQuaternion(rotation).add(main);
  // `u` : la main monte, son bras passe par-dessus ; `w` : elle descend, son bras passe dessous.
  const lisse = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  const u = lisse((c * angle) / ANGLE_VOLANT), w = lisse((-c * angle) / ANGLE_VOLANT), k = CROISE;
  const epaule = new THREE.Vector3(repos.x + c * (k.dessus[0] * u + k.dessous[0] * w), repos.y + k.dessus[1] * u + k.dessous[1] * w, repos.z + k.dessus[2] * u + k.dessous[2] * w);
  // Bras trop court : l'épaule suit la main, comme on décolle le dos du siège.
  const vise = poignet.clone().sub(epaule); epaule.addScaledVector(vise.normalize(), Math.max(0, Math.min(0.1, poignet.distanceTo(epaule) - (BRAS + AVANT - 0.01))));
  const d = poignet.clone().sub(epaule), l = d.length(), etire = Math.max(1, l / (BRAS + AVANT - 0.01));
  // Coude : sur le cercle des deux longueurs, vers le bas et l'extérieur.
  const x = (l * l + (BRAS * etire) ** 2 - (AVANT * etire) ** 2) / (2 * l), h = Math.sqrt(Math.max(0, (BRAS * etire) ** 2 - x * x)); d.normalize();
  const vers = new THREE.Vector3(c * (0.45 + k.dessus[3] * u + k.dessous[3] * w), -1 + k.dessus[4] * u + k.dessous[4] * w, k.dessus[5] * u + k.dessous[5] * w);
  vers.addScaledVector(d, -vers.dot(d)).normalize();
  const coude = epaule.clone().addScaledVector(d, x).addScaledVector(vers, h);
  return { main, rotation, poignet, coude, epaule, etire };
}
/** Croisement des bras : déplacement de l'épaule (x vers l'extérieur, y, z) et du coude (idem), bras de dessus et de dessous. */
const CROISE = { dessus: [0.05, -0.04, 0.02, 0.35, -0.2, 0], dessous: [-0.06, 0.06, 0.06, 1.2, 1.2, -1.2] };

/** Épaules et cou du conducteur de cet habitacle, et repère de son volant. */
export function poste(h: Habitacle) {
  const t = centreTete(h.oeil, h.toit), cou: P3 = [t[0], t[1] - 0.15, t[2] + 0.06], bassin: P3 = [t[0], h.siege[0] + 0.13, h.siege[1] + 0.06];
  const ep = new THREE.Vector3(...bassin).lerp(new THREE.Vector3(...cou), 0.8);
  return { t, cou, bassin, epaules: [-1, 1].map((c) => new THREE.Vector3(ep.x + c * 0.18, ep.y, ep.z)), volant: new THREE.Matrix4().makeRotationX(-h.inclVolant).setPosition(h.posVolant) };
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
  racine = new THREE.Group();
  private cache = new THREE.Group();
  private bras: { epaule: THREE.Vector3; haut: THREE.Mesh; bas: THREE.Mesh; main: THREE.Mesh; cote: number }[] = [];
  private tete: THREE.Mesh;
  private rayon: number;
  private volant = new THREE.Matrix4();
  private angle = NaN;

  constructor(h: Habitacle) {
    const mat = matiereMoto(), maille = (g: THREE.BufferGeometry, p: THREE.Object3D) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
    const { t, cou, bassin, epaules, volant } = poste(h);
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
    for (const c of [-1, 1]) this.bras.push({
      cote: c, epaule: epaules[(c + 1) / 2],
      haut: maille(partagee("bras", (F) => { F.de(matiere(VESTE, 0.6)); fuseau(F, BRAS, [0.056, 0.049, 0.042, 0.037]); F.bille(0.056, [0, 0, 0], [1, 1, 1], [0, 0, 0], 8).bille(0.037, [0, 0, -BRAS], [1, 1, 1], [0, 0, 0], 8); }), this.racine),
      bas: maille(geoAvantBras(VESTE), this.racine),
      main: maille(geoGant(), this.racine),
    });
    for (const b of this.bras) b.main.scale.x = b.cote;
    this.rayon = h.jante; this.volant = volant;
    this.tenir(0, false);
  }

  /** Mains au volant tourné de `angle` ; en vue intérieure, seuls les bras restent visibles. */
  tenir(angle: number, interieur: boolean) {
    this.cache.visible = !interieur;
    if (Math.abs(angle - this.angle) < 0.004) return;
    this.angle = angle; this.tete.rotation.set(0, angle * 0.11, 0);
    const Z = new THREE.Vector3(0, 0, -1);
    for (const b of this.bras) {
      const p = poseBras(this.volant, this.rayon, b.epaule, b.cote, angle);
      b.main.position.copy(p.main); b.main.quaternion.copy(p.rotation);
      b.haut.position.copy(p.epaule); b.haut.quaternion.setFromUnitVectors(Z, p.coude.clone().sub(p.epaule).normalize()); b.haut.scale.z = p.etire;
      b.bas.position.copy(p.coude); b.bas.quaternion.setFromUnitVectors(Z, p.poignet.clone().sub(p.coude).normalize()); b.bas.scale.z = p.etire;
    }
  }
}

const VESTES = [0x2d4f7f, 0x7a2f2c, 0x3b4a3c, 0x8a8f96, 0x24262c, 0xb08a4a];
const PEAUX = [0xe8bd9a, 0xd9a67e, 0xf0cbaa, 0xb07a52, 0x7d4f33, 0xc99268, 0x5b3926], CHEVEUX = [0x1c1714, 0x3a281b, 0x6a4527, 0xb98d4f, 0x9d9b97, 0x7c3a20];
/** Tête d'un conducteur de la circulation : peau, coiffure (courte, longue, chignon, casquette, chauve et barbu), lunettes selon `graine`. */
export function teteTrafic(so: Soupe, x: number, y: number, z: number, graine: number) {
  const h = (n: number) => ((Math.imul(graine + 1, 0x9e3779b1) ^ Math.imul(n + 3, 0x85ebca6b)) >>> 7) & 0xffff, peau = PEAUX[h(1) % 7], poil = CHEVEUX[h(2) % 6], genre = h(3) % 6;
  const mettre = (g: THREE.BufferGeometry, m: number, c: number, dx = 0, dy = 0, dz = 0, rx = 0) => so.geo(g, m, c, new THREE.Matrix4().makeRotationX(rx).setPosition(x + dx, y + dy, z + dz));
  const boule = (rx: number, ry: number, rz: number, w = 8, n = 6, haut = Math.PI) => new THREE.SphereGeometry(1, w, n, 0, Math.PI * 2, 0, haut).scale(rx, ry, rz);
  mettre(boule(0.079, 0.116, 0.094, 14, 10), M.TISSU, peau); mettre(boule(0.054, 0.05, 0.05), M.TISSU, peau, 0, -0.068, -0.034); mettre(new THREE.CylinderGeometry(0.048, 0.054, 0.12, 9), M.TISSU, peau, 0, -0.13, 0.014);
  mettre(boule(0.013, 0.022, 0.02, 6, 5), M.TISSU, peau, 0, -0.018, -0.096); mettre(boule(0.025, 0.006, 0.008, 6, 4), M.TISSU, 0x8c4a40, 0, -0.057, -0.084);
  const soleil = h(4) % 4 === 0, vue = h(4) % 4 === 1;
  for (const s of [-1, 1]) {
    mettre(boule(0.012, 0.024, 0.016, 6, 5), M.TISSU, peau, s * 0.08, -0.008, 0.004);
    if (soleil) mettre(boule(0.03, 0.023, 0.012), M.LAQUE, 0x0b0c0f, s * 0.034, 0.014, -0.087);
    else { mettre(boule(0.012, 0.009, 0.006, 6, 4), M.TISSU, 0x15110f, s * 0.032, 0.013, -0.0865); mettre(boule(0.02, 0.005, 0.008, 6, 4), M.TISSU, poil, s * 0.033, 0.034, -0.085); }
    if (vue) mettre(new THREE.TorusGeometry(0.024, 0.003, 4, 12), M.LAQUE, 0x17181c, s * 0.033, 0.012, -0.094);
    if (soleil || vue) mettre(new THREE.BoxGeometry(0.004, 0.006, 0.09), M.LAQUE, 0x17181c, s * 0.074, 0.014, -0.045);
  }
  if (genre === 4) { mettre(boule(0.092, 0.092, 0.106, 14, 5, 1.57), M.TISSU, VESTES[h(5) % 6], 0, 0.036, 0.004); mettre(boule(0.068, 0.009, 0.07), M.TISSU, VESTES[h(5) % 6], 0, 0.042, -0.11); }
  else if (genre !== 5) mettre(boule(0.088, 0.109, 0.102, 14, 6, 1.4), M.TISSU, poil, 0, 0.017, 0.012);
  if (genre === 5) mettre(boule(0.066, 0.048, 0.056), M.TISSU, poil, 0, -0.082, -0.036); // chauve et barbu
  else mettre(boule(0.083, genre === 1 || genre === 2 ? 0.17 : 0.082, 0.062, 10, 8), M.TISSU, poil, 0, genre === 1 || genre === 2 ? -0.075 : 0.004, 0.05);
  if (genre === 3) mettre(boule(0.044, 0.044, 0.044), M.TISSU, poil, 0, 0.06, 0.112);
}
/** Conducteur simplifié de la circulation, fondu dans la caisse : aucun appel de dessin de plus. */
export function conducteurTrafic(so: Soupe, ca: Caisse, teinte: number) {
  const { c, m, carene } = ca, x = -Math.min(0.4, m.l * 0.205), z = c.zHaut + 0.3, veste = VESTES[teinte % VESTES.length];
  const toit = carene.surDessus(Math.min(z + 0.07, c.zAr - 0.06), Math.abs(x) + 0.08, new THREE.Vector3()).y, t = centreTete([x, Math.min(m.h - 0.23, carene.haut(c.zHaut) + 0.36), z], toit);
  const pose = (px: number, py: number, pz: number, rx = 0) => new THREE.Matrix4().makeRotationX(rx).setPosition(px, py, pz);
  const tour = (pts: [number, number][], n: number, debut = 0, arc = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n, debut, arc);
  teteTrafic(so, t[0], t[1], t[2] - 0.01, teinte);
  // Buste aux épaules rondes, jusqu'au cou.
  so.geo(tour([[0.14, -0.6], [0.158, -0.42], [0.172, -0.29], [0.15, -0.215], [0.07, -0.165], [0.055, -0.1]], 10).scale(1.16, 1, 0.68), M.TISSU, veste, pose(t[0], t[1], t[2] + 0.03, -0.14));
  const membre = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => so.geo(new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 6), M.TISSU, veste,
    new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
  for (const s of [-1, 1]) {
    const V = (px: number, py: number, pz: number) => new THREE.Vector3(t[0] + s * px, t[1] + py, t[2] + pz), coude = V(0.215, -0.47, -0.12);
    membre(V(0.17, -0.26, 0.06), coude, 0.062, 0.048); membre(coude, V(0.15, -0.37, -0.37), 0.048, 0.034);
    so.geo(new THREE.SphereGeometry(0.05, 6, 4), M.TISSU, veste, pose(coude.x, coude.y, coude.z));
    so.geo(new THREE.BoxGeometry(0.05, 0.08, 0.06), M.TISSU, PEAUX[(((Math.imul(teinte + 1, 0x9e3779b1) ^ Math.imul(4, 0x85ebca6b)) >>> 7) & 0xffff) % 7], pose(t[0] + s * 0.155, t[1] - 0.37, t[2] - 0.4));
  }
  so.geo(new THREE.TorusGeometry(0.165, 0.013, 4, 12), M.PLASTIQUE, NOIR, pose(t[0], t[1] - 0.375, t[2] - 0.41, -0.36));
  so.geo(new THREE.BoxGeometry(0.44, 0.6, 0.1), M.TISSU, NOIR, pose(t[0], t[1] - 0.36, t[2] + 0.24, 0.2));
}
