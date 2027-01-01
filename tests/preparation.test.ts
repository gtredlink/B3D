// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { appliquerPreparationMoto, appliquerPreparationVoiture, lirePreparation, type PreparationVehicule } from "../src/garage.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const pieces = (n: number) => ({ pieces: { moteur: n, turbo: n, transmission: 1, poids: 0, pneus: 0, freins: 0, chassis: 0, emport: 0 } }) as PreparationVehicule;
/** Vitesse d'équilibre plein gaz (m/s) et part du régime maxi au même moment. */
function aFond(v: Voiture | Moto, depart: number) {
  v.placer(0, 0, 0, sol, depart); let ref = 0;
  for (let i = 1; i < 60000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1 }, sol); if (i % 2000 === 0) { if (i > 5000 && Math.abs(v.u - ref) < 0.06) break; ref = v.u; } }
  return { u: v.u, part: v.tours / v.fiche.rupteur };
}

for (const lot of "abcdefghijkl") test(`préparation, lot ${lot} : la boîte suit la puissance, aucun véhicule ne finit au rupteur et tous vont plus vite`, () => {
  const pris = (_: unknown, i: number) => i % 12 === "abcdefghijkl".indexOf(lot);
  const ecarts: string[] = [];
  const voir = (id: string, a: ReturnType<typeof aFond>, b: ReturnType<typeof aFond>) => {
    assert.ok(Number.isFinite(a.part) && Number.isFinite(b.part));
    if (b.part > 0.985 && a.part < 0.985) ecarts.push(`${id} : ${(b.part * 100).toFixed(1)} % du rupteur à ${(b.u * 3.6).toFixed(0)} km/h`);
    if (b.u < a.u + 0.3) ecarts.push(`${id} : ${(a.u * 3.6).toFixed(0)} → ${(b.u * 3.6).toFixed(0)} km/h`);
    if (process.env.DETAIL) console.log(id, (a.u * 3.6).toFixed(0), a.part.toFixed(2), "→", (b.u * 3.6).toFixed(0), b.part.toFixed(2));
  };
  for (const f of VOITURES.filter(pris)) { const a = aFond(new Voiture(f), 50); voir(f.id, a, aFond(new Voiture(appliquerPreparationVoiture(f, pieces(3))), a.u * 1.12)); }
  for (const f of MOTOS.filter(pris)) { const a = aFond(new Moto(f), 45); voir(f.id, a, aFond(new Moto(appliquerPreparationMoto(f, pieces(3))), a.u * 1.12)); }
  assert.deepEqual(ecarts, []);
});

test("transmission : le moteur préparé seul garde la boîte d'origine, le premier niveau suffit à l'adapter, les suivants passent plus vite", () => {
  const sans = { ...pieces(3), pieces: { ...pieces(3).pieces, transmission: 0 } }, niveau = (n: number) => ({ ...pieces(3), pieces: { ...pieces(3).pieces, transmission: n } });
  for (const f of VOITURES) { assert.deepEqual(appliquerPreparationVoiture(f, sans).rapports, f.rapports, f.id); assert.deepEqual(appliquerPreparationVoiture(f, niveau(1)).rapports, appliquerPreparationVoiture(f, niveau(3)).rapports, f.id); }
  for (const f of MOTOS) assert.deepEqual(appliquerPreparationMoto(f, sans).rapports, f.rapports, f.id);
  const d = [0, 1, 2, 3].map((n) => appliquerPreparationMoto(MOTOS[0], niveau(n)).passage!); assert.ok(d[0] === 1 && d[1] < d[0] && d[2] < d[1] && d[3] < d[2]);
});
test("partie d'avant : la boîte déjà adaptée au moteur préparé reste acquise, une moto d'origine ne gagne rien", () => {
  const vieux = lirePreparation({ pieces: { moteur: 2, turbo: 0 }, debloque: { moteur: 2 } }); assert.equal(vieux.pieces.transmission, 1); assert.equal(vieux.debloque.transmission, 1); assert.equal(vieux.debloque.moteur, 2);
  assert.equal(lirePreparation({ pieces: { moteur: 0 } }).pieces.transmission, 0); assert.equal(lirePreparation({ pieces: { moteur: 2, transmission: 0 } }).pieces.transmission, 0);
});
