/** « Passage d'animaux sauvages » (A15b) à l'entrée de quelques lisières où passe le gibier (`gibier.ts`). */
import type { Obstacle } from "./chocs.ts";
import type { Carte, DonneesMonde } from "./carte/types.ts";
import { bordeForet, routeAGibier } from "./gibier.ts";

/** Panneaux au plus, et distance minimale entre deux. */
const PANNEAUX = 14, ECART = 900;

export function avecPanneauxGibier(carte: Carte, d: DonneesMonde, foret: (x: number, z: number) => boolean): Carte {
  if (!carte.decor) return carte;
  const panneaux = [...carte.decor.panneaux], neufs: Obstacle[] = [], poses: { x: number; z: number }[] = [];
  for (const r of d.routes) {
    const P = r.points;
    for (const sens of [1, -1]) {
      // Première lisière d'au moins 150 m rencontrée dans ce sens ; le panneau est planté 40 m avant
      let debut = -1;
      for (let n = 0; n < P.length && poses.length < PANNEAUX; n++) {
        const i = sens > 0 ? n : P.length - 1 - n, p = P[i];
        if (!routeAGibier(r, p.s) || !bordeForet(r, p, foret).length) { debut = -1; continue; }
        if (debut < 0) debut = i;
        if (Math.abs(p.s - P[debut].s) < 150) continue;
        let k = debut; while (k - sens >= 0 && k - sens < P.length && Math.abs(P[k].s - P[debut].s) < 40) k -= sens;
        const o = P[k], sur = (sens > 0 ? r.surLargeurD : r.surLargeurG)?.[k] ?? 0, lat = (r.largeur / 2 + sur + 1.6) * sens, x = o.x - o.tz * lat, z = o.z + o.tx * lat;
        const gene = carte.autour(x, z).some((q) => q.forme === undefined && Math.hypot(q.x - x, q.z - z) < 2);
        if (sur > 0 || gene || (carte.bordRoute?.(x, z) ?? 9) < 0.9 || poses.some((q) => Math.hypot(q.x - x, q.z - z) < ECART) || panneaux.some((q) => Math.hypot(q.x - x, q.z - z) < 12)) break;
        const j = panneaux.length, y = carte.hauteurSol(x, z);
        panneaux.push({ x, y, z, cap: Math.atan2(o.tx, -o.tz) + (sens > 0 ? 0 : Math.PI), type: "A15b", route: r.id }); poses.push({ x, z });
        neufs.push({ x, z, pose: y, r: 0.07, nom: "un panneau", casse: { energie: 6000, masse: 25, hauteur: 2.6 }, mobilier: { famille: "panneau", i: j } });
        break;
      }
    }
  }
  if (!neufs.length) return carte;
  return { ...carte, decor: { ...carte.decor, panneaux }, autour: (x, z) => {
    const l = carte.autour(x, z); let r = l;
    for (const o of neufs) if (o.forme === undefined && Math.hypot(o.x - x, o.z - z) < 10) { if (r === l) r = [...l]; r.push(o); }
    return r;
  } };
}
