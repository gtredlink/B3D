// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { avancerItineraire, Decouverte, Guide, primeRoute } from "../src/itineraire.ts";
import { COMMANDES_NEUTRES, type Sol } from "../src/physique/vehicule.ts";
import { Moto } from "../src/physique/moto.ts";
import { NIVEAUX, GOMME_MESURE } from "../src/physique/aides.ts";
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
    const m = new Moto(f); m.aides = { ...NIVEAUX.route.aides, ...GOMME_MESURE }; m.placer(0, 0, 0, plat);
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
    const m = new Moto(MOTOS.find((f) => f.id === id)!); m.aides = { ...NIVEAUX.route.aides, ...GOMME_MESURE }; m.placer(0, 0, 0, route, 22);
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
function circuler(noeud: number, erreurs: number, duree: number, nombre = 24) {
  const n = carte.noeuds.find((q) => q.id === noeud)!, t = new TraficReseau(carte.routes, carte.noeuds), j = joueur(n.x + 60, n.z + 60);
  t.erreurs = erreurs; t.regler(nombre, j.x, j.z);
  let chocs = 0, route = 0;
  for (let i = 0; i < duree / 0.02; i++) { t.pas(0.02, j, () => chocs++); if (i > duree * 25) for (const o of t.usagers) route += o.vit * 0.02; }
  return { chocs, fautes: t.fautes, vitesse: route / nombre / (duree / 2) };
}
test("circulation : sans faute de conduite, aucun accident aux carrefours les plus chargés", () => {
  for (const n of [4, 13, 26]) assert.equal(circuler(n, 0, 240).chocs, 0, `nœud ${n}`);
});
test("circulation ultra dense (60 usagers) : des ralentissements, mais ni accident ni blocage", () => {
  for (const n of [4, 26]) { const r = circuler(n, 0, 200, 60); assert.equal(r.chocs, 0, `nœud ${n}`); assert.ok(r.vitesse > 3, `nœud ${n} : ${(r.vitesse * 3.6).toFixed(0)} km/h de moyenne`); }
});
test("circulation : les conducteurs se trompent parfois, mais la plupart des fautes restent sans suite", () => {
  const r = circuler(26, 1, 400);
  assert.ok(r.fautes >= 3 && r.fautes <= 14, `${r.fautes} fautes en 400 s`);
  assert.ok(r.chocs <= r.fautes, `${r.chocs} chocs pour ${r.fautes} fautes`);
});

/** Double un usager lancé, par la droite ou par la gauche, et relève ce qu'il fait. */
function doubler(tirage: number, erreurs: number, cote: 1 | -1, voies: 1 | 2) {
  const t = new TraficReseau(carte.routes, carte.noeuds), prive = t as unknown as { alea(): number; etats: { route: number; s: number; voie: 0 | 1; sortie: unknown; passage: unknown; geste?: { nom: string } | null }[]; surRoute(r: number, sens: number, s: number, d: number): { x: number; z: number; cap: number }; routes: { L: number; r: (typeof carte.routes)[number] }[]; decalage(r: number, v: number): number };
  const ri = prive.routes.findIndex(({ r, L }) => (r.voies >= 4) === (voies === 2) && !r.sensUnique && L > 900 && r.points.slice(20, 80).every((p) => Math.abs(p.courbure) < 0.006));
  assert.ok(ri >= 0);
  const j = joueur(0, 0) as unknown as { x: number; z: number; cap: number; u: number; vitesse: number }, d0 = prive.decalage(ri, voies - 1);
  const p0 = prive.surRoute(ri, 1, 170, d0); j.x = p0.x; j.z = p0.z;
  t.regler(1, j.x, j.z); for (let k = 0; k < tirage; k++) prive.alea();
  const o = t.usagers[0], st = prive.etats[0];
  Object.assign(o, { type: 0, sens: 1, d: d0, vit: 17, libre: 0 }); Object.assign(st, { route: ri, s: 200, voie: voies - 1, passage: null, sommeil: 0, geste: null });
  let sJ = 189, ecart = 0, freine = false, klaxon = false; const gestes = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const vJ = o.vit + 6; sJ += vJ * 0.02; const p = prive.surRoute(ri, 1, sJ, d0 + cote * (voies === 2 ? prive.decalage(ri, 0) - d0 : 2.6));
    j.x = p.x; j.z = p.z; j.cap = p.cap; j.u = j.vitesse = vJ; t.erreurs = erreurs; t.pas(0.02, j as unknown as Vehicule);
    if (st.geste) gestes.add(st.geste.nom); ecart = Math.max(ecart, (o.d - d0) * cote); freine ||= o.freine; klaxon ||= o.klaxon > 0;
  }
  return { gestes, ecart, klaxon };
}
test("circulation : imprudents, ils provoquent plus de fautes ; prudents, aucune", () => {
  assert.equal(circuler(4, 0, 200).fautes, 0);
  const r = circuler(4, 1, 300).fautes, f = circuler(4, 3, 300).fautes;
  assert.ok(f > r * 1.8, `imprudents ${f}, réalistes ${r}`);
});
test("circulation : très imprudents, nettement plus de fautes, sans carambolage général", () => {
  // Mesuré sur trois carrefours : 41 à 54 fautes en 200 s contre 22 ou 23, pour 0 à 4 accidents.
  const i = circuler(4, 3, 200), t = circuler(4, 5, 200), dire = `très imprudents ${JSON.stringify(t)}, imprudents ${JSON.stringify(i)}`;
  assert.ok(t.fautes > i.fautes * 1.3, dire); assert.ok(t.vitesse > 2, dire);
});
test("circulation : doublé à droite, un conducteur peut ne rien voir et se rabattre, sursauter ou rester droit", () => {
  const essais = Array.from({ length: 60 }, (_, k) => doubler(k * 7, 1, 1, 2)), part = (f: (e: ReturnType<typeof doubler>) => boolean) => essais.filter(f).length / essais.length;
  const rabat = part((e) => e.gestes.has("rabat")), ravise = part((e) => e.gestes.has("rabat") && e.gestes.has("sursaut")), calme = part((e) => !e.gestes.size);
  assert.ok(rabat > 0.03 && rabat < 0.35, `rabattus ${rabat}`); assert.ok(ravise > 0 && ravise <= rabat, `ravisés ${ravise}`); assert.ok(calme > 0.08, `impassibles ${calme}`);
  assert.ok(essais.some((e) => e.ecart > 1), "aucun ne se décale vraiment"); assert.ok(essais.some((e) => e.klaxon), "aucun ne klaxonne");
  const route = Array.from({ length: 40 }, (_, k) => doubler(k * 7, 1, -1, 1));
  assert.ok(route.some((e) => e.gestes.has("serre")) && route.some((e) => !e.gestes.size), "à gauche : ni serré, ni impassible");
  assert.ok(Array.from({ length: 10 }, (_, k) => doubler(k * 7, 0, 1, 2)).every((e) => !e.gestes.size), "conducteurs parfaits : aucune réaction");
});

/** Le joueur arrive derrière chacun des `N` usagers sur la file de gauche ; rend combien se rangent. */
function rattraper(N: number, appel: boolean, vJ: number) {
  let ranges = 0;
  for (let k = 0; k < N; k++) {
    const t = new TraficReseau(carte.routes, carte.noeuds), prive = t as unknown as { etats: Record<string, unknown>[]; routes: { r: { voies: number; sensUnique?: boolean; points: { courbure: number }[] }; L: number }[]; surRoute(r: number, sens: number, s: number, d: number): { x: number; z: number; cap: number }; decalage(r: number, v: number): number };
    const ri = prive.routes.findIndex(({ r, L }) => r.voies >= 4 && !r.sensUnique && L > 1400), d1 = prive.decalage(ri, 1), place = (s: number) => prive.surRoute(ri, 1, s, d1);
    const p = place(60), j = joueur(p.x, p.z) as unknown as { x: number; z: number; cap: number; u: number; vitesse: number };
    t.regler(N, j.x, j.z); t.erreurs = 1; t.appel = appel;
    t.usagers.forEach((o, q) => { if (q !== k) { Object.assign(o, { x: 1e6, z: 1e6, vit: 0 }); Object.assign(prive.etats[q], { sommeil: 999 }); } });
    const o = t.usagers[k]; Object.assign(o, { type: 0, sens: 1, d: d1, vit: 22, libre: 0 }); Object.assign(prive.etats[k], { route: ri, s: 160, voie: 1, passage: null, sommeil: 0, geste: null, engage: false });
    let s = 60, mini = Infinity;
    for (let i = 0; i < 700; i++) {
      s += (mini < 25 ? Math.min(vJ, o.vit) : vJ) * 0.02; const q = place(s); Object.assign(j, { x: q.x, z: q.z, cap: q.cap, u: vJ, vitesse: vJ }); t.pas(0.02, j as unknown as Vehicule);
      if (Math.abs(o.d - d1) < 1.4) mini = Math.min(mini, Math.hypot(o.x - j.x, o.z - j.z)); if (mini < 7) break;
    }
    if (Math.abs(o.d - d1) > 1.4) ranges++;
  }
  return ranges;
}
test("circulation : rattrapés sur la file de gauche, ils se rangent, sauf quelques récalcitrants ; aux pleins phares, tous", () => {
  const N = 24, seuls = rattraper(N, false, 30), appel = rattraper(N, true, 30);
  assert.ok(seuls >= N * 0.75, `${seuls} rangés sur ${N}`); assert.equal(appel, N);
});

test("circulation : un conducteur prudent qui s'est serré pour laisser passer reprend sa place ensuite", () => {
  const t = new TraficReseau(carte.routes, carte.noeuds), prive = t as unknown as { etats: { geste: unknown; ebloui?: number }[] }, j = joueur(1e5, 1e5) as unknown as Vehicule;
  t.regler(10, 0, 0); t.erreurs = 0; const st = prive.etats[0]; st.geste = { nom: "serre", t: 2, d: 0.6, v: 0.85, frein: 0 };
  for (let i = 0; i < 200; i++) t.pas(0.02, j);
  assert.equal(st.geste, null);
});

test("repère : il s'accroche au lieu touché, sinon à la route la plus proche", async () => {
  const { poserRepere } = await import("../src/itineraire.ts");
  const lieux = [{ x: 100, z: 0, nom: "Station" }, { x: 130, z: 0, nom: "Garage" }], route = () => ({ x: 5, z: 6 });
  assert.deepEqual(poserRepere(112, 0, 30, lieux, route), { x: 100, z: 0, nom: "Station" });
  assert.deepEqual(poserRepere(500, 0, 30, lieux, route), { x: 5, z: 6, nom: "Repère" });
});

test("route découverte : une prime par route entière, une seule fois, et toutes sont faisables", () => {
  const d = new Decouverte(carte.routes), finies: string[] = []; let somme = 0;
  const rouler = (q: Decouverte, r: (typeof carte.routes)[number]) => { for (const p of r.points) { const lat = r.terrePlein ? r.terrePlein.demi + 4 : r.largeur / 4; q.passer(p.x - p.tz * lat, p.z + p.tx * lat); } };
  // Les carrefours ne se traversent pas en leur milieu : les 30 premiers et derniers mètres sont ignorés
  for (const r of carte.routes) { const L = r.points[r.points.length - 1].s; rouler(d, L > 150 ? { ...r, points: r.points.filter((p) => p.s > 30 && p.s < L - 30) } : r); for (const f of d.finies.splice(0)) { finies.push(f.nom); somme += primeRoute(f.metres); } }
  assert.equal(new Set(finies).size, finies.length); assert.deepEqual(d.entieres.map((f) => f.nom).filter((n) => !finies.includes(n)), []); assert.ok(finies.length > 250 && somme > 20_000 && somme < 80_000, `${finies.length} routes, ${somme} €`);
  const e = new Decouverte(carte.routes, d.exporter()); for (const r of carte.routes) rouler(e, r); assert.equal(e.finies.length, 0);
  console.log(`${finies.length} routes, ${somme} €, de ${Math.min(...d.entieres.map((f) => primeRoute(f.metres)))} à ${Math.max(...d.entieres.map((f) => primeRoute(f.metres)))} €`);
});

test("accident sur le trajet : le GPS fait le tour si c'est plus court que d'attendre, et reprend la route une fois dégagée", () => {
  const g = new Guide(carte.routes), R = carte.routes.filter((r) => !r.bretelle && r.noeudDepart !== undefined && r.points.at(-1)!.s > 600); let vus = 0, detours = 0;
  for (let a = 0; a < R.length; a += 11) for (let b = 3; b < R.length; b += 17) {
    const A = R[a].points[10], B = R[b].points[R[b].points.length >> 1]; g.gener([]); const i = g.tracer(A.x, A.z, B.x, B.z), e = i?.etapes?.[1], r = R.find((q) => q.id === e?.route); if (!i || !r || i.etapes!.length < 3) continue;
    const m = r.points[r.points.length >> 1], cote = r.terrePlein ? (r.terrePlein.demi + 4) * e!.sens : 0, P = { x: m.x - m.tz * cote, z: m.z + m.tx * cote }; vus++;
    assert.ok(g.avant(i, P.x, P.z) !== null, `${r.id} est sur l'itinéraire`); g.gener([{ ...P, retard: 180 }]); const k = g.tracer(A.x, A.z, B.x, B.z)!;
    if (g.avant(k, P.x, P.z) === null) { detours++; assert.ok(k.duree! <= i.duree! + 180.01, `${r.id} : détour plus long que l'attente`); }
    // De l'autre côté du terre-plein, l'accident ne gêne personne.
    if (r.terrePlein) { const Q = { x: m.x + m.tz * cote, z: m.z - m.tx * cote }; g.gener([{ ...Q, retard: 180 }]); assert.equal(g.tracer(A.x, A.z, B.x, B.z)!.duree, i.duree); assert.equal(g.avant(i, Q.x, Q.z), null); }
    g.gener([]); assert.equal(g.tracer(A.x, A.z, B.x, B.z)!.duree, i.duree);
  }
  console.log(`${detours} détours sur ${vus} trajets`); assert.ok(vus > 50 && detours > vus / 2);
});
test("accident sur la route où l'on est : au-delà, on ne fait le tour que s'il est plus court", () => {
  const g = new Guide(carte.routes), r = carte.routes.find((q) => q.id === "vallee-no-a1")!, A = r.points[4], B = r.points.at(-5)!, m = r.points[r.points.length >> 1];
  const i = g.tracer(A.x, A.z, B.x, B.z)!; g.gener([{ x: m.x, z: m.z, retard: 5 }]); const court = g.tracer(A.x, A.z, B.x, B.z)!; assert.ok(g.avant(court, m.x, m.z) !== null, "quelques secondes d'attente : on reste"); assert.equal(court.longueur, i.longueur);
  g.gener([{ x: m.x, z: m.z, retard: 5000 }]); const long = g.tracer(A.x, A.z, B.x, B.z)!; assert.equal(g.avant(long, m.x, m.z), null, "route coupée pour longtemps : on fait le tour");
});
