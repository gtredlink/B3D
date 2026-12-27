// Linux : le programme devient « b3d-jeu » et « b3d » est le lanceur (voir lanceur.sh).
const fs = require("node:fs"), path = require("node:path");
exports.default = async ({ electronPlatformName, appOutDir }) => {
  if (electronPlatformName !== "linux") return;
  fs.renameSync(path.join(appOutDir, "b3d"), path.join(appOutDir, "b3d-jeu"));
  fs.copyFileSync(path.join(__dirname, "lanceur.sh"), path.join(appOutDir, "b3d"));
  fs.chmodSync(path.join(appOutDir, "b3d"), 0o755);
};
