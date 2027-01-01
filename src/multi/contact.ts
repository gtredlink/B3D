// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur : la voiture des autres dans le calcul des chocs du jeu. Chaque jeu calcule le choc pour les deux, puis le propriétaire fait foi pour la sienne. */
import { corpsDe, heurter, rendre, type Corps } from "../physique/collisions.ts";
import type { Vehicule } from "../physique/vehicule.ts";
import type { Usager } from "../trafic.ts";
import type { ChocRecu, Joueur, Mobile, PartieMulti } from "./partie.ts";

/** En dessous (m/s), une simple poussée : chaque jeu la voit de son côté, rien à annoncer. */
const FRANC = 1;
/** Corps à présenter au calcul des chocs, à l'instant `t` de l'horloge commune. */
export function corpsDistants(p: PartieMulti, t: number): Usager[] {
  const l: Usager[] = [];
  for (const j of p.joueurs.values()) {
    const d = j.distant; if (!d?.etat) continue; d.avancer(t); if (!d.heurtable(t)) continue;
    const u = d.corps as unknown as Usager; u.type = 0; u.nom = j.p?.nom ?? "un joueur"; u.libre = 0; u.teinte = 0; l.push(u);
  }
  return l;
}
export const joueurDe = (p: PartieMulti, u: Usager | undefined): Joueur | null => { if (u) for (const j of p.joueurs.values()) if ((j.distant?.corps as unknown) === u) return j; return null; };
const mobile = (c: Mobile): Mobile => ({ x: c.x, z: c.z, cap: c.cap, vx: c.vx, vz: c.vz, w: c.w });
/** Après le calcul : retient les poussées, et annonce un choc franc à celui qui l'a subi, s'il ne l'a pas vu lui-même. */
export function releverChocs(p: PartieMulti, t: number, info: { usager?: Usager; px: number; pz: number; nx: number; nz: number; vn: number } | null, mien: Corps) {
  const vise = joueurDe(p, info?.usager);
  for (const j of p.joueurs.values()) {
    const e = j.distant?.releverPoussee(t); if (!e || j !== vise || !info || info.vn < FRANC) continue;
    if (j.distant!.noterChoc(t)) p.annoncerChoc(j, { lui: mobile(mien), moi: e, px: info.px, pz: info.pz, nx: -info.nx, nz: -info.nz, vn: info.vn, t });
  }
}
/** Au-delà (ms), un choc annoncé appartient au passé : on en garde les dégâts, pas la poussée. */
export const PERIME = 600;
/** Choc annoncé par un autre et que notre jeu n'avait pas vu : on le rejoue ici, avec notre moteur, dans la situation décrite, puis on en garde l'effet sur nous. */
export function encaisser(v: Vehicule, c: ChocRecu, autre: Pick<Corps, "m" | "I" | "dl" | "dL" | "coin">) {
  const k = corpsDe(v), moi: Corps = { ...k, ...c.moi }, lui: Corps = { ...autre, ...c.lui }; heurter(moi, lui, { px: c.px, pz: c.pz, nx: c.nx, nz: c.nz, prof: 0 });
  const u = v.u, l = v.v, w = v.lacet; k.vx += moi.vx - c.moi.vx; k.vz += moi.vz - c.moi.vz; k.w += moi.w - c.moi.w; rendre(v, k); v.subirChoc(v.u - u, v.v - l, v.lacet - w, c.vn);
}
