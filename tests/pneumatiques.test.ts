// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Boutique de pneus : chaque type tient son rôle dans la physique, l'achat et le râtelier se retrouvent dans la sauvegarde. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { GestionnaireGarage, appliquerPreparationVoiture, creerPreparationVide } from "../src/garage.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { bilanDe, chausser, gammesDe, type Monte, monteOrigine, prixTrain, typesPour } from "../src/pneumatiques.ts";
import { programmeDe } from "../src/programmes.ts";
import { carnetNeuf, deraper, rouler } from "../src/usure.ts";
import { VOITURES, voitureParId, type FicheVoiture } from "../src/voitures.ts";

const SEC = { hauteur: 0, mu: 1, roulement: 0.015 }, EAU = { hauteur: 0, mu: 0.65, roulement: 0.015, eau: true };
const m = (type: Monte["type"], gamme: Monte["gamme"] = "milieu"): Monte => ({ type, gamme });
/** Distance d'arrêt depuis 100 km/h, gomme à `temp` °C. */
function arret(f: FicheVoiture, sol: typeof SEC, temp: number) {
  const v = new Voiture(f); v.consoFacteur = 0; v.aides = { ...v.aides, ...NIVEAUX.sport.aides }; v.placer(0, 0, 0, () => sol, 100 / 3.6 + 0.3); v.tempAv = v.tempAr = temp; let d = 0, a = 0;
  for (let i = 0; i < 12000 && v.u > 0.3; i++) { a = Math.min(1, a + 0.005); v.pas({ ...COMMANDES_NEUTRES, freinAvant: a, freinArriere: a }, () => sol, 0.001); d += v.u / 1000; }
  return d;
}
const fiche = (id: string, x: Monte) => chausser(voitureParId(id), x);

test("freinage : à chacun son terrain, le haut de gamme gagne surtout sous la pluie", () => {
  for (const id of ["gti7", "luciole"]) {
    const s = (x: Monte, t = 90) => arret(fiche(id, x), SEC, t), e = (x: Monte, t = 40) => arret(fiche(id, x), EAU, t);
    const r = m("route"), sec = s(r, 60), eau = e(r); assert.ok(sec > 33 && sec < 43, `${id} : ${sec.toFixed(1)} m sur le sec`);
    assert.ok(s(m("sport")) < sec && s(m("saisons"), 60) > sec, id);
    assert.ok(e(m("eco")) > eau * 1.04, `${id} : l'éco freine trop bien sous la pluie`);
    const budget = e(m("route", "budget")), haut = e(m("route", "haut")); assert.ok(budget > haut * 1.12 && budget < haut * 1.35, `${id} : ${budget.toFixed(0)} contre ${haut.toFixed(0)} m sous la pluie`);
  }
  const g = (x: Monte, sol = SEC, t = 95) => arret(fiche("gti7", x), sol, t);
  assert.ok(g(m("slick")) < g(m("semi")) && g(m("semi")) < g(m("hyper")) && g(m("hyper")) < g(m("sport")), "à chaud, plus la gomme est tendre, plus on s'arrête court");
  assert.ok(g(m("slick"), SEC, 15) > g(m("sport"), SEC, 15), "à froid, le slick glisse"); assert.ok(g(m("slick"), EAU, 40) > 1.5 * g(m("route"), EAU, 40), "un slick ne freine pas sous la pluie");
  assert.ok(g(m("pluie"), EAU, 40) < g(m("hyper", "haut"), EAU, 40), "la pluie piste est la meilleure sous l'eau");
});

test("consommation et durée : l'éco roule plus loin, le semi-slick fond", () => {
  const conso = (x: Monte) => { const v = new Voiture(fiche("luciole", x)); v.aides = { ...v.aides, ...NIVEAUX.sport.aides, boiteAuto: true }; v.placer(0, 0, 0, () => SEC, 25); const c = v.carburant; let d = 0; for (let i = 0; i < 40000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(1, 0.25 + (25 - v.u) * 0.4)) }, () => SEC, 0.001); d += v.u / 1000; } return (c - v.carburant) / d; };
  const r = conso(m("route")), e = conso(m("eco")), s = conso(m("semi")); assert.ok(e < r * 0.985 && e > r * 0.9, `éco ${(e / r).toFixed(3)}`); assert.ok(s > r * 1.01 && s < r * 1.12, `semi ${(s / r).toFixed(3)}`);
  const km = (x: Monte) => programmeDe("voiture", fiche("gti7", x)).pneus; assert.ok(km(m("eco")) > km(m("route")) && km(m("route")) > km(m("hyper")) && km(m("hyper")) > 2 * km(m("semi")) && km(m("slick")) <= 1000);
});

test("tout le parc : prix cohérents, monte d'origine sans effet, et la voiture reste stable avec chaque pneu", () => {
  for (const f of VOITURES) {
    assert.equal(chausser(f, undefined), f); const types = typesPour(f); if (!types.length) continue;
    const o = chausser(f, monteOrigine(f)); assert.ok(Math.abs(o.pneuAvant.mu - f.pneuAvant.mu) < 1e-9 && Math.abs(o.roulementPneus!) < 1e-9, f.id);
    for (const t of types) { const p = gammesDe(t).map((g) => prixTrain(f, m(t, g))); assert.ok(p.every((x, i) => x > 180 && x < 3600 && (!i || x > p[i - 1])), `${f.id} ${t} : ${p}`); }
    if (["gti7", "gt3rs", "luciole", "4x4", "plaid", "chamois", "brise"].includes(f.id)) for (const t of types) {
      const v = new Voiture(chausser(f, m(t))); v.aides = { ...v.aides, ...NIVEAUX.sport.aides, boiteAuto: true }; v.placer(0, 0, 0, () => SEC, 25);
      for (let i = 0; i < 6000; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 0.3, direction: i < 2500 ? 0 : 0.12 }, () => SEC, 0.001); assert.ok(Number.isFinite(v.u) && !v.chute && Math.abs(v.glissade) < 0.2, `${f.id} en ${t} : ${v.glissade}`);
    }
  }
});

test("achat, râtelier et sauvegarde ; une ancienne préparation reste valable jusqu'au premier achat", () => {
  const boite = new Map<string, string>(), s = { getItem: (k: string) => boite.get(k) ?? null, setItem: (k: string, x: string) => void boite.set(k, x), removeItem: (k: string) => void boite.delete(k) };
  const g = new GestionnaireGarage(s), f = voitureParId("gti7"); g.nouvellePartie(20_000); g.acheterVehicule("voiture", "gti7", 9_000); g.carnet("voiture", "gti7").use.pneus = 0.4; const avant = g.credits;
  g.preparation("voiture", "gti7").pieces.pneus = 2; assert.ok(appliquerPreparationVoiture(f, g.preparation("voiture", "gti7")).pneuAvant.mu > f.pneuAvant.mu);
  assert.ok(g.acheterPneus(f, m("hyper", "haut")).ok); assert.equal(g.credits, avant - prixTrain(f, m("hyper", "haut"))); assert.equal(g.carnet("voiture", "gti7").use.pneus, 0); assert.equal(g.preparation("voiture", "gti7").pieces.pneus, 0);
  assert.equal(g.acheterPneus(f, m("terrain")).ok, false);
  const r = new GestionnaireGarage(s), p = r.preparation("voiture", "gti7"); assert.deepEqual(p.monte, m("hyper", "haut")); assert.deepEqual(p.jeux, [{ use: 0.4 }]);
  assert.ok(r.remonterPneus(f, 0).ok); assert.equal(r.preparation("voiture", "gti7").monte, undefined); assert.equal(r.carnet("voiture", "gti7").use.pneus, 0.4); assert.equal(r.preparation("voiture", "gti7").jeux!.length, 1);
  assert.equal(appliquerPreparationVoiture(f, creerPreparationVide()).pneuAvant.mu, f.pneuAvant.mu);
});

test("usure : la durée affichée en boutique est celle du jeu, pour toutes les voitures et toutes les montes", () => {
  for (const f of VOITURES) for (const type of typesPour(f)) {
    const x: Monte = { type, gamme: "haut" }, km = programmeDe("voiture", chausser(f, x)).pneus, dit = bilanDe(x).duree; assert.ok(Math.abs(km / dit - 1) < 0.12 || Math.abs(km - dit) <= 100, `${f.id} ${type} : ${km} km en jeu, ${dit} affichés`);
  }
});
test("usure : la gomme tendre part plus vite, en roulant comme en glisse", () => {
  const f = voitureParId("gti7"), use = (type: "eco" | "semi", glisse: boolean) => { const c = carnetNeuf(), p = programmeDe("voiture", chausser(f, { type, gamme: "haut" })); glisse ? deraper(c, 1000, "voiture", 1, 1, p) : rouler(c, 1e6, "voiture", 1, { frein: 0, regime: 0.4, glisse: 0.1, secousses: 0 }, 1, p); return c.use.pneus; };
  assert.ok(use("semi", false) > 4 * use("eco", false)); assert.ok(use("semi", true) > 1.8 * use("eco", true));
  const m = (c: string) => programmeDe("moto", { id: "x", architecture: "4 cylindres 1000", categorie: c }).pneus; assert.ok(m("Superbike") < m("Roadster") && m("Roadster") < m("Routière"));
});

test("râtelier : trois jeux au plus, et on peut en jeter", () => {
  const m = new Map<string, string>(), g = new GestionnaireGarage({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage), f = voitureParId("gti7"); g.nouvellePartie(90_000); g.acheterVehicule("voiture", "gti7", 0);
  for (const t of ["eco", "sport", "hyper", "semi", "route"] as const) assert.ok(g.acheterPneus(f, { type: t, gamme: "haut" }).ok); const p = g.preparation("voiture", "gti7"); assert.equal(p.jeux!.length, 3); assert.equal(p.monte!.type, "route");
  g.jeterPneus("gti7", 0); assert.equal(p.jeux!.length, 2); assert.ok(g.remonterPneus(f, 0).ok); assert.equal(p.jeux!.length, 2);
});
test("pneus d'une voiture à l'autre : sous la pluie, mêmes pneus, le rapport des distances reste proche de celui du sec", () => {
  const d = (id: string, type: "hyper" | "semi", eau: boolean) => {
    const v = new Voiture(chausser(voitureParId(id), { type, gamme: "haut" })), s = () => ({ hauteur: 0, mu: eau ? 0.65 : 1, roulement: 0.012, eau }); v.placer(0, 0, 0, s, 100 / 3.6); v.tempAv = v.tempAr = 65; let x = 0; for (let i = 0; i < 12000 && v.u > 0.3; i++) { v.pas({ ...COMMANDES_NEUTRES, freinAvant: 1 }, s); x += v.u / 1000; } return x;
  };
  for (const type of ["hyper", "semi"] as const) { const k = d("gt3rs", type, true) / d("m4", type, true) / (d("gt3rs", type, false) / d("m4", type, false)); assert.ok(k > 0.9 && k < 1.1, `${type} : ${k.toFixed(2)}`); }
});
