/**
 * Cohérence des chiffres d'un véhicule, voiture ou moto : ce qu'un œil averti relèverait sur la fiche technique.
 * Utilisé par `npm run vehicule` et par `tests/fiches.test.ts` ; toute correction demandée sur une fiche devient une règle ici.
 */
import { voixDe } from "../src/audio/voix.ts";
import type { FicheMoto } from "../src/motos.ts";
import type { FicheVoiture } from "../src/voitures.ts";

type Fiche = FicheMoto | FicheVoiture;
export const pointe = (f: Fiche) => f.couple.reduce((m, [t, n]) => { const ch = (n * t) / 7023.5; return ch > m.ch ? { ch, tours: t } : m; }, { ch: 0, tours: 0 });

/** Vitesse (km/h) au rupteur sur chaque rapport, et vitesse où l'air et le roulement absorbent toute la puissance. */
export function vitesses(f: Fiche) {
  const r = "rayonRoue" in f ? f.rayonRoue : f.rayonArriere, prim = "primaire" in f ? f.primaire : 1, w = (f.rupteur * Math.PI) / 30;
  const rapports = f.rapports.map((k) => (w / (k * prim * f.finale)) * r * 3.6), P = pointe(f).ch * 735.5 * 0.88, m = f.masse + ("pilote" in f ? f.pilote : 80);
  let v = 10; while (v < 140 && 0.6 * f.scx * v ** 3 + 0.014 * m * 9.81 * v < P) v += 0.2;
  return { rapports, air: v * 3.6 };
}

/** Anomalies de la fiche, en clair ; liste vide si tout se tient. */
export function anomaliesFiche(f: Fiche): string[] {
  const out: string[] = [], dire = (ok: boolean, t: string) => { if (!ok) out.push(t); }, moto = "pilote" in f && !("carrosserie" in f.visuel);
  const p = pointe(f), nm = Math.max(...f.couple.map(([, n]) => n)), voix = voixDe(f.architecture, moto ? "moto" : "voiture"), elec = Boolean(f.electrique);
  f.couple.forEach(([t], i) => dire(!i || t > f.couple[i - 1][0], `courbe de couple non croissante en régime à ${t} tr/min`));
  dire(f.rapports.every((k, i) => !i || k < f.rapports[i - 1]), "rapports de boîte dans le désordre");
  // Chiffres annoncés dans le texte : ils doivent être ceux de la courbe. Pour caler les chronos sans mentir sur la puissance : `annonce` (voituresReglages.ts).
  const texte = /(\d[\d \u202f\u00a0]{1,4}) ?(?:ch\b|chevaux)/.exec(`${f.architecture} ${f.description}`); if (texte) texte[1] = texte[1].replace(/\D/g, "");
  if (texte) dire(Math.abs(p.ch / Number(texte[1]) - 1) < 0.04, `description : ${texte[1]} ch, courbe : ${p.ch.toFixed(0)} ch`);
  const cou = /(\d{2,4}) ?N·m/.exec(f.description); if (cou) dire(Math.abs(nm / Number(cou[1]) - 1) < 0.13, `description : ${cou[1]} N·m, courbe : ${nm.toFixed(0)} N·m`);
  if (!elec) {
    dire(p.tours <= f.rupteur, `puissance maxi à ${p.tours} tr/min, au-delà du rupteur (${f.rupteur})`);
    dire(f.ralenti > 500 && f.ralenti < f.rupteur * 0.25, `ralenti ${f.ralenti}`);
    if (voix.cylindree) {
      const l = voix.cylindree / 1000, turbo = voix.suralimente || voix.compresseur, deux = /2 temps/.test(f.architecture), diesel = /diesel/i.test(f.architecture);
      const [n0, n1] = turbo || diesel ? [70, 270] : deux ? [90, 200] : [45, 136], [c0, c1] = turbo || diesel ? [35, 260] : deux ? [120, 300] : [25, 235];
      dire(nm / l >= n0 && nm / l <= n1, `couple au litre ${(nm / l).toFixed(0)} N·m/L (attendu ${n0} à ${n1})`);
      dire(p.ch / l >= c0 && p.ch / l <= c1, `puissance au litre ${(p.ch / l).toFixed(0)} ch/L (attendu ${c0} à ${c1})`);
    }
  }
  const v = vitesses(f), haut = v.rapports[v.rapports.length - 1];
  if (!elec) dire(haut > v.air * 0.8, `dernier rapport trop court : rupteur à ${haut.toFixed(0)} km/h pour ${v.air.toFixed(0)} km/h possibles`);
  if (!elec) dire(v.rapports[0] > (moto ? 38 : 28) && v.rapports[0] < (moto ? 175 : 140), `première : ${v.rapports[0].toFixed(0)} km/h au rupteur`);
  if (moto) {
    const m = f as FicheMoto;
    dire(m.masse >= 90 && m.masse <= 430, `masse ${m.masse} kg`); dire(m.empattement >= 1.25 && m.empattement <= 1.75, `empattement ${m.empattement}`);
    dire(m.angleColonne > 0.37 && m.angleColonne < 0.6, `angle de colonne ${m.angleColonne}`); dire(m.chasse > 0.07 && m.chasse < 0.19, `chasse ${m.chasse}`);
  } else { const q = f as FicheVoiture; dire(q.empattement / q.longueur > 0.5 && q.empattement / q.longueur < 0.75, `empattement ${q.empattement} pour ${q.longueur} m de long`); dire(q.masse > 380 && q.masse < 3600, `masse ${q.masse} kg`); }
  if (!elec) dire(f.reservoir >= (moto ? 7 : 25) && f.reservoir <= (moto ? 30 : 140), `réservoir ${f.reservoir} L`);
  return out;
}
