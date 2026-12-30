/** Patrouille de police : postée au bord de la route, elle intercepte un excès de vitesse. Logique pure, sans rendu. */
import type { Poste } from "./carte/radars.ts";
import { franchit } from "./carte/radars.ts";
import type { Faute } from "./codeRoute.ts";
import { sanctionner, vitesseRetenue } from "./permis.ts";

export type EtatPatrouille = "loin" | "poste" | "poursuite" | "controle" | "attente" | "repart";
export type EvenementPolice = "ordre" | "refus" | "perdu" | "fenetre" | "bouge";
export interface Joueur { x: number; z: number; y: number; /** m/s */ vitesse: number }
/** Seuil d'interception, km/h retenus : les agents laissent passer les petits écarts, que les radars relèvent. */
export const SEUIL = 10;
const PAS = 2, DERRIERE = 9, V_MAX = 64, LAISSER = 30, POURSUITE = 90, PERDU = 600, VUE = 110;

export class Patrouille {
  etat: EtatPatrouille = "loin"; poste: Poste | null = null;
  x = 0; z = 0; cap = 0; vit = 0; tour = 0; freine = false;
  /** Vitesse relevée et limite du lieu, km/h. */
  mesure = 0; limite = 0; refus = false;
  /** Fautes vues par les agents, en plus de la vitesse. */
  fautes: Faute[] = [];
  /** Mètres à rouler avant qu'un nouveau contrôle s'installe. */
  avant: number;
  evenements: EvenementPolice[] = [];
  private trace: { x: number; z: number; s: number }[] = []; private s = 0; private S = 0; private ecart = 0; private lat = 0; private depart = 0;
  /** Où le joueur s'est arrêté, et sa vitesse : le contrôle ne se fait que véhicule immobile. */
  private ax = 0; private az = 0; private vj = 0; private arrete = false;
  private ordre = -1; private fuite = 0; private t = 0; private immobile = 0; private px = NaN; private pz = 0;
  private alea: () => number;
  /** Fréquence des contrôles : 1 d'origine, 2 deux fois plus souvent. */
  frequence = 1;
  constructor(alea: () => number = Math.random) { this.alea = alea; this.avant = 1500 + 3000 * alea(); }

  get visible() { return this.etat !== "loin"; }
  /** Contrôle en cours : le véhicule reste freiné tant que le joueur n'accélère pas franchement. */
  get retient() { return this.etat === "controle" || this.etat === "attente"; }
  get gyro() { return this.etat === "poursuite" || this.etat === "controle" || this.etat === "attente"; }
  get sirene() { return this.etat === "poursuite" && this.vit > 6; }
  /** Sur la chaussée ou tout près : la circulation doit la voir. */
  get surRoute() { return this.visible && this.etat !== "poste"; }
  private finir() { this.etat = "loin"; this.poste = null; this.vit = 0; this.avant = 4000 + 5000 * this.alea(); this.trace.length = 0; }
  /** Téléportation, changement de monde, option coupée : plus de patrouille. */
  annuler() { if (this.visible) this.finir(); this.px = NaN; this.evenements.length = 0; }
  poser(p: Poste) { this.etat = "poste"; this.poste = p; this.x = p.px; this.z = p.pz; this.cap = Math.atan2(p.tx, -p.tz); this.vit = 0; this.refus = false; this.fautes = []; this.ordre = -1; this.freine = this.arrete = false; }
  /** Une faute commise à portée de vue des agents. Déjà passés devant eux, ils partent aussitôt ; sinon ils attendent que le joueur arrive. */
  temoin(f: Faute, j: Joueur): boolean {
    if ((this.etat !== "poste" && this.etat !== "poursuite") || Math.hypot(j.x - this.x, j.z - this.z) > VUE || this.fautes.includes(f)) return false;
    this.fautes.push(f); const p = this.poste!;
    if (this.etat === "poste" && (j.x - p.x) * p.tx + (j.z - p.z) * p.tz > 0) {
      let k = 0, m = Infinity; this.trace.forEach((q, i) => { const d = Math.hypot(q.x - this.x, q.z - this.z); if (d < m) { m = d; k = i; } });
      const q = this.trace[k]; if (!q || m > 14) { this.fautes.pop(); return false; }
      this.mesure = 0; this.partir(q.s, q);
    }
    return true;
  }
  private partir(s: number, q: { x: number; z: number }) {
    const p = this.poste!; this.etat = "poursuite"; this.s = this.depart = s; this.ecart = (this.x - q.x) * -p.tz + (this.z - q.z) * p.tx; this.fuite = this.immobile = this.t = 0;
  }
  /** Fin de la verbalisation : les agents remontent en voiture. */
  conclure() { if (this.etat === "attente") { this.etat = "repart"; this.t = 0; } }

  /** @param limite limite du lieu, km/h, selon la météo ; @param occupe un usager gêne dans la file, à cette distance devant. */
  pas(dt: number, j: Joueur, limite: (p: Poste) => number, chercher: () => Poste | null, occupe: (x: number, z: number, cap: number) => boolean = () => false) {
    const ax = Number.isNaN(this.px) ? j.x : this.px, az = Number.isNaN(this.px) ? j.z : this.pz, d = Math.hypot(j.x - ax, j.z - az); this.px = j.x; this.pz = j.z; this.vj = j.vitesse;
    if (d > 25) { this.annuler(); return; } // le joueur a changé d'endroit
    const loin = Math.hypot(j.x - this.x, j.z - this.z);
    if (this.etat === "loin") {
      if ((this.avant -= d * this.frequence) > 0) return;
      const p = chercher(); if (p) this.poser(p); else this.avant = 400;
      return;
    }
    if (this.etat === "poste") {
      const p = this.poste!;
      if (loin > 1500) { this.finir(); return; }
      this.suivreTrace(j);
      // Mesuré à l'approche, et retenu au plus fort ; intercepté au passage devant la voiture.
      const l = limite(p), le = (j.x - p.x) * p.tx + (j.z - p.z) * p.tz, la = Math.abs((j.z - p.z) * p.tx - (j.x - p.x) * p.tz), k = j.vitesse * 3.6;
      if (le < -160 || le > 5 || la > p.demi) this.mesure = 0; else if (k > this.mesure) { this.mesure = k; this.limite = l; }
      const vite = Boolean(sanctionner(this.mesure, l)) && vitesseRetenue(this.mesure) - l >= SEUIL;
      if (!franchit(p, ax, az, j.x, j.z, j.y) || (!vite && !this.fautes.length)) return;
      if (!vite) this.mesure = 0;
      this.partir(this.S, j); return;
    }
    if (this.etat === "repart") { this.t += dt; if (loin > 130 || this.t > 90) this.finir(); return; }
    this.suivreTrace(j);
    if (this.etat === "controle" || this.etat === "attente") {
      this.t += dt;
      // Bouger interrompt le contrôle : il reprend du début à l'arrêt suivant. Partir pour de bon, c'est refuser d'obtempérer.
      if (Math.hypot(j.x - this.ax, j.z - this.az) > 2 || j.vitesse > 1.5) { this.etat = "poursuite"; this.s = Math.max(this.s, this.S - 60); this.fuite = this.immobile = 0; this.arrete = true; this.evenements.push("bouge"); }
      return;
    }
    const reste = Math.min(this.S - this.s, loin), vj = j.vitesse;
    const garde = DERRIERE + 0.45 * vj, voulu = reste < garde ? Math.max(0, vj - (garde - reste) * 0.9) : Math.min(V_MAX, Math.sqrt(vj * vj + 8 * (reste - garde)));
    const dv = Math.max(-9 * dt, Math.min((5.5 - this.vit * 0.045) * dt, voulu - this.vit)); this.freine = dv < -1.5 * dt; this.vit = Math.max(0, this.vit + dv);
    this.s = Math.min(this.S, this.s + this.vit * dt); this.tour += this.vit * dt;
    const but = occupe(this.x, this.z, this.cap) ? -2.6 : 0; this.lat += Math.max(-3 * dt, Math.min(3 * dt, but - this.lat)) * Math.min(1, this.vit / 4);
    this.placer(dt);
    if (this.ordre < 0) { this.t += dt; if (reste < 55 && this.vit > 8 || this.t > 6) { this.ordre = 0; this.evenements.push("ordre"); } }
    else if (vj > 8) this.ordre += dt;
    if (!this.refus && (this.ordre > LAISSER || (this.arrete && Math.hypot(j.x - this.ax, j.z - this.az) > 26))) { this.refus = true; this.evenements.push("refus"); }
    if (this.refus) this.fuite += dt;
    if (this.S - this.s > PERDU || this.fuite > POURSUITE) { this.refus = true; this.evenements.push("perdu"); this.finir(); return; }
    this.immobile = vj < 0.6 ? this.immobile + dt : 0;
    if (this.ordre >= 0 && this.immobile > 0.8 && this.vit < 0.4 && reste < 24) { this.etat = "controle"; this.vit = 0; this.t = 0; this.ax = j.x; this.az = j.z; }
  }
  /** L'agent est à la portière : la fenêtre s'ouvre. */
  arriver() { if (this.etat === "controle" && this.vj < 0.6) { this.etat = "attente"; this.evenements.push("fenetre"); } }
  private suivreTrace(j: Joueur) {
    const n = this.trace.at(-1); if (!n) { this.trace.push({ x: j.x, z: j.z, s: this.S }); return; }
    const d = Math.hypot(j.x - n.x, j.z - n.z); if (d < PAS) return;
    this.S += d; this.trace.push({ x: j.x, z: j.z, s: this.S });
    const garde = this.etat === "poste" ? this.S - VUE - 20 : this.s - 20; let k = 0; while (k < this.trace.length - 2 && this.trace[k + 1].s < garde) k++; if (k > 40) this.trace.splice(0, k);
  }
  private placer(dt: number) {
    const T = this.trace; let i = T.length - 2; while (i > 0 && T[i].s > this.s) i--; if (i < 0) return;
    // Visée 3 m devant et 3 m derrière : la voiture tourne sans à-coups d'un point à l'autre.
    const en = (s: number) => { let k = i; while (k < T.length - 2 && T[k + 1].s < s) k++; while (k > 0 && T[k].s > s) k--; const a = T[k], b = T[k + 1], u = Math.max(0, Math.min(1, (s - a.s) / Math.max(1e-6, b.s - a.s))); return [a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u]; };
    const [x, z] = en(this.s), [xa, za] = en(this.s + 3), [xb, zb] = en(this.s - 3), l = Math.hypot(xa - xb, za - zb); if (l < 0.5) return;
    const tx = (xa - xb) / l, tz = (za - zb) / l, u = Math.min(1, (this.s - this.depart) / 35), e = this.ecart * (1 - u * u * (3 - 2 * u)) + this.lat;
    const nx = x - tz * e, nz = z + tx * e, m = Math.hypot(nx - this.x, nz - this.z), vise = m > 0.02 ? Math.atan2(nx - this.x, -(nz - this.z)) : this.cap;
    let ec = vise - this.cap; ec = Math.atan2(Math.sin(ec), Math.cos(ec)); this.cap += Math.max(-1.6 * dt, Math.min(1.6 * dt, ec)) * (Math.abs(ec) > 2 ? 0 : 1); this.x = nx; this.z = nz;
  }
}
