// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Relevé de conduite pour comprendre un comportement étrange : ce que fait le joueur, ce que fait le véhicule, ce que fait chaque pneu.
 * Arrêté par défaut, gardé en mémoire seulement, jamais envoyé : c'est le joueur qui enregistre le fichier. Lecture : `node outils/telemetrie.ts fichier`.
 */
import type { Commandes, Vehicule } from "./physique/vehicule.ts";

/** Colonnes d'une ligne, dans l'ordre. Angles en degrés, vitesses en m/s, usage : 1 au sommet du pneu. Une colonne se rajoute à la fin, jamais au milieu. */
export const COLONNES = [
  "t", "x", "y", "z", "cap", "u", "v", "lacet", "travers", "glisseAr", "roulis", "tangage", "accLong", "accLat", "tours", "rapport", "gaz", "freinAv", "freinAr", "freinMain", "embrayage", "stick", "volant", "poids", "roues", "butee",
  "usageAv", "usageAr", "chargeAvG", "chargeAvD", "chargeArG", "chargeArD", "tempAv", "tempAr", "mu", "abs", "tc", "esp", "ips", "msPhys", "chute",
] as const;
type Colonne = (typeof COLONNES)[number];
/** Relevés par seconde, et durée gardée : au-delà, le plus ancien s'efface. */
export const CADENCE = 25, MINUTES = 30;
const PLACES = CADENCE * 60 * MINUTES, N = COLONNES.length, DEG = 180 / Math.PI, EVENEMENTS_MAX = 600;

export interface Evenement { t: number; quoi: string; detail?: unknown }
export interface Mesure { stick: number; mu: number; ips: number; msPhys: number }
/** Voiture ou moto : ce que l'une n'a pas reste vide. */
type Lu = Vehicule & { glissade?: number; glisseAr?: number; braquage?: number; butee?: number; stabActive?: number; tempAv?: number; tempAr?: number; roues?: readonly { charge: number }[] };

export class Telemetrie {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  actif = false; private donnees: Float32Array | null = null; private n = 0; private t = 0; private attente = 0; private glisse = false; private retourne = false; private aTerre = false; private vu = "";
  private evenements: Evenement[] = []; private debut = "";
  get duree() { return Math.min(this.t, MINUTES * 60); }
  get lignes() { return Math.min(this.n, PLACES); }

  demarrer(quand = new Date()) { this.donnees = new Float32Array(PLACES * N); this.n = this.t = this.attente = 0; this.evenements = []; this.vu = ""; this.glisse = this.retourne = this.aTerre = false; this.debut = quand.toISOString(); this.actif = true; }
  arreter() { this.actif = false; }
  oublier() { this.actif = false; this.donnees = null; this.n = this.t = 0; this.evenements = []; }
  noter(quoi: string, detail?: unknown) { if (!this.actif) return; if (this.evenements.length >= EVENEMENTS_MAX) this.evenements.splice(1, 1); this.evenements.push({ t: Math.round(this.t * 100) / 100, quoi, ...(detail === undefined ? {} : { detail }) }); }
  /** Véhicule, réglages, carte : écrits au départ puis à chaque changement seulement. */
  contexte(c: Record<string, unknown>) { if (!this.actif) return; const s = JSON.stringify(c); if (s !== this.vu) { this.vu = s; this.noter("contexte", JSON.parse(s)); } }

  pas(dt: number, v: Vehicule, cmd: Commandes, m: Mesure) {
    if (!this.actif || !this.donnees) return;
    this.t += dt; if (dt > 0.12) this.noter("image lente", Math.round(dt * 1000));
    const w = v as Lu, ar = (w.glisseAr ?? w.glissade ?? 0) * DEG, a = Math.abs(ar);
    if (a > 14 && !this.glisse) { this.glisse = true; this.noter("glisse", Math.round(ar)); } else if (a < 6) this.glisse = false;
    if (a > 70 && !this.retourne) { this.retourne = true; this.noter("tête-à-queue", Math.round(v.vitesse * 3.6)); } else if (a < 20) this.retourne = false;
    if (v.chute !== this.aTerre) { this.aTerre = v.chute; this.noter(v.chute ? "chute" : "relevé"); }
    this.attente -= dt; if (this.attente > 0) return; this.attente = Math.max(this.attente + 1 / CADENCE, 0);
    const r = w.roues, l: Record<Colonne, number | undefined> = {
      t: this.t, x: v.x, y: v.y, z: v.z, cap: v.cap * DEG, u: v.u, v: v.v, lacet: v.lacet * DEG, travers: (w.glissade ?? 0) * DEG, glisseAr: ar, roulis: v.roulis * DEG, tangage: v.tangage * DEG, accLong: v.accelLong, accLat: v.accelLat, tours: v.tours, rapport: v.rapport,
      gaz: cmd.gaz, freinAv: cmd.freinAvant, freinAr: cmd.freinArriere, freinMain: cmd.freinMain, embrayage: cmd.embrayage, stick: m.stick, volant: cmd.direction, poids: cmd.poids, roues: w.braquage === undefined ? undefined : w.braquage * DEG, butee: w.butee === undefined ? undefined : w.butee * DEG,
      usageAv: v.effortAv.usage, usageAr: v.effortAr.usage, chargeAvG: r?.[0]?.charge, chargeAvD: r?.[1]?.charge, chargeArG: r?.[2]?.charge, chargeArD: r?.[3]?.charge, tempAv: w.tempAv, tempAr: w.tempAr, mu: m.mu, abs: v.absActif, tc: v.tcActif, esp: w.stabActive, ips: m.ips, msPhys: m.msPhys, chute: v.chute ? 1 : 0,
    };
    const o = (this.n % PLACES) * N; for (let i = 0; i < N; i++) this.donnees[o + i] = l[COLONNES[i]] ?? NaN; this.n++;
  }

  /** Le fichier, en texte. Aucun nom, aucune adresse : l'appareil n'y est que par son navigateur et son écran. */
  exporter(appareil: Record<string, unknown>): string {
    const d = this.donnees, k = this.lignes, premier = this.n - k, L: string[] = [];
    for (let i = 0; d && i < k; i++) { const o = ((premier + i) % PLACES) * N, l: string[] = []; for (let j = 0; j < N; j++) { const x = d[o + j]; l.push(Number.isFinite(x) ? String(Math.round(x * 1000) / 1000) : "null"); } L.push(`[${l.join()}]`); }
    return `{"b3d":"telemetrie","format":1,"debut":${JSON.stringify(this.debut)},"appareil":${JSON.stringify(appareil)},"colonnes":${JSON.stringify(COLONNES)},"evenements":${JSON.stringify(this.evenements)},"lignes":[\n${L.join(",\n")}\n]}`;
  }
}
export const nomReleve = (date = new Date(), serre = true) => `b3d-diagnostic-${date.toISOString().slice(0, 16).replace(/[T:]/g, "-")}.json${serre ? ".gz" : ""}`;
/** Fichier compressé quand le navigateur sait faire : cinq à dix fois plus léger à envoyer. */
export async function serrer(texte: string): Promise<{ blob: Blob; serre: boolean }> {
  const brut = new Blob([texte], { type: "application/json" }); if (typeof CompressionStream === "undefined") return { blob: brut, serre: false };
  return { blob: await new Response(brut.stream().pipeThrough(new CompressionStream("gzip"))).blob(), serre: true };
}
