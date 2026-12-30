/** Réseau de recharge : carte, tarifs, puissance, et bon point d'énergie pour chaque véhicule du catalogue. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { testerObstacle } from "../src/chocs.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { logementsDe } from "../src/logements.ts";
import { MOTOS } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { acceleration, aPrise, aReservoir, borneProche, capaciteKWh, charger, chargeurDe, dureeCharge, MARQUE_RESEAU, NEZ, niveauDe, pointProche, puissanceRecue, RESEAUX, type Reseau, tarif } from "../src/recharge.ts";
import { ravitailler, type Station } from "../src/stations.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const M = MONDES_PRETS[0], monter = (nues = false) => { const d = genererMonde(M.graine, M.id, M.nom, nues ? { bornes: false } : undefined); return { d, c: avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d) }; };
const { d, c } = monter(), nu = monter(true), B = c.bornes!, D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z), sol = () => ({ nom: "bitume" as const, mu: 1, roul: 0.012, relief: 0 });
const autos = VOITURES.map((f) => new Voiture(f)), motos = MOTOS.map((f) => new Moto(f)), parc = [...autos, ...motos];

test("rien d'existant ne bouge : stations, garages, lieux, maisons à vendre", () => {
  for (const k of ["stations", "garages", "concessions", "parcs", "relais", "lieux", "departs", "batiments", "noeuds"] as const) assert.deepEqual(d[k], nu.d[k], k);
  assert.deepEqual(logementsDe(c).map((l) => l.id), logementsDe(nu.c).map((l) => l.id)); assert.ok(d.stations.every((s) => !s.prise), "une station de l'île ne recharge plus");
});

test("réseau bien maillé : jamais loin d'une borne, le réseau de constructeur plus serré que l'autre", () => {
  const points = d.routes.filter((r) => r.surface === "bitume" && !r.id.startsWith("circuit-")).flatMap((r) => r.points.filter((_, i) => i % 10 === 0)), loin = (l: typeof B) => { let pire = 0, somme = 0; for (const p of points) { const m = Math.min(...l.map((b) => D(b, p))); pire = Math.max(pire, m); somme += m; } return { pire, moyenne: somme / points.length }; };
  const de = (r: Reseau) => B.filter((b) => b.reseau === r), tout = loin(B), marque = loin(de("marque")), rapide = loin(de("rapide"));
  assert.ok(tout.pire < 2800 && tout.moyenne < 1000, JSON.stringify(tout)); assert.ok(marque.pire < 3200 && marque.pire < rapide.pire && marque.moyenne < rapide.moyenne, JSON.stringify({ marque, rapide })); assert.ok(rapide.pire < 4800);
  assert.equal(new Set(B.map((b) => b.id)).size, B.length); assert.equal(new Set(B.map((b) => b.nom)).size, B.length); assert.ok(de("commerce").length >= 3 && de("lente").length >= 20);
  const mixtes = B.filter((b) => b.station); assert.ok(mixtes.length >= 4); for (const b of mixtes) { const s = d.stations.find((q) => q.id === b.station)!; assert.ok(D(b, s) < 90, b.nom); }
});

test("chaque place est libre, au sol, et le véhicule y touche la portée du câble sans toucher la borne", () => {
  for (const b of B) for (const p of b.places) {
    const k = { x: p.x, z: p.z, cap: p.cap, vx: 0, vz: 0, w: 0, m: 1500, I: 2500, dl: 0.95, dL: 2.35 }, gene = c.autour(p.x, p.z).filter((o) => o.nom !== "un arbre" && testerObstacle(k, o));
    assert.deepEqual(gene.map((o) => o.nom), [], `${b.nom} ${Math.round(p.x)},${Math.round(p.z)}`); assert.ok(!c.autour(p.x, p.z).some((o) => o.nom === "un arbre" && testerObstacle(k, o)), `${b.nom} : arbre`);
    assert.ok(NEZ > k.dL + 0.2); assert.equal(borneProche(p.x, p.z, B)?.borne.id, b.id);
  }
  // En bord de route : on y arrive en roulant sur du dur, sans rien heurter, depuis la chaussée.
  for (const b of B.filter((q) => ["marque", "rapide"].includes(q.reseau))) for (let a = 0; a <= 9; a += 1) { const p = b.places[1], x = p.x - Math.sin(p.cap) * a, z = p.z + Math.cos(p.cap) * a, k = { x, z, cap: p.cap, vx: 0, vz: 0, w: 0, m: 1500, I: 2500, dl: 0.95, dL: 2.35 }; assert.ok(!c.autour(x, z).some((o) => testerObstacle(k, o)), `${b.nom} à ${a} m`); assert.ok(c.lireSol(x, z).mu >= 0.95 && c.lireSol(x, z).roulement < 0.02, `${b.nom} à ${a} m : pas du dur`); }
});

test("tarifs : dans la fourchette des prix publics, moins cher pour la marque du réseau et pour elle seule", () => {
  const marques = new Map<string, boolean[]>(); for (const f of VOITURES) if (f.marque) marques.set(f.marque, [...(marques.get(f.marque) ?? []), !!f.electrique]);
  assert.deepEqual([...marques].filter(([, l]) => l.length >= 3 && l.every(Boolean)).map(([m]) => m), [MARQUE_RESEAU]);
  for (const b of B) for (const v of autos.filter((q) => aPrise(q))) { const p = tarif(b, v), sien = b.reseau === "marque" && v.fiche.marque === MARQUE_RESEAU; assert.ok(p >= 0.35 && p <= 0.7, `${b.nom} ${p}`); assert.equal(p < tarif(b), sien, `${b.nom} ${v.fiche.id}`); }
  assert.ok(RESEAUX.commerce.prix < RESEAUX.lente.prix && RESEAUX.lente.prix < RESEAUX.marque.prix && RESEAUX.marque.prix < RESEAUX.rapide.prix && RESEAUX.marque.prixMarque! < RESEAUX.lente.prix);
});

test("tout le catalogue : chacun trouve son point d'énergie, et seulement le bon", () => {
  const pompe: Station = { id: "p", nom: "p", x: 0, z: 0, cap: 0 }, borne = { ...B.find((b) => b.reseau === "rapide")!, x: 0, z: 0, places: [{ x: 0, z: 0, cap: 0 }] };
  for (const v of parc) {
    const nom = `${v.genre} ${v.fiche.id}`, prise = !!(v.fiche as { hybride?: { prise?: unknown } }).hybride?.prise; v.placer(0, 0, 0, sol, 0); v.carburant = v.capaciteReservoir * 0.3; if ("batterie" in v) v.batterie = 0.3;
    assert.equal(aReservoir(v), !v.electrique, nom); assert.equal(aPrise(v), v.electrique || prise, nom); assert.equal(pointProche(c, v)!.genre, v.electrique ? "recharge" : "essence", nom);
    const r = ravitailler(v, [pompe], 0.2); assert.equal(r.enCours, !v.electrique, nom); assert.equal(r.kWhAjoutes, 0, nom); assert.equal(!!r.sansPrise, v.electrique, nom);
    const q = charger(v, [borne], 0.2); assert.equal(q.enCours, aPrise(v), nom); assert.equal(q.litresAjoutes > 0, v.electrique, nom); assert.equal(q.kWhAjoutes > 0, prise, nom);
  }
});

test("puissance : la plus faible de la borne et du véhicule, réduite après 80 %, charge courte et comptée juste", () => {
  for (const v of parc.filter((q) => aPrise(q))) for (const r of Object.keys(RESEAUX) as Reseau[]) {
    const nom = `${v.fiche.id} ${r}`, [continu, alternatif] = chargeurDe(v); for (const n of [0.1, 0.5, 0.9]) assert.ok(puissanceRecue(v, r, n) <= Math.min(RESEAUX[r].kW, Math.max(continu, alternatif)) + 1e-9, nom);
    assert.ok(puissanceRecue(v, r, 0.95) <= puissanceRecue(v, r, 0.5), nom); if (RESEAUX[r].continu && continu) { assert.ok(puissanceRecue(v, r, 0.92) < 0.55 * puissanceRecue(v, r, 0.3), nom); const t = dureeCharge(v, r, 0.1, 0.8), vrai = (t * acceleration(v, r)) / 60; assert.ok(t > 8 && t < 75 && vrai > 8 && vrai < 75, `${nom} ${t.toFixed(0)} s, ${vrai.toFixed(0)} min`); }
  }
  const v = new Voiture(voitureParId("electrique")), b = B.find((q) => q.reseau === "marque")!, p = b.places[2]; v.placer(p.x, p.z, p.cap, sol, 0); v.carburant = v.capaciteReservoir * 0.1; let kWh = 0, cout = 0, t = 0;
  while (t < 200) { const e = charger(v, B, 0.05); kWh += e.litresAjoutes; cout += e.coutAjoute; t += 0.05; if (e.pleinFait) break; }
  assert.ok(Math.abs(kWh - capaciteKWh(v) * 0.895) < 0.5 && Math.abs(cout - kWh * tarif(b, v)) < 0.01, `${kWh} kWh`); assert.ok(niveauDe(v) > 0.99 && t < 120, `${t}`); assert.equal(charger(v, B, 0.05).enCours, false);
});
