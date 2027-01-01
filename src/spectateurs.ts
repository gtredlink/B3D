// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Spectateurs du circuit : terrasse d'entrée, groupes près des maisons et derrière les grillages ; commissaires, public des virages et vie du parking. Sans DOM. */
import { DEMI_ACCES, JEU_ACCES, portailAcces, reculRails, surAcces } from "./carte/circuit.ts";
import { TERRASSE, type AireTouriste } from "./carte/touriste.ts";
import { codes } from "./carte/tuileReelle.ts";
import type { Carte, DonneesMonde } from "./carte/types.ts";
import { flaner, humeur } from "./flanerie.ts";
import { lisse } from "./physique/maths.ts";
import { tirerTenue, type Pieton } from "./pietons.ts";

/** Borne stricte (inférieure à la capacité de 110 de `ModelePietons`). */
export const MAX_SPECTATEURS_CIRCUIT = 96;
export const PORTEE_SPECTATEURS = 260;
/** Le public ajouté ne se montre que de près ; et jamais plus de monde à la fois que le modèle n'en dessine. */
export const PORTEE_VIE = 150, MAX_VISIBLES = 104;

export interface ZoneGrillage { i: number; cote: 1 | -1; long: number; /** Virage connu : personnes massées derrière. */ foule?: number }
export interface GroupeSpectateurs { source: "touriste" | "maison" | "grillage"; debut: number; nb: number }

/** Part des spectateurs présents selon l'heure et la pluie (plus clairsemés le soir, la nuit et sous l'averse). */
export function partSpectateurs(heure: number, pluie: boolean): number {
  const h = ((heure % 24) + 24) % 24;
  const base = h < 6 || h > 21 ? 0.15 : h < 9 ? 0.15 + 0.85 * lisse(6, 9, h) : h <= 16.5 ? 1 : h < 20.5 ? 1 - 0.85 * lisse(16.5, 20.5, h) : 0.15;
  return pluie ? base * 0.5 : base;
}

function creerGrille(points: readonly { x: number; z: number }[]) {
  const g = new Map<number, number[]>(), cle = (x: number, z: number) => Math.floor(x / 50 + 4000) * 8000 + Math.floor(z / 50 + 4000);
  points.forEach((p, i) => { const k = cle(p.x, p.z), l = g.get(k); if (l) l.push(i); else g.set(k, [i]); });
  return { g, cle };
}

function penteLocale(carte: Carte, x: number, z: number): number {
  const y0 = carte.hauteurSol(x, z), yx = carte.hauteurSol(x + 1.5, z), yz = carte.hauteurSol(x, z + 1.5);
  return Number.isFinite(y0) && Number.isFinite(yx) && Number.isFinite(yz) ? Math.hypot(yx - y0, yz - y0) / 1.5 : Infinity;
}

function pointDerriereRails(
  x: number, z: number,
  P: readonly { x: number; z: number; tx: number; tz: number }[],
  demi: ArrayLike<number>,
  R: readonly [ArrayLike<number>, ArrayLike<number>],
  grille: Map<number, number[]>,
  cle: (x: number, z: number) => number,
  marge: number,
): boolean {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of grille.get(cle(x + a * 50, z + b * 50)) ?? []) {
    const p = P[k], lat = (x - p.x) * -p.tz + (z - p.z) * p.tx;
    if (Math.hypot(x - p.x, z - p.z) < demi[k] + R[lat > 0 ? 1 : 0][k] + marge) return false;
  }
  return true;
}

/** Emplacements dégagés autour du circuit où poser un tronçon de grillage et des spectateurs derrière. */
export function zonesGrillages(carte: Carte, donnees: DonneesMonde): ZoneGrillage[] {
  const reel = donnees.reel;
  if (!carte.circuit || !reel || reel.trace.karting || reel.trace.abords) return []; // petits circuits : clôtures relevées, pas inventées
  const c = carte.circuit.points, P = c.points, n = P.length, R = [reculRails(c, -1), reculRails(c, 1)] as const, { g, cle } = creerGrille(P);
  const aires = [...carte.stations, ...carte.garages], out: ZoneGrillage[] = [], long = 16, surVoie = surAcces(reel.trace.acces ?? []);
  let dernierS = -1e9;
  const pas = Math.max(10, Math.round(90 / c.pas));
  for (let i = Math.round(600 / c.pas); i < n - Math.round(400 / c.pas) && out.length < 8; i += pas) {
    const p = P[i]; if (p.s - dernierS < 1600) continue;
    for (const cote of [-1, 1] as const) {
      let ok = true;
      for (const ds of [-long / 2, 0, long / 2]) {
        const dRail = c.demi[i] + R[cote > 0 ? 1 : 0][i];
        const fx = p.x + p.tx * ds - p.tz * (dRail + 1.4) * cote, fz = p.z + p.tz * ds + p.tx * (dRail + 1.4) * cote;
        const sx = p.x + p.tx * ds - p.tz * (dRail + 3.2) * cote, sz = p.z + p.tz * ds + p.tx * (dRail + 3.2) * cote;
        if (reel.codeSol(sx, sz) === codes.bois || reel.dansBatiment(fx, fz, 2) || reel.dansBatiment(sx, sz, 1.5)) { ok = false; break; }
        if (carte.touriste && carte.touriste.bord(fx, fz) < 2.5) { ok = false; break; }
        if (surVoie(fx, fz, 5) || surVoie(sx, sz, 5)) { ok = false; break; }
        if (aires.some((a) => Math.hypot(fx - a.x, fz - a.z) < 25)) { ok = false; break; }
        if (!pointDerriereRails(fx, fz, P, c.demi, R, g, cle, 1.2) || !pointDerriereRails(sx, sz, P, c.demi, R, g, cle, 2.0)) { ok = false; break; }
        if (penteLocale(carte, sx, sz) > 0.45) { ok = false; break; }
      }
      if (ok) { out.push({ i, cote, long }); dernierS = p.s; break; }
    }
  }
  // Virages connus (données de la carte) : à l'extérieur, au plus près de l'abscisse demandée qui laisse la place.
  for (const [s, foule] of reel.trace.publics ?? []) {
    const vise = Math.round(s / c.pas);
    cherche: for (let k = 0; k <= 30; k++) {
      const i = (vise + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.round(8 / c.pas) + n) % n, p = P[i], dehorsVirage = p.courbure > 0 ? -1 : 1;
      for (const cote of [dehorsVirage, -dehorsVirage] as (1 | -1)[]) {
        const ok = [-9, 0, 9].every((ds) => [1.4, 2.8, 4.4].every((r) => {
          const d = (c.demi[i] + R[cote > 0 ? 1 : 0][i] + r) * cote, x = p.x + p.tx * ds - p.tz * d, z = p.z + p.tz * ds + p.tx * d;
          return !reel.dansBatiment(x, z, 1.5) && !surVoie(x, z, 5) && pointDerriereRails(x, z, P, c.demi, R, g, cle, 1.2) && penteLocale(carte, x, z) <= 0.6 && (!carte.touriste || carte.touriste.bord(x, z) >= 2.5);
        }));
        if (ok) { out.push({ i, cote, long: 20, foule }); break cherche; }
      }
    }
  }
  return out;
}

export function spectateursTouriste(a: AireTouriste, nb = 10): Pieton[] {
  let g = 41; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, t = TERRASSE;
  return Array.from({ length: nb }, (_, i): Pieton => {
    // Par deux le long de la jardinière, face à la piste ou l'un vers l'autre.
    const paire = i >> 1, second = i % 2, bavard = paire % 2 === 0, s = t.s0 + 1.1 + (paire % 3) * 2.4 + second * 0.95, d = t.d0 + 1.2 + Math.floor(paire / 3) * 7.6 + h() * 0.4, [x, z] = a.en(s, d), piste = a.cap(s) - Math.PI / 2;
    return { ...humeur(h), actif: true, t: 0, s: i * 1.7, lat: 0, voie: 0, sens: second ? 1 : -1, allure: 0, vit: 0, x, y: a.hauteurEn(s, d) + 0.02, z, cap: bavard ? a.cap(s) + (second ? Math.PI : 0) : piste + (h() - 0.5) * 0.5, phase: 0, pose: bavard ? "discute" : i % 5 === 3 ? "telephone" : "marche", fuite: 0, tenue: tirerTenue(h, { age: "adulte" }), k: i, numero: i, evite: 0, veille: 0, droit: 1 };
  });
}

function creerSpectateur(h: () => number, k: number, x: number, y: number, z: number, cap: number, pose: Pieton["pose"], sens: number): Pieton {
  return { ...humeur(h), actif: true, t: 0, s: k * 1.7, lat: 0, voie: 0, sens, allure: 0, vit: 0, x, y, z, cap, phase: 0, pose, fuite: 0, tenue: tirerTenue(h, { age: "adulte" }), k, numero: k, evite: 0, veille: 0, droit: 1 };
}

/** Construit les groupes déterministes de spectateurs autour du circuit, strictement derrière les protections. */
export function spectateursCircuit(carte: Carte, donnees: DonneesMonde): { gens: Pieton[]; rangs: Float32Array; groupes: GroupeSpectateurs[] } {
  const gens: Pieton[] = [], groupes: GroupeSpectateurs[] = [], reel = donnees.reel;
  if (!carte.circuit || !reel || reel.trace.karting) return { gens, rangs: new Float32Array(0), groupes };
  let g = 137; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const c = carte.circuit.points, P = c.points, R = [reculRails(c, -1), reculRails(c, 1)] as const, { g: grille, cle } = creerGrille(P);
  const aires = [...carte.stations, ...carte.garages], touriste = carte.touriste, surVoie = surAcces(reel.trace.acces ?? []);
  const pointSur = (x: number, z: number) =>
    pointDerriereRails(x, z, P, c.demi, R, grille, cle, 2.0) &&
    !reel.dansBatiment(x, z, 1.0) &&
    !surVoie(x, z, 5) &&
    (!touriste || touriste.bord(x, z) > 1.8) &&
    aires.every((a) => Math.hypot(x - a.x, z - a.z) > 20) &&
    penteLocale(carte, x, z) < 0.55;

  const ajouterGroupe = (source: GroupeSpectateurs["source"], liste: Pieton[]) => {
    const place = Math.min(liste.length, MAX_SPECTATEURS_CIRCUIT - gens.length);
    if (place <= 0) return;
    const debut = gens.length;
    for (let j = 0; j < place; j++) { const p = liste[j]; p.k = p.numero = gens.length; gens.push(p); }
    groupes.push({ source, debut, nb: place });
  };

  // 1) Terrasse de l'entrée touriste.
  if (touriste) {
    ajouterGroupe("touriste", spectateursTouriste(touriste, 10));
    // Petits groupes juste derrière les grillages extérieurs de l'entrée.
    for (const [s0, d0, nb] of [[19248, 63.6, 4], [19338, 70.6, 4]] as const) {
      const grp: Pieton[] = [], capPiste = touriste.cap(s0) - Math.PI / 2;
      for (let j = 0; j < nb; j++) {
        const [x, z] = touriste.en(s0 + (j - (nb - 1) / 2) * 1.15, d0 + h() * 1.2);
        if (!pointSur(x, z)) continue;
        const bavard = j % 2 === 0 && nb > 1;
        grp.push(creerSpectateur(h, j, x, carte.hauteurSol(x, z) + 0.02, z, bavard ? capPiste + (j % 4 === 0 ? 0.5 : -0.5) : capPiste + (h() - 0.5) * 0.4, j % 4 === 3 ? "telephone" : bavard ? "discute" : "marche", j % 2 ? 1 : -1));
      }
      ajouterGroupe("grillage", grp);
    }
  }

  // 2) Petits groupes près des maisons au bord du circuit, entre la maison et la glissière.
  const maisons: { s: number; i: number; b: DonneesMonde["batiments"][number]; dist: number; cote: 1 | -1 }[] = [];
  for (const b of donnees.batiments) {
    let minD = 58, minI = -1;
    for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) for (const k of grille.get(cle(b.x + a * 50, b.z + e * 50)) ?? []) {
      const d = Math.hypot(P[k].x - b.x, P[k].z - b.z);
      if (d < minD) { minD = d; minI = k; }
    }
    if (minI < 0) continue;
    const p = P[minI], lat = (b.x - p.x) * -p.tz + (b.z - p.z) * p.tx;
    maisons.push({ s: p.s, i: minI, b, dist: minD, cote: lat >= 0 ? 1 : -1 });
  }
  maisons.sort((a, b) => a.s - b.s);
  let dernierS = -1e9, nbMaisons = 0;
  for (const m of maisons) {
    if (nbMaisons >= 10 || gens.length >= MAX_SPECTATEURS_CIRCUIT - 2) break;
    if (m.s - dernierS < 65) continue;
    const p = P[m.i], dMin = c.demi[m.i] + R[m.cote > 0 ? 1 : 0][m.i] + 2.4;
    const dMax = Math.max(dMin, m.dist - Math.hypot(m.b.largeur, m.b.profondeur) * 0.5 - 1.5);
    const nb = 2 + Math.floor(h() * 3), grp: Pieton[] = [], versPiste = Math.atan2(p.tz * m.cote, -p.tx * m.cote);
    for (let j = 0; j < nb; j++) {
      const le = (j - (nb - 1) / 2) * 1.15 + (h() - 0.5) * 0.3;
      const d = Math.min(dMax, dMin + 0.6 + h() * 2.2) * m.cote;
      const x = p.x + p.tx * le - p.tz * d, z = p.z + p.tz * le + p.tx * d;
      if (!pointSur(x, z)) continue;
      const bavard = j < 2 && h() < 0.65;
      grp.push(creerSpectateur(h, j, x, carte.hauteurSol(x, z) + 0.02, z, bavard ? versPiste + (j % 2 ? -0.9 : 0.9) : versPiste + (h() - 0.5) * 0.4, j % 5 === 4 ? "telephone" : bavard ? "discute" : "marche", j % 2 ? 1 : -1));
    }
    if (grp.length >= 2) { ajouterGroupe("maison", grp); dernierS = m.s; nbMaisons++; }
  }

  // 3) Groupes derrière les grillages le long de la piste.
  for (const z of zonesGrillages(carte, donnees)) {
    if (gens.length >= MAX_SPECTATEURS_CIRCUIT - 2) break;
    if (z.foule) continue; // compté avec le public ajouté
    const p = P[z.i], dRail = c.demi[z.i] + R[z.cote > 0 ? 1 : 0][z.i], nb = 3 + Math.floor(h() * 3), grp: Pieton[] = [];
    const versPiste = Math.atan2(p.tz * z.cote, -p.tx * z.cote);
    for (let j = 0; j < nb; j++) {
      const le = (j - (nb - 1) / 2) * 1.25 + (h() - 0.5) * 0.35;
      const d = (dRail + 2.8 + h() * 1.1) * z.cote;
      const x = p.x + p.tx * le - p.tz * d, zz = p.z + p.tz * le + p.tx * d;
      if (!pointSur(x, zz)) continue;
      const bavard = j % 2 === 0 && h() < 0.55;
      grp.push(creerSpectateur(h, j, x, carte.hauteurSol(x, zz) + 0.02, zz, bavard ? versPiste + (j % 4 === 0 ? 0.8 : -0.8) : versPiste + (h() - 0.5) * 0.35, j % 5 === 4 ? "telephone" : bavard ? "discute" : "marche", j % 2 ? 1 : -1));
    }
    if (grp.length >= 2) ajouterGroupe("grillage", grp);
  }

  const rangs = Float32Array.from(gens, (_, i) => (i * 0.61803398875) % 1);
  return { gens, rangs, groupes };
}

/** Commissaires près des voies d'accès, public des virages connus, gens au parking et devant les stands. Personne n'est heurtable, personne devant un rail. */
export function vieCircuit(carte: Carte, donnees: DonneesMonde): { gens: Pieton[]; commissaires: number } {
  const gens: Pieton[] = [], reel = donnees.reel;
  if (!carte.circuit || !reel || reel.trace.karting || reel.trace.abords) return { gens, commissaires: 0 };
  let g = 913; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const c = carte.circuit.points, P = c.points, n = P.length, R = [reculRails(c, -1), reculRails(c, 1)] as const, { g: grille, cle } = creerGrille(P);
  const poser = (x: number, z: number, cap: number, pose: Pieton["pose"] = "marche") => { const q = creerSpectateur(h, gens.length, x, carte.hauteurSol(x, z) + 0.02, z, cap, pose, h() < 0.5 ? -1 : 1); gens.push(q); return q; };
  /** Cap du regard de (x, z) vers la piste au point `i`. */
  const vers = (x: number, z: number, i: number) => Math.atan2(P[i].x - x, z - P[i].z);

  // Commissaires : tenue orange, à côté de la barrière de chaque accès.
  (reel.trace.acces ?? []).forEach((l, k) => {
    const q = portailAcces(c, l), e = DEMI_ACCES + JEU_ACCES;
    let i = 0; for (let j = 1; j < n; j++) if ((P[j].x - q.x) ** 2 + (P[j].z - q.z) ** 2 < (P[i].x - q.x) ** 2 + (P[i].z - q.z) ** 2) i = j;
    let pose = 0;
    for (const [lat, av] of [[e + 0.8, 0.6], [-e - 0.8, 0.6], [e + 1.9, 1.2], [-e - 1.9, 1.2]]) {
      const x = q.x - q.tz * lat + q.tx * av, z = q.z + q.tx * lat + q.tz * av;
      if (pose > k % 2 || !pointDerriereRails(x, z, P, c.demi, R, grille, cle, 1.5) || reel.dansBatiment(x, z, 1)) continue;
      const m = poser(x, z, vers(x, z, i) + (h() - 0.5) * 0.6); pose++;
      Object.assign(m.tenue, { milieu: "travail", haut: 0xf07a22, dessus: 0xf07a22, dessusManches: true, bande: 0xe6e8ea, rayures: null, jambes: "pantalon", bas: 0xe2681a, manches: "longues", col: 0xf07a22, lisere: 0xe2681a, couvre: "casquette", teinteCouvre: 0xf07a22, pieds: "fermes", chaussures: 0x2b2b2e, semelle: 0x222225, sac: "aucun", glace: null, ceinture: null, bretelles: false, canne: false });
    }
  });
  const commissaires = gens.length;

  // Public des virages connus : deux rangs lâches derrière la clôture.
  for (const z of zonesGrillages(carte, donnees)) {
    if (!z.foule) continue; const p = P[z.i], dRail = c.demi[z.i] + R[z.cote > 0 ? 1 : 0][z.i];
    for (let j = 0; j < z.foule; j++) {
      const le = (j - (z.foule - 1) / 2) * 1.25 + (h() - 0.5) * 0.5, d = (dRail + 2.3 + (j % 2) * 1.2 + h() * 0.5) * z.cote, x = p.x + p.tx * le - p.tz * d, zz = p.z + p.tz * le + p.tx * d;
      if (pointDerriereRails(x, zz, P, c.demi, R, grille, cle, 1.8)) poser(x, zz, Math.atan2(p.tz * z.cote, -p.tx * z.cote) + (h() - 0.5) * 0.7, j % 6 === 5 ? "telephone" : j % 5 === 1 ? "discute" : "marche");
    }
  }

  // Parking : à côté de quelques voitures garées, entre elles et la place voisine.
  const garees = carte.touriste?.garees ?? [];
  for (let k = 0, m = 0; k < garees.length && m < 6; k += 2, m++) {
    const v = garees[k], cote = m % 2 ? -1 : 1, lx = Math.cos(v.cap) * cote, lz = Math.sin(v.cap) * cote, ax = Math.sin(v.cap), az = -Math.cos(v.cap);
    for (let j = 0; j < 1 + (m % 2); j++) { const x = v.x + lx * (v.l / 2 + 0.4) + ax * (j * 0.8 - 0.4), z = v.z + lz * (v.l / 2 + 0.4) + az * (j * 0.8 - 0.4); poser(x, z, m % 2 ? v.cap + (j ? 0 : Math.PI) : Math.atan2(-lx, lz), j ? "discute" : "marche"); }
  }
  // Devant l'atelier des stands, hors du passage.
  for (const a of carte.garages) {
    if (a.propre !== "stands") continue; const si = Math.sin(a.cap), co = Math.cos(a.cap);
    [-2.6, -1.6, 1.8, 3].forEach((lo, j) => { const x = a.x + si * lo + co * 1.85, z = a.z - co * lo + si * 1.85; poser(x, z, j % 2 ? a.cap + Math.PI : a.cap, j < 2 ? "discute" : "marche"); });
  }
  return { gens, commissaires };
}

/** Gestionnaire des spectateurs autour du joueur, allégé le soir et sous la pluie. */
export class SpectateursCircuit {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly gens: Pieton[];
  readonly groupes: GroupeSpectateurs[];
  private rangs: Float32Array;
  private visibles: Pieton[] = [];
  /** Public ajouté (`vieCircuit`) et rang de chacun : la qualité d'image et l'heure en montrent une part. */
  readonly vie: Pieton[]; private rangsVie: Float32Array;

  constructor(carte: Carte, donnees: DonneesMonde) {
    const res = spectateursCircuit(carte, donnees);
    this.gens = res.gens;
    this.rangs = res.rangs;
    this.groupes = res.groupes;
    const v = vieCircuit(carte, donnees); this.vie = v.gens;
    // Les commissaires sont de service dès qu'il y a du monde ; le reste arrive au hasard.
    this.rangsVie = Float32Array.from(v.gens, (_, i) => (i < v.commissaires ? 0 : (i * 0.61803398875) % 1));
  }

  actifsPour(heure: number, pluie: boolean): number {
    const part = partSpectateurs(heure, pluie); let n = 0;
    for (let i = 0; i < this.rangs.length; i++) if (this.rangs[i] < part) n++;
    return n;
  }

  pas(dt: number, x: number, z: number, heure: number, pluie: boolean, hasard: () => number = Math.random, foule = 1): readonly Pieton[] {
    const part = partSpectateurs(heure, pluie);
    this.visibles.length = 0;
    for (let i = 0; i < this.gens.length; i++) {
      const p = this.gens[i];
      const actif = this.rangs[i] < part && Math.hypot(p.x - x, p.z - z) < PORTEE_SPECTATEURS;
      p.actif = actif;
      if (!actif) continue;
      if (dt > 0) flaner(p, dt, hasard, false);
      this.visibles.push(p);
    }
    for (let i = 0; i < this.vie.length; i++) {
      const p = this.vie[i], actif = this.rangsVie[i] < part * foule && this.visibles.length < MAX_VISIBLES && Math.hypot(p.x - x, p.z - z) < PORTEE_VIE;
      p.actif = actif;
      if (!actif) continue;
      if (dt > 0) flaner(p, dt, hasard, false);
      this.visibles.push(p);
    }
    return this.visibles;
  }
}
