// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Préparateurs et vendeurs d'occasion : qui fait quoi, où ils sont, et rien d'existant déplacé. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pointArrivee, placeLibre } from "../src/acces.ts";
import { construireCarteMonde, estRueUrbaine, genererMonde } from "../src/carte/mondeProcedural.ts";
import { villesDe } from "../src/carte/implantations.ts";
import { concessionSous, occasionsSures } from "../src/concessions.ts";
import { ateliersPour, entretienIci, estTuning, garagesPour, habillerGarages, preparationIci } from "../src/enseignes.ts";
import { MOTOS } from "../src/motos.ts";
import { annoncesDe, MARCHANDS } from "../src/parcs.ts";
import { relancer, userSursis } from "../src/pannes.ts";
import { ciblesDe } from "../src/reperesCarte.ts";
import { carnetNeuf, decote, lireCarnet, LISTE_ORGANES } from "../src/usure.ts";
import { reperesDe } from "../src/courbeCote.ts";
import { prixReprise, prixVehicule } from "../src/valeur.ts";
import { VOITURES_EN_VENTE } from "../src/voitures.ts";

const d = genererMonde(42, "azur", "Grande Île d'Azur"), nu = genererMonde(42, "azur", "Grande Île d'Azur", { tardifs: false }), carte = construireCarteMonde(d, () => false);
const D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z), tun = d.garages.filter(estTuning);

test("préparateurs : trois à cinq adresses, une près de la ville, une près du circuit, le reste réparti", () => {
  assert.ok(tun.length >= 3 && tun.length <= 5, String(tun.length)); assert.equal(new Set(tun.map((g) => g.nom)).size, tun.length);
  const port = villesDe(d.routes, estRueUrbaine).reduce((a, v) => (Math.hypot(v.x, v.z) < Math.hypot(a.x, a.z) ? v : a)), piste = d.routes.filter((r) => r.id.startsWith("circuit-")).map((r) => r.points[r.points.length >> 1]);
  assert.ok(d.batiments.some((b) => D(b, port) < 300) && Math.hypot(port.x, port.z) < 2000, "Port-Azur");
  assert.ok(Math.min(...tun.map((g) => D(g, port))) < 1500, `ville à ${Math.min(...tun.map((g) => D(g, port))).toFixed(0)} m`);
  assert.ok(Math.min(...tun.flatMap((g) => piste.map((p) => D(g, p)))) < 1500, "circuit");
  for (const a of tun) for (const b of tun) if (a !== b) assert.ok(D(a, b) > 900, `${a.nom} et ${b.nom}`);
});

test("rien d'existant ne bouge : mêmes garages, concessions, stations, lieux et tracés, seuls des arbres sont coupés", () => {
  assert.deepEqual(d.garages.filter((g) => !estTuning(g)), nu.garages);
  for (const k of ["concessions", "stations", "relais", "lieux", "departs", "batiments", "noeuds"] as const) assert.deepEqual(d[k], nu[k], k);
  assert.deepEqual(d.routes.map((r) => r.points), nu.routes.map((r) => r.points));
  assert.ok(nu.arbres.length - d.arbres.length < 200, `${nu.arbres.length - d.arbres.length} arbres`);
});

test("qui fait quoi : préparation chez les préparateurs seulement, entretien partout ailleurs, tout partout au bac à sable", () => {
  const ad = d.garages.find((g) => g.propre === "ad")!, moto = d.garages.find((g) => g.propre === "moto")!;
  for (const g of [ad, moto]) { assert.ok(!preparationIci(g, d.garages, false) && entretienIci(g, false)); assert.ok(preparationIci(g, d.garages, true) && entretienIci(g, true)); }
  assert.ok(preparationIci(tun[0], d.garages, false) && !entretienIci(tun[0], false) && entretienIci(tun[0], true));
  assert.ok(preparationIci(ad, [ad, moto], false), "une carte sans préparateur garde l'atelier complet");
  for (const genre of ["voiture", "moto"] as const) { assert.ok(!garagesPour(d.garages, genre).some(estTuning), "le dépannage n'y envoie pas"); assert.ok(tun.every((g) => ateliersPour(d.garages, genre).includes(g))); }
  habillerGarages(d.garages, true); assert.equal(d.garages.filter(estTuning).length, tun.length, "enseigne gardée au bac à sable"); habillerGarages(d.garages, false);
});

test("lieux accessibles : on se gare sur l'aire, sans mur ni route au travers ; repères sur la carte", () => {
  assert.equal(d.parcs!.length, 3); assert.ok(D(d.parcs![0], { x: 0, z: 1200 }) < 3000, "un vendeur près de la ville de départ");
  for (const q of [...tun, ...d.parcs!]) {
    const p = pointArrivee(q, carte, [], 0.95, 2.4); assert.equal(p.cap, q.cap, `${q.nom} : pas de place`); assert.ok(placeLibre(p.x, p.z, p.cap, 0.95, 2.4, carte.autour(p.x, p.z), []), q.nom);
    assert.ok(carte.lireSol(p.x, p.z).mu > 0.9, `${q.nom} : hors du bitume`);
    for (const o of [...d.stations, ...d.relais, ...d.concessions!]) assert.ok(D(o, q) > 38, `${q.nom} contre ${o.nom}`);
  }
  for (const p of d.parcs!) assert.equal(concessionSous(d.parcs, p.x, p.z), p);
  const c = ciblesDe(carte); assert.equal(c.tuning.length, tun.length); assert.equal(c.occasions.length, 3); assert.equal(c.ad.length + c.garages.length + c.tuning.length, d.garages.length);
});

test("annonces douteuses : petit prix, rien à gagner à la revente, chaque défaut retrouvable, jamais de quoi ruiner", () => {
  let vues = 0, tues = 0, honnetes = 0;
  for (const m of MARCHANDS) for (let k = 0; k < 200; k++) {
    const fiches = m.genre === "moto" ? MOTOS : VOITURES_EN_VENTE, l = annoncesDe(m, fiches, prixVehicule, k * 30 * 60_000); assert.deepEqual(l, annoncesDe(m, fiches, prixVehicule, k * 30 * 60_000 + 5)); assert.equal(new Set(l.map((a) => a.id)).size, 3);
    for (const a of l) {
      vues++; const f = fiches.find((q) => q.id === a.id)!, neuf = prixVehicule(f), ctx = `${m.nom} ${a.id} ${a.prix}`;
      // En bout de course : nettement sous la cote d'un exemplaire fatigué, jamais la moitié du neuf.
      const cote = reperesDe(m.genre, a.id, neuf); assert.ok(a.prix < cote.bas * 0.9 && a.prix < neuf * 0.5, `${ctx} : cote ${cote.bas}, neuf ${neuf}`);
      // La revente et la cote d'assurance restent sous le prix payé, même tout remis à neuf.
      const remis = { ...a.carnet, use: { ...a.carnet.use, revision: 0, freins: 0, pneus: 0, suspension: 0, transmission: 0 } };
      assert.ok(prixReprise(neuf) * decote(remis) < a.prix && 0.7 * neuf * decote(remis) < a.prix, `${ctx} : rentable`);
      assert.ok(a.fatigues.length >= 1 && a.fatigues.length <= 4 && a.essai.length >= 1, ctx);
      for (const o of LISTE_ORGANES) assert.ok(a.carnet.use[o] < 1.7, `${ctx} ${o} ${a.carnet.use[o]}`);
      assert.ok(a.controle.prix >= 40 && a.controle.prix <= Math.max(40, neuf * 0.005), ctx);
      if (a.texte.length - 1 < a.fatigues.length + (a.bosses ? 1 : 0)) tues++; if (!a.carnet.sursis) honnetes++;
    }
  }
  assert.equal(vues, 1800); assert.ok(tues > vues * 0.15 && honnetes > vues * 0.3, `${tues} ${honnetes}`);
});

test("occasions d'un garage AD : deux voitures révisées, plus chères que chez un vendeur douteux, jamais rentables", () => {
  for (let k = 0; k < 200; k++) {
    const l = occasionsSures("garage-ad", VOITURES_EN_VENTE, prixVehicule, k * 30 * 60_000); assert.equal(new Set(l.map((o) => o.id)).size, 2);
    for (const o of l) {
      const neuf = prixVehicule(VOITURES_EN_VENTE.find((f) => f.id === o.id)!);
      assert.ok(o.prix > reperesDe("voiture", o.id, neuf).bas && o.prix > prixReprise(neuf) * decote(o.carnet), `${o.id} ${o.prix} ${neuf}`);
      assert.ok(LISTE_ORGANES.every((x) => o.carnet.use[x] < 0.8) && !o.carnet.sursis && Object.values(o.carnet.elec).every((e) => !e.mal), o.id);
    }
  }
});

test("moteur capricieux : cale au calme seulement, repart avec le dépanneur, guéri par la révision, et la sauvegarde s'en souvient", () => {
  const c = carnetNeuf(); c.use.revision = 1.3; c.sursis = 1; Object.assign(c, { km: 60_000, trafique: 90_000 });
  assert.ok(!userSursis(c, 2000, false) && !c.cale, "jamais en virage ni au freinage"); assert.ok(userSursis(c, 1, true) && c.cale);
  relancer(c, () => 0); assert.ok(!c.cale && c.sursis === 8);
  const lu = lireCarnet(JSON.parse(JSON.stringify(c))); assert.equal(lu.sursis, 8); assert.equal(lu.km, 150_000, "ancien compteur rajeuni : vrais kilomètres");
  c.use.revision = 0; assert.ok(!userSursis(c, 20_000, true), "révisé : plus jamais");
});
