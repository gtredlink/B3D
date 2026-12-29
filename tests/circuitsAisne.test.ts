import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { roulerTour } from "../outils/tourCircuit.ts";
import { reculRails } from "../src/carte/circuit.ts";
import { MemoireMondes } from "../src/carte/memoire.ts";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { chocs } from "../src/chocs.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { voitureParId } from "../src/voitures.ts";

const CIRCUITS = [
  { id: "reel-vermandois", dossier: "public/cartes/vermandois", refLong: 2607, longMin: 2520, lMin: 8.5, lMax: 10.5 },
  { id: "reel-tardenois", dossier: "public/cartes/tardenois", refLong: 3305, longMin: 3200, lMin: 9.5, lMax: 12.5 },
] as const;

for (const cfg of CIRCUITS) {
  const donnees = await telechargerCarteReelle(cfg.dossier, async (f) => JSON.parse(readFileSync(f, "utf8")));
  const carte = construireCarteMonde(donnees), c = donnees.reel!.circuit, P = c.points, n = P.length;
  const au = (i: number, d: number) => { const p = P[((i % n) + n) % n]; return [p.x - p.tz * d, p.z + p.tx * d] as const; };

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
    const G = carte.decor!.glissieres;
    assert.ok(G.length > 500, `${G.length} pans`);
    for (const s of G) assert.ok(projeterCircuit(c, s.x1, s.z1).bord > 2, `glissière sur la piste ${s.x1} ${s.z1}`);
    const vus = new Set<unknown>();
    for (let i = 0; i < n; i += 2) for (const o of carte.autour(P[i].x, P[i].z)) {
      if (vus.has(o)) continue; vus.add(o);
      if (o.forme === "segment") for (const t of [0, 0.5, 1]) {
        const b = projeterCircuit(c, o.x1 + (o.x2 - o.x1) * t, o.z1 + (o.z2 - o.z1) * t).bord;
        assert.ok(b > 1.5, `${o.nom} à ${b.toFixed(2)} m du bord`);
      } else assert.ok(projeterCircuit(c, o.x, o.z).bord > 1.5, o.nom);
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
    const voie = donnees.reel!.trace.abords!.annexes[0][2];
    const pts = Array.from({ length: voie.length / 2 }, (_, i) => [voie[i * 2] / 10, voie[i * 2 + 1] / 10] as const);
    let i0 = 0, minD = Infinity;
    pts.forEach(([x, z], i) => { const d = Math.hypot(x - depStand.x, z - depStand.z); if (d < minD) { minD = d; i0 = i; } });
    let sortieOk = false;
    for (let i = i0; i + 1 < pts.length && !sortieOk; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nPas = Math.max(1, Math.ceil(L / 2)), cap = Math.atan2(x1 - x0, -(z1 - z0));
      for (let k = 0; k <= nPas; k++) {
        const px = x0 + ((x1 - x0) * k) / nPas, pz = z0 + ((z1 - z0) * k) / nPas;
        if (i > i0 && projeterCircuit(c, px, pz).bord <= 0.5) { sortieOk = true; break; }
        v.placer(px, pz, cap, carte.lireSol);
        assert.equal(chocs(v, { usagers: [], liberer() {} }, carte.autour), 0, `obstacle sur la sortie des stands en (${px.toFixed(1)}, ${pz.toFixed(1)})`);
        for (const s of carte.decor!.glissieres) {
          const sx = s.x2 - s.x1, sz = s.z2 - s.z1, t = Math.min(1, Math.max(0, ((px - s.x1) * sx + (pz - s.z1) * sz) / (sx * sx + sz * sz || 1)));
          assert.ok(Math.hypot(px - s.x1 - sx * t, pz - s.z1 - sz * t) > 1.8, `glissière sur la sortie des stands en (${px.toFixed(1)}, ${pz.toFixed(1)})`);
        }
      }
    }
    assert.ok(sortieOk, "la sortie des stands ne rejoint pas la piste");
    assert.equal(carte.circuit!.secteurs.length, 2, "3 secteurs chronométrés");
    const fiche = MONDES_REELS.find((m) => m.id === cfg.id);
    assert.ok(fiche && /OpenStreetMap/.test(fiche.mention) && /IGN/.test(fiche.mention));
    assert.match(carte.mention ?? "", /OpenStreetMap.*IGN/);
    const poids = readdirSync(cfg.dossier).reduce((s, f) => s + statSync(`${cfg.dossier}/${f}`).size, 0);
    assert.ok(poids < 250e3, `${poids} octets`);
    // La partie normale ne reprend jamais sur un circuit réel
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, val: string) => void m.set(k, val) }, memo = new MemoireMondes(s);
    memo.enregistrer({ id: "azur", nom: "Azur", graine: 1, longueurKm: 1, nbRoutes: 1, nbCarrefours: 1 });
    const t = Date.now; try { Date.now = () => t() + 5000; memo.enregistrer({ id: fiche.id, nom: fiche.nom, graine: fiche.graine, longueurKm: 1, nbRoutes: 1, nbCarrefours: 1 }); } finally { Date.now = t; }
    assert.equal(new MemoireMondes(s).dernier(false)!.id, "azur");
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
    v.placer(carte.departs[0].x, carte.departs[0].z, carte.departs[0].cap, carte.lireSol, 0);
    for (let i = 0; i < 100; i++) t.pas(1 / 60, v);
    t.regler(8, v.x, v.z);
    assert.equal(t.usagers.length, 8);
    for (let i = 0; i < 3600; i++) t.pas(1 / 60, v);
    assert.ok(t.usagers.every((u) => Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.vit)));
  });
}
