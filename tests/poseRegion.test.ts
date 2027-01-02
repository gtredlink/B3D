// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Téléportation dans la région : le véhicule se pose sur la chaussée définitive, que la tuile du lieu soit déjà là ou qu'elle arrive après lui.
 * Points tirés au hasard (graine fixe) sur des tuiles réparties dans toute la région : ponts, remblais, pentes et bords de tuile compris.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { etapesTuile, origineDe, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { lireDossier } from "../src/carte/region/paquet.ts";
import { fichierDe, ouvrirPaquet } from "../src/carte/region/paquetsTuiles.ts";
import { ANCRE } from "../src/carte/region/pose.ts";
import { CarteRegion, Region } from "../src/carte/region/region.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { PoseSuivie } from "../src/poseSuivie.ts";
import { VOITURES } from "../src/voitures.ts";

const lire = async (c: string): Promise<any> => (c.endsWith(".bin") ? new Uint8Array(fs.readFileSync(c)) : JSON.parse(fs.readFileSync(c, "utf8"))), DOSSIER = "public/cartes/eifel-region";
const d = await lireDossier(DOSSIER, "public/cartes/eifel", lire), O = origineDe(ANCRE.e, ANCRE.n), region = new Region(d, O, () => false), carte = new CarteRegion(region, O), ouverts = new Map<string, Map<string, TuileReelle>>();
async function tuile(cle: string) {
  const lues = new Map<string, TuileReelle>(); for (const k of voisinesDe(cle)) { const f = fichierDe(d.index, k); if (!f) return null; if (!ouverts.has(f)) ouverts.set(f, await ouvrirPaquet(await lire(`${DOSSIER}/${f}`))); const t = ouverts.get(f)!.get(k); if (!t) return null; lues.set(k, region.nommer(t, k)); }
  const g = etapesTuile(cle, O, lues, () => false, (q) => region.retoucher(q)); let r = g.next(); while (!r.done) r = g.next(); return r.value;
}
let graine = 11; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

test("pose dans la région : roues sur la chaussée définitive, sans chute, même quand la tuile arrive après le véhicule", async () => {
  const e0 = Math.floor(ANCRE.e / 1000), n0 = Math.floor(ANCRE.n / 1000), cles = ["979_7036", "984_7035", "982_7034", "981_7037"];
  const faites: { cle: string; t: NonNullable<Awaited<ReturnType<typeof tuile>>> }[] = []; for (let k = 0; faites.length < 11 && k < 60; k++) { const cle = cles[k] ?? `${e0 + Math.round((alea() - 0.5) * 38)}_${n0 + Math.round((alea() - 0.5) * 38)}`, t = await tuile(cle); if (t && t.donnees.routes.length > 3) faites.push({ cle, t }); } assert.equal(faites.length, 11);
  let poses = 0, avant = 0, apres = 0, vitesse = 0, ou = "", ponts = 0;
  for (const [rang, { cle, t }] of faites.entries()) for (let i = 0; i < 24; i++) {
    for (const k of [...carte.tuiles.keys()]) carte.retirer(k); carte.ajouter(cle, t.donnees, t.carte); const ici = carte.sous(...(([e, n]) => [(e + 0.5) * 1000 - O.e, O.n - (n + 0.5) * 1000] as [number, number])(cle.split("_").map(Number)))!;
    const surPonts = t.donnees.routes.filter((r) => r.niveau > 0 && !r.voisine), pont = i % 6 === 0 && surPonts.length ? surPonts[Math.floor(alea() * surPonts.length)].points : null, bord = i % 6 === 1, p = pont?.[pont.length >> 1];
    const r = carte.recaler(p?.x ?? ici.x + (bord ? alea() * 15 : alea() * 1000), p?.z ?? ici.z + alea() * 1000); if (!carte.sous(r.x, r.z)) continue; poses++; if (pont) ponts++;
    const moto = i % 2 === 0, neuf = () => (moto ? new Moto(MOTOS[(i * 7) % MOTOS.length]) : new Voiture(VOITURES[(i * 11) % VOITURES.length])), v = neuf(), temoin = neuf(), suivi = new PoseSuivie(), poser = (w: typeof v) => w.placer(r.x, r.z, r.cap, (a, b) => carte.lireSol(a, b, r.y === undefined ? undefined : r.y + 0.5), 0); poser(temoin);
    // Une fois sur deux, la tuile du lieu n'est pas encore là : seule une tuile lointaine répond.
    if (i % 4 > 1) { const loin = faites[(rang + 3) % faites.length]; carte.ajouter(loin.cle, loin.t.donnees, loin.t.carte); carte.retirer(cle); }
    poser(v); suivi.noter(carte, r.x, r.z, r.cap, r.y, 0); avant = Math.max(avant, Math.abs(v.y - temoin.y)); if (!carte.sous(r.x, r.z)) carte.ajouter(cle, t.donnees, t.carte);
    let m = 0; for (let k = 0; k < 2000; k++) { if (k % 16 === 0) { if (suivi.suivre(carte, v, k / 1000)) poser(v); if (k === 0) apres = Math.max(apres, Math.abs(v.y - temoin.y)); } v.pas({ ...COMMANDES_NEUTRES, freinAvant: moto ? 1 : 0, freinArriere: moto ? 1 : 0, freinMain: 1 }, (a, b) => carte.lireSol(a, b, v.y + 0.5)); m = Math.max(m, Math.abs(v.vy)); }
    if (m > vitesse) { vitesse = m; ou = `${v.fiche.id} en ${r.x.toFixed(1)}, ${r.z.toFixed(1)}`; } assert.equal(v.chute, false, `chute de ${v.fiche.id} en ${r.x.toFixed(1)}, ${r.z.toFixed(1)}`); assert.ok(Number.isFinite(v.y));
  }
  console.log(`${poses} poses dont ${ponts} sur un pont : écart ${avant.toFixed(2)} m avant le suivi, ${apres.toFixed(3)} m après ; vitesse verticale ${vitesse.toFixed(2)} m/s (${ou})`);
  assert.ok(poses >= 200, `${poses} poses`); assert.ok(avant > 20, "le cas de la tuile absente n'est plus couvert"); assert.ok(apres < 0.05, `écart de ${apres.toFixed(2)} m`); assert.ok(vitesse < 0.3, `vitesse verticale ${vitesse.toFixed(2)} m/s : ${ou}`);
});
