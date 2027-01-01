/**
 * Moteurs des autres véhicules : circulation, pilotes et joueurs. Les plus proches ont la vraie voix de leur modèle, la même que si on les conduisait ;
 * plus loin, seul reste le souffle commun de la circulation. Chaque voix est calculée à demi-cadence : deux fois moins de travail, et rien ne se perd
 * puisque le filtre de distance coupe les aigus bien avant.
 */
import { borne, lisse } from "../physique/maths.ts";
import { presence, profilPourVehicule, type FicheSonore, type ProfilMoteur } from "./moteurDsp.ts";

/** Ce qu'il faut savoir d'un modèle pour deviner son régime d'après son allure. */
export interface Mecanique { profil: ProfilMoteur; rupteur: number; ralenti: number; masse: number; puissance: number; electrique: boolean; hybride: boolean;
  /** Tours par minute pour 1 m/s, par rapport. */ etages: number[] }
type FicheVoisine = FicheSonore & { id: string; typeSon: Parameters<typeof profilPourVehicule>[1]; rupteur: number; ralenti: number; masse: number; rapports: readonly number[]; rayonRoue?: number; rayonArriere?: number; electrique?: boolean; hybride?: unknown };
/** `demult` : démultiplication totale d'un rapport, celle de la physique. */
export function mecaniqueDe(genre: "moto" | "voiture", f: FicheVoisine, demult: (r: number) => number): Mecanique {
  const rayon = f.rayonRoue ?? f.rayonArriere ?? 0.31;
  return { profil: profilPourVehicule(f.id, f.typeSon, genre, f), rupteur: f.rupteur, ralenti: f.ralenti, masse: f.masse, electrique: Boolean(f.electrique), hybride: Boolean(f.hybride),
    puissance: (f.couple ?? []).reduce((m, [t, n]) => Math.max(m, (n * t * Math.PI) / 30), 0) || 7e4, etages: f.rapports.map((_, i) => (demult(i + 1) / rayon) * (30 / Math.PI)) };
}

/** Régime et gaz d'un véhicule dont on ne connaît que l'allure : il passe ses rapports comme un conducteur ordinaire. */
export class Allure {
  rapport = 1; tours = 0; charge = 0; decel = 0; private vit = NaN; private acc = 0; private coupe = 0;
  pas(m: Mecanique, vit: number, dt: number) {
    if (Number.isNaN(this.vit)) { this.vit = vit; this.tours = m.ralenti; while (this.rapport < m.etages.length && vit * m.etages[this.rapport - 1] > m.ralenti + (m.rupteur - m.ralenti) * 0.4) this.rapport++; }
    this.acc += (borne((vit - this.vit) / dt, -12, 12) - this.acc) * Math.min(1, dt * 5); this.vit = vit;
    // Puissance demandée au moteur : élan, air et roulement.
    const P = (m.masse * this.acc + 0.45 * vit * vit + m.masse * 0.13) * vit, regime = borne(this.tours / m.rupteur, 0.15, 1);
    const veut = vit < 0.3 && this.acc < 0.2 ? 0 : this.acc < -0.5 ? 0 : borne(P / (m.puissance * 0.85 * Math.min(1, regime * 1.25)) + (vit < 4 && this.acc > 0.3 ? 0.15 : 0), 0, 1);
    this.charge += (veut - this.charge) * Math.min(1, dt * 7); this.decel = this.acc < -0.5 ? borne(-this.acc / 5, 0, 1) : 0;
    if (this.coupe > 0) this.coupe -= dt;
    else if (!m.electrique) {
      const n = m.etages.length, plage = m.rupteur - m.ralenti, haut = m.ralenti + plage * (0.3 + 0.55 * this.charge), t = (r: number) => vit * m.etages[r - 1];
      if (this.rapport < n && t(this.rapport) > haut && t(this.rapport + 1) > m.ralenti * 1.1) { this.rapport++; this.coupe = 0.3; }
      else if (this.rapport > 1 && t(this.rapport) < Math.min(haut * 0.5, m.ralenti + plage * 0.16)) { this.rapport--; this.coupe = 0.3; }
    }
    // Arrêté ou au pas, l'embrayage laisse le moteur tourner. Un hybride roule d'abord sans son moteur à essence.
    const lie = vit * m.etages[this.rapport - 1], libre = m.electrique ? 0 : m.hybride ? (vit < 13 && this.charge < 0.4 ? 0 : m.ralenti * 1.2 + (m.rupteur - m.ralenti) * (0.12 + 0.55 * this.charge)) : Math.max(lie, m.ralenti + (m.rupteur - m.ralenti) * 0.22 * this.charge), cible = m.hybride && !libre ? 0 : m.electrique ? lie : libre;
    this.tours += (Math.min(m.rupteur, cible) - this.tours) * Math.min(1, dt * 9);
  }
  /** Gaz coupés un instant pendant un passage de rapport. */
  get gaz() { return this.coupe > 0.12 ? this.charge * 0.25 : this.charge; }
}

/** Un véhicule à faire entendre. `regime` et `gaz` : connus pour un autre joueur, devinés sinon. */
export interface Voisin { cle: object; mecanique: Mecanique; x: number; z: number; vx: number; vz: number; regime?: number; gaz?: number }
/** D'où l'on écoute : place, vitesse et côté droit du regard. */
export interface Oreille { x: number; z: number; vx: number; vz: number; dx: number; dz: number }
/** On n'entend plus le moteur d'un autre au-delà (m). */
export const PORTEE_VOIX = 90;
/** Force d'un moteur selon sa distance : pleine à côté, moitié à huit mètres environ, éteinte au bout de la portée. */
export const forceA = (d: number) => (1 / (1 + (d / 8) ** 1.35)) * (1 - lisse(PORTEE_VOIX * 0.6, PORTEE_VOIX, d));
/** Effet d'un véhicule qui s'approche ou s'éloigne sur la hauteur de son moteur. */
export function glissement(o: Oreille, q: { x: number; z: number; vx: number; vz: number }) { const ex = q.x - o.x, ez = q.z - o.z, d = Math.max(1, Math.hypot(ex, ez)); return 340 / (340 + borne(((q.vx - o.vx) * ex + (q.vz - o.vz) * ez) / d, -120, 120)); }
/** Les `n` plus proches. Une voix déjà donnée ne se reprend que pour un véhicule nettement plus présent : sinon elle sauterait de l'un à l'autre. */
export function choisir<T extends { cle: object; x: number; z: number }>(l: readonly T[], o: { x: number; z: number }, n: number, tenus: ReadonlySet<object>): T[] {
  return l.map((q) => ({ q, d: Math.hypot(q.x - o.x, q.z - o.z) })).filter((a) => a.d < PORTEE_VOIX).sort((a, b) => a.d * (tenus.has(a.q.cle) ? 0.7 : 1) - b.d * (tenus.has(b.q.cle) ? 0.7 : 1)).slice(0, n).map((a) => a.q);
}
/** Part du temps du fil du son laissée aux voisins : au-delà, on en fait entendre moins plutôt que de faire grésiller le son. */
export const PART_VOISINS = 0.2;
export const voixPossibles = (voulues: number, cout: number) => Math.min(voulues, Math.floor(PART_VOISINS / Math.max(0.001, cout)));

interface Voix { noeud: AudioWorkletNode; filtre: BiquadFilterNode; corps: BiquadFilterNode; gain: GainNode; cote: StereoPannerNode; cle: object | null; allure: Allure; profil: ProfilMoteur | null; fin: number }
export class VoixVoisins {
  private voix: Voix[] = []; private cout = 0; private c: AudioContext; private vers: AudioNode;
  /** Nombre de moteurs entendus en ce moment. */ actives = 0;
  constructor(c: AudioContext, vers: AudioNode) { this.c = c; this.vers = vers; }
  private creer(): Voix {
    const c = this.c, noeud = new AudioWorkletNode(c, "b3d-voisin", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] }), corps = c.createBiquadFilter(), filtre = c.createBiquadFilter(), gain = c.createGain(), cote = c.createStereoPanner();
    corps.type = "peaking"; corps.Q.value = 0.9; filtre.type = "lowpass"; filtre.Q.value = 0.5; gain.gain.value = 0;
    // Coût mesuré par la voix elle-même ; la plus chère décide.
    noeud.port.onmessage = (e) => { const q = Number((e.data as { cout?: number }).cout); if (Number.isFinite(q)) this.cout += (q - this.cout) * 0.5; };
    noeud.connect(corps).connect(filtre).connect(gain).connect(cote).connect(this.vers);
    return { noeud, corps, filtre, gain, cote, cle: null, allure: new Allure(), profil: null, fin: 0 };
  }
  /** `voulues` : voix permises par la qualité choisie ; 0 pour tout éteindre. */
  suivre(l: readonly Voisin[], o: Oreille, voulues: number, dt: number) {
    const t = this.c.currentTime, n = voixPossibles(voulues, this.cout), tenus = new Set<object>(); for (const q of this.voix) if (q.cle) tenus.add(q.cle);
    const elus = n ? choisir(l, o, n, tenus) : [], voulus = new Map(elus.map((q) => [q.cle, q]));
    for (const q of this.voix) if (q.cle && !voulus.has(q.cle)) { q.cle = null; q.fin = t + 0.35; q.gain.gain.setTargetAtTime(0, t, 0.07); }
    for (const q of this.voix) if (!q.cle && q.fin && t > q.fin) { q.fin = 0; q.noeud.port.postMessage({ type: "dort", dort: true }); }
    this.actives = elus.length;
    // Une mesure prise pendant un à-coup (chargement) ne condamne pas au silence : sans voix active, on retente peu à peu.
    if (!elus.length) this.cout *= Math.exp(-dt / 15);
    for (const e of elus) {
      let q = this.voix.find((w) => w.cle === e.cle); const m = e.mecanique, p = m.profil;
      if (!q) {
        q = this.voix.find((w) => !w.cle && !w.fin); if (!q) { if (this.voix.length >= voulues + 2) continue; this.voix.push((q = this.creer())); }
        q.cle = e.cle; q.allure = new Allure(); if (q.profil !== p) { q.profil = p; q.noeud.port.postMessage({ type: "profil", profil: p }); q.corps.frequency.value = p.bodyHz; q.corps.gain.value = p.bodyDb; }
        q.noeud.port.postMessage({ type: "dort", dort: false });
      }
      const a = q.allure, ex = e.x - o.x, ez = e.z - o.z, d = Math.hypot(ex, ez); let tours: number, gaz: number;
      a.pas(m, Math.hypot(e.vx, e.vz), dt); if (e.regime !== undefined) { tours = e.regime; gaz = e.gaz ?? 0; } else { tours = a.tours; gaz = a.gaz; }
      q.noeud.port.postMessage({ type: "etat", rpm: tours * glissement(o, e), charge: gaz, rupteur: m.rupteur, vitesse: Math.hypot(e.vx, e.vz), decel: a.decel });
      const r = borne(tours / m.rupteur, 0, 1.1), coupure = (p.cutoffBase + (p.cutoffMax - p.cutoffBase) * (0.28 * r + 0.72 * gaz * (0.45 + 0.55 * r))) * Math.exp(-d / 70);
      q.filtre.frequency.setTargetAtTime(borne(coupure, 260, 5000), t, 0.08);
      q.gain.gain.setTargetAtTime(0.62 * forceA(d) * presence(p, tours, m.ralenti), t, 0.07);
      q.cote.pan.setTargetAtTime(borne(((ex * o.dx + ez * o.dz) / Math.max(4, d)) * 0.8, -0.8, 0.8), t, 0.07);
    }
  }
}
