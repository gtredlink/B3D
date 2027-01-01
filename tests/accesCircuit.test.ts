// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DEMI_ACCES, portailAcces, reculRails, surAcces } from "../src/carte/circuit.ts";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { MOYENS } from "../src/qualite.ts";
import { postes } from "../src/secoursChemins.ts";
import { SpectateursCircuit, vieCircuit, zonesGrillages } from "../src/spectateurs.ts";

const lire = (f: string) => JSON.parse(readFileSync(f, "utf8")), donnees = await telechargerCarteReelle("public/cartes/eifel", async (f) => lire(f)), carte = construireCarteMonde(donnees), c = donnees.reel!.circuit, t = donnees.reel!.trace, acces = t.acces!, G = carte.decor!.glissieres;

test("accès des secours : le tracé, la largeur et le relief de la piste n'ont pas bougé", () => {
  const brut = lire("public/cartes/eifel/circuit.json");
  assert.equal(createHash("sha256").update(JSON.stringify([brut.pts, brut.devers, brut.demi, brut.cuvettes, brut.ligne, brut.secteurs])).digest("hex").slice(0, 16), "1287498e0419b2e5");
  for (const m of MONDES_REELS) if (m.dossier !== "eifel") { const q = lire(`public/cartes/${m.dossier}/circuit.json`); assert.ok(!q.acces && !q.monuments, m.dossier); }
});
test("accès des secours : reliés à la piste, répartis sur la boucle, aucune glissière en travers", () => {
  assert.ok(acces.length >= 10 && acces.length <= 16, String(acces.length));
  const barre = surAcces(acces);
  for (const s of G) for (const u of [0, 0.25, 0.5, 0.75, 1]) assert.ok(!barre(s.x1 + (s.x2 - s.x1) * u, s.z1 + (s.z2 - s.z1) * u, DEMI_ACCES + 0.8), `rail en travers vers ${Math.round(projeterCircuit(c, s.x1, s.z1).s)} m`);
  for (const l of acces) {
    assert.ok(projeterCircuit(c, l[0] / 10, l[1] / 10).bord < 1.5, `accès détaché ${l[0] / 10} ${l[1] / 10}`);
    const q = portailAcces(c, l); assert.ok(projeterCircuit(c, q.x, q.z).bord > 6.5, "portail en retrait");
    for (let i = 0; i < l.length; i += 2) { assert.ok(projeterCircuit(c, l[i] / 10, l[i + 1] / 10).bord < 30); assert.ok(!donnees.reel!.dansBatiment(l[i] / 10, l[i + 1] / 10, 1), "bâtiment sur un accès"); }
    assert.ok(carte.autour(q.x, q.z).some((o) => o.nom === "la barrière"), "barrière sans obstacle");
  }
  const s = carte.acces!.map((a) => a.s).sort((a, b) => a - b), L = c.points.length * c.pas;
  s.forEach((v, i) => assert.ok((i ? v - s[i - 1] : v + L - s.at(-1)!) < 3000, `trou avant ${v}`));
  assert.ok(postes(L, 300, s).slice(1).every((p) => s.includes(p)), "les dépanneuses partent des accès");
  assert.equal(G.filter((q) => q.deb && q.fin).length, 0, "aucun bout de glissière isolé");
});
test("accès des secours : le revêtement est bitumé jusqu'au portail", () => { for (const l of acces) { const q = portailAcces(c, l); assert.ok(carte.lireSol(q.x, q.z).mu > 0.9); } });
test("bâtiments remarquables : à l'écart de la piste, solides et sans doublon", () => {
  const m = donnees.batiments.filter((b) => b.forme); assert.ok(m.length === t.monuments!.length && m.length < 30);
  for (const b of m) { assert.ok(projeterCircuit(c, b.x, b.z).bord - b.largeur / 2 > 30 || projeterCircuit(c, b.x, b.z).bord > 80, `${b.forme} près de la piste`); assert.ok(carte.autour(b.x, b.z).some((o) => o.nom === "un bâtiment")); }
});

test("public ajouté : derrière les glissières ou sur le parking, jamais sur la piste, aucun en image Fluide", () => {
  const s = new SpectateursCircuit(carte, donnees), { gens, commissaires } = vieCircuit(carte, donnees), R = [reculRails(c, -1), reculRails(c, 1)];
  assert.ok(commissaires >= acces.length && commissaires <= 2 * acces.length, `${commissaires} commissaires`);
  assert.ok(gens.length - commissaires >= 25 && gens.length < 90, String(gens.length));
  assert.ok(zonesGrillages(carte, donnees).filter((z) => z.foule).length >= 4, "virages connus sans public");
  for (const g of gens) {
    const p = projeterCircuit(c, g.x, g.z), parking = carte.touriste!.bord(g.x, g.z) < 1;
    assert.ok(p.bord > 1.5, `quelqu'un à ${p.bord.toFixed(1)} m de la piste`);
    if (!parking) { let k = 0; for (let i = 1; i < c.points.length; i++) if (Math.hypot(c.points[i].x - g.x, c.points[i].z - g.z) < Math.hypot(c.points[k].x - g.x, c.points[k].z - g.z)) k = i; const q = c.points[k], lat = (g.x - q.x) * -q.tz + (g.z - q.z) * q.tx; assert.ok(Math.abs(lat) > c.demi[k] + R[lat > 0 ? 1 : 0][k] + 1, `devant la glissière à ${Math.round(q.s)} m`); }
  }
  const p = c.points[Math.round(12120 / c.pas)];
  assert.equal(s.pas(0, p.x, p.z, 12, false, () => 0.5, MOYENS.fluide.foule).filter((g) => s.vie.includes(g)).length, 0);
  assert.ok(s.pas(0, p.x, p.z, 12, false, () => 0.5, MOYENS.hd.foule).filter((g) => s.vie.includes(g)).length > 3);
  for (let i = 0; i < c.points.length; i += 25) assert.ok(s.pas(0, c.points[i].x, c.points[i].z, 12, false).length <= 110);
});
