// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avecFonds, dansBoite, localDe } from "../src/fondLieux.ts";
import { tirage } from "../src/interventions.ts";
import { aQuai, axe, conseiller, DeroulementBus, desservable, dureeArret, type EtatBus, type EvenementBus, type Ligne, lignesDe, MAX_ARRETS, MIN_ARRETS, obstaclesQuai, offresBus, placeBus, placeQuai, preparerLignes, DESSERTE, raisonDe, type Quai, QUAI, recette, ReseauBus, situer, tirerEchanges } from "../src/lignesBus.ts";
import { MAX_VISIBLES, PLACES, VoyageursArret } from "../src/passagersBus.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES, type Commandes } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES_EN_VENTE, voitureParId } from "../src/voitures.ts";

const P = MONDES_PRETS[0], donnees = genererMonde(P.graine, P.id, P.nom), carte = avecCampagne(avecFonds(construireCarteMonde(donnees), donnees), donnees), res = new ReseauBus(carte.routes), lignes = lignesDe(carte, res);
const quais = [...new Map(lignes.flatMap((l) => l.arrets.map((a) => [a.quai.id, a.quai] as const))).values()], BUS = { dl: 1.275, dL: 6 };
const gare = (q: Quai, o: Partial<EtatBus> = {}): EtatBus => ({ ...placeBus(q, BUS.dl, BUS.dL), cap: q.cap, vitesse: 0, acceleration: 0, ...BUS, ...o });

test("bus : quatre lignes publiques et une tournée scolaire dans ses deux sens, de 5 à 8 arrêts", () => {
  assert.deepEqual([...new Set(lignes.map((l) => l.numero))].sort(), ["1", "2", "3", "4", "S"]);
  for (const l of lignes) {
    assert.ok(l.arrets.length >= MIN_ARRETS && l.arrets.length <= MAX_ARRETS, `${l.nom} : ${l.arrets.length} arrêts`); assert.equal(new Set(l.arrets.map((a) => a.quai.id)).size, l.arrets.length, `${l.nom} : arrêt en double`); assert.equal(new Set(l.arrets.map((a) => a.quai.nom)).size, l.arrets.length, `${l.nom} : deux arrêts du même nom`);
    assert.ok(l.longueur > 3000 && l.longueur < 16000, `${l.nom} : ${Math.round(l.longueur)} m`);
  }
  const genres = new Set(lignes.flatMap((l) => l.arrets.map((a) => a.quai.genre))); for (const g of ["gare", "plage", "quartier", "mairie"] as const) assert.ok(genres.has(g), `aucune ligne ne dessert : ${g}`);
  const matin = lignes.find((l) => l.scolaire === "matin")!, soir = lignes.find((l) => l.scolaire === "soir")!; assert.equal(matin.arrets.at(-1)!.quai.genre, "ecole"); assert.equal(soir.arrets[0].quai.genre, "ecole"); assert.ok(matin.vehicule === "carscolaire" && soir.vehicule === "carscolaire");
  assert.ok(offresBus(lignes, { x: 0, z: 0 }, 8).some((l) => l.scolaire === "matin")); assert.ok(offresBus(lignes, { x: 0, z: 0 }, 16).some((l) => l.scolaire === "soir")); assert.equal(offresBus(lignes, { x: 0, z: 0 }, 16).length, 5);
});

test("bus : le calcul étalé sur plusieurs images donne les mêmes lignes", () => {
  const g = preparerLignes(carte, new ReseauBus(carte.routes)); let r = g.next(), n = 0; while (!r.done) { r = g.next(); n++; } assert.ok(n > 50); assert.deepEqual(r.value.map((l) => l.arrets.map((a) => a.quai.id)), lignes.map((l) => l.arrets.map((a) => a.quai.id)));
});

test("arrêts : à droite, hors carrefour, décor hors de la chaussée, des bâtiments et de l'eau", () => {
  for (const q of quais) {
    const r = carte.routes.find((x) => x.id === q.route)!, L = r.points.at(-1)!.s - r.points[0].s, p = axe(r, q.s); assert.ok(desservable(r) && r.niveau === 0, q.nom);
    const l = localDe(q, p.x, p.z); assert.ok(Math.abs(l.x + r.largeur / 2) < 0.05 && Math.abs(l.z) < 0.05, `${q.nom} : pas sur la bordure droite`);
    assert.ok(q.s > 25 && q.s < L - 25, `${q.nom} : trop près du carrefour`);
    for (const o of obstaclesQuai(q)) {
      const pts = o.forme === "boite" ? [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => { const s = Math.sin(o.cap), c = Math.cos(o.cap); return { x: o.x + c * a * o.dl + s * b * o.dL, z: o.z + s * a * o.dl - c * b * o.dL }; }) : o.forme === "segment" ? [] : [{ x: o.x, z: o.z }];
      for (const m of pts) {
        assert.ok(carte.bordRoute!(m.x, m.z) > 0.4, `${q.nom} : ${o.nom} à ${carte.bordRoute!(m.x, m.z).toFixed(1)} m de la chaussée`); assert.ok(!carte.estDansEau?.(m.x, m.z), `${q.nom} : ${o.nom} dans l'eau`);
        for (const b of carte.autour(m.x, m.z)) assert.ok(b.forme === "boite" ? !dansBoite(b, m.x, m.z, 0.02) : b.forme === "segment" || Math.hypot(b.x - m.x, b.z - m.z) > b.r + 0.05, `${q.nom} : ${o.nom} dans ${b.nom}`);
      }
    }
  }
  for (const a of quais) for (const b of quais) if (a.id < b.id && a.sens === b.sens && a.route === b.route) assert.ok(Math.abs(a.s - b.s) > QUAI.arriere + QUAI.avant, `${a.nom} et ${b.nom} se chevauchent`);
});

test("lignes : chaque étape se roule sans demi-tour, d'un quai au suivant, dans le bon sens", () => {
  for (const l of lignes) l.arrets.forEach((a, i) => {
    if (!i) return assert.equal(a.trajet, null); const t = a.trajet!, de = l.arrets[i - 1].quai, b0 = t.bouts[0], b1 = t.bouts.at(-1)!, ctx = `${l.nom} → ${a.quai.nom}`;
    assert.ok(res.routes[b0.route].id === de.route && b0.sens === de.sens && b0.s0 === de.s, ctx); assert.ok(res.routes[b1.route].id === a.quai.route && b1.sens === a.quai.sens && b1.s1 === a.quai.s, ctx);
    for (const b of t.bouts) { assert.ok((b.s1 - b.s0) * b.sens >= 0, `${ctx} : marche arrière`); assert.ok(desservable(res.routes[b.route]), ctx); assert.ok(!res.routes[b.route].sensUnique || b.sens > 0, `${ctx} : sens interdit`); }
    const p = res.points(t); for (let k = 1; k < p.length; k++) assert.ok(Math.hypot(p[k].x - p[k - 1].x, p[k].z - p[k - 1].z) < 45, `${ctx} : trou de ${Math.hypot(p[k].x - p[k - 1].x, p[k].z - p[k - 1].z).toFixed(0)} m`);
    assert.ok(t.longueur > 250 && t.longueur < 4500, `${ctx} : ${Math.round(t.longueur)} m`);
  });
});

/** Service entier, bus toujours bien garé. `lent` : part de temps en plus sur l'horaire. */
function servir(l: Ligne, o: { retard?: boolean; secousses?: number; w?: number } = {}) {
  const e = tirerEchanges(l, tirage(l.id), 55), d = new DeroulementBus(l, e), evs: EvenementBus[] = []; let bordMax = 0;
  for (let n = 0; n < 40 && evs.at(-1)?.type !== "fini"; n++) {
    const loin = { ...gare(d.quai), x: 1e5, vitesse: 12 }, duree = d.i ? l.arrets[d.i].trajet!.duree * (o.retard ? 2 : 1) : 10; for (let t = 0; t < duree; t += 0.5) evs.push(...d.avancer(0.5, { ...loin, acceleration: o.secousses ?? 1 }));
    const q = placeQuai(d.quai, 0, o.w ?? 0), z = placeQuai(d.quai, 0, 0), g = gare(d.quai); for (let t = 0; t < 14 && !["depart", "fini"].includes(evs.at(-1)?.type ?? ""); t += 0.1) evs.push(...d.avancer(0.1, { ...g, x: g.x + q.x - z.x, z: g.z + q.z - z.z })); evs.push(...d.avancer(0, loin)); bordMax = Math.max(bordMax, d.bord); if (evs.at(-1)?.type === "depart") evs.push({ type: "saute", i: -1 });
  }
  return { d, e, evs, bordMax };
}
test("service : tout le monde descend au terminus, la masse suit, et rien ne fait échouer", () => {
  for (const l of lignes) for (const o of [{}, { retard: true, secousses: 9 }]) {
    const { d, evs, e, bordMax } = servir(l, o); assert.equal(evs.at(-1)!.type, "fini", l.nom); assert.equal(d.bord, 0); assert.ok(bordMax >= 6 && bordMax <= 55, `${l.nom} : ${bordMax} à bord`); assert.equal(e.reduce((n, q) => n + q.montent - q.descendent, 0), 0);
    assert.equal(evs.filter((v) => v.type === "depart").length, l.arrets.length, `${l.nom} : ${evs.map((v) => v.type + (v as any).i).join()}`); assert.ok(d.total >= recette(l) * 0.95, `${l.nom} : ${d.total} pour ${recette(l)}`);
  }
  for (const l of lignes) for (const e of tirerEchanges(l, tirage("x" + l.id), 82)) assert.ok(e.montent >= 0 && e.descendent >= 0 && dureeArret(e) <= 9);
});
test("service : ponctualité et douceur paient, dans la gamme des autres missions", () => {
  for (const l of lignes) { const bon = servir(l).d.total, mauvais = servir(l, { retard: true, secousses: 9 }).d.total, minutes = (l.arrets.reduce((n, a) => n + (a.trajet?.duree ?? 0), 0) + l.arrets.length * 14) / 60; assert.ok(bon > mauvais * 1.25 && bon < mauvais * 1.75, `${l.nom} : ${bon} / ${mauvais}`); assert.ok(recette(l) / minutes > 90 && recette(l) / minutes < 260, `${l.nom} : ${Math.round(recette(l) / minutes)} € par minute`); }
});
test("arrêt : portes seulement près du quai et dans le bon sens, sinon un conseil ; un arrêt manqué se saute", () => {
  const q = quais[0], c = (o: Partial<EtatBus>, u = 0, w = 0) => { const g = gare(q), a = placeQuai(q, u, w), z = placeQuai(q, 0, 0); return conseiller(situer(q, { ...g, x: g.x + a.x - z.x, z: g.z + a.z - z.z, ...o })); };
  assert.ok(aQuai(situer(q, gare(q)))); assert.equal(c({}), ""); assert.equal(c({}, 0, -9), "avancer"); assert.equal(c({}, 0, 9), "reculer"); assert.equal(c({}, -3), "serrer"); assert.equal(c({ cap: q.cap + Math.PI }), "autre_sens");
  const l = lignes[0], d = new DeroulementBus(l, tirerEchanges(l, tirage("s"), 82)); for (let k = 0; k < l.arrets.length + 3; k++) d.sauter(); assert.equal(d.i, l.arrets.length - 1, "le terminus se saute"); assert.equal(d.bord, 0); let fini = false; for (let t = 0; t < 14; t += 0.1) fini ||= d.avancer(0.1, gare(d.quai)).some((e) => e.type === "fini"); assert.ok(fini);
});

test("voyageurs : en retrait de la bordure, ils montent tous avant la fermeture, et personne n'est renversé", () => {
  assert.ok(PLACES.length >= MAX_VISIBLES && PLACES.every(([u]) => u >= 1)); const h = tirage("gens");
  for (const q of quais.slice(0, 6)) for (const type of ["adulte", "enfant"] as const) {
    const v = new VoyageursArret(() => 0, h); v.peupler(q, 7, type); assert.equal(v.attente, 7); const abri = obstaclesQuai(q)[0]; for (const g of v.gens) assert.ok(abri.forme === "boite" && !dansBoite(abri, g.x, g.z, 0.1), "dans l'abri");
    v.ouvrir(0, 4, type); const n = dureeArret({ montent: 7, descendent: 4 }); let vus = 0; for (let t = 0; t < n + 2; t += 0.05) { v.pas(0.05, []); vus = Math.max(vus, v.gens.length); if (t < n) continue; } assert.ok(vus >= 11); v.fermer(); assert.ok(!v.montee); for (let t = 0; t < 30; t += 0.05) v.pas(0.05, []); assert.equal(v.gens.filter((g) => g.actif).length, 0, "quelqu'un traîne");
  }
  for (const [u, vit, travers] of [[0.6, 8, 0], [1.2, 14, 0.1], [0.4, 5, 0.25], [1.5, 20, 0]]) { // un bus mord le quai de plus en plus fort
    const q = quais[1], v = new VoyageursArret(() => 0, h); v.peupler(q, 8, "adulte"); let mini = 9;
    for (let t = 0; t < 8; t += 0.02) { const w = -45 + vit * t, a = q.cap + travers, p = placeQuai(q, u - 1.27, w), m = { ...p, vx: Math.sin(a) * vit, vz: -Math.cos(a) * vit, cap: a, dl: 1.27, dL: 6 }; v.pas(0.02, [m]); for (const g of v.gens) { const l = localDe(m, g.x, g.z); mini = Math.min(mini, Math.max(Math.abs(l.x) - m.dl, Math.abs(l.z) - m.dL)); } }
    assert.ok(mini > 0, `renversé à ${vit} m/s, ${u} m sur le quai : ${mini.toFixed(2)} m`);
  }
});

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
function rouler(id: string, u: number, charge: number, duree: number, cmd: (c: Voiture) => Partial<Commandes>, suivi?: (c: Voiture, t: number) => boolean | void) { const c = new Voiture(voitureParId(id)); c.placer(0, 0, 0, sol, u); Object.assign(c.aides, NIVEAUX.route.aides); c.masseCargaison = charge; for (let i = 0; i < duree * 1000; i++) { c.pas({ ...COMMANDES_NEUTRES, ...cmd(c) }, sol); if (suivi?.(c, i / 1000)) break; } return c; }
test("bus et car : braquage, reprises et freinage des vrais, et ils ne se couchent pas", () => {
  assert.ok(!VOITURES_EN_VENTE.some((f) => f.bus));
  for (const [id, diametre, charge] of [["citybus", 23, 4500], ["carscolaire", 21.5, 3400]] as const) {
    const f = voitureParId(id), D = f.longueur / 2; let x0 = 1e9, x1 = -1e9; rouler(id, 2.2, 0, 45, (c) => ({ direction: 1, gaz: c.u < 2.2 ? 0.25 : 0 }), (c, t) => { if (t < 12) return; const x = c.x + Math.sin(c.cap) * D - (Math.cos(c.cap) * f.largeur) / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }); assert.ok(Math.abs(x1 - x0 - diametre) < 1.3, `${id} : diamètre ${(x1 - x0).toFixed(1)} m pour ${diametre}`);
    let t50 = 0; rouler(id, 0, charge, 30, () => ({ gaz: 1 }), (c, t) => { t50 = t; return c.u > 50 / 3.6; }); assert.ok(t50 > 7 && t50 < 16, `${id} : 50 km/h en ${t50.toFixed(1)} s`);
    const a = rouler(id, 80 / 3.6, charge, 12, () => ({ freinAvant: 1, freinArriere: 1 }), (c) => c.u < 0.2); assert.ok(-a.z > 28 && -a.z < 50 && Math.abs(a.x) < 1, `${id} : arrêt en ${(-a.z).toFixed(0)} m`);
    let roulis = 0; const v = rouler(id, 13, charge, 7, (c) => ({ direction: 1, gaz: c.u < 13 ? 0.5 : 0 }), (c) => { roulis = Math.max(roulis, Math.abs(c.roulis)); }); assert.ok(!v.chute && roulis < 0.12, `${id} : roulis ${(roulis * 57).toFixed(1)}°`);
  }
});

test("conduite : un bus chargé, mené doucement, relie les arrêts et s'y range sans mordre le quai ni toucher le décor", () => {
  const etapes = lignes.flatMap((l) => l.arrets.slice(1).map((a, i) => ({ de: l.arrets[i].quai, a, l }))).filter((_, i) => i % 9 === 0); assert.ok(etapes.length >= 4);
  for (const { de, a, l } of etapes) {
    const f = voitureParId(l.vehicule), c = new Voiture(f), p0 = placeBus(de, f.largeur / 2, f.longueur / 2), ctx = `${l.nom}, ${de.nom} → ${a.quai.nom}`; c.placer(p0.x, p0.z, de.cap, carte.lireSol, 0); Object.assign(c.aides, NIVEAUX.route.aides); c.masseCargaison = 2500;
    // Trace décalée sur la voie de droite, qui rejoint la bordure à l'arrivée.
    const r = (b: { route: number }) => res.routes[b.route].largeur, brut = res.points(a.trajet!), n = brut.length, larg = a.trajet!.bouts.flatMap((b) => Array.from({ length: Math.max(1, Math.ceil(Math.abs(b.s1 - b.s0) / 6)) }, () => r(b))), fin = placeBus(a.quai, f.largeur / 2, f.longueur / 2);
    const voie = brut.map((p, k) => { const q = brut[Math.min(n - 1, k + 1)], o = brut[Math.max(0, k - 1)], L = Math.hypot(q.x - o.x, q.z - o.z) || 1, tx = (q.x - o.x) / L, tz = (q.z - o.z) / L, d = larg[k] / 4; return { x: p.x - tz * d, z: p.z + tx * d }; }).slice(2, -5);
    const s = Math.sin(a.quai.cap), k0 = Math.cos(a.quai.cap); for (const d of [22, 14, 7, 0, -10]) voie.push({ x: fin.x - s * d, z: fin.z + k0 * d });
    let k = 0, cmd: Partial<Commandes> = {}, t = 0, chocs = 0; const max = a.trajet!.duree * 3 + 60;
    for (let i = 0; t < max; i++, t += 0.001) {
      if (i % 25 === 0) {
        while (k < voie.length - 1 && Math.hypot(voie[k].x - c.x, voie[k].z - c.z) < 5 + c.u * 0.55) k++;
        const e = Math.atan2(voie[k].x - c.x, -(voie[k].z - c.z)) - c.cap, ec = Math.atan2(Math.sin(e), Math.cos(e)), reste = (fin.x - c.x) * s - (fin.z - c.z) * k0, pres = Math.hypot(fin.x - c.x, fin.z - c.z) < 90;
        let plie = 0; for (let q = k; q < Math.min(voie.length - 2, k + 9); q++) { const A = Math.atan2(voie[q + 1].x - voie[q].x, -(voie[q + 1].z - voie[q].z)), B = Math.atan2(voie[q + 2].x - voie[q + 1].x, -(voie[q + 2].z - voie[q + 1].z)); plie = Math.max(plie, Math.abs(Math.atan2(Math.sin(B - A), Math.cos(B - A)))); }
        const vise = Math.min(16, plie > 0.3 ? 3.5 : plie > 0.12 ? 6 : 16, pres ? Math.sqrt(Math.max(0, 2 * 0.9 * (reste - 0.2))) : 99); if (pres && reste < 0.5 && c.u < 0.4) { cmd = { freinAvant: 0.5, freinArriere: 0.5 }; if (c.vitesse < 0.1) break; }
        else cmd = { direction: Math.max(-1, Math.min(1, ec * 2.6)), gaz: c.u < vise ? 0.6 : 0, freinAvant: c.u > vise + 0.4 ? Math.min(0.6, (c.u - vise) * 0.2) : 0, freinArriere: c.u > vise + 0.4 ? Math.min(0.6, (c.u - vise) * 0.2) : 0 };
        const S = Math.sin(c.cap), C = Math.cos(c.cap); for (const w of [-5, 0, 5]) for (const u of [-1.2, 1.2]) { const x = c.x + C * u + S * w, z = c.z + S * u - C * w; for (const o of carte.autour(x, z)) if (o.forme === "boite" ? dansBoite(o, x, z) : o.forme !== "segment" && Math.hypot(o.x - x, o.z - z) < o.r) chocs++; }
      }
      c.pas({ ...COMMANDES_NEUTRES, ...cmd }, (x, z) => carte.lireSol(x, z, c.y + 0.5)); // sous un pont, le sol est celui du dessous
    }
    const p = situer(a.quai, { x: c.x, z: c.z, cap: c.cap, vitesse: 0, acceleration: 0, dl: f.largeur / 2, dL: f.longueur / 2 });
    assert.ok(aQuai(p), `${ctx} : porte à ${p.w.toFixed(1)} m, bordure à ${p.ecart.toFixed(1)} m, ${Math.round(t)} s`); assert.equal(chocs, 0, `${ctx} : accrochage`); assert.ok(t < a.trajet!.duree * 2.2 + 40, `${ctx} : ${Math.round(t)} s pour ${Math.round(a.trajet!.duree)} prévues`);
  }
});

test("autoroute : ni relais colis, ni garage, ni arrêt de bus ou de taxi sur ses bords ; seules les aires de service y donnent", () => {
  const voies = donnees.routes.filter((r) => /^a\d-|^e\d+-|^grand-viaduc/.test(r.id)); assert.ok(voies.length > 25);
  const bord = (q: { x: number; z: number }) => Math.min(...voies.map((r) => Math.min(...r.points.map((p) => Math.hypot(p.x - q.x, p.z - q.z))) - r.largeur / 2));
  for (const q of [...donnees.relais, ...donnees.garages, ...donnees.lieux, ...(donnees.concessions ?? []), ...quais]) assert.ok(bord(q) > 20, `${q.nom} : à ${bord(q).toFixed(0)} m de l'autoroute`);
});

test("arrêts : chacun dessert quelque chose, aucun n'est planté au milieu de rien", () => {
  for (const q of quais) assert.ok(raisonDe(carte, q) < DESSERTE, `${q.nom} : rien à moins de ${Math.round(raisonDe(carte, q))} m`);
});
