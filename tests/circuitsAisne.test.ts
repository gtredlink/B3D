// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { roulerTour } from "../outils/tourCircuit.ts";
import { reculRails } from "../src/carte/circuit.ts";
import { MemoireMondes } from "../src/carte/memoire.ts";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { dansNappe, SolKarting } from "../src/carte/karting.ts";
import { departCircuit, MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { chocs } from "../src/chocs.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { MOTOS } from "../src/motos.ts";
import { voitureParId } from "../src/voitures.ts";

const CIRCUITS = [
  { id: "reel-vermandois", dossier: "public/cartes/vermandois", refLong: 2388, ligne: 612, bacs: 8, barriere: 6, longMin: 2320, lMin: 8.5, lMax: 10.5 },
  { id: "reel-tardenois", dossier: "public/cartes/tardenois", refLong: 3305, ligne: 380, bacs: 7, barriere: 15, longMin: 3200, lMin: 9.5, lMax: 12.5 },
  { id: "reel-vesle", dossier: "public/cartes/vesle", refLong: 8302, ligne: 772, bacs: 0, barriere: 2.5, longMin: 8200, lMin: 8.2, lMax: 11.2 },
  { id: "reel-rouvraie", dossier: "public/cartes/rouvraie", refLong: 6542, ligne: 738, bacs: 0, barriere: 2.5, longMin: 6400, lMin: 8.2, lMax: 11.2 },
  { id: "reel-genevriers", dossier: "public/cartes/genevriers", refLong: 3801, ligne: 945, bacs: 7, barriere: 2.5, longMin: 3700, lMin: 11.8, lMax: 12.2 },
] as const;

for (const cfg of CIRCUITS) {
  const donnees = await telechargerCarteReelle(cfg.dossier, async (f) => JSON.parse(readFileSync(f, "utf8")));
  const carte = construireCarteMonde(donnees), c = donnees.reel!.circuit, P = c.points, n = P.length;
  const au = (i: number, d: number) => { const p = P[((i % n) + n) % n]; return [p.x - p.tz * d, p.z + p.tx * d] as const; };

  const ab = donnees.reel!.trace.abords!, enM = (l: readonly number[]) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2] / 10, l[i * 2 + 1] / 10] as const);
  const presLigne = (l: readonly number[], x: number, z: number, r: number) => enM(l).some(([a, b], i, q) => { if (!i) return false; const [u, w] = q[i - 1], dx = a - u, dz = b - w, t = Math.min(1, Math.max(0, ((x - u) * dx + (z - w) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - u - dx * t, z - w - dz * t) < r; });
  const presStands = (x: number, z: number) => presLigne(ab.entree, x, z, 8) || presLigne(ab.sortie, x, z, 8);

  test(`${cfg.id} : longueur, boucle fermée, largeur et sens horaire`, () => {
    const long = n * c.pas;
    assert.ok(long >= cfg.longMin && Math.abs(long - cfg.refLong) / cfg.refLong < 0.03, `${long.toFixed(1)} m`);
    assert.ok(Math.hypot(P[0].x - P[n - 1].x, P[0].z - P[n - 1].z) < c.pas * 1.05, "boucle fermée");
    assert.ok(Math.min(...c.demi) * 2 >= cfg.lMin && Math.max(...c.demi) * 2 <= cfg.lMax, `${(Math.min(...c.demi) * 2).toFixed(1)}–${(Math.max(...c.demi) * 2).toFixed(1)} m`);
    const aire = P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + p.x * q.z - p.z * q.x; }, 0) / 2;
    assert.ok(aire > 0, `sens horaire attendu (aire=${aire.toFixed(0)})`);
  });

  test(`${cfg.id} : revêtement lisse, continu, et terrain rendu sous la piste`, () => {
    for (const lat of [-2.5, 0, 2.5]) {
      const ruptures: number[] = []; let h0 = NaN, h1 = NaN, ou = 0, pire = 0;
      for (let k = 0; k < n * 8; k++) {
        const i = k >> 3, f = (k % 8) / 8, a = P[i], b = P[(i + 1) % n];
        const tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f;
        const h = carte.hauteurSol(a.x + (b.x - a.x) * f - tz * lat, a.z + (b.z - a.z) * f + tx * lat, a.y), r = Math.abs(h - 2 * h1 + h0);
        if (k > 1) { ruptures.push(r); if (r > pire) { pire = r; ou = k / 4; } }
        h0 = h1; h1 = h;
      }
      ruptures.sort((a, b) => a - b);
      assert.ok(pire < 0.003, `${(pire * 1000).toFixed(1)} mm à ${ou} m, ligne ${lat}`);
      assert.ok(ruptures[Math.floor(ruptures.length * 0.99)] < 0.0006);
    }
    const R = [reculRails(c, -1), reculRails(c, 1)];
    for (let i = 0; i < n; i += 3) for (const q of [-1.4, -1, -0.5, 0, 0.5, 1, 1.4]) {
      const d = Math.abs(q) > 1 ? Math.sign(q) * (c.demi[i] + Math.min(1.5, R[q > 0 ? 1 : 0][i])) : q * c.demi[i], [x, z] = au(i, d);
      assert.ok(carte.hauteurTerrainRendu!(x, z) < carte.hauteurSol(x, z, P[i].y) - 0.02, `${i * c.pas} m, ${d.toFixed(1)}`);
    }
  });

  test(`${cfg.id} : rien sur la piste (glissières, pneus, bâtiments, arbres)`, () => {
    // Dégagements ouverts : rien de dur à moins de `barriere` mètres du bord, sauf le mur des stands, collé à sa voie.
    for (const s of carte.decor!.glissieres) assert.ok(projeterCircuit(c, s.x1, s.z1).bord > cfg.barriere, `glissière trop près de la piste ${s.x1} ${s.z1}`);
    const vus = new Set<unknown>();
    const tous = [...new SolKarting(ab).obstacles, ...P.filter((_, i) => i % 2 === 0).flatMap((p) => [...carte.autour(p.x, p.z)])]; assert.ok(new SolKarting(ab).obstacles.length > 15);
    for (const o of tous) {
      if (vus.has(o)) continue; vus.add(o);
      if (o.forme === "segment") for (const t of [0, 0.5, 1]) {
        const b = projeterCircuit(c, o.x1 + (o.x2 - o.x1) * t, o.z1 + (o.z2 - o.z1) * t).bord;
        assert.ok(b > (presStands(o.x1, o.z1) ? 3 : cfg.barriere), `${o.nom} à ${b.toFixed(2)} m du bord (${o.x1}, ${o.z1})`);
      } else assert.ok(projeterCircuit(c, o.x, o.z).bord > cfg.barriere, o.nom);
    }
    const cases = new Set<string>();
    P.forEach((p, i) => { for (const d of [-c.demi[i] - 1.5, -c.demi[i] / 2, 0, c.demi[i] / 2, c.demi[i] + 1.5]) { const [x, z] = au(i, d); cases.add(`${Math.round(x / 2)},${Math.round(z / 2)}`); } });
    for (const a of donnees.arbres ?? []) assert.ok(!cases.has(`${Math.round(a.x / 2)},${Math.round(a.z / 2)}`), `arbre sur la piste ${a.x} ${a.z}`);
    for (const b of donnees.batiments) assert.ok(projeterCircuit(c, b.x, b.z).bord > 3, `bâtiment ${b.x} ${b.z}`);
  });

  test(`${cfg.id} : stands dégagés sur enrobé, secteurs, mentions légales, données légères`, () => {
    const depStand = carte.departs.find((d) => d.nom === "Stands");
    assert.ok(depStand, "départ Stands présent");
    assert.ok(carte.lireSol(depStand.x, depStand.z).roulement < 0.02, "stands sur enrobé");
    const v = new Voiture(voitureParId("gti"));
    v.placer(depStand.x, depStand.z, depStand.cap, carte.lireSol);
    assert.equal(chocs(v, { usagers: [], liberer() {} }, carte.autour), 0, "place des stands occupée");
    // Aucune glissière ni obstacle le long de la sortie des stands jusqu'à la piste
    const pts = enM(ab.sortie); assert.ok(Math.hypot(pts[0][0] - depStand.x, pts[0][1] - depStand.z) < 3, "la voie de sortie part des stands");
    let sortieOk = false;
    for (let i = 0; i + 1 < pts.length && !sortieOk; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nPas = Math.max(1, Math.ceil(L / 2)), cap = Math.atan2(x1 - x0, -(z1 - z0));
      for (let k = 0; k <= nPas; k++) {
        const px = x0 + ((x1 - x0) * k) / nPas, pz = z0 + ((z1 - z0) * k) / nPas;
        if (projeterCircuit(c, px, pz).bord <= 0) { sortieOk = true; break; }
        v.placer(px, pz, cap, carte.lireSol);
        assert.equal(chocs(v, { usagers: [], liberer() {} }, carte.autour), 0, `obstacle sur la sortie des stands en (${px.toFixed(1)}, ${pz.toFixed(1)})`);
        assert.ok(carte.lireSol(px, pz).roulement < 0.035, `sortie des stands non revêtue en (${px.toFixed(1)}, ${pz.toFixed(1)})`);
      }
    }
    assert.ok(sortieOk, "la sortie des stands ne rejoint pas la piste");
    assert.ok(projeterCircuit(c, ...pts.at(-1)!).bord < 0 && projeterCircuit(c, ...enM(ab.entree)[0]).bord < 1, "les deux voies touchent la piste");
    assert.equal(carte.circuit!.secteurs.length, 2, "3 secteurs chronométrés");
    const fiche = MONDES_REELS.find((m) => m.id === cfg.id);
    const attendu = /OpenStreetMap.*IGN/;
    assert.ok(fiche && attendu.test(fiche.mention)); assert.match(carte.mention ?? "", attendu);
    const poids = readdirSync(cfg.dossier).reduce((s, f) => s + statSync(`${cfg.dossier}/${f}`).size, 0);
    assert.ok(poids < 250e3, `${poids} octets`);
    // La partie normale ne reprend jamais sur un circuit réel
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, val: string) => void m.set(k, val) }, memo = new MemoireMondes(s);
    memo.enregistrer({ id: "azur", nom: "Azur", graine: 1, longueurKm: 1, nbRoutes: 1, nbCarrefours: 1 });
    const t = Date.now; try { Date.now = () => t() + 5000; memo.enregistrer({ id: fiche.id, nom: fiche.nom, graine: fiche.graine, longueurKm: 1, nbRoutes: 1, nbCarrefours: 1 }); } finally { Date.now = t; }
    assert.equal(new MemoireMondes(s).dernier(false)!.id, "azur");
  });

  test(`${cfg.id} : départ d'office aux stands, ligne de chrono juste après leur sortie`, () => {
    assert.equal(departCircuit(carte, donnees.departs)?.id, "stands"); assert.equal(carte.depart().id, "stands");
    assert.deepEqual(donnees.departs.map((d) => d.id), ["stands", "depart", "lance"], "les autres départs restent au choix");
    const L = n * c.pas, sortie = projeterCircuit(c, ...enM(ab.sortie).at(-1)!).s, apres = ((carte.circuit!.ligne - sortie) % L + L) % L;
    assert.ok(Math.abs(carte.circuit!.ligne - cfg.ligne) < 3, `ligne à ${carte.circuit!.ligne.toFixed(0)} m`);
    assert.ok(apres > 5 && apres < 110, `ligne à ${apres.toFixed(0)} m après la sortie des stands`);
    const [a, b] = carte.circuit!.secteurs.map((s) => (((s - carte.circuit!.ligne) % L) + L) % L); assert.ok(a > L * 0.2 && b > a + L * 0.2 && b < L * 0.85, `secteurs ${a.toFixed(0)}, ${b.toFixed(0)}`);
  });

  test(`${cfg.id} : on sort des stands en roulant, de l'arrêt à la ligne de chrono, en voiture, en électrique et à moto`, () => {
    for (const v of [new Voiture(voitureParId("gti")), new Voiture(voitureParId("eclair_sr")), new Moto(MOTOS.find((m) => m.id === "roadster")!)]) {
      const d = departCircuit(carte, donnees.departs)!; Object.assign(v.aides, NIVEAUX.route.aides); v.placer(d.x, d.z, d.cap, carte.lireSol, 0); assert.equal(v.vitesse, 0);
      const but = [...enM(ab.sortie).slice(1), ...Array.from({ length: 60 }, (_, k) => { const s = projeterCircuit(c, ...enM(ab.sortie).at(-1)!).i + 4 + k; return [P[s % n].x, P[s % n].z] as const; })]; let k = 0, chronoVu = false, pire = 0, t = 0;
      for (; t < 60000 && !chronoVu; t++) {
        while (k < but.length - 1 && Math.hypot(but[k][0] - v.x, but[k][1] - v.z) < 5) k++;
        const e = Math.atan2(but[k][0] - v.x, -(but[k][1] - v.z)) - v.cap, a = Math.atan2(Math.sin(e), Math.cos(e));
        v.pas({ ...COMMANDES_NEUTRES, gaz: v.vitesse < 7 ? 0.35 : 0, direction: Math.max(-1, Math.min(1, a * 1.25)) }, carte.lireSol);
        if (t % 20 === 0) { assert.equal(v.chute, false, `chute en (${v.x.toFixed(0)}, ${v.z.toFixed(0)}) : ${v.raisonChute}`); pire += chocs(v, { usagers: [], liberer() {} }, carte.autour); const p = projeterCircuit(c, v.x, v.z); chronoVu = p.bord < 0 && p.s > carte.circuit!.ligne && p.s < carte.circuit!.ligne + 40; }
      }
      assert.equal(pire, 0, "obstacle touché"); assert.ok(chronoVu, `${v.fiche.id} : ligne jamais atteinte, arrêt en (${v.x.toFixed(0)}, ${v.z.toFixed(0)})`);
    }
  });

  test(`${cfg.id} : bacs à gravier à leur place, plus freinants que l'herbe, sans marche au bord`, () => {
    const bacs = ab.nappes.filter(([g]) => g === "gravier").map(([, l]) => l); assert.equal(bacs.length, cfg.bacs);
    for (const l of bacs) {
      const p = enM(l), mx = p.reduce((s, q) => s + q[0], 0) / p.length, mz = p.reduce((s, q) => s + q[1], 0) / p.length;
      if (dansNappe(l, mx, mz)) assert.equal(carte.lireSol(mx, mz).profond, 1, `bac (${mx.toFixed(0)}, ${mz.toFixed(0)})`);
      for (const [x, z] of p) for (const [u, w] of [[1, 0], [0, 1]]) { const h = [-0.2, 0, 0.2].map((d) => carte.lireSol(x + u * d, z + w * d).hauteur); assert.ok(Math.abs(h[0] - 2 * h[1] + h[2]) < 0.02, `marche au bord du bac (${x}, ${z})`); }
      assert.ok(p.every(([x, z]) => projeterCircuit(c, x, z).bord > 0.5), "bac sur la piste");
    }
  });

  if (cfg.bacs) test(`${cfg.id} : un véhicule lancé dans un bac s'arrête court et peut en ressortir au pas`, () => {
    // Traversée simulée sur une nappe sans fin : seule la nature du sol compte.
    const bac = ab.nappes.find(([g]) => g === "gravier")![1], p = enM(bac), mx = p.reduce((s, q) => s + q[0], 0) / p.length, mz = p.reduce((s, q) => s + q[1], 0) / p.length, gravier = { ...carte.lireSol(mx, mz), hauteur: 0 }, herbe = { hauteur: 0, mu: 0.52, roulement: 0.125 };
    for (const creer of [() => new Voiture(voitureParId("gti")), () => new Voiture(voitureParId("eclair_sr")), () => new Moto(MOTOS.find((m) => m.id === "roadster")!)]) {
      const courir = (sol: typeof herbe, u: number, gaz: number, duree: number) => { const v = creer(); Object.assign(v.aides, NIVEAUX.route.aides); v.placer(0, 0, 0, () => sol, u); let t = 0; for (; t < duree && (gaz || v.vitesse > 1); t += 1 / 1000) v.pas({ ...COMMANDES_NEUTRES, gaz }, () => sol); return { d: Math.hypot(v.x, v.z), v: v.vitesse }; };
      const g = courir(gravier, 25, 0, 20), h = courir(herbe, 25, 0, 20); assert.ok(g.d < 85 && g.d < h.d * 0.8, `gravier ${g.d.toFixed(0)} m, herbe ${h.d.toFixed(0)} m`);
      const s = courir(gravier, 0, 0.6, 12); assert.ok(s.d > 6, `resté planté : ${s.d.toFixed(1)} m`);
    }
  });

  test(`${cfg.id} : la circulation laisse les stands et leur sortie libres`, () => {
    const t = new TraficCircuit({ points: c, mouille: () => false }), v = new Voiture(voitureParId("gti")), d = donnees.departs[0]; v.placer(d.x, d.z, d.cap, carte.lireSol, 0); t.regler(8, v.x, v.z);
    const voie = enM(ab.sortie).slice(0, -1); let tours = 0; const vus = t.usagers.map((u) => projeterCircuit(c, u.x, u.z).i);
    for (let i = 0; i < 60 * 90; i++) { t.pas(1 / 60, v); if (i % 6 === 0) t.usagers.forEach((u, k) => { if (u.epave) return; for (const [x, z] of voie) assert.ok(Math.hypot(u.x - x, u.z - z) > 2.6 || projeterCircuit(c, u.x, u.z).bord < 0, "usager dans la voie des stands"); const q = projeterCircuit(c, u.x, u.z).i; if ((q - vus[k] + n) % n < n / 2) { if (q < vus[k]) tours++; vus[k] = q; } }); }
    // Long tour : les pilotes restent autour du joueur sans boucler, ils doivent seulement continuer à rouler.
    if (cfg.refLong < 5000) assert.ok(tours >= 4, `${tours} tours bouclés : la file est bloquée`);
    else assert.ok(t.usagers.filter((u) => u.vit > 15).length >= 6, `vitesses ${t.usagers.map((u) => u.vit.toFixed(0))}`);
  });

  for (const [genre, id, lat] of [["voiture", "gt3rs", 8.5], ["moto", "roadster", 5.8]] as const) {
    test(`${cfg.id} : conducteur simulé boucle un tour valable (${genre} ${id})`, () => {
      const b = roulerTour(carte, genre, id, { lat, limite: 360 });
      assert.equal(b.chute, "");
      const fin = b.evenements.at(-1);
      assert.ok(fin?.genre === "tour" && fin.tour, JSON.stringify(b.evenements));
      assert.equal(fin.tour.secteurs.length, 3);
      assert.ok(b.bordMax < 0.3, `à ${b.bordMax.toFixed(2)} m du bord`);
    });
  }

  test(`${cfg.id} : circulation de circuit compatible (vide par défaut, puis 8 pilotes)`, () => {
    const t = new TraficCircuit({ points: c, mouille: () => false });
    assert.equal(t.usagers.length, 0);
    const v = new Voiture(voitureParId("gti"));
    const dep = carte.departs.find((d) => d.id === "depart")!; v.placer(dep.x, dep.z, dep.cap, carte.lireSol, 0);
    for (let i = 0; i < 100; i++) t.pas(1 / 60, v);
    t.regler(8, v.x, v.z);
    assert.equal(t.usagers.length, 8);
    for (let i = 0; i < 3600; i++) t.pas(1 / 60, v);
    assert.ok(t.usagers.every((u) => Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.vit)));
  });
}
