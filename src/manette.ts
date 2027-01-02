// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Manettes : disposition ramenée au standard, choix de celle qu'on tient, et navigation dans les menus. */

export interface Manette { id: string; standard: boolean; reconnue: boolean; axes: readonly number[]; boutons: readonly number[]; source: Gamepad }

// La valeur d'abord : le navigateur dit « enfoncé » dès 12 % de course, une gâchette deviendrait tout ou rien.
const appui = (b: GamepadButton | undefined) => (b ? (b.value > 0 ? b.value : b.pressed ? 1 : 0) : 0);

/** Début doux et fin posée : un même geste du doigt change peu la dose aux deux bouts de la course, là où se jouent le filet de gaz et la limite du pneu. `p` : douceur du début. */
const courbe = (x: number, p: number, d = 1) => { const c = 0.5 * x ** p + 0.5 * x * x * (3 - 2 * x); return d <= 1 ? x + (c - x) * d : c ** (1 + 0.7 * (d - 1)); };
/** Progressivité choisie par le joueur : 0 proportionnelle au doigt, 1 conseillée, 2 très douce au début. */
export interface Reponse { gaz: number; frein: number; stick: number; /** Vitesse à laquelle une moto se redresse, stick relâché ; à 0 elle garde son angle. */ retour: number; /** Départ progressif de ce redressement, s : lent d'abord, puis à l'allure de `retour` ; 0, tout de suite. */ attente: number; /** Bascule d'une moto quand on pousse le stick : 0 au neutre, 1 la plus douce, -1 la plus vive. */ douceur: number; /** Braquage d'une voiture : 0 au neutre, 1 le plus doux, -1 le plus vif. */ braque: number; /** Voiture : retour du volant lâché, 1 naturel, 2 immédiat, 0 très lent. */ rend: number }
export const REPONSE_CONSEILLEE: Readonly<Reponse> = { gaz: 1, frein: 1, stick: 1, retour: 1, attente: 0, douceur: 0, braque: 0, rend: 1 };
/** Garde des valeurs utilisables, quoi que contienne le stockage. */
export const lireReponse = (o: unknown): Reponse => { const r = (o ?? {}) as Partial<Record<keyof Reponse, unknown>>, n = (x: unknown, a: number, b: number, d = 1) => (typeof x === "number" && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d); return { gaz: n(r.gaz, 0, 2), frein: n(r.frein, 0, 2), stick: n(r.stick, 0.5, 1.6), retour: n(r.retour, 0, 2), attente: n(r.attente, 0, 1, 0), douceur: n(r.douceur, -1, 1, 0), braque: n(r.braque, -1, 1, 0), rend: n(r.rend, 0, 2) }; };
/** Course de gâchette vers dose de gaz : petite zone morte, puis début doux, fond avant la butée. */
export const doserGachette = (v: number, d = 1) => (v < 0.05 ? 0 : courbe(Math.min(1, (v - 0.05) / 0.9), 1.6, d));
/** Part d'assagissement de la direction selon l'allure (m/s) : 0 jusqu'à 25 km/h, 1 dès 130. Une vraie direction s'alourdit et une moto résiste par l'effet de ses roues ; un stick, non. */
export const assagir = (u: number) => { const t = Math.min(1, Math.max(0, (Math.abs(u) - 7) / 29)); return t * t * (3 - 2 * t); };
/**
 * Stick vers direction : précis autour du centre, plein braquage en butée à toute allure. `sens` : 0,5 calme, 1 normal, 1,6 vif.
 * Vive en manœuvre, la réponse se calme autour du centre à mesure que l'on va vite.
 */
export const doserStick = (v: number, sens = 1, u = 0) => { const x = Math.min(1, Math.max(0, Math.abs(v) - 0.1) / 0.86); return Math.sign(v) * x ** ((2.1 + 0.8 * assagir(u)) / sens); };
/** Curseur tactile et inclinaison : même principe, plus léger, le geste étant déjà ample. */
export const calmerDirection = (x: number, u: number) => Math.sign(x) * Math.abs(x) ** (1 + 0.3 * assagir(u));
/** Vitesse de la main (1/s) vers le braquage puis au retour, à la manette. `braque` négatif (voiture réglée plus vive) : la main suit le stick jusqu'à vingt fois plus vite. */
export const mainStick = (sens: number, u: number, braque = 0): [number, number] => {
  const vif = braque < 0 ? 20 ** -braque : 1;
  return [(3.6 + 2 * sens) * (1 - 0.4 * assagir(u)) * vif, 7 * (1 - 0.15 * assagir(u)) * vif];
};
/**
 * Frein au clavier sur un modèle sans antiblocage : la touche est tout ou rien, la main ne l'est pas. Elle va au plus fort de ce qui tient sans bloquer (`tenable`),
 * puis, en voiture, se crispe si l'on insiste plus d'une seconde et demie : les roues finissent par bloquer. Relâcher un instant suffit à les libérer.
 */
export const doserTouche = (plein: number, tenable: number | null, tenue: number, voiture: boolean) =>
  tenable === null ? plein : Math.min(plein, tenable + (voiture ? Math.max(0, tenue - 1.5) * 0.5 : 0));
/** Gâchette de frein : pression progressive, sans marche en fin de course, là où les pneus arrivent à leur limite. */
export const doserFrein = (v: number, d = 1) => (v < 0.05 ? 0 : courbe(Math.min(1, (v - 0.05) / 0.93), 2.2, d));
const gachette = (v: number | undefined) => ((v ?? -1) + 1) / 2;

/** Stick tiré vers soi : rien avant les trois quarts de la course, puis l'effort monte jusqu'à la butée. */
export const tirerStick = (y: number) => (y < 0.75 ? 0 : Math.min(1, 0.6 + (y - 0.75) * 2));

/**
 * Poids du motard au stick de direction : poussé, il charge l'avant ; tiré, l'arrière. 0 à 0,5 jusqu'aux trois quarts de la course, sans figure ;
 * au-delà, l'effort de `tirerStick`. En braquant, la main ne tient pas l'axe droit : le déport s'atténue.
 */
export const poidsStick = (x: number, y: number) => {
  const a = Math.abs(y), doux = a < 0.2 ? 0 : (Math.min(a, 0.75) - 0.2) * 0.91 * (1 - 0.5 * Math.min(1, Math.abs(x)));
  return -Math.sign(y) * Math.max(doux, tirerStick(a)) || 0;
};

/**
 * Ramène une manette à la disposition standard du Web : 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 vue, 9 menu, 10 L3, 11 R3, 12 à 15 croix.
 * Sous Linux, dont SteamOS, un navigateur peut livrer la disposition brute du pilote « xpad » : gâchettes et croix y sont des axes.
 * `vues` : axes de gâchette déjà actionnés ; avant cela le pilote annonce 0, qui voudrait dire « à moitié enfoncée ».
 */
export function normaliser(g: Gamepad, vues: Set<number> = new Set()): Manette {
  const b = g.buttons.map(appui), a = g.axes;
  if (g.mapping === "standard") return { id: g.id, standard: true, reconnue: true, axes: a, boutons: b, source: g };
  if (a.length >= 8 && b.length >= 11) {
    for (const i of [2, 5]) if (Math.abs(a[i]) > 0.01) vues.add(i);
    const t = (i: number) => (vues.has(i) ? gachette(a[i]) : 0);
    return {
      id: g.id, standard: false, reconnue: true, axes: [a[0], a[1], a[3], a[4]], source: g,
      boutons: [b[0], b[1], b[2], b[3], b[4], b[5], t(2), t(5), b[6], b[7], b[9], b[10], +(a[7] < -0.5), +(a[7] > 0.5), +(a[6] < -0.5), +(a[6] > 0.5)],
    };
  }
  return { id: g.id, standard: false, reconnue: false, axes: a, boutons: b, source: g };
}

const active = (m: Manette) => m.boutons.some((v) => v > 0.4) || m.axes.slice(0, 4).some((v) => Math.abs(v) > 0.45);

/** Garde la manette tenue en main : SteamOS en expose souvent plusieurs, dont une muette. */
export class ChoixManette {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private index = -1;
  private vues = new Map<number, Set<number>>();
  lire(liste: readonly (Gamepad | null)[]): Manette | null {
    const l: Manette[] = [];
    for (const g of liste) {
      if (!g?.connected || /mouse|keyboard/i.test(g.id) || g.buttons.length < 8 || g.axes.length < 2) continue;
      let v = this.vues.get(g.index); if (!v) this.vues.set(g.index, (v = new Set()));
      l.push(normaliser(g, v));
    }
    if (!l.length) { this.index = -1; return null; }
    const tenue = l.find((m) => m.source.index === this.index);
    if (tenue && active(tenue)) return tenue;
    // Une manette au repos ne retient pas le choix : le premier effleurement d'une gâchette suffit à prendre l'autre, sans attendre un bouton.
    const libre = !tenue || tenue.boutons.every((v) => v < 0.05), autre = l.find((m) => active(m) && m.reconnue) ?? (libre ? l.find((m) => m !== tenue && m.reconnue && Math.max(m.boutons[6] ?? 0, m.boutons[7] ?? 0) > 0.08) : null) ?? null;
    const m = autre ?? tenue ?? l.find((x) => x.standard) ?? l.find((x) => x.reconnue) ?? l[0];
    this.index = m.source.index;
    return m;
  }
}

export interface Geste { dx: number; dy: number; valider: boolean; retour: boolean; defile: number; /** Onglet précédent ou suivant (LB, RB). */ onglet: number; /** Carte agrandie : stick droit pour la déplacer, gâchettes pour le zoom. */ carte: { x: number; y: number; zoom: number } }

/** Croix ou stick gauche pour se déplacer, avec répétition si on maintient ; A valide, B revient, stick droit défile. */
export class GestesMenu {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private attente = 0; private sens = ""; private avant = [false, false, false, false];
  lire(m: Manette, dt: number): Geste {
    const x = m.axes[0] ?? 0, y = m.axes[1] ?? 0, b = m.boutons;
    let dx = (b[15] > 0.5 ? 1 : 0) - (b[14] > 0.5 ? 1 : 0), dy = (b[13] > 0.5 ? 1 : 0) - (b[12] > 0.5 ? 1 : 0);
    if (!dx && !dy && Math.hypot(x, y) > 0.55) { if (Math.abs(x) > Math.abs(y)) dx = Math.sign(x); else dy = Math.sign(y); }
    const s = `${dx},${dy}`;
    this.attente -= dt;
    if (s === "0,0") { this.sens = ""; this.attente = 0; }
    else if (s !== this.sens) { this.sens = s; this.attente = 0.38; }
    else if (this.attente <= 0) this.attente = 0.11;
    else dx = dy = 0;
    const front = [0, 1, 4, 5].map((i) => { const on = b[i] > 0.5, k = [0, 1, 4, 5].indexOf(i), f = on && !this.avant[k]; this.avant[k] = on; return f; });
    const d = m.axes[3] ?? 0;
    return { dx, dy, valider: front[0], retour: front[1], defile: Math.abs(d) > 0.2 ? d : 0, onglet: (front[3] ? 1 : 0) - (front[2] ? 1 : 0), carte: { x: Math.abs(m.axes[2] ?? 0) > 0.2 ? m.axes[2] : 0, y: Math.abs(d) > 0.2 ? d : 0, zoom: [b[7] ?? 0, -(b[6] ?? 0)].reduce((a, q) => a + (Math.abs(q) > 0.1 ? q : 0), 0) } };
  }
  /** Un bouton encore enfoncé à l'ouverture du menu ne valide rien. */
  armer(m: Manette) { this.avant = [0, 1, 4, 5].map((i) => m.boutons[i] > 0.5); }
}

export interface Case { x: number; y: number; w: number; h: number }
/** Indice de la case la plus proche dans la direction demandée, ou -1. */
export function voisine(de: Case, cases: readonly Case[], dx: number, dy: number): number {
  let mieux = -1, score = Infinity;
  const cx = de.x + de.w / 2, cy = de.y + de.h / 2;
  cases.forEach((c, i) => {
    const ex = c.x + c.w / 2 - cx, ey = c.y + c.h / 2 - cy;
    const avance = dx ? ex * dx : ey * dy;
    // Entre deux lignes seul l'écart vertical compte d'abord ; sur une ligne il faut un recouvrement en hauteur.
    if (avance < 3 || (dx && Math.abs(ey) > (de.h + c.h) / 2 - 4)) return;
    const travers = dx ? Math.abs(ey) : Math.max(0, Math.abs(ex) - (de.w + c.w) / 2) + Math.abs(ex) * 0.15;
    const s = avance + travers * (dx ? 2 : 1.1);
    if (s < score) { score = s; mieux = i; }
  });
  return mieux;
}

const CIBLES = "button, input:not([type=hidden]), select, summary, a[href]";
const rect = (e: Element): Case => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
let dernier: Case | null = null;

/** Applique un geste au panneau ouvert. Les menus se redessinent après un choix : on retrouve alors la case par sa position. */
export function naviguer(panneau: HTMLElement, g: Geste) {
  const volet = document.activeElement?.closest<HTMLElement>(".sr-volet"), corps = volet && [volet, ...volet.querySelectorAll<HTMLElement>("*")].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  const boite = corps ?? panneau.querySelector<HTMLElement>(".sr-liste") ?? panneau.querySelector<HTMLElement>(".panneau") ?? panneau;
  if (g.defile) boite.scrollTop += g.defile * 16;
  if (!g.dx && !g.dy && !g.valider) return;
  const cibles = [...panneau.querySelectorAll<HTMLElement>(CIBLES)].filter((e) => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0);
  if (!cibles.length) return;
  const viser = (e: HTMLElement) => { e.focus({ preventScroll: true }); e.scrollIntoView({ block: "nearest", inline: "nearest" }); dernier = rect(e); };
  let ici = document.activeElement as HTMLElement | null;
  if (!ici || !cibles.includes(ici)) {
    const d = dernier;
    ici = d ? cibles.reduce((m, e) => { const a = rect(e), b = rect(m), q = (r: Case) => Math.hypot(r.x + r.w / 2 - d.x - d.w / 2, r.y + r.h / 2 - d.y - d.h / 2); return q(a) < q(b) ? e : m; }) : cibles.find((e) => e.matches(".principal")) ?? cibles.find((e) => e.closest(".entrees-menu")) ?? cibles[0]; // d'abord l'action principale, jamais un lien du titre
    viser(ici);
    if (!d || (!g.dx && !g.dy)) return;
  }
  if (g.dx && ici instanceof HTMLInputElement && (ici.type === "range" || ici.type === "number")) {
    if (g.dx > 0) ici.stepUp(); else ici.stepDown();
    ici.dispatchEvent(new Event("input", { bubbles: true })); ici.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  if (g.dx || g.dy) {
    const autres = cibles.filter((e) => e !== ici), i = voisine(rect(ici), autres.map(rect), g.dx, g.dy);
    if (i >= 0) viser(autres[i]);
    return;
  }
  dernier = rect(ici);
  if (ici instanceof HTMLSelectElement) { ici.selectedIndex = (ici.selectedIndex + 1) % ici.options.length; ici.dispatchEvent(new Event("change", { bubbles: true })); ici.dispatchEvent(new Event("input", { bubbles: true })); }
  else ici.click();
}
