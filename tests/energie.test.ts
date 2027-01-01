// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Hybrides et électriques : gestion d'énergie, consommation sur parcours, réglages du conducteur. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { consommation } from "../outils/parcours.ts";
import { MOTOS, motoParId } from "../src/motos.ts";
import { Energie, optionsEnergie } from "../src/physique/energie.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES, type Commandes, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 });
const creer = (id: string, kmh = 0) => { const v = new Voiture(voitureParId(id)); v.placer(0, 0, 0, sol, kmh / 3.6); return v; };
const rouler = (v: Vehicule, s: number, cmd: Partial<Commandes> = {}, suivi?: () => void) => { for (let i = 0; i < s * 1000; i++) { v.pas({ ...COMMANDES_NEUTRES, ...cmd }, sol); suivi?.(); } };
/** Hybrides simples ; les rechargeables ont leurs propres contrôles (rechargeable.test.ts). */
const HYBRIDES = VOITURES.filter((f) => f.hybride && !f.hybride.prise);

/** Moyennes relevées par des conducteurs, L/100 km (relevés de propriétaires des modèles visés ; kazoku : estimation, faute de relevé trouvé). */
const REELLE: Record<string, number> = { shizuku: 5.1, shizuku2: 5.1, shizuku3: 5.2, yamaneko: 5.7, kotori: 4.2, minato: 5.4, hayama: 6.3, kazoku: 5.7 };
test("hybrides : consommation d'un parcours mixte à 15 % près des relevés, batterie dans sa plage", () => {
  assert.deepEqual(HYBRIDES.map((f) => f.id).sort(), Object.keys(REELLE).sort());
  for (const [id, reel] of Object.entries(REELLE)) {
    const c = consommation(id);
    assert.ok(Math.abs(c.mixte / reel - 1) < 0.15, `${id} : ${c.mixte.toFixed(2)} au lieu de ${reel}`);
    assert.ok(c.ville < c.autoroute * 0.8, `${id} : sobre en ville d'abord (${c.ville.toFixed(1)} contre ${c.autoroute.toFixed(1)})`);
    assert.ok(c.batterie[0] > 0.36 && c.batterie[1] < 0.83 && c.batterie[1] - c.batterie[0] > 0.08, `${id} : la charge vit entre ${c.batterie.map((x) => x.toFixed(2))}`);
  }
});

test("hybrides : le régime suit la puissance, sans rapport ni saut, et reste calme à allure tranquille", () => {
  for (const f of HYBRIDES) {
    const v = creer(f.id); let avant = 0, saut = 0; const rapports = new Set<number>();
    rouler(v, 12, { gaz: 1 }, () => { saut = Math.max(saut, Math.abs(v.tours - avant)); avant = v.tours; rapports.add(v.rapport); });
    assert.deepEqual([...rapports], [1]); assert.ok(saut < 25, `${f.id} : saut de ${saut.toFixed(0)} tr/min en 1 ms`);
    assert.ok(v.tours > 0.85 * f.zoneRouge! && v.tours <= f.zoneRouge! + 1, `${f.id} : ${v.tours} tr/min à fond`);
    // 110 km/h tenus : un filet de puissance, moteur entre 1 000 et 2 900 tr/min.
    const r = creer(f.id, 110); let I = 0.15, somme = 0, n = 0;
    for (let i = 0; i < 14000; i++) { const x = 110 / 3.6 - r.u; I = Math.max(0, Math.min(1, I + x * 0.0004)); r.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, x * 0.35 + I)) }, sol); if (i > 6000 && r.tours > 900) { somme += r.tours; n++; } }
    assert.ok(n === 0 || (somme / n > 1000 && somme / n < 2900), `${f.id} : ${(somme / n).toFixed(0)} tr/min à 110 km/h`);
  }
});

test("hybrides : le mode électrique tient en ville, puis rend la main quand la vitesse, la charge ou le pied le demandent", () => {
  for (const f of HYBRIDES) {
    const doux = creer(f.id); doux.energie!.choisirMode("ve", doux.refusVe);
    rouler(doux, 9, { gaz: 0.3 }); assert.equal(doux.energie!.mode, "ve"); assert.equal(doux.tours, 0); assert.equal(doux.carburant, f.reservoir);
    for (const [v, cmd, raison] of [[creer(f.id, 55), { gaz: 0.6 }, "vitesse"], [creer(f.id, 30), { gaz: 1 }, "accélération"]] as const) {
      const repos = f.id === "shizuku2" ? "normal" : "eco"; v.energie!.choisirMode(repos); v.energie!.choisirMode("ve"); rouler(v, 6, cmd);
      assert.equal(v.energie!.mode, repos, `${f.id} : retour au mode précédent`); assert.match(v.energie!.avis, new RegExp(raison));
    }
    const vide = creer(f.id, 30); vide.batterie = 0.41; assert.match(vide.refusVe, /batterie/); assert.match(vide.energie!.choisirMode("ve", vide.refusVe), /indisponible/); assert.equal(vide.energie!.mode, "normal");
    assert.match(creer(f.id, 90).refusVe, /vitesse/);
  }
});

test("hybrides : Éco retarde le thermique, Power l'appelle plus tôt ; la position B retient davantage et fait tourner le moteur sans essence", () => {
  for (const f of HYBRIDES) {
    const allumage = (mode: "eco" | "normal" | "power") => { const v = creer(f.id); v.energie!.choisirMode(mode); let g = 0; while (g < 1 && v.modeVe) { rouler(v, 0.05, { gaz: g }); g += 0.004; } return g; };
    // La première génération n'a que la touche électrique : ni Éco ni Power.
    if (optionsEnergie("voiture", f)!.modes!.includes("eco")) { const [e, n, p] = [allumage("eco"), allumage("normal"), allumage("power")]; assert.ok(e > n && n > p, `${f.id} : ${e} ${n} ${p}`); }
    const lever = (niveau: number) => { const v = creer(f.id, 80); v.energie!.niveau = niveau; const c = v.carburant; rouler(v, 4); return { u: v.u * 3.6, tours: v.tours, bu: c - v.carburant, b: v.batterie }; };
    // Position B classique : moteur entraîné. Dernière génération : la batterie seule retient.
    const v0 = (id: string) => creer(id).energie!.options.retenue[1].entraine;
    const d = lever(0), b = lever(1);
    assert.ok(b.u < d.u - 5, `${f.id} : B ${b.u.toFixed(0)} contre D ${d.u.toFixed(0)} km/h`); // Au-dessus de son seuil électrique, une première génération garde le moteur entraîné au ralenti.
    assert.ok((v0(f.id) ? b.tours > 1500 : b.tours === 0) && (d.tours === 0 || (d.u > f.hybride!.seuilVe * 0.93 && d.tours < b.tours)), `${f.id} : ${d.tours} tr/min à ${d.u.toFixed(0)} km/h`); assert.equal(b.bu, 0); assert.ok(b.b > 0.6 && d.b > 0.6);
  }
});

test("hybrides : marche arrière toujours électrique, et charge forcée à l'arrêt menée à son terme", () => {
  for (const f of HYBRIDES) {
    const v = creer(f.id); rouler(v, 0.3); rouler(v, 4, { freinAvant: 1 }); assert.ok(v.u < -1, `${v.u}`); assert.equal(v.tours, 0);
    const c = creer(f.id); c.batterie = 0.39; let n = 0, a = c.modeVe; rouler(c, 60, { freinMain: 1 }, () => { if (c.modeVe !== a) { n++; a = c.modeVe; } });
    assert.ok(c.batterie > 0.49 && n <= 2, `${f.id} : ${c.batterie.toFixed(2)}, ${n} bascules`);
  }
});

test("électriques : chaque niveau retient plus que le précédent, sans à-coup, et recharge", () => {
  const ralentir = (v: Vehicule, niveau: number) => { v.energie!.niveau = niveau; if (v.energie!.options.pedale) v.energie!.pedale = false; v.carburant = 5; rouler(v, 1, { gaz: 0.15 }); const u = v.u, c = v.carburant; let pire = 0, a = 0; rouler(v, 0.15); a = v.accelLong; rouler(v, 2.85, {}, () => { pire = Math.max(pire, Math.abs(v.accelLong - a)); a = v.accelLong; }); return { d: (u - v.u) / 3, pire, gain: v.carburant - c }; };
  const tous = [...VOITURES.filter((f) => f.electrique).map((f) => () => new Voiture(f)), ...MOTOS.filter((f) => f.electrique).map((f) => () => new Moto(f))];
  for (const neuf of tous) {
    const id = neuf().fiche.id, o = neuf().energie!.options; assert.ok(o, `${id} sans options`);
    const r = o.retenue.map((_, i) => { const v = neuf(); v.placer(0, 0, 0, sol, 60 / 3.6); return ralentir(v, i); });
    r.forEach((x, i) => { assert.ok(i === 0 || x.d > r[i - 1].d + 0.1, `${id} niveau ${i} : ${x.d.toFixed(2)}`); assert.ok(x.d < 2.9, `${id} : ${x.d.toFixed(2)} m/s²`); if (o.retenue[i].decel > 0.4) assert.ok(x.gain > 0, `${id} niveau ${i} ne recharge pas`); assert.ok(x.pire < 0.3, `${id} : à-coup ${x.pire.toFixed(2)}`); });
  }
});

test("une pédale : arrêt complet tenu en côte, départ immédiat ; coupée, la voiture finit sur son élan", () => {
  const pente = (_: number, z: number) => ({ hauteur: -z * 0.08, mu: 1, roulement: 0.012 });
  for (const f of VOITURES.filter((x) => optionsEnergie("voiture", x)?.pedale)) {
    const v = new Voiture(f); v.energie!.pedale = true; v.placer(0, 0, 0, sol, 12); rouler(v, 12); assert.ok(Math.abs(v.u) < 0.05, `${f.id} : ${v.u}`);
    rouler(v, 2, { gaz: 0.4 }); assert.ok(v.u > 1);
    const c = new Voiture(f); c.energie!.pedale = true; c.placer(0, 0, 0, pente, 6); for (let i = 0; i < 12000; i++) c.pas(COMMANDES_NEUTRES, pente); assert.ok(Math.abs(c.u) < 0.05, `${f.id} en côte : ${c.u}`);
    const l = new Voiture(f); l.energie!.pedale = false; l.placer(0, 0, 0, sol, 12); rouler(l, 8); assert.ok(l.u > 0.4, `${f.id} : ${l.u}`);
  }
});

test("réglages : seuls les modèles concernés en ont, les valeurs d'usine d'abord, mémoire relue sans se laisser tromper", () => {
  for (const f of VOITURES) assert.equal(optionsEnergie("voiture", f) !== null, Boolean(f.hybride || f.electrique), f.id);
  for (const f of MOTOS) assert.equal(optionsEnergie("moto", f) !== null, Boolean(f.electrique), f.id);
  assert.equal(new Voiture(voitureParId("mistral")).energie, null); assert.equal(new Voiture(voitureParId("eclair_roadster")).energie!.reglable, false);
  const e = new Energie(optionsEnergie("voiture", voitureParId("kotori"))!);
  assert.deepEqual(e.exporter(), { mode: "normal", niveau: 0, pedale: false, sur: e.options.retenue.length });
  e.choisirMode("eco"); e.changerNiveau(1); e.choisirMode("ve"); assert.equal(e.changerNiveau(1), "");
  const copie = new Energie(e.options); copie.importer(JSON.parse(JSON.stringify(e.exporter()))); assert.deepEqual([copie.mode, copie.niveau], ["eco", 1]);
  for (const faux of [null, 3, { mode: "turbo", niveau: 9, pedale: true }, { niveau: 0.5 }, { mode: "ve" }]) { const x = new Energie(e.options); x.importer(faux); assert.deepEqual(x.exporter(), { mode: "normal", niveau: 0, pedale: false, sur: 2 }); }
  assert.equal(new Moto(motoParId("energica")).energie!.options.retenue.length, 4);
});

test("électriques et variation continue : pas d'embrayage, la commande ne change rien", () => {
  const essai = (v: Vehicule, embrayage: number) => { rouler(v, 4, { gaz: 0.8, embrayage }); return v.u; };
  for (const id of [...HYBRIDES, ...VOITURES.filter((f) => f.electrique)].map((f) => f.id)) assert.equal(essai(creer(id), 1), essai(creer(id), 0), id);
  for (const f of MOTOS.filter((m) => m.electrique)) { const u = [1, 0].map((e) => { const m = new Moto(f); m.placer(0, 0, 0, sol, 5); return essai(m, e); }); assert.equal(u[0], u[1], f.id); }
});

test("hybrides : pied levé en D, silence ; même batterie basse, et batterie haute hors des descentes", () => {
  for (const f of VOITURES.filter((x) => x.hybride)) for (const soc of [0.38, 0.6, 0.8]) {
    const kmh = Math.min(60, f.hybride!.seuilVe - 5), v = creer(f.id, kmh); v.batterie = soc; rouler(v, 1.5, { gaz: 0.5 }); rouler(v, 2.5); const c = v.carburant; rouler(v, 1);
    assert.equal(v.tours, 0, `${f.id}, batterie ${soc} : ${v.tours.toFixed(0)} tr/min`); assert.equal(v.carburant, c); assert.equal(v.entraine, false);
    if (v.energie!.options.retenue[1].entraine) { v.energie!.niveau = 1; rouler(v, 1.5); assert.ok(v.entraine && v.tours > 900, `${f.id} : B entraîne le moteur`); assert.equal(v.carburant, c); }
  }
});

test("pleine puissance au bouton : 100 % du moteur pendant 10 s sans toucher l'accélérateur, 30 s d'attente, coupée au frein", () => {
  const v = creer("braise", 60), e = v.energie!; let kW = 0, t = 0;
  rouler(v, 0.5, { gaz: 0.2 }); assert.ok(e.flux.roues < 60, `un filet de gaz reste un filet de gaz (${e.flux.roues.toFixed(0)} kW)`);
  e.appuyerBoost(1); rouler(v, 12, { gaz: 0.2 }, () => { if (e.boost > 0) t += 0.001; kW = Math.max(kW, e.flux.roues); });
  assert.ok(Math.abs(t - 10) < 0.02, `${t.toFixed(2)} s`); assert.ok(e.attenteBoost > 27 && e.attenteBoost <= 30);
  const plein = creer("braise", 60); let max = 0; rouler(plein, 10, { gaz: 1 }, () => { max = Math.max(max, plein.energie!.flux.roues); });
  assert.ok(Math.abs(kW / max - 1) < 0.01, `le bouton donne ce que donne la pédale à fond : ${kW.toFixed(0)} et ${max.toFixed(0)} kW`);
  assert.match(e.appuyerBoost(1), /dans \d+ s/); assert.equal(e.boost, 0); rouler(v, 30); assert.equal(e.attenteBoost, 0);
  e.appuyerBoost(1); rouler(v, 0.2, { freinAvant: 0.3 }); assert.equal(e.boost, 0, "le frein coupe"); rouler(v, 31);
  assert.match(e.appuyerBoost(0.05), /Batterie/); assert.equal(e.boost, 0); assert.equal(creer("electrique").energie!.appuyerBoost(1), "");
});
