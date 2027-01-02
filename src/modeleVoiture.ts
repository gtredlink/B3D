// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Carrosseries paramétrées pour toutes les voitures du catalogue et le trafic (même architecture auto*). */
import { geoStop, troisiemeFeu } from "./feuxStop.ts";
import type { Gyro } from "./modeleSecours.ts";
import { ficheSecours } from "./flotteSecours.ts";
import * as THREE from "three";
import { geometrieVolume, OmbrePleine, relever, type RoueOmbre, tracerVolume } from "./volumeOmbre.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { assembler, geometries, type Geometries } from "./autoCaisse.ts";
import { conducteurTrafic } from "./autoConducteur.ts";
import { geoEscamotables } from "./autoDetails.ts";
import { M, Soupe } from "./autoCoque.ts";
import { Froisseur, profondeurChoc, profondeurExtreme, type Genre } from "./autoFroissage.ts";
import { APPEL_HALO, centres, CircuitFeux, CLIGNO_ALLUME, CLIGNO_ETEINT, eclairerTout, nuitActuelle, ENVERS, FEU, FEU_MORT, geoHalos, HALO, OPAQUE, PHARE, PHARE_MORT, STOP, STOP_HALO, VERRE, vestirFeux } from "./autoMatieres.ts";
import { geoRoue, rangerRoue } from "./autoRoues.ts";
import { construireBus } from "./modeleBus.ts";
import { construireUtilitaire } from "./modeleUtilitaire.ts";
import { creerOmbreUsager } from "./ombres.ts";
import { RAYON_ROUE, TYPES } from "./trafic.ts";
import { MOTOS } from "./motos.ts";
import { type FicheVoiture, VOITURES } from "./voitures.ts";
import { centrePiece, copierPiece } from "./autoJoueur.ts";
import { ModeleVelo } from "./modeleVelo.ts";
import { ModeleMotoUsager } from "./modeleMotoUsager.ts";
import { affiner } from "./autoFroissage.ts";
import { type Frotteur, Rayures } from "./rayures.ts";
import { materiauVitreTrafic, preparerVitres, type DonneesVitresGeo } from "./vitres.ts";

export { ModeleVoiture, type NomPiece, type PieceDetachable } from "./autoJoueur.ts";

/** Réglage d'éclairage de nuit partagé par toutes les voitures. */
export function allumerFeux(nuit: number) {
  eclairerTout(nuit);
}

/** Douze teintes réalistes de parc automobile européen (cohérent avec NB_TEINTES = 12 dans trafic.ts). */
const TEINTES = [
  0xe8eaed, // blanc nacré
  0xb9bfc7, // gris argent
  0x5e6570, // gris anthracite
  0x20242c, // noir profond
  0x2f5f9a, // bleu roi
  0x4b779b, // bleu glacier
  0x9c2832, // rouge grenat
  0xc8372d, // rouge vif
  0x3d6b52, // vert anglais
  0x8e7d63, // sable / champagne
  0x5d4a40, // brun taupe
  0xd69b27, // ocre moutarde
];

const TAXI_SIGNE = new THREE.MeshBasicMaterial({ color: 0xf4c430, toneMapped: false });

interface ModeleBase {
  geo: Geometries;
  /** Place des gyrophares d'un véhicule de secours. */ gyros?: Gyro[];
  /** Triangles du conducteur dans la caisse : premier, nombre. */
  occupant?: readonly [number, number];
  halo: THREE.BufferGeometry; /** Éclat du freinage. */ stop: THREE.BufferGeometry;
  /** Volume d'ombre, roues comprises ; `ombreVide` : sans le conducteur. */
  ombre: THREE.BufferGeometry; ombreVide: THREE.BufferGeometry;
  escamotables?: { opaque: THREE.BufferGeometry; phare: THREE.BufferGeometry | null; halo: THREE.BufferGeometry };
  av: number; ar: number; rayon: number; voie: number; pneu: number;
  jante: "cinq" | "cinqDouble" | "multi" | "tole" | "six";
  couleurJante: number;
  taxi?: boolean;
  yTaxi?: number;
  /** Venues de l'usine : une roue, et les quatre en une géométrie pour un véhicule garé. */
  roue?: THREE.BufferGeometry; roues?: THREE.BufferGeometry;
}

const bases = new Map<string, ModeleBase>();
const TMP1 = new THREE.Vector3(), TMP2 = new THREE.Vector3();

/** Construit un camion porteur, un bus, un camping-car ou un grand fourgon dans la même soupe que les voitures. */
type SansOmbre = Omit<ModeleBase, "ombre" | "ombreVide">;
/** Ajoute les volumes d'ombre, tirés de la carrosserie bâtie. */
function ombrer(b: SansOmbre): ModeleBase {
  const roues = [b.av, b.ar].flatMap((z) => [-1, 1].map((s): RoueOmbre => ({ x: (s * b.voie) / 2, y: b.rayon, z, r: b.rayon, l: b.pneu }))), corps = relever([{ geo: b.geo.opaque }]), verre = b.geo.verre ? relever([{ geo: b.geo.verre }]) : new Float32Array(0);
  const tracer = (c: Float32Array) => { const t = new Float32Array(c.length + verre.length); t.set(c); t.set(verre, c.length); const g = geometrieVolume(tracerVolume(t, roues)); g.userData.partage = true; return g; }, ombre = tracer(corps), o = b.occupant; if (!o?.[1]) return { ...b, ombre, ombreVide: ombre };
  const vide = new Float32Array(corps.length - o[1] * 9); vide.set(corps.subarray(0, o[0] * 9)); vide.set(corps.subarray((o[0] + o[1]) * 9), o[0] * 9); return { ...b, ombre, ombreVide: tracer(vide) };
}
function construireLourd(modele: string, L: number, l: number, h: number, coul: number): SansOmbre {
  const so = new Soupe(), D = L / 2, bus = modele === "bus", petit = modele === "campingcar" || modele === "fourgon", pneu = petit ? 0.225 : 0.29;
  let av = -L * 0.56 * 0.52, ar = L * 0.56 * 0.48, r = 0.48;
  if (bus) construireBus(so, { L, l, h, av, ar, r }, coul);
  else ({ av, ar, r } = construireUtilitaire(so, modele as "porteur" | "campingcar" | "fourgon", { L, l, h }, coul));
  const geo = geometries(so);
  for (const g of [geo.opaque, geo.verre, geo.feu, geo.phare, geo.clignos[0], geo.clignos[1]]) {
    if (g) g.userData.partage = true;
  }
  const halo = geoHalos(centres(geo.phare, -0.04), centres(geo.feu, 0.04), -D);
  const stop = geoStop(centres(geo.feu, 0.04)); halo.userData.partage = stop.userData.partage = true;
  return {
    geo, halo, stop, av, ar, rayon: r, voie: (modele === "campingcar" ? l - 0.2 : l) - pneu * 1.2, pneu,
    jante: "tole",
    couleurJante: petit ? 0xb4bac2 : 0x7b828e,
  };
}

/** Taxi : lumineux de toit et filet, teinte de la compagnie. */
const estTaxi = (id?: string) => Boolean(id?.startsWith("taxi"));
const ficheDe = (type: number) => (TYPES[type].fiche && !TYPES[type].deux ? VOITURES.find((v) => v.id === TYPES[type].fiche) : undefined);
/** Voiture du catalogue : une fois sur deux sa couleur d'origine, sinon une teinte courante. */
function teinteDe(type: number, teinte: number) {
  const g = TYPES[type], f = ficheDe(type);
  if (g.livree) return f!.visuel.couleur;
  // Un taxi garde sa peinture d'origine ; une hybride de série devient taxi en blanc, gris ou noir.
  if (g.taxi) return f && !/^taxi/.test(f.id) ? [f.visuel.couleur, TEINTES[0], TEINTES[1], 0x1e242c][teinte % 4] : f!.visuel.couleur;
  return f ? [f.visuel.couleur, TEINTES[0], f.visuel.couleur, TEINTES[2], TEINTES[5], TEINTES[3]][teinte % 6] : TEINTES[teinte % TEINTES.length];
}

export const gabaritExpo = (f: FicheVoiture): Pick<(typeof TYPES)[number], "modele" | "L" | "l" | "h" | "fiche"> => ({ fiche: f.id, modele: f.visuel.carrosserie, L: f.longueur, l: f.largeur, h: f.visuel.hauteur });
/** Voiture d'exposition : le modèle léger de la circulation, sans conducteur, feux éteints. `liberer` rend ses géométries, qui ne sont partagées avec personne. */
export function creerExposition(f: FicheVoiture): { racine: THREE.Group; liberer: () => void } {
  const m = new ModeleUsager(0, 0, f); m.casserFeux(15); m.freiner(false);
  const geos = m.geometriesExpo();
  return { racine: m.racine, liberer: () => { for (const g of geos) g.dispose(); } };
}

/** Modèle d'un usager selon son type : voiture, utilitaire ou moto. */
export type UsagerVisible = ModeleUsager | ModeleMotoUsager | ModeleVelo;
export function creerUsager(type: number, teinte: number): UsagerVisible {
  const g = TYPES[type];
  return g.velo ? new ModeleVelo(teinte) : g.deux ? new ModeleMotoUsager(MOTOS.find((m) => m.id === g.fiche)!, teinte, g.l, g.L) : new ModeleUsager(type, teinte);
}

/** Construit (et met en cache) une voiture ou un utilitaire du trafic avec la vraie architecture auto*. */
function baseUsager(type: number, teinte: number, expo?: FicheVoiture, pilote = false): ModeleBase {
  if (pilote) return batirBase(type, teinte, expo, true);
  if (expo) { const b = expos.get(expo.id); if (b) { expos.delete(expo.id); return b; } return batirBase(type, teinte, expo); }
  const cle = cleBase(type, teinte), deja = bases.get(cle); if (deja) return deja;
  const b = batirBase(type, teinte); bases.set(cle, b); return b;
}
const cleBase = (type: number, teinte: number) => `${type}-${teinteDe(type, teinte)}`;
/** Modèles d'exposition venus de l'usine, pris une seule fois. */
const expos = new Map<string, ModeleBase>();
// Guichet de l'usine (`usine.ts`) : fabriquer sans rien garder, savoir ce qui est prêt, ranger ce qui revient.
export function fabriquerAuto(type: number, teinte: number, expo?: string): unknown {
  const b = batirBase(type, teinte, expo ? ficheSecours(expo) ?? VOITURES.find((f) => f.id === expo) : undefined), roue = geoRoue(b.rayon, b.pneu, b.jante, b.couleurJante, 0.5).clone();
  return { ...b, roue, roues: quatreRoues(b, roue) }; // des copies : l'original reste en réserve quand les tampons partent
}
/** Les quatre roues d'un véhicule garé, en une géométrie. */
function quatreRoues(b: ModeleBase, roue: THREE.BufferGeometry) {
  const l: THREE.BufferGeometry[] = []; for (const z of [b.av, b.ar]) for (const s of [-1, 1]) l.push(s > 0 ? roue.clone().translate(b.voie / 2, b.rayon, z) : roue.clone().rotateY(Math.PI).translate(-b.voie / 2, b.rayon, z)); return mergeGeometries(l);
}
export const autoPrete = (type: number, teinte: number, expo?: string) => (expo ? expos.has(expo) : bases.has(cleBase(type, teinte)));
export function deposerAuto(o: unknown, type: number, teinte: number, expo?: string) { const b = o as ModeleBase; if (b.roue) rangerRoue(b.roue, b.rayon, b.pneu, b.jante, b.couleurJante, 0.5); if (expo) expos.set(expo, b); else bases.set(cleBase(type, teinte), b); }
function batirBase(type: number, teinte: number, expo?: FicheVoiture, pilote = false): ModeleBase {
  const g = expo ? gabaritExpo(expo) : TYPES[type], m = g.modele, taxi = expo ? estTaxi(expo.id) : Boolean(TYPES[type].taxi);
  const coul = expo ? expo.visuel.couleur : teinteDe(type, teinte);
  let b: SansOmbre;
  if (!g.fiche && (m === "porteur" || m === "bus" || m === "campingcar" || m === "fourgon")) {
    b = construireLourd(m, g.L, g.l, g.h, coul);
  } else {
    const carr = m === "fourgonnette" ? "fourgon" : m;
    const f = expo ?? ficheDe(type), vis = f?.visuel;
    const emp = f ? f.empattement : g.L * (m === "fourgon" ? 0.61 : m === "pickup" ? 0.60 : 0.58);
    const r = f ? f.rayonRoue : g.h > 1.7 ? 0.35 : g.L < 4 ? 0.30 : 0.325;
    const ca = assembler(
      f ? { id: f.id, carrosserie: vis!.carrosserie, signature: vis!.signature, L: g.L, l: g.l, h: g.h, emp, r, electrique: f.electrique, moteur: f.architecture } : { id: `${m}_${teinte}`, carrosserie: carr, L: g.L, l: g.l, h: g.h, emp, r },
      coul, f ? 0.7 : 0.52, f ? { bandes: vis!.bandes, aileron: vis!.aileron, taxi, service: expo ? vis!.service : undefined } : { taxi },
    );
    if (!expo && TYPES[type].radar) boitiersRadar(ca);
    const vides = ca.so.nt; if (pilote) conducteurTrafic(ca.so, ca, 4, false, true); else if (!expo) conducteurTrafic(ca.so, ca, teinte + type, !taxi && !ca.secours && !TYPES[type].radar && (teinte * 7 + type * 3) % 5 < 2); // deux voitures sur cinq roulent à deux
    const geo = geometries(ca.so), occupant = expo && !pilote ? undefined : placeOccupant(ca.so, vides, geo);
    for (const gg of [geo.opaque, geo.verre, geo.feu, geo.phare, geo.clignos[0], geo.clignos[1]]) {
      if (gg) gg.userData.partage = true;
    }
    const halo = geoHalos(centres(geo.phare, -0.04), centres(geo.feu, 0.04), ca.c.zAv);
    const stop = geoStop(centres(geo.feu, 0.04), troisiemeFeu(ca)); halo.userData.partage = stop.userData.partage = true;
    const yTaxi = taxi ? ca.carene.surDessus(ca.c.zSommet, 0, new THREE.Vector3()).y + 0.055 : undefined;
    // Phares escamotables : une pièce à part, sortie la nuit seulement.
    const esc = geoEscamotables(ca);
    let escamotables: ModeleBase["escamotables"];
    if (esc) {
      const ge = geometries(esc.groupe.userData.soupe as Soupe), h = geoHalos(esc.halos, [], null, 0.18);
      for (const gg of [ge.opaque, ge.phare, h]) if (gg) { gg.translate(0, esc.pivotY, esc.pivotZ); gg.userData.partage = true; }
      escamotables = { opaque: ge.opaque, phare: ge.phare, halo: h };
    }
    b = {
      escamotables, geo, gyros: (ca.secours ?? ca.toitService)?.gyros, occupant, halo, stop, av: ca.c.zEssAv, ar: ca.c.zEssAr, rayon: r,
      voie: Math.max(1.2, g.l - ca.t.pneu - 0.04), pneu: ca.t.pneu,
      jante: ca.t.jante === "evasee" || ca.t.jante === "galbee" || ca.t.jante === "vedette" || ca.t.jante === "muscle60" || ca.t.jante === "boulonnee" || ca.t.jante === "helice" || ca.t.jante === "lucarnes" ? "cinq" : ca.t.jante === "crampons" ? "six" : ca.t.jante === "sept" || ca.t.jante === "ramure" || ca.t.jante === "octave" || ca.t.jante === "rayons" ? "multi" : ca.t.jante === "eclats" || ca.t.jante === "bicolore" || ca.t.jante === "vrille" ? "cinqDouble" : ca.t.jante === "croisillon" || ca.t.jante === "trous" || ca.t.jante === "hublots" || ca.t.jante === "pleine" || ca.t.jante === "turbine" || ca.t.jante === "etoile" || ca.t.jante === "fourche" || ca.t.jante === "tirets" ? "cinqDouble" : ca.t.jante,
      couleurJante: ca.t.jante === "tole" ? 0x8a919b : ca.t.jante === "eclats" ? 0x6d737b : 0xbcc2cc,
      taxi, yTaxi,
    };
  }
  return ombrer(b);
}

/** Voiture-radar : un boîtier noir sur la planche de bord, un autre sur la plage arrière. Rien d'autre ne la trahit. */
function boitiersRadar(ca: ReturnType<typeof assembler>) {
  const { so } = ca, p = new THREE.Vector3(), haut = (z: number) => ca.carene.surDessus(z, 0, p).y, milieu = (ca.c.zBaie + ca.c.zAr) / 2;
  // Pied du pare-brise et de la lunette, lus sur les vitres elles-mêmes.
  const bas = { av: Infinity, ar: Infinity };
  for (let k = 0; k < so.nt; k++) if (so.m[k] === M.VERRE) for (let q = 0; q < 3; q++) { const o = k * 27 + q * 9, z = so.v[o + 2]; if (Math.abs(so.v[o]) > 0.25) continue; const c = z < milieu ? "av" : "ar"; bas[c] = Math.min(bas[c], so.v[o + 1]); }
  const poser = (base: number, depart: number, sens: 1 | -1, l: number, h: number, L: number) => {
    let z = depart; for (let k = 0; k < 160 && haut(z) < base + h + 0.05; k++) z += sens * 0.02; z += sens * (L / 2 + 0.03);
    so.geo(new THREE.BoxGeometry(l, h, L), M.PLASTIQUE, 0x060708, new THREE.Matrix4().makeTranslation(0, base + h / 2, z));
    // Façade cerclée de clair et filtre rouge : lisible derrière une vitre teintée.
    const face = (r: number, teinte: number, e: number) => so.geo(new THREE.CylinderGeometry(r, r, 0.014, 16).rotateX(Math.PI / 2), M.LAQUE, teinte, new THREE.Matrix4().makeTranslation(-l * 0.16, base + h / 2, z - sens * (L / 2 + e)));
    face(h * 0.4, 0xb9c0c8, 0.004); face(h * 0.33, 0xb01c22, 0.011);
    so.geo(new THREE.BoxGeometry(l * 0.24, h * 0.34, 0.014), M.LAQUE, 0xdfe6ee, new THREE.Matrix4().makeTranslation(l * 0.27, base + h / 2, z - sens * (L / 2 + 0.005)));
  };
  if (bas.av < Infinity) poser(bas.av, ca.c.zBaie, 1, 0.34, 0.16, 0.16);
  if (bas.ar < Infinity) poser(bas.ar - 0.02, ca.c.zAr - 0.04, -1, 0.42, 0.18, 0.14);
}
/** Le conducteur est ajouté en dernier et n'appartient à aucune pièce : ses triangles ferment le premier bloc de la caisse, avant les pièces détachables. */
function placeOccupant(so: Soupe, vides: number, geo: Geometries): readonly [number, number] {
  let n = 0; for (let t = vides; t < so.nt; t++) if (so.m[t] < 8) n++;
  let fin = geo.opaque.getAttribute("position").count / 3; for (const p of geo.pieces.values()) if (p.opaque[1]) fin = Math.min(fin, p.opaque[0] / 3);
  return [fin - n, n];
}

/** Géométries d'un véhicule garé, partagées avec la circulation et entre toutes les places. */
export interface PiecesGarees { caisse: THREE.BufferGeometry; roues: THREE.BufferGeometry; ombre: THREE.BufferGeometry; verre: THREE.BufferGeometry | null; feu: THREE.BufferGeometry | null; phare: THREE.BufferGeometry | null; clignos: readonly (THREE.BufferGeometry | null)[] }
const garees = new Map<string, PiecesGarees>();
type Garee = { fiche: string | null; type: number; teinte: number };
export const couleurGaree = (v: Garee) => (v.type >= 0 ? teinteDe(v.type, v.teinte) : VOITURES.find((f) => f.id === v.fiche)!.visuel.couleur);
const cleGaree = (v: Garee) => `${v.type < 0 ? v.fiche : v.type}-${couleurGaree(v)}`;
/** Carrosserie déjà bâtie, pour une autre place ou pour la circulation : la montrer ne coûte presque rien. */
export const garePrete = (v: Garee) => garees.has(cleGaree(v)) || bases.has(cleGaree(v));
/** Même caisse sans les triangles de ses occupants : les sommets restent partagés. Gardée : la jeter rendrait aussi les tampons de la caisse pleine. */
const vides = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function sansOccupant(caisse: THREE.BufferGeometry, [d, n]: readonly [number, number]): THREE.BufferGeometry {
  const deja = vides.get(caisse); if (deja) return deja;
  const total = caisse.getAttribute("position").count, ix = new Uint32Array(total - n * 3); for (let i = 0; i < ix.length; i++) ix[i] = i < d * 3 ? i : i + n * 3;
  const g = new THREE.BufferGeometry(); for (const a of Object.keys(caisse.attributes)) g.setAttribute(a, caisse.getAttribute(a)); g.setIndex(new THREE.BufferAttribute(ix, 1)); vides.set(caisse, g); return g;
}
/** Modèle de la circulation sans son conducteur ; un modèle qui n'y roule pas est bâti à part, une seule fois. */
export function piecesGarees(v: Garee): PiecesGarees {
  const cle = cleGaree(v), deja = garees.get(cle); if (deja) return deja;
  const b = v.type >= 0 ? baseUsager(v.type, v.teinte) : baseUsager(0, 0, VOITURES.find((f) => f.id === v.fiche)!);
  const caisse = b.occupant?.[1] ? sansOccupant(b.geo.opaque, b.occupant) : b.geo.opaque;
  const p: PiecesGarees = { ombre: b.ombreVide, caisse, roues: b.roues ?? quatreRoues(b, geoRoue(b.rayon, b.pneu, b.jante, b.couleurJante, 0.5)), verre: b.geo.verre, feu: b.geo.feu, phare: b.geo.phare, clignos: b.geo.clignos };
  garees.set(cle, p); return p;
}

export class ModeleUsager {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  readonly av: number; readonly ar: number; readonly gyros: readonly Gyro[]; readonly rayonRoue: number;
  readonly couleur: number;
  endommage = false;
  readonly moto = false;
  /** Moteur touché : la carcasse fume. */
  fume = false;
  private largeur: number; private longueur: number;
  /** Du milieu de la caisse à l'origine du modèle, le long du véhicule, m. */
  get milieu() { const g = this.geo.opaque; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!; return (b.min.z + b.max.z) / 2; }
  private geo: Geometries; private retirees = new Set<string>();
  private corpsMesh: THREE.Mesh;
  /** Triangles du conducteur et de son passager dans la caisse : premier, nombre. */
  readonly occupant: readonly [number, number] | undefined;
  private enversMesh: THREE.Mesh;
  /** De loin, l'intérieur de la caisse derrière les vitres ne se voit pas : la moitié des triangles en moins. */
  approcher(d: number) { this.enversMesh.visible = d < 45; }
  private verreMesh: THREE.Mesh | null = null;
  private feux: THREE.Mesh | null = null;
  private optiques: THREE.Mesh | null = null;
  private clignos: (THREE.Mesh | null)[] = [null, null];
  private essieux: THREE.Group[] = []; private rayon: number;
  private halo: THREE.Mesh; private stop: THREE.Mesh; private circuit = new CircuitFeux();
  private sortis: THREE.Group | null = null; private phareSorti: THREE.Mesh | null = null; private haloSorti: THREE.Mesh | null = null;
  private tole: Froisseur | null = null; private ombre: OmbrePleine;
  private demi: number;
  private vitresEtat: [number, number, number, number] = [0, 0, 0, 0];
  private donneesVitres: DonneesVitresGeo | null = null;
  private masqueVitres: Uint8Array | null = null;

  /** `pilote` : un autre joueur au volant, casque et combinaison blancs. */
  constructor(type: number, teinte: number, expo?: FicheVoiture, pilote = false) {
    const g = expo ? gabaritExpo(expo) : TYPES[type];
    this.couleur = expo ? expo.visuel.couleur : teinteDe(type, teinte); this.largeur = g.l; this.longueur = g.L;
    const b = baseUsager(type, teinte, expo, pilote);
    this.geo = b.geo; this.gyros = b.gyros ?? []; this.rayonRoue = b.rayon; this.av = b.av; this.ar = b.ar; this.demi = b.voie / 2;

    const maille = (geo: THREE.BufferGeometry, m: THREE.Material, ombre = true) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = ombre;
      this.racine.add(o);
      return o;
    };
    this.occupant = b.occupant; this.corpsMesh = maille(b.geo.opaque, OPAQUE); this.corpsMesh.castShadow = false;
    this.ombre = new OmbrePleine(b.ombre, () => [this.corpsMesh, this.verreMesh].filter((m) => m !== null), () => this.essieux.filter((e) => e.visible).flatMap((e) => [-1, 1].map((s) => ({ x: e.position.x + s * this.demi, y: e.position.y, z: e.position.z, r: b.rayon, l: b.pneu })))); this.racine.add(this.ombre.maille);
    this.enversMesh = maille(b.geo.opaque, ENVERS, false);
    if (b.geo.verre) { this.verreMesh = maille(b.geo.verre, VERRE, false); this.verreMesh.renderOrder = 2; }
    if (b.geo.feu) this.feux = maille(b.geo.feu, FEU, false);
    if (b.geo.phare) this.optiques = maille(b.geo.phare, PHARE, false);
    this.clignos = b.geo.clignos.map((cg) => (cg ? maille(cg, CLIGNO_ETEINT, false) : null));
    this.halo = new THREE.Mesh(b.halo, HALO); this.stop = new THREE.Mesh(b.stop, STOP_HALO); this.stop.visible = false; this.racine.add(this.halo, this.stop);
    if (b.escamotables) {
      const e = b.escamotables, gr = new THREE.Group(), avant = this.racine; this.sortis = gr;
      gr.add(new THREE.Mesh(e.opaque, OPAQUE)); if (e.phare) gr.add(this.phareSorti = new THREE.Mesh(e.phare, PHARE));
      gr.add(this.haloSorti = new THREE.Mesh(e.halo, HALO)); gr.visible = nuitActuelle() > 0.15; avant.add(gr);
    }

    if (b.taxi && b.yTaxi !== undefined) {
      const signe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.09), TAXI_SIGNE);
      signe.position.set(0, b.yTaxi, 0);
      this.racine.add(signe);
    }

    this.rayon = b.rayon;
    const rGeo = geoRoue(b.rayon, b.pneu, b.jante, b.couleurJante, 0.5);
    this.essieux = [b.av, b.ar].map((z) => {
      const essieu = new THREE.Group();
      essieu.position.set(0, b.rayon, z);
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(rGeo, OPAQUE);
        w.position.x = s * this.demi;
        w.scale.x = s;
        w.receiveShadow = true;
        essieu.add(w);
      }
      this.racine.add(essieu);
      return essieu;
    });

    if (typeof document !== "undefined") this.racine.add(creerOmbreUsager(g.l * 1.15, g.L * 1.08));
    this.racine.rotation.order = "YXZ";
  }

  private plein: THREE.BufferGeometry | null = null;
  /** Conducteur descendu : sa place se vide. Une tôle redécoupée par un choc ne sait plus quels triangles sont les siens : il y reste. */
  vider(oui: boolean) {
    if (oui === (this.plein !== null)) return;
    if (!oui) { this.corpsMesh.geometry = this.enversMesh.geometry = this.plein!; this.plein = null; return; }
    const g = this.corpsMesh.geometry; if (!this.occupant?.[1] || g.index || g.getAttribute("position").count !== this.geo.opaque.getAttribute("position").count) return;
    this.plein = g; this.corpsMesh.geometry = this.enversMesh.geometry = sansOccupant(g, this.occupant);
  }

  /** Géométries propres à ce modèle (hors roues, communes à tout le monde) : à libérer pour une voiture d'exposition. */
  geometriesExpo(): THREE.BufferGeometry[] {
    const roues = new Set(this.essieux.flatMap((e) => e.children)), l: THREE.BufferGeometry[] = [];
    this.racine.traverse((o) => { if (o instanceof THREE.Mesh && !roues.has(o)) l.push(o.geometry); });
    return l;
  }

  /** Tôle froissable : les géométries partagées ne sont clonées qu'au premier choc. */
  /** Tôle extérieure, pour y poser une livrée. */
  get caisse(): THREE.Mesh { return this.corpsMesh; }
  private froisseur() {
    this.vider(false);
    if (!this.tole) {
      const cloner = (m: THREE.Mesh, genre: Genre) => {
        // Une tôle à grandes facettes se plie mal : on la recoupe, sauf si des pièces détachables y sont repérées par plages.
        const source = genre === "tole" && !this.geo.pieces.size ? affiner(m.geometry, this.longueur > 6 ? 0.45 : 0.3) : m.geometry;
        m.geometry = source.clone();
        delete m.geometry.userData.partage;
        return { mesh: m, source, genre };
      };
      const liste: { mesh: THREE.Mesh; source: THREE.BufferGeometry; genre: Genre }[] = [cloner(this.corpsMesh, "tole")];
      this.enversMesh.geometry = this.corpsMesh.geometry;
      if (this.verreMesh) liste.push(cloner(this.verreMesh, "verre"));
      for (const m of [this.feux, this.optiques, ...this.clignos]) if (m) liste.push(cloner(m, "feu"));
      this.tole = new Froisseur(liste, {});
    }
    this.endommage = true;
    return this.tole;
  }

  private rayures: Rayures | null = null;
  /** Frottement contre le joueur : la peinture garde la trace, même si la tôle n'a rien. */
  rayer(x: number, z: number, nx: number, nz: number, metres: number, quoi: Frotteur) {
    const r = (this.rayures ??= new Rayures(this.longueur, this.largeur)), avant = this.endommage; r.frotter(x, z, nx, nz, metres, quoi);
    this.froisseur(); this.endommage = avant; r.peindre(this.corpsMesh.geometry);
  }
  /** Hors de vue, la voiture redevient celle de quelqu'un d'autre. */
  oublierRayures() { if (this.rayures) { this.rayures.effacer(); this.rayures.peindre(this.corpsMesh.geometry); this.rayures = null; } }
  deformer(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, force: number) {
    this.froisseur().frapper(xLocal, zLocal, nxLocal, nzLocal, profondeurChoc(force), Math.min(1.5, 0.55 + force * 0.4));
  }
  /** Version légère circulation : intact (0), givré (1) ou absent (2). Rend vrai si une vitre éclate. */
  abimerVitres(xLocal: number, zLocal: number, vn: number): boolean {
    if (!this.verreMesh || vn < 6.2) return false;
    const id = Math.abs(zLocal) >= Math.abs(xLocal) * 1.1 ? (zLocal <= 0 ? 0 : 1) : xLocal < 0 ? 2 : 3;
    if (this.vitresEtat[id] === 2) return false;
    const neuf = vn >= 14 || this.vitresEtat[id] === 1 ? 2 : 1;
    this.vitresEtat[id] = neuf;
    this.majVitresTrafic();
    return neuf === 2;
  }
  private majVitresTrafic() {
    if (!this.verreMesh) return;
    this.froisseur();
    const g = this.verreMesh.geometry;
    if (!this.donneesVitres) {
      this.donneesVitres = preparerVitres(g);
      // Garde une copie des UV de vitre pour pouvoir remettre à neuf ou basculer intact/givré via u < 0.
      const base = g.getAttribute("aVitreUv") as THREE.BufferAttribute;
      g.userData.vitreUv0 = Float32Array.from(base.array as Float32Array);
    }
    const uvAttr = g.getAttribute("aVitreUv") as THREE.BufferAttribute;
    const uv = uvAttr.array as Float32Array;
    const uv0 = g.userData.vitreUv0 as Float32Array;
    let aEclate = false;
    for (let id = 0; id < 4; id++) {
      const st = this.vitresEtat[id];
      if (st === 2) aEclate = true;
      for (const si of this.donneesVitres.sommetsParVitre[id]) {
        if (st === 1) { uv[si * 2] = uv0[si * 2]; uv[si * 2 + 1] = uv0[si * 2 + 1]; }
        else { uv[si * 2] = -1; uv[si * 2 + 1] = -1; }
      }
    }
    uvAttr.needsUpdate = true;
    this.verreMesh.material = materiauVitreTrafic();
    if (aEclate) {
      if (!this.masqueVitres) this.masqueVitres = new Uint8Array(this.donneesVitres.nombreSommets);
      else this.masqueVitres.fill(0);
      for (let id = 0; id < 4; id++) if (this.vitresEtat[id] === 2) for (const si of this.donneesVitres.sommetsParVitre[id]) this.masqueVitres[si] = 1;
      this.tole!.masquerSommets(this.verreMesh, this.masqueVitres);
    }
  }
  /** Retournée sur le toit (1), ou couchée d'un côté : le pavillon ou le flanc porte la caisse. `roulis` en radians. */
  poserSurLaTole(roulis: number, v: number) {
    const cote = Math.sin(roulis) >= 0 ? 1 : -1, f = 0.05 + Math.min(0.14, v * 0.016);
    if (Math.cos(roulis) < -0.3) for (const c of [cote, -cote]) this.froisseur().tasser(c * this.demi * 0.7, -0.1 + 0.25 * c, c === cote ? f : f * 0.6);
    else this.froisseur().frapper(cote * this.demi, 0, -cote, 0, f, 1.1);
    if (v > 2.5 && this.verreMesh) {
      const id = cote < 0 ? 2 : 3;
      if (this.vitresEtat[id] < 2) { this.vitresEtat[id] = 2; this.majVitresTrafic(); }
    }
  }
  pulveriser(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, intensite: number) {
    this.froisseur().frapper(xLocal, zLocal, nxLocal, nzLocal, profondeurExtreme(intensite), 1.6, true);
    if (intensite >= 44) this.essieux[Math.abs(zLocal - this.av) < Math.abs(zLocal - this.ar) ? 0 : 1].visible = false;
  }
  /** Pièces que ce choc arrache à la vitesse `v` (m/s) : bouclier, aile, rétroviseur, capot, puis roue. */
  arracher(x: number, z: number, v: number): { objet: THREE.Object3D; nom: string; roue?: number }[] {
    const out: { objet: THREE.Object3D; nom: string; roue?: number }[] = [], a = z / (this.longueur / 2), l = x / (this.largeur / 2), cote = l < 0 ? "G" : "D";
    const veut: [string, number][] = a < -0.55 ? [["pareChocsAv", 5], ["capot", 13], [`retro${cote}`, 9]] : a > 0.55 ? [["pareChocsAr", 5], ["coffre", 14], ["aileron", 8]] : [[`retro${cote}`, 3], [`porte${cote}`, 13]];
    this.racine.updateMatrixWorld(true);
    for (const [nom, seuil] of veut) {
      const plages = this.geo.pieces.get(nom);
      if (v < seuil || !plages || this.retirees.has(nom)) continue;
      this.froisseur();
      const objet = copierPiece(this.racine, this.corpsMesh, this.verreMesh, plages, centrePiece(this.corpsMesh.geometry, plages.opaque));
      this.retirees.add(nom); this.tole!.cacher(this.corpsMesh, ...plages.opaque);
      if (this.verreMesh) this.tole!.cacher(this.verreMesh, ...plages.verre);
      out.push({ objet, nom });
    }
    if (a < -0.4 && v > 11) this.fume = true;
    return out;
  }
  /** Éteint les feux touchés par un choc (voir `feuxTouches`). */
  /** Feux encore allumés (1 et 2 à l'avant, 4 et 8 à l'arrière). */
  get feuxVivants() { return this.circuit.vivants(); }
  casserFeux(zones: number) { if (zones) this.circuit.casser(zones); }
  reparer() {
    this.oublierRayures(); this.circuit.retablir(); this.fume = false; this.retirees.clear();
    this.vitresEtat = [0, 0, 0, 0]; this.masqueVitres = null; this.donneesVitres = null;
    if (this.verreMesh) this.verreMesh.material = VERRE;
    if (!this.endommage) return;
    this.tole?.reparer();
    this.essieux.forEach((e, i) => { e.visible = true; e.position.set(0, e.position.y, i ? this.ar : this.av); e.rotation.y = 0; });
    this.endommage = false;
  }
  /** -1 gauche, 1 droite, 2 feux de détresse, 0 éteints. */
  clignoter(v: number) {
    const a = this.circuit.vivants();
    if (this.clignos[0]) vestirFeux(this.clignos[0], a, v === -1 || v === 2 ? CLIGNO_ALLUME : CLIGNO_ETEINT, CLIGNO_ETEINT);
    if (this.clignos[1]) vestirFeux(this.clignos[1], a, v === 1 || v === 2 ? CLIGNO_ALLUME : CLIGNO_ETEINT, CLIGNO_ETEINT);
  }
  freiner(v: boolean) {
    const a = this.circuit.vivants();
    if (this.feux) vestirFeux(this.feux, a, v ? STOP : FEU, FEU_MORT);
    if (this.optiques) vestirFeux(this.optiques, a, PHARE, PHARE_MORT);
    vestirFeux(this.halo, a, HALO); this.stop.visible = v; if (v) vestirFeux(this.stop, a, STOP_HALO);
    if (this.sortis) { this.sortis.visible = nuitActuelle() > 0.15; if (this.phareSorti) vestirFeux(this.phareSorti, a, PHARE, PHARE_MORT, 0); if (this.haloSorti) vestirFeux(this.haloSorti, a, HALO, undefined, 0); }
  }
  private appel: THREE.Mesh | null = null;
  /** Appel de phares ou pleins phares d'un autre joueur ; les phares escamotables sortent. À dire après `freiner`. */
  appeler(v: boolean) {
    if (v && this.sortis) this.sortis.visible = true;
    if (v && !this.appel) { const g = this.haloSorti ? null : centres(this.geo.phare, -0.06); this.appel = new THREE.Mesh(g?.length ? geoHalos(g, [], null, 0.34) : this.haloSorti?.geometry ?? geoHalos([], [], null), APPEL_HALO); this.appel.castShadow = false; (this.haloSorti?.parent ?? this.racine).add(this.appel); }
    if (this.appel) this.appel.visible = v && (this.circuit.vivants() & 3) !== 0;
  }
  /** Roulement sans glisser (`t` compté pour RAYON_ROUE) et roues avant braquées de `braq`, positif à droite. */
  tourner(t: number, braq = 0) {
    const a = (-t * RAYON_ROUE) / this.rayon;
    this.essieux.forEach((e, i) => { for (const w of e.children) w.rotation.set(a, i ? 0 : -braq, 0, "YXZ"); });
    if (this.tole) { this.tole.rafraichir(); this.ombre.suivre(this.tole); this.caler(); }
  }
  /** Les essieux reculent et se mettent de travers avec la tôle qui les porte. */
  private caler() {
    const v = this.demi;
    this.essieux.forEach((r, i) => {
      const z = i ? this.ar : this.av, g = this.tole!.deplacement(-v, 0, z, TMP1), d = this.tole!.deplacement(v, 0, z, TMP2);
      r.position.x = (g.x + d.x) * 0.5; r.position.z = z + (g.z + d.z) * 0.5; r.rotation.order = "YXZ"; r.rotation.y = Math.atan2(g.z - d.z, 2 * v + d.x - g.x);
    });
  }
}
