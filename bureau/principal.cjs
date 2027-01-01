// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// B3D sur ordinateur : ouvre la version web, embarquée dans l'application, en plein écran.
// Options : --fenetre (fenêtré), --essai=image.png (démarre, photographie le jeu, rend 0 si tout va bien).
const { app, BrowserWindow, ipcMain, Menu, net, protocol, session, shell } = require("electron");
const fs = require("node:fs"), path = require("node:path"), { pathToFileURL } = require("node:url");

const { Dossier } = require("./sauvegarde.cjs"), { MiseAJour } = require("./miseajour.cjs");

const LIVRE = app.isPackaged ? path.join(process.resourcesPath, "jeu") : path.join(__dirname, "..", "dist");
const ORIGINE = "b3d://jeu";
const essai = process.argv.find((a) => a.startsWith("--essai="))?.slice(8);

// Schéma « standard » et « secure » : sauvegardes, son et manette marchent comme sur le site en HTTPS.
protocol.registerSchemesAsPrivileged([{ scheme: "b3d", privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } }]);
app.commandLine.appendSwitch("ignore-gpu-blocklist");
if (essai) app.setPath("userData", fs.mkdtempSync(path.join(app.getPath("temp"), "b3d-essai-")));
/** Jeu servi : celui de l'application, ou une version plus récente reçue depuis. Choisi une fois, au lancement. */
let JEU = LIVRE;

function servir(requete) {
  const { host, pathname } = new URL(requete.url);
  const fichier = path.join(JEU, pathname === "/" ? "index.html" : decodeURIComponent(pathname)), relatif = path.relative(JEU, fichier);
  if (host !== "jeu" || !relatif || relatif.startsWith("..") || path.isAbsolute(relatif)) return new Response("introuvable", { status: 404 });
  return net.fetch(pathToFileURL(fichier).toString());
}

function ouvrir() {
  const fenetre = new BrowserWindow({
    title: "B3D", width: 1280, height: 800, backgroundColor: "#12161f", autoHideMenuBar: true,
    icon: path.join(__dirname, "icone.png"),
    fullscreen: !essai && !process.argv.includes("--fenetre"),
    webPreferences: { preload: path.join(__dirname, "pont.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, autoplayPolicy: "no-user-gesture-required", backgroundThrottling: !essai },
  });
  const page = fenetre.webContents;
  // Rien ne sort du jeu : les liens s'ouvrent dans le navigateur de l'ordinateur.
  page.setWindowOpenHandler(({ url }) => { if (url.startsWith("https://")) void shell.openExternal(url); return { action: "deny" }; });
  page.on("will-navigate", (e) => { if (!e.url.startsWith(ORIGINE + "/")) e.preventDefault(); });
  page.on("before-input-event", (e, t) => {
    if (t.type !== "keyDown") return;
    if (t.key === "F11") { e.preventDefault(); fenetre.setFullScreen(!fenetre.isFullScreen()); }
    else if (t.control && t.key.toLowerCase() === "q") { e.preventDefault(); app.quit(); }
  });
  // Page arrêtée en pleine partie (mémoire, carte graphique) : on la rouvre, en image allégée. Une deuxième fois dans la minute, on laisse.
  let dernier = -Infinity;
  if (!essai) page.on("render-process-gone", (_e, d) => { if (d.reason === "clean-exit" || Date.now() - dernier < 60_000) return; dernier = Date.now(); void fenetre.loadURL(ORIGINE + "/index.html?arret"); });
  if (essai) essayer(page);
  void fenetre.loadURL(ORIGINE + "/index.html");
  return fenetre;
}

/** Copie de la partie dans « Documents/B3D ». Seule la page du jeu peut l'écrire. */
function garderSurDisque() {
  const dossier = new Dossier(path.join(app.getPath(essai ? "userData" : "documents"), "B3D")), deNous = (e) => e.senderFrame?.url.startsWith(ORIGINE + "/") === true;
  ipcMain.handle("sauvegarde:chemin", (e) => (deNous(e) ? dossier.fichier : ""));
  ipcMain.handle("sauvegarde:ecrire", (e, texte) => (deNous(e) ? dossier.ecrire(texte) : "refusé"));
  ipcMain.on("sauvegarde:vite", (e, texte) => { e.returnValue = deNous(e) ? dossier.ecrire(texte) : "refusé"; });
  ipcMain.handle("sauvegarde:ouvrir", async (e) => { if (!deNous(e)) return; fs.mkdirSync(dossier.chemin, { recursive: true }); await shell.openPath(dossier.chemin); });
  return dossier;
}

/** Télécharge un fichier de nos versions GitHub, en s'arrêtant au-delà de `max` octets. */
async function prendre(url, max) {
  const r = await net.fetch(url, { cache: "no-store", signal: AbortSignal.timeout(600_000) }); if (!r.ok || !r.body) throw new Error(`réponse ${r.status}`);
  const l = []; let n = 0; for await (const b of r.body) { n += b.length; if (n > max) throw new Error("fichier trop gros"); l.push(b); } return Buffer.concat(l);
}
function suivreMisesAJour() {
  const maj = new MiseAJour({ dossier: path.join(app.getPath("userData"), "versions"), livree: LIVRE, version: app.getVersion(), prendre, source: "https://github.com/gtredlink/B3D/releases" }), deNous = (e) => e.senderFrame?.url.startsWith(ORIGINE + "/") === true;
  if (app.isPackaged && !essai) JEU = maj.choisir();
  ipcMain.handle("maj:demarree", (e) => { if (deNous(e)) maj.demarree(); });
  ipcMain.handle("maj:etat", (e) => (deNous(e) ? maj.etat : null));
  ipcMain.handle("maj:chercher", (e) => (deNous(e) && app.isPackaged && !essai ? maj.chercher() : maj.etat));
  ipcMain.handle("maj:relancer", (e) => { if (deNous(e) && maj.etat.genre === "prete") { app.relaunch(process.env.APPIMAGE ? { execPath: process.env.APPIMAGE, args: process.argv.slice(1) } : process.env.PORTABLE_EXECUTABLE_FILE ? { execPath: process.env.PORTABLE_EXECUTABLE_FILE } : {}); app.quit(); } });
}

function essayer(page) {
  const erreurs = [];
  page.on("console-message", (e) => { if (e.level === "error") erreurs.push(e.message); });
  page.on("render-process-gone", (_e, d) => { console.error("page arrêtée :", d.reason); app.exit(1); });
  setTimeout(() => { console.error("essai : délai dépassé", erreurs); app.exit(1); }, 90_000);
  page.once("did-finish-load", () => setTimeout(async () => {
    const etat = await page.executeJavaScript(`({ secure: isSecureContext, manette: typeof navigator.getGamepads, son: typeof AudioWorkletNode, plein: document.fullscreenEnabled, stockage: (localStorage.setItem("essai", "1"), localStorage.getItem("essai")), toile: document.querySelector("#jeu canvas")?.width ?? 0, quitter: document.getElementById("plein-menu")?.textContent, image: document.querySelector("#styles button")?.textContent, carte: (() => { const g = document.createElement("canvas").getContext("webgl2"), i = g?.getExtension("WEBGL_debug_renderer_info"); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : null; })() })`);
    etat.copie = await page.executeJavaScript(`document.getElementById("copie-info").textContent`); etat.disque = fs.existsSync(path.join(app.getPath("userData"), "B3D", "b3d-partie.json"));
    fs.writeFileSync(essai, (await page.capturePage()).toPNG());
    console.log(JSON.stringify({ etat, erreurs }));
    app.exit(erreurs.length || !etat.toile || !etat.secure || etat.stockage !== "1" ? 1 : 0);
  }, 8000));
}

if (!essai && !app.requestSingleInstanceLock()) app.quit();
else {
  let fenetre = null;
  app.on("second-instance", () => { if (fenetre?.isMinimized()) fenetre.restore(); fenetre?.focus(); });
  app.on("window-all-closed", () => app.quit());
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    suivreMisesAJour(); protocol.handle("b3d", servir); garderSurDisque();
    // Seules autorisations utiles au jeu : plein écran, écran allumé.
    const permis = new Set(["fullscreen", "screen-wake-lock"]);
    session.defaultSession.setPermissionRequestHandler((_p, droit, rendre) => rendre(permis.has(droit)));
    session.defaultSession.setPermissionCheckHandler((_p, droit) => permis.has(droit));
    fenetre = ouvrir();
  });
}
