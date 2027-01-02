// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { coinsDePlage, toilesDe } from "../src/carte/rivages.ts";
import { avecFonds, Flaneurs, fondsDe, pointFond, solsFond } from "../src/fondLieux.ts";

test("plages : chacune descend jusqu'à l'eau par une pente douce, sans forêt sur le sable", () => {
  const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom), carte = avecCampagne(avecFonds(construireCarteMonde(d), d), d), C = campagneDe(carte)!;
  const plages = fondsDe(carte).filter((f) => f.l.genre === "plage" && f.l.anse);
  assert.ok(plages.length >= 3, `${plages.length} plages`);
  for (const f of plages) {
    const H = (u: number) => { const q = pointFond(f, u, 0); return d.hauteurNaturelle(q.x, q.z); };
    const A = f.l.anse!; let eau = 0; if (A.lagune) eau = 40; else for (let u = 10; u < 260 && !eau; u += 2) if (H(u) < 0) eau = u;
    assert.ok(eau > 0, `${f.l.id} : pas d'eau à moins de 260 m`);
    for (let u = 30; u < eau; u += 4) {
      assert.ok(Math.abs(H(u + 4) - H(u)) / 4 < 0.45, `${f.l.id} : ressaut à ${u} m`);
      const q = pointFond(f, u, 0); for (const m of C.massifs) assert.ok(Math.hypot(m.x - q.x, m.z - q.z) > 4, `${f.l.id} : bois sur le sable à ${u} m`);
    }
  }
});

test("plages : rien sous l'eau, et du monde sur le sable dans la journée, les enfants jamais seuls", () => {
  const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom), carte = avecFonds(construireCarteMonde(d), d); let lagunes = 0;
  for (const f of fondsDe(carte).filter((f) => f.l.genre === "plage" && f.l.anse)) {
    const A = f.l.anse!, sec = (u: number, w: number, quoi: string) => { const q = pointFond(f, u, w), h = carte.hauteurSol(q.x, q.z) - A.niveau; assert.ok(h > 0.3, `${f.l.id} : ${quoi} à ${h.toFixed(2)} m de l'eau (${u.toFixed(1)}, ${w.toFixed(1)})`); assert.ok((carte.bordRoute?.(q.x, q.z) ?? 9) > 1, `${f.l.id} : ${quoi} sur la route`); };
    const coins = coinsDePlage(f.l, f.x0 + 34, f.z0), toiles = f.l.sauvage ? [] : toilesDe(A, f.x0, f.z0, f.m); if (A.lagune) lagunes++;
    for (const c of coins) { const u = c.u - f.x0, w = (c.w - f.z0) * f.m; for (const du of [-1.8, 1]) for (const dw of [-1.3, 1.3]) sec(u + du, w + dw, c.sorte); if (c.qui.some((q) => q.enfant)) assert.ok(c.qui.some((q) => !q.enfant)); }
    for (const t of toiles) { sec(t.u, t.w, "parasol"); for (const s of t.serviettes) for (const e of [-0.95, 0.95]) sec(t.u + s.du + e, t.w + s.dw, "serviette"); assert.ok(t.qui.every((q) => t.serviettes.some((s) => s.du === q.du && s.dw === q.dw)), "assis à côté de sa serviette"); }
    for (const { r, m } of solsFond(f)) if (m === "bois") sec(r[1] - f.x0, (((r[2] + r[3]) / 2) - f.z0) * f.m, "chemin de planches");
    const F = new Flaneurs(carte, [f]), poses = (h: number, part = 1) => { F.heure = h; F.pas(1 / 60, 1e6, 1e6, part, []); F.pas(1 / 60, f.l.x, f.l.z, part, []); return F.gens.filter((g) => g.actif && ["assis", "allonge", "transat"].includes(g.pose)); };
    for (const h of [9.5, 12, 15, 18]) { const n = poses(h); assert.ok(n.length >= (f.l.sauvage ? 2 : 10) && n.length <= 30, `${f.l.id} à ${h} h : ${n.length} installés`); for (const g of n) if (g.tenue.age === "enfant") assert.ok(n.some((a) => a.tenue.age !== "enfant" && Math.hypot(a.x - g.x, a.z - g.z) < 4), `${f.l.id} : enfant seul`); }
    assert.equal(poses(2).length, 0, `${f.l.id} : baigneurs à 2 h`); assert.ok(poses(15, 0.15).length <= 6, "image fluide : peu de monde");
    const enfants = F.gens.filter((g) => g.tenue.age === "enfant"); for (const g of enfants) assert.ok(g.tenue.manches === "courtes" && (g.tenue.jambes === "short" || g.tenue.jambes === "jupe" || g.tenue.jambes === "robe"));
    // Les plus proches du joueur d'abord
    F.heure = 15; F.pas(1 / 60, 1e6, 1e6, 0.5, []); F.pas(1 / 60, f.l.x, f.l.z, 0.5, []); const D = (actif: boolean) => F.gens.filter((g) => g.actif === actif && g.pose !== "marche" && g.pose !== "discute" && g.pose !== "telephone").map((g) => Math.hypot(g.x - f.l.x, g.z - f.l.z)); const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length; if (!f.l.sauvage && D(false).length) assert.ok(moyenne(D(true)) < moyenne(D(false)) - 5, `${f.l.id} : places lointaines avant les proches`);
  }
  assert.ok(lagunes > 0);
});

test("plage : l'enfant marche main dans la main avec l'adulte, sans s'en écarter", () => {
  const p = MONDES_PRETS[0], d = genererMonde(p.graine, p.id, p.nom), carte = avecFonds(construireCarteMonde(d), d), f = fondsDe(carte).find((f) => f.l.genre === "plage" && !f.l.anse!.lagune)!, F = new Flaneurs(carte, [f]); F.heure = 15; let mains = 0, n = 0;
  for (let i = 0; i < 60 * 90; i++) { F.pas(1 / 60, f.l.x, f.l.z, 1, []); if (i > 120) for (const g of F.gens) if (g.actif && g.avec) { n++; if (g.main && g.avec.main === -g.main) mains++; assert.ok(g.avec.tenue.age !== "enfant" && Math.hypot(g.x - g.avec.x, g.z - g.avec.z) < 2.5, `à ${Math.hypot(g.x - g.avec.x, g.z - g.avec.z).toFixed(1)} m`); } }
  assert.ok(n > 1000 && mains / n > 0.6, `main donnée ${mains}/${n}`);
});
