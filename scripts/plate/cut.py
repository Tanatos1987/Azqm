"""Cuts the food portions out of the blue Gemini sheets: cut.py <folder with s1.png .. s4.png> <out folder> [preview.jpg plate.webp]

Every piece becomes a square WebP with a transparent background, the food in the middle and a soft shadow baked in, so the
app only draws one picture per piece. The names below are in reading order: columns, rows, food groups (None = not used).
"""
import sys
from pathlib import Path

import cv2
import numpy as np

SHEETS = {
    's1': (3, 2, ['meat', 'deli', 'fish', 'eggs', 'dairy', 'cheese']),
    's2': (3, 2, ['fats', 'vegetables', 'fruits', 'nuts', 'legumes', 'grains']),
    's3': (3, 2, [None, 'sauces', 'drinks', None, 'dishes', 'custom']),
    's4': (2, 1, ['sweets', 'alcohol']),
}
# Stand in one closed dish or on a coaster: whatever is blue inside the outline is a reflection, not a gap.
CLOSED = {'dairy', 'sauces', 'drinks', 'dishes', 'sweets', 'alcohol'}
SIZE = 320       # px of the finished square
FOOD = 0.90      # how much of the square the food fills; the rest is room for the shadow
QUALITY = 82
SMALLEST = 60    # px of a crumb or grain that still belongs to the food


def alpha_of(img):
    """0..1 how much is food. The backdrop is found by its hue: far more blue than red and green, at any brightness."""
    b, g, r = [cv2.GaussianBlur(img[..., i].astype(np.float32), (0, 0), img.shape[1] / 1152 * 0.8) for i in range(3)]
    blue = (b - np.maximum(r, g * 0.95)) / np.maximum(b, 1)
    # The backdrop measures 0.45-0.75, shaded backdrop too; white dishes with a blue reflection stay under 0.25.
    return np.clip((0.42 - blue) / 0.17, 0, 1)


def biggest_parts(a, seed_box):
    """Only what stands in this cell: parts whose middle lies in it, without specks and without the maker's mark."""
    x0, y0, x1, y1 = seed_box
    n, label, stats, mid = cv2.connectedComponentsWithStats((a > 0.35).astype(np.uint8), connectivity=8)
    inside = [i for i in range(1, n) if x0 <= mid[i][0] < x1 and y0 <= mid[i][1] < y1 and stats[i, cv2.CC_STAT_AREA] >= SMALLEST]
    if not inside:
        raise SystemExit(f'nothing in {seed_box}')
    main = max(inside, key=lambda i: stats[i, cv2.CC_STAT_AREA])
    near = cv2.dilate((label == main).astype(np.uint8), np.ones((37, 37), np.uint8))
    keep = [i for i in inside if i == main or near[label == i].any()]
    return np.isin(label, keep).astype(np.uint8)


def despill(img):
    """Takes the glow of the backdrop off the food: blue may not stand above the other two colours anywhere."""
    out = img.astype(np.float32)
    out[..., 0] = np.minimum(out[..., 0], np.maximum(out[..., 2], out[..., 1]))
    return out


def cut(img, cell, closed):
    a = alpha_of(img)
    mask = biggest_parts(a, cell)
    a = a * cv2.dilate(mask, np.ones((3, 3), np.uint8))
    if closed:
        outline, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        whole = cv2.drawContours(np.zeros_like(mask), outline, -1, 1, -1)
        a = np.maximum(a, cv2.erode(whole, np.ones((5, 5), np.uint8)))
    a = cv2.GaussianBlur(a, (0, 0), img.shape[1] / 1152 * 0.9)
    a = np.clip((a - 0.35) / 0.55, 0, 1)  # pulls the edge in by about a pixel, off the blue
    colour = despill(img)

    ys, xs = np.where(a > 0.05)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    side = int(round(max(x1 - x0, y1 - y0) / FOOD))
    left, top = (x0 + x1) // 2 - side // 2, (y0 + y1) // 2 - side // 2
    move = np.float32([[1, 0, -left], [0, 1, -top]])
    # premultiplied while it is resized, so no blue comes back in at the edge
    pre = cv2.warpAffine(np.dstack([colour * a[..., None], a * 255]), move, (side, side))
    pre = cv2.resize(pre, (SIZE, SIZE), interpolation=cv2.INTER_AREA if side > SIZE else cv2.INTER_CUBIC).clip(0, 255)

    food = pre[..., 3] / 255
    down = np.float32([[1, 0, SIZE * 0.012], [0, 1, SIZE * 0.022]])
    shadow = cv2.GaussianBlur(cv2.warpAffine(food, down, (SIZE, SIZE)), (0, 0), SIZE * 0.018) * 0.55
    full = food + shadow * (1 - food)
    rgb = pre[..., :3] / np.maximum(full, 1e-4)[..., None]
    return np.dstack([rgb.clip(0, 255), full * 255]).round().astype(np.uint8)


def preview(pieces, plate_file, out):
    plate = cv2.imread(str(plate_file), cv2.IMREAD_UNCHANGED).astype(np.float32)
    ceramic = plate[plate.shape[0] // 2 - 100:plate.shape[0] // 2 + 100, plate.shape[1] // 2 - 100:plate.shape[1] // 2 + 100, :3].mean((0, 1))
    rows = []
    for ground in (ceramic, np.float32([244, 246, 247])):
        tiles = [np.uint8(p[..., :3] * (p[..., 3:] / 255.0) + ground * (1 - p[..., 3:] / 255.0)) for p in pieces]
        rows += [np.hstack(tiles[i:i + 6]) for i in range(0, 18, 6)]
    cv2.imwrite(str(out), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 90])


def main():
    source, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    pieces = []
    for sheet, (cols, rows, names) in SHEETS.items():
        img = cv2.imread(str(source / f'{sheet}.png'))
        h, w = img.shape[:2]
        for i, name in enumerate(names):
            if name is None:
                continue
            c, r = i % cols, i // cols
            piece = cut(img, (c * w / cols, r * h / rows, (c + 1) * w / cols, (r + 1) * h / rows), name in CLOSED)
            pieces.append(piece)
            cv2.imwrite(str(out / f'{name}.webp'), piece, [cv2.IMWRITE_WEBP_QUALITY, QUALITY])
            print(f'{name:11s}{(out / f"{name}.webp").stat().st_size / 1024:6.1f} KB')
    if len(sys.argv) > 4:
        preview(pieces, sys.argv[4], sys.argv[3])


main()
