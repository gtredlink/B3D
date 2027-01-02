// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Chemins des dépanneuses, et réponses du monde aux secours réels : réseau de routes ou circuit fermé. Aucun lieu nommé : tout vient du tracé. */
import type { PointsCircuit } from "./carte/circuit.ts";
import { projeterCircuit } from "./chrono.ts";
import { testerObstacle, type Obstacle } from "./chocs.ts";
import { CAMION, type Chemin, type Lieu, type PointChemin, surChemin } from "./secoursReels.ts";
import { type Passage, TYPES, type TraficReseau, type Usager } from "./trafic.ts";
import type { TraficCircuit } from "./traficCircuit.ts";

type Sens = 1 | -1;
/** Longueur de route préparée avant et après l'accident, m. */
const AMONT = 900, AVAL = 1300, PAS = 3;
/** Allure d'un porteur, m/s. */
const ALLURE = 21, LATERAL = 1.8;
const tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** On freine avant ce qui est lent, sans dépasser 1,5 m/s². */
function lisser(pts: PointChemin[]) { for (let i = pts.length - 2; i >= 0; i--) pts[i].v = Math.min(pts[i].v, Math.sqrt(pts[i + 1].v ** 2 + 3 * (pts[i + 1].s - pts[i].s))); return pts; }

/** Plus longue glissade suivie après un choc, m. */
const GLISSADE = 450;
interface Troncon { route: number; sens: Sens; passage: Passage | null }
/** Chemin de la circulation par l'endroit de l'accident : il remonte vers la base la plus proche, puis continue tout droit. */
export function cheminReseau(t: TraficReseau, o: Usager, bases: readonly { x: number; z: number }[]): Chemin | null {
  const q = t.placeDe(o); if (!q) return null;
  const base = bases.reduce<{ x: number; z: number; d: number } | null>((m, b) => { const d = Math.hypot(b.x - o.x, b.z - o.z); return !m || d < m.d ? { x: b.x, z: b.z, d } : m; }, null);
  const bouts = (i: number, s: Sens) => t.bornesDe(i, s), suite = (i: number, s: Sens, voulue?: { route: number; sens: Sens } | null) => { const l = t.suitesDe(i, s); return (voulue && l.find((x) => x.route === voulue.route && x.sens === voulue.sens)) || l.sort((a, b) => Math.abs(a.angle) - Math.abs(b.angle))[0]; };
  const chaine: Troncon[] = [{ route: q.route, sens: q.sens, passage: null }]; let avant = q.engage ? 0 : q.s, apres = q.engage ? 0 : bouts(q.route, q.sens).ligne - q.s;
  if (q.engage) avant += bouts(q.route, q.sens).ligne;
  // Vers l'amont.
  for (let k = 0; avant < AMONT && k < 12; k++) {
    const { route, sens } = chaine[0], n = t.noeudAuBout(route, -sens as Sens); if (!n) break; let mieux: Troncon | null = null, note = Infinity;
    for (let i = 0; i < t.nbRoutes; i++) for (const s of [1, -1] as const) {
      if (i === route || (s < 0 && t.troncon(i).sensUnique) || t.noeudAuBout(i, s) !== n) continue; const v = t.suitesDe(i, s).find((x) => x.route === route && x.sens === sens); if (!v) continue;
      const P = t.troncon(i).points, d = s > 0 ? P[0] : P[P.length - 1], c = Math.abs(v.angle) * 200 + (base ? Math.hypot(d.x - base.x, d.z - base.z) * 0.5 : 0); if (c < note) { note = c; mieux = { route: i, sens: s, passage: null }; }
    }
    if (!mieux || chaine.some((c) => c.route === mieux!.route && c.sens === mieux!.sens)) break; const b = bouts(mieux.route, mieux.sens); chaine.unshift(mieux); avant += b.ligne - b.debut;
  }
  const rang = chaine.length - 1;
  for (let k = 0; apres < AVAL && k < 12; k++) { const d = chaine.at(-1)!, v = suite(d.route, d.sens, k ? null : q.sortie); if (!v || chaine.some((c) => c.route === v.route && c.sens === v.sens)) break; const b = bouts(v.route, v.sens); chaine.push({ route: v.route, sens: v.sens, passage: null }); apres += b.ligne - b.debut; }
  const pts: PointChemin[] = [], noeuds: Chemin["noeuds"] = []; let ici = 0, sAccident = 0;
  const mettre = (p: { x: number; z: number; cap: number }, y: number, v: number, droite: number, gauche: number, ou?: PointChemin["ou"]) => {
    const d = pts.at(-1); if (d) { const L = Math.hypot(p.x - d.x, p.z - d.z); if (L < 0.3) return; ici += L; const k = Math.abs(tourner(p.cap - d.cap)) / L; v = Math.min(v, Math.sqrt(LATERAL / Math.max(1e-4, k))); } pts.push({ x: p.x, z: p.z, y, cap: p.cap, s: ici, v, droite, gauche, ou });
  };
  chaine.forEach((c, k) => {
    const r = t.troncon(c.route), P = r.points, b = bouts(c.route, c.sens), d = t.voieDroite(c.route), droite = r.largeur / 2 - d, gauche = r.sensUnique ? r.largeur / 2 + d : r.terrePlein ? d - r.terrePlein.demi : r.largeur / 2 + d;
    const debut = k ? b.debut : Math.max(0, b.debut), fin = b.ligne, v = Math.min(ALLURE, (r.vitesseMax / 3.6) * 0.92); let i = c.sens > 0 ? 0 : P.length - 1;
    const yEn = (s: number) => { const a = c.sens > 0 ? s : b.L - s; while (i < P.length - 2 && P[i + 1].s <= a) i++; while (i > 0 && P[i].s > a) i--; const A = P[i], B = P[Math.min(P.length - 1, i + 1)]; return A.y + (B.y - A.y) * Math.min(1, Math.max(0, (a - A.s) / Math.max(0.01, B.s - A.s))); };
    for (let s = debut; s < fin; s += PAS) { if (k === rang && !q.engage && s <= q.s) sAccident = ici + (q.s - s); mettre(t.placeEn(c.route, c.sens, s, d), yEn(s), v, droite, gauche, { route: c.route, sens: c.sens, s, fin: fin - s, a: c.sens > 0 ? s : b.L - s }); }
    mettre(t.placeEn(c.route, c.sens, fin, d), yEn(fin), v, droite, gauche, { route: c.route, sens: c.sens, s: fin, fin: 0, a: c.sens > 0 ? fin : b.L - fin });
    const n = chaine[k + 1]; if (!n) return; const noeud = c.sens > 0 ? r.noeudArrivee! : r.noeudDepart!, p = (c.passage = t.trajet(c.route, c.sens, n)), y0 = pts.at(-1)!.y, N = t.troncon(n.route).points, y1 = (n.sens > 0 ? N[0] : N[N.length - 1]).y;
    noeuds.push({ s: ici, accorde: false, noeud }); if (k === rang && q.engage) sAccident = ici + q.s;
    for (let s = PAS; s < p.longueur; s += PAS) mettre(t.pointPassage(p, s), y0 + ((y1 - y0) * s) / p.longueur, Math.min(v, p.vmax, 8), 2, 3);
  });
  if (pts.length < 20) return null; lisser(pts);
  // Lancé à 130 km/h, il glisse cent mètres et plus : on vient le chercher où il s'est arrêté, pas où il a été heurté.
  const chemin: Chemin = { pts, s: sAccident, noeuds, bord: false, base: base?.d ?? 2000, autoroute: Boolean(t.troncon(q.route).autoroute) }, fin = surChemin(chemin, o.x, o.z, sAccident - 60, sAccident + GLISSADE);
  if (fin) chemin.s = Math.max(0, Math.min(ici, fin.s)); return chemin;
}

const libre = (autour: (x: number, z: number) => Obstacle[]) => (x: number, z: number, cap: number, dl: number, dL: number, y: number) => !autour(x, z).some((b) => testerObstacle({ x, z, cap, dl, dL, vx: 0, vz: 0, w: 0, m: 1, I: 1 }, b, y));
const deuxRoues = (o: Usager) => Boolean(TYPES[o.type].deux), prenable = (o: Usager) => !TYPES[o.type].velo && !o.nom && o.dL < 6.2;

export function lieuReseau(t: TraficReseau, bases: readonly { x: number; z: number }[], autour: (x: number, z: number) => Obstacle[], joueur: () => { x: number; z: number }, nettoyer: Lieu["nettoyer"], plus: Pick<Lieu, "base" | "fuite" | "tenu"> = {}): Lieu {
  return { ...plus,
    circuit: false, usagers: () => t.usagers, chemin: (o) => cheminReseau(t, o, bases), deuxRoues, prenable, solLibre: libre(autour), nettoyer, retirer: (o) => t.retirer(o, joueur()),
    passer(c, n, k, attente, sirene) {
      // Gyrophares orange : aucune priorité. Elle demande le passage comme tout le monde ; bloquée longtemps, elle avance au pas.
      const i = c.pts.findIndex((p) => p.s >= n.s - 0.01), a = c.pts[Math.max(0, i)]?.ou ?? c.pts[Math.max(0, i - 1)]?.ou; let j = i + 1; while (j < c.pts.length && !c.pts[j].ou) j++; const b = c.pts[j]?.ou; if (!a || !b) return true;
      const noeud = n.noeud, feu = t.feuPour(a.route, noeud); if (!sirene && feu && feu !== "vert") return false;
      const suite = { route: b.route, sens: b.sens }, passage = t.trajet(a.route, a.sens, suite);
      // Sirène : les autres s'arrêtent (`TraficReseau.sirenes`), il reste à laisser sortir ceux qui sont déjà engagés.
      const ok = attente > (sirene ? 5 : 25) || t.accorder({ route: a.route, sens: a.sens, attente, suite, passage, x: k.x, z: k.z, y: k.y, cap: k.cap, vit: k.vit, dl: k.dl, dL: k.dL }, noeud, true, true); if (ok) t.passagesSecours.push({ noeud, passage, corps: k, s: n.s }); return ok;
    },
    reprendre(o, c, s, e) { const p = c.pts.reduce((m, q) => (Math.abs(q.s - s) < Math.abs(m.s - s) ? q : m)), ou = p.ou; if (!ou || ou.fin < 22 || ou.s < 8) return false; t.relancer(o, ou.route, ou.sens, ou.s + (s - p.s), t.voieDroite(ou.route) + e); return true; },
  };
}

// --- Circuit

/** Au-delà de cette distance entre deux bases, on ajoute des postes de secours le long de la boucle, m. */
export const ECART_POSTES = 2700;
/** Une dépanneuse entre en piste hors de la vue de tous, au plus à cette distance en amont de l'accident, m. */
export const ENTREE = 1000;
/** Par où les dépanneuses quittent la piste : les stands et toutes les voies d'accès ; sans voie d'accès, une longue boucle a des postes régulièrement espacés. */
export function postes(longueur: number, stands: number, acces: readonly number[] = []): number[] {
  if (acces.length && longueur > ECART_POSTES * 1.3) return [stands, ...acces];
  const n = longueur <= ECART_POSTES * 1.3 ? 1 : Math.ceil(longueur / ECART_POSTES);
  return Array.from({ length: n }, (_, k) => (stands + (k * longueur) / n) % longueur);
}
export function cheminCircuit(c: PointsCircuit, x: number, z: number, stands: number, acces: readonly number[] = []): Chemin {
  const n = c.points.length, L = n * c.pas, s = projeterCircuit(c, x, z).s, l = postes(L, stands, acces), ec = (a: number, b: number) => (((b - a) % L) + L) % L;
  // Départ : un kilomètre en amont, hors de vue ; sortie : la voie d'accès suivante.
  const amont = Math.min(L * 0.6, ENTREE), aval = Math.min(...l.map((p) => { const d = ec(s, p); return d < 90 ? d + L : d; })), total = amont + Math.min(aval, L), s0 = s - amont, pts: PointChemin[] = [];
  const k0 = Math.round(s0 / c.pas), saut = Math.max(1, Math.round(PAS / c.pas)); let ici = 0, sA = 0;
  for (let k = 0; k * c.pas <= total; k += saut) {
    const i = (((k0 + k) % n) + n) % n, p = c.points[i], d = c.demi[i] - CAMION.l / 2 - 0.25, a = { x: p.x - p.tz * d, z: p.z + p.tx * d }, q = pts.at(-1); if (q) ici += Math.hypot(a.x - q.x, a.z - q.z); if (k * c.pas <= s - s0) sA = ici;
    pts.push({ x: a.x, z: a.z, y: p.y, cap: Math.atan2(p.tx, -p.tz), s: ici, v: Math.min(ALLURE + 1, Math.sqrt(2.4 / Math.max(1e-4, Math.abs(p.courbure)))), droite: c.demi[i] - d, gauche: c.demi[i] + d });
  }
  lisser(pts); return { pts, s: sA, noeuds: [], bord: true, base: amont };
}
export function lieuCircuit(t: TraficCircuit, c: PointsCircuit, stands: number, autour: (x: number, z: number) => Obstacle[], nettoyer: Lieu["nettoyer"], acces: readonly number[] = []): Lieu {
  return { circuit: true, usagers: () => t.usagers, chemin: (o) => cheminCircuit(c, o.x, o.z, stands, acces), deuxRoues, prenable, solLibre: libre(autour), nettoyer, passer: () => true, retirer: (o) => t.retirer(o), reprendre: (o) => { t.repartirDe(o); return true; } };
}
