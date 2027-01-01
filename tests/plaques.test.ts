// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { assembler } from "../src/autoCaisse.ts";
import { M, N, P } from "../src/autoCoque.ts";
import { VOITURES } from "../src/voitures.ts";

const BLEU = 0x1c4da0;
test("plaques : posées contre la tôle, sur tout le parc", () => {
  const rates: string[] = [];
  for (const f of VOITURES) {
    const v = f.visuel, { so } = assembler({ id: f.id, carrosserie: v.carrosserie, signature: v.signature, L: f.longueur, l: f.largeur, h: v.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique }, v.couleur, 1), w = so.v;
    for (let k = 0; k < so.nt; k++) {
      if (so.c[k] !== BLEU || (so.p[k] !== P.PC_AV && so.p[k] !== P.PC_AR)) continue;
      const o = k * 27, s = Math.sign(w[o + 2]), x = (w[o] + w[o + 9] + w[o + 18]) / 3, y = (w[o + 1] + w[o + 10] + w[o + 19]) / 3, z = (w[o + 2] + w[o + 11] + w[o + 20]) / 3;
      // Première matière derrière la bande bleue, plaque et support exclus.
      let pres = 9;
      for (let t = 0, q = 0; t < so.nt; t++, q += 27) {
        if (so.m[t] === M.VIDE || so.c[t] === BLEU || so.c[t] === 0xe8e9e4) continue;
        const ax = w[q] - x, ay = w[q + 1] - y, bx = w[q + 9] - x, by = w[q + 10] - y, cx = w[q + 18] - x, cy = w[q + 19] - y, a = bx * cy - by * cx, b = cx * ay - cy * ax, c = ax * by - ay * bx;
        if ((a < 0 || b < 0 || c < 0) && (a > 0 || b > 0 || c > 0)) continue; const d = a + b + c; if (Math.abs(d) < 1e-9) continue;
        const e = s * (z - (a * w[q + 2] + b * w[q + 11] + c * w[q + 20]) / d); if (e > (so.c[t] === 0x0b0c0e && so.n[t] === N.AJOUT ? 0.0075 : -0.004)) pres = Math.min(pres, e);
      }
      // `groupeb` : plaque tendue devant une prise d'air ouverte, comme sur le modèle.
      if (pres > 0.03 && pres < 9 && f.id !== "groupeb") { rates.push(`${f.id} ${s < 0 ? "avant" : "arrière"} : ${(pres * 1000).toFixed(0)} mm`); break; }
    }
  }
  assert.deepEqual(rates, []);
});

test("joints de hayon, de malle et de capot : taillés dans la tôle, jamais un ruban posé devant qui dépasse de la silhouette", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  for (const f of readdirSync("src/portraits")) assert.doesNotMatch(readFileSync(`src/portraits/${f}`, "utf8"), /filetFace\(o, -?1, [^;]*?, joint\)/, `${f} : employer jointFace`);
});
