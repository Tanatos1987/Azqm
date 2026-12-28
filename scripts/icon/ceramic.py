"""The Azqm icon of 28.12.2026: a ceramic pie of three pieces with a bite, cut out of a Gemini picture, on a warm light ground.

Usage: python ceramic.py SOURCE.png OUT_DIR    (needs opencv-python and numpy)
Writes pie.png (the cut-out), icon.png, android-icon-foreground.png, android-icon-background.png, splash-icon.png,
favicon.png, icon-512.png and preview.jpg. android-icon-monochrome.png stays as made by make.mjs.
"""
import pathlib
import sys

import cv2
import numpy as np

SIZE = 1024
TOP, BOTTOM = (0xFF, 0xF8, 0xEC), (0xF4, 0xE1, 0xC1)  # RGB, upper left to lower right


def cut(path):
    """The three pieces without the dark ground: they are colourful, the ground is grey."""
    im = cv2.imread(str(path)).astype(np.float32)
    chroma = im.max(2) - im.min(2)
    m = ((chroma > 30) | (im.max(2) > 95)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, label, stats, _ = cv2.connectedComponentsWithStats(m)
    big = sorted(range(1, n), key=lambda i: -stats[i, 4])[:3]
    contours, _ = cv2.findContours(np.isin(label, big).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    m = cv2.drawContours(np.zeros(m.shape, np.uint8), contours, -1, 1, -1)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    m = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    # Colour from just inside the piece for the soft edge, so that no dark rim shows on the light ground.
    inside = cv2.erode(m, np.ones((3, 3), np.uint8))
    near = cv2.distanceTransformWithLabels(1 - inside, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]
    ys, xs = np.nonzero(inside)
    table = np.zeros((near.max() + 1, 3), np.float32)
    table[near[ys, xs]] = im[ys, xs]
    colour = np.where(inside[..., None] > 0, im, table[near])
    alpha = np.clip(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.9), 0, 1)
    x, y, w, h = cv2.boundingRect(m)
    p = 6
    return np.dstack([colour, alpha * 255])[y - p : y + h + p, x - p : x + w + p]


def placed(pie, part):
    """The pie with its own soft shadow in the middle of a clear square; `part` = its width as a part of the square."""
    k = SIZE * part / max(pie.shape[:2])
    a = pie[..., 3:] / 255
    small = cv2.resize(np.dstack([pie[..., :3] * a, a]), None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    h, w = small.shape[:2]
    layer = np.zeros((SIZE, SIZE, 4), np.float32)
    y, x = (SIZE - h) // 2, (SIZE - w) // 2
    layer[y : y + h, x : x + w] = small.clip(0, None)
    a = layer[..., 3].clip(0, 1)
    shadow = np.zeros_like(a)
    for blur, move, strength in ((SIZE * 0.006, SIZE * 0.008, 0.30), (SIZE * 0.024, SIZE * 0.024, 0.30)):
        m = cv2.warpAffine(a, np.float32([[1, 0, move * 0.6], [0, 1, move]]), (SIZE, SIZE))
        shadow = np.maximum(shadow, cv2.GaussianBlur(m, (0, 0), blur) * strength)
    out = a + shadow * (1 - a)
    dark = np.array([0x1C, 0x34, 0x52], np.float32)  # BGR: a warm brown shadow
    rgb = layer[..., :3] + dark * (shadow * (1 - a))[..., None]
    return np.dstack([rgb / np.maximum(out, 1e-4)[..., None], out * 255]).clip(0, 255)


def ground():
    y, x = np.mgrid[0:SIZE, 0:SIZE] / (SIZE - 1)
    t = ((x + y) / 2)[..., None]
    return (np.array(TOP[::-1]) * (1 - t) + np.array(BOTTOM[::-1]) * t).astype(np.float32)


def over(top, back):
    a = top[..., 3:] / 255
    return top[..., :3] * a + back * (1 - a)


def main():
    src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    save = lambda name, im: cv2.imwrite(str(out / name), im.round().clip(0, 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    pie, back = cut(src), ground()
    save("pie.png", pie)
    icon = over(placed(pie, 0.72), back)
    save("icon.png", icon)
    # Android shows 72 of the 108 dp and may cut a circle: the pie stays inside the 66 dp safe circle.
    foreground = placed(pie, 0.54)
    save("android-icon-foreground.png", foreground)
    save("splash-icon.png", foreground)
    save("android-icon-background.png", back)
    save("icon-512.png", cv2.resize(icon, (512, 512), interpolation=cv2.INTER_AREA))
    save("favicon.png", cv2.resize(icon, (48, 48), interpolation=cv2.INTER_AREA))


if __name__ == "__main__":
    main()
