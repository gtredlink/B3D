// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Moto de la circulation : le vrai modèle du catalogue, figé en quelques maillages partagés, pilote compris. */
import { geoStop } from "./feuxStop.ts";
import * as THREE from "three";
import { alleger, porterLegere, suivreLegere } from "./ombreLegere.ts";
import { APPEL_HALO, CircuitFeux, CLIGNO_ALLUME, FEU_MORT, FEU_MOTO, geoHalos, HALO, HALO_MOTO, STOP, STOP_HALO, vestirFeux } from "./autoMatieres.ts";
import { Froisseur, profondeurChoc } from "./autoFroissage.ts";
import { ModeleMoto } from "./modeleMoto.ts";
import { matiereMoto, verreMoto } from "./motoFormes.ts";
import { fondre } from "./motoFondue.ts";
import { tubes } from "./motoFroissage.ts";
import { ovaliser, plat, PliFourche, reculRoue, torsion, voile } from "./motoPli.ts";
import { type FicheMoto, MOTOS } from "./motos.ts";
import { creerOmbreUsager } from "./ombres.ts";
import { Moto } from "./physique/moto.ts";
import { motoPolice } from "./voituresPolice.ts";

const VESTES = [0x2d4f7f, 0x24262c, 0x7a2f2c, 0x3b4a3c, 0x8a8f96];
const PEINTURES = [0, 0x20242c, 0x9c2832, 0xe8eaed, 0x2f5f9a]; // 0 : la couleur du catalogue

interface Figee {
  caisse: THREE.BufferGeometry; pilote: THREE.BufferGeometry; verre: THREE.BufferGeometry | null;
  roues: { geo: THREE.BufferGeometry; y: number; z: number }[];
  feu: THREE.BufferGeometry; halo: THREE.BufferGeometry; eclat: THREE.BufferGeometry; /** Lumière sur la route. */ tache: THREE.BufferGeometry; lueur: THREE.BufferGeometry; clignos: THREE.BufferGeometry[]; couleur: number; veste: number; r: number;
  /** Index allégés pour l'ombre : caisse, pilote, roues avant et arrière. */
  ombres: Uint32Array[];
  /** Fourche seule, droite, et ce qu'il en faut cacher dans la caisse : ne sert qu'aux motos accidentées. */
  avant: { geo: THREE.BufferGeometry; bas: number; plages: [number, number][]; repere: THREE.Matrix4; L: number; jeu: number; rayon: number };
}
const figees = new Map<string, Figee>();

const CASQUES = [0x1b1d22, 0xb92f2a, 0xd9dbde, 0x274a8c, 0xe08a1e, 0x5b626b, 0x2f6b4a];
const rangTeinte = (f: FicheMoto, teinte: number) => (teinte % 2 ? 1 + ((f.masse | 0) % 4) : 0), ficheMoto = (id: string) => motoPolice(id) ?? MOTOS.find((m) => m.id === id)!, cleMoto = (f: FicheMoto, teinte: number) => `${f.id}-${rangTeinte(f, teinte)}`;
/** Motos d'exposition venues de l'usine, prises une seule fois. */
const expos = new Map<string, Figee>();
// Guichet de l'usine (`usine.ts`)
export const fabriquerMoto = (id: string, teinte: number): unknown => batir(ficheMoto(id), teinte);
export const motoPrete = (id: string, teinte: number, expo: boolean) => figees.has(cleMoto(ficheMoto(id), teinte)) || (expo && expos.has(id));
export function deposerMoto(o: unknown, id: string, teinte: number, expo: boolean) { if (expo) expos.set(id, o as Figee); else figees.set(cleMoto(ficheMoto(id), teinte), o as Figee); }
function figer(f: FicheMoto, teinte: number, garder = true): Figee {
  const cle = cleMoto(f, teinte), deja = figees.get(cle); if (deja) return deja;
  if (!garder) { const e = expos.get(f.id); if (e) { expos.delete(f.id); return e; } return batir(f, teinte); }
  const r = batir(f, teinte); figees.set(cle, r); return r;
}
function batir(f: FicheMoto, teinte: number): Figee {
  const k = rangTeinte(f, teinte);
  const V = f.visuel, veste = V.uniforme ? V.piloteCouleur! : VESTES[k], couleur = PEINTURES[k] || f.visuel.couleur, fiche = { ...f, visuel: { ...f.visuel, couleur, piloteCouleur: veste, casque: V.uniforme ? V.casque : CASQUES[(k + (f.masse | 0)) % CASQUES.length] } };
  const modele = new ModeleMoto(fiche), m = new Moto(fiche);
  m.x = m.z = m.cap = 0; m.y = f.cgHauteur; m.u = 16; // en route : les pieds sont sur les repose-pieds
  modele.suivre(m, false, false); modele.racine.updateMatrixWorld(true);
  const dz = (f.cgArriere - (f.empattement - f.cgArriere)) / 2, { roues, pilote, feuStop, fourche, bas, L, jeu } = modele.pourTrafic();
  const caisse: THREE.Mesh[] = [], verre: THREE.Mesh[] = [];
  modele.racine.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || roues.includes(o) || o === pilote || o === feuStop || o.userData.halo) return;
    (o.material === verreMoto() ? verre : caisse).push(o);
  });
  const lieu = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).add(new THREE.Vector3(0, 0, -dz)), stop = lieu(feuStop), avant = lieu(roues[0]);
  const point = (x: number, y: number, z: number) => { const g = new THREE.SphereGeometry(0.03, 8, 6).translate(x, y, z).toNonIndexed(); g.userData.partage = true; return g; };
  const deux = (s: number) => { const a = point(s * 0.17, stop.y - 0.03, stop.z - 0.02), b = point(s * 0.19, 0.86, avant.z + 0.2), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([...a.getAttribute("position").array, ...b.getAttribute("position").array], 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute([...a.getAttribute("normal").array, ...b.getAttribute("normal").array], 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count * 3).fill(1), 3)); g.userData.partage = true; return g; };
  const feu = fondre([feuStop], dz); const cf = feu.getAttribute("color") as THREE.BufferAttribute; for (let i = 0; i < cf.count; i++) cf.setXYZ(i, 0.55, 0.012, 0.015);
  const lueur = geoHalos([new THREE.Vector3(0, 0.9, avant.z - 0.02)], [], null); lueur.userData.partage = true;
  const halo = geoHalos([], [stop.clone().add(new THREE.Vector3(0, 0, 0.05))], null), tache = geoHalos([], [], avant.z - f.rayonAvant); const eclat = geoStop([stop.clone().add(new THREE.Vector3(0, 0, 0.05))]); halo.userData.partage = tache.userData.partage = eclat.userData.partage = true;
  // Tubes et bas de fourche : rangés à part dans leur repère, retrouvés dans la caisse par leur rang.
  const plages: [number, number][] = [], src: [THREE.BufferGeometry, number, number][] = []; let rang = 0;
  for (const o of caisse) {
    const n = o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute("position").count;
    if (o === bas) { plages.push([rang, n]); src.push([o.geometry, 0, n]); }
    if (o === fourche) for (const i of [...tubes(o.geometry)].sort((a, b) => a - b)) { const d = plages.at(-1); if (d && d[0] + d[1] === rang + i) { d[1]++; src.at(-1)![2]++; } else { plages.push([rang + i, 1]); src.push([o.geometry, i, 1]); } }
    rang += n;
  }
  src.sort((a, b) => Number(a[0] === bas.geometry) - Number(b[0] === bas.geometry));
  const fg = new THREE.BufferGeometry(); let debutBas = 0;
  for (const nom of ["position", "normal", "color", "aMat"]) { const t: number[] = []; let k = 3; for (const [g, d, n] of src) { const a = g.getAttribute(nom); k = a.itemSize; if (g === bas.geometry) debutBas = t.length / k; for (let i = d * k; i < (d + n) * k; i++) t.push(a.array[i]); } fg.setAttribute(nom, new THREE.Float32BufferAttribute(t, k)); }
  { const a = fg.getAttribute("position"); for (let i = debutBas; i < a.count; i++) a.setY(i, a.getY(i) - L); }
  const r: Omit<Figee, "ombres"> = {
    avant: { geo: fg, bas: debutBas, plages, repere: new THREE.Matrix4().makeTranslation(0, 0, -dz).multiply(fourche.matrixWorld), L, jeu: jeu(), rayon: f.rayonAvant },
    caisse: fondre(caisse, dz), pilote: fondre([pilote], dz), verre: verre.length ? fondre(verre, dz) : null,
    roues: roues.map((o) => { const p = lieu(o), g = fondre([o], dz).translate(-p.x, -p.y, -p.z); g.userData.partage = true; return { geo: g, y: p.y, z: p.z }; }),
    feu, halo, eclat, tache, lueur, clignos: [deux(-1), deux(1)], couleur, veste, r: f.rayonArriere,
  };
  return { ...r, ombres: [r.caisse, r.pilote, r.roues[0].geo, r.roues[1].geo].map((g) => alleger(g)) };
}

export class ModeleMotoUsager {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  readonly av: number; readonly ar: number; readonly couleur: number; readonly veste: number;
  readonly moto = true;
  endommage = false; fume = false;
  private rayon: number;
  private penche = new THREE.Group();
  private corps: THREE.Mesh; private pilote: THREE.Mesh; private feu: THREE.Mesh;
  private roues: THREE.Mesh[]; private clignos: THREE.Mesh[];
  private tole: Froisseur | null = null;
  private halo: THREE.Mesh; private eclat: THREE.Mesh; private tache: THREE.Mesh; private lueur: THREE.Mesh; private circuit = new CircuitFeux();
  private source: Figee["avant"]; private avant: THREE.Mesh | null = null; private choc = 0; private axe: THREE.Vector3; private roueDroite: THREE.BufferGeometry;
  private angle = 0; private capAvant = NaN; private cote = 1;

  private appel: THREE.Mesh | null = null;
  /** Appel de phares ou pleins phares d'un autre joueur. À dire après `freiner`. */
  appeler(v: boolean) {
    if (v && !this.appel) { this.appel = new THREE.Mesh(geoHalos([new THREE.Vector3(0, 0.9, this.av - 0.06)], [], null, 0.38), APPEL_HALO); this.appel.castShadow = false; this.penche.add(this.appel); }
    if (this.appel) this.appel.visible = v && (this.circuit.vivants() & 3) !== 0;
  }
  constructor(f: FicheMoto, teinte: number, l: number, L: number, expo = false) {
    const b = figer(f, teinte, !expo), mat = matiereMoto("usager");
    this.couleur = b.couleur; this.veste = b.veste; this.av = b.roues[0].z; this.rayon = b.r; this.source = b.avant; this.roueDroite = b.roues[0].geo; this.ar = b.roues[1].z;
    const maille = (g: THREE.BufferGeometry, m: THREE.Material, ombre = true) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = ombre; this.penche.add(o); return o; };
    this.corps = maille(b.caisse, mat); this.pilote = maille(b.pilote, mat);
    if (b.verre) maille(b.verre, verreMoto(), false);
    this.feu = maille(b.feu, FEU_MOTO, false);
    this.clignos = b.clignos.map((g) => { const o = maille(g, CLIGNO_ALLUME, false); o.visible = false; return o; });
    this.roues = b.roues.map((r) => { const o = maille(r.geo, mat); o.position.set(0, r.y, r.z); return o; }); this.axe = this.roues[0].position.clone();
    [this.corps, this.pilote, ...this.roues].forEach((m, i) => porterLegere(m, b.ombres[i]));
    this.halo = new THREE.Mesh(b.halo, HALO); this.lueur = new THREE.Mesh(b.lueur, HALO_MOTO); this.eclat = new THREE.Mesh(b.eclat, STOP_HALO); this.eclat.visible = false; this.penche.add(this.halo, this.lueur, this.eclat);
    this.tache = new THREE.Mesh(b.tache, HALO); this.racine.add(this.tache); // posée sur la route : la moto penche, sa lumière au sol reste à plat
    this.racine.add(this.penche);
    if (typeof document !== "undefined") this.racine.add(creerOmbreUsager(l * 1.1, L * 1.05, true));
    this.racine.rotation.order = "YXZ";
  }
  /** Penche dans les virages selon la vitesse et la rotation du cap ; accidentée, tombe sur le flanc. */
  pencher(cap: number, v: number, accidentee: boolean, dt: number, ecart = 0) {
    if (dt <= 0) return;
    let vise = 0, allure = 5;
    if (accidentee) { vise = this.cote * 1.38; allure = 7; }
    else {
      const d = Number.isNaN(this.capAvant) ? 0 : Math.atan2(Math.sin(cap - this.capAvant), Math.cos(cap - this.capAvant));
      vise = Math.max(-0.75, Math.min(0.75, Math.atan((v * d) / dt / 9.81)));
      if (Math.abs(this.angle) > 0.05) this.cote = Math.sign(this.angle);
    }
    this.capAvant = cap;
    const base = this.angle + (vise - this.angle) * (1 - Math.exp(-allure * dt)); this.incliner(base + ecart); this.angle = base;
  }
  /** Angle imposé, celui d'une vraie `Moto` par exemple. */
  incliner(angle: number) {
    this.angle = angle; this.penche.rotation.z = -this.angle; const s = Math.sin(this.angle); this.penche.position.set(-s * Math.abs(s) * 0.45, Math.abs(s) * 0.1, 0);
  }
  /** Vrai une seule fois : le pilote quitte la selle. */
  ejecter() { if (!this.pilote.visible) return false; this.pilote.visible = false; this.endommage = true; return true; }
  get roulis() { return this.angle; }
  /** Ce qui penche avec elle, et sa carrosserie : pour y poser une livrée. */
  get support() { return { groupe: this.penche, tole: this.corps }; }
  /** En selle, ou descendu à côté. */
  montrerPilote(v: boolean) { this.pilote.visible = v; }

  deformer(x: number, z: number, nx: number, nz: number, force: number) {
    if (!this.tole) {
      const source = this.corps.geometry; this.corps.geometry = source.clone(); delete this.corps.geometry.userData.partage; suivreLegere(this.corps);
      this.tole = new Froisseur([{ mesh: this.corps, source, genre: "tole" }], {});
    }
    if (Math.abs(nx) > 0.5) this.cote = nx > 0 ? 1 : -1;
    this.endommage = true;
    const face = z < 0 ? Math.max(0, nz) : 0;
    this.tole.frapper(x, z, nx, nz, Math.min(0.32, profondeurChoc(force) * (face > 0.5 ? 0.5 : 0.7)), 0.6);
    if (face > 0.3) this.plier(((force * 0.34) / 0.031 + 1.6) * 0.8 * face, nx || -x);
  }
  /** Choc de face à `v` m/s : même pliage que la moto du joueur (motoPli.ts), la fourche devient un maillage à part. */
  private plier(v: number, cote: number) {
    const S = this.source, e = this.choc = Math.min(44, Math.hypot(this.choc, v)), roue = this.roues[0]; if (e < 5) return;
    if (!this.avant) {
      for (const [d, n] of S.plages) this.tole!.cacher(this.corps, d, n);
      const o = this.avant = new THREE.Mesh(S.geo.clone(), this.corps.material); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.matrix.copy(S.repere); this.penche.add(o);
      roue.geometry = this.roueDroite.clone(); delete roue.geometry.userData.partage; suivreLegere(roue);
    }
    const F = new PliFourche(S.L), R = reculRoue(e, S.jeu), p = new THREE.Vector3(0, -S.L, 0).applyMatrix4(S.repere), n = new THREE.Vector3(), s = cote < 0 ? -1 : 1; p.z += R.recul;
    // La colonne recule avec la tôle qui l'entoure : le té reste au bout du cadre.
    const te = new THREE.Vector3().setFromMatrixPosition(S.repere), M = S.repere.clone().premultiply(new THREE.Matrix4().makeTranslation(0, 0, Math.min(0.3, this.tole!.deplacement(0, te.y, te.z, te.clone(), 0).z))); this.avant.matrix.copy(M);
    p.applyMatrix4(M.clone().invert()); F.viser(p.y, p.z, -s * torsion(e) * 0.8, s * torsion(e) * 0.4);
    const a = this.avant.geometry.getAttribute("position") as THREE.BufferAttribute, N = this.avant.geometry.getAttribute("normal") as THREE.BufferAttribute, a0 = S.geo.getAttribute("position") as THREE.BufferAttribute, N0 = S.geo.getAttribute("normal") as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a0, i); if (i >= S.bas) p.y += F.rentree; F.placer(p, n.fromBufferAttribute(N0, i)); a.setXYZ(i, p.x, p.y, p.z); N.setXYZ(i, n.x, n.y, n.z); }
    a.needsUpdate = N.needsUpdate = true; this.avant.geometry.computeBoundingSphere();
    // La roue suit l'axe, tordue avec lui, et ne tourne plus.
    const bas = new THREE.Object3D(); F.poser(bas, 0); bas.updateMatrix(); M.clone().multiply(bas.matrix).multiply(new THREE.Matrix4().makeRotationX(-new THREE.Euler().setFromRotationMatrix(S.repere).x)).decompose(roue.position, roue.quaternion, roue.scale);
    const P = roue.geometry.getAttribute("position"), d = new THREE.Vector3(0, 0, 1).applyQuaternion(roue.quaternion.clone().invert()), l = Math.hypot(d.y, d.z) || 1;
    (P.array as Float32Array).set(this.roueDroite.getAttribute("position").array); ovaliser(P.array as Float32Array, S.rayon, d.y / l, d.z / l, plat(e), R.appui, voile(e)); P.needsUpdate = true;
  }
  private redresser() {
    if (!this.avant) return;
    this.avant.removeFromParent(); this.avant.geometry.dispose(); this.avant = null; this.choc = 0;
    this.roues[0].geometry.dispose(); this.roues[0].geometry = this.roueDroite; suivreLegere(this.roues[0]); this.roues[0].position.copy(this.axe);
  }
  poserSurLaTole() { /* couchée par `pencher` */ }
  pulveriser(x: number, z: number, nx: number, nz: number) { this.deformer(x, z, nx, nz, 1.5); this.roues[Math.abs(z - this.av) < Math.abs(z - this.ar) ? 0 : 1].visible = false; if (this.avant && z < (this.av + this.ar) / 2) this.avant.visible = false; }
  arracher(): { objet: THREE.Object3D; nom: string }[] { return []; }
  /** Feux encore allumés (1 et 2 à l'avant, 4 et 8 à l'arrière). */
  get feuxVivants() { return this.circuit.vivants(); }
  casserFeux(zones: number) { if (zones) this.circuit.casser(zones); }
  reparer() {
    this.circuit.retablir();
    this.redresser(); this.choc = 0; this.tole?.reparer(); this.pilote.visible = true; for (const r of this.roues) r.visible = true;
    this.angle = 0; this.capAvant = NaN; this.endommage = this.fume = false;
  }
  clignoter(v: number) { if (!this.circuit.vivants()) v = 0; this.clignos[0].visible = v === -1 || v === 2; this.clignos[1].visible = v === 1 || v === 2; }
  freiner(v: boolean) { const a = this.circuit.vivants(), av = (a & 3) !== 0; this.feu.material = !(a & 12) ? FEU_MORT : v ? STOP : FEU_MOTO; vestirFeux(this.halo, a, HALO); this.eclat.visible = v && (a & 12) !== 0; this.lueur.visible = av; this.tache.visible = av && Math.abs(this.angle) < 1; this.corps.material = matiereMoto(av ? "usager" : "eteinte"); if (this.avant) this.avant.material = this.corps.material; }
  tourner(t: number, braq = 0) { this.roues.forEach((r, i) => (i || !this.avant) && r.rotation.set((-t * 0.32) / this.rayon, i ? 0 : -braq * 0.5, 0, "YXZ")); this.tole?.rafraichir(); }
}

/** Moto d'exposition : modèle léger de la circulation, sans pilote, feux éteints. */
export function creerMotoExposition(f: FicheMoto): { racine: THREE.Group; liberer: () => void } {
  const commune = figees.has(`${f.id}-0`), m = new ModeleMotoUsager(f, 0, 0.8, f.empattement + 0.65, true), geos: THREE.BufferGeometry[] = [];
  m.ejecter(); m.casserFeux(15); m.freiner(false);
  if (!commune) m.racine.traverse((o) => { if (o instanceof THREE.Mesh) geos.push(o.geometry); });
  return { racine: m.racine, liberer: () => { for (const g of geos) g.dispose(); } };
}
