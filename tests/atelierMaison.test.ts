// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avantAchat, besoinDe, chantiers, chocLeger, etapesDe, LISTE_OUTILS, OUTILS, type Outil, peutSceller, type Travail } from "../src/atelierMaison.ts";
import type { LigneDevis } from "../src/devis.ts";
import { hotelProche, prixNuit } from "../src/hotels.ts";
import { LISTE_ELECS, LISTE_ORGANES } from "../src/usure.ts";

const T: Travail[] = [...LISTE_ORGANES, ...LISTE_ELECS, "creve", "choc", "moteur", "cuve"], AUTO = { genre: "voiture", electrique: false, sansEmbrayage: false } as const, MOTO = { ...AUTO, genre: "moto" } as const;
const ligne = (cle: Travail, x: Partial<LigneDevis> = {}) => ({ cle, nom: cle, etat: "", effet: "", piece: 100, main: 80, remise: 0, assurance: 0, prix: 180, urgence: "maintenant", ...x }) as LigneDevis;
const avec = (...o: Outil[]) => new Set(o), faisable = (k: Travail, v: typeof AUTO | typeof MOTO, o: Set<Outil>) => { const c = chantiers([ligne(k)], v, o)[0]; return !c.refus && !c.manque.length; };

test("atelier : chaque outil s'achète et sert, sans boucle de prérequis", () => {
  const eus = new Set<Outil>(); for (let i = 0; i < LISTE_OUTILS.length; i++) for (const o of LISTE_OUTILS) if (!avantAchat(o, eus).length) eus.add(o);
  assert.equal(eus.size, LISTE_OUTILS.length);
  const utiles = new Set<Outil>(); for (const v of [AUTO, MOTO]) for (const k of T) { const b = besoinDe(k, v); if (typeof b !== "string") { b.groupes.flat().forEach((o) => utiles.add(o)); assert.ok(faisable(k, v, eus), k); assert.ok(etapesDe(k, v).length >= 2); } }
  utiles.add("gonfleur"); // regonfle les pneus, hors des travaux d'entretien (`peutGonfler`)
  for (const o of LISTE_OUTILS) assert.ok(utiles.has(o), `${o} ne sert à rien`);
});
test("atelier : le matériel de base ne permet pas tout", () => {
  const base = avec("servante", "vidange", "cric", "dynamo", "pistons", "ressorts");
  for (const k of ["revision", "freins", "suspension"] as const) assert.ok(faisable(k, AUTO, base), k);
  assert.ok(!faisable("transmission", AUTO, new Set([...base, "boite"] as Outil[])), "embrayage sur chandelles"); assert.ok(faisable("transmission", AUTO, new Set([...base, "boite", "fosse"] as Outil[])));
  assert.ok(!faisable("freins", AUTO, avec("servante", "dynamo", "pistons", "fosse")), "une fosse ne lève pas les roues");
  assert.ok(!faisable("suspension", MOTO, avec("servante", "dynamo", "bequilles"))); assert.ok(faisable("transmission", MOTO, avec("servante", "dynamo", "chaine", "bequilles")));
  assert.equal(typeof besoinDe("transmission", { ...AUTO, electrique: true, sansEmbrayage: true }), "string"); assert.equal(typeof besoinDe("moteur", AUTO), "string");
});
test("atelier : pièces seules, et le pont va plus vite que la fosse, puis le cric", () => {
  const h = (o: Outil) => chantiers([ligne("revision")], AUTO, avec("servante", "vidange", o))[0]; assert.equal(h("pont").prix, 100);
  assert.ok(h("pont").heures < h("fosse").heures && h("fosse").heures < h("cric").heures); assert.equal(chantiers([ligne("revision")], AUTO, avec("servante", "vidange", "cric", "pont"))[0].heures, h("pont").heures);
});
test("atelier : seuls les petits chocs se réparent chez soi", () => {
  const d = (nom: string) => ligne("choc", { detail: [{ nom, cout: 10, piece: 5, main: 5 }] }); assert.ok(chocLeger(d("phare"))); assert.ok(!chocLeger(d("capot"))); assert.ok(!chocLeger(ligne("choc"))); assert.ok(!chocLeger({ ...d("phare"), etat: "Touché : Freins" }));
  assert.ok(chantiers([d("capot")], AUTO, new Set(LISTE_OUTILS))[0].refus);
});
test("atelier : le scellé dépend de la maison, le portable non", () => {
  assert.ok(!peutSceller("bourg:1:2", "pont") && !peutSceller("bourg:1:2", "fosse") && peutSceller("chalet:1:2", "pont") && !peutSceller("chalet:1:2", "fosse") && peutSceller("mas:1:2", "fosse") && peutSceller("bourg:1:2", "cric"));
  for (const o of LISTE_OUTILS) assert.ok(OUTILS[o].prix >= 20 && OUTILS[o].prix <= 8000);
});
test("hôtels : tarif de la côte plus cher, stable, et seulement devant la porte", () => {
  const h = (id: string, x: number) => ({ id, nom: id, x, z: 0, genre: "hotel" }) as never, p = { id: "p", genre: "plage", x: 500, z: 0 } as never, a = h("a", 0), b = h("b", 9000);
  assert.ok(prixNuit(a, [a, p]) >= 165 && prixNuit(a, [a, p]) <= 225); assert.ok(prixNuit(b, [b, p]) >= 100 && prixNuit(b, [b, p]) <= 137); assert.equal(hotelProche([a, p], 10, 0), a); assert.equal(hotelProche([a, p], 40, 0), null);
});
