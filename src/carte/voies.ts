// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Place d'un point en travers de la route, d'après les tracés de la carte : dit au régulateur adaptatif qui roule dans sa voie. */
import type { LecteurVoie, Situation } from "../physique/regulateur.ts";
import type { VueVoie } from "../physique/maintienVoie.ts";
import { filesSeules, riveDe, voiesParSens } from "./largeurs.ts";
import type { NoeudMonde, TronconRoute } from "./types.ts";

const MAILLE = 32, LARGEUR = 3.5;
/** Rang de la voie : 1 à partir du milieu, positif à droite du tracé ; 0 sur une chaussée à une seule file. */
export function rangVoie(r: Pick<TronconRoute, "voies" | "terrePlein" | "sensUnique"> & Partial<TronconRoute>, d: number): number {
  if (r.sensUnique && r.importance !== undefined) { const f = filesSeules(r as TronconRoute); if (!f) return 0; const i = f.centres.findIndex((q) => Math.abs(d - q) <= f.demi); return i < 0 ? 0 : f.centres.length - i; }
  if (r.voies <= 1 || r.sensUnique) return 0;
  const i = r.voies >= 4 ? 1 + Math.max(0, Math.floor((Math.abs(d) - (r.terrePlein?.demi ?? 0)) / LARGEUR)) : 1;
  return d >= 0 ? i : -i;
}
export function creerLecteurVoie(routes: readonly TronconRoute[]): LecteurVoie {
  const grille = new Map<string, [number, number][]>();
  routes.forEach((r, ri) => r.points.forEach((p, i) => {
    const k = `${Math.floor(p.x / MAILLE)},${Math.floor(p.z / MAILLE)}`, l = grille.get(k);
    if (l) l.push([ri, i]); else grille.set(k, [[ri, i]]);
  }));
  return (x, z, y, route) => {
    const cx = Math.floor(x / MAILLE), cz = Math.floor(z / MAILLE);
    let r = -1, k = 0, d2 = Infinity, dedans = false;
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const [ri, pi] of grille.get(`${i},${j}`) ?? []) {
      const p = routes[ri].points[pi], e = (p.x - x) ** 2 + (p.z - z) ** 2;
      if ((e >= d2 && dedans) || (route !== undefined && routes[ri].id !== route) || (y !== undefined && Math.abs(p.y - y) >= 4)) continue;
      // Une chaussée large passe avant la bretelle voisine dont l'axe est plus proche, mais sur laquelle on ne roule pas.
      const sur = Math.abs((x - p.x) * -p.tz + (z - p.z) * p.tx) <= routes[ri].largeur / 2 + 0.2 && Math.abs((x - p.x) * p.tx + (z - p.z) * p.tz) <= 8;
      if (sur ? !dedans || e < d2 : !dedans && e < d2) { d2 = e; r = ri; k = pi; dedans = sur; }
    }
    if (r < 0) return null;
    const p = routes[r].points[k], px = x - p.x, pz = z - p.z, l = Math.hypot(p.tx, p.tz) || 1, d = (px * -p.tz + pz * p.tx) / l;
    // Au bout du tracé ou à côté de la chaussée, la place en travers ne veut plus rien dire.
    if (Math.abs((px * p.tx + pz * p.tz) / l) > 8 || Math.abs(d) > routes[r].largeur / 2 + 1.5) return null;
    return { route: routes[r].id, d, tx: p.tx / l, tz: p.tz / l, voie: rangVoie(routes[r], d), s: p.s, trace: { r: routes[r], k } };
  };
}

const ecart = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Milieu et demi-largeur de la voie où l'on roule, `a` mètres à droite de l'axe ; nul si la chaussée n'a pas de voies marquées. Mêmes places que les lignes peintes (`marquagesDeRoute`). */
export function voieMarquee(r: TronconRoute, a: number): { centre: number; demi: number } | null {
  const seules = filesSeules(r); if (seules) { const c = seules.centres.find((q) => Math.abs(a - q) <= seules.demi); return c === undefined ? null : { centre: c, demi: seules.demi }; }
  if (r.surface !== "bitume" || r.piste || r.bretelle || r.sensUnique || r.voies <= 1 || a < 0) return null;
  if (r.voies >= 4) {
    const base = r.terrePlein ? r.terrePlein.demi : 0, demi = r.terrePlein ? LARGEUR / 2 : r.largeur / 8, i = Math.min((r.terrePlein ? voiesParSens(r) : 2) - 1, Math.floor((a - base) / (2 * demi)));
    return i < 0 ? null : { centre: base + demi * (2 * i + 1), demi };
  }
  return r.largeur < 6.4 ? null : { centre: riveDe(r) / 2, demi: riveDe(r) / 2 };
}
/**
 * La caméra garde des yeux la chaussée qu'elle suit : à hauteur d'une sortie d'autoroute, la bretelle toute proche ne la détourne pas. Elle ne
 * la quitte qu'au bout du tracé, une fois sorti de la chaussée, ou quand la voiture tourne franchement.
 */
export function creerOeil(lire: LecteurVoie): (x: number, z: number, y: number | undefined, cap: number) => Situation | null {
  let route: string | undefined;
  return (x, z, y, cap) => {
    const meme = route === undefined ? null : lire(x, z, y, route);
    const s = meme && Math.abs(Math.sin(cap) * meme.tx - Math.cos(cap) * meme.tz) > 0.94 ? meme : lire(x, z, y);
    route = s?.trace && !s.trace.r.bretelle ? s.route : undefined;
    return s;
  };
}
/** Ce que voit la caméra du maintien de voie : place dans la voie, cap et courbe de la route un peu plus loin. */
export function vueVoie(p: Situation | null, noeuds: readonly NoeudMonde[], x: number, z: number, cap: number, u: number): VueVoie | null {
  if (!p?.trace) return null;
  const { r, k } = p.trace, P = r.points, n = P.length, q = P[k], sens = Math.sin(cap) * p.tx - Math.cos(cap) * p.tz >= 0 ? 1 : -1;
  const capDe = (i: number) => Math.atan2(P[i].tx, -P[i].tz), courbe = (i: number) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return b > a ? ecart(capDe(b) - capDe(a)) / Math.max(0.5, P[b].s - P[a].s) : 0; };
  // Entre deux points du tracé, la route suit un arc : sans cette correction, la place sauterait à chaque point.
  const l = (x - q.x) * p.tx + (z - q.z) * p.tz, c = courbe(k), d = (p.d - (c * l * l) / 2) * sens, v = voieMarquee(r, d);
  const angle = ecart(cap - (capDe(k) + c * l) - (sens < 0 ? Math.PI : 0)), s = q.s + l;
  // Un peu d'avance : le volant et la caisse mettent un instant à répondre. Plus loin, on guette le virage trop serré.
  const point = (m: number) => { let i = k; const but = s + sens * m; while (sens > 0 ? i < n - 1 && P[i].s < but : i > 0 && P[i].s > but) i += sens; return i; };
  const pres = point(u * 0.35), loin = point(u * 1.3); let fort = 0, somme = 0, nb = 0;
  for (let i = k; sens > 0 ? i <= loin : i >= loin; i += sens) { const g = courbe(i); if (Math.abs(g) > Math.abs(fort)) fort = g; }
  for (let i = Math.max(0, pres - 1); i <= Math.min(n - 1, pres + 1); i++) { somme += courbe(i); nb++; }
  const rayon = (i: number | undefined) => noeuds[i ?? -1]?.rayon ?? 0, total = P[n - 1].s, reste = sens > 0 ? total - rayon(r.noeudArrivee) - s : s - rayon(r.noeudDepart), depuis = sens > 0 ? s - rayon(r.noeudDepart) : total - rayon(r.noeudArrivee) - s;
  const serre = Math.abs(fort) * u * u > 3 ? fort : 0;
  return { e: v ? d - v.centre : 0, demi: v?.demi ?? 0, angle, courbe: serre ? serre * sens : (somme / Math.max(1, nb)) * sens, // Sur une autoroute à terre-plein, les lignes courent d'un tronçon à l'autre sans s'interrompre.
    lisible: Boolean(v) && ((r.voies >= 4 && Boolean(r.terrePlein)) || Boolean(filesSeules(r)) || (reste > 2 + u * 0.5 && depuis > 3)), rang: r.voies >= 4 || filesSeules(r) ? Math.max(1, Math.min(filesSeules(r)?.centres.length ?? (r.terrePlein ? voiesParSens(r) : 2), Math.abs(rangVoie(r, d)))) : 0, centre: v?.centre ?? 0 };
}
