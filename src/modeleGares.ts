// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Véhicules garés en 3D. De loin, une silhouette légère aux cotes et à la couleur du véhicule ; de près, le vrai modèle de la circulation,
 * sans conducteur ni feux allumés. Les carrosseries sont partagées avec la circulation et entre les places, et bâties une à la fois.
 */
import { charte } from "./charte.ts";
import * as THREE from "three";
import { mailleOmbre } from "./volumeOmbre.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Carene, M, N } from "./autoCoque.ts";
import { CLIGNO_ETEINT, ENVERS, FEU_MORT, OPAQUE, PHARE_MORT, VERRE } from "./autoMatieres.ts";
import { coter, planDe, tracer } from "./autoStyles.ts";
import type { Carte } from "./carte/types.ts";
import { type Etapes, finir, libre, mener } from "./cadence.ts";
import { Atelier, toon } from "./formes.ts";
import { QUALITE, type VehiculeGare } from "./gares.ts";
import { autoPrete, couleurGaree, garePrete, piecesGarees } from "./modeleVoiture.ts";
import { creerOmbreUsager } from "./ombres.ts";
import { type Commande, prete } from "./usine.ts";
import { VOITURES } from "./voitures.ts";

export interface PlaceGaree extends VehiculeGare { x: number; z: number; cap: number }
const BLANC = 0xf3f1ea, SOMBRE = 0x23272f, NUIT = 0x33414a, ROUGE = 0xc8372d;
const MAT = toon({ vertexColors: true, roughness: 0.78, metalness: 0.04 });
export { MAT as MAT_SILHOUETTE };

/** Grand logo des flancs : distance au bout avant, hauteur, largeur. */
const TRIANGLES: Record<string, readonly [number, number, number]> = { emissaire: [4.12, 1.44, 0.8], emissaire_elec: [4.12, 1.44, 0.8], musette: [3.06, 1.38, 0.66] };
const SILHOUETTES = new Map<string, THREE.BufferGeometry>();
const cleSilhouette = (v: VehiculeGare) => `${v.fiche ?? v.type}-${couleurGaree(v)}-${v.sorte}`;
export const silhouettePrete = (v: VehiculeGare) => SILHOUETTES.has(cleSilhouette(v));
export function deposerSilhouette(v: VehiculeGare, g: THREE.BufferGeometry) { SILHOUETTES.set(cleSilhouette(v), g); }
/** Silhouette lointaine, avant vers −z, posée en y = 0 : 500 à 800 triangles. */
export function silhouetteGaree(v: VehiculeGare): THREE.BufferGeometry {
  const couleur = couleurGaree(v), cle = cleSilhouette(v), deja = SILHOUETTES.get(cle); if (deja) return deja;
  const f = VOITURES.find((q) => q.id === v.fiche), { L, l, h } = v, a = new Atelier(); let coque: THREE.BufferGeometry | null = null;
  let zAv = -L * 0.3, zAr = L * 0.3, r = f?.rayonRoue ?? 0.35;
  if (!f) {
    a.boite([l, 2.05, L * 0.74], [0, 1.6, L * 0.13], BLANC).boite([l * 0.94, 1.0, L * 0.26], [0, 0.95, -L * 0.36], BLANC).boite([l * 0.98, 0.75, L * 0.2], [0, 2.25, -L * 0.32], BLANC).boite([l * 0.88, 0.62, 0.05], [0, 1.55, -L * 0.375], SOMBRE, [-0.5, 0, 0]);
    for (const z of [-0.2, 1.7]) a.boite([l + 0.03, 0.55, 0.9], [0, 1.95, z], NUIT);
    a.boite([l * 0.9, 0.3, L * 0.9], [0, 0.42, 0], SOMBRE);
  } else {
    const m = { id: f.id, carrosserie: f.visuel.carrosserie, signature: f.visuel.signature, L, l, h, emp: f.empattement, r } as Parameters<typeof tracer>[0], t = tracer(m), c = coter(m, t), so = new Carene(planDe(m, t, c, 0.22)).mailler(couleur);
    zAv = c.zEssAv; zAr = c.zEssAr;
    for (const z of [zAv, zAr]) so.couper((k) => Math.hypot(so.v[k + 2] - z, so.v[k + 1] - r) - r * 1.17, (k) => so.n[k] === N.FLANC && so.m[k] !== M.VIDE, (k) => { so.m[k] = M.VIDE; });
    // Vitrages coupés net : pare-brise, lunette, puis vitres latérales entre deux montants inclinés
    const tole = f.visuel.carrosserie === "fourgon", X = (k: number) => so.v[k], Y = (k: number) => so.v[k + 1], Z = (k: number) => so.v[k + 2], noir = (k: number) => { so.c[k] = SOMBRE; so.m[k] = M.VERRE; }, yb = h * 0.6, yh = h * 0.94;
    const pan = (z0: number, z1: number, x0: number, x1: number) => so.inter([(k) => z0 - Z(k), (k) => Z(k) - z1, (k) => X(k) - x0 - ((x1 - x0) * (Y(k) - yb)) / (yh - yb)], (k) => so.n[k] === N.DESSUS, 0, noir);
    pan(c.zBaie + 0.06, c.zHaut - 0.03, l * 0.43, l * 0.34); if (!tole) pan(c.zFin + 0.05, c.zPied - 0.08, l * 0.4, l * 0.33);
    const biais = (p: number, q: number) => (k: number) => p + ((q - p) * (Y(k) - yb)) / (yh - yb), av = biais(c.zBaie + 0.22, c.zHaut + 0.08), ar = tole ? biais(-L * 0.1, -L * 0.1) : biais(c.zPied - 0.24, c.zFin - 0.02), mil = (c.zHaut + c.zFin) / 2;
    for (const [d, e] of tole ? [[av, ar]] : [[av, () => mil - 0.04], [() => mil + 0.04, ar]]) so.inter([(k) => d(k) - Z(k), (k) => Z(k) - e(k)], (k) => so.n[k] === N.VITRE && so.m[k] !== M.VERRE, 0, noir);
    const pos: number[] = [], nor: number[] = [], col: number[] = [], C = new THREE.Color(), V = so.v;
    for (let k = 0; k < so.nt; k++) {
      if (so.m[k] === M.VIDE || so.n[k] === N.DESSOUS) continue;
      const o = k * 27; C.setHex(so.c[k]);
      for (const e of [1, -1]) for (const s of e > 0 ? [0, 9, 18] : [0, 18, 9]) { pos.push(V[o + s] * e, V[o + s + 1], V[o + s + 2]); nor.push(V[o + s + 3] * e, V[o + s + 4], V[o + s + 5]); col.push(C.r, C.g, C.b); }
    }
    coque = new THREE.BufferGeometry(); for (const [n, d] of [["position", pos], ["normal", nor], ["color", col]] as const) coque.setAttribute(n, new THREE.Float32BufferAttribute(d, 3));
    for (const s of [-1, 1]) a.boite([0.34, 0.13, 0.1], [s * l * 0.34, h * 0.44, c.zAv + 0.07 + L * 0.012], 0xe9eef2).boite([0.28, 0.15, 0.08], [s * l * 0.36, h * 0.44 + 0.08, c.zAr - 0.05], 0xb3161c);
    a.boite([l * 0.5, 0.13, 0.06], [0, h * 0.29, c.zAv + 0.03], SOMBRE).boite([l - 0.24, 0.42, L * 0.76], [0, 0.42, 0], 0x15161a);
  }
  for (const z of [zAv, zAr]) for (const s of [-1, 1]) a.rouleau(r, 0.2, [s * (l / 2 - 0.13), r, z], 0x17181b, 11).ajouter(new THREE.CircleGeometry(r * 0.64, 10), 0xa9afb6, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * (l / 2 - 0.02), r, z));
  if (v.sorte) habiller(a, v);
  // Le badge rouge des fourgons du réseau se voit de loin (triangle pour l'autre charte)
  const ad = TRIANGLES[v.fiche ?? ""]; if (ad) for (const s of [-1, 1]) a.ajouter(charte() === "bd" || v.fiche === "musette" ? new THREE.PlaneGeometry(ad[2] * 0.58, ad[2] * 0.76) : new THREE.CircleGeometry(ad[2] * 0.5, 3), v.fiche === "musette" ? (charte() === "bd" ? 0x1b2550 : 0x4f4d68) : 0xcf0510, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)).setPosition(s * (l / 2 + 0.01), ad[1], -L / 2 + ad[0]));
  const g = coque ? mergeGeometries([coque, a.geometrie()]) : a.geometrie(); SILHOUETTES.set(cle, g); return g;
}
/** Tenue d'ambulance : bandes, croix et rampe bleue. */
function habiller(a: Atelier, { L, l, h }: VehiculeGare) {
  for (const s of [-1, 1]) a.boite([0.02, 0.24, L * 0.34], [s * (l / 2 - 0.005), 1.3, L * 0.1], ROUGE).boite([0.02, 0.62, 0.2], [s * (l / 2 - 0.03), 1.85, L * 0.12], ROUGE).boite([0.021, 0.2, 0.62], [s * (l / 2 - 0.03), 1.85, L * 0.12], ROUGE);
  a.boite([l * 0.62, 0.14, 0.24], [0, h + 0.02, -L * 0.1], 0x2f7fe0).boite([l * 0.3, 0.1, 0.2], [0, h + 0.02, L * 0.4], 0x2f7fe0);
}
const TENUES = new Map<string, THREE.BufferGeometry>();

/** Position et assise d'un véhicule arrêté, couché sur la pente. */
export function poserGaree(p: { x: number; z: number; cap: number }, sol: (x: number, z: number) => number, M4 = new THREE.Matrix4()): THREE.Matrix4 {
  const s = Math.sin(p.cap), c = Math.cos(p.cap), h = (lo: number, la: number) => sol(p.x + s * lo + c * la, p.z - c * lo + s * la), h1 = h(1.3, 0), h2 = h(-1.3, 0);
  const av = new THREE.Vector3(-s * 2.6, h2 - h1, c * 2.6).normalize(), co = new THREE.Vector3(c * 1.4, h(0, 0.7) - h(0, -0.7), s * 1.4).normalize(), n = new THREE.Vector3().crossVectors(av, co).normalize(); co.crossVectors(n, av);
  return M4.makeBasis(co, n, av).setPosition(p.x, (h1 + h2) / 2 + 0.01, p.z);
}

/** Vrais modèles montrés en même temps, et distance où ils remplacent leur silhouette, selon la qualité d'image. */
export const BORNES_GARES = { fluide: { n: 2, portee: 34 }, moyen: { n: 3, portee: 45 }, hd: { n: 6, portee: 75 }, ultra: { n: 9, portee: 105 } } as const;
const PRES = 28;
interface Place { v: PlaceGaree; mat: THREE.Matrix4; lot: Lot; debut: number; n: number; vrai: THREE.Group | null }
interface Lot { groupe: THREE.Group; maille: THREE.Mesh; places: Place[] }

/** Vrai modèle, tout partagé : seuls les maillages sont neufs. Le détail (envers, clignotants) ne se voit que tout près. */
export function vraiModele(v: VehiculeGare): { racine: THREE.Group; detail: THREE.Object3D[] } {
  const P = piecesGarees(v), racine = new THREE.Group(), detail: THREE.Object3D[] = [];
  const maille = (g: THREE.BufferGeometry | null, m: THREE.Material, ombre = false) => { if (!g) return null; const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = ombre; racine.add(o); return o; };
  for (const g of [P.caisse, P.roues]) maille(g, OPAQUE)!.receiveShadow = true; racine.add(mailleOmbre(P.ombre)); const vitre = maille(P.verre, VERRE); if (vitre) { vitre.renderOrder = 2; }
  maille(P.feu, FEU_MORT); maille(P.phare, PHARE_MORT);
  detail.push(maille(P.caisse, ENVERS)!); for (const c of P.clignos) { const o = maille(c, CLIGNO_ETEINT); if (o) detail.push(o); }
  if (v.sorte) { const cle = `${v.fiche}-${v.sorte}`; let g = TENUES.get(cle); if (!g) { const a = new Atelier(); habiller(a, v); TENUES.set(cle, (g = a.geometrie())); } maille(g, MAT); }
  if (typeof document !== "undefined") { const cle = `${v.L}|${v.l}`; let o = OMBRES.get(cle); if (!o) OMBRES.set(cle, (o = creerOmbreUsager(v.l * 1.15, v.L * 1.08))); racine.add(o.clone()); }
  return { racine, detail };
}
const OMBRES = new Map<string, THREE.Mesh>();

export class Gares {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private places: Place[] = []; private tic = 0; private attente = 0; private sol: (x: number, z: number) => number;
  constructor(carte: Pick<Carte, "hauteurSol">) { this.sol = (x, z) => carte.hauteurSol(x, z); }
  /** Nombre de vrais modèles en scène. */
  get vrais() { let n = 0; for (const p of this.places) if (p.vrai) n++; return n; }
  /** Lots dont les silhouettes ne sont pas encore posées. */
  private chantiers: { groupe: THREE.Group; liste: readonly PlaceGaree[]; pret: boolean; etapes: Etapes }[] = [];
  /** Pose des véhicules, en silhouette d'abord. Le groupe rendu se cache et se retire d'un bloc. `etale` : rempli au fil des images suivantes. */
  ajouter(liste: readonly PlaceGaree[], etale = false): THREE.Group {
    const groupe = new THREE.Group(); if (!liste.length) return groupe; this.groupe.add(groupe);
    const etapes = this.remplir(groupe, liste); if (etale) this.chantiers.push({ groupe, liste, pret: false, etapes }); else finir(etapes); return groupe;
  }
  private *remplir(groupe: THREE.Group, liste: readonly PlaceGaree[]): Etapes {
    const o = liste[0], y0 = this.sol(o.x, o.z), inv = new THREE.Matrix4().makeTranslation(-o.x, -y0, -o.z), geos: THREE.BufferGeometry[] = [], places: Omit<Place, "lot">[] = []; let debut = 0;
    groupe.position.set(o.x, y0, o.z);
    for (const v of liste) { const mat = poserGaree(v, this.sol).premultiply(inv), g = silhouetteGaree(v).clone().applyMatrix4(mat), n = g.getAttribute("position").count; geos.push(g); places.push({ v, mat, debut, n, vrai: null }); debut += n; yield; }
    const geo = mergeGeometries(geos); yield; const ix = new Uint32Array(debut); for (let i = 0; i < debut; i++) ix[i] = i; geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const maille = new THREE.Mesh(geo, MAT), lot: Lot = { groupe, maille, places: [] }; maille.castShadow = maille.receiveShadow = true; groupe.add(maille);
    for (const p of places) { const e = { ...p, lot }; lot.places.push(e); this.places.push(e); }
  }
  retirer(groupe: THREE.Group) { this.chantiers = this.chantiers.filter((c) => c.groupe !== groupe); for (const p of this.places) if (p.lot.groupe === groupe) { if (p.vrai) this.ranger(p); p.lot.maille.geometry.dispose(); } this.places = this.places.filter((p) => p.lot.groupe !== groupe); this.groupe.remove(groupe); }
  /** Les plus proches deviennent de vrais véhicules, un seul posé toutes les quelques images. */
  suivre(x: number, z: number) {
    const lot = this.chantiers[0];
    if (lot) {
      if (!lot.pret) { lot.pret = true; for (const v of lot.liste) if (!prete({ genre: "silhouette", v }, Math.hypot(v.x - x, v.z - z) * 0.1)) lot.pret = false; }
      if (!lot.pret) { this.chantiers.push(this.chantiers.shift()!); } else if (mener(lot.etapes)) this.chantiers.shift();
    }
    if (this.attente > 0) this.attente--;
    if (this.tic++ % 4) return;
    for (const s of this.semis) { const e = Math.hypot(s.v.x - x, s.v.z - z); if (!s.lot && e < 420) s.lot = this.ajouter([s.v], true); else if (s.lot && e > 480) { this.retirer(s.lot); s.lot = null; } }
    const { n, portee } = BORNES_GARES[QUALITE.niveau], d = (p: Place) => Math.hypot(p.v.x - x, p.v.z - z), pres = this.places.filter((p) => p.lot.groupe.visible && d(p) < portee + (p.vrai ? 12 : 0)).sort((a, b) => d(a) - (a.vrai ? 3 : 0) - d(b) + (b.vrai ? 3 : 0)).slice(0, n), garde = new Set(pres);
    for (const p of this.places) if (p.vrai) { if (!garde.has(p)) this.ranger(p); else for (const o of p.vrai.userData.detail as THREE.Object3D[]) o.visible = d(p) < PRES; }
    if (this.attente > 0) return;
    // Les absents sont tous demandés à l'usine ; le premier prêt est posé.
    const commande = (g: PlaceGaree): Commande => (g.type >= 0 ? { genre: "auto", type: g.type, teinte: g.teinte } : { genre: "expo", id: g.fiche! }), manquants = pres.filter((q) => !q.vrai && (garePrete(q.v) || prete(commande(q.v), d(q))));
    const p = manquants.find((q) => garePrete(q.v)) ?? manquants[0]; if (!p || !libre()) return;
    this.attente = garePrete(p.v) || autoPrete(p.v.type, p.v.teinte, p.v.type < 0 ? p.v.fiche! : undefined) ? 6 : 45; // une carrosserie neuve coûte une image longue : jamais deux de suite, et celles qui existent déjà passent d'abord
    const { racine, detail } = vraiModele(p.v); racine.matrixAutoUpdate = false; racine.matrix.copy(p.mat); racine.userData.detail = detail; for (const o of detail) o.visible = d(p) < PRES;
    p.vrai = racine; p.lot.groupe.add(racine); this.montrer(p, false);
  }
  private semis: { v: PlaceGaree; lot: THREE.Group | null }[] = [];
  /** Véhicules isolés de toute la carte : posés à l'approche, retirés au loin. Remplace les précédents. */
  semer(liste: readonly PlaceGaree[]) { for (const s of this.semis) if (s.lot) this.retirer(s.lot); this.semis = liste.map((v) => ({ v, lot: null })); this.tic = 0; }
  private ranger(p: Place) { p.vrai!.removeFromParent(); p.vrai = null; this.montrer(p, true); }
  /** Montre ou efface une silhouette dans le maillage commun de sa place. */
  private montrer(p: Place, oui: boolean) { const ix = p.lot.maille.geometry.index!, t = ix.array as Uint32Array; for (let i = p.debut; i < p.debut + p.n; i++) t[i] = oui ? i : p.debut; ix.addUpdateRange(p.debut, p.n); ix.needsUpdate = true; }
}
