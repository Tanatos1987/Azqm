# Living body

Four people for the figure on Progress, made with Gemini on 28.12.2026 (nobody real): `m1` man ~40, `m2` man ~58, `w1` woman ~40, `w2` woman ~58.
All were pictured at a BMI of about 30 in the same studio, pose and clothes, so one set of outlines fits each pair.

1. Still (Gemini, "Създаване на изображение", 832x1248), `m1`: *A photorealistic full-body studio photograph of an ordinary man about 40 years old with a body
   mass index of 30 … plain dark charcoal T-shirt, black knee-length sports shorts, grey running shoes … arms held slightly away from the body … very dark charcoal
   studio*. The other three got the `m1` picture as a reference for the studio, pose and clothes, with their own person described.
2. Film (Gemini, "Създаване на видеоклип", vertical, start picture = the still): *The man in the picture stands completely still in the same pose, like a calm
   portrait. He breathes slowly and naturally … blinks a few times … The camera is locked on a tripod … The last moment looks the same as the first. No text, no sound.*
   All four are filmed (m1 on 28.12, the others on 29.12.2026). The film never lies exactly on the still, so `build.py` measures
   the fit. A person without a film works too: the still breathes in the shader.
3. `people.json`: outlines read by eye, and how much wider or narrower each height gets at BMI 20 and 40.
4. `python build.py <id> <folder with id.png and id.mp4> <ffmpeg>` (numpy, opencv-python) writes the files into `modules/azqm-body/android/src/main/assets/body`
   and a contact sheet at BMI 20, 25, 30, 35 and 40 on a dark and a light card. Look at the sheet before committing.

Gemini's visible mark stands to the right of the feet, outside the crop; it is never painted over.
