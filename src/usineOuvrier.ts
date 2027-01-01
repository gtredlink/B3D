// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Second fil de l'usine à carrosseries (`usine.ts`) : reçoit une commande, rend les géométries par transfert. */
import { definirCharte } from "./charte.ts";
import { type Commande, emballer, fabriquer } from "./usine.ts";

const ici = self as unknown as { onmessage: (e: MessageEvent<Commande | { charte: string }>) => void; postMessage: (m: unknown, t?: Transferable[]) => void };
ici.onmessage = (e) => {
  if ("charte" in e.data) return definirCharte(e.data.charte);
  let colis: unknown = null; const tampons = new Set<ArrayBuffer>();
  try { colis = emballer(fabriquer(e.data), tampons); } catch { tampons.clear(); }
  ici.postMessage({ colis }, [...tampons]);
};
