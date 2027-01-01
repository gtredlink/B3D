// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Barrage de police : après deux à six minutes de fuite, des voitures vides ferment la route en amont, posées hors de vue. Les agents restent à côté
 * et ne visent que les pneus. Les voitures ont leur vraie masse : les percuter les pousse, et coûte cher. Logique pure, sans rendu.
 */
import type { PlaceBarrage } from "./carte/barrages.ts";
import { creerDegats, type EtatDegats } from "./degats.ts";
import { borne, G, lisse } from "./physique/maths.ts";
import type { Usager } from "./trafic.ts";
import type { FicheVoiture } from "./voitures.ts";

/** Fuite avant le premier barrage, tirée au sort à chaque poursuite, puis temps entre deux, s. */
export const AVANT_BARRAGE = [120, 360] as const, ENTRE_BARRAGES = 90;
/** Portée des tirs, m, et coups par agent. */
export const TIR = 70, COUPS = 5;
/** Au-delà, un barrage manqué est levé, à condition d'être hors de vue. */
const LEVER = 260;
export interface AutoBarrage { corps: Usager; degats: EtatDegats }
export interface AgentBarrage { x: number; y: number; z: number; coups: number; repos: number; vise: boolean; /** Vers le bas-côté, et mètres reculés pour laisser passer. */ nx: number; nz: number; recul: number }
export interface Barrage { place: PlaceBarrage; autos: AutoBarrage[]; agents: AgentBarrage[]; proche: number; /** Tenu par la gendarmerie ; posé par `viePolice.ts` selon la route. */ gendarmes?: boolean }
export interface Fuyard { x: number; y: number; z: number; cap: number; vitesse: number }
/** Coup de feu : d'où il part, et la roue touchée (`null` : manqué). */
export interface Tir { x: number; y: number; z: number; touche: boolean }

const corps = (f: FicheVoiture, a: { x: number; y: number; z: number; cap: number }): Usager => ({
  type: 0, teinte: 0, nom: "une voiture de police", sens: 1, s: 0, d: 0, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0,
  x: a.x, y: a.y, z: a.z, cap: a.cap, vx: 0, vz: 0, w: 0, m: f.masse, I: (f.masse * (f.longueur ** 2 + f.largeur ** 2)) / 12, dl: f.largeur / 2, dL: f.longueur / 2,
});
export class Barrages {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  liste: Barrage[] = []; private attente = 0; /** Fuite avant le premier barrage de cette poursuite ; 0 : pas encore tirée. */ private avant = 0; private alea: () => number;
  constructor(alea: () => number = Math.random) { this.alea = alea; }
  get autos(): AutoBarrage[] { return this.liste.flatMap((b) => b.autos); }
  vider() { this.liste.length = 0; this.attente = this.avant = 0; }
  /** `fuite` : secondes depuis le début de la fuite, 0 si elle est finie. `chercher` ne sert qu'au moment d'en poser un. */
  pas(dt: number, fuite: number, j: Fuyard, fiche: FicheVoiture, chercher: () => PlaceBarrage[], cache: (x: number, z: number, y: number) => boolean): Tir[] {
    const tirs: Tir[] = [];
    if (fuite <= 0) this.avant = 0; else if (!this.avant) this.avant = AVANT_BARRAGE[0] + (AVANT_BARRAGE[1] - AVANT_BARRAGE[0]) * this.alea();
    if (fuite > 0 && fuite >= this.avant && !this.liste.length && (this.attente -= dt) <= 0) {
      this.attente = 4; // aucune place sur ce chemin : on réessaie plus loin
      for (const place of chercher()) this.liste.push({ place, autos: place.autos.map((a) => ({ corps: corps(fiche, a), degats: creerDegats() })), agents: place.agents.map((a, k) => { const c = Math.sign((a.z - place.z) * place.tx - (a.x - place.x) * place.tz) || 1; return { ...a, coups: COUPS, repos: 0.2 + 0.35 * k, vise: false, nx: -place.tz * c, nz: place.tx * c, recul: 0 }; }), proche: Infinity });
    }
    for (const b of this.liste) {
      const d = Math.hypot(b.place.x - j.x, b.place.z - j.z), haut = Math.abs(b.place.y - j.y) < 8; b.proche = Math.min(b.proche, d);
      for (const { corps: o } of b.autos) if (o.libre > 0) {
        o.libre += dt; const v = Math.hypot(o.vx, o.vz), f = Math.min(v, 0.62 * G * dt); if (v > 1e-6) { o.vx -= (o.vx / v) * f; o.vz -= (o.vz / v) * f; }
        o.w -= borne(o.w, -4 * dt, 4 * dt); o.x += o.vx * dt; o.z += o.vz * dt; o.cap += o.w * dt;
      }
      for (const a of b.agents) {
        const r = Math.hypot(a.x - j.x, a.z - j.z); a.vise = fuite > 0 && haut && r < TIR * 1.7; a.repos -= dt;
        // Un véhicule lancé arrive sur eux : ils s'écartent.
        if (haut && r < 22 && j.vitesse > 5 && a.recul < 5) { const p = 5 * dt; a.recul += p; a.x += a.nx * p; a.z += a.nz * p; }
        // À vive allure seulement : on ne tire pas sur quelqu'un qui s'arrête.
        if (!a.vise || r > TIR || r < 4 || a.coups <= 0 || a.repos > 0 || j.vitesse < 7) continue;
        a.coups--; a.repos = 0.55 + 0.3 * this.alea(); tirs.push({ x: a.x, y: a.y + 1.4, z: a.z, touche: this.alea() < 0.12 + 0.33 * lisse(TIR, 15, r) });
      }
    }
    const reste = this.liste.filter((b) => { const d = Math.hypot(b.place.x - j.x, b.place.z - j.z); return !(d > LEVER && cache(b.place.x, b.place.z, b.place.y) && (fuite <= 0 || d > b.proche + 200)); });
    if (reste.length !== this.liste.length) { this.liste = reste; if (!reste.length) this.attente = ENTRE_BARRAGES; }
    return tirs;
  }
}
