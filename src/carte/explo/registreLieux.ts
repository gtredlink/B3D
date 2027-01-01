// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Registre des lieux de jeu rencontrés sur les cartes réelles (garages, stations, relais), en coordonnées géographiques.
 * Séparé du cache de tuiles : effacer le cache, changer de téléphone par la sauvegarde ou voir la carte officielle évoluer ne
 * déplace pas un garage déjà connu. La clé commence par « b3d. » : `sauvegarde.ts` l'emporte donc avec la partie.
 */
import type { StockageSimple } from "../memoire.ts";
import { versDegres, versLambert } from "./projection.ts";
import { TAILLE_TUILE, type TuileReelle } from "./tuile.ts";

type Service = TuileReelle["services"][number];
/** Tuile, genre (0 station, 1 garage, 2 relais), latitude, longitude, côté de la route, nom, complément (enseigne, prix, difficulté), vu le (jours), visites. */
export type LieuConnu = [string, 0 | 1 | 2, number, number, 1 | -1, string, string, number, number];
export interface DernierePlace { lat: number; lon: number; cap: number; nom: string; vehicule?: string }
export interface PlaceRegion { x: number; z: number; y: number; cap: number }
export const CLE_REGISTRE = "b3d.lieux.v1", MAX_LIEUX = 600;
const jour = () => Math.floor(Date.now() / 86_400_000);
const valide = (l: unknown): l is LieuConnu => Array.isArray(l) && l.length === 9 && typeof l[0] === "string" && [0, 1, 2].includes(l[1]) && Number.isFinite(l[2]) && Number.isFinite(l[3]) && Math.abs(l[4]) === 1 && typeof l[5] === "string" && typeof l[6] === "string" && Number.isFinite(l[7]) && Number.isFinite(l[8]);

/** Points d'une route de tuile, en mètres depuis le coin nord-ouest. */
function pointsDe(r: TuileReelle["routes"][number]): [number, number][] {
  const p = r[14], l: [number, number][] = []; let x = 0, z = 0, vx = 0, vz = 0;
  for (let i = 0; i < p.length; i += 3) { if (i) { x += vx += p[i]; z += vz += p[i + 1]; } else { x = p[0]; z = p[1]; } l.push([x / 100, z / 100]); }
  return l;
}

export class RegistreLieux {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private lieux: LieuConnu[] = []; private place: DernierePlace | null = null; private region: PlaceRegion | null = null; private stockage: StockageSimple | null; private cle: string;
  constructor(stockage: StockageSimple | null, cle: string = CLE_REGISTRE) {
    this.stockage = stockage; this.cle = cle;
    try { const d = JSON.parse(stockage?.getItem(this.cle) ?? "null"); if (Array.isArray(d?.lieux)) this.lieux = d.lieux.filter(valide).slice(-MAX_LIEUX); const p = d?.place; if (p && [p.lat, p.lon, p.cap].every(Number.isFinite) && typeof p.nom === "string") this.place = p; const r = d?.region; if (r && [r.x, r.z, r.y, r.cap].every(Number.isFinite)) this.region = r; } catch { /* registre illisible : on repart de zéro */ }
  }
  get taille() { return this.lieux.length; }
  get dernierePlace() { return this.place; }
  noterPlace(p: DernierePlace) { this.place = { ...p, lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), cap: +p.cap.toFixed(3) }; this.sauver(); }
  /** Région livrée avec le jeu : sa position est à part, dans son propre repère. */
  get placeRegion() { return this.region; }
  noterRegion(p: PlaceRegion) { this.region = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: +p.y.toFixed(2), cap: +p.cap.toFixed(3) }; this.sauver(); }
  private sauver() { try { this.stockage?.setItem(this.cle, JSON.stringify({ lieux: this.lieux, place: this.place, ...(this.region && { region: this.region }) })); } catch { /* plus de place */ } }
  dans(tuile: string) { return this.lieux.filter((l) => l[0] === tuile); }

  /** Le joueur s'est arrêté à ce lieu : il sera gardé plus longtemps que les simples passages. */
  visiter(lon: number, lat: number) {
    let m: LieuConnu | null = null, d = 60; for (const l of this.lieux) { const e = Math.hypot((l[3] - lon) * 111_200 * Math.cos((lat * Math.PI) / 180), (l[2] - lat) * 111_200); if (e < d) { d = e; m = l; } }
    if (m) { m[7] = jour(); m[8]++; this.sauver(); } return m;
  }

  /**
   * Tuile telle qu'on la joue. Lieux déjà connus : ils sont reposés à leur place, sur la route actuelle la plus proche, même si la
   * conversion propose maintenant autre chose. Tuile jamais vue : ses lieux calculés entrent au registre.
   */
  appliquer(cle: string, t: TuileReelle): TuileReelle {
    const [e, n] = cle.split("_").map(Number), X = e * TAILLE_TUILE, Y = (n + 1) * TAILLE_TUILE, connus = this.dans(cle), traces = new Map<string, [number, number][]>(), lire = (r: TuileReelle["routes"][number]) => { let p = traces.get(r[0]); if (!p) traces.set(r[0], (p = pointsDe(r))); return p; };
    if (!connus.length) {
      for (const [genre, id, i, cote, nom, extra] of t.services) { const r = t.routes.find((q) => q[0] === id), p = r && lire(r)[i]; if (!p) continue; const [lon, lat] = versDegres(X + p[0], Y - p[1]); this.lieux.push([cle, genre, +lat.toFixed(6), +lon.toFixed(6), cote, nom, extra, jour(), 0]); }
      if (t.services.length) { this.borner(); this.sauver(); } return t;
    }
    const services: Service[] = []; let bat = t.bat;
    for (const l of connus) {
      l[7] = jour(); const [a, b] = versLambert(l[3], l[2]), x = a - X, z = Y - b; let m: { id: string; i: number } | null = null, d = 45;
      for (const r of t.routes) if (!r[9] && !r[10]) lire(r).forEach(([px, pz], i, p) => { const q = Math.hypot(px - x, pz - z); if (q < d - 0.01 && i > 2 && i < p.length - 3) { d = q; m = { id: r[0], i }; } });
      const trouve = m as { id: string; i: number } | null; if (!trouve) continue; // la route a disparu : le lieu attend dans le registre
      services.push([l[1], trouve.id, trouve.i, l[4], l[5], l[6]]);
      if (!t.services.some((s) => s[1] === trouve.id && Math.abs(s[2] - trouve.i) < 4)) { // place libérée devant un lieu reposé ailleurs que prévu
        const p = lire(t.routes.find((r) => r[0] === trouve.id)!), u = p[trouve.i - 1], w = p[trouve.i + 1], L = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1, cx = p[trouve.i][0] - ((w[1] - u[1]) / L) * 11 * l[4], cz = p[trouve.i][1] + ((w[0] - u[0]) / L) * 11 * l[4];
        const reste: number[] = []; for (let i = 0; i < bat.length; i += 7) if (Math.hypot(bat[i] / 10 - cx, bat[i + 1] / 10 - cz) > 18 + Math.hypot(bat[i + 3], bat[i + 4]) / 20) reste.push(...bat.slice(i, i + 7)); bat = reste;
      }
    }
    this.sauver(); return { ...t, services: services.length ? services : t.services, bat };
  }
  /** Au-delà de la limite, les lieux jamais visités et les plus anciens partent d'abord, tuile entière par tuile entière. */
  private borner() {
    while (this.lieux.length > MAX_LIEUX) { let k = this.lieux[0]; const note = (l: LieuConnu) => l[7] + (l[8] ? 100_000 : 0); for (const l of this.lieux) if (note(l) < note(k)) k = l; this.lieux = this.lieux.filter((l) => l[0] !== k[0]); }
  }
}
