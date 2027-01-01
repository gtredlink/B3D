// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Note le côté « artificiel » d'une voix moteur, de 0 (vivante) à 100 (synthétique). Quatre défauts, tous mesurés sur le son filtré comme dans `son.ts` :
 *  - éclat figé : énergie de 1 à 2,5 kHz qui revient à l'identique à chaque cycle, pleins gaz (un orgue, pas un échappement) ;
 *  - souffle : bruit sans hauteur de 1 à 4 kHz, gaz coupés (un chuintement à la place du moteur) ;
 *  - monotone : timbre qui ne change pas en montant dans les tours ;
 *  - copie : deux accélérations de suite donnent le même son au demi-décibel près (« robotique »).
 * La hausse de l'éclat figé entre un filet de gaz et pleins gaz est affichée sans entrer dans la note : elle est aussi forte sur `boxer1_rs`, approuvée, que sur l'ancienne `gt3rs` ; c'est le niveau atteint qui les sépare.
 * Échelle calée sur les voix approuvées par le joueur (`REFERENCES`, sous 35) et sur les anciennes voix de `gt3rs` (« artificielle », au-dessus de 60) et de `quaranta` (« robotique », autour de 40). Une note reste une mesure : l'oreille tranche.
 *
 * node outils/vieSon.ts [id,id | tout] [--lot=1/2] [--dsp=/chemin/moteurDsp.ts] [--profil='{"vie":0.5}'] [--detail]
 */

import { pathToFileURL } from "node:url";
import { SyntheMoteur, type ProfilMoteur } from "../src/audio/moteurDsp.ts";
const SR = 24000, TAU = Math.PI * 2;

class Biquad {
  c = [1, 0, 0, 0, 0]; x1 = 0; x2 = 0; y1 = 0; y2 = 0;
  pic(f: number, q: number, db: number) { const A = 10 ** (db / 40), w = (TAU * f) / SR, a = Math.sin(w) / (2 * q), k = -2 * Math.cos(w), n = 1 + a / A; this.c = [(1 + a * A) / n, k / n, (1 - a * A) / n, k / n, (1 - a / A) / n]; return this; }
  bas(f: number, qdb: number) { const w = (TAU * f) / SR, a = Math.sin(w) / (2 * 10 ** (qdb / 20)), k = Math.cos(w), n = 1 + a; this.c = [(1 - k) / 2 / n, (1 - k) / n, (1 - k) / 2 / n, (-2 * k) / n, (1 - a) / n]; return this; }
  passe(x: number) { const [b0, b1, b2, a1, a2] = this.c, y = b0 * x + b1 * this.x1 + b2 * this.x2 - a1 * this.y1 - a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
export interface Moteur { ralenti: number; rupteur: number }
/** Son tenu, avec les filtres de `son.ts` ; `phases` : angle du vilebrequin à chaque point. */
export function tenir(p: ProfilMoteur, f: Moteur, part: number, charge: number, n: number, decel = 0, Synthe: new (sr: number, p: ProfilMoteur) => unknown = SyntheMoteur) {
  const s = new Synthe(SR, p) as SyntheMoteur & { phase: number }, r = part, b = new Biquad().pic(p.bodyHz, 1.6, p.bodyDb), k = new Biquad().pic(p.barkHz, 1.9, p.barkDb);
  const l = new Biquad().bas(Math.min(6500, Math.max(280, p.cutoffBase + (p.cutoffMax - p.cutoffBase) * (0.28 * r + 0.72 * charge * (0.45 + 0.55 * r)))), 1.1);
  const x = new Float64Array(n), phases = new Float64Array(n);
  for (let i = -Math.round(SR * 0.3); i < n; i++) { const y = Math.tanh(l.passe(k.passe(b.passe(s.echantillon(f.rupteur * part, charge, f.rupteur, part * 30, decel)))) * 1.15); if (i >= 0) { x[i] = y; phases[i] = s.phase; } }
  return { x, phases };
}
/** Spectre d'un cycle : parties réelle et imaginaire par demi-ordre. */
function fft(c: Float64Array): [Float64Array, Float64Array] {
  const n = c.length, re = Float64Array.from(c), im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let l = 2; l <= n; l <<= 1) for (let k = 0; k < l / 2; k++) { const a = (-TAU * k) / l, co = Math.cos(a), si = Math.sin(a); for (let i = k; i < n; i += l) { const v = i + l / 2, x = re[v] * co - im[v] * si, y = re[v] * si + im[v] * co; re[v] = re[i] - x; im[v] = im[i] - y; re[i] += x; im[i] += y; } }
  return [re, im];
}
const db = (e: number) => 10 * Math.log10(e + 1e-15);
const MAILLES = 512;
/** Onde de chaque cycle rangée par angle du vilebrequin : ce qui revient à l'identique est la part figée, le reste vit. */
export function analyser(p: ProfilMoteur, f: Moteur, part: number, charge: number, decel = 0, Synthe?: new (sr: number, p: ProfilMoteur) => unknown) {
  const { x, phases } = tenir(p, f, part, charge, Math.round(SR * 0.6), decel, Synthe), f0 = (f.rupteur * part) / 120, K = Math.min(MAILLES / 2 - 1, Math.floor(4000 / f0));
  const tot = new Float64Array(K + 1), re = new Float64Array(K + 1), im = new Float64Array(K + 1); let n = 0, debut = -1;
  for (let i = 1; i < x.length; i++) {
    if (phases[i] >= phases[i - 1]) continue;
    if (debut >= 0) {
      const c = new Float64Array(MAILLES); let j = debut;
      for (let m = 0; m < MAILLES; m++) { const a = (m / MAILLES) * 720; while (j < i - 1 && phases[j + 1] <= a) j++; const pa = Math.min(a, phases[j]), pb = j + 1 < i ? phases[j + 1] : 720; c[m] = x[j] + (x[j + 1] - x[j]) * Math.min(1, (a - pa) / Math.max(1e-9, pb - pa)); }
      const [R, I] = fft(c); n++; for (let k = 1; k <= K; k++) { const u = R[k] / MAILLES, v = I[k] / MAILLES; tot[k] += u * u + v * v; re[k] += u; im[k] += v; }
    }
    debut = i;
  }
  const somme = (a: number, b: number, fige: boolean) => { let e = 0; for (let k = 1; k <= K; k++) if (k * f0 >= a && k * f0 < b) { const g = (re[k] ** 2 + im[k] ** 2) / (n * n); e += fige ? g : Math.max(0, tot[k] / n - g); } return e; };
  const E = somme(30, 4001, true) + somme(30, 4001, false), part2 = (a: number, b: number, fige: boolean) => db(somme(a, b, fige) / E), tout = (a: number, b: number) => db((somme(a, b, true) + somme(a, b, false)) / E);
  return { eclatFige: part2(1000, 2500, true), souffle: part2(1000, 4001, false), haut: tout(1000, 2500), aigu: tout(2500, 4001), vie: 1 - somme(300, 2500, true) / (somme(300, 2500, true) + somme(300, 2500, false)), niveau: db(E) };
}
/** Rejoue deux fois la même accélération de trois secondes et compare le niveau de chaque ordre, régime par régime : écart moyen en dB. Près de zéro, chaque montée est la copie de la précédente. */
export function reprise(p: ProfilMoteur, f: Moteur, Synthe: new (sr: number, p: ProfilMoteur) => unknown = SyntheMoteur, gaz = 1): number {
  const s = new Synthe(SR, p) as SyntheMoteur & { phase: number }, N = SR * 3, W = 1200, ordres = p.ordres.slice(0, 4), montees: number[][] = [];
  for (let m = 0; m < 2; m++) {
    const L: number[] = []; for (let i = 0; i < SR * 0.5; i++) s.echantillon(f.rupteur * 0.3, 0.3, f.rupteur, 20, 0);
    let c = new Float64Array(ordres.length), d = new Float64Array(ordres.length), a = 0;
    for (let i = 0; i < N; i++) { const t = f.rupteur * (0.3 + (0.65 * i) / N), x = s.echantillon(t, gaz, f.rupteur, 20, 0); a += t / 60 / SR; for (let k = 0; k < ordres.length; k++) { const w = TAU * ordres[k] * a; c[k] += x * Math.cos(w); d[k] += x * Math.sin(w); } if ((i + 1) % W === 0) { for (let k = 0; k < ordres.length; k++) L.push(db((c[k] ** 2 + d[k] ** 2) / W ** 2)); c = new Float64Array(ordres.length); d = new Float64Array(ordres.length); } }
    montees.push(L);
  }
  return moyenne(montees[0].map((x, i) => Math.abs(Math.max(-45, x) - Math.max(-45, montees[1][i]))));
}
const REGIMES = [0.3, 0.37, 0.44, 0.51, 0.58, 0.65, 0.72, 0.79, 0.86, 0.93], moyenne = (l: number[]) => l.reduce((s, x) => s + x, 0) / l.length, ecart = (l: number[]) => { const m = moyenne(l); return Math.sqrt(moyenne(l.map((x) => (x - m) ** 2))); };
const rampe = (x: number, bon: number, mauvais: number) => Math.min(1, Math.max(0, (x - bon) / (mauvais - bon)));
/** Voix approuvées par le joueur : elles fixent le bas de l'échelle. */
export const REFERENCES = ["boxer1_rs", "belcanto", "tirreno_s", "quaranta", "isar343", "kitsune_240", "kitsune_370"] as const;
export function noter(p: ProfilMoteur, f: Moteur, Synthe?: new (sr: number, p: ProfilMoteur) => unknown) {
  const plein = REGIMES.map((r) => analyser(p, f, r, 1, 0, Synthe)), lache = REGIMES.filter((_, i) => i % 2).map((r) => analyser(p, f, r, 0, 1, Synthe));
  const eclatFige = moyenne(plein.map((a) => a.eclatFige)), hausse = eclatFige - moyenne(REGIMES.filter((_, i) => i % 2).map((r) => analyser(p, f, r, 0.2, 0, Synthe).eclatFige)), souffle = moyenne(lache.map((a) => a.souffle)), change = ecart(plein.map((a) => a.haut)), deux = reprise(p, f, Synthe);
  const defauts = [rampe(eclatFige, -13.5, -9), 0.55 * rampe(souffle, -14, -9), 0.45 * rampe(change, 2, 0.8), 0.6 * rampe(deux, 1.05, 0.7)];
  return { note: Math.round(100 * (1 - defauts.reduce((s, d) => s * (1 - d), 1))), eclatFige, hausse, souffle, change, vie: 100 * moyenne(plein.map((a) => a.vie)), haut: moyenne(plein.map((a) => a.haut)), aigu: moyenne(plein.map((a) => a.aigu)), niveau: moyenne(plein.map((a) => a.niveau)), reprise: deux, vieLache: 100 * moyenne(lache.map((a) => a.vie)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3), ids = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "tout", [lot, lots] = (option("lot") ?? "1/1").split("/").map(Number);
  const { VOITURES } = await import("../src/voitures.ts"), { MOTOS } = await import("../src/motos.ts"), D = option("dsp") ? await import(pathToFileURL(option("dsp")!).href) : await import("../src/audio/moteurDsp.ts");
  const parc = [...VOITURES.map((f) => ({ f, genre: "voiture" as const })), ...MOTOS.map((f) => ({ f, genre: "moto" as const }))].filter(({ f }) => f.typeSon !== "elec"), choix = ids === "tout" ? parc.filter((q) => q.genre === "voiture") : ids === "motos" ? parc.filter((q) => q.genre === "moto") : ids.split(",").map((id) => parc.find((q) => q.f.id === id) ?? (() => { throw new Error(`véhicule inconnu : ${id}`); })());
  const L = choix.filter((_, i) => i % lots === lot - 1).map(({ f, genre }) => ({ id: f.id, type: f.typeSon, ...noter({ ...D.profilPourVehicule(f.id, f.typeSon, genre, f), ...JSON.parse(option("profil") ?? "{}") }, f, D.SyntheMoteur) })).sort((a, b) => b.note - a.note);
  for (const q of L) console.log(q.id.padEnd(16), q.type.padEnd(9), `note ${String(q.note).padStart(3)} | éclat figé ${q.eclatFige.toFixed(1)} dB (${q.hausse >= 0 ? "+" : ""}${q.hausse.toFixed(1)} de 20 à 100 % de gaz) | souffle gaz coupés ${q.souffle.toFixed(1)} dB | timbre ±${q.change.toFixed(1)} dB | deux montées ±${q.reprise.toFixed(2)} dB | vie ${q.vie.toFixed(0)} %, gaz coupés ${q.vieLache.toFixed(0)} % | 1-2,5 kHz ${q.haut.toFixed(1)}, > 2,5 kHz ${q.aigu.toFixed(1)} dB | niveau ${q.niveau.toFixed(1)}`);
}
