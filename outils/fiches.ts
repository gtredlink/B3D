// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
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

/** Repères relevés sur les moteurs d'origine : [régime de puissance maxi, régime de couple maxi, nombre de rapports] ; 0 : non contrôlé. Un réglage de chronos ne doit pas les déplacer. */
const REPERES: Record<string, readonly [number, number, number]> = {
  butor500: [4800, 2600, 4], burle_rs: [9000, 6200, 6], burle_cr: [9000, 6200, 6], burle_sc: [7500, 6000, 6], burle_ss: [8000, 6500, 6], burle_mn: [8000, 6500, 6], burle_gn: [8000, 6500, 6], moineau: [12500, 10000, 6], gerboise: [0, 0, 6], roadster: [9250, 7750, 6], epervier: [9000, 8050, 6], bourdon: [10750, 9000, 6], mouflon: [7750, 6250, 6], busard: [9500, 7200, 6], grue: [11000, 9250, 6], loup1290: [9500, 8000, 6], renard390: [9500, 7000, 6], gipfel990: [8750, 6750, 6],
  merle: [8000, 6000, 6], daytona: [12500, 11900, 6], libellule_400: [14500, 13000, 6], pelerin: [14500, 12500, 6], bonneville: [7400, 3750, 5],
  "4x4": [6400, 4800, 5], groupeb: [7500, 5500, 6], gransport: [8500, 7000, 7], tempete: [8500, 6750, 7], stingray: [8400, 6300, 8], vipere: [6000, 4800, 6], colosse: [6000, 4250, 10],
  hachi: [6600, 5200, 5], berlinette: [6000, 5000, 5], cantata: [7500, 5500, 5], selkie42: [5400, 4000, 4], ravenscar: [6250, 2500, 6], selkie_r: [6500, 3500, 8], maelstrom: [7200, 4500, 5], chamois: [5800, 3000, 4], kitsune_240: [5600, 4400, 5], fjord: [5400, 2500, 5], brise: [7000, 4000, 6], brise_rf: [7000, 4000, 6], sorano2000: [8300, 7500, 6], kaminari: [5600, 4800, 6], onyx: [7000, 3700, 6], kitsune_370: [7000, 5200, 6], mulet: [6000, 4000, 5],
  boxer1_t: [5600, 4000, 5], boxer1_s: [6500, 5200, 5], boxer1_rs: [6300, 5100, 5],
  boxer2_30: [5900, 4300, 5], boxer2_32: [5900, 4800, 5], boxer2_t: [5500, 0, 4],
  crotale1: [4600, 3600, 6], crotale2: [5200, 3700, 6], crotale3: [5600, 4200, 6], crotale4: [6100, 5000, 6], crotale4_piste: [6100, 5000, 6], crotale5: [6150, 4950, 6], crotale5_piste: [6200, 5000, 6], kanade: [8700, 6800, 6], kanade_piste: [8700, 6800, 6],
  boxer3_c: [6100, 4800, 5], boxer3_rs: [6100, 4800, 5], boxer3_t: [5500, 0, 5],
  boxer4_c: [6100, 5250, 6], boxer4_rs: [6500, 5400, 6], boxer4_t: [5750, 0, 6], boxer4_clubt: [5750, 0, 6],
  boxer5_c: [6800, 4600, 6], boxer5_club: [7400, 5000, 6], boxer5_t: [6000, 0, 6], boxer5_clubt: [5700, 0, 6],
  boxer6_c: [6800, 4250, 6], boxer6_s: [6600, 4600, 6], boxer6_sa: [6500, 4400, 7], boxer6_club: [7600, 5500, 6], boxer6_t: [6000, 0, 6],
  boxer7_s: [7400, 5600, 7], boxer7_sa: [7400, 5600, 7], boxer7_s2: [6500, 0, 7], boxer7_club: [8250, 6250, 7], boxer7_clubt: [7000, 0, 7],
  boxer8_c: [6500, 0, 8], boxer8_s: [6500, 0, 8], boxer8_gts: [6500, 0, 8], boxer8_club: [8400, 6100, 7], boxer8_ts: [6750, 0, 8],
  s16: [6000, 4100, 5], supercar: [0, 0, 7], corsaire: [0, 0, 7], sterling: [0, 0, 8], bramwell_s: [0, 0, 8], belgrave: [0, 0, 8], tirreno_s: [7000, 4750, 6], sirio_v6: [7500, 3000, 8], quadri: [0, 0, 8], m4: [0, 0, 8], berline_l6: [0, 0, 8], endurance: [0, 0, 8], riviera: [0, 0, 9], ambassade: [0, 0, 9], baroudeur: [0, 0, 10], facteur: [0, 0, 5], atelier: [0, 0, 6], emissaire: [3750, 2000, 6], musette: [4600, 2000, 5], heritage: [0, 0, 6], fleuret430: [6950, 4000, 6], sylphe: [5500, 3000, 5], alcyon: [6800, 3500, 6],
};

/** Anomalies de la fiche, en clair ; liste vide si tout se tient. */
export function anomaliesFiche(f: Fiche): string[] {
  const out: string[] = [], dire = (ok: boolean, t: string) => { if (!ok) out.push(t); }, moto = "pilote" in f && !("carrosserie" in f.visuel), lourd = Boolean((f as FicheVoiture).secours?.eau || (f as FicheVoiture).bus);
  const p = pointe(f), nm = Math.max(...f.couple.map(([, n]) => n)), voix = voixDe(f.architecture, moto ? "moto" : "voiture"), elec = Boolean(f.electrique);
  f.couple.forEach(([t], i) => dire(!i || t > f.couple[i - 1][0], `courbe de couple non croissante en régime à ${t} tr/min`));
  dire(f.rapports.every((k, i) => !i || k < f.rapports[i - 1]), "rapports de boîte dans le désordre");
  // Chiffres annoncés dans le texte : ils doivent être ceux de la courbe. Pour caler les chronos sans mentir sur la puissance : `annonce` (voituresReglages.ts).
  const texte = /(\d[\d \u202f\u00a0]{1,4}) ?(?:ch\b|chevaux)/.exec(`${f.architecture} ${f.description}`); if (texte) texte[1] = texte[1].replace(/\D/g, "");
  if (texte) dire(Math.abs(p.ch / Number(texte[1]) - 1) < 0.025, `description : ${texte[1]} ch, courbe : ${p.ch.toFixed(0)} ch`);
  const cou = /(\d{2,4}) ?N·m/.exec(f.description); if (cou) dire(Math.abs(nm / Number(cou[1]) - 1) < 0.13, `description : ${cou[1]} N·m, courbe : ${nm.toFixed(0)} N·m`);
  const rep = REPERES[f.id], tNm = f.couple.find(([, n]) => n === nm)![0];
  if (rep) {
    if (rep[0]) dire(Math.abs(p.tours / rep[0] - 1) < 0.03, `puissance maxi à ${p.tours} tr/min au lieu de ${rep[0]}`);
    if (rep[1]) dire(Math.abs(tNm / rep[1] - 1) < 0.03, `couple maxi à ${tNm} tr/min au lieu de ${rep[1]}`);
    dire(f.rapports.length === rep[2], `${f.rapports.length} rapports au lieu de ${rep[2]}`);
  }
  if (!elec) {
    // Le son, la consommation et la voix se déduisent de l'architecture : elle doit dire la cylindrée, et le calage quand il change le timbre.
    dire(voix.cylindree > 0, "architecture sans cylindrée");
    if (/v-?twin/i.test(f.architecture)) dire(/\d\d°/.test(f.architecture), "V-twin sans angle (45°, 52°, 90°…)");
    else if (/v4/i.test(f.architecture)) dire(/v4 \d\d°/i.test(f.architecture), "V4 sans angle (« V4 90° »)");
    else if (/twin/i.test(f.architecture)) dire(/(180|270|360)°|cp2/i.test(f.architecture), "bicylindre sans calage (180°, 270°, 360°)");
    dire(tNm <= p.tours, `couple maxi à ${tNm} tr/min, après la puissance maxi (${p.tours})`);
    dire(p.tours <= f.rupteur * 0.985, `puissance maxi à ${p.tours} tr/min, collée au rupteur (${f.rupteur})`);
    dire(p.tours <= f.rupteur, `puissance maxi à ${p.tours} tr/min, au-delà du rupteur (${f.rupteur})`);
    dire(f.ralenti > 500 && f.ralenti < f.rupteur * 0.25, `ralenti ${f.ralenti}`);
    if (voix.cylindree) {
      const l = voix.cylindree / 1000, turbo = voix.suralimente || voix.compresseur, deux = /2 temps/.test(f.architecture), diesel = /diesel/i.test(f.architecture);
      const prise = Boolean((f as FicheVoiture).hybride?.prise); // la fiche donne le couple des deux moteurs réunis, et l'électrique d'une rechargeable est le plus fort
      const atmo = diesel && !turbo; // un diesel atmosphérique donne 55 à 75 N·m et 25 à 45 ch par litre
      const [n0, n1] = atmo ? [50, 85] : turbo || diesel ? [70, 270] : deux ? [90, 200] : [45, prise ? 165 : 125], [c0, c1] = atmo ? [22, 50] : turbo || diesel ? [35, 260] : deux ? [120, 300] : [25, 235];
      dire(nm / l >= n0 && nm / l <= n1, `couple au litre ${(nm / l).toFixed(0)} N·m/L (attendu ${n0} à ${n1})`);
      dire(p.ch / l >= c0 && p.ch / l <= c1, `puissance au litre ${(p.ch / l).toFixed(0)} ch/L (attendu ${c0} à ${c1})`);
    }
  }
  const v = vitesses(f), haut = v.rapports[v.rapports.length - 1];
  if (!elec) dire(haut > v.air * 0.8, `dernier rapport trop court : rupteur à ${haut.toFixed(0)} km/h pour ${v.air.toFixed(0)} km/h possibles`);
  // Les minis à roues de 12 pouces (rayon sous 26 cm) sont plus courtes, au réservoir plus petit et à la première plus courte.
  const mini = moto && f.rayonArriere < 0.26;
  if (!elec) dire(v.rapports[0] > (mini ? 34 : moto ? 38 : lourd ? 12 : 28) && v.rapports[0] < (moto ? 175 : 140), `première : ${v.rapports[0].toFixed(0)} km/h au rupteur`);
  if (moto) {
    const m = f as FicheMoto;
    dire(m.masse >= 90 && m.masse <= 430, `masse ${m.masse} kg`); dire(m.empattement >= (mini ? 1.14 : 1.25) && m.empattement <= 1.75, `empattement ${m.empattement}`);
    dire(m.angleColonne > 0.37 && m.angleColonne < 0.6, `angle de colonne ${m.angleColonne}`); dire(m.chasse > 0.07 && m.chasse < 0.19, `chasse ${m.chasse}`);
  } else { const q = f as FicheVoiture; dire(q.empattement / q.longueur > (q.bus ? 0.48 : 0.5) && q.empattement / q.longueur < 0.75, `empattement ${q.empattement} pour ${q.longueur} m de long`); dire(q.masse > 380 && q.masse < (lourd ? 14000 : 3600), `masse ${q.masse} kg`); }
  if (!elec) dire(f.reservoir >= (mini ? 5 : moto ? 7 : 25) && f.reservoir <= (moto ? 30 : lourd ? 320 : 140), `réservoir ${f.reservoir} L`);
  return out;
}
