# Azqm 1.6.0 "New look" — living body, living plate, day clock, new icon (design, 28.12.2026)

Part 1 of 3. Part 2 = microphone in Azqm, then the Gemini connection. Part 3 = 12 new diets. Each part gets its own
design, plan and release; part 1 does not wait for the others.

## Intent
The owner on the figure in Progress (Play version 1.5.2): "грозно и непрофесионално… Искам да е реалистично с анимация", and wants
"по-добър и интерактивен интерфейс", made together with Gemini. They tried an interactive page with variants
(https://claude.ai/artifact/LAqvFcmB8ipNm3evXpRiNZ) and chose. Prototype sources: `D:\Dev\Azqm-varianti-28.12`.

## What the owner decided (28.12.2026)
- **Body in Progress: all three variants** — A living person, B 3D mannequin, C scanner. "Който си е платил да си избира."
- **Today: the living plate and the day clock**, "също при избор". The third variant (body with points) is out.
- "Да на всичко" to these proposals: the free body is the living person; the plate is for everybody and the clock is Pro, like the
  bodies; icon 2 (the bitten pie as real ceramic) on a lighter background; part 1 is built over Deep Glass and released first.

## Goals
1. Progress shows a realistic moving body that follows the user's weight, for free.
2. Today shows the day as food on a plate, for free, with every number the current card has.
3. People with Azqm Pro choose the body (A/B/C) and the Today view (plate/clock); others can try them before paying.
4. New icon on the phone, in Google Play and on the splash screen.
5. Release 1.6.0 = Deep Glass (built in November, never released) + this part.

## Non-goals
- Microphone, Gemini connection, new diets (parts 2 and 3).
- Shaping the body from tape measurements, or from the user's own photo.
- One picture per food: the plate shows the 18 food groups, not 1023 foods.
- iOS.
- A setting that brings the old ring card back: its numbers all move to the plate card.

## Anti-goals
- Anything cartoonish or "AI look".
- Taking away something that is free today. The rule since 1.3.0 stays: the calorie ring's numbers, macros and "remaining" stay free.
- Judging the user: no "before/after" shame, no comments on the body. The category label stays as it is today.
- A slower app or a drained battery.

## Approaches
How the living body and the 3D body get into the app:
- **A — own small native view (chosen).** A local Expo module in Kotlin: `TextureView` + OpenGL ES. Android's own video decoder feeds the
  picture, the prototype's shaders move over almost unchanged. No new libraries, smallest app, best battery control. Costs more
  code of our own, and it can only be checked in a real build (emulator or phone).
- B — a web page inside the app (WebView) with the prototype as it is. Fastest to write; but a browser starts on every visit to Progress, video
  as a texture from local files is blocked by default, and it looks different on old WebViews.
- C — `react-native-skia` + `expo-gl` + `three`. Ready-made parts, but adds several MB of libraries and two graphics engines.
The owner leaves technical choices to us; A is the builder's call.

## Design

### 1. The body (`modules/azqm-body`, `src/components/BodyFigure.tsx`)
- `BodyFigure` keeps its props (`bmi`, `sex`, `size`, `fromBmi`), so all three places that use it (Progress, profile form, onboarding result) get
  the new body. It picks the native view or the fallback.
- **A living person.** 10 s looped, silent video of a standing person who breathes, blinks and smiles, reshaped live by two displacement
  maps (slim and heavy) and cut out with a mask, as in `person.js` + `fit.py`. Transparent background, so it stands on any theme.
  - **Four people:** a man and a woman around 35, a man and a woman around 58. Picked by sex and age (45 is the border). "Друг човек" switches
    between the two of the same sex; free. All four are generated with Gemini; nobody real. Dark T-shirt, shorts, trainers.
  - Shape is clamped to BMI 19.5–40.8 (the range that looks right); beyond it the body stays at the end shape and the numbers stay exact. The mannequin and the scanner: 18.5–41.8.
- **B 3D mannequin** and **C scanner.** One MakeHuman mesh (CC0) per sex with slim/middle/heavy shapes, stored as binary (about 1.2 MB for
  both), drawn by the same native view with two shaders. A finger turns it; vertical scrolling of the page keeps working.
- **Weight progress on the body:** under the figure three buttons **Начало · Сега · Цел**. Opening Progress plays the change from the first recorded weight to
  the current one. "Начало" is hidden with fewer than 2 weights, "Цел" when no goal is set. BMI and the category always describe
  the chosen point, with its weight next to them.
- One small line in the sheet that picks the body: "Фигурата е ориентировъчна, не е снимка на твоето тяло."
- **Under 18** (the app allows 14+): always the drawn silhouette from November, no photo-real body and no picker. In onboarding, before an age is typed, the adult body is shown.
- **Runs only when seen:** stops when the tab is left, the app goes to the background or the card scrolls away. With "remove animations" or battery saver
  the body is a still picture that still follows the weight.
- **Fallback:** if OpenGL or the video fails, the living person becomes the still photo, and if that fails too, the November silhouette. Never an empty card.

### 2. Today: the living plate (free)
- Replaces the ring inside `today-summary`; the tour target stays. The fasting-only diet (`noCalories`) keeps its current card.
- A dark ceramic plate seen from above. Each food group eaten today lies on it as a real-looking piece; a newly added food drops into place with a light
  vibration (`expo-haptics`).
- Up to 6 pieces, the groups with the most calories first; the rest is a "+N" button that opens the list. Drinks and alcohol stand as a glass beside the plate.
  Entries without a known food (typed by hand, photo, barcode) use the "custom" piece.
- Buttons above: **Цял ден** and one per meal that has entries. The ring around the plate always shows the whole day: protein, fat and carbs by
  their share of the calories, filled up to the goal. Over the goal the ring is full and the text turns to the warning colour, as today.
- Below: eaten, goal and remaining calories, then three tiles with protein, fat and (net) carbs as "value / goal". The carb tile turns red from 85 % of a cap, as
  today. The line with the split and fibre stays.
- Tap a piece: one entry opens the existing `EntrySheet`; several open a list.
- Empty day: the empty plate and "Добави храна".
- Pieces: 18 transparent WebP cut-outs made with Gemini in one light and angle, plus the 9 missing group photos for the November food icons.

### 3. Today: the day clock (Pro)
- A 24-hour ring: meals at their time as small pieces, the fast as an arc in the fasting colour. A hand can be dragged: the middle shows the time and the calories
  up to then. It starts at "now" today and at the end of the day for past days.
- Under it one sentence: with a running fast, how long and the goal; otherwise, on today with at least one meal, how much of the eating
  window is left (first meal + 24 h − fasting goal). No sentence when neither applies.
- **Meal times must be true.** Today an entry keeps the moment it was *added*, and past days are always 12:00. So:
  - `EntrySheet` gets "Час на хранене", free for everybody, with two number fields (hour, minute);
  - a food added to a past day gets the usual hour of its meal (breakfast 8, lunch 13, snack 16, dinner 19) instead of 12:00.
  Old entries stay as they are. "Copy the previous day" (`copyDay`) must carry over the hours of the copied day; now it stamps every entry with the moment of copying. "Recent foods" sorts by the same time column (`getRecentFoodIds`), so it must keep its order when an hour is edited. Any hour is allowed, also a later one today (planned meals).

### 4. Choosing and Pro
- Settings: `bodyStyle` (`person` | `mannequin` | `scan`), `bodyPerson` (`auto` or a person's id), `todayView` (`plate` | `clock`). They travel in the JSON backup like the theme.
- Progress: button "Смени фигурата" opens a sheet with three tiles. Today: a small switch "Чиния | Часовник" on the card.
- Same rule as the Pro themes: without Pro a Pro choice can be tried until the screen is left, with a bar that opens `SupportWizard` at step 1. A saved Pro choice
  shows the free one while there is no Pro and comes back with it.
- `src/data/pro.ts`, Help, and the store texts list the two new Pro features. Prices do not change.

### 5. Icon
- The bitten pie as ceramic (`img/i2.png`), re-made on a lighter warm background, because the dark one melts into dark wallpapers. Foreground and
  background as separate layers, the pie inside the safe circle of 66 of 108 dp. The one-colour icon keeps its present drawing (same shape).
- Replaces: `assets/icon.png`, the three `android-icon-*`, `splash-icon.png`, `favicon.png`, `google-play/icon-512.png`, and the feature graphic.
- The owner sees the final icon on a light and a dark home screen before it goes in.

### 6. Texts
All new texts in 8 languages through `tr` and the catalogs. Help gets the new sections.

## Limits
- App download grows by at most 7 MB (now about 22 MB).
- The body draws at 30 frames a second on a mid-range phone; only one body view exists at a time.
- Everything stays on the phone; no new permissions.
- Works in all 11 themes, with text sizes up to the largest setting.

## Checks
- Unit tests: BMI → shape, which person, which pieces and order, ring shares, clock angles and the sentence, meal hours, Pro/try/saved rules, under-18 rule.
- `typecheck`, `lint`, `jest`, `i18n check`.
- A preview build on the emulator (after asking the owner) and on the owner's phone: every body, light and dark theme, no Pro and Pro, battery saver, an
  upgrade from 1.5.2 with real data.
- Google Play: internal test first; production only after the owner's explicit OK.
- Store screenshots are redone from the finished app.

## Left to the builder
Look of the switches and sheets inside Deep Glass, positions of the six plate slots, exact prompts for Gemini, video bitrate, binary mesh format, names of files.

## Builder check (28.12.2026)
Read through as the builder, without a separate reviewer. Settled as our calls, for the owner to correct: four people and the age border of 45; the under-18 rule;
Начало · Сега · Цел; six pieces on the plate; the meal-time field; no way back to the old ring card. Nothing was left that only the owner can answer.
