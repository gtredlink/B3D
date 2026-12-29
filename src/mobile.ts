/** Contrôles mobiles : accéléromètre sans gimbal lock, mode paysage/portrait et commandes tactiles. */
import { borne } from "./physique/maths.ts";
import { lireObjet } from "./sauvegarde.ts";

export type ModeMobile = "auto" | "accelero" | "tactile" | "off";
export type OrientationMobile = "auto" | "paysage" | "portrait";
export type EtatCapteur = "inactif" | "attente" | "actif" | "refuse" | "indispo" | "https";

interface ReglageMobile {
  /** Gaz et frein sur un seul curseur vertical, au lieu de deux pédales. */
  curseurGaz: boolean;
  /** Direction au doigt : flèches, ou curseur horizontal progressif. */
  curseur: boolean;
  mode: ModeMobile;
  orientationMode: OrientationMobile;
  sensibilite: number; // angle (degrés) pour braquage maximal
  inverser: boolean;
}

const CLE_MOBILE = "b3d.mobile.1";

interface WakeLockSentinelLike { release(): Promise<void> }
interface OrientationEventPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}
interface MotionEventPermission extends DeviceMotionEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}
interface ScreenOrientationLock {
  angle?: number;
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
  addEventListener?: (type: string, listener: () => void) => void;
}

function normaliserAngleEcran(ecranAngle: number): 0 | 90 | 180 | 270 {
  const n = ((Math.round(ecranAngle / 90) * 90) % 360 + 360) % 360;
  return (n === 90 || n === 180 || n === 270 ? n : 0) as 0 | 90 | 180 | 270;
}

function projeterGravite(ux: number, uy: number, uz: number, ecranAngle: number): number {
  const ang = normaliserAngleEcran(ecranAngle);
  let lat = 0;
  let perp = 0;
  if (ang === 90) {
    lat = uy;
    perp = Math.hypot(ux, uz);
  } else if (ang === 270) {
    lat = -uy;
    perp = Math.hypot(ux, uz);
  } else if (ang === 180) {
    lat = ux;
    perp = Math.hypot(uy, uz);
  } else {
    lat = -ux;
    perp = Math.hypot(uy, uz);
  }
  return Math.atan2(lat, Math.max(1e-6, perp)) * (180 / Math.PI);
}

/**
 * Filtre d'un angle tenu à la main : très calme quand la main ne fait que trembler, presque sans retard sur un vrai geste.
 * La coupure (Hz) part de `repos` et monte de `geste` par degré par seconde de mouvement réel, lui-même lissé.
 */
export class LisseurMain {
  v = 0; private allure = 0; private brut = 0; private neuf = true; private repos: number; private geste: number;
  constructor(repos: number, geste: number) { this.repos = repos; this.geste = geste; }
  suivre(x: number, dt: number): number {
    if (dt <= 0) return this.v;
    if (this.neuf) { this.neuf = false; this.v = this.brut = x; return x; }
    const k = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz * dt);
    this.allure += ((x - this.brut) / dt - this.allure) * k(1.5); this.brut = x;
    return (this.v += (x - this.v) * k(this.repos + this.geste * Math.abs(this.allure)));
  }
}

/**
 * Calcule l'inclinaison latérale de volant (degrés, -90..+90) depuis beta/gamma
 * via le vecteur vertical en repère appareil (sans saut à 90° / gimbal lock).
 */
export function angleDepuisOrientation(beta: number, gamma: number, ecranAngle: number): number {
  const br = beta * (Math.PI / 180);
  const gr = gamma * (Math.PI / 180);
  const ux = -Math.cos(br) * Math.sin(gr);
  const uy = Math.sin(br);
  const uz = Math.cos(br) * Math.cos(gr);
  return projeterGravite(ux, uy, uz, ecranAngle);
}

/**
 * Calcule l'inclinaison latérale de volant (degrés, -90..+90) depuis l'accéléromètre
 * `accelerationIncludingGravity` (repli si DeviceOrientation absent).
 */
export function angleDepuisAcceleration(
  ax: number,
  ay: number,
  az: number,
  ecranAngle: number,
  inverserSigneIos = false,
): number {
  const len = Math.hypot(ax, ay, az);
  if (len < 0.5) return 0;
  const s = inverserSigneIos ? -1 : 1;
  return projeterGravite((ax / len) * s, (ay / len) * s, (az / len) * s, ecranAngle);
}

/**
 * Marche à suivre quand le navigateur refuse les capteurs sans rien demander : Chrome et Brave ne font
 * qu'appliquer leur réglage « Capteurs de mouvement », Safari rejoue la réponse déjà donnée.
 */
export function aideRefusCapteur(estIos: boolean): string {
  return estIos
    ? "Le navigateur a gardé un refus et ne repose plus la question. Fermez-le complètement, rouvrez le jeu, touchez « Rouler » puis « Autoriser »."
    : "Le navigateur bloque les capteurs sans poser de question. Menu ⋮ > Paramètres > Paramètres des sites > Capteurs de mouvement : autorisez, puis rechargez la page.";
}

/** Dernières mesures d'une source : angle calculé, nombre d'événements, et moment du dernier changement réel. */
interface Source { angle: number; n: number; vu: number; bouge: number; brut: string }
type NomSource = "orientation" | "gravite" | "capteur";
const sourceVide = (): Source => ({ angle: 0, n: 0, vu: -1e9, bouge: -1e9, brut: "" });
/** Une main ne tient jamais un téléphone parfaitement immobile : une source qui répète la même valeur est figée. */
const FIGEE = 1500;

type ResultatCapteur = "ok" | "refuse" | "indispo" | "https";

/** Position du doigt sur le curseur (-1 à 1) vers une consigne de direction : petite zone neutre, douce au centre, franche au bout. */
export function doserCurseur(x: number): number {
  const a = Math.min(1, Math.abs(x)), morte = 0.05;
  return a < morte ? 0 : Math.sign(x) * ((a - morte) / (1 - morte)) ** 1.35;
}

/** Inclinaison (degrés) vers une consigne de direction : à peine un degré neutre, presque proportionnelle, au maximum à `plage` degrés. */
export function doserInclinaison(ecart: number, plage: number): number {
  const x = borne((Math.abs(ecart) - 1.2) / Math.max(1, plage - 1.2), 0, 1);
  return Math.sign(ecart) * x ** 1.15;
}

/** Position du doigt sur le curseur vertical (1 en haut, -1 en bas) : gaz au-dessus du centre, frein au-dessous, rien autour du zéro. */
export function doserGazFrein(y: number): { gaz: number; frein: number } {
  const a = Math.min(1, Math.abs(y)), morte = 0.07, v = a < morte ? 0 : ((a - morte) / (1 - morte)) ** 1.2;
  return { gaz: y > 0 ? v : 0, frein: y < 0 ? v : 0 };
}

interface Cadre { left: number; right: number; top: number; bottom: number }
/**
 * Un doigt posé là vise une commande, pas le décor : toute la bande basse, à hauteur des pédales, et les abords de chaque bouton.
 * `pedales` : commandes du bas ; `autres` : boutons voisins. La bande ne dépasse jamais 45 % de l'écran, pour laisser le centre au regard.
 */
export function viseCommande(x: number, y: number, hauteur: number, pedales: Cadre[], autres: Cadre[]): boolean {
  const haut = pedales.length ? Math.max(hauteur * 0.55, Math.min(...pedales.map((c) => c.top)) - 28) : Infinity;
  return y >= haut || [...pedales, ...autres].some((c) => x > c.left - 36 && x < c.right + 36 && y > c.top - 36 && y < c.bottom + 36);
}
/** Le même contrôle sur l'écran tel qu'il est : seules comptent les commandes affichées. */
export function zoneDesPouces(x: number, y: number): boolean {
  const t = document.getElementById("tactile"); if (!t || t.hidden || t.classList.contains("bureau")) return false;
  const cadres = (sel: string) => [...t.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((c) => c.width > 0 && c.height > 0);
  return viseCommande(x, y, innerHeight, cadres(".pedale, .pedale-dir, .curseur-dir, .curseur-gaz"), cadres(".pedale-mini, #tactile-rapports button, #energie button, #regul button"));
}

export class ControleMobile {
  curseur = false;
  curseurGaz = false;
  /** Consigne du curseur de direction, ou null quand personne ne le tient. */
  dirCurseur: number | null = null;
  mode: ModeMobile = "auto";
  orientationMode: OrientationMobile = "auto";
  sensibilite = 30;
  inverser = false;

  readonly supportTactile: boolean;
  readonly estIos: boolean;
  capteurEtat: EtatCapteur = "inactif";
  angleBrut = 0; // degrés
  angleNeutre = 0;
  directionCourante = 0; // -1..1 filtré (affiché dans le HUD / menu)
  readonly sources: Record<NomSource, Source> = { orientation: sourceVide(), gravite: sourceVide(), capteur: sourceVide() };
  sourceActive: NomSource | null = null;
  private generique: { start(): void; stop(): void } | null = null;
  private recuCapteur = false;
  private ecoute = false;
  private ecouteRot = false;
  private tRelative = -1e9;
  private ignorerRotation = false;
  /** Sens choisi avec le bouton de rotation : gardé au retour du menu, jusqu'à une autre rotation, un choix du menu ou la sortie du plein écran. */
  private tenue: "landscape" | "portrait" | null = null;
  private wakeLock: WakeLockSentinelLike | null = null;

  // États tactiles courants
  gaz = 0;
  frein = 0;
  freinAr = 0;
  dirBouton = 0;
  wheeling = false;
  private actions: string[] = [];

  private elZone: HTMLElement | null = null;
  private elGaz: HTMLElement | null = null;
  private elFreinG: HTMLElement | null = null;
  private elFreinD: HTMLElement | null = null;
  private elFreinArG: HTMLElement | null = null;
  private elFreinArD: HTMLElement | null = null;
  private elDir: HTMLElement | null = null;
  private elCurseurGaz: HTMLElement | null = null;
  private elCurseur: HTMLElement | null = null;
  private elFreinBlocG: HTMLElement | null = null;
  private elFreinBlocD: HTMLElement | null = null;
  private elCalibrer: HTMLButtonElement | null = null;
  private elRapports: HTMLElement | null = null;
  private elJaugeGaz: HTMLElement | null = null;
  private elJaugeFreinG: HTMLElement | null = null;
  private elJaugeFreinD: HTMLElement | null = null;
  private elInvite: HTMLElement | null = null;

  private lacherGazFrein = () => {};
  private ptrGaz = new Map<number, number>();
  private ptrFrein = new Map<number, number>();
  private ptrFreinAr = new Set<number>();
  private ptrWheeling = new Set<number>();
  private ptrGauche = new Set<number>();
  private ptrDroite = new Set<number>();

  constructor() {
    this.supportTactile =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window || navigator.maxTouchPoints > 0);
    this.estIos =
      typeof navigator !== "undefined" &&
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    try {
      // Premier lancement sur un écran tactile : pédales à l'écran et direction, gaz et frein aux curseurs ; l'inclinaison se choisit dans le menu.
      if (localStorage.getItem(CLE_MOBILE) === null && this.supportTactile) { this.mode = "tactile"; this.curseur = true; }
      // Les deux curseurs sont le réglage de base au doigt ; un choix déjà enregistré l'emporte.
      this.curseurGaz = this.supportTactile;
      const lu = lireObjet(localStorage, CLE_MOBILE) as Partial<ReglageMobile>;
      if (lu.mode && ["auto", "accelero", "tactile", "off"].includes(lu.mode)) this.mode = lu.mode;
      if (lu.orientationMode && ["auto", "paysage", "portrait"].includes(lu.orientationMode)) this.orientationMode = lu.orientationMode;
      this.horizonFixe = (lu as { horizonFixe?: boolean }).horizonFixe === true;
      if (typeof lu.sensibilite === "number" && Number.isFinite(lu.sensibilite)) this.sensibilite = borne(lu.sensibilite, 16, 50);
      if (typeof lu.curseur === "boolean") this.curseur = lu.curseur;
      if (typeof lu.curseurGaz === "boolean") this.curseurGaz = lu.curseurGaz;
      if (typeof lu.inverser === "boolean") this.inverser = lu.inverser;
    } catch { /* ignoré */ }
  }

  sauvegarder() {
    try {
      localStorage.setItem(
        CLE_MOBILE,
        JSON.stringify({
          ...lireObjet(localStorage, CLE_MOBILE),
          mode: this.mode,
          orientationMode: this.orientationMode,
          sensibilite: this.sensibilite, horizonFixe: this.horizonFixe,
          inverser: this.inverser,
          curseur: this.curseur,
          curseurGaz: this.curseurGaz,
        }),
      );
    } catch { /* ignoré */ }
  }

  /** Une manette sert à conduire (Steam Deck) : les commandes à l'écran s'effacent jusqu'au prochain toucher. */
  manetteEnMain = false;

  get actif(): boolean {
    if (this.mode === "off") return false;
    if (this.manetteEnMain) return false;
    if (this.mode === "auto") return this.supportTactile;
    return true;
  }

  get utiliseAccelero(): boolean {
    if (!this.actif) return false;
    if (this.mode === "tactile") return false;
    return this.capteurEtat === "actif";
  }

  private bande: { g: number; d: number } | null = null; private bandeA = -1;
  /** Place libre en bas de l'écran entre les commandes de gauche et de droite (px), relue quatre fois par seconde. */
  bandeLibre(temps: number): { g: number; d: number } | null {
    if (!this.actif || !this.elZone) return null;
    if (Math.abs(temps - this.bandeA) < 0.25) return this.bande;
    this.bandeA = temps; let g = 0, d = innerWidth; const milieu = innerWidth / 2;
    for (const e of this.elZone.querySelectorAll(".curseur-dir, .curseur-gaz, .pedale, .pedale-dir, .pedale-mini")) {
      const r = e.getBoundingClientRect(); if (!r.width || r.bottom < innerHeight - 70) continue;
      if (r.left < milieu && r.left < innerWidth - r.right) g = Math.max(g, r.right); else d = Math.min(d, r.left);
    }
    return (this.bande = { g, d });
  }
  get orientationEffective(): "paysage" | "portrait" {
    if (this.orientationMode === "paysage") return "paysage";
    if (this.orientationMode === "portrait") return "portrait";
    if (typeof window !== "undefined" && innerHeight > innerWidth) return "portrait";
    return "paysage";
  }

  get doitTournerEnPaysage(): boolean {
    return (
      this.actif &&
      this.orientationMode === "paysage" &&
      typeof window !== "undefined" &&
      innerHeight > innerWidth + 40 &&
      !this.ignorerRotation
    );
  }

  /** Choix fait dans le menu : il remplace la rotation demandée au bouton. */
  choisirOrientation(o: OrientationMobile) { this.orientationMode = o; this.tenue = null; this.sauvegarder(); void this.appliquerOrientation(); }

  async appliquerOrientation() {
    if (typeof screen === "undefined") return;
    const o = (screen as Screen & { orientation?: ScreenOrientationLock }).orientation;
    if (!o) return;
    try {
      if (this.orientationMode === "paysage" && o.lock) await o.lock("landscape");
      else if (this.orientationMode === "portrait" && o.lock) await o.lock("portrait");
      else if (this.tenue && this.pleinEcran && o.lock) await o.lock(this.tenue);
      // « any » suit la main même si la rotation automatique du téléphone est coupée ; possible seulement en plein écran.
      else if (this.orientationMode === "auto" && this.pleinEcran && o.lock) await o.lock("any");
      else if (this.orientationMode === "auto" && o.unlock) o.unlock();
    } catch { /* verrouillage refusé hors plein écran ou navigateur desktop */ }
  }

  prendreActions(): string[] {
    if (!this.actions.length) return [];
    const l = this.actions;
    this.actions = [];
    return l;
  }

  private orientationAngle(): number {
    if (typeof screen !== "undefined") {
      const o = (screen as Screen & { orientation?: { angle?: number } }).orientation;
      if (o && typeof o.angle === "number") return o.angle;
    }
    if (typeof window !== "undefined") {
      const legacy = (window as Window & { orientation?: number }).orientation;
      if (typeof legacy === "number") return legacy;
    }
    return 0;
  }

  private surRotation = () => {
    this.angleNeutre = 0;
    this.directionCourante = 0;
    this.ignorerRotation = false;
  };

  /**
   * Plusieurs interfaces donnent l'inclinaison, et selon le téléphone l'une ou l'autre reste muette ou figée à zéro.
   * On les écoute toutes et on suit la première qui bouge vraiment.
   */
  mesurer(nom: NomSource, angle: number, brut: string, t = performance.now()) {
    if (!Number.isFinite(angle)) return;
    const s = this.sources[nom];
    if (s.brut !== brut) s.bouge = t;
    s.angle = angle; s.brut = brut; s.vu = t; s.n++;
    const vive = (n: NomSource) => t - this.sources[n].vu < FIGEE && t - this.sources[n].bouge < FIGEE;
    const ordre: NomSource[] = ["orientation", "gravite", "capteur"];
    // Une main immobile n'est pas un capteur en panne : on ne quitte une source encore alimentée que si une autre la contredit franchement.
    const tenue = this.sourceActive, seule = tenue && t - this.sources[tenue].vu < FIGEE ? tenue : null;
    const vivante = ordre.find(vive) ?? null;
    const contredite = seule !== null && vivante !== null && ordre.indexOf(vivante) > ordre.indexOf(seule) && Math.abs(this.sources[vivante].angle - this.sources[seule].angle) > 6;
    const choix = seule && vivante !== seule && !contredite && (vivante === null || ordre.indexOf(vivante) > ordre.indexOf(seule)) ? seule : vivante ?? tenue ?? nom;
    if (choix !== this.sourceActive) this.sourceActive = choix;
    if (choix !== nom) return;
    this.recuCapteur = true;
    this.capteurEtat = "actif";
    this.angleBrut = angle;
  }

  private surOrientation = (e: DeviceOrientationEvent, absolue = false) => {
    if (e.gamma === null || e.beta === null) return;
    if (!absolue) this.tRelative = performance.now();
    this.mesurer("orientation", angleDepuisOrientation(e.beta, e.gamma, this.orientationAngle()), `β ${e.beta.toFixed(1)}° γ ${e.gamma.toFixed(1)}°`);
  };

  /** Gravité lissée sur 35 ms : l'accéléromètre seul mesure aussi les secousses de la main ; le reste du tri se fait dans `directionAccelero`. */
  private graviteLisse: [number, number, number] | null = null;
  private tGravite = 0;
  private surGravite(nom: NomSource, x: number, y: number, z: number, ios: boolean) {
    if (Math.hypot(x, y, z) < 0.5) return;
    const t = performance.now(), k = this.graviteLisse ? 1 - Math.exp(-(t - this.tGravite) / 35) : 1, g = this.graviteLisse ?? [x, y, z];
    this.tGravite = t;
    this.graviteLisse = [g[0] + (x - g[0]) * k, g[1] + (y - g[1]) * k, g[2] + (z - g[2]) * k];
    this.mesurer(nom, angleDepuisAcceleration(...this.graviteLisse, this.orientationAngle(), ios), `x ${x.toFixed(2)} y ${y.toFixed(2)} z ${z.toFixed(2)}`, t);
  }
  private surMotion = (e: DeviceMotionEvent) => {
    const acc = e.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null) return;
    this.surGravite("gravite", acc.x, acc.y, acc.z ?? 0, this.estIos);
  };

  /** Troisième voie (Chrome Android) : l'interface Accelerometer, si les événements classiques restent muets. */
  private essayerGenerique() {
    const C = (window as unknown as { Accelerometer?: new (o: { frequency: number }) => { x: number; y: number; z: number; start(): void; stop(): void; addEventListener(t: string, f: () => void): void } }).Accelerometer;
    if (!C || this.generique) return;
    try {
      const s = new C({ frequency: 60 });
      s.addEventListener("reading", () => { if (this.sources.gravite.n === 0) this.surGravite("capteur", s.x, s.y, s.z, false); });
      s.addEventListener("error", () => { this.generique = null; });
      s.start(); this.generique = s;
    } catch { /* interface refusée ou absente */ }
  }

  /** Ce que le téléphone envoie réellement, pour comprendre une panne sans outil. */
  diagnostic(): string {
    const t = performance.now(), noms: Record<NomSource, string> = { orientation: "Orientation", gravite: "Mouvement", capteur: "Accelerometer" };
    const l = (Object.keys(noms) as NomSource[]).map((n) => {
      const s = this.sources[n];
      return `${noms[n]} : ${s.n === 0 ? "aucune mesure" : `${s.brut}${t - s.vu > FIGEE ? " (arrêtée)" : t - s.bouge > FIGEE ? " (figée)" : ""}${n === this.sourceActive ? " ← utilisée" : ""}`}`;
    });
    return [`Inclinaison ${this.angleBrut.toFixed(0)}°, écran ${this.orientationAngle()}°, volant ${Math.round(this.inclinaisonInstant() * 100)} %`, ...l].join("\n");
  }

  /** À appeler directement dans un clic : sans geste de l'utilisateur, iOS refuse sans afficher sa question. */
  async activerCapteurs(): Promise<ResultatCapteur> {
    if (typeof window === "undefined") {
      this.capteurEtat = "indispo";
      return "indispo";
    }
    if (window.isSecureContext === false) {
      this.capteurEtat = "https";
      return "https";
    }
    const hasOrient = "DeviceOrientationEvent" in window;
    const hasMotion = "DeviceMotionEvent" in window;
    if (!hasOrient && !hasMotion) {
      this.capteurEtat = "indispo";
      return "indispo";
    }

    // Les deux demandes partent avant tout `await` : après, le geste de l'utilisateur ne compte plus.
    const demandes: Promise<boolean>[] = [];
    const demander = (ctor: OrientationEventPermission | MotionEventPermission) => {
      if (typeof ctor.requestPermission !== "function") return;
      demandes.push(ctor.requestPermission().then((res) => res === "granted", () => false));
    };
    if (hasOrient) demander(DeviceOrientationEvent as unknown as OrientationEventPermission);
    if (hasMotion) demander(DeviceMotionEvent as unknown as MotionEventPermission);

    // Écoute posée même en cas de refus : si les mesures arrivent malgré tout, elles activent le capteur.
    if (!this.ecoute) {
      this.ecoute = true;
      if (hasOrient) window.addEventListener("deviceorientation", (e) => this.surOrientation(e), true);
      // Certains Android n'alimentent que la variante absolue.
      if ("ondeviceorientationabsolute" in window) window.addEventListener("deviceorientationabsolute" as "deviceorientation", (e) => {
        // Elle suit la boussole : plus lente. Elle ne sert que si la variante normale se tait, jamais mélangée à elle.
        if (performance.now() - this.tRelative > 600) this.surOrientation(e, true);
      }, true);
      if (hasMotion) window.addEventListener("devicemotion", this.surMotion, true);
    }
    if (!this.ecouteRot) {
      this.ecouteRot = true;
      const so = (screen as Screen & { orientation?: ScreenOrientationLock }).orientation;
      so?.addEventListener?.("change", this.surRotation);
      window.addEventListener("orientationchange", this.surRotation);
    }

    // Garde l'horizon (0°) comme neutre par défaut : aucun décalage si le téléphone bouge au clic sur Rouler.
    this.angleNeutre = 0;
    this.directionCourante = 0;
    // « actif » seulement à la première mesure reçue : d'ici là, les flèches tactiles restent affichées.
    if (!this.recuCapteur) this.capteurEtat = "attente";

    const reponses = await Promise.all(demandes);
    if (this.recuCapteur) return "ok";
    if (reponses.length && !reponses.includes(true)) {
      this.capteurEtat = "refuse";
      return "refuse";
    }
    this.essayerGenerique();
    for (let i = 0; i < 25 && !this.recuCapteur; i++) await new Promise((fini) => setTimeout(fini, 100));
    if (this.recuCapteur) return "ok";
    this.capteurEtat = "indispo";
    return "indispo";
  }

  calibrer() {
    this.angleNeutre = this.angleBrut;
    this.directionCourante = 0;
  }

  /** Inclinaison réelle du téléphone par rapport au neutre, rad, positive quand on penche à droite ; 0 sans capteur actif. */
  get penche() { return this.utiliseAccelero && this.capteurEtat === "actif" ? borne(((this.vueLisse.v - this.angleNeutre) * Math.PI) / 180, -1, 1) : 0; }
  /** Option : la vue compense l'inclinaison du téléphone et l'horizon reste de niveau. */
  horizonFixe = false;
  /** Main qui tremble : la direction se calme, l'image davantage encore. Le dosage, lui, ne change pas. */
  private mainLisse = new LisseurMain(1, 0.1);
  private vueLisse = new LisseurMain(0.5, 0.05);
  /** Degrés d'écart à la position neutre, dans le sens choisi. */
  private ecartNeutre(angle = this.angleBrut) { return (angle - this.angleNeutre) * (this.inverser ? -1 : 1); }

  directionAccelero(dt: number): number {
    if (!this.utiliseAccelero) {
      this.directionCourante = 0;
      return 0;
    }
    this.vueLisse.suivre(this.angleBrut, dt);
    this.directionCourante = doserInclinaison(this.ecartNeutre(this.mainLisse.suivre(this.angleBrut, dt)), this.sensibilite);
    return this.directionCourante;
  }

  /** Instantané instantané (sans filtre temporel) pour la jauge d'inclinaison du menu. */
  inclinaisonInstant(): number {
    if (this.capteurEtat !== "actif") return 0;
    return doserInclinaison(this.ecartNeutre(), this.sensibilite);
  }

  async garderEcranAllume(actif: boolean) {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<WakeLockSentinelLike> } }).wakeLock;
    if (!wl) return;
    if (actif && !this.wakeLock && this.actif) {
      try { this.wakeLock = await wl.request("screen"); } catch { /* refusé ou économie batterie */ }
    } else if (!actif && this.wakeLock) {
      try { await this.wakeLock.release(); } catch { /* ignoré */ }
      this.wakeLock = null;
    }
  }

  /** Android n'exige aucun geste : on écoute dès l'ouverture, et l'état affiché dans le menu est le vrai. */
  ecouterSansGeste() {
    const besoin = [globalThis.DeviceOrientationEvent, globalThis.DeviceMotionEvent].some((c) => typeof (c as unknown as OrientationEventPermission | undefined)?.requestPermission === "function");
    if (!besoin && this.actif && this.mode !== "tactile") void this.activerCapteurs();
  }

  get pleinEcranPossible() { return typeof document !== "undefined" && Boolean(document.fullscreenEnabled || (document as unknown as { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled); }
  get pleinEcran() { return Boolean(document.fullscreenElement ?? (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement); }
  /** Bascule le plein écran, puis reverrouille l'orientation choisie (les navigateurs ne l'acceptent qu'en plein écran). */
  async basculerPleinEcran() {
    const d = document as Document & { webkitExitFullscreen?: () => void }, r = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    try {
      if (this.pleinEcran) this.tenue = null;
      if (this.pleinEcran) await (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
      else { await (r.requestFullscreen?.({ navigationUI: "hide" }) ?? r.webkitRequestFullscreen?.()); await this.appliquerOrientation(); }
      return true;
    } catch { return false; }
  }

  /** Passe en plein écran dans l'orientation demandée (par défaut l'autre que l'actuelle), rotation automatique du téléphone active ou non. */
  async pivoter(sens: "landscape" | "portrait" = innerWidth > innerHeight ? "portrait" : "landscape") {
    if (this.orientationMode !== "auto") { this.orientationMode = "auto"; this.sauvegarder(); }
    if (!this.pleinEcran && !(await this.basculerPleinEcran())) return false;
    const o = (screen as Screen & { orientation?: ScreenOrientationLock }).orientation;
    try { if (!o?.lock) return false; await o.lock(sens); this.tenue = sens; return true; } catch { return false; }
  }

  /** Branche l'overlay tactile multi-touch dans le DOM. */
  monter(conteneur: HTMLElement) {
    this.elZone = conteneur;
    conteneur.innerHTML = `
      <div class="tactile-haut">
        <button type="button" data-act="menu" title="Menu (Échap)" aria-label="Menu">Menu</button>
        <button type="button" data-act="camera" title="Changer de vue (C)" aria-label="Changer de vue">Vue</button>
        <button type="button" data-act="recentrer" title="Recentrer la vue (H)" aria-label="Recentrer la vue">◎</button>
        <button type="button" data-act="boite" id="btn-boite" title="Mode de boîte (B)" aria-label="Mode de boîte">D</button>
        <button type="button" data-act="phares" id="btn-phares" aria-label="Pleins phares" aria-pressed="false" hidden><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M13 5c5 0 8 3 8 7s-3 7-8 7c-1.500-4-1.500-10 0-14zM9 7H2M8.500 10.500H2M8.500 14H2M9 17.500H2"/></svg></button>
        <div class="tactile-secours">
        <button type="button" data-act="secours" id="btn-secours" title="Gyrophares et deux-tons (3)" aria-label="Gyrophares et deux-tons" aria-pressed="false" hidden>Sirène</button>
        <button type="button" data-act="gyro" id="btn-gyro" title="Gyrophares seuls (9)" aria-label="Gyrophares seuls" aria-pressed="false" hidden>Gyro</button>
        <button type="button" data-act="bloquer" id="btn-bloquer" title="Bloquer la circulation (0)" aria-label="Bloquer la circulation" aria-pressed="false" hidden>Bloquer</button>
        </div>
        <button type="button" data-act="carte" title="Grande carte (M)" aria-label="Carte">Carte</button>
        <button type="button" data-act="livraisons" title="Livraisons et taxi (L)" aria-label="Livraisons">Colis</button>
        <button type="button" data-act="calibrer" id="btn-calibrer" aria-label="Calibrer l'inclinaison" hidden>Calibrer</button>
        <button type="button" data-act="repartir" title="Repartir (Retour arrière)" aria-label="Repartir">↺</button>
        <button type="button" id="btn-pivoter" aria-label="Plein écran, pivoter paysage ou portrait" hidden><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="13" rx="1.5"/><path d="M14 13h5.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H8M15 4a5 5 0 0 1 5 5M20 9l-2-1.6M20 9l1.6-2"/></svg></button>
        <button type="button" id="btn-plein-tactile" aria-label="Plein écran" hidden><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button>
      </div>
      <div class="tactile-gauche">
        <div class="tactile-dir" id="tactile-dir">
          <button type="button" class="pedale-dir" data-dir="-1" aria-label="Tourner à gauche">◀</button>
          <button type="button" class="pedale-dir" data-dir="1" aria-label="Tourner à droite">▶</button>
        </div>
        <div class="curseur-dir" id="curseur-dir" role="slider" aria-label="Direction" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" hidden><i></i><span></span></div>
        <div class="tactile-frein-gauche" id="tactile-frein-g" hidden>
          <button type="button" class="pedale pedale-frein" id="pedale-frein-g" aria-label="Freiner">
            <span class="jauge" id="jauge-frein-g"></span>
            <span class="libelle">FREIN</span>
          </button>
          <button type="button" class="pedale-mini" id="pedale-ar-g" aria-label="Frein arrière ou frein à main">AR</button>
        </div>
      </div>
      <div class="tactile-droite">
        <div class="tactile-rapports" id="tactile-rapports" hidden>
          <button type="button" data-act="monter" aria-label="Rapport supérieur">+</button>
          <button type="button" data-act="descendre" aria-label="Rapport inférieur">−</button>
        </div>
        <div class="tactile-frein-droite" id="tactile-frein-d">
          <button type="button" class="pedale-mini" id="pedale-ar-d" aria-label="Frein arrière ou frein à main">AR</button>
          <button type="button" class="pedale pedale-frein" id="pedale-frein-d" aria-label="Freiner">
            <span class="jauge" id="jauge-frein-d"></span>
            <span class="libelle">FREIN</span>
          </button>
        </div>
        <button type="button" class="pedale-mini pedale-wheeling" id="pedale-wheeling" aria-label="Wheeling : maintenir pour lever la roue avant" hidden>WHEEL<br>ING</button>
        <button type="button" class="pedale pedale-gaz" id="pedale-gaz" aria-label="Accélérer">
          <span class="jauge" id="jauge-gaz"></span>
          <span class="libelle">GAZ</span>
        </button>
        <div class="curseur-gaz" id="curseur-gaz" role="slider" aria-orientation="vertical" aria-label="Gaz et frein" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" hidden><b>GAZ</b><b>FREIN</b><em></em><i></i><span></span></div>
      </div>
      <div id="invite-paysage" class="invite-paysage" role="status" hidden>
        <div class="invite-paysage-boite">
          <strong>Tournez votre téléphone en mode paysage</strong>
          <p>Le mode paysage offre un champ de vision plus large et une conduite plus confortable.</p>
          <div class="invite-paysage-actions">
            <button type="button" id="btn-passer-portrait">Passer en portrait</button>
            <button type="button" id="btn-masquer-invite">Masquer</button>
          </div>
        </div>
      </div>
    `;

    this.elGaz = conteneur.querySelector("#pedale-gaz");
    this.elFreinG = conteneur.querySelector("#pedale-frein-g");
    this.elFreinD = conteneur.querySelector("#pedale-frein-d");
    this.elFreinArG = conteneur.querySelector("#pedale-ar-g");
    this.elFreinArD = conteneur.querySelector("#pedale-ar-d");
    this.elDir = conteneur.querySelector("#tactile-dir");
    this.elCurseur = conteneur.querySelector("#curseur-dir");
    {
      const el = this.elCurseur!, bouton = el.querySelector("span")!;
      let doigt = -1;
      const placer = (x: number) => { bouton.style.transform = `translateX(${x}px)`; };
      const lire = (e: PointerEvent) => {
        const r = el.getBoundingClientRect(), demi = r.width / 2 - bouton.offsetWidth / 2 - 2, x = borne(e.clientX - r.left - r.width / 2, -demi, demi);
        this.dirCurseur = doserCurseur(x / demi);
        el.setAttribute("aria-valuenow", String(Math.round(this.dirCurseur * 100)));
        placer(x);
      };
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); if (doigt >= 0) return; doigt = e.pointerId; el.setPointerCapture(doigt); el.classList.add("actif"); lire(e); });
      el.addEventListener("pointermove", (e) => { if (e.pointerId === doigt) lire(e); });
      const fin = (e: PointerEvent) => { if (e.pointerId === doigt) lacher(); };
      const lacher = () => { doigt = -1; this.dirCurseur = null; el.classList.remove("actif"); el.setAttribute("aria-valuenow", "0"); placer(0); };
      el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin); el.addEventListener("lostpointercapture", fin);
      document.addEventListener("visibilitychange", () => { if (document.hidden) lacher(); });
    }
    this.elFreinBlocG = conteneur.querySelector("#tactile-frein-g");
    this.elFreinBlocD = conteneur.querySelector("#tactile-frein-d");
    this.elCalibrer = conteneur.querySelector("#btn-calibrer");
    this.elRapports = conteneur.querySelector("#tactile-rapports");
    this.elJaugeGaz = conteneur.querySelector("#jauge-gaz");
    this.elJaugeFreinG = conteneur.querySelector("#jauge-frein-g");
    this.elJaugeFreinD = conteneur.querySelector("#jauge-frein-d");
    this.elInvite = conteneur.querySelector("#invite-paysage");

    const doser = (el: HTMLElement, y: number) => {
      const r = el.getBoundingClientRect();
      return borne(1 - (y - r.top) / Math.max(1, r.height), 0.28, 1);
    };

    let axe = doserGazFrein(0);
    const majPedales = () => {
      this.gaz = Math.max(0, axe.gaz, ...this.ptrGaz.values());
      this.frein = Math.max(0, axe.frein, ...this.ptrFrein.values());
      this.freinAr = this.ptrFreinAr.size ? 1 : 0;
      this.wheeling = this.ptrWheeling.size > 0;
      this.dirBouton = (this.ptrDroite.size ? 1 : 0) - (this.ptrGauche.size ? 1 : 0);
      this.elGaz?.classList.toggle("actif", this.gaz > 0);
      this.elFreinG?.classList.toggle("actif", this.frein > 0);
      this.elFreinD?.classList.toggle("actif", this.frein > 0);
      this.elFreinArG?.classList.toggle("actif", this.freinAr > 0);
      this.elFreinArD?.classList.toggle("actif", this.freinAr > 0);
      if (this.elJaugeGaz) this.elJaugeGaz.style.height = `${Math.round(this.gaz * 100)}%`;
      const hf = `${Math.round(this.frein * 100)}%`;
      if (this.elJaugeFreinG) this.elJaugeFreinG.style.height = hf;
      if (this.elJaugeFreinD) this.elJaugeFreinD.style.height = hf;
    };

    this.elCurseurGaz = conteneur.querySelector("#curseur-gaz");
    {
      const el = this.elCurseurGaz!, bouton = el.querySelector("span")!, trait = el.querySelector("em")!;
      let doigt = -1;
      const placer = (y: number, demi: number) => {
        axe = doserGazFrein(-y / demi); bouton.style.transform = `translateY(${y}px)`;
        trait.style.height = `${Math.abs(y)}px`; trait.style.transform = y < 0 ? "translateY(-100%)" : "none"; trait.style.background = y < 0 ? "var(--vert)" : "var(--rouge)";
        el.setAttribute("aria-valuenow", String(Math.round((axe.gaz - axe.frein) * 100))); majPedales();
      };
      const lire = (e: PointerEvent) => { const r = el.getBoundingClientRect(), demi = r.height / 2 - 30; placer(borne(e.clientY - r.top - r.height / 2, -demi, demi), demi); };
      const lacher = () => { doigt = -1; el.classList.remove("actif"); placer(0, 1); };
      this.lacherGazFrein = lacher;
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); if (doigt >= 0) return; doigt = e.pointerId; el.setPointerCapture(doigt); el.classList.add("actif"); lire(e); });
      el.addEventListener("pointermove", (e) => { if (e.pointerId === doigt) lire(e); });
      const fin = (e: PointerEvent) => { if (e.pointerId === doigt) lacher(); };
      el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin); el.addEventListener("lostpointercapture", fin);
      document.addEventListener("visibilitychange", () => { if (document.hidden) lacher(); });
    }

    const lierPedale = (el: HTMLElement | null, map: Map<number, number>) => {
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        map.set(e.pointerId, doser(el, e.clientY));
        majPedales();
      });
      el.addEventListener("pointermove", (e) => {
        if (!map.has(e.pointerId)) return;
        map.set(e.pointerId, doser(el, e.clientY));
        majPedales();
      });
      const fin = (e: PointerEvent) => { map.delete(e.pointerId); majPedales(); };
      el.addEventListener("pointerup", fin);
      el.addEventListener("pointercancel", fin);
    };
    lierPedale(this.elGaz, this.ptrGaz);
    lierPedale(this.elFreinG, this.ptrFrein);
    lierPedale(this.elFreinD, this.ptrFrein);

    const lierBoutonTenu = (el: Element | null, set: Set<number>) => {
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        const pe = e as PointerEvent;
        pe.preventDefault();
        (el as HTMLElement).setPointerCapture(pe.pointerId);
        el.classList.add("actif");
        set.add(pe.pointerId);
        majPedales();
      });
      const fin = (e: Event) => {
        set.delete((e as PointerEvent).pointerId);
        el.classList.toggle("actif", set.size > 0);
        majPedales();
      };
      el.addEventListener("pointerup", fin);
      el.addEventListener("pointercancel", fin);
    };
    lierBoutonTenu(conteneur.querySelector("#pedale-wheeling"), this.ptrWheeling);
    lierBoutonTenu(this.elFreinArG, this.ptrFreinAr);
    lierBoutonTenu(this.elFreinArD, this.ptrFreinAr);
    lierBoutonTenu(conteneur.querySelector('[data-dir="-1"]'), this.ptrGauche);
    lierBoutonTenu(conteneur.querySelector('[data-dir="1"]'), this.ptrDroite);

    conteneur.querySelectorAll("[data-act]").forEach((btn) => {
      let traite = false;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const act = (btn as HTMLElement).dataset.act;
        traite = true;
        if (act === "calibrer") this.calibrer();
        else if (act) this.actions.push(act);
      });
      // Repli : certains téléphones n'envoient que le clic quand le doigt part du bord de l'écran.
      btn.addEventListener("click", () => {
        const act = (btn as HTMLElement).dataset.act;
        if (traite) { traite = false; return; }
        if (act === "calibrer") this.calibrer();
        else if (act) this.actions.push(act);
      });
    });

    // `click` et non `pointerdown` : le plein écran exige un geste complet sur mobile.
    const plein = conteneur.querySelector<HTMLElement>("#btn-plein-tactile")!;
    plein.hidden = !this.pleinEcranPossible;
    plein.addEventListener("click", () => void this.basculerPleinEcran());
    const pivot = conteneur.querySelector<HTMLElement>("#btn-pivoter")!;
    pivot.hidden = !this.pleinEcranPossible;
    pivot.addEventListener("click", () => void this.pivoter());
    conteneur.querySelector("#btn-passer-portrait")?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.choisirOrientation("portrait");
      this.synchroniserUi(false, true);
    });
    conteneur.querySelector("#btn-masquer-invite")?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.ignorerRotation = true;
      if (this.elInvite) this.elInvite.hidden = true;
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.ptrGaz.clear(); this.ptrFrein.clear(); this.ptrFreinAr.clear(); this.ptrWheeling.clear();
        this.ptrGauche.clear(); this.ptrDroite.clear();
        majPedales();
        void this.garderEcranAllume(false);
      }
    });
  }

  /** Le wheeling n'existe qu'à moto. */
  montrerWheeling(moto: boolean) {
    const b = this.elZone?.querySelector<HTMLElement>("#pedale-wheeling");
    if (!b || b.hidden === !moto) return;
    b.hidden = !moto;
    if (!moto) { this.ptrWheeling.clear(); this.wheeling = false; b.classList.remove("actif"); }
  }

  /** Bouton des feux de route : présent la nuit seulement. */
  afficherPhares(nuit: boolean, plein: boolean) {
    const b = this.elZone?.querySelector<HTMLElement>("#btn-phares"); if (!b) return;
    if (b.hidden === nuit) b.hidden = !nuit;
    const e = String(plein); if (b.getAttribute("aria-pressed") !== e) b.setAttribute("aria-pressed", e);
  }
  /** Bouton d'un véhicule de secours : deux-tons en roulant, lance devant un feu. `texte` vide : pas de bouton. */
  afficherSecours(texte: string, actif: boolean, gyro = false, peutBloquer = false, bloque = false) {
    for (const [id, voir, allume] of [["gyro", texte !== "", gyro], ["bloquer", peutBloquer, bloque]] as const) {
      const q = this.elZone?.querySelector<HTMLElement>(`#btn-${id}`); if (!q) continue; if (q.hidden !== !voir) q.hidden = !voir; const p = String(allume); if (q.getAttribute("aria-pressed") !== p) q.setAttribute("aria-pressed", p);
    }
    const b = this.elZone?.querySelector<HTMLElement>("#btn-secours"); if (!b) return;
    if (b.hidden !== !texte) b.hidden = !texte;
    if (texte && b.dataset.texte !== texte) { b.dataset.texte = texte; b.textContent = texte; }
    const e = String(actif); if (b.getAttribute("aria-pressed") !== e) b.setAttribute("aria-pressed", e);
  }
  afficherBoite(lettre: string) { const b = this.elZone?.querySelector("#btn-boite"); if (b && b.textContent !== lettre) b.textContent = lettre; }

  synchroniserUi(pause: boolean, boiteAuto: boolean) {
    if (!this.elZone) return;
    // Sans commandes tactiles (ordinateur, Steam Deck), il reste la barre du haut : vue, recentrage, boîte, phares, carte, colis, repartir.
    const bureau = !this.actif;
    this.elZone.hidden = pause;
    this.elZone.classList.toggle("bureau", bureau);
    if (bureau) { this.elZone.classList.remove("orient-portrait", "orient-paysage"); document.body.classList.remove("plein-portrait"); if (this.elCalibrer) this.elCalibrer.hidden = true; }
    if (pause || bureau) {
      if (this.elInvite) this.elInvite.hidden = true;
      return;
    }
    const accel = this.utiliseAccelero;
    const orient = this.orientationEffective;
    this.elZone.classList.toggle("orient-paysage", orient === "paysage");
    this.elZone.classList.toggle("orient-portrait", orient === "portrait");
    document.body.classList.toggle("plein-portrait", orient === "portrait" && this.pleinEcran);
    this.elZone.classList.toggle("mode-accelero", accel);
    this.elZone.classList.toggle("mode-boutons", !accel);

    if (this.elDir) this.elDir.hidden = accel || this.curseur;
    if (this.elCurseur) this.elCurseur.hidden = accel || !this.curseur;
    if (accel || !this.curseur) this.dirCurseur = null;
    // Curseur unique : il remplace les deux pédales, le frein arrière ou à main reste à côté.
    const axe = this.curseurGaz, visible = this.elCurseurGaz && !this.elCurseurGaz.hidden;
    this.elZone.classList.toggle("gaz-curseur", axe);
    if (visible && !axe) this.lacherGazFrein();
    if (this.elCurseurGaz) this.elCurseurGaz.hidden = !axe;
    if (this.elGaz) this.elGaz.hidden = axe;
    if (this.elFreinD) this.elFreinD.hidden = axe;
    if (this.elFreinBlocG) this.elFreinBlocG.hidden = axe || !accel;
    if (this.elFreinBlocD) this.elFreinBlocD.hidden = !axe && accel;
    if (this.elCalibrer) this.elCalibrer.hidden = !accel;
    if (this.elRapports) this.elRapports.hidden = boiteAuto;
    if (this.elInvite) this.elInvite.hidden = !this.doitTournerEnPaysage;
  }
}
