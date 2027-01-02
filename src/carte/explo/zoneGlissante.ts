// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Zone glissante d'une carte réelle : décide quelles tuiles lire, construire et retirer selon la position et la vitesse, et étale tout
 * le travail d'affichage sur les images. Le réseau, le cache et la conversion sont dans `tuilesEnDirect.ts` (Web Worker).
 */
import * as THREE from "three";
import type { Obstacle } from "../../chocs.ts";
import { habillerGarages } from "../../enseignes.ts";
import { CarteGlissante, coinTuile, etapesTuile, nomTuile, voisinesDe, type Origine } from "./carteGlissante.ts";
import type { PlaceRegion, RegistreLieux } from "./registreLieux.ts";
import { DecorProcedural } from "../renduMonde.ts";
import { IMAGE } from "../../cadence.ts";
import { SolTuile } from "./solTuile.ts";
import { TAILLE_TUILE, type TuileReelle } from "./tuile.ts";
import type { GrandRelief, Message } from "./tuilesEnDirect.ts";
import type { Carte, DonneesMonde } from "../types.ts";

/** Une tuile se construit dès qu'elle passe à moins de PRES m, et part au-delà de LOIN m. */
export const PRES = 850, LOIN = 1500, AVANCE = 14; // AVANCE : secondes de route préparées devant
export interface Service { demander(cles: string[], oubliees: string[], centre: [number, number], avance?: string[]): void; arreter(): void }

/** Le worker, ou à défaut le même code sur le fil principal (chargé seulement dans ce cas). */
export function ouvrirService(recevoir: (m: Message) => void, max?: number): Service {
  let ouvrier: Worker | null = null, secours: Service | null = null, derniere: Parameters<Service["demander"]> | null = null, fini = false;
  const secourir = () => { if (fini || secours) return; ouvrier?.terminate(); ouvrier = null; void Promise.all([import("./tuilesEnDirect.ts"), import("./sourcesReelles.ts"), import("./cacheTuiles.ts")]).then(([t, s, c]) => { if (fini) return; secours = new t.TuilesEnDirect(s.lecteur(), typeof indexedDB === "undefined" ? null : new c.CacheTuiles(c.magasinNavigateur(), max), recevoir); if (derniere) secours.demander(...derniere); }); };
  try { ouvrier = new Worker(new URL("./ouvrierCarte.ts", import.meta.url), { type: "module" }); ouvrier.onmessage = (e) => recevoir(e.data as Message); ouvrier.onerror = (e) => { console.warn("Worker de carte indisponible :", e.message); secourir(); }; } catch { secourir(); }
  return { demander: (...a) => { derniere = a; if (ouvrier) ouvrier.postMessage({ cles: a[0], oubliees: a[1], centre: a[2], avance: a[3], max }); else secours?.demander(a[0], a[1], a[2]); // sans second fil, rien d'avance : l'image en pâtirait
    }, arreter: () => { fini = true; ouvrier?.terminate(); secours?.arreter(); } };
}

/** Décor vide qui prête ses matières aux tuiles et relaie les ordres du monde. */
/** Circuit posé dans la zone (`carte/region/`) : carte réunie, tuiles retouchées, terrain abaissé sous la piste, décor fixe. */
export interface Greffe { carte: CarteGlissante; /** Vrai là où les tuiles viennent du jeu et non du direct. */ dedans(x: number, z: number): boolean; retoucher(donnees: DonneesMonde): void; terrain(carte: Carte): Carte; /** Le sol réuni, pour dessiner les routes de la tuile : talus et accotements s'arrêtent aux chaussées du circuit. */ sol(carte: Carte): Carte; decor: DecorProcedural; ouvrages: THREE.Object3D; /** Là où le joueur s'était arrêté ; absent : départ au parking. */ reprise?: PlaceRegion }
interface DecorTuile { decor: DecorProcedural; sol: SolTuile }
class DecorGlissant extends DecorProcedural {
  readonly liste = new Map<string, DecorTuile>();
  get matiereSol() { return this.matTerrain; } private horizon: THREE.Mesh | null = null; private relief: GrandRelief | null = null; private glissante: CarteGlissante; annexe: DecorProcedural | null = null;
  constructor(vide: DonneesMonde, carte: CarteGlissante) { super(vide, carte); this.glissante = carte; }
  greffer(g: Greffe) { this.annexe = g.decor; this.groupe.add(g.decor.groupe, g.ouvrages); }
  override suivre(pos: THREE.Vector3, temps: number) { this.annexe?.suivre(pos, temps); /* les tuiles : par ZoneGlissante, à son rythme */ }
  override mettreFeux(t: number) { for (const d of this.liste.values()) d.decor.mettreFeux(t); this.annexe?.mettreFeux(t); }
  override revetirGarages() { for (const d of this.liste.values()) d.decor.revetirGarages(); this.annexe?.revetirGarages(); }
  private chez(o: Obstacle) { const t = this.glissante.proprietaire(o); return t && this.liste.get(t.cle)?.decor; }
  override abattre(o: Obstacle) { return (this.chez(o) ?? this.annexe)?.abattre(o) ?? null; }
  override relever(o: Obstacle) { (this.chez(o) ?? this.annexe)?.relever(o); }
  override dispose() { for (const k of [...this.liste.keys()]) this.oter(k); this.liste.clear(); this.annexe?.dispose(); super.dispose(); }

  oter(cle: string) { const d = this.liste.get(cle); if (!d) return; this.liste.delete(cle); this.groupe.remove(d.decor.groupe); d.decor.dispose(); }

  /** Relief lointain à 250 m, percé là où les tuiles sont présentes. */
  poserHorizon(g: GrandRelief | null) {
    if (g) this.relief = g; const r = this.relief, o = this.glissante.origine; if (!r) return;
    if (g || !this.horizon) {
      if (this.horizon) { this.groupe.remove(this.horizon); this.horizon.geometry.dispose(); }
      const pos = new Float32Array(r.nx * r.ny * 3), col = new Uint8Array(r.nx * r.ny * 4), geo = new THREE.BufferGeometry(), x0 = r.x0 + r.pas / 2 - o.e, z0 = o.n - (r.y1 - r.pas / 2);
      for (let j = 0; j < r.ny; j++) for (let i = 0; i < r.nx; i++) { const k = j * r.nx + i, y = r.h[k], v = Math.abs((Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1) * 0.06, haut = Math.min(1, Math.max(0, (y - 900) / 900)); pos.set([i * r.pas, y - 3, j * r.pas], k * 3); col.set([(0.43 + v + haut * 0.12) * 255, (0.53 + v - haut * 0.04) * 255, (0.31 + v + haut * 0.14) * 255, 255], k * 4); }
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 4, true)); geo.setIndex([0, r.nx, 1]); geo.computeBoundingSphere();
      this.horizon = new THREE.Mesh(geo, this.matTerrain); this.horizon.position.set(x0, 0, z0); this.groupe.add(this.horizon); this.percer(); geo.computeVertexNormals();
      this.glissante.repli = (x, z) => { const i = Math.min(r.nx - 1, Math.max(0, Math.round((x - x0) / r.pas))), j = Math.min(r.ny - 1, Math.max(0, Math.round((z - z0) / r.pas))); return r.h[j * r.nx + i]; };
    } else this.percer();
  }
  private percer() {
    const r = this.relief!, o = this.glissante.origine, idx: number[] = [], x0 = r.x0 + r.pas / 2 - o.e, z0 = o.n - (r.y1 - r.pas / 2);
    for (let j = 0; j < r.ny - 1; j++) for (let i = 0; i < r.nx - 1; i++) { if (this.liste.has(nomTuile(o, x0 + (i + 0.5) * r.pas, z0 + (j + 0.5) * r.pas))) continue; const a = j * r.nx + i; idx.push(a, a + r.nx, a + 1, a + r.nx, a + r.nx + 1, a + 1); }
    this.horizon!.geometry.setIndex(idx);
  }
}

export interface Mesures { conversions: number[]; cache: number; tranche: number; tuiles: number[]; glissements: number[]; octets: number; requetes: number }

export class ZoneGlissante {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly carte: CarteGlissante; readonly decor: DecorGlissant;
  readonly mesures: Mesures = { conversions: [], cache: 0, tranche: 0, tuiles: [], glissements: [], octets: 0, requetes: 0 };
  /** Le réseau routier a changé (tuile ajoutée ou retirée). */
  surGlissement: () => void = () => {};
  readonly greffe?: Greffe;
  panne = false; bac = false; etape = ""; approx = false;
  /** Le joueur roule dessus : les nouvelles tuiles s'affichent peu à peu. Avant, au plus vite. */
  enJeu = false; private parImage = 3;
  private lues = new Map<string, TuileReelle>(); private service: Service; private registre: RegistreLieux; private mouille: () => boolean;
  private tache: { cle: string; g: Generator<unknown, void>; ms: number } | null = null; private finesse: { cle: string; g: Generator<unknown, void> } | null = null; private ornement: { cle: string; g: Generator<unknown, void> } | null = null;
  private voulues: string[] = []; private demandees = ""; private x: number; private z: number; private vx = 0; private vz = 0; private horizonA = "";

  constructor(nom: string, origine: Origine, x: number, z: number, registre: RegistreLieux, mouille: () => boolean, ouvrir = ouvrirService, tailleCache?: number, greffe?: Greffe) {
    this.x = x; this.z = z; this.registre = registre; this.mouille = mouille; this.greffe = greffe; this.carte = greffe?.carte ?? new CarteGlissante(`exploration-${origine.e / 1000}-${origine.n / 1000}`, nom, origine); this.carte.centrer(x, z);
    const neutre = { sources: [], centre: { x, z, nom }, eaux: [], niveauEau: () => null, zoneEn: () => nom, couleurSol: (): [number, number, number] => [0.20, 0.33, 0.09], dansBatiment: () => false };
    this.decor = new DecorGlissant({ id: this.carte.id, nom, graine: 0, rayon: 1000, altitudeBase: 0, routes: [], batiments: [], arbres: [], stations: [], garages: [], relais: [], departs: [], noeuds: [], longueurTotale: 0, hauteurNaturelle: () => 0, lireBiome: () => "plaine", explo: neutre, lieux: [] }, this.carte); if (greffe) this.decor.greffer(greffe);
    this.service = ouvrir((m) => this.recevoir(m), tailleCache); this.suivre(x, z, 0, 0);
  }

  private recevoir(m: Message) {
    if (m.genre === "tuile") { this.panne = false; if (m.source === "cache") this.mesures.cache++; else this.mesures.conversions.push(m.ms); this.lues.set(m.cle, this.registre.appliquer(m.cle, m.tuile)); if (m.tuile.approx) this.approx = true; }
    else if (m.genre === "relief") this.decor.poserHorizon(m.relief);
    else if (m.genre === "suivi") this.etape = m.etape;
    else { this.panne = m.etat === "panne"; if (m.octets) this.mesures.octets = m.octets; if (m.lues) this.mesures.requetes = m.lues; }
  }
  private distance(cle: string, x = this.x, z = this.z) { const c = coinTuile(this.carte.origine, cle); return Math.hypot(Math.max(c.x - x, 0, x - c.x - TAILLE_TUILE), Math.max(c.z - z, 0, z - c.z - TAILLE_TUILE)); }

  /** Position et vitesse du joueur : tuiles à construire, à lire et à retirer. */
  suivre(x: number, z: number, vx: number, vz: number) {
    this.x = x; this.z = z; this.vx = vx; this.vz = vz; const o = this.carte.origine, note = new Map<string, number>();
    for (const f of [0, 0.5, 1]) { const px = x + vx * AVANCE * f, pz = z + vz * AVANCE * f; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = nomTuile(o, px + i * TAILLE_TUILE, pz + j * TAILLE_TUILE), d = this.distance(k, px, pz); if (d < PRES) note.set(k, Math.min(note.get(k) ?? Infinity, d + f * 900)); } }
    this.voulues = [...note].sort((a, b) => a[1] - b[1]).map(([k]) => k);
    const utiles: string[] = [...new Set([...this.voulues.flatMap((k) => [k, ...voisinesDe(k)])])], garder = new Set([...utiles, ...[...this.carte.tuiles.keys()].flatMap(voisinesDe)]), oubliees: string[] = [];
    if (this.tache) for (const k of voisinesDe(this.tache.cle)) garder.add(k);
    for (const k of this.lues.keys()) if (!garder.has(k)) { this.lues.delete(k); oubliees.push(k); }
    const horizon = `${Math.round((o.e + x) / 5000)},${Math.round((o.n - z) / 5000)}`, avance = this.econome ? [] : this.suite(x, z, vx, vz, new Set(utiles)), cles = utiles.join() + "|" + avance.join(); if (cles === this.demandees && !oubliees.length && horizon === this.horizonA) return;
    this.demandees = cles; this.horizonA = horizon; this.service.demander(utiles, oubliees, [o.e + x, o.n - z], avance);
  }
  /** L'appareil suit sans peine : la suite du trajet se prépare de loin. Sinon seulement ce qui vient, en roulant ; la lecture se fait dans un second fil et cède toujours aux tuiles attendues. */
  calme = false;
  /** Forfait économe : rien n'est téléchargé d'avance. */
  econome = false;
  /** Tuiles à prendre d'avance : la route droit devant sur une minute et demie, ou les alentours à l'arrêt. La plus proche d'abord. */
  private suite(x: number, z: number, vx: number, vz: number, sauf: Set<string>): string[] {
    const o = this.carte.origine, l = new Set<string>(), roule = Math.hypot(vx, vz) > 6;
    if (!roule) { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) l.add(nomTuile(o, x + i * TAILLE_TUILE, z + j * TAILLE_TUILE)); }
    else for (let t = AVANCE; t <= (this.calme ? 90 : 45); t += 10) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.add(nomTuile(o, x + vx * t + i * TAILLE_TUILE, z + vz * t + j * TAILLE_TUILE));
    const m = [...l].filter((k) => !sauf.has(k)); if (!roule) m.sort((a, b) => this.distance(a) - this.distance(b));
    return m.slice(0, this.calme ? 40 : 12);
  }

  private *construire(cle: string): Generator<unknown, void> {
    const { donnees, carte } = yield* etapesTuile(cle, this.carte.origine, this.lues, this.mouille, this.greffe && ((d) => this.greffe!.retoucher(d))); habillerGarages(donnees.garages, this.bac);
    const decor = new DecorProcedural(donnees, this.greffe?.sol(carte) ?? carte, this.decor), sol = new SolTuile(donnees, this.greffe?.terrain(carte) ?? carte, this.decor.matiereSol, decor.groupe); let livre = false;
    try {
      yield* decor.etapesExplo(); for (let k = 0; k < 16; k++) yield* sol.carre(k, false);
      // Mise en scène progressive : quelques maillages par image, sinon la carte graphique reçoit tout d'un coup.
      const l: THREE.Object3D[] = []; decor.groupe.traverse((o) => { if ((o as THREE.Mesh).isMesh) l.push(o); }); const vus = l.map((o) => o.visible); for (const o of l) o.visible = false;
      this.decor.groupe.add(decor.groupe); for (let i = 0; i < l.length; i++) { l[i].visible = vus[i]; if (this.enJeu && i % this.parImage === this.parImage - 1) yield IMAGE; }
      const t0 = performance.now(); this.decor.liste.set(cle, { decor, sol }); this.carte.ajouter(cle, donnees, carte); livre = true; sol.regler(this.x, this.z); this.decor.poserHorizon(null); this.surGlissement(); this.mesures.glissements.push(performance.now() - t0);
    } finally { if (!livre) { this.decor.groupe.remove(decor.groupe); decor.dispose(); } }
  }

  /** Tuile impossible à construire : on garde son relief et ses couleurs sans le reste, plutôt qu'un trou. */
  private ratees = new Set<string>();
  private secourir(cle: string) { const t = this.lues.get(cle); if (!t || this.ratees.has(cle)) { this.perdues.add(cle); return; } this.ratees.add(cle); this.lues.set(cle, { ...t, routes: [], noeuds: [], bat: [], services: [], eaux: [] }); }
  private perdues = new Set<string>();

  /** Avance le travail en attente, au plus `budget` ms. À appeler une fois par image. */
  travailler(budget: number) {
    const t0 = performance.now(); let change = false; this.parImage = Math.max(3, Math.round(budget / 2));
    for (const k of this.decor.liste.keys()) if (this.distance(k) > LOIN && !this.voulues.includes(k)) { if (this.finesse?.cle === k) this.finesse = null; if (this.ornement?.cle === k) this.ornement = null; this.decor.oter(k); this.carte.retirer(k); change = true; break; }
    if (change) { this.decor.poserHorizon(null); this.surGlissement(); }
    this.carte.centrer(this.x, this.z);
    let proche: [string, DecorTuile, number] | null = null, dm = Infinity;
    for (const [k, d] of this.decor.liste) { d.decor.cadrer(this.x, this.z); const c = d.sol.regler(this.x, this.z), e = this.distance(k); if (c >= 0 && e < dm) { dm = e; proche = [k, d, c]; } }
    if (!this.finesse && proche) this.finesse = { cle: proche[0], g: proche[1].sol.carre(proche[2], true) };
    if (!this.tache) { const k = this.voulues.find((q) => !this.decor.liste.has(q) && !this.perdues.has(q) && voisinesDe(q).every((v) => this.lues.has(v))); if (k) this.tache = { cle: k, g: this.construire(k), ms: 0 }; }
    // Les façades proches passent avant les tuiles lointaines, jamais avant celles que le joueur attend.
    const libre = !this.tache || this.distance(this.tache.cle) > 180;
    if (!this.ornement && libre && !this.finesse) {
      let n = Infinity; for (const [k, d] of this.decor.liste) { const o = d.decor.aOrner(this.x, this.z, this.vx, this.vz); if (o && o.note < n) { n = o.note; this.ornement = { cle: k, g: o.etapes() }; } }
    }
    while (performance.now() - t0 < budget) {
      const t = this.finesse ?? (libre ? (this.ornement ?? this.tache) : this.tache); if (!t) break; const t1 = performance.now(); let r: IteratorResult<unknown>;
      try { r = t.g.next(); } catch (e) { console.warn(`Tuile ${t.cle} :`, e); if (t === this.finesse) this.finesse = null; else if (t === this.ornement) this.ornement = null; else { this.tache = null; this.secourir(t.cle); } break; }
      const dt = performance.now() - t1; if (dt > this.mesures.tranche) this.mesures.tranche = dt; if (t === this.tache) this.tache.ms += dt;
      if (r.done) { if (t === this.ornement) { this.ornement = null; break; } if (t === this.finesse) { this.finesse = null; break; } this.mesures.tuiles.push(this.tache!.ms); this.tache = null; break; } if (r.value === IMAGE) break;
    }
  }
  /** Assez de carte pour poser le joueur : sa tuile, celles à moins de 300 m, et le sol fin sous ses roues. */
  debug() { return `voulues ${this.voulues.length} lues ${this.lues.size} posées ${this.decor.liste.size} proches ${this.voulues.filter((k) => this.distance(k) < 180).join(",")} tâche ${this.tache?.cle}`; }
  get prete() { const c = this.voulues.filter((k) => this.distance(k) < 180); return c.length > 0 && c.every((k) => this.decor.liste.has(k)); }
  private get tuilesPretes() { const c = [...new Set(this.voulues.filter((k) => this.distance(k) < 180).flatMap(voisinesDe))]; return c.length ? (c.filter((k) => this.lues.has(k)).length / c.length) * 0.8 + 0.2 * +this.prete : 0; }
  /** Lecture des données d'abord (étapes du réseau), puis conversion et pose des tuiles. */
  get avancement() { const e = { routes: 0.05, relief: 0.1, "bâtiments": 0.15, paysage: 0.22, OpenStreetMap: 0.28 }[this.etape] ?? 0; return this.tuilesPretes ? 0.3 + 0.7 * this.tuilesPretes : e; }
  /** Ce qui attend le joueur devant lui. `bord` : la suite n'est pas là, à portée de freinage. */
  devant(): "ok" | "annonce" | "bord" {
    if (this.carte.enAttente(this.x, this.z)) return "bord"; // posé là où la carte n'est pas encore
    const v = Math.hypot(this.vx, this.vz); if (v < 0.5) return "ok"; const vide = (d: number) => this.carte.enAttente(this.x + (this.vx / v) * d, this.z + (this.vz / v) * d);
    return vide(12 + v * 0.35) ? "bord" : vide(120 + v * 3) ? "annonce" : "ok";
  }
  arreter() { this.service.arreter(); this.tache?.g.return(undefined); this.tache = null; this.finesse = null; this.ornement = null; }
}
