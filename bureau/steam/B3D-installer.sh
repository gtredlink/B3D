#!/usr/bin/env bash
# B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
# SPDX-FileCopyrightText: 2026-2027 gtredlink
# SPDX-License-Identifier: GPL-3.0-only
# Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
# Installe B3D sur Steam Deck ou Linux : télécharge le jeu, l'ajoute à Steam avec ses images, puis le tient à jour tout seul.
# Aucun mot de passe administrateur : tout reste dans votre dossier personnel.
#   bash B3D-installer.sh                 installe, ou répare
#   bash B3D-installer.sh --maj           met à jour s'il le faut (lancé tout seul, chaque jour)
#   bash B3D-installer.sh --sans-maj      installe sans mise à jour automatique
#   bash B3D-installer.sh --desinstaller  retire le jeu et son raccourci ; les sauvegardes restent
set -euo pipefail
principal() {
SITE="${B3D_SITE:-https://github.com/gtredlink/B3D/releases/latest/download}"
ICI="${XDG_DATA_HOME:-$HOME/.local/share}/B3D"; JEU="$ICI/B3D-linux-x64.AppImage"
UNITES="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"; MENU="${XDG_DATA_HOME:-$HOME/.local/share}/applications/b3d.desktop"
dire() { printf '%s\n' "$*"; }
arreter() { printf 'B3D : %s\n' "$*" >&2; exit 1; }
prendre() { curl -fL --proto '=https,file' --retry 3 --connect-timeout 15 "$@"; }
somme() { awk -v f="$1" '$2 == f || $2 == "*" f { print $1 }' "$ICI/sommes.neuf"; }
bon() { [ -n "$2" ] && [ "$(sha256sum "$1" | cut -d' ' -f1)" = "$2" ]; }

# Télécharge ce qui a changé, le contrôle, puis remplace d'un coup : une coupure ne laisse jamais un jeu à moitié écrit.
telecharger() {
  prendre -sS -o "$ICI/sommes.neuf" "$SITE/SHA256SUMS.txt" || return 1
  local nom attendu
  for nom in B3D-steam.tar.gz B3D-installer.sh B3D-linux-x64.AppImage; do
    attendu=$(somme "$nom"); [ -n "$attendu" ] || return 1
    if [ -f "$ICI/$nom" ] && bon "$ICI/$nom" "$attendu"; then continue; fi
    dire "Téléchargement de $nom…"
    if [ "$nom" = B3D-linux-x64.AppImage ] && [ -t 2 ]; then prendre --progress-bar -o "$ICI/$nom.neuf" "$SITE/$nom" || return 1
    else prendre -sS -o "$ICI/$nom.neuf" "$SITE/$nom" || return 1; fi
    bon "$ICI/$nom.neuf" "$attendu" || { rm -f "$ICI/$nom.neuf"; dire "$nom : fichier incomplet, rien n'est remplacé."; return 1; }
    chmod +x "$ICI/$nom.neuf"; mv -f "$ICI/$nom.neuf" "$ICI/$nom"; CHANGE=1
  done
  rm -f "$ICI/sommes.neuf"; rm -rf "$ICI/images.avant"; [ ! -d "$ICI/images" ] || mv "$ICI/images" "$ICI/images.avant"
  tar -xzf "$ICI/B3D-steam.tar.gz" -C "$ICI"; rajeunir; rm -rf "$ICI/images.avant"
}
# Nouvelles images du jeu : posées dans Steam à la place des nôtres. Une image choisie par le joueur n'est jamais remplacée.
rajeunir() {
  [ -d "$ICI/images.avant" ] || return 0
  local d n f; while IFS= read -r d; do for n in portrait.jpg paysage.jpg bandeau.jpg logo.png; do
    cmp -s "$ICI/images/$n" "$ICI/images.avant/$n" && continue
    for f in "$d"/userdata/[1-9]*/config/grid/*; do if [ -f "$f" ] && cmp -s "$f" "$ICI/images.avant/$n"; then cp -f "$ICI/images/$n" "$f" || true; fi; done
  done; done < <(dossiers_steam)
}

dossiers_steam() {
  local d; for d in "$HOME/.local/share/Steam" "$HOME/.steam/steam" "$HOME/.steam/root" "$HOME/.steam/debian-installation"; do [ -d "$d/userdata" ] && readlink -f "$d"; done | sort -u
}
steam_ouvert() { pgrep -u "$(id -u)" -x steam > /dev/null 2>&1; }
# Steam réécrit sa liste en se fermant : il faut le fermer avant d'y toucher.
fermer_steam() {
  steam_ouvert || return 0
  dire "Steam se ferme quelques secondes, puis se rouvre."; steam -shutdown > /dev/null 2>&1 || true
  for _ in $(seq 40); do steam_ouvert || return 0; sleep 1; done
  arreter "Steam ne se ferme pas. Fermez-le vous-même, puis relancez ce script."
}
# Ajoute, répare ou retire le raccourci ; les autres jeux de la liste ne sont pas touchés.
raccourci() {
  python3 - "$1" "$JEU" "$ICI" "$2" <<'PY'
import os, shutil, struct, sys, zlib
from pathlib import Path
geste, jeu, ici, racine = sys.argv[1], sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4])
def lire(b, i):
    m = []
    while True:
        t = b[i]; i += 1
        if t == 8: return m, i
        f = b.index(0, i); cle = b[i:f]; i = f + 1
        if t == 0: v, i = lire(b, i)
        elif t == 1: f = b.index(0, i); v = b[i:f]; i = f + 1
        elif t == 2: v = b[i:i + 4]; i += 4
        elif t == 7: v = b[i:i + 8]; i += 8
        else: raise ValueError("format inconnu")
        m.append([t, cle, v])
def ecrire(m):
    return b"".join(bytes([t]) + c + b"\0" + (ecrire(v) if t == 0 else v + b"\0" if t == 1 else v) for t, c, v in m) + b"\x08"
def champ(j, nom): return next((x for x in j if x[1].lower() == nom.lower()), None)
def poser(j, t, nom, v):
    x = champ(j, nom.encode())
    if x: x[0], x[2] = t, v
    else: j.append([t, nom.encode(), v])
exe = f'"{jeu}"'.encode(); faits = 0
for config in sorted((racine / "userdata").glob("[1-9]*/config")):
    f = config / "shortcuts.vdf"; brut = f.read_bytes() if f.exists() else b""
    try: tout = lire(brut, 0)[0] if brut else [[0, b"shortcuts", []]]; jeux = champ(tout, b"shortcuts")[2]
    except Exception as e: print(f"Liste de Steam illisible, laissée telle quelle : {f} ({e})"); continue
    if brut and ecrire(tout) != brut: print(f"Liste de Steam inhabituelle, laissée telle quelle : {f}"); continue
    notres = [x for x in jeux if (champ(x[2], b"exe") or [0, 0, b""])[2].strip(b'"').endswith(b"/B3D-linux-x64.AppImage")]
    grille = config / "grid"
    if geste == "retirer":
        for x in notres:
            a = champ(x[2], b"appid")
            if a: [(grille / f"{struct.unpack('<I', a[2])[0]}{s}").unlink(missing_ok=True) for s in ("p.jpg", ".jpg", "_hero.jpg", "_logo.png")]
        jeux[:] = [x for x in jeux if x not in notres]
        for n, x in enumerate(jeux): x[1] = str(n).encode()
    else:
        j = notres[0][2] if notres else []
        if not notres: jeux.append([0, str(len(jeux)).encode(), j])
        if not champ(j, b"appid"): poser(j, 2, "appid", struct.pack("<I", zlib.crc32(exe + b"B3D") | 0x80000000))
        poser(j, 1, "AppName", b"B3D"); poser(j, 1, "Exe", exe); poser(j, 1, "StartDir", f'"{ici}"'.encode()); poser(j, 1, "icon", str(ici / "images/icone.png").encode())
        for t, n, v in ((1, "ShortcutPath", b""), (1, "LaunchOptions", b""), (2, "IsHidden", bytes(4)), (2, "AllowDesktopConfig", b"\1\0\0\0"), (2, "AllowOverlay", b"\1\0\0\0"), (2, "OpenVR", bytes(4)), (2, "LastPlayTime", bytes(4)), (0, "tags", [])):
            if not champ(j, n.encode()): poser(j, t, n, v)
        a = struct.unpack("<I", champ(j, b"appid")[2])[0]; grille.mkdir(exist_ok=True)
        for image, s in (("portrait.jpg", "p.jpg"), ("paysage.jpg", ".jpg"), ("bandeau.jpg", "_hero.jpg"), ("logo.png", "_logo.png")): shutil.copyfile(ici / "images" / image, grille / f"{a}{s}")
    neuf = ecrire(tout)
    if neuf != brut:
        if brut: shutil.copyfile(f, f.with_suffix(".vdf.avant-b3d"))
        t = f.with_suffix(".vdf.neuf"); t.write_bytes(neuf); os.replace(t, f)
    faits += 1
print(f"Steam : {faits} compte(s) à jour." if faits else "Steam : aucun compte trouvé. Connectez-vous une fois à Steam, puis relancez ce script.")
PY
}
pour_steam() {
  local d ouvert=0; [ -n "$(dossiers_steam)" ] || { dire "Steam n'est pas installé ici : le jeu se lance depuis le menu des applications."; return 0; }
  command -v python3 > /dev/null || { dire "Python 3 manque : ajoutez le jeu à Steam à la main (voir STEAM_DECK.md)."; return 0; }
  steam_ouvert && ouvert=1; fermer_steam
  while IFS= read -r d; do raccourci "$1" "$d"; done < <(dossiers_steam)
  if [ "$ouvert" = 1 ]; then setsid -f steam > /dev/null 2>&1 < /dev/null || true; fi
}
minuterie() {
  command -v systemctl > /dev/null && systemctl --user show-environment > /dev/null 2>&1 || { dire "Pas de mise à jour automatique sur ce système : relancez ce script de temps en temps."; return 0; }
  mkdir -p "$UNITES"
  printf '[Unit]\nDescription=Mise à jour de B3D\n\n[Service]\nType=oneshot\nNice=15\nExecStart=/usr/bin/env bash "%s/B3D-installer.sh" --maj\n' "$ICI" > "$UNITES/b3d-maj.service"
  printf '[Unit]\nDescription=Mise à jour de B3D, chaque jour\n\n[Timer]\nOnBootSec=3min\nOnUnitActiveSec=6h\nRandomizedDelaySec=10min\n\n[Install]\nWantedBy=timers.target\n' > "$UNITES/b3d-maj.timer"
  systemctl --user daemon-reload && systemctl --user enable --now b3d-maj.timer > /dev/null 2>&1 && dire "Mise à jour automatique activée."
}
menu() {
  mkdir -p "$(dirname "$MENU")"
  printf '[Desktop Entry]\nType=Application\nName=B3D\nComment=Jeu de moto et de voiture\nExec="%s"\nIcon=%s/images/icone.png\nCategories=Game;\n' "$JEU" "$ICI" > "$MENU"
}

[ "$(id -u)" != 0 ] || arreter "ne lancez pas ce script en administrateur."
[ "$(uname -sm)" = "Linux x86_64" ] || arreter "ce script sert à Linux et au Steam Deck (PC 64 bits)."
for o in curl sha256sum tar awk; do command -v "$o" > /dev/null || arreter "il manque la commande « $o »."; done
CHANGE=0; mkdir -p "$ICI"
case "${1:-}" in
  --maj) telecharger || { dire "Mise à jour impossible pour l'instant, le jeu reste tel quel."; exit 0; }; [ "$CHANGE" = 1 ] && dire "B3D est à jour." || true ;;
  --desinstaller)
    systemctl --user disable --now b3d-maj.timer > /dev/null 2>&1 || true; rm -f "$UNITES/b3d-maj.service" "$UNITES/b3d-maj.timer" "$MENU"; pour_steam retirer
    rm -rf "$ICI/images" "$ICI/images.avant"; rm -f "$JEU" "$ICI/B3D-steam.tar.gz" "$ICI/B3D-installer.sh" "$ICI/sommes.neuf"; rmdir "$ICI" 2> /dev/null || true
    dire "B3D est retiré. Vos sauvegardes restent dans Documents/B3D et ~/.config." ;;
  ""|--sans-maj)
    telecharger || arreter "téléchargement impossible. Vérifiez la connexion, puis relancez."
    menu; pour_steam ajouter; if [ "${1:-}" = --sans-maj ]; then systemctl --user disable --now b3d-maj.timer > /dev/null 2>&1 || true; else minuterie; fi
    dire "C'est prêt : B3D est dans la bibliothèque Steam, onglet « Non Steam »."; dire "Sur Steam Deck, choisissez la disposition de manette « Gamepad » au premier lancement." ;;
  *) arreter "option inconnue : $1" ;;
esac
}
# Tout est lu avant d'agir : le script peut se remplacer lui-même, et un téléchargement coupé n'exécute rien.
principal "$@"; exit
