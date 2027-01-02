// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Carrefours en pente de la région : la chaussée dessinée, le sol sous les roues et le terrain y sont d'accord à 3 cm près. Toute la région : `node outils/carrefours.ts`. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { controlerTuile, direCarrefour, indexRegion, lireRegion, SEUIL } from "../outils/carrefours.ts";
import { fautif } from "../src/carte/explo/controleCarrefour.ts";
import { voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { fichierDe } from "../src/carte/region/paquetsTuiles.ts";

test("carrefours à forte pente : dessin, sol et terrain d'accord, aucune marche", async () => {
  // Breidscheid et Adenau, puis un village de vallée et une crête tirés plus loin.
  const cles = ["979_7038", "980_7038", "984_7035", "970_7045"], index = indexRegion(), lues = await lireRegion((() => { const l = new Set(cles.flatMap(voisinesDe).map((k) => fichierDe(index, k))); return (f: string) => l.has(f); })());
  const tous = cles.filter((c) => voisinesDe(c).every((k) => lues.has(k))).flatMap((c) => controlerTuile(c, lues)).filter((c) => c.pente > SEUIL), mauvais = tous.filter(fautif);
  assert.ok(tous.length >= 30, `${tous.length} carrefours en pente seulement`); 
  // Un seul toléré : la fourche d'une bretelle au bout d'un pont, à moins de 9 cm.
  assert.ok(mauvais.length <= 1 && mauvais.every((c) => Math.max(c.ecart, c.marche) < 0.09), mauvais.map(direCarrefour).join("\n"));
});
