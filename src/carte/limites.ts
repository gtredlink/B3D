/**
 * Limitations de vitesse françaises. Une seule règle, `limiteLegale`, pour toute l'île : les panneaux, la circulation,
 * le GPS et le compteur la lisent. Toute route ajoutée au monde passe par `qualifierRoutes` et reçoit ainsi sa limite.
 */
import type { LieuTaxi } from "../lieux.ts";
import type { TronconRoute } from "./types.ts";

/** Ce que la règle regarde d'une route. */
export type RouteLimitee = Pick<TronconRoute, "id" | "autoroute" | "bretelle" | "acces" | "limite" | "terrePlein" | "agglo" | "zone30" | "sinueuse" | "serree" | "affichee">;

/** Sections larges et dégagées où le département a rétabli le 90. */
export const SECTIONS_90: ReadonlySet<string> = new Set([
  "acces-autodrome", "autodrome-sud", "autodrome-plage", "autodrome-dunes", "valpin-autodrome", "valpin-dunes", "route-valpin",
  "liaison-canyon-col", "vallee-nord", "acces-belvedere", "bretelle-port", "bretelle-sud",
]);
/** Fin d'autoroute : la voie express se termine sur un giratoire. */
export const LIMITE_FIN_AUTOROUTE = 70;
const tronc = (id: string) => id.split("~")[0];
export const estCircuit = (id: string) => id.startsWith("circuit-") || id.startsWith("piste-essai");

/** Limite en km/h, par temps sec ou de pluie ; `null` sur un circuit fermé, où rien ne s'applique. */
export function limiteLegale(r: RouteLimitee, pluie = false): number | null {
  if (estCircuit(r.id)) return null;
  // Lieu réel : la limite relevée sur place (ou celle du genre de voie), abaissée sous la pluie comme le veut la règle.
  if (r.affichee) return pluie ? (r.affichee >= 130 ? 110 : r.affichee >= 110 ? 100 : r.affichee >= 90 ? 80 : r.affichee) : r.affichee;
  if (r.zone30) return 30;
  if (r.agglo) return 50;
  if (r.bretelle === "sortie" || r.acces) return r.serree ? 50 : 70;
  if (r.autoroute || r.bretelle === "entree") return Math.min(r.limite ?? 130, pluie ? 110 : 130);
  if (r.terrePlein) return r.autoroute === false ? LIMITE_FIN_AUTOROUTE : pluie ? 100 : 110;
  if (r.sinueuse) return 70;
  return SECTIONS_90.has(tronc(r.id)) && !pluie ? 90 : 80;
}

/** Limite à l'abscisse `s` : la même, ramenée à 50 dans la traversée d'un hameau. */
export function limiteEn(r: RouteLimitee & Pick<TronconRoute, "hameaux">, s: number, pluie = false): number | null {
  const l = limiteLegale(r, pluie);
  return l !== null && r.hameaux?.some((h) => s > h.s0 && s < h.s1) ? Math.min(l, 50) : l;
}

/** Nom de l'agglomération où passe une route, d'après sa zone (« Port-Azur — Nord », « Vieux Port-Azur (Dalles) »). */
function agglomeration(r: TronconRoute): string | undefined {
  if (!/^(ville|village)/.test(r.id)) return undefined;
  return r.zone.includes("Port-Azur") ? "Port-Azur" : r.zone.split(" — ")[0];
}

/** Relève ce dont dépend la limite, puis règle l'allure des usagers : jamais au-dessus de la loi, plus bas sur une petite route. */
export function qualifierRoutes(routes: readonly TronconRoute[], lieux: readonly LieuTaxi[]) {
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
}
