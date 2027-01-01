// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { peutGonfler } from "../src/atelierMaison.ts";
import { acceptes, ancien, conseille, type Cuve, effetCuve, enRupture, estDiesel, LISTE_CARBURANTS, lireCuve, METRES_ARRET, peutConvertir, prixCarburant, PRIX_ETHANOL, stationsE85, troubleDe, userCuve, vend, verser } from "../src/carburants.ts";
import { MONDES_PRETS, genererMonde } from "../src/carte/mondeProcedural.ts";
import { COTES } from "../src/cotes.ts";
import { etablirDevis } from "../src/devis.ts";
import { appliquerPreparationVoiture, GestionnaireGarage } from "../src/garage.ts";
import { MOTOS } from "../src/motos.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { choixDe, lignesProjet, totalProjet } from "../src/projetAtelier.ts";
import { ravitailler } from "../src/stations.ts";
import { carnetNeuf, lireCarnet } from "../src/usure.ts";
import { VOITURES } from "../src/voitures.ts";

const stations = genererMonde(MONDES_PRETS[0]).stations, loin = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const PARC = [...VOITURES.map((fiche) => ({ genre: "voiture" as const, fiche })), ...MOTOS.map((fiche) => ({ genre: "moto" as const, fiche }))];
const essence = VOITURES.find((f) => !f.electrique && !f.kart && peutConvertir({ genre: "voiture", fiche: f }))!, gazole = VOITURES.find((f) => estDiesel({ genre: "voiture", fiche: f }))!;
const vide = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };

test("carburants : le conseillé convient à chaque véhicule du parc, et se trouve tous les jours", () => {
  let diesels = 0;
  for (const v of PARC) {
    const l = acceptes(v), elec = "electrique" in v.fiche && v.fiche.electrique; if (elec) { assert.equal(l.length, 0, v.fiche.id); continue; }
    if (estDiesel(v)) { diesels++; assert.deepEqual([...l], ["gazole"], v.fiche.id); assert.match(v.fiche.architecture, /diesel/i); } else { assert.equal(l[0], ancien(v) ? "sp98" : "e10", v.fiche.id); assert.ok(!l.includes("gazole") && !l.includes("e85"), v.fiche.id); assert.doesNotMatch(v.fiche.architecture, /diesel/i); }
    // Le plein conseillé ne gêne jamais.
    for (const k of l) assert.equal(troubleDe(verser(undefined, 0, 40, k, estDiesel(v)) ?? undefined, estDiesel(v)), null, `${v.fiche.id} ${k}`);
  }
  assert.ok(diesels >= 3);
});
test("carburants : conversion proposée aux seules voitures à essence d'après 2000", () => {
  let oui = 0;
  for (const v of PARC) { const ok = peutConvertir(v); if (!ok) continue; oui++; assert.equal(v.genre, "voiture"); assert.ok(!estDiesel(v) && !(v.fiche as { electrique?: boolean }).electrique && COTES.voiture[v.fiche.id].debut > 2000, v.fiche.id); }
  assert.ok(oui > 20); for (const v of PARC) if (v.genre === "voiture" && COTES.voiture[v.fiche.id]?.debut <= 1999) assert.ok(!peutConvertir(v), v.fiche.id);
});
test("carburants : E85 dans la moitié des stations, bien réparties", () => {
  const e = stationsE85(stations), avec = stations.filter((s) => e.has(s.id)); assert.equal(avec.length, Math.ceil(stations.length / 2));
  for (const s of stations) { assert.equal(vend(s, stations).includes("e85"), e.has(s.id)); assert.ok(Math.min(...avec.map((q) => loin(s, q))) < 6000, s.id); assert.ok(prixCarburant(s, "e85") < 0.55 * prixCarburant(s, "e10")); }
});
test("carburants : ruptures rares, passagères, jamais chez deux voisines, et stables dans la journée", () => {
  let n = 0, cas = 0, longue = 0; const JOURS = 1000;
  for (const s of stations) for (const k of vend(s, stations)) { let suite = 0; for (let j = 1; j <= JOURS; j++) { cas++; const r = enRupture(s, k, j, stations); suite = r ? suite + 1 : 0; longue = Math.max(longue, suite); if (!r) continue; n++; assert.ok(enRupture(s, k, j, stations));
    const proche = stations.filter((q) => q !== s).sort((a, b) => loin(a, s) - loin(b, s))[0]; assert.ok(!enRupture(proche, k, j, stations), `${s.id} et ${proche.id} sans ${k}, jour ${j}`); } }
  assert.ok(n / cas > 0.004 && n / cas < 0.05, `part ${n / cas}`); assert.ok(longue >= 2 && longue <= 7, `${longue} jours`);
  for (let j = 1; j <= JOURS; j++) for (const k of LISTE_CARBURANTS) { const l = stations.filter((s) => vend(s, stations).includes(k)); assert.ok(l.filter((s) => enRupture(s, k, j, stations)).length <= l.length / 2, `${k}, jour ${j}`); }
  assert.ok(!enRupture(stations[0], "e10", 5, [stations[0]]), "une station seule ne manque de rien");
});
test("mélange : un peu de mauvais carburant passe, la moitié arrête le moteur, le bon plein rattrape", () => {
  const D = true, E = false, avant = (c: Cuve | null, d: boolean) => { const t = troubleDe(c ?? undefined, d); if (!t?.arret) return Infinity; let m = 0; const u = { ...c! }; while (!userCuve(u, 10, t)) m += 10; return m; };
  assert.equal(troubleDe(verser(undefined, 48, 2, "e10", D)!, D), null, "4 % d'essence dans un diesel");
  const rate = verser(undefined, 44, 6, "e10", D)!; assert.ok(troubleDe(rate, D)!.force > 0); assert.equal(avant(rate, D), Infinity, "12 % : des ratés seulement");
  for (const [d, k] of [[D, "sp98"], [E, "gazole"]] as const) { const u = verser(undefined, 10, 40, k, d); const m = avant(u, d); assert.ok(m >= 200 && m <= 1500, `${k} : ${m} m`); assert.ok(avant(verser(undefined, 30, 20, k, d), d) > m, "plus dilué, plus loin"); }
  assert.equal(troubleDe(verser(undefined, 35, 15, "e85", E)!, E), null, "30 % d'E85 sans boîtier"); assert.equal(avant(verser(undefined, 25, 25, "e85", E), E), Infinity); const plein = avant(verser(undefined, 2, 48, "e85", E), E); assert.ok(plein > 1500 && plein < 4000, `${plein}`);
  assert.equal(troubleDe(verser(undefined, 2, 48, "e85", E)!, E, true), null, "avec boîtier"); assert.ok(verser(undefined, 10, 40, "e85", D)!.faux > 0.7, "l'E85 n'est pas un gazole");
  assert.equal(troubleDe(verser(rate, 10, 40, "gazole", D) ?? undefined, D), null, "le bon plein dilue");
  assert.equal(METRES_ARRET.diesel < METRES_ARRET.e85, true);
});
test("mélange : effets bornés, consommation de l'E85 seule en plus avec le boîtier", () => {
  const u: Cuve = { faux: 0, e85: 1, mal: 0 }; for (let s = 0; s < 20; s += 0.05) { const e = effetCuve(u, false, true, s); assert.equal(e.gaz, 1); assert.ok(e.conso >= 1.2 && e.conso <= 1.25); const p = effetCuve({ faux: 0.5, e85: 0, mal: 0.9 }, true, false, s); assert.ok(p.gaz > 0.1 && p.gaz < 0.75 && p.ralenti > 0.8); }
});
test("mélange : gardé dans la partie, vieilles parties et valeurs folles comprises", () => {
  assert.equal(lireCarnet({ ...carnetNeuf() }, "voiture").cuve, undefined); assert.equal(lireCuve({ faux: "x", e85: NaN }), undefined); assert.deepEqual(lireCuve({ faux: 3, e85: -1, mal: 0.5 }), { faux: 1, e85: 0, mal: 0.5 });
  assert.deepEqual(lireCarnet(JSON.parse(JSON.stringify({ ...carnetNeuf(), cuve: { faux: 0.4, e85: 0, mal: 1 } })), "voiture").cuve, { faux: 0.4, e85: 0, mal: 1 });
});
test("pompe : rien ne coule avant le choix, puis au prix du carburant choisi", () => {
  const v = new Voiture(essence), s = stations.find((q) => stationsE85(stations).has(q.id))!; v.placer(s.x, s.z, s.cap, () => ({ hauteur: 0, mu: 1, roulement: 0.015, eau: 0 }), 0); v.carburant = 5;
  const a = ravitailler(v, stations, 1, null); assert.ok(a.enZone && !a.enCours); assert.equal(v.carburant, 5);
  const b = ravitailler(v, stations, 1, "e85"); assert.ok(b.enCours && b.litresAjoutes > 0); assert.ok(Math.abs(b.coutAjoute / b.litresAjoutes - prixCarburant(s, "e85")) < 1e-9);
  assert.ok(conseille(v, s, 1, stations) !== "gazole");
});
test("devis : vidange, injection d'un diesel en plus, jamais plus que le portefeuille quand le moteur est arrêté", () => {
  const D = (cuve: Cuve | undefined, diesel: boolean, credits = 1e6) => etablirDevis({ carnet: { ...carnetNeuf(), cuve }, elecs: [], electrique: false, sansEmbrayage: false, neuf: 30000, genre: "voiture", facture: { lignes: [], total: 0, epave: false }, credits, difficulte: "normal", tarifs: { pieces: 1, entretien: 1, reparation: 1 }, diesel } as never).find((l) => l.cle === "cuve");
  assert.equal(D(undefined, true), undefined); const v = D({ faux: 0.12, e85: 0, mal: 0 }, true)!, g = D({ faux: 0.8, e85: 0, mal: 1 }, true)!, e = D({ faux: 0.8, e85: 0, mal: 1 }, false)!;
  assert.ok(v.prix >= 100 && v.prix <= 300, `${v.prix}`); assert.ok(g.prix >= 1000 && g.prix <= 3000, `${g.prix}`); assert.ok(e.prix > v.prix && e.prix < g.prix); assert.equal(D({ faux: 0.8, e85: 0, mal: 1 }, true, 200)!.prix, 200);
  const G = new GestionnaireGarage(vide()); G.offrir("voiture", gazole.id); G.carnet("voiture", gazole.id).cuve = { faux: 0.8, e85: 0, mal: 1 }; assert.ok(G.entretenir("voiture", gazole.id, "cuve", 0).ok); assert.equal(G.carnet("voiture", gazole.id).cuve, undefined);
});
test("boîtier éthanol : passe par le devis, se démonte et se remonte sans frais, sans un cheval de plus", () => {
  const m = vide(), G = new GestionnaireGarage(m); G.reglerDepart(5000); G.offrir("voiture", essence.id); const id = essence.id, avant = G.credits, projet = (monter: boolean) => { const c = choixDe(G.preparation("voiture", id)); c.ethanol = monter; return lignesProjet(G, "voiture", id, c, { fiche: essence, tarifPneus: 1, teinte: () => "" }); };
  const l = projet(true); assert.equal(l.length, 1); assert.equal(totalProjet(l), PRIX_ETHANOL); assert.ok(l[0].poser().ok); assert.equal(avant - G.credits, PRIX_ETHANOL);
  const f = appliquerPreparationVoiture(essence, G.preparation("voiture", id)); assert.equal(f.ethanol, true); assert.deepEqual(f.couple, essence.couple); assert.equal(acceptes({ genre: "voiture", fiche: f })[0], "e85");
  assert.equal(new GestionnaireGarage(m).preparation("voiture", id).ethanol, true, "gardé dans la partie");
  const r = projet(false); assert.equal(totalProjet(r), 0); r[0].poser(); assert.equal(acceptes({ genre: "voiture", fiche: appliquerPreparationVoiture(essence, G.preparation("voiture", id)) }).includes("e85"), false); assert.equal(totalProjet(projet(true)), 0);
  assert.ok(!G.reglerEthanol(gazole.id, true).ok);
});
test("chez soi : le gonfleur suffit, le compresseur aussi", () => { assert.ok(peutGonfler(new Set(["gonfleur"])) && peutGonfler(new Set(["air"])) && !peutGonfler(new Set(["cric"]))); });
