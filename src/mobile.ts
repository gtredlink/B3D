/** Contrôles mobiles : accéléromètre sans gimbal lock, mode paysage/portrait et commandes tactiles. */
import { borne } from "./physique/maths.ts";

export type ModeMobile = "auto" | "accelero" | "tactile" | "off";
export type OrientationMobile = "auto" | "paysage" | "portrait";
export type EtatCapteur = "inactif" | "actif" | "refuse" | "indispo" | "https";

interface ReglageMobile {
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

export class ControleMobile {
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
  private angleFiltre = 0;
  private recuOrientation = false;
  private recuCapteur = false;
  private ecoute = false;
  private ecouteRot = false;
  private ignorerRotation = false;
  private timerFallback?: number;
  private wakeLock: WakeLockSentinelLike | null = null;

  // États tactiles courants
  gaz = 0;
  frein = 0;
  freinAr = 0;
  dirBouton = 0;
  private actions: string[] = [];

  private elZone: HTMLElement | null = null;
  private elGaz: HTMLElement | null = null;
  private elFreinG: HTMLElement | null = null;
  private elFreinD: HTMLElement | null = null;
  private elFreinArG: HTMLElement | null = null;
  private elFreinArD: HTMLElement | null = null;
  private elDir: HTMLElement | null = null;
  private elFreinBlocG: HTMLElement | null = null;
  private elFreinBlocD: HTMLElement | null = null;
  private elCalibrer: HTMLButtonElement | null = null;
  private elRapports: HTMLElement | null = null;
  private elJaugeGaz: HTMLElement | null = null;
  private elJaugeFreinG: HTMLElement | null = null;
  private elJaugeFreinD: HTMLElement | null = null;
  private elInvite: HTMLElement | null = null;

  private ptrGaz = new Map<number, number>();
  private ptrFrein = new Map<number, number>();
  private ptrFreinAr = new Set<number>();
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
      const lu = JSON.parse(localStorage.getItem(CLE_MOBILE) ?? "{}") as Partial<ReglageMobile>;
      if (lu.mode && ["auto", "accelero", "tactile", "off"].includes(lu.mode)) this.mode = lu.mode;
      if (lu.orientationMode && ["auto", "paysage", "portrait"].includes(lu.orientationMode)) this.orientationMode = lu.orientationMode;
      if (typeof lu.sensibilite === "number" && Number.isFinite(lu.sensibilite)) this.sensibilite = borne(lu.sensibilite, 16, 50);
      if (typeof lu.inverser === "boolean") this.inverser = lu.inverser;
    } catch { /* ignoré */ }
  }

  sauvegarder() {
    try {
      localStorage.setItem(
        CLE_MOBILE,
        JSON.stringify({
          mode: this.mode,
          orientationMode: this.orientationMode,
          sensibilite: this.sensibilite,
          inverser: this.inverser,
        }),
      );
    } catch { /* ignoré */ }
  }

  get actif(): boolean {
    if (this.mode === "off") return false;
    if (this.mode === "auto") return this.supportTactile;
    return true;
  }

  get utiliseAccelero(): boolean {
    if (!this.actif) return false;
    if (this.mode === "tactile") return false;
    return this.capteurEtat === "actif";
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

  async appliquerOrientation() {
    if (typeof screen === "undefined") return;
    const o = (screen as Screen & { orientation?: ScreenOrientationLock }).orientation;
    if (!o) return;
    try {
      if (this.orientationMode === "paysage" && o.lock) await o.lock("landscape");
      else if (this.orientationMode === "portrait" && o.lock) await o.lock("portrait");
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
    this.angleFiltre = 0;
    this.directionCourante = 0;
    this.ignorerRotation = false;
  };

  private surOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return;
    this.recuOrientation = true;
    this.recuCapteur = true;
    if (this.capteurEtat !== "actif") this.capteurEtat = "actif";
    this.angleBrut = angleDepuisOrientation(e.beta, e.gamma, this.orientationAngle());
  };

  private surMotion = (e: DeviceMotionEvent) => {
    if (this.recuOrientation) return;
    const acc = e.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null) return;
    this.recuCapteur = true;
    if (this.capteurEtat !== "actif") this.capteurEtat = "actif";
    this.angleBrut = angleDepuisAcceleration(acc.x, acc.y, acc.z ?? 0, this.orientationAngle(), this.estIos);
  };

  async activerCapteurs(): Promise<"ok" | "refuse" | "indispo" | "https"> {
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

    if (hasOrient) {
      const ctorO = DeviceOrientationEvent as unknown as OrientationEventPermission;
      if (typeof ctorO.requestPermission === "function") {
        try {
          const res = await ctorO.requestPermission();
          if (res !== "granted") {
            this.capteurEtat = "refuse";
            return "refuse";
          }
        } catch {
          this.capteurEtat = "refuse";
          return "refuse";
        }
      }
    }
    if (hasMotion) {
      const ctorM = DeviceMotionEvent as unknown as MotionEventPermission;
      if (typeof ctorM.requestPermission === "function") {
        try {
          await ctorM.requestPermission();
        } catch { /* fallback silencieux si seule l'orientation est autorisée */ }
      }
    }

    if (!this.ecoute) {
      this.ecoute = true;
      if (hasOrient) window.addEventListener("deviceorientation", this.surOrientation, true);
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
    this.angleFiltre = 0;
    this.directionCourante = 0;
    this.capteurEtat = "actif";

    if (this.timerFallback) clearTimeout(this.timerFallback);
    this.timerFallback = window.setTimeout(() => {
      if (!this.recuCapteur) this.capteurEtat = "indispo";
    }, 2000);
    return "ok";
  }

  calibrer() {
    this.angleNeutre = this.angleBrut;
    this.angleFiltre = 0;
    this.directionCourante = 0;
  }

  directionAccelero(dt: number): number {
    if (!this.utiliseAccelero) {
      this.directionCourante = 0;
      return 0;
    }
    let delta = this.angleBrut - this.angleNeutre;
    if (this.inverser) delta = -delta;
    const morte = 2.5;
    const plage = Math.max(1, this.sensibilite - morte);
    const norm = Math.abs(delta) < morte ? 0 : borne((Math.abs(delta) - morte) / plage, 0, 1) * Math.sign(delta);
    const cible = Math.sign(norm) * Math.abs(norm) ** 1.3;
    const alpha = 1 - Math.exp(-18 * dt);
    this.angleFiltre += (cible - this.angleFiltre) * alpha;
    this.directionCourante = this.angleFiltre;
    return this.angleFiltre;
  }

  /** Instantané instantané (sans filtre temporel) pour la jauge d'inclinaison du menu. */
  inclinaisonInstant(): number {
    if (this.capteurEtat !== "actif") return 0;
    let delta = this.angleBrut - this.angleNeutre;
    if (this.inverser) delta = -delta;
    const morte = 2.5;
    const plage = Math.max(1, this.sensibilite - morte);
    return Math.abs(delta) < morte ? 0 : borne((Math.abs(delta) - morte) / plage, 0, 1) * Math.sign(delta);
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

  /** Branche l'overlay tactile multi-touch dans le DOM. */
  monter(conteneur: HTMLElement) {
    this.elZone = conteneur;
    conteneur.innerHTML = `
      <div class="tactile-haut">
        <button type="button" data-act="menu" aria-label="Menu">Menu</button>
        <button type="button" data-act="camera" aria-label="Changer de vue">Vue</button>
        <button type="button" data-act="carte" aria-label="Carte">Carte</button>
        <button type="button" data-act="livraisons" aria-label="Livraisons">Colis</button>
        <button type="button" data-act="calibrer" id="btn-calibrer" aria-label="Calibrer l'inclinaison" hidden>Calibrer</button>
        <button type="button" data-act="repartir" aria-label="Repartir">↺</button>
      </div>
      <div class="tactile-gauche">
        <div class="tactile-dir" id="tactile-dir">
          <button type="button" class="pedale-dir" data-dir="-1" aria-label="Tourner à gauche">◀</button>
          <button type="button" class="pedale-dir" data-dir="1" aria-label="Tourner à droite">▶</button>
        </div>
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
        <button type="button" class="pedale pedale-gaz" id="pedale-gaz" aria-label="Accélérer">
          <span class="jauge" id="jauge-gaz"></span>
          <span class="libelle">GAZ</span>
        </button>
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

    const majPedales = () => {
      this.gaz = this.ptrGaz.size ? Math.max(...this.ptrGaz.values()) : 0;
      this.frein = this.ptrFrein.size ? Math.max(...this.ptrFrein.values()) : 0;
      this.freinAr = this.ptrFreinAr.size ? 1 : 0;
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
    lierBoutonTenu(this.elFreinArG, this.ptrFreinAr);
    lierBoutonTenu(this.elFreinArD, this.ptrFreinAr);
    lierBoutonTenu(conteneur.querySelector('[data-dir="-1"]'), this.ptrGauche);
    lierBoutonTenu(conteneur.querySelector('[data-dir="1"]'), this.ptrDroite);

    conteneur.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const act = (btn as HTMLElement).dataset.act;
        if (act === "calibrer") this.calibrer();
        else if (act) this.actions.push(act);
      });
    });

    conteneur.querySelector("#btn-passer-portrait")?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.orientationMode = "portrait";
      this.sauvegarder();
      void this.appliquerOrientation();
      this.synchroniserUi(false, true);
    });
    conteneur.querySelector("#btn-masquer-invite")?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.ignorerRotation = true;
      if (this.elInvite) this.elInvite.hidden = true;
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.ptrGaz.clear(); this.ptrFrein.clear(); this.ptrFreinAr.clear();
        this.ptrGauche.clear(); this.ptrDroite.clear();
        majPedales();
        void this.garderEcranAllume(false);
      }
    });
  }

  synchroniserUi(pause: boolean, boiteAuto: boolean) {
    if (!this.elZone) return;
    const visible = this.actif && !pause;
    this.elZone.hidden = !visible;
    if (!visible) {
      if (this.elInvite) this.elInvite.hidden = true;
      return;
    }
    const accel = this.utiliseAccelero;
    const orient = this.orientationEffective;
    this.elZone.classList.toggle("orient-paysage", orient === "paysage");
    this.elZone.classList.toggle("orient-portrait", orient === "portrait");
    this.elZone.classList.toggle("mode-accelero", accel);
    this.elZone.classList.toggle("mode-boutons", !accel);

    if (this.elDir) this.elDir.hidden = accel;
    if (this.elFreinBlocG) this.elFreinBlocG.hidden = !accel;
    if (this.elFreinBlocD) this.elFreinBlocD.hidden = accel;
    if (this.elCalibrer) this.elCalibrer.hidden = !accel;
    if (this.elRapports) this.elRapports.hidden = boiteAuto;
    if (this.elInvite) this.elInvite.hidden = !this.doitTournerEnPaysage;
  }
}
