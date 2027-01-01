// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Écran de démarrage (#accueil, index.html) : visible dès la première image du navigateur, retiré quand le jeu est affiché. */
const ecran = typeof document === "undefined" ? null : document.getElementById("accueil");
const prochaineImage = () => new Promise<void>((ok) => { requestAnimationFrame(() => ok()); setTimeout(ok, 120); }); // onglet caché : pas d'image

/** Attend que le logo soit vraiment peint, pour que les calculs du démarrage ne figent pas un écran vide. */
export async function accueilAffiche(): Promise<void> {
  if (!ecran) return;
  await Promise.race([ecran.querySelector("img")!.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 600))]);
  await prochaineImage(); await prochaineImage();
}

let images = 0;
/** À appeler à chaque image du jeu : la première compile les matériaux, on n'ouvre le rideau qu'à la troisième. */
export function accueilImage(): void {
  if (!ecran || images > 2 || ++images < 3) return;
  ecran.classList.add("fini"); setTimeout(() => ecran.remove(), 600);
}

/** Démarrage impossible (WebGL absent, fichier manquant) : on le dit au lieu de laisser tourner la roue. */
export function accueilErreur(texte: string): void {
  if (!ecran?.isConnected || images > 2) return;
  ecran.querySelector(".piste")?.remove();
  ecran.querySelector("p.long")?.remove(); const p = ecran.querySelector("p") ?? ecran.appendChild(document.createElement("p")); p.textContent = texte;
}

/** Panne répétée en pleine partie : un message clair vaut mieux qu'une image figée. Toucher recharge. */
export function jeuFige(texte: string): void {
  if (ecran?.isConnected && images <= 2) return accueilErreur(texte);
  const b = document.createElement("button"); b.type = "button"; b.textContent = texte; b.onclick = () => location.reload();
  b.style.cssText = "position:fixed;inset:auto 12px 40%;z-index:9999;padding:18px;border:0;border-radius:14px;background:#14181f;color:#fff;font:600 17px system-ui;cursor:pointer"; document.body.append(b);
}
