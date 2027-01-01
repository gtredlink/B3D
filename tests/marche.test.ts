// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { CRENEAU_OCCASION } from "../src/concessions.ts";
import { COTES } from "../src/cotes.ts";
import { COTE } from "../src/epave.ts";
import { anneesDe, auCatalogue, offresDe } from "../src/marche.ts";
import { MOTOS } from "../src/motos.ts";
import { decote } from "../src/usure.ts";
import { prixReprise, prixVehicule } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

const PARC = [...VOITURES.map((f) => ["voiture", f] as const), ...MOTOS.map((f) => ["moto", f] as const)];

test("marché : états du moins cher au plus cher, jamais neuf pour un modèle arrêté, et aucun gain à revendre ni à casser", () => {
  for (const [genre, f] of PARC) for (let k = 0; k < 6; k++) {
    const base = prixVehicule(f), l = offresDe(genre, f.id, base, k * CRENEAU_OCCASION), ctx = `${f.nom} ${l.map((o) => `${o.etat} ${o.prix}`).join(", ")}`;
    assert.deepEqual(l, offresDe(genre, f.id, base, k * CRENEAU_OCCASION));
    assert.deepEqual(l.map((o) => o.etat), auCatalogue(genre, f.id) ? ["fatiguee", "correcte", "neuf"] : ["fatiguee", "correcte", "belle", "restaure"], ctx);
    for (let i = 1; i < l.length; i++) assert.ok(l[i].prix > l[i - 1].prix, ctx);
    for (const o of l) if (o.carnet) {
      const d = decote(o.carnet); assert.ok(prixReprise(base) * d <= o.prix && base * COTE * d <= o.prix, `${ctx} : revendre rapporterait (${o.etat})`);
      if (o.etat === "restaure") assert.ok(o.carnet.km === 0 && Object.values(o.carnet.use).every((u) => u === 0) && Object.values(o.carnet.elec).every((e) => !e.mal), ctx);
    }
    const km = l.filter((o) => o.carnet && o.etat !== "restaure").map((o) => o.carnet!.km); for (let i = 1; i < km.length; i++) assert.ok(km[i] < km[i - 1], `${ctx} : ${km}`);
  }
});

test("marché : chaque cote désigne un véhicule du catalogue et se tient", () => {
  for (const [genre, table] of Object.entries(COTES)) for (const [id, c] of Object.entries(table)) {
    assert.ok(PARC.some(([g, f]) => g === genre && f.id === id), `${id} inconnu`);
    assert.ok(c.bas > 0 && c.bas < c.moyen && c.moyen < c.haut && c.kmHaut < c.kmBas && (c.neuf === null || c.neuf > c.haut), `${id} : ${JSON.stringify(c)}`);
  }
});

test("marché : années de production plausibles sur chaque fiche", () => {
  for (const [genre, f] of PARC) {
    const texte = anneesDe(genre, f.id), m = /^(?:Depuis (\d{4})|(\d{4})(?: – (\d{4}))?)$/.exec(texte);
    assert.ok(m, `${f.id} : « ${texte} »`);
    const debut = Number(m[1] ?? m[2]), fin = Number(m[3] ?? debut);
    assert.ok(debut >= 1930 && debut <= fin && fin <= 2027 && m[3] !== (m[2] ?? ""), `${f.id} : ${texte}`);
  }
  assert.equal(anneesDe("voiture", "inconnue"), "");
});

test("prix neuf : chaque modèle courant a un tarif actuel ou d'époque ; seule une pièce de collection s'en passe", () => {
  for (const g of ["voiture", "moto"] as const) for (const [id, c] of Object.entries(COTES[g])) assert.ok(c.neuf || c.origine || c.collection, `${id} : ajouter un prix dans outils/releves/prix-origine.json`);
});
