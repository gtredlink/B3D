// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Toute sauvegarde écrite par une version publiée doit s'ouvrir ici. Une par version dans tests/sauvegardes/, écrite par outils/figerSauvegarde.ts ; on en ajoute, on n'en retire pas. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { MemoireMondes } from "../src/carte/memoire.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { meilleurTour, rangerTour } from "../src/chrono.ts";
import { DEFAUT, lireTouches } from "../src/entrees.ts";
import { appliquerPreparationMoto, appliquerPreparationVoiture, CLE_GARAGE, CREDITS_DEPART, GestionnaireGarage } from "../src/garage.ts";
import { Decouverte } from "../src/itineraire.ts";
import { GestionnaireLivraisons } from "../src/livraisons.ts";
import { MOTOS, motoParId } from "../src/motos.ts";
import { Energie, optionsEnergie } from "../src/physique/energie.ts";
import { CLE_SECOURS, CLES_PARTIE, effacerPartie, exporterPartie, importerPartie, lireObjet, lirePartie, mettreDeCote, partieDeCote, plusRecente, reprendreDeCote, separerModes, stockageEcrit } from "../src/sauvegarde.ts";
import { Medailles, SCENARIOS } from "../src/scenarios.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

/** Stockage de navigateur ; `place` : nombre de caractères qu'il accepte. */
function appareil(depart: Record<string, string> = {}, place = Infinity) {
  const m = new Map(Object.entries(depart));
  return {
    m, get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => { m.delete(k); },
    setItem(k: string, v: string) { let n = v.length - (m.get(k)?.length ?? 0); for (const x of m.values()) n += x.length; if (n > place) throw new Error("QuotaExceededError"); m.set(k, v); },
  };
}
const etat = (s: ReturnType<typeof appareil>) => Object.fromEntries([...s.m].filter(([k]) => k !== CLE_SECOURS).sort());
const dossier = new URL("./sauvegardes/", import.meta.url), figees = readdirSync(dossier).filter((f) => /^v[\d.]+json$/.test(f)).sort();
const donnees = genererMonde(42, "azur", "Grande Île d'Azur"), carte = construireCarteMonde(donnees);

test("les sauvegardes figées sont là", () => assert.ok(figees.length >= 9));
for (const f of figees) test(`sauvegarde ${f} : tout est repris`, () => {
  const n = Number(/(\d+)\.json$/.exec(f)![1]), s = appareil({ "b3d.garage.v1": '{"credits":1}', autre: "x" });
  const r = importerPartie(s, readFileSync(new URL(f, dossier), "utf8"), "9.9.9"); assert.ok(r.ok);
  // Garage
  const g = new GestionnaireGarage(s); assert.ok(g.credits > 700_000);
  if (g.ancienne) g.convertir([["moto", "roadster"], ["voiture", "coupe"]]);
  assert.ok(g.possede("moto", "roadster") && g.possede("voiture", "coupe")); assert.deepEqual(g.inconnus, []);
  const pm = g.preparation("moto", "roadster"), pv = g.preparation("voiture", "coupe");
  assert.equal(pm.pieces.moteur, 2); assert.equal(pv.pieces.freins, 3); assert.equal(pv.couleur, 0x1144aa); assert.deepEqual(pv.jantesAchetees, [0x222222]);
  assert.ok(appliquerPreparationMoto(motoParId("roadster"), pm).masse > 0 && appliquerPreparationVoiture(voitureParId("coupe"), pv).freinAvant > voitureParId("coupe").freinAvant);
  const c = g.carnet("moto", "roadster"); assert.ok(Object.values(c.use).every(Number.isFinite));
  if (n >= 12) { assert.equal(c.km, 1234.5); assert.equal(c.use.pneus, 0.62); }
  if (n >= 14) assert.deepEqual([g.police.formule, g.police.coef, g.police.sinistres], ["franchise", 1.25, 1]);
  if (n >= 43) assert.deepEqual([g.permis.points, g.permis.boitier, g.permis.abonne], [7, true, true]); else assert.deepEqual([g.permis.points, g.permis.abonne], [12, false]);
  if (n >= 49) assert.deepEqual(g.courrier.map((l) => [l.titre, l.montant, l.points, l.age, l.lu]), [["Excès de vitesse", 135, 2, 300, false]]); else assert.deepEqual(g.courrier, []);
  if (n >= 5) { const b = new GestionnaireGarage(s); b.utiliser(`${CLE_GARAGE}.bac`, true); assert.equal(b.preparation("voiture", "supercar").pieces.turbo, 3); }
  // Carte : position sur la chaussée d'aujourd'hui, îles retirées mises à part
  const m = new MemoireMondes(s), azur = m.dernier(false)!, p = azur.dernierePos!; assert.equal(azur.id, "azur");
  assert.ok(Number.isFinite(carte.lireSol(p.x, p.z, p.y === undefined ? undefined : p.y + 0.5).hauteur)); assert.ok(!carte.estDansEau!(p.x, p.z));
  // Missions, découverte, repère, médailles, chrono
  const l = new GestionnaireLivraisons(1); l.definirRelais(carte.relais, carte.lieux); l.restaurer(lireObjet(s, "b3d.missions.1").azur); assert.equal(l.actives.length, 1);
  assert.ok(new Decouverte(carte.routes, lireObjet(s, "b3d.decouverte.1").azur).part > 0);
  if (n >= 8) assert.equal((lireObjet(s, "b3d.repere.1").azur as { nom: string }).nom, "Mon repère");
  if (n >= 5) assert.equal(new Medailles(s).lire(SCENARIOS[0].id)!.medaille, 2);
  if (n >= 18) assert.equal(meilleurTour(s, "reel-eifel", "moto/roadster")!.temps, 512_300);
  // Réglages
  const reg = lireObjet(s, "b3d.reglages.1"); assert.equal(reg.difficulte, "difficile"); assert.equal((reg.aides as { rattrapage: number }).rattrapage, 0.7);
  assert.equal(lireObjet(s, "b3d.mobile.1").sensibilite, 28); assert.deepEqual(lireTouches(lireObjet(s, "b3d.touches")).gaz, ["Digit4"]);
  if (n >= 14) assert.equal(s.getItem("b3d.langue"), "it");
  assert.equal(s.getItem("autre"), "x", "ce qui n'est pas au jeu n'est pas touché");
});

test("aucun véhicule publié ne disparaît du parc", () => {
  // Retirer ou renommer un véhicule ferait perdre celui du joueur : prévoir d'abord son remplaçant.
  const parc = JSON.parse(readFileSync(new URL("./sauvegardes/parc.json", import.meta.url), "utf8")) as { motos: string[]; voitures: string[] };
  assert.deepEqual(parc.motos.filter((id) => !MOTOS.some((m) => m.id === id)), []); assert.deepEqual(parc.voitures.filter((id) => !VOITURES.some((v) => v.id === id)), []);
});

test("export puis import : la partie entière, langue comprise, et rien d'autre", () => {
  const a = appareil({ "b3d.garage.v1": '{"credits":5}', "b3d.garage.v1.bac": '{"credits":7}', "b3d.langue": "fr", "b3d.stick.1": "1.2", "b3d.nouveau.9": '{"x":1}', autre: "non" });
  assert.ok(mettreDeCote(a)); const texte = exporterPartie(a, "0.1.22"), b = appareil();
  // Les versions jusqu'à la 0.1.21 exigent du JSON dans `donnees`.
  for (const v of Object.values(JSON.parse(texte).donnees as Record<string, string>)) JSON.parse(v);
  assert.ok(!texte.includes("secours") && !texte.includes("autre")); assert.ok(importerPartie(b, texte).ok);
  const attendu = etat(a); delete attendu.autre; assert.deepEqual(etat(b), attendu);
  const l = lirePartie(texte); assert.ok(l.ok && l.jeu === "0.1.22");
});

test("un mauvais fichier ne touche à rien et le dit", () => {
  const bon = exporterPartie(appareil({ "b3d.garage.v1": '{"credits":5}' })), depart = { "b3d.garage.v1": '{"credits":42}', "b3d.langue": "de" };
  const env = (o: object) => JSON.stringify({ format: "b3d-partie", version: 1, donnees: { "b3d.garage.v1": "{}" }, ...o });
  for (const [t, dit] of [["", /pas une sauvegarde/], [bon.slice(0, -9), /pas une sauvegarde/], ["null", /pas une/], ["[]", /pas une/], [env({ format: "x" }), /pas une/], [env({ version: 2 }), /plus récente/], [env({ version: "1" }), /pas une/], [env({ version: undefined }), /pas une/],
    [env({ donnees: {} }), /pas une/], [env({ donnees: { "b3d.x": 3 } }), /pas une/], [env({ donnees: { ailleurs: "{}" } }), /pas une/], [env({ donnees: { "b3d.garage.v1": '{"cred' } }), /abîmée/], [env({ donnees: { "b3d.garage.v1": "null" } }), /abîmée/], [env({ donnees: { "b3d.repere.1": '{"azur":{"nom":{"toString":1}}}' } }), /abîmée/], [env({ donnees: { "b3d.reglages.v1": '{"conduite":"constructor"}' } }), /abîmée/], [env({ donnees: { "b3d.garage.v1": '{"__proto__":{"credits":1}}' } }), /abîmée/]] as const) {
    const s = appareil(depart), r = importerPartie(s, t); assert.ok(!r.ok && dit.test(r.raison), t); assert.deepEqual(Object.fromEntries(s.m), depart);
  }
});

test("partie remplacée : retour possible, dans les deux sens", () => {
  const s = appareil({ "b3d.garage.v1": '{"credits":42}', "b3d.langue": "de" }), avant = etat(s), autre = exporterPartie(appareil({ "b3d.garage.v1": '{"credits":7}' }));
  assert.equal(partieDeCote(s), null); assert.ok(importerPartie(s, autre).ok); assert.deepEqual(etat(s), { "b3d.garage.v1": '{"credits":7}' });
  assert.ok(partieDeCote(s)); assert.ok(reprendreDeCote(s).ok); assert.deepEqual(etat(s), avant);
  assert.ok(reprendreDeCote(s).ok); assert.deepEqual(etat(s), { "b3d.garage.v1": '{"credits":7}' });
});

test("effacer la partie d'un mode : l'autre et les réglages restent, et cela s'annule", () => {
  const cle = (k: string) => CLES_PARTIE.some((c) => k === c || k === `${c}.bac`);
  for (const mode of ["", ".bac"] as const) {
    const s = appareil({ "b3d.reglages.1": '{"mode":"bac"}', "b3d.langue": "de", "b3d.touches": "{}", "b3d.energie.1": "{}" });
    for (const k of CLES_PARTIE) { s.setItem(k, '{"n":1}'); s.setItem(`${k}.bac`, '{"b":1}'); }
    const avant = etat(s); assert.ok(effacerPartie(s, mode).ok);
    const autre = mode ? "" : ".bac";
    for (const k of CLES_PARTIE) { assert.deepEqual(lireObjet(s, k + mode), {}, k); assert.equal(s.getItem(k + autre), avant[k + autre]); }
    for (const k of Object.keys(avant).filter((x) => !cle(x))) assert.equal(s.getItem(k), avant[k]);
    // Comme au premier lancement : aucun véhicule, et ce n'est pas pris pour une vieille partie à convertir.
    const g = new GestionnaireGarage(s, CLE_GARAGE + mode); assert.equal(g.ancienne, false); assert.equal(g.parc.length, 0); separerModes(s); assert.equal(new MemoireMondes(s, `b3d.mondes.v1${mode}`).dernier(), null);
    // L'autre mode continue, puis l'effacement est annulé : ce qu'on y a fait reste.
    s.setItem(`b3d.garage.v1${autre}`, '{"credits":99}'); assert.equal(partieDeCote(s)!.efface, mode); assert.ok(reprendreDeCote(s).ok);
    assert.deepEqual(etat(s), { ...avant, [`b3d.garage.v1${autre}`]: '{"credits":99}' }); assert.equal(partieDeCote(s)!.efface, undefined);
  }
  // Partie d'avant la séparation : le bac à sable garde sa position et ses chronos quand la partie normale s'efface.
  const v = appareil({ "b3d.garage.v1": "{}", "b3d.mondes.v1": '{"m":1}', "b3d.chronos.v1": '{"c":1}' }); assert.ok(effacerPartie(v, "").ok);
  assert.equal(v.getItem("b3d.mondes.v1.bac"), '{"m":1}'); assert.equal(v.getItem("b3d.chronos.v1.bac"), '{"c":1}'); assert.equal(v.getItem("b3d.mondes.v1"), null);
  const plein = appareil({ "b3d.garage.v1": JSON.stringify({ x: "a".repeat(300) }) }, 400); assert.equal(effacerPartie(plein, "").ok, false); assert.ok(plein.getItem("b3d.garage.v1"));
});

test("chaque clé du jeu est rangée : partie d'un mode, ou réglage commun", () => {
  const src = new URL("../src/", import.meta.url), code = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith(".ts")).map((f) => readFileSync(new URL(f, src), "utf8")).join("\n");
  const trouvees = new Set([...code.matchAll(/"(b3d\.[a-z]+(?:\.v?\d+)?)"/g)].map((m) => m[1]));
  const reglages = ["b3d.favoris.1", "b3d.reglages.1", "b3d.mobile.1", "b3d.touches", "b3d.stick.1", "b3d.reponse.1", "b3d.langue", "b3d.charte", "b3d.energie.1", "b3d.miseajour", "b3d.multi.1", "b3d.noms.1", "b3d.coupures", CLE_SECOURS];
  assert.deepEqual([...trouvees].sort(), [...CLES_PARTIE, ...reglages].sort(), "nouvelle clé : la ranger dans CLES_PARTIE ou ici");
});

test("stockage plein ou refusé : la partie en place reste entière", () => {
  const depart = { "b3d.garage.v1": JSON.stringify({ credits: 42, x: "a".repeat(300) }) }, gros = exporterPartie(appareil({ "b3d.garage.v1": JSON.stringify({ credits: 7, x: "b".repeat(900) }) }));
  // 400 : pas même la copie de secours ; 1200 : la copie tient, pas la nouvelle partie.
  for (const place of [400, 1200]) { const s = appareil(depart, place), r = importerPartie(s, gros); assert.ok(!r.ok && /place/.test(r.raison)); assert.deepEqual(Object.fromEntries(s.m), depart); }
  const refus = { length: 0, key: () => null, getItem(): string { throw new Error("SecurityError"); }, setItem() { throw new Error("SecurityError"); }, removeItem() { throw new Error("SecurityError"); } };
  assert.equal(stockageEcrit(refus), false); assert.equal(stockageEcrit(null), false); assert.equal(stockageEcrit(appareil({}, 100)), false); assert.equal(stockageEcrit(appareil()), true);
  assert.equal(partieDeCote(refus), null); assert.deepEqual(lireObjet(refus, "b3d.x"), {}); assert.equal(importerPartie(refus, gros).ok, false);
  const g = new GestionnaireGarage(refus); g.ajouterCredits(10); assert.equal(g.credits, CREDITS_DEPART + 10); assert.equal(new MemoireMondes(refus).dernier(), null);
});

test("version plus récente : ce qui est inconnu traverse une session sans se perdre", () => {
  const futur = { credits: 500, possedes: ["moto:roadster", "voiture:vaisseau"], brevets: ["B"], preparations: { "moto:roadster": { pieces: { moteur: 1, nitro: 2 }, debloque: {}, stickers: ["a"] } }, carnets: { "moto:roadster": { km: 10, use: { pneus: 0.5, courroie: 0.3 }, factures: [1] } }, police: { formule: "franchise", coef: 1.1, protection: true } };
  const s = appareil({ "b3d.garage.v1": JSON.stringify(futur), "b3d.mondes.v1": JSON.stringify({ mondes: [{ id: "lune", graine: 3, nom: "Lune", dernierAcces: 9e15, dernierePos: { x: 1, z: 2 } }, { id: "azur", graine: 42, nom: "Île", dernierAcces: 5 }] }), "b3d.medailles.v1": '{"volante":{"medaille":3,"valeur":1}}' });
  const g = new GestionnaireGarage(s); g.ajouterCredits(1); g.carnet("moto", "roadster").km += 5; g.garderCarnets();
  assert.deepEqual(g.parc, [{ genre: "moto", id: "roadster" }]); assert.deepEqual(g.inconnus, ["voiture:vaisseau"]); assert.equal(g.vendreVehicule("moto", "roadster", 10), false, "le seul véhicule utilisable ne se vend pas");
  const lu = lireObjet(s, "b3d.garage.v1") as typeof futur;
  assert.deepEqual(lu.possedes, futur.possedes); assert.deepEqual(lu.brevets, ["B"]); assert.equal(lu.preparations["moto:roadster"].pieces.nitro, 2); assert.deepEqual(lu.preparations["moto:roadster"].stickers, ["a"]);
  assert.equal(lu.carnets["moto:roadster"].use.courroie, 0.3); assert.deepEqual(lu.carnets["moto:roadster"].factures, [1]); assert.equal(lu.carnets["moto:roadster"].km, 15); assert.equal(lu.police.protection, true);
  const m = new MemoireMondes(s); assert.equal(m.dernier()!.id, "azur"); m.sauverPosition("azur", { x: 1, z: 1, cap: 0, zone: "" }); assert.ok(s.getItem("b3d.mondes.v1")!.includes("Lune"));
  new Medailles(s).noter(SCENARIOS[0], { medaille: 1, valeur: 5 }); assert.ok(s.getItem("b3d.medailles.v1")!.includes("volante"));
  assert.deepEqual(new Decouverte(carte.routes, { "route-lunaire": [1, 2] }).exporter()["route-lunaire"], [1, 2]);
  assert.ok(plusRecente("0.1.22", "0.1.9") && plusRecente("0.2", "0.1.99") && !plusRecente("0.1.22", "0.1.22") && !plusRecente("", "0.1.22"));
});

test("valeurs absurdes : le jeu démarre avec des valeurs saines", () => {
  for (const brut of ["null", "3", "[]", '"x"', '{"cred', '{"credits":1e999,"preparations":{"moto:roadster":null,"voiture:coupe":{"pieces":{"moteur":"beaucoup"},"couleursAchetees":3}},"carnets":{"moto:roadster":{"km":-5,"use":null}},"police":7,"possedes":"tout"}']) {
    const s = appareil(Object.fromEntries(["b3d.garage.v1", "b3d.mondes.v1", "b3d.medailles.v1", "b3d.chronos.v1", "b3d.reglages.1"].map((k) => [k, brut]))), g = new GestionnaireGarage(s);
    assert.ok(Number.isSafeInteger(g.credits)); assert.equal(g.carnet("moto", "roadster").km, 0); assert.equal(g.preparation("voiture", "coupe").pieces.moteur, 0); assert.deepEqual(g.preparation("voiture", "coupe").couleursAchetees, []); assert.equal(g.police.coef, 1);
    assert.equal(new MemoireMondes(s).dernier(), null); assert.equal(new Medailles(s).total, 0);
    assert.ok(rangerTour(s, { v: 1, circuit: "c", vehicule: "v", temps: 1000, secteurs: [], date: "" })); assert.equal(meilleurTour(s, "c", "v")!.temps, 1000);
  }
  for (const pos of [{ x: "a", z: 1 }, { x: 1e12, z: 0 }, { x: null, z: null }, 4]) assert.equal(new MemoireMondes(appareil({ "b3d.mondes.v1": JSON.stringify({ mondes: [{ id: "azur", graine: 42, dernierePos: pos }] }) })).dernier()!.dernierePos, undefined);
});

test("touches : une action nouvelle ne vole pas une touche choisie avant elle", () => {
  const t = lireTouches({ gaz: ["Digit4"], menu: ["Escape"], camera: null, inconnue: ["KeyZ"] });
  assert.deepEqual(t.gaz, ["Digit4"]); assert.deepEqual(t.regul, []); assert.deepEqual(t.camera, DEFAUT.camera);
  for (const x of [null, 3, "x", [], { gaz: 3 }]) assert.deepEqual(lireTouches(x), DEFAUT);
});

test("récupération : le niveau le plus fort le reste quand un modèle en change le nombre", () => {
  const e = new Energie(optionsEnergie("voiture", voitureParId("electrique"))!), n = e.options.retenue.length;
  e.importer({ niveau: 1, sur: 2 }); assert.equal(e.niveau, n - 1); e.importer({ niveau: 0, sur: 2 }); assert.equal(e.niveau, 0);
});

test("fichier trafiqué : aucune clé héritée de tout objet n'entre dans la partie", () => {
  const env = (cle: string, v: string) => `{"format":"b3d-partie","version":1,"donnees":{${JSON.stringify(cle)}:${JSON.stringify(v)}}}`;
  for (const v of ['{"__proto__":{"a":1}}', '{"a":[{"constructor":1}]}', '{"onglet":"toString"}', '{"\\u005f_proto__":1}'])
    assert.equal(lirePartie(env("b3d.reglages.1", v)).ok, false, v);
  assert.equal(lirePartie('{"format":"b3d-partie","version":1,"donnees":{"__proto__":"{}"}}').ok, false);
  assert.equal(({} as { a?: number }).a, undefined);
});
test("réglages relus : un nom n'est retenu que si la table le porte en propre", () => {
  const source = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /lus\.\w+ in [A-Z_]+|[A-Z_]{3,}\[lus\.\w+\] (\?|!==)/);
});
