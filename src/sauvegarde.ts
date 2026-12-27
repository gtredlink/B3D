/** Sauvegarde de toute la partie dans un fichier : tout ce que le jeu garde sur l'appareil, et rien d'autre. */
export interface Stockage { readonly length: number; key(i: number): string | null; getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const PREFIXE = "b3d.", TAILLE_MAX = 5_000_000;
const cles = (s: Stockage) => Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k): k is string => k !== null && k.startsWith(PREFIXE));

export function exporterPartie(s: Stockage, date = new Date()): string {
  return JSON.stringify({ format: "b3d-partie", version: 1, date: date.toISOString(), donnees: Object.fromEntries(cles(s).map((k) => [k, s.getItem(k)])) });
}
export const nomFichier = (date = new Date()) => `b3d-partie-${date.toISOString().slice(0, 10)}.json`;

/** Remplace la partie de l'appareil par celle du fichier. Rien n'est touché si le fichier est mauvais ou si l'écriture échoue. */
export function importerPartie(s: Stockage, texte: string): { ok: true; date: string } | { ok: false; raison: string } {
  const mauvais = { ok: false as const, raison: "Ce fichier n'est pas une sauvegarde de B3D" };
  if (texte.length > TAILLE_MAX) return mauvais;
  let lu: unknown;
  try { lu = JSON.parse(texte); } catch { return mauvais; }
  const f = lu as { format?: unknown; version?: unknown; date?: unknown; donnees?: unknown } | null;
  if (!f || f.format !== "b3d-partie" || !f.donnees || typeof f.donnees !== "object") return mauvais;
  if (f.version !== 1) return { ok: false, raison: "Cette sauvegarde vient d'une version plus récente du jeu" };
  const entrees = Object.entries(f.donnees as Record<string, unknown>);
  if (!entrees.length) return mauvais;
  for (const [k, v] of entrees) {
    if (!k.startsWith(PREFIXE) || typeof v !== "string") return mauvais;
    try { JSON.parse(v); } catch { return mauvais; }
  }
  const avant = cles(s).map((k) => [k, s.getItem(k)!] as const);
  try {
    for (const [k] of avant) s.removeItem(k);
    for (const [k, v] of entrees) s.setItem(k, v as string);
  } catch {
    for (const [k] of entrees) s.removeItem(k);
    for (const [k, v] of avant) s.setItem(k, v);
    return { ok: false, raison: "Plus assez de place sur cet appareil : votre partie n'a pas changé" };
  }
  return { ok: true, date: typeof f.date === "string" ? f.date : "" };
}
