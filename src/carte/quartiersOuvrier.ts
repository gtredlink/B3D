// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Second fil des quartiers (`filQuartiers.ts`) : refait la carte une fois, puis calcule les secteurs demandés. */
import { emballer } from "../usine.ts";
import type { DemandeQuartier, ReponseQuartier } from "./filQuartiers.ts";
import { calculateur } from "./calculQuartiers.ts";

const ici = self as unknown as { onmessage: (e: MessageEvent<DemandeQuartier>) => void; postMessage: (m: ReponseQuartier, t?: Transferable[]) => void };
let calculer: ReturnType<typeof calculateur> | null = null;
ici.onmessage = (e) => {
  if ("monde" in e.data) { calculer = calculateur(e.data.monde); ici.postMessage({ pret: true }); return; }
  let colis: unknown = null; const tampons = new Set<ArrayBuffer>(), { n, x0, z0 } = e.data;
  try { colis = emballer(calculer!(x0, z0), tampons); } catch (err) { console.warn("quartier calculé sur place :", err); tampons.clear(); }
  ici.postMessage({ n, colis }, [...tampons]);
};
