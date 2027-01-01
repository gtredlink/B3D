// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** La police conduit une vraie voiture : mêmes contraintes que le joueur, et elle ne lâche pas tant qu'elle roule. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { embuscadeDevant, routeDevant } from "../src/carte/embuscade.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { confisque, REFUS } from "../src/permis.ts";
import { degatsPolice, lireCourrier } from "../src/courrier.ts";
import { Patrouille, SEMEE, type EvenementPolice } from "../src/police.ts";
import type { MondePolice } from "../src/poursuivant.ts";
import { intercepteur, parcPolice } from "../src/voituresPolice.ts";
import { mondePlat, mur, voitureArretee } from "./solPolice.ts";
import type { Poste } from "../src/carte/radars.ts";
import type { FichePolice } from "../src/voituresPolice.ts";

const poste: Poste = { route: "essai", s: 0, sens: 1, limite: 80, x: 0, y: 0, z: 0, tx: 0, tz: -1, demi: 5, px: 7, py: 0, pz: 0 };
interface Cas { fiche?: FichePolice; monde?: MondePolice; duree: number; cache?: boolean; fin?: (p: Patrouille) => boolean; chaque?: (p: Patrouille, t: number, j: { x: number; z: number }) => void }
const voieDroite = (largeur: number, terrePlein?: { demi: number }, axe = 0) => (x: number) => ({ route: "essai", d: x - axe, s: 0, tx: 0, tz: -1, trace: { r: { largeur, terrePlein } } }) as never;
const devant = (j: { x: number; z: number }, n: number) => Array.from({ length: Math.ceil(n / 4) }, (_, i) => ({ x: j.x, y: 0, z: j.z - 4 - i * 4 }));
/** Le joueur file droit vers −z, dans l'axe x = 2, à l'allure donnée (km/h). */
function chasse(kmh: (t: number, p: Patrouille) => number, o: Cas) {
  const p = new Patrouille(() => 0.5), w = o.monde ?? mondePlat(), j = { x: 2, z: 120, y: 0, vitesse: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2.2 } }, faits: EvenementPolice[] = []; p.poser(poste, o.fiche);
  let t = 0, pres = Infinity; for (; t < o.duree && !o.fin?.(p); t += 1 / 60) { j.vitesse = kmh(t, p) / 3.6; j.z -= j.vitesse / 60; p.pas(1 / 60, j, () => 80, () => null, w, () => o.cache ?? true); p.rouler(1 / 60, j, w); faits.push(...p.evenements.splice(0)); if (p.auto && p.vit > 5) pres = Math.min(pres, Math.hypot(p.x - j.x, p.z - j.z)); o.chaque?.(p, t, j); }
  return { p, faits, t, j, pres };
}
test("poursuite : la voiture n'accélère pas plus que sa fiche ne le permet", () => {
  for (const f of Object.values(parcPolice()).filter((q) => !q.id.endsWith("_gend"))) {
    const v: number[] = []; let pire = 0, haut = 0; const { p } = chasse(() => 170, { fiche: f, duree: 26, chaque: (q) => { v.push(q.vit); const a = (q.vit - (v.at(-13) ?? 0)) * 5; /* moyenne sur 0,2 s : au démarrage l'embrayage pousse par à-coups */ if (q.vit > 3) pire = Math.max(pire, a); haut = Math.max(haut, q.vit); } });
    // À moto, la limite est celle où la roue avant se lève.
    assert.ok(pire < ("cgHauteur" in f && !("carrosserie" in f.visuel) ? (f.cgArriere / f.cgHauteur) * 9.81 : 11), `${f.id} : ${pire.toFixed(1)} m/s²`); assert.ok(haut > 30 && haut < p.auto!.vmax + 2, `${f.id} : ${(haut * 3.6).toFixed(0)} km/h`);
  }
});
test("poursuite : elle contourne une voiture arrêtée, et un mur l'arrête au lieu d'être traversé", () => {
  const u = voitureArretee(2, -900), libre = chasse((t) => (t < 60 ? 110 : 0), { monde: mondePlat({ usagers: [u], voie: () => ({ route: "essai", d: 0, tx: 0, tz: -1, trace: { r: { largeur: 11 } } }) as never }), duree: 45 });
  assert.ok(u.libre === 0 && Math.hypot(u.vx, u.vz) < 0.1, "percutée"); assert.ok(libre.p.z < -1000, `restée derrière : ${libre.p.z.toFixed(0)}`);
  const M = mur(-60, -300, 60, -300), mure = chasse(() => 110, { monde: mondePlat({ obstacles: () => [M] }), duree: 40 }); assert.ok(mure.p.z > -300.5, `mur traversé : ${mure.p.z.toFixed(0)}`); assert.ok(mure.p.chasse!.degats.total > 0);
});
test("poursuite : abîmée mais roulante elle continue, hors service elle s'arrête et la plaque est relevée", () => {
  let fait = false; const a = chasse(() => 110, { duree: 45, chaque: (p, t) => { if (t > 20 && !fait) { fait = true; p.auto!.encaisser(p.x + 0.9, p.z, 9); } } }); assert.ok(a.p.auto!.degats.total > 0.02); assert.equal(a.p.etat, "poursuite"); assert.ok(a.p.vit > 25);
  const b = chasse(() => 110, { duree: 30, chaque: (p, t) => { if (t > 20 && p.auto) p.auto.degats.moteurCasse = true; } }); assert.equal(b.p.etat, "epave"); assert.ok(b.faits.includes("panne") && b.p.refus);
  // En panne juste après l'ordre d'arrêt : le joueur n'a pas eu le temps d'obéir, ce n'est pas un refus.
  let ordre = Infinity; const c = chasse(() => 110, { duree: 40, chaque: (p, t) => { if (p.ordre >= 0) ordre = Math.min(ordre, t); if (t > ordre + 2 && p.auto) p.auto.degats.moteurCasse = true; } }); assert.ok(c.faits.includes("panne") && !c.p.refus && !c.p.enFuite);
});
test("poursuite : semée au-delà de 5 km et hors de vue seulement", () => {
  const vite = (_: number, p: Patrouille) => (p.auto && p.auto.voiture.vitesse > 1 ? 420 : 130), loin = (r: { p: Patrouille; j: { x: number; z: number } }) => Math.hypot(r.p.x - r.j.x, r.p.z - r.j.z);
  const vu = chasse(vite, { duree: 130, cache: false, fiche: parcPolice().suv }); assert.ok(loin(vu) > SEMEE, `${loin(vu).toFixed(0)} m`); assert.equal(vu.p.etat, "poursuite", "encore en vue"); assert.ok(!vu.faits.includes("perdu"));
  const cache = chasse(vite, { duree: 130, fiche: parcPolice().suv, fin: (p) => p.etat === "loin" }); assert.deepEqual(cache.faits, ["ordre", "refus", "perdu"]); assert.ok(loin(cache) > SEMEE - 50);
});
test("queue de poisson : après un refus elle double, se rabat et oblige à s'arrêter, sans toucher", () => {
  // Il ralentit quand elle est devant lui, comme le ferait n'importe qui.
  let k = 110, coupe = false; const lui = { x: 2, z: 0 }, monde = mondePlat({ voie: voieDroite(12), suite: (n) => devant(lui, n) });
  const r = chasse((_, p) => { if (p.auto?.manoeuvre === "coupe") { coupe = true; k = Math.max(0, Math.min(k, p.vit * 3.6 - 5)); } return k; }, { duree: 130, monde, chaque: (_p, _t, j) => { lui.z = j.z; }, fin: (p) => p.etat === "controle" });
  assert.ok(coupe, "ne s'est pas rabattue"); assert.equal(r.p.etat, "controle"); assert.ok(r.p.z < r.j.z, "arrêtée devant lui"); assert.ok(r.pres > 1.9, `à ${r.pres.toFixed(2)} m`);
});
test("queue de poisson : s'il pile, elle s'arrête plus loin puis recule jusqu'à lui", () => {
  let k = 95, pile = false, ecart = 0; const lui = { x: 2, z: 0 }, monde = mondePlat({ voie: voieDroite(12), suite: (n) => devant(lui, n) });
  const r = chasse((_, p) => { if (p.auto?.manoeuvre === "coupe") pile = true; if (!pile) return 110; k = Math.max(0, k - 0.5); return k; }, { duree: 150, monde, chaque: (p, _t, j) => { lui.z = j.z; if (k === 0) ecart = Math.max(ecart, j.z - p.z); }, fin: (p) => p.etat === "controle" });
  assert.ok(pile); assert.ok(ecart > 24, `arrêtée à ${ecart.toFixed(0)} m`); assert.equal(r.p.etat, "controle"); assert.ok(r.p.z < r.j.z - 6, "sans le toucher");
});
test("autoroute : l'équipe de mesure est un à deux kilomètres avant l'aire, du côté du joueur", () => {
  const M = MONDES_PRETS[0], carte = construireCarteMonde(genererMonde(M.graine, M.id, M.nom)); let n = 0;
  for (const r of carte.routes) if (r.autoroute && r.terrePlein && !r.bretelle) for (const sens of [1, -1] as const) for (let s = 100; s < r.points.at(-1)!.s; s += 900) {
    const e = embuscadeDevant(carte, r.id, s, sens, () => 0.5); if (!e) continue; n++; const l = routeDevant(carte, r.id, s, sens, 6500), m = (q: Poste) => { let k = l[0]; for (const c of l) if (Math.hypot(c.p.x - q.x, c.p.z - q.z) < Math.hypot(k.p.x - q.x, k.p.z - q.z)) k = c; return k; };
    const a = m(e.mesure), b = m(e.aire); assert.ok(b.m - a.m > 1000 && b.m - a.m < 2300, `${(b.m - a.m).toFixed(0)} m entre les deux`); assert.ok(a.m > 400); assert.equal(e.mesure.sens, a.sens); assert.ok((carte.bordRoute?.(e.aire.px, e.aire.pz) ?? 9) > 1);
  }
  assert.ok(n > 8, `${n} embuscades`); assert.equal(embuscadeDevant(carte, "vallee-nord", 100, 1, () => 0.5), null);
});
test("autoroute : l'équipe de l'aire part d'avance et roule déjà quand le joueur arrive", () => {
  const p = new Patrouille(() => 0.5), aire: Poste = { ...poste, z: -1500, pz: -1500 }, j = { x: 2, z: 250, y: 0, vitesse: 0 }, faits: string[] = [], w = mondePlat({ voie: voieDroite(21.4, { demi: 1.5 }, -4.75), suite: (n) => devant(j, n) }); p.poserEmbuscade({ mesure: { ...poste, limite: 130 }, aire }, parcPolice().break); let vu = -1, ecart = 0;
  for (let t = 0; t < 60 && vu < 0; t += 1 / 60) { j.vitesse = 175 / 3.6; j.z -= j.vitesse / 60; p.pas(1 / 60, j, (q) => q.limite, () => null, w); p.rouler(1 / 60, j, w); faits.push(...p.evenements.splice(0)); if (p.auto && j.z < p.z + 6) { vu = p.vit * 3.6; ecart = Math.abs(j.x - p.x); } }
  assert.ok(vu > 100, `${vu.toFixed(0)} km/h à sa hauteur`); assert.ok(ecart > 1.6, "pas dans ses roues"); assert.ok(p.mesure > 165);
  const doux = new Patrouille(() => 0.5); doux.poserEmbuscade({ mesure: { ...poste, limite: 130 }, aire }); j.z = 250; for (let t = 0; t < 40; t += 1 / 60) { j.vitesse = 128 / 3.6; j.z -= j.vitesse / 60; doux.pas(1 / 60, j, (q) => q.limite, () => null, w); } assert.ok(!doux.auto, "aucune interception sans excès");
});
test("joueur accidenté : les agents se garent et viennent à lui, la dépanneuse attend, un quart de minute au plus", () => {
  let arret = -1, plus = 0; const r = chasse((t, p) => { if (p.ordre >= 0 && arret < 0) arret = t; return arret < 0 ? 110 : 0; }, { duree: 60, chaque: (p, _t, j) => { if (j.vitesse === 0 && p.enApproche(j)) plus += 1 / 60; }, fin: (p) => p.etat === "controle" });
  assert.equal(r.p.etat, "controle"); assert.ok(r.p.enApproche(r.j)); assert.ok(plus < 15, `${plus.toFixed(1)} s`); assert.ok(r.p.interpeller(r.j)); assert.ok(!r.p.enApproche(r.j));
});
test("coupé d'intervention : parfois seulement", () => { let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647; const n = Array.from({ length: 400 }, () => intercepteur(alea)).filter((f) => f.id === "police_coupe").length; assert.ok(n > 60 && n < 140, String(n)); });
test("sanctions : confiscation au premier refus d'obtempérer, facture de la police gardée au courrier", () => {
  assert.ok(confisque({ refus: true, delit: false, recidive: false })); assert.ok(!confisque({ refus: false, delit: true, recidive: false })); assert.ok(confisque({ refus: false, delit: true, recidive: true })); assert.ok(REFUS.aggrave > REFUS.amende);
  const l = degatsPolice(4300); assert.deepEqual(lireCourrier(JSON.parse(JSON.stringify([l]))), [l]); assert.equal(l.points, 0);
});

test("accident en pleine poursuite : la dépanneuse n'efface jamais la contravention", () => {
  // Ordre donné ou pas encore, refus ou non : les agents passent d'abord, et changer d'endroit laisse la plaque relevée.
  for (const [ordre, refus] of [[-1, false], [0, false], [5, true]] as const) {
    const neuve = () => { const q = new Patrouille(() => 0.5) as unknown as Record<string, unknown> & Patrouille; q.etat = "poursuite"; q.refus = refus; q.ordre = ordre; q.x = 0; q.z = 40; q.px = 0; q.pz = 0; return q; };
    const j = { x: 0, y: 0, z: 0, vitesse: 0, cap: 0 } as never, a = neuve(); assert.ok(a.engagee); assert.ok(a.interpeller(j)); assert.deepEqual(a.evenements, ["fenetre"]);
    const b = neuve(); b.pas(1 / 60, { x: 900, y: 0, z: 0, vitesse: 0, cap: 0 } as never, () => 80, () => null); assert.deepEqual(b.evenements, [refus ? "perdu" : "releve"]);
  }
});
