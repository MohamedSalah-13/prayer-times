# Project Status

- **Last reviewed:** 2026-12-20
- **Commit:** reviewed at 7fa7d98 (main, tagged v1.0.0); the check against an official timetable was added after it
- **Summary:** 22 done · 7 in progress · 9 remaining
- **Checks:** `node check.mjs` passes (16 suites, Node 24.14.1) with the timetable check in place; the new section was exercised in a local browser at desktop and 375 px widths with no console errors, using timetables generated from the page's own engine.

The "remaining" list comes from the roadmap agreed in the previous development session (11 proposed features, of which the refraction simulator and the check against an official timetable are now done). No TODO markers or skipped tests exist.

## Done
- [x] Six daily times, 15 calculation methods plus custom angles, both Asr rules — `js/engine.js` (`compute`), `js/catalog.js` (`METHODS`)
- [x] Local time zones, daylight saving and dates from 1900 to 2200 — `js/engine.js` (`offsetAt`, `zoneOffset`, `parseDate`)
- [x] Umm al-Qura Isha interval with the Ramadan rule — `js/engine.js` (`ishaInterval`)
- [x] Step-by-step calculation with the day's own numbers — `js/app.js` (`drawSteps`)
- [x] Night midpoint, last third and Duha window — `js/night.js`, `js/engine.js` (`nightTimes`)
- [x] Monthly table, fasting hours and Ramadan timetable — `js/app.js` (`drawMonth`), `js/fasting.js`
- [x] Method comparison table and annual chart — `js/comparison.js`
- [x] Annual curve, daily-change analysis (declination vs equation of time), shape of the day — `js/charts.js`, `js/analysis.js`
- [x] Sun path and Asr shadow simulators — `js/solar.js`
- [x] Twilight simulator — `js/twilight.js`
- [x] Latitude and longitude simulator — `js/coordinates.js`
- [x] Elevation simulator — `js/elevation.js`
- [x] Atmospheric refraction simulator — `js/refraction.js`, `tests/refraction.test.mjs` (commit 99dbb77)
- [x] High-latitude simulator with three estimation rules — `js/latitudes.js`
- [x] Earth orbit and four seasons — `js/orbit.js`, `js/seasons.js`
- [x] Analemma and equation of time — `js/analemma.js`
- [x] Difference from the capital, city comparison, qibla with sun alignments — `js/comparison.js`, `js/qibla.js`
- [x] Print/PDF, CSV, ICS and PNG/SVG exports — `js/exports.js`, `js/formats.js`, `js/images.js`
- [x] Precautionary rounding choice for displayed times, tables and exports — `js/engine.js` (`safeDirection`, `wholeMinutes`), `js/calculations.js` (`timeOf`, `minuteOf`), `tests/rounding.test.mjs`
- [x] Safety minutes for each time, added before rounding in the day cards, monthly table, night and Duha, fasting and exports, and kept in the link — `js/engine.js` (`parseAdjust`, `adjustText`, `nightTimes`), `js/calculations.js` (`tableTime`, `tableMinute`), `tests/adjustments.test.mjs`
- [x] Check against an official timetable: a pasted or opened timetable is compared with the page's table day by day, with a summary for each time, suggested safety minutes, and print and CSV output; nothing pasted is stored — `js/timetable.js` (`parse`, `gap`, `summarize`, `advise`), `js/verify.js`, `js/calculations.js` (`timesOn`), `tests/verify.test.mjs`
- [x] Five collapsible groups with navigation, bilingual README, offline test runner and CI — `js/navigation.js`, `check.mjs`, `.github/workflows/tests.yml`

## In progress
- [ ] Elevation in the main times — the engine accepts `elevation` (`js/engine.js:210`) but only the simulator passes it (`js/elevation.js:40`); no setting on the main page
- [ ] High latitudes for the main location — the simulator reaches 89°, the main location stops at 66° (`js/state.js:35`, `js/engine.js:231`); estimated times are shown apart and never enter tables or exports
- [ ] Accuracy verification — five reference days read from another calculator with a one-minute tolerance (`tests/engine.test.mjs:12`) and season tables; the page can now measure any pasted timetable, but no official timetable has been compared and none is kept in the repository as a reference
- [ ] Hijri date — taken from the browser's Umm al-Qura calendar (`js/engine.js:114`); no manual day correction
- [ ] Offline places — 58 built-in cities (`js/catalog.js:38`); any other place needs the online search or typed coordinates
- [ ] Settings — choices live in the link only (`js/state.js:78`); nothing is stored locally
- [ ] Tests — the engine is covered well; `tests/adjustments.test.mjs` and `tests/verify.test.mjs` load the state and calculation scripts with a link, and the rest of the browser code is only syntax-checked (`tests/files.test.mjs:20`), so charts, export dialogs and controls are not exercised

## Remaining
- [ ] Earliest sunrise and latest sunset analysis — source: roadmap item 2 (turning points already exist in `js/calculations.js:108`)
- [ ] Celestial dome simulator — source: roadmap item 4
- [ ] Zenith sun and vanishing shadow simulator — source: roadmap item 5
- [ ] Day summary with the next prayer and a countdown — source: roadmap item 6
- [ ] Saved preferences and favourite places — source: roadmap item 7
- [ ] Single-file build generated automatically on release — source: roadmap item 8
- [ ] Combined parameter simulator — source: roadmap item 9
- [ ] Interactive world map — source: roadmap item 10
- [ ] Simple and advanced modes — source: roadmap item 11

## Open questions
- The previous session reported a hand-made single-file copy. It is not in the repository; where is it kept, and should it be?
- Safety minutes are typed by hand or taken from a pasted timetable. Should the page also offer the minutes of known official bodies as ready choices, and from which sources?
- Which official timetables should the page be checked against, and may their figures be kept in the repository as test references?

## History
- 2026-12-19 (99dbb77): First review. Refraction simulator completed since the roadmap was written; page now has 21 sections, 9 simulators, 26 scripts and 13 test suites.
- 2026-12-19 (commit after 99dbb77): Added the precautionary rounding choice and its test suite (14 suites).
- 2026-12-19 (after 49317df): Added safety minutes for each time and their test suite (15 suites). The monthly table note now follows the rounding choice.
- 2026-12-20 (after 7fa7d98, v1.0.0): Added the check against an official timetable and its test suite (16 suites). The page now has 22 sections and 28 scripts.
