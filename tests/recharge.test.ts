// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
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
import { aPrise, aReservoir, borneProche, capaciteKWh, charger, chargeurDe, dureeCharge, dureeReelle, MARQUE_RESEAU, NEZ, enPanne, horsService, niveauDe, plafond, pointsEnergie, pointProche, type Prise, puissanceRecue, RESEAUX, type Reseau, tarif } from "../src/recharge.ts";
import { jourCourant } from "../src/carburants.ts";
import { ravitailler, type Station } from "../src/stations.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const M = MONDES_PRETS[0], monter = (nues = false, droites = false) => { const d = genererMonde(M.graine, M.id, M.nom, { ...(nues && { bornes: false as const }), ...(droites && { courbes: false as const }) }); return { d, c: avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d) }; };
const { d, c } = monter(), B = c.bornes!, D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z), sol = () => ({ nom: "bitume" as const, mu: 1, roul: 0.012, relief: 0 });
const autos = VOITURES.map((f) => new Voiture(f)), motos = MOTOS.map((f) => new Moto(f)), parc = [...autos, ...motos];

test("rien d'existant ne bouge : stations, garages, lieux, maisons à vendre", () => {
  // Monde sans les légères courbures des deux côtés : ici, seul l'effet des bornes est jugé (les courbures : courbes.test.ts)
  const [{ d, c }, nu] = [monter(false, true), monter(true, true)];
  for (const k of ["stations", "garages", "concessions", "parcs", "relais", "lieux", "departs", "batiments", "noeuds"] as const) assert.deepEqual(d[k], nu.d[k], k);
  assert.deepEqual(logementsDe(c).map((l) => l.id), logementsDe(nu.c).map((l) => l.id)); assert.ok(d.stations.every((s) => !s.prise), "une station de l'île ne recharge plus");
});

test("réseau bien maillé : jamais loin d'une borne, le réseau de constructeur plus serré que l'autre", () => {
  const points = d.routes.filter((r) => r.surface === "bitume" && !r.id.startsWith("circuit-")).flatMap((r) => r.points.filter((_, i) => i % 10 === 0)), loin = (l: typeof B) => { let pire = 0, somme = 0; for (const p of points) { const m = Math.min(...l.map((b) => D(b, p))); pire = Math.max(pire, m); somme += m; } return { pire, moyenne: somme / points.length }; };
  const de = (r: Reseau) => B.filter((b) => b.reseau === r), tout = loin(B), marque = loin(de("marque")), rapide = loin(de("rapide"));
  // Le plus loin : le milieu de la D 43, route de plaisir sans rien au bord (2,95 km à vol d'oiseau, 4,98 km d'une borne rapide)
  assert.ok(tout.pire < 3000 && tout.moyenne < 1000, JSON.stringify(tout)); assert.ok(marque.pire < 3200 && marque.pire < rapide.pire && marque.moyenne < rapide.moyenne, JSON.stringify({ marque, rapide })); assert.ok(rapide.pire < 5000);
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
  const pompe: Station = { id: "p", nom: "p", x: 0, z: 0, cap: 0 }, borne = { ...B.find((b) => b.reseau === "rapide" && !enPanne(b, 0, jourCourant()))!, x: 0, z: 0, places: [{ x: 0, z: 0, cap: 0 }] };
  for (const v of parc) {
    const nom = `${v.genre} ${v.fiche.id}`, prise = !!(v.fiche as { hybride?: { prise?: unknown } }).hybride?.prise; v.placer(0, 0, 0, sol, 0); v.carburant = v.capaciteReservoir * 0.3; if ("batterie" in v) v.batterie = 0.3;
    assert.equal(aReservoir(v), !v.electrique, nom); assert.equal(aPrise(v), v.electrique || prise, nom); assert.equal(pointProche(c, v)!.genre, v.electrique ? "recharge" : "essence", nom);
    const r = ravitailler(v, [pompe], 0.2); assert.equal(r.enCours, !v.electrique, nom); assert.equal(r.kWhAjoutes, 0, nom); assert.equal(!!r.sansPrise, v.electrique, nom);
    const q = charger(v, [borne], 0.2); assert.equal(q.enCours, aPrise(v), nom); assert.equal(q.litresAjoutes > 0, v.electrique, nom); assert.equal(q.kWhAjoutes > 0, prise, nom);
  }
});

/** Une prise de chaque sorte posée sur la carte. */
const prises: Prise[] = [...new Map(B.map((b) => [`${b.reseau} ${b.kW}`, b])).values()];
test("puissance : la plus faible de la borne, du véhicule et de la batterie, réduite après 80 %, jamais en dents de scie", () => {
  for (const v of parc.filter((q) => aPrise(q))) for (const p of prises) {
    const nom = `${v.fiche.id} ${p.reseau} ${p.kW}`, [continu, alternatif] = chargeurDe(v), rapide = RESEAUX[p.reseau].continu && continu > 0; let avant = Infinity;
    for (let n = 0.2; n <= 1.001; n += 0.02) { const k = puissanceRecue(v, p, n); assert.ok(k > 0 && k <= Math.min(p.kW, rapide ? continu : alternatif) + 1e-9 && k <= avant + 1e-9, `${nom} à ${n.toFixed(2)} : ${k}`); avant = k; }
    if (rapide) { if (p.kW > 0.5 * continu) assert.ok(puissanceRecue(v, p, 0.98) < 0.5 * puissanceRecue(v, p, 0.3), nom); } const t = dureeCharge(v, p, 0.1, 0.8), plein = dureeCharge(v, p, 0.1, 0.995); assert.ok(t > 19.9 && t < 88.1 && plein < 121, `${nom} ${t.toFixed(0)} s, plein ${plein.toFixed(0)} s`);
  }
});
test("temps de charge réels : chaque électrique tient son 10 à 80 % sur une borne assez puissante, et une borne plus faible l'allonge", () => {
  const forte: Prise = { reseau: "rapide", kW: 600, volts: 1000 }, minutes = (v: (typeof parc)[number], p: Prise) => dureeReelle(v, p, 0.1, 0.8) / 60;
  for (const v of parc.filter((q) => q.electrique && chargeurDe(q)[0] > 0)) { const m = minutes(v, forte), but = chargeurDe(v)[2]; assert.ok(but > 10 && Math.abs(m - but) < 0.6, `${v.fiche.id} : ${m.toFixed(1)} min pour ${but}`); let avant = 0; for (const kW of [400, 150, 50]) { const t = minutes(v, { ...forte, kW }); assert.ok(t >= avant - 0.01, v.fiche.id); avant = t; } }
  const arc = parc.find((q) => q.genre === "voiture" && q.fiche.id === "electrique")!, tarn = parc.find((q) => q.fiche.id === "tarn7_elec")!, bura = parc.find((q) => q.fiche.id === "nevada")!;
  assert.ok(minutes(arc, { ...forte, kW: 50 }) > 55); assert.ok(Math.abs(minutes(tarn, { ...forte, kW: 50 }) - minutes(tarn, forte)) < 0.01, "une petite batterie ne gagne rien à une grosse borne");
  assert.equal(plafond(bura, { reseau: "marque", kW: 250, volts: 500 }).kW, 150); assert.equal(plafond(bura, { reseau: "marque", kW: 325, volts: 1000 }).kW, 325); assert.deepEqual(plafond(arc, { reseau: "lente", kW: 22, volts: 400 }), { kW: 11, par: "vehicule" }); assert.deepEqual(plafond(arc, { reseau: "lente", kW: 7.4, volts: 400 }), { kW: 7.4, par: "borne" });
});
test("bornes variées : lentes, magasins, bord de route, autoroute et réseau de constructeur ont chacun leurs puissances", () => {
  const kW = (r: Reseau, aire?: boolean) => new Set(B.filter((b) => b.reseau === r && (aire === undefined || !!b.station === aire)).map((b) => b.kW));
  assert.ok(kW("lente").has(7.4) && kW("lente").has(11) && kW("lente").has(22)); assert.ok(kW("commerce").size >= 2); assert.deepEqual([...kW("marque")].sort((a, b) => a - b), [150, 250, 325]); assert.ok([...kW("rapide", true)].every((k) => k >= 300) && kW("rapide", true).has(400)); assert.ok(kW("rapide", false).has(150) && kW("rapide", false).has(300));
  for (const b of B) assert.deepEqual([b.volts], [b.reseau === "lente" ? 400 : b.reseau === "marque" && b.kW <= 250 ? 500 : 1000], b.nom);
});
test("une charge entière : énergie et coût comptés juste", () => {
  const v = new Voiture(voitureParId("electrique")), b = B.find((q) => q.reseau === "marque" && q.kW === 250 && !enPanne(q, 2, jourCourant()))!, p = b.places[2]; v.placer(p.x, p.z, p.cap, sol, 0); v.carburant = v.capaciteReservoir * 0.1; let kWh = 0, cout = 0, t = 0;
  while (t < 200) { const e = charger(v, B, 0.05); kWh += e.litresAjoutes; cout += e.coutAjoute; t += 0.05; if (e.pleinFait) break; }
  assert.ok(Math.abs(kWh - capaciteKWh(v) * 0.895) < 0.5 && Math.abs(cout - kWh * tarif(b, v)) < 0.01, `${kWh} kWh`); assert.ok(niveauDe(v) > 0.99 && t < 121, `${t}`); assert.equal(charger(v, B, 0.05).enCours, false);
});

test("places hors service : la part relevée en France, jamais les mêmes, et le GPS évite une borne entièrement en panne", () => {
  const compte: Partial<Record<Reseau, [number, number]>> = {}; let sites = 0, morts = 0, jours = 0, suite = 0, pire = 0;
  for (let j = 1; j <= 400; j++) { let nb = 0, mj = 0; for (const b of B) { const n = b.places.filter((_, i) => enPanne(b, i, j)).length, c = (compte[b.reseau] ??= [0, 0]); c[0] += n; c[1] += b.places.length; nb++; if (horsService(b, j)) mj++; } sites += nb; morts += mj; pire = Math.max(pire, mj / nb); }
  for (const [r, [n, t]] of Object.entries(compte) as [Reseau, [number, number]][]) assert.ok(Math.abs(n / t - RESEAUX[r].panne) < 0.03, `${r} : ${(n / t).toFixed(3)}`);
  assert.ok(1 - morts / sites > 0.93, `sites utilisables : ${(1 - morts / sites).toFixed(3)}`); assert.ok(pire < 0.2, `${pire}`);
  for (const b of B) for (let i = 0; i < b.places.length; i++) { suite = 0; for (let j = 1; j <= 400; j++) { suite = enPanne(b, i, j) ? suite + 1 : 0; jours = Math.max(jours, suite); } assert.ok(jours < 400, b.nom); }
  const mort = B.find((b) => horsService(b)); if (mort) assert.ok(!pointsEnergie(c, autos.find((q) => q.electrique)!).some((p) => p.id === mort.id));
});

test("attente en jeu : une borne plus rapide fait toujours attendre moins, de 20 secondes à deux minutes", () => {
  for (const v of parc.filter((q) => aPrise(q))) { const l = [...prises].sort((a, b) => dureeReelle(v, a, 0.1, 0.8) - dureeReelle(v, b, 0.1, 0.8)).map((p) => dureeCharge(v, p, 0.1, 0.8)); for (let i = 1; i < l.length; i++) assert.ok(l[i] >= l[i - 1] - 1e-6, v.fiche.id); }
  const arc = parc.find((q) => q.genre === "voiture" && q.fiche.id === "electrique")!; assert.ok(dureeCharge(arc, { reseau: "lente", kW: 7.4, volts: 400 }, 0.1, 0.8) > 2.5 * dureeCharge(arc, { reseau: "rapide", kW: 400, volts: 1000 }, 0.1, 0.8));
});
