// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Réserve de son. Trop courte, elle se vide quand la machine est prise et le son se coupe un instant ; trop longue, le moteur répond en retard. Elle part courte et s'allonge d'un cran, au lancement suivant, sur une machine où des coupures ont été relevées en roulant.
const CLE = "b3d.coupures";
/** Réserve demandée (s) selon le nombre de parties où le son a été coupé. */
export const RESERVES = [0.07, 0.1, 0.13] as const;
export const reserveSon = (fois: number) => RESERVES[Math.min(RESERVES.length - 1, Math.max(0, Math.floor(fois) || 0))];
export function lireCoupures(): number { try { return Number(localStorage.getItem(CLE)) || 0; } catch { return 0; } }
export function noterCoupures() { try { localStorage.setItem(CLE, String(Math.min(RESERVES.length - 1, lireCoupures() + 1))); } catch { /* stockage refusé : la réserve reste courte */ } }
/** Nombre de trous comptés par le navigateur depuis l'ouverture du son ; null s'il ne sait pas. Deux noms selon sa version. */
export function trousDe(c: object): number | null {
  const q = c as { playbackStats?: { underrunEvents?: number }; playoutStats?: { fallbackFramesEvents?: number } }, n = q.playbackStats?.underrunEvents ?? q.playoutStats?.fallbackFramesEvents;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}
