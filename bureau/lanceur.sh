#!/bin/sh
# Lance B3D. Le bac à sable de Chrome est coupé seulement là où il empêche le démarrage :
# lancement depuis Steam (mode Jeu du Steam Deck) ou système qui interdit les espaces de noms.
# Le jeu n'ouvre que ses propres fichiers.
ici=$(dirname "$(readlink -f "$0")")
if [ -n "$SteamGameId$SteamAppId$SteamDeck" ] || ! unshare -Ur true 2>/dev/null; then set -- --no-sandbox "$@"; fi
exec "$ici/b3d-jeu" "$@"
