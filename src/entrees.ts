/** Clavier, manette et mobile (accéléromètre + tactile), vers les commandes du véhicule. */
import { calmerDirection, ChoixManette, doserFrein, doserTouche, doserGachette, doserStick, GestesMenu, mainStick, tirerStick, type Geste, type Manette } from "./manette.ts";
import { ControleMobile } from "./mobile.ts";
import { borne } from "./physique/maths.ts";
import type { Commandes } from "./physique/vehicule.ts";

export const ACTIONS = {
  gaz: "Accélérer", frein: "Freiner (avant et arrière)", freinAr: "Frein arrière, ou frein à main", gauche: "Tourner à gauche", droite: "Tourner à droite",
  monter: "Rapport supérieur", descendre: "Rapport inférieur", embrayage: "Embrayage", avance: "Poids vers l'avant (stoppie)", recule: "Poids vers l'arrière (wheeling)",
  vehicule: "Moto ou voiture", camera: "Changer de vue", recentrer: "Recentrer la vue", boite: "Boîte : éco, route, sport, manuelle ; mode d'une hybride", retenue: "Récupération ou position B (hybride, électrique)", pedale: "Conduite à une pédale (électrique), ou batterie et essence (hybride rechargeable)",
  regul: "Régulateur : tenir l'allure, couper", regulMoins: "Régulateur : moins vite (tenu : 1 km/h)", regulPlus: "Régulateur : plus vite (tenu : 1 km/h)", regulReprise: "Régulateur : reprendre la vitesse", regulEcart: "Régulateur adaptatif : distance", voie: "Maintien de voie : activer, couper", autonome: "Conduite autonome supervisée : activer, couper",
  carte: "Grande carte", garage: "Ouvrir le garage", livraisons: "Missions de livraison", repartir: "Repartir", recommencer: "Recommencer le tour (circuit)", secours: "Gyrophares et deux-tons, ou lance à incendie", gyro: "Gyrophares seuls", bloquer: "Bloquer la circulation (secours, à l'arrêt)", phares: "Pleins phares (la nuit)", heure: "Heure : jour, soir, nuit, cycle", pluie: "Pluie", pleinEcran: "Plein écran", style: "Qualité d'image", son: "Couper le son", mesures: "Mesures", menu: "Réglages",
} as const;
export type Action = keyof typeof ACTIONS;

// Codes physiques : « KeyW » est la touche Z d'un clavier français, « Semicolon » sa touche M.
export const DEFAUT: Record<Action, string[]> = {
  gaz: ["ArrowUp", "KeyW"], frein: ["ArrowDown", "KeyS"], freinAr: ["Space"], gauche: ["ArrowLeft", "KeyA"], droite: ["ArrowRight", "KeyD"],
  monter: ["KeyE"], descendre: ["KeyQ"], embrayage: ["ShiftLeft"], avance: ["KeyF", "KeyI"], recule: ["KeyR", "KeyK"],
  vehicule: ["KeyV"], camera: ["KeyC"], recentrer: ["KeyH"], boite: ["KeyB"], retenue: ["Digit1"], pedale: ["Digit2"], regul: ["Digit4"], regulMoins: ["Digit5"], regulPlus: ["Digit6"], regulReprise: ["Digit7"], regulEcart: ["Digit8"], voie: ["Period"], autonome: ["KeyZ"], carte: ["KeyM", "Semicolon"], garage: ["KeyG"], livraisons: ["KeyL"], repartir: ["Backspace"], recommencer: ["KeyY"], pluie: ["KeyO"], secours: ["Digit3"], gyro: ["Digit9"], bloquer: ["Digit0"], phares: ["KeyX"], heure: ["KeyJ"], pleinEcran: ["KeyU"], style: ["KeyP"], son: ["KeyN"], mesures: ["KeyT"], menu: ["Escape"],
};
const BOUTONS: Partial<Record<Action, number>> = { freinAr: 0, embrayage: 1, repartir: 2, camera: 3, descendre: 4, monter: 5, carte: 8, menu: 9, boite: 10, recentrer: 11, livraisons: 12, garage: 13, vehicule: 14, phares: 15 };
/** Bouton de la grande carte tenu : la croix et X commandent le régulateur. Relâché sans rien d'autre, il ouvre la carte. */
const AVEC_CARTE: Partial<Record<Action, number>> = { regul: 2, regulPlus: 12, regulMoins: 13, regulReprise: 14, regulEcart: 15, voie: 3, autonome: 11 };
const CLE = "b3d.touches";
const CLE_STICK = "b3d.stick.1";

/** Touches relues. Une action apparue depuis ne reprend pas une touche que le joueur avait donnée à une autre. */
export function lireTouches(lu: unknown): Record<Action, string[]> {
  const r = structuredClone(DEFAUT) as Record<string, string[]>;
  const siennes = Object.entries(lu && typeof lu === "object" ? lu : {}).filter((e): e is [string, string[]] => Array.isArray(e[1]) && e[1].every((c) => typeof c === "string"));
  const prises = new Set(siennes.flatMap(([, l]) => l)), dites = new Set(siennes.map(([a]) => a));
  for (const a of Object.keys(r)) if (!dites.has(a)) r[a] = r[a].filter((c) => !prises.has(c));
  return Object.assign(r, Object.fromEntries(siennes)) as Record<Action, string[]>;
}

export class Entrees {
  touches: Record<Action, string[]>;
  commandes: Commandes = { gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 0, embrayage: 0, direction: 0, poids: 0 };
  mobile = new ControleMobile();
  private elan = 0;
  manette = "";
  /** Faux si le navigateur ne reconnaît pas la disposition des boutons. */
  manetteStandard = true;
  /** Un menu est ouvert : la manette s'y déplace au lieu de conduire. */
  enMenu = false;
  /** Dernier geste de menu, à appliquer au panneau ouvert. */
  geste: Geste | null = null;
  /** Vrai si la manette est le dernier appareil utilisé. */
  auPad = false;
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

  /** Sensibilité du stick de direction, 0,5 à 1,6. */
  sensStick = (() => { try { return borne(Number(localStorage.getItem(CLE_STICK)) || 1, 0.5, 1.6); } catch { return 1; } })();
  reglerStick(v: number) { this.sensStick = borne(v, 0.5, 1.6); try { localStorage.setItem(CLE_STICK, String(this.sensStick)); } catch { /* stockage refusé */ } }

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
    const b = (i: number) => (this.enMenu ? 0 : p?.boutons[i] ?? 0), zone = (v = 0, m = 0.1) => (Math.abs(v) < m ? 0 : (v - Math.sign(v) * m) / (1 - m));
    if (p) {
      for (const [a, i] of Object.entries(BOUTONS) as [Action, number][]) {
        const on = (p.boutons[i] ?? 0) > 0.5, carte = !this.enMenu && (p.boutons[8] ?? 0) > 0.5;
        if (a === "carte") {
          if (on && !this.avant[i]) this.carteSeule = !this.enMenu;
          else if (!on && this.avant[i] && this.carteSeule && !this.enMenu) this.file.push(a);
        } else if (carte && Object.values(AVEC_CARTE).includes(i)) {
          if (on && !this.avant[i]) { this.carteSeule = false; const r = (Object.keys(AVEC_CARTE) as Action[]).find((k) => AVEC_CARTE[k] === i)!; if (r !== "regulPlus" && r !== "regulMoins") this.file.push(r); }
        } else if (on && !this.avant[i] && (!this.enMenu || a === "menu")) this.file.push(a);
        this.avant[i] = on;
        if (on) this.auPad = true;
      }
      const tient = !this.enMenu && (p.boutons[8] ?? 0) > 0.5 ? 1 : 0;
      this.padRegul = tient * (Number((p.boutons[12] ?? 0) > 0.5) - Number((p.boutons[13] ?? 0) > 0.5));
      if (Math.abs(p.axes[0] ?? 0) > 0.4 || (p.boutons[7] ?? 0) > 0.3) this.auPad = true;
    } else { this.auPad = false; this.padRegul = 0; }
    if (p && this.enMenu && !this.etaitMenu) this.gestes.armer(p);
    this.etaitMenu = this.enMenu;
    this.geste = p && this.enMenu ? this.gestes.lire(p, dt) : null;
    // Une touche est tout ou rien : on imite le mouvement progressif de la main.
    const vers = (v: number, cible: number, monte: number, baisse: number) => v + borne(cible - v, -baisse * dt, monte * dt);
    const analog = (x: number, touche: number, val: number, m: number, d: number) => (x > 0.03 ? x : vers(val, touche, m, d));
    const frein = this.tenu("frein"), fAr = this.tenu("freinAr");
    this.freinTenu = frein ? this.freinTenu + dt : 0;
    const mGaz = this.mobile.actif ? this.mobile.gaz : 0;
    const mFrein = this.mobile.actif ? this.mobile.frein : 0;
    const mFreinAr = this.mobile.actif ? this.mobile.freinAr : 0;
    const gG = doserGachette(b(7)), gF = doserFrein(b(6));
    c.gaz = analog(Math.max(gG, mGaz), this.tenu("gaz"), c.gaz, 2.6, 7);
    // La pression monte en un quart de seconde : le poids a le temps de passer sur l'avant, la roue ne se bloque pas d'un coup.
    c.freinAvant = gF > 0.01 || mFrein > 0.03 ? vers(c.freinAvant, Math.max(gF, mFrein * 0.94), 4, 16) : vers(c.freinAvant, frein && doserTouche(0.92, tenable?.[0] ?? null, this.freinTenu, voiture), 2.8, 16);
    c.freinArriere = (p && b(0) > 0.03) || mFreinAr > 0.03 ? vers(c.freinArriere, 0.85, 3, 9) : vers(c.freinArriere, Math.max(fAr * 0.85, Math.min(tenable?.[1] ?? 1, Math.max(frein * 0.35, gF * 0.25, mFrein * 0.35))), 3, 20); // au relâchement, l'arrière se libère tout de suite
    c.freinMain = vers(c.freinMain, Math.max(fAr, b(0), mFreinAr), 6, 9);
    c.embrayage = Math.max(b(1), this.tenu("embrayage")) > 0.5 ? 1 : vers(c.embrayage, 0, 1, 6);
    const x = doserStick(p?.axes[0] ?? 0, this.sensStick, u), [aller, retour] = mainStick(this.sensStick, u), k = this.tenu("droite") - this.tenu("gauche");
    // La main ne va pas d'une butée à l'autre en un éclair : le mouvement est lissé, plus vite au retour qu'à l'aller.
    if (x !== 0 || (p && this.auPad && k === 0 && Math.abs(c.direction) > 0.01)) c.direction = vers(c.direction, x, x > c.direction && x > 0 ? aller : retour, x < c.direction && x < 0 ? aller : retour);
    else if (k !== 0) c.direction = voiture ? vers(c.direction, k, 3.4, 3.4) : this.clavier(k, c.direction, dt);
    else if (this.mobile.actif && this.mobile.dirCurseur !== null) c.direction = vers(c.direction, calmerDirection(this.mobile.dirCurseur, u), 7, 7);
    else if (this.mobile.utiliseAccelero) c.direction = calmerDirection(this.mobile.directionAccelero(dt), u);
    else if (this.mobile.actif && this.mobile.dirBouton !== 0) {
      c.direction = voiture ? vers(c.direction, this.mobile.dirBouton, 3.4, 3.4) : this.clavier(this.mobile.dirBouton, c.direction, dt);
    } else c.direction = voiture ? vers(c.direction, 0, 3.4, 3.4) : this.clavier(0, c.direction, dt);
    this.regard = zone(p?.axes[2], 0.25);
    // À moto, tirer le stick de direction vers soi lève la roue avant. Seulement passé les trois quarts de la course : braquer en diagonale ne doit rien déclencher.
    const tire = voiture || this.enMenu ? 0 : tirerStick(p?.axes[1] ?? 0), y = tire || zone(p?.axes[3], 0.2);
    const wheeling = this.mobile.actif && this.mobile.wheeling && !voiture;
    c.poids = vers(c.poids, wheeling ? -1 : y !== 0 ? -y : this.tenu("avance") - this.tenu("recule"), 4, 4);
    this.elan = vers(this.elan, wheeling ? 1 : 0, 2.6, 5); // le bouton est tout ou rien : l'effort, lui, monte en un tiers de seconde
    // Le bouton recule le pilote et ouvre les gaz : la roue monte tant qu'on appuie, redescend quand on relâche. À la manette, le stick dose.
    c.leve = voiture ? 0 : this.elan > 0 ? this.elan : Math.max(0, -c.poids);
    if (wheeling && c.freinAvant < 0.05) c.gaz = Math.max(c.gaz, 0.95);
    // Gâchette déjà enfoncée : le stick tiré donne le coup de gaz qui lève la roue, sans avoir à doser les deux.
    else if (tire > 0 && c.gaz > 0.12 && c.freinAvant < 0.05) c.gaz = Math.max(c.gaz, 0.95 * tire);
    return c;
  }

  /** Appui bref : inclinaison franche et naturelle. Appui maintenu : va chercher tout l'angle rapidement. */
  private clavier(k: number, d: number, dt: number) {
    const allure = k === 0 || k * d < 0 ? 5.4 : Math.abs(d) < 0.78 ? 2.7 : 1.15;
    return d + borne(k - d, -allure * dt, allure * dt);
  }

  private coup = 0;
  /** Battement de l'antiblocage dans la manette : de petits coups séparés, à la cadence du système, au lieu d'un ronflement. */
  battre(force: number, cadence: number, t: number) {
    if (force < 0.05 || t - this.coup < 0.92 / cadence) return;
    this.coup = this.vibre = t;
    this.pad()?.source.vibrationActuator?.playEffect?.("dual-rumble", { duration: Math.round(450 / cadence), strongMagnitude: borne(0.15 + 0.35 * force, 0, 1), weakMagnitude: 0.1 * force }).catch(() => {});
  }

  vibrer(fort: number, faible: number, t: number) {
    if (t - this.vibre < 0.09 || fort + faible < 0.05) return;
    this.vibre = t;
    const v = this.pad()?.source.vibrationActuator;
    v?.playEffect?.("dual-rumble", { duration: 120, strongMagnitude: borne(fort, 0, 1), weakMagnitude: borne(faible, 0, 1) }).catch(() => {});
  }
}
