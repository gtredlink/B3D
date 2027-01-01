// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Frein de stationnement : trois secondes de frein tenu à l'arrêt, puis point mort et frein serré jusqu'au départ. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Moto } from "../src/physique/moto.ts";
import { Stationnement } from "../src/physique/stationnement.ts";
import { COMMANDES_NEUTRES, PAS, type Commandes, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { motoParId } from "../src/motos.ts";
import { voitureParId } from "../src/voitures.ts";

const cote = (_: number, z: number) => ({ hauteur: -z * 0.08, mu: 1, roulement: 0.015 });
const essai = (v: Vehicule, auto: boolean) => {
  v.aides.boiteAuto = auto; v.placer(0, 0, 0, cote, 0); const s = new Stationnement();
  const jouer = (duree: number, c: Partial<Commandes>) => { for (let t = 0; t < duree; t += PAS) v.pas(s.suivre(v, { ...COMMANDES_NEUTRES, ...c }, PAS), cote, PAS); };
  return { v, jouer };
};
const FREIN = { moto: { freinArriere: 0.85 }, voiture: { freinMain: 1 } };
const parc: [string, () => Vehicule][] = [...["gti7", "eclair_sr", "shizuku3", "muscle_v8", "taxi_diesel"].map((id) => [id, () => new Voiture(voitureParId(id))] as [string, () => Vehicule]), ...["roadster", "sportive", "electrique", "mono125"].map((id) => [id, () => new Moto(motoParId(id))] as [string, () => Vehicule])];

test("frein tenu 3 s à l'arrêt, dans une côte : point mort, le véhicule ne bouge plus frein lâché, puis repart aux gaz", () => {
  for (const [id, creer] of parc) {
    const { v, jouer } = essai(creer(), true), f = FREIN[v.genre];
    jouer(2.5, f); assert.ok(!v.parking && v.rapport !== 0, `${id} : trop tôt`);
    jouer(1, f); assert.ok(v.parking && v.rapport === 0, `${id} : pas serré`);
    const z = v.z; jouer(6, {}); assert.ok(v.parking && v.rapport === 0 && Math.abs(v.z - z) < 0.1, `${id} : a bougé de ${(v.z - z).toFixed(2)} m, rapport ${v.rapport}`);
    jouer(3, { gaz: 0.6 }); assert.ok(!v.parking && v.rapport > 0 && v.u > 2, `${id} : ne repart pas, ${v.u.toFixed(1)} m/s`);
  }
});
test("boîte manuelle : les gaz tournent à vide, un rapport ou un nouvel appui desserre", () => {
  for (const [id, creer] of parc.filter(([i]) => ["gti7", "muscle_v8", "roadster"].includes(i))) {
    const { v, jouer } = essai(creer(), false), f = FREIN[v.genre];
    jouer(3.5, f); jouer(1, {}); jouer(1.5, { gaz: 0.6 }); assert.ok(v.parking && v.vitesse < 0.1 && v.tours > v.fiche.ralenti * 1.5, `${id} : ${v.tours}`);
    v.changerRapport(1); jouer(2.5, { gaz: 0.6 }); assert.ok(!v.parking && v.u > 2, id);
    const b = essai(creer(), false); b.jouer(3.5, f); b.jouer(0.5, {}); b.jouer(0.3, f); assert.ok(!b.v.parking, `${id} : second appui`);
  }
});
test("en roulant ou en glisse au frein à main, rien ne se passe", () => {
  const { v, jouer } = essai(new Voiture(voitureParId("gti7")), true); v.placer(0, 0, 0, cote, 25); jouer(1.5, { freinMain: 1 }); jouer(2, { gaz: 0.5 }); assert.ok(!v.parking && v.rapport > 0);
});
test("posé par le jeu (garage, stand, départ) : tient dans la pente, puis les gaz suffisent, automatique ou manuelle", () => {
  for (const auto of [true, false]) for (const [id, creer] of parc) {
    const v = creer(), s = new Stationnement(); v.aides.boiteAuto = auto; v.placer(0, 0, 0, cote, 0); s.garer(v);
    const jouer = (duree: number, c: Partial<Commandes>) => { for (let t = 0; t < duree; t += PAS) v.pas(s.suivre(v, { ...COMMANDES_NEUTRES, ...c }, PAS), cote, PAS); };
    jouer(5, {}); assert.ok(v.parking && Math.hypot(v.x, v.z) < 0.1, `${id} : a roulé de ${Math.hypot(v.x, v.z).toFixed(2)} m`);
    jouer(3, { gaz: 0.6 }); assert.ok(!v.parking && v.rapport > 0 && v.u > 2, `${id} : ne repart pas`);
  }
});
