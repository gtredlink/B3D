// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Fautes de conduite du joueur, hors vitesse : feu, priorités, ligne continue, contresens, distances. Logique pure.
 * On ne relève que ce qui est net et que le joueur pouvait éviter : pas de clignotant (il n'en a pas), pas de faute sans gêne réelle pour une priorité.
 * Barème : 135 € chacune, points selon service-public.gouv.fr, fiche F31551.
 */
import { brasCedants } from "./carte/signalisation.ts";
import type { MarquageRoute } from "./carte/mondeProcedural.ts";
import type { NoeudMonde, TronconRoute } from "./carte/types.ts";
import { type EtatFeu, RECUL_LIGNE } from "./carte/feux.ts";

export type Faute = "feu" | "cedez" | "droite" | "anneau" | "ligne" | "gauche" | "contresens" | "distance" | "pneus";
export const FAUTES: Record<Faute, { nom: string; points: number; amende: number }> = {
  feu: { nom: "Feu rouge grillé", points: 4, amende: 135 }, cedez: { nom: "Cédez-le-passage non respecté", points: 4, amende: 135 },
  droite: { nom: "Refus de priorité à droite", points: 4, amende: 135 }, anneau: { nom: "Refus de priorité dans un rond-point", points: 4, amende: 135 },
  ligne: { nom: "Ligne continue franchie", points: 3, amende: 135 }, gauche: { nom: "Circulation sur la voie de gauche", points: 3, amende: 135 },
  contresens: { nom: "Circulation à contresens", points: 4, amende: 135 }, distance: { nom: "Distance de sécurité non respectée", points: 3, amende: 135 },
  pneus: { nom: "Pneus interdits sur route", points: 0, amende: 135 },
};
export interface Autre { x: number; z: number; y?: number; cap: number; vit: number; libre: number; dL: number }
export interface Vue {
  x: number; z: number; y: number; cap: number; /** m/s, négatif en reculant. */ u: number; demiL: number;
  /** Place sur la route : écart à droite du tracé, abscisse, tangente. */
  voie: { r: TronconRoute; d: number; s: number; tx: number; tz: number } | null;
  feu(route: string, noeud: number): EtatFeu | null;
  /** Route d'un autre véhicule. */ routeDe(o: Autre): string | undefined;
  /** Véhicule devant dans la même voie. */ devant: { gap: number; vit: number } | null;
  regule: boolean; autres: readonly Autre[];
}
export interface Releve { faute: Faute; noeud?: number; route: string }
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class CodeRoute {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private noeuds: readonly NoeudMonde[]; private marques: (r: TronconRoute) => readonly MarquageRoute[]; private bras = new Map<number, TronconRoute[]>(); private cedants = new Map<number, Set<string>>();
  private route = ""; private reste = Infinity; private feu: EtatFeu | null = null; private rouge = 0; private cote = 0; private lignes = 0; private agauche = 0; private inverse = 0; private colle = 0; private t = 0;
  private repos = new Map<Faute, number>(); private genes: { o: Autre; vit: number; t: number; r: Releve }[] = [];
  constructor(routes: readonly TronconRoute[], noeuds: readonly NoeudMonde[], marques: (r: TronconRoute) => readonly MarquageRoute[]) {
    this.noeuds = noeuds; this.marques = marques;
    for (const r of routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) { const l = this.bras.get(n); if (l) l.push(r); else this.bras.set(n, [r]); }
  }
  oublier() { this.route = ""; this.reste = Infinity; this.feu = null; this.lignes = this.agauche = this.inverse = this.colle = this.cote = 0; this.genes.length = 0; }
  private cede(n: NoeudMonde) { let s = this.cedants.get(n.id); if (!s) this.cedants.set(n.id, (s = new Set(brasCedants(n, this.bras.get(n.id) ?? []).map((r) => r.id)))); return s; }
  /** Fautes commises à cet instant. Une même faute n'est relevée qu'une fois par période de quinze secondes. */
  pas(dt: number, v: Vue): Releve[] {
    const out: Releve[] = [], dire = (r: Releve) => { if ((this.repos.get(r.faute) ?? -99) < this.t - 15) { this.repos.set(r.faute, this.t); out.push(r); } };
    this.t += dt;
    // Une priorité n'est refusée que si l'autre a dû freiner franchement.
    this.genes = this.genes.filter((g) => { if (g.o.libre > 0) return false; if (g.o.vit < g.vit - 3) { dire(g.r); return false; } return (g.t += dt) < 1.6; });
    const w = v.voie; if (!w) { this.route = ""; this.lignes = this.agauche = this.inverse = 0; return out; }
    const { r } = w, P = r.points, L = P[P.length - 1].s, le = Math.sin(v.cap) * w.tx - Math.cos(v.cap) * w.tz, sens = le >= 0 ? 1 : -1, d = w.d * sens, long = Math.abs(le) > 0.8;
    const id = sens > 0 ? r.noeudArrivee : r.noeudDepart, n = id === undefined ? undefined : this.noeuds[id], bord = n ? (n.giratoire?.rExt ?? n.rayon ?? 0) + 2 : 0, reste = n ? (sens > 0 ? L - w.s : w.s) - bord : Infinity;
    const autre = id !== undefined ? this.noeuds[(sens > 0 ? r.noeudDepart : r.noeudArrivee) ?? -1] : undefined, depuis = (sens > 0 ? w.s : L - w.s) - (autre?.rayon ?? 0);
    if (r.id !== this.route) { this.route = r.id; this.reste = reste; this.feu = null; this.cote = 0; this.lignes = this.agauche = this.inverse = 0; }
    if (n && !n.voie && !r.autoroute && long && v.u > 2) {
      const feu = v.feu(r.id, n.id);
      if (feu !== "rouge") this.rouge = 0; else this.rouge += dt;
      // État du feu quand l'avant passe la ligne ; la faute n'est faite qu'en entrant dans le carrefour.
      const ligne = RECUL_LIGNE - 2.5 + v.demiL; if (this.reste > ligne && reste <= ligne) this.feu = feu === "rouge" && this.rouge > 0.4 ? "rouge" : feu ? "vert" : null;
      if (this.reste > 0 && reste <= 0 && this.reste < 12) {
        if (this.feu === "rouge" && feu === "rouge") dire({ faute: "feu", noeud: n.id, route: r.id }); else if (feu === null) this.priorite(v, n, r.id);
        this.feu = null;
      }
    }
    this.reste = reste;
    if (!long || v.u < 3 || r.surface !== "bitume" || r.piste) { this.lignes = this.agauche = this.inverse = this.colle = 0; return out; }
    // Sens unique, ou mauvaise chaussée d'une route à terre-plein.
    if ((r.sensUnique && sens < 0) || (r.terrePlein && d < -r.terrePlein.demi)) { this.inverse += dt; if (this.inverse > 2.5) dire({ faute: "contresens", route: r.id }); } else this.inverse = 0;
    if (!r.sensUnique && !r.terrePlein && r.voies >= 2 && r.voies < 4 && r.largeur >= 5.5 && reste > 12 && depuis > 15) {
      const continu = this.marques(r).some((m) => Math.abs(m.lat) < 0.3 && m.s1 - m.s0 > 12 && w.s > m.s0 && w.s < m.s1);
      // Contourner un véhicule arrêté ou très lent reste permis.
      const s = Math.sin(v.cap), c = Math.cos(v.cap), libre = !v.autres.some((o) => { const dx = o.x - v.x, dz = o.z - v.z, a = dx * s - dz * c, b = dx * c + dz * s; return a > -12 && a < 30 && b > 0.5 && b < 6 && (o.vit < 5 || o.libre > 0); });
      const double = v.autres.some((o) => { const dx = o.x - v.x, dz = o.z - v.z, a = dx * s - dz * c, b = dx * c + dz * s; return a > -15 && a < 45 && b > 0.5 && b < 6; });
      const g = d < -0.6; if (g && this.cote > 0 && continu && libre) this.lignes = 0.01; this.cote = g ? -1 : d > 0.2 ? 1 : this.cote;
      if (!g) this.lignes = this.agauche = 0;
      else {
        // Vingt-cinq mètres du mauvais côté : couper vers une entrée ou un arrêt n'est pas relevé.
        if (this.lignes > 0 && (this.lignes += v.u * dt) > 25) { this.lignes = 0; dire({ faute: "ligne", route: r.id }); }
        if (double) this.agauche = 0; else if ((this.agauche += dt) > 6) dire({ faute: "gauche", route: r.id });
      }
    } else this.lignes = this.agauche = 0;
    const q = v.devant; if (q && !v.regule && v.u > 15 && q.gap < 0.7 * v.u && q.vit > 10 && q.vit < v.u + 3) { this.colle += dt; if (this.colle > 6) { this.colle = 0; dire({ faute: "distance", route: r.id }); } } else this.colle = Math.max(0, this.colle - 2 * dt);
    return out;
  }
  private priorite(v: Vue, n: NoeudMonde, route: string) {
    const R = n.giratoire?.rExt ?? n.rayon ?? 8, cede = this.cede(n), moi = cede.has(route); if (!n.giratoire && cede.size && !moi) return;
    for (const o of v.autres) {
      if (o.libre > 0 || o.vit < 3 || Math.abs((o.y ?? v.y) - v.y) > 4) continue;
      const dx = o.x - v.x, dz = o.z - v.z, D = Math.hypot(o.x - n.x, o.z - n.z), cote = dx * Math.cos(v.cap) + dz * Math.sin(v.cap), croise = angle(o.cap - v.cap); let faute: Faute | null = null;
      if (n.giratoire) { if (D < R + 1 && cote < 0 && Math.hypot(dx, dz) < 16) faute = "anneau"; }
      else {
        // Il arrive au carrefour, ou s'y trouve, à moins de deux secondes.
        const vers = (n.x - o.x) * Math.sin(o.cap) - (n.z - o.z) * Math.cos(o.cap); if (D > R + 4 + 2 * o.vit || (vers < 0 && D > R)) continue;
        const sa = v.routeDe(o); if (sa === route) continue;
        if (moi) { if (!sa || !cede.has(sa)) faute = "cedez"; } else if (cote > 0 && croise < -0.6 && croise > -2.5) faute = "droite";
      }
      if (faute) this.genes.push({ o, vit: o.vit, t: 0, r: { faute, noeud: n.id, route } });
    }
  }
}
