// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Carte composée de tuiles de 1 km qui vont et viennent autour du joueur. Chaque tuile est une carte complète, construite une fois
 * à partir d'elle-même et de ses huit voisines : l'ajouter ou la retirer ne recalcule rien ailleurs. Sans rendu : testable sous Node.
 */
import type { Obstacle } from "../../chocs.ts";
import { etapesCarteMonde } from "../mondeProcedural.ts";
import { etapesDonnees } from "./donneesTuile.ts";
import { creerLecteurVoie } from "../voies.ts";
import type { LecteurVoie, Situation } from "../../physique/regulateur.ts";
import { TAILLE_TUILE, type IndexReel, type TuileReelle } from "./tuile.ts";
import type { Biome, Carte, DonneesMonde, NoeudMonde, PointDepart, TronconRoute } from "../types.ts";

type Station = Carte["stations"][number]; type Garage = Carte["garages"][number]; type PointRelais = Carte["relais"][number]; type Sol = ReturnType<Carte["lireSol"]>;

export interface TuileJouable { cle: string; x: number; z: number; donnees: DonneesMonde; carte: Carte; routes: TronconRoute[]; noeuds: NoeudMonde[] }
export interface Origine { e: number; n: number }
export const SOURCES_DIRECT = ["© les contributeurs d'OpenStreetMap (ODbL)", "IGN – BD TOPO, RGE ALTI (Licence Ouverte 2.0)"];
const VOISINAGE = 60;

/** Origine commune à toute une région de 20 km : on retrouve les mêmes coordonnées d'une partie à l'autre, et l'image reste précise. */
export const origineDe = (e: number, n: number): Origine => ({ e: Math.round(e / 20_000) * 20_000, n: Math.round(n / 20_000) * 20_000 });
export const nomTuile = (o: Origine, x: number, z: number) => `${Math.floor((o.e + x) / TAILLE_TUILE)}_${Math.floor((o.n - z) / TAILLE_TUILE)}`;
export const coinTuile = (o: Origine, cle: string) => { const [e, n] = cle.split("_").map(Number); return { x: e * TAILLE_TUILE - o.e, z: o.n - (n + 1) * TAILLE_TUILE }; };
export const voisinesDe = (cle: string) => { const [e, n] = cle.split("_").map(Number), l: string[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.push(`${e + i}_${n + j}`); return l; };

/** Données et carte d'une tuile, par petites étapes. Résultat : fonction de la tuile et de ses huit voisines seulement. */
export function* etapesTuile(cle: string, origine: Origine, lues: ReadonlyMap<string, TuileReelle>, mouille: () => boolean, retoucher?: (donnees: DonneesMonde) => void): Generator<void, { donnees: DonneesMonde; carte: Carte }> {
  const cles = voisinesDe(cle).sort(), index: IndexReel = { v: 1, id: "direct", nom: "Campagne", origine, cote: 3, tuiles: cles, departs: [], lieux: [], sources: SOURCES_DIRECT };
  const donnees = yield* etapesDonnees(index, new Map(cles.map((k) => [k, lues.get(k)!])), cle);
  retoucher?.(donnees); yield; return { donnees, carte: yield* etapesCarteMonde(donnees, mouille) };
}

export class CarteGlissante implements Carte {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly id: string; readonly nom: string; readonly rayon: number = 2600; readonly altitudeBase = 0; readonly estPiste = false; readonly lieux = [];
  readonly mention: string = SOURCES_DIRECT.join(" · ");
  readonly origine: Origine;
  readonly tuiles = new Map<string, TuileJouable>();
  routes: TronconRoute[] = []; noeuds: NoeudMonde[] = []; stations: Station[] = []; garages: Garage[] = []; relais: PointRelais[] = []; departs: PointDepart[] = []; lampadaires: NonNullable<Carte["lampadaires"]> = [];
  longueurTotale = 0; version = 0;
  /** Relief lointain, pour les rares appels hors des tuiles présentes. */
  repli: (x: number, z: number) => number = () => 0;
  private numeros = new Map<string, number>(); private milieu = { x: 0, z: 0 }; private vide = new Set<string>();

  constructor(id: string, nom: string, origine: Origine) { this.id = id; this.nom = nom; this.origine = origine; }

  /** Numéro entier d'un carrefour, le même tant que dure la partie, quelle que soit la tuile qui le décrit. */
  private numero(cle: string) { let n = this.numeros.get(cle); if (n === undefined) this.numeros.set(cle, (n = this.numeros.size)); return n; }

  ajouter(cle: string, donnees: DonneesMonde, carte: Carte): TuileJouable {
    const num = donnees.noeuds.map((n) => this.numero(n.cle!));
    const routes = donnees.routes.filter((r) => !r.voisine).map((r) => ({ ...r, noeudDepart: r.noeudDepart === undefined ? undefined : num[r.noeudDepart], noeudArrivee: r.noeudArrivee === undefined ? undefined : num[r.noeudArrivee] }));
    const utiles = new Set(routes.flatMap((r) => [r.noeudDepart, r.noeudArrivee])), noeuds = donnees.noeuds.filter((_, i) => utiles.has(num[i])).map((n) => ({ ...n, id: this.numero(n.cle!) }));
    const t: TuileJouable = { cle, ...coinTuile(this.origine, cle), donnees, carte, routes, noeuds }; this.tuiles.set(cle, t); this.refaire(); return t;
  }
  retirer(cle: string) { if (this.tuiles.delete(cle)) this.refaire(); }
  centrer(x: number, z: number) { this.milieu = { x, z }; }
  centre() { return this.milieu; }

  protected refaire() {
    const l = [...this.tuiles.values()].sort((a, b) => (a.cle < b.cle ? -1 : 1)), noeuds = new Map<number, NoeudMonde>();
    for (const t of l) for (const n of t.noeuds) { const d = noeuds.get(n.id); if (!d || (d.voisin && !n.voisin)) noeuds.set(n.id, n); }
    this.routes = l.flatMap((t) => t.routes); this.noeuds = [...noeuds.values()]; this.stations = l.flatMap((t) => [...t.carte.stations]); this.garages = l.flatMap((t) => [...t.carte.garages]); this.relais = l.flatMap((t) => [...t.carte.relais]);
    this.lampadaires = l.flatMap((t) => [...(t.carte.lampadaires ?? [])]); this.longueurTotale = l.reduce((s, t) => s + t.routes.reduce((q, r) => q + r.points[r.points.length - 1].s, 0), 0); this.version++;
  }

  sous(x: number, z: number): TuileJouable | undefined { return this.tuiles.get(nomTuile(this.origine, x, z)); }
  protected proche(x: number, z: number): TuileJouable | undefined {
    const t = this.sous(x, z); if (t) return t; let d = Infinity, m: TuileJouable | undefined;
    for (const q of this.tuiles.values()) { const e = Math.hypot(Math.max(q.x - x, 0, x - q.x - TAILLE_TUILE), Math.max(q.z - z, 0, z - q.z - TAILLE_TUILE)); if (e < d) { d = e; m = q; } } return m;
  }
  /** Chaque tuile garde son propre lecteur : une route qui vient d'arriver est lue aussitôt, sans rien refaire ailleurs. */
  private lecteurs = new WeakMap<TuileJouable, LecteurVoie>();
  lireVoie: LecteurVoie = (x, z, y, route) => {
    let m: Situation | null = null, d2 = Infinity; const bord = 12;
    for (const t of this.tuiles.values()) {
      if (x < t.x - bord || z < t.z - bord || x > t.x + TAILLE_TUILE + bord || z > t.z + TAILLE_TUILE + bord) continue;
      let l = this.lecteurs.get(t); if (!l) this.lecteurs.set(t, (l = creerLecteurVoie(t.routes)));
      const s = l(x, z, y, route); if (!s?.trace) continue; const p = s.trace.r.points[s.trace.k], e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d2) { d2 = e; m = s; }
    } return m;
  };
  enAttente = (x: number, z: number) => !this.sous(x, z);
  hauteurSol = (x: number, z: number, y?: number) => { const t = this.sous(x, z); return t ? t.carte.hauteurSol(x, z, y) : this.repli(x, z); };
  lireSol = (x: number, z: number, y?: number): Sol => { const t = this.sous(x, z); if (t) return t.carte.lireSol(x, z, y); const p = this.proche(x, z)!, s = p.carte.lireSol(Math.min(p.x + TAILLE_TUILE - 0.1, Math.max(p.x + 0.1, x)), Math.min(p.z + TAILLE_TUILE - 0.1, Math.max(p.z + 0.1, z)), y); return s; };
  depart = () => this.recaler(this.milieu.x, this.milieu.z);
  surPlace = (x: number, z: number, y: number, cap: number) => this.sous(x, z)?.carte.surPlace(x, z, y, cap) ?? null;
  recaler: Carte["recaler"] = (x, z, yRef) => {
    // La rue la plus proche peut être de l'autre côté du bord : on demande aussi aux tuiles voisines.
    let m: { x: number; z: number; cap: number } | null = null, d = Infinity;
    for (const t of this.tuiles.values()) { if (!t.routes.length || Math.hypot(Math.max(t.x - x, 0, x - t.x - TAILLE_TUILE), Math.max(t.z - z, 0, z - t.z - TAILLE_TUILE)) > d) continue; const r = t.carte.recaler(x, z, yRef); if (!r) continue; const e = Math.hypot(r.x - x, r.z - z) + (this.sous(r.x, r.z) ? 0 : 1e5); if (e < d) { d = e; m = r; } }
    return m ?? { x, z, cap: 0 };
  };
  autour = (x: number, z: number): Obstacle[] => {
    const t = this.sous(x, z), u = t ? x - t.x : 500, w = t ? z - t.z : 500; let l = t ? t.carte.autour(x, z) : [];
    if (u < VOISINAGE || w < VOISINAGE || u > TAILLE_TUILE - VOISINAGE || w > TAILLE_TUILE - VOISINAGE) {
      const vus = this.vide; vus.clear(); if (t) vus.add(t.cle);
      for (const dx of [-VOISINAGE, 0, VOISINAGE]) for (const dz of [-VOISINAGE, 0, VOISINAGE]) { const v = this.sous(x + dx, z + dz); if (v && !vus.has(v.cle)) { vus.add(v.cle); l = [...l, ...v.carte.autour(x, z)]; } }
    } return l;
  };
  /** Tuile à qui appartient un obstacle : ses rangs de mobilier n'ont de sens que chez elle. */
  proprietaire(o: Obstacle): TuileJouable | undefined { if (!("x" in o)) return undefined; for (const t of this.tuiles.values()) if (o.x > t.x - 200 && o.x < t.x + TAILLE_TUILE + 200 && o.z > t.z - 200 && o.z < t.z + TAILLE_TUILE + 200 && t.carte.autour(o.x, o.z).includes(o)) return t; return undefined; }
  tunnelEn: NonNullable<Carte["tunnelEn"]> = (x, z, y, marge) => this.sous(x, z)?.carte.tunnelEn?.(x, z, y, marge) ?? null;
  zoneEn = (x: number, z: number) => this.proche(x, z)?.carte.zoneEn(x, z) ?? this.nom;
  estDansEau = (x: number, z: number) => this.sous(x, z)?.carte.estDansEau?.(x, z) ?? false;
  lireBiome = (x: number, z: number): Biome => this.sous(x, z)?.carte.lireBiome?.(x, z) ?? "mer";
  bordRoute = (x: number, z: number, sauf?: string) => this.sous(x, z)?.carte.bordRoute?.(x, z, sauf) ?? Infinity;
}
