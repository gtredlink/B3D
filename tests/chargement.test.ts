// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emportVehicule } from "../src/livraisons.ts";
import { MOTOS } from "../src/motos.ts";
import { lester } from "../src/physique/chargement.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.012 }), DT = 1 / 1000;
const cas = [...VOITURES.filter((f) => !f.kart).map((f) => ({ genre: "voiture" as const, f })), ...MOTOS.map((f) => ({ genre: "moto" as const, f }))];
const charge = (genre: "voiture" | "moto", f: { id: string; masse: number }) => (f.masse > 3600 ? 0.3 * f.masse : emportVehicule(genre, f.id, 3).poidsMaxKg);
const creer = (genre: "voiture" | "moto", f: never) => { const v = genre === "moto" ? new Moto(f) : new Voiture(f); v.aides.boiteAuto = true; v.aides.equilibre = true; return v; };
const partAvant = (v: Moto | Voiture) => (v instanceof Moto ? v.chargeAv / (v.chargeAv + v.chargeAr) : (v.roues[0].charge + v.roues[1].charge) / v.roues.reduce((s, r) => s + r.charge, 0));

test("tout le parc : la charge pèse sur l'arrière, l'affaisse un peu, et le véhicule reste posé", () => {
  for (const { genre, f } of cas) {
    const poser = (kg: number) => { const v = creer(genre, f as never); v.masseCargaison = kg; v.placer(0, 0, 0, sol, 0); for (let t = 0; t < 1.5; t += DT) v.pas({ ...COMMANDES_NEUTRES, freinArriere: 1 }, sol, DT); return v; };
    const kg = charge(genre, f), a = poser(0), b = poser(kg), pa = partAvant(a), pb = partAvant(b), assiette = b.tangage - a.tangage;
    assert.ok(pb < pa && pb > 0.25, `${f.id} : ${(100 * pa).toFixed(0)} % puis ${(100 * pb).toFixed(0)} % sur l'avant avec ${kg} kg`);
    assert.ok(assiette > -0.002 && assiette < 0.045, `${f.id} : assiette ${((assiette * 180) / Math.PI).toFixed(2)}°`); assert.ok(!b.chute && Math.abs(b.vitesse) < 0.05, f.id);
  }
});

test("à vide, aucun effet ; le poids déplacé suit la charge et sa place", () => {
  const f = { masse: 1300, pilote: 80, empattement: 2.6, cgArriere: 1.5, cgHauteur: 0.52, hauteur: 1.45 }, nul = lester(f, 0, 0, false), coffre = lester(f, 200, 0, false), gens = lester(f, 200, 200, false);
  assert.deepEqual([nul.recul, nul.hausse, nul.lacet, nul.tangage, nul.roulis], [0, 0, 0, 0, 0]); assert.ok(coffre.recul > gens.recul && gens.recul > 0 && coffre.hausse > 0 && lester(f, 400, 0, false).recul > coffre.recul);
});

test("chargé : on accélère moins fort, on freine plus long, et un virage appuyé ne fait pas partir le véhicule", () => {
  const ids = ["gti7", "4x4", "atelier", "musette", "fpt", "brise", "gt3rs", "isar343", "trail", "roadster", "gt"];
  for (const { genre, f } of cas.filter((c) => ids.includes(c.f.id))) {
    const kg = charge(genre, f), faire = (kg: number) => {
      const v = creer(genre, f as never); v.masseCargaison = kg; v.placer(0, 0, 0, sol, 0); let t = 0; for (let i = 0; i < 90 / DT && v.vitesse < 80 / 3.6; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol, DT); if (v.vitesse > 50 / 3.6) t += DT; } // lancé : au démarrage, une propulsion légère gagne en motricité avec du poids derrière
      const w = creer(genre, f as never); w.masseCargaison = kg; w.placer(0, 0, 0, sol, 25); for (let t = 0; t < 0.3; t += DT) w.pas({ ...COMMANDES_NEUTRES, gaz: 0.1 }, sol, DT); const u = w.vitesse, z = w.z; for (let t = 0; t < 12 && w.vitesse > 0.3; t += DT) w.pas({ ...COMMANDES_NEUTRES, freinAvant: 1, freinArriere: genre === "moto" ? 0.5 : 1 }, sol, DT);
      const c = creer(genre, f as never); c.masseCargaison = kg; c.placer(0, 0, 0, sol, 20); let pire = 0; for (let t = 0; t < 5; t += DT) { c.pas({ ...COMMANDES_NEUTRES, direction: t < 2 ? 0.7 : t < 3.2 ? -0.7 : 0, gaz: 0.15 }, sol, DT); pire = Math.max(pire, Math.abs(c instanceof Voiture ? c.glissade : 0)); }
      return { t, frein: Math.abs(w.z - z) * (25 / u) ** 2, pire, chute: v.chute || w.chute || c.chute };
    }, a = faire(0), b = faire(kg);
    assert.ok(b.t > a.t, `${f.id} : 50 à 80 en ${a.t.toFixed(1)} puis ${b.t.toFixed(1)} s`); assert.ok(b.frein > a.frein * 0.97, `${f.id} : freinage ${a.frein.toFixed(1)} puis ${b.frein.toFixed(1)} m`); assert.ok(!b.chute && b.pire < a.pire + 0.12, `${f.id} : glisse ${a.pire.toFixed(2)} puis ${b.pire.toFixed(2)} rad`);
  }
});
