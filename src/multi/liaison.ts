// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur : ce que la partie attend d'une liaison, quelle qu'elle soit (directe entre navigateurs aujourd'hui, par un serveur demain). */
export interface Liaison {
  readonly moi: string;
  /** Message court et périssable : ni relance ni ordre, le suivant le remplace. */
  rapide(b: ArrayBuffer, a?: string): void;
  /** Message qui doit arriver, dans l'ordre. */
  fiable(o: unknown, a?: string): void;
  quitter(): void;
  arrivee: (id: string) => void; depart: (id: string) => void;
  recuRapide: (id: string, b: ArrayBuffer) => void; recuFiable: (id: string, o: unknown) => void;
  /** La liaison n'a pas pu s'établir avec un joueur : réseau qui bloque. */
  echec: (raison: string) => void;
}
const rien = () => {};
/** Lettres et chiffres qu'on ne confond pas à voix haute ni à l'écran. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const LONGUEUR_CODE = 8;
export function nouveauCode(alea: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let c = ""; while (c.length < LONGUEUR_CODE) for (const o of alea(16)) if (o < ALPHABET.length * 8 && c.length < LONGUEUR_CODE) c += ALPHABET[o % ALPHABET.length]; return c; // au-delà, un tirage favoriserait certaines lettres
}
/** Code tel qu'on l'a tapé, avec ou sans tiret ; `null` s'il ne peut pas en être un. */
export function lireCode(s: string): string | null { const c = s.toUpperCase().replace(/[\s-]/g, ""); return c.length === LONGUEUR_CODE && [...c].every((l) => ALPHABET.includes(l)) ? c : null; }
export const direCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

/** Relais publics où les joueurs se trouvent. La même liste pour tous, sinon ils ne se croisent pas : n'en retirer qu'avec une nouvelle version. */
export const RELAIS = ["wss://nos.lol", "wss://nostr.sathoarder.com", "wss://nostr.azzamo.net", "wss://relay.primal.net", "wss://relay.mostro.network", "wss://nostr.bitcoiner.social"];
/** Nom public de la salle et clé des annonces, tirés du code par un calcul lent : un relais qui voit passer le nom ne peut ni l'inverser ni essayer tous les codes, et le nom n'apprend rien de la clé. */
export async function clesDe(code: string): Promise<{ salle: string; cle: string }> {
  const o = new TextEncoder(), base = await crypto.subtle.importKey("raw", o.encode(code), "PBKDF2", false, ["deriveBits"]), b = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: o.encode("b3d-multi-1"), iterations: 600_000 }, base, 512));
  const hexa = (t: Uint8Array) => [...t].map((x) => x.toString(16).padStart(2, "0")).join(""); return { salle: hexa(b.subarray(0, 16)), cle: hexa(b.subarray(32)) };
}
/** Liaison directe entre navigateurs. Des relais publics servent seulement à se trouver ; les annonces y passent chiffrées par le code. */
export async function liaisonDirecte(code: string, joueursMax: number): Promise<Liaison> {
  const [{ joinRoom }, cles] = await Promise.all([import("trystero"), clesDe(code)]);
  const salle = joinRoom({ appId: "b3d-multi-1", password: cles.cle, maxUsers: joueursMax, maxReceiveBytes: 1 << 20, // sans quoi un joueur pourrait faire tenir 256 Mo en mémoire aux autres
    relayConfig: { urls: RELAIS, warnOnRelayFailure: false } }, cles.salle), { peerId: moi } = await salle.getSelf(), sur = salle.makeAction<string>("jeu"), canaux = new Map<string, RTCDataChannel>();
  const l: Liaison = {
    moi, arrivee: rien, depart: rien, recuRapide: rien, recuFiable: rien, echec: rien,
    rapide(b, a) { for (const [id, c] of canaux) if ((!a || a === id) && c.readyState === "open" && c.bufferedAmount < 4096) c.send(b); }, // file pleine : ce qui attend est déjà périmé
    fiable(o, a) { void sur.send(JSON.stringify(o), a ? { target: a } : undefined).catch(rien); },
    quitter() { for (const c of canaux.values()) c.close(); canaux.clear(); void salle.leave(); },
  };
  sur.onMessage((o, m) => { if (typeof o !== "string" || o.length > 60_000) return; try { l.recuFiable(m.peerId, JSON.parse(o)); } catch { /* message illisible : ignoré */ } });
  salle.onPeerJoin(({ peerId }) => {
    // Second canal sur la même liaison, sans relance ni ordre : une position perdue ne retarde pas la suivante.
    const pc = salle.getPeers()[peerId]?.connection;
    if (pc) { const c = pc.createDataChannel("rapide", { negotiated: true, id: 101, ordered: false, maxRetransmits: 0 }); c.binaryType = "arraybuffer"; c.onmessage = (e) => { if (e.data instanceof ArrayBuffer) l.recuRapide(peerId, e.data); }; canaux.set(peerId, c); }
    l.arrivee(peerId);
  }, { replay: true });
  salle.onPeerLeave(({ peerId }) => { canaux.get(peerId)?.close(); canaux.delete(peerId); l.depart(peerId); });
  salle.onError((e) => l.echec(e.code));
  return l;
}
