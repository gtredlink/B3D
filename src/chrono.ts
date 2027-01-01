// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Tour chronométré : ligne, secteurs, validité, et meilleur tour de chaque véhicule sur chaque circuit. Sans DOM. */
import type { PointsCircuit } from "./carte/circuit.ts";

/**
 * Un tour rangé. `trace` (fantôme) et `code` (temps à partager) ne sont pas encore produits : leur forme est fixée ici pour que
 * les tours déjà enregistrés restent lisibles le jour où ils arrivent.
 */
export interface TourRange {
  v: 1; circuit: string; vehicule: string;
  /** Millisecondes ; temps de passage cumulés à la fin de chaque secteur, le dernier égal à `temps`. */
  temps: number; secteurs: number[];
  /** Jour du tour, AAAA-MM-JJ. */
  date: string;
  /** Fantôme : `hz` relevés par seconde, à la suite : abscisse (dm), écart à l'axe (cm), vitesse (dm/s), en écarts successifs. */
  trace?: { hz: number; pts: number[] };
  /** Drapeau jaune vu pendant le tour : il compte, mais il est signalé. */
  jaune?: true;
  /** Code de temps à partager. */
  code?: string;
}
/** `arrivee` : fin du chrono quand elle n'est pas sur la ligne de départ (tour touriste, du pont au portique). */
export interface PlanCircuit { id: string; longueur: number; ligne: number; secteurs: readonly number[]; arrivee?: number }
export type EvenementTour =
  | { genre: "depart" }
  | { genre: "secteur"; rang: number; temps: number; ecart: number | null }
  | { genre: "nul"; raison: "hors piste" | "coupe" | "contresens" }
  | { genre: "tour"; tour: TourRange | null; temps: number; record: boolean; ecart: number | null };

/** Écart toléré au bord de la chaussée (m), mesuré au centre du véhicule : le vibreur est permis, la pelouse non. */
export const TOLERANCE_BORD = 1.6;

export class ChronoCircuit {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  enTour = false; temps = 0; valide = true; private jaune = false; meilleur: TourRange | null = null;
  passages: number[] = [];
  /** Temps de passage du tour fini juste avant, valable ou non, et écart (s) avec lui au dernier passage : c'est lui qu'on affiche. */
  precedent: number[] | null = null; ecartPrecedent: number | null = null; private saut = false;
  /** Écart au meilleur tour au dernier passage (s). */
  dernierEcart: number | null = null;
  /** Temps du dernier parcours fini (s), quand l'arrivée n'est pas la ligne de départ. */
  dernier: number | null = null;
  plan: PlanCircuit; private prec: number | null = null; private recul = 0;
  constructor(plan: PlanCircuit) { this.plan = plan; }

  /** Chute, dépannage, téléportation : le tour s'arrête là, il faut repasser la ligne. */
  abandonner() { this.dernier = null; this.enTour = false; this.jaune = false; this.temps = 0; this.valide = true; this.passages = []; this.dernierEcart = this.ecartPrecedent = null; this.prec = null; this.recul = 0; this.saut = false; }

  /** Accident sur la boucle, drapeau jaune agité : le tour reste valable et sera marqué. */
  signalerJaune() { if (this.enTour) this.jaune = true; }
  /** Remis en route sur place : le temps continue et le petit déplacement ne compte pas comme une coupe. */
  replacer() { this.saut = true; }
  /** Véhicule couché ou immobilisé : le temps continue de courir. */
  attendre(dt: number) { if (this.enTour) this.temps += dt; }

  /** `s` : abscisse dans le tour (m) ; `bord` : distance au bord de la chaussée, négative dessus ; `marge` : avance plausible en `dt`. */
  avancer(dt: number, s: number, bord: number, marge: number, vehicule: string, jour: string): EvenementTour[] {
    const { longueur: L, ligne } = this.plan, r = (((s - ligne) % L) + L) % L, out: EvenementTour[] = []; if (this.enTour) this.temps += dt;
    if (this.prec === null) { this.prec = r; return out; }
    let d = r - this.prec; if (d < -L / 2) d += L; else if (d > L / 2) d -= L; const avant = this.prec; this.prec = r;
    const annuler = (raison: "hors piste" | "coupe" | "contresens") => { if (this.enTour && this.valide) { this.valide = false; out.push({ genre: "nul", raison }); } };
    const replace = this.saut && Math.abs(d) < 60; this.saut = false;
    if (Math.abs(d) > marge + 6 && !replace) annuler("coupe"); else if (bord > TOLERANCE_BORD) annuler("hors piste");
    this.recul = replace ? 0 : d < 0 ? this.recul - d : Math.max(0, this.recul - d); if (this.recul > 20) annuler("contresens");
    if (d <= 0) return out;
    // Le passage tombe entre deux images : le temps est ramené à l'instant exact du franchissement.
    const depuis = (x: number) => ((avant + d - x) / d) * dt, bornes = this.plan.secteurs.map((q) => (((q - ligne) % L) + L) % L);
    if (this.enTour) bornes.forEach((b, k) => {
      if (!(avant < b && avant + d >= b) || this.passages.length !== k) return;
      const t = this.temps - depuis(b); this.passages.push(t); this.ecartPrecedent = this.precedent ? t - this.precedent[k] : null; this.dernierEcart = this.meilleur ? t - this.meilleur.secteurs[k] / 1000 : null; out.push({ genre: "secteur", rang: k + 1, temps: t, ecart: this.dernierEcart });
    });
    const boucle = this.plan.arrivee === undefined, fin = boucle ? L : (((this.plan.arrivee! - ligne) % L) + L) % L, ligneVue = avant + d >= L && r < L / 2;
    if (ligneVue || (!boucle && this.enTour && avant < fin && avant + d >= fin)) {
      const reste = depuis(ligneVue ? L : fin);
      if (this.enTour && (boucle || !ligneVue)) {
        const t = this.temps - reste, complet = this.passages.length === bornes.length, ecart = this.meilleur ? t - this.meilleur.temps / 1000 : null, bon = this.valide && complet, record = bon && (ecart === null || ecart < 0);
        this.ecartPrecedent = this.precedent && complet ? t - this.precedent[bornes.length] : null; this.precedent = complet ? [...this.passages, t] : null;
        const tour: TourRange | null = bon ? { v: 1, circuit: this.plan.id, vehicule, temps: Math.round(t * 1000), secteurs: [...this.passages, t].map((q) => Math.round(q * 1000)), date: jour, ...(this.jaune ? { jaune: true as const } : {}) } : null;
        if (record) this.meilleur = tour; out.push({ genre: "tour", tour, temps: t, record, ecart });
      } else out.push({ genre: "depart" });
      if (this.enTour && !ligneVue) this.dernier = this.temps - reste;
      this.enTour = ligneVue; this.jaune = false; this.valide = true; this.temps = ligneVue ? reste : 0; this.passages = []; this.dernierEcart = null; this.recul = 0;
    }
    return out;
  }
}

const pasDe = new WeakMap<PointsCircuit, number>();
/** Plus grand écart entre deux points de suite, mesuré une fois par circuit. */
function plusGrandPas(c: PointsCircuit): number { let m = pasDe.get(c); if (m === undefined) { m = 0.01; for (let i = 1; i < c.points.length; i++) m = Math.max(m, Math.hypot(c.points[i].x - c.points[i - 1].x, c.points[i].z - c.points[i - 1].z)); pasDe.set(c, (m *= 1.001)); } return m; }
/** Position sur la boucle : abscisse et distance au bord. `depuis` : dernier rang connu, cherché d'abord autour de lui. */
export function projeterCircuit(c: PointsCircuit, x: number, z: number, depuis = -1): { i: number; s: number; bord: number } {
  const n = c.points.length, d2 = (i: number) => (c.points[i].x - x) ** 2 + (c.points[i].z - z) ** 2; let i = -1, m = Infinity;
  if (depuis >= 0) for (let k = -30; k <= 30; k++) { const q = (depuis + k + n) % n, d = d2(q); if (d < m) { m = d; i = q; } }
  // Tout le tour : d'un point au suivant la distance ne change pas de plus d'un pas, ceux qui ne peuvent pas être plus proches sont sautés.
  if (m > 900) { let r = Math.sqrt(m); const pas = plusGrandPas(c); for (let q = 0; q < n; ) { const d = d2(q), e = Math.sqrt(d); if (d < m) { m = d; i = q; r = e; } q += Math.max(1, Math.floor((e - r) / pas)); } }
  const p = c.points[i], t = (x - p.x) * p.tx + (z - p.z) * p.tz, d = Math.abs((x - p.x) * -p.tz + (z - p.z) * p.tx); return { i, s: p.s + t, bord: d - c.demi[i] };
}

/** Vrai sur la piste ou son bas-côté immédiat, à la même hauteur qu'elle. */
export function surPiste(c: PointsCircuit, x: number, y: number, z: number, marge = 3): boolean {
  const q = projeterCircuit(c, x, z); return q.bord < marge && Math.abs(c.points[q.i].y - y) < 3;
}

export const tempsTexte = (t: number, dec = 1): string => { const u = 10 ** dec, q = Math.round(t * u) / u, m = Math.floor(q / 60); return `${m}:${(q - m * 60).toFixed(dec).padStart(3 + dec, "0").replace(".", ",")}`; };
export const ecartTexte = (e: number): string => `${e < 0 ? "−" : "+"}${Math.abs(e).toFixed(2).replace(".", ",")}`;

/** Tour touriste : rangé à part du tour complet, sous son propre identifiant de circuit. */
export const planTouriste = (id: string, longueur: number, secteurs: readonly number[], pont: number, portique: number): PlanCircuit => ({ id: `${id}/touriste`, longueur, ligne: pont, arrivee: portique, secteurs });

export const CLE_CHRONOS = "b3d.chronos.v1";
interface Stockage { getItem(k: string): string | null; setItem(k: string, v: string): void }
type Rangement = Record<string, Record<string, TourRange>>;
const lire = (s: Stockage | null, cle: string): Rangement => { try { const r = JSON.parse(s?.getItem(cle) ?? "{}"); return r && typeof r === "object" && !Array.isArray(r) ? r : {}; } catch { return {}; } };
export function meilleurTour(s: Stockage | null, circuit: string, vehicule: string, cle = CLE_CHRONOS): TourRange | null { const t = lire(s, cle)[circuit]?.[vehicule]; return t && t.v === 1 && Number.isFinite(t.temps) && Array.isArray(t.secteurs) ? t : null; }
/** Range un tour s'il bat celui du même véhicule sur le même circuit. */
export function rangerTour(s: Stockage | null, t: TourRange, cle = CLE_CHRONOS): boolean {
  const avant = meilleurTour(s, t.circuit, t.vehicule, cle); if (avant && avant.temps <= t.temps) return false;
  const r = lire(s, cle); r[t.circuit] = { ...r[t.circuit], [t.vehicule]: t }; try { s?.setItem(cle, JSON.stringify(r)); return true; } catch { return false; }
}

export interface FiltreTours { circuit?: string; genre?: string; vehicule?: string; tri?: "temps" | "date" }
/** Les meilleurs tours rangés, un par véhicule et par circuit : filtrés, puis du plus rapide au plus lent dans chaque circuit, ou du plus récent au plus ancien. */
export function listerTours(s: Stockage | null, f: FiltreTours = {}, cle = CLE_CHRONOS): TourRange[] {
  const l: TourRange[] = [], tout = lire(s, cle);
  for (const c of Object.keys(tout)) { if (!tout[c] || typeof tout[c] !== "object") continue; for (const q of Object.keys(tout[c])) { const t = meilleurTour(s, c, q, cle); if (t) l.push({ ...t, circuit: c, vehicule: q, date: typeof t.date === "string" ? t.date : "" }); } }
  return l.filter((t) => (!f.circuit || t.circuit === f.circuit) && (!f.genre || t.vehicule.startsWith(`${f.genre}/`)) && (!f.vehicule || t.vehicule === f.vehicule))
    .sort((a, b) => f.tri === "date" ? b.date.localeCompare(a.date) || a.temps - b.temps : a.circuit.localeCompare(b.circuit) || a.temps - b.temps);
}
