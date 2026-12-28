/** Place d'un point en travers de la route, d'après les tracés de la carte : dit au régulateur adaptatif qui roule dans sa voie. */
import type { LecteurVoie } from "../physique/regulateur.ts";
import type { TronconRoute } from "./types.ts";

const MAILLE = 32, LARGEUR = 3.5;
/** Rang de la voie : 1 à partir du milieu, positif à droite du tracé ; 0 sur une chaussée à une seule file. */
export function rangVoie(r: Pick<TronconRoute, "voies" | "terrePlein" | "sensUnique">, d: number): number {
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
    let r = -1, k = 0, d2 = Infinity;
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const [ri, pi] of grille.get(`${i},${j}`) ?? []) {
      const p = routes[ri].points[pi], e = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (e < d2 && (route === undefined || routes[ri].id === route) && (y === undefined || Math.abs(p.y - y) < 4)) { d2 = e; r = ri; k = pi; }
    }
    if (r < 0) return null;
    const p = routes[r].points[k], px = x - p.x, pz = z - p.z, l = Math.hypot(p.tx, p.tz) || 1, d = (px * -p.tz + pz * p.tx) / l;
    // Au bout du tracé ou à côté de la chaussée, la place en travers ne veut plus rien dire.
    if (Math.abs((px * p.tx + pz * p.tz) / l) > 8 || Math.abs(d) > routes[r].largeur / 2 + 1.5) return null;
    return { route: routes[r].id, d, tx: p.tx / l, tz: p.tz / l, voie: rangVoie(routes[r], d) };
  };
}
