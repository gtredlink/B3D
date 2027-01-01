// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Modèle 3D d'une moto et de son pilote : onze appels de dessin au plus, matière par sommet (voir motoFormes.ts). */
import * as THREE from "three";
import { porterLegere } from "./ombreLegere.ts";
import type { FicheMoto } from "./motos.ts";
import type { Moto } from "./physique/moto.ts";
import { Forge, matiereMoto, PHARE_MOTO, pli, SEUIL_OPTIQUE, tendre, verreMoto, type P3 } from "./motoFormes.ts";
import { type Bouche, FlammesEchappement, sortiesLibres } from "./flammes.ts";
import { petaradesDe } from "./petarades.ts";
import { gabarit, type Gabarit } from "./motoGabarit.ts";
import { amortisseurs, brasOscillant, cadre, chaine, echappement, fourcheBas, fourcheHaut, moteur, parallelogramme, pencherBiellettes, roue } from "./motoPieces.ts";
import { geoStop } from "./feuxStop.ts";
import { geoHalos, HALO_MOTO, STOP_HALO } from "./autoMatieres.ts";
import { habillage, phareFourche, trousse, type Habit } from "./motoHabillage.ts";
import { portraitMoto } from "./motoPortraits.ts";
import { lampe } from "./motoFeux.ts";
import { FroissageMoto, type PieceMoto } from "./motoFroissage.ts";
import { ToileTableau, ficheTableau, geometrieEcran } from "./motoTableau.ts";
import { EPAULE, HANCHE, MEMBRES, OS, pilote } from "./motoPilote.ts";
import { PassagerMoto } from "./passagerMoto.ts";

const V = (p: P3) => new THREE.Vector3(...p);
const NUL = new THREE.Vector3(1e-5, 1e-5, 1e-5), UN = new THREE.Vector3(1, 1, 1);

interface Pieces { bouches: Bouche[]; caisse: THREE.BufferGeometry; caisseVerre: THREE.BufferGeometry | null; fourche: THREE.BufferGeometry; fourcheVerre: THREE.BufferGeometry | null; bas: THREE.BufferGeometry; bras: THREE.BufferGeometry; roueAv: THREE.BufferGeometry; roueAr: THREE.BufferGeometry; chaine: ReturnType<typeof chaine>; amortos: ReturnType<typeof amortisseurs>; para: ReturnType<typeof parallelogramme>; pilote: THREE.BufferGeometry; habit: Habit }
/** Géométries des dernières motos construites : repeindre ou revenir sur un modèle ne refait pas le modelage (dispose() ne libère que la copie GPU). */
const ATELIER = new Map<string, Pieces>();

function pieces(G: Gabarit, pivot: THREE.Matrix4): Pieces {
  const f = G.f, cle = JSON.stringify([f.id, f.echappement, f.nom, f.visuel, f.categorie, f.architecture, f.description, f.masse, f.empattement, f.cgArriere, f.rayonAvant, f.rayonArriere, f.angleColonne]);
  const connu = ATELIER.get(cle);
  if (connu) { ATELIER.delete(cle); ATELIER.set(cle, connu); return connu; }
  const C = new Forge(), CV = new Forge(), H = new Forge(), HV = new Forge(), B = new Forge(), A = new Forge();
  const portrait = portraitMoto(f.id), o = trousse(C, CV, G), ports = portrait?.moteur ? portrait.moteur(o) : moteur(C, G);
  if (portrait?.echappement) portrait.echappement(o, ports); else echappement(C, G, ports);
  cadre(C, G, portrait && { principal: portrait.cadre && (() => portrait.cadre!(o)), boucle: portrait.boucle ?? false });
  const habit = habillage(C, CV, G, pivot);
  fourcheHaut(H, G); phareFourche(H, HV, G); fourcheBas(B, G, portrait?.gardeBoue && (() => portrait.gardeBoue!(trousse(B, CV, G)))); brasOscillant(A, G);
  const bouches = sortiesLibres(C.bouches);
  const p: Pieces = { bouches, caisse: C.geometrie(), caisseVerre: CV.triangles ? CV.geometrie() : null, fourche: H.geometrie(), fourcheVerre: HV.triangles ? HV.geometrie() : null, bas: B.geometrie(), bras: A.geometrie(),
    roueAv: roue(G, true), roueAr: roue(G, false), chaine: chaine(G), amortos: amortisseurs(G), para: parallelogramme(G), pilote: pilote(G, f.visuel.piloteCouleur ?? 0x2d4f7f), habit };
  ATELIER.set(cle, p);
  if (ATELIER.size > 6) ATELIER.delete(ATELIER.keys().next().value!);
  return p;
}

/** Centres des optiques de phare d'une pièce : un au milieu, ou un de chaque côté quand elles sont écartées. */
function foyers(g: THREE.BufferGeometry): THREE.Vector3[] {
  const p = g.getAttribute("position"), a = g.getAttribute("aMat"), s = [V([0, 0, 0]), V([0, 0, 0])], n = [0, 0];
  let av = Infinity;
  for (let i = 0; i < p.count; i++) if (a.getW(i) > SEUIL_OPTIQUE && p.getZ(i) < 0 && Math.abs(p.getX(i)) < 0.24) { const k = p.getX(i) < 0 ? 0 : 1; s[k].x += p.getX(i); s[k].y += p.getY(i); n[k]++; av = Math.min(av, p.getZ(i)); }
  const c = s.flatMap((v, k) => (n[k] ? [new THREE.Vector3(v.x / n[k], v.y / n[k], av - 0.015)] : []));
  return c.length === 2 && c[1].x - c[0].x < 0.12 ? [c[0].add(c[1]).multiplyScalar(0.5)] : c;
}
/** Vue guidon : recul de l'œil derrière la position la plus proche du compteur (m). */
const RECUL_GUIDON = 0.16;

export class ModeleMoto {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  tete = new THREE.Object3D();
  private roulis = new THREE.Group();
  private caisse = new THREE.Group();
  private pivot = new THREE.Group();
  private fourche = new THREE.Group();
  private bas = new THREE.Group();
  private rAv: THREE.Mesh; private rAr: THREE.Mesh;
  private bras = new THREE.Group();
  private pilote = new THREE.Group(); get occupants(): THREE.Object3D[] { return [this.pilote]; }
  private os: Record<string, THREE.Bone> = {};
  private squelette: THREE.Skeleton;
  private buste: THREE.Bone;
  private casque: THREE.Bone;
  private feuStop: THREE.Mesh; private eclat: THREE.Mesh;
  private poignees: THREE.Object3D[] = [];
  private epaules: THREE.Object3D[] = [];
  private hanches: THREE.Object3D[] = [];
  private tableau: ToileTableau | null = null; private ecran: THREE.Object3D | null = null;
  private image: THREE.CanvasTexture | null = null;
  private stop: THREE.MeshBasicMaterial;
  /** Faux quand un choc a coupé le courant. */
  /** Coins éclairés (voir `CircuitFeux`). */
  feuxVivants = 15;
  private lueurs: THREE.Mesh[] = [];
  private propres: { dispose(): void }[] = [];
  private f: FicheMoto;
  private g: Gabarit;
  private zAr: number;
  private inclinaison: number;
  private angleBras = 0; private penche = 0;
  private maillons: THREE.Texture | null = null;
  private avanceChaine = 0;
  private amortos: THREE.Mesh | null = null;
  private ancrages: { haut: P3; bas: P3; l0: number } | null = null;
  /** Fourche à parallélogramme : biellettes et ressort, qui suivent la montée de la roue. */
  private para: { biellettes: THREE.Mesh; ressort: THREE.Mesh; bas: P3; haut: P3; l0: number } | null = null;
  private torsionDegat = 0;
  private froissage: FroissageMoto;
  /** Flammes d'échappement, pour les motos qui en crachent. */
  flammes: FlammesEchappement | null = null;

  constructor(f: FicheMoto) {
    this.f = f;
    const G = this.g = gabarit(f), mat = matiereMoto(), verre = verreMoto();
    this.zAr = G.zAr;
    const poser = <T extends THREE.Object3D>(parent: THREE.Object3D, o: T) => { parent.add(o); return o; };
    const mailler = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material = mat) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = m !== verre; o.receiveShadow = m !== verre;
      return poser(parent, o);
    };

    this.racine.rotation.order = "YXZ";
    this.racine.add(this.roulis);
    this.roulis.position.y = f.arrondiPneu; this.roulis.add(this.caisse);

    // Direction : alignée géométriquement avec l'axe de la roue avant.
    this.pivot.position.set(0, G.hPiv, G.zPiv);
    this.pivot.rotation.x = G.eps;
    this.pivot.updateMatrix();
    this.caisse.add(this.pivot); this.pivot.add(this.fourche);

    // Caisse : mécanique puis habillage, verre à part.
    const P = pieces(G, this.pivot.matrix), habit = P.habit;
    if (petaradesDe(f.id) && P.bouches.length) { this.flammes = new FlammesEchappement(P.bouches, 0.7, this.caisse); }
    const abimables: ConstructorParameters<typeof FroissageMoto>[1] = [{ mesh: mailler(this.caisse, P.caisse), role: "caisse" }];
    if (P.caisseVerre) abimables.push({ mesh: mailler(this.caisse, P.caisseVerre, verre), role: "caisse" });
    this.stop = new THREE.MeshBasicMaterial({ color: 0x8a1a16 });
    const [sx, sy, sz] = habit.stopTaille;
    const signe = lampe(f.id, habit.stop);
    const feu = mailler(this.caisse, signe ? signe.geo : sx === sy ? new THREE.CylinderGeometry(sx / 2, sx / 2, sz, 16).rotateX(Math.PI / 2) : new THREE.BoxGeometry(sx, sy, sz), this.stop);
    this.eclat = mailler(this.caisse, geoStop([new THREE.Vector3(...((signe?.p ?? habit.stop) as [number, number, number])).add(new THREE.Vector3(0, 0, 0.04))]).clone(), STOP_HALO); this.eclat.castShadow = this.eclat.receiveShadow = this.eclat.visible = false; this.eclat.userData.halo = true; this.eclat.userData.stop = true;
    feu.castShadow = false; feu.position.set(...(signe?.p ?? habit.stop)); this.feuStop = feu;

    abimables.push({ mesh: mailler(this.fourche, P.fourche), role: "fourche" });
    if (P.fourcheVerre) abimables.push({ mesh: mailler(this.fourche, P.fourcheVerre, verre), role: "fourche" });

    // Écran du tableau de bord (voir motoTableau.ts) ; sur le carénage quand il est fixe, sinon sur la fourche.
    if (typeof document !== "undefined") {
      const T = ficheTableau(G); this.tableau = new ToileTableau(T, f);
      this.image = new THREE.CanvasTexture(this.tableau.toile); this.image.colorSpace = THREE.SRGBColorSpace; this.image.magFilter = this.image.minFilter = THREE.LinearFilter; this.image.generateMipmaps = false;
      const e2 = mailler(habit.tableauFixe ? this.pivot : this.fourche, geometrieEcran(T), new THREE.MeshBasicMaterial({ map: this.image })); this.ecran = e2;
      e2.castShadow = false; e2.position.set(0, T.y, T.z); e2.rotation.x = -0.82;
      this.propres.push(this.image, e2.material as THREE.Material);
    }
    this.propres.push(this.stop);
    // Lueur du phare, posée sur les optiques réelles (sur la fourche, ou sur le carénage quand il est fixe).
    for (const [parent, g] of [[this.fourche, P.fourche], [this.caisse, P.caisse]] as const) {
      // La fourche est inclinée : la lueur se calcule d'aplomb puis suit son repère, sinon elle regarde le ciel.
      const pente = parent === this.fourche ? G.eps : 0, l = foyers(pente ? g.clone().rotateX(pente) : g); if (!l.length) continue;
      const h = mailler(parent, geoHalos(l, [], null, 0.13).rotateX(-pente), HALO_MOTO); h.castShadow = h.receiveShadow = false; h.userData.halo = true; this.lueurs.push(h);
    }

    this.fourche.add(this.bas);
    if (P.para) this.para = { ...P.para, biellettes: mailler(this.fourche, P.para.biellettes), ressort: mailler(this.fourche, P.para.ressort) };
    abimables.push({ mesh: mailler(this.bas, P.bas), role: "bas" });
    this.rAv = mailler(this.bas, P.roueAv); abimables.push({ mesh: this.rAv, role: "roue" });
    for (const c of [-1, 1]) {
      const p = new THREE.Object3D();
      p.position.set(c * G.poignee[0], G.poignee[1], G.poignee[2] - 0.01);
      this.fourche.add(p); this.poignees.push(p);
    }


    this.bras.position.set(0, 0.40, 0.17); this.caisse.add(this.bras);
    mailler(this.bras, P.bras);
    if (P.chaine) {
      // Maillons : une petite texture répétée le long de la chaîne, décalée selon la rotation de la roue.
      const c = P.chaine.courroie ? [22, 22, 24, 34, 34, 38] : [150, 146, 132, 58, 56, 52], t = new THREE.DataTexture(new Uint8Array([c[0], c[1], c[2], 255, c[3], c[4], c[5], 255]), 2, 1);
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
      const mc = new THREE.MeshStandardMaterial({ map: t, metalness: P.chaine.courroie ? 0 : 0.75, roughness: P.chaine.courroie ? 0.85 : 0.42 });
      mailler(this.bras, P.chaine.geo, mc); this.maillons = t; this.avanceChaine = P.chaine.rayon / P.chaine.pas / 2;
      this.propres.push(t, mc);
    }
    if (P.amortos) { this.amortos = mailler(this.caisse, P.amortos.geo); this.ancrages = P.amortos; }
    this.rAr = mailler(this.bras, P.roueAr); this.rAr.rotation.order = "ZYX"; abimables.push({ mesh: this.rAr, role: "roueAr" });
    this.froissage = new FroissageMoto({ caisse: this.caisse, pivot: this.pivot, fourche: this.fourche, bas: this.bas, bras: this.bras, roueAr: this.rAr, poignees: this.poignees, feu, L: (G.hPiv - f.rayonAvant) / Math.cos(f.angleColonne), avant: f.rayonAvant, arriere: f.rayonArriere }, abimables);
    this.rAr.position.set(0, f.rayonArriere - 0.40, this.zAr - 0.17);

    // Pilote : un maillage articulé dont les os sont posés à chaque image.
    const os = OS.map((n) => { const b = new THREE.Bone(); b.name = n; this.os[n] = b; this.pilote.add(b); return b; });
    this.buste = this.os.buste; this.casque = this.os.casque; this.casque.add(this.tete);
    for (const c of [-1, 1]) {
      const e = new THREE.Object3D(); e.position.set(c * EPAULE[0], EPAULE[1], EPAULE[2]); this.buste.add(e); this.epaules.push(e);
      const h = new THREE.Object3D(); h.position.set(c * HANCHE[0], HANCHE[1], HANCHE[2]); this.buste.add(h); this.hanches.push(h);
    }
    const corps = new THREE.SkinnedMesh(P.pilote, mat);
    corps.castShadow = true; corps.frustumCulled = false;
    this.squelette = new THREE.Skeleton(os, os.map(() => new THREE.Matrix4()));
    this.pilote.add(corps); corps.bind(this.squelette, new THREE.Matrix4());
    this.caisse.add(this.pilote);

    // Inclinaison du buste qui amène les mains aux poignées, bras légèrement fléchis.
    const prise = V([G.poignee[0], G.poignee[1], G.poignee[2]]).applyMatrix4(this.pivot.matrix), [by, bz] = G.bassin;
    const portee = (L: number) => Math.hypot(EPAULE[0] - prise.x, by + EPAULE[2] * Math.cos(L) - prise.y, bz - EPAULE[2] * Math.sin(L) - prise.z);
    let a = -0.12, b = 0.95;
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (portee(m) > G.reach) a = m; else b = m; }
    this.inclinaison = (a + b) / 2;
  }

  /** En jeu : un double léger porte l'ombre de chaque pièce. */
  allegerOmbre() { const l: THREE.Mesh[] = []; this.racine.traverse((o) => { if (o instanceof THREE.Mesh && o.castShadow) l.push(o); }); for (const m of l) porterLegere(m); return this; }
  get repereCaisse() { return this.caisse; }
  /** Maillages que la circulation garde à part quand elle fige une moto. */
  pourTrafic() { return { roues: [this.rAv, this.rAr], pilote: this.pilote.children.find((o) => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh, feuStop: this.feuStop, fourche: this.fourche.children[0] as THREE.Mesh, bas: this.bas.children[0] as THREE.Mesh, L: (this.g.hPiv - this.f.rayonAvant) / Math.cos(this.f.angleColonne), jeu: () => this.froissage.mesurerJeu() }; }

  /** Cache le motard quand le pantin éjecté le remplace. */
  montrerPilote(v: boolean) { this.pilote.visible = v; if (this.client) this.client.groupe.visible = v; }
  private client: PassagerMoto | null = null; private course: string | undefined; private descendu: PassagerMoto | null = null;
  /** Client du taxi à bord. Il monte et descend à l'arrêt ; déjà en route (partie reprise, retour en selle), il est assis tout de suite. */
  transporter(m: { id: string } | undefined, m0: Moto) {
    if (m?.id === this.course) return;
    const arret = m0.vitesse < 6 && !m0.chute;
    if (this.client) { if (arret) { this.descendu?.liberer(); this.descendu = this.client; this.client.sortir(); } else this.client.liberer(); this.client = null; }
    this.course = m?.id;
    if (m) { let h = 0; for (const c of m.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; this.client = new PassagerMoto(this.g, this.caisse, (this.caisse.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh).geometry, h, !(arret && this.dejaVue)); }
  }
  private dejaVue = false;
  /** Teinte de la veste du client assis, s'il y en a un. */
  get vesteClient(): number | null { return this.client?.veste ?? null; }

  appliquerDegats(total: number) {
    this.torsionDegat = Math.min(0.05, total * 0.05);
  }
  /** Choc à la vitesse équivalente `v` (m/s) : plie la moto et rend les pièces arrachées. */
  froisser(x: number, z: number, nx: number, nz: number, v: number): PieceMoto[] { return this.froissage.frapper(x, z, nx, nz, v); }
  private eclatee = false;
  /** Choc violent : rend la moto en morceaux, roues comprises. Rien si elle a déjà éclaté. */
  pulveriser(): (PieceMoto & { roue?: number })[] {
    if (this.eclatee) return [];
    this.eclatee = true; this.racine.updateMatrixWorld(true);
    const copie = (m: THREE.Mesh, masse: number, roue?: number) => {
      const objet = new THREE.Mesh(m.geometry.clone(), m.material); objet.castShadow = true;
      m.matrixWorld.decompose(objet.position, objet.quaternion, objet.scale);
      return { objet, masse, rayon: 0.2, roue };
    };
    const l = [copie(this.rAv, 11, this.f.rayonAvant), copie(this.rAr, 14, this.f.rayonArriere)];
    const bras = this.bras.children.find((c) => c instanceof THREE.Mesh && c !== this.rAr) as THREE.Mesh | undefined;
    if (bras) l.push(copie(bras, 6));
    const reste = this.froissage.eclater();
    this.pivot.visible = this.bras.visible = false; if (this.amortos) this.amortos.visible = false; this.feuStop.visible = false;
    return [...l, ...reste];
  }
  /** Libère géométries, textures et matières propres à ce modèle (les matières partagées restent). */
  dispose() {
    this.racine.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.squelette.dispose(); this.client?.liberer(); this.descendu?.liberer(); this.client = this.descendu = null;
    for (const p of this.propres) p.dispose();
  }
  reparer() {
    this.torsionDegat = 0; this.froissage.reparer(); this.eclatee = false;
    this.pivot.visible = this.bras.visible = this.feuStop.visible = true; if (this.amortos) this.amortos.visible = true;
    this.pivot.rotation.z = 0;
  }

  suivre(m: Moto, freine: boolean, vueCasque: boolean) {
    const f = this.f, ySol = (m.solAv.hauteur * f.cgArriere + m.solAr.hauteur * (f.empattement - f.cgArriere)) / f.empattement;
    this.racine.position.set(m.x, ySol, m.z);
    this.racine.rotation.y = -m.cap;
    this.roulis.rotation.z = -m.roulis;
    const releve = m.chute ? 0.14 : 0;
    this.caisse.position.set(0, m.y - ySol - f.arrondiPneu + releve, 0);
    this.caisse.rotation.x = m.tangage;
    this.caisse.position.y -= f.cgHauteur * Math.cos(m.tangage); this.caisse.position.z -= f.cgHauteur * Math.sin(m.tangage);

    const enf = (c: number) => Math.min(0.10, Math.max(-0.07, c));
    this.fourche.rotation.y = -m.guidon;
    this.pivot.rotation.z = this.torsionDegat;
    this.froissage.pliure.poser(this.bas, enf(m.compAv) / Math.cos(f.angleColonne));
    // Serrée contre le moteur, la roue avant ne tourne plus.
    if (this.froissage.serrage < 1) this.rAv.rotation.x = -m.tourAv;
    this.rAr.rotation.x = -m.tourAr; this.rAr.rotation.y = this.froissage.travers * 0.5; this.rAr.rotation.z = this.froissage.travers; this.bras.rotation.y = this.froissage.bras;
    if (this.para) {
      const { biellettes, ressort, bas, haut, l0 } = this.para, monte = enf(m.compAv) / Math.cos(f.angleColonne) + this.froissage.pliure.rentree;
      pencherBiellettes(biellettes, monte); tendre(ressort, V([bas[0], Math.min(bas[1] + monte, haut[1] - 0.04), bas[2]]), V(haut), l0);
    }
    const lb = f.cgArriere - 0.17;
    this.angleBras = this.g.rigide ? 0 : -Math.atan(enf(m.compAr) / lb); // arrière rigide : l'axe est tenu par le cadre
    this.bras.rotation.x = this.angleBras;
    if (this.maillons) this.maillons.offset.x = -((m.tourAr * this.avanceChaine) % 1);
    if (this.amortos && this.ancrages) {
      // Les deux amortisseurs suivent le débattement : ancrage bas entraîné par le bras.
      const { haut, bas, l0 } = this.ancrages, c = Math.cos(this.angleBras), s = Math.sin(this.angleBras);
      tendre(this.amortos, V(haut), V([0, 0.40 + bas[1] * c - bas[2] * s, 0.17 + bas[1] * s + bas[2] * c]), l0);
    }
    const arriere = (this.feuxVivants & 12) !== 0, avant = (this.feuxVivants & 3) !== 0;
    this.eclat.visible = freine && arriere && this.feuStop.visible;
    this.stop.color.set(!arriere ? 0x2c0c0a : freine ? 0xff4a36 : 0xb5150f); this.stop.toneMapped = !(freine && arriere);
    PHARE_MOTO.value = avant ? 1 : 0; for (const h of this.lueurs) h.visible = avant;
    this.afficher(m, vueCasque);
    this.poser(m, vueCasque); this.dejaVue = true;
    const bassin = this.buste.position, L = this.penche;
    this.client?.suivre(bassin, L, m.roulis);
    if (this.descendu && !this.descendu.partir(bassin, this.racine)) this.descendu = null;
  }

  /** Écran de bord : 16 images par seconde au plus en vue casque, 5 vu de l'extérieur. */
  private afficher(m: Moto, vueCasque: boolean) {
    const r = m.fiche.electrique || m.fiche.variateur ? "D" : m.rapport ? String(m.rapport) : "N";
    if (this.tableau?.actualiser(m.vitesse * 3.6, m.tours, r, vueCasque ? 60 : 200)) this.image!.needsUpdate = true;
  }

  private poser(m: Moto, vueCasque: boolean) {
    const G = this.g, custom = G.genre === "custom", scooter = Boolean(G.scooter);
    const cote = Math.min(1, Math.max(-1, m.decalagePilote / 0.045)), couche = Math.min(1, m.vitesse / 55);
    const bassin = new THREE.Vector3(cote * (custom || scooter ? 0.08 : 0.10), G.bassin[0], G.bassin[1] - m.appuiPilote * (m.appuiPilote < 0 ? 0.1 : 0.05));
    this.buste.position.copy(bassin);
    const L = this.inclinaison + couche * G.couche + Math.max(0, m.appuiPilote) * 0.16 - Math.min(0, m.appuiPilote) * 0.05, sl = Math.sin(L), cl = Math.cos(L); this.penche = L;
    this.buste.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V([-1, 0, 0]), V([0, sl, cl]), V([0, cl, -sl])));
    this.buste.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V([0, 0, -1]), cote * 0.12));
    this.racine.updateMatrixWorld(true);
    const inv = this.pilote.matrixWorld.clone().invert();
    const local = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const [e0, e1] = this.epaules.map(local).sort((a, b) => a.x - b.x);
    const [h0, h1] = this.hanches.map(local).sort((a, b) => a.x - b.x);
    const milieu = e0.clone().add(e1).multiplyScalar(0.5);
    // La tête prolonge la colonne puis se redresse pour regarder la route.
    this.casque.position.set(milieu.x, milieu.y + 0.115 + 0.075 * cl, milieu.z - 0.02 - 0.085 * sl);
    this.casque.rotation.set(0.05 - Math.max(0, L - 0.5) * 0.22, -m.guidon * 0.4 - m.roulis * 0.25, m.roulis * 0.5);
    this.casque.scale.copy(vueCasque ? NUL : UN);
    // Position des yeux dans le repère de la caisse, à la disposition de la caméra embarquée (même convention que les voitures).
    this.caisse.userData.oeil = [this.casque.position.x, this.casque.position.y + 0.025, this.casque.position.z - 0.06];
    // Vue guidon : derrière le compteur, qui reste en bas de l'écran, et devant la tête : tout le corps du pilote est derrière l'œil.
    if (!this.caisse.userData.guidon) {
      const pg = this.poignees.map(local), e = this.ecran ? local(this.ecran) : new THREE.Vector3(0, pg[0].y + 0.1, pg[0].z - 0.25), z = Math.min(e.z + 0.34, (pg[0].z + pg[1].z) / 2 + 0.05);
      // Recul : à mi-chemin entre le nez sur le compteur et la tête du pilote, sans que casque ni épaules passent devant l'œil.
      const zr = Math.max(z, Math.min(z + RECUL_GUIDON, this.casque.position.z - 0.14, milieu.z - 0.12));
      this.caisse.userData.guidon = [0, Math.max(e.y + (e.z < z ? (z - e.z) * 0.5 : 0) + 0.02, (pg[0].y + pg[1].y) / 2 + 0.13) + (zr - z) * 0.3, zr];
    }
    [["G", -1, e0, h0, this.poignees[0]], ["D", 1, e1, h1, this.poignees[1]]].forEach((t) => {
      const [n, c, ep, ha, po] = t as [string, number, THREE.Vector3, THREE.Vector3, THREE.Object3D];
      const main = local(po), coude = pli(ep, main, MEMBRES.bras, MEMBRES.avant, V([c * 0.8, -0.45, 0.2]));
      tendre(this.os["bras" + n], ep, coude, MEMBRES.bras); tendre(this.os["avant" + n], coude, main, MEMBRES.avant);
      this.os["coude" + n].position.copy(coude); this.os["main" + n].position.copy(main); this.os["main" + n].rotation.x = G.eps * 0.6;
      const pied = V([c * G.pied[0], G.pied[1], G.pied[2]]);
      const pas = m.recul && !m.chute, arret = !m.chute && (pas || (m.vitesse < 0.8 && c < 0));
      if (arret) pied.set(c * (custom ? 0.3 : 0.34), 0.06, custom ? 0.14 : 0.12);
      // Il recule à petits pas : un pied pousse vers l'avant pendant que l'autre, levé, repart en arrière.
      if (pas) { const p = m.foulee + (c > 0 ? Math.PI : 0); pied.z += -0.16 * Math.cos(p); pied.y += 0.07 * Math.max(0, -Math.sin(p)); }
      const cheville = pied.clone().add(V([0, 0.045, 0.05]));
      const genou = pli(ha, cheville, MEMBRES.cuisse, MEMBRES.tibia, scooter
        ? V([c * (0.20 + (c * cote > 0 ? 0.35 * Math.abs(cote) : 0)), 0.38, -1])
        : custom
          ? V([c * (0.45 + (c * cote > 0 ? 0.45 * Math.abs(cote) : 0)), 0.35, -1])
          : V([c * (0.32 + (c * cote > 0 ? 0.55 * Math.abs(cote) : 0)), 0.2, -1]));
      tendre(this.os["cuisse" + n], ha, genou, MEMBRES.cuisse); tendre(this.os["tibia" + n], genou, cheville, MEMBRES.tibia);
      this.os["genou" + n].position.copy(genou);
      const botte = this.os["botte" + n]; botte.position.copy(pied).add(V([0, 0.0, -0.04])); botte.rotation.x = arret ? 0 : scooter ? 0.22 : custom ? 0.35 : -0.12;
    });
  }
}
