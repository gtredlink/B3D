/** Réglages des hybrides et des électriques : qui en a, comment ils changent, ce qui est mémorisé, ce que montre le schéma. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIONS, DEFAUT } from "../src/entrees.ts";
import { MOTOS } from "../src/motos.ts";
import { chargeAffichee, CLE_ENERGIE, garderEnergie, rappelerEnergie, sensFlux } from "../src/panneauEnergie.ts";
import { optionsEnergie } from "../src/physique/energie.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const stock = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

test("réglages d'énergie : seulement sur les hybrides et les électriques, au réglage d'usine", () => {
  for (const f of VOITURES) {
    const e = new Voiture(f).energie;
    if (!f.hybride && !f.electrique) assert.ok(!e?.reglable, `${f.id} : aucun bouton`);
    if (f.hybride) assert.ok(e?.options.modes && e.mode === "normal" && e.niveau === e.options.usine && !e.options.pedale, f.id);
  }
  for (const f of MOTOS) if (!f.electrique) assert.equal(optionsEnergie("moto", f), null, f.id);
});

test("réglages d'énergie : mémorisés par véhicule, le mode électrique ne l'est pas", () => {
  const m = stock(), a = new Voiture(voitureParId("shizuku")), b = new Voiture(voitureParId("electrique"));
  a.energie!.choisirMode("eco"); a.energie!.niveauSuivant(); garderEnergie(m, a);
  b.energie!.basculerPedale(); const pedale = b.energie!.pedale; garderEnergie(m, b);
  const a2 = new Voiture(voitureParId("shizuku")), b2 = new Voiture(voitureParId("electrique")), c = new Voiture(voitureParId("yamaneko"));
  for (const v of [a2, b2, c]) rappelerEnergie(m, v);
  assert.equal(a2.energie!.mode, "eco"); assert.equal(a2.energie!.niveau, a.energie!.niveau); assert.equal(b2.energie!.pedale, pedale); assert.equal(c.energie!.mode, "normal");
  a.energie!.choisirMode("ve"); garderEnergie(m, a); const a3 = new Voiture(voitureParId("shizuku")); rappelerEnergie(m, a3); assert.notEqual(a3.energie!.mode, "ve");
  m.setItem(CLE_ENERGIE, "abîmé"); rappelerEnergie(m, new Voiture(voitureParId("shizuku")));
});

test("palettes : de la roue libre au plus fort niveau, puis une pédale, et retour", () => {
  const e = new Voiture(voitureParId("libellule")).energie!; while (e.changerNiveau(-1));
  const haut = e.options.retenue.length - 1; for (let i = 0; i < haut; i++) e.palette(1);
  assert.equal(e.niveau, haut); assert.equal(e.pedale, false); e.palette(1); assert.equal(e.pedale, true); assert.equal(e.palette(1), "");
  e.palette(-1); assert.equal(e.pedale, false); e.palette(-1); assert.equal(e.niveau, haut - 1);
});

test("schéma : flèches sans clignotement, charge utile ramenée de vide à plein, touches libres", () => {
  const e = new Voiture(voitureParId("shizuku")).energie!;
  Object.assign(e.flux, { essence: 1, batterie: -1 }); assert.deepEqual(sensFlux(e), { essence: false, batterie: "" });
  Object.assign(e.flux, { essence: 20, batterie: -8 }); assert.deepEqual(sensFlux(e), { essence: true, batterie: "entre" });
  assert.equal(chargeAffichee(0.3), 0); assert.equal(chargeAffichee(0.9), 1); assert.ok(chargeAffichee(0.6) > 0.45 && chargeAffichee(0.6) < 0.65);
  const touches = Object.values(DEFAUT).flat(); assert.equal(new Set(touches).size, touches.length); assert.ok("retenue" in ACTIONS && "pedale" in ACTIONS);
});
