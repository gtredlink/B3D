// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Pays d'origine des véhicules et filtrage du sélecteur : logique pure, sans DOM. */
import { MARQUES, MARQUES_PRETEES, marqueDe } from "./marques.ts";

export type Genre = "moto" | "voiture";
export interface FicheFiltrable { nom: string; categorie: string; architecture: string; description: string; marque?: string }

/** Marque → pays, tiré du registre des marques (seule source). Aucune marque ne sert aujourd'hui deux pays. */
export const PAYS_DES_MARQUES: ReadonlyMap<string, string> = new Map([...MARQUES.voiture, ...MARQUES.moto, ...MARQUES_PRETEES].map((m) => [m.nom, m.pays]));

export const paysDe = (genre: Genre, f: { marque?: string }) => marqueDe(genre, f.marque)?.pays ?? "";

// Drapeaux simplifiés, dessinés dans un cadre 18 × 12.
const fond = (c: string) => `<path fill="${c}" d="M0 0h18v12H0z"/>`;
const bandesV = (a: string, b: string, c: string) => `${fond(b)}<path fill="${a}" d="M0 0h6v12H0z"/><path fill="${c}" d="M12 0h6v12h-6z"/>`;
const bandesH = (a: string, b: string, c: string) => `${fond(b)}<path fill="${a}" d="M0 0h18v4H0z"/><path fill="${c}" d="M0 8h18v4H0z"/>`;
export const DRAPEAUX: Record<string, string> = {
  Chine: `${fond("#de2910")}<path fill="#ffde00" d="M3.6 1.4l.6 1.7H6l-1.400 1 .5 1.700-1.5-1-1.500 1 .5-1.700-1.400-1h1.800z"/><g fill="#ffde00"><circle cx="7" cy="1.3" r=".5"/><circle cx="8.2" cy="2.6" r=".5"/><circle cx="8.2" cy="4.4" r=".5"/><circle cx="7" cy="5.6" r=".5"/></g>`,
  "Corée du Sud": `${fond("#fff")}<path fill="#cd2e3a" d="M6 6a3 3 0 0 1 6 0z"/><path fill="#0047a0" d="M6 6a3 3 0 0 0 6 0z"/><path stroke="#111" stroke-width=".5" d="M2.2 3.2l2-2.2M3 3.8l2-2.200M13 1l2.800 2.200M12.400 1.800l2.600 2M2.200 8.800l2 2.200M3 8.200l2 2.200M13 11l2.800-2.200M12.400 10.200l2.600-2"/>`,
  Tchéquie: `${fond("#fff")}<path fill="#d7141a" d="M0 6h18v6H0z"/><path fill="#11457e" d="M0 0l9 6-9 6z"/>`,
  Allemagne: bandesH("#111", "#d00", "#fc0"),
  Autriche: bandesH("#c8102e", "#fff", "#c8102e"),
  Canada: `${fond("#fff")}<path fill="#d52b1e" d="M0 0h4.5v12H0zM13.5 0H18v12h-4.5zM9 2l1 2 1.6-.5-.6 2.6 1.6-.3-.5 1.5 1 .4-2.3 1.8.2.9-1.8-.3v1.7h-.4V10.1L7.2 10.4l.2-.9L5.1 7.7l1-.4-.5-1.5 1.6.3-.6-2.6L8 4z"/>`,
  Croatie: `${bandesH("#e0182d", "#fff", "#171796")}<path fill="#fff" d="M6 2h6v6l-3 2-3-2z"/><path fill="#e0182d" d="M6 2h2v2H6zm4 0h2v2h-2zM8 4h2v2H8zM6 6h2v2H6zm4 0h2v2h-2z"/>`,
  "États-Unis": `${fond("#fff")}<path stroke="#b22234" stroke-width="1.72" d="M0 .86h18M0 4.3h18M0 7.72h18M0 11.14h18"/><path fill="#3c3b6e" d="M0 0h8v6H0z"/><path stroke="#fff" stroke-width="1" stroke-linecap="round" stroke-dasharray="0 2.4" d="M1.6 1.6h5M1.6 4.2h5"/>`,
  Espagne: `${fond("#aa151b")}<path fill="#f1bf00" d="M0 3h18v6H0z"/><path fill="#aa151b" d="M4.4 4.4h2.2v2.4L5.5 7.8 4.4 6.8z"/>`,
  France: bandesV("#0055a4", "#fff", "#ef4135"),
  Inde: `${bandesH("#f93", "#fff", "#138808")}<circle cx="9" cy="6" r="1.5" fill="none" stroke="#008" stroke-width=".7"/>`,
  Italie: bandesV("#009246", "#fff", "#ce2b37"),
  Japon: `${fond("#fff")}<circle cx="9" cy="6" r="3.4" fill="#bc002d"/>`,
  Roumanie: bandesV("#002b7f", "#fcd116", "#ce1126"),
  "Royaume-Uni": `${fond("#012169")}<path stroke="#fff" stroke-width="2.4" d="M0 0l18 12M18 0L0 12"/><path stroke="#c8102e" stroke-width=".9" d="M0 0l18 12M18 0L0 12"/><path stroke="#fff" stroke-width="4" d="M9 0v12M0 6h18"/><path stroke="#c8102e" stroke-width="2.4" d="M9 0v12M0 6h18"/>`,
  Suède: `${fond("#006aa7")}<path stroke="#fecc00" stroke-width="2.4" d="M6.5 0v12M0 6h18"/>`,
};

export interface Filtres { categorie?: string; marque?: string; pays?: string; cherche?: string }
export const simple = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const correspond = (f: FicheFiltrable, cherche: string) => simple(`${f.nom} ${f.categorie} ${f.architecture} ${f.description}`).includes(simple(cherche));

/** Tous les filtres se cumulent ; un filtre vide ne retient rien. */
export function filtrer<F extends FicheFiltrable>(genre: Genre, fiches: readonly F[], { categorie, marque, pays, cherche }: Filtres): F[] {
  return fiches.filter((f) => (!categorie || f.categorie === categorie) && (!marque || f.marque === marque) && (!pays || paysDe(genre, f) === pays) && (!cherche || correspond(f, cherche)));
}

/** Compteurs des filtres sur les fiches réellement proposées par la vue : chacun tient compte des autres filtres, pas de lui-même. */
export function compterFiltres<F extends FicheFiltrable>(genre: Genre, fiches: readonly F[], x: Filtres) {
  const categories = new Map<string, number>(), marques = new Map<string, number>(), un = (m: Map<string, number>, k?: string) => { if (k) m.set(k, (m.get(k) ?? 0) + 1); };
  for (const f of filtrer(genre, fiches, { ...x, categorie: "" })) un(categories, f.categorie);
  for (const f of filtrer(genre, fiches, { ...x, marque: "" })) un(marques, f.marque);
  return { categories, marques, pays: compterPays(genre, filtrer(genre, fiches, { ...x, pays: "", marque: "" })) };
}

/** Pays présents dans ces fiches avec leur nombre de véhicules, par ordre alphabétique. */
export function compterPays(genre: Genre, fiches: readonly { marque?: string }[]): [string, number][] {
  const n = new Map<string, number>();
  for (const f of fiches) { const p = paysDe(genre, f); if (p) n.set(p, (n.get(p) ?? 0) + 1); }
  return [...n].sort((a, b) => a[0].localeCompare(b[0], "fr"));
}
