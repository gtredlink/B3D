// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Sauvegarde de toute la partie dans un fichier : tout ce que le jeu garde sur l'appareil, et rien d'autre. */
export interface Stockage { readonly length: number; key(i: number): string | null; getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const PREFIXE = "b3d.", TAILLE_MAX = 5_000_000;
/** Partie remplacée en dernier, au format des fichiers : elle ne part pas dans les fichiers et ne sert qu'à revenir en arrière. */
export const CLE_SECOURS = "b3d.secours.1";
const cles = (s: Stockage) => Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k): k is string => k !== null && k.startsWith(PREFIXE) && k !== CLE_SECOURS);
const estObjet = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const lireJson = (v: string): unknown => { try { return JSON.parse(v); } catch { return undefined; } };

/** Objet gardé sous cette clé ; vide s'il manque, s'il est abîmé ou si le stockage est refusé. */
export function lireObjet(s: Pick<Stockage, "getItem"> | null, cle: string): Record<string, unknown> {
  try { const o = lireJson(s?.getItem(cle) ?? ""); return estObjet(o) ? o : {}; } catch { return {}; }
}
/** Mode de jeu, tel qu'il s'ajoute aux clés : mode carrière ou bac à sable. */
export type Suffixe = "" | ".bac";
/** Ce qui appartient à la partie d'un mode ; toutes les autres clés sont des réglages, communs aux deux. */
export const CLES_PARTIE = ["b3d.garage.v1", "b3d.missions.1", "b3d.decouverte.1", "b3d.repere.1", "b3d.medailles.v1", "b3d.mondes.v1", "b3d.chronos.v1", "b3d.lieux.v1"] as const;
/** Jusqu'à la 0.1.21, positions et chronos étaient communs aux deux modes : le bac à sable en reçoit sa copie une fois. */
export function separerModes(s: Stockage | null) {
  try { for (const k of ["b3d.mondes.v1", "b3d.chronos.v1"]) { const v = s?.getItem(k); if (v && s!.getItem(`${k}.bac`) === null) s!.setItem(`${k}.bac`, v); } } catch { /* refusé ou plein : le bac à sable repart de son départ */ }
}
/** Vrai si l'appareil accepte encore d'écrire : ni navigation privée, ni stockage plein. */
export function stockageEcrit(s: Stockage | null): boolean {
  const k = `${PREFIXE}essai`;
  try { if (!s) return false; s.setItem(k, "0".repeat(2000)); s.removeItem(k); return true; } catch { try { s?.removeItem(k); } catch { /* refusé */ } return false; }
}

/** `jeu` : version du jeu qui écrit. `brut` : valeurs qui ne sont pas du JSON (la langue) ; les versions jusqu'à la 0.1.21 refusent tout le fichier si elles les trouvent dans `donnees`. */
export function exporterPartie(s: Stockage, jeu = "", date = new Date()): string {
  const donnees: Record<string, string> = {}, brut: Record<string, string> = {};
  for (const k of cles(s)) { const v = s.getItem(k); if (v !== null) (lireJson(v) === undefined ? brut : donnees)[k] = v; }
  return JSON.stringify({ format: "b3d-partie", version: 1, jeu, date: date.toISOString(), donnees, brut });
}
export const nomFichier = (date = new Date()) => `b3d-partie-${date.toISOString().slice(0, 10)}.json`;

export type Lecture = { ok: true; date: string; jeu: string; entrees: [string, string][] } | { ok: false; raison: string };
/** Contrôle un fichier sans toucher à la partie de l'appareil. */
/** Noms hérités de tout objet : ni clé ni valeur d'une vraie sauvegarde. Un fichier trafiqué s'en servirait pour bloquer le démarrage. */
const RESERVES = new Set([...Object.getOwnPropertyNames(Object.prototype), "prototype"]);
function trafique(texte: string): boolean {
  let oui = false; try { JSON.parse(texte, (k, v) => { if (RESERVES.has(k) || (typeof v === "string" && RESERVES.has(v))) oui = true; return v; }); } catch { /* texte simple */ } return oui || RESERVES.has(texte);
}
export function lirePartie(texte: string): Lecture {
  const mauvais = { ok: false as const, raison: "Ce fichier n'est pas une sauvegarde de B3D" };
  if (texte.length > TAILLE_MAX) return mauvais;
  const f = lireJson(texte.replace(/^\uFEFF/, ""));
  if (!estObjet(f) || f.format !== "b3d-partie") return mauvais;
  if (typeof f.version === "number" && f.version > 1) return { ok: false, raison: "Cette sauvegarde vient d'une version plus récente du jeu" };
  if (f.version !== 1 || !estObjet(f.donnees)) return mauvais;
  const entrees = Object.entries({ ...f.donnees, ...(estObjet(f.brut) ? f.brut : {}) }).filter(([k]) => k !== CLE_SECOURS);
  if (!entrees.length) return mauvais;
  for (const [k, v] of entrees) {
    if (!k.startsWith(PREFIXE) || typeof v !== "string") return mauvais;
    if (trafique(v)) return { ok: false, raison: "Cette sauvegarde est abîmée" };
    // Le garage porte l'argent et les véhicules : illisible, il ne remplace rien. Le reste se relit avec des valeurs d'origine.
    if (k.startsWith("b3d.garage.") && !estObjet(lireJson(v))) return { ok: false, raison: "Cette sauvegarde est abîmée" };
  }
  return { ok: true, date: typeof f.date === "string" && Number.isFinite(Date.parse(f.date)) ? f.date : "", jeu: typeof f.jeu === "string" ? f.jeu.slice(0, 20) : "", entrees: entrees as [string, string][] };
}
/** Vrai si la version `a` du jeu est plus récente que `b`. */
export function plusRecente(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  if (![...x, ...y].every(Number.isFinite)) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** Garde la partie en place à part, avant de la remplacer. `efface` : seul ce mode va être effacé. Rend faux si la place manque. */
export function mettreDeCote(s: Stockage, jeu = "", efface?: Suffixe): boolean {
  if (!cles(s).length) return true;
  try { s.setItem(CLE_SECOURS, JSON.stringify({ ...JSON.parse(exporterPartie(s, jeu)), efface })); return true; } catch { return false; }
}
/** Partie mise de côté, ou null s'il n'y en a pas. `efface` : elle l'a été par l'effacement de ce mode. */
export function partieDeCote(s: Stockage | null): { date: string; efface?: Suffixe; entrees: [string, string][] } | null {
  try {
    const x = s?.getItem(CLE_SECOURS) ?? "", l = lirePartie(x), e = lireObjet(s, CLE_SECOURS).efface;
    return l.ok ? { date: l.date, efface: e === "" || e === ".bac" ? e : undefined, entrees: l.entrees } : null;
  } catch { return null; }
}
/** Efface la partie d'un mode, mise de côté d'abord. L'autre mode et les réglages ne bougent pas. */
export function effacerPartie(s: Stockage, mode: Suffixe, jeu = ""): { ok: true } | { ok: false; raison: string } {
  const pleine = { ok: false as const, raison: "Plus assez de place sur cet appareil : votre partie n'a pas changé" };
  separerModes(s);
  if (!mettreDeCote(s, jeu, mode)) return pleine;
  try { for (const k of CLES_PARTIE) s.removeItem(k + mode); } catch { return pleine; }
  // Vide plutôt qu'absent : `separerModes` ne doit pas y remettre la position du mode carrière.
  if (mode) try { for (const k of ["b3d.mondes.v1", "b3d.chronos.v1"]) s.setItem(k + mode, "{}"); } catch { /* sans gravité */ }
  return { ok: true };
}

/** Remplace la partie de l'appareil par celle du fichier, après l'avoir mise de côté. Rien n'est touché si le fichier est mauvais ou si l'écriture échoue. */
export function importerPartie(s: Stockage, texte: string, jeu = ""): { ok: true; date: string } | { ok: false; raison: string } {
  const lu = lirePartie(texte);
  if (!lu.ok) return lu;
  const pleine = { ok: false as const, raison: "Plus assez de place sur cet appareil : votre partie n'a pas changé" };
  let avant: [string, string][], ancienne: string | null;
  try { avant = cles(s).map((k): [string, string] => [k, s.getItem(k)!]); ancienne = s.getItem(CLE_SECOURS); } catch { return pleine; }
  if (!mettreDeCote(s, jeu)) return pleine;
  try {
    for (const [k] of avant) s.removeItem(k);
    for (const [k, v] of lu.entrees) s.setItem(k, v);
  } catch {
    for (const [k] of lu.entrees) s.removeItem(k);
    s.removeItem(CLE_SECOURS);
    for (const [k, v] of avant) s.setItem(k, v);
    try { if (ancienne !== null) s.setItem(CLE_SECOURS, ancienne); } catch { /* la partie passe avant sa copie */ }
    return pleine;
  }
  return { ok: true, date: lu.date };
}
/** Reprend la partie mise de côté ; celle qu'on quitte prend sa place, on peut donc changer d'avis. */
export function reprendreDeCote(s: Stockage, jeu = "") {
  const c = partieDeCote(s), texte = s.getItem(CLE_SECOURS) ?? "";
  if (c?.efface === undefined) return importerPartie(s, texte, jeu);
  // Effacement annulé : seul ce mode revient, ce qui a été joué depuis dans l'autre est gardé.
  const siennes = new Set<string>(CLES_PARTIE.map((k) => k + c.efface)), f = JSON.parse(exporterPartie(s, jeu)) as { donnees: Record<string, string> };
  for (const k of siennes) delete f.donnees[k];
  Object.assign(f.donnees, Object.fromEntries(c.entrees.filter(([k]) => siennes.has(k))));
  return importerPartie(s, JSON.stringify(f), jeu);
}
