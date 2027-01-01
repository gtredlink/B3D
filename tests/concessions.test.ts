// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Garages AD, concessions, repères de la carte et arrivée par téléportation. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { accrocher, garageDirect, parDistance, placeLibre, pointArrivee, prises, RAYON_APPUI, toucher } from "../src/acces.ts";
import { RECULS, villesDe } from "../src/carte/implantations.ts";
import { construireCarteMonde, estRueUrbaine, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import type { Carte } from "../src/carte/types.ts";
import { COTE } from "../src/epave.ts";
import { carnetNeuf, decote, lireCarnet, LISTE_ORGANES } from "../src/usure.ts";
import { coutRemorquage, coutSurPlace } from "../src/valeur.ts";
import { tarifOrgane, CAMPAGNES, campagneAd, CRENEAU_PROMO, ENSEIGNES, offresAd, operationAd, tarifsDe } from "../src/enseignes.ts";
import { concessionSous, CRENEAU_OCCASION, exposes, modelesDe, obstaclesConcession, occasionDe, HYBRIDES_DEPART, NB_ANNONCES, occasionsDepart, PARCELLE, populaire, surParking, vendeursPour, versMonde } from "../src/concessions.ts";
import { COTES } from "../src/cotes.ts";
import { kmAuRang, prixAuKm } from "../src/courbeCote.ts";
import { RAYON_GARAGE } from "../src/garage.ts";
import { MARQUES } from "../src/marques.ts";
import { MOTOS } from "../src/motos.ts";
import { calquesVisibles, ciblesDe, disposer, type RepereCarte } from "../src/reperesCarte.ts";
import { prixReprise, prixVehicule } from "../src/valeur.ts";
import { VOITURES, VOITURES_EN_VENTE } from "../src/voitures.ts";

const mondes = [...MONDES_PRETS.map((p) => genererMonde(p.graine, p.id, p.nom)), genererMonde(7), genererMonde(2024)].map((d) => ({ d, carte: construireCarteMonde(d) }));
const grand = mondes.find((m) => m.d.id === "azur")!;
const D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

test("réseau AD : le plus nombreux, bien réparti, une génération ne change rien", () => {
  for (const { d } of mondes) {
    const ad = d.garages.filter((g) => g.propre === "ad"), autres = new Map<string, number>();
    for (const g of d.garages) if (g.propre !== "ad") autres.set(g.propre!, (autres.get(g.propre!) ?? 0) + 1);
    assert.ok(ad.length >= 20 && ad.length > Math.max(...autres.values()) * 3, `${d.nom} : ${ad.length} AD`);
    assert.equal(new Set(d.garages.map((g) => g.nom)).size, d.garages.length, `${d.nom} : deux garages du même nom`);
    ad.forEach((g, i) => { if (g.id.startsWith("gar-ad-")) for (const h of ad.slice(0, i)) assert.ok(D(g, h) > 690, `${g.nom} et ${h.nom} à ${D(g, h).toFixed(0)} m`); });
    // Sur les routes bitumées ouvertes, jamais plus de 3,3 km à vol d'oiseau sans garage AD.
    for (const r of d.routes) if (r.surface === "bitume") for (let i = 0; i < r.points.length; i += 20) { const p = r.points[i], e = Math.min(...ad.map((g) => D(g, p))); assert.ok(e < 3300, `${d.nom} ${r.id} : AD à ${e.toFixed(0)} m`); }
  }
  const b = genererMonde(MONDES_PRETS[0].graine, MONDES_PRETS[0].id, MONDES_PRETS[0].nom), a = mondes[0].d;
  assert.deepEqual(b.garages, a.garages); assert.deepEqual(b.concessions, a.concessions);
});

test("garages auto : AD majoritaire sans être seul, indépendants dispersés et toujours au plein tarif", () => {
  const autos = grand.d.garages.filter((g) => g.propre !== "moto" && g.propre !== "fracas"), part = autos.filter((g) => g.propre === "ad").length / autos.length;
  assert.ok(part > 0.55 && part < 0.7, `part AD ${(part * 100).toFixed(0)} %`);
  // Voulu : seul le réseau AD fait des prix.
  for (const e of Object.keys(ENSEIGNES) as (keyof typeof ENSEIGNES)[]) if (e !== "ad") assert.deepEqual(ENSEIGNES[e].tarifs, { reparation: 1, remorquage: 1, entretien: 1, pieces: 1 }, e);
  for (const e of ["boulon", "virage", "douze", "bielle"] as const) {
    const l = autos.filter((g) => g.propre === e); assert.ok(l.length >= 5, `${e} : ${l.length}`);
    l.forEach((g, i) => { for (const h of l.slice(0, i)) assert.ok(D(g, h) > 1500, `${g.nom} et ${h.nom} à ${D(g, h).toFixed(0)} m`); });
  }
});

test("remorquage : à la distance, même tarif partout, donc le garage le plus proche est le moins cher hors promotion", () => {
  assert.equal(ENSEIGNES.ad.tarifs.remorquage, 1);
  for (const [pres, loin] of [[2000, 4000], [6000, 7000]]) assert.ok(coutRemorquage(pres, "aucune", 9000, "moyen", ENSEIGNES.boulon.tarifs.remorquage) < coutRemorquage(loin, "aucune", 9000, "moyen", ENSEIGNES.ad.tarifs.remorquage));
});

test("remise sur la route : moins chère qu'un remorquage, selon la distance à la route, le relevage et le carburant, jamais plus que le portefeuille", () => {
  const c = (e: number, couche = false, appoint = false, a: "aucune" | "tous" = "aucune", s = 9000) => coutSurPlace(e, couche, appoint, a, s, "difficile");
  assert.ok(c(0) < coutRemorquage(500, "aucune", 9000, "difficile")); assert.ok(c(0) < c(30) && c(30) < c(30, true) && c(30, true) < c(30, true, true)); assert.equal(c(400), c(5000));
  assert.equal(c(40, true, false, "tous"), 0); assert.ok(c(40, true, true, "tous") > 0, "le carburant n'est pas assuré"); assert.equal(c(40, true, true, "aucune", 20), 20);
});

test("promotions AD par intervention : vidange, freins, pneus, amortisseurs, transmission et électronique passent toutes, et ne touchent que leur ligne", () => {
  const t0 = Date.UTC(2027, 0, 4), ids = grand.d.garages.filter((g) => g.propre === "ad").map((g) => g.id), vus = new Set<string>();
  for (let i = 0; i < 400; i++) for (const o of offresAd(t0 + i * 3e5, ids[i % ids.length])) for (const k of Object.keys(o.promo.sur.organes ?? {})) vus.add(k);
  assert.deepEqual([...vus].sort(), ["elec", "freins", "pneus", "revision", "suspension", "transmission"]);
  const t = { entretien: 0.85, organes: { freins: 0.6 } }; assert.equal(tarifOrgane(t, "freins"), 0.6); assert.equal(tarifOrgane(t, "pneus"), 0.85);
  assert.equal(tarifOrgane(tarifsDe("boulon", t0), "freins"), 1);
});

test("promotions AD : elles tournent, sans répétition, jamais cumulées, propres à chaque garage et de saison", () => {
  const t0 = Date.UTC(2027, 0, 4), ids = grand.d.garages.filter((g) => g.propre === "ad").map((g) => g.id), vues = new Set<string>(); let avant = "", actives = 0;
  for (let i = 0; i < 200; i++) {
    const c = campagneAd(t0 + i * CRENEAU_PROMO); if (!c) continue; actives++; vues.add(c.promo.texte);
    assert.notEqual(c.promo.texte, avant, `répétée au créneau ${i}`); avant = c.promo.texte; assert.ok(!c.promo.mois || c.promo.mois.includes(1)); assert.ok(c.reste > 0 && c.reste <= CRENEAU_PROMO);
  }
  assert.equal(actives, 120); assert.equal(vues.size, CAMPAGNES.filter((p) => !p.mois || p.mois.includes(1)).length);
  let n = 0; for (let i = 0; i < 100; i++) n += ids.filter((id) => operationAd(t0 + i * 7e5, id)).length / ids.length; assert.ok(n > 15 && n < 35, `${n.toFixed(0)} % des garages`);
  for (let i = 0; i < 300; i++) { const t = t0 + i * 4e5, k = tarifsDe("ad", t, ids[i % ids.length]), m = Math.min(1, ...offresAd(t, ids[i % ids.length]).map((o) => o.promo.sur.entretien ?? 1)); assert.ok(Math.abs(k.entretien - ENSEIGNES.ad.tarifs.entretien * m) < 1e-9 && k.entretien > 0.45); assert.deepEqual(tarifsDe("boulon", t, "x"), { ...ENSEIGNES.boulon.tarifs, organes: {} }); }
});

test("concessions : chaque marque du catalogue vendue une seule fois dans chaque monde, voitures et motos séparées ; succursales dans les seules terres lointaines", () => {
  const estSuccursale = (c: { id: string }) => c.id.endsWith("-2");
  for (const { d } of mondes) for (const genre of ["voiture", "moto"] as const) {
    const fiches = genre === "moto" ? MOTOS : VOITURES_EN_VENTE, l = d.concessions!.filter((c) => c.genre === genre && !estSuccursale(c)), vendues = l.flatMap((c) => c.marques);
    assert.deepEqual([...vendues].sort(), MARQUES[genre].map((m) => m.nom).filter((n) => fiches.some((f) => f.marque === n)).sort(), d.nom);
    assert.equal(l.reduce((s, c) => s + modelesDe(c, fiches).length, 0), fiches.length, `${d.nom} : tout modèle s'achète en concession`);
    for (const c of l) { const e = exposes(c, fiches); assert.ok(e.length >= 2 && e.length <= 4 && new Set(e).size === e.length && e.every((f) => c.marques.includes(f.marque!)), `${c.nom} : ${e.length} exposés`); }
  }
  assert.ok(grand.d.concessions!.filter((c) => c.marques.length === 1).length >= 18, "une concession par grande marque sur la grande île");
  assert.equal(vendeursPour(400, { voiture: VOITURES_EN_VENTE, moto: MOTOS }).length, grand.d.concessions!.filter((c) => !estSuccursale(c)).length);
  const secondes = grand.d.concessions!.filter(estSuccursale);
  assert.ok(secondes.length >= 8 && new Set(grand.d.concessions!.map((c) => c.nom)).size === grand.d.concessions!.length, `${secondes.length} succursales`);
  for (const c of secondes) { const mere = grand.d.concessions!.find((q) => `${q.id}-2` === c.id)!; assert.deepEqual(c.marques, mere.marques); assert.ok(grand.d.nomTerre!(c.x, c.z), `${c.nom} hors des terres lointaines`); }
  assert.ok(!mondes.some((m) => m !== grand && m.d.concessions!.some(estSuccursale)));
});

test("concessions : hors des routes, bâtiments, stations, garages, relais et lieux de taxi, au sol, regroupées près des villes ou des axes", () => {
  for (const { d, carte } of mondes) {
    const villes = villesDe(d.routes, estRueUrbaine); assert.ok(villes.length >= 1);
    for (const c of d.concessions!) {
      const P = PARCELLE[c.genre], m = versMonde(c, P.profondeur / 2 - P.axe, 0), R = Math.hypot(P.plat / 2, P.profondeur / 2), ctx = `${d.nom} ${c.nom}`;
      const loin = (l: readonly { x: number; z: number }[], min: number, quoi: string) => { for (const q of l) assert.ok(D(q, m) > min, `${ctx} : ${quoi} à ${D(q, m).toFixed(0)} m`); };
      loin(d.lieux, R + RECULS.lieu, "lieu de taxi"); loin(d.stations, R + 20, "station"); loin(d.garages, R + 20, "garage"); loin(d.relais, R + 20, "relais"); loin(d.departs, 20, "départ");
      for (const b of d.batiments) assert.ok(D(b, m) > R + Math.hypot(b.largeur, b.profondeur) / 2, `${ctx} : bâtiment trop près`);
      for (const q of d.concessions!) if (q !== c) assert.ok(D(q, c) > 24, `${ctx} et ${q.nom}`);
      // Le bâti et le podium tiennent sur le revêtement ; aucune chaussée ne passe dedans.
      for (const [la, lo] of [[P.bati.x0, -P.bati.demi], [P.bati.x0, P.bati.demi], [P.bati.x1, -P.bati.demi], [P.bati.x1, P.bati.demi], [P.podium.x, P.podium.z], [0, 0]]) {
        const q = versMonde(c, la, lo); assert.ok(carte.bordRoute!(q.x, q.z) < 0.6, `${ctx} : hors de la parcelle en ${la}, ${lo}`);
        for (const r of d.routes) for (let i = 0; i < r.points.length; i += 2) assert.ok(D(r.points[i], q) > r.largeur / 2 + 3, `${ctx} : ${r.id} dans le bâtiment`);
      }
      // Presque plat : le bâtiment suit la pente sans s'enterrer ni flotter.
      const y = (la: number, lo: number) => { const q = versMonde(c, la, lo); return carte.hauteurSol(q.x, q.z); };
      for (const lo of [-P.bati.demi, 0, P.bati.demi]) for (const la of [P.bati.x0, P.bati.x1]) { const plan = y(0, 0) + ((y(0, 12) - y(0, -12)) / 24) * lo + ((y(P.podium.x, 0) - y(-4, 0)) / (P.podium.x + 4)) * la; assert.ok(Math.abs(y(la, lo) - plan) < 0.4, `${ctx} : ${(y(la, lo) - plan).toFixed(2)} m d'écart au sol`); }
      // Solide, et parking dégagé.
      const o = carte.autour(m.x, m.z); for (const q of obstaclesConcession(c)) assert.ok(o.some((p) => p.nom === q.nom) || q.nom !== "la concession", `${ctx} : ${q.nom} traversable`);
      for (let lo = -P.plat / 2 + 3; lo <= P.plat / 2 - 3; lo += 3) { const q = versMonde(c, 0, lo); assert.ok(surParking(c, q.x, q.z) && concessionSous(d.concessions, q.x, q.z) === c && placeLibre(q.x, q.z, c.cap, 1, 2.4, carte.autour(q.x, q.z), []), `${ctx} : parking encombré à ${lo}`); }
      assert.ok(villes.some((v) => D(v, c) < 5200), `${ctx} : à ${Math.min(...villes.map((v) => D(v, c))).toFixed(0)} m de toute ville`);
    }
  }
});

test("occasion : un modèle de la maison, moins chère que le neuf, jamais rentable à la revente", () => {
  let vues = 0; const fatiguees: number[] = [], soignees: number[] = [], moy = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  for (const c of grand.d.concessions!) for (let k = 0; k < 48; k++) { // assez de tirages pour que l'écart ne dépende pas du catalogue du jour
    const l = c.genre === "moto" ? MOTOS : VOITURES, o = occasionDe(c, l, prixVehicule, k * 30 * 60_000); if (!o) continue; vues++;
    const f = l.find((q) => q.id === o.id)!; assert.ok(c.marques.includes(f.marque!)); // Même remise en état à neuf, elle ne se revend pas plus cher qu'achetée.
    const remis = { ...carnetNeuf(), km: o.carnet.km, plafond: o.carnet.plafond }; assert.ok(o.prix > prixVehicule(f) * COTE * decote(remis), `${f.nom} : la casser rapporterait`); assert.ok(o.prix < prixVehicule(f) && o.prix > prixReprise(prixVehicule(f)) * decote(remis), `${f.nom} : ${o.prix}`);
    const lasse = LISTE_ORGANES.filter((k) => o.carnet.use[k] >= 0.9).length; (lasse >= 2 ? fatiguees : lasse ? [] : soignees).push(o.prix / prixVehicule(f));
  }
  assert.ok(vues > 100); assert.ok(fatiguees.length > 10 && soignees.length > 40 && moy(fatiguees) < moy(soignees) - 0.12, `${moy(fatiguees).toFixed(2)} contre ${moy(soignees).toFixed(2)}`);
});

const toiles = [[892, 640], [366, 620], [820, 250]] as const;
const vue = (carte: Carte, W: number, H: number, zoom: number, ox = 0, oz = 0) => { const k = (Math.min(W, H) * zoom) / (2 * carte.rayon * 1.02); return { X: (x: number) => W / 2 + (x - ox) * k, Y: (z: number) => H / 2 + (z - oz) * k, W, H, zoom, dpr: 1 }; };
test("grande carte : tous les lieux ont un repère, les AD et concessions entiers et sans recouvrement à tous les zooms", () => {
  for (const { d, carte } of mondes) for (const [W, H] of toiles) for (const zoom of [1, 1.5, 2.5, 4, 8, 24]) {
    const c = ciblesDe(carte), l = disposer(c, vue(carte, W, H, zoom)), ctx = `${d.nom} ${W}×${H} ×${zoom}`;
    for (const k of Object.keys(c) as (keyof typeof c)[]) assert.equal(l.filter((m) => m.calque === k).reduce((s, m) => s + m.cibles.length, 0), c[k].length, `${ctx} : ${k}`);
    const grands = l.filter((m) => m.calque === "ad" || m.calque === "concessions");
    assert.ok(grands.every((m) => !m.point && m.r >= 6), ctx);
    grands.forEach((a: RepereCarte, i) => { assert.ok(Math.hypot(a.x - a.vx, a.y - a.vy) < 26, `${ctx} : ${a.cibles[0].nom} écarté`); for (const b of grands.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > (a.r + b.r) * 0.9, `${ctx} : ${a.cibles[0].nom} sous ${b.cibles[0].nom}`); });
    // Rien ne recouvre un repère entier.
    const entiers = l.filter((m) => !m.point); entiers.forEach((a, i) => { for (const b of entiers.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > (a.r + b.r) * 0.9, `${ctx} : ${a.cibles[0].nom} et ${b.cibles[0].nom}`); });
  }
  const l = disposer(ciblesDe(grand.carte), vue(grand.carte, 892, 640, 1), { ...calquesVisibles, relais: false, taxi: false });
  assert.ok(!l.some((m) => m.calque === "relais" || m.calque === "taxi") && l.some((m) => m.calque === "ad"), "filtres");
  assert.ok(disposer(ciblesDe(grand.carte), vue(grand.carte, 892, 640, 24)).filter((m) => m.calque === "concessions").every((m) => m.cibles.length <= 2), "au plus près, chaque concession a son repère, ou presque");
});

test("appui sur la carte : 44 px au moins, le repère le plus proche l'emporte", () => {
  assert.ok(RAYON_APPUI * 2 >= 44);
  const l = [{ x: 100, y: 100, n: "a" }, { x: 130, y: 100, n: "b" }];
  assert.equal(accrocher(l, 112, 100, RAYON_APPUI)!.n, "a"); assert.equal(accrocher(l, 118, 100, RAYON_APPUI)!.n, "b"); assert.equal(accrocher(l, 100, 121, RAYON_APPUI)!.n, "a"); assert.equal(accrocher(l, 100, 123, RAYON_APPUI), null);
  // Le doigt posé pile sur un repère le retient toujours, quel que soit le zoom.
  for (const zoom of [1, 3, 12]) { const r = disposer(ciblesDe(grand.carte), vue(grand.carte, 366, 620, zoom)); for (const m of r) assert.ok(Math.hypot(accrocher(r, m.x, m.y, RAYON_APPUI)!.x - m.x) < 0.01); }
});

test("accès direct : listes triées par distance, garage le plus proche selon le véhicule, jamais celui où l'on est", () => {
  for (const { carte } of mondes) for (const [x, z] of [[0, 0], [2500, 1500], [-3000, -4000]]) {
    const l = parDistance(carte.garages, x, z); assert.equal(l.length, carte.garages.length); l.forEach((e, i) => assert.ok(!i || e.d >= l[i - 1].d));
    const v = garageDirect(carte, "voiture", x, z)!, m = garageDirect(carte, "moto", x, z)!;
    assert.ok(v.enseigne === "ad" && m.enseigne === "moto"); assert.notEqual(garageDirect(carte, "voiture", v.x, v.z), v);
  }
});

test("arrivée par téléportation : sur l'aire, dans l'axe, garage à portée, sans mur ni véhicule, sur toutes les cartes", () => {
  // Un autobus de douze mètres ne tient pas dans une baie : il arrive sur la route, comme quand la place est prise.
  const L = VOITURES.filter((f) => !f.bus), long = Math.max(...L.map((f) => f.longueur)) / 2, large = Math.max(...L.map((f) => f.largeur)) / 2;
  for (const { d, carte } of mondes) {
    for (const g of [...d.garages, ...(d.concessions ?? []), ...d.stations]) {
      const p = pointArrivee(g, carte, [], large, long), ctx = `${d.nom} ${g.nom}`;
      assert.equal(p.cap, g.cap, `${ctx} : pas de place sur l'aire`); assert.ok(D(p, g) < RAYON_GARAGE - 0.4, ctx);
      assert.ok(placeLibre(p.x, p.z, p.cap, large, long, carte.autour(p.x, p.z), []), `${ctx} : dans un mur`); assert.ok(carte.lireSol(p.x, p.z).mu > 0.9, `${ctx} : hors du bitume`);
    }
    // Un véhicule arrêté au milieu de la baie : on se range devant ou derrière, sinon on arrive sur la route, jamais dessus.
    for (const g of d.garages) { const o = { x: g.x, z: g.z, cap: g.cap, vx: 0, vz: 0, w: 0, m: 1000, I: 1000, dl: 0.85, dL: 1.9 }, p = pointArrivee(g, carte, [o], 0.9, 2.1); assert.ok(D(p, g) > 3.8, `${d.nom} ${g.nom} : ${D(p, g).toFixed(1)} m de l'autre véhicule`); }
  }
});

test("bâtiment : moins de 12 000 triangles par concession, dans tous les styles, et peu d'appels de dessin", async () => {
  const rien: unknown = new Proxy(() => rien, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : rien), set: () => true, apply: () => rien });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => rien }) } });
  const { construireConcession } = await import("../src/modeleConcession.ts"), styles = new Set<string>();
  for (const c of grand.d.concessions!) {
    let t = 0, n = 0; construireConcession(c, grand.carte.hauteurSol).traverse((o) => { const g = (o as { geometry?: { index: { count: number } | null; attributes: { position: { count: number } } } }).geometry; if (g) { n++; t += (g.index?.count ?? g.attributes.position.count) / 3; } });
    styles.add(c.style); assert.ok(t > 500 && t < 12_000 && n <= 6, `${c.nom} : ${t} triangles, ${n} maillages`);
  }
  assert.equal(styles.size, 4);
});

test("carte : un repère isolé se prend au doigt, une route entre deux repères reste touchable, un point ne se prend pas", () => {
  const l = prises([{ x: 100, y: 100, r: 9, point: false, n: "a" }, { x: 130, y: 100, r: 9, point: false, n: "b" }, { x: 300, y: 100, r: 9, point: false, n: "c" }, { x: 400, y: 100, r: 3, point: true, n: "p" }], 1);
  assert.equal(toucher(l, 100, 108)!.n, "a"); assert.equal(toucher(l, 115, 100), null); assert.equal(toucher(l, 100, 117), null);
  assert.equal(toucher(l, 300, 116)!.n, "c"); assert.equal(toucher(l, 400, 100), null);
});

test("premier achat : des occasions dans le budget, dont des modèles trop chers neufs, stables d'un regard à l'autre", () => {
  for (const [genre, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const budget of [5_000, 15_000, 25_000]) for (const t of [0, 7, 99]) {
    const o = occasionsDepart(genre, l, prixVehicule, budget, t * CRENEAU_OCCASION), neuf = (id: string) => prixVehicule(l.find((f) => f.id === id)!);
    assert.ok(o.length >= 5, `${genre}, ${budget} € : ${o.length} annonces`); assert.ok(o.every((x) => x.prix <= budget && x.prix < neuf(x.id) && x.carnet.km > 5_000));
    assert.ok(o.some((x) => neuf(x.id) > budget), `${genre}, ${budget} € : rien de mieux qu'en neuf`); assert.equal(new Set(o.map((x) => x.id)).size, o.length);
    assert.deepEqual(o, occasionsDepart(genre, l, prixVehicule, budget, t * CRENEAU_OCCASION));
  }
});
test("premier achat : un choix large de modèles populaires et au moins trois hybrides, au budget normal", () => {
  for (let t = 0; t < 40; t++) {
    const o = occasionsDepart("voiture", VOITURES, prixVehicule, 15_000, t * CRENEAU_OCCASION).map((x) => VOITURES.find((f) => f.id === x.id)!);
    assert.equal(o.length, NB_ANNONCES); assert.ok(o.filter((f) => f.hybride).length >= HYBRIDES_DEPART, `créneau ${t} : hybrides`);
    const n = o.filter((f) => populaire(f, "voiture", prixVehicule(f))).length; assert.ok(n >= 9, `créneau ${t} : ${n} modèles populaires`);
  }
});
test("occasion : le prix suit le compteur et passe par les trois repères relevés de chaque modèle", () => {
  for (const genre of ["voiture", "moto"] as const) for (const [id, c] of Object.entries(COTES[genre])) {
    for (const [w, p] of [[0, c.haut], [0.5, c.moyen], [1, c.bas]] as const) assert.ok(Math.abs(prixAuKm(c, kmAuRang(c, w)) - p) <= 1, `${id} à ${w}`);
    let av = Infinity; for (let w = -0.5; w < 1.6; w += 0.05) { const p = prixAuKm(c, kmAuRang(c, w)); assert.ok(p <= av + 1e-6 && p > 0, `${id} : le prix remonte avec le kilométrage`); av = p; }
  }
});
test("premier achat : une voiture en bout de course ne se revend jamais avec bénéfice, même remise en état", () => {
  for (let t = 0; t < 40; t++) for (const x of occasionsDepart("voiture", VOITURES, prixVehicule, 5_000, t * CRENEAU_OCCASION)) {
    const neuf = prixVehicule(VOITURES.find((f) => f.id === x.id)!), remis = { ...x.carnet, use: carnetNeuf().use, elec: carnetNeuf().elec };
    assert.ok(prixReprise(neuf, 0) * decote(remis) < x.prix && neuf * COTE * decote(remis) < x.prix, x.id);
    assert.equal(lireCarnet(JSON.parse(JSON.stringify(x.carnet))).plafond, x.carnet.plafond);
  }
});

test("circuits : jamais de garage AD, des stands partout, même au bac à sable", async () => {
  const { readFileSync, readdirSync } = await import("node:fs"), { telechargerCarteReelle } = await import("../src/carte/mondeReel.ts"), { enseigneDe, estStands, garagesPour, habillerGarages } = await import("../src/enseignes.ts");
  for (const c of readdirSync("public/cartes").filter((d) => !d.startsWith("eifel-region"))) {
    const d = await telechargerCarteReelle(`public/cartes/${c}`, async (f) => JSON.parse(readFileSync(f, "utf8")));
    for (const bac of [false, true]) { habillerGarages(d.garages, bac); assert.ok(!d.garages.some((g) => enseigneDe(g) === "ad" || /\bAD\b/.test(g.nom)), c); }
    if (c === "eifel") { assert.equal(d.garages.filter(estStands).length, 1); for (const g of ["moto", "voiture"] as const) assert.equal(garagesPour(d.garages, g)[0].nom, "Stands"); }
    assert.ok(d.departs.some((x) => x.id === "stands"), `${c} : retour aux stands possible`);
  }
});
