// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** La région posée autour du circuit : même circuit, routes reliées, aucun croisement à niveau, aucun trou ni marche au raccord. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { testerObstacle } from "../src/chocs.ts";
import { lireTrace } from "../src/carte/circuit.ts";
import { VOITURES } from "../src/voitures.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { etapesTuile, origineDe, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { lireDossier, livree, serviceRegion } from "../src/carte/region/paquet.ts";
import { fichierDe, ouvrirPaquet } from "../src/carte/region/paquetsTuiles.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { RegistreLieux } from "../src/carte/explo/registreLieux.ts";
import { deplier, type ApercuRegion } from "../src/carte/region/apercu.ts";
import { empreinte, taire } from "../src/carte/region/noms.ts";
import { ANCRE, poseDe, poserTrace } from "../src/carte/region/pose.ts";
import { CarteRegion, Region } from "../src/carte/region/region.ts";

const lire = async (c: string): Promise<any> => (c.endsWith(".bin") ? new Uint8Array(fs.readFileSync(c)) : JSON.parse(fs.readFileSync(c, "utf8"))), DOSSIER = "public/cartes/eifel-region", CIRCUIT = "public/cartes/eifel";
const dossier = await lireDossier(DOSSIER, CIRCUIT, lire), origine = origineDe(ANCRE.e, ANCRE.n), region = new Region(dossier, origine, () => false), carte = new CarteRegion(region, origine), q = poseDe(origine);
const { e0, n0 } = dossier.index.rect, lues = new Map<string, TuileReelle>(), piste = region.donnees.reel!.circuit.points, km = (l: number[], a: number) => [Math.floor(Math.min(...l) / 1000) - a, Math.floor(Math.max(...l) / 1000) + a];
// Les tuiles que touche le circuit, et leurs voisines : le reste de la région est vu par `paquetsRegion.test.ts`.
const [ea, eb] = km(piste.map((p) => p.x + origine.e), 1), [na, nb] = km(piste.map((p) => origine.n - p.z), 1), ouverts = new Map<string, Map<string, TuileReelle>>(); for (let e = ea; e <= eb; e++) for (let n = na; n <= nb; n++) { const f = fichierDe(dossier.index, `${e}_${n}`)!; if (!ouverts.has(f)) ouverts.set(f, await ouvrirPaquet(await lire(`${DOSSIER}/${f}`))); lues.set(`${e}_${n}`, region.nommer(ouverts.get(f)!.get(`${e}_${n}`)!, `${e}_${n}`)); }
for (const cle of lues.keys()) { if (!voisinesDe(cle).every((k) => lues.has(k))) continue; const g = etapesTuile(cle, origine, lues, () => false, (d) => region.retoucher(d)); let r = g.next(); while (!r.done) r = g.next(); carte.ajouter(cle, r.value.donnees, r.value.carte); }
const P = piste, publiques = carte.routes.filter((r) => !r.piste), couvert = (x: number, z: number) => carte.sous(x, z) !== undefined;

test("région : le circuit posé garde ses longueurs, ses largeurs, ses altitudes et ses dévers", () => {
  const trace = dossier.circuit.trace, a = lireTrace(trace), b = lireTrace(poserTrace(trace, q)); assert.equal(a.points.length, b.points.length); assert.deepEqual(a.demi, b.demi);
  a.points.forEach((p, i) => { const o = b.points[i], [x, z] = q.vers(p.x, p.z); assert.ok(Math.hypot(o.x - x, o.z - z) < 0.01 && o.y === p.y && o.devers === p.devers && Math.abs(o.s - p.s) < 0.05 && Math.abs(o.courbure - p.courbure) < 1e-5, `point ${i}`); });
  const [x, z] = q.depuis(...q.vers(1234, -987)); assert.ok(Math.hypot(x - 1234, z + 987) < 1e-6);
});
test("région : sur la piste et ses accotements, le sol est celui du circuit seul", () => {
  for (let i = 0; i < P.length; i += 7) for (const d of [-9, -4, 0, 4, 9]) { const p = P[i], x = p.x - p.tz * d, z = p.z + p.tx * d; if (region.dessous(x, z) || publiques.some((r) => r.points.some((o) => Math.hypot(o.x - x, o.z - z) < 12))) continue; assert.equal(carte.hauteurSol(x, z, p.y + 0.3), region.circuit.hauteurSol(x, z, p.y + 0.3), `s ${p.s.toFixed(0)} d ${d}`); }
});
test("région : aucune route publique ne coupe la piste à niveau", () => {
  for (const r of publiques) for (const o of r.points) { if (region.loinPiste(o.x, o.z) > 14 || region.circuit.touriste!.bord(o.x, o.z) < 1) continue; const d = region.dessous(o.x, o.z); let m = Infinity, y = 0; for (const p of P) { const e = Math.hypot(p.x - o.x, p.z - o.z); if (e < m) { m = e; y = p.y; } } if (m < 7) assert.ok(d && y - o.y > 4.9, `${r.nom} en ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`); }
  assert.ok(region.ouvrages.length >= 4);
});
test("région : sous un pont, une voiture passe ; dessus, la piste est intacte", () => {
  const corps = { m: 1400, I: 2000, dl: 0.95, dL: 2.3, vx: 0, vz: 0, w: 0 };
  for (const o of region.ouvrages) for (let k = 1; k < o.axe.length; k++) for (const t of [0, 0.5]) {
    const a = o.axe[k - 1], b = o.axe[k], x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t; if (!couvert(x, z)) continue;
    assert.ok(Math.abs(carte.hauteurSol(x, z, y + 0.3) - y) < 0.35, `route en ${x.toFixed(0)}, ${z.toFixed(0)} : ${carte.hauteurSol(x, z, y + 0.3).toFixed(2)} au lieu de ${y.toFixed(2)}`);
    const cap = Math.atan2(b.x - a.x, a.z - b.z); for (const g of carte.autour(x, z)) assert.ok(!testerObstacle({ ...corps, x, z, cap }, g, y + 0.5), `${g.nom} barre la route`);
    const p = region.dessous(x, z); if (p?.tablier) assert.equal(carte.hauteurSol(x, z), region.circuit.hauteurSol(x, z));
  }
});
test("région : du portail à la route publique, sans marche ni obstacle", () => {
  const A = region.circuit.touriste!, dep = A.depart(), liaison = publiques.find((r) => [r.points[0], r.points[r.points.length - 1]].some((o) => A.bord(o.x, o.z) < 2))!; assert.ok(liaison, "une route part du portail");
  const l = A.bord(liaison.points[0].x, liaison.points[0].z) < 2 ? liaison.points : [...liaison.points].reverse(), trajet: [number, number][] = []; for (let t = 0; t <= 1; t += 0.05) trajet.push([dep.x + (l[0].x - dep.x) * t, dep.z + (l[0].z - dep.z) * t]); for (const o of l) trajet.push([o.x, o.z]);
  let avant = NaN, ax = 0, az = 0; for (const [x, z] of trajet) { const y = carte.hauteurSol(x, z, avant === avant ? avant + 0.5 : undefined), d = Math.hypot(x - ax, z - az); if (avant === avant && d > 0.05) assert.ok(Math.abs(y - avant) < 0.05 + d * 0.16, `marche de ${(y - avant).toFixed(2)} m sur ${d.toFixed(1)} m en ${x.toFixed(0)}, ${z.toFixed(0)}`); avant = y; ax = x; az = z; }
  for (const [x, z] of trajet.slice(8)) for (const o of carte.autour(x, z)) assert.ok(!testerObstacle({ x, z, cap: A.cap(19313) + Math.PI / 2, vx: 0, vz: 0, w: 0, m: 1400, I: 2000, dl: 0.9, dL: 1.2 }, o, carte.hauteurSol(x, z) + 0.5), `${o.nom} en ${x.toFixed(0)}, ${z.toFixed(0)}`);
  assert.ok((liaison.noeudDepart !== undefined) && (liaison.noeudArrivee !== undefined));
});
test("région : le sol réuni n'a ni trou ni marche autour de la piste", () => {
  let pire = 0, ou = ""; for (let i = 0; i < P.length; i += 9) for (const c of [-1, 1]) { const p = P[i]; let avant = NaN; for (let d = 6; d < 48; d += 0.5) { const x = p.x - p.tz * d * c, z = p.z + p.tx * d * c; if (!couvert(x, z) || region.dessous(x, z, 1)) { avant = NaN; continue; } const y = carte.hauteurSol(x, z, 1e4); assert.ok(Number.isFinite(y)); if (Math.abs(y - avant) > pire) { pire = Math.abs(y - avant); ou = `s ${p.s.toFixed(0)}, ${(d * c).toFixed(1)} m`; } avant = y; } }
  assert.ok(pire < 0.9, `marche de ${pire.toFixed(2)} m à ${ou}`);
});
test("région : le terrain dessiné ne perce ni la piste, ni le parking, ni une route publique proche", () => {
  for (const t of carte.tuiles.values()) for (const r of t.routes) for (const o of r.points) { if (region.circuit.bordRoute!(o.x, o.z) > 40 || region.circuit.bordRoute!(o.x, o.z) < 0) continue; const y = region.terrain(t.carte, o.x, o.z); /* dans un carrefour, la chaussée dessinée suit le sol commun, pas le point de la branche */ assert.ok(y < Math.max(o.y, region.hauteur(t.carte, o.x, o.z, -1e9) - 0.05) + 0.02, `${r.nom} en ${o.x.toFixed(0)}, ${o.z.toFixed(0)} : ${(y - o.y).toFixed(2)}`); }
  for (let i = 0; i < P.length; i += 11) { const p = P[i], t = carte.sous(p.x, p.z); if (t && !region.dessous(p.x, p.z, 7)) assert.ok(region.terrain(t.carte, p.x, p.z) < p.y, `piste à s ${p.s.toFixed(0)}`); }
});
test("région : rien en double ni sur la chaussée", () => {
  for (const a of region.donnees.arbres!) assert.ok(!region.presRoute(a.x, a.z, 1.5), `arbre du circuit sur une route en ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`);
  for (const t of carte.tuiles.values()) for (const a of t.donnees.arbres!) assert.ok(region.loinPiste(a.x, a.z) >= 16);
});
test("région : paquet local d'abord, direct ensuite", async () => {
  const demandes: string[][] = [], recues: string[] = [], s = serviceRegion(dossier, DOSSIER, lire, () => ({ demander: (c) => { demandes.push(c); }, arreter() {} }))((m) => { if (m.genre === "tuile") recues.push(m.cle); });
  const attendre = async (pret: () => boolean) => { for (let k = 0; k < 200 && !pret(); k++) await new Promise((f) => setTimeout(f, 50)); await new Promise((f) => setTimeout(f, 50)); }; // machine chargée : la lecture peut durer
  s.demander([`${e0}_${n0}`], [], [e0 * 1000, n0 * 1000]); await attendre(() => recues.length > 0); assert.deepEqual(recues, [`${e0}_${n0}`]); assert.equal(demandes.length, 0, "dans la région, aucun appel au réseau");
  s.demander([`${e0}_${n0}`, `${e0 - 1}_${n0}`], [], [e0 * 1000, n0 * 1000]); await attendre(() => demandes.length > 0); assert.deepEqual(demandes, [[`${e0 - 1}_${n0}`]]); assert.equal(recues.length, 1); assert.ok(!livree(dossier.index, `${e0 - 1}_${n0}`)); s.arreter();
});

/** Suit une ligne au volant d'une vraie voiture ; rend le plus gros écart, la plus forte secousse (m de débattement par pas) et ce qu'elle touche. */
function rouler(l: readonly { x: number; z: number }[], kmh: number) {
  const v = new Voiture(VOITURES.find((f) => f.id === "gti7") ?? VOITURES[0]); let y = carte.hauteurSol(l[0].x, l[0].z, region.dessous(l[0].x, l[0].z) ? -1e9 : undefined), k = 0, ecart = 0, touche = "", saut = 0; const sol = (x: number, z: number) => carte.lireSol(x, z, y + 0.3);
  v.placer(l[0].x, l[0].z, Math.atan2(l[1].x - l[0].x, l[0].z - l[1].z), sol, kmh / 3.6);
  for (let t = 0; t < 40_000 && k < l.length - 1; t++) {
    while (k < l.length - 1 && Math.hypot(l[k].x - v.x, l[k].z - v.z) < 4 + v.vitesse * 0.6) k++; const c = Math.atan2(l[k].x - v.x, v.z - l[k].z) - v.cap, e = Math.atan2(Math.sin(c), Math.cos(c)), trop = v.vitesse * 3.6 - kmh;
    v.pas({ ...COMMANDES_NEUTRES, direction: Math.max(-1, Math.min(1, e * 1.1)), gaz: trop < 0 ? 0.35 : 0, freinAvant: trop > 3 ? 0.3 : 0 }, sol, 0.001); if (t % 10) continue;
    const h = carte.hauteurSol(v.x, v.z, y + 0.3); saut = Math.max(saut, Math.abs(h - y)); y = h; let m = Infinity; for (let i = Math.max(1, k - 6); i <= k; i++) { const a = l[i - 1], b = l[i], dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((v.x - a.x) * dx + (v.z - a.z) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(v.x - a.x - dx * u, v.z - a.z - dz * u)); } ecart = Math.max(ecart, m);
    for (const o of carte.autour(v.x, v.z)) if (testerObstacle({ x: v.x, z: v.z, cap: v.cap, vx: 0, vz: 0, w: 0, m: 1400, I: 2000, dl: 0.9, dL: 2.1 }, o, y + 0.5)) touche ||= `${o.nom} en ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`;
  }
  return { arrivee: k >= l.length - 1, ecart, touche, saut };
}
test("région : une vraie voiture sort du parking et passe sous chaque pont", () => {
  const A = region.circuit.touriste!, en = (s: number, d: number) => { const [x, z] = A.en(s, d); return { x, z }; }, r = publiques.find((o) => [o.points[0], o.points[o.points.length - 1]].some((w) => A.bord(w.x, w.z) < 2))!, l0 = A.bord(r.points[0].x, r.points[0].z) < 2 ? r.points : [...r.points].reverse(), rond = l0[l0.length - 1], l = l0.filter((o) => Math.hypot(o.x - rond.x, o.z - rond.z) > 12); // l'îlot du giratoire a une vraie bordure
  const trajets: [string, { x: number; z: number }[], number][] = [["sortie du parking", [en(19315, 55), en(19314, 66), en(19313, 76), ...l], 20], ["entrée au parking", [...[...l].reverse(), en(19313, 76), en(19313, 66), en(19313, 55)], 20]];
  for (const o of region.ouvrages) trajets.push([`pont à s ${P[o.i].s.toFixed(0)}`, o.axe.filter((a) => couvert(a.x, a.z)), 50]);
  for (const [nom, t, v] of trajets) { const q = rouler(t, v); assert.ok(q.arrivee && !q.touche && q.ecart < 1.5 && q.saut < 0.12, `${nom} : ${JSON.stringify(q)}`); }
});
test("région : les règles du circuit s'arrêtent à la piste et au parking", () => {
  const A = region.circuit.touriste!, [px, pz] = A.en(19315, 55); assert.ok(carte.enceinte(px, pz, carte.hauteurSol(px, pz), false), "parking");
  for (let i = 0; i < P.length; i += 40) assert.ok(carte.enceinte(P[i].x, P[i].z, P[i].y, false), `piste à s ${P[i].s.toFixed(0)}`);
  for (const o of region.ouvrages) for (const a of o.axe) if (couvert(a.x, a.z)) assert.ok(!carte.enceinte(a.x, a.z, a.y, true), `sous le pont, ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`);
  let n = 0; for (const r of publiques) for (const p of r.points) if (couvert(p.x, p.z) && A.bord(p.x, p.z) > 1.5) { n++; assert.ok(!carte.enceinte(p.x, p.z, p.y, true), `${r.nom} en ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); } assert.ok(n > 2000);
});
test("région : aucun nom de virage près de la piste, les villages gardent le leur", () => {
  const r = [empreinte("Haut Pin")];
  assert.equal(taire("Bourg – Haut Pin", r, true, "L 9"), "Bourg"); assert.equal(taire("Bourg – Haut Pin", r, false, "L 9"), "Bourg – Haut Pin"); assert.equal(taire("Station Haut Pin", r, true, "L 9"), "Station L 9"); assert.equal(taire("Haut Pin (L 9)", r, true, "L 9"), "L 9");
  assert.equal(taire("Atelier Valan", r, true, "K 7"), "Atelier Valan");
  let change = 0; for (const [cle, t] of lues) { const brute = ouverts.get(fichierDe(dossier.index, cle)!)!.get(cle)!; if (JSON.stringify(brute.noms) !== JSON.stringify(t.noms)) change++; assert.equal(JSON.stringify(region.nommer(t, cle)), JSON.stringify(t), cle); } assert.ok(change > 5);
});
test("région : la grande carte a toute la région, tirée des paquets", () => {
  const brut = JSON.parse(fs.readFileSync("public/cartes/eifel-region/apercu.json", "utf8")) as ApercuRegion, a = deplier(brut, dossier.index.rect, carte.origine); assert.equal(a.taille, 40_000); assert.equal(a.biomes.length, a.cote ** 2); assert.ok(a.biomes.every(Boolean));
  assert.ok(fs.statSync("public/cartes/eifel-region/apercu.json").size < 700_000, "léger"); let km = 0; for (const r of a.routes) r.points.forEach((p, i) => { if (i) km += Math.hypot(p[0] - r.points[i - 1][0], p[1] - r.points[i - 1][1]) / 1000; }); assert.ok(km > 2450 && km < 2600, `${km} km`);
  for (const r of publiques.filter((_, i) => i % 9 === 0)) { const p = r.points[r.points.length >> 1]; if (!couvert(p.x, p.z)) continue; const d = Math.min(...a.routes.flatMap((q) => q.points.slice(1).map((v, i) => { const [x, z] = q.points[i], ux = v[0] - x, uz = v[1] - z, t = Math.max(0, Math.min(1, ((p.x - x) * ux + (p.z - z) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(x + ux * t - p.x, z + uz * t - p.z); }))); assert.ok(d < 20, `${r.nom} à ${d.toFixed(0)} m`); }
});
test("région : la position de la région est gardée à part de celle des autres lieux réels", () => {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }, r = new RegistreLieux(s); r.noterPlace({ lat: 50, lon: 3, cap: 1, nom: "Bourg" }); r.noterRegion({ x: 120.126, z: -4000, y: 410, cap: 2 });
  const q = new RegistreLieux(s); assert.deepEqual(q.placeRegion, { x: 120.13, z: -4000, y: 410, cap: 2 }); assert.equal(q.dernierePlace?.nom, "Bourg"); assert.equal(new RegistreLieux({ ...s, getItem: () => '{"region":{"x":"a"}}' }).placeRegion, null);
});
test("piste : le point le plus proche est le même qu'en lisant tout le tour, bien plus vite", () => {
  const C = region.circuit.circuit!.points, Q = C.points;
  for (let k = 0; k < 400; k++) { const x = 2500 + Math.sin(k * 12.9) * 9000, z = 2000 + Math.cos(k * 7.7) * 9000; let m = Infinity; for (const q of Q) m = Math.min(m, (q.x - x) ** 2 + (q.z - z) ** 2); const r = Q[projeterCircuit(C, x, z).i]; assert.equal((r.x - x) ** 2 + (r.z - z) ** 2, m); }
});
