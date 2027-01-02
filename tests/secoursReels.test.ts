// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { genererMonde, construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { ChronoCircuit, projeterCircuit } from "../src/chrono.ts";
import { ENTREE, cheminCircuit, cheminReseau, lieuCircuit, lieuReseau, postes } from "../src/secoursChemins.ts";
import { DELAI, delaiDepanneuse, gravite, intervenants, LIMITE, PRESENTES, SecoursReels, signaux } from "../src/secoursReels.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { TraficReseau } from "../src/trafic.ts";

const hasard = (g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647;
const d = genererMonde(42, "azur", "A"), DT = 1 / 20;
const joueur = (x: number, z: number, y: number): any => ({ x, z, y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" });
const temoin = (j: any) => ({ x: j.x, z: j.z, y: j.y, cap: j.cap, vx: 0, vz: 0, dl: 0.9, dL: 2.1 });
/** Accident sur une route de l'île : `n` voitures arrêtées, et la scène qui s'en occupe. */
function routier(nom: string, n: number, leger = false, usagers = 60) {
  const r = d.routes.find((q) => q.id === nom)!, t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r === r), S = r.points.at(-1)!.s * 0.45, p = r.points.find((q) => q.s >= S)!, j = joueur(p.x - p.tz * 22, p.z + p.tx * 22, p.y);
  t.erreurs = 1; t.secours = true; t.regler(usagers, p.x, p.z); const s = new SecoursReels(lieuReseau(t, d.garages, () => [], () => j, () => {}), 7);
  const es = t.usagers.filter((o: any) => o.dl < 1.05 && o.dL > 1.8 && o.dL < 2.7).slice(0, n);
  es.forEach((o: any, m: number) => { const e = t.etats[t.usagers.indexOf(o)], c = t.surRoute(idx, 1, S + m * 4.9, t.decalage(idx, 0) - m * 0.9); Object.assign(e, { route: idx, s: S + m * 4.9, engage: false, sommeil: 0 }); o.sens = 1; t.choisirSortie(o, e); Object.assign(o, { x: c.x, z: c.z, y: p.y, cap: c.cap + (leger ? 0.15 : 0.5 - m), vx: 0, vz: 0, w: 0, vit: 0, libre: 1, immobile: !leger, epave: 60, vol: undefined }); });
  const pas = () => { t.barrages = s.corps; t.sirenes = s.prioritaires.map((c) => c.corps); t.lignesSecours = s.lignes; t.pas(DT, j, () => 0); s.pas(DT, [temoin(j)]); };
  return { t, s, es, j, p, pas };
}

test("secours : gravité en trois paliers, et qui vient", () => {
  const e = { choc: 3, immobile: false, renverse: false, deuxRoues: false, travers: 0.1 };
  assert.equal(gravite(e), "leger"); assert.equal(gravite({ ...e, immobile: true }), "moyen"); assert.equal(gravite({ ...e, deuxRoues: true }), "moyen"); assert.equal(gravite({ ...e, renverse: true }), "lourd"); assert.equal(gravite({ ...e, choc: 25 }), "lourd");
  assert.deepEqual(intervenants("leger", { circuit: false, feu: false, epaves: 1 }, hasard(3)), []); assert.deepEqual(intervenants("moyen", { circuit: false, feu: false, epaves: 2 }, hasard(3)), ["depanneuse", "depanneuse"]);
  for (let g = 1; g < 60; g++) {
    const l = intervenants("lourd", { circuit: false, feu: g % 2 === 0, epaves: 2 }, hasard(g)); assert.ok(!(l.includes("pompiers") && l.includes("ambulance")), "pompiers ou ambulance, pas les deux"); if (g % 2 === 0) assert.ok(l.includes("pompiers"));
    const c = intervenants("lourd", { circuit: true, feu: true, epaves: 2 }, hasard(g)); assert.ok(!c.includes("police") && !c.includes("pompiers") && !c.includes("voirie"));
  }
});
test("secours : sirène en route vers l'accident seulement, feux orange muets pour la dépanneuse et la voirie", () => {
  for (const s of ["police", "pompiers", "ambulance"] as const) { assert.deepEqual(signaux(s, true, 20), { feux: "bleu", sirene: true }); assert.deepEqual(signaux(s, true, 0), { feux: "bleu", sirene: false }); assert.equal(signaux(s, false, 20).sirene, false); }
  for (const s of ["depanneuse", "voirie"] as const) assert.deepEqual(signaux(s, true, 20), { feux: "orange", sirene: false });
});
test("secours : la dépanneuse met deux à trois minutes, quelle que soit sa base", () => {
  const h = hasard(11); for (let k = 0; k < 400; k++) { const x = delaiDepanneuse(h() * 20000, h()); assert.ok(x >= DELAI[0] && x <= DELAI[1], `${x}`); }
});
test("secours : postes intermédiaires sur les seules boucles longues", () => {
  assert.equal(postes(2400, 500).length, 1); assert.equal(postes(3400, 100).length, 1);
  for (const L of [8200, 20800]) { const p = postes(L, 300); assert.ok(p.length > 1 && L / p.length <= 2700 && p[0] === 300 && p.every((x) => x >= 0 && x < L)); }
});
test("secours : un accrochage léger se range et repart sans personne", () => {
  const q = routier("vallee-no-a1", 1, true), o = q.es[0]; let camion = false, t = 0; while (o.libre && t < 90) { q.pas(); camion ||= q.s.camions.length > 0; t += DT; }
  assert.ok(t > 8 && t < 60, `reparti après ${t.toFixed(0)} s`); assert.equal(camion, false); for (let k = 0; k < 5 / DT; k++) q.pas(); assert.ok(!o.suivi);
  // Un autre accident, entre d'autres conducteurs, ouvre sa propre scène : aucune ne doit plus tenir celui-ci.
  assert.ok(!q.s.scenes.some((sc) => sc.dossiers.some((x) => x.o === o)), "la scène de l'accrochage est close");
});
for (const [nom, n] of [["ville2-o", 1], ["vallee-no-a1", 2]] as const) test(`secours : ${n} épave${n > 1 ? "s" : ""} enlevée${n > 1 ? "s" : ""} par la route, personne n'est bloqué pour de bon (${nom})`, () => {
  const q = routier(nom, n); let t = 0, presents = 0, pire = 0, vu = false; const arret = new Map<number, number>();
  // Un autre accident, plus tard et ailleurs, ouvre sa propre scène : seule la nôtre compte.
  let notre: unknown = null; while (t < 400 && (t < 4 || q.s.scenes.includes(notre as never))) {
    q.pas(); t += DT; notre ??= q.s.scenes[0] ?? null; presents = Math.max(presents, q.s.camions.filter((c) => c.etat !== "repart" && c.service === "depanneuse").length); if (q.s.scenes[0]?.triangle) vu = true;
    if (t < 110) for (const o of q.es) assert.ok(o.libre > 0, "l'épave attend sa dépanneuse");
    // Elle recule et charge en pleine voie : personne ne doit pouvoir se glisser à côté.
    if (q.s.camions.some((c) => c.posee && c.service === "depanneuse" && ["recule", "plateau", "treuil", "arrime"].includes(c.etat))) assert.ok(new Set(q.s.lignes.map((l) => l.sens)).size === 2, "circulation arrêtée dans les deux sens pendant la manœuvre");
    for (const c of q.s.posees) if (c.depuis < 0.1 && c.etat === "route") assert.ok(Math.hypot(c.corps.x - q.j.x, c.corps.z - q.j.z) > 120, "apparue sous les yeux du joueur");
    q.t.usagers.forEach((o: any, i: number) => { if (o.libre || Math.hypot(o.x - q.p.x, o.z - q.p.z) > 120) { arret.delete(i); return; } const m = o.vit < 0.4 ? (arret.get(i) ?? 0) + DT : 0; arret.set(i, m); pire = Math.max(pire, m); });
  }
  console.log(`${nom} : enlevé en ${t.toFixed(0)} s, arrêt le plus long ${pire.toFixed(0)} s`);
  assert.ok(vu, "triangle posé"); assert.ok(t > 120 && t < 330, `${t.toFixed(0)} s`); assert.ok(presents <= PRESENTES && presents === n); assert.ok(pire < 200, `bloqué ${pire.toFixed(0)} s`);
});
test("secours : joueur parti, l'horloge seule avance ; revenu, il retrouve la bonne étape ; à plus de 5 km, tout est nettoyé", () => {
  const q = routier("ville2-o", 1), ici = { ...temoin(q.j) }, suivre = (s: number, ecart: number) => { for (let k = 0; k < s / DT; k++) q.s.pas(DT, [{ ...ici, x: ici.x + ecart }]); };
  q.es[0].libre = 3; suivre(20, 0); assert.equal(q.s.scenes.length, 1); suivre(60, 2500); assert.equal(q.s.posees.length, 0); assert.equal(q.s.scenes.length, 1); assert.ok(q.s.scenes[0].horloge > 78);
  const c = q.s.camions[0]; while (q.s.scenes[0].horloge < c.echeance + 8) suivre(1, 2500); assert.equal(c.posee, false); assert.ok(c.etat === "treuil" || c.etat === "plateau", c.etat); suivre(0.2, 0); assert.equal(c.posee, true); assert.ok(q.es[0].suivi);
  suivre(0.1, 6000); assert.equal(q.s.scenes.length, 0); assert.equal(q.s.camions.length, 0); assert.ok(!q.es[0].suivi && !q.es[0].porte);
});
test("secours : option décochée, chaque épave retrouve la règle ordinaire", () => {
  const q = routier("ville2-o", 1); for (let k = 0; k < 10 / DT; k++) q.pas(); assert.ok(q.es[0].suivi); q.s.arreter(); q.t.secours = false; assert.ok(!q.es[0].suivi); assert.equal(q.s.corps.length, 0);
  const o = q.es[0]; let t = 0; q.t.barrages = []; while (o.libre && t < 200) { q.t.pas(DT, { ...q.j, x: q.j.x + 400 }, () => 0); t += DT; } assert.ok(t < 130, `${t.toFixed(0)} s`);
});
test("secours : un chemin continu depuis la base la plus proche, sans demi-tour", () => {
  const t = new TraficReseau(d.routes, d.noeuds); t.regler(40, d.garages[0].x, d.garages[0].z); let vus = 0;
  for (const o of t.usagers) { const c = cheminReseau(t, o, d.garages); if (!c) continue; vus++; for (let i = 1; i < c.pts.length; i++) { const a = c.pts[i - 1], b = c.pts[i]; assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 4.5 && b.s > a.s, "chemin coupé"); assert.ok(Math.abs(Math.atan2(Math.sin(b.cap - a.cap), Math.cos(b.cap - a.cap))) < 1.2, "demi-tour"); } }
  assert.ok(vus > 15, `${vus} chemins`);
});

const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/rouvraie", async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false), c = carte.circuit!.points, n = c.points.length;
function piste(gene = false) {
  const i = Math.round(700 / c.pas) % n, P = c.points[i], e = c.demi[i] + 12, j = joueur(P.x - P.tz * e, P.z + P.tx * e, P.y), t = new TraficCircuit({ points: c, mouille: () => false }), st = carte.departs.find((q) => q.id === "stands") ?? carte.departs[0]; let nets = 0; t.erreurs = 1; t.secours = true; t.regler(16, j.x, j.z);
  const s = new SecoursReels(lieuCircuit(t, c, projeterCircuit(c, st.x, st.z).s, () => [], () => { nets++; }), 7), o = t.usagers.find((u) => u.dl > 0.7 && u.dL < 2.7)!, k = t.usagers.indexOf(o);
  Object.assign(o, { x: P.x, z: P.z, y: P.y, cap: Math.atan2(P.tx, -P.tz) + 0.6, vx: 0, vz: 0, w: 0, vit: 0, libre: 1, immobile: true }); t.etats[k].i = i; o.s = P.s; o.d = 0;
  // Joueur garé en travers de la piste, devant l'épave.
  const g = c.points[(i - 20 + n) % n], tem = gene ? { x: g.x, z: g.z, y: g.y, cap: Math.atan2(g.tx, -g.tz) + Math.PI / 2, vx: 0, vz: 0, dl: 2, dL: 5 } : temoin(j);
  return { t, s, o, j, tem, nets: () => nets, pas: (dt = DT) => { t.pas(dt, j, () => 0, s.corps); s.pas(dt, [tem]); } };
}
test("secours : sur circuit, la dépanneuse arrive en une minute environ, enlève l'épave et nettoie", () => {
  const q = piste(); let t = 0, vue = 0; while (t < 500 && (t < 4 || q.s.scenes.length)) { q.pas(); t += DT; if (!vue && q.s.camions.some((c) => c.posee && c.etat !== "route")) vue = t; } assert.ok(vue > 40 && vue < 110, `sur place en ${vue.toFixed(0)} s`); assert.ok(t > 80 && t < 260, `${t.toFixed(0)} s`); assert.ok(q.nets() >= 1); assert.ok(!q.o.porte);
});
test("secours : sur circuit, tout est nettoyé d'office au bout de dix minutes, sans relance par un nouveau choc", () => {
  const q = piste(true); q.o.libre = 3; const avant = { ...q.tem }; let t = 0, second = false; while (t < 700 && (t < 4 || q.s.scenes.length)) {
    q.s.pas(DT, [q.tem]); t += DT;
    if (t > 400 && !second) { second = true; const o = q.t.usagers.find((u) => !u.libre && u.dL < 2.7)!; Object.assign(o, { x: q.o.x + 3, z: q.o.z + 3, y: q.o.y, vx: 0, vz: 0, w: 0, vit: 0, libre: 3, immobile: true }); }
    q.o.choc = 20; // on continue de taper dedans
  }
  assert.ok(Math.abs(t - LIMITE) < 5, `${t.toFixed(0)} s`); assert.equal(q.s.camions.length, 0); assert.equal(q.t.usagers.filter((u) => u.suivi || u.porte).length, 0); assert.ok(q.nets() >= 1); assert.deepEqual(q.tem, avant, "le véhicule du joueur n'a pas bougé");
});
test("secours : sur circuit, toutes les voies d'accès servent, et la dépanneuse entre hors de vue à un kilomètre au plus", () => {
  assert.deepEqual(postes(20800, 300, [1500, 3100, 9000]), [300, 1500, 3100, 9000]); assert.equal(postes(2400, 300, [900]).length, 1);
  for (let k = 0; k < n; k += 60) { const p = c.points[k], q = cheminCircuit(c, p.x, p.z, 300); assert.ok(q.s > 850 && q.s <= ENTREE + 60, `${q.s}`); }
  const q = piste(); let t = 0, pose = false; while (t < 200 && !pose) { q.pas(); t += DT; const d = q.s.camions.find((c) => c.posee); if (d) { pose = true; assert.ok(Math.hypot(d.corps.x - q.j.x, d.corps.z - q.j.z) > 119, "sous les yeux du joueur"); for (const o of q.t.usagers) if (o !== q.o && !o.libre) assert.ok(Math.hypot(o.x - d.corps.x, o.z - d.corps.z) > 14, "sur un pilote"); } }
  assert.ok(pose);
});
test("secours : sur circuit, s'éloigner ne nettoie rien", () => {
  const q = piste(); for (let k = 0; k < 5 / DT; k++) q.pas(); for (let k = 0; k < 30 / DT; k++) q.s.pas(DT, [{ ...q.tem, x: q.tem.x + 9000 }]); assert.equal(q.s.scenes.length, 1); assert.ok(q.o.suivi);
});
test("secours : un tour sous drapeau jaune compte et garde la mention, le suivant non", () => {
  const t = new ChronoCircuit({ id: "x", longueur: 1000, ligne: 0, secteurs: [500] }), tours: any[] = []; for (let s = 990, k = 0; k < 2200 / 5; k++, s += 5) { if (k === 60) t.signalerJaune(); for (const e of t.avancer(0.1, s % 1000, -2, 20, "v", "2026-01-01")) if (e.genre === "tour") tours.push(e.tour); }
  assert.equal(tours.length, 2); assert.equal(tours[0].jaune, true); assert.equal(tours[1].jaune, undefined);
});
test("secours : une voiture percutée à pleine allure est prise en charge où sa glissade l'a menée", () => {
  const nom = d.routes.find((r) => r.id === "a1-port") ? "a1-port" : d.routes.find((r) => r.voies === 4)!.id, m = routier(nom, 1, false, 30), o = m.es[0], e = m.t.etats[m.t.usagers.indexOf(o)], x0 = o.x, z0 = o.z;
  // L'abscisse de la circulation reste celle du choc ; la voiture, elle, a filé cent soixante mètres plus loin.
  const c = m.t.surRoute(e.route, 1, e.s + 160, m.t.decalage(e.route, 0)); Object.assign(o, { x: c.x, z: c.z, cap: c.cap + 0.6, choc: 16, libre: 2 });
  for (let t = 0; t < 9; t += DT) m.pas();
  assert.ok(o.suivi, "refusée par les secours"); assert.equal(m.s.scenes.length, 1); const s = m.s.scenes[0], p = s.chemin.pts.reduce((a: any, b: any) => (Math.abs(b.s - s.chemin.s) < Math.abs(a.s - s.chemin.s) ? b : a));
  assert.ok(Math.hypot(p.x - o.x, p.z - o.z) < 12 && Math.hypot(x0 - o.x, z0 - o.z) > 120); assert.ok(m.s.signales.length === 1, "pas de triangle sur la carte");
});
test("secours : la qualité d'image change juste après le choc, l'accident reste et les secours continuent", () => {
  const { t, s, es, j, pas } = routier("corniche-est", 2, false, 30); for (let k = 0; k < 12; k += DT) pas(); assert.equal(s.scenes.length, 1);
  t.regler(18, j.x, j.z, true); assert.equal(t.usagers.length, 18); assert.equal(t.etats.length, 18); for (const o of es) assert.ok(t.usagers.includes(o), "accidenté effacé");
  for (let k = 0; k < 3; k += DT) pas(); assert.equal(s.scenes.length, 1); assert.equal(s.scenes[0].dossiers.length, 2);
  t.regler(18, j.x, j.z); assert.ok(!t.usagers.includes(es[0]), "une remise à neuf voulue efface tout");
});
