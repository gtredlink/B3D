// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Accident lourd : qui vient, dans quel ordre, et la route qui rouvre. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { lieuCircuit, lieuReseau } from "../src/secoursChemins.ts";
import { COTES, DELAIS, delaiService, type Engin, intervenants, type Lieu, LIMITE, PLAFOND, SecoursReels, type Service, SURSIS } from "../src/secoursReels.ts";
import { TraficReseau } from "../src/trafic.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { parcPolice } from "../src/voituresPolice.ts";
import { VOITURES_SECOURS } from "../src/voituresSecours.ts";

const hasard = (g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647, d = genererMonde(42, "azur", "A"), DT = 1 / 20;
/** `n` voitures violemment accidentées sur cette route, et tout ce qu'il faut pour suivre la scène. */
function lourd(nom: string, n: number, usagers = 40, plus: Pick<Lieu, "base" | "fuite" | "tenu"> = {}, large = 0.9) {
  const r = d.routes.find((q) => q.id === nom)!, t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r === r), S = r.points.at(-1)!.s * 0.45, p = r.points.find((q) => q.s >= S)!, j: any = { x: p.x - p.tz * 25, z: p.z + p.tx * 25, y: p.y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" };
  let nets = 0; t.erreurs = 1; t.secours = true; t.regler(usagers, p.x, p.z); const s = new SecoursReels(lieuReseau(t, d.garages, () => [], () => j, () => { nets++; }, plus), 7), tem = { x: j.x, z: j.z, y: j.y, cap: 0, vx: 0, vz: 0, dl: 0.9, dL: 2.1 };
  const es = t.usagers.filter((o: any) => o.dl < 1.05 && o.dL > 1.8 && o.dL < 2.7).slice(0, n);
  es.forEach((o: any, m: number) => { const e = t.etats[t.usagers.indexOf(o)], c = t.surRoute(idx, 1, S + m * 4.9, t.decalage(idx, 0) - m * large); Object.assign(e, { route: idx, s: S + m * 4.9, engage: false, sommeil: 0 }); o.sens = 1; t.choisirSortie(o, e); Object.assign(o, { x: c.x, z: c.z, y: p.y, cap: c.cap + 0.5 - m, vx: 0, vz: 0, w: 0, vit: 0, libre: 1, immobile: true, epave: 60, vol: undefined, choc: 20 }); });
  const pas = () => { t.barrages = s.corps; t.sirenes = s.prioritaires.map((c) => c.corps); t.lignesSecours = s.lignes; t.pas(DT, j, () => 0); s.pas(DT, [tem]); };
  return { t, s, es, j, p, tem, pas, nets: () => nets };
}
/** Déroule la scène entière et note quand chacun arrive, part et disparaît. */
function derouler(q: ReturnType<typeof lourd>, max = 420) {
  const arrive = new Map<Engin, number>(), part = new Map<Engin, number>(), vus = new Set<Engin>(); let t = 0, presents = 0, cones = 0, triangle = false, pire = 0; const arret = new Map<number, number>(); let sienne: unknown = null; // un second accident, plus loin, a ses propres secours
  while (t < max && (t < 4 || q.s.scenes.length)) {
    q.pas(); t += DT; sienne ??= q.s.scenes[0] ?? null; presents = Math.max(presents, q.s.camions.length); cones = Math.max(cones, q.s.scenes[0]?.cones.length ?? 0); triangle ||= Boolean(q.s.scenes[0]?.triangle);
    for (const c of q.s.camions) { if (c.posee && !vus.has(c)) { vus.add(c); assert.ok(Math.hypot(c.corps.x - q.j.x, c.corps.z - q.j.z) > 120, `${c.service} apparu sous les yeux du joueur`); } if (c.scene !== sienne) continue; if (c.etat !== "route" && !arrive.has(c)) arrive.set(c, t); if (c.etat === "repart" && !part.has(c)) part.set(c, t); }
    for (const c of q.s.sirenes) assert.ok(c.etat === "route" && c.attente < 2.5 && c.arret - c.s > 25 && c.service !== "depanneuse" && c.service !== "voirie" && c.service !== "patrouille", `sirène de ${c.service} (${c.etat})`);
    q.t.usagers.forEach((o: any, i: number) => { if (o.libre || Math.hypot(o.x - q.p.x, o.z - q.p.z) > 120) { arret.delete(i); return; } const m = o.vit < 0.4 ? (arret.get(i) ?? 0) + DT : 0; arret.set(i, m); pire = Math.max(pire, m); });
  }
  const quand = (s: Service, m = arrive) => [...m].filter(([c]) => c.service === s).map(([, x]) => x); return { t, arrive: quand, part: (s: Service) => quand(s, part), presents, cones, triangle, pire };
}

test("accident lourd : pompiers ou ambulance, deux polices dès trois impliqués, la voirie ferme la marche ; l'autoroute a sa patrouille", () => {
  for (let g = 1; g < 80; g++) {
    const o = (x: object) => intervenants("lourd", { circuit: false, feu: false, epaves: 1, ...x }, hasard(g)), n = (l: readonly Service[], s: Service) => l.filter((q) => q === s).length;
    for (const epaves of [1, 2, 3, 5]) { const l = o({ epaves }); assert.equal(n(l, "police"), epaves >= 3 ? 2 : 1); assert.equal(n(l, "pompiers") + n(l, "ambulance"), 1); assert.equal(l.at(-1), "voirie"); assert.equal(n(l, "patrouille"), 0); }
    assert.equal(n(o({ feu: true }), "pompiers"), 1, "feu ou essence : les pompiers");
    const a = o({ autoroute: true }); assert.equal(a[0], "patrouille"); assert.equal(n(a, "voirie"), 0, "la patrouille nettoie elle-même");
    const m = intervenants("moyen", { circuit: false, feu: false, epaves: 1, autoroute: true }, hasard(g)); assert.deepEqual([...m].sort(), ["depanneuse", "patrouille"]);
  }
});
test("accident lourd : délais de chaque service, proches ou lointains", () => {
  const h = hasard(5); for (const q of Object.keys(DELAIS) as (keyof typeof DELAIS)[]) for (let k = 0; k < 200; k++) { const x = delaiService(q, h() * 15000, h()); assert.ok(x >= DELAIS[q][0] && x <= DELAIS[q][1], `${q} ${x}`); }
  assert.deepEqual([...DELAIS.police], [45, 90]); assert.deepEqual([...DELAIS.pompiers], [60, 120]); assert.deepEqual([...DELAIS.ambulance], [60, 120]);
});
test("accident lourd : le corps heurté a la taille du véhicule montré", () => {
  const f = (id: string) => VOITURES_SECOURS.find((v) => v.id === id)!; for (const [q, v] of [["ambulance", f("ambulance")], ["pompiers", f("fpt")], ["police", parcPolice().suv]] as const) { assert.ok(Math.abs(COTES[q].L - v.longueur) < 0.15, `${q} ${v.longueur} m`); assert.ok(Math.abs(COTES[q].l - v.largeur) < 0.15, `${q} ${v.largeur} m de large`); }
});
test("accident lourd : sur route, chacun vient à son tour, quatre au plus, et la route rouvre", () => {
  const q = lourd("ville2-o", 1), r = derouler(q), soins = [...r.arrive("pompiers"), ...r.arrive("ambulance")];
  console.log(`police ${r.arrive("police").map(Math.round)} s, soins ${soins.map(Math.round)} s, dépanneuse ${r.arrive("depanneuse").map(Math.round)} s, voirie ${r.arrive("voirie").map(Math.round)} s, route rendue en ${r.t.toFixed(0)} s, arrêt le plus long ${r.pire.toFixed(0)} s`);
  assert.equal(r.arrive("police").length, 1); assert.equal(soins.length, 1); assert.equal(r.arrive("depanneuse").length, 1); assert.equal(r.arrive("voirie").length, 1);
  assert.ok(r.arrive("police")[0] >= 40 && r.arrive("police")[0] < 115, "police"); assert.ok(soins[0] < 150, "soins"); assert.ok(r.arrive("depanneuse")[0] > 110 && r.arrive("depanneuse")[0] < 215, "dépanneuse");
  assert.ok(r.arrive("voirie")[0] > r.part("depanneuse")[0], "la voirie passe une fois l'épave partie"); assert.ok(r.part("police")[0] >= r.arrive("voirie")[0] - 0.1, "la police attend la voirie");
  assert.ok(r.presents <= PLAFOND, `${r.presents} véhicules`); assert.ok(r.cones > 0, "cônes posés"); assert.ok(r.t < 360, `${r.t.toFixed(0)} s`); assert.ok(q.nets() >= 1, "chaussée nettoyée"); assert.ok(r.pire < 200, `bloqué ${r.pire.toFixed(0)} s`);
});
test("accident lourd : image allégée, trois véhicules au plus ; joueur déjà en mission, personne en double ; essence, les pompiers", () => {
  const q = lourd("ville2-o", 2, 30, { tenu: (s) => s === "pompiers", fuite: () => true }); q.s.plafond = 3; let n = 0; const vus = new Set<Service>(); for (let t = 0; t < 130; t += DT) { q.pas(); n = Math.max(n, q.s.camions.length); for (const c of q.s.camions) vus.add(c.service); }
  assert.ok(n <= 3 && n > 1, `${n}`); assert.ok(!vus.has("pompiers") && !vus.has("ambulance"), [...vus].join()); assert.equal(q.s.scenes[0].soins, "pompiers");
});
test("accident lourd : route de col barrée d'un bord à l'autre, les épaves sont tirées sur le côté et toutes emportées, sans bond", () => {
  const q = lourd("col-est-haut", 3, 20, {}, 1.9), emportees = new Set<unknown>(), avant = q.es.map((o: any) => ({ x: o.x, z: o.z })); let t = 0, fin = 0;
  for (; t < 330 && !fin; t += DT) {
    q.pas(); q.es.forEach((o: any, i: number) => { if (o.porte) emportees.add(o); else if (!emportees.has(o) && o.suivi) { assert.ok(Math.hypot(o.x - avant[i].x, o.z - avant[i].z) < 0.06, "une épave a bondi"); avant[i] = { x: o.x, z: o.z }; } });
    if (t > 5 && emportees.size === 3 && q.es.every((o: any) => o.porte || !o.suivi)) fin = t;
  }
  assert.equal(emportees.size, 3, `${emportees.size} épaves emportées sur 3`); assert.ok(fin > 0 && fin < 320, `${fin} s`);
});
test("accident lourd : rien ne reste au-delà de dix minutes, même si personne n'a pu passer", () => {
  const q = lourd("ville2-o", 1, 20), coince = { ...q.tem }; q.es[0].libre = 3; q.s.pas(0.3, [coince]); const c = q.s.scenes[0].chemin, k = c.pts.findIndex((p) => p.s > c.s - 30), P = c.pts[k], mur = { x: P.x, z: P.z, y: P.y, cap: P.cap + Math.PI / 2, vx: 0, vz: 0, dl: 2, dL: 6 }; let t = 0;
  while (t < 800 && (q.s.scenes.length || q.s.camions.length)) { q.s.pas(DT, [mur]); t += DT; } assert.ok(t <= LIMITE + SURSIS + 2, `${t.toFixed(0)} s`); assert.equal(q.s.camions.length, 0); assert.ok(!q.es[0].suivi && !q.es[0].porte);
});
test("accident lourd sur autoroute : la patrouille arrive la première, protège, nettoie et part la dernière ; ni voirie ni triangle, et la voie libre continue de couler", () => {
  const q = lourd("a1-nord-est", 1, 50, { base: (s) => (s === "patrouille" ? 900 : undefined) }), r = derouler(q), soins = [...r.arrive("pompiers"), ...r.arrive("ambulance")], p = r.arrive("patrouille");
  console.log(`autoroute : patrouille ${p.map(Math.round)} s, police ${r.arrive("police").map(Math.round)} s, soins ${soins.map(Math.round)} s, dépanneuse ${r.arrive("depanneuse").map(Math.round)} s, route rendue en ${r.t.toFixed(0)} s, arrêt le plus long ${r.pire.toFixed(0)} s`);
  assert.equal(p.length, 1); assert.ok(p[0] < 75, `${p[0]} s`); for (const x of [...r.arrive("police"), ...soins, ...r.arrive("depanneuse")]) assert.ok(x > p[0], "la patrouille d'abord"); for (const s of ["police", "pompiers", "ambulance", "depanneuse"] as const) for (const x of r.part(s)) assert.ok(r.part("patrouille")[0] >= x, `${s} part avant la patrouille`);
  assert.equal(r.arrive("voirie").length, 0); assert.equal(r.triangle, false); assert.ok(r.cones > 7, `${r.cones} cônes`); assert.ok(r.presents <= PLAFOND); assert.ok(q.nets() >= 1); assert.ok(r.t < 360, `${r.t.toFixed(0)} s`); assert.ok(r.pire < 230, `bloqué ${r.pire.toFixed(0)} s`);
});
test("sirène qui arrive de derrière : chacun serre à droite et ralentit ; sans elle, personne ne bouge", () => {
  const r = d.routes.find((q) => q.id === "vallee-no-a1")!, rouler = (avec: boolean) => {
    const t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r === r), S = r.points.at(-1)!.s * 0.35, p = r.points.find((q) => q.s >= S)!, j: any = { x: p.x + 300, z: p.z + 300, y: p.y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" };
    t.erreurs = 0; t.regler(1, p.x, p.z); const o = t.usagers[0], e = t.etats[0], c = t.surRoute(idx, 1, S, t.decalage(idx, 0)); Object.assign(e, { route: idx, s: S, engage: false, sommeil: 0 }); o.sens = 1; t.choisirSortie(o, e); Object.assign(o, { x: c.x, z: c.z, y: p.y, cap: c.cap, vit: 15, vx: Math.sin(c.cap) * 15, vz: -Math.cos(c.cap) * 15, libre: 0 });
    const a: any = { x: 0, z: 0, y: p.y, cap: 0, vit: 18, vx: 0, vz: 0, dl: 1, dL: 2.8, secours: true }, avant = o.d; let s = S - 60, ecart = 0, lent = 99;
    for (let k = 0; k < 4 / DT; k++) { s += 18 * DT; const q = t.surRoute(idx, 1, s, t.decalage(idx, 0)); Object.assign(a, { x: q.x, z: q.z, cap: q.cap, vx: Math.sin(q.cap) * 18, vz: -Math.cos(q.cap) * 18 }); t.sirenes = avec ? [a] : []; t.pas(DT, j, () => 0); ecart = Math.max(ecart, o.d - avant); lent = Math.min(lent, o.vit); } return { ecart, lent };
  }, avec = rouler(true), sans = rouler(false);
  assert.ok(avec.ecart > 1.2, `${avec.ecart.toFixed(2)} m`); assert.ok(avec.lent < 9, `${avec.lent.toFixed(1)} m/s`); assert.ok(sans.ecart < 0.3 && sans.lent > 12, `${sans.ecart.toFixed(2)} m ${sans.lent.toFixed(1)}`);
});

const piste = construireCarteMonde(await telechargerCarteReelle("public/cartes/rouvraie", async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false), c = piste.circuit!.points;
/** Très violent sur circuit : `n` voitures détruites, le joueur garé hors de la piste. */
function surCircuit(nb: number, choc = 30) {
  const i = Math.round(c.points.length * 0.4), P = c.points[i], e = c.demi[i] + 8, j: any = { x: P.x - P.tz * e, z: P.z + P.tx * e, y: P.y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" }, tem = { x: j.x, z: j.z, y: j.y, cap: 0, vx: 0, vz: 0, dl: 0.9, dL: 2.1 };
  const t = new TraficCircuit({ points: c, mouille: () => false } as any) as any; t.erreurs = 0; t.secours = true; t.regler(6, j.x, j.z); let nets = 0; const st = piste.departs.find((q) => q.id === "stands") ?? piste.departs[0], s = new SecoursReels(lieuCircuit(t, c, projeterCircuit(c, st.x, st.z).s, () => [], () => { nets++; }), 7);
  const es = t.usagers.filter((u: any) => u.dl > 0.7 && u.dL < 2.7).slice(0, nb); es.forEach((o: any, m: number) => { const Q = c.points[(i + Math.round((m * 6) / c.pas)) % c.points.length]; Object.assign(o, { x: Q.x, z: Q.z, y: Q.y, cap: Math.atan2(Q.tx, -Q.tz) + 0.6, vx: 0, vz: 0, w: 0, vit: 0, libre: 1, immobile: true, choc }); t.etats[t.usagers.indexOf(o)].i = i; o.s = Q.s; o.d = 0; });
  return { s, es, j, nets: () => nets, pas: () => { t.pas(DT, j, () => 0, s.corps); s.pas(DT, [tem]); } };
}
for (const nb of [1, 2]) test(`accident lourd sur circuit : ${nb} ambulance${nb > 1 ? "s" : ""} pour ${nb} voiture${nb > 1 ? "s" : ""}, jamais de police ni de pompiers, et la dépanneuse nettoie`, () => {
  const q = surCircuit(nb), vus = new Map<Engin, number>(), poses = new Set<Engin>(); let t = 0, presents = 0; while (t < 500 && (t < 4 || q.s.scenes.length)) { q.pas(); t += DT; presents = Math.max(presents, q.s.camions.length); assert.equal(q.s.lignes.length, 0); assert.equal(q.s.prioritaires.length, 0); for (const k of q.s.camions) { if (k.posee && !poses.has(k)) assert.ok(Math.hypot(k.corps.x - q.j.x, k.corps.z - q.j.z) > 119, "sous les yeux du joueur"); if (k.posee) poses.add(k); if (k.etat !== "route" && !vus.has(k)) vus.set(k, t); } }
  const quand = (x: Service) => [...vus].filter(([k]) => k.service === x).map(([, v]) => Math.round(v)); console.log(`circuit, ${nb} : ambulance ${quand("ambulance")} s, dépanneuse ${quand("depanneuse")} s, piste rendue en ${t.toFixed(0)} s`);
  assert.equal(quand("ambulance").length, nb); assert.equal(quand("depanneuse").length, nb); for (const x of ["police", "pompiers", "voirie", "patrouille"] as const) assert.equal(quand(x).length, 0, x);
  assert.ok(quand("ambulance")[0] < 120); assert.ok(presents <= PLAFOND); assert.ok(t < 400, `${t.toFixed(0)} s`); assert.ok(q.nets() >= 1);
});
test("accident moyen sur circuit : la dépanneuse seule", () => { const q = surCircuit(1, 8); for (let t = 0; t < 20; t += DT) q.pas(); assert.deepEqual(q.s.camions.map((k) => k.service), ["depanneuse"]); });
test("joueur hospitalisé : les agents d'abord, puis un seul encart, et seulement en carrière avec les secours réels", () => {
  const m = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8"), f = m.slice(m.indexOf("function proposerDepannage(")), ordre = ["police.patrouille.interpeller(v)", "depannerCircuit(appel)", "return hospitaliser(l[0])", "const courts ="].map((x) => f.indexOf(x.replace("const courts =", "courts = tous")));
  assert.ok(ordre.every((x, i) => x > 0 && (!i || x > ordre[i - 1])), ordre.join()); assert.ok(m.includes("const hospitalise = () => blesse && enCarriere() && scenes !== null;")); assert.ok(m.includes("secoursReels && !multi.actif"), "sans effet à plusieurs");
});
