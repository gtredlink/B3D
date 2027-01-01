// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { limiteRelevee } from "../src/carte/limites.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { JOURNEE } from "../src/assurance.ts";
import { avancerPermis, ECOLE, etudier, faireStage, lirePermis, permisNeuf, retirer, sanctionner, STAGE, stagePossible, vitesseRetenue, BOITIER, proposerBoitier, prixBoitier } from "../src/permis.ts";
import { Patrouille } from "../src/police.ts";
import { mondePlat } from "./solPolice.ts";
import { placerRadars, posteDevant, franchit, genreRoute, type Poste } from "../src/carte/radars.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";

test("excès de vitesse : marge technique et barème français", () => {
  assert.equal(vitesseRetenue(97), 92); assert.equal(vitesseRetenue(140), 133);
  assert.equal(sanctionner(85, 80), null, "dans la marge, rien");
  const cas: [number, number, number, number][] = [[88, 80, 68, 0], [90, 80, 68, 1], [60, 50, 135, 1], [107, 80, 135, 2], [120, 80, 135, 3], [130, 80, 135, 4], [150, 80, 300, 6], [140, 130, 68, 0]];
  for (const [v, l, amende, points] of cas) { const s = sanctionner(v, l)!; assert.deepEqual([s.amende, s.points], [amende, points], `${v} pour ${l}`); }
  assert.equal(sanctionner(150, 80)!.delit, true); assert.ok(sanctionner(150, 80, true)!.amende > 300);
});
test("permis : récupération, stage, zéro point et nouveau permis probatoire", () => {
  const p = permisNeuf(); retirer(p, 1); assert.equal(p.points, 11); assert.equal(avancerPermis(p, JOURNEE), 1); assert.equal(p.points, 12);
  retirer(p, 6, true); assert.ok(p.recidive > 0); assert.ok(stagePossible(p, 1000)); assert.ok(!stagePossible(p, 10)); faireStage(p); assert.equal(p.points, 10); assert.ok(!stagePossible(p, 1000), "pas deux stages de suite");
  avancerPermis(p, STAGE.delai); assert.ok(stagePossible(p, 1000));
  assert.ok(retirer(p, 6) === false && retirer(p, 6) === true); assert.equal(p.points, 0); assert.equal(p.ecole, ECOLE);
  let t = 0; while (!etudier(p, 0.5)) t += 0.5; assert.ok(t > 58 && t < 61); assert.deepEqual([p.points, p.max], [6, 6]);
  avancerPermis(p, 6 * JOURNEE + 1); assert.deepEqual([p.points, p.max], [12, 12]);
  assert.deepEqual(lirePermis({ points: "x", ecole: NaN }), permisNeuf()); assert.equal(lirePermis({ points: 0 }).ecole, ECOLE);
});

const M = MONDES_PRETS[0], carte = construireCarteMonde(genererMonde(M.graine, M.id, M.nom));
test("radars : quatre sur l'île, éloignés, annoncés dans le bon sens, hors de la chaussée", () => {
  const R = placerRadars(carte); assert.equal(R.length, 5); assert.deepEqual(R.map((r) => genreRoute(carte.routes.find((q) => q.id === r.route)!)), ["autoroute", "autoroute", "route", "route", "ville"]); assert.equal(R.filter((r) => r.face).length, 1, "un radar de face pour quatre de dos");
  for (const [i, r] of R.entries()) {
    assert.ok((carte.bordRoute?.(r.px, r.pz) ?? 9) > 0.9, `${r.route} : sur la route`);
    const devant = (r.x - r.panneau.x) * r.panneau.tx + (r.z - r.panneau.z) * r.panneau.tz; assert.ok(devant > 60, `${r.route} : panneau après le radar`);
    for (const q of R.slice(i + 1)) assert.ok(Math.hypot(q.x - r.x, q.z - r.z) > 1500, "deux radars trop proches");
    const d = r.demi / 2, x = r.x - r.tz * d, z = r.z + r.tx * d;
    assert.ok(franchit(r, x - r.tx, z - r.tz, x + r.tx, z + r.tz, r.y)); assert.ok(!franchit(r, x + r.tx, z + r.tz, x - r.tx, z - r.tz, r.y), "contresens");
  }
});

const poste: Poste = { route: "essai", s: 0, sens: 1, limite: 80, x: 0, y: 0, z: 0, tx: 0, tz: -1, demi: 5, px: 7, py: 0, pz: 0 };
const plat = mondePlat();
function rouler(kmh: (t: number) => number, duree: number) {
  const p = new Patrouille(() => 0.5); p.poser(poste); const j = { x: 2, z: 300, y: 0, vitesse: 0 }, faits: string[] = []; let pres = Infinity;
  for (let t = 0; t < duree; t += 1 / 60) {
    j.vitesse = kmh(t) / 3.6; j.z -= j.vitesse / 60; p.pas(1 / 60, j, () => 80, () => null, plat); p.rouler(1 / 60, j, plat); faits.push(...p.evenements.splice(0));
    if (p.etat === "controle") p.arriver(); if (p.etat === "poursuite" && p.vit > 15) pres = Math.min(pres, Math.hypot(p.x - j.x, p.z - j.z));
  }
  return { p, faits, pres };
}
test("police : laisse passer qui respecte la limite, intercepte un excès, s'arrête derrière sans percuter", () => {
  assert.equal(rouler(() => 84, 90).p.etat, "loin", "loin derrière, la patrouille est oubliée"); assert.deepEqual(rouler(() => 84, 30).faits, []);
  const { p, faits, pres } = rouler((t) => (t < 14 ? 125 : Math.max(0, 125 - (t - 14) * 18)), 50);
  assert.deepEqual(faits, ["ordre", "fenetre"]); assert.equal(p.etat, "attente"); assert.ok(pres > 6.5, `trop près : ${pres.toFixed(1)} m`); assert.ok(Math.abs(p.x - 2) < 0.4, "rangée dans la trace"); assert.ok(p.mesure > 120 && !p.refus);
  p.conclure(); assert.equal(p.etat, "repart");
});
test("police : bouger pendant le contrôle l'interrompt, la fenêtre ne s'ouvre qu'à l'arrêt, s'enfuir est un refus", () => {
  // Arrêt, puis quelques mètres roulés pendant que l'agent marche, puis nouvel arrêt.
  const mener = (reprise: (t: number) => number, duree: number) => {
    const p = new Patrouille(() => 0.5); p.poser(poste); const j = { x: 2, z: 300, y: 0, vitesse: 0 }, faits: string[] = []; let t0 = -1;
    for (let t = 0; t < duree; t += 1 / 60) {
      if (p.etat === "controle" && t0 < 0) t0 = t;
      j.vitesse = (t0 >= 0 ? reprise(t - t0) : t < 14 ? 125 : Math.max(0, 125 - (t - 14) * 18)) / 3.6; j.z -= j.vitesse / 60; p.pas(1 / 60, j, () => 80, () => null, plat); p.rouler(1 / 60, j, plat);
      if (p.retient && t0 >= 0 && t - t0 > 1) { p.arriver(); if (p.etat === "attente") assert.ok(j.vitesse < 0.6, "fenêtre ouverte en roulant"); } faits.push(...p.evenements.splice(0));
    }
    return faits;
  };
  assert.deepEqual(mener((t) => (t > 0.5 && t < 2 ? 20 : 0), 50), ["ordre", "bouge", "fenetre"]);
  assert.deepEqual(mener((t) => Math.min(90, t * 15), 45).slice(0, 3), ["ordre", "bouge", "refus"]);
});
test("police : ne pas s'arrêter devient un refus d'obtempérer", () => {
  assert.deepEqual(rouler((t) => (t < 60 ? 150 : 480), 200).faits, ["ordre", "refus", "perdu"]);
});
test("police : une place se trouve devant le joueur, au bord de sa route", () => {
  const r = carte.routes.find((q) => q.id === "vallee-nord")!, a = r.points[20], p = posteDevant(carte, a.x, a.z, Math.atan2(a.tx, -a.tz), r.id, () => 0.4);
  assert.ok(p); assert.ok((p!.x - a.x) * a.tx + (p!.z - a.z) * a.tz > 200); assert.ok((carte.bordRoute?.(p!.px, p!.pz) ?? 9) > 2);
});

test("boîtier d'alerte : proposé une fois au premier contrôle croisé, une fois à la première contravention", () => {
  const p = permisNeuf(); assert.equal(proposerBoitier(p, "proposeVue", 10), false, "compte trop bas : l'offre attend"); assert.ok(proposerBoitier(p, "proposeVue", 500)); assert.ok(!proposerBoitier(p, "proposeVue", 500));
  const relu = lirePermis(JSON.parse(JSON.stringify(p))); assert.ok(!proposerBoitier(relu, "proposeVue", 500)); assert.ok(proposerBoitier(relu, "proposePv", 500)); assert.ok(!proposerBoitier(relu, "proposePv", 500));
  assert.ok(!proposerBoitier({ ...permisNeuf(), boitier: true, abonne: true }, "proposePv", 500)); assert.equal(prixBoitier({ ...permisNeuf(), boitier: true }), BOITIER.abonnement);
});

test("contrôle posté après une baisse de limite : on n'est jugé que sur la limite de l'endroit où l'on roulait", () => {
  // 80 jusqu'à 90 m de la voiture, 50 ensuite ; le conducteur ralentit au panneau.
  const limite = (p: Poste) => (p.s < -90 ? 80 : 50), essai = (vite: number, lent: number) => {
    const p = new Patrouille(() => 0.5); p.poser(poste); const j = { x: 2, z: 300, y: 0, vitesse: 0 };
    for (let i = 0; i < 3000 && j.z > -20 && p.etat === "poste"; i++) { j.vitesse = (j.z > 92 ? vite : lent) / 3.6; j.z -= j.vitesse * 0.02; p.pas(0.02, j, limite, () => null); }
    return p;
  };
  assert.equal(essai(77, 45).etat, "poste", "77 sous 80 puis 45 sous 50 : rien à dire");
  const pris = essai(77, 72); assert.notEqual(pris.etat, "poste"); assert.equal(pris.limite, 50);
});
test("limite relevée : soixante mètres pour ralentir après un panneau, rien au sortir d'un carrefour", () => {
  const r = { id: "essai", surface: "bitume", points: [{ s: 0 }, { s: 1000 }], hameaux: [{ s0: 400, s1: 600 }] } as unknown as Parameters<typeof limiteRelevee>[0], haut = limiteRelevee(r, 300, false, 1)!;
  assert.ok(haut > 50); assert.equal(limiteRelevee(r, 440, false, 1), haut); assert.equal(limiteRelevee(r, 470, false, 1), 50); assert.equal(limiteRelevee(r, 560, false, -1), haut); assert.equal(limiteRelevee(r, 30, false, 1), null);
});
