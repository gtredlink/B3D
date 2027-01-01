// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Seul lien entre la page et l'ordinateur : écrire la sauvegarde à sa place, montrer son dossier, suivre les mises à jour.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("bureau", {
  chemin: () => ipcRenderer.invoke("sauvegarde:chemin"),
  ecrire: (texte) => ipcRenderer.invoke("sauvegarde:ecrire", texte),
  // À la fermeture, la page n'attend pas de réponse : l'écriture se fait avant de rendre la main.
  ecrireVite: (texte) => ipcRenderer.sendSync("sauvegarde:vite", texte),
  ouvrir: () => ipcRenderer.invoke("sauvegarde:ouvrir"),
  demarree: () => ipcRenderer.invoke("maj:demarree"),
  chercher: () => ipcRenderer.invoke("maj:chercher"),
  relancer: () => ipcRenderer.invoke("maj:relancer"),
});
