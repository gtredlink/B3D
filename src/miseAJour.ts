// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Site web : le navigateur garde la page plusieurs minutes, parfois des jours dans un onglet laissé ouvert. Au lancement, on relit la page du site ;
 * si elle annonce un autre fichier de jeu que celui qui tourne, on la recharge une fois. Sans réseau ou en cas de doute, le jeu démarre tel quel.
 */
const CLE = "b3d.miseajour";
/** Fichier principal annoncé par une page, « index-Ab12.js », ou "" (développement, application de bureau). */
export const fichierDe = (page: string) => /assets\/(index-[\w-]+\.js)/.exec(page)?.[1] ?? "";
/** Faut-il recharger ? Une seule fois par nouvelle version : si le rechargement rend encore l'ancienne page, on joue avec. */
export const aRecharger = (ici: string, enLigne: string, dejaTente: string | null) => Boolean(ici && enLigne && ici !== enLigne && dejaTente !== enLigne);

const surLeSite = () => typeof location !== "undefined" && location.protocol.startsWith("http");
const fichierIci = () => fichierDe([...document.querySelectorAll<HTMLScriptElement>("script[src]")].map((s) => s.src).join(" "));
async function fichierEnLigne(delai: number): Promise<string> {
  const r = await fetch(location.href, { cache: "no-store", signal: AbortSignal.timeout(delai) });
  return r.ok ? fichierDe(await r.text()) : "";
}
/** Au lancement : vrai si la page se recharge, le démarrage peut alors s'arrêter là. */
export async function chargerDerniereVersion(): Promise<boolean> {
  try {
    const ici = surLeSite() ? fichierIci() : ""; if (!ici) return false;
    const neuf = await fichierEnLigne(2500);
    if (!aRecharger(ici, neuf, sessionStorage.getItem(CLE))) return false;
    sessionStorage.setItem(CLE, neuf);
    await fetch(location.href, { cache: "reload", signal: AbortSignal.timeout(4000) }); // remplace la page gardée par le navigateur
    location.reload(); return true;
  } catch { return false; }
}
/** Onglet repris après une absence : une version plus récente est-elle en ligne ? */
export async function nouvelleVersion(): Promise<boolean> {
  try { const ici = surLeSite() ? fichierIci() : ""; return ici ? aRecharger(ici, await fichierEnLigne(4000), null) : false; } catch { return false; }
}

/** Recharge la page du site pour prendre la dernière version, en gardant le code de la partie à rejoindre. Faux si cela vient d'être tenté. */
export function rechargerPour(code: string | null, temps = Date.now()): boolean {
  try {
    if (!surLeSite() || temps - Number(sessionStorage.getItem(`${CLE}.multi`) ?? 0) < 60_000) return false; sessionStorage.setItem(`${CLE}.multi`, String(temps)); sessionStorage.removeItem(CLE);
    void fetch(location.href, { cache: "reload", signal: AbortSignal.timeout(4000) }).catch(() => {}).finally(() => { if (code) history.replaceState(null, "", `${location.pathname}${location.search}#multi=${encodeURIComponent(code)}`); location.reload(); }); return true;
  } catch { return false; }
}
const PUBLIEE = "https://gtredlink.github.io/b3d/version.json";
/** Version publiée, demandée par le jeu installé ; vide sans réseau : on joue alors avec ce qu'on a. */
export async function versionPubliee(): Promise<string> {
  try { const r = await fetch(PUBLIEE, { cache: "no-store", signal: AbortSignal.timeout(3000) }), v = ((await r.json()) as { version?: unknown }).version; return typeof v === "string" && /^\d+\.\d+\.\d+$/.test(v) ? v : ""; } catch { return ""; }
}
