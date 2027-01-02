// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
/** À l'arrêt, gaz et frein à fond pendant 2 s. Rend ce que la roue la plus rapide patine (m/s) et le chemin fait. */
function essayer(v: any, tc: boolean) {
  const moto = v instanceof Moto, R = moto ? v.fiche.rayonArriere : v.fiche.rayonRoue;
  v.aides = { ...v.aides, ...NIVEAUX.sport.aides, origine: false, antipatinage: tc, stabilite: tc, boiteAuto: true, modeBoite: "route" }; v.placer(0, 0, 0, sol, 0);
  for (let i = 0; i < 200; i++) v.pas(COMMANDES_NEUTRES, sol);
  let roue = 0; for (let i = 0; i < 2000; i++) { v.pas({ ...COMMANDES_NEUTRES, gaz: 1, freinAvant: 0.92, freinArriere: 0.35 }, sol); if (i > 1200) roue = Math.max(roue, ...(moto ? [v.roueAr] : v.roues.map((r: any) => r.w)).map((w: number) => w * R)); }
  return { roue, chemin: Math.hypot(v.x, v.z), canon: v.canon.tenu as boolean, debout: !v.chute, cale: Boolean(v.ennuis.cale) };
}
// Un véhicule sur cinq, toutes transmissions confondues : le parc entier se passe au banc (`banc-burn.mts`).
const parc = <T,>(l: readonly T[]) => l.filter((_, i) => i % 5 === 0);

test("gaz et frein à l'arrêt sans antipatinage : la moto brûle sa gomme sur place", () => {
  for (const f of parc(MOTOS)) { const r = essayer(new Moto(f), false); assert.ok(r.roue > 3 && r.chemin < 1 && r.debout && !r.cale, `${f.id} ${JSON.stringify(r)}`); }
});
test("gaz et frein à l'arrêt sans antipatinage : la voiture brûle sa gomme, ou arme son départ canon si elle en a un", () => {
  for (const f of parc(VOITURES)) { const v = new Voiture(f), r = essayer(v, false); assert.ok((r.canon || r.roue > 3) && r.chemin < 1 && !r.cale, `${f.id} ${JSON.stringify(r)}`); if ((v as any).aCanon) assert.ok(r.canon, f.id); }
});
test("antipatinage en service : au frein, le moteur est retenu, rien ne patine ni n'avance", () => {
  for (const [f, v] of [...parc(MOTOS).map((f) => [f, new Moto(f)] as const), ...parc(VOITURES).map((f) => [f, new Voiture(f)] as const)]) { const r = essayer(v, true); assert.ok(r.roue < 1 && r.chemin < 0.5 && r.debout && !r.cale, `${f.id} ${JSON.stringify(r)}`); }
});
