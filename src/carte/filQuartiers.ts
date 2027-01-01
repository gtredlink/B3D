// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Second fil des quartiers : tout le calcul d'un secteur de 1 500 m (chaussées, talus, mobilier, maisons) s'y fait, et le fil du jeu ne
 * garde que la pose. Il refait la même carte à partir de la graine, puis rend les tampons par transfert, sans copie. Tant qu'il n'est
 * pas prêt, sans second fil ou s'il tombe, le secteur se calcule sur place par petites étapes, comme avant.
 */
import { deballer } from "../usine.ts";
import type { CalculSecteur } from "./renduMonde.ts";

export interface MondeDemande { graine: number; id: string; nom: string }
export type DemandeQuartier = { monde: MondeDemande } | { n: number; x0: number; z0: number };
export type ReponseQuartier = { pret: true } | { n: number; colis: unknown };

/** Sans réponse au bout de ce temps (fil tué par le système), on calcule sur place, ms. */
const PATIENCE = 30_000;
/** Le fil garde sa propre carte, 150 Mo : on s'en passe sur un appareil à la mémoire comptée. */
export const assezDeMemoire = (go: number | undefined, coeurs: number, tactile: boolean) => (go ?? (tactile ? 4 : 8)) >= 8 && coeurs >= 4;

/** Ce que le décor attend du fil ; un essai peut en fournir un autre. */
export interface FilQuartiers { pret: boolean; demander(x0: number, z0: number, rendre: (c: CalculSecteur | null) => void): void; fermer(): void }

export function ouvrirFilQuartiers(monde: MondeDemande): FilQuartiers | null {
  if (typeof Worker === "undefined") return null;
  try {
    const w = new Worker(new URL("./quartiersOuvrier.ts", import.meta.url), { type: "module" }), attendus = new Map<number, (c: CalculSecteur | null) => void>();
    let suivant = 0, garde: ReturnType<typeof setTimeout> | undefined;
    const fil: FilQuartiers = {
      pret: false,
      demander(x0, z0, rendre) { const n = ++suivant; attendus.set(n, rendre); veiller(); w.postMessage({ n, x0, z0 } satisfies DemandeQuartier); },
      fermer() { clearTimeout(garde); fil.pret = false; w.terminate(); const l = [...attendus.values()]; attendus.clear(); for (const r of l) r(null); },
    };
    const veiller = () => { clearTimeout(garde); if (attendus.size) garde = setTimeout(fil.fermer, PATIENCE); };
    w.onmessage = (e: MessageEvent<ReponseQuartier>) => {
      if ("pret" in e.data) { fil.pret = true; return; }
      const { n, colis } = e.data, r = attendus.get(n); attendus.delete(n); veiller(); r?.(colis === null ? null : (deballer(colis) as CalculSecteur));
    };
    w.onerror = w.onmessageerror = fil.fermer;
    w.postMessage({ monde } satisfies DemandeQuartier); return fil;
  } catch { return null; }
}
