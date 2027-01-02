// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Ce que la pose, le rendu et le contrôle de la signalisation (`outils/signalisation.ts`) ont en commun. */
import { brasA, brasIsole } from "./carrefours.ts";
import type { BatimentMonde, DecorRoutier, NoeudMonde, TronconRoute } from "./types.ts";

export type PanneauPose = DecorRoutier["panneaux"][number];

/** Dessus d'un panneau, m : demi-largeur `l`, bas `y0` et haut `y1` au-dessus du pied. */
export function gabaritPanneau(p: Pick<PanneauPose, "type" | "fond" | "schema" | "valeur">): { l: number; y0: number; y1: number } {
  if (p.type === "D") {
    const plaque = p.fond === "agglo" || p.fond === "finAgglo", grand = p.schema && p.fond === "bleu", l = grand ? 2.8 : p.schema ? 2.1 : plaque ? 1.1 : 1.7, y1 = grand ? 5.1 : plaque ? 2.55 : 4.2;
    return { l, y0: y1 - (p.schema ? l * 1.2 : l), y1 };
  }
  if (p.type === "J5") return { l: 0.35, y0: 0.75, y1: 1.45 };
  const disque = p.type === "B14" || p.type === "B33" || p.type === "B31" || p.type === "B1", carre = p.type === "B30" || p.type === "B51" || p.type[0] === "C";
  // Gamme normale à grande des panneaux français : disque 0,85 à 1,05 m, triangle 1 à 1,25 m, carré 0,7 à 1,05 m.
  // Giratoire annoncé sur autoroute : très grande gamme, avec sa distance sur un panonceau.
  if (p.type === "AB25" && p.valeur) return { l: 0.75, y0: 1.2, y1: 3.15 };
  const l = disque ? 0.45 : carre ? (p.type[0] === "C" ? 0.525 : 0.45) : 0.52, yc = p.type === "AB3a" ? 1.75 : carre ? 2.2 : 2.05;
  return { l, y0: yc - l, y1: yc + l };
}

/** Bras qui cèdent le passage à un croisement sans feux ni îlot : la route secondaire, ou la patte isolée d'une fourche. Vide : priorité à droite. */
export function brasCedants(nd: NoeudMonde, incidentes: readonly TronconRoute[]): TronconRoute[] {
  if (nd.giratoire || nd.feux || incidentes.length < 3 || !(nd.rayon ?? 0)) return [];
  const bras = incidentes.map((r) => brasA(nd, r, nd.rayon ?? 0)), premier = Math.min(...incidentes.map((r) => r.importance)), dernier = Math.max(...incidentes.map((r) => r.importance));
  return incidentes.filter((r) => r.importance > premier || (incidentes.length === 3 && premier === dernier && r === brasIsole(bras)));
}

/** Nom que seul le générateur emploie (raccord, culée, carrefour numéroté) : jamais sur un panneau. */
export const nomTechnique = (nom: string) => /croisement \d|culée|sortie et entrée|fin de courbe|km\/h|fin de l'autoroute/i.test(nom);

/** Distances par la route depuis un nœud, m, sans remonter un sens unique : la fonction rendue garde le réseau et chaque calcul. */
export function distancesRoutieres(routes: readonly TronconRoute[]): (depuis: number) => Map<number, number> {
  const bras: { vers: number; l: number }[][] = [], lier = (a: number, b: number, l: number) => { (bras[a] ??= []).push({ vers: b, l }); }, faits = new Map<number, Map<number, number>>();
  for (const r of routes) { const a = r.noeudDepart, b = r.noeudArrivee; if (a === undefined || b === undefined) continue; const l = r.points[r.points.length - 1].s; lier(a, b, l); if (!r.sensUnique) lier(b, a, l); }
  return (depuis) => {
    let dist = faits.get(depuis); if (dist) return dist;
    faits.set(depuis, (dist = new Map([[depuis, 0]])));
    const file = [depuis];
    while (file.length) {
      let k = 0; for (let i = 1; i < file.length; i++) if (dist.get(file[i])! < dist.get(file[k])!) k = i;
      const u = file[k]; file[k] = file[file.length - 1]; file.pop();
      for (const b of bras[u] ?? []) { const t = dist.get(u)! + b.l; if (t < (dist.get(b.vers) ?? Infinity)) { if (!dist.has(b.vers)) file.push(b.vers); dist.set(b.vers, t); } }
    }
    return dist;
  };
}

/** Ce qui cache un point à un conducteur, parmi les arbres plantés et les bâtiments : de son œil à la cible, altitudes comprises. */
export function creerMasque(arbres: readonly { x: number; z: number; e: number }[], batiments: readonly BatimentMonde[]) {
  // Chaque obstacle est rangé dans toutes les cases de 16 m que son emprise touche : une seule case à lire par point du regard.
  const C = 16, cle = (i: number, j: number) => i * 65536 + j, casesA = new Map<number, { x: number; z: number; e: number }[]>(), casesB = new Map<number, { b: BatimentMonde; s: number; c: number }[]>();
  const ranger = <T>(m: Map<number, T[]>, q: T, x: number, z: number, r: number) => { for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) { const l = m.get(cle(i, j)); if (l) l.push(q); else m.set(cle(i, j), [q]); } };
  for (const a of arbres) ranger(casesA, a, a.x, a.z, 1.3 * a.e);
  for (const b of batiments) ranger(casesB, { b, s: Math.sin(b.cap), c: Math.cos(b.cap) }, b.x, b.z, Math.hypot(b.largeur, b.profondeur) / 2);
  const regard = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, sol: number): "un arbre" | "un bâtiment" | null => {
    const D = Math.hypot(x1 - x0, z1 - z0);
    for (let t = 2; t < D - 0.8; t += 0.8) {
      const u = t / D, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, h = y0 + (y1 - y0) * u, k = cle(Math.floor(x / C), Math.floor(z / C));
      // Le houppier commence au-dessus d'un mètre vingt ; plus bas, seul le tronc gêne.
      for (const a of casesA.get(k) ?? []) if (Math.hypot(a.x - x, a.z - z) < (h > sol + 1.2 ? 1.3 * a.e : 0.25)) return "un arbre";
      for (const { b, s, c } of casesB.get(k) ?? []) { const ax = x - b.x, az = z - b.z; if (Math.abs(ax * c + az * s) < b.largeur / 2 && Math.abs(ax * s - az * c) < b.profondeur / 2) return "un bâtiment"; }
    }
    return null;
  };
  /** Arbres dont le houppier peut toucher un point à `r` mètres de (x, z), r ≤ 3. */
  const arbresPres = (x: number, z: number) => casesA.get(cle(Math.floor(x / C), Math.floor(z / C))) ?? [];
  return Object.assign(regard, { arbresPres });
}
