// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Petit choc sur route (`constatPnj.ts`) : effleuré il continue ; tôle touchée il se range, descend voir, remonte et repart ; gravement touché, rien ne change. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { chocs } from "../src/chocs.ts";
import { abscisse, aGauche, DEHORS_MAX, esquiver, lieu, palierChoc, portieres, sensVers, versCaisse, type Dehors } from "../src/constatPnj.ts";
import { ConvoiPartage, lireConvoi } from "../src/multi/convoi.ts";
import { contactBoites } from "../src/physique/collisions.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau, TYPES } from "../src/trafic.ts";
import { COUPE } from "../src/voitures.ts";

const d = genererMonde(42, "azur", "A"), DT = 1 / 30, CITADINE = TYPES.findIndex((g) => !g.deux && !g.lourd && g.fiche && !g.taxi);
const longues = d.routes.filter((r) => !r.sensUnique && !r.bretelle && r.voies === 2 && r.niveau === 0 && !r.peage && r.vitesseMax < 95 && r.surface !== "terre" && r.surface !== "gravier" && r.points.at(-1)!.s > 600);
const joueur = (x: number, z: number, y = 0): any => ({ x, z, y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" });
/** `n` usagers ; les premiers sont posés en file sur une longue route, à `v` m/s, le joueur garé à côté dans l'herbe. */
function scene(o: { n?: number; poses?: { s: number; type?: number; hate?: number; sens?: 1 | -1; v?: number }[]; route?: any; graine?: number } = {}) {
  const r = o.route ?? longues[(o.graine ?? 1) % longues.length], t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r === r), L = r.points.at(-1).s, m = r.points.find((p: any) => p.s >= Math.min(L - 5, (o.poses?.[0].s ?? L * 0.3) + 50));
  t.graine = (29 + (o.graine ?? 1) * 104729123) % 2147483647; const j = joueur(m.x - m.tz * 18, m.z + m.tx * 18, m.y), poses = o.poses ?? [{ s: L * 0.3 }]; t.erreurs = 1; t.prochaine = t.prochainDuel = 1e9;
  for (let k = 0; k < poses.length; k++) t.creer(poses[k].type ?? CITADINE, 0); if (o.n) for (let k = 0; k < o.n; k++) t.creer(CITADINE, k % 5);
  t.usagers.forEach((u: any, i: number) => {
    const q = poses[i], e = t.etats[i]; if (!q) { t.repositionner(i, j.x, j.z); return; }
    u.sens = q.sens ?? 1; Object.assign(e, { route: idx, s: q.s, voie: 0, hate: q.hate ?? 1, genre: "ordinaire", rear: 0.5 }); u.d = t.decalage(idx, 0); u.vit = q.v ?? 12; t.choisirSortie(u, e); t.situer(u, e);
  });
  return { t, j, r, idx, L, u: t.usagers as any[], e: t.etats as any[] };
}
/** Coup reçu : sa vitesse change de `av` m/s vers l'avant et `la` vers la droite. */
function coup(t: any, o: any, av: number, la: number, vn = Math.hypot(av, la) * 1.6) { const s = Math.sin(o.cap), c = Math.cos(o.cap); o.vx += av * s + la * c; o.vz += -av * c + la * s; if (!t.toucher(o, vn)) t.liberer(o); }
/** Suit un véhicule jusqu'à la fin du constat. */
function derouler(S: ReturnType<typeof scene>, k: number, max = 120, chaque?: (T: number) => void) {
  const phases: string[] = [], o = S.u[k]; let gare = 0, sorti = 0, T = 0, vMin = 99; for (; T < max; T += DT) { S.t.pas(DT, S.j, () => 0); chaque?.(T); const c = o.constat; if (c && phases.at(-1) !== c.phase) phases.push(c.phase); if (c?.arrete) gare += DT; if (o.dehors) sorti += DT; vMin = Math.min(vMin, o.vit); if (!c && T > 1) break; }
  return { phases, gare, sorti, T, vMin };
}

test("trois paliers, selon ce que la vitesse a subi et non selon l'allure", () => {
  assert.equal(palierChoc(0.3, 0.6), "effleure"); assert.equal(palierChoc(1.2, 2), "petit"); assert.equal(palierChoc(0.1, 4), "petit"); assert.equal(palierChoc(3, 5), "franc");
  for (const v of [6, 14, 21]) { const S = scene({ poses: [{ s: 150, v }] }); coup(S.t, S.u[0], 0, 0.5); assert.ok(!S.u[0].constat && !S.u[0].libre, `${v} m/s`); }
});

test("effleuré : il ne s'arrête pas, lève le pied et reprend son allure", () => {
  const S = scene({ poses: [{ s: 120, v: 15 }] }), temoin = scene({ poses: [{ s: 120, v: 15 }] }), o = S.u[0]; coup(S.t, o, -0.3, 0.4); let mini = 99;
  for (let T = 0; T < 9; T += DT) { S.t.pas(DT, S.j); temoin.t.pas(DT, temoin.j); mini = Math.min(mini, o.vit); assert.ok(!o.libre && !o.constat && !o.detresse); }
  assert.ok(mini > 7, `au plus bas ${mini.toFixed(1)} m/s`); assert.ok(mini < 14.8, "il lève le pied"); assert.ok(o.vit > temoin.u[0].vit * 0.9, `${o.vit.toFixed(1)} contre ${temoin.u[0].vit.toFixed(1)}`);
});

test("petit choc : il se range, descend, regarde, remonte et repart, en 12 à 25 s", () => {
  const durees: number[] = [];
  for (const graine of [1, 2, 3, 4, 5, 6]) for (const hate of [0.8, 1, 1.08]) {
    const S = scene({ graine, poses: [{ s: 130, v: 13, hate }] }), o = S.u[0]; coup(S.t, o, -1, 0.8);
    assert.ok(o.constat && !o.libre, "il garde le volant"); const a = derouler(S, 0);
    assert.deepEqual(a.phases, ["range", "arret", "sort", "va", "regarde", "revient", "monte", "pret"], `graine ${graine}`);
    assert.ok(a.gare > 11 && a.gare < 26, `garé ${a.gare.toFixed(1)} s (${hate})`); durees.push(a.gare); assert.ok(a.sorti > 5);
    for (let T = 0; T < 14; T += DT) S.t.pas(DT, S.j); assert.ok(o.vit > 6 || S.e[0].engage || S.e[0].rouge, `reparti à ${o.vit.toFixed(1)} m/s`); assert.ok(!o.detresse && o.cabosse);
  }
  assert.ok(Math.max(...durees) - Math.min(...durees) > 4, "durée variable"); console.log(`garé de ${Math.min(...durees).toFixed(1)} à ${Math.max(...durees).toFixed(1)} s`);
});

test("un pressé écourte, ou regarde par la vitre", () => {
  let vitre = 0, sortis = 0; for (let graine = 1; graine < 11; graine++) { const S = scene({ graine, poses: [{ s: 130, hate: 1.2 }] }); coup(S.t, S.u[0], -1.2, 0); const a = derouler(S, 0); if (a.phases.includes("fenetre")) { vitre++; assert.ok(a.gare < 10); } else { sortis++; assert.ok(a.gare < 19, `${a.gare}`); } }
  assert.ok(vitre > 0 && sortis > 0, `${vitre} à la vitre, ${sortis} dehors`);
});

test("parti en glissade sans gravité : il reprend le volant, se range et descend ; violent, il reste épave", () => {
  const S = scene({ poses: [{ s: 130, v: 12 }] }), o = S.u[0]; coup(S.t, o, -3, 0.5); assert.ok(o.libre); let T = 0; while (o.libre && T < 12) { S.t.pas(DT, S.j); T += DT; } assert.ok(!o.libre && o.constat, `repris après ${T.toFixed(1)} s`);
  const x = o.x, z = o.z; S.t.pas(DT, S.j); assert.ok(Math.hypot(o.x - x, o.z - z) < 0.1, "sans saut"); assert.ok(derouler(S, 0).phases.includes("regarde"));
  const G = scene({ poses: [{ s: 130, v: 12 }] }), g = G.u[0]; coup(G.t, g, -13, 2, 22); for (let T = 0; T < 30; T += DT) G.t.pas(DT, G.j); assert.ok(g.libre > 25 && !g.constat && !g.dehors);
});

test("deux usagers : les deux conducteurs descendent et se parlent", () => {
  const S = scene({ poses: [{ s: 150, v: 9 }, { s: 145.2, v: 11 }] }); let parle = 0, T = 0; const vus = [false, false]; S.t.pas(DT, S.j);
  for (const k of [0, 1]) { S.u[k].constat = undefined; } coup(S.t, S.u[0], 1, 0); coup(S.t, S.u[1], -1, 0); S.u[0].constat.autre = S.u[1]; S.u[1].constat.autre = S.u[0]; for (const k of [0, 1]) S.u[k].constat.descend = true;
  for (; T < 90 && (S.u[0].constat || S.u[1].constat); T += DT) { S.t.pas(DT, S.j); S.u.forEach((o, k) => { if (o.dehors) vus[k] = true; }); const [a, b] = S.u.map((o) => o.dehors as Dehors | undefined); if (a?.pose === "parle" && b?.pose === "parle") { parle += DT; assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.8); assert.notEqual(a.tour, b.tour); } }
  assert.deepEqual(vus, [true, true]); assert.ok(parle > 2, `parlé ${parle.toFixed(1)} s`); assert.ok(T < 60, `${T.toFixed(0)} s`);
});

test("motard : il s'arrête, regarde et repart sans descendre ; poids lourd : règle d'avant", () => {
  const M = scene({ poses: [{ s: 150, type: TYPES.findIndex((g) => g.deux && !g.velo) }] }), m = M.u[0]; coup(M.t, m, -0.9, 0, 1.2); assert.ok(m.constat && !m.libre); const a = derouler(M, 0); assert.ok(!m.dehors && a.sorti === 0 && a.phases.includes("fenetre") && a.gare < 12, JSON.stringify(a));
  const B = scene({ poses: [{ s: 150, type: TYPES.findIndex((g) => g.lourd) }] }); coup(B.t, B.u[0], -1, 0, 4); assert.ok(B.u[0].libre && !B.u[0].constat);
});

test("jamais sur une voie rapide, même après une glissade", () => {
  const r = d.routes.find((q) => q.autoroute && q.points.at(-1)!.s > 500)!, S = scene({ route: r, poses: [{ s: 120, v: 28 }] }), o = S.u[0]; coup(S.t, o, -1.2, 0.3); assert.ok(!o.constat && !o.libre);
  for (let T = 0; T < 10; T += DT) { S.t.pas(DT, S.j); assert.ok(!o.dehors && !o.constat && o.vit > 15); } coup(S.t, o, -4, 0); for (let T = 0; T < 20; T += DT) { S.t.pas(DT, S.j); assert.ok(!o.dehors && !o.constat); }
});

test("jamais garé dans un carrefour : touché à l'approche, il passe d'abord", () => {
  let n = 0; for (let graine = 1; graine < 9; graine++) { const r = longues[graine % longues.length], S = scene({ graine, poses: [{ s: r.points.at(-1)!.s - 45, v: 9 }] }); Object.assign(S.j, { x: S.u[0].x + 30, z: S.u[0].z + 30 }); coup(S.t, S.u[0], -1, 0);
    derouler(S, 0, 100, () => { const o = S.u[0]; if (!o.constat?.arrete) return; n++; assert.ok(!S.e[0].engage && S.t.ligne(S.e[0].route, o.sens) - S.e[0].s > 10); }); }
  assert.ok(n > 0);
});

test("les suivants passent, personne n'est renversé, et quatre conducteurs dehors au plus", () => {
  let max = 0, passes = 0, sorties = 0;
  for (const graine of [1, 3, 4]) {
    const S = scene({ graine, n: 40, poses: [200, 172, 144, 116, 88, 60].map((s) => ({ s: s + 60, v: 8 })) }), L = S.u; for (let k = 0; k < 6; k++) coup(S.t, L[k], -1, 0.3);
    const avant = new Map<number, number>(); const attente = L.map(() => 0);
    for (let T = 0; T < 100; T += DT) {
      S.t.pas(DT, S.j, () => 0); const dehors = L.filter((o) => o.dehors); max = Math.max(max, dehors.length); sorties += dehors.length;
      for (const o of dehors) { const p = o.dehors as Dehors; assert.ok(Number.isFinite(p.x + p.z + p.cap)); for (const a of L) { const q = versCaisse(a, p.x, p.z); assert.ok(Math.abs(q.x) > a.dl || Math.abs(q.z) > a.dL, `graine ${graine}, ${T.toFixed(1)} s : quelqu'un dans une caisse`); } }
      L.forEach((o, i) => { attente[i] = o.vit < 0.3 && !o.constat && !o.libre && o.bloque > 1 ? attente[i] + DT : 0; assert.ok(attente[i] < 60, `bloqué ${attente[i].toFixed(0)} s`); const e = S.e[i]; if (i < 6 || e.route !== S.idx) { avant.delete(i); return; } const s0 = avant.get(i); if (s0 !== undefined && o.sens > 0 && s0 < 120 && e.s > 260 && e.s - s0 > 140) { passes++; avant.set(i, 1e9); } else if (s0 === undefined) avant.set(i, e.s); });
    }
    assert.ok(L.slice(0, 6).every((o) => !o.constat), "tous repartis");
  }
  console.log(`dehors ensemble ${max}, passages ${passes}`); assert.ok(sorties > 0 && max <= DEHORS_MAX);
});

test("le joueur s'en va : tout se termine aussitôt", () => {
  const S = scene({ poses: [{ s: 200 }] }), o = S.u[0]; coup(S.t, o, -1, 0); derouler(S, 0, 60, () => { if (o.constat?.phase === "regarde") S.j.x += 400; }); assert.ok(!o.constat && !o.dehors && !o.detresse); for (let T = 0; T < 5; T += DT) S.t.pas(DT, S.j); assert.ok(o.vit > 1 || o.x > 1e5);
});

test("le joueur lui fonce dessus : le conducteur s'écarte à temps ou remonte", () => {
  const caisse = { x: 0, z: 0, cap: 0, dl: 0.9, dL: 2.1 }; let fuites = 0;
  for (const v of [3, 8, 15, 28, 45]) for (let a = 0; a < 24; a++) for (const u of [0.5, 2.5, 5, 8, 10, 12]) {
    const cap = (a / 24) * 2 * Math.PI, L = lieu(caisse, u), p: Dehors = { ...L, cap: 0, vit: 0, pose: "penche", tour: 1 }, m = { x: L.x - Math.sin(cap) * v * 2.5, z: L.z + Math.cos(cap) * v * 2.5, vx: Math.sin(cap) * v, vz: -Math.cos(cap) * v, cap, dl: 0.9, dL: 2.2 }; if (Math.hypot(m.x, m.z) < 5) continue;
    for (let T = 0; T < 4; T += 1 / 60) { m.x += m.vx / 60; m.z += m.vz / 60; if (contactBoites(m as any, caisse as any)) break; const e = esquiver(p, [m], caisse, 1 / 60); if (e === "coince") break; if (e === "fuit") fuites++; const q = versCaisse(m, p.x, p.z); assert.ok(Math.abs(q.x) > m.dl + 0.1 || Math.abs(q.z) > m.dL + 0.1, `${v} m/s, ${a}, ${u}`); }
  }
  assert.ok(fuites > 100);
});

test("tour de la voiture : du côté du trottoir plutôt que de la circulation", () => {
  const c = { x: 5, z: -3, cap: 1.1, dl: 0.9, dL: 2.1 }, [g, dr] = portieres(c); assert.ok(aGauche(c, g) && !aGauche(c, dr)); for (const [x, z] of [[0, -2.1], [0.9, 0.4], [0.3, 2.1], [-0.9, 1]] as const) { const p = versCaisse(c, ...(Object.values(lieu(c, abscisse(c, x, z))) as [number, number])); assert.ok(Math.hypot(p.x - x, p.z - z) < 0.75); }
  assert.equal(sensVers(c, dr, abscisse(c, 0, 2.1)), 1); assert.equal(sensVers(c, g, abscisse(c, 0, -2.1)), 1);
});

test("vrai contact du joueur : une touchette par l'arrière ne fait pas une épave, un vrai choc si", () => {
  for (const [dv, attendu] of [[1.1, "effleure"], [2.6, "petit"], [14, "franc"]] as const) {
    const S = scene({ poses: [{ s: 150, v: 10 }] }), o = S.u[0], v = new Voiture(COUPE), s = Math.sin(o.cap), c = Math.cos(o.cap), D = o.dL + v.gabarit.demiLongueur - 0.05; v.placer(o.x - s * D, o.z + c * D, o.cap, () => ({ hauteur: o.y ?? 0, mu: 1, roulement: 0 }), 10 + dv); o.y = v.y;
    chocs(v, S.t, () => []); assert.equal(o.libre ? "franc" : o.constat ? "petit" : "effleure", attendu, `${dv} m/s`);
    if (o.constat) assert.ok(o.constat.zone.z > o.dL - 0.5, "touché à l'arrière");
  }
});

test("à plusieurs : l'invité voit le même arrêt, les mêmes feux et le même conducteur dehors", () => {
  const S = scene({ poses: [{ s: 200 }] }), I = scene({ poses: [{ s: 200 }] }), ch = new ConvoiPartage(), ci = new ConvoiPartage(); ch.brancher(S.t); ci.brancher(I.t); let t = 1000, vus = 0, ecart = 0, feux = 0; const o = S.u[0], a = () => I.t.usagers[0] as any;
  for (let k = 0; k < 40 / DT; k++) {
    if (k === 30) { const s = Math.sin(o.cap), c = Math.cos(o.cap), moi = { x: o.x, z: o.z, cap: o.cap, vx: o.vx, vz: o.vz, w: 0 }, D = o.dL + 2; assert.ok(ch.encaisser({ k: 0, px: o.x - s * o.dL, pz: o.z + c * o.dL, nx: s, nz: -c, vn: 2.5, t, moi, lui: { x: o.x - s * D, z: o.z + c * D, cap: o.cap, vx: o.vx + 2.5 * s, vz: o.vz - 2.5 * c, w: 0 } }, { m: 1400, I: 2200, dl: 0.9, dL: 2, coin: [0.2, 0.2] }, t)); assert.ok(o.constat && !o.libre); }
    S.t.pas(DT, S.j); I.t.pas(DT, I.j); t += DT * 1000; const b = ch.relever(t); if (b) ci.recevoir(lireConvoi(b)!, t); ci.poser(t, DT);
    assert.ok(!a().constat && !a().libre); if (o.detresse && a().detresse) feux += DT; if (o.dehors && a().dehors) { vus += DT; ecart = Math.max(ecart, Math.hypot(a().dehors.x - o.dehors.x, a().dehors.z - o.dehors.z)); if (o.dehors.pose === "penche") assert.ok(["penche", "marche"].includes(a().dehors.pose)); }
  }
  assert.ok(vus > 6, `${vus.toFixed(1)} s`); assert.ok(ecart < 0.35, `${ecart.toFixed(2)} m`); assert.ok(feux > 9); assert.ok(!o.dehors && !a().dehors && !a().detresse);
});
