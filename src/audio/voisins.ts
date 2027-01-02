// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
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
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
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
/** On n'entend plus un moteur ordinaire au-delà (m) ; un moteur puissant ou à échappement libre porte jusqu'à `PORTEE_FORTE`. */
export const PORTEE_VOIX = 90, PORTEE_FORTE = 260;
/** De 0, moteur discret, à 1, échappement libre ou grosse puissance. */
export const eclat = (m: Mecanique) => m.electrique ? 0 : Math.max(borne(m.profil.pop ?? 0, 0, 1), lisse(9e4, 3.2e5, m.puissance));
/** `ampleur` : part de la portée longue que l'appareil peut tenir (`ampleurDe`). */
export const porteeDe = (m?: Mecanique, ampleur = 1) => PORTEE_VOIX + (PORTEE_FORTE - PORTEE_VOIX) * ampleur * (m ? eclat(m) : 0);
/** Plus l'appareil suit de voix, plus les gros moteurs portent : la moitié pour deux voix, tout dès cinq. */
export const ampleurDe = (voix: number) => borne(0.5 + (voix - 2) / 6, 0.5, 1);
/** De −1, il vient vers nous, à 1, il s'éloigne et nous montre son échappement. */
export function dosTourne(o: Oreille, q: { x: number; z: number; vx: number; vz: number }) { const ex = q.x - o.x, ez = q.z - o.z, w = Math.hypot(q.vx, q.vz); return (q.vx * ex + q.vz * ez) / (Math.max(1, Math.hypot(ex, ez)) * Math.max(3, w)); }
/** Force d'un moteur selon sa distance : pleine à côté, moitié à huit mètres (dix-huit pour un moteur qui porte), éteinte au bout de la portée. */
export const forceA = (d: number, fort = 0, ampleur = 1) => { const bout = PORTEE_VOIX + (PORTEE_FORTE - PORTEE_VOIX) * fort * ampleur; return (1 / (1 + (d / (8 + 10 * fort)) ** 1.35)) * (1 - lisse(bout * 0.6, bout, d)); };
/** Effet d'un véhicule qui s'approche ou s'éloigne sur la hauteur de son moteur. */
export function glissement(o: Oreille, q: { x: number; z: number; vx: number; vz: number }) { const ex = q.x - o.x, ez = q.z - o.z, d = Math.max(1, Math.hypot(ex, ez)); return 340 / (340 + borne(((q.vx - o.vx) * ex + (q.vz - o.vz) * ez) / d, -120, 120)); }
/** Au-delà de cinq voix, seulement les véhicules vraiment autour de nous (m). */
export const ENTOURAGE = 30, AU_LOIN = 5;
/** Souffle commun de la circulation, pneus et moteurs confondus : discret sous une vraie voix, il prend le relais en fondu quand elle s'éloigne, puis s'éteint vers 150 m. */
export function souffleA(d: number, vit: number, voix: boolean, fort = 0) {
  const releve = voix ? 0.4 + 0.6 * lisse(ENTOURAGE, ENTOURAGE + 40 + 90 * fort, d) : 1;
  return (1 / (1 + (d / 14) ** 2)) * (1 - lisse(90, 150, d)) * (0.08 + vit * 0.02) * releve;
}
/** Les `n` plus proches. Une voix déjà donnée ne se reprend que pour un véhicule nettement plus présent : sinon elle sauterait de l'un à l'autre. */
export function choisir<T extends { cle: object; x: number; z: number; mecanique?: Mecanique }>(l: readonly T[], o: { x: number; z: number }, n: number, tenus: ReadonlySet<object>, ampleur = 1): T[] {
  return l.map((q) => ({ q, d: Math.hypot(q.x - o.x, q.z - o.z) })).filter((a) => a.d < porteeDe(a.q.mecanique, ampleur)).sort((a, b) => a.d * (tenus.has(a.q.cle) ? 0.7 : 1) - b.d * (tenus.has(b.q.cle) ? 0.7 : 1)).filter((a, i) => i < AU_LOIN || a.d < ENTOURAGE * (tenus.has(a.q.cle) ? 1.2 : 1)).slice(0, n).map((a) => a.q);
}
/** Part du temps du fil du son laissée aux voisins : au-delà, on en fait entendre moins plutôt que de faire grésiller le son. */
export const PART_VOISINS = 0.2;
/** Images par seconde : sous `BAS` pendant 2 s, une voix de moins ; au-dessus de `HAUT` pendant 8 s, une de plus. */
export const FLUIDITE = { bas: 35, haut: 38, retire: 2, rend: 8 };
/** Voix laissées aux autres moteurs selon la fluidité : l'image et la conduite passent d'abord. Il en reste toujours une. */
export class MargeVoix {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private moins = 0; private t = 0;
  suivre(voulues: number, ips: number, dt: number): number {
    this.moins = Math.min(this.moins, Math.max(0, voulues - 1));
    if (ips < FLUIDITE.bas) { this.t = Math.min(0, this.t) - dt; if (this.t < -FLUIDITE.retire) { this.t = 0; if (this.moins < voulues - 1) this.moins++; } }
    else if (ips > FLUIDITE.haut) { this.t = Math.max(0, this.t) + dt; if (this.t > FLUIDITE.rend) { this.t = 0; if (this.moins) this.moins--; } }
    else this.t = 0;
    return voulues - this.moins;
  }
}
export const voixPossibles = (voulues: number, cout: number) => Math.min(voulues, Math.floor(PART_VOISINS / Math.max(0.001, cout)));

/** Coût d'une voix tant qu'on ne l'a pas mesuré : cinq voix au plus. */
export const COUT_SUPPOSE = 0.04;
/** Coût retenu : le plus bas des dernières mesures. Un à-coup de la machine en gonfle une, pas plusieurs de suite ; une machine vraiment lente les gonfle toutes. */
export const coutRetenu = (mesures: readonly number[]) => (mesures.length ? Math.min(...mesures.slice(-3)) : COUT_SUPPOSE);

interface Voix { noeud: AudioWorkletNode; filtre: BiquadFilterNode; corps: BiquadFilterNode; gain: GainNode; cote: StereoPannerNode; cle: object | null; allure: Allure; profil: ProfilMoteur | null; fin: number; /** Temps restant de son entrée en fondu (s). */ neuf: number }
export class VoixVoisins {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private voix: Voix[] = []; private mesures: number[] = []; private attend = 0; private c: AudioContext; private vers: AudioNode;
  /** Nombre de moteurs entendus en ce moment. */ actives = 0; /** Force du souffle commun à cet instant. */ souffle = 0; /** Effet Doppler de ce souffle : celui du véhicule qui y domine. */ pente = 1; private ampleur = 0.5;
  constructor(c: AudioContext, vers: AudioNode) { this.c = c; this.vers = vers; }
  private creer(): Voix {
    const c = this.c, noeud = new AudioWorkletNode(c, "b3d-voisin", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] }), corps = c.createBiquadFilter(), filtre = c.createBiquadFilter(), gain = c.createGain(), cote = c.createStereoPanner();
    corps.type = "peaking"; corps.Q.value = 0.9; filtre.type = "lowpass"; filtre.Q.value = 0.5; gain.gain.value = 0;
    // Coût mesuré par la voix elle-même.
    noeud.port.onmessage = (e) => { const q = Number((e.data as { cout?: number }).cout); if (Number.isFinite(q)) this.mesures = [...this.mesures.slice(-2), q]; };
    noeud.connect(corps).connect(filtre).connect(gain).connect(cote).connect(this.vers);
    return { noeud, corps, filtre, gain, cote, cle: null, allure: new Allure(), profil: null, fin: 0, neuf: 0 };
  }
  /** À appeler quand le son est coupé (menu, chargement) : les voix se créent et tournent une seconde à vide, une à la fois. Créées au passage d'une voiture, elles coupaient le son un instant. */
  preparer(n: number, dt: number) {
    this.attend -= dt; if (this.voix.length >= n || this.attend > 0) return; this.attend = 0.25;
    const q = this.creer(); this.voix.push(q); q.fin = this.c.currentTime + 1; q.noeud.port.postMessage({ type: "dort", dort: false });
  }
  /** `voulues` : voix permises par la qualité choisie ; 0 pour tout éteindre. */
  suivre(l: readonly Voisin[], o: Oreille, voulues: number, dt: number) {
    const t = this.c.currentTime, n = voixPossibles(voulues, coutRetenu(this.mesures)), tenus = new Set<object>(); for (const q of this.voix) if (q.cle) tenus.add(q.cle);
    this.ampleur += (ampleurDe(n) - this.ampleur) * Math.min(1, dt); // la portée glisse, sans saut
    const elus = n ? choisir(l, o, n, tenus, this.ampleur) : [], voulus = new Map(elus.map((q) => [q.cle, q]));
    for (const q of this.voix) if (q.cle && !voulus.has(q.cle)) { q.cle = null; q.fin = t + 1.2; q.gain.gain.setTargetAtTime(0, t, 0.25); }
    for (const q of this.voix) if (!q.cle && q.fin && t > q.fin) { q.fin = 0; q.noeud.port.postMessage({ type: "dort", dort: true }); }
    this.actives = elus.length;
    this.souffle = 0; for (const q of l) { const f = souffleA(Math.hypot(q.x - o.x, q.z - o.z), Math.hypot(q.vx, q.vz), voulus.has(q.cle), eclat(q.mecanique)); if (f > this.souffle) { this.souffle = f; this.pente = glissement(o, q); } }
    // Beaucoup de moteurs à la fois : leur somme ne dépasse pas celle d'un seul tout près.
    const somme = Math.hypot(...elus.map((e) => forceA(Math.hypot(e.x - o.x, e.z - o.z), eclat(e.mecanique), this.ampleur))), partage = 1 / Math.max(1, somme);
    // Sans voix active, plus aucune mesure n'arrive : on retente peu à peu.
    if (!elus.length && this.mesures.length) this.mesures = this.mesures.map((m) => m * Math.exp(-dt / 15));
    for (const e of elus) {
      let q = this.voix.find((w) => w.cle === e.cle); const m = e.mecanique, p = m.profil;
      if (!q) {
        q = this.voix.find((w) => !w.cle && !w.fin); if (!q) { if (this.voix.length >= voulues + 2) continue; this.voix.push((q = this.creer())); }
        q.cle = e.cle; q.neuf = 0.8; q.allure = new Allure(); if (q.profil !== p) { q.profil = p; q.noeud.port.postMessage({ type: "profil", profil: p }); q.corps.frequency.value = p.bodyHz; q.corps.gain.value = p.bodyDb; }
        q.noeud.port.postMessage({ type: "dort", dort: false });
      }
      q.neuf -= dt; const a = q.allure, ex = e.x - o.x, ez = e.z - o.z, d = Math.hypot(ex, ez); let tours: number, gaz: number;
      a.pas(m, Math.hypot(e.vx, e.vz), dt); if (e.regime !== undefined) { tours = e.regime; gaz = e.gaz ?? 0; } else { tours = a.tours; gaz = a.gaz; }
      q.noeud.port.postMessage({ type: "etat", t: performance.now() / 1000, rpm: tours * glissement(o, e), charge: gaz, rupteur: m.rupteur, vitesse: Math.hypot(e.vx, e.vz), decel: a.decel });
      const fort = eclat(m), dos = dosTourne(o, e), r = borne(tours / m.rupteur, 0, 1.1), coupure = (p.cutoffBase + (p.cutoffMax - p.cutoffBase) * (0.28 * r + 0.72 * gaz * (0.45 + 0.55 * r))) * Math.exp(-d / (70 + 90 * fort)) * (1 + 0.35 * dos);
      q.filtre.frequency.setTargetAtTime(borne(coupure, 260, 5000), t, 0.08);
      q.gain.gain.setTargetAtTime(0.62 * partage * forceA(d, fort, this.ampleur) * (1 + 0.25 * dos) * presence(p, tours, m.ralenti), t, q.neuf > 0 ? 0.25 : 0.07);
      q.cote.pan.setTargetAtTime(borne(((ex * o.dx + ez * o.dz) / Math.max(4, d)) * 0.8, -0.8, 0.8), t, 0.07);
    }
  }
}
