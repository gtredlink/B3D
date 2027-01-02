// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Multijoueur : la circulation, la même pour tous. L'hôte seul la calcule et en envoie l'état ; les autres la prolongent à l'horloge commune, comme les voitures des joueurs.
 * Rien ici ne connaît la carte : une circulation qui sait se refléter (`Convoi`) suffit, sur circuit comme sur route ouverte.
 * Sur route ouverte, l'hôte ne connaît que les routes autour de lui : qui s'éloigne (`LOIN_CONVOI`) calcule sa propre circulation, puis retrouve celle de tous en revenant.
 * Si l'hôte se tait, chacun reprend le calcul là où il en était : personne ne voit la circulation s'arrêter, et le nouvel hôte la tient déjà.
 */
import { heurter, type Contact2D, type Corps } from "../physique/collisions.ts";
import type { Dehors } from "../constatPnj.ts";
import { LIMBES, NB_TEINTES, tientDebout, TYPES, type Usager } from "../trafic.ts";
import { VehiculeDistant } from "./distant.ts";
import type { EtatVehicule } from "./etat.ts";
import type { Mobile } from "./partie.ts";

/** Ce que la circulation doit savoir faire pour être partagée. */
export interface Convoi {
  usagers: Usager[];
  /** Vrai : posée par le réseau, elle ne se calcule plus. */ miroir: boolean;
  /** Vrai : les autres joueurs comptent autant que le nôtre pour placer les pilotes. */ partage: boolean;
  /** Ce type peut-il rouler ici ? */ admet(type: number): boolean;
  /** `n` véhicules sans pilote, du type et de la teinte demandés. Rend vrai s'il a fallu en changer. */ refleter(l: readonly { type: number; teinte: number }[]): boolean;
  /** Un pilote se remet au volant de chacun, là où il est. */ reprendre(): void;
  liberer(o: Usager): void;
  toucher?(o: Usager, vn: number, c?: Contact2D): boolean;
}
export interface PiloteVu { type: number; teinte: number; x: number; y: number; z: number; cap: number; vx: number; vz: number; w: number; ax: number; az: number; drapeaux: number; /** Chocs venus des joueurs et déjà vécus par l'hôte, modulo 256. */ chocs: number; /** Nombre de bosses sur sa tôle. */ bosses: number; /** Conducteur descendu après un petit choc. */ dehors?: Dehors }
/** Choc d'un joueur avec un pilote : sa place dans le convoi, et la situation juste avant. */
export interface ChocPilote { k: number; px: number; pz: number; nx: number; nz: number; vn: number; t: number; lui: Mobile; moi: Mobile }

/** Bosse d'un pilote, dans son propre repère : place, direction du coup, et vitesse encaissée (m/s). `quand` : arrivée ici, pour ne pas rejouer les débris d'un vieux choc. */
export interface Coup { x: number; z: number; nx: number; nz: number; vn: number; quand?: number }
/** Bosses gardées par pilote, et temps (ms) laissé aux messages en route avant de juger deux listes différentes. */
export const COUPS_MAX = 16, DELAI_COUPS = 1000;

/** Une bosse annoncée doit tenir sur ce véhicule. `e` : état du joueur qui l'annonce, à portée et assez rapide pour l'avoir faite ; `null` : l'hôte, qui parle aussi pour les pilotes entre eux. */
export function coupPlausible(c: Coup, o: Pick<Usager, "x" | "z" | "vx" | "vz" | "vit" | "dl" | "dL">, e: Pick<EtatVehicule, "x" | "z" | "vx" | "vz"> | null | undefined): boolean {
  const n = Math.hypot(c.nx, c.nz); if (n < 0.9 || n > 1.1 || Math.abs(c.x) > o.dl + 1 || Math.abs(c.z) > o.dL + 1 || e === undefined) return false; if (!e) return true;
  // Le choc a déjà pu changer leurs vitesses : la somme des deux, et une marge.
  const v = Math.hypot(e.vx, e.vz), u = Math.max(o.vit, Math.hypot(o.vx, o.vz)); return Math.hypot(e.x - o.x, e.z - o.z) < 15 + v && c.vn < v + u + 15;
}

export const GENRE_CONVOI = 4, PILOTES_MAX = 44;
/** Un envoi toutes les tant de ms, et silence (ms) au bout duquel chacun calcule pour soi. */
export const CADENCE_CONVOI = 66, SILENCE_CONVOI = 350;
/** Distance à l'hôte (m) au-delà de laquelle sa circulation ne nous concerne plus, et celle où on la retrouve. */
export const LOIN_CONVOI = 1250, PRES_CONVOI = 950;
/** Conducteurs à pied : à la suite des véhicules, leur nombre dans l'octet 2. */
const POSES = ["marche", "penche", "parle"] as const;
const TETE = 12, UN = 30, PIETON = 8, PIETONS_MAX = 8, F = { freine: 1, libre: 2, gauche: 4, droite: 8, detresse: 16, dort: 32, pont: 64 } as const;
const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), ent = (v: number, k: number) => Math.round(borne(v * k, -32767, 32767)), tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function ecrireConvoi(t: number, l: readonly PiloteVu[]): ArrayBuffer {
  const n = Math.min(l.length, PILOTES_MAX), gens = l.slice(0, n).flatMap((q, k) => (q.dehors ? [{ k, q, p: q.dehors }] : [])).slice(0, PIETONS_MAX), b = new ArrayBuffer(TETE + n * UN + gens.length * PIETON), d = new DataView(b); d.setUint8(0, GENRE_CONVOI); d.setUint8(2, gens.length); d.setUint8(1, n); d.setFloat64(4, t, true);
  for (let k = 0; k < n; k++) {
    const q = l[k], o = TETE + k * UN; d.setUint8(o, q.drapeaux); d.setUint8(o + 1, q.chocs & 255); d.setUint16(o + 2, q.type, true); d.setFloat32(o + 4, q.x, true); d.setFloat32(o + 8, q.z, true); d.setInt16(o + 28, ent(q.y / 4, 1), true); d.setInt16(o + 12, ent(q.y - Math.round(q.y / 4) * 4, 4096), true); d.setInt16(o + 14, ent(tourner(q.cap), 1e4), true);
    d.setInt16(o + 16, ent(q.vx, 200), true); d.setInt16(o + 18, ent(q.vz, 200), true); d.setInt16(o + 20, ent(q.w, 1500), true); d.setInt16(o + 22, ent(q.ax, 800), true); d.setInt16(o + 24, ent(q.az, 800), true); d.setUint8(o + 26, q.teinte); d.setUint8(o + 27, q.bosses);
  }
  gens.forEach(({ k, q, p }, i) => { const o = TETE + n * UN + i * PIETON; d.setUint8(o, k); d.setUint8(o + 1, POSES.indexOf(p.pose) | (p.tour > 0 ? 4 : 0)); d.setInt16(o + 2, ent(p.x - q.x, 1000), true); d.setInt16(o + 4, ent(p.z - q.z, 1000), true); d.setInt16(o + 6, ent(tourner(p.cap), 1e4), true); });
  return b;
}
/** Rien n'est cru sur parole : taille, types connus et bornes, sinon `null`. */
export function lireConvoi(b: ArrayBuffer): { t: number; l: PiloteVu[] } | null {
  if (b.byteLength < TETE) return null; const d = new DataView(b), n = d.getUint8(1), t = d.getFloat64(4, true); if (d.getUint8(0) !== GENRE_CONVOI || n > PILOTES_MAX || d.getUint8(2) > PIETONS_MAX || b.byteLength !== TETE + n * UN + d.getUint8(2) * PIETON || !Number.isFinite(t)) return null;
  const l: PiloteVu[] = [];
  for (let k = 0; k < n; k++) {
    const o = TETE + k * UN, i = (p: number, e: number) => d.getInt16(o + p, true) / e, q: PiloteVu = { drapeaux: d.getUint8(o), chocs: d.getUint8(o + 1), bosses: d.getUint8(o + 27), type: d.getUint16(o + 2, true), x: d.getFloat32(o + 4, true), z: d.getFloat32(o + 8, true), y: i(28, 1) * 4 + i(12, 4096), cap: i(14, 1e4), vx: i(16, 200), vz: i(18, 200), w: i(20, 1500), ax: i(22, 800), az: i(24, 800), teinte: d.getUint8(o + 26) };
    if (q.drapeaux & F.dort) { q.x = LIMBES + k * 60; q.z = LIMBES; q.vx = q.vz = q.w = q.ax = q.az = 0; l.push(q); continue; } // il attend hors du monde
    if (!(Math.abs(q.x) < 3e4) || !(Math.abs(q.z) < 3e4) || !TYPES[q.type] || q.teinte >= NB_TEINTES) return null; const a = Math.hypot(q.ax, q.az); if (a > 30) { q.ax *= 30 / a; q.az *= 30 / a; } l.push(q);
  }
  for (let i = 0; i < d.getUint8(2); i++) { const o = TETE + n * UN + i * PIETON, q = l[d.getUint8(o)], v = d.getUint8(o + 1), pose = POSES[v & 3]; if (!q || !pose) return null; q.dehors = { x: q.x + d.getInt16(o + 2, true) / 1000, z: q.z + d.getInt16(o + 4, true) / 1000, cap: d.getInt16(o + 6, true) / 1e4, vit: 0, pose, tour: v & 4 ? 1 : -1 }; }
  return { t, l };
}

export class ConvoiPartage {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Notre copie suit-elle l'hôte en ce moment ? */ suit = false;
  /** Âge moyen des nouvelles (ms). */ get retard() { return this.vus[0]?.d.retard ?? 0; }
  private c: Convoi | null = null; private vus: { d: VehiculeDistant; chocs: number }[] = []; private dernier = -1e9; private envoi = -1e9; private avant: { vx: number; vz: number; ax: number; az: number; t: number }[] = []; private recus: number[] = [];
  /**
   * Tôle de chaque pilote, la même chez tous : qui provoque un choc l'annonce, l'hôte annonce ceux des pilotes entre eux. Le nombre de bosses voyage avec les positions :
   * un écart qui dure fait redemander la liste, et un nouveau venu reçoit ainsi les dégâts d'avant son arrivée.
   */
  private toles: Coup[][] = []; private touche: number[] = []; private ecart = 0; private signature = "";
  coups(k: number): readonly Coup[] { return this.toles[k] ?? []; }
  noter(k: number, c: Coup, t: number) { const l = (this.toles[k] ??= []); this.touche[k] = t; if (l.length >= COUPS_MAX) this.toles[k] = [...l.slice(1), { ...c, quand: t }]; else l.push({ ...c, quand: t }); }
  toutes(): Coup[][] { return Array.from({ length: this.c?.usagers.length ?? 0 }, (_, k) => this.toles[k] ?? []); }
  /** Liste entière reçue de l'hôte. Une tôle déjà pareille n'est pas refaite. */
  adopter(l: Coup[][]) { this.ecart = 0; l.forEach((q, k) => { const a = this.toles[k] ?? []; if (a.length !== q.length || a.some((c, i) => c.x !== q[i].x || c.z !== q[i].z || c.vn !== q[i].vn)) this.toles[k] = q; }); }
  /** Chez qui suit l'hôte : vrai s'il faut lui redemander la liste. */
  manque(t: number): boolean { if (!this.suit || !this.ecart || t - this.ecart < DELAI_COUPS) return false; this.ecart = t; return true; }
  private comparer(l: readonly PiloteVu[], t: number) {
    let faux = false; l.forEach((q, k) => { const n = this.toles[k]?.length ?? 0; if (n === q.bosses || t - (this.touche[k] ?? -1e9) < DELAI_COUPS) return; if (q.bosses === 0) this.toles[k] = []; else faux = true; });
    this.ecart = faux ? this.ecart || t : 0;
  }
  /** Circulation à partager ; `null` : aucune. */
  brancher(c: Convoi | null) { if (c === this.c) return; if (this.c) { this.c.partage = false; if (this.c.miroir) this.c.reprendre(); } this.c = c; this.oublier(); if (c) c.partage = true; }
  oublier() { this.vus = []; this.suit = false; this.dernier = -1e9; this.avant = []; this.recus = []; this.toles = []; this.touche = []; this.ecart = 0; this.signature = ""; }

  // --- Chez l'hôte
  /** État à envoyer, à l'instant `t` de l'horloge commune ; `null` si le précédent est encore frais. */
  relever(t: number): ArrayBuffer | null {
    const c = this.c; if (!c || !c.usagers.length) return null; if (c.miroir) { c.reprendre(); this.vus = []; } this.suit = false;
    const l = c.usagers.slice(0, PILOTES_MAX), du = t - this.envoi >= CADENCE_CONVOI || t < this.envoi - 1000;
    // L'accélération se mesure à chaque image, moyennée sur quelques centièmes.
    l.forEach((o, k) => { const m = this.avant[k], dt = m ? (t - m.t) / 1000 : 0, ok = m && dt > 0 && dt < 0.25, f = 1 - Math.exp(-dt / 0.05); let ax = ok ? m.ax + ((o.vx - m.vx) / dt - m.ax) * f : 0, az = ok ? m.az + ((o.vz - m.vz) / dt - m.az) * f : 0; if (Math.hypot(ax, az) > 25) ax = az = 0; if (!m || dt > 0) this.avant[k] = { vx: o.vx, vz: o.vz, ax, az, t }; });
    if (!du) return null; this.envoi = t;
    // Autres véhicules : tôles neuves. Reparti au volant : son véhicule est remplacé, comme en solo.
    const s = l.map((o) => `${o.type}.${o.teinte}`).join(); if (s !== this.signature) { if (this.signature) this.toles = []; this.signature = s; }
    l.forEach((o, k) => { if (this.toles[k]?.length && o.libre === 0 && !o.cabosse && !o.vol && t - this.touche[k] > DELAI_COUPS) this.toles[k] = []; });
    return ecrireConvoi(t, l.map((o, k) => ({ type: o.type, teinte: o.teinte, x: o.x, y: o.y ?? 0, z: o.z, cap: o.cap, vx: o.vx, vz: o.vz, w: o.w, ax: this.avant[k].ax, az: this.avant[k].az, chocs: this.recus[k] ?? 0, bosses: this.toles[k]?.length ?? 0, dehors: o.dehors, drapeaux: (Math.abs(o.x) > LIMBES / 2 ? F.dort : 0) | (o.pont ? F.pont : 0) | (o.freine ? F.freine : 0) | (o.libre > 0 ? F.libre : 0) | (o.clignotant < 0 ? F.gauche : o.clignotant > 0 ? F.droite : 0) | (o.detresse ? F.detresse : 0) })));
  }
  /** Un joueur a heurté un pilote : l'hôte refait le choc avec les vitesses décrites et en garde l'effet. */
  encaisser(q: ChocPilote, autre: Pick<Corps, "m" | "I" | "dl" | "dL" | "coin">, t: number): boolean {
    const o = this.c && !this.c.miroir ? this.c.usagers[q.k] : undefined; if (!o || Math.hypot(o.x - q.moi.x, o.z - q.moi.z) > 12 + Math.hypot(o.vx, o.vz) * 0.5) return false;
    const moi: Corps = { m: o.m, I: o.I, dl: o.dl, dL: o.dL, ...q.moi }, lui: Corps = { ...autre, ...q.lui }; const vn = heurter(moi, lui, { px: q.px, pz: q.pz, nx: q.nx, nz: q.nz, prof: 0 });
    const dvx = moi.vx - q.moi.vx, dvz = moi.vz - q.moi.vz, r = borne((t - q.t) / 1000, 0, 0.4); o.vx += dvx; o.vz += dvz; if (!this.c!.toucher?.(o, vn, { ...q, prof: 0 }) && !tientDebout(o, vn)) this.c!.liberer(o); o.w += moi.w - q.moi.w; o.x += dvx * r; o.z += dvz * r; this.recus[q.k] = ((this.recus[q.k] ?? 0) + 1) & 255; return true;
  }

  // --- Chez les autres
  /** `loin` : distance de l'hôte (m), sur route ouverte. */
  recevoir(m: { t: number; l: PiloteVu[] }, t: number, loin = 0): boolean {
    const c = this.c; if (!c || loin > (this.suit ? LOIN_CONVOI : PRES_CONVOI) || m.l.some((q) => !c.admet(q.type)) || m.t > t + 500 || m.t < t - 2000 || m.t <= this.dernier) return false; this.dernier = m.t;
    const change = c.refleter(m.l); if (change) { this.toles = []; this.touche = []; } this.signature = m.l.map((o) => `${o.type}.${o.teinte}`).join(); this.comparer(m.l, t);
    const neuf = change || this.vus.length !== m.l.length || !c.miroir; c.miroir = this.suit = true;
    if (neuf) this.vus = c.usagers.map((o) => ({ d: new VehiculeDistant({ m: o.m, I: o.I, dl: o.dl, dL: o.dL }, o as Usager & { y: number }), chocs: -1 }));
    m.l.forEach((q, k) => {
      const v = this.vus[k], o = c.usagers[k], saut = v.d.etat && Math.hypot(v.d.etat.x - q.x, v.d.etat.z - q.z) > 60; if (saut) { o.cabosse = undefined; v.d = new VehiculeDistant({ m: o.m, I: o.I, dl: o.dl, dL: o.dL }, o as Usager & { y: number }); }
      if (v.chocs !== q.chocs) { v.d.vecu(); v.chocs = q.chocs; } // l'hôte a vécu notre choc : son état le contient
      const e: EtatVehicule = { t: m.t, x: q.x, y: q.y, z: q.z, cap: q.cap, tangage: 0, roulis: 0, vx: q.vx, vz: q.vz, w: q.w, ax: q.ax, az: q.az, braquage: 0, regime: 0, gaz: 0, tour: 0, drapeaux: 0 };
      v.d.recevoir(e, t, 400);
      const libre = (q.drapeaux & F.libre) !== 0; if (libre) o.libre = Math.max(o.libre, 0.7); else if (!v.d.pousse) o.libre = 0;
      o.freine = (q.drapeaux & F.freine) !== 0; o.clignotant = q.drapeaux & F.gauche ? -1 : q.drapeaux & F.droite ? 1 : 0; o.detresse = (q.drapeaux & F.detresse) !== 0; o.pont = (q.drapeaux & F.pont) !== 0; o.dehors = q.dehors;
    });
    return change;
  }
  /** Pose les pilotes à l'instant `t`. `x`, `z`, `rayon` : seulement ceux qui sont autour, entre deux images. */
  poser(t: number, dt: number, x = 0, z = 0, rayon = Infinity) {
    const c = this.c; if (!c || !this.suit) return;
    if (t - this.dernier > SILENCE_CONVOI) { this.suit = false; this.vus = []; c.reprendre(); return; }
    this.vus.forEach(({ d }, k) => {
      const o = c.usagers[k]; if (rayon < Infinity && Math.abs(o.x - x) + Math.abs(o.z - z) > rayon) return; const y = o.y; d.avancer(t); if (o.y === undefined) o.y = y;
      o.vit = o.libre ? 0 : Math.hypot(o.vx, o.vz); if (dt > 0) { o.tour += (o.vit * dt) / 0.32; o.braquage = o.vit > 1 ? borne(Math.atan((o.w / o.vit) * o.dL * 1.25), -0.5, 0.5) : 0; }
    });
  }
  /** Après le calcul des chocs : garde la poussée donnée aux pilotes en attendant l'hôte, et rend le choc à annoncer. */
  releverChocs(t: number, info: { usager?: Usager; px: number; pz: number; nx: number; nz: number; vn: number } | null, mien: Corps, x: number, z: number): ChocPilote | null {
    const c = this.c; if (!c || !this.suit) return null; let r: ChocPilote | null = null;
    this.vus.forEach(({ d }, k) => {
      const o = c.usagers[k]; if (Math.abs(o.x - x) + Math.abs(o.z - z) > 40) return; const e = d.releverPoussee(t); if (!e || info?.usager !== o || info.vn < 0.6 || !d.noterChoc(t)) return;
      r = { k, px: info.px, pz: info.pz, nx: -info.nx, nz: -info.nz, vn: info.vn, t, moi: e, lui: { x: mien.x, z: mien.z, cap: mien.cap, vx: mien.vx, vz: mien.vz, w: mien.w } };
    });
    return r;
  }
}
