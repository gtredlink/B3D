// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { appliquerPreparationMoto, COULEURS_PEINTURE, ecartTeintes } from "../src/garage.ts";
import { affluence } from "../src/heure.ts";
import { MOTOS } from "../src/motos.ts";
import { COIN_AUTO, COIN_MOTO, contactBoites, type Corps } from "../src/physique/collisions.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES, type Vehicule } from "../src/physique/vehicule.ts";
import { LIMBES, TraficReseau } from "../src/trafic.ts";

test("affluence : creux la nuit, pointes le matin et le soir, sans à-coup", () => {
  assert.ok(affluence(3) < 0.2 && affluence(8.3) > 0.95 && affluence(17.6) > 0.95 && affluence(10.5) < 0.8 && affluence(10.5) > 0.6);
  for (let h = 0; h < 24; h += 0.05) { const p = affluence(h); assert.ok(p > 0 && p <= 1, `${h} h : ${p}`); assert.ok(Math.abs(affluence(h + 0.05) - p) < 0.05, `à-coup à ${h.toFixed(2)} h`); }
});
test("circulation : le nombre d'usagers en route suit l'heure, sans disparition sous les yeux", () => {
  const c = genererMonde(42, "azur", "Grande Île d'Azur"), t = new TraficReseau(c.routes, c.noeuds), n = c.noeuds.find((q) => q.id === 26)!;
  const j = { x: n.x + 60, z: n.z + 60, cap: 0, u: 0, v: 0, vitesse: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.1, demiLongueur: 0.1, inertie: 2200 } } as unknown as Vehicule;
  const presents = () => t.usagers.filter((o) => o.x < LIMBES / 2).length;
  t.part = affluence(8.3); t.regler(30, j.x, j.z); const pointe = presents(); assert.ok(pointe > 22, `${pointe} en pointe`);
  t.part = affluence(3);
  for (let i = 0; i < 180 * 25; i++) {
    const avant = t.usagers.map((o) => Math.hypot(o.x - j.x, o.z - j.z)); t.pas(0.04, j);
    t.usagers.forEach((o, k) => assert.ok(!(avant[k] < 300 && o.x > LIMBES / 2), "un usager a disparu près du joueur"));
  }
  assert.ok(presents() <= 12, `${presents()} encore là au creux de la nuit`);
  t.part = 1; for (let i = 0; i < 20 * 25; i++) t.pas(0.04, j);
  assert.ok(presents() > 22, `${presents()} seulement au retour de la pointe`);
});
const boite = (x: number, z: number, cap: number, dl: number, dL: number, coin?: readonly [number, number]): Corps => ({ x, z, cap, vx: 0, vz: 0, w: 0, m: 1000, I: 1000, dl, dL, coin });
test("chocs : les coins rabattus ne touchent que la carrosserie, et une moto passe entre deux voitures", () => {
  const auto = boite(0, 0, 0, 0.9, 2.2, COIN_AUTO);
  // Angle contre angle : les caisses pleines se croisent de quelques centimètres, pas les carrosseries.
  assert.ok(contactBoites(boite(1.72, 4.32, 0, 0.9, 2.2), boite(0, 0, 0, 0.9, 2.2))); assert.equal(contactBoites(boite(1.72, 4.32, 0, 0.9, 2.2, COIN_AUTO), auto), null);
  // De face, de côté et par l'arrière, rien ne change.
  assert.ok(Math.abs(contactBoites(boite(0, 4.3, 0, 0.9, 2.2, COIN_AUTO), auto)!.prof - 0.1) < 1e-6); assert.ok(Math.abs(contactBoites(boite(1.7, 0, 0, 0.9, 2.2, COIN_AUTO), auto)!.prof - 0.1) < 1e-6);
  // Un mètre de libre entre deux voitures garées, la moto s'y engage légèrement de travers.
  const a = boite(-1.4, 0, 0, 0.9, 2.2, COIN_AUTO), b = boite(1.4, 0, 0, 0.9, 2.2, COIN_AUTO);
  for (let z = 4; z > -4; z -= 0.1) for (const cap of [0, 0.07, -0.07]) for (const k of [a, b]) assert.equal(contactBoites(boite(0, z, cap, 0.36, 1.02, COIN_MOTO), k), null, `z ${z.toFixed(1)}, cap ${cap}`);
});
test("moto : à l'arrêt, un nouvel appui sur le frein la fait reculer au pas, les gaz la font repartir", () => {
  for (const id of ["mesange_mt", "mono125", "custom", "gt"]) for (const auto of [true, false]) {
    const m = new Moto(MOTOS.find((q) => q.id === id)!), sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }); m.aides = { ...m.aides, boiteAuto: auto }; m.placer(0, 0, 0, sol);
    const rouler = (s: number, c: object) => { for (let i = 0; i < s * 1000; i++) m.pas({ ...COMMANDES_NEUTRES, ...c }, sol, 0.001); };
    // Frein tenu depuis l'arrivée : on reste arrêté, comme à un feu.
    rouler(0.02, { freinAvant: 0.9 }); assert.ok(!m.recul);
    rouler(0.5, {}); rouler(4, { freinAvant: 0.9, freinArriere: 0.3 });
    assert.ok(m.recul && m.z > 1.5 && m.z < 5 && Math.abs(m.x) < 0.5, `${id} : recul de ${m.z.toFixed(2)} m, écart ${m.x.toFixed(2)}`); assert.ok(Math.abs(m.roulis) < 0.12 && !m.chute, `${id} : roulis ${m.roulis.toFixed(2)}`);
    const cap = m.cap; rouler(3, { freinAvant: 0.9, direction: 1 }); assert.ok(Math.abs(m.cap - cap) > 0.15 && !m.chute, `${id} : ne tourne pas en reculant (${(m.cap - cap).toFixed(2)})`);
    rouler(1, {}); assert.ok(Math.abs(m.u) < 0.15, `${id} : roule encore à ${m.u.toFixed(2)} m/s`);
    rouler(3, { gaz: 0.5 }); assert.ok(!m.recul && m.rapport >= 1 && m.u > 2 && !m.chute, `${id} : ne repart pas (${m.u.toFixed(1)} m/s)`);
  }
});
test("peinture : une livrée repeinte garde un décor visible, un modèle uni reste uni", () => {
  for (const f of MOTOS) for (const { hex, nom } of COULEURS_PEINTURE) {
    const v = appliquerPreparationMoto(f, { pieces: {}, couleur: hex } as never).visuel;
    if (f.visuel.accent === f.visuel.couleur) assert.equal(v.accent, hex); else assert.ok(ecartTeintes(hex, v.accent) >= Math.min(0.3, 0.8 * ecartTeintes(f.visuel.couleur, f.visuel.accent)), `${f.id} en ${nom} : décor invisible`);
  }
});
test("moto : poussée en pente, elle ne s'emballe ni en arrière ni en avant, et s'arrête frein relâché", () => {
  for (const id of ["mesange_mt", "gt"]) for (const pente of [0.12, 0.2, -0.12, -0.2]) {
    const m = new Moto(MOTOS.find((q) => q.id === id)!), sol = (_x: number, z: number) => ({ hauteur: -z * pente, mu: 1, roulement: 0.015 }); m.placer(0, 0, 0, sol);
    const rouler = (s: number, c: object) => { let fort = 0; for (let i = 0; i < s * 1000; i++) { m.pas({ ...COMMANDES_NEUTRES, ...c }, sol, 0.001); fort = Math.max(fort, Math.abs(m.u)); } return fort; };
    rouler(0.5, {}); const v = rouler(6, { freinAvant: 0.9 }); assert.ok(m.recul && v < 2 && !m.chute, `${id}, pente ${pente} : ${v.toFixed(1)} m/s`);
    rouler(1.5, {}); assert.ok(Math.abs(m.u) < 0.2, `${id}, pente ${pente} : roule encore à ${m.u.toFixed(2)} m/s frein relâché`);
  }
});
test("hors route : la terre sèche freine franchement, la terre mouillée freine moins et tient moins", async () => {
  const { Voiture } = await import("../src/physique/voiture.ts"), { VOITURES } = await import("../src/voitures.ts");
  const { tenue, terrainDe } = await import("../src/physique/terrains.ts"), SEC = { hauteur: 0, ...tenue("herbe", false) }, GRAS = { hauteur: 0, ...tenue("herbe", true) }, ROUTE = { hauteur: 0, mu: 1, roulement: 0.015 };
  const lancer = (fabrique: () => InstanceType<typeof Voiture> | Moto, sol: object, c: object, s: number) => { const q = fabrique(), l = () => sol as never; q.placer(0, 0, 0, l, 22); for (let i = 0; i < s * 1000; i++) q.pas({ ...COMMANDES_NEUTRES, ...c }, l, 0.001); return q.vitesse; };
  for (const [nom, f] of [["citadine", () => new Voiture(VOITURES[0])], ["moto", () => new Moto(MOTOS.find((q) => q.id === "mesange_mt")!)]] as const) {
    const [r, s, g] = [ROUTE, SEC, GRAS].map((q) => 22 - lancer(f, q, {}, 3)); console.log(`# ${nom} lâchée 3 s à 80 km/h : route −${r.toFixed(1)}, sec −${s.toFixed(1)}, mouillé −${g.toFixed(1)} m/s`);
    assert.ok(s > r + 3.5 && g > r + 1 && g < s * 0.8, nom);
    const [fs, fg] = [SEC, GRAS].map((q) => 22 - lancer(f, q, { freinAvant: 0.6, freinArriere: 0.4 }, 1.5)); assert.ok(fs > fg * 1.15, `${nom}, frein : ${fs} / ${fg}`);
  }
  for (const v of VOITURES.slice(0, 9)) { const q = new Voiture(v), l = () => SEC; q.placer(0, 0, 0, l); for (let i = 0; i < 6000; i++) q.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, l, 0.001); assert.ok(q.vitesse > 4.5, `${v.id} ne repart pas de l'herbe : ${q.vitesse.toFixed(1)}`); }
  // Chaque biome a son terrain, et la pluie ne les change pas tous dans le même sens
  assert.deepEqual([terrainDe("cote", 2), terrainDe("cote", 9), terrainDe("plaine", 40), terrainDe("foret", 60), terrainDe("canyon", 120), terrainDe("montagne", 250), terrainDe("neige", 400)], ["sable", "herbe", "herbe", "sousbois", "ocre", "rocaille", "neige"]);
  for (const t of ["herbe", "sousbois", "ocre"] as const) assert.ok(tenue(t, true).mu < tenue(t, false).mu && tenue(t, true).roulement < tenue(t, false).roulement, t);
  assert.ok(tenue("sable", true).mu > tenue("sable", false).mu && tenue("sable", true).roulement < tenue("sable", false).roulement);
});

test("lacets : la chaussée ne fait aucune marche, ni au bord intérieur ni au bord extérieur", () => {
  const donnees = genererMonde(42, "azur", "Grande Île d'Azur"), carte = construireCarteMonde(donnees);
  for (const id of ["col-alpin", "descente-glaciers"]) for (const d of [-2.6, 2.6]) {
    const P = donnees.routes.find((r) => r.id === id)!.points; let avant: { h: number; g: number } | null = null, pire = 0, ou = 0;
    for (let i = 10; i < P.length - 11; i++) {
      const a = P[i], b = P[i + 1], xa = a.x - a.tz * d, za = a.z + a.tx * d, dx = b.x - b.tz * d - xa, dz = b.z + b.tx * d - za, n = Math.max(1, Math.round(Math.hypot(dx, dz) / 0.2)), pas = Math.hypot(dx, dz) / n;
      for (let k = 0; k < n; k++) { const h = carte.lireSol(xa + (dx * k) / n, za + (dz * k) / n).hauteur, g: number = avant ? (h - avant.h) / pas : 0; if (avant && i > 10 && Math.abs(g - avant.g) > pire) { pire = Math.abs(g - avant.g); ou = i; } avant = { h, g }; }
    }
    assert.ok(pire < 0.08, `${id}, d ${d} : cassure de pente de ${pire.toFixed(3)} au point ${ou}`);
  }
});
