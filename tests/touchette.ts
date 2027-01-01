// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Petite touchette en piste : allure du pilote touché, rapportée à celle de son jumeau que personne ne touche. */
import { readFileSync } from "node:fs"; import { construireCarteMonde } from "../src/carte/mondeProcedural.ts"; import { telechargerCarteReelle } from "../src/carte/mondeReel.ts"; import { chocs } from "../src/chocs.ts"; import { Voiture } from "../src/physique/voiture.ts"; import { TraficCircuit } from "../src/traficCircuit.ts"; import { TYPES } from "../src/trafic.ts"; import { voitureParId } from "../src/voitures.ts";
const nom = process.env.CIRCUIT ?? "vermandois", d = await telechargerCarteReelle(`public/cartes/${nom}`, async (f: string) => JSON.parse(readFileSync(f, "utf8"))), c = construireCarteMonde(d).circuit!.points;
export const CAS = ["arrière", "avant", "côté", "rail"] as const;
export function touchette(cas: typeof CAS[number], qui: "pilote" | "joueur", ecart: number, T: number, graine: number, deux: boolean) {
  const sim = (touche: boolean) => {
    let mur: any = null; const t = new TraficCircuit({ points: c, mouille: () => false, decor: () => (mur ?? []) } as any), j = new Voiture(voitureParId("gt3rs")), p = c.points[0], garer = () => { j.x = p.x - p.tz * 60; j.z = p.z + p.tx * 60; j.u = j.v = 0; }; garer(); (t as any).graine = graine; t.regler(14, j.x, j.z);
    let force = 0; const tb = t as any, butter = tb.butter?.bind(t); if (butter) tb.butter = (o: any) => { const f = butter(o); force = Math.max(force, f); return f; };
    const k = t.usagers.findIndex((o) => Boolean(TYPES[o.type].deux) === deux), b = t.usagers.findIndex((o, i) => i !== k && o.dl > 0.7); if (k < 0) return null; const a = t.usagers[k], e = t.etats[k], us = t.usagers as any[], tt = t as any, v: number[] = []; let v0 = 0, libre = false, arret = false, contact = false;
    for (let n = 0; n < (T + 8) * 100; n++) {
      const h = n / 100;
      if (h === T) { v0 = a.vit; if (touche) { const cote = a.d > 0 ? -1 : 1, E = ecart / 3.6, av = cas === "arrière" ? -1 : cas === "avant" ? 1 : 0;
        if (cas === "rail") { const P = c.points[e.i], s = Math.sign(a.d) || 1; e.emporte = true; e.e += s * (c.demi[e.i] + 0.15) - a.d; e.ev = s * E - (tt.ligneDe(k, e.i + 1) - tt.ligneDe(k, e.i)) / c.pas * a.vit; tt.situer(k); const D = a.d + s * (a.dl + 0.12), q = (n: number) => { const Q = c.points[(e.i + n + c.points.length) % c.points.length]; return [Q.x - Q.tz * D, Q.z + Q.tx * D]; }; mur = []; for (let n = -6; n < 150; n += 3) { const [x1, z1] = q(n), [x2, z2] = q(n + 3); mur.push({ forme: "segment", x1, z1, x2, z2, r: 0.1, nom: "rail" }); } }
        else if (qui === "pilote") { const o = us[b], q = t.etats[b], L = a.dL + o.dL - 0.02; Object.assign(q, { e: 0, ev: 0, tenu: null, vise: 0 }); o.s = a.s + av * L; q.i = tt.rang(o.s); o.vit = Math.max(0, a.vit - av * E); q.e = a.d + (av ? 0.2 : cote * (a.dl + o.dl - 0.02)) - tt.ligneDe(b, q.i); q.ev = av ? 0 : e.ev + ((tt.ligneDe(k, e.i + 1) - tt.ligneDe(k, e.i)) * a.vit - (tt.ligneDe(b, q.i + 1) - tt.ligneDe(b, q.i)) * o.vit) / c.pas - cote * E; tt.situer(b); }
        else { const sn = Math.sin(a.cap), cs = -Math.cos(a.cap), g = j.gabarit, l = av ? 0.2 : cote * (a.dl + g.demiLargeur - 0.02), m = av * (a.dL + g.demiLongueur - 0.02); j.cap = a.cap; j.y = a.y ?? 0; j.x = a.x + sn * m - cs * l; j.z = a.z + cs * m + sn * l; j.u = a.vit - av * E; j.v = av ? 0 : -cote * E; } } }
      if (touche && qui === "joueur" && cas !== "rail" && h >= T && h < T + 0.4) { j.x += (Math.sin(j.cap) * j.u + Math.cos(j.cap) * j.v) * 0.01; j.z += (-Math.cos(j.cap) * j.u + Math.sin(j.cap) * j.v) * 0.01; if (chocs(j, { usagers: [a], liberer: (o: any) => t.liberer(o), toucher: (o: any, vn: number) => tt.toucher?.(o, vn) ?? false } as any, () => []) > 0) contact = true; } else if (qui === "joueur" && h >= T + 0.4) garer();
      const ante = a.vit; t.pas(0.01, j, (x: any, y: any) => { if (x === a || y === a) contact = true; }); if (cas === "rail" && h >= T && Math.abs(a.vit - ante) > 0) contact = true;
      if (h >= T) { if (a.libre) libre = true; if (e.ia.hors) arret = true; v.push(a.vit); }
    }
    return { v, v0, libre, arret, contact, force, fiche: TYPES[a.type].fiche };
  };
  const t = sim(true), n = sim(false); if (!t || !n || n.v0 < 6) return null; let pire = 1; for (let i = 300; i < 800; i++) pire = Math.min(pire, t.v[i] / Math.max(1, n.v[i]));
  if (process.env.VOIR) console.log(cas, qui, ecart, T, graine, t.fiche, [0, 50, 100, 150, 200, 300, 400, 600].map((i) => `${t.v[i].toFixed(1)}/${n.v[i].toFixed(1)}`).join(" "), t.libre ? "ÉPAVE" : "", t.arret ? "écart" : ""); return { v0: n.v0 * 3.6, a3: t.v[300] / Math.max(1, n.v[300]), pire, libre: t.libre, arret: t.arret, contact: t.contact, force: t.force * 3.6 };
}
/** Graines dont le plateau compte une moto. */
export const MOTOS: number[] = []; for (let g = 1; g < 60 && MOTOS.length < 2; g++) { const t = new TraficCircuit({ points: c, mouille: () => false }), p = c.points[0]; (t as any).graine = g; t.regler(14, p.x - p.tz * 60, p.z + p.tx * 60); if (t.usagers.some((o) => TYPES[o.type].deux)) MOTOS.push(g); }
