/** Contrôles mobiles : accéléromètre / gyroscope compensé par orientation + pédales tactiles multi-touch. */
import { borne } from "./physique/maths.ts";

export type ModeMobile = "auto" | "accelero" | "tactile" | "off";

interface ReglageMobile {
  mode: ModeMobile;
  sensibilite: number; // angle (degrés) pour braquage maximal
  inverser: boolean;
}

const CLE_MOBILE = "balade3d.mobile.1";

interface WakeLockSentinelLike { release(): Promise<void> }
interface OrientationEventPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}

export class ControleMobile {
  mode: ModeMobile = "auto";
  sensibilite = 32;
  inverser = false;

  readonly supportTactile: boolean;
  capteurEtat: "inactif" | "actif" | "refuse" | "indispo" = "inactif";
  angleBrut = 0; // degrés
  angleNeutre = 0;
  private angleFiltre = 0;
  private recuOrientation = false;
  private ecoute = false;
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
  private elFrein: HTMLElement | null = null;
  private elFreinAr: HTMLElement | null = null;
  private elDir: HTMLElement | null = null;
  private elCalibrer: HTMLButtonElement | null = null;
  private elRapports: HTMLElement | null = null;
  private elJaugeGaz: HTMLElement | null = null;
  private elJaugeFrein: HTMLElement | null = null;

  private ptrGaz = new Map<number, number>();
  private ptrFrein = new Map<number, number>();
  private ptrFreinAr = new Set<number>();
  private ptrGauche = new Set<number>();
  private ptrDroite = new Set<number>();

  constructor() {
    this.supportTactile =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window || navigator.maxTouchPoints > 0);
    try {
      const lu = JSON.parse(localStorage.getItem(CLE_MOBILE) ?? "{}") as Partial<ReglageMobile>;
      if (lu.mode && ["auto", "accelero", "tactile", "off"].includes(lu.mode)) this.mode = lu.mode;
      if (typeof lu.sensibilite === "number" && Number.isFinite(lu.sensibilite)) this.sensibilite = borne(lu.sensibilite, 18, 50);
      if (typeof lu.inverser === "boolean") this.inverser = lu.inverser;
    } catch { /* ignoré */ }
  }

  sauvegarder() {
    try {
      localStorage.setItem(CLE_MOBILE, JSON.stringify({ mode: this.mode, sensibilite: this.sensibilite, inverser: this.inverser }));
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
    if (this.mode === "accelero") return this.capteurEtat === "actif";
    return this.capteurEtat === "actif";
  }

  prendreActions(): string[] {
    if (!this.actions.length) return [];
    const l = this.actions;
    this.actions = [];
    return l;
  }

  private orientationAngle(): number {
    const o = (screen as Screen & { orientation?: { angle?: number } }).orientation;
    if (o && typeof o.angle === "number") return o.angle;
    const legacy = (window as Window & { orientation?: number }).orientation;
    return typeof legacy === "number" ? legacy : 0;
  }

  private surOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma === null && e.beta === null) return;
    this.recuOrientation = true;
    const g = e.gamma ?? 0;
    const b = e.beta ?? 0;
    const ang = this.orientationAngle();
    if (ang === 90) this.angleBrut = b;
    else if (ang === -90 || ang === 270) this.angleBrut = -b;
    else if (ang === 180) this.angleBrut = -g;
    else this.angleBrut = g;
  };

  private surMotion = (e: DeviceMotionEvent) => {
    if (this.recuOrientation) return;
    const acc = e.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null) return;
    const ang = this.orientationAngle();
    const x = acc.x, y = acc.y;
    let deg = 0;
    if (ang === 90) deg = Math.atan2(y, Math.max(0.5, Math.abs(x))) * (180 / Math.PI);
    else if (ang === -90 || ang === 270) deg = Math.atan2(-y, Math.max(0.5, Math.abs(x))) * (180 / Math.PI);
    else if (ang === 180) deg = Math.atan2(x, Math.max(0.5, Math.abs(y))) * (180 / Math.PI);
    else deg = Math.atan2(-x, Math.max(0.5, Math.abs(y))) * (180 / Math.PI);
    this.angleBrut = deg;
  };

  async activerCapteurs(): Promise<"ok" | "refuse" | "indispo"> {
    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
      this.capteurEtat = "indispo";
      return "indispo";
    }
    const ctor = DeviceOrientationEvent as unknown as OrientationEventPermission;
    if (typeof ctor.requestPermission === "function") {
      try {
        const res = await ctor.requestPermission();
        if (res !== "granted") {
          this.capteurEtat = "refuse";
          return "refuse";
        }
      } catch {
        this.capteurEtat = "refuse";
        return "refuse";
      }
    }
    if (!this.ecoute) {
      this.ecoute = true;
      window.addEventListener("deviceorientation", this.surOrientation, true);
      window.addEventListener("devicemotion", this.surMotion, true);
    }
    this.capteurEtat = "actif";
    this.calibrer();
    if (this.timerFallback) clearTimeout(this.timerFallback);
    this.timerFallback = window.setTimeout(() => {
      if (!this.recuOrientation && Math.abs(this.angleBrut) < 1e-4) {
        // Garde actif si devicemotion finit par envoyer des données ; sinon indique indispo.
        this.capteurEtat = "indispo";
      }
    }, 1500);
    return "ok";
  }

  calibrer() {
    this.angleNeutre = this.angleBrut;
    this.angleFiltre = 0;
  }

  directionAccelero(dt: number): number {
    if (!this.utiliseAccelero) return 0;
    let delta = this.angleBrut - this.angleNeutre;
    if (this.inverser) delta = -delta;
    const morte = 3;
    const norm = Math.abs(delta) < morte ? 0 : borne((Math.abs(delta) - morte) / (this.sensibilite - morte), 0, 1) * Math.sign(delta);
    const cible = Math.sign(norm) * Math.abs(norm) ** 1.35;
    const alpha = 1 - Math.exp(-16 * dt);
    this.angleFiltre += (cible - this.angleFiltre) * alpha;
    return this.angleFiltre;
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
        <button type="button" data-act="menu" aria-label="Réglages">☰</button>
        <button type="button" data-act="camera" aria-label="Changer de vue">Vue</button>
        <button type="button" data-act="calibrer" id="btn-calibrer" aria-label="Calibrer l'inclinaison" hidden>Calibrer</button>
        <button type="button" data-act="repartir" aria-label="Repartir">↺</button>
      </div>
      <div class="tactile-gauche">
        <div class="tactile-dir" id="tactile-dir">
          <button type="button" class="pedale-dir" data-dir="-1" aria-label="Tourner à gauche">◀</button>
          <button type="button" class="pedale-dir" data-dir="1" aria-label="Tourner à droite">▶</button>
        </div>
        <div class="tactile-freins">
          <button type="button" class="pedale pedale-frein" id="pedale-frein" aria-label="Freiner">
            <span class="jauge" id="jauge-frein"></span>
            <span class="libelle">FREIN</span>
          </button>
          <button type="button" class="pedale-mini" id="pedale-ar" aria-label="Frein arrière ou frein à main">AR</button>
        </div>
      </div>
      <div class="tactile-droite">
        <div class="tactile-rapports" id="tactile-rapports" hidden>
          <button type="button" data-act="monter" aria-label="Rapport supérieur">+</button>
          <button type="button" data-act="descendre" aria-label="Rapport inférieur">−</button>
        </div>
        <button type="button" class="pedale pedale-gaz" id="pedale-gaz" aria-label="Accélérer">
          <span class="jauge" id="jauge-gaz"></span>
          <span class="libelle">GAZ</span>
        </button>
      </div>
    `;

    this.elGaz = conteneur.querySelector("#pedale-gaz");
    this.elFrein = conteneur.querySelector("#pedale-frein");
    this.elFreinAr = conteneur.querySelector("#pedale-ar");
    this.elDir = conteneur.querySelector("#tactile-dir");
    this.elCalibrer = conteneur.querySelector("#btn-calibrer");
    this.elRapports = conteneur.querySelector("#tactile-rapports");
    this.elJaugeGaz = conteneur.querySelector("#jauge-gaz");
    this.elJaugeFrein = conteneur.querySelector("#jauge-frein");

    const doser = (el: HTMLElement, y: number) => {
      const r = el.getBoundingClientRect();
      return borne(1 - (y - r.top) / Math.max(1, r.height), 0.25, 1);
    };

    const majPedales = () => {
      this.gaz = this.ptrGaz.size ? Math.max(...this.ptrGaz.values()) : 0;
      this.frein = this.ptrFrein.size ? Math.max(...this.ptrFrein.values()) : 0;
      this.freinAr = this.ptrFreinAr.size ? 1 : 0;
      this.dirBouton = (this.ptrDroite.size ? 1 : 0) - (this.ptrGauche.size ? 1 : 0);
      this.elGaz?.classList.toggle("actif", this.gaz > 0);
      this.elFrein?.classList.toggle("actif", this.frein > 0);
      this.elFreinAr?.classList.toggle("actif", this.freinAr > 0);
      if (this.elJaugeGaz) this.elJaugeGaz.style.height = `${Math.round(this.gaz * 100)}%`;
      if (this.elJaugeFrein) this.elJaugeFrein.style.height = `${Math.round(this.frein * 100)}%`;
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
    lierPedale(this.elFrein, this.ptrFrein);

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
    lierBoutonTenu(this.elFreinAr, this.ptrFreinAr);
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
    if (!visible) return;
    const accel = this.utiliseAccelero;
    if (this.elDir) this.elDir.hidden = accel;
    if (this.elCalibrer) this.elCalibrer.hidden = !accel;
    if (this.elRapports) this.elRapports.hidden = boiteAuto;
  }
}
