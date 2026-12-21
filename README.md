# Prayer Times: how they are calculated

[العربية](README.ar.md)

One page, in Arabic, that shows the prayer times of any place on any day **and how each time was worked out** from the position of the sun.

Most sites give the times. This one also answers *why*: why Fajr moves later by a minute a day, then stays on the same minute for about two weeks, then starts moving back.

## What the page shows

The page has 27 sections in five groups. Daily prayer times opens by default. Select any group heading to expand or collapse it, or use **فتح الكل** and **طيّ الكل** to open or close all five. Shortcuts under the daily cards lead to the calculation steps, annual curve, daily changes, method comparison and the check against an official timetable.

Choose a group and section in the sticky bar. On small screens, open **الأقسام** first. Navigation expands the destination group and focuses the section. **المكان والتاريخ** returns to settings. Down Arrow on a group button focuses its first section. Escape closes the menu. Navigation leaves the selected settings in the URL intact.

**عرض بسيط** keeps only the day's times, night and Duha, the month, fasting and the qibla. **عرض متقدم** brings back the calculations, analysis and simulators. The page opens in the full view.

### Daily prayer times · المواقيت اليومية

- **The times of the day** for the chosen place and date, and under each one how many seconds it moved since the day before.
- **The next prayer and a countdown** above the day's cards: which time comes next at the chosen place, how long is left until it, and between which two times the present moment falls.
- **Night and Duha** shows the midpoint of the night, the start of its last third, their local dates and an approximate window for Duha.
- **The table of the month**.
- **Fasting hours** from Fajr to Maghrib for every day of the year, with Ramadan marked (Umm al-Qura calendar, which you can correct by a day or two) and a Ramadan timetable of its own.

### Astronomical calculations · الحسابات الفلكية

- **The calculation, step by step**, with the real numbers of that day: the sun's declination, the equation of time, solar noon, the hour angle and the result.
- **Calculation methods side by side**, with a chart of daily Fajr or Isha differences in minutes relative to a reference method throughout the year.
- A section that explains the astronomy.

### Analysis and comparisons · التحليل والمقارنات

- **The whole year as a curve** for any prayer. The days that stay within one minute of the peak or the bottom of the curve are shaded.
- **Why does the time change?** Select a prayer to plot the daily effects of solar declination and the equation of time, plus their sum, in seconds across the year. Toggle lines by their labels and pick a day by clicking the chart or using the arrow keys. Positive means later, negative means earlier.
- **The shape of the day** across the year: all six times together, with daylight shaded.
- **Earliest sunrise and latest sunset**: the days of the earliest and latest sunrise and sunset beside the longest and shortest day, how many days each lies from the nearest solstice, a chart of sunrise, solar noon and sunset around either solstice, and the same gaps at other latitudes.
- **Checking against an official timetable**: paste the timetable you follow to see, day by day and time by time, how many minutes it differs from the page's own table, with a summary for each time and the safety minutes that would cancel a constant difference.

### Interactive simulators · المحاكيات التفاعلية

- **The sun's path through the day**: its height above the horizon hour by hour, with the six times marked on it.
- **A celestial dome** draws the Sun's path for the chosen day across the half-sphere of the sky, beside its paths at the equinoxes and solstices, and turns when dragged.
- **A twilight simulator** shows the Sun's center relative to the horizon and the intervals between twilight boundaries and Fajr or Isha.
- **A shadow simulator for Asr**: a stick and its shadow seen from the side and from above. Move the clock and watch the shadow grow until it passes the noon shadow by the stick's length (or twice it, in the Hanafi school).
- **The Sun overhead and the vanishing shadow**: the days when the Sun passes the zenith at a latitude, the length of the noon shadow, and its distance from the zenith through the year.
- **A latitude and longitude simulator** isolates each coordinate on its own chart and compares all six times at the combined position.
- **An elevation simulator** illustrates horizon dip, compares times with sea level and charts sunrise and sunset differences throughout the year.
- **An atmospheric refraction simulator** isolates temperature and pressure effects on sunrise and sunset, illustrates the light path and charts annual shifts in seconds.
- **A simulator of all variables together** changes latitude, longitude, date, elevation, temperature, pressure, method and Asr rule at once, and splits the difference in each time into the share of each variable.
- **A high-latitude simulator** plots 24 hours of sunlight and twilight, compares four estimates for Fajr and Isha and maps missing events throughout the year.
- **Earth's orbit and the four seasons** connects orbital position to solar declination, daylight and all six times, with a selectable comparison date.
- **The analemma and equation of time** plots solar declination against the difference between apparent and mean solar time and isolates the effect on each prayer time.

### Location and qibla · الموقع والقبلة

- **The difference from the capital**, as on the printed timetables hung in mosques: how many minutes to add to or take from the capital's times to get the chosen place's, for the day, the month and the whole year, with a curve that shows why one fixed number only holds for its month. Under it, the same table for the known cities of the country.
- **A world map** coloured by the part of the day each place is in at a chosen moment, from Fajr to the night, with the point where the Sun is overhead.
- **The qibla direction**, worked out step by step and drawn on a compass, with the moments when the sun or a shadow points to it: on the chosen day, and on the two days a year the sun stands over the Kaaba.

## Printing and exporting

Choose **طباعة وتصدير** beside the daily or monthly timetable. Pick the selected day, any month in the current year or the full year, then choose which times to include. Change the page date first to switch years. Reports include the place, time zone and calculation method. You can hide Hijri dates or opt into including coordinates.

- **Print or save PDF** opens the browser print dialog. Choose A4 or save as PDF. Each month starts on its own page. The marks ⁺¹ and ⁻¹ indicate the following and previous days. The Ramadan timetable defaults to Fajr, Maghrib and fasting duration for the Ramadan dates within the selected Gregorian year.
- **CSV** saves an Arabic spreadsheet for Excel. Comparison and simulation tables also support printing and CSV with the displayed settings.
- **ICS** saves selected events for import into a calendar. Each event uses that day's offset to convert the time to UTC. Missing times appear as dashes in tables and are skipped in the calendar. Check the event count before saving.
- **Save chart** exports PNG or scalable SVG. The Earth orbit scene supports PNG only.

The browser creates files offline. Check the place name and visible chart details before sharing a file.

## Rounding times to the minute

The page shows times rounded to the nearest minute. A displayed time may fall up to 30 seconds before or after the computed moment. To change this, tick **قرّب المواقيت احتياطًا** under the place and date settings.

Precautionary rounding moves the start of each prayer to the next minute. Sunrise moves to the previous minute because it ends the time of Fajr. In the Ramadan timetable Fajr marks the start of fasting, so it moves to the previous minute and Maghrib to the next. Fajr there can therefore fall a minute before Fajr in the monthly table. A time that falls exactly on a minute stays where it is.

The choice applies to the day cards, tables and simulators that show times to the minute, and to printing, CSV and ICS. It is kept in the link and stated on printed timetables. Calculations, differences, durations and charts stay unchanged, and the parts of the night and the Duha window keep the nearest minute. This rounds the minute only. The safety minutes some official timetables use are a separate choice, described next.

## Safety minutes for each time

Some official bodies add fixed minutes to a computed time before publishing it. To do the same, open **دقائق الاحتياط لكل موعد** under the place and date settings and enter a whole number from −30 to 30 for each time. A positive number moves the time later and a negative one earlier. The minutes are added to the computed moment first, then the result is rounded by the chosen rounding.

The minutes apply to the day cards, the monthly table, the fasting section and the Ramadan timetable, and to printing, CSV and ICS for these tables. The night is divided and the Duha window estimated from the times after the minutes are added. Fajr shown for fasting takes the minutes of Fajr unchanged, so moving Fajr later moves the start of fasting with it. The calculation steps, comparisons, simulators and charts keep the astronomical moment without these minutes. The page lists the added minutes next to every table that includes them.

The minutes are kept in the link as `adj`, in the order Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha, for example `adj=2_0_0_0_3_0`. The page knows the steady minutes of eight bodies, listed under [accuracy](#accuracy-against-official-timetables), and adds them only when you press **ضع هذه الدقائق**. For any other body, take them from the timetable you follow, or let the section described next work them out from it.

## Checking against an official timetable

Choose **طابق تقويمًا رسميًا** under the daily cards, or **مطابقة تقويم رسمي** in the navigation bar. Paste the timetable you follow, one line for each day, or open a CSV or text file from your device. The page compares it with its own table for the chosen place under the current method, rounding and safety minutes. What you paste stays in the page. It is not sent anywhere, not saved in the browser and not added to the link. The page carries no official timetable of its own.

Write each time as hours and minutes, such as `5:12`, `17:05`, `5:12 م` or `5:12 PM`, with anything between them: spaces, tabs or the commas of a CSV file. Arabic-Indic digits are read. A dot separates hours from minutes only when no time in the text has a colon. A 12-hour time with no morning or evening marker is taken in the half of the day nearer the page's time. Days count on from **أول يوم في الجدول**, which starts at the first day of the page's month. A line with a full Gregorian date, such as `2026-12-01` or `1/12/2026` with the day before the month, restarts the count from that date. A day number on its own, weekday names and Hijri dates are not read.

The order of the columns comes from a header line that names the times in Arabic or English. Without one, six times in a line are the six daily times in order, five leave out sunrise, and seven start with Imsak, which is ignored. Open **ترتيب الأعمدة** to change the order or leave a column out. A line whose number of times differs from the rest is left out and its number reported. It keeps its day, so the dates after it do not shift. Up to 400 days are read.

Each difference is the timetable's time minus the page's table time, in whole minutes. Positive means the timetable is later than the page. The summary gives, for each time, the days on the same minute, the most common difference and its days, and the lowest and highest difference. Where a time's difference varies by no more than one minute, the page states the safety minutes that cancel the most common difference, added to any already entered, and **طبّق الدقائق المقترحة** enters them. A difference that changes by more cannot be cancelled by fixed minutes: for Fajr and Isha the timetable may use another angle, and for the other times other coordinates or elevation. A difference above 30 minutes points to the column order, the first day or the time zone. The page also says when the other rounding choice would put clearly more times on the same minute.

A suggestion holds for the days you pasted. A difference in angle can look constant within one month and drift with the seasons, so compare a month from another season before relying on it. Select a day in the table to choose it on the page. **طباعة وتصدير** prints the comparison or saves it as CSV, with the summary above the days.

## Reading the next prayer and the countdown

The strip above the day's cards names the next time at the chosen place, counts down to it and says between which two times the present moment falls, for example between Dhuhr and Asr. The clock it shows is the clock of the place, not of the device, so a place in another time zone reads correctly.

The countdown ends at the minute shown on the card, after safety minutes and the rounding choice. Sunrise is counted as a stop of its own, and between Fajr and sunrise the strip says that it ends the time of Fajr. After Isha the next time is the Fajr of the following day. On a night when the clock changes, the time left is the real elapsed time. A time whose sign does not occur, as at high latitudes in summer, is passed over and named under the strip, unless you chose a rule that estimates it.

The countdown runs only when the date on the page is today at the chosen place. For any other date the strip says so, and **مواقيت اليوم** returns to today. At midnight at the place, a page that follows today moves to the new day by itself. A date kept in the link stays, and the strip then says that it is no longer today.

Each second only the text of the strip changes. The timer stops while the tab is hidden and reads the clock again when the tab is shown. There is no sound and no notification.

## Reading night and Duha times

Choose **الليل والضحى** to see Duha on the selected date and the night starting at its sunset. Select the preceding date to see the last third ending at the selected morning's Fajr.

The [night](https://binbaz.org.sa/fatwas/17595/كيفية-تقسيم-الليل-لمعرفة-الثلث-الاخير) runs from sunset to the next day's Fajr under the selected method. The midpoint and the start of the last third fall halfway and two thirds through that elapsed interval. The calculation uses unrounded times and applies the local clock offset at each instant, including on nights when clocks change. If sunset or Fajr is unavailable, the page explains why it cannot divide the night.

The [Duha window](https://binbaz.org.sa/fatwas/14700/وقت-صلاة-الضحى-وقيام-الليل) runs from about 15 minutes after sunrise to 15 minutes before solar noon. This is an educational estimate. The Sun's rate of ascent varies with latitude and season. The window is omitted if sunrise is unavailable or the interval is too short.

## Exploring the celestial dome

Choose **القبة السماوية** under the simulators. The observer stands at the centre of a half-sphere of sky. The gold path is the chosen day, with its six times as points and the part below the horizon dashed down to 20°. The other paths are the two solstices and the equinoxes. Move the clock or select a prayer to place the Sun. Drag the drawing, use the arrow keys or move the two sliders to turn it. Select a row of the table to choose its day.

The Sun's position is given by its altitude and its direction clockwise from true north. The path meets the horizon at 90° minus the latitude, and this angle stays the same all year. What moves is the path itself: towards the north in June and towards the south in December. Positions are geometric and leave out refraction, so the points of sunrise and Maghrib lie about 0.83° below the horizon circle.

## Finding the days when the Sun is overhead

Choose **تعامد الشمس**, then enter a latitude from −89° to 89° or pick a tropic, Makkah or the equator. The Sun passes the zenith when its declination equals the latitude, so it happens twice a year between the tropics and never beyond 23.44°. In Makkah in 2026 it falls on 28 May at 12:18 and on 15 July at 12:27.

The day shown is the one whose noon is nearest to that moment, so the Sun can still stand a few tenths of a degree from the zenith. The shadow is that of an upright pole one metre long at solar noon. It treats the Sun as a point, while the real disk is half a degree wide and blurs the edge of a very short shadow. The last table lists the known cities between the tropics, together with the places nearest to them. The latitude tried here stays out of the link.

## Changing all variables together

Choose **المتغيرات معًا** and move any of the eight controls, or start from one of the two examples. What you leave alone follows the page. The variables are applied in the order of the table, and the share of each is the change in the time after adding it to those before it. The shares add up to the whole difference before rounding.

In Cairo on 21 June 2026, an elevation of 2000 m moves Maghrib 7.5 minutes later, cooling the air from 10 to −10 °C adds 0.2 minutes and lowering the pressure from 1010 to 800 hPa takes back 0.7.

The variables affect one another, so another order gives other shares and the same total. The clock offset of the page's day is held fixed, so changing the date or longitude shows the movement of the Sun alone. Elevation, temperature and pressure move sunrise and sunset, and Isha when it is a fixed interval after Maghrib. In reality pressure falls with elevation, so choose a pressure that suits the height you try. The experiment is not saved to the link.

## Reading the world map

Choose **خريطة العالم**. Colours show the part of the day at every point for the chosen moment and method. The gold disk is where the Sun is overhead. Move the clock, or press **الآن** to return to the present moment. Click the map or use the arrow keys to move the point. The page then shows the Sun's altitude there, the nearest known city and its local time, and a button that opens the times of that city.

The times of a point are given in mean solar time, which depends on longitude alone. The clock of a country can differ from it by an hour or more, and the page does not guess the time zone of a point. A dash marks a time whose sign does not occur there that day. The map is a simplified drawing kept inside the page, so it works offline. Its coasts are accurate to about one degree, small islands are missing and no borders are drawn.

## Exploring latitude and longitude

Choose **الإحداثيات** in the navigation bar and select a prayer. Drag the sliders, click a chart, use the movement buttons or enter a latitude from −89° to +89° and a longitude from −180° to +180°. North and east are positive. **إعادة الضبط** returns both values to the original location.

Each chart shows differences in minutes while keeping the other coordinate at its original value. The table recalculates all six times at the combined location. Try one degree east to see solar noon move about four minutes earlier. Then move north and compare the change in daylight in June and December.

The simulation uses the original location's date, clock offset, calculation method and Asr rule. Longitude follows the shorter direction around the globe. Times across midnight carry a previous-day or next-day label. The test position persists when changing the date or method and resets when selecting another location. Simulated coordinates stay out of the URL.

## Exploring elevation

Select **الارتفاع** and use the slider, presets or an integer height from 0 to 9,000 metres. The initial 1,000 m is an example. Location, date and method stay fixed. The experiment leaves the main timetable and URL untouched. To put a height into the timetable itself, use **ارتفاع المكان** above the day's cards, described under [choosing a place](#choosing-a-place). Select **سطح البحر** to compare at zero height.

The diagram exaggerates height and angle. For an unobstructed sea horizon, the [geometric dip](https://aty.sdsu.edu/explain/atmos_refr/dip.html) in degrees is `arccos(R / (R + h))`, with Earth's radius set to 6,371,000 m. We subtract it from the [standard solar centre altitude at sunrise and sunset](https://aa.usno.navy.mil/faq/RST_defs), approximated here as −0.833°. This model omits local terrain, buildings and changes in refraction. A plateau can have a very different skyline.

Fajr and angle-based Isha keep their angles relative to the horizontal. Dhuhr and Asr stay fixed. An Isha interval measured from Maghrib follows the shifted sunset. The table reports differences from unrounded times in minutes and seconds. The annual chart plots sunrise and Maghrib differences in minutes. Click or use the arrow keys to choose a day. Gaps mean an event is unavailable at one or both heights.

## Exploring atmospheric refraction

Open **الانكسار الجوي** under the simulators. Choose **المرجع** to return to 10 °C and 1010 hPa. Compare cold and hot presets at the same pressure or adjust the sliders from −30 to 50 °C and 800 to 1050 hPa. Each single-factor row holds the other variable at its reference value. The final row recomputes both together. The main timetable and elevation experiment are independent.

At the apparent upper limb crossing we use [34 arcminutes of reference refraction and a solar semidiameter of about 16 arcminutes](https://aa.usno.navy.mil/faq/RST_defs). Apply the [pressure and temperature scaling factor](https://britastro.org/2019/atmospheric-refraction) only to refraction. Compute `R = 34 × (P / 1010) × 283 / (273 + T)` in arcminutes, then solve for the centre crossing `−0.833 − (R − 34) / 60` degrees. This preserves the existing rounded angle at the reference settings.

The annual chart holds the chosen conditions constant. Click or use the arrow keys to pick a date. Gaps indicate an unavailable crossing. The simulation uses no weather service. Actual refraction near the horizon depends on atmospheric layers, so differences displayed in seconds do not imply that level of observational accuracy.

## Exploring high latitudes

Choose **العروض العالية**, try 60° north on 21 June, then compare 70° north in June and December for polar day and night. The experiment keeps longitude, time zone and method fixed. Latitude from −89° to 89° affects this section alone. **مكاني المختار** restores the original latitude. The June and December buttons and annual chart change the date across the page.

When any time is missing at the chosen place during the year, a selector below the daily cards offers a rule that estimates it. It starts with no estimate, and missing times stay dashes. A chosen rule fills them in the cards, month, night, fasting hours, next prayer and exported files. Every estimate carries the mark **≈**, and in calendar files the word **تقديري**. The explanations, charts and simulators stay on the astronomical calculation. The rule is saved in the link and with a favourite place. The simulated latitude is not.

Following [PrayTimes' high-latitude definitions](https://praytimes.org/calculation), subtract a fraction of the elapsed time from yesterday's sunset to today's sunrise from that sunrise for Fajr. For Isha, add a fraction of the interval from today's sunset to tomorrow's sunrise to that sunset. The fraction is one half, one seventh or the prayer's angle divided by 60. Clock changes are accounted for. This interval ends at sunrise, whereas the night in **الليل والضحى** ends at Fajr. Fixed-interval Isha keeps its offset from sunset.

These three rules divide a night between a sunset and a sunrise, so they give nothing on a day without one. The fourth rule, **القياس على خط العرض 45°**, takes the share of the night that Fajr and Isha have on that date at 45° in the same hemisphere. On a day without a sunrise or without a sunset it takes the whole day except Dhuhr from 45° on the same longitude. The latitude 45° was chosen here because every sign occurs there all year. It is not a ruling by a named body, and estimates are a matter of judgement, so ask the authority you follow.

The table includes hypothetical estimates for comparison when astronomical events are available. The annual strips identify available times, missing times with usable night boundaries and times that cannot be estimated by these rules. Fajr and Isha can have different statuses on the same date. Follow the relevant local timetable for worship.

## Exploring the four seasons

Select **الفصول** and press **تشغيل** to play a year. Pause, click the orbit, use the slider and arrow keys or jump to an equinox or solstice. The preview stays local until you choose **اعرض اليوم في الصفحة**. Use **يوم الصفحة** to return to the page date.

Compare the June and December solstices in Cairo and Sydney. Positive differences mean later times and negative ones mean earlier times. Differences use unrounded values. A dash indicates an unavailable event. In years with clock changes, the optional checkbox expresses both dates using the preview day's UTC offset.

[Earth's tilted axis](https://science.nasa.gov/helio-and-you-seasons-on-earth-mars-and-beyond/) keeps approximately the same orientation over a year. The diagram samples local solar noon and projects a circular orbit at an angle. Sizes and distances are illustrative. Seasonal labels follow the selected hemisphere, using northern labels at the equator. Both hemispheres are listed beside the selected date.

The [apparent solar longitude](https://aa.usno.navy.mil/faq/sun_approx) crosses 0°, 90°, 180° and 270° at the four transitions. The simulator assigns the whole local event date to the new season. Approximation can shift a date by a day near midnight. Rendering and calculations require no downloads.

## Reading the analemma

Choose **الأنالِمّا**, press **تشغيل** or select a point on the curve. The slider and arrow keys help choose a day near the crossing. Colours follow the selected hemisphere, with northern seasons at the equator. Jump to either equinox or solstice, or the largest annual sundial lead and lag. The preview stays local until you apply its date to the page.

Each sample is taken at local mean solar noon, unaffected by civil clock changes. The vertical axis shows declination in degrees. The horizontal axis shows the [equation of time](https://aa.usno.navy.mil/faq/eqtime) in minutes, defined as apparent minus mean solar time. The axes use different scales. The orientation of a [photographic analemma](https://science.nasa.gov/image-article/apod-2002-july-9-analemma/) also depends on location and camera direction.

The table uses local civil times. To isolate the equation term, the reference column omits it while holding declination and hour angle fixed at each event. A positive equation of time moves the event earlier, so the displayed shift is negative. Differences use unrounded event values. Fixed-interval Isha inherits Maghrib's shift. The day-to-day change in Dhuhr is shown separately. A dash indicates an unavailable time.

## Exploring twilight

Choose **الشفق** in the navigation bar, then morning or evening. Move the time slider, select an event or try a depression angle from 0° to 22° without changing prayer settings. The table shows differences between successive times before rounding. For fixed-interval Isha, the simulator displays the actual solar altitude at the end of the interval.

The [U.S. Naval Observatory definitions](https://aa.usno.navy.mil/faq/RST_defs) place the morning start and evening end of civil, nautical and astronomical twilight at solar depressions of 6°, 12° and 18° respectively. A dash indicates an unavailable event. Sky colors and the disk below the horizon are illustrative. Actual sky brightness depends on atmospheric conditions.

## Comparing methods

Choose **قارن طرق الحساب** above the prayer cards. The table shows all 16 presets and adds a row for custom angles when selected. The reference defaults to the page's method. You can change the comparison reference independently. Sunrise, Dhuhr, Asr and Maghrib appear once in the footer because the presets share those times for a given place, date and Asr rule.

Choose Fajr or Isha. Positive differences mean later than the reference, negative means earlier. Differences use unrounded times and are displayed to the nearest tenth of a minute. The line breaks when either time is unavailable. Select an angle or interval to isolate the methods sharing that rule, or **الكل** to restore all lines. Click a day or use the arrow keys on the chart to update the table.

## Reading the daily change

In Cairo on 15 January 2026, using the Egyptian method, declination moved Fajr 22.2 seconds earlier and the equation of time moved it 21.6 seconds later. The net change was just 0.6 seconds earlier.

The declination term comes from the change in the prayer's signed hour angle. The equation of time enters with a minus sign. Both terms are added before rounding to tenths of a second. Only the equation of time shifts Dhuhr. Fixed-interval Isha follows Maghrib, with any interval change reported separately. Clock changes are also shown separately. Gaps mean that one or both days lack a time for the selected prayer.

## Reading the earliest sunrise and latest sunset

Choose **أبكر شروق وآخر غروب** in the analysis group. For the chosen place and year, the table lists the days of the earliest and latest sunrise and sunset beside the longest and shortest day. Each row gives the time and how many days the extreme lies before or after the nearest solstice. Select a row to choose its day on the page.

In Cairo in 2026 the longest day is 21 June, yet the earliest sunrise falls on 11 June and the latest sunset on 1 July. The earliest sunset falls on 2 December and the latest sunrise on 10 January, 19 days before the December solstice and 20 days after it.

Near a solstice the length of the day barely changes, while the [equation of time](https://aa.usno.navy.mil/faq/eqtime) still moves solar noon, and sunrise and sunset with it. On 21 December in Cairo the day shortens by 2.5 seconds and noon moves 29.8 seconds later. Each extreme falls on the day the two effects cancel. Around an extreme the time moves only a few seconds a day, so another source may place it a day earlier or later.

The chart plots sunrise, solar noon and sunset around the June or December solstice, in minutes from their values on the solstice day, with the extremes marked. Days are compared after removing clock changes, as on the annual curve, and each time is shown on the clock of its own day. Times follow the rounding choice and leave out the safety minutes. The year is treated as a loop, so an extreme in January is measured from the previous December solstice.

The last table repeats the gaps at latitudes from 10° to 60° in the same hemisphere, at the same longitude and time zone. The farther a place is from the equator, the closer the extremes come to the solstice. Near the equator the length of the day hardly changes, so the equation of time decides and the extremes move to late October, early November and February. Near 66° the Sun stays above or below the horizon for some days around a solstice. The page then lists the missing days and leaves out the extremes that are not reached.

**طباعة وتصدير** above each of the two tables prints it or saves it as CSV for the whole year. The latitude of the chosen place enters the file only when you include coordinates.

## Choosing a place

- Search by name. More than 800 cities, among them most of the world's capitals, are kept inside the page and appear as you type, with no connection, in Arabic or English and with the usual differences in spelling.
- For any other city or village, the search asks the [Open-Meteo geocoding service](https://open-meteo.com/en/docs/geocoding-api), which needs a connection. It sends the typed name and returns the coordinates and the time zone. The place data, there and in the kept list, is from [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Or pick one of 58 well-known cities (21 of them in Egypt), type the coordinates by hand, or use the device's location.
- The calculation method starts from the country's usual one (16 methods, or your own angles) and can be changed. The authorities of Türkiye, Malaysia, Indonesia, the United Arab Emirates, Qatar, Morocco, Algeria and Tunisia add steady minutes to the calculation, and **ضع هذه الدقائق** under the safety minutes enters them for you.
- Latitudes from 89° south to 89° north are accepted.
- **ارتفاع المكان فوق أفقه** moves sunrise earlier and Maghrib later in every table by the dip of the horizon, up to 9,000 metres. It is your height above the horizon you see, as on a summit or a tower over a plain or the sea. A city on a flat plateau counts as zero, however far above the sea it is. It returns to zero when you choose another place.
- **تصحيح التاريخ الهجري** moves the Umm al-Qura calendar by one or two days either way to match the sighting in your country. Ramadan in the fasting timetable moves with it, and so does the longer interval to Isha on Ramadan nights. One correction covers the whole year, so check it at the start of each month.
- Today follows the chosen place's local date. An explicitly selected date stays fixed when switching cities and is saved in the link. Dates range from 1900 to 2200.
- Cards and tables use local clock time. You can hide clock changes on the annual prayer curve alone. Changing places resets this option. Times past midnight carry a next-day label.
- Umm al-Qura sets Isha 90 minutes after Maghrib, extended to [120 minutes on Ramadan nights](https://www.aleqt.com/2011/07/02/article_555122.html). The first night begins at sunset before the first fasting day. Uncheck the option to keep 90 minutes year-round.

Everything except the search for other places runs in the browser with no connection and no server.

## Keeping your choices and favourite places

The page writes nothing to the device until you ask.

- **تذكّر اختياراتي على هذا الجهاز** keeps the place and its height, method, Asr rule, rounding, safety minutes, Hijri correction, estimation rule and view, and restores them the next time the page opens without a link. The date is not kept. Clearing the box erases them.
- **أضف المكان إلى المفضلة** keeps up to 24 places. Each remembers its height, method, Asr rule, rounding, safety minutes, Hijri correction and estimation rule. Select one to return to it, or press × to remove it.

A link that carries choices comes before the kept ones and does not replace them until you change something. Both lists stay in this browser and are not sent anywhere. They include coordinates that you typed or took from the device, and those coordinates still stay out of the link. If the browser blocks storage, the page works as before and says that nothing was saved.

## Running it

Open `index.html` directly in a browser. When copying the project, keep the `css/` and `js/` folders alongside it. No installation, build step or server is required.

To keep the page as one file, take `prayer-times.html` from the [releases](https://github.com/MohamedSalah-13/prayer-times/releases), where it is attached to every release after 1.1.0. It holds the styles and scripts inside it. To make it yourself, run:

```
node build.mjs
```

The file is written to `dist/prayer-times.html`. Pass another path to write it elsewhere.

## Source layout

| Files | Responsibility |
|---|---|
| `index.html`, `css/style.css` | Page structure and styling |
| `js/engine.js`, `js/catalog.js` | Astronomy, calendar calculations, cities and methods |
| `js/places.js` | Places known offline and the search among them |
| `js/night.js` | Night timeline, local dates and Duha window |
| `js/next.js` | The next time at the chosen place, the countdown to it and its timer |
| `js/ui.js`, `js/state.js` | DOM helpers, formatting, selections and URL state |
| `js/calculations.js` | Annual calculations, cached results, rounding of displayed times and safety minutes |
| `js/charts.js`, `js/analysis.js` | Shared plotting tools, annual charts and daily changes |
| `js/extremes.js` | Earliest and latest sunrise and sunset, their distance from the solstices, the chart around a solstice and the latitude table |
| `js/comparison.js` | Comparisons between methods and cities |
| `js/timetable.js`, `js/verify.js` | Reading a pasted timetable and summarising its differences, and the section that shows them |
| `js/storage.js`, `js/favourites.js` | What is kept on the device, favourite places and remembered choices |
| `js/dome.js`, `js/zenith.js` | The celestial dome, and the days when the Sun is overhead |
| `js/combined.js` | All variables together and the share of each |
| `js/land.js`, `js/worldmap.js` | Simplified coasts, and the map of the parts of the day |
| `js/coordinates.js` | Coordinate controls, individual effects and combined times |
| `js/elevation.js` | Horizon diagram, comparison at two heights and annual differences |
| `js/refraction.js` | Light path, temperature and pressure comparisons and annual shifts in seconds |
| `js/latitudes.js` | Missing-time estimates, high-latitude solar path and annual availability |
| `js/orbit.js`, `js/seasons.js` | Globe lighting, orbit, annual playback and prayer-time comparison |
| `js/yearpreview.js`, `js/analemma.js` | Shared annual preview controls, analemma plot, solar clocks and equation effects |
| `js/solar.js`, `js/fasting.js`, `js/qibla.js` | Sun path and shadows, fasting and qibla |
| `js/twilight.js` | Horizon diagram, twilight times and solar depression controls |
| `js/navigation.js` | Simple and full views, group controls, section menus, focus and current section highlighting |
| `js/formats.js`, `js/exports.js`, `js/images.js` | CSV and ICS formatting, date selection, printing and chart downloads |
| `js/app.js` | Controls, search and startup |
| `build.mjs` | Joins the page, styles and scripts into one file |

The browser runs the local classic scripts in the order listed in `index.html` using `defer`. Keep `app.js` last so the features it uses are ready at startup.

Changing the day within a year moves the annual chart markers without rebuilding the curves. Method comparisons calculate Fajr and Isha on demand and reuse matching angles and intervals. City averages only need the selected month's dates.

## Tests

Run all checks with Node.js from the project directory.

```
node check.mjs
```

Each suite can also run on its own, for example `node tests/twilight.test.mjs` for morning and evening twilight. The files suite checks local assets. The other suites cover the engine, daily changes and comparisons. The workflow in `.github/workflows/tests.yml` runs the checks on pushes and pull requests. `.github/workflows/release.yml` runs them again when a release is published, then builds the single file and attaches it.

The offline checks also cover all 58 cities every day of 2026, verify the order of events and reconcile the individual effects with unrounded time differences. They cover date boundaries, clock changes and Ramadan nights, and compare all 16 presets every day of 2028 in Cairo, Makkah and London. No additional packages are required.

Run `node tests/night.test.mjs` to check night and Duha times in all 58 cities throughout 2026, clock changes in Cairo and London, calendar boundaries and missing solar events.

Run `node tests/next.test.mjs` to check the next time and the one before it at fixed moments in Cairo, the date of the place in zones east and west of the device, nights when the clock changes in Cairo and London, missing times at both latitude limits throughout a leap year and 58 cities through the day against an independent list. It also runs the summary with a clock and timers supplied by the test: one text change a second, no timer while the tab is hidden, and the move to the new day at midnight.

Run `node tests/elevation.test.mjs` to check horizon dip, five elevations across all 58 cities, fixed-interval Isha and horizon crossings at both latitude limits throughout a leap year.

Run `node tests/estimates.test.mjs` to check the four estimation rules in the page's tables at 17 latitudes every day of 2026: what the sky gives stays as it is, the times of a day stay in order, and no Isha passes the next Fajr.

Run `node tests/latitudes.test.mjs` to verify estimates across nine latitudes throughout a leap year, including missing night boundaries, clock changes and year transitions.

Run `node tests/seasons.test.mjs` to compare seasonal events with US Naval Observatory tables for [2024](https://aa.usno.navy.mil/calculated/seasons?dst=false&submit=Get+Data&tz=0&tz_label=true&tz_sign=1&year=2024) and [2026](https://aa.usno.navy.mil/calculated/seasons?dst=false&submit=Get+Data&tz=0&tz_label=true&tz_sign=1&year=2026) and check solar positions in 58 cities throughout 2028.

Run `node tests/analemma.test.mjs` to check the sign of the equation term, mean-noon sampling, leap years, clock changes and 58 cities throughout 2028, including fixed-interval Isha and missing events.

Run `node tests/extremes.test.mjs` to check that every extreme in 58 cities during 2026 and 2028 is the true turn of its series and is measured from the nearest solstice, how the extremes pair with the solstices at middle latitudes and near the equator, clock changes, missing sunrise or sunset at both latitude limits and agreement with the peaks and bottoms of the annual curve.

Run `node tests/rounding.test.mjs` to check the precautionary direction of every time in 58 cities during 2026, that a time exactly on a minute stays in place, and that calendar events match the displayed minute.

Run `node tests/adjustments.test.mjs` to check that safety minutes are read from the link and invalid values refused, that every time in 58 cities during 2026 moves by exactly the minutes entered under both kinds of rounding, and their effect on night fractions, the Duha window and calendar events.

Run `node tests/exports.test.mjs` to check Arabic CSV, table headers of two rows and grouped tables, Ramadan dates, leap years and calendar events across clock changes, missing times and midnight boundaries.

Run `node tests/verify.test.mjs` to check reading pasted timetables in several notations, dates and column orders, the differences and their summary, that every day of 2026 in 58 cities written in four notations reads back with no difference, and that a timetable written with other rounding and safety minutes shows exactly those minutes.

Run `node tests/refraction.test.mjs` to check reference agreement, shift directions and solar altitudes in 58 cities, plus disappearing and returning horizon crossings at both latitude limits in a leap year.

Run `node tests/dome.test.mjs` to check that the drawing of the dome keeps lengths and angles from every side, and the directions of sunrise and sunset in 58 cities against the sunrise equation.

Run `node tests/zenith.test.mjs` to check the days when the Sun is overhead at latitudes between the tropics, the known dates for the Kaaba from 2024 to 2028, and that they never occur beyond the tropics.

Run `node tests/combined.test.mjs` to check in 58 cities that the shares add up to the whole difference in two different orders, and that each variable alone agrees with its own simulator.

Run `node tests/worldmap.test.mjs` to check the point where the Sun is overhead, the part of the day at 58 cities against the page's own times, and the drawn land against the cities and open sea.

Run `node tests/storage.test.mjs` to check what is kept on the device: nothing before you ask, links before kept choices, typed coordinates out of the link, favourites, and damaged or blocked storage.

Run `node tests/place.test.mjs` to check the height of the place, the Hijri correction, every place in the offline list and the search among them.

Run `node tests/official.test.mjs` to compare the calculation with the timetables of official bodies, described under [accuracy](#accuracy-against-official-timetables).

Run `node tests/page.test.mjs` to run the page itself with all its scripts. `tests/dom.mjs` stands in for the browser without any package. The suite draws every chart in four places up to 89° south, moves every simulator control from end to end, presses the buttons, prints and saves every table, saves every drawing as an image, and searches with and without a connection. Any missing number that reaches a drawing or a text fails it. It does not see the layout or the colours, so those still need a look in a browser.

Run `node tests/build.test.mjs` to check that the single file holds every script in order with nothing left to load.

## Accuracy against official timetables

The calculation was compared on 21 December 2026 with a sample of the figures that these bodies publish. The figures and their sources are kept in `tests/official.json`.

| Body | Sample | Difference from the page |
|---|---|---|
| [Egyptian General Survey Authority](https://www.esa.gov.eg/praytimes.aspx) | 38 cities on 21 December 2026 | 99% of times within a minute, the farthest 1.6 minutes in Kharga |
| [Diyanet, Türkiye](https://namazvakitleri.diyanet.gov.tr/tr-TR/9206/ankara-icin-namaz-vakti) | Ankara, 26 days of 2026 | It adds steady minutes: sunrise −7, Dhuhr +5, Asr +4, Maghrib +7. After them, 93% within a minute, the farthest 1.7 |
| [JAKIM, Malaysia](https://www.e-solat.gov.my/) | Kuala Lumpur, 26 days of 2026 | It adds Fajr +2, sunrise −1, Dhuhr +3, Asr, Maghrib and Isha +2. After them, 94% within a minute, the farthest 1.2 |
| [MUIS, Singapore](https://data.gov.sg/datasets/d_d441e7242e78efc566024dd5b0d9829c/view) | 26 days of 2026 | 66% within a minute, the farthest 2.5 minutes |
| [Ministry of Religious Affairs, Brunei](https://www.mora.gov.bn/) | 3 days of December 2026 | All within a minute |
| [Umm al-Qura Calendar, Saudi Arabia](https://ummulqura.org.sa/en/prayer-times) | Makkah and Riyadh, 26 days of 2026 each | 93% within a minute, the farthest 1.7. Isha is 90 minutes after Maghrib, and 120 in Ramadan |
| [Permanent timetable of Karachi](https://cdn.banuri.edu.pk/banuri-panel/cdn/pdf/2020/04/20200427120241_2430.pdf), endorsed by Jamia Uloom-ul-Islamia | 26 days of the year | 92% within a minute, the farthest 1.3 |
| [Awqaf, United Arab Emirates](https://www.awqaf.gov.ae/prayer-times) | Dubai, 26 days of 2026 | It adds sunrise −4, Dhuhr +3, Asr +1, Maghrib +3. After them, all within a minute |
| [Ministry of Awqaf, Qatar](https://www.islam.gov.qa/) | Doha, 26 days of 2026 | It adds Fajr −1, Maghrib and Isha +2. After them, 97% within a minute, the farthest 1.3 |
| [Ministry of Habous, Morocco](https://www.habous.gov.ma/) | Rabat, 12 days from October to December 2026 | It adds sunrise −3, Dhuhr +5, Maghrib +4. After them, all within a minute |
| [Ministry of Religious Affairs, Algeria](https://marw.gov.dz/media/calendrier/1448/Alger.pdf) | Algiers, 26 days from June 2026 to June 2027 | It adds Maghrib +3. After it, 95% within a minute, the farthest 1.1 |
| [National Institute of Meteorology, Tunisia](https://www.meteo.tn/fr/heures-prieres) | Tunis, 26 days of 2026, without sunrise, which it does not give | It adds Dhuhr +7, Maghrib +2. After them, 96% within a minute, the farthest 1.2 |
| [Ministry of Religious Affairs, Indonesia](https://bimasislam.kemenag.go.id/jadwal-sholat) | Central Jakarta, 26 days of 2026 | It adds Fajr +3, sunrise −3, Dhuhr +4, Asr, Maghrib and Isha +3. After them, 99% within a minute, the farthest 1.0 |

Cairo was also compared on five days from December 2025 to May 2026 with the times printed by Al-Ahram, which names no source for them, and all were within a minute.

The minutes of a body were measured in the city named, and other cities can differ. In Morocco sunrise and Maghrib move further in higher towns: by about 7 minutes in Beni Mellal and Ouarzazate, from October to December 2026.

Four methods have not been compared with an official timetable. The Muslim World League refers readers to its phone application, and no timetable was found from ISNA or from the French federation whose 12° the page uses. The site of the Kuwaiti ministry of Awqaf did not answer. In France, the [Grande Mosquée de Paris](https://www.grandemosqueedeparis.fr/horaire-des-prieres-paris) follows another rule: in December 2026 its Fajr is about 23 minutes before the page's 12° and its Isha about 13 minutes after.

## Limits to know about

- Results can differ by a minute or two from a country's official timetable, because official bodies add safety minutes and round in their own way, and the page adds such minutes only when you ask. The official timetable of your country remains the reference for worship.
- The comparison above is a sample of places and days, not proof for every place and year. The check inside the page measures only the timetable you paste, and a match on the pasted days does not show a match for the rest of the year.
- The clock of a place comes from the time zone tables of the browser. The page corrects old tables for the changes of 2026 in Morocco, four parts of Canada and Cuba. A country that changes its clock later is an hour off until the browser is updated.
- The countdown to the next prayer reads the clock of the device, so it is wrong by as much as that clock is. The page gives no sound or notification when a time arrives.
- In summer the Sun may never reach the Fajr or Isha angle, and near the poles it may not rise or set for months. The page then shows a dash or, if you choose a rule, an estimate marked **≈**.
- If the browser lacks the Umm al-Qura calendar, the page shows a notice for this method, keeps the 90-minute interval and hides the Ramadan timetable.
- Ramadan is placed by the Umm al-Qura calendar as the browser knows it. The real start can be a day earlier or later, by the sighting of the moon in each country, and the correction you enter is one number for all months.
- The qibla is given from true north. A compass reads from magnetic north, which is a few degrees off, differently in each place.
- The world map is drawn by hand to about one degree. It is not a source for coasts or borders, and the times of a point on it are not in the clock of its country.
- The height of the place assumes an open horizon at sea level around it. Mountains and buildings that hide the Sun are not taken into account.
- Names in the offline list were written for this page and can differ from the spelling you know. The coordinates point to the middle of a city, so its edges can differ by a fraction of a minute.

## License

The code is free software under the [GNU General Public License, version 3 or later](LICENSE).
