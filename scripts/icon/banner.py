"""The Google Play banner (feature graphic) with the ceramic pie of ceramic.py.

Usage: python banner.py    (needs opencv-python, numpy and Pillow) -> google-play/feature-graphic-1024x500.png
"""
import pathlib

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from ceramic import BOTTOM, TOP, placed

ROOT = pathlib.Path(__file__).resolve().parents[2]
W, H = 1024, 500
K = 2  # drawn twice as large, then made smaller: smooth letters
INK, RED, BROWN = (0x2B, 0x1D, 0x12), (0xB3, 0x39, 0x2B), (0x6A, 0x50, 0x3A)
PIECES = [(0xD2, 0x4B, 0x3C), (0xDF, 0xA8, 0x2C), (0x8D, 0xA1, 0x55)]


def main():
    x, y = np.meshgrid(np.linspace(0, 1, W * K), np.linspace(0, 1, H * K))
    t = ((x + y) / 2)[..., None]
    im = Image.fromarray((np.array(TOP) * (1 - t) + np.array(BOTTOM) * t).round().astype(np.uint8)).convert("RGBA")
    pie = placed(cv2.imread(str(ROOT / "assets/icon-src/pie.png"), cv2.IMREAD_UNCHANGED).astype(np.float32), 0.72)
    pie = Image.fromarray(cv2.cvtColor(pie.round().astype(np.uint8), cv2.COLOR_BGRA2RGBA)).resize((470 * K, 470 * K), Image.LANCZOS)
    im.alpha_composite(pie, (0, 15 * K))
    draw = ImageDraw.Draw(im)

    def text(at, words, font, size, colour):
        draw.text((at[0] * K, at[1] * K), words, font=ImageFont.truetype(str(ROOT / "assets/fonts" / font), size * K), fill=colour)

    text((452, 104), "Azqm", "Unbounded_700Bold.ttf", 84, INK)
    text((456, 222), "Калории, макроси, витамини", "Onest_700Bold.ttf", 35, RED)
    text((456, 280), "14 хранителни режима · 1000+ храни", "Onest_600SemiBold.ttf", 26, BROWN)
    text((456, 316), "интервално хранене · анализ", "Onest_600SemiBold.ttf", 26, BROWN)
    for i, colour in enumerate(PIECES):
        draw.ellipse([(456 + i * 24) * K, 370 * K, (470 + i * 24) * K, 384 * K], fill=colour)
    im.convert("RGB").resize((W, H), Image.LANCZOS).save(ROOT / "google-play/feature-graphic-1024x500.png", optimize=True)


if __name__ == "__main__":
    main()
