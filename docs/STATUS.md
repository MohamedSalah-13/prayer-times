# Project Status

- **Last reviewed:** 2026-12-21
- **Commit:** d5f2e66 (`main`, v1.4.0)
- **Summary:** 38 done · 0 in progress · 0 remaining
- **Release:** v1.4.0 is tagged at d5f2e66 and published, with the comparison of eight more methods and the clock corrections (#16). The release workflow attached `prayer-times.html`, whose checksum matches a local `node build.mjs`. Nothing is unreleased.
- **Checks:** `node check.mjs` passes (28 suites, about 65 seconds, or about 40 with six suites at a time). The whole page now runs inside the checks. It was also opened in a local browser at 707 px and 375 px with no console errors: the offline search and its online additions, the minutes of Türkiye's authority, height, the Hijri correction, the simple view, Tromsø on 21 June with estimates in the cards and the month, an SVG file read back as valid, and the single file from disk in the app's own preview. The two colour schemes were not compared, and printing on paper and a separate browser were not tried for this work. For v1.4.0 the page was opened for Rabat, from the local server and as the single file from disk, and its times on 21 December 2026 with the steady minutes were those of the Moroccan ministry. The CI run for d5f2e66 on `main` passed, and the GitHub Pages deployment for the same commit succeeded.

The "remaining" list comes from the roadmap agreed in an earlier development session (11 proposed features, all of them now done). The roadmap itself is not a file in the repository; this list is its only record. No TODO markers, unimplemented stubs or skipped tests exist. No issues are open.

## Done
- [x] Six daily times, 16 calculation methods plus custom angles, both Asr rules — `js/engine.js` (`compute`), `js/catalog.js` (`METHODS`)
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
- [x] High-latitude simulator with four estimation rules — `js/latitudes.js`
- [x] Earth orbit and four seasons — `js/orbit.js`, `js/seasons.js`
- [x] Analemma and equation of time — `js/analemma.js`
- [x] Difference from the capital, city comparison, qibla with sun alignments — `js/comparison.js`, `js/qibla.js`
- [x] Print/PDF, CSV, ICS and PNG/SVG exports — `js/exports.js`, `js/formats.js`, `js/images.js`
- [x] Precautionary rounding choice for displayed times, tables and exports — `js/engine.js` (`safeDirection`, `wholeMinutes`), `js/calculations.js` (`timeOf`, `minuteOf`), `tests/rounding.test.mjs`
- [x] Safety minutes for each time, added before rounding in the day cards, monthly table, night and Duha, fasting and exports, and kept in the link — `js/engine.js` (`parseAdjust`, `adjustText`, `nightTimes`), `js/calculations.js` (`tableTime`, `tableMinute`), `tests/adjustments.test.mjs`
- [x] Check against an official timetable: a pasted or opened timetable is compared with the page's table day by day, with a summary for each time, suggested safety minutes, and print and CSV output; nothing pasted is stored — `js/timetable.js` (`parse`, `gap`, `summarize`, `advise`), `js/verify.js`, `js/calculations.js` (`timesOn`), `tests/verify.test.mjs` (commit 6af0fcb, released in v1.1.0)
- [x] Earliest and latest sunrise and sunset: their days beside the longest and shortest day, the distance of each from the nearest solstice, a chart around either solstice with an explanation from the day's numbers, and the same gaps at reference latitudes; a missing sunrise or sunset near 66° is reported instead of an extreme; both tables can be printed or saved as CSV — `js/engine.js` (`solsticeDays`, `edgeExtremes`), `js/extremes.js`, `tests/extremes.test.mjs`, `js/exports.js` (`snapshot`), `js/formats.js` (`headings`, `grouped`) (commit e0e025a, print and CSV added after 2aec08e; released in v1.1.0)
- [x] Day summary with the next prayer and a countdown: a strip above the day cards names the next time at the chosen place by the place's own clock, counts down to the minute the table shows and says between which two times the present moment lies; sunrise is a stop of its own, a time missing near 66° is passed over and named, a date other than today shows no countdown and offers the way back, a page that follows today moves to the new day at the place's midnight, and the timer rewrites only its own text and stops while the tab is hidden — `js/next.js` (`find`, `draw`), `js/engine.js` (`localNow`), `js/state.js` (`following`), `tests/next.test.mjs` (commit ca56ed9, released in v1.2.0)
- [x] Celestial dome simulator (roadmap item 4) — `js/dome.js`, `js/engine.js` (`domePoint`), `tests/dome.test.mjs`
- [x] Zenith sun and vanishing shadow simulator (item 5) — `js/zenith.js`, `js/engine.js` (`solarNoon`, `zenithYear`), `tests/zenith.test.mjs`
- [x] Saved preferences and favourite places (item 7): written to the device only on request, links first, typed coordinates kept out of the link — `js/storage.js`, `js/favourites.js`, `js/state.js` (`remember`, `placeQuery`, `restorePlace`), `tests/storage.test.mjs`
- [x] Single-file build generated automatically on release (item 8) — `build.mjs`, `.github/workflows/release.yml`, `tests/build.test.mjs`; the workflow first ran for v1.2.0 and attached the file
- [x] Combined parameter simulator (item 9): the share of each of eight variables in the difference of every time — `js/combined.js`, `js/engine.js` (`stepwise`), `tests/combined.test.mjs`
- [x] Interactive world map (item 10) with hand-drawn coasts — `js/worldmap.js`, `js/land.js`, `js/engine.js` (`subsolar`, `sunPeriod`, `periodRuns`), `tests/worldmap.test.mjs`
- [x] Simple and advanced modes (item 11) — `js/navigation.js` (`setView`), `index.html` (`data-simple`) (items 4, 5 and 7 to 11: commit e102948, released in v1.2.0)
- [x] Five collapsible groups with navigation, bilingual README, offline test runner and CI — `js/navigation.js`, `check.mjs`, `.github/workflows/tests.yml`
- [x] Elevation in the main times: a height of 0 to 9000 m above the horizon for the chosen place, in every table and file, kept in the link and with favourites, and back to zero for another place — `js/state.js` (`elevation`, `readPlace`), `js/calculations.js` (`at`), `js/app.js` (`placeHeight`), `tests/place.test.mjs`
- [x] High latitudes for the main location: any latitude to 89°, and four rules that fill missing times in the cards, tables and files with a mark on each — `js/engine.js` (`LATITUDE_LIMIT`, `estimateTimes`), `js/calculations.js` (`tableDays`, `dayTime`), `js/latitudes.js` (`missing`), `tests/estimates.test.mjs`
- [x] Accuracy verification: samples of the timetables of thirteen official bodies are kept with their sources and compared on every run. The first five (Egypt, Türkiye, Malaysia, Singapore, Brunei) showed that Fajr for Malaysia was still at 20°, now corrected to 18°. The next eight (Saudi Arabia, Karachi, the United Arab Emirates, Qatar, Morocco, Algeria, Tunisia, Indonesia) confirmed the angles and intervals and gave the steady minutes of six of them, offered with one press — `tests/official.json`, `tests/official.test.mjs`, `js/catalog.js` (`METHODS`, `usual`) (the next eight: commit 6e03e2c, released in v1.4.0)
- [x] Hijri date correction of one or two days either way, followed by Ramadan and by Isha on its nights — `js/calculations.js` (`hijriOn`, `hijriBasis`), `js/engine.js` (`ishaInterval`), `tests/place.test.mjs`
- [x] Offline places: 779 places beside the 58 cities, with a search that forgives spelling in Arabic and English — `js/places.js` (`find`), `js/app.js` (`search`), `tests/place.test.mjs`
- [x] Tests of the page itself: charts, controls, export dialogs, image files, search and kept choices, run without a browser or packages — `tests/dom.mjs`, `tests/page.test.mjs` (these last six, from elevation on: commit 0c3e50a, released in v1.3.0)
- [x] Clocks after the legal time changes of 2026: browsers with old time zone tables are corrected for Morocco, four parts of Canada and Cuba, and a browser that knows the change is left to its own tables — `js/engine.js` (`RECENT`, `offsetAt`, `localDate`), `tests/engine.test.mjs` (commit 6e03e2c, released in v1.4.0)

## In progress
Nothing.

## Remaining
Nothing. Every item of the roadmap is done.

Known gaps, none of them agreed work:
- Four of the sixteen methods have not been compared with an official timetable. The Muslim World League refers to its phone application, no timetable was found from ISNA or the French federation, and the site of the Kuwaiti ministry of Awqaf did not answer.
- The sample for Morocco covers October to December 2026, the only months its ministry publishes now. Its sunrise and Maghrib move further in higher towns than the minutes offered, which were measured in Rabat.
- The corrected clocks are a short list in `js/engine.js`. A new change of legal time needs a new line there, or an updated browser.
- The sample for Egypt covers many cities on one day, and Brunei three days in one month.
- The offline list lacks about eighteen capitals, most of them on small islands. They need the online search or typed coordinates.
- The stand-in for the browser does no layout, so the look of the page is still checked by eye.

## Open questions
- The previous session reported a hand-made single-file copy. It is not in the repository. `node build.mjs` now makes one; can the old copy be dropped?
- France starts with 12°. The Grande Mosquée de Paris follows another rule: in December 2026 its Fajr is about 23 minutes earlier and its Isha about 13 minutes later than the page's. Should it be a method of its own, and should it be the one chosen for France?
- The fourth estimation rule measures by 45°. No source that names this latitude was confirmed, so the page presents it as its own choice. Is there a body whose rule it should follow instead?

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
- 2026-12-21 (after ca56ed9, branch `feat/remaining-roadmap`): Added the last seven roadmap items: the celestial dome, the Sun overhead, all variables together, the world map, favourites and remembered choices, the simple view and the single-file build with its release workflow. The page now has 27 sections, 12 simulators, 37 scripts and 24 test suites. "Settings" moved out of the items in progress because choices can now be kept on the device.
- 2026-12-21 (7ea93c6, v1.2.0): No code change since the previous entry. The seven roadmap items are merged to `main` (#10), and v1.2.0 is published with them and the day summary. The release workflow ran for the first time and attached the single-file page. Counts unchanged.
- 2026-12-21 (branch `feat/complete-partial-items`, after ef510c9): Finished the six items that were in progress: height, high latitudes, comparison with official timetables, the Hijri correction, offline places and tests of the page itself. The question about official figures is settled: a small sample is kept with its sources. The page still has 27 sections and 12 simulators. It now has 38 scripts, 16 methods and 28 test suites.
- 2026-12-21 (538b2da, v1.3.0): No code change since the previous entry. The six items are merged to `main` (#13), and v1.3.0 is published with them. The release workflow attached the single-file page. Counts unchanged.
- 2026-12-21 (branch `feat/compare-remaining-methods`, after 30059cd): Compared eight more methods with official timetables. Their angles were right. The comparison with Morocco showed clocks an hour ahead on browsers with old time zone tables, now corrected, with the other legal changes of 2026. The question about adding other bodies' steady minutes is settled: six were added, for eight in all. Still 27 sections, 12 simulators, 38 scripts, 16 methods and 28 test suites.
- 2026-12-21 (d5f2e66, v1.4.0): No code change since the previous entry. The comparison and the clock corrections are merged to `main` (#16), and v1.4.0 is published with them. The release workflow attached the single-file page. Counts unchanged.
