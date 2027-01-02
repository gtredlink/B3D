// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Limitations de vitesse françaises. Une seule règle, `limiteLegale`, pour toute l'île : les panneaux, la circulation,
 * le GPS et le compteur la lisent. Toute route ajoutée au monde passe par `qualifierRoutes` et reçoit ainsi sa limite.
 */
import type { LieuTaxi } from "../lieux.ts";
import { estPlaisir } from "./plaisir.ts";
import type { TronconRoute } from "./types.ts";

/** Ce que la règle regarde d'une route. */
export type RouteLimitee = Pick<TronconRoute, "id" | "autoroute" | "bretelle" | "acces" | "limite" | "terrePlein" | "agglo" | "zone30" | "sinueuse" | "serree" | "affichee" | "pays" | "libre" | "aire" | "roulante">;

/** Sections larges et dégagées où le département a rétabli le 90. */
export const SECTIONS_90: ReadonlySet<string> = new Set([
  "acces-autodrome", "autodrome-sud", "autodrome-plage", "autodrome-dunes", "valpin-autodrome", "valpin-dunes", "route-valpin",
  "liaison-canyon-col", "vallee-nord", "acces-belvedere", "bretelle-port", "bretelle-sud",
]);
/** Fin d'autoroute : la voie express se termine sur un giratoire. */
export const LIMITE_FIN_AUTOROUTE = 70;
const tronc = (id: string) => id.split("~")[0];
export const estCircuit = (id: string) => id.startsWith("circuit-") || id.startsWith("piste-essai");

/** Traversée d'une aire d'autoroute : on y roule au pas des piétons et des voitures qui manœuvrent. */
export const LIMITE_AIRE = 50;
/** Limite en km/h, par temps sec ou de pluie ; `null` sur un circuit fermé, où rien ne s'applique, et sur une autoroute sans limitation (`libre`). */
export function limiteLegale(r: RouteLimitee, pluie = false): number | null {
  if (estCircuit(r.id)) return null;
  // Hors de France : la valeur relevée, par tous les temps ; rien là où la loi ne fixe pas de limite.
  if (r.libre) return null;
  if (r.pays && r.affichee) return r.affichee;
  // Lieu réel : la limite relevée sur place (ou celle du genre de voie), abaissée sous la pluie comme le veut la règle.
  if (r.affichee) return pluie ? (r.affichee >= 130 ? 110 : r.affichee >= 110 ? 100 : r.affichee >= 90 ? 80 : r.affichee) : r.affichee;
  if (r.zone30) return 30;
  if (r.agglo) return 50;
  if (r.aire && r.acces) return LIMITE_AIRE;
  if (r.bretelle === "sortie" || r.acces) return r.serree ? 50 : 70;
  if (r.autoroute || r.bretelle === "entree") return Math.min(r.limite ?? 130, pluie ? 110 : 130);
  if (r.terrePlein) return r.autoroute === false ? LIMITE_FIN_AUTOROUTE : pluie ? 100 : 110;
  if (r.sinueuse) return 70;
  return (r.roulante || estPlaisir(r.id) || SECTIONS_90.has(tronc(r.id))) && !pluie ? 90 : 80;
}

/** Limite à l'abscisse `s` : la même, ramenée à 50 dans un hameau et à l'entrée d'une ville. Le palier de 70 qui la précède ne vaut que dans le sens de l'arrivée : sans `sens`, il est ignoré. */
export function limiteEn(r: RouteLimitee & Pick<TronconRoute, "hameaux" | "approches">, s: number, pluie = false, sens?: 1 | -1): number | null {
  let l = limiteLegale(r, pluie) ?? (r.libre ? Infinity : null); if (l === null) return l;
  if (r.hameaux?.some((h) => s > h.s0 && s < h.s1)) l = Math.min(l, 50);
  for (const a of r.approches ?? []) if (s >= a.s0 && s <= a.s1 && (!a.sens || a.sens === sens)) l = Math.min(l, a.limite);
  return l === Infinity ? null : l;
}

/** Mètres laissés après un panneau pour ralentir : on y juge encore sur l'ancienne limite. */
export const DELAI_PANNEAU = 60;
/** Limite qui sert à verbaliser : la plus haute entre celle du lieu et celle d'avant le dernier panneau s'il vient d'être franchi. null trop près d'un carrefour : on ignore d'où vient le conducteur. */
export function limiteRelevee(r: RouteLimitee & Pick<TronconRoute, "hameaux" | "approches" | "points">, s: number, pluie: boolean, sens: 1 | -1): number | null {
  const avant = s - DELAI_PANNEAU * sens, ici = limiteEn(r, s, pluie, sens); if (ici === null || avant < 0 || avant > r.points[r.points.length - 1].s) return null;
  return Math.max(ici, limiteEn(r, avant, pluie, sens) ?? ici);
}

/** Limite et agglomération d'une route à l'un de ses bouts : ce que connaît déjà un usager qui en débouche. */
export function auNoeud(r: TronconRoute, noeud: number): { limite: number | null; agglo: string | undefined } {
  const L = r.points[r.points.length - 1].s, fin = r.noeudArrivee === noeud, a = r.approches?.find((q) => q.nom && (fin ? q.s1 === L : q.s0 === 0));
  return { limite: limiteEn(r, fin ? L : 0), agglo: r.agglo ?? a?.nom };
}

/** Nom de l'agglomération où passe une route, d'après sa zone (« Port-Azur — Nord », « Vieux Port-Azur (Dalles) »). */
function agglomeration(r: TronconRoute): string | undefined {
  if (!/^(ville|village)/.test(r.id)) return undefined;
  return r.zone.includes("Port-Azur") ? "Port-Azur" : r.zone.split(" — ")[0];
}

/** Distance du panneau d'entrée au centre du carrefour, et longueur du palier de 70 qui le précède, m. */
export const ENTREE_VILLE = 95, PALIER_70 = 170;
/** Sous un échangeur ou en fin d'autoroute : 50 avant le giratoire, et 70 plus tôt pour qui vient de plus vite. */
export const AVANT_GIRATOIRE = 95;
/** Une route qui arrive en ville passe à 50 avant le premier carrefour. Venue de 90, ou longue et tournée vers un giratoire, elle descend d'abord à 70. */
function approcher(routes: readonly TronconRoute[], giratoire: (n: number) => boolean) {
  const villes = new Map<number, string>();
  for (const r of routes) if (r.agglo) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined && !villes.has(n)) villes.set(n, r.agglo);
  const echange = new Set<number>(); for (const r of routes) if (r.bretelle || r.autoroute === false) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined && giratoire(n)) echange.add(n);
  for (const r of routes) {
    r.approches = undefined; const l = limiteLegale(r), L = r.points[r.points.length - 1].s;
    if (l === null || l <= 50 || r.agglo || r.affichee || r.autoroute || r.piste || L < 150) continue;
    const rapide = Boolean(r.bretelle || r.acces || r.terrePlein || r.autoroute !== undefined);
    const liste: NonNullable<TronconRoute["approches"]> = [], tranche = (fin: boolean, a: number, b: number) => (fin ? { s0: L - b, s1: L - a } : { s0: a, s1: b });
    for (const fin of r.sensUnique ? [true] : [false, true]) {
      const n = fin ? r.noeudArrivee : r.noeudDepart; if (n === undefined) continue;
      if (echange.has(n) && !villes.has(n) && r.surface === "bitume") {
        const sens = fin ? 1 : -1, a = Math.min(AVANT_GIRATOIRE, L * 0.34); liste.push({ limite: 50, sens, ...tranche(fin, 0, a) });
        if (l > 70 && L > a + PALIER_70 + 160) liste.push({ limite: 70, sens, ...tranche(fin, a, a + PALIER_70) }); continue;
      }
      if (rapide) continue;
      const nom = villes.get(n), entree = nom ? Math.min(ENTREE_VILLE, L * 0.36) : 0, rond = giratoire(n);
      if (nom) liste.push({ nom, limite: 50, ...tranche(fin, 0, entree) });
      if (rond && r.surface === "bitume" && (l >= 90 || (nom && l > 70 && L > 600)) && L > entree + PALIER_70 + 160) liste.push({ limite: 70, sens: fin ? 1 : -1, ...tranche(fin, entree, entree + PALIER_70) });
    }
    if (liste.length) r.approches = liste;
  }
  for (const f of routes) if (f.autoroute === false && f.terrePlein) for (const fin of [true, false]) if (giratoire((fin ? f.noeudArrivee : f.noeudDepart) ?? -1)) ralentirAvantFin(routes, f, fin);
}
/** Chaussées d'une autoroute qui s'achève au bout `fin` de la section `f`, en remontant depuis le giratoire ; `a` : distance de leur bout proche au giratoire, m. */
export function remonterAutoroute(routes: readonly TronconRoute[], f: TronconRoute, fin: boolean, jusque: number) {
  const out: { r: TronconRoute; fin: boolean; a: number; L: number }[] = []; let r = f, a = 0;
  for (;;) {
    const L = r.points[r.points.length - 1].s; out.push({ r, fin, a, L }); a += L; if (a >= jusque) return out;
    const k = fin ? r.noeudDepart : r.noeudArrivee, q = routes.find((q) => q.terrePlein && !q.sensUnique && !out.some((o) => o.r === q) && (q.noeudDepart === k || q.noeudArrivee === k)); if (!q) return out;
    fin = q.noeudArrivee === k; r = q;
  }
}
/** Longueurs des paliers à 90 puis 110 avant la fin d'une autoroute, m : de 130 à l'arrêt sans jamais freiner fort. */
const PALIERS_FIN = [[90, 200], [110, 250]] as const;
function ralentirAvantFin(routes: readonly TronconRoute[], f: TronconRoute, fin: boolean) {
  const L0 = f.points[f.points.length - 1].s, chaine = remonterAutoroute(routes, f, fin, L0 + 450).slice(1); let de = L0;
  for (const [limite, long] of PALIERS_FIN) {
    // Un bout de palier trop court pour son panneau rejoint la fin du tronçon
    let a = de + long; for (const q of chaine) if (Math.abs(q.a + q.L - a) < 60) a = q.a + q.L;
    for (const { r, fin: sensFin, a: pres, L } of chaine) {
      const u = Math.max(de, pres) - pres, w = Math.min(a, pres + L) - pres; if (w - u < 60 || (limiteLegale(r) ?? 0) <= limite) continue;
      (r.approches ??= []).push({ limite, sens: sensFin ? 1 : -1, ...(sensFin ? { s0: L - w, s1: L - u } : { s0: u, s1: w }) });
    }
    de = a;
  }
}

/** Relève ce dont dépend la limite, puis règle l'allure des usagers : jamais au-dessus de la loi, plus bas sur une petite route. */
export function qualifierRoutes(routes: readonly TronconRoute[], lieux: readonly LieuTaxi[], giratoire: (noeud: number) => boolean = () => false) {
  const virages = new Map<string, [number, number]>();
  for (const r of routes) {
    const k = tronc(r.id), v = virages.get(k) ?? [0, 0];
    v[0] += r.points.filter((p) => Math.abs(p.courbure) > 1 / 60).length; v[1] += r.points.length; virages.set(k, v);
  }
  const ecoles = lieux.filter((l) => l.genre === "ecole");
  for (const r of routes) {
    const L = r.points[r.points.length - 1].s, [serres, tous] = virages.get(tronc(r.id))!;
    r.agglo = agglomeration(r);
    if (r.agglo) r.zone30 = r.surface === "paves" || ecoles.some((e) => r.points.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < 14));
    else if (r.bretelle) r.serree = r.points.some((p) => p.s > 40 && p.s < L - 45 && Math.abs(p.courbure) > 1 / 95);
    else if (!r.terrePlein && serres / tous >= 0.1) r.sinueuse = true;
    const l = limiteLegale(r);
    if (l !== null) r.vitesseMax = r.autoroute || r.bretelle ? l : Math.min(l, r.vitesseMax);
  }
  approcher(routes, giratoire);
}
