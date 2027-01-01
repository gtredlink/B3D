// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { surPiste } from "../src/chrono.ts";
import { contactBoites, corpsDe } from "../src/physique/collisions.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { appuiEn } from "../src/carte/trajectoire.ts";
import { poussee } from "../src/limitesVehicule.ts";
import { G } from "../src/physique/maths.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { PEAGE } from "../src/carte/touriste.ts";
import { testerObstacle } from "../src/chocs.ts";
import { TYPES } from "../src/trafic.ts";
import { estGrave, niveauPilote, PARAMS_CIRCUIT, refuse, tirerTemperament } from "../src/pilotes.ts";
import { PLATEAU, TraficCircuit } from "../src/traficCircuit.ts";
import { voitureParId } from "../src/voitures.ts";
import { roulerCourse } from "../outils/tourCourse.ts";

const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false), c = carte.circuit!.points, n = c.points.length, L = n * c.pas;
const creer = (erreurs = 0, cones = false, pluie = false) => { const t = new TraficCircuit({ points: c, mouille: () => pluie, cones: () => cones }); t.erreurs = erreurs; return t; };
const type = (id: string) => TYPES.findIndex((g) => g.fiche === id && !g.taxi);
/** Un joueur posé sur la piste, et de quoi le faire avancer à vitesse constante. */
const joueur = (s: number, d = 0, v = 0) => { const j = new Voiture(voitureParId("gti")), i = Math.round(s / c.pas) % n, p = c.points[i]; j.x = p.x - p.tz * d; j.z = p.z + p.tx * d; j.cap = Math.atan2(p.tx, -p.tz); j.u = v; return j; };
/** Remplace le plateau par les véhicules voulus : [id, abscisse, niveau, options]. */
const plateau = (t: TraficCircuit, l: [string, number, number, object?][], j: Voiture) => { t.regler(l.length, j.x, j.z); l.forEach(([id, s, niveau, o], k) => { const g = TYPES[type(id)]; Object.assign(t.usagers[k], { type: type(id), dl: g.l / 2, dL: g.L / 2, m: g.m, vit: 0 }); Object.assign(t.etats[k].pilote, { niveau, trajectoire: niveau, cooperation: 0.5, agressivite: 0.4, part: 0.7 + 0.27 * niveau, pied: 1, distance: 1, bouche: false, colle: false, droite: false, tard: false, rabat: false }, o); }); l.forEach(([, s], k) => t.poser(k, s)); };

test("circuit, circulation : la trajectoire reste sur la piste et adoucit les virages", () => {
  const t = creer().trajectoire; let ligne = 0, axe = 0; for (let i = 0; i < n; i++) { assert.ok(Math.abs(t.d[i]) <= c.demi[i] - 1.1, `point ${i}`); ligne += t.k[i] ** 2; axe += t.axe[i] ** 2; } assert.ok(ligne < axe * 0.8, `${ligne / axe}`);
});
test("circuit, circulation : jamais au-delà des pneus, des freins ni du moteur de chaque véhicule", () => {
  const t = creer(1), j = joueur(6000, 0, 30); t.regler(24, j.x, j.z); const av = t.usagers.map((o) => o.vit), dt = 0.01; let s = 6000;
  // Deux autos qui se touchent échangent de la vitesse : ce pas-là ne dit rien de leurs freins.
  const touches = new Set<number>(), I = t as unknown as { encaisser(k: number): void }, vrai = I.encaisser.bind(t); I.encaisser = (k) => { touches.add(k); vrai(k); };
  for (let k = 0; k < 9000; k++) {
    s += 30 * dt; const p = c.points[Math.round(s / c.pas) % n]; j.x = p.x - p.tz * 2.6; j.z = p.z + p.tx * 2.6; j.cap = Math.atan2(p.tx, -p.tz); const place = t.usagers.map((o) => o.s), avant = t.etats.map((e) => e.i), ias = t.etats.map((e) => e.ia); t.pas(dt, j);
    t.usagers.forEach((o, q) => { const st = t.etats[q], saut = touches.delete(q) || st.ia !== ias[q] || Math.abs(o.s - place[q]) > 5, /* reposé ailleurs, parfois tout près */ v0 = av[q]; av[q] = o.vit; if (o.libre || saut) return; const { l } = t.allure(o.type), i = avant[q], a = (o.vit - v0) / dt, pente = G * c.pentes[i], N = appuiEn(l, Math.max(t.trajectoire.bosse[i], t.trajectoire.bosse[(i + n - 1) % n]), v0 * v0) / G;
      assert.ok(a <= poussee(l, v0) - pente + 0.15, `${TYPES[o.type].nom} pousse à ${a.toFixed(2)} m/s² à ${v0.toFixed(0)} m/s`); if (v0 > 0.5) assert.ok(-a <= l.frein * N + l.air * v0 * v0 + pente + 0.3, `${TYPES[o.type].nom} freine à ${(-a).toFixed(1)}`);
      const lat = Math.abs(o.vit * o.w + G * c.points[i].devers); // un virage relevé porte une part de l'effort
      if (Math.abs(o.d) < c.demi[i]) assert.ok(lat < l.lat * N * G * 1.12 + 1, `${TYPES[o.type].nom} : ${lat.toFixed(1)} m/s² en virage à ${o.s.toFixed(0)} m, permis ${(l.lat * N * G).toFixed(1)}`); });
  }
});
for (const [genre, id] of [["voiture", "gti"], ["moto", "roadster"]] as const) test(`circuit, circulation : ce que fait un pilote parfait en ${id}, la physique du joueur le fait aussi (de 2 à 9 km)`, () => {
  const t = creer(), j = joueur(0, 60), v = t.allure(type(id)).ligne.map((x) => x * 0.97), dt = 0.02; plateau(t, [[id, 1000, 1]], j); const o = t.usagers[0]; let T = 0, T0 = 0;
  while (o.s < 9000 && T < 400) { const p = c.points[t.etats[0].i]; j.x = p.x - p.tz * 60; j.z = p.z + p.tx * 60; t.pas(dt, j); T += dt; if (o.s < 2000) T0 = T; }
  let R = 0, R0 = 0; const b = roulerCourse(carte, genre, id, { d: t.trajectoire.d, k: t.trajectoire.k, v }, 330, (_, s) => { if (s < 9000) R += 0.01; if (s < 2000) R0 = R; });
  assert.equal(b.chute, "temps écoulé"); assert.ok(b.metres > 9000); assert.ok(b.bordMax < 1, `${b.bordMax} m au-delà du bord`); // le vibreur au plus : la pelouse commence à 1,6 m
  const pilote = T - T0, physique = R - R0; assert.ok(pilote > physique * 0.96 && pilote < physique * 1.05, `pilote ${pilote.toFixed(1)} s, physique ${physique.toFixed(1)} s`);
});
test("circuit, circulation : des niveaux variés, et chacun son véhicule", () => {
  const t = creer(1), j = joueur(3000); t.regler(40, j.x, j.z); const l = t.etats.map((e) => e.pilote.niveau); assert.ok(Math.min(...l) < 0.45 && Math.max(...l) > 0.9 && l.filter((q) => q > 0.9).length < 12); assert.ok(new Set(t.usagers.map((o) => o.type)).size > 12); for (const id of Object.keys(PLATEAU)) assert.ok(type(id) >= 0, id);
  t.changerErreurs(0); assert.ok(t.etats.every((e) => !e.pilote.bouche && !e.pilote.colle)); t.changerErreurs(3); assert.ok(t.etats.filter((e) => e.pilote.bouche || e.pilote.droite || e.pilote.colle).length > 12);
});
test("circuit, circulation : le plus lent se range à droite, le plus rapide passe à gauche, sans se toucher", () => {
  const t = creer(), j = joueur(1000, 60); let S = 18250; plateau(t, [["citadine", S + 130, 0], ["gt3rs", S, 1]], j); const [lent, vite] = t.usagers; let clignote = false, cote = 0, touche = 0;
  for (let k = 0; k < 7000; k++) { const p = c.points[t.etats[1].i]; j.x = p.x - p.tz * 60; j.z = p.z + p.tx * 60; t.pas(0.01, j, () => { touche++; }); if (lent.clignotant === 1) clignote = true; if (Math.abs(lent.s - vite.s) < 1.5) cote = vite.d - lent.d; if (vite.s > lent.s + 40) break; }
  assert.ok(vite.s > lent.s + 30, `écart ${vite.s - lent.s}`); assert.ok(clignote, "clignotant à droite"); assert.ok(cote < -(lent.dl + vite.dl), `passé à ${cote} m`); assert.equal(touche, 0);
});
/** Un joueur suit de près, à allure voisine ; rend l'instant où l'autre se range (s), ou 99. */
const suivre = (o0: object, phares: boolean, duree: number, S = 18250) => {
  const t = creer(), j = joueur(S - 14, 0, 30); plateau(t, [["citadine", S, 0.5, o0]], j); const o = t.usagers[0]; t.appel = phares;
  for (let k = 0; k < duree * 100; k++) { const s = o.s - 12, i = Math.round(s / c.pas), p = c.points[i]; j.x = p.x + p.tz * 1.5; j.z = p.z - p.tx * 1.5; j.cap = Math.atan2(p.tx, -p.tz); j.u = o.vit + 1; t.pas(0.01, j); if (t.etats[0].ia.cede > 0) return k / 100; } return 99;
};
test("circuit, circulation : à allure voisine on garde sa place ; un appel de phares décide, sauf le rare têtu", () => {
  assert.equal(suivre({ agressivite: 0.3 }, false, 10), 99, "personne ne se range d'emblée"); assert.ok(suivre({ agressivite: 0.3 }, true, 10) < 6, "les phares aident");
  assert.equal(suivre({ agressivite: 0.6, bouche: true, conduite: "realistes" }, true, 25), 99, "le têtu ne bouge pas"); assert.ok(suivre({ agressivite: 0.3, bouche: true, conduite: "realistes" }, true, 25) < 20, "l'étourdi finit par voir");
  let g = 9; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, l = Array.from({ length: 4000 }, () => tirerTemperament(h, { conduite: 1 })), tetus = l.filter(refuse).length / l.length; assert.ok(tetus > 0.01 && tetus < 0.06, `${tetus}`);
});
test("circuit, circulation : rattrapé en plein virage, on ne voit l'autre qu'à la sortie", () => {
  const t = creer(), T = t.trajectoire, courbe = (i: number) => Math.abs(T.k[(i + n) % n]) > PARAMS_CIRCUIT.seuilVirage; let i0 = 0, m = 0; for (let i = 0, l = 0; i < n; i++) { l = courbe(i) ? l + 1 : 0; if (l > m) { m = l; i0 = i - l + 1; } } // le plus long virage du tour
  const S = (i0 + 6) * c.pas, j = joueur(S - 60, 0, 45); plateau(t, [["citadine", S, 0.5]], j); const o = t.usagers[0]; let dedans = 0;
  for (let k = 0; k < 2000 && courbe(t.etats[0].i); k++) { const i = Math.round((o.s - 25) / c.pas), p = c.points[(i + n) % n]; j.x = p.x; j.z = p.z; j.cap = Math.atan2(p.tx, -p.tz); j.u = o.vit + 9; t.pas(0.01, j); dedans++; assert.equal(o.clignotant, 0, `clignotant après ${k / 100} s de virage`); }
  assert.ok(dedans > 100, `${dedans}`);
});
test("circuit, circulation : des erreurs visibles, mais rares, et rattrapées", () => {
  const t = creer(1), j = joueur(2000, 60); t.regler(40, j.x, j.z); const etait = t.etats.map(() => null as string | null), vus: Record<string, number> = {}; let metres = 0, travers = 0;
  for (let k = 0; k < 40000; k++) { const p = c.points[t.etats[0].i]; j.x = p.x - p.tz * 60; j.z = p.z + p.tx * 60; t.pas(0.02, j); t.etats.forEach((e, q) => { const f = e.ia.faute, o = t.usagers[q]; if (f && !estGrave(f) && f !== etait[q]) vus[f] = (vus[f] ?? 0) + 1; etait[q] = f; metres += o.vit * 0.02; if (f === "virgule" && !e.emporte) travers = Math.max(travers, Math.abs(o.lacet ?? 0)); }); }
  const parTour = Object.entries(vus).filter(([f]) => f !== "arret").reduce((a, [, x]) => a + x, 0) / (metres / L); if (process.env.VOIR) console.log(vus, "par tour", parTour.toFixed(2), "tours", (metres / L).toFixed(0), "travers", travers.toFixed(2));
  assert.ok(vus.virgule > 0 && vus.freinTard > 0 && travers > 0.1 && travers < 0.45); assert.ok(parTour > 0.3 && parTour < 3, `${parTour}`); assert.ok((vus.sortie ?? 0) / (metres / L) < 0.2);
});
test("circuit, circulation : on arrive bien plus vite en ligne droite, l'autre est déjà rangé à droite, clignotant mis ; l'étourdi garde sa ligne", () => {
  for (const bouche of [false, true]) {
    const t = creer(), S = 18250, j = joueur(S - 170, 0, 55); plateau(t, [["citadine", S, 0.4, { bouche }]], j); const o = t.usagers[0]; let s = S - 170, vu = false;
    for (let k = 0; k < 1500 && !vu; k++) { s += 0.55; const i = Math.floor(s / c.pas), p = c.points[i]; j.x = p.x + p.tx * (s - i * c.pas); j.z = p.z + p.tz * (s - i * c.pas); j.cap = Math.atan2(p.tx, -p.tz); j.u = 55; t.pas(0.01, j);
      if (o.s - s < 28) { vu = true; const large = c.demi[t.etats[0].i] - o.dl; if (bouche) assert.ok(o.clignotant === 0 && o.d < large - 0.8, `étourdi à ${o.d.toFixed(1)} m`); else assert.ok(o.clignotant === 1 && o.d > large - 0.9, `rangé à ${o.d.toFixed(1)} m sur ${large.toFixed(1)}`); } }
    assert.ok(vu, "rattrapé");
  }
});
test("circuit, circulation : à chacun sa trajectoire, un pilote sur dix très bon", () => {
  const t = creer(), j = joueur(3000); plateau(t, [["gti", 4000, 1], ["gti", 4000, 0.35]], j); const l = (k: number, i: number) => (t as unknown as { ligneDe(k: number, i: number): number }).ligneDe(k, i); let ecart = 0, a = 0, b = 0;
  for (let i = 0; i < n; i++) { const x = l(0, i), y = l(1, i); assert.ok(Math.abs(y) <= c.demi[i] - 1, `point ${i}`); ecart = Math.max(ecart, Math.abs(x - y)); a += Math.abs(x); b += Math.abs(y); }
  assert.ok(ecart > 1.2 && b < a * 0.85, `écart ${ecart.toFixed(1)} m, largeur ${(b / a).toFixed(2)}`);
  let g = 5; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, m = Array.from({ length: 2000 }, () => niveauPilote(h)), forts = m.filter((q) => q > 0.9).length / m.length; assert.ok(forts > 0.07 && forts < 0.13 && Math.min(...m) >= 0.3, `${forts}`);
});
test("circuit, circulation : derrière un accident, drapeau jaune, on ralentit et on contourne", () => {
  const t = creer(), S = 18500, j = joueur(S, 2, 0); plateau(t, [["m4", S - 420, 0.9]], j); const o = t.usagers[0]; let lent = 99, jaune = false; for (let k = 0; k < 3000 && o.s < S + 60; k++) { t.pas(0.01, j); if (t.dangers.length) jaune = true; if (Math.abs(o.s - S) < 60) lent = Math.min(lent, o.vit); assert.equal(o.libre, 0); } assert.ok(jaune && o.s > S + 50, `à ${o.s}`); const v = t.allure(o.type).ligne[Math.round(S / c.pas)]; assert.ok(lent < v * 0.8 && lent > 5, `${lent}`);
});
test("circuit, circulation : dense et imprudente dix minutes, sans gel ni valeur folle ; fautes et retours", () => {
  const t = creer(3), j = joueur(2000); t.regler(40, j.x, j.z); let fautes = 0, chocs = 0, s = 2000; for (let k = 0; k < 30000; k++) { s = (s + 34 * 0.02) % L; const p = c.points[Math.round(s / c.pas) % n]; j.x = p.x; j.z = p.z; j.cap = Math.atan2(p.tx, -p.tz); j.u = 34; t.pas(0.02, j, () => { chocs++; }); if (k % 50 === 0) for (const [i, o] of t.usagers.entries()) { assert.ok(Number.isFinite(o.x + o.z + o.vit + o.cap), TYPES[o.type].nom); if (t.etats[i].faute) fautes++; } }
  assert.ok(fautes > 5, `${fautes} fautes`); assert.ok(chocs < 200, `${chocs} chocs`);
  t.regler(0, j.x, j.z); t.pas(0.02, j); assert.equal(t.usagers.length, 0); assert.equal(t.jaune(), null); t.regler(3, j.x, j.z); t.regler(0, j.x, j.z); t.degager(j.x, j.z);
});
test("circuit, circulation : en tour touriste la piste est barrée, la file passe par la voie du parking et le péage, sans rien toucher", () => {
  const j = joueur(1000, 60), aire = carte.touriste!; aire.poserCones(true); const t = new TraficCircuit({ points: c, mouille: () => false, cones: () => true, passage: (q) => aire.bras[q].ouverture > 0.8 }); plateau(t, [["m4", 18300, 0.9], ["tribu", 18200, 0.2], ["gti", 18120, 0.6], ["swift", 18080, 0.5], ["gti7", 18040, 0.7], ["mx", 18000, 0.5], ["coupe", 17960, 0.6]], j); let vmax = 0, dansLaVoie = 0; const couloirs = new Set<number>();
  const fermes = aire.fermes().filter((o) => o.nom === "la barrière de chantier"); assert.equal(fermes.length, 2);
  for (let k = 0; k < 22000; k++) {
    const dernier = t.usagers.reduce((m, o) => Math.min(m, o.s), L), p = c.points[t.etats[3].i]; j.x = p.x - p.tz * 70; j.z = p.z + p.tx * 70; t.pas(0.01, j);
    aire.suivre(0.01, { x: j.x, z: j.z, vitesse: 0, u: 0, v: 0, cap: 0, gabarit: { demiLongueur: 2, demiLargeur: 0.9 } }, t.usagers.map((o) => ({ x: o.x, z: o.z, vitesse: o.vit, u: o.vit, v: 0, cap: o.cap, gabarit: { demiLongueur: o.dL, demiLargeur: o.dl } })));
    for (const o of t.usagers) if (o.s > 19060 && o.s < 19600) {
      if (o.s > 19080) vmax = Math.max(vmax, o.vit); const si = Math.sin(o.cap), co = Math.cos(o.cap); if (o.s > 19226 && o.s < 19387) { dansLaVoie++; assert.ok(o.d - o.dl > 7.7 && o.d + o.dl < 20.3, `${o.s} : ${o.d}`); for (const q of aire.obstacles) { const r = testerObstacle(o, q); assert.ok(!r, `${q.nom} touché à ${o.s.toFixed(1)}, ${o.d.toFixed(1)}`); } }
      if (Math.abs(o.s + o.dL - PEAGE.s) < 0.3) { const q = PEAGE.couloirs.findIndex((x) => Math.abs(x - o.d) < 0.5); assert.ok(q >= 0, `entre deux couloirs : ${o.d}`); couloirs.add(q); assert.ok(aire.bras[q].ouverture > 0.6, "bras touché"); }
      for (const q of aire.cones) { const dx = q.x - o.x, dz = q.z - o.z, av = Math.abs(dx * si - dz * co), la = Math.abs(dx * co + dz * si); assert.ok(av > o.dL || la > o.dl + 0.1, `cône à ${q.s} m, ${q.d} ; ${o.s} ${o.d}`); }
    }
    assert.ok(t.usagers.every((o) => !o.libre), `accrochage : ${t.usagers.filter((o) => o.libre).map((o) => `${o.s.toFixed(0)}/${o.d.toFixed(1)}`)}`);
    if (dernier > 19660) break;
  }
  assert.equal(couloirs.size, 3, `couloirs pris : ${[...couloirs]}`);
  aire.poserCones(false); assert.ok(t.usagers.every((o) => o.s > 19660), t.usagers.map((o) => o.s.toFixed(0)).join()); assert.ok(vmax < 20 && dansLaVoie > 1000, `${vmax}`); assert.equal(aire.fermes().some((o) => o.nom === "la barrière de chantier"), false);
});
test("circuit, circulation : passage fermé en cours de route, personne ne reste derrière les barrières de chantier", () => {
  const aire = carte.touriste!, j = joueur(1000, 60); let ferme = false; const t = new TraficCircuit({ points: c, mouille: () => false, cones: () => ferme, passage: () => true }); plateau(t, [["m4", 19240, 0.9], ["tribu", 19300, 0.2], ["gti", 19370, 0.6]], j);
  t.pas(0.01, j); ferme = true; aire.poserCones(true); t.pas(0.01, j); for (const o of t.usagers) assert.ok(o.s < 19060 || o.s > 19600, `${o.s}`); 
  // Un joueur accidenté là repart dans la voie d'accès, jamais sur le tronçon barré.
  for (const s of [19226, 19300, 19350, 19362, 19386]) { const [x, z] = aire.en(s, 1), q = aire.horsFermeture(x, z)!, r = aire.lire(q.x, q.z)!; assert.ok(r.d > 10 && !aire.obstacles.some((o) => testerObstacle({ x: q.x, z: q.z, cap: q.cap, vx: 0, vz: 0, w: 0, m: 1, I: 1, dl: 1, dL: 2.3 }, o)), `${s} : ${r.s} ${r.d}`); } assert.equal(aire.horsFermeture(...aire.en(18000, 0)), null);
  aire.poserCones(false);
});
test("circuit, circulation : sous la pluie, tout le monde lève le pied", () => { const a = creer().allure(type("gt3rs")), b = creer(0, false, true).allure(type("gt3rs")); assert.ok(b.l.lat < a.l.lat * 0.75 && b.l.frein < a.l.frein * 0.75); for (let i = 0; i < n; i += 97) assert.ok(b.ligne[i] <= a.ligne[i] + 1e-3); });

test("drapeaux : la piste seulement, pas la route qui la longe ou l'enjambe", () => {
  const n = 400, c = { pas: 2, demi: new Float32Array(n).fill(6), pentes: new Float32Array(n), points: Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, R = (n * 2) / (2 * Math.PI); return { x: R * Math.cos(a), z: R * Math.sin(a), y: 10, tx: -Math.sin(a), tz: Math.cos(a), s: i * 2, courbure: 1 / R, devers: 0 }; }) } as never, R = 800 / (2 * Math.PI);
  assert.ok(surPiste(c, R, 10.3, 0)); assert.ok(surPiste(c, R + 8, 10.3, 0), "vibreur et bas-côté"); assert.ok(!surPiste(c, R + 16, 10, 0), "route voisine"); assert.ok(!surPiste(c, R, 17, 0), "pont au-dessus");
});

test("circuit, circulation : le nez ne pivote jamais d'un coup, même en s'arrêtant", () => {
  const t = creer(1), j = joueur(6000, 0, 30); t.regler(24, j.x, j.z); const dt = 0.01; let s = 6000;
  for (let k = 0; k < 9000; k++) {
    s += 30 * dt; const p = c.points[Math.round(s / c.pas) % n]; j.x = p.x - p.tz * 2.6; j.z = p.z + p.tx * 2.6; j.cap = Math.atan2(p.tx, -p.tz);
    const avant = t.usagers.map((o) => ({ s: o.s, vit: o.vit })); t.pas(dt, j);
    t.usagers.forEach((o, q) => { if (!o.libre && !o.epave && Math.abs(o.s - avant[q].s) < 5 && o.vit < 3) assert.ok(Math.abs(o.w) < 2.5, `${TYPES[o.type].nom} : ${o.w.toFixed(1)} rad/s à ${o.vit.toFixed(1)} m/s, ${o.s.toFixed(0)} m`); });
  }
});

test("circuit, circulation : joueur reposé, personne ne disparaît, les plus proches se décalent, nul ne le percute", () => {
  for (const S of [3000, 9000, 18500]) {
    const d = c.demi[Math.round(S / c.pas) % n] - 1.7, j = joueur(S, d), t = creer(); plateau(t, [["m4", S + 1, 0.9], ["gti", S - 9, 0.6], ["swift", S - 70, 0.7], ["mx", S + 25, 0.5]], j);
    for (const o of t.usagers) o.vit = 35; const avant = t.usagers.map((o) => [o.x, o.z]); t.fairePlace(j.x, j.z, j.cap);
    t.usagers.forEach((o, k) => assert.ok(Math.hypot(o.x - avant[k][0], o.z - avant[k][1]) < 30, `${S} : ${k} envoyé ailleurs`)); let chocs = 0;
    for (let k = 0; k < 1500; k++) { t.pas(0.01, j); for (const o of t.usagers) { assert.equal(o.libre, 0); if (contactBoites(corpsDe(j), o)) chocs++; } }
    assert.equal(chocs, 0, `à ${S}`);
  }
});

test("circuit, circulation : un peloton se double sans s'accrocher, et personne n'attaque sans arrêt", () => {
  const t = creer(1), j = joueur(2000, 60); t.regler(24, j.x, j.z); let metres = 0, accidentes = 0, essais = 0; const avant: boolean[] = [], libres: boolean[] = [];
  for (let k = 0; k < 30000; k++) { const p = c.points[t.etats[0].i]; j.x = p.x - p.tz * 60; j.z = p.z + p.tx * 60; t.pas(0.02, j); t.usagers.forEach((o, q) => { if (o.libre > 0 && !libres[q]) accidentes++; libres[q] = o.libre > 0; if (o.libre) return; metres += o.vit * 0.02; const d = t.etats[q].ia.double > 0; if (d && !avant[q]) essais++; avant[q] = d; }); }
  const tours = metres / L; if (process.env.VOIR) console.log({ tours, accidentes, essais }); assert.ok(tours > 15); assert.ok(accidentes <= 6, `${accidentes} accidentés en ${tours.toFixed(0)} tours`); assert.ok(essais / tours < 16 && essais / tours > 2, `${(essais / tours).toFixed(1)} tentatives par tour`);
});
