// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** « Passage d'animaux sauvages » (A15b) à l'entrée de quelques lisières où passe le gibier (`gibier.ts`). */
import type { Obstacle } from "./chocs.ts";
import type { Carte, DonneesMonde } from "./carte/types.ts";
import { creerMasque } from "./carte/signalisation.ts";
import { bordeForet, routeAGibier } from "./gibier.ts";

/** Panneaux au plus, et distance minimale entre deux. */
const PANNEAUX = 14, ECART = 900;

export function avecPanneauxGibier(carte: Carte, d: DonneesMonde, foret: (x: number, z: number) => boolean): Carte {
  if (!carte.decor) return carte;
  const panneaux = [...carte.decor.panneaux], neufs: Obstacle[] = [], poses: { x: number; z: number }[] = [];
  const regard = creerMasque(d.arbres ?? [], d.batiments);
  /** Vu du volant, 25, 40 et 60 m avant le panneau : rien ne le cache. */
  const visible = (r: DonneesMonde["routes"][number], k: number, sens: number, x: number, z: number, y: number) => [25, 40, 60].every((loin) => {
    const P = r.points; let i = k; while (i - sens >= 0 && i - sens < P.length && Math.abs(P[i].s - P[k].s) < loin) i -= sens;
    // Au bout de la route, on prolonge tout droit : le conducteur arrive du carrefour
    const p = P[i], v = (r.largeur / 4) * sens, reste = Math.max(0, loin - Math.abs(p.s - P[k].s)) * sens; return !regard(p.x - p.tx * reste - p.tz * v, p.z - p.tz * reste + p.tx * v, p.y + 1.2, x, z, y + 1.9, y);
  });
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
        if (sur > 0 || gene || !visible(r, k, sens, x, z, carte.hauteurSol(x, z)) || (carte.bordRoute?.(x, z) ?? 9) < 0.9 || poses.some((q) => Math.hypot(q.x - x, q.z - z) < ECART) || panneaux.some((q) => { const e = Math.hypot(q.x - x, q.z - z); return e < 12 || (e < 60 && q.route === r.id && Math.cos(q.cap - Math.atan2(o.tx, -o.tz) - (sens > 0 ? 0 : Math.PI)) > 0.8); })) break;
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
