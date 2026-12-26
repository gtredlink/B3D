import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { avancerItineraire, Decouverte, Guide } from "../src/itineraire.ts";
import { COMMANDES_NEUTRES, type Sol } from "../src/physique/vehicule.ts";
import { Moto } from "../src/physique/moto.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { MOTOS } from "../src/motos.ts";
import { TraficReseau } from "../src/trafic.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";

const carte = construireCarteMonde(genererMonde(42, "azur", "essai"), () => false);

test("GPS : toute station et tout garage est joignable, par un tracé continu et sans détour absurde", () => {
  const g = new Guide(carte.routes), a = carte.garages[0];
  for (const b of [...carte.stations, ...carte.garages.slice(1)]) {
    const it = g.tracer(a.x, a.z, b.x, b.z);
    assert.ok(it, "aucun itinéraire");
    const vol = Math.hypot(a.x - b.x, a.z - b.z);
    assert.ok(it.longueur >= vol * 0.9 && it.longueur < vol * 4 + 2500, `${it.longueur.toFixed(0)} m pour ${vol.toFixed(0)} m à vol d'oiseau`);
    for (let i = 1; i < it.points.length - 1; i++) assert.ok(Math.hypot(it.points[i].x - it.points[i - 1].x, it.points[i].z - it.points[i - 1].z) < 45, "saut dans le tracé");
  }
});

test("GPS : la partie parcourue se retire, et l'écart signale une sortie d'itinéraire", () => {
  const g = new Guide(carte.routes), a = carte.garages[0], b = carte.stations[5], it = g.tracer(a.x, a.z, b.x, b.z)!;
  const avant = it.longueur, p = it.points[20];
  assert.ok(avancerItineraire(it, p.x, p.z) < 0.01);
  assert.ok(it.longueur < avant);
  assert.ok(avancerItineraire(it, p.x + 300, p.z + 300) > 60);
});

test("découverte : une sauvegarde abîmée ne casse rien et ne dépasse jamais 100 %", () => {
  assert.equal(new Decouverte(carte.routes, { inconnue: [1, 2], [carte.routes[0].id]: ["x", -4, 1e9, null] }).part, 0);
  assert.ok(new Decouverte(carte.routes, "n'importe quoi").part === 0);
});

test("départ : un filet de gaz suffit à toutes les motos, et aucune ne recule dans la pente à l'arrêt", () => {
  const plat = (): Sol => ({ hauteur: 0, mu: 1, roulement: 0.015 }), cote = (_x: number, z: number): Sol => ({ hauteur: -z * 0.12, mu: 1, roulement: 0.015 });
  for (const f of MOTOS) {
    const m = new Moto(f); m.aides = { ...NIVEAUX.route.aides }; m.placer(0, 0, 0, plat);
    for (let i = 0; i < 4000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 0.3 }, plat);
    assert.ok(m.u > 2, `${f.nom} ne démarre pas : ${m.u.toFixed(1)} m/s`);
    m.placer(0, 0, 0, cote);
    for (let i = 0; i < 2000; i++) m.pas(COMMANDES_NEUTRES, cote);
    assert.ok(!m.chute && Math.hypot(m.x, m.z) < 0.5, `${f.nom} bouge ou tombe à l'arrêt en côte`);
  }
});

test("herbe : elle freine et fait tomber une moto de route en virage, un trail à crampons passe", () => {
  const route = (): Sol => ({ hauteur: 0, mu: 1, roulement: 0.015 });
  const herbe = (x: number, z: number): Sol => ({ hauteur: 0.02 * Math.sin(x * 1.7) * Math.sin(z * 1.9), mu: 0.52, roulement: 0.075 });
  const essai = (id: string, sol: typeof route | typeof herbe, direction: number) => {
    const m = new Moto(MOTOS.find((f) => f.id === id)!); m.aides = { ...NIVEAUX.route.aides }; m.placer(0, 0, 0, route, 22);
    for (let i = 0; i < 1000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 0.1 }, route);
    for (let i = 0; i < 4000 && !m.chute; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: direction ? 0.2 : 0, direction }, sol);
    return m;
  };
  assert.ok(essai("roadster", herbe, 0.6).chute, "le roadster devrait tomber");
  assert.ok(!essai("roadster", route, 0.6).chute, "le même virage passe sur bitume");
  assert.ok(!essai("gerboise", herbe, 0.6).chute, "l'enduro devrait passer");
  assert.ok(essai("roadster", herbe, 0).u < essai("roadster", route, 0).u - 4, "l'herbe ne freine pas assez");
});

const joueur = (x: number, z: number) => ({ x, z, cap: 0, u: 0, v: 0, vitesse: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.1, demiLongueur: 0.1, inertie: 2200 } }) as unknown as Vehicule;
function circuler(noeud: number, erreurs: number, duree: number) {
  const n = carte.noeuds.find((q) => q.id === noeud)!, t = new TraficReseau(carte.routes, carte.noeuds), j = joueur(n.x + 60, n.z + 60);
  t.erreurs = erreurs; t.regler(24, j.x, j.z);
  let chocs = 0;
  for (let i = 0; i < duree / 0.02; i++) t.pas(0.02, j, () => chocs++);
  return { chocs, fautes: t.fautes };
}
test("circulation : sans faute de conduite, aucun accident aux carrefours les plus chargés", () => {
  for (const n of [4, 13, 26]) assert.equal(circuler(n, 0, 240).chocs, 0, `nœud ${n}`);
});
test("circulation : les conducteurs se trompent parfois, mais la plupart des fautes restent sans suite", () => {
  const r = circuler(26, 1, 400);
  assert.ok(r.fautes >= 3 && r.fautes <= 14, `${r.fautes} fautes en 400 s`);
  assert.ok(r.chocs <= r.fautes, `${r.chocs} chocs pour ${r.fautes} fautes`);
});
