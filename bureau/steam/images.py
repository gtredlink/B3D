# B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
# SPDX-FileCopyrightText: 2026-2027 gtredlink
# SPDX-License-Identifier: GPL-3.0-only
# Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
"""Images de la bibliothèque Steam, faites des captures de `sources/` et du logo du jeu : python3 bureau/steam/images.py logo.png (logo.svg rendu en grand)."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
R = Path(__file__).resolve().parents[2]; S = R / "bureau/steam"; L = Image.open(sys.argv[1]).convert("RGBA"); L = L.crop(L.getbbox())
def cadrer(nom, w, h, cx=0.5, cy=0.5):
    i = Image.open(S / "sources" / nom).convert("RGB"); k = max(w / i.width, h / i.height); i = i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS)
    x, y = round((i.width - w) * cx), round((i.height - h) * cy); return i.crop((x, y, x + w, y + h)).convert("RGBA")
def ombre(i, haut, bas):
    o = Image.new("L", (1, i.height)); d = ImageDraw.Draw(o)
    for y in range(i.height): d.point((0, y), round(haut + (bas - haut) * y / i.height))
    n = Image.new("RGBA", i.size, (14, 18, 27, 255)); n.putalpha(o.resize(i.size)); return Image.alpha_composite(i, n)
def logo(i, largeur, x, y):
    l = L.resize((largeur, round(L.height * largeur / L.width)), Image.LANCZOS); i.alpha_composite(l, (round((i.width - largeur) * x), round((i.height - l.height) * y))); return i
logo(ombre(cadrer("palmiers.jpg", 600, 900, 0.2), 90, 0), 480, 0.5, 0.05).convert("RGB").save(S / "portrait.jpg", quality=88)
logo(ombre(cadrer("circuit.jpg", 920, 430, 0.5, 0.85), 0, 40), 380, 0.05, 0.5).convert("RGB").save(S / "paysage.jpg", quality=88)
ombre(cadrer("front-de-mer.jpg", 1920, 620, 0.5, 0.7), 0, 50).convert("RGB").save(S / "bandeau.jpg", quality=86)
logo(Image.new("RGBA", (700, round(700 * L.height / L.width)), (0, 0, 0, 0)), 700, 0, 0).save(S / "logo.png", optimize=True)
