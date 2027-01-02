// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Conducteurs descendus après un petit choc (`constatPnj.ts`), ajoutés à la foule des passants : mêmes pièces, aucun appel de dessin de plus. */
import { humeur } from "./flanerie.ts";
import { foulee, tirerTenue, type Pieton } from "./pietons.ts";
import type { Usager } from "./trafic.ts";

export class VueConstat {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private vus = new Map<Usager, Pieton>(); private horloge = 0;
  gens: Pieton[] = [];
  /** Vient de chez l'hôte ou d'ici, l'endroit est suivi en douceur. Il ne court que s'il s'écarte : une image longue ne doit pas le faire passer pour un coureur. */
  suivre(usagers: readonly Usager[], dt: number, sol: (x: number, z: number, y?: number) => number) {
    this.horloge += dt; if (!this.vus.size && !usagers.some((o) => o.dehors)) return;
    for (const o of this.vus.keys()) if (!o.dehors || !usagers.includes(o)) this.vus.delete(o);
    for (const o of usagers) {
      const q = o.dehors; if (!q) continue; let p = this.vus.get(o);
      if (!p) {
        let g = (o.type * 7919 + o.teinte * 131 + Math.round(o.dL * 1000)) % 2147483646 + 1; const h = () => (g = (g * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 5; k++) h();
        p = { actif: true, t: 0, s: 0, lat: 0, voie: 0, sens: q.tour, allure: 1.3, vit: 0, x: q.x, y: 0, z: q.z, cap: q.cap, phase: 0, pose: "marche", fuite: 0, tenue: { ...tirerTenue(h, { milieu: "ville", age: h() < 0.15 ? "aine" : "adulte" }), sac: "aucun", glace: null }, k: 0, numero: 0, evite: 0, veille: 0, droit: 1, penche: 0, ...humeur(h) }; this.vus.set(o, p);
      }
      const f = dt > 0 ? 1 - Math.exp(-dt / 0.06) : 0, x = p.x, z = p.z; if (Math.hypot(q.x - p.x, q.z - p.z) > 4) { p.x = q.x; p.z = q.z; } else { p.x += (q.x - p.x) * f; p.z += (q.z - p.z) * f; }
      if (dt > 0) { p.vit += (Math.min(q.vit > 2 ? 6 : 1.6, Math.hypot(p.x - x, p.z - z) / dt) - p.vit) * Math.min(1, dt * 8); p.cap += Math.atan2(Math.sin(q.cap - p.cap), Math.cos(q.cap - p.cap)) * f; p.penche! += ((q.pose === "penche" ? 0.62 : 0) - p.penche!) * Math.min(1, dt * 4); if (p.penche! < 0.01) p.penche = 0; }
      p.phase = (p.phase + (p.vit * dt * 6.283) / ((0.9 + 0.35 * p.vit) * foulee(p.tenue))) % 6.2832;
      p.pose = q.pose === "parle" ? "discute" : "marche"; p.sens = q.tour; p.tic = this.horloge; p.tete = q.pose === "parle" ? 0.15 * Math.sin(this.horloge * 0.7 + p.decale) : 0; p.y = sol(p.x, p.z, o.y === undefined ? undefined : o.y + 0.5);
    }
    this.gens = [...this.vus.values()];
  }
}
