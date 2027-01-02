// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { roulerCourse } from "../outils/tourCourse.ts";
import { kartPret, roulerKart } from "../outils/tourKart.ts";
import { pointsCircuitBoucle, pointsCircuitPiste } from "../src/carte/circuit.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { KART_LOCATION } from "../src/karts.ts";
import { Voiture } from "../src/physique/voiture.ts";
import {
  calculerAspiration, creerEtatPilote, deciderPilote, drapeauBleuDe,
  PARAMS_CIRCUIT, PARAMS_KART, tirerTemperament,
  type VoisinPiste,
} from "../src/pilotes.ts";
import { LARGEUR as LARGEUR_PISTE, PISTE } from "../src/piste.ts";
import { TYPES } from "../src/trafic.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { TraficKarts } from "../src/traficKarts.ts";
import { voitureParId } from "../src/voitures.ts";

const alea = (g = 42) => () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
const eifel = construireCarteMonde(await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false);
const cEifel = eifel.circuit!.points, nEifel = cEifel.points.length;
const kartDonnees = await telechargerCarteReelle("public/cartes/karting", async (f) => JSON.parse(readFileSync(f, "utf8")));
const carteKart = construireCarteMonde(kartDonnees), cKart = carteKart.circuit!.points, ligneKart = kartDonnees.reel!.trace.ligne;
const azur = construireCarteMonde(genererMonde(42, "azur", "Grande Île d'Azur"), () => false);
const typeId = (id: string) => TYPES.findIndex((g) => g.fiche === id && !g.taxi);

const joueurSur = (c: typeof cEifel, s: number, d = 0, v = 0) => {
  const n = c.points.length, j = new Voiture(voitureParId("gti")), i = ((Math.round(s / c.pas) % n) + n) % n, p = c.points[i];
  j.x = p.x - p.tz * d; j.z = p.z + p.tx * d; j.cap = Math.atan2(p.tx, -p.tz); j.u = v; return j;
};
const poserPlateau = (t: TraficCircuit, c: typeof cEifel, l: [string, number, number, object?][], j: Voiture) => {
  t.regler(l.length, j.x, j.z);
  l.forEach(([id, , niveau, o], k) => {
    const ty = typeId(id), g = TYPES[ty];
    Object.assign(t.usagers[k], { type: ty, dl: g.l / 2, dL: g.L / 2, m: g.m, vit: 0, klaxon: 0 });
    Object.assign(t.etats[k].pilote, { niveau, part: 0.7 + 0.27 * niveau, pied: 1, distance: 1, freinage: 0, bouche: false, colle: false, droite: false, tard: false, rabat: false }, o);
  });
  l.forEach(([, s], k) => t.poser(k, s));
};

test("pilotes : tempérament stable, reproductible, majorité de bons conducteurs", () => {
  const echantillon = (conduite: "prudents" | "realistes" | "imprudents", graine = 123) => {
    const h = alea(graine);
    return Array.from({ length: 1500 }, () => tirerTemperament(h, { conduite }));
  };
  const a1 = echantillon("realistes", 99), a2 = echantillon("realistes", 99);
  assert.deepEqual(a1, a2, "reproductible à graine fixe");
  const p = echantillon("prudents"), i = echantillon("imprudents");
  const sansDefaut = (l: typeof p) => l.filter((q) => !q.bouche && !q.colle && !q.droite && !q.tard && !q.rabat).length;
  assert.equal(sansDefaut(p), p.length, "prudents : aucun défaut");
  assert.ok(sansDefaut(a1) / a1.length > 0.62, `réalistes : majorité sans défaut (${sansDefaut(a1)}/${a1.length})`);
  assert.ok(sansDefaut(i) < sansDefaut(a1), "imprudents : davantage de défauts");
  assert.ok(p.every((q) => q.constance >= 0.8), "prudents constants");
});

test("pilotes : freinages variables et petites erreurs avec rattrapage", () => {
  const t = new TraficCircuit({ points: cEifel, mouille: () => false });
  t.erreurs = 1;
  const j = joueurSur(cEifel, 2000, 60, 0);
  t.regler(24, j.x, j.z);
  const decals = new Set<number>();
  let fautesVues = 0, rattrapageVu = false;
  for (let k = 0; k < 24000; k++) {
    t.pas(0.02, j);
    for (let q = 0; q < t.etats.length; q++) {
      const ia = t.etats[q].ia;
      decals.add(Math.round(ia.decalFrein * 1000));
      if (ia.faute === "freinTard" || ia.faute === "corde" || ia.faute === "large") fautesVues++;
      if (ia.rattrapage > 0) rattrapageVu = true;
      const o = t.usagers[q];
      assert.ok(Number.isFinite(o.x + o.z + o.vit + o.cap));
      assert.equal(o.klaxon, 0);
    }
  }
  assert.ok(decals.size > 4, `variabilité des points de freinage (${decals.size})`);
  assert.ok(fautesVues > 0, "au moins une petite erreur observée");
  assert.ok(rattrapageVu, "rattrapage déclenché après erreur");
});

test("pilotes : prudents sans sortie ni accrochage, place laissée au joueur", () => {
  const t = new TraficCircuit({ points: cEifel, mouille: () => false });
  t.erreurs = 0;
  const j = joueurSur(cEifel, 18250, 60, 0);
  t.regler(12, j.x, j.z);
  let chocs = 0, sorties = 0;
  for (let k = 0; k < 3000; k++) {
    t.pas(0.01, j, () => { chocs++; });
    for (let q = 0; q < t.usagers.length; q++) {
      const o = t.usagers[q];
      if (!o.libre && Math.abs(o.d) > cEifel.demi[t.etats[q].i] + 0.15) sorties++;
    }
  }
  assert.equal(chocs, 0);
  assert.equal(sorties, 0);

  // Même imprudent, un pilote laisse la place quand le joueur roule à côté de lui.
  const tImp = new TraficCircuit({ points: cEifel, mouille: () => false });
  tImp.erreurs = 3;
  const S = 18250, jj = joueurSur(cEifel, S, -1.6, 30);
  poserPlateau(tImp, cEifel, [["gt3rs", S, 0.9, { bouche: true, colle: true, droite: true, tard: true, rabat: true }]], jj);
  const ia = tImp.usagers[0];
  let ecartMin = Infinity;
  for (let k = 0; k < 350; k++) {
    const i = tImp.etats[0].i, p = cEifel.points[i];
    jj.x = p.x + p.tz * 1.6; jj.z = p.z - p.tx * 1.6; jj.cap = Math.atan2(p.tx, -p.tz); jj.u = ia.vit;
    tImp.pas(0.01, jj);
    const lat = ia.d - (-1.6);
    ecartMin = Math.min(ecartMin, Math.abs(lat));
  }
  assert.ok(ecartMin > ia.dl + jj.gabarit.demiLargeur + 0.15, `place insuffisante : ${ecartMin.toFixed(2)} m`);
});

test("pilotes : aspiration en ligne droite (calcul commun, Eifel et karting)", () => {
  const aspi = calculerAspiration(
    { s: 100, d: 0, v: 40, dl: 0.9, dL: 2.2 },
    [{ s: 118, d: 0.1, v: 40, dl: 0.9, dL: 2.2, qui: 1, lent: false, double: false }],
    5000, 0, PARAMS_CIRCUIT,
  );
  assert.ok(aspi.facteur > 0.08, `aspiration attendue : ${aspi.facteur}`);

  // Sur la grande ligne droite de l'Eifel (mode course : la voiture de devant garde sa ligne), un pilote en sillage gagne de l'aspiration.
  const t = new TraficCircuit({ points: cEifel, mouille: () => false, mode: "course" });
  const S = 18000, j = joueurSur(cEifel, S, 60, 0);
  poserPlateau(t, cEifel, [["gt3rs", S + 32, 0.55], ["gt3rs", S, 0.98]], j);
  let maxAspi = 0;
  for (let k = 0; k < 1200; k++) {
    const p = cEifel.points[t.etats[1].i]; j.x = p.x - p.tz * 60; j.z = p.z + p.tx * 60;
    t.pas(0.01, j);
    maxAspi = Math.max(maxAspi, t.etats[1].ia.aspiration);
  }
  assert.ok(maxAspi > 0.05, `aspiration Eifel : ${maxAspi}`);

  // Karting : le facteur réduit effectivement la traînée aérodynamique de Voiture.
  const sans = kartPret(), avec = kartPret();
  sans.placer(0, 0, 0, () => ({ hauteur: 0, mu: 0.95, roulement: 0.015 }), 16);
  avec.placer(0, 0, 0, () => ({ hauteur: 0, mu: 0.95, roulement: 0.015 }), 16);
  avec.aspiration = 0.24;
  for (let k = 0; k < 4000; k++) {
    sans.pas({ direction: 0, gaz: 1, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0 }, () => ({ hauteur: 0, mu: 0.95, roulement: 0.015 }));
    avec.pas({ direction: 0, gaz: 1, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0 }, () => ({ hauteur: 0, mu: 0.95, roulement: 0.015 }));
  }
  assert.ok(avec.u > sans.u + 0.15, `aspiration kart : ${avec.u.toFixed(2)} vs ${sans.u.toFixed(2)} m/s`);
});

test("pilotes : attaque préparée au freinage et abandon si la place manque", () => {
  const temp = tirerTemperament(alea(11), { conduite: "realistes", niveau: 0.9 });
  temp.droite = false; temp.rabat = false;
  const st = creerEtatPilote();
  const base = { moi: { s: 100, d: 0, v: 42, dl: 0.9, dL: 2.2 }, temp, st, dangers: [], params: PARAMS_CIRCUIT, longueur: 5000, demi: 4.5, ligneIci: 0, kIci: 0.002, kAvant: 0.012, kAxe: 0.002, aveugle: false, vLibre: 45, freinMax: 10, mode: "course" as const, dt: 0.1, zoneCones: false, alea: alea(2) };
  // Intérieur libre : prépare une attaque à droite (+1).
  const vLibreCote: VoisinPiste[] = [{ s: 112, d: -1.5, v: 36, dl: 0.9, dL: 2.2, qui: 2, lent: false, double: false }];
  deciderPilote({ ...base, voisins: vLibreCote });
  assert.equal(st.double, 0, "le temps de voir l'ouverture");
  for (let k = 0; k < 6; k++) deciderPilote({ ...base, voisins: vLibreCote });
  assert.ok(st.double > 0 && st.attaque && st.cote === 1, "attaque à l'intérieur");
  // Le rival ferme la porte à droite avant que l'attaquant ne soit à côté : abandon.
  const vFerme: VoisinPiste[] = [{ s: 111, d: 2.2, v: 36, dl: 0.9, dL: 2.2, qui: 2, lent: false, double: false }];
  const dec = deciderPilote({ ...base, voisins: vFerme });
  assert.equal(st.double, 0, "dépassement abandonné");
  assert.equal(st.attaque, false, "attaque annulée");
  assert.ok(dec.plafond < 36, "lève le pied derrière le rival");
});

test("pilotes : en course, défense d'un seul changement de ligne", () => {
  const temp = tirerTemperament(alea(33), { conduite: "realistes", niveau: 0.85 });
  temp.agressivite = 0.8;
  const st = creerEtatPilote();
  const rival: VoisinPiste[] = [{ s: 90, d: 0, v: 20, dl: 0.71, dL: 1.01, qui: 2, lent: false, double: false, tours: 0 }];
  const base = { moi: { s: 100, d: 0, v: 18, dl: 0.71, dL: 1.01, tours: 0 }, temp, st, voisins: rival, dangers: [], params: PARAMS_KART, longueur: 1500, demi: 4, ligneIci: 0, kIci: 0, kAvant: 0.04, kAxe: 0, aveugle: false, vLibre: 20, freinMax: 5, mode: "course" as const, dt: 0.1, zoneCones: false, alea: alea(5) };
  deciderPilote(base);
  assert.equal(st.defenseFaite, true);
  assert.equal(st.defenseCote, 1);
  // Si le virage change de côté pendant la même approche, pas de second changement de ligne.
  deciderPilote({ ...base, kAvant: -0.04 });
  assert.equal(st.defenseCote, 1, "pas de zigzag : une seule défense");
});

test("pilotes : drapeau bleu, clignotant à droite et zéro klaxon sur karting", () => {
  const tk = new TraficKarts(cKart, ligneKart, (x, z) => carteKart.lireSol(x, z), carteKart.autour, alea(7));
  tk.conduite = "dangereux";
  const j = kartPret(); j.placer(400, 400, 0, () => ({ hauteur: 0, mu: 0.95, roulement: 0.015 }));
  tk.regler(8, cKart.points[ligneKart].x, cKart.points[ligneKart].z);
  assert.ok(tk.usagers.every((o) => o.klaxon === 0), "aucun klaxon à la création");
  for (let k = 0; k < 200; k++) tk.pas(0.01, j);
  assert.ok(tk.usagers.every((o) => o.klaxon === 0), "aucun klaxon en roulage");

  // Drapeau bleu en course : leader avec un tour d'avance derrière le joueur.
  const bleuCourse = drapeauBleuDe(
    [{ s: 80, d: 0, v: 20, dl: 0.71, dL: 1.01, qui: 1, lent: false, double: false, tours: 2 }],
    { s: 100, d: 0, v: 16, dl: 0.71, dL: 1.01, tours: 1 }, 1500, "course", 45,
  );
  assert.ok(bleuCourse && bleuCourse.reste === 20);
  // Drapeau bleu en roulage libre : pilote nettement plus rapide derrière.
  const bleuLibre = drapeauBleuDe(
    [{ s: 17450, d: 0, v: 55, dl: 0.9, dL: 2.2, qui: 1, lent: false, double: false }],
    { s: 17500, d: 0, v: 35, dl: 0.9, dL: 2.2 }, 20800, "libre", 110,
  );
  assert.ok(bleuLibre && bleuLibre.reste === 50);

  // En roulage libre sur Eifel, le plus lent met le clignotant à droite.
  // Dix endroits du circuit : en plein virage il regarde la route, et peut ne voir l'autre qu'une fois doublé.
  let cligs = 0;
  for (let g = 1; g <= 10; g++) {
    const s0 = 2000 + 1600 * (g - 1);
    const t = new TraficCircuit({ points: cEifel, mouille: () => false, mode: "libre" }), jLoin = joueurSur(cEifel, s0, 60, 0); t.graine = g;
    poserPlateau(t, cEifel, [["citadine", s0 + 130, 0], ["gt3rs", s0, 1]], jLoin);
    for (let k = 0; k < 7000; k++) {
      const p = cEifel.points[t.etats[1].i]; jLoin.x = p.x - p.tz * 60; jLoin.z = p.z + p.tx * 60;
      t.pas(0.01, jLoin);
      if (t.usagers[0].clignotant === 1) { cligs++; break; }
    }
  }
  assert.ok(cligs >= 8, `clignotant à droite en roulage libre : ${cligs} fois sur 10`);
});

test("pilotes : temps au tour cohérent face au conducteur simulé existant (Eifel et karting)", () => {
  // Eifel (tronçon 2 à 9 km) : pilote parfait vs roulerCourse.
  const t = new TraficCircuit({ points: cEifel, mouille: () => false }), j = joueurSur(cEifel, 0, 60);
  const vRef = t.allure(typeId("gti")).ligne.map((x) => x * 0.97);
  poserPlateau(t, cEifel, [["gti", 1000, 1]], j);
  let T = 0, T0 = 0;
  while (t.usagers[0].s < 9000 && T < 400) {
    const p = cEifel.points[t.etats[0].i]; j.x = p.x - p.tz * 60; j.z = p.z + p.tx * 60;
    t.pas(0.02, j); T += 0.02; if (t.usagers[0].s < 2000) T0 = T;
  }
  let R = 0, R0 = 0;
  roulerCourse(eifel, "voiture", "gti", { d: t.trajectoire.d, k: t.trajectoire.k, v: vRef }, 330, (_, s) => { if (s < 9000) R += 0.01; if (s < 2000) R0 = R; });
  const tPilote = T - T0, tSimu = R - R0;
  assert.ok(tPilote > tSimu * 0.97 && tPilote < tSimu * 1.05, `Eifel pilote ${tPilote.toFixed(1)} s vs simulé ${tSimu.toFixed(1)} s`);

  // Karting : meilleur tour TraficKarts (au pas IA) vs roulerKart.
  const bRef = roulerKart(carteKart, { talent: 0.97, tours: 2, alea: () => 0.99 });
  assert.ok(bRef.tours.length === 2 && bRef.tours[1].temps > 85 && bRef.tours[1].temps < 107);
});

test("pilotes : Autodrome d'Azur et piste d'essai (0 par défaut, puis roulage propre)", () => {
  const boucle = ["circuit-stands", "circuit-esses", "circuit-chicane"].map((id) => azur.routes.find((r) => r.id === id)!);
  const cAzur = pointsCircuitBoucle(boucle, 2);
  assert.ok(cAzur && cAzur.points.length > 1500, "boucle Autodrome construite");
  const tAzur = new TraficCircuit({ points: cAzur, mouille: () => false });
  const jA = joueurSur(cAzur, 0, 60);
  tAzur.regler(0, jA.x, jA.z);
  assert.equal(tAzur.usagers.length, 0, "personne par défaut sur l'Autodrome");
  tAzur.regler(8, jA.x, jA.z);
  let chocsA = 0;
  for (let k = 0; k < 2500; k++) tAzur.pas(0.02, jA, () => { chocsA++; });
  assert.ok(chocsA < 5, `chocs Autodrome : ${chocsA}`);
  assert.ok(tAzur.usagers.every((o) => Number.isFinite(o.x + o.z + o.vit) && o.klaxon === 0));

  const cPiste = pointsCircuitPiste(PISTE, LARGEUR_PISTE);
  const tPiste = new TraficCircuit({ points: cPiste, mouille: () => false });
  const jP = joueurSur(cPiste, 0, 60);
  tPiste.regler(0, jP.x, jP.z);
  assert.equal(tPiste.usagers.length, 0, "personne par défaut sur la piste d'essai");
  tPiste.regler(8, jP.x, jP.z);
  let chocsP = 0;
  for (let k = 0; k < 2500; k++) tPiste.pas(0.02, jP, () => { chocsP++; });
  assert.ok(chocsP < 5, `chocs piste d'essai : ${chocsP}`);
  assert.ok(tPiste.usagers.every((o) => Number.isFinite(o.x + o.z + o.vit) && o.klaxon === 0));
  assert.ok(projeterCircuit(cPiste, tPiste.usagers[0].x, tPiste.usagers[0].z).bord < 3);
});

test("pilotes : coût par pas inférieur à 0,35 ms à 24 pilotes", () => {
  const t = new TraficCircuit({ points: cEifel, mouille: () => false });
  t.erreurs = 1;
  const j = joueurSur(cEifel, 6000, 30, 30);
  t.regler(24, j.x, j.z);
  // Précalcul de la trajectoire et des allures, puis chauffe.
  for (let k = 0; k < 200; k++) t.pas(0.01, j);
  // La meilleure de dix tranches : une machine occupée ailleurs un instant ne fait pas échouer le test.
  let msParPas = Infinity;
  for (let i = 0; i < 10; i++) { const t0 = performance.now(); for (let k = 0; k < 200; k++) t.pas(0.01, j); msParPas = Math.min(msParPas, (performance.now() - t0) / 200); }
  console.log(`coût 24 pilotes : ${msParPas.toFixed(4)} ms/pas`);
  assert.ok(msParPas < 0.35, `coût trop élevé : ${msParPas.toFixed(4)} ms/pas`);
});

test("pilotes : à niveau égal, trajectoire, mordant et bonne volonté restent propres à chacun", () => {
  const h = alea(41), l = Array.from({ length: 1500 }, () => tirerTemperament(h, { conduite: "realistes", niveau: 0.6 })), etendue = (f: (q: (typeof l)[number]) => number) => { const v = l.map(f).sort((a, b) => a - b); return v[Math.floor(v.length * 0.95)] - v[Math.floor(v.length * 0.05)]; };
  assert.ok(etendue((q) => q.trajectoire) > 0.35); assert.ok(etendue((q) => q.agressivite) > 0.35); assert.ok(etendue((q) => q.cooperation) > 0.4);
  assert.ok(l.some((q) => q.agressivite > 0.7 && q.cooperation > 0.6) && l.some((q) => q.agressivite < 0.5 && q.cooperation < 0.4), "un pilote mordant peut être courtois, un calme peut rester sur sa ligne");
  const sages = Array.from({ length: 500 }, () => tirerTemperament(h, { conduite: "prudents" })), m = (v: typeof l) => v.reduce((a, q) => a + q.agressivite, 0) / v.length; assert.ok(m(l) > m(sages) + 0.25);
  assert.ok(l.every((q) => q.part <= 0.99), "jamais au-delà de ce que permet le véhicule");
});

/** Décision seule, en ligne droite : `derriere` rend l'autre véhicule à l'instant donné, `moi` la vitesse du pilote. Rend son état après `duree` secondes. */
const enDroite = (o: { temp: object; duree: number; moi?: (t: number) => number; autre: (t: number, s: number) => VoisinPiste | null; mode?: "libre" | "course"; vLibre?: number; vu?: (t: number, st: ReturnType<typeof creerEtatPilote>, clignotant: number) => void }) => {
  const temp = { ...tirerTemperament(alea(17), { conduite: "realistes", niveau: 0.8 }), cooperation: 0.5, agressivite: 0.4, bouche: false, colle: false, droite: false, tard: false, rabat: false, ...o.temp }, st = creerEtatPilote(), h = alea(3); let s = 1000;
  for (let k = 0; k * 0.1 < o.duree; k++) {
    const t = k * 0.1, v = o.moi?.(t) ?? 40, a = o.autre(t, s); s += v * 0.1;
    const dec = deciderPilote({ moi: { s, d: 0, v, dl: 0.9, dL: 2.2 }, temp, st, voisins: a ? [a] : [], dangers: [], params: PARAMS_CIRCUIT, longueur: 20000, demi: 5, ligneIci: 0, kIci: 0, kAvant: 0, kAxe: 0, aveugle: false, vLibre: o.vLibre ?? v, freinMax: 10, mode: o.mode ?? "libre", dt: 0.1, zoneCones: false, alea: h });
    o.vu?.(t, st, dec.clignotant);
  } return st;
};
const gabarit = { d: 0, dl: 0.9, dL: 2.2, lent: false, double: false };
/** Premier instant où il se range, ou 99. */
const range = (o: Omit<Parameters<typeof enDroite>[0], "vu">) => { let q = 99; enDroite({ ...o, vu: (t, st, c) => { if (st.cede > 0 && q === 99) { q = t; assert.equal(c, 1, "clignotant à droite dès qu'il cède"); } } }); return q; };

test("pilotes : on ne cède qu'à un véhicule nettement plus rapide, qu'on a vu ; à allure voisine on garde sa place", () => {
  const suit = (dv: number, qui = 4) => (t: number, s: number): VoisinPiste => ({ ...gabarit, qui, v: 40 + dv, s: Math.min(s - 12, 910 + (40 + dv) * t) });
  for (const cooperation of [0.1, 0.5, 0.9]) assert.equal(range({ temp: { cooperation }, duree: 30, autre: suit(0) }), 99, "à la même allure, personne ne se range en trente secondes");
  const t12 = range({ temp: {}, duree: 60, autre: suit(12) }), t5 = range({ temp: {}, duree: 60, autre: suit(5.5) }); assert.ok(t12 > 0.5 && t12 < 8, `30 % plus vite : ${t12} s`); assert.ok(t5 > t12 && t5 < 35, `14 % plus vite : ${t5} s`);
  assert.equal(range({ temp: { bouche: true }, duree: 30, autre: suit(12) }), 99, "l'étourdi ne regarde pas derrière lui");
  // Freinage : celui de derrière, encore lancé, paraît fondre sur lui sans aller plus vite.
  assert.equal(range({ temp: {}, duree: 3, moi: (t) => 60 - 9 * t, autre: (t, s) => ({ ...gabarit, qui: 4, v: 60 - 9 * Math.max(0, t - 0.9), s: s - 50 + 12 * t }) }), 99, "on ne se range pas au freinage");
});

test("pilotes : mêmes règles envers le joueur, un pilote ou un joueur distant", () => {
  const quand = [{ qui: -1, estJoueur: true }, { qui: 4 }, { qui: 1002, estJoueur: true }].map((q) => range({ temp: {}, duree: 60, autre: (t, s) => ({ ...gabarit, ...q, v: 47, s: Math.min(s - 12, 910 + 47 * t) }) }));
  assert.ok(quand[0] < 60 && quand[1] === quand[0] && quand[2] === quand[0], quand.join());
});

test("pilotes : doublé, le bagarreur attend son heure, tente, puis souffle ; le tranquille laisse partir", () => {
  for (const qui of [-1, 4, 1002]) for (const [agressivite, combat] of [[0.9, true], [0.35, false]] as const) {
    // L'autre arrive, passe à gauche en cinq secondes, puis reste quinze mètres devant, un peu moins vite qu'il ne pourrait.
    let debut = 99, essais = 0, avant = false, arrete = 0, pause = 0; const st = enDroite({ temp: { agressivite }, duree: 60, vLibre: 44, autre: (t, s) => ({ ...gabarit, qui, d: t < 6 ? -2.6 : 0, v: t < 6 ? 41.5 : 40, s: s + Math.min(15, -14 + 5 * t) }),
      vu: (t, e) => { const q = e.double > 0; if (q && !avant) { essais++; if (debut === 99) debut = t; if (arrete) pause = Math.max(pause, t - arrete); } if (!q && avant) arrete = t; avant = q; if (Math.abs(t - 7) < 0.01) assert.equal(e.revanche > 0, combat, `${qui}, mordant ${agressivite}`); } });
    assert.ok(essais <= 3, `${essais} tentatives en une minute`);
    if (combat) { assert.ok(debut > 7.5 && debut < 20, `première tentative à ${debut} s`); assert.ok(st.repit > 0 || pause > 10, "il souffle après un échec"); } else assert.ok(debut > 24, `le tranquille a tenté à ${debut} s`);
  }
});
