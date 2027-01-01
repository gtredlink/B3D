// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Voiture du joueur : caisse dessinée par ses lignes de style, roues suspendues, habitacle, feux, dégâts et pièces détachables. */
import { geoStop, troisiemeFeu } from "./feuxStop.ts";
import * as THREE from "three";
import { mailleOmbre, OmbrePleine, volumeOmbre, volumeRoue } from "./volumeOmbre.ts";
import { CompteurNumerique } from "./compteurNumerique.ts";
import { assembler, geometries, type Caisse, type Geometries } from "./autoCaisse.ts";
import { geoEscamotables } from "./autoDetails.ts";
import type { Soupe } from "./autoCoque.ts";
import { fondre } from "./motoFondue.ts";
import { matiereMoto } from "./motoFormes.ts";
import { type Frotteur, Rayures } from "./rayures.ts";
import { Froisseur, type FormeChoc, profondeurChoc, profondeurExtreme } from "./autoFroissage.ts";
import { Conducteur } from "./autoConducteur.ts";
import { enfantsDe, geoClients } from "./passagers.ts";
import { habitacle, type Habitacle, ZERO_PUISSANCE } from "./autoHabitacle.ts";
import { crete } from "./voituresReglages.ts";
import { FlammesEchappement } from "./flammes.ts";
import { equipementDe } from "./livrees.ts";
import { airbagsPour, POSE } from "./airbags.ts";
import { Airbags } from "./modeleAirbags.ts";
import { Gyrophares } from "./gyrophares.ts";
import { petaradesDe } from "./petarades.ts";
import { AIGUILLE, AIGUILLE_JAUNE, centres, CLIGNO_ALLUME, CLIGNO_ETEINT, ENVERS, FEU, FEU_MORT, geoHalos, HALO, nuitActuelle, OPAQUE, PHARE, PHARE_MORT, STOP, STOP_HALO, TABLEAU, VERRE, vestirFeux } from "./autoMatieres.ts";
import { geoEtrier, geoRoue } from "./autoRoues.ts";
import { typeVerre, type EtatDegats, type EtatVitres } from "./degats.ts";
import { electroniqueDe } from "./physique/equipements.ts";
import { paysDe } from "./pays.ts";
import { creerMateriauVitreJoueur, ORDRE_VITRES, preparerVitres, type DonneesVitresGeo, type MateriauVitreJoueur } from "./vitres.ts";
import type { Voiture } from "./physique/voiture.ts";

/** Électriques à étriers rouges : les sportives seulement. Les autres, même lourdement freinées, ont des étriers gris. */
const ETRIERS_PEINTS = new Set(["braise", "arc_perf", "plaid", "foudre_x", "eclair_r2", "nevada"]);

export type NomPiece = "capot" | "pareChocsAv" | "pareChocsAr" | "porteG" | "porteD" | "retroG" | "retroD" | "aileron" | "roue" | "coffre" | "moteur";
export interface PieceDetachable { nom: NomPiece; creer(): THREE.Object3D; position: THREE.Vector3; indice?: number }

const TMP = new THREE.Vector3();
const ZERO = new THREE.Vector3();
/** Enfoncement (m) à partir duquel le conducteur est pris dans la tôle : un choc encaissé d’environ 35 km/h. */
const CHOC_CONDUCTEUR = 0.34;
const LIBRE = new THREE.MeshBasicMaterial({ color: 0x35e06a, toneMapped: false }), OCCUPE = new THREE.MeshBasicMaterial({ color: 0xff3b2f, toneMapped: false });

export function centrePiece(g: THREE.BufferGeometry, [debut, nombre]: [number, number]) {
  const p = g.getAttribute("position"), c = new THREE.Vector3();
  for (let i = debut; i < debut + nombre; i++) { c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); }
  return c.divideScalar(Math.max(1, nombre));
}
/** Copie d'une pièce détachable, posée dans le monde là où elle se trouve sur la caisse. */
export function copierPiece(porteur: THREE.Object3D, corps: THREE.Mesh, verre: THREE.Mesh | null, plages: { opaque: [number, number]; verre: [number, number] }, centre: THREE.Vector3, garnitures: readonly [THREE.Mesh, [number, number]][] = []) {
  const groupe = new THREE.Group();
  const extrait = (src: THREE.Mesh | null, [debut, nombre]: [number, number], mats: THREE.Material[]) => {
    if (!src || !nombre) return;
    const g = new THREE.BufferGeometry();
    for (const nom of ["position", "normal", "color", "uv"]) {
      const a = src.geometry.getAttribute(nom) as THREE.BufferAttribute | undefined;
      if (!a) continue;
      const t = (a.array as Float32Array).slice(debut * a.itemSize, (debut + nombre) * a.itemSize);
      if (nom === "position") for (let i = 0; i < t.length; i += 3) { t[i] -= centre.x; t[i + 1] -= centre.y; t[i + 2] -= centre.z; }
      g.setAttribute(nom, new THREE.BufferAttribute(t, a.itemSize));
    }
    for (const m of mats) { const o = new THREE.Mesh(g, m); o.castShadow = m === OPAQUE; groupe.add(o); }
  };
  extrait(corps, plages.opaque, [OPAQUE, ENVERS]); extrait(verre, plages.verre, [VERRE]);
  for (const [m, p] of garnitures) extrait(m, p, [OPAQUE]);
  TMP.copy(centre).applyMatrix4(porteur.matrixWorld);
  porteur.matrixWorld.decompose(groupe.position, groupe.quaternion, groupe.scale);
  groupe.position.copy(TMP);
  return groupe;
}

/** Pente dégagée sous l'horizon, droit devant les yeux : 8°, la route se voit à partir d'une dizaine de mètres. */
export const PENTE_VUE = Math.tan((8 * Math.PI) / 180), PENTE_CIEL = Math.tan((5 * Math.PI) / 180);
/**
 * Hauteur des yeux de la vue intérieure. La planche, la jante du volant et le capot ne doivent pas cacher la route : le regard monte de ce qu'il
 * faut, 9 cm au plus et jamais à moins de 9 cm du pavillon ; il descend si le haut du pare-brise barre la vue. Le casque du conducteur, lui, ne bouge pas.
 */
function yeuxDegages(oeil: readonly [number, number, number], toit: number, pieces: readonly (readonly [THREE.BufferGeometry, THREE.Matrix4 | null, boolean])[], pente = PENTE_VUE): number {
  const [x, y, z] = oeil, p = new THREE.Vector3(); let monter = 0, linteau = Infinity;
  for (const [g, m, caisse] of pieces) {
    const a = g.getAttribute("position"), n = g.index ? g.index.count : a.count, t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) { t[k].fromBufferAttribute(a, g.index ? g.index.getX(i + k) : i + k); if (m) t[k].applyMatrix4(m); }
      // Coupe de chaque triangle par le plan vertical des yeux.
      for (let k = 0; k < 3; k++) {
        const u = t[k], v = t[(k + 1) % 3]; if ((u.x - x) * (v.x - x) > 0 || u.x === v.x) continue;
        p.lerpVectors(u, v, (x - u.x) / (v.x - u.x)); const d = z - p.z;
if (d < 0.1) continue;
        // Tôle à hauteur des yeux et au-dessus : le haut du pare-brise, qui doit laisser 5° de ciel. Plus bas : le capot.
        if (caisse && p.y > y + (d < 0.6 ? -0.06 : 0.03)) { if (d < 1.2) linteau = Math.min(linteau, p.y - d * PENTE_CIEL); }
        else if (d > 0.2 && p.y < y + (d < 0.75 && toit < 50 ? 0.06 : -0.02)) monter = Math.max(monter, p.y + d * pente - y);
      }
    }
  }
  return Math.max(y - 0.14, Math.min(y + Math.min(monter, 0.09), Math.max(y, toit - 0.09), toit < 50 ? linteau : Infinity));
}

export class ModeleVoiture {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  /** Temps de jeu (s), posé par la boucle : les airbags se vident au même rythme que l'action, ralenti compris. */ temps = 0;
  repereCaisse = new THREE.Group();
  private corpsGroupe = new THREE.Group();
  private zMid: number;
  private roues: { pivot: THREE.Group; roue: THREE.Mesh; x: number; z: number }[] = [];
  private feux: THREE.Mesh | null = null; private clignos: (THREE.Mesh | null)[] = [null, null];
  private conducteur: Conducteur; get occupants(): THREE.Object3D[] { return [this.conducteur.racine, this.mannequin, this.clients].filter((o) => o !== null); }
  private clients: THREE.Mesh | null = null; private course = ""; private asseoir: (n: number, graine: number, enfants: number) => THREE.BufferGeometry | null;
  private volantRepos = new THREE.Vector3(); private volant = new THREE.Group(); private aiguilles: THREE.Mesh[] = []; private jauge = 0; private numerique: CompteurNumerique | null = null;
  corpsMesh: THREE.Mesh;
  private get corps() { return this.corpsMesh; }
  private verre: THREE.Mesh | null = null; private optiques: THREE.Mesh | null = null;
  private geo: Geometries; /** Lue par les tests du conducteur. */ private caisse: Caisse;
  private toleFaite: Froisseur | null = null;
  private interieur: THREE.Mesh[] = [];
  /** Garnitures de porte, par pièce : elles partent avec la porte. */
  /** Coussins partis et leur toile (`airbags.ts`). */ readonly airbags: Airbags | null; private vuA = 0;
  private garnitures = new Map<string, [THREE.Mesh, [number, number]][]>();
  /** Conducteur fondu en un maillage plié avec la caisse : il remplace l'autre après un gros choc. */
  private mannequin: THREE.Mesh | null = null;
  private ombre: OmbrePleine; private dedans = false;
  private retirees = new Set<string>();
  private lumineux: THREE.Mesh | null = null;
  private escamotables: THREE.Object3D | null = null;
  private ouverturePhares = 0;
  /** Optiques avant (fixes ou escamotables) et halos : sombres quand un choc a coupé le courant. */
  private projecteurs: THREE.Mesh[] = []; private halos: THREE.Mesh[] = [];
  /** Flammes au lever de pied, pour les moteurs qui en crachent. */
  flammes: FlammesEchappement | null = null;
  /** Feux bleus d'un véhicule de secours, et buse de sa lance dans le repère de la caisse. */
  gyrophares: Gyrophares | null = null; lance: THREE.Vector3 | null = null;
  private suralim: THREE.Mesh | null = null; private echelles: Habitacle["echelles"] = { tours: 0, vitesse: 320 };
  readonly rayures: Rayures;
  /** Coins éclairés (voir `CircuitFeux`). */
  feuxVivants = 15;
  private readonly annee: number; private stop: THREE.Mesh;
  private readonly pays: string;
  private matVitre: MateriauVitreJoueur | null = null;
  private donneesVitres: DonneesVitresGeo | null = null;
  private masqueVitres: Uint8Array | null = null;

  constructor(v: Voiture) {
    const f = v.fiche, vis = f.visuel, c = this.repereCaisse;
    this.annee = electroniqueDe("voiture", f.id).annee; this.rayures = new Rayures(f.longueur, f.largeur);
    this.pays = paysDe("voiture", f);
    const avPhys = -(f.empattement - f.cgArriere), arPhys = f.cgArriere;
    // La carrosserie est centrée sur le milieu de l'empattement.
    this.zMid = (avPhys + arPhys) / 2;
    this.corpsGroupe.position.z = this.zMid;
    c.add(this.corpsGroupe);
    const ca = this.caisse = assembler({ id: f.id, carrosserie: vis.carrosserie, signature: vis.signature, L: f.longueur, l: f.largeur, h: vis.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique, moteur: f.architecture }, vis.couleur, 1, { bandes: vis.bandes, aileron: vis.aileron, taxi: vis.taxi, service: vis.service });
    const g = (this.geo = geometries(ca.so)), t = ca.t;
    const maille = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D = this.corpsGroupe, ombre = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = ombre; o.receiveShadow = ombre; p.add(o); return o; };
    this.corpsMesh = maille(g.opaque, OPAQUE); this.corpsMesh.castShadow = false;
    maille(g.opaque, ENVERS, this.corpsGroupe, false);
    if (g.verre) { this.verre = maille(g.verre, VERRE, this.corpsGroupe, false); this.verre.renderOrder = 2; }
    if (g.feu) this.feux = maille(g.feu, FEU, this.corpsGroupe, false);
    if (g.phare) this.projecteurs.push(this.optiques = maille(g.phare, PHARE, this.corpsGroupe, false));
    this.clignos = g.clignos.map((cg) => (cg ? maille(cg, CLIGNO_ETEINT, this.corpsGroupe, false) : null));
    const esc = geoEscamotables(ca);
    if (esc) {
      const ge = geometries(esc.groupe.userData.soupe as Soupe);
      esc.groupe.position.set(0, esc.pivotY, esc.pivotZ);
      maille(ge.opaque, OPAQUE, esc.groupe, false);
      if (ge.phare) this.projecteurs.push(maille(ge.phare, PHARE, esc.groupe, false));
      const h = new THREE.Mesh(geoHalos(esc.halos, [], null, 0.18), HALO); esc.groupe.add(h); this.halos.push(h);
      this.corpsGroupe.add(esc.groupe);
      this.escamotables = esc.groupe;
    }
    const halo = new THREE.Mesh(geoHalos(esc ? [] : centres(g.phare, -0.06), centres(g.feu, 0.06), null), HALO);
    this.corpsGroupe.add(halo); this.halos.push(halo);
    this.stop = new THREE.Mesh(geoStop(centres(g.feu, 0.06), troisiemeFeu(ca)), STOP_HALO); this.stop.visible = false; this.corpsGroupe.add(this.stop);

    // Roues aux positions physiques, ramenées à fleur d'aile (ou sous les garde-boues cycle pour une barquette).
    const sportif = vis.signature !== "tarn7" && vis.signature !== "tarn7sw" && (f.freinAvant > 2000 || Boolean(f.appuiAero)), ancien = vis.carrosserie === "classique" || f.id === "heritage" || f.id === "kitsune_240" || f.id === "cantata";
    for (const r of v.roues) {
      const pivot = new THREE.Group(), cote = Math.sign(r.l) || 1, zr = -r.a - this.zMid;
      const large = t.pneu + (r.avant ? 0 : f.id === "arc_perf" ? 0.04 : ["supercar", "gt3rs", "muscle"].includes(vis.carrosserie) ? 0.03 : 0);
      const x = t.corps === "barquette"
        ? cote * (f.largeur / 2 - t.pneu * 0.5)
        : (() => { const fleur = ca.carene.demi(zr) + t.evase * 0.8 - large / 2 - (["supercar", "corsaire", "tempete", "absolue", "nevada", "eclair_r2"].includes(ca.m.id) ? 0.022 : 0.008); 
          // L'aile se referme au-dessus de la roue : le haut du pneu reste dessous, sans rentrer la roue de plus de 7 cm.
          const pose = Math.min(fleur, Math.max(fleur - 0.035, Math.abs(r.l))), aile = ca.carene.flanc(zr, Math.min(f.rayonRoue * 2 + 0.05, ca.carene.haut(zr)));
          return cote * (f.id === "kitsune" ? pose : Math.max(pose - 0.075, Math.min(pose, aile - large / 2))); })();
      pivot.position.set(x, f.rayonRoue, -r.a); pivot.rotation.order = "YXZ"; c.add(pivot);
      const roue = maille(geoRoue(f.rayonRoue, large, t.jante, vis.jantes, 1, ancien), OPAQUE, pivot);
      roue.scale.x = cote; roue.castShadow = false; roue.add(mailleOmbre(volumeRoue(f.rayonRoue, large)));
      const etrier = maille(geoEtrier(f.rayonRoue, large, sportif && f.pneuAvant.gomme !== "ancienne" && (!f.electrique || ETRIERS_PEINTS.has(f.id)) && !["mistral", "ambassade", "taxi_diesel", "tribu", "massif", "estuaire", "estu2_12", "estu2_12a", "estu2_15d", "estu2_sw", "estu3_12", "estu3_15d", "estu3_sw", "estu3_hr180", "estu3_hr225", "belvedere", "versant", "plai", "4x4", "bronco68", "shizuku", "shizuku_r", "shizuku2", "shizuku3", "yamaneko", "kotori", "minato", "hayama", "kazoku", "farallon", "farallon_a", "boxer2_30", "boxer2_32", "boxer3_c", "boxer4_c", "boxer5_c", "boxer6_c", "boxer8_c"].includes(f.id), r.avant ? 1 : -1, vis.signature === "tarn7x" || vis.signature === "tarn7xsw" ? 0x17181b : vis.signature?.startsWith("farallon") ? 0xb8763f : undefined), OPAQUE, pivot, false);
      etrier.scale.x = cote; etrier.castShadow = false; etrier.visible = f.id !== "bronco68"; // 1968 : pas d'étrier apparent
      this.roues.push({ pivot, roue, x, z: -r.a });
    }

    // Habitacle : visible aussi de dehors, à travers les vitres.
    const places = f.passagers !== undefined ? f.passagers + 1 : ["supercar", "gt3rs", "cabriolet"].includes(vis.carrosserie) ? 2 : 5;
    const h = habitacle(ca, { places, sport: sportif, ancien, electrique: Boolean(f.electrique), ecossais: vis.signature === "gti7" || f.id === "citadine", meplat: vis.signature === "gti7" || vis.signature === "tarn7x" || vis.signature === "tarn7xsw" || Boolean(f.appuiAero), fin: 1, rouge: f.zoneRouge ?? f.rupteur * 0.94 });
    const fixe = maille(h.fixe, OPAQUE, this.corpsGroupe, false); fixe.userData.habitacle = true;
    const nuit = new THREE.Mesh(h.nuit, TABLEAU); this.corpsGroupe.add(nuit);
    this.interieur = [fixe, nuit];
    for (const [mesh, pieces] of [[fixe, h.pieces.fixe], [nuit, h.pieces.nuit]] as const) for (const [nom, p] of pieces) { const l = this.garnitures.get(nom) ?? []; l.push([mesh, p.opaque]); this.garnitures.set(nom, l); }
    if (h.numerique) { this.numerique = new CompteurNumerique(h.numerique); this.corpsGroupe.add(this.numerique.mesh); }
    else for (const p of h.cadrans) { const a = maille(h.aiguille, h.aiguilleJaune ? AIGUILLE_JAUNE : AIGUILLE, this.corpsGroupe, false); a.position.set(p.x, p.y, p.z + 0.008); this.aiguilles.push(a); }
    this.echelles = h.echelles;
    if (h.suralim) { const a = (this.suralim = maille(h.aiguille, AIGUILLE, this.corpsGroupe, false)); a.position.set(h.suralim.x, h.suralim.y, h.suralim.z + 0.004); a.scale.setScalar(0.42); }
    if (petaradesDe(f.id) && ca.bouches?.length) { this.flammes = new FlammesEchappement(ca.bouches); this.corpsGroupe.add(this.flammes.racine); }
    this.volant.userData.habitacle = true;
    this.volant.position.copy(h.posVolant); this.volantRepos = this.volant.position.clone(); this.volant.rotation.x = -h.inclVolant;
    maille(h.volant, OPAQUE, this.volant, false);
    this.corpsGroupe.add(this.volant);
    this.airbags = new Airbags(this.corpsGroupe, { volant: this.volant, posVolant: h.posVolant, siege: h.siege, decouvert: h.toit > 50, carene: ca.carene, passager: airbagsPour(f, electroniqueDe("voiture", f.id).annee).passager });
    this.asseoir = (n, graine, enfants) => geoClients(ca, h, f.passagers ?? places - 1, n, graine, enfants);
    this.conducteur = new Conducteur(h); this.conducteur.racine.userData.habitacle = true; this.corpsGroupe.add(this.conducteur.racine);
    // Ombre : un volume plein tiré de la caisse, du vitrage et du conducteur ; les roues gardent la leur.
    this.corpsGroupe.updateWorldMatrix(true, true); const places0 = this.corpsGroupe.matrixWorld.clone().invert(), assis: { geo: THREE.BufferGeometry; matrice: THREE.Matrix4 }[] = [];
    this.conducteur.racine.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = false; assis.push({ geo: o.geometry, matrice: places0.clone().multiply(o.matrixWorld) }); } });
    this.ombre = new OmbrePleine(volumeOmbre([...[g.opaque, g.verre].filter((x) => x !== null).map((geo) => ({ geo })), ...assis]), () => [this.corpsMesh, this.verre, this.mannequin].filter((m) => m !== null)); this.corpsGroupe.add(this.ombre.maille);
    c.userData.hauteur = vis.hauteur;
    // Vue capot : juste devant le pare-brise, 20 cm au-dessus de la tôle, quelle que soit la hauteur de la voiture.
    c.userData.capot = [0, ca.carene.haut(ca.c.zBaie) + 0.2, ca.c.zBaie - 0.12 + this.zMid];
    this.volant.updateMatrix();
    c.userData.disques = h.disques; c.userData.piedPareBrise = h.piedPareBrise?.map(([x, y, z]) => [x, y, z + this.zMid]);
    c.userData.oeil = [h.oeil[0], yeuxDegages(h.oeil, h.toit, [[h.fixe, null, false], [g.opaque, null, true], [h.volant, this.volant.matrix, false]], h.degage ? Math.tan((h.degage * Math.PI) / 180) : undefined), h.oeil[2] + this.zMid];

    if (vis.taxi) {
      const p = ca.carene.surDessus(ca.c.zSommet, 0, new THREE.Vector3());
      this.lumineux = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.1), LIBRE);
      this.lumineux.position.set(0, p.y + 0.06, ca.c.zSommet); this.corpsGroupe.add(this.lumineux);
    }
    const eq = ca.secours ?? ca.toitService;
    if (eq?.gyros.length) { this.gyrophares = new Gyrophares(eq.gyros); this.corpsGroupe.add(this.gyrophares.racine); if (equipementDe(f)?.eau) this.lance = new THREE.Vector3(...eq.lance).setZ(eq.lance[2] + this.zMid); }
    this.racine.add(c);
    c.rotation.order = "YXZ";
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => void this.tole, { timeout: 500 });
  }

  /** Tôle froissable : la soudure des sommets est préparée hors des images de jeu. */
  private get tole() {
    if (!this.toleFaite) {
      const liste: { mesh: THREE.Mesh; genre?: "tole" | "verre" | "feu" }[] = [{ mesh: this.corps }];
      if (this.verre) liste.push({ mesh: this.verre, genre: "verre" });
      for (const m of [this.feux, this.optiques, ...this.clignos]) if (m) liste.push({ mesh: m, genre: "feu" });
      // L'habitacle recule avec la caisse : sinon planche, plancher et garnitures traversent la tôle enfoncée.
      for (const m of this.interieur) liste.push({ mesh: m, genre: "feu" });
      const corps: THREE.Mesh[] = [];
      this.corpsGroupe.updateWorldMatrix(true, true); this.conducteur.racine.traverse((o) => { if (o instanceof THREE.Mesh) corps.push(o); });
      const g = fondre(corps, 0, this.corpsGroupe.matrixWorld.clone().invert()); delete g.userData.partage;
      this.mannequin = new THREE.Mesh(g, matiereMoto()); this.mannequin.visible = false; this.mannequin.userData.habitacle = true; this.corpsGroupe.add(this.mannequin);
      liste.push({ mesh: this.mannequin, genre: "feu" });
      this.toleFaite = new Froisseur(liste, {});
    }
    return this.toleFaite;
  }

  /** Frottement au point local, normale vers la caisse. */
  rayer(x: number, z: number, nx: number, nz: number, metres: number, quoi: Frotteur, court: boolean) { this.rayures.frotter(x, z - this.zMid, nx, nz, metres, quoi, court); }
  /** Enfonce la carrosserie autour du point d'impact local. */
  deformer(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, force: number, forme?: FormeChoc) {
    this.tole.frapper(xLocal, zLocal - this.zMid, nxLocal, nzLocal, profondeurChoc(force), Math.min(1.5, 0.55 + force * 0.4), false, forme);
    // Panneaux : le capot se plie en deux, le coffre bâille, le pare-chocs pend du côté touché.
    const bout = Math.abs(nzLocal) > 0.6, av = zLocal < this.zMid;
    if (!bout) return;
    const jouer = (nom: string, geste: "capot" | "coffre" | "pendre", angle: number) => { const g = this.geo.pieces.get(nom); if (g && !this.retirees.has(nom)) this.tole.dejeter(this.corps, nom, g.opaque, geste, angle); };
    if (force > 0.7) jouer(av ? "capot" : "coffre", av ? "capot" : "coffre", Math.min(av ? 0.55 : 0.4, 0.04 + (force - 0.7) * 0.42));
    if (force > 0.45) jouer(av ? "pareChocsAv" : "pareChocsAr", "pendre", (xLocal < 0 ? -1 : 1) * Math.min(0.12, 0.03 + force * 0.07));
  }
  /** La caisse a porté sur le sol pendant un tonneau : arête du pavillon ou bas de caisse, du côté `cote` (-1 gauche), à `v` m/s. */
  racler(cote: number, toit: boolean, v: number, largeur: number, alea = Math.random()) {
    const z = (alea - 0.5) * 1.3; this.rayures.racler(cote, toit, v);
    if (toit) { this.tole.tasser(cote * largeur * 0.34, z + 0.1, 0.025 + v * 0.022); if (v > 3.5) this.casserAileron(); }
    else this.tole.frapper(cote * largeur / 2, z * 1.4, -cote, 0, Math.min(0.11, 0.02 + v * 0.012), 1.1);
  }
  pulveriser(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, intensite: number) {
    this.tole.frapper(xLocal, zLocal - this.zMid, nxLocal, nzLocal, profondeurExtreme(intensite), 1.6, true);
    this.casserAileron();
  }
  detacherRoue(idx: number) { if (this.roues[idx]) this.roues[idx].pivot.visible = false; }
  casserAileron() { this.retirerPiece("aileron"); }

  /** Feu clignotant : -1 gauche, 1 droite, 2 détresse, 0 éteint. */
  clignoter(v: number) {
    if (this.clignos[0]) this.clignos[0].material = v === -1 || v === 2 ? CLIGNO_ALLUME : CLIGNO_ETEINT;
    if (this.clignos[1]) this.clignos[1].material = v === 1 || v === 2 ? CLIGNO_ALLUME : CLIGNO_ETEINT;
  }
  /** Lumineux de taxi : vert libre, rouge occupé. */
  taxiOccupe(v: boolean) { if (this.lumineux) this.lumineux.material = v ? OCCUPE : LIBRE; }
  /** Clients à bord : assis à la prise en charge, partis à la dépose. */
  transporter(m: { id: string; titre: string; passagers: number } | undefined) {
    const cle = m ? `${m.id}/${m.titre}` : ""; if (cle === this.course) return;
    this.course = cle; if (this.clients) { this.corpsGroupe.remove(this.clients); this.clients.geometry.dispose(); this.clients = null; }
    if (!m) return;
    let n = 17; for (const c of cle) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
    const g = this.asseoir(m.passagers, n, enfantsDe(m.titre, m.passagers)); if (!g) return;
    this.clients = new THREE.Mesh(g, OPAQUE); this.clients.receiveShadow = true; this.clients.userData.habitacle = true; this.corpsGroupe.add(this.clients);
  }

  /** Pièces encore en place, prêtes à être projetées : `creer()` rend une copie détachée, orientée et placée en coordonnées monde. */
  pieces(): PieceDetachable[] {
    const out: PieceDetachable[] = [];
    this.corpsGroupe.updateWorldMatrix(true, false);
    for (const [nom, plages] of this.geo.pieces) {
      if (this.retirees.has(nom)) continue;
      const centre = centrePiece(this.corps.geometry, plages.opaque);
      out.push({ nom: nom as NomPiece, position: centre.clone().applyMatrix4(this.corpsGroupe.matrixWorld), creer: () => copierPiece(this.corpsGroupe, this.corps, this.verre, plages, centre, this.garnitures.get(nom)?.slice(0, 1)) });
    }
    this.roues.forEach((r, i) => {
      if (!r.pivot.visible) return;
      r.roue.updateWorldMatrix(true, false);
      out.push({ nom: "roue", indice: i, position: new THREE.Vector3().setFromMatrixPosition(r.roue.matrixWorld), creer: () => { const o = new THREE.Mesh(r.roue.geometry, OPAQUE); o.castShadow = true; r.roue.matrixWorld.decompose(o.position, o.quaternion, o.scale); return o; } });
    });
    return out;
  }
  /** Ôte une pièce de la caisse (elle reste absente jusqu'à la réparation). Pour une roue, passer par detacherRoue. */
  retirerPiece(nom: NomPiece | string) {
    const plages = this.geo.pieces.get(nom);
    if (!plages || this.retirees.has(nom)) return;
    this.retirees.add(nom);
    this.tole.cacher(this.corps, ...plages.opaque);
    if (this.verre) this.tole.cacher(this.verre, ...plages.verre);
    for (const [m, p] of this.garnitures.get(nom) ?? []) this.tole.cacher(m, ...p);
  }

  /** Applique l'état des vitrages (fissures feuilletées, grains trempés ou disparition). Coût nul tant que tout est intact. */
  appliquerVitres(vs: EtatVitres) {
    if (!this.verre) return;
    const abime = vs.pareBrise > 0 || vs.lunette > 0 || vs.gauche > 0 || vs.droite > 0;
    if (!abime) {
      if (this.matVitre) {
        this.verre.material = VERRE;
        this.matVitre.maj(vs, typeVerre("pareBrise", this.annee, this.pays) === "feuillete");
      }
      if (this.masqueVitres) { this.masqueVitres = null; this.toleFaite?.masquerSommets(this.verre, null); }
      return;
    }
    if (!this.donneesVitres) this.donneesVitres = preparerVitres(this.verre.geometry);
    if (!this.matVitre) this.matVitre = creerMateriauVitreJoueur();
    this.verre.material = this.matVitre.material;
    this.matVitre.maj(vs, typeVerre("pareBrise", this.annee, this.pays) === "feuillete");
    const aEclate = vs.pareBrise === 2 || vs.lunette === 2 || vs.gauche === 2 || vs.droite === 2;
    if (aEclate) {
      if (!this.masqueVitres) this.masqueVitres = new Uint8Array(this.donneesVitres.nombreSommets);
      else this.masqueVitres.fill(0);
      ORDRE_VITRES.forEach((nom, id) => {
        if (vs[nom] === 2) for (const si of this.donneesVitres!.sommetsParVitre[id]) this.masqueVitres![si] = 1;
      });
      this.tole.masquerSommets(this.verre, this.masqueVitres);
    } else if (this.masqueVitres) {
      this.masqueVitres = null;
      this.toleFaite?.masquerSommets(this.verre, null);
    }
  }

  /** Modèle remplacé : sa matière de vitres abîmées ne doit plus être tenue à jour à chaque image (`eclaircirVitres`). */
  liberer() {
    if (!this.matVitre) return;
    if (this.verre) this.verre.material = VERRE;
    this.matVitre.liberer(); this.matVitre.material.dispose(); this.matVitre = null;
  }
  /** Un creux au moins se voit sur la caisse. */
  get cabosse() { return Boolean(this.toleFaite && !this.toleFaite.intact); }
  reparer() {
    this.toleFaite?.reparer(); this.rayures.effacer(); this.airbags?.retirer();
    this.retirees.clear();
    if (this.verre && this.matVitre) this.verre.material = VERRE;
    this.masqueVitres = null;
    for (const r of this.roues) { r.pivot.visible = true; r.pivot.position.x = r.x; r.pivot.position.z = r.z; }
  }

  /** Redonne à un modèle neuf l'aspect des dégâts déjà subis (après un passage à l'atelier). */
  montrerDegats(d: EtatDegats, largeur: number, longueur: number) {
    this.rayures.lire(d.rayures); this.airbags?.gonfler(d.airbags, POSE);
    const L = longueur / 2, l = largeur / 2;
    const coups: [number, number, number, number, number][] = [[d.avant, 0, -L, 0, 1], [d.arriere, 0, L, 0, -1], [d.gauche, -l, 0, 1, 0], [d.droite, l, 0, -1, 0]];
    for (const [force, x, z, nx, nz] of coups) if (force > 0.05) this.deformer(x, z, nx, nz, force * 1.8);
    if (d.toit > 0.05) for (const c of [-1, 1]) this.tole.tasser(c * l * 0.68, 0.1, d.toit * 0.2);
    d.roues.forEach((r, i) => { if (r >= 1) this.detacherRoue(i); });
    if (d.aileronPerdu) this.casserAileron();
    if (d.pareChocsAvPerdu) this.retirerPiece("pareChocsAv");
    if (d.pareChocsArPerdu) this.retirerPiece("pareChocsAr");
    this.appliquerVitres(d.vitres);
  }

  suivre(v: Voiture, freine: boolean, interieur: boolean) {
    const c = this.repereCaisse, h = v.fiche.cgHauteur;
    this.racine.position.set(v.x, v.y, v.z); c.rotation.set(v.tangage, -v.cap, -v.roulis); c.position.set(0, -h, 0).applyEuler(c.rotation);
    const tole = this.toleFaite;
    this.rayures.peindre(this.corpsMesh.geometry); tole?.rafraichir(); if (tole) this.ombre.suivre(tole);
    const abime = tole && !tole.intact;
    v.roues.forEach((r, i) => {
      const m = this.roues[i], deg = v.degats ? v.degats.roues[i] : 0, cote = i % 2 === 0 ? -1 : 1;
      const voile = deg > 0.12 ? Math.sin(r.tour) * deg * 0.18 : 0;
      m.pivot.position.y = v.fiche.rayonRoue + Math.max(-0.09, Math.min(0.1, r.comp)) - (v.ennuis.plat?.roue === i ? (v.ennuis.plat.jante ? 0.075 : 0.045) * v.ennuis.plat.mou : 0);
      if (abime) { const d = tole.deplacement(m.x, 0, m.z - this.zMid, TMP); m.pivot.position.x = m.x + d.x; m.pivot.position.z = m.z + d.z; }
      m.pivot.rotation.y = (r.avant ? -v.braquage : 0) + voile;
      m.pivot.rotation.z = deg > 0.12 ? cote * deg * 0.32 : 0;
      m.roue.rotation.x = -r.tour;
    });
    const a = this.feuxVivants, bout = (o: THREE.Object3D) => (o.parent === this.escamotables ? 0 : undefined);
    if (this.feux) vestirFeux(this.feux, a, freine ? STOP : FEU, FEU_MORT);
    this.stop.visible = freine; if (freine) vestirFeux(this.stop, a, STOP_HALO);
    for (const o of this.projecteurs) vestirFeux(o, a, PHARE, PHARE_MORT, bout(o));
    for (const o of this.halos) vestirFeux(o, a, HALO, undefined, bout(o));
    if (this.escamotables) {
      const cible = nuitActuelle() > 0.15 ? 1 : 0;
      this.ouverturePhares += (cible - this.ouverturePhares) * 0.12;
      // Rentrés, ils sont couchés sous le capot, la glace vers le bas ; ouverts, ils regardent la route.
      this.escamotables.rotation.x = (this.ouverturePhares - 1) * 0.95;
      this.escamotables.visible = this.ouverturePhares > 0.03;
    }
    (this.volant.children[0] as THREE.Object3D).rotation.z = -v.braquage * 6;
    this.airbags?.suivre(Math.max(0, Math.min(0.1, this.temps - this.vuA))); this.vuA = this.temps;
    // Au volant, la tôle porte son ombre dans l'habitacle, et le soleil entre par les vitres.
    if (interieur !== this.dedans) { this.dedans = this.corpsMesh.castShadow = interieur; this.ombre.asseoir(interieur); this.conducteur.racine.traverse((o) => { o.castShadow = interieur; }); }
    this.conducteur.tenir(-v.braquage * 6, interieur);
    // Gros choc : le volant recule et le conducteur est écrasé avec l'habitacle. En vue intérieure, seuls ses bras se voient et reculent.
    const t = this.toleFaite, fort = !!t && !!this.mannequin && t.pire > CHOC_CONDUCTEUR, p = this.volantRepos;
    if (fort) t.deplacement(p.x, p.y, p.z, TMP, 0); else TMP.set(0, 0, 0);
    this.volant.position.copy(p).add(TMP);
    this.conducteur.racine.position.copy(fort && interieur ? TMP : ZERO);
    this.conducteur.racine.visible = !fort || interieur;
    if (this.mannequin) {
      // Plaqué contre son dossier et tassé, d'autant plus que l'habitacle a cédé.
      const k = fort ? Math.min(1, 0.35 + (t!.pire - CHOC_CONDUCTEUR) * 1.3) : 0, m = this.mannequin, zD = p.z + 0.72, yA = p.y - 0.42;
      m.visible = fort && !interieur; m.scale.set(1 + 0.12 * k, 1 - 0.24 * k, 1 - 0.42 * k); m.position.set(-p.x * 0.12 * k, yA * 0.24 * k, zD * 0.42 * k);
      if (this.clients) { this.clients.scale.copy(m.scale); this.clients.position.set(0, m.position.y, m.position.z); }
    }
    if (interieur) {
      const angle = (x: number) => 3.93 - Math.min(1.02, Math.max(0, x)) * 4.71;
      if (this.numerique) this.numerique.suivre(v.tours, v.vitesse * 3.6, v.carburant / v.capaciteReservoir, performance.now() / 1000);
      else {
      // Électrique : le premier cadran montre la puissance, sous le zéro quand la batterie se recharge.
      const e = v.fiche.electrique ? v.energie : null;
      if (e) { const x = Math.max(-0.2, Math.min(1, e.flux.batterie / (crete(v.fiche.couple) * 0.7355))); this.jauge += (x - this.jauge) * 0.15; this.aiguilles[0].rotation.z = angle(ZERO_PUISSANCE + this.jauge * (1 - ZERO_PUISSANCE)); }
      else this.aiguilles[0].rotation.z = angle(v.tours / (this.echelles.tours || v.fiche.rupteur));
      this.aiguilles[1].rotation.z = angle((v.vitesse * 3.6) / this.echelles.vitesse);
      }
      if (this.suralim) this.suralim.rotation.z = angle(0.08 + v.pressionTurbo * 0.78);
    }
  }
}
