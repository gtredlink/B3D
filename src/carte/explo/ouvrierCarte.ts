// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Web Worker : réseau, cache et conversion des cartes réelles, hors du fil d'affichage. */
import { CacheTuiles, magasinNavigateur } from "./cacheTuiles.ts";
import { lecteur } from "./sourcesReelles.ts";
import { TuilesEnDirect } from "./tuilesEnDirect.ts";

let s: TuilesEnDirect | null = null;
onmessage = (e: MessageEvent<{ cles: string[]; oubliees: string[]; centre?: [number, number]; avance?: string[]; max?: number }>) => {
  s ??= new TuilesEnDirect(lecteur(), typeof indexedDB === "undefined" ? null : new CacheTuiles(magasinNavigateur(), e.data.max), (m) => postMessage(m));
  s.demander(e.data.cles, e.data.oubliees, e.data.centre, e.data.avance);
};
