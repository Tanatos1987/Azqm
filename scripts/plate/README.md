# The living plate (assets/plate)

`plate.webp` is the empty plate of the prototype; the other 18 pictures are one portion per food group, all photographed
from straight above with the light from the upper left. Made with Gemini (the owner's account, 29.12.2026) as sheets of
portions on a plain saturated blue background (#0A3CFF), then cut out:

    python cut.py <folder with the sheets> <out-dir> [<preview.jpg> <plate.webp>]     # needs opencv-python

- Every portion compact, about round, with wide empty blue space around it. Glass and dark food need something solid under
  them (a coaster, a small dish), otherwise the blue shows through or eats the edge.
- Gemini's visible mark (bottom right) stands outside the portions and falls away with the background; it is never painted over.
- `cut.py` finds the blue, takes its glow off the food, centres the piece in a 320 px square and bakes in a soft shadow.
- Look at the preview on both backgrounds (the plate and a light screen) before copying the files to `assets/plate/`.
