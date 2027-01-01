// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Boîte automatique commune aux motos et aux voitures. Elle regarde l'appui sur l'accélérateur et sa rapidité,
 * le freinage, la pente et le virage, comme le calculateur d'une boîte moderne.
 */
import { borne, lisse, melange, table } from "./maths.ts";

export type ModeBoite = "eco" | "route" | "sport";
export const MODES_BOITE: Record<ModeBoite, { nom: string; lettre: string }> = {
  eco: { nom: "Éco", lettre: "E" }, route: { nom: "Route", lettre: "D" }, sport: { nom: "Sport", lettre: "S" },
};

/** Montée et rétrogradage, en part de la plage utile (ralenti → rupteur), pied levé puis pied au plancher. */
const LOIS: Record<ModeBoite, { monte: [number, number]; baisse: [number, number]; lache: number; courbe: number }> = {
  // Éco : passages très tôt, et même pied au plancher on reste sous 60 % de la plage (sauf en côte).
  eco: { monte: [0.18, 0.58], baisse: [0.05, 0.26], lache: 0.9, courbe: 1.7 },
  // Route : pied léger, elle passe vers 2 000 à 2 500 tr/min ; la moitié de la pédale la mène vers 3 500.
  route: { monte: [0.13, 0.955], baisse: [0.12, 0.47], lache: 1.6, courbe: 1.37 },
  sport: { monte: [0.60, 0.975], baisse: [0.34, 0.62], lache: 4, courbe: 0.8 },
};

/** À moto, le moteur a moins de couple en bas : on le garde un peu plus haut. */
const ROUTE_MOTO: (typeof LOIS)[ModeBoite] = { monte: [0.27, 0.93], baisse: [0.13, 0.47], lache: 2, courbe: 1.25 };
/** À moto en Sport : des passages francs dans les tours, mais avant la zone rouge. Le rupteur n'est pas un point de passage. */
const SPORT_MOTO: (typeof LOIS)[ModeBoite] = { monte: [0.48, 0.93], baisse: [0.34, 0.58], lache: 3, courbe: 1 };
/** Freins serrés, régime sous lequel on descend un rapport. À moto, le pilote rétrograde plus tôt : il garde du frein moteur et de quoi relancer. */
const AU_FREIN = { voiture: { eco: 0.16, route: 0.27, sport: 0.66 }, moto: { eco: 0.2, route: 0.38, sport: 0.62 } };

export interface EtatBoite {
  regime: number;         // tr/min côté roues, embrayage collé
  rapport: number;
  demult: (r: number) => number;
  gaz: number; frein: number;
  accelLat: number;       // m/s²
  pente: number;          // rad, positive en montée
  accel: number;          // m/s²
  patine: boolean;
}
interface Moteur { ralenti: number; rupteur: number; zoneRouge?: number; couple: readonly (readonly [number, number])[]; rapports: readonly number[];
  /** Voitures : régime de passage idéal de chaque rapport, pied au plancher. Absent, seules les lois ci-dessus comptent. */
  montee?: readonly number[]; typeSon?: string }

export class BoiteAuto {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private pied = 0;       // appui filtré : monte vite, redescend lentement
  private lent = 0;       // pédale filtrée sur 0,12 s : mesure la rapidité d'appui, quelle que soit la cadence des commandes
  private fond = 9;       // s depuis le dernier appui à fond
  private pente = 0;
  private presse = 0;     // s restantes d'une demande franche (kick-down)
  private manuel = 0;     // s restantes de reprise en main par les palettes
  private depuis = 9;     // s depuis le dernier passage
  private dernier = 0;
  private insiste = 0;    // s passées sous le seuil de rétrogradage
  private calme = 0;      // s à allure stabilisée, pied léger et constant

  oublier() { this.pied = this.lent = this.pente = this.presse = this.manuel = this.dernier = 0; this.depuis = this.fond = 9; }
  /** Le conducteur a passé un rapport lui-même : la boîte le respecte quelques secondes. */
  tenir(duree = 5) { this.manuel = duree; }

  /** Réponse de la pédale : douce en éco, vive en sport, pleine puissance au plancher dans tous les cas. */
  /** Enfoncement qui donne cette part de la poussée, quel que soit le mode : une aide dose la poussée, pas la pédale. */
  static enfoncement(part: number, mode: ModeBoite) { return part <= 0 ? 0 : mode === "eco" ? part ** (1 / 1.35) : mode === "sport" ? part ** (1 / 0.85) : part; }
  static pedale(gaz: number, mode: ModeBoite) { return mode === "eco" ? gaz ** 1.35 : mode === "sport" ? gaz ** 0.85 : gaz; }

  choisir(e: EtatBoite, m: Moteur, mode: ModeBoite, dt: number): -1 | 0 | 1 {
    const vive = mode !== "eco" && !m.montee, loi = !vive ? LOIS[mode] : mode === "sport" ? SPORT_MOTO : ROUTE_MOTO, n = m.rapports.length;
    this.lent += (e.gaz - this.lent) * Math.min(1, dt / 0.12);
    this.pente += (e.pente - this.pente) * Math.min(1, dt / 0.7);
    const vif = (e.gaz - this.lent) / 0.12, pente = this.pente;
    if (this.presse > 0) this.presse = e.gaz > 0.6 ? this.presse - dt : 0;
    // Demande franche : le pied va au plancher d'un coup, et il n'y était pas l'instant d'avant.
    else if (e.gaz > (mode === "route" ? 0.88 : 0.82) && vif > (mode === "route" ? 2 : 1.6) && this.fond > 2.5 && e.frein < 0.1) this.presse = 0.9;
    this.fond = e.gaz > 0.82 ? 0 : this.fond + dt;
    this.pied += (e.gaz - this.pied) * Math.min(1, dt / (e.gaz > this.pied ? 0.09 : loi.lache));
    this.manuel = Math.max(0, this.manuel - dt);
    this.depuis += dt;

    const plage = m.rupteur - m.ralenti, part = (x: number) => m.ralenti + plage * x;
    const t = e.regime, r = e.rapport, vers = (k: number) => (t * e.demult(k)) / e.demult(r);
    const surregime = t > part(0.985);
    this.calme = Math.abs(e.accel) < 0.3 && Math.abs(vif) < 0.5 && e.gaz > 0.02 && e.gaz < 0.72 && e.frein < 0.02 && pente < 0.05 ? this.calme + dt : 0;
    if (this.manuel > 0 && !surregime && t > part(0.10)) return 0;

    const cote = lisse(0.03, 0.12, pente), p = this.pied ** loi.courbe;
    const plafondHaut = Math.max(loi.monte[1], melange(loi.monte[1], 0.9, cote));
    const haut = part(borne(melange(loi.monte[0], loi.monte[1], p) + cote * (mode === "eco" ? 0.3 : 0.14), 0, plafondHaut));
    // Rétrogradage : hors Sport, seul compte l'appui du moment. La pédale filtrée, lente à redescendre, ferait durer un simple coup de gaz.
    const pBas = mode === "sport" ? p : Math.min(this.pied, e.gaz + 0.1) ** loi.courbe;
    let bas = part(melange(loi.baisse[0], loi.baisse[1], pBas) + cote * 0.10);
    // Pied au plancher (hors Éco) : on passe dès que le rapport suivant pousse autant (Sport : un peu plus loin dans la zone rouge, juste avant la coupure), et on n'en redescend pas aussitôt.
    const ideal = m.montee && mode !== "eco" && this.pied > 0.93, passe = ideal && r < n ? Math.min(haut, mode === "sport" ? melange(m.montee![r - 1], part(0.975), 0.8) : m.montee![r - 1]) : vive ? Math.min(haut, m.zoneRouge ?? Infinity) : haut;
    // À moto, gaz en grand : dès que le rapport suivant pousse nettement plus : le passage lui-même coûte un instant. Un gros bicylindre n'a rien à gagner au bout du compte-tours.
    const pousse = vive && r < n && this.pied > 0.85 && t > part(0.7) && 1.1 * table(m.couple, t) * e.demult(r) <= table(m.couple, vers(r + 1)) * e.demult(r + 1);
    if (vive && r > 1) bas = Math.min(bas, (haut * e.demult(r)) / e.demult(r - 1) * 0.88);
    if (ideal && r > 1) bas = Math.min(bas, (m.montee![r - 2] * e.demult(r)) / e.demult(r - 1) * 0.9);
    // Au freinage, on descend les rapports pour le frein moteur et la relance ; en descente aussi.
    if (e.frein > 0.15) bas = Math.max(bas, part(AU_FREIN[m.montee ? "voiture" : "moto"][mode] * lisse(0.1, 0.7, e.frein)));
    // Sport : dès le lever de pied, on rétrograde tôt pour garder le moteur dans les tours. Il ne remonte pas tant que le pied est levé.
    if (mode === "sport" && e.gaz < 0.05) bas = Math.max(bas, part(0.5));
    const descend = pente < -0.035 && e.gaz < 0.1;
    if (descend && e.accel > 0.15) bas = Math.max(bas, part(mode === "sport" ? 0.55 : 0.3));

    // Allure stabilisée : le rapport le plus long qui tienne cette allure avec de la réserve, comme toute boîte moderne.
    const sobre = Math.max(part(0.1), 1350);
    // Pied léger : le moteur tourne rond, elle garde son rapport au lieu de redescendre au moindre écart d'allure.
    if (m.montee && mode !== "sport" && e.gaz < 0.4 && e.frein < 0.05 && !descend && cote < 0.2 && t > sobre * 0.92) bas = Math.min(bas, sobre * 0.92);
    if (m.montee && mode !== "sport" && this.calme > 1.5) {
      const apres = r < n ? vers(r + 1) : 0;
      if (t > sobre) bas = Math.min(bas, sobre * 0.92);
      if (apres > sobre && !e.patine && this.depuis > 1.5 && (e.gaz * table(m.couple, t) * e.demult(r)) / e.demult(r + 1) < (m.typeSon === "diesel" ? 0.52 : 0.62) * table(m.couple, apres)) return this.noter(1);
    }
    if (r < n && !e.patine) {
      // En courbe, on garde le rapport pour ne pas bousculer la moto ou la voiture, mais jamais jusqu'au rupteur à moto.
      const virage = Math.abs(e.accelLat) > (mode === "sport" ? 4 : 5.5) && (!!m.montee || t < part(0.9)), leve = mode === "sport" && e.gaz < 0.05;
      const apres = vers(r + 1);
      // Pied tout juste levé, ou retenue en descente : on garde le rapport.
      const retient = (this.pied - e.gaz > 0.3 || descend) && t < part(0.9);
      // Au bout du rapport, on monte même en côte, sauf si l'on vient d'en redescendre.
      const bout = t > (vive ? Math.min(passe, part(0.9)) : part(0.955)) && !(this.dernier < 0 && this.depuis < 6 && cote > 0.2);
      // On ne monte pas si le rapport suivant tombait aussitôt sous le seuil de rétrogradage.
      if (surregime || ((t > passe || pousse) && e.frein < 0.1 && !virage && !leve && !retient && (bout || ideal || pousse || apres > bas * 1.04) && !(this.dernier < 0 && this.depuis < 1.4 && t < part(0.93)))) return this.noter(1);
    }
    if (r > 1) {
      const dessous = vers(r - 1), plafond = Math.min(part(e.gaz > 0.6 ? 0.93 : 0.86), mode === "eco" ? haut * 0.95 : Infinity);
      if (dessous < plafond && !(this.dernier > 0 && this.depuis < 0.9 && this.presse <= 0)) {
        // Hors Sport, un petit coup de pédale ne suffit pas : l'appui doit durer. Au freinage, en descente ou presque calé, elle n'attend pas.
        this.insiste = t < bas ? this.insiste + dt : 0;
        if (t < bas && (mode === "sport" || e.frein > 0.15 || descend || t < sobre * 0.92 || this.insiste > (mode === "eco" ? 0.5 : 0.4))) return this.noter(-1);
        // Demande franche : on descend tant que la roue y gagne nettement en couple.
        if (this.presse > 0 && table(m.couple, dessous) * e.demult(r - 1) > table(m.couple, t) * e.demult(r) * (mode === "eco" ? 1.3 : 1.18)) return this.noter(-1);
      }
    }
    return 0;
  }

  private noter(sens: 1 | -1) { this.dernier = sens; this.depuis = this.insiste = 0; return sens; }
}
