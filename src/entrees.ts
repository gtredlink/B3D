// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Clavier, manette et mobile (accéléromètre + tactile), vers les commandes du véhicule. */
import { calmerDirection, ChoixManette, doserFrein, doserTouche, doserGachette, doserStick, GestesMenu, lireReponse, mainStick, poidsStick, REPONSE_CONSEILLEE, tirerStick, type Geste, type Reponse, type Manette } from "./manette.ts";
import { ControleMobile } from "./mobile.ts";
import { borne } from "./physique/maths.ts";
import type { Commandes } from "./physique/vehicule.ts";

export const ACTIONS = {
  gaz: "Accélérer", frein: "Freiner (avant et arrière)", freinAr: "Frein arrière, ou frein à main", gauche: "Tourner à gauche", droite: "Tourner à droite",
  monter: "Rapport supérieur", descendre: "Rapport inférieur", embrayage: "Embrayage", avance: "Poids vers l'avant (stoppie)", recule: "Poids vers l'arrière (wheeling)",
  vehicule: "Moto ou voiture", camera: "Changer de vue", recentrer: "Recentrer la vue", boite: "Boîte : éco, route, sport, manuelle ; mode d'une hybride", retenue: "Récupération ou position B (hybride, électrique)", pedale: "Conduite à une pédale (électrique), ou batterie et essence (hybride rechargeable)",
  boost: "Pleine puissance pendant 10 s (bouton OV)",
  regul: "Régulateur : tenir l'allure, couper", regulMoins: "Régulateur : moins vite (tenu : 1 km/h)", regulPlus: "Régulateur : plus vite (tenu : 1 km/h)", regulReprise: "Régulateur : reprendre, puis limitation", regulEcart: "Régulateur adaptatif : distance", voie: "Maintien de voie : activer, couper", autonome: "Conduite autonome supervisée : activer, couper",
  carte: "Grande carte", garage: "Ouvrir le garage", livraisons: "Missions de livraison", repartir: "Repartir", recommencer: "Recommencer le tour (circuit)", secours: "Gyrophares et deux-tons, ou lance à incendie", gyro: "Gyrophares seuls", bloquer: "Bloquer la circulation (secours, à l'arrêt)", phares: "Pleins phares (la nuit)", heure: "Heure : jour, soir, nuit, cycle", pluie: "Pluie", pleinEcran: "Plein écran", marquer: "Diagnostic : marquer cet instant", style: "Qualité d'image", son: "Couper le son", mesures: "Mesures", courrier: "Courrier : amendes à régler", menu: "Réglages",
} as const;
export type Action = keyof typeof ACTIONS;

// Codes physiques : « KeyW » est la touche Z d'un clavier français, « Semicolon » sa touche M.
export const DEFAUT: Record<Action, string[]> = {
  gaz: ["ArrowUp", "KeyW"], frein: ["ArrowDown", "KeyS"], freinAr: ["Space"], gauche: ["ArrowLeft", "KeyA"], droite: ["ArrowRight", "KeyD"],
  monter: ["KeyE"], descendre: ["KeyQ"], embrayage: ["ShiftLeft"], avance: ["KeyF", "KeyI"], recule: ["KeyR", "KeyK"],
  vehicule: ["KeyV"], camera: ["KeyC"], recentrer: ["KeyH"], boite: ["KeyB"], retenue: ["Digit1"], pedale: ["Digit2"], boost: ["ShiftRight"], regul: ["Digit4"], regulMoins: ["Digit5"], regulPlus: ["Digit6"], regulReprise: ["Digit7"], regulEcart: ["Digit8"], voie: ["Period"], autonome: ["KeyZ"], marquer: ["F8"], carte: ["KeyM", "Semicolon"], garage: ["KeyG"], livraisons: ["KeyL"], repartir: ["Backspace"], recommencer: ["KeyY"], pluie: ["KeyO"], secours: ["Digit3"], gyro: ["Digit9"], bloquer: ["Digit0"], phares: ["KeyX"], heure: ["KeyJ"], pleinEcran: ["KeyU"], style: ["KeyP"], son: ["KeyN"], mesures: ["KeyT"], courrier: ["Comma"], menu: ["Escape"],
};
const BOUTONS: Partial<Record<Action, number>> = { freinAr: 0, embrayage: 1, repartir: 2, camera: 3, descendre: 4, monter: 5, carte: 8, menu: 9, boite: 10, recentrer: 11, livraisons: 12, garage: 13, regulReprise: 14, phares: 15 };
/** Bouton de la grande carte tenu : la croix et X commandent le régulateur. Relâché sans rien d'autre, il ouvre la carte. */
const AVEC_CARTE: Partial<Record<Action, number>> = { regul: 2, regulPlus: 12, regulMoins: 13, regulReprise: 14, regulEcart: 15, boost: 5, voie: 3, autonome: 11, marquer: 1 };
const NOMS_PAD = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Vue", "Menu", "L3", "R3", "✛ ↑", "✛ ↓", "✛ ←", "✛ →"];
/** Bouton de manette d'une action, vide si elle n'en a pas. */
export const nomManette = (a: Action) => (BOUTONS[a] !== undefined ? NOMS_PAD[BOUTONS[a]] : AVEC_CARTE[a] !== undefined ? `Vue + ${NOMS_PAD[AVEC_CARTE[a]]}` : "");
const CLE = "b3d.touches";
const CLE_STICK = "b3d.stick.1", CLE_REPONSE = "b3d.reponse.1";

/** Touches relues. Une action apparue depuis ne reprend pas une touche que le joueur avait donnée à une autre. */
export function lireTouches(lu: unknown): Record<Action, string[]> {
  const r = structuredClone(DEFAUT) as Record<string, string[]>;
  const siennes = Object.entries(lu && typeof lu === "object" ? lu : {}).filter((e): e is [string, string[]] => Array.isArray(e[1]) && e[1].every((c) => typeof c === "string"));
  const prises = new Set(siennes.flatMap(([, l]) => l)), dites = new Set(siennes.map(([a]) => a));
  for (const a of Object.keys(r)) if (!dites.has(a)) r[a] = r[a].filter((c) => !prises.has(c));
  return Object.assign(r, Object.fromEntries(siennes)) as Record<Action, string[]>;
}

export class Entrees {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  touches: Record<Action, string[]>;
  commandes: Commandes = { gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction: 0, poids: 0 };
  mobile = new ControleMobile();
  manette = "";
  /** Faux si le navigateur ne reconnaît pas la disposition des boutons. */
  manetteStandard = true;
  /** Un menu est ouvert : la manette s'y déplace au lieu de conduire. */
  enMenu = false;
  /** Le menu de session est ouvert : croix, A et B lui reviennent, stick et gâchettes conduisent toujours. */
  enSession = false;
  /** Dernier geste de menu, à appliquer au panneau ouvert. */
  geste: Geste | null = null;
  /** Vrai si la manette est le dernier appareil utilisé. */
  auPad = false;
  /** Bouton de la carte tenu : la croix commande alors le régulateur, dans tout véhicule. */
  vueTenue = false;
  private choix = new ChoixManette(); private gestes = new GestesMenu(); private etaitMenu = false;
  /** Quand elle est définie, reçoit la prochaine touche (changement de réglage). */
  capture: ((code: string) => void) | null = null;
  /** Stick droit horizontal : regard de côté. */
  regard = 0;
  private bas = new Set<string>();
  private file: Action[] = [];
  private avant: boolean[] = [];
  private vibre = 0;
  private carteSeule = false; private padRegul = 0;

  constructor() {
    this.touches = structuredClone(DEFAUT);
    try { this.touches = lireTouches(JSON.parse(localStorage.getItem(CLE) ?? "{}")); } catch { /* réglage illisible : touches d'origine */ }
    addEventListener("keydown", (e) => {
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const a = this.action(e.code);
      if (!a) return;
      // Curseurs et cases du menu gardent leurs touches ; seul Échap reste au jeu.
      if ((e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) && a !== "menu") return;
      if (!(e.target instanceof HTMLButtonElement && (e.code === "Space" || e.code === "Enter"))) e.preventDefault();
      if (!e.repeat) this.file.push(a);
      this.bas.add(e.code);
    });
    addEventListener("keyup", (e) => this.bas.delete(e.code));
    // Toucher l'écran ou le clavier rend la main à ces commandes.
    addEventListener("pointerdown", (ev) => { if (ev.pointerType === "touch") this.auPad = false; }, true);
    addEventListener("blur", () => this.bas.clear());
  }

  private action(code: string) { return (Object.keys(this.touches) as Action[]).find((a) => this.touches[a].includes(code)); }
  changer(a: Action, code: string) {
    for (const k of Object.keys(this.touches) as Action[]) this.touches[k] = this.touches[k].filter((c) => c !== code);
    this.touches[a] = [code];
    try { localStorage.setItem(CLE, JSON.stringify(this.touches)); } catch { /* stockage refusé : réglage valable pour la partie */ }
  }
  origine() { 
    this.touches = structuredClone(DEFAUT);
    try { localStorage.removeItem(CLE); } catch { /* stockage refusé */ }
  }
  appuis(): Action[] {
    const f = this.file;
    this.file = [];
    for (const a of this.mobile.prendreActions()) if (a in ACTIONS) f.push(a as Action);
    return f;
  }
  private tenu(a: Action) { return this.touches[a].some((c) => this.bas.has(c)) ? 1 : 0; }

  /** Sens du bouton + ou − du régulateur tenu en ce moment, au clavier ou à la manette. */
  get sensRegul() { return this.tenu("regulPlus") - this.tenu("regulMoins") || this.padRegul; }

  /** Courbes de réponse des commandes analogiques : stick, gaz et frein. */
  reponse: Reponse = (() => { try { const l = JSON.parse(localStorage.getItem(CLE_REPONSE) ?? "null"); return lireReponse(l ?? { stick: Number(localStorage.getItem(CLE_STICK)) || 1 }); } catch { return { ...REPONSE_CONSEILLEE }; } })();
  reglerReponse(r: Partial<Reponse>) { this.reponse = lireReponse({ ...this.reponse, ...r }); try { localStorage.setItem(CLE_REPONSE, JSON.stringify(this.reponse)); } catch { /* stockage refusé */ } }

  private pad(): Manette | null {
    try { return this.choix.lire(navigator.getGamepads?.() ?? []); } catch { return null; /* accès refusé par la page hôte */ }
  }

  /** Depuis combien de temps la touche de frein est tenue (s). */
  private freinTenu = 0;
  /** `tenable` : ce que les freins avant et arrière supportent sans bloquer, sur un modèle dépourvu d'antiblocage ; null sinon. */
  /** `u` : vitesse (m/s), qui calme la direction analogique. */
  lire(dt: number, voiture = false, tenable: readonly [number, number] | null = null, u = 0): Commandes {
    const c = this.commandes, p = this.pad();
    this.manette = p?.id ?? ""; this.manetteStandard = !p || p.reconnue;
    const aSession = (i: number) => this.enSession && !this.enMenu && !(p && (p.boutons[8] ?? 0) > 0.5) && (i < 2 || (i > 11 && i < 16));
    const b = (i: number) => (this.enMenu || aSession(i) ? 0 : p?.boutons[i] ?? 0), zone = (v = 0, m = 0.1) => (Math.abs(v) < m ? 0 : (v - Math.sign(v) * m) / (1 - m));
    if (p) {
      for (const [a, i] of Object.entries(BOUTONS) as [Action, number][]) {
        const on = (p.boutons[i] ?? 0) > 0.5, carte = !this.enMenu && (p.boutons[8] ?? 0) > 0.5;
        if (a === "carte") {
          if (on && !this.avant[i]) this.carteSeule = !this.enMenu;
          else if (!on && this.avant[i] && this.carteSeule && !this.enMenu) this.file.push(a);
        } else if (carte && Object.values(AVEC_CARTE).includes(i)) {
          if (on && !this.avant[i]) { this.carteSeule = false; const r = (Object.keys(AVEC_CARTE) as Action[]).find((k) => AVEC_CARTE[k] === i)!; if (r !== "regulPlus" && r !== "regulMoins") this.file.push(r); }
        } else if (on && !this.avant[i] && (!this.enMenu || a === "menu") && !aSession(i)) this.file.push(a);
        this.avant[i] = on;
        if (on) this.auPad = true;
      }
      const tient = !this.enMenu && (p.boutons[8] ?? 0) > 0.5 ? 1 : 0; this.vueTenue = tient > 0;
      this.padRegul = tient * (Number((p.boutons[12] ?? 0) > 0.5) - Number((p.boutons[13] ?? 0) > 0.5));
      if (Math.abs(p.axes[0] ?? 0) > 0.4 || (p.boutons[7] ?? 0) > 0.3) this.auPad = true;
    } else { this.auPad = false; this.padRegul = 0; }
    const menu = this.enMenu || this.enSession;
    if (p && menu && !this.etaitMenu) this.gestes.armer(p);
    this.etaitMenu = menu;
    this.geste = !p || !menu ? null : this.enMenu ? this.gestes.lire(p, dt) : this.gestes.lire({ ...p, axes: [], boutons: p.boutons.map((v, i) => (aSession(i) ? v : 0)) }, dt);
    // Une touche est tout ou rien : on imite le mouvement progressif de la main.
    const vers = (v: number, cible: number, monte: number, baisse: number) => v + borne(cible - v, -baisse * dt, monte * dt);
    const analog = (x: number, touche: number, val: number, m: number, d: number) => (x > 0.03 ? x : vers(val, touche, m, d));
    const frein = this.tenu("frein"), fAr = this.tenu("freinAr");
    this.freinTenu = frein ? this.freinTenu + dt : 0;
    const mGaz = this.mobile.actif ? this.mobile.gaz : 0;
    const mFrein = this.mobile.actif ? this.mobile.frein : 0;
    const mFreinAr = this.mobile.actif ? this.mobile.freinAr : 0;
    const gG = doserGachette(b(7), this.reponse.gaz), gF = doserFrein(b(6), this.reponse.frein);
    // Le pied met un sixième de seconde à enfoncer la pédale et la relâche plus vite : un sursaut du doigt ne fait pas décrocher les roues.
    const dose = Math.max(gG, mGaz); c.gaz = dose > 0.02 ? vers(c.gaz, dose, 6, 14) : vers(c.gaz, this.tenu("gaz"), 2.6, 7);
    // La pression monte en un quart de seconde : le poids a le temps de passer sur l'avant, la roue ne se bloque pas d'un coup.
    c.freinAvant = gF > 0.01 || mFrein > 0.03 ? vers(c.freinAvant, Math.max(gF, mFrein * 0.94), 4, 16) : vers(c.freinAvant, frein && doserTouche(0.92, tenable?.[0] ?? null, this.freinTenu, voiture), 2.8, 16);
    c.freinArriere = (p && b(0) > 0.03) || mFreinAr > 0.03 ? vers(c.freinArriere, 0.85, 3, 9) : vers(c.freinArriere, Math.max(fAr * 0.85, Math.min(tenable?.[1] ?? 1, Math.max(frein * 0.35, gF * 0.25, mFrein * 0.35))), 3, 20); // au relâchement, l'arrière se libère tout de suite
    c.freinMain = vers(c.freinMain, Math.max(fAr, b(0), mFreinAr), 6, 9);
    c.embrayage = Math.max(b(1), this.tenu("embrayage")) > 0.5 ? 1 : vers(c.embrayage, 0, 1, 6);
    const x = doserStick(p?.axes[0] ?? 0, this.reponse.stick, u), [aller, retour] = mainStick(this.reponse.stick, u, voiture ? this.reponse.braque : 0), k = this.tenu("droite") - this.tenu("gauche");
    // La main ne va pas d'une butée à l'autre en un éclair : le mouvement est lissé, plus vite au retour qu'à l'aller.
    if (x !== 0 || (p && this.auPad && k === 0 && Math.abs(c.direction) > 0.01)) c.direction = vers(c.direction, x, x > c.direction && x > 0 ? aller : retour, x < c.direction && x < 0 ? aller : retour);
    else if (k !== 0) c.direction = voiture ? vers(c.direction, k, 3.4, 3.4) : this.clavier(k, c.direction, dt);
    else if (this.mobile.actif && this.mobile.dirCurseur !== null) c.direction = vers(c.direction, calmerDirection(this.mobile.dirCurseur, u), 7, 7);
    else if (this.mobile.utiliseAccelero) c.direction = calmerDirection(this.mobile.directionAccelero(dt), u);
    else c.direction = voiture ? vers(c.direction, 0, 3.4, 3.4) : this.clavier(0, c.direction, dt);
    this.regard = zone(p?.axes[2], 0.25);
    // À moto, le stick de direction porte aussi le poids du pilote, et tiré à fond il lève la roue avant. Seulement passé les trois quarts de la course : braquer en diagonale ne doit rien déclencher.
    const tire = voiture || this.enMenu ? 0 : tirerStick(p?.axes[1] ?? 0), stick = voiture || this.enMenu || !p ? 0 : poidsStick(p.axes[0] ?? 0, p.axes[1] ?? 0), y = -stick || zone(p?.axes[3], 0.2);
    c.poids = vers(c.poids, y !== 0 ? -y : this.tenu("avance") - this.tenu("recule"), 4, 4);
    c.leve = voiture || c.poids > -0.55 ? 0 : -c.poids; // un simple déport vers l'arrière ne demande pas de figure
    // Gâchette déjà enfoncée : le stick tiré donne le coup de gaz qui lève la roue, sans avoir à doser les deux.
    if (tire > 0 && c.gaz > 0.12 && c.freinAvant < 0.05) c.gaz = Math.max(c.gaz, 0.95 * tire);
    return c;
  }

  /** Appui bref : inclinaison franche et naturelle. Appui maintenu : va chercher tout l'angle rapidement. */
  private clavier(k: number, d: number, dt: number) {
    const allure = k === 0 || k * d < 0 ? 5.4 : Math.abs(d) < 0.78 ? 2.7 : 1.15;
    return d + borne(k - d, -allure * dt, allure * dt);
  }

  private coup = 0;
  /** Adhérence rendue dans la manette (`retourManette.ts`) : gâchettes si elles vibrent, sinon le corps seul. Une aide bat par petits coups séparés, à sa cadence. */
  sentir(r: { gauche: number; droite: number; fort: number; faible: number; cadence: number }, t: number) {
    if (r.cadence ? t - this.coup < 0.92 / r.cadence : t - this.vibre < 0.09) return;
    if (r.gauche + r.droite + r.fort + r.faible < 0.05) return;
    this.coup = this.vibre = t;
    const v = this.pad()?.source.vibrationActuator as (GamepadHapticActuator & { effects?: readonly string[] }) | undefined; if (!v?.playEffect) return;
    const corps = { duration: r.cadence ? Math.round(450 / r.cadence) : 120, strongMagnitude: borne(r.fort, 0, 1), weakMagnitude: borne(r.faible, 0, 1) };
    if (v.effects?.includes("trigger-rumble")) v.playEffect("trigger-rumble" as GamepadHapticEffectType, { ...corps, leftTrigger: borne(r.gauche, 0, 1), rightTrigger: borne(r.droite, 0, 1) } as GamepadEffectParameters).catch(() => {});
    else v.playEffect("dual-rumble", corps).catch(() => {});
  }

  vibrer(fort: number, faible: number, t: number) {
    if (t - this.vibre < 0.09 || fort + faible < 0.05) return;
    this.vibre = t;
    const v = this.pad()?.source.vibrationActuator;
    v?.playEffect?.("dual-rumble", { duration: 120, strongMagnitude: borne(fort, 0, 1), weakMagnitude: borne(faible, 0, 1) }).catch(() => {});
  }
}
