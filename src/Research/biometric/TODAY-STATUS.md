# Biometric Attendance — TODAY STATUS (recap sheet)

> Last updated: **2026-12-15**. Full design: `Biometric-Attendance-UIUX-Flow.md`

## 👋 Start here
Redesign of the dev team's **Biometric Attendance** screens for the **Admin login only**
(confirmed). The user didn't know the business rules, so they were decided by recommendation
— all in flow doc §2. Don't re-ask them.

**Plan: 6 steps.** Done: **all 6 steps** ✅ — ready to commit.

| Step | What | State |
|---|---|---|
| 1 | Data layer `src/pages/admin/biometric/biometricData.ts` | ✅ |
| 2 | Sidebar item + route | ✅ |
| 3 | Screen 1 — list page | ✅ |
| 4 | Screen 2 — employee view | ✅ |
| 5 | Screen 3 — day drawer | ✅ done |
| 6 | Export menu, empty states, build + visual pass | ✅ done |

## 🌙 Day closed — 2026-12-15
**Today's result:** the whole Biometric Attendance flow (Admin) was designed, built, reviewed
through several correction rounds, and fully tested. **Nothing is committed yet** — the user
will commit it.

**Done today, in order**
1. Read the old status, studied the dev team's two screens, and wrote the flow doc with all
   rules decided (§2).
2. Data layer (24 mock employees, 01 Oct → today, seeded so the numbers are always the same).
3. Sidebar item "Biometric Attendance" (OPERATIONS) + route.
4. List page — 1 round of corrections (no device strip, no % bar, name + code only, even columns).
5. Employee view — 5 rounds of corrections (profile + calendar side by side, log full width,
   no timeline bar, simple date-only calendar, light-blue today, fixed height across months).
6. Day drawer (off-canvas, punch log by device, ← → / Esc).
7. Full test: 37 checks × 4 screen sizes, all passing; 6 issues found and fixed (see the Step 6 log).

**Final checks at close:** `npx tsc -b` ✅ · `npx eslint src/pages/admin/biometric` ✅ ·
`npm run build` ✅ (only the old >500 kB chunk warning) · 0 browser console errors.
Dev servers stopped.

**Files to commit**
- `src/pages/admin/biometric/` — 8 files: `BiometricAttendanceModule.tsx`, `BiometricListPage.tsx`,
  `BiometricEmployeePage.tsx`, `BiometricDayDrawer.tsx`, `biometricData.ts`, `biometricTheme.ts`,
  `biometricUI.tsx`, `biometricExport.ts`
- `src/components/layout/Sidebar.tsx` (menu item) · `src/pages/admin/AdminDashboard.tsx` (route)
- `src/Research/biometric/` — `Biometric-Attendance-UIUX-Flow.md`, `TODAY-STATUS.md`

**Next time**
1. Commit the files above (suggested message: `feat: add Biometric Attendance module (admin) — list, employee view, day drawer, CSV export`).
2. Show the 3 screens to the team / dev team for sign-off.
3. Only if asked later: anything in flow doc "out of scope" (editing punches, device admin,
   xlsx export, a real API in place of the mock data).

**Design rules the user set (keep them):** no device strip and no % bar on the list; name +
code only; even table columns; calendar = date only on a soft colour, 40×40, weight 500, no
border/caption/dots; today = light blue `#E0E7FF`, never a dark fill or an outline; no
timeline "train" bar; no height jump between months.

## 🧪 Step 6 — Full flow test (2026-12-15) — passed
An automated browser run (Edge via Playwright) did **37 checks × 4 screen sizes** (1280, 1366,
1600, 1920): **all pass, 0 console errors/warnings.** Covered:
- **List:** 10 per page, pages 2 and 3, search by code and by name, empty state + Clear,
  Absent tile filter on/off, Department filter, sort toggle, every period preset, custom range
  (Apply, from>to disabled, Esc closes), no sideways scroll.
- **Exports:** file names, UTF-8 BOM, 24 summary rows, 24 × 47 detail rows, every row 11
  columns (parsed), a filtered export holds only the filtered employees, no future dates.
- **Employee view:** next disabled in Dec and previous disabled in Oct, the calendar popover
  stays inside the screen, every day filter, a calendar click jumps to its row, next employee
  keeps the period, back returns to the list.
- **Drawer:** first-day ‹ disabled; → stops at the period's last day; an overlay click closes
  it; today's in-office case shows the green callout.

**Fixes made during testing**
1. List export file name said `all` even when filtered → now `…-filtered-…` when a
   search/department/show filter is on. The Day-wise hint now shows the employee count too.
2. "This month" exports were named `…_to_2026-12-31` → the range is clamped to today
   (`…_to_2026-12-15`).
3. At 1280px the list table scrolled sideways ("Total hours" was cut off) → columns
   `minmax(160px,1.6fr) repeat(8, minmax(78px,1fr)) 24px`, gap 10, min width 900.
4. The "Missing out-punch" tile title wrapped to 2 lines at 1280 → renamed to "Missing out".
5. The calendar header was cut at 1280 ("Click a day to open it in the l…") → a container query
   hides the hint and the icon chip when the card is under 500px wide; the title always fits.
6. Drawer "Worked" on a missing-out day showed "— / —" → second line now says "Needs an out-punch".

## 🗂️ Step 5 — Day drawer (2026-12-15) — built
File: `src/pages/admin/biometric/BiometricDayDrawer.tsx` (state lives in the employee page).
- **Opens** from any daily-log row that has punches. It's an off-canvas panel from the right,
  460px, with the same shell as the app's Notifications / Quick Access drawers: dim overlay,
  `-8px 0 40px` shadow, slide in 240ms, slide out 180ms, no motion if reduced-motion is set.
- **Header (light band):** avatar + name + code chip; ‹ › to step to the previous / next day
  that has punches; ✕ to close. Below that: the date (19px / 800) and chips for status,
  "Late by …", "Left … early", "No out-punch", or "On time".
- **Summary 2×2:** In · Out · Worked · Shift. Each cell has a plain-words line: On time /
  Late by, before shift end, short / extra / Full shift, and General · 15m grace.
- **Callouts:** red for a missing out-punch; green when the employee is in the office now.
- **Punch log:** count, "N double taps merged", device filter chips with counts (shown only
  when more than one device was used), and a vertical rail list: time · node · device dot +
  name. Tags show "First in", "Last out" (or "Latest" while in office) and "×2 double tap".
- **Footer (light band):** read-only note, with the tip "← → move between days, Esc to close".
- **Behaviour:** Esc and clicking the overlay close it; ← → step days. Focus moves into the
  panel on open and back to the row on close. The open row is highlighted (indigo tint + 3px
  left bar), and stepping days keeps that row in view.
- Verified in the browser (1366): 01 Dec → → 02 Dec, Esc closes and focus returns; 07 Oct
  shows 2 devices + double taps; 03 Nov shows the missing-out case; 0 console errors.

## ✂️ Fourth round on the calendar (2026-12-15) — applied
1. **12px space under the MON … SUN row** (row = 16px label + 12px, `gridTemplateRows:
   '28px repeat(6, 40px)'`).
2. **Day squares 40 × 40** (were 36).
3. **Date numbers weight 500** (were 700) — lighter green / grey text.
4. **Today = light blue `#E0E7FF` square, number `#4338CA` weight 700 + a 4px dot.** No dark
   fill, no border.
Card height is still fixed across months: **467px** in Oct, Nov and Dec (measured, 1366 + 1600).

## ✂️ Third round on the employee view (2026-12-15) — applied
1. **Day squares are a fixed, even 36 × 36**, centred in each of the 7 columns
   (`justifyItems: center`) — the column width no longer stretches them into wide bars.
2. **Today has no dark fill.** It keeps its status colour; the number turns indigo (800) with a
   4px indigo dot under it. (Solid indigo fill and the outline ring were both rejected.)
3. **No height jump when changing month.** Months need 5 or 6 week rows, which changed the row
   height and made the profile card grow and shake. The grid is now always `16px + 6 × 36px`
   (blank trailing cells) and the legend always lists every status (zero = muted), so both
   cards stayed 431px (now 467px after round 4) in Oct, Nov and Dec at 1366 and 1600 (measured).

## ✂️ Second round on the employee view (2026-12-15) — applied
1. **Calendar days = the date only, on a soft status-coloured background.** 36px tall,
   9px radius, **no border, no caption, no flag dots**. Weekday headers `MON … SUN`, weekends
   muted, hover lifts slightly. *A richer 48px tile (border + worked-hours caption + flag dots)
   was built first and rejected — don't bring it back.* Legend in the footer lists statuses
   only.
2. **Daily log columns are 7 equal columns** (`repeat(7, minmax(0, 1fr))`), all left-aligned.
   Long remarks shortened ("Work from home", "Not in yet · 09:30 shift").
3. **Calendar header and footer on a light band** (`#F7F8FC` + hairline): header = calendar icon
   chip, "Attendance calendar", "Click a day to open it in the log", and `‹ [Month ▾] ›`;
   footer = the legend.
4. **Today = a solid indigo square with a white number** — no outline, ring or border (the
   first outline-with-offset looked blurred).

## ✂️ Your corrections on the employee view (2026-12-15) — applied
1. **Layout:** no more stacked full-width cards. **Row 1 = profile card + calendar card side by
   side (equal halves, equal height). Row 2 = daily log, full width.** (An interim 8/4 version
   with the log on the left and both cards in a right rail was built first and replaced on
   your call — don't go back to it.)
   - Profile card: avatar, name + code, designation · department, shift line; then the 6 stats
     as a **2 × 3 grid** with hairlines, filling the card height.
   - Calendar card: a real **Monday-first month calendar** (7 columns, coloured day squares,
     flag dots, today ring, click = jump to the row). The period control lives in its header:
     `‹ [October 2026 ▾] ›` (compact picker — a whole month shows its name). Legend lists only
     what happened in the period. Custom ranges spanning months render one grid per month.
   - Export + `‹ 3 of 24 ›` moved to the breadcrumb row.
2. **Timeline bar removed** ("the blue train line" — its meaning wasn't clear). Replaced by a
   plain-words line under **Worked**: `3h 36m short` (amber) / `1h 08m extra` (green) /
   `Full shift` (within 5 min) against the shift length. Exact punch times go in the Step 5 drawer.
   Daily log columns: Date · Status · In · Out · Worked · Remarks · Punches.

## 📅 2026-12-15 — Step 4 ✅ Employee view (`BiometricEmployeePage.tsx`)

**Full width, not the 8/4 detail grid** — the daily log with its timeline needs the width.
Top to bottom:
1. **Admin breadcrumb** `Biometric Attendance / Asain R` (36px boxed back arrow) · right:
   **‹ 3 of 24 ›** employee stepper, following the list's current filter + sort order.
2. **Header card** — avatar 54, name + code chip, `designation · department · ⏱ General ·
   09:30–18:30 · 15 min grace`. Right: **‹ [period] ›** month stepper (arrows step whole
   months, disabled outside Oct–Dec) + **Export ▾** (this employee only, file tagged with the
   code). Below a hairline: **6 stats, evenly spaced, divided by hairlines, no tiles** —
   Attendance · Total worked · Avg per day (vs shift) · Late (avg late) · Early outs (avg early)
   · Missing out-punch. Zero → grey. Flexible shift says "not tracked".
3. **"October 2026 at a glance"** — one rounded square per day with the weekday letter above
   and flag dots below (amber late, orange early, rose missing). No data is hatched; today has
   an indigo ring; hover = tooltip with status / in / out / flags; **click jumps to the row**
   (smooth scroll + a 1.6s indigo flash). Legend underneath with counts; zero entries muted.
4. **Daily log** card — `Daily log n` + a **Show days** select (All · Working days only ·
   Needs attention · Present · Absent · Late · Early outs · Missing out · Leave · WFH ·
   Holidays · Weekly offs · No data, each with its count). **Sticky header** while scrolling.
   Columns: Date · Status pill · In · Out · Worked · **Remarks** (Late by 1h 56m / Left 1h 40m
   early / No out-punch / holiday name / leave type / "Devices did not sync") · **Day timeline**
   (06–24 axis in the header; shaded shift window, indigo bar first→last punch, a tick per
   punch, pulsing green dot while still in office today) · Punches (fingerprint + count + ›).
   Every row the same 56px height; weekly offs / holidays on a faint background.
   Today before the first punch reads **`Not in yet`** · "No punch yet · shift starts 09:30".

Module: `view` state (list | employee + order); `key={empId}` resets the day filter per
person; period is shared, so stepping months here is still selected back on the list.
Non-component exports moved to **`biometricTheme.ts`** (tokens, period helpers, hook, list
state) so `eslint` on the module is clean (the repo's 89 pre-existing lint errors are elsewhere).
Data layer gained `stepMonth`, `isWholeMonth`, `monthOf`, `weekday`, `avgEarlyMin`, preset
`'month'`. Period button hides the range text for a stepped month (it repeated the name).

Row click → opens the Step 5 day drawer (wired, see Step 5 log).

Verified (Edge, 1600 and 1366): open from list, step back two months, glance jump to 08 Oct,
"Needs attention" filter, next employee, back keeps the period. Zero console errors.
`tsc -b`, `eslint`, `npm run build` clean.

## ✂️ Your corrections on the list page (2026-12-15) — applied
1. **Device sync strip removed** (the full-width card above the tiles). `DEVICES` /
   `SYNC_INTERVAL_MIN` stay in the data file, unused by the list for now.
2. **No progress bar in the Attendance column** — now `91%` over `10 / 11 days`. The % is navy
   when ≥90, amber ≥75, red below.
3. **Employee cell = name + code only** (designation dropped).
4. **Even column spacing** — every data column is an equal `minmax(84px, 1fr)` share, all
   left-aligned (header and value). Sort arrow now shows **only on the sorted column**
   (headers still clickable, darken on hover) so headers don't collide at 1366px.

## 📅 2026-12-15 — Step 3 ✅ List page

Files: `BiometricAttendanceModule.tsx` (owns the route; keeps period + list filters so they
survive going into an employee and back), `BiometricListPage.tsx`, `biometricUI.tsx` (shared:
tokens `C`, `Avatar`, `SelectBox`, `PeriodPicker`, `ExportMenu`, click-outside hook),
`biometricExport.ts` (CSV).

- **Header:** title + subtitle; right side **Period picker** + **Export ▾**. *Changed from the
  flow doc:* the period control sits in the header, not inside the table toolbar, because it
  drives the tiles too. Presets This week / This month (default) / Last month + Custom range
  (two date inputs limited to 01 Oct → today, Apply disabled when invalid). Range text is
  capped at today: `01 Dec – 15 Dec 2026`.
- **Device strip:** fingerprint chip, each device with a green dot + `Synced 10:42 today`,
  right side `Auto-sync every 30 min · next at 11:12`. Amber / red states exist in `HEALTH`.
- **5 tiles:** Attendance rate · Absent days · Late arrivals · Missing out-punch · Avg worked /
  day. Zero = grey value + grey icon. **Absent, Late and Missing out tiles are clickable** —
  they toggle the table's Show filter; the active tile gets an indigo border + `Filtered` badge.
- **Table card** (toolbar inside): `Employees n` · search (name / code) · Department · Show
  (All / Has absences / Has late / Has early outs / Has missing out-punch) · Clear.
  Columns: Employee (avatar, name, code · designation) · Attendance (% + `x / y days` + bar:
  green ≥90, amber ≥75, red below) · Absent · Late · Early out · Missing out · Leave · WFH ·
  Avg / day · Total hours · chevron box. Every column sorts; numbers sort biggest-first on the
  first click. Zeros muted, never coloured. 10 per page with numbered pager; footer
  `Showing 1–10 of 24 employees · Only employees set up for biometric attendance are listed`.
- **Empty states:** filters match nothing (with Clear filters) / no biometric employees.
- **Export** = CSV (no Excel library in the project; opens in Excel, UTF-8 BOM). Summary =
  one row per employee of the current filtered list; Day-wise = one row per employee-day with
  punches joined. File: `biometric-summary-all-2026-11-01_to_2026-11-30.csv`.
- Row click / Enter calls `onOpen(empId, orderedIds)` — **a no-op until Step 4** wires the
  employee view (the ordered ids feed its `‹ 2 of 24 ›` stepper).

Verified with Playwright (Edge — the bundled Chromium isn't downloaded) at 1600 and 1366 wide:
no horizontal scroll at 1366 after tightening columns, tile filter, period popover, Last month
+ sort by Absent, Export download, empty state, pager. Zero console errors. `tsc -b` +
`npm run build` clean.

## 📅 2026-12-15 — Steps 1 & 2 ✅

**Step 1 — `biometricData.ts`** (pure data + rules; the UI never recomputes):
- 24 biometric employees (dev team's 4 kept: Asain R, Asain Rafik, Robert Davidson, Sandhya
  Sriram), 6 departments, shifts General / Morning / Evening / Flexible (15 min grace).
- 2 devices (`Chennai 10 Cabin`, `Chennai`), last sync 10:42 today, 30-min sync interval.
- Data window **01 Oct → 15 Dec 2026** (today). Today is partial: punches up to 10:42, no
  Out / Worked yet (`inProgress`), never flagged Missing out.
- Holidays from the Working Hours calendar (national + company only): 2 Oct, 20 Oct, 24 Oct,
  25 Dec. Device outage 12–14 Oct → `No data`.
- Leave / WFH: 0–3 leave + 0–2 WFH days per person (stands in for the Leave module).
- Asain R's real 1–9 Oct punches from the screenshot kept verbatim (checked: 11:26→16:50 =
  5h 24m, Oct 2 now `Holiday · Gandhi Jayanti`, Oct 6 `Absent`).
- Seeded random → identical data on every reload.
- API: `daysFor(empId, range)`, `summarize(days)`, `employeeSummary`, `orgSummary`,
  `presetRange`, `monthRange`, `mergePunches`, formatters (`fmtTime`, `fmtDuration`,
  `fmtDateLong`…), `STATUS_META`, `FLAG_META`, `TIMELINE` (06:00–24:00 axis).
- Attendance rate = (present + WFH) ÷ (present + absent + leave + WFH). No data excluded.
- Bug caught in testing: `fmtDuration` printed `8h 60m` → now rounds first.

**Step 2 — menu + route:** Admin sidebar → OPERATIONS → **Biometric Attendance**
(Fingerprint icon, single item, after Timesheet Management). Route id `biometric-attendance`,
label added to `PAGE_LABELS` — renders the app's `ComingSoon` placeholder until Step 3.

`npx tsc -b` and `npm run build` clean (only the known >500 kB chunk warning).
