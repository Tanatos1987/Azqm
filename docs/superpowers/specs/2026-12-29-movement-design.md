# Azqm 1.7.0 "Движение" — steps, activities, home-screen widgets (design, 29.12.2026)

Comes before part 2 (microphone, Gemini) and part 3 (12 diets) of the big update.

## Intent
The owner, 29.12.2026: "Може ли да добавим крачкомер към приложението който да излиза като Widget и да ти вкарва изгорените калории към
дневния отчет" and "направи и тракера на физическа дейност но да има за различни дейности". Until now Azqm knew only what goes in; the day's
movement was a guess made once in the profile.

## What the owner decided
Saw four drawn screens (`D:\Dev\Azqm-varianti-28.12\dvizhenie\Azqm-dvizhenie-1.jpg`, `-2.jpg`) with the proposals below and answered
"съгласен съм с предложенията" (29.12.2026, 18:19).

## Goals
1. Steps count by themselves on the phone, without a wristband, an account or the internet.
2. About 30 activities, each at three tempos, with a running timer or entered afterwards in minutes.
3. The day's report knows about it: burned kcal on Today, and "Остават" grows when the person moves more than the profile already assumes.
4. Two home-screen widgets: small 2×2 (free) and big 4×2 with the buttons „Храна“ and „Дейност“ (Pro).
5. Movement charts by weeks and months (Pro); the last 7 days are free.

## Non-goals
- GPS, routes, pace, heart rate, wristbands, Google Fit / Health Connect import.
- A notification that stays while the timer runs. The time is stored, so nothing has to stay alive.
- Changing the average on Анализ or the macro goals: they keep the goal from the profile.
- iOS.

## Anti-goals
- Counting the same movement twice (profile level + steps + activity).
- Lowering anyone's calories because they rested.
- A drained battery, or an app that is worse for a person who refuses the permission.
- Promises: every burned number is an estimate and the app says so once, where the numbers are.

## Approaches: where the steps come from
- **A — Google's Recording API on the phone (chosen).** `LocalRecordingClient` from `play-services-fitness`: Play services count in the background
  with little battery, no Google account, data stays on the phone, the last 10 days can be read at any time. Android's guide names it as the
  replacement of the Google Fit API for this job. Needs Google Play services, which every phone with Azqm has, since it comes only from Google Play.
- B — the step sensor directly (`TYPE_STEP_COUNTER`). My first idea. Android's reference: the counter "does not count steps if it is not
  activated" and the app has to stay registered. That means a service with a permanent notification, or silent gaps.
- C — Health Connect. Counts by itself only from Android 14 with SDK extension 20, and asks for a separate health permission.
The source sits behind one small Kotlin class (`StepRecorder`), so C can replace A later. Technical choices are the builder's call.

## Approaches: the widgets
- **Kotlin `AppWidgetProvider` + `RemoteViews` in our own module (chosen).** No new libraries; the ring is a drawn bitmap.
- Glance: nicer code, but brings the Compose compiler into the build. `expo-widgets`: no Android before SDK 58.

## Design

### Formulas (`src/utils/movement.ts`, the same in Kotlin for the widgets)
- Distance = steps × 0.414 × height. Steps burn 0.55 kcal per kg per km.
- Activity = (MET − 1) × kg × hours. The 1 is rest, which the daily goal already contains. MET from the 2024 Adult Compendium of Physical
  Activities; each activity keeps the codes it was taken from.
- Burned = steps + activities, each rounded, so the rows always add up to the total.
- Already in the goal = kcal of 3000 steps + BMR × (level factor − 1.2).
- Plus = burned − already in the goal, never below 0. Goal of the day = goal from the profile + plus.
- Check: woman, 71 kg, 168 cm, 35 years, lightly active, 8420 steps and 35 min easy cycling → 229 + 199 = 428 burned, +97, goal 2000 → 2097.
- **No double steps.** Walking, running, hiking and the like make steps too. Their steps are taken out of the step count for the calories: measured for
  the timer (steps between start and end), estimated from the tempo for minutes entered by hand, and never more than the day has.
- With a diet without calories (`noCalories`) only the burned kcal are shown.
- The kcal of an activity are stored when it is saved; a later change of weight does not rewrite the past.

### Data
- Database version 4: `daily_steps(date, steps, updated_iso)` and `activities(id, date, start_iso, activity_id, tempo, minutes, kcal, steps)`.
  Both go into the JSON backup, restore and "delete everything". Excel gets a sheet „Движение“ and two columns in „По дни“ (steps, burned kcal).
- An activity belongs to the day it started.
- The running timer is stored as a list of stretches (tempo, from, to). Pause closes a stretch, a change of tempo closes one and opens the next. Time and
  kcal are sums over the stretches, so they are right after the app was closed, the phone restarted or the tempo changed half way.
- A forgotten timer (longer than 3 hours and twice the target) asks for the minutes before saving.

### Permission
- „Физическа активност“ (ACTIVITY_RECOGNITION) is asked for only when the person taps „Включи крачките“ on the card. No permission is asked at the start.
- Refused: activities, charts and widgets work without steps; the card keeps one quiet line that leads to the phone's settings.
- Steps can be switched off in Настройки; this also stops the counting in Play services and the background check.

### Background
- A check with WorkManager: every 15 minutes while a widget is on the home screen, otherwise every 6 hours. It copies the days from Play services
  into our own store (so nothing is lost after the 10 days) and redraws the widgets. The app does the same whenever it is opened.

### Screens (as drawn)
- **Днес:** under the tiles a card „Движение“: ring of steps to the goal (10 000, can be changed), burned kcal, km, minutes of sport, a row for the steps and one for each
  activity, button „Добави дейност“, „7 дни ›“. Under the numbers of the day the green line „+97 ккал заради движението ти“.
- **Каква дейност?** Search, groups Чести / Спорт / Навън / Вкъщи, tiles with kcal for 30 minutes at the person's weight; below: three tempos, „Старт“, „Въведи минути“.
- **Timer:** ring to the target minutes, burned kcal, tempo, Пауза / Готово.
- **Движение (7 дни ›):** bars of the last 7 days (free), weeks and months (Pro, `ProLock`); „Сложи на началния екран“ for both widgets.
- **Настройки:** steps on/off, goal of steps, „Движението увеличава калориите за деня“ (on).
- **Widgets:** dark glass like the pictures on every theme. Without Pro the big one shows a lock and leads to the support screen.
- All eight languages; Help, the tour and the Pro list get their lines.

### Google Play and privacy
- Permission in the manifest, Health apps declaration (activity and fitness), Data safety stays "nothing collected" (nothing leaves the phone), privacy policy gets
  a paragraph on movement. All of it goes out together with the release, after the owner's OK.

## Left to the builder
Exact list of activities, wording, how the widgets lay out on odd sizes, colours in the non-glass themes.
