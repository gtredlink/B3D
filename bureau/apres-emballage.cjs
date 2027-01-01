// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Linux : le programme devient « b3d-jeu » et « b3d » est le lanceur (voir lanceur.sh).
const fs = require("node:fs"), path = require("node:path");
exports.default = async ({ electronPlatformName, appOutDir }) => {
  if (electronPlatformName !== "linux") return;
  fs.renameSync(path.join(appOutDir, "b3d"), path.join(appOutDir, "b3d-jeu"));
  fs.copyFileSync(path.join(__dirname, "lanceur.sh"), path.join(appOutDir, "b3d"));
  fs.chmodSync(path.join(appOutDir, "b3d"), 0o755);
};
