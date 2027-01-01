// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChronoCircuit, CLE_CHRONOS, listerTours, meilleurTour, rangerTour, tempsTexte, type EvenementTour } from "../src/chrono.ts";

const L = 1000, plan = { id: "essai", longueur: L, ligne: 100, secteurs: [400, 700] };
/** Roule de `de` à `a` (m, au-delà de L : tours suivants) à `v` m/s, images de 20 ms. */
function rouler(c: ChronoCircuit, de: number, a: number, v: number, bord: (s: number) => number = () => -2): EvenementTour[] {
  const out: EvenementTour[] = [], sens = Math.sign(a - de); for (let s = de; sens * (a - s) >= 0; s += sens * v * 0.02) out.push(...c.avancer(0.02, ((s % L) + L) % L, bord(s), v * 0.04, "voiture/x", "2026-12-28")); return out;
}
const tours = (e: EvenementTour[]) => e.filter((q) => q.genre === "tour");

test("chrono : départ lancé, secteurs et temps au franchissement exact", () => {
  const c = new ChronoCircuit(plan), e = rouler(c, 50, 1150, 41.3);
  assert.deepEqual(e.map((q) => q.genre), ["depart", "secteur", "secteur", "tour"]);
  const t = tours(e)[0]; assert.ok(t.record && t.ecart === null && t.tour); assert.ok(Math.abs(t.temps - L / 41.3) < 1e-6, `${t.temps}`);
  assert.equal(t.tour.secteurs.length, 3); assert.equal(t.tour.secteurs[2], t.tour.temps); assert.ok(Math.abs(t.tour.secteurs[0] - 300 / 0.0413) < 1);
});
test("chrono : un départ arrêté derrière la ligne compte dès qu'elle est passée", () => { const c = new ChronoCircuit(plan); for (let i = 0; i < 50; i++) c.avancer(0.02, 90, -2, 1, "v", "j"); assert.equal(c.enTour, false); assert.equal(rouler(c, 90, 130, 5)[0].genre, "depart"); });
test("chrono : écart au meilleur tour, et record seulement s'il est battu", () => {
  const c = new ChronoCircuit(plan); rouler(c, 50, 1105, 40); const lent = rouler(c, 1105.8, 2105, 30), s = lent.find((q) => q.genre === "secteur");
  assert.ok(s?.genre === "secteur" && s.ecart! > 2); assert.ok(tours(lent)[0].record === false && tours(lent)[0].ecart! > 7);
  const vite = tours(rouler(c, 2105.6, 3105, 50))[0]; assert.ok(vite.record && vite.ecart! < 0);
});
test("chrono : sortie de piste, coupe et contresens annulent le tour ; le suivant repart valable", () => {
  const nul = (e: EvenementTour[]) => e.flatMap((q) => (q.genre === "nul" ? [q.raison] : []));
  const a = new ChronoCircuit(plan), e = rouler(a, 50, 1150, 40, (s) => (s > 500 && s < 520 ? 2.5 : 1)); assert.deepEqual(nul(e), ["hors piste"]); assert.equal(tours(e)[0].tour, null); assert.equal(a.meilleur, null);
  assert.ok(tours(rouler(a, 1150.8, 2150, 40))[0].tour, "tour suivant valable");
  const b = new ChronoCircuit(plan), f = [...rouler(b, 50, 450, 40), ...rouler(b, 650, 1150, 40)]; assert.deepEqual(nul(f), ["coupe"]); assert.equal(tours(f)[0].tour, null);
  const d = new ChronoCircuit(plan), g = [...rouler(d, 50, 450, 40), ...rouler(d, 449, 420, 10), ...rouler(d, 420, 1150, 40)]; assert.deepEqual(nul(g), ["contresens"]); assert.equal(tours(g)[0].tour, null);
});
test("chrono : reculer puis repasser la ligne ne fabrique pas de tour", () => { const c = new ChronoCircuit(plan), e = [...rouler(c, 50, 110, 20), ...rouler(c, 109, 80, 10), ...rouler(c, 80, 130, 20)]; assert.ok(tours(e).every((t) => t.tour === null && !t.record)); });
test("chrono : une remise en route sur place garde le temps et le tour, l'écart se lit contre le tour précédent", () => {
  const c = new ChronoCircuit(plan), L = plan.longueur; rouler(c, plan.ligne - 50, plan.ligne + 300, 40); const t = c.temps; assert.ok(c.enTour && t > 0);
  c.attendre(2); c.replacer(); c.avancer(1 / 60, plan.ligne + 325, -1, 1, "x", "j"); assert.ok(c.enTour && c.valide && c.temps > t + 2);
  rouler(c, plan.ligne + 326, plan.ligne + L + 60, 40); assert.ok(c.precedent && c.enTour); rouler(c, plan.ligne + L + 61, plan.ligne + 2 * L + 60, 50); assert.ok(c.ecartPrecedent! < 0);
});
test("chrono : abandonner rend le chrono neutre", () => { const c = new ChronoCircuit(plan); rouler(c, 50, 600, 40); c.abandonner(); assert.equal(c.enTour, false); assert.deepEqual(rouler(c, 900, 1050, 40), []); });
test("chrono : un meilleur tour par véhicule, tenu malgré un stockage abîmé", () => {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }, t = (vehicule: string, temps: number) => ({ v: 1 as const, circuit: "c", vehicule, temps, secteurs: [temps], date: "2026-12-28" });
  assert.ok(rangerTour(s, t("moto/a", 5000))); assert.ok(rangerTour(s, t("voiture/a", 4000))); assert.equal(rangerTour(s, t("moto/a", 6000)), false); assert.ok(rangerTour(s, t("moto/a", 4500)));
  assert.equal(meilleurTour(s, "c", "moto/a")!.temps, 4500); assert.equal(meilleurTour(s, "c", "voiture/a")!.temps, 4000);
  for (const faux of ["{", "[]", "null", '{"c":{"moto/a":{"v":9}}}']) { m.set(CLE_CHRONOS, faux); assert.equal(meilleurTour(s, "c", "moto/a"), null); assert.ok(rangerTour(s, t("moto/a", 7000)), faux); }
  assert.equal(meilleurTour(null, "c", "x"), null);
});
test("chrono : écriture des temps", () => { assert.equal(tempsTexte(0), "0:00,0"); assert.equal(tempsTexte(59.97), "1:00,0"); assert.equal(tempsTexte(607.456, 2), "10:07,46"); });

test("chrono : meilleurs temps filtrés par circuit, type et véhicule, entrées abîmées écartées", () => {
  const t = (circuit: string, vehicule: string, temps: number, date: string) => ({ v: 1, circuit, vehicule, temps, secteurs: [temps], date });
  const brut = JSON.stringify({ a: { "moto/x": t("a", "moto/x", 90, "2026-12-01"), "voiture/y": t("a", "voiture/y", 80, "2026-12-03"), "voiture/z": { v: 9 } }, b: { "voiture/y": t("b", "voiture/y", 50, "2026-12-02") }, c: null }), s = { getItem: () => brut, setItem: () => {} };
  const l = (f = {}) => listerTours(s, f).map((q) => `${q.circuit}:${q.vehicule}`);
  assert.deepEqual(l(), ["a:voiture/y", "a:moto/x", "b:voiture/y"]); assert.deepEqual(l({ circuit: "a", genre: "moto" }), ["a:moto/x"]);
  assert.deepEqual(l({ vehicule: "voiture/y", tri: "date" }), ["a:voiture/y", "b:voiture/y"]); assert.deepEqual(listerTours(null), []);
});
