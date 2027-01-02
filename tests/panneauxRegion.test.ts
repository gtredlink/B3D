// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Noms, panneaux et limitations de la région allemande : chaque localité a son entrée et sa sortie, chaque direction y mène, et une seule limite est lue partout. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { ajouterDirections, reseau } from "../outils/directionsRegion.ts";
import { lireRegion, O } from "../outils/carrefours.ts";
import { piste } from "../outils/regionRetouches.ts";
import { etapesTuile, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { enLocalite, limiteBalisee, limiteParDefaut, paysDe, REGLES, SANS_LIMITE } from "../src/carte/explo/pays.ts";
import { suivreLimites } from "../src/carte/explo/convertir.ts";
import { auNoeud, limiteEn, limiteLegale } from "../src/carte/limites.ts";
import { kmPanneau, numeroRoute, posesPays } from "../src/carte/panneauxPays.ts";
import { empreinte } from "../src/carte/region/noms.ts";
import { casePolice } from "../src/carte/renduMonde.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";

const lues = await lireRegion(), route = (o: Partial<TronconRoute>, L = 1000) => ({ id: "r", nom: "B 1", zone: "", points: [{ s: 0 }, { s: L }], largeur: 6, voies: 2, sensUnique: false, vitesseMax: 100, surface: "bitume", niveau: 0, importance: 2, pays: "DE", affichee: 100, noeudDepart: 1, noeudArrivee: 2, ...o }) as unknown as TronconRoute;

test("pays : l'Eifel est allemande, ni Paris, ni Strasbourg, ni Luxembourg, ni Liège ne le sont", () => {
  assert.equal(paysDe(50.36, 6.96), "DE"); assert.equal(paysDe(50.94, 6.96), "DE"); for (const [a, b] of [[48.86, 2.35], [48.58, 7.74], [49.61, 6.13], [50.63, 5.57]]) assert.equal(paysDe(a, b), undefined, `${a}, ${b}`);
});
test("limitations : la valeur relevée d'abord, sinon la règle allemande", () => {
  assert.equal(limiteBalisee({ maxspeed: "70" }), 70); assert.equal(limiteBalisee({ maxspeed: "none" }), SANS_LIMITE); assert.equal(limiteBalisee({ maxspeed: "50", "zone:maxspeed": "DE:30" }), 50); assert.equal(limiteBalisee({ "zone:maxspeed": "DE:30" }), 30); assert.equal(limiteBalisee({ "maxspeed:type": "DE:rural" }), 100); assert.equal(limiteBalisee({}), undefined);
  assert.equal(enLocalite({ "zone:traffic": "DE:urban" }), true); assert.equal(enLocalite({ "source:maxspeed": "DE:rural" }), false); assert.equal(enLocalite({}), undefined);
  assert.equal(limiteParDefaut(true, false, false), 50); assert.equal(limiteParDefaut(false, false, false), 100); assert.equal(limiteParDefaut(false, true, false), SANS_LIMITE);
  // Une limite qui change en route : la plus haute pour la route, les autres par passages ; un relevé de quelques mètres suit son voisin.
  const [haut, l] = suivreLimites(Array.from({ length: 51 }, (_, i) => ({ v: i < 20 ? 100 : i < 22 ? 30 : i < 35 ? 70 : 50, ici: i >= 35 })), 1000); assert.equal(haut, 100); assert.deepEqual(l.map((q) => [q.v, q.ici]), [[70, false], [50, true]]); assert.ok(Math.abs(l[1].s0 - 690) < 15);
});
test("sans limitation : aucune valeur pour le compteur et la police, même sous la pluie, une allure raisonnable pour la circulation ; la France ne change pas", () => {
  const libre = route({ libre: true, affichee: undefined, vitesseMax: 130, approches: [{ s0: 400, s1: 700, limite: 120 }] }); assert.equal(limiteLegale(libre), null); assert.equal(limiteEn(libre, 100), null); assert.equal(limiteEn(libre, 500), 120); assert.equal(limiteEn(route({}), 10, true), 100);
  const fr = route({ pays: undefined, affichee: 130 }); assert.equal(limiteLegale(fr), 130); assert.equal(limiteLegale(fr, true), 110);
  assert.deepEqual(posesPays(libre, 1, [route({ id: "q", noeudDepart: 0, noeudArrivee: 1 })], 1, false, () => undefined).map((p) => [p.type, p.valeur, p.a]), [["B31", undefined, undefined], ["B14", 120, 400], ["B31", undefined, 700]]);
});
test("plaques : entrée, puis sortie avec la localité suivante ; la limite qu'elles portent ne se répète pas", () => {
  const avant = [route({ id: "q", noeudDepart: 0, noeudArrivee: 1 })], r = route({ approches: [{ s0: 300, s1: 600, limite: 50, nom: "Kirsbach" }] }), p = posesPays(r, 1, avant, 1, false, () => ({ nom: "Kelberg", m: 4200 }));
  assert.deepEqual(p.map((q) => [q.type, q.fond, q.lignes, q.a]), [["D", "agglo", ["Kirsbach"], 300], ["D", "finAgglo", ["Kirsbach", "Kelberg", "4 km"], 600]]);
  assert.deepEqual(posesPays(r, -1, [route({ id: "s", noeudDepart: 2, noeudArrivee: 3 })], 2, false, () => undefined).map((q) => q.a), [400, 700]);
  assert.equal(numeroRoute("Hauptstraße (B 257)"), "B 257"); assert.equal(numeroRoute("Bergstraße"), undefined); assert.equal(kmPanneau(640), "600 m"); assert.equal(kmPanneau(2500), "2,5 km"); assert.equal(kmPanneau(24_200), "24 km");
});

// Vallée habitée, village de crête, autoroute, carrefours de grandes routes.
const CLES = ["979_7038", "984_7035", "989_7055", "970_7045", "982_7046", "975_7050", "991_7040", ...[...lues].filter(([k, t]) => t.routes.some((r) => r[8] === SANS_LIMITE && r[7] & 2) && voisinesDe(k).every((q) => lues.has(q))).map(([k]) => k).slice(3, 5)];
const MONDES = CLES.filter((k) => voisinesDe(k).every((q) => lues.has(q))).map((k) => { const g = etapesTuile(k, O, lues, () => false); let r = g.next(); while (!r.done) r = g.next(); return r.value; });
const proche = (r: TronconRoute, x: number, z: number) => r.points.reduce((m, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(m.x - x, m.z - z) ? p : m));

test("en place : plaque à chaque entrée et sortie de localité, valeur du panneau égale à la limite lue, rien sur une chaussée ni sur la piste", () => {
  let attendues = 0, absentes = 0, limites = 0; const fautes: string[] = [];
  for (const { donnees: d, carte } of MONDES) {
    const panneaux = carte.decor!.panneaux;
    for (const p of panneaux) { if (p.type !== "D") casePolice(p); if (p.type !== "J5" && p.route && !d.routes.find((r) => r.id === p.route)!.niveau && carte.bordRoute!(p.x, p.z) < 0.2) fautes.push(`${p.type} sur la chaussée en ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); if (piste(p.x, p.z, 8).i >= 0) fautes.push(`${p.type} sur la piste`); }
    for (const r of d.routes) {
      if (r.voisine || r.piste) continue; assert.ok(r.vitesseMax > 0 && r.vitesseMax <= 130, `${r.id} : ${r.vitesseMax}`); if (!r.libre) assert.ok(REGLES.DE.panneaux.includes(limiteLegale(r)!), `${r.id} : ${limiteLegale(r)}`);
      for (const p of panneaux) if (p.route === r.id && p.type === "B14") { const q = proche(r, p.x, p.z), sens = Math.sin(p.cap) * q.tx - Math.cos(p.cap) * q.tz > 0 ? 1 : -1, L = r.points[r.points.length - 1].s, vues = [5, 20, 40, 60].map((a) => limiteEn(r, Math.min(L, Math.max(0, q.s + a * sens)), false, sens)); limites++; if (!vues.includes(p.valeur!)) fautes.push(`${r.nom} : panneau ${p.valeur}, limite ${vues[0]}`); }
      const L = r.points[r.points.length - 1].s; if (L < 90) continue;
      for (const sens of r.sensUnique ? [1] : [1, -1]) { const k = (sens > 0 ? r.noeudDepart : r.noeudArrivee)!, avant = d.routes.filter((q) => q !== r && (q.noeudDepart === k || q.noeudArrivee === k)); if (!avant.length) continue;
        const ici = auNoeud(r, k).agglo, autre = avant.some((q) => auNoeud(q, k).agglo !== ici), nom = ici ?? avant.map((q) => auNoeud(q, k).agglo).find(Boolean); if (!autre || !nom) continue; attendues++;
        if (!panneaux.some((p) => p.route === r.id && p.fond === (ici ? "agglo" : "finAgglo") && p.lignes![0] === nom)) absentes++; }
    }
  }
  assert.deepEqual(fautes, []); assert.ok(attendues >= 15 && limites >= 20, `${attendues} plaques, ${limites} limites`); assert.ok(absentes <= attendues * 0.05, `${absentes} plaques absentes sur ${attendues}`);
});
test("directions : la localité écrite est bien au bout de la route, à la distance annoncée", () => {
  const { troncons } = reseau(lues), index = JSON.parse(fs.readFileSync("public/cartes/eifel-region/index.json", "utf8")) as { lieux: [string, number, number, number][] }, sens = new Map<string, boolean>(); for (const t of lues.values()) for (const r of t.routes) sens.set(r[0], (r[7] & 1) !== 0);
  const bras = new Map<string, { id: string; vers: string; l: number }[]>(); for (const t of troncons.values()) { const poser = (a: string, b: string) => { const l = bras.get(a), q = { id: t.id, vers: b, l: t.l }; if (l) l.push(q); else bras.set(a, [q]); }; poser(t.a, t.b); if (!sens.get(t.id)) poser(t.b, t.a); }
  const ou = new Map<string, [number, number]>(); for (const [k, t] of lues) { const [e, n] = k.split("_").map(Number); for (const q of t.noeuds) ou.set(q[0], [e * 1000 + q[1] / 100, (n + 1) * 1000 - q[2] / 100]); }
  let vus = 0; const faux: string[] = [], toutes = [...lues.values()].flatMap((t) => (t.directions ?? []).map((d) => ({ d, t }))); assert.ok(toutes.length > 2500, `${toutes.length} directions`);
  for (let i = 0; i < toutes.length; i += Math.ceil(toutes.length / 60)) {
    const { d: [n, id, lieu, hm], t } = toutes[i], nom = t.noms[lieu], but = index.lieux.find((q) => q[0] === nom); if (!but) continue; vus++; const depart = bras.get(n)!.find((b) => b.id === id)!, dist = new Map([[depart.vers, depart.l]]), file = [depart.vers]; let pres = Infinity;
    while (file.length) { let k = 0; for (let j = 1; j < file.length; j++) if (dist.get(file[j])! < dist.get(file[k])!) k = j; const u = file.splice(k, 1)[0], w = dist.get(u)!; if (w > hm * 100 * 1.05 + 200) break; const q = ou.get(u); if (q && index.lieux.some((v) => v[0] === nom && Math.hypot(q[0] - v[1], q[1] - v[2]) < 900)) { pres = w; break; } for (const b of bras.get(u) ?? []) if (b.vers !== n && w + b.l < (dist.get(b.vers) ?? Infinity)) { if (!dist.has(b.vers)) file.push(b.vers); dist.set(b.vers, w + b.l); } }
    if (!(pres <= hm * 100 * 1.05 + 200)) faux.push(`${nom} annoncé à ${hm / 10} km en ${n} par ${id}`);
  }
  assert.ok(vus > 40); assert.deepEqual(faux, []);
});
test("noms : aucun nom réservé sur un panneau, ni dans la liste des localités près de la piste", () => {
  const reserves = JSON.parse(fs.readFileSync("public/cartes/eifel-region/pose.json", "utf8")).noms as number[]; assert.ok(reserves.length > 10);
  const textes = MONDES.flatMap(({ carte }) => carte.decor!.panneaux).flatMap((p) => [...(p.lignes ?? []), ...(p.schema?.bras.flatMap((b) => b.lignes ?? [b.nom]) ?? [])]); assert.ok(textes.length > 60, `${textes.length}`);
  for (const t of textes) assert.ok(!/schleife|rennstrecke|Autres directions|Route de campagne|SORTIE/i.test(t), t);
});
test("directions : une petite région fabriquée, sens unique compris", () => {
  const droite = (x0: number, z0: number, x1: number, z1: number) => { const n = 10, p: number[] = [x0 * 100, z0 * 100, 0]; for (let i = 1; i <= n; i++) p.push(i === 1 ? (x1 - x0) * 10 : 0, i === 1 ? (z1 - z0) * 10 : 0, 0); return p; };
  const t = { v: 1, h: [], sol: "", noms: ["", "Nord", "Est", "B 1"], noeuds: [["c", 50000, 50000, 0, 0, 0, 0, 0, 3], ["n", 50000, 10000, 0, 0, 0, 0, 0, 1], ["e", 90000, 50000, 0, 0, 0, 0, 0, 1], ["s", 50000, 90000, 0, 0, 0, 0, 0, 1]], routes: [["r1", "c", "n", 0, 1, 60, 2, 0, 100, 0, 0, 2, 3, 0, droite(500, 500, 500, 100)], ["r2", "e", "c", 0, 1, 60, 1, 1, 100, 0, 0, 2, 3, 0, droite(900, 500, 500, 500)], ["r3", "c", "s", 0, 1, 60, 2, 0, 100, 0, 0, 2, 3, 0, droite(500, 500, 500, 900)]], bat: [], eaux: [], services: [] } as unknown as TuileReelle;
  ajouterDirections(new Map([["0_0", t]]), [["Nord", 500, 900, 2], ["Est", 900, 500, 2]]); assert.deepEqual(t.directions, [["c", "r1", 1, 4]], "on ne sort pas par un sens interdit, et rien n'est écrit vers le sud");
});
test("empreintes : un nom se compare sans être écrit", () => assert.notEqual(empreinte("Adenau"), empreinte("Mayen")));
