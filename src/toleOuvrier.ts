// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Second fil de la tôle froissée (`filTole.ts`) : garde les pièces au repos, rend formes, reflets et peinture par transfert. */
import { calculerTole, type EtatTole, type Panneau, preparerTole, type ToleFaite, type ToleRepos, type Travail } from "./tole.ts";
import { type RoueOmbre, tracerVolume, type Volume } from "./volumeOmbre.ts";

export type DemandeTole = { quoi: "repos"; id: number; pieces: ToleRepos[]; modeles: number[] } | { quoi: "choc"; id: number; tour: number; etat: EtatTole; panneaux: Panneau[][] } | { quoi: "volume"; id: number; sommets: Float32Array; roues?: readonly RoueOmbre[] };
export interface ReponseTole { id: number; tour: number; /** Absent : cette caisse a été oubliée, la renvoyer. */ faites?: (ToleFaite | null)[]; volume?: Volume }
/** Caisses gardées : le joueur, les épaves présentes et quelques anciennes. */
const CAISSES = 14, MODELES = 60;
const caisses = new Map<number, Travail[]>(), modeles = new Map<number, Travail>();
const limiter = <V>(m: Map<number, V>, max: number) => { while (m.size > max) m.delete(m.keys().next().value!); };
const ici = self as unknown as { onmessage: (e: MessageEvent<DemandeTole>) => void; postMessage: (m: ReponseTole, t?: Transferable[]) => void };
ici.onmessage = ({ data: d }) => {
  if (d.quoi === "repos") {
    caisses.set(d.id, d.pieces.map((p, i) => { const k = d.modeles[i], w = preparerTole(p, modeles.get(k)); modeles.delete(k); modeles.set(k, w); return w; }));
    limiter(caisses, CAISSES); limiter(modeles, MODELES); return;
  }
  if (d.quoi === "volume") { const volume = tracerVolume(d.sommets, d.roues, true); ici.postMessage({ id: d.id, tour: 0, volume }, [volume.pos.buffer as ArrayBuffer]); return; }
  const l = caisses.get(d.id); if (!l) { ici.postMessage({ id: d.id, tour: d.tour }); return; }
  caisses.delete(d.id); caisses.set(d.id, l); // la plus récente en dernier
  const faites = l.map((p, i) => calculerTole(p, d.etat, d.panneaux[i])), t: Transferable[] = [];
  for (const f of faites) if (f) for (const a of [f.pos, f.norm, f.coul, f.uv]) if (a) t.push(a.buffer as ArrayBuffer);
  ici.postMessage({ id: d.id, tour: d.tour, faites }, t);
};
