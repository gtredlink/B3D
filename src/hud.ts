// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** HUD : compteur vectoriel, schéma de dégâts, minimap et grande carte. */
import { GRIP_PILOTES } from "./physique/aides.ts";
import type { ZoneDanger } from "./voitureRadar.ts";
import { placer, type Zone } from "./agencement.ts";
import { texteAutonomie } from "./autonomie.ts";
import { t } from "./langues.ts";
import { chargeVisible } from "./panneauEnergie.ts";
import { enseigneDe, estStands, estTuning, garagesPour } from "./enseignes.ts";
import { accrocher, prises, toucher } from "./acces.ts";
import { type Cible, CALQUES, ciblesDe, dessinerReperes, disposer, type RepereCarte, type VueReperes } from "./reperesCarte.ts";
import type { Apercu, Carte } from "./carte/types.ts";
import type { EtatDegats } from "./degats.ts";
import { garageProche } from "./garage.ts";
import { MODES_BOITE } from "./physique/boite.ts";
import type { Decouverte, Itineraire, Repere } from "./itineraire.ts";
import { aBadge, estTaxi, type CapaciteEmport, type MissionLivraison } from "./livraisons.ts";
import { borne, lisse } from "./physique/maths.ts";
import type { Regulateur } from "./physique/regulateur.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { sansLevier } from "./physique/stationnement.ts";
import type { Voiture } from "./physique/voiture.ts";
import { aPrise, dessinerEclair, pointProche, pointsEnergie } from "./recharge.ts";
import type { Usager } from "./trafic.ts";
import { temoinsAides } from "./temoins.ts";

const PAPIER = "#f3f5f8";
const ENCRE = "rgba(18, 22, 32, 0.80)";
const BORD = "rgba(255, 255, 255, 0.14)";
const ROUGE = "#ef4d3d";
const OR = "#f5b83d";
const VERT = "#54c977";
const CYAN = "#3bc6c9";
const GRIS = "#8c96a8";
const POLICE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export interface ContexteHud {
  /** Boîtier d'alerte : zones mobiles à montrer sur la carte. */
  dangers?: readonly ZoneDanger[];
  /** Limitation du tronçon où l'on roule, km/h ; rien sur un circuit ou hors de la route. */
  limite?: number | null;
  regulateur?: Regulateur;
  /** Consommation moyenne depuis la prise en main et kilomètres restants. */
  trajet?: { moyenne: number | null; autonomie: number | null; /** Rechargeable : part de l'autonomie faite sur la batterie, km. */ batterie?: number | null };
  /** Kilométrage total du véhicule. */
  kilometrage?: number | null;
  itineraire?: Itineraire | null;
  /** Repère posé par le joueur sur la grande carte. */
  repere?: Repere | null;
  carte: Carte;
  usagers: readonly Usager[];
  /** Autres joueurs de la partie, en cyan par-dessus la circulation. */ joueurs?: readonly { x: number; z: number }[];
  tactileActif: boolean;
  enRavitaillement: boolean;
  orientationMobile?: "paysage" | "portrait";
  /** En paysage, bande libre en bas de l'écran entre les commandes au doigt (px CSS) : le compteur s'y loge. */
  bande?: { g: number; d: number } | null;
  acceleroActif?: boolean;
  /** Mini-carte orientée dans le sens de la marche ; sinon le nord reste en haut. */
  carteTournante?: boolean;
  inclinaison?: number;
  /** Suite de la pastille d'argent : kilométrage, bonus de vitesse. */
  compteur?: string;
  /** Défi d'éco-conduite en cours : « Éco 5,2 / 5,8 ». */
  eco?: string;
  /** Défi éco en cours : la moyenne est-elle sous la cible ? */
  ecoTenu?: boolean;
  /** Circuit : temps du tour en grand, puis écart et meilleur tour. */
  chrono?: { temps: string; valide: boolean; ecart: string; meilleur: string };
  credits?: number;
  degats?: EtatDegats;
  livraisons?: readonly MissionLivraison[];
  capacite?: CapaciteEmport;
  slotsUtilises?: number;
  poidsActuel?: number;
}

function couleurDegat(val: number): string {
  if (val < 0.08) return VERT;
  if (val < 0.35) return "#c7db45";
  if (val < 0.65) return OR;
  return ROUGE;
}

function rectArrondi(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, rad);
}

interface Boite { x0: number; x1: number; z0: number; z1: number }
const dessins = new WeakMap<object, Boite & { troncons: (Boite & { p: Path2D })[] }>();
/** Tracé d'une route en mètres, par tronçons d'une soixantaine de points : préparé une fois, la mini-carte ne fait plus que le déplacer. */
function dessinDe(rt: { points: { x: number; z: number }[] }, pas: number) {
  let d = dessins.get(rt); if (d) return d; const vide = () => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }), pts = rt.points, fin = pts.length - 1; d = { ...vide(), troncons: [] };
  for (let k = 0; k < fin; k += pas * 20) {
    const t = { ...vide(), p: new Path2D() };
    for (let i = k; ; i = Math.min(i + pas, fin)) {
      const q = pts[i]; if (i === k) t.p.moveTo(q.x, q.z); else t.p.lineTo(q.x, q.z);
      for (const b of [t, d]) { b.x0 = Math.min(b.x0, q.x); b.x1 = Math.max(b.x1, q.x); b.z0 = Math.min(b.z0, q.z); b.z1 = Math.max(b.z1, q.z); }
      if (i === fin || i >= k + pas * 20) break;
    }
    d.troncons.push(t);
  }
  dessins.set(rt, d); return d;
}
/**
 * Réseau autour du joueur. Toutes les bordures d'abord, puis toutes les chaussées : les carrefours restent ouverts.
 * Le dernier point de chaque route est toujours tracé, sinon elle s'arrêterait avant la jonction.
 */
function tracerRoutes(c: CanvasRenderingContext2D, ctx: ContexteHud, m: { x: number; z: number }, cx: number, cy: number, echelle: number, taille: number, dpr: number, tourne = 0) {
  c.save(); c.translate(cx, cy); c.rotate(tourne); c.translate(-cx, -cy);
  const portee = (taille / 2 / echelle) * (tourne ? 1.42 : 1) + 40, pas = ctx.carte.estPiste ? 6 : 3;
  const X = (x: number) => cx + (x - m.x) * echelle, Y = (z: number) => cy + (z - m.z) * echelle;
  const traces: { p: Path2D; l: number; couleur: string; importance: number }[] = [];
  for (const rt of ctx.carte.routes) {
    if (rt.points.length < 2) continue;
    const d = dessinDe(rt, pas), hors = (b: Boite) => m.x < b.x0 - portee || m.x > b.x1 + portee || m.z < b.z0 - portee || m.z > b.z1 + portee;
    if (hors(d)) continue;
    let p: Path2D | null = null, reuni = false;
    for (const t of d.troncons) { if (hors(t)) continue; if (!p) p = t.p; else { if (!reuni) { const q: Path2D = new Path2D(); q.addPath(p); p = q; reuni = true; } p.addPath(t.p); } }
    if (!p) continue;
    traces.push({
      p, l: Math.max(2.2 * dpr, rt.largeur * echelle * 1.25), importance: rt.importance,
      couleur: rt.voies >= 4 ? "#f0c35a" : rt.niveau > 0 ? "#e6d8a2" : rt.surface === "bitume" ? "#cbd3de" : rt.surface === "paves" ? "#b4afa5" : "#c4a77d",
    });
  }
  for (const l of ctx.carte.touriste?.voies ?? []) { if (Math.abs(l[0].x - m.x) > portee + 160 || Math.abs(l[0].z - m.z) > portee + 160) continue; const p = new Path2D(); l.forEach((q, i) => (i ? p.lineTo(q.x, q.z) : p.moveTo(q.x, q.z))); traces.push({ p, l: Math.max(1.8 * dpr, 4 * echelle), couleur: "#aeb8c6", importance: 3 }); }
  const ronds = (ctx.carte.noeuds ?? []).filter((n) => n.giratoire && Math.abs(n.x - m.x) < portee && Math.abs(n.z - m.z) < portee);
  const rond = (n: (typeof ronds)[number], l: number, couleur: string) => {
    const g = n.giratoire!;
    c.strokeStyle = couleur; c.lineWidth = l;
    c.beginPath(); c.arc(X(n.x), Y(n.z), Math.max(2.6 * dpr, ((g.rIlot + g.rExt) / 2) * echelle), 0, Math.PI * 2); c.stroke();
  };
  c.lineCap = "round"; c.lineJoin = "round";
  // La route la plus importante passe au-dessus.
  traces.sort((a, b) => b.importance - a.importance);
  c.strokeStyle = "rgba(14, 22, 34, 0.75)";
  const tracer = (t: (typeof traces)[number], l: number) => { c.lineWidth = l / echelle; c.stroke(t.p); }, metres = (f: () => void) => { c.save(); c.translate(cx, cy); c.scale(echelle, echelle); c.translate(-m.x, -m.z); f(); c.restore(); };
  metres(() => { for (const t of traces) tracer(t, t.l + 1.8 * dpr); });
  for (const n of ronds) rond(n, 3.8 * dpr, "rgba(14, 22, 34, 0.75)");
  metres(() => { for (const t of traces) { c.strokeStyle = t.couleur; tracer(t, t.l); } });
  for (const n of ronds) rond(n, 2 * dpr, "#cbd3de");
  tracerItineraire(c, ctx.itineraire, X, Y, 3.4 * dpr);
  c.restore();
  if (ctx.repere) { const [dx, dy] = tourner2(X(ctx.repere.x) - cx, Y(ctx.repere.z) - cy, tourne); dessinerRepere(c, cx + dx, cy + dy, 0.75 * dpr); }
}
const tourner2 = (x: number, y: number, a: number): [number, number] => (a ? [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] : [x, y]);

/** Épingle du repère, pointe posée sur (x, y). */
function dessinerRepere(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  c.beginPath(); c.moveTo(x, y);
  c.bezierCurveTo(x - 3 * u, y - 9 * u, x - 9 * u, y - 12 * u, x - 9 * u, y - 19 * u);
  c.arc(x, y - 19 * u, 9 * u, Math.PI, 0);
  c.bezierCurveTo(x + 9 * u, y - 12 * u, x + 3 * u, y - 9 * u, x, y); c.closePath();
  c.fillStyle = "#ff3b6b"; c.fill(); c.strokeStyle = "#ffffff"; c.lineWidth = 2 * u; c.stroke();
  c.beginPath(); c.arc(x, y - 19 * u, 3.4 * u, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill();
}

/** Itinéraire conseillé vers la mission en cours. */
function tracerItineraire(c: CanvasRenderingContext2D, it: Itineraire | null | undefined, X: (x: number) => number, Y: (z: number) => number, l: number) {
  if (!it || it.points.length < 2) return;
  c.beginPath();
  for (let i = 0; ; i = Math.min(i + 2, it.points.length - 1)) {
    const p = it.points[i];
    if (i === 0) c.moveTo(X(p.x), Y(p.z)); else c.lineTo(X(p.x), Y(p.z));
    if (i === it.points.length - 1) break;
  }
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = "#0b2230"; c.lineWidth = l * 1.6; c.stroke();
  c.strokeStyle = "#38d6ff"; c.lineWidth = l; c.stroke();
}

/** La voiture hybride, sinon rien. */
const hybride = (m: Vehicule) => (m.fiche as Voiture["fiche"]).hybride ? m as unknown as Voiture : null;
/** « D3 » : mode de boîte puis rapport engagé ; en manuel, le rapport seul. Hybride à variation continue : « D ». */
const texteKilometrage = (ctx: ContexteHud) => ctx.kilometrage == null ? "" : `${t("total")} ${ctx.kilometrage < 100 ? ctx.kilometrage.toFixed(1).replace(".", ",") : Math.floor(ctx.kilometrage).toLocaleString("fr-FR")} km`;
const textesTrajet = (ctx: ContexteHud): [string, string] => [ctx.trajet?.moyenne != null ? `${t("moy.")} ${ctx.trajet.moyenne.toFixed(1).replace(".", ",")}` : "", ctx.trajet?.autonomie != null ? `${(ctx.trajet.batterie ?? 0) >= 0.5 ? "" : `${t("reste")} `}${texteAutonomie(ctx.trajet.autonomie, ctx.trajet.batterie)}` : ""];
const texteRapport = (m: Vehicule) => m.rapport > 0 ? hybride(m) ? (m.energie?.niveau ? "B" : "D") : "variateur" in m.fiche && m.fiche.variateur ? "D" : `${m.aides.boiteAuto ? MODES_BOITE[m.aides.modeBoite].lettre : ""}${m.rapport}` : m.rapport || m.recul ? "R" : m.parking && m.genre === "voiture" && sansLevier(m) ? "P" : "N";
const etapeMission = (m: MissionLivraison) => {
  const prise = m.statut === "a_recuperer";
  return m.etiquettes ? m.etiquettes[prise ? 0 : 1] : estTaxi(m) ? (prise ? "CLIENT" : "DÉPOSER") : `${prise ? "PRISE" : "LIVRER"} [${m.taille}]`;
};
/** Temps restant pour la prime de rapidité, puis état du colis ou confort des passagers. */
const suiviMission = (m: MissionLivraison) => {
  if ((m.statut !== "en_cours" && !m.chrono) || !m.tempsCible) return "";
  // Un défi éco se roule calmement : jamais de compte à rebours.
  const reste = Math.ceil(m.tempsCible - m.tempsEcoule);
  const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const temps = m.eco ? "" : reste > 0 ? ` • ${minutes(reste)}` : m.chrono ? ` • ${t("retard")} ${minutes(1 - reste)} (−${Math.round(m.chrono.malus * 100)} %)` : " • hors délai";
  if (m.statut !== "en_cours") return temps;
  return `${temps}${estTaxi(m) ? ` • confort ${Math.round(m.integrite)}%` : m.fragile ? ` • ${Math.round(m.integrite)}%` : ""}`;
};

export class Hud {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private c: CanvasRenderingContext2D;
  private toile: HTMLCanvasElement;
  zoneMinimap = { x: 0, y: 0, w: 0, h: 0 };
  /** Bas des lignes écrites sous la mini-carte, px : les messages se posent là, hors du champ de vision. */
  basMinimap = 0;
  /** Bas de la pile d'informations en haut à droite, sur téléphone (px CSS). */
  basDroite = 44;
  /** Place de chaque bloc dessiné, px CSS : tout ce qui se pose par-dessus la route s'écarte de ces zones. */
  zones: Record<string, Zone> = {};
  /** Boutons, curseurs et panneaux affichés par-dessus la toile (relevés par `main.ts`). */
  occupes: (Zone & { id: string })[] = [];
  private placeDegats: Zone | null = null;
  private glisse = { x: 0, y: 0, t: 0 };

  constructor(toile: HTMLCanvasElement) {
    this.toile = toile;
    this.c = toile.getContext("2d")!;
  }

  dessiner(m: Vehicule, gaz: number, frein: number, tour: string, interieur: boolean, ctx: ContexteHud) {
    const dpr = devicePixelRatio || 1;
    const W = Math.round(innerWidth * dpr);
    const H = Math.round(innerHeight * dpr);
    if (this.toile.width !== W || this.toile.height !== H) {
      this.toile.width = W;
      this.toile.height = H; this.placeDegats = null; // téléphone tourné, fenêtre agrandie : on repart de la place préférée
    }
    const c = this.c;
    c.clearRect(0, 0, W, H); this.zones = {};

    if (ctx.tactileActif) {
      const orient = ctx.orientationMobile ?? (H > W ? "portrait" : "paysage");
      if (orient === "portrait") this.dessinerHudPortrait(m, ctx, W, H, dpr);
      else this.dessinerHudPaysage(m, ctx, W, H, dpr, interieur);
      return;
    }

    const s = dpr;

    // --- Bloc compteur en bas à droite (bureau)
    const l = 296 * s;
    const h = 148 * s;
    const x = W - l - 16 * dpr;
    const y = H - h - 16 * dpr;
    const yc = hybride(m) ? y - 6 * s : y; // jauge de carburant remontée pour loger la batterie

    c.save();
    rectArrondi(c, x, y, l, h, 14 * s);
    c.fillStyle = ENCRE;
    c.fill();
    c.lineWidth = Math.max(1, dpr);
    c.strokeStyle = BORD;
    c.stroke();

    // Compte-tours en barres arrondies avec zone rouge réelle
    const f = m.fiche;
    const nb = 36;
    const zoneRouge = f.zoneRouge ?? f.rupteur * 0.9;
    const plage = Math.round(f.rupteur * 1.06);
    const plein = Math.round((m.tours / plage) * nb);
    const rouge = Math.max(1, Math.floor((zoneRouge / plage) * nb));
    for (let i = 0; i < nb; i++) {
      const bw = 5.4 * s;
      const bh = (8 + (i / nb) * 14) * s;
      const bx = x + (14 + i * 7.5) * s;
      const by = y + 32 * s - bh;
      c.fillStyle = i < plein ? (i >= rouge ? ROUGE : PAPIER) : i >= rouge ? "rgba(239,77,61,0.25)" : "rgba(255,255,255,0.12)";
      rectArrondi(c, bx, by, bw, bh, 1.8 * s);
      c.fill();
    }

    // Régime numérique discret
    if (!m.electrique) {
      c.fillStyle = m.tours >= zoneRouge ? ROUGE : GRIS;
      c.font = `600 ${9.5 * s}px ${POLICE}`;
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      c.fillText(`${Math.round(m.tours / 100) * 100} tr/min`, x + 14 * s, y + 46 * s);
    }

    // Vitesse & rapport
    c.fillStyle = PAPIER;
    c.font = `700 ${46 * s}px ${POLICE}`;
    c.textAlign = "right";
    c.textBaseline = "alphabetic";
    c.fillText(String(Math.round(m.vitesse * 3.6)), x + 150 * s, y + 84 * s);

    c.fillStyle = GRIS;
    c.font = `600 ${13 * s}px ${POLICE}`;
    c.textAlign = "left";
    c.fillText("km/h", x + 156 * s, y + 84 * s);

    this.dessinerTemoinVe(m, x + 156 * s, y + 52 * s, s);
    this.dessinerLimite(ctx.limite, m, x + 168 * s, y + 42 * s, 9.5 * s);
    this.dessinerRegulateur(ctx.regulateur, x + 56 * s, y + 62 * s, s * 0.9);
    this.dessinerBatterie(m, x + 14 * s, x + 44 * s, y + 134 * s, 108 * s, s);

    const rapTxt = texteRapport(m);
    c.fillStyle = m.tours >= zoneRouge ? ROUGE : OR;
    c.font = `700 ${(rapTxt.length > 2 ? 31 : 42) * s}px ${POLICE}`;
    c.textAlign = "center";
    c.fillText(rapTxt, x + 236 * s, y + 84 * s);

    // Pédales gaz / frein
    const jaugeV = (jx: number, val: number, col: string) => {
      c.fillStyle = "rgba(255,255,255,0.12)";
      rectArrondi(c, jx, y + 42 * s, 6 * s, 44 * s, 3 * s);
      c.fill();
      if (val > 0.01) {
        c.fillStyle = col;
        const jh = 44 * s * borne(val, 0, 1);
        rectArrondi(c, jx, y + 86 * s - jh, 6 * s, jh, 3 * s);
        c.fill();
      }
    };
    jaugeV(x + 269 * s, gaz, VERT);
    jaugeV(x + 279 * s, frein, ROUGE);

    // Turbo boost si présent
    if (m.fiche.turbo && m.pressionTurbo > 0.06) {
      jaugeV(x + 14 * s, m.pressionTurbo, m.pressionTurbo > 0.78 ? OR : "#5bb8f5");
    }

    // Adhérence AV / AR + ABS / TC
    const barreGrip = (bx: number, nom: string, e: { usage: number; part: number }) => {
      c.font = `600 ${11 * s}px ${POLICE}`;
      c.fillStyle = GRIS;
      c.textAlign = "left";
      c.fillText(nom, bx, y + 107 * s);
      c.fillStyle = "rgba(255,255,255,0.12)";
      rectArrondi(c, bx + 22 * s, y + 99 * s, 68 * s, 7 * s, 3.5 * s);
      c.fill();
      const fill = borne(e.usage > 1 ? 1 : e.part, 0, 1);
      c.fillStyle = e.usage > 1 ? ROUGE : e.part > 0.85 ? OR : VERT;
      if (fill > 0.02) {
        rectArrondi(c, bx + 22 * s, y + 99 * s, 68 * s * fill, 7 * s, 3.5 * s);
        c.fill();
      }
    };
    barreGrip(x + 14 * s, "AV", m.effortAv);
    barreGrip(x + 114 * s, "AR", m.effortAr);

    c.font = `700 ${10.5 * s}px ${POLICE}`;
    c.textAlign = "right";
    // Comme au combiné : gris en veille, clignotant quand l'aide travaille, orange fixe si on l'a coupée, barré si le modèle ne l'a pas.
    for (const t of temoinsAides(m, performance.now())) {
      const [droite, large] = t.nom === "ABS" ? [m.genre === "voiture" ? 230 : 252, 23] : t.nom === "ESP" ? [258, 21] : [283, 15];
      c.fillStyle = t.etat === "agit" ? (t.allume ? OR : "rgba(255,255,255,0.12)") : t.etat === "coupe" ? "#c98a1c" : t.etat === "veille" ? GRIS : "rgba(255,255,255,0.2)";
      c.fillText(t.nom, x + droite * s, y + 107 * s);
      if (t.etat === "absent") { c.fillStyle = "rgba(255,255,255,0.55)"; c.fillRect(x + (droite - large - 1) * s, y + 102.6 * s, (large + 2) * s, 1.6 * s); }
    }

    // Carburant / Batterie
    const ratio = m.consoFacteur === 0 ? 1 : borne(m.carburant / Math.max(0.1, m.capaciteReservoir), 0, 1);
    const reserve = m.consoFacteur > 0 && ratio < 0.16;
    const clignote = reserve && Math.floor(performance.now() / 320) % 2 === 0;
    const coulCarb = ctx.enRavitaillement ? VERT : ratio < 0.16 ? ROUGE : ratio < 0.35 ? OR : (m.electrique ? CYAN : VERT);

    c.font = `700 ${11 * s}px ${POLICE}`;
    c.textAlign = "left";
    c.fillStyle = clignote ? ROUGE : GRIS;
    c.fillText(m.electrique ? "BAT" : "ESS", x + 14 * s, yc + 131 * s);
    c.fillStyle = "rgba(255,255,255,0.12)";
    rectArrondi(c, x + 44 * s, yc + 123 * s, 108 * s, 8 * s, 4 * s);
    c.fill();
    if (ratio > 0.01) {
      c.fillStyle = coulCarb;
      rectArrondi(c, x + 44 * s, yc + 123 * s, 108 * s * ratio, 8 * s, 4 * s);
      c.fill();
    }
    const infoCarb = m.consoFacteur === 0
      ? "∞"
      : m.panneSeche
        ? "VIDE"
        : m.electrique
          ? `${Math.round(ratio * 100)} %`
          : `${m.carburant.toFixed(1).replace(".", ",")} L`;
    c.fillStyle = m.panneSeche || clignote ? ROUGE : PAPIER;
    c.fillText(infoCarb, x + 160 * s, yc + 131 * s);
    if (m.consoFacteur > 0 && !m.panneSeche) {
      c.fillStyle = GRIS;
      c.textAlign = "right";
      c.fillText(m.vitesse > 1.5 ? `${m.consoInst.toFixed(1).replace(".", ",")} ${m.electrique ? "kWh" : "L/100"}` : `${m.consoHeure.toFixed(1).replace(".", ",")} ${m.electrique ? "kW" : "L/h"}`, x + 283 * s, yc + 131 * s);
    }
    const [moy, reste] = textesTrajet(ctx);
    c.textAlign = "right"; c.font = `600 ${10 * s}px ${POLICE}`; c.fillStyle = GRIS;
    // La petite batterie d'une hybride occupe la place du kilométrage : il passe à son tour, à droite.
    const km = texteKilometrage(ctx), hyb = !!hybride(m);
    c.fillText(hyb && km && Math.floor(performance.now() / 4000) % 3 === 2 ? km : [moy, reste].filter(Boolean).join(" · "), x + 283 * s, y + 144 * s);
    if (!hyb) { c.textAlign = "left"; c.fillText(km, x + 14 * s, y + 144 * s); }
    c.restore();

    // --- Schéma de dégâts (visible dès qu'il y a un choc > 5 %)
    this.noter("compteur", x, y, l, h);
    this.poserDegats(ctx, m.genre === "voiture", 1, dpr, [[(x - 94 * s) / dpr, (y + h) / dpr - 114], [(x + l) / dpr - 82, y / dpr - 126]]);

    // --- Inclinomètre / g-mètre
    if (!ctx.tactileActif) {
      const cx = interieur ? 92 * dpr : W / 2;
      const cy = H - (interieur ? 42 : 28) * dpr;
      const R = 58 * dpr;
      const auto = m.genre === "voiture";
      const g = m.accelLat / 9.81;
      const ang = auto ? borne((g * 0.9) / GRIP_PILOTES, -1.05, 1.05) : m.roulis; // bout de course vers 1,5 g
      c.save();
      // Rien à lire en ligne droite : la jauge apparaît avec le virage.
      c.globalAlpha = lisse(0.06, 0.16, Math.abs(ang));
      c.lineWidth = 3 * dpr;
      c.lineCap = "round";
      c.strokeStyle = ENCRE;
      c.beginPath();
      c.arc(cx, cy, R, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05);
      c.stroke();
      if (Math.abs(ang) > 0.01) {
        c.strokeStyle = m.frottement > 0 ? ROUGE : PAPIER;
        c.beginPath();
        c.arc(cx, cy, R, -Math.PI / 2 + Math.min(0, ang), -Math.PI / 2 + Math.max(0, ang));
        c.stroke();
      }
      const d = auto ? `${Math.abs(g).toFixed(1).replace(".", ",")} g` : `${Math.round(Math.abs(ang) * 57.3)}°`;
      c.textAlign = "center";
      c.font = `700 ${20 * dpr}px ${POLICE}`;
      c.lineWidth = 4 * dpr;
      c.strokeStyle = "rgba(18,22,32,0.8)";
      c.lineJoin = "round";
      c.strokeText(d, cx, cy - 28 * dpr);
      c.fillStyle = PAPIER;
      c.fillText(d, cx, cy - 28 * dpr);
      if (tour) {
        c.globalAlpha = 1; c.textAlign = "left";
        c.font = `600 ${15 * dpr}px ${POLICE}`;
        c.strokeText(tour, 16 * dpr, H - 18 * dpr);
        c.fillText(tour, 16 * dpr, H - 18 * dpr);
      }
      c.restore();
    }

    // --- Minimap moderne en haut à gauche
    this.dessinerMinimap(m, ctx, dpr);

    // --- Crédits en haut à droite (à gauche du bouton menu)
    if (ctx.credits !== undefined) {
      const txtC = (ctx.credits === Infinity ? "Bac à sable" : `${ctx.credits.toLocaleString("fr-FR")} €`) + (ctx.compteur ?? "");
      c.save();
      c.font = `700 ${14 * dpr}px ${POLICE}`;
      const tw = c.measureText(txtC).width;
      const bw = tw + 24 * dpr, bh = 30 * dpr;
      const bx = W - bw - (ctx.tactileActif ? 14 : 62) * dpr;
      const by = 14 * dpr;
      rectArrondi(c, bx, by, bw, bh, 10 * dpr);
      c.fillStyle = ENCRE;
      c.fill();
      c.strokeStyle = BORD;
      c.lineWidth = Math.max(1, dpr);
      c.stroke();
      c.fillStyle = OR;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(txtC, bx + bw / 2, by + bh / 2 + 0.5 * dpr);
      c.restore();

      if (ctx.chrono) this.dessinerChrono(ctx.chrono, W - 14 * dpr, by + bh + 8 * dpr, dpr);

      // Suivi compact des livraisons actives & emport sous les crédits
      if (ctx.capacite && (ctx.eco || ctx.slotsUtilises || ctx.livraisons?.length)) {
        let ly = by + bh + 8 * dpr;
        const capTxt = `${ctx.eco ? `${ctx.eco} · ` : ""}Colis ${ctx.slotsUtilises ?? 0}/${ctx.capacite.emplacements} · ${Math.round(ctx.poidsActuel ?? 0)}/${ctx.capacite.poidsMaxKg} kg (${ctx.capacite.tailleMax})`;
        c.save();
        c.font = `600 ${11.5 * dpr}px ${POLICE}`;
        const cw = c.measureText(capTxt).width + 20 * dpr;
        const cxBox = W - cw - (ctx.tactileActif ? 14 : 14) * dpr;
        rectArrondi(c, cxBox, ly, cw, 24 * dpr, 8 * dpr);
        c.fillStyle = ENCRE;
        c.fill();
        c.strokeStyle = BORD;
        c.lineWidth = Math.max(1, dpr);
        c.stroke();
        c.fillStyle = "#d5deea";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(capTxt, cxBox + cw / 2, ly + 12 * dpr);
        ly += 30 * dpr;

        if (aBadge(ctx.livraisons).length) {
          for (const liv of aBadge(ctx.livraisons).slice(0, 3)) {
            const estPrise = liv.statut === "a_recuperer";
            const cible = estPrise ? liv.depart : liv.arrivee;
            const dist = Math.hypot(cible.x - m.x, cible.z - m.z);
            const distS = dist >= 1000 ? `${(dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(dist)} m`;
            const line = `${etapeMission(liv)} ${cible.nom} — ${distS}${suiviMission(liv)}`;
            const lw = Math.min(460 * dpr, c.measureText(line).width + 22 * dpr);
            const lx = W - lw - 14 * dpr;
            rectArrondi(c, lx, ly, lw, 24 * dpr, 8 * dpr);
            c.fillStyle = "rgba(18, 22, 32, 0.84)";
            c.fill();
            c.strokeStyle = estPrise ? CYAN : OR;
            c.lineWidth = 1.5 * dpr;
            c.stroke();
            c.fillStyle = estPrise ? CYAN : OR;
            c.textAlign = "right";
            c.textBaseline = "middle";
            c.fillText(line, W - 24 * dpr, ly + 12 * dpr);
            ly += 29 * dpr;
          }
        }
        c.restore();
      }
    }
  }

  /** Fil discret au ras du bord bas de l'écran : un trait part du centre vers le côté où l'on penche. */
  private dessinerJaugeInclinaison(W: number, H: number, tilt: number, dpr: number) {
    const c = this.c, w = Math.min(96 * dpr, W * 0.26), h = 2 * dpr, y = H - 4 * dpr, val = borne(tilt, -1, 1);
    c.save();
    c.fillStyle = "rgba(255,255,255,0.20)";
    c.fillRect(W / 2 - w / 2, y, w, h);
    c.globalAlpha = 0.75;
    c.fillStyle = Math.abs(val) > 0.9 ? OR : CYAN;
    c.fillRect(W / 2 + Math.min(0, val) * w / 2, y, Math.abs(val) * w / 2, h);
    c.fillStyle = PAPIER;
    c.fillRect(W / 2 - 0.75 * dpr, y - 1.5 * dpr, 1.5 * dpr, h + 3 * dpr);
    c.restore();
  }

  /** Consigne du régulateur, coin haut droit en (x, y) : verte s'il tient l'allure, grise en mémoire, avec la distance de l'adaptatif en petits traits. */
  private dessinerRegulateur(r: Regulateur | undefined, x: number, y: number, dpr: number) {
    if (!r?.present || (!r.actif && !r.consigne)) return;
    const c = this.c, coul = r.alerte ? ROUGE : r.actif ? VERT : GRIS;
    c.save(); c.fillStyle = coul; c.strokeStyle = coul; c.lineWidth = 1.5 * dpr; c.lineCap = "round";
    c.font = `700 ${12 * dpr}px ${POLICE}`; c.textAlign = "right"; c.textBaseline = "alphabetic";
    c.fillText(String(r.consigne), x, y + 10 * dpr);
    const g = x - 33 * dpr; c.beginPath(); c.arc(g, y + 8 * dpr, 5 * dpr, Math.PI, 0); c.moveTo(g, y + 8 * dpr); c.lineTo(g + 3 * dpr, y + 5 * dpr); c.stroke();
    if (r.adaptatif && r.actif) for (let i = 0; i <= 2; i++) { c.globalAlpha = i <= r.ecart ? 1 : 0.25; c.fillRect(x - 37 * dpr + i * 6 * dpr, y + 14 * dpr, 4 * dpr, 2.5 * dpr); }
    if (r.devant) { c.globalAlpha = 1; rectArrondi(c, x - 12 * dpr, y + 13 * dpr, 11 * dpr, 5 * dpr, 1.5 * dpr); c.fill(); }
    c.restore();
  }
  /** Petits écrans : seuls les témoins ABS, ESP et TC allumés, empilés à gauche de la vitesse. */
  private dessinerAides(m: Vehicule, x: number, y: number, taille: number, dpr: number) {
    const c = this.c; c.save(); c.font = `800 ${taille * dpr}px ${POLICE}`; c.textAlign = "left"; c.textBaseline = "alphabetic"; let k = 0;
    for (const t of temoinsAides(m, performance.now())) if (t.etat === "agit" || (t.etat === "coupe" && t.nom !== "ABS")) { c.fillStyle = t.etat === "coupe" ? "#c98a1c" : t.allume ? OR : "rgba(255,255,255,0.12)"; c.fillText(t.nom, x, y + k++ * (taille + 1.5) * dpr); }
    c.restore();
  }
  /** Limitation en vigueur : petit disque de panneau, estompé tant qu'on la respecte. */
  private dessinerLimite(limite: number | null | undefined, m: Vehicule, x: number, y: number, r: number) {
    if (!limite) return;
    const c = this.c; c.save();
    c.globalAlpha = m.vitesse * 3.6 > limite * 1.05 + 1 ? 1 : 0.62;
    c.fillStyle = "#c9231e"; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#f6f4ee"; c.beginPath(); c.arc(x, y, r * 0.77, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#15171c"; c.font = `800 ${r * (limite > 99 ? 0.78 : 0.98)}px ${POLICE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(limite), x, y + r * 0.05);
    c.restore();
  }
  /** Témoin vert « EV » : roulage électrique seul d'une hybride. */
  private dessinerTemoinVe(m: Vehicule, x: number, y: number, dpr: number) {
    if (!hybride(m)?.modeVe) return;
    const c = this.c;
    c.save();
    rectArrondi(c, x, y, 22 * dpr, 12 * dpr, 3.5 * dpr);
    c.fillStyle = VERT; c.fill();
    c.fillStyle = "#0d1a12"; c.font = `800 ${9 * dpr}px ${POLICE}`;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("EV", x + 11 * dpr, y + 6.5 * dpr);
    c.restore();
  }

  /** Mobile : consommation instantanée à gauche de la ligne et, pendant un défi éco, moyenne face à la cible à droite. */
  private dessinerConso(m: Vehicule, ctx: ContexteHud, xg: number, xd: number, y: number, dpr: number, detail = false) {
    if (m.consoFacteur === 0 || m.panneSeche) return;
    const c = this.c, v = m.vitesse > 1.5, n = (v ? m.consoInst : m.consoHeure).toFixed(1).replace(".", ","), u = m.electrique ? (v ? "kWh/100" : "kW") : v ? "L/100" : "L/h";
    c.save();
    c.textBaseline = "alphabetic"; c.textAlign = "left";
    c.font = `700 ${11 * dpr}px ${POLICE}`; c.fillStyle = PAPIER; c.fillText(n, xg, y);
    const l = c.measureText(n).width;
    c.font = `600 ${9 * dpr}px ${POLICE}`; c.fillStyle = GRIS; c.fillText(u, xg + l + 3 * dpr, y);
    if (ctx.eco) { c.textAlign = "right"; c.font = `700 ${10 * dpr}px ${POLICE}`; c.fillStyle = ctx.ecoTenu === false ? ROUGE : VERT; c.fillText(ctx.eco, xd, y); }
    else if (!detail) {
      // Moyenne et autonomie côte à côte quand la place le permet, sinon l'une puis l'autre ; le kilométrage passe à son tour.
      const [moy, reste] = textesTrajet(ctx); c.textAlign = "right"; c.font = `600 ${9 * dpr}px ${POLICE}`;
      const libre = xd - xg - l - 46 * dpr, tout = [moy, reste].filter(Boolean).join(" · "), tour = Math.floor(performance.now() / 4000) % 4, km = texteKilometrage(ctx), regul = ctx.regulateur?.present && (ctx.regulateur.actif || ctx.regulateur.consigne);
      c.fillText(km && tour === 3 ? km : !regul && c.measureText(tout).width < libre ? tout : moy && tour === 0 ? moy : reste || moy, xd, y);
    }
    c.restore();
  }

  /** Volet du compteur en paysage quand la largeur le permet : moyenne, autonomie et kilométrage total toujours lisibles, plus la consommation si la ligne du bas est masquée. */
  private dessinerTrajet(m: Vehicule, ctx: ContexteHud, x: number, y: number, l: number, h: number, dpr: number, conso: boolean) {
    const c = this.c, [moy, reste] = textesTrajet(ctx), roule = m.vitesse > 1.5, lignes: string[] = [];
    if (conso && m.consoFacteur !== 0 && !m.panneSeche) lignes.push(`${t("conso")} ${(roule ? m.consoInst : m.consoHeure).toFixed(1).replace(".", ",")}`);
    for (const texte of [conso ? "" : moy, reste, texteKilometrage(ctx)]) if (texte) lignes.push(texte);
    c.save(); c.fillStyle = "rgba(255,255,255,0.14)"; c.fillRect(x, y + 8 * dpr, dpr, h - 16 * dpr); c.textBaseline = "middle";
    const pas = Math.min(18 * dpr, (h - 8 * dpr) / Math.max(1, lignes.length)), y0 = y + h / 2 - (pas * (lignes.length - 1)) / 2;
    lignes.forEach((texte, i) => {
      const k = texte.indexOf(" "), titre = [t("moy."), t("reste"), t("total"), t("conso")].includes(texte.slice(0, k)) ? texte.slice(0, k) : "";
      c.font = `600 ${9.5 * dpr}px ${POLICE}`; c.fillStyle = GRIS; c.textAlign = "left"; c.fillText(titre, x + 9 * dpr, y0 + i * pas);
      c.font = `700 ${11 * dpr}px ${POLICE}`; c.fillStyle = PAPIER; c.textAlign = "right"; c.fillText(titre ? texte.slice(k + 1) : texte, x + l - 10 * dpr, y0 + i * pas, l - (titre ? 46 : 18) * dpr);
    });
    c.restore();
  }

  /** Petite batterie d'une hybride, sous la jauge d'essence : libellé en (x, y), barre à partir de bx. */
  private dessinerBatterie(m: Vehicule, x: number, bx: number, y: number, w: number, dpr: number) {
    const h = hybride(m);
    if (!h) return;
    const c = this.c, charge = chargeVisible(h);
    c.save();
    c.font = `700 ${8 * dpr}px ${POLICE}`;
    c.fillStyle = GRIS; c.textAlign = "left"; c.textBaseline = "middle";
    c.fillText("BAT", x, y);
    c.fillStyle = "rgba(255,255,255,0.14)";
    rectArrondi(c, bx, y - 2 * dpr, w, 4 * dpr, 2 * dpr); c.fill();
    if (charge > 0.01) {
      c.fillStyle = CYAN;
      rectArrondi(c, bx, y - 2 * dpr, w * charge, 4 * dpr, 2 * dpr); c.fill();
    }
    c.restore();
  }

  private dessinerBarreRpm(m: Vehicule, x: number, y: number, w: number, h: number, nb: number, dpr: number) {
    const c = this.c;
    const f = m.fiche;
    const zoneRouge = f.zoneRouge ?? f.rupteur * 0.9;
    const plage = Math.round(f.rupteur * 1.06);
    const plein = Math.round((m.tours / plage) * nb);
    const rouge = Math.max(1, Math.floor((zoneRouge / plage) * nb));
    const pas = w / nb;
    const bw = Math.max(2 * dpr, pas * 0.74);
    for (let i = 0; i < nb; i++) {
      const bx = x + i * pas;
      c.fillStyle = i < plein ? (i >= rouge ? ROUGE : PAPIER) : i >= rouge ? "rgba(239,77,61,0.28)" : "rgba(255,255,255,0.13)";
      rectArrondi(c, bx, y, bw, h, 1.5 * dpr);
      c.fill();
    }
    return zoneRouge;
  }

  /** Temps du tour (rouge s'il n'est plus valable) et écart avec le tour précédent ; place et tour en course de kart ; rend la hauteur occupée. */
  private dessinerChrono(t: NonNullable<ContexteHud["chrono"]>, droite: number, y: number, dpr: number): number {
    const c = this.c;
    const { temps, valide, ecart, meilleur } = t, l = 172 * dpr, h = (meilleur ? 62 : 42) * dpr, x = droite - l;
    this.noter("chrono", x, y, l, h);
    c.save(); rectArrondi(c, x, y, l, h, 10 * dpr); c.fillStyle = ENCRE; c.fill(); c.strokeStyle = BORD; c.lineWidth = Math.max(1, dpr); c.stroke(); c.textBaseline = "middle";
    c.textAlign = "left"; c.font = `700 ${23 * dpr}px ${POLICE}`; c.fillStyle = valide ? PAPIER : ROUGE; c.fillText(temps, x + 12 * dpr, y + 22 * dpr);
    c.textAlign = "right"; c.font = `700 ${15 * dpr}px ${POLICE}`; c.fillStyle = ecart.startsWith("+") ? ROUGE : VERT; c.fillText(ecart, x + l - 12 * dpr, y + 23 * dpr);
    if (meilleur) { c.textAlign = "left"; c.font = `600 ${12 * dpr}px ${POLICE}`; c.fillStyle = "#d5deea"; c.fillText(meilleur, x + 12 * dpr, y + 47 * dpr); }
    c.restore();
    return h;
  }

  private dessinerHudPaysage(m: Vehicule, ctx: ContexteHud, W: number, H: number, dpr: number, embarque = false) {
    const c = this.c;
    // 1. Minimap compacte en haut à gauche + 1 ligne statut
    const taille = Math.round(96 * dpr);
    const mx = Math.round(12 * dpr);
    const my = Math.round(10 * dpr);
    this.dessinerMinimapCompacte(m, ctx, mx, my, taille, dpr);

    // 2. Crédits + emport + livraisons en haut à droite
    const hautInfos = (W < 880 * dpr ? 52 : 10) * dpr; let ry = hautInfos; // sous la rangée de boutons quand l'écran est étroit
    // Un colis en cours prend la place de l'argent : on ne lit pas les deux en roulant, et les boutons restent hors de la route.
    if (ctx.credits !== undefined && !ctx.livraisons?.length) {
      const txtC = (ctx.credits === Infinity ? "Bac à sable" : `${ctx.credits.toLocaleString("fr-FR")} €`) + (ctx.compteur ?? "");
      c.save();
      c.font = `700 ${12 * dpr}px ${POLICE}`;
      const bw = c.measureText(txtC).width + 18 * dpr;
      const bh = 24 * dpr;
      rectArrondi(c, W - bw - 12 * dpr, ry, bw, bh, 8 * dpr);
      c.fillStyle = ENCRE; c.fill(); c.strokeStyle = BORD; c.lineWidth = Math.max(1, dpr); c.stroke();
      c.fillStyle = OR; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(txtC, W - bw / 2 - 12 * dpr, ry + bh / 2 + 0.5 * dpr);
      c.restore();
      ry += bh + 5 * dpr;
    }
    if (ctx.chrono) ry += this.dessinerChrono(ctx.chrono, W - 12 * dpr, ry + 18 * dpr, dpr * 0.9) + 23 * dpr;
    if (aBadge(ctx.livraisons).length) {
      c.save();
      c.font = `600 ${10 * dpr}px ${POLICE}`;
      for (const liv of aBadge(ctx.livraisons).slice(0, 2)) {
        const estPrise = liv.statut === "a_recuperer";
        const cible = estPrise ? liv.depart : liv.arrivee;
        const dist = Math.hypot(cible.x - m.x, cible.z - m.z);
        const dS = dist >= 1000 ? `${(dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(dist)} m`;
        const line = `${etapeMission(liv)} ${dS}${suiviMission(liv)}`;
        const lw = c.measureText(line).width + 16 * dpr;
        rectArrondi(c, W - lw - 12 * dpr, ry, lw, 20 * dpr, 6 * dpr);
        c.fillStyle = "rgba(18, 22, 32, 0.84)"; c.fill();
        c.strokeStyle = estPrise ? CYAN : OR; c.lineWidth = 1.2 * dpr; c.stroke();
        c.fillStyle = estPrise ? CYAN : OR; c.textAlign = "right"; c.textBaseline = "middle";
        c.fillText(line, W - 20 * dpr, ry + 10 * dpr);
        ry += 24 * dpr;
      }
      c.restore();
    }
    this.basDroite = ry / dpr + 3; if (ry > hautInfos) this.noter("infos", W - 200 * dpr, hautInfos, 188 * dpr, ry - hautInfos);

    // 3. Bloc compteur plat en bas au centre (route 100 % dégagée)
    const cw = Math.min(290 * dpr, Math.max(190 * dpr, W - 270 * dpr));
    // Vue embarquée : le tableau de bord du véhicule donne déjà le régime. Cartouche bas et plus clair pour le laisser voir ;
    // la ligne du bas ne revient que pour un défi éco ou une vitesse de consigne.
    const ligne = !embarque || Boolean(ctx.eco) || Boolean(ctx.regulateur?.present && (ctx.regulateur.actif || ctx.regulateur.consigne));
    const ote = embarque ? 12 * dpr : 0, ch = 72 * dpr - ote - (ligne ? 0 : 14 * dpr);
    const bg = ctx.bande ? ctx.bande.g * dpr + 8 * dpr : 0, bd = ctx.bande ? ctx.bande.d * dpr - 8 * dpr : W;
    const volet = bd - bg >= cw + 112 * dpr && ctx.trajet ? 112 * dpr : 0, lt = cw + volet, k = borne((bd - bg) / lt, 0.55, 1);
    const cx = 0, X0 = Math.round(Math.max(bg, Math.min(bd - lt * k, (W - lt * k) / 2))), Y0 = H - ch * k - 10 * dpr;
    c.save(); c.translate(X0, Y0); c.scale(k, k);
    rectArrondi(c, cx, 0, lt, ch, 12 * dpr);
    c.fillStyle = embarque ? "rgba(18, 22, 32, 0.55)" : ENCRE; c.fill();
    c.strokeStyle = BORD; c.lineWidth = Math.max(1, dpr); c.stroke();

    const cy = -ote, zoneRouge = embarque ? m.fiche.zoneRouge ?? m.fiche.rupteur * 0.9 : this.dessinerBarreRpm(m, cx + 10 * dpr, cy + 7 * dpr, cw - 20 * dpr, 7 * dpr, 28, dpr);

    // Vitesse
    c.fillStyle = PAPIER;
    c.font = `700 ${28 * dpr}px ${POLICE}`;
    c.textAlign = "right";
    c.textBaseline = "alphabetic";
    c.fillText(String(Math.round(m.vitesse * 3.6)), cx + 82 * dpr, cy + 44 * dpr);
    c.fillStyle = GRIS;
    c.font = `600 ${10 * dpr}px ${POLICE}`;
    c.textAlign = "left";
    c.fillText("km/h", cx + 86 * dpr, cy + 44 * dpr);
    this.dessinerLimite(ctx.limite, m, cx + 97 * dpr, cy + 25.5 * dpr, 9 * dpr);

    // Rapport
    const rapTxt = texteRapport(m);
    c.fillStyle = m.tours >= zoneRouge ? ROUGE : OR;
    c.font = `800 ${24 * dpr}px ${POLICE}`;
    c.textAlign = "center";
    c.fillText(rapTxt, cx + cw * 0.56, cy + 44 * dpr);

    // Carburant / batterie à droite
    const ratio = m.consoFacteur === 0 ? 1 : borne(m.carburant / Math.max(0.1, m.capaciteReservoir), 0, 1);
    const coulCarb = ctx.enRavitaillement ? VERT : ratio < 0.16 ? ROUGE : ratio < 0.35 ? OR : (m.electrique ? CYAN : VERT);
    const fx = cx + cw - 76 * dpr;
    c.fillStyle = GRIS;
    c.font = `700 ${9 * dpr}px ${POLICE}`;
    c.textAlign = "left";
    c.fillText(m.electrique ? "BAT" : "ESS", fx, cy + 29 * dpr);
    c.fillStyle = m.panneSeche ? ROUGE : PAPIER;
    c.textAlign = "right";
    c.fillText(m.consoFacteur === 0 ? "∞" : m.panneSeche ? "VIDE" : `${Math.round(ratio * 100)}%`, cx + cw - 10 * dpr, cy + 29 * dpr);
    c.fillStyle = "rgba(255,255,255,0.14)";
    rectArrondi(c, fx, cy + 34 * dpr, 66 * dpr, 6 * dpr, 3 * dpr); c.fill();
    if (ratio > 0.01) {
      c.fillStyle = coulCarb;
      rectArrondi(c, fx, cy + 34 * dpr, 66 * dpr * ratio, 6 * dpr, 3 * dpr); c.fill();
    }

    this.dessinerTemoinVe(m, cx + 7 * dpr, cy + 28 * dpr, dpr);
    this.dessinerAides(m, cx + 11 * dpr, cy + 26 * dpr, 8.5, dpr);
    this.dessinerRegulateur(ctx.regulateur, cx + 128 * dpr, cy + 54 * dpr, dpr * 0.8);
    this.dessinerBatterie(m, fx, fx + 19 * dpr, cy + 46 * dpr, 47 * dpr, dpr);

    if (ligne) this.dessinerConso(m, ctx, cx + 12 * dpr, cx + cw - 10 * dpr, cy + 62 * dpr, dpr, volet > 0);
    if (volet) this.dessinerTrajet(m, ctx, cx + cw, 0, volet, ch, dpr, !ligne);

    // Mini barre de grip AV / AR en bas du bloc
    const gAv = borne(m.effortAv.usage, 0, 1), gAr = borne(m.effortAr.usage, 0, 1);
    c.fillStyle = gAv > 0.92 ? ROUGE : gAv > 0.78 ? OR : VERT;
    c.fillRect(cx + 12 * dpr, ch - 5 * dpr, (cw * 0.42) * gAv, 2.5 * dpr);
    c.fillStyle = gAr > 0.92 ? ROUGE : gAr > 0.78 ? OR : VERT;
    c.fillRect(cx + cw * 0.52, ch - 5 * dpr, (cw * 0.42) * gAr, 2.5 * dpr);
    c.restore();

    if (ctx.acceleroActif) {
      this.dessinerJaugeInclinaison(W, H, ctx.inclinaison ?? 0, dpr);
    }

    this.noter("compteur", X0, Y0, lt * k, ch * k);
    // À côté du compteur, puis au-dessus, puis au-dessus du curseur de direction, puis sous la mini-carte.
    const x0 = X0 / dpr, y0 = Y0 / dpr, x1 = (X0 + lt * k) / dpr, hd = 114 * 0.54;
    this.poserDegats(ctx, m.genre === "voiture", 0.54, dpr, [[x0 - 50, innerHeight - hd - 10], [x1 + 6, innerHeight - hd - 10], [16, innerHeight - 146], [x0, y0 - hd - 6], [x1 - 44, y0 - hd - 6], [12, this.basMinimap]]);

  }

  private dessinerHudPortrait(m: Vehicule, ctx: ContexteHud, W: number, H: number, dpr: number) {
    const c = this.c;
    // Bande supérieure (0..50 px) réservée aux boutons tactiles
    const topY = Math.round(56 * dpr);

    // Minimap compacte en haut à gauche sous la barre
    const taille = Math.round(88 * dpr);
    this.dessinerMinimapCompacte(m, ctx, Math.round(10 * dpr), topY, taille, dpr);

    // Compteur compact en haut à droite sous la barre
    const cw = Math.min(186 * dpr, Math.max(150 * dpr, W - taille - 30 * dpr));
    const ch = Math.round(106 * dpr);
    const cx = W - cw - 10 * dpr;
    const cy = topY;
    c.save();
    rectArrondi(c, cx, cy, cw, ch, 12 * dpr);
    c.fillStyle = ENCRE; c.fill();
    c.strokeStyle = BORD; c.lineWidth = Math.max(1, dpr); c.stroke();

    const zoneRouge = this.dessinerBarreRpm(m, cx + 10 * dpr, cy + 8 * dpr, cw - 20 * dpr, 7 * dpr, 22, dpr);

    c.fillStyle = PAPIER;
    c.font = `700 ${32 * dpr}px ${POLICE}`;
    c.textAlign = "right";
    c.textBaseline = "alphabetic";
    c.fillText(String(Math.round(m.vitesse * 3.6)), cx + 82 * dpr, cy + 50 * dpr);
    c.fillStyle = GRIS;
    c.font = `600 ${10 * dpr}px ${POLICE}`;
    c.textAlign = "left";
    c.fillText("km/h", cx + 86 * dpr, cy + 50 * dpr);
    this.dessinerLimite(ctx.limite, m, cx + 97 * dpr, cy + 30 * dpr, 9.5 * dpr);

    const rapTxt = texteRapport(m);
    c.fillStyle = m.tours >= zoneRouge ? ROUGE : OR;
    c.font = `800 ${28 * dpr}px ${POLICE}`;
    c.textAlign = "center";
    c.fillText(rapTxt, cx + cw - 28 * dpr, cy + 50 * dpr);

    // Carburant / batterie
    const ratio = m.consoFacteur === 0 ? 1 : borne(m.carburant / Math.max(0.1, m.capaciteReservoir), 0, 1);
    const coulCarb = ctx.enRavitaillement ? VERT : ratio < 0.16 ? ROUGE : ratio < 0.35 ? OR : (m.electrique ? CYAN : VERT);
    c.fillStyle = GRIS;
    c.font = `700 ${9.5 * dpr}px ${POLICE}`;
    c.textAlign = "left";
    c.fillText(m.electrique ? "BAT" : "ESS", cx + 10 * dpr, cy + 72 * dpr);
    c.fillStyle = "rgba(255,255,255,0.14)";
    rectArrondi(c, cx + 34 * dpr, cy + 65 * dpr, cw - 82 * dpr, 7 * dpr, 3.5 * dpr); c.fill();
    if (ratio > 0.01) {
      c.fillStyle = coulCarb;
      rectArrondi(c, cx + 34 * dpr, cy + 65 * dpr, (cw - 82 * dpr) * ratio, 7 * dpr, 3.5 * dpr); c.fill();
    }
    c.fillStyle = m.panneSeche ? ROUGE : PAPIER;
    c.textAlign = "right";
    c.fillText(m.consoFacteur === 0 ? "∞" : m.panneSeche ? "VIDE" : `${Math.round(ratio * 100)}%`, cx + cw - 10 * dpr, cy + 72 * dpr);
    this.dessinerTemoinVe(m, cx + 7 * dpr, cy + 33 * dpr, dpr);
    this.dessinerAides(m, cx + 7 * dpr, cy + 29 * dpr, 7.5, dpr);
    this.dessinerRegulateur(ctx.regulateur, cx + 107 * dpr, cy + 90 * dpr, dpr * 0.8);
    this.dessinerBatterie(m, cx + 10 * dpr, cx + 34 * dpr, cy + 81 * dpr, cw - 82 * dpr, dpr);
    this.dessinerConso(m, ctx, cx + 10 * dpr, cx + cw - 10 * dpr, cy + 98 * dpr, dpr);
    c.restore();

    // Crédits sous le compteur
    let ry = cy + ch + 6 * dpr;
    if (ctx.credits !== undefined) {
      const txtC = (ctx.credits === Infinity ? "Bac à sable" : `${ctx.credits.toLocaleString("fr-FR")} €`) + (ctx.compteur ?? "");
      c.save();
      c.font = `700 ${11 * dpr}px ${POLICE}`;
      const bw = c.measureText(txtC).width + 16 * dpr;
      rectArrondi(c, W - bw - 10 * dpr, ry, bw, 20 * dpr, 7 * dpr);
      c.fillStyle = ENCRE; c.fill(); c.strokeStyle = BORD; c.lineWidth = Math.max(1, dpr); c.stroke();
      c.fillStyle = OR; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(txtC, W - bw / 2 - 10 * dpr, ry + 10 * dpr);
      c.restore();
      ry += 25 * dpr;
    }
    if (ctx.chrono) ry += this.dessinerChrono(ctx.chrono, W - 10 * dpr, ry, dpr * 0.85) + 5 * dpr;

    if (aBadge(ctx.livraisons).length) {
      const liv = aBadge(ctx.livraisons)[0];
      const estPrise = liv.statut === "a_recuperer";
      const cible = estPrise ? liv.depart : liv.arrivee;
      const dist = Math.hypot(cible.x - m.x, cible.z - m.z);
      const dS = dist >= 1000 ? `${(dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(dist)} m`;
      const line = `${etapeMission(liv)} ${dS}${suiviMission(liv)}`;
      c.save();
      c.font = `600 ${10 * dpr}px ${POLICE}`;
      const lw = c.measureText(line).width + 14 * dpr;
      rectArrondi(c, W - lw - 10 * dpr, ry, lw, 19 * dpr, 6 * dpr);
      c.fillStyle = "rgba(18, 22, 32, 0.84)"; c.fill();
      c.strokeStyle = estPrise ? CYAN : OR; c.lineWidth = 1.2 * dpr; c.stroke();
      c.fillStyle = estPrise ? CYAN : OR; c.textAlign = "right"; c.textBaseline = "middle";
      c.fillText(line, W - 17 * dpr, ry + 9.5 * dpr);
      c.restore();
      ry += 22 * dpr;
    }
    this.basDroite = ry / dpr + 3;

    if (ctx.acceleroActif) {
      this.dessinerJaugeInclinaison(W, H, ctx.inclinaison ?? 0, dpr);
    }

    this.noter("compteur", cx, cy, cw, ch); if (ry > cy + ch + 6 * dpr) this.noter("infos", W - 190 * dpr, cy + ch, 190 * dpr, ry - cy - ch);
    // Sous les boutons rangés le long de la mini-carte, sinon au-dessus du curseur de direction, sinon à droite.
    const hd = 114 * 0.56; this.poserDegats(ctx, m.genre === "voiture", 0.56, dpr, [[10, this.basMinimap], [62, this.basMinimap], [10, innerHeight - hd - 90], [innerWidth - 56, this.basDroite]]);

  }

  /** Carte tournante : un N au bord du cadre garde le repère du nord. */
  private dessinerNord(cx: number, cy: number, bord: number, tourne: number, dpr: number) {
    const c = this.c, [x, y] = tourner2(0, -1, tourne), k = bord / Math.max(Math.abs(x), Math.abs(y));
    c.fillStyle = "rgba(14, 22, 34, 0.8)"; c.beginPath(); c.arc(cx + x * k, cy + y * k, 7 * dpr, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#ff8a7a"; c.font = `800 ${9 * dpr}px ${POLICE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("N", cx + x * k, cy + y * k + 0.5 * dpr);
  }

  /** Où faire le plein de ce véhicule : pompes, bornes, ou les deux. Une borne lointaine n'encombre pas le bord, sauf la plus proche. */
  private dessinerPleins(m: Vehicule, ctx: ContexteHud, vers: (o: { x: number; z: number }) => readonly number[], cx: number, cy: number, bord: number, r: number, dpr: number) {
    const c = this.c, pres = aPrise(m) ? pointProche(ctx.carte, m, true)?.id : undefined;
    const pose = (o: { x: number; z: number }, teinte: string, eclair: boolean, libre: boolean) => {
      const [dx, dy] = vers(o); if (!libre && (Math.abs(dx) > bord || Math.abs(dy) > bord)) return; const px = cx + borne(dx, -bord, bord), py = cy + borne(dy, -bord, bord), R = (eclair ? r + 1.4 : r) * dpr;
      c.fillStyle = teinte; c.beginPath(); c.arc(px, py, R, 0, Math.PI * 2); c.fill(); if (r > 4 || eclair) { c.strokeStyle = eclair ? "#d6fff6" : "#102016"; c.lineWidth = (r > 4 ? 1.5 : 1) * dpr; c.stroke(); }
      if (eclair) { c.fillStyle = "#fff"; dessinerEclair(c, px, py, R / 9.5); }
    };
    if (!m.electrique) for (const s of ctx.carte.stations) pose(s, VERT, false, true);
    if (aPrise(m)) for (const b of pointsEnergie(ctx.carte, m, true)) pose(b, CALQUES.bornes.teinte, true, b.id === pres);
  }

  private dessinerServices(m: Vehicule, ctx: ContexteHud, cx: number, cy: number, echelle: number, taille: number, dpr: number, tourne: number) {
    const c = this.c;
    // Garages et concessions en vue ; hors du cadre, seul le garage BD le plus proche reste au bord.
    const adProche = garageProche(m.x, m.z, ctx.carte.garages.filter((g) => enseigneDe(g) === "ad"))?.garage, bord = taille / 2 - 10 * dpr;
    for (const k of ctx.carte.concessions ?? []) {
      const [dx, dy] = tourner2((k.x - m.x) * echelle, (k.z - m.z) * echelle, tourne); if (Math.abs(dx) > bord || Math.abs(dy) > bord) continue;
      c.fillStyle = CALQUES.concessions.teinte; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(cx + dx + Math.cos((i * Math.PI) / 3) * 5.5 * dpr, cy + dy + Math.sin((i * Math.PI) / 3) * 5.5 * dpr); c.closePath(); c.fill();
      c.strokeStyle = "#fff"; c.lineWidth = 1.2 * dpr; c.stroke();
    }
    for (const k of ctx.carte.parcs ?? []) {
      const [dx, dy] = tourner2((k.x - m.x) * echelle, (k.z - m.z) * echelle, tourne); if (Math.abs(dx) > bord || Math.abs(dy) > bord) continue;
      c.fillStyle = CALQUES.occasions.teinte; c.strokeStyle = "#fff"; c.lineWidth = 1.2 * dpr; c.beginPath(); c.arc(cx + dx, cy + dy, 6 * dpr, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#fff"; c.font = `800 ${8.5 * dpr}px ${POLICE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("€", cx + dx, cy + dy + 0.5 * dpr);
    }
    for (const g of ctx.carte.garages) {
      const [dx, dy] = tourner2((g.x - m.x) * echelle, (g.z - m.z) * echelle, tourne), ad = enseigneDe(g) === "ad";
      if ((Math.abs(dx) > bord || Math.abs(dy) > bord) && g !== adProche) continue;
      const px = cx + borne(dx, -bord, bord), py = cy + borne(dy, -bord, bord), t = ad ? 7 : 5.5;
      c.fillStyle = ad ? CALQUES.ad.teinte : estTuning(g) ? CALQUES.tuning.teinte : CALQUES.garages.teinte;
      rectArrondi(c, px - t * dpr, py - t * dpr, 2 * t * dpr, 2 * t * dpr, 3 * dpr); c.fill();
      c.strokeStyle = ad ? "#fff" : enseigneDe(g) === "moto" ? "#ff9a3c" : estTuning(g) ? "#b6ff3a" : "#cfe0f2"; c.lineWidth = 1.3 * dpr; c.stroke();
      if (ad) { c.fillStyle = "#fff"; c.font = `italic 900 ${8.5 * dpr}px ${POLICE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("BD", px, py + 0.5 * dpr); }
    }
  }

  private dessinerMinimapCompacte(m: Vehicule, ctx: ContexteHud, mx: number, my: number, taille: number, dpr: number) {
    const c = this.c;
    this.zoneMinimap = { x: mx / dpr, y: my / dpr, w: taille / dpr, h: taille / dpr };
    const rayon = ctx.carte.circuit?.karting ? 110 : ctx.carte.circuit && ctx.carte.rayon < 4000 ? 240 : ctx.carte.estPiste ? 280 : 540;
    const echelle = taille / (2 * rayon);
    const cx = mx + taille / 2;
    const cy = my + taille / 2;

    c.save();
    rectArrondi(c, mx, my, taille, taille, 12 * dpr);
    c.fillStyle = ctx.carte.estPiste ? ENCRE : "rgba(22, 48, 72, 0.84)";
    c.fill();
    c.save();
    rectArrondi(c, mx + 2 * dpr, my + 2 * dpr, taille - 4 * dpr, taille - 4 * dpr, 10 * dpr);
    c.clip();

    const tourne = ctx.carteTournante ? -m.cap : 0, vers = (o: { x: number; z: number }) => tourner2((o.x - m.x) * echelle, (o.z - m.z) * echelle, tourne);
    tracerRoutes(c, ctx, m, cx, cy, echelle, taille, dpr, tourne);
    for (const q of ctx.dangers ?? []) if (!q.accident) { const [dx, dy] = vers(q); voilerZone(c, cx + dx, cy + dy, q.r * echelle, dpr); }

    this.dessinerPleins(m, ctx, vers, cx, cy, taille / 2 - 8 * dpr, 3.8, dpr);
    this.dessinerServices(m, ctx, cx, cy, echelle, taille, dpr, tourne);
    if (ctx.livraisons) {
      for (const liv of ctx.livraisons) {
        const estPrise = liv.statut === "a_recuperer";
        const cible = estPrise ? liv.depart : liv.arrivee;
        const [dx, dy] = vers(cible), bord = taille / 2 - 8 * dpr, px = cx + borne(dx, -bord, bord), py = cy + borne(dy, -bord, bord);
        c.fillStyle = estPrise ? CYAN : OR; c.beginPath(); c.arc(px, py, 4.5 * dpr, 0, Math.PI * 2); c.fill();
      }
    }

    for (const q of ctx.dangers ?? []) if (q.accident) { const [dx, dy] = vers(q); voilerZone(c, cx + dx, cy + dy, q.r * echelle, dpr, true); } // par-dessus les lieux : jamais caché
    if (tourne) this.dessinerNord(cx, cy, taille / 2 - 9 * dpr, tourne, dpr);
    c.save();
    c.translate(cx, cy);
    c.rotate(m.cap + tourne);
    c.fillStyle = OR;
    c.beginPath();
    c.moveTo(0, -6.5 * dpr); c.lineTo(4.5 * dpr, 5 * dpr); c.lineTo(0, 2.8 * dpr); c.lineTo(-4.5 * dpr, 5 * dpr);
    c.closePath(); c.fill();
    c.restore();

    c.restore();
    rectArrondi(c, mx, my, taille, taille, 12 * dpr);
    c.strokeStyle = BORD; c.lineWidth = Math.max(1, dpr); c.stroke();

    // 1 ligne compacte sous la minimap (bornée à une largeur sûre)
    const zone = ctx.carte.zoneEn(m.x, m.z);
    const st = pointProche(ctx.carte, m);
    const stTxt = st && m.consoFacteur > 0 ? ` · ${st.dist >= 1000 ? `${(st.dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(st.dist)} m`}` : "";
    const maxW = Math.round(taille + 42 * dpr);
    let txt = `${zone}${stTxt}`;
    c.font = `600 ${10 * dpr}px ${POLICE}`;
    if (c.measureText(txt).width > maxW) {
      const court = zone.split(" (")[0];
      txt = `${court}${stTxt}`;
      while (txt.length > 4 && c.measureText(txt + "…").width > maxW) txt = txt.slice(0, -1);
      if (txt !== `${court}${stTxt}`) txt += "…";
    }
    c.textAlign = "left";
    c.lineWidth = 3 * dpr;
    c.strokeStyle = "rgba(18,22,32,0.82)";
    c.lineJoin = "round";
    c.strokeText(txt, mx + 2 * dpr, my + taille + 13 * dpr);
    c.fillStyle = PAPIER;
    c.fillText(txt, mx + 2 * dpr, my + taille + 13 * dpr);
    this.basMinimap = (my + taille) / dpr + 20; this.noter("carte", mx, my, taille, taille + 18 * dpr);
    c.restore();
  }

  private noter(nom: string, x: number, y: number, w: number, h: number) { const k = devicePixelRatio || 1; this.zones[nom] = { x: x / k, y: y / k, w: w / k, h: h / k }; }

  /** Schéma des dégâts à la première place libre ; s'il doit céder la sienne, il glisse au lieu de sauter. */
  private poserDegats(ctx: ContexteHud, estVoiture: boolean, echelle: number, dpr: number, departs: [number, number][]) {
    if (!ctx.degats || ctx.degats.total <= 0.05) { this.placeDegats = null; return; }
    const w = 82 * echelle, h = 114 * echelle, neuf = !this.placeDegats, t = performance.now(), g = this.glisse;
    const z = this.placeDegats = placer(departs.map(([x, y]) => ({ x, y, w, h })), [...Object.values(this.zones), ...this.occupes], { w: innerWidth, h: innerHeight }, this.placeDegats);
    const k = neuf ? 1 : 1 - Math.exp(-Math.min(0.1, (t - g.t) / 1000) * 14); g.t = t; g.x += (z.x - g.x) * k; g.y += (z.y - g.y) * k;
    this.zones.degats = z; this.dessinerDegats(ctx.degats, estVoiture, g.x * dpr, g.y * dpr, echelle * dpr);
  }

  private dessinerDegats(d: EtatDegats, estVoiture: boolean, x: number, y: number, s: number) {
    const c = this.c;
    const w = 82 * s;
    const h = 114 * s;
    c.save();
    rectArrondi(c, x, y, w, h, 12 * s);
    c.fillStyle = ENCRE;
    c.fill();
    c.strokeStyle = d.moteurCasse ? ROUGE : BORD;
    c.lineWidth = (d.moteurCasse ? 2 : 1) * s;
    c.stroke();

    const cx = x + w / 2;
    const cy = y + 49 * s;
    // Zones carrosserie
    const z = (zx: number, zy: number, zw: number, zh: number, val: number) => {
      c.fillStyle = couleurDegat(val);
      rectArrondi(c, cx + zx * s, cy + zy * s, zw * s, zh * s, 3 * s);
      c.fill();
    };
    if (estVoiture) {
      z(-14, -30, 28, 16, d.avant);
      z(-14, 14, 28, 16, d.arriere);
      z(-17, -12, 9, 24, d.gauche);
      z(8, -12, 9, 24, d.droite);
      // 4 roues
      z(-25, -24, 6, 13, d.roues[0]);
      z(19, -24, 6, 13, d.roues[1]);
      z(-25, 11, 6, 13, d.roues[2]);
      z(19, 11, 6, 13, d.roues[3]);
    } else {
      z(-8, -28, 16, 20, d.avant);
      z(-7, -6, 14, 16, Math.max(d.gauche, d.droite));
      z(-8, 12, 16, 18, d.arriere);
    }

    c.textAlign = "center";
    c.font = `700 ${11 * s}px ${POLICE}`;
    c.fillStyle = d.moteurCasse ? ROUGE : PAPIER;
    c.fillText(d.moteurCasse ? "CALÉ" : `${Math.round(d.total * 100)} %`, cx, y + 100 * s);
    c.restore();
  }

  /** Localités dans le cadre de la mini-carte, trois au plus. */
  private nommerAutour(ctx: ContexteHud, vers: (o: { x: number; z: number }) => number[], cx: number, cy: number, taille: number, dpr: number) {
    const c = this.c, poses: { x: number; y: number; l: number }[] = []; if (!ctx.carte.localites) return; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; c.font = `700 ${9.5 * dpr}px ${POLICE}`;
    for (const q of ctx.carte.localites) {
      if (q.rang > 2 || poses.length > 2) break; const [dx, dy] = vers(q), l = c.measureText(q.nom).width / 2; if (Math.abs(dx) + l > taille / 2 - 3 * dpr || Math.abs(dy) > taille / 2 - 8 * dpr || Math.hypot(dx, dy) < 12 * dpr) continue;
      const x = cx + dx, y = cy + dy; if (poses.some((e) => Math.abs(e.x - x) < e.l + l && Math.abs(e.y - y) < 11 * dpr)) continue; poses.push({ x, y, l });
      c.lineWidth = 2.5 * dpr; c.strokeStyle = "rgba(12,20,32,0.85)"; c.strokeText(q.nom, x, y); c.fillStyle = "#ffe9a8"; c.fillText(q.nom, x, y);
    }
  }
  private dessinerMinimap(m: Vehicule, ctx: ContexteHud, dpr: number) {
    const c = this.c;
    const taille = (ctx.tactileActif ? 124 : 168) * dpr;
    const mx = Math.round(14 * dpr);
    const my = Math.round(14 * dpr);
    this.zoneMinimap = { x: mx / dpr, y: my / dpr, w: taille / dpr, h: taille / dpr };

    const rayon = ctx.carte.circuit?.karting ? 120 : ctx.carte.circuit && ctx.carte.rayon < 4000 ? 260 : ctx.carte.estPiste ? 280 : 580;
    const echelle = taille / (2 * rayon);
    const cx = mx + taille / 2;
    const cy = my + taille / 2;

    c.save();
    rectArrondi(c, mx, my, taille, taille, 14 * dpr);
    c.fillStyle = ctx.carte.estPiste ? ENCRE : "rgba(22, 48, 72, 0.84)";
    c.fill();
    c.save();
    rectArrondi(c, mx + 2 * dpr, my + 2 * dpr, taille - 4 * dpr, taille - 4 * dpr, 12 * dpr);
    c.clip();

    const tourne = ctx.carteTournante ? -m.cap : 0, vers = (o: { x: number; z: number }) => tourner2((o.x - m.x) * echelle, (o.z - m.z) * echelle, tourne);
    tracerRoutes(c, ctx, m, cx, cy, echelle, taille, dpr, tourne);
    for (const q of ctx.dangers ?? []) if (!q.accident) { const [dx, dy] = vers(q); voilerZone(c, cx + dx, cy + dy, q.r * echelle, dpr); }

    // Trafic proche
    c.fillStyle = "rgba(255,255,255,0.8)";
    for (const o of ctx.usagers) {
      const [dx, dy] = vers(o), px = cx + dx, py = cy + dy;
      if (Math.abs(px - cx) < taille / 2 && Math.abs(py - cy) < taille / 2) {
        c.beginPath();
        c.arc(px, py, 2.2 * dpr, 0, Math.PI * 2);
        c.fill();
      }
    }
    for (const o of ctx.joueurs ?? []) { const [dx, dy] = vers(o); if (Math.max(Math.abs(dx), Math.abs(dy)) > taille / 2) continue; c.beginPath(); c.arc(cx + dx, cy + dy, 3.6 * dpr, 0, Math.PI * 2); c.fillStyle = "#35d6ff"; c.fill(); c.strokeStyle = "#0b1220"; c.lineWidth = dpr; c.stroke(); }

    this.nommerAutour(ctx, vers, cx, cy, taille, dpr);
    this.dessinerPleins(m, ctx, vers, cx, cy, taille / 2 - 10 * dpr, 5, dpr);

    this.dessinerServices(m, ctx, cx, cy, echelle, taille, dpr, tourne);

    // Objectifs de livraisons actives (P cyan pour prise, ★ or pour livraison)
    if (ctx.livraisons) {
      for (const liv of ctx.livraisons) {
        const estPrise = liv.statut === "a_recuperer";
        const cible = estPrise ? liv.depart : liv.arrivee;
        const [dx, dy] = vers(cible), bord = taille / 2 - 11 * dpr, px = cx + borne(dx, -bord, bord), py = cy + borne(dy, -bord, bord);
        c.fillStyle = estPrise ? CYAN : OR;
        c.beginPath();
        c.arc(px, py, 6.5 * dpr, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#101824";
        c.lineWidth = 1.5 * dpr;
        c.stroke();
        c.fillStyle = "#101824";
        c.font = `800 ${8.5 * dpr}px ${POLICE}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(estPrise ? "P" : "★", px, py + 0.5 * dpr);
      }
    }

    // Flèche joueur
    for (const q of ctx.dangers ?? []) if (q.accident) { const [dx, dy] = vers(q); voilerZone(c, cx + dx, cy + dy, q.r * echelle, dpr, true); } // par-dessus les lieux : jamais caché
    if (tourne) this.dessinerNord(cx, cy, taille / 2 - 9 * dpr, tourne, dpr);
    c.save();
    c.translate(cx, cy);
    c.rotate(m.cap + tourne);
    c.fillStyle = OR;
    c.beginPath();
    c.moveTo(0, -8 * dpr);
    c.lineTo(5.5 * dpr, 6 * dpr);
    c.lineTo(0, 3.5 * dpr);
    c.lineTo(-5.5 * dpr, 6 * dpr);
    c.closePath();
    c.fill();
    c.restore();

    c.restore();
    rectArrondi(c, mx, my, taille, taille, 14 * dpr);
    c.strokeStyle = BORD;
    c.lineWidth = Math.max(1, dpr);
    c.stroke();

    // Sous la minimap : nom de zone + altitude + station la plus proche
    let pyInfo = my + taille + 18 * dpr;
    c.font = `600 ${13 * dpr}px ${POLICE}`;
    c.textAlign = "left";
    c.lineWidth = 3.5 * dpr;
    c.strokeStyle = "rgba(18,22,32,0.78)";
    c.lineJoin = "round";

    const zone = ctx.carte.zoneEn(m.x, m.z);
    c.strokeText(zone, mx + 2 * dpr, pyInfo);
    c.fillStyle = PAPIER;
    c.fillText(zone, mx + 2 * dpr, pyInfo);
    pyInfo += 17 * dpr;

    if (!ctx.carte.estPiste) {
      const alt = `${Math.round(ctx.carte.altitudeBase + m.y)} m`;
      c.strokeText(alt, mx + 2 * dpr, pyInfo);
      c.fillStyle = "#d5deea";
      c.fillText(alt, mx + 2 * dpr, pyInfo);
      pyInfo += 17 * dpr;
    }

    if (ctx.itineraire && ctx.itineraire.longueur > 30) {
      const l = ctx.itineraire.longueur, but = ctx.repere ? ctx.repere.nom : "GPS", t = `${but} ${l >= 1000 ? `${(l / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(l / 10) * 10} m`}`;
      c.strokeText(t, mx + 2 * dpr, pyInfo);
      c.fillStyle = "#38d6ff";
      c.fillText(t, mx + 2 * dpr, pyInfo);
      pyInfo += 17 * dpr;
    }

    // Une rechargeable cherche les deux : la pompe, puis la borne.
    for (const st of aPrise(m) && !m.electrique ? [pointProche(ctx.carte, m), pointProche(ctx.carte, m, true)] : [pointProche(ctx.carte, m)]) if (st && (m.consoFacteur > 0 || st.dist < 180)) {
      const recharge = st.genre === "recharge", sDist = `${recharge ? "Recharge" : "Essence"} ${st.dist >= 1000 ? `${(st.dist / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(st.dist)} m`}`;
      c.strokeText(sDist, mx + 2 * dpr, pyInfo);
      c.fillStyle = (recharge && !m.electrique ? 1 : m.carburant / m.capaciteReservoir) < 0.25 ? OR : VERT;
      c.fillText(sDist, mx + 2 * dpr, pyInfo);
      pyInfo += 17 * dpr;
    }
    const gp = garageProche(m.x, m.z, garagesPour(ctx.carte.garages, m.genre));
    if (gp && gp.dist < 450 && !(estStands(gp.garage) && ctx.carte.enceinte && !ctx.carte.enceinte(m.x, m.z, m.y, true))) { // de la route, les stands du circuit ne sont pas un garage
      const gDist = estStands(gp.garage) ? `Stands ${Math.round(gp.dist)} m` : `Garage ${Math.round(gp.dist)} m`;
      c.strokeText(gDist, mx + 2 * dpr, pyInfo);
      c.fillStyle = "#68b0ff";
      c.fillText(gDist, mx + 2 * dpr, pyInfo);
      pyInfo += 17 * dpr;
    }
    this.basMinimap = pyInfo / dpr - 8; this.noter("carte", mx, my, taille, pyInfo - 10 * dpr - my);
    c.restore();
  }
}

let cacheFondCarte: { cle: string; canvas: HTMLCanvasElement } | null = null;

/** Cadrage de la grande carte : centré sur le réseau, puis agrandi à la molette ou au pincement et déplacé en glissant. */
const vueCarte = { carte: null as Carte | null, version: 0 as number | undefined, x: 0, z: 0, rayon: 1, zoom: 1, geste: false };
/** Le fond de toute la zone vient d'arriver : la carte ouverte se recadre dessus. */
const apercuLu = () => { vueCarte.carte = null; redessinerCarte?.(); };
function cadrerCarte(carte: Carte) {
  if (vueCarte.carte === carte && vueCarte.version === carte.version) return;
  // Zone glissante : la carte a changé sous la même vue ; le zoom reste, le centre suit le joueur.
  if (vueCarte.carte === carte && carte.centre) { Object.assign(vueCarte, { version: carte.version }); return; }
  const a = carte.apercu?.(apercuLu);
  if (a) { const c = carte.centre!(), dedans = Math.abs(c.x - a.x - a.taille / 2) < a.taille / 2 && Math.abs(c.z - a.z - a.taille / 2) < a.taille / 2; Object.assign(vueCarte, { carte, version: carte.version, rayon: a.taille / 2 + 400, zoom: 1, ...(dedans ? { x: a.x + a.taille / 2, z: a.z + a.taille / 2 } : c) }); return; }
  Object.assign(vueCarte, { carte, version: carte.version, x: 0, z: 0, rayon: carte.rayon * 0.94, zoom: 1, ...carte.centre?.() });
  if (carte.centre) return;
  if (carte.estPiste) { Object.assign(vueCarte, { x: 715, z: -160, rayon: 880 }); return; }
  if (carte.circuit && (carte.circuit.karting || carte.rayon < 4000)) { const c = carte.circuit.points, X = c.points.map((q) => q.x), Z = c.points.map((q) => q.z), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), m = carte.circuit.karting ? 15 : 60; Object.assign(vueCarte, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, rayon: Math.max(x1 - x0, z1 - z0) / 2 + m }); return; }
  if (carte.rayon < 6000) return;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of carte.routes) for (const p of r.points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  Object.assign(vueCarte, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, rayon: Math.max(x1 - x0, z1 - z0) / 2 + 650 });
}
/** Point du monde sous un point de la toile, au cadrage du moment : jamais celui d'un ancien dessin, sinon un appui après un zoom part ailleurs. */
export function ecranVersMonde(vue: { x: number; z: number; rayon: number; zoom: number }, W: number, H: number, px: number, py: number) {
  const e = (Math.min(W, H) * vue.zoom) / (2 * vue.rayon); return { x: (px - W / 2) / e + vue.x, z: (py - H / 2) / e + vue.z };
}
/** Boutons de la carte : agrandit ou réduit autour du centre, `0` : toute la carte. Avec un point, s'y centre en vue rapprochée. */
export function cadrerVue(facteur: number, sur?: { x: number; z: number }) {
  const v = vueCarte, c = v.carte; if (!c) return;
  if (!facteur) { v.carte = null; cadrerCarte(c); }
  else v.zoom = borne(v.zoom * facteur, 1, 24);
  if (sur) { v.x = sur.x; v.z = sur.z; v.zoom = Math.max(v.zoom, Math.min(24, v.rayon / 1100)); }
  redessinerCarte?.();
}
/** Déplace la carte agrandie d'une part de la largeur visible : flèches, clavier et stick. Sans effet quand toute la carte est affichée. */
export function deplacerVue(dx: number, dz: number) {
  const v = vueCarte, max = v.carte?.rayon ?? 0; if (!v.carte || !carteAgrandie()) return;
  const l = (2 * v.rayon) / v.zoom; v.x = borne(v.x + dx * l, -max, max); v.z = borne(v.z + dz * l, -max, max); redessinerCarte?.();
}
/** Appelé après chaque zoom ou déplacement : l'écran montre ou cache les flèches. */
export const surCadrage: { suite: (() => void) | null } = { suite: null };
export const carteAgrandie = () => vueCarte.zoom > 1.02;
const TEINTES_BIOME: Record<string, string> = { mer: "#184163", cote: "#8fae62", plaine: "#6a9145", foret: "#3c6936", canyon: "#b56c46", montagne: "#7b7872", neige: "#e7edf4", vide: "#2b333e" };
/** Relief de la carte, par cases de `pas` pixels ; les cases voisines de même nature sont peintes d'un seul trait. */
function peindreBiomes(c: CanvasRenderingContext2D, carte: Carte, W: number, H: number, pas: number, X: (px: number) => number, Z: (py: number) => number) {
  if (!carte.lireBiome) return;
  for (let py = 0; py < H; py += pas) {
    let debut = 0, avant = "mer";
    for (let px = 0; ; px += pas) {
      const wx = X(px + pas / 2), wz = Z(py + pas / 2), b = px >= W ? "" : carte.enAttente?.(wx, wz) && carte.apercu ? "rien" : carte.horsZone?.(wx, wz) || carte.enAttente?.(wx, wz) ? "vide" : carte.lireBiome(wx, wz);
      if (b === avant) continue;
      if (px > debut && avant !== "rien") { c.fillStyle = TEINTES_BIOME[avant] ?? TEINTES_BIOME.plaine; c.fillRect(debut, py, px - debut, pas); }
      if (px >= W) break;
      debut = px; avant = b;
    }
  }
}
/** Toute la zone sous les tuiles présentes : image du sol, et tracés en mètres refaits seulement quand la zone glisse. */
let fondZone: { a: Apercu; version: number | undefined; sol: HTMLCanvasElement; traits: [importante: boolean, Path2D][] } | null = null;
function peindreApercu(c: CanvasRenderingContext2D, carte: Carte, a: Apercu, toX: (x: number) => number, toY: (z: number) => number, scale: number, routes: number) {
  if (fondZone?.a !== a) { const sol = document.createElement("canvas"); sol.width = sol.height = a.cote; const q = sol.getContext("2d")!; a.biomes.forEach((b, i) => { q.fillStyle = b === "vide" ? "#8a8578" : TEINTES_BIOME[b]; q.fillRect(i % a.cote, Math.floor(i / a.cote), 1, 1); }); fondZone = { a, version: NaN, sol, traits: [] }; }
  if (!routes) { c.imageSmoothingEnabled = true; c.drawImage(fondZone.sol, toX(a.x), toY(a.z), a.taille * scale, a.taille * scale); return; }
  if (fondZone.version !== carte.version) {
    const grand = new Path2D(), petit = new Path2D(); fondZone.version = carte.version; fondZone.traits = [[false, petit], [true, grand]];
    for (const r of a.routes) { const t = r.importance <= 3 ? grand : petit; let suite = false; r.points.forEach(([x, z], i) => { if (!i) return; const [u, w] = r.points[i - 1]; if (carte.enAttente && !carte.enAttente((x + u) / 2, (z + w) / 2)) { suite = false; return; } if (!suite) t.moveTo(u, w); t.lineTo(x, z); suite = true; }); }
  }
  c.save(); c.transform(scale, 0, 0, scale, toX(0), toY(0)); c.lineCap = c.lineJoin = "round";
  for (const [fort, p] of fondZone.traits) { const l = (fort ? 1.5 : 0.7) * routes; c.strokeStyle = "#1b2432"; c.lineWidth = (l + routes * 0.5) / scale; if (fort) c.stroke(p); c.strokeStyle = fort ? "#ffffff" : "rgba(255, 255, 255, 0.55)"; c.lineWidth = l / scale; c.stroke(p); }
  c.restore();
}
let redessinerCarte: (() => void) | null = null;
/** Repères de lieux posés au dernier dessin, position de la souris (px d'écran dans la toile) et repère qu'elle survole. */
let reperesPoses: RepereCarte[] = [], survolCarte: { x: number; y: number } | null = null, survole: RepereCarte | null = null;
/** Départs rapides affichés : ils s'accrochent comme les autres repères. */
/** Noms des localités : les villes d'abord, puis les villages et les hameaux à mesure qu'on agrandit ; jamais deux noms l'un sur l'autre. */
function nommerLocalites(c: CanvasRenderingContext2D, carte: Carte, X: (x: number) => number, Y: (z: number) => number, W: number, H: number, pxParM: number, dpr: number, poses: { x: number; y: number; l: number }[], pris: (x: number, y: number, l: number) => boolean) {
  const large = (pxParM * 1000) / dpr, max = large > 90 ? 3 : large > 14 ? 2 : 1; c.textAlign = "center"; c.lineJoin = "round";
  for (const q of carte.localites ?? []) {
    if (q.rang > max) break; const x = X(q.x), y = Y(q.z); if (x < 0 || y < 0 || x > W || y > H) continue;
    const t = [14, 11.5, 10][q.rang - 1] * dpr; c.font = `${q.rang === 1 ? 800 : 600} ${t}px ${POLICE}`; const l = c.measureText(q.nom).width / 2 + 4 * dpr;
    if (pris(x, y, l) || poses.some((e) => Math.abs(e.x - x) < e.l + l && Math.abs(e.y - y) < 15 * dpr)) continue; poses.push({ x, y, l });
    c.lineWidth = 3 * dpr; c.strokeStyle = "rgba(18,22,32,0.8)"; c.strokeText(q.nom, x, y); c.fillStyle = q.rang === 1 ? "#ffe9a8" : "#f4f6fa"; c.fillText(q.nom, x, y);
  }
}
let departsPoses: { x: number; y: number; cibles: Cible[] }[] = [];
/** Lieux du repère touché en ce point de l'écran ; plusieurs s'il réunit des concessions voisines. */
export function lieuxSurCarte(canvas: HTMLCanvasElement, clientX: number, clientY: number): readonly Cible[] {
  const q = canvas.getBoundingClientRect(), k = canvas.width / q.width;
  return toucher(prises([...reperesPoses, ...departsPoses], k), (clientX - q.left) * k, (clientY - q.top) * k)?.cibles ?? [];
}
/** Repère affiché, et ce qu'il faut faire quand le joueur le lâche ailleurs. */
let repereCarte: Repere | null = null, lacherRepere: ((x: number, z: number) => void) | null = null;
export const surDeplacementRepere = (f: (x: number, z: number) => void) => { lacherRepere = f; };
/** Rayon de prise (m) autour d'un point de la carte, pour `px` pixels d'écran. */
export const rayonCarte = (canvas: HTMLCanvasElement, px: number) => { const q = canvas.getBoundingClientRect(); return px * 2 * vueCarte.rayon / (Math.min(q.width, q.height) * vueCarte.zoom); };
const cartesEcoutees = new WeakSet<HTMLCanvasElement>();
function ecouterCarte(canvas: HTMLCanvasElement) {
  if (cartesEcoutees.has(canvas)) return;
  cartesEcoutees.add(canvas);
  canvas.style.touchAction = "none";
  const doigts = new Map<number, { x: number; y: number }>();
  let bouge = 0, image = 0, repos = 0;
  const v = vueCarte;
  const planifier = () => { image ||= requestAnimationFrame(() => { image = 0; redessinerCarte?.(); }); };
  // Fond grossier pendant le geste, relief redessiné finement dès qu'il s'arrête
  const redessiner = () => { v.geste = true; clearTimeout(repos); repos = window.setTimeout(() => { v.geste = false; planifier(); }, 160); planifier(); };
  const echelle = () => { const r = canvas.getBoundingClientRect(); return { r, e: (Math.min(r.width, r.height) * v.zoom) / (2 * v.rayon) }; };
  const deplacer = (dx: number, dy: number) => {
    const { e } = echelle();
    v.x -= dx / e; v.z -= dy / e;
    const max = v.carte?.rayon ?? 0;
    if (max) { v.x = borne(v.x, -max, max); v.z = borne(v.z, -max, max); }
  };
  /** Agrandit autour d'un point de l'écran, qui reste sous le doigt. */
  const agrandir = (k: number, px: number, py: number) => {
    const { r } = echelle(), cx = px - r.left - r.width / 2, cy = py - r.top - r.height / 2, avant = v.zoom;
    v.zoom = borne(v.zoom * k, 1, 24);
    const f = 1 - v.zoom / avant;
    deplacer(cx * f, cy * f);
  };
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); agrandir(Math.exp(-borne(e.deltaY, -200, 200) * 0.002), e.clientX, e.clientY); redessiner(); }, { passive: false });
  let saisi = -1; // doigt qui tient le repère
  const monde = (e: PointerEvent) => { const { r } = echelle(); return ecranVersMonde(v, r.width, r.height, e.clientX - r.left, e.clientY - r.top); };
  canvas.addEventListener("pointerdown", (e) => {
    if (!doigts.size) bouge = 0;
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (repereCarte && doigts.size === 1) { const p = monde(e), k = echelle().e; if (Math.hypot(p.x - repereCarte.x, p.z - repereCarte.z + 14 / k) * k < 20) saisi = e.pointerId; }
  });
  canvas.addEventListener("pointermove", (e) => {
    const d = doigts.get(e.pointerId);
    if (!d) {
      if (e.pointerType !== "mouse") return;
      const { r } = echelle(), k = canvas.width / r.width; survolCarte = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (accrocher(reperesPoses, survolCarte.x * k, survolCarte.y * k, 13 * k) !== survole) planifier();
      return;
    }
    const autre = [...doigts].find(([id]) => id !== e.pointerId)?.[1], l0 = autre ? Math.hypot(d.x - autre.x, d.y - autre.y) : 0;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    bouge += Math.abs(dx) + Math.abs(dy);
    if (bouge < 8) return;
    if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId);
    if (saisi === e.pointerId && repereCarte) { const p = monde(e); repereCarte.x = p.x; repereCarte.z = p.z; planifier(); return; }
    if (autre) {
      deplacer(dx / 2, dy / 2);
      if (l0 > 0) agrandir(Math.hypot(d.x - autre.x, d.y - autre.y) / l0, (d.x + autre.x) / 2, (d.y + autre.y) / 2);
    } else deplacer(dx, dy);
    redessiner();
  });
  for (const n of ["pointerup", "pointercancel"] as const) canvas.addEventListener(n, (e) => {
    doigts.delete(e.pointerId);
    if (saisi !== e.pointerId) return;
    saisi = -1;
    if (bouge >= 8 && repereCarte) lacherRepere?.(repereCarte.x, repereCarte.z);
  });
  canvas.addEventListener("pointerleave", () => { survolCarte = null; if (survole) planifier(); });
  // Un glissement n'est pas un clic : pas de téléportation
  canvas.addEventListener("click", (e) => { if (bouge >= 8) e.stopImmediatePropagation(); }, true);
}

/**
 * Dessine la grande carte plein écran de l'île / piste et retourne un convertisseur
 * clic (clientX, clientY) → coordonnées monde (x, z), pour poser un repère ou se téléporter.
 */
/** Zone de danger : un disque ambré sans repère au centre. Un accident : le triangle des panneaux, toujours lisible. */
function voilerZone(c: CanvasRenderingContext2D, x: number, y: number, r: number, dpr: number, accident = false) {
  if (accident) { const t = 8 * dpr; c.save(); c.beginPath(); c.moveTo(x, y - t); c.lineTo(x + t, y + t * 0.75); c.lineTo(x - t, y + t * 0.75); c.closePath(); c.lineJoin = "round"; c.lineWidth = 4.5 * dpr; c.strokeStyle = "#fff"; c.stroke(); c.lineWidth = 2.4 * dpr; c.strokeStyle = "#d8322a"; c.fillStyle = "#fff"; c.fill(); c.stroke(); c.fillStyle = "#1b2432"; c.fillRect(x - 0.9 * dpr, y - t * 0.38, 1.8 * dpr, t * 0.58); c.fillRect(x - 0.9 * dpr, y + t * 0.32, 1.8 * dpr, 1.8 * dpr); c.restore(); return; }
  c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = "rgba(255, 150, 40, 0.24)"; c.fill(); c.setLineDash([5 * dpr, 4 * dpr]); c.lineWidth = 1.5 * dpr; c.strokeStyle = "rgba(255, 170, 70, 0.9)"; c.stroke(); c.restore();
}
/** Taille de la flèche du joueur selon l'agrandissement : 1,9 sur la carte entière, 0,8 de près. */
export const grosJoueur = (zoom: number) => borne(1.9 / Math.sqrt(Math.max(1, zoom)), 0.8, 1.9);
export function dessinerGrandeCarte(
  canvas: HTMLCanvasElement,
  carte: Carte,
  v: Vehicule,
  usagers: readonly Usager[],
  trace?: readonly [number, number][],
  livraisons?: readonly MissionLivraison[],
  itineraire?: Itineraire | null,
  decouverte?: Decouverte | null,
  repere: Repere | null = null,
  dangers: readonly ZoneDanger[] = [],
): (clientX: number, clientY: number) => { x: number; z: number } {
  const rect = canvas.getBoundingClientRect();
  const dpr = devicePixelRatio || 1;
  const W = Math.max(300, Math.round(rect.width * dpr));
  const H = Math.max(300, Math.round(rect.height * dpr));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const c = canvas.getContext("2d")!;
  cadrerCarte(carte);
  ecouterCarte(canvas);
  repereCarte = repere;
  redessinerCarte = () => { dessinerGrandeCarte(canvas, carte, v, usagers, trace, livraisons, itineraire, decouverte, repere, dangers); surCadrage.suite?.(); };
  const apercu = carte.apercu?.(apercuLu) ?? null, zoom = vueCarte.zoom, scale = (Math.min(W, H) * zoom) / (2 * vueCarte.rayon);
  const cx = W / 2;
  const cy = H / 2;
  const offX = vueCarte.x, offZ = vueCarte.z;
  const toX = (wx: number) => cx + (wx - offX) * scale;
  const toY = (wz: number) => cy + (wz - offZ) * scale;

  // Fond mer / relief : une image par monde, calculée une fois, puis recadrée selon le zoom
  const cleFond = `${carte.id}:${carte.rayon}:${carte.version ?? 0}`, fond = carte.centre?.() ?? { x: 0, z: 0 };
  if (!cacheFondCarte || cacheFondCarte.cle !== cleFond) {
    const off = document.createElement("canvas"), n = off.width = off.height = carte.estPiste ? 1 : carte.rayon > 10_000 ? 640 : 500;
    const oc = off.getContext("2d")!, pas = (2 * carte.rayon) / n;
    if (!carte.estPiste) peindreBiomes(oc, carte, n, n, 1, (px) => px * pas - carte.rayon + fond.x, (py) => py * pas - carte.rayon + fond.z);
    cacheFondCarte = { cle: cleFond, canvas: off };
  }
  c.setLineDash([]);
  // Carte réelle : réseau très dense, donc traits fins ; hors de la zone relevée, du gris et non la mer.
  const dense = Boolean(carte.mention), mer = dense ? "#2b333e" : "#184163";
  c.fillStyle = carte.estPiste ? "#3d5736" : mer;
  c.fillRect(0, 0, W, H);
  if (!carte.estPiste) {
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; if (apercu) peindreApercu(c, carte, apercu, toX, toY, scale, 0);
    c.drawImage(cacheFondCarte.canvas, toX(fond.x - carte.rayon), toY(fond.z - carte.rayon), 2 * carte.rayon * scale, 2 * carte.rayon * scale);
    if ((zoom > 1.4 || carte.circuit?.karting || (carte.circuit && carte.rayon < 4000)) && !vueCarte.geste) { c.fillStyle = mer; c.fillRect(0, 0, W, H); if (apercu) peindreApercu(c, carte, apercu, toX, toY, scale, 0); peindreBiomes(c, carte, W, H, Math.max(3, Math.round(3 * dpr)), (px) => (px - cx) / scale + offX, (py) => (py - cy) / scale + offZ); }
  }

  if (apercu) peindreApercu(c, carte, apercu, toX, toY, scale, dpr * borne(0.55 + zoom * 0.2, 0.75, 2.6));

  // Réseau : bordures, puis chaussées, puis axes. Tracé route par route, les carrefours paraissaient coupés.
  const teinte = (r: Carte["routes"][number]) => r.niveau < 0 ? "#b8c0cc"
    : r.voies >= 4 ? "#f0b93c"
    : r.id.startsWith("circuit") ? "#e2574c"
    : r.surface === "bitume" ? "#ffffff"
    : r.surface === "paves" ? "#d8d2c6"
    : r.surface === "gravier" ? "#d4b483" : "#b07c45";
  const reseau = [...carte.routes].filter((r) => r.points.length > 1).sort((p, q) => q.importance - p.importance).map((r) => {
    const p = new Path2D();
    r.points.forEach((q, i) => { if (i === 0) p.moveTo(toX(q.x), toY(q.z)); else p.lineTo(toX(q.x), toY(q.z)); });
    const fin = carte.rayon > 6000 ? borne(0.6 + zoom * 0.2, 0.8, 1.6) : 1;
    if (dense) return { r, p, l: (r.importance <= 2 || r.voies >= 4 ? 2.2 : 0.9) * dpr * borne(0.55 + zoom * 0.35, 0.8, 2.6) };
    return { r, p, l: Math.max(1.8 * dpr, (r.voies >= 4 ? 4.6 : r.importance <= 2 ? 3.4 : 2.6) * dpr * fin) };
  });
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = "#1b2432";
  for (const t of reseau) { c.lineWidth = t.l + (dense ? 1 : 2.2) * dpr; c.stroke(t.p); }
  for (const t of reseau) {
    // Les ponts et tunnels se lisent en tirets.
    c.strokeStyle = teinte(t.r); c.lineWidth = t.l;
    c.setLineDash(t.r.niveau < 0 ? [5 * dpr, 5 * dpr] : []);
    c.stroke(t.p);
  }
  c.setLineDash([]);
  // Portions pas encore parcourues : voilées.
  if (decouverte && !carte.estPiste) {
    c.strokeStyle = "rgba(24, 34, 50, 0.5)";
    for (const t of reseau) {
      c.lineWidth = t.l;
      c.beginPath();
      let ouvert = false;
      t.r.points.forEach((q, i) => {
        if (decouverte.vue(t.r.id, q.s - t.r.points[0].s)) { ouvert = false; return; }
        if (ouvert) c.lineTo(toX(q.x), toY(q.z)); else { const a = t.r.points[Math.max(0, i - 1)]; c.moveTo(toX(a.x), toY(a.z)); c.lineTo(toX(q.x), toY(q.z)); }
        ouvert = true;
      });
      c.stroke();
    }
  }
  // Giratoires
  for (const nd of carte.noeuds ?? []) {
    if (!nd.giratoire) continue;
    if (dense && zoom < 2) continue;
    c.beginPath(); c.arc(toX(nd.x), toY(nd.z), 4.2 * dpr, 0, Math.PI * 2);
    c.fillStyle = "#6a9145"; c.fill();
    c.strokeStyle = "#1b2432"; c.lineWidth = 4 * dpr; c.stroke();
    c.strokeStyle = "#ffffff"; c.lineWidth = 2.2 * dpr; c.stroke();
  }
  for (const q of dangers) if (!q.accident) voilerZone(c, toX(q.x), toY(q.z), q.r * scale, dpr);
  tracerItineraire(c, itineraire, toX, toY, 3.6 * dpr);
  if (carte.mention) {
    c.font = `500 ${11 * dpr}px ${POLICE}`; c.textAlign = "left"; const l = c.measureText(carte.mention).width;
    c.fillStyle = "rgba(18,22,32,0.7)"; c.fillRect(0, H - 20 * dpr, l + 16 * dpr, 20 * dpr); c.fillStyle = "#f4f6fa"; c.fillText(carte.mention, 8 * dpr, H - 6 * dpr);
  }

  // Fil d'Ariane parcouru (cliquable pour revenir en arrière)
  if (trace && trace.length > 1) {
    c.save();
    c.beginPath();
    c.setLineDash([5 * dpr, 4 * dpr]);
    c.lineWidth = 2.2 * dpr;
    c.strokeStyle = CYAN;
    trace.forEach(([tx, tz], i) => {
      if (i === 0) c.moveTo(toX(tx), toY(tz));
      else c.lineTo(toX(tx), toY(tz));
    });
    c.stroke();
    c.restore();
  }

  // Repères des lieux disposés d'abord : les noms des départs s'écrivent là où ils laissent de la place.
  const vueR: VueReperes = { X: toX, Y: toY, W, H, zoom, dpr };
  reperesPoses = disposer(ciblesDe(carte), vueR);
  const sous = (x: number, y: number, l: number) => reperesPoses.some((m) => !m.point && Math.abs(m.x - x) < l + m.r && Math.abs(m.y - (y - 4 * dpr)) < 6 * dpr + m.r);
  // Points de départ rapide
  c.font = `700 ${12 * dpr}px ${POLICE}`;
  c.textAlign = "center";
  const etiquettes: { x: number; y: number; l: number }[] = [];
  nommerLocalites(c, carte, toX, toY, W, H, scale, dpr, etiquettes, sous);
  departsPoses = [];
  for (const d of carte.departs) {
    const px = toX(d.x), py = toY(d.z);
    departsPoses.push({ x: px, y: py, cibles: [d] });
    if (px < 0 || py < 0 || px > W || py > H) continue;
    c.font = `700 ${12 * dpr}px ${POLICE}`;
    c.fillStyle = "#2b6cb0";
    c.beginPath();
    c.arc(px, py, (carte.rayon > 6000 ? borne(3.4 + zoom, 4, 6) : 6) * dpr, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#ffffff";
    c.lineWidth = 2 * dpr;
    c.stroke();
    // Nom au-dessus, sinon en dessous ; s'il recouvre un autre nom, il n'apparaît qu'en agrandissant
    const l = c.measureText(d.nom).width / 2 + 3 * dpr, ex = borne(px, l, Math.max(l, W - l));
    const ey = [py - 10 * dpr, py + 19 * dpr].find((y) => !sous(ex, y, l) && etiquettes.every((e) => Math.abs(e.x - ex) > e.l + l || Math.abs(e.y - y) > 13 * dpr));
    if (ey === undefined) continue;
    etiquettes.push({ x: ex, y: ey, l });
    c.lineWidth = 3 * dpr;
    c.strokeStyle = "rgba(18,22,32,0.85)";
    c.strokeText(d.nom, ex, ey);
    c.fillStyle = "#f4f6fa";
    c.fillText(d.nom, ex, ey);
  }

  // Lieux : garages BD, concessions, autres garages, stations, relais et taxi (voir reperesCarte.ts)
  survole = survolCarte && accrocher(reperesPoses, survolCarte.x * dpr, survolCarte.y * dpr, 13 * dpr);
  dessinerReperes(c, reperesPoses, vueR, survole);
  for (const q of dangers) if (q.accident) voilerZone(c, toX(q.x), toY(q.z), q.r * scale, dpr, true);
  c.textAlign = "center"; c.font = `700 ${12 * dpr}px ${POLICE}`;

  // Lignes pointillées & balises des livraisons actives
  if (livraisons && livraisons.length > 0) {
    for (const liv of livraisons) {
      const estPrise = liv.statut === "a_recuperer";
      const cible = estPrise ? liv.depart : liv.arrivee;
      if (!itineraire) {
        c.save();
        c.beginPath();
        c.setLineDash([6 * dpr, 5 * dpr]);
        c.lineWidth = 2.6 * dpr;
        c.strokeStyle = estPrise ? CYAN : OR;
        c.moveTo(toX(v.x), toY(v.z));
        c.lineTo(toX(cible.x), toY(cible.z));
        c.stroke();
        c.restore();
      }

      const px = toX(cible.x), py = toY(cible.z);
      c.fillStyle = estPrise ? CYAN : OR;
      c.beginPath();
      c.arc(px, py, 8.5 * dpr, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#101824";
      c.lineWidth = 2 * dpr;
      c.stroke();
      c.fillStyle = "#101824";
      c.font = `800 ${10 * dpr}px ${POLICE}`;
      c.fillText(estPrise ? "P" : "★", px, py + 3.5 * dpr);
    }
  }

  if (repere) dessinerRepere(c, toX(repere.x), toY(repere.z), dpr);

  // Trafic
  c.fillStyle = "rgba(255,255,255,0.65)";
  for (const o of usagers) {
    c.beginPath();
    c.arc(toX(o.x), toY(o.z), 2.5 * dpr, 0, Math.PI * 2);
    c.fill();
  }

  // Joueur : grande flèche sur la carte entière, qui rapetisse en agrandissant pour ne rien cacher.
  const f = grosJoueur(zoom) * dpr;
  c.save();
  c.translate(toX(v.x), toY(v.z));
  c.beginPath(); c.arc(0, 0, 15 * f, 0, Math.PI * 2); c.fillStyle = "rgba(20,26,40,0.38)"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 1.6 * f; c.stroke();
  c.rotate(v.cap);
  c.beginPath(); c.moveTo(0, -11 * f); c.lineTo(8 * f, 8.5 * f); c.lineTo(0, 4.4 * f); c.lineTo(-8 * f, 8.5 * f); c.closePath();
  c.lineJoin = "round"; c.strokeStyle = "#fff"; c.lineWidth = 3.4 * f; c.stroke(); c.fillStyle = "#ff3b2f"; c.fill();
  c.restore();

  return (clientX: number, clientY: number) => {
    const r = canvas.getBoundingClientRect();
    return ecranVersMonde(vueCarte, r.width, r.height, clientX - r.left, clientY - r.top);
  };
}
