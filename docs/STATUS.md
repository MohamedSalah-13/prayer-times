# Project Status

- **Last reviewed:** 2026-12-20
- **Commit:** reviewed after 5b59f37 (`main`, v1.1.0); the day summary with the next prayer and a countdown was added after it
- **Summary:** 24 done · 7 in progress · 7 remaining
- **Release:** v1.1.0 is tagged at 5b59f37, with the check against an official timetable (#4) and the earliest sunrise and latest sunset analysis (#5). The day summary with the next prayer is listed under `[Unreleased]` in `CHANGELOG.md`.
- **Checks:** `node check.mjs` passes (18 suites) with the day summary in place. The summary was exercised in a local browser at desktop and 375 px widths, in light and dark colours, with no console errors: Cairo, Kuala Lumpur and Sydney, New York and Los Angeles west of the device, before and after Isha, between Fajr and sunrise, a date other than today with the way back to today, a typed place at 66° south with missing times, changed safety minutes, and a hidden tab simulated by script. Midnight and the clock-change nights were checked in the test suite only, with a clock supplied by the test. The CI run for e0e025a on `main` passed, and the GitHub Pages deployment for the same commit succeeded.

The "remaining" list comes from the roadmap agreed in an earlier development session (11 proposed features, of which the refraction simulator, the check against an official timetable, the earliest sunrise and latest sunset analysis and the day summary with the next prayer are done). The roadmap itself is not a file in the repository; this list is its only record. No TODO markers, unimplemented stubs or skipped tests exist. No issues or pull requests are open. The branch `feat/sun-extremes` is merged (#5) and has not been deleted.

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
- [x] Check against an official timetable: a pasted or opened timetable is compared with the page's table day by day, with a summary for each time, suggested safety minutes, and print and CSV output; nothing pasted is stored — `js/timetable.js` (`parse`, `gap`, `summarize`, `advise`), `js/verify.js`, `js/calculations.js` (`timesOn`), `tests/verify.test.mjs` (commit 6af0fcb, released in v1.1.0)
- [x] Earliest and latest sunrise and sunset: their days beside the longest and shortest day, the distance of each from the nearest solstice, a chart around either solstice with an explanation from the day's numbers, and the same gaps at reference latitudes; a missing sunrise or sunset near 66° is reported instead of an extreme; both tables can be printed or saved as CSV — `js/engine.js` (`solsticeDays`, `edgeExtremes`), `js/extremes.js`, `tests/extremes.test.mjs`, `js/exports.js` (`snapshot`), `js/formats.js` (`headings`, `grouped`) (commit e0e025a, print and CSV added after 2aec08e; released in v1.1.0)
- [x] Day summary with the next prayer and a countdown: a strip above the day cards names the next time at the chosen place by the place's own clock, counts down to the minute the table shows and says between which two times the present moment lies; sunrise is a stop of its own, a time missing near 66° is passed over and named, a date other than today shows no countdown and offers the way back, a page that follows today moves to the new day at the place's midnight, and the timer rewrites only its own text and stops while the tab is hidden — `js/next.js` (`find`, `draw`), `js/engine.js` (`localNow`), `js/state.js` (`following`), `tests/next.test.mjs` (added after 5b59f37, not yet in a tagged release)
- [x] Five collapsible groups with navigation, bilingual README, offline test runner and CI — `js/navigation.js`, `check.mjs`, `.github/workflows/tests.yml`

## In progress
- [ ] Elevation in the main times — the engine accepts `elevation` (`js/engine.js:210`) but only the simulator passes it (`js/elevation.js:40`); no setting on the main page
- [ ] High latitudes for the main location — the simulator reaches 89°, the main location stops at 66° (`js/state.js:35`, `js/engine.js:231`); estimated times are shown apart and never enter tables or exports
- [ ] Accuracy verification — five reference days read from another calculator with a one-minute tolerance (`tests/engine.test.mjs:12`) and season tables; the page can measure any pasted timetable, but no official timetable has been compared and none is kept in the repository as a reference
- [ ] Hijri date — taken from the browser's Umm al-Qura calendar (`js/engine.js:114`); no manual day correction
- [ ] Offline places — 58 built-in cities (`js/catalog.js:38`); any other place needs the online search or typed coordinates
- [ ] Settings — choices live in the link only (`js/state.js:78`); nothing is stored locally
- [ ] Tests — the engine, catalog, formats and timetable reader are covered well; `tests/adjustments.test.mjs`, `tests/verify.test.mjs` and `tests/extremes.test.mjs` also run the state and calculation scripts, and `tests/next.test.mjs` runs them with the summary's script, its clock and its timers; the other 22 browser scripts are only syntax-checked (`tests/files.test.mjs:20`), so charts, export dialogs and controls are not exercised

## Remaining
- [ ] Celestial dome simulator — source: roadmap item 4
- [ ] Zenith sun and vanishing shadow simulator — source: roadmap item 5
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
- 2026-12-20 (6af0fcb): No code change since the previous review. The timetable check is now merged to `main` (#4) and its CI run passed; it is still unreleased. The branch `feat/sun-extremes` was created for roadmap item 2 with no commits. Counts unchanged; one evidence line corrected (`js/calculations.js:114`).
- 2026-12-20 (branch `feat/sun-extremes`, after 6af0fcb): Added the earliest sunrise and latest sunset analysis (roadmap item 2) and its test suite (17 suites). The page now has 23 sections and 29 scripts.
- 2026-12-20 (e0e025a): No code change since the previous entry. The sunrise and sunset analysis is now merged to `main` (#5); its CI run and the GitHub Pages deployment passed. It is still unreleased. Counts unchanged.
- 2026-12-20 (after 2aec08e): Added print and CSV output for the two tables of the sunrise and sunset analysis. The latitude of the chosen place stays out of the file unless coordinates are included. Counts unchanged.
- 2026-12-20 (after 5b59f37, v1.1.0): Added the day summary with the next prayer and a countdown (roadmap item 6) and its test suite (18 suites). It sits inside the section of the day's times, so the page still has 23 sections; it now has 30 scripts. The page has a live clock for the first time: the summary's timer.
