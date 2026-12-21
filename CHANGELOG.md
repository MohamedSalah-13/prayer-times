# Changelog

## [1.4.0] - 2026-12-21

Eight more calculation methods were compared with the timetables of their own authorities, and their angles proved right. The minutes that six of these authorities add can now be entered with one press, and places whose legal time changed in 2026 show the right hour on older browsers.

### Upgrade notes

- Times in Morocco come one hour earlier than before from 20 September 2026 on browsers that have not been updated. Morocco went back to GMT for the whole year on that day, and the page now follows it whatever the browser knows. Updated browsers already showed the right hour.

### Added

- The steady minutes that the authorities of Indonesia, the United Arab Emirates, Qatar, Morocco, Algeria and Tunisia add in their timetables, entered with one press like those of Türkiye and Malaysia.

### Changed

- The README now gives the measured difference from the timetables of eight more bodies, in Saudi Arabia, Pakistan, the United Arab Emirates, Qatar, Morocco, Algeria, Tunisia and Indonesia. Four methods have not been compared yet: the Muslim World League, ISNA, Kuwait and France.

### Fixed

- Clocks one hour off on browsers that have not been updated, after the legal time changed in 2026: in Morocco since 20 September, and in British Columbia, Alberta, the Northwest Territories, Manitoba and Cuba since 1 November.

## [1.3.0] - 2026-12-21

The daily timetable now works up to 89° from the equator, takes the height of the place and the Hijri date of your country into account, and finds more than 800 cities offline. Its figures were compared with official timetables for the first time.

### Upgrade notes

- Fajr in Malaysia is now calculated at 18° instead of 20°, so it comes about eight minutes later than before. Malaysia changed its rule at the end of 2019, and the new times agree with the 2026 timetable of JAKIM. Singapore and Brunei still use 20° and now have a method of their own, which is chosen for them automatically. A saved link or favourite of a place there that names the Malaysian method needs the new one picked once.

### Added

- Estimated times at high latitudes in the tables themselves: choose a rule once, and missing times are filled in the day's cards, month, night, fasting hours, next prayer and exported files, each marked with ≈. A fourth rule measures by latitude 45° and gives a full day even where the Sun does not rise or set. Without a rule, missing times stay dashes as before.
- Any place up to 89° north or south as the main location, in the search, by hand, from the device or in a link. The limit was 66°.
- Height above the horizon for the chosen place, which moves sunrise earlier and Maghrib later in every table and file.
- Correction of the Hijri date by one or two days, for countries whose month starts before or after the Umm al-Qura calendar. The Ramadan timetable moves with it.
- More than 800 cities, most of the world's capitals among them, known without a connection. They appear while you type, in Arabic or English, and the online search adds the rest.
- The steady minutes that the authorities of Türkiye and Malaysia add in their timetables, entered with one press.

### Changed

- The README now gives the measured difference between the page and the timetables of five official bodies, in Egypt, Türkiye, Malaysia, Singapore and Brunei. The other methods have not been compared yet.

## [1.2.0] - 2026-12-21

Four new sections bring the page to 27 sections, with 12 simulators and a world map.

### Added

- Celestial dome: the Sun's path across the sky for the chosen day beside its paths at the equinoxes and solstices, on a half-sphere that turns when dragged, with the directions of sunrise and sunset.
- The Sun overhead: the days when the Sun passes the zenith and an upright pole loses its shadow, for any latitude to 66° and for the known cities between the tropics, with the Sun's distance from the zenith through the year.
- All variables together: change latitude, longitude, date, elevation, temperature, pressure, method and Asr rule in one experiment, and see the share of each in the difference of every time.
- World map: the part of the day each place is in at a chosen moment, the point where the Sun is overhead, and the times of any point. The map is drawn inside the page and works offline.
- Favourite places and remembered choices, kept in the browser only when you ask. A link comes before the kept choices, and typed coordinates stay out of the link.
- A simple view with the daily times, night, month, fasting and qibla. The full view stays the default.
- The page as a single file, `prayer-times.html`, attached automatically to every release. `node build.mjs` makes the same file.
- The next prayer and a countdown: a strip above the day's cards names the next time at the chosen place, counts down to the minute shown in the table and says between which two times the present moment falls, by the clock of the place and not of the device. Sunrise is counted as the end of Fajr, and after Isha the count runs to the Fajr of the next day. For a date other than today the strip says so and offers the way back to today.

## [1.1.0] - 2026-12-20

Two new sections in the analysis group bring the page to 23 sections.

### Added

- Checking against an official timetable: paste the timetable you follow, or open it from a CSV or text file, to see how many minutes each time differs from the page's table day by day, with a summary for each time and the safety minutes that cancel a constant difference. The comparison can be printed or saved as CSV. The pasted timetable stays in the page.
- Earliest sunrise and latest sunset: a new section lists the days of the earliest and latest sunrise and sunset beside the longest and shortest day for the chosen place and year, with how many days each lies from the nearest solstice. A chart shows sunrise, solar noon and sunset around either solstice, the explanation uses the numbers of that day, and a table gives the same gaps at other latitudes. Both tables can be printed or saved as CSV.

## [1.0.0] - 2026-12-20

First release. One Arabic page that shows the prayer times of any place on any day and how each time is worked out from the position of the Sun. It runs in the browser with no installation, server or external library, and works offline except for the search by place name. The README lists the limits to know about.

### Added

- Six daily times for 58 built-in cities, any place found by name, or coordinates typed by hand, for dates from 1900 to 2200, with local time zones and daylight saving.
- 15 calculation methods, custom Fajr and Isha angles, both Asr rules, and the Umm al-Qura Isha interval with its Ramadan rule.
- The calculation of each time step by step with the numbers of the chosen day, and a plain explanation of the astronomy behind it.
- The midpoint of the night, the start of its last third and an approximate Duha window.
- A monthly table, fasting hours for every day of the year and a Ramadan timetable by the Umm al-Qura calendar.
- Calculation methods side by side, with a chart of the Fajr or Isha difference through the year.
- The whole year as a curve for any time, the daily change split into the effects of solar declination and the equation of time, and all six times of the day together through the year.
- Nine simulators: the Sun's path through the day, twilight, the Asr shadow, latitude and longitude, elevation, atmospheric refraction, high latitudes with three estimates for Fajr and Isha, the Earth's orbit and the four seasons, and the analemma.
- The difference from the capital or another city for the day, the month and the year, and a comparison of the known cities of a country.
- The qibla direction worked out step by step, with the moments the Sun or a shadow points to it.
- Printing or saving as PDF, CSV and calendar (ICS) files for the daily, monthly, yearly and Ramadan timetables, printing and CSV for the comparison tables, and PNG or SVG downloads of the charts.
- Precautionary rounding: the start of each prayer moves to the next minute, and sunrise and the start of fasting to the previous one. (#1)
- Safety minutes for each time, added before rounding in the daily times, tables and saved files. (#2)
- The chosen city or searched place, date, method and options are kept in the page link, so a view can be shared as it is.
- 21 sections in five collapsible groups with a sticky navigation bar, laid out for phones and wide screens.
