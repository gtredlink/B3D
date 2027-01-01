// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { creerLecteurVoie, creerOeil, voieMarquee, vueVoie } from "../src/carte/voies.ts";
import { MOTOS } from "../src/motos.ts";
import { elecsDe } from "../src/pannes.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { MaintienVoie, VOIE } from "../src/physique/maintienVoie.ts";
import { EQUIPEMENT, equipementDe } from "../src/physique/regulateur.ts";
import { COMMANDES_NEUTRES, PAS } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";

const SOL = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
/** Route faite de tronçons [longueur, courbure d'arrivée] : la courbure va d'une valeur à l'autre en douceur. */
function route(troncons: [number, number][], plus: Partial<TronconRoute> = {}): TronconRoute {
  const points: PointRoute[] = []; let x = 0, z = 0, cap = 0, s = 0, c = 0; const pas = 0.5; let i = 0;
  for (const [l, c1] of troncons) { const c0 = c; for (let d = 0; d < l; d += pas) { if (i++ % 16 === 0) points.push({ x, z, y: 0, tx: Math.sin(cap), tz: -Math.cos(cap), courbure: c, devers: 0, s }); c = c0 + ((c1 - c0) * d) / l; cap += c * pas; x += Math.sin(cap) * pas; z -= Math.cos(cap) * pas; s += pas; } c = c1; }
  return { id: "a1", nom: "A1", zone: "", points, largeur: 17.4, voies: 4, sensUnique: false, vitesseMax: 130, surface: "bitume", niveau: 0, importance: 1, terrePlein: { demi: 1.5, coupures: [] }, ...plus };
}
const AUTOROUTE: [number, number][] = [[400, 0], [160, 1 / 700], [600, 1 / 700], [220, -1 / 650], [600, -1 / 650], [200, 0], [500, 0]];
const fiche = (id: string) => VOITURES.find((f) => f.id === id)!;
interface Essai { id: string; kmh?: number; r?: TronconRoute; e0?: number; cap0?: number; secondes?: number; volant?: (t: number, e: number) => number; frein?: (t: number) => number; niveau?: string; aveugle?: (t: number) => boolean; panne?: (t: number) => boolean; bruit?: number; coupe?: boolean; voie?: number }
function rouler(o: Essai) {
  const r = o.r ?? route(AUTOROUTE), lire = creerLecteurVoie([r]), v = new Voiture(fiche(o.id)), a = new MaintienVoie(equipementDe("voiture", o.id).voie ?? null), kmh = o.kmh ?? 130, dt = 1 / 60; Object.assign(v.aides, NIVEAUX[o.niveau ?? "route"].aides, { boiteAuto: true, embrayageAuto: true });
  if (o.coupe) a.basculer();
  const centre = voieMarquee(r, o.voie ?? 5)!.centre, p = r.points[4]; v.placer(p.x + (centre + (o.e0 ?? 0)) * -p.tz, p.z + (centre + (o.e0 ?? 0)) * p.tx, (o.cap0 ?? 0), SOL, kmh / 3.6);
  const suite: { t: number; e: number; aide: number; etat: string; volant: number; demi: number; mains: boolean }[] = [], avis: string[] = []; let reste = 0, graine = 1;
  const h = () => { graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0; return graine / 4294967296 - 0.5; };
  for (let t = 0; t < (o.secondes ?? 40); t += dt) {
    const s = lire(v.x, v.z, 0), vue = vueVoie(s, [], v.x, v.z, v.cap, v.u); if (!vue) break;
    const moi = (o.volant?.(t, vue.e) ?? 0) + (o.bruit ?? 0) * h() * 2, frein = o.frein?.(t) ?? 0;
    const volant = a.conduire({ volant: moi, frein, aveugle: o.aveugle?.(t) ?? false, panne: o.panne?.(t) ?? false }, { u: v.u, lacet: v.lacet, empattement: v.fiche.empattement, demiLargeur: v.gabarit.demiLargeur, course: v.butee }, vue, dt); if (a.avis) { avis.push(a.avis); a.avis = ""; }
    const gaz = frein ? 0 : Math.max(0, Math.min(1, 0.3 + (kmh / 3.6 - v.u) * 0.5)); reste += dt;
    for (; reste >= PAS; reste -= PAS) v.pas({ ...COMMANDES_NEUTRES, gaz, freinAvant: frein, direction: volant }, SOL);
    suite.push({ t, e: vue.e, aide: volant - moi, etat: a.etat, volant, demi: vue.demi, mains: a.mains });
  }
  return { suite, avis, a, v, bord: Math.max(...suite.map((q) => Math.abs(q.e) + v.gabarit.demiLargeur - q.demi)) };
}

test("équipement : le modèle l'a à son millésime ; aucune moto ; la caméra ne tombe en panne que si elle existe", () => {
  assert.ok(Object.values(EQUIPEMENT.moto).every((e) => !e.voie)); assert.ok(MOTOS.every((f) => !elecsDe("moto", f.id).includes("camera")));
  for (const [id, e] of Object.entries(EQUIPEMENT.voiture)) if (e.voie) { assert.ok(VOITURES.some((f) => f.id === id), id); assert.ok(e.annee >= 2008 && e.regulateur !== "aucun", id); assert.ok(elecsDe("voiture", id).includes("camera")); }
  for (const id of ["heritage", "griffe19", "citadine", "luciole", "gt3rs", "stingray"]) assert.equal(equipementDe("voiture", id).voie, undefined, id);
  assert.equal(new MaintienVoie(null).basculer(), "Ce véhicule n'a pas de maintien de voie");
});

test("voies marquées : mêmes places que les lignes peintes", () => {
  const r = route([[100, 0]]); assert.deepEqual(voieMarquee(r, 2), { centre: 3.25, demi: 1.75 }); assert.deepEqual(voieMarquee(r, 7), { centre: 6.75, demi: 1.75 }); assert.equal(voieMarquee(r, -3), null); assert.equal(voieMarquee(r, 1), null);
  const d = { terrePlein: undefined, voies: 2 }; assert.equal(voieMarquee(route([[100, 0]], { ...d, largeur: 5.8 }), 1.5), null); assert.ok(voieMarquee(route([[100, 0]], { ...d, largeur: 7 }), 1.5)); assert.equal(voieMarquee(route([[100, 0]], { surface: "gravier" as TronconRoute["surface"] }), 5), null); assert.equal(voieMarquee(route([[100, 0]], { bretelle: "sortie" }), 5), null);
});

test("centrage à 130 : deux courbes d'autoroute sans toucher le volant, sans franchir la ligne ni zigzaguer", () => {
  for (const id of ["shizuku", "electrique", "berline_l6", "taxi_elec"]) for (const niveau of ["route", "sport"]) {
    const q = rouler({ id, niveau, secondes: 24 }), n = `${id} ${niveau}`; assert.ok(q.suite.at(-1)!.t > 23, n); assert.ok(q.bord < -0.15, `${n} : bord ${q.bord.toFixed(2)}`); assert.ok(q.suite.every((x) => Math.abs(x.aide) <= VOIE.volant + 1e-9));
    const l = q.suite.filter((x) => x.t > 4); let passages = 0; for (let i = 1; i < l.length; i++) if (l[i].e * l[i - 1].e < 0) passages++; assert.ok(passages < 8, `${n} : ${passages} passages au milieu`);
    let saut = 0; for (let i = 1; i < q.suite.length; i++) saut = Math.max(saut, Math.abs(q.suite[i].volant - q.suite[i - 1].volant)); assert.ok(saut < 0.05, `${n} : à-coup ${saut.toFixed(3)}`);
  }
});

test("bord : la voiture qui dérive est ramenée dans sa voie ; au milieu, il ne fait rien ; coupé ou absent non plus", () => {
  const droit = route([[1500, 0]]);
  for (const id of ["tribu", "gti7", "muscle_v8"]) for (const cap0 of [0.012, -0.012]) { const q = rouler({ id, r: droit, cap0, secondes: 16 }); assert.ok(q.bord < 0.05, `${id} : ${q.bord.toFixed(2)}`); assert.ok(q.suite.some((x) => x.etat === "corrige")); }
  assert.ok(rouler({ id: "tribu", r: droit, secondes: 10 }).suite.every((x) => x.aide === 0));
  assert.ok(rouler({ id: "tribu", r: droit, cap0: 0.012, secondes: 10, coupe: true }).suite.every((x) => x.aide === 0)); assert.ok(rouler({ id: "luciole", r: droit, cap0: 0.012, secondes: 6 }).suite.every((x) => x.aide === 0));
});

test("le conducteur l'emporte : geste franc, changement de voie, freinage appuyé ; l'aide ne lutte pas", () => {
  const droit = route([[2500, 0]]), geste = (t: number) => (t > 4 && t < 5.2 ? -0.35 : t >= 5.2 && t < 6.3 ? 0.35 : 0);
  for (const id of ["shizuku", "tribu"]) {
    const q = rouler({ id, r: droit, volant: geste, secondes: 14 }), nu = rouler({ id, r: droit, volant: geste, secondes: 14, coupe: true }), a = (s: typeof q.suite, t: number) => s.find((x) => x.t >= t)!;
    assert.ok(q.suite.filter((x) => x.t > 4.3 && x.t < 5.2).every((x) => Math.abs(x.aide) < 0.03), id);
    // Même chemin qu'à la main : la voie de gauche est atteinte, puis tenue.
    assert.ok(Math.abs(a(q.suite, 5.2).e - a(nu.suite, 5.2).e) < 0.25, id); if (id === "shizuku") assert.ok(q.suite.filter((x) => x.t > 11).every((x) => Math.abs(x.e) < 0.5));
  }
  const f = rouler({ id: "shizuku", r: route(AUTOROUTE), frein: (t) => (t > 6 ? 0.7 : 0), secondes: 9 }); assert.ok(f.suite.filter((x) => x.t > 6.6).every((x) => Math.abs(x.aide) < 0.02));
});

test("capteur qui tremble et geste léger : l'aide reste, et tourner avec elle ne fait pas tourner deux fois", () => {
  const q = rouler({ id: "shizuku", bruit: 0.04, secondes: 24 }); assert.ok(q.bord < -0.1, q.bord.toFixed(2)); assert.ok(q.suite.filter((x) => x.t > 2).every((x) => x.etat !== "attente"));
  const l = rouler({ id: "shizuku", secondes: 24, volant: (t) => (t > 13 && t < 17 ? 0.08 : 0) }); assert.ok(l.bord < -0.1, l.bord.toFixed(2));
});

test("il lâche en le disant : averse, panne, virage serré, petite allure, carrefour, bretelle", () => {
  const droit = route([[2500, 0]]), fin = (q: ReturnType<typeof rouler>) => { const x = q.suite.at(-1)!; return [x.etat, Math.abs(x.aide) < 0.01]; };
  const p = rouler({ id: "shizuku", r: droit, aveugle: (t) => t > 8, secondes: 11 }); assert.deepEqual(fin(p), ["attente", true]); assert.deepEqual(p.avis, ["Maintien de voie coupé : l'averse cache les lignes"]);
  const c = rouler({ id: "shizuku", r: droit, panne: (t) => t > 8, secondes: 11 }); assert.deepEqual(fin(c), ["panne", true]); assert.equal(c.avis.length, 1);
  assert.ok(rouler({ id: "shizuku", r: droit, kmh: 50, e0: 0.5, secondes: 5 }).suite.every((x) => x.aide === 0));
  const s = rouler({ id: "shizuku", r: route([[500, 0], [60, 1 / 120], [200, 1 / 120]]), kmh: 100, secondes: 18 }); assert.ok(s.avis.some((x) => /virage trop serré/.test(x)), s.avis.join());
  const r = route([[600, 0]], { noeudArrivee: 0, noeudDepart: 1, terrePlein: undefined, voies: 2, largeur: 7.4 }), lire = creerLecteurVoie([r]), n = [{ rayon: 20 }, { rayon: 20 }] as never, vue = (z: number) => vueVoie(lire(1.8, z, 0), n, 1.8, z, 0, 30)!; assert.ok(vue(-300).lisible && !vue(-575).lisible && !vue(-15).lisible);
});

test("mains sur le volant : un appel, puis il rend la main ; un geste le remet en route", () => {
  const q = rouler({ id: "electrique", r: route([[3000, 0]]), kmh: 100, secondes: 46, volant: (t) => (t > 42 && t < 42.6 ? 0.09 : 0) }), a = (t: number) => q.suite.find((x) => x.t >= t)!;
  assert.ok(!a(20).mains && a(28).mains); assert.equal(a(38).etat, "attente"); assert.equal(a(45).etat, "actif"); assert.ok(q.avis.includes("Maintien de voie coupé : reprenez le volant"));
});

test("autoroutes de la carte, mains posées : ni sortie prise pour la route, ni lâcher aux raccords, dans les deux voies et les deux sens", () => {
  const m = genererMonde(42, "azur", "A"), carte = construireCarteMonde(m, () => false), lire = creerLecteurVoie(m.routes);
  for (const [id, depart, place, sens] of [["gti7", "a1-est", 6.75, 1], ["gti7", "a1-droite", 3.25, 1], ["shizuku", "a1-est-sud", 3.25, -1], ["gti7", "a1-phare", 6.75, -1]] as const) {
    const n = `${id} ${depart} ${place} ${sens}`, r = m.routes.find((x) => x.id === depart)!, p = r.points[sens > 0 ? 8 : r.points.length - 9], v = new Voiture(fiche(id)), a = new MaintienVoie(equipementDe("voiture", id).voie!), oeil = creerOeil(lire), sol = (x: number, z: number) => carte.lireSol(x, z, v.y);
    Object.assign(v.aides, NIVEAUX.sport.aides, { boiteAuto: true, embrayageAuto: true }); v.altitudeBase = carte.altitudeBase; v.y = p.y;
    v.placer(p.x - sens * place * p.tz, p.z + sens * place * p.tx, Math.atan2(sens * p.tx, -sens * p.tz), (x, z) => carte.lireSol(x, z, p.y), 130 / 3.6);
    let reste = 0, pire = 0; const routes = new Set<string>();
    for (let t = 0; t < 60; t += 1 / 60) {
      const s = oeil(v.x, v.z, v.y, v.cap); assert.ok(s?.trace, `${n} : hors de la route à ${t.toFixed(0)} s`); assert.ok(!s.trace.r.bretelle, `${n} : parti sur ${s.route}`); routes.add(s.route);
      pire = Math.max(pire, Math.abs(Math.abs(s.d) - place)); const vue = vueVoie(s, m.noeuds ?? [], v.x, v.z, v.cap, v.u);
      const volant = a.conduire({ volant: t % 12 < 0.4 ? 0.07 : 0, frein: 0, aveugle: false, panne: false }, { u: v.u, lacet: v.lacet, empattement: v.fiche.empattement, demiLargeur: v.gabarit.demiLargeur, course: v.butee }, vue, 1 / 60);
      const gaz = Math.max(0, Math.min(1, 0.3 + (s.trace.r.vitesseMax / 3.6 - v.u) * 0.5)); reste += 1 / 60; for (; reste >= PAS; reste -= PAS) v.pas({ ...COMMANDES_NEUTRES, gaz, direction: volant }, sol);
    }
    assert.ok(routes.size > 1, `${n} : aucun raccord franchi`); assert.equal(a.avis, "", n); assert.ok(pire < 1.3, `${n} : ${pire.toFixed(2)} m du milieu`);
  }
});

test("un choc coupe le maintien de voie jusqu'à ce qu'on le remette", () => {
  const a = new MaintienVoie("centrage"), vue = { e: 0.3, demi: 1.75, angle: 0, courbe: 0, lisible: true, rang: 1, centre: 3.25 }, v = { u: 30, lacet: 0, empattement: 2.6, demiLargeur: 0.9, course: 0.1 }, c = { volant: 0, frein: 0, aveugle: false, panne: false };
  const rouler = () => { for (let i = 0; i < 90; i++) a.conduire(c, v, vue, 1 / 60); return a.etat; };
  assert.equal(rouler(), "actif"); a.heurter(); assert.equal(rouler(), "coupe"); assert.match(a.basculer(), /activé/); assert.equal(rouler(), "actif");
});

test("mains sur le volant : une demi-seconde sur la direction répond à l'appel et le compte repart de zéro", () => {
  const q = rouler({ id: "electrique", r: route([[3000, 0]]), kmh: 100, secondes: 40, volant: (t) => (t > 28 && t < 28.5 ? Math.min(1, (t - 28) * 3.4) * 0.12 : 0) }), a = (t: number) => q.suite.find((x) => x.t >= t)!;
  assert.ok(a(27.5).mains); assert.ok(q.suite.every((x) => x.t < 28.4 || !x.mains)); assert.equal(q.avis.length, 0, q.avis.join());
});
