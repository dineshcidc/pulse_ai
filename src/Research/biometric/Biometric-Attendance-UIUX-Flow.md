# Biometric Attendance — UI/UX Flow (Admin only)

> Redesign of the dev team's **Biometric Attendance** screens (list + employee view).
> Status: **IDEA / FLOW — not built yet.** Agree this doc first, then build.
> Scope confirmed 2026-12-15: **Admin / HR login only.** No Manager or Employee views.
> Open questions the user couldn't answer were decided by recommendation — see §2.

---

## 1. What the current (dev-team) screens do — and why they fail

**Flow today:** Sidebar → Biometric Attendance → **List** (all employees for a date range) → click a row → **Employee view** (day-by-day for a month).

| # | Problem | Where |
|---|---|---|
| 1 | **Punches column** prints every raw punch as a chip — 20–30 per day — so ONE month is ~2,600px of scroll. | View |
| 2 | **Status and flags are mixed up** — "Late" and "No out-punch" are counted like statuses, but a day can be *Present AND Late*. | Both |
| 3 | **"No device data" days are counted nowhere** (16 of Asain R's 31 October days). | Both |
| 4 | **List and view disagree** — list says Not in office 0, view shows Oct 6 Not in office. | Both |
| 5 | **Late / Early out never computed** (login 11:33 shows "—"): no shift is applied. | View |
| 6 | **No holidays** — Oct 2 (Gandhi Jayanti) shows "No device data". | View |
| 7 | **Duplicate punches** (same minute, same device — double taps) listed separately. | View |
| 8 | **"Weekly Off 80"** is the biggest number on the list page and means nothing (4 people × 20). | List |
| 9 | List table is **mostly zero columns**; no avatar, department, designation or shift. | List |
| 10 | 8 cramped tiles, "Total hours" wraps; zeros painted red/orange look like alarms. | View |
| 11 | Back arrow + "All employees" link do the same job; mixed date formats (`01-10-2026` vs `Thu, 01 Oct 2026`). | Both |
| 12 | No sort, no pagination, no device / sync health anywhere. | List |

What the data actually is (worked out from the screenshots):
- **Login = first punch, Logout = last punch, Worked = last − first** (11:26→16:50 = 5h 24m ✓).
- Punches carry **no IN/OUT direction** — every one is `PUNCH`, from **2 devices**: `Chennai 10 Cabin` and `Chennai`.

---

## 2. Decisions (recommended — user said "use your best recommendation")

| Question | Decision | Why |
|---|---|---|
| Who uses it | **Admin / HR only** (confirmed) | — |
| Who appears | Only employees whose profile has **Attendance Recording = Biometric** (field already on Add Employee) | The list should never show people who can't punch. |
| Shift rules | Use the employee's **Shift** from their profile (field already exists). Mock timings: **General 09:30–18:30**, Morning 07:00–16:00, Evening 14:00–23:00, Night 22:00–07:00, Flexible = no fixed start. **Grace 15 min.** | Late / Early-out become real instead of always "—". Flexible-shift people are never marked late. |
| Late | First punch **after shift start + grace** → `Late by Xm` | — |
| Early out | Last punch **before shift end** → `Early by Xm` | — |
| Worked hours | **Keep first → last punch.** Expected = shift length (9h). Show a thin bar of worked vs expected. | Punches have no IN/OUT direction, so break deduction can't be computed honestly. |
| Missing out-punch | Day with **exactly one punch** → flag, worked = `—` | The only reliable signal we have. |
| Not in office vs No device data | **Absent** = working day, devices synced, *no punch from this person*. **No data** = the device didn't sync for that day. | They are different problems: one is the employee, one is the machine. Rename both to plain words. |
| Leave / WFH / Holiday | Pulled from **Leave module** (approved leave & WFH) and the **Working Hours → Holiday Calendar**. These override "Absent / No data". | Stops a holiday or approved leave looking like an absence. |
| Actions | **Read-only + Export.** No editing of punches in v1. Corrections keep coming through the manager's existing *Team Attendance Request* flow. | Biometric data is a record from a machine; editing it here would break trust. |
| Export | One **Export** button → menu: **Summary (.xlsx)** — one row per employee · **Day-wise detail (.xlsx)** — one row per employee per day, punches joined in one cell. | Covers both payroll-style and audit-style needs. |
| Date format | Everywhere: `01 Oct 2026` / `Thu, 01 Oct`. Times 24h `09:42`. | One format, no `DD-MM` ambiguity. |

### Day model — ONE status per day + any number of flags

**Status** (exactly one, in this priority order):
1. **Holiday** — on the holiday calendar
2. **On Leave** — approved leave
3. **WFH** — approved work-from-home
4. **Weekly off** — Sat/Sun (from the work-week setting)
5. **Present** — at least one punch
6. **Absent** — working day, device synced, no punch
7. **No data** — device didn't sync that day
8. *(Upcoming — future dates in a range are shown greyed, not counted)*

**Flags** (only on Present days, can stack): **Late** · **Early out** · **Missing out-punch**.

This single change fixes problems #2, #3, #4 and #6.

---

## 3. Navigation

```
Admin sidebar
 OPERATIONS
  ├─ Leave Management
  ├─ Timesheet Management
  └─ Biometric Attendance   ← NEW, single item (no children), Fingerprint icon
```
Route ids: `biometric-attendance` (list) → employee view inside the same module.

```
LIST  ──click row──▶  EMPLOYEE VIEW  ──click a day──▶  DAY DRAWER (punch detail)
  ▲                      │  ‹ prev / next employee ›
  └──── breadcrumb ──────┘
```

---

## 4. Screen B-1 — Biometric Attendance (list)

**Top to bottom:**

1. **Page heading** — `Biometric Attendance` + subtitle *"Login, logout and punch records synced from the biometric devices."* Right side: **Period picker** (presets + custom range — it lives here, not in the table toolbar, because it drives the tiles too) and **Export ▾** (CSV).

2. ~~Device sync strip~~ — **removed on review (2026-12-15)**; no full-width card above the tiles.

3. **5 summary tiles** for the selected range (replaces the 6 old ones; *Weekly off is gone*):
   | Tile | Value | Sub-line |
   |---|---|---|
   | Attendance rate | `86%` | present ÷ working days |
   | Absent days | `7` | across N employees |
   | Late arrivals | `12` | avg 24m late |
   | Missing out-punch | `3` | needs follow-up |
   | Avg worked / day | `7h 48m` | vs 9h shift |
   Zero values render muted grey, never red. Colour only when there is something to look at.

4. **Table card** — toolbar **inside** the card (house rule):
   - Search (name / code) · **Department** filter · **Show** filter (`All` · `Has absences` · `Has late` · `Has early outs` · `Has missing out-punch`). The Absent / Late / Missing tiles toggle the same filter.
   - **Columns** (sortable):
     | Employee | Attendance | Absent | Late | Missing out | Leave / WFH | Avg / day | Total hours | › |
     |---|---|---|---|---|---|---|---|---|
     | avatar · name · code · designation | `18 / 21` + mini progress bar | `1` | `3` | `0` | `2 / 1` | `7h 52m` | `141h 36m` | chevron |
   - Zeros shown as muted `0`; non-zero Absent red, Late amber, Missing out rose.
   - Pagination 10 / page, row count `Showing 1–10 of 24 employees`.
   - Whole row clickable → B-2 for that employee **with the same range carried over**.
   - Empty state: no biometric employees · no matches for filters.

---

## 5. Screen B-2 — Employee attendance (view) — as built after review

1. **Breadcrumb row** — admin breadcrumb `Biometric Attendance / Asain R`; right: **Export ▾**
   (this employee) and **‹ 3 of 24 ›** employee stepper (follows the list's filter + sort).
2. **Row 1, two equal cards side by side:**
   - **Profile card** — avatar, name + code, designation · department, shift
     (`General · 09:30–18:30 · 15m grace`), then 6 stats in a 2 × 3 grid: Attendance · Total
     worked · Avg per day (vs shift) · Late arrivals · Early outs · Missing out.
   - **Calendar card** — `‹ [October 2026 ▾] ›` period control on top, Monday-first month
     calendar with status-coloured days, flag dots, today ring; click a day to jump to its row;
     legend of the statuses / flags that occurred.
3. **Row 2, full width — Daily log** with a "Show days" filter and a sticky header. Columns:
   Date · Status · In · Out · Worked (+ `3h 36m short` / `1h 08m extra` / `Full shift`) ·
   Remarks · Punches. Every row the same height. **No timeline bar** (rejected on review —
   unclear to users).

---

## 6. Screen B-3 — Day drawer (punch detail)

Right off-canvas drawer (same shell as the app's notification / Quick Access drawer, ~440px).

1. Header: `Thu, 01 Oct 2026` + status pill + flags · `‹ ›` previous / next day · `×`.
2. **4 mini stats**: In `11:26` · Out `16:50` · Worked `5h 24m` · Late by `1h 41m` (or Early out).
3. **Large timeline** of the day — shift window shaded, punch ticks coloured by device.
4. **Punch log** — chronological list: time · device · location. **Duplicates collapsed**: punches on the same device in the same minute show once with a `×2` badge (*"double tap"*). Header line: `18 punches · 2 devices · 3 duplicates merged`.
5. Footer note: *"Biometric records can't be edited. Corrections come through the employee's attendance request."*

---

## 7. Visual language

- Admin house rules: action buttons indigo `#6366F1`; cards border `#E8EAF2`, **no shadows** (drawer is the floating exception); toolbars inside table cards; admin breadcrumb; full-width content.
- **Status colours** (pill = tinted bg + solid text):
  Present green `#10B981` · Absent red `#EF4444` · On Leave blue `#3B82F6` · WFH violet `#8B5CF6` · Holiday amber `#F59E0B` · Weekly off slate `#94A3B8` · No data hatched grey `#CBD5E1`.
- **Flag colours**: Late amber · Early out orange `#F97316` · Missing out-punch rose `#F43F5E`.
- Times and durations in tabular numerals, no monospace mix.
- Zero is never coloured.

---

## 8. Mock data plan

- `biometricData.ts` — ~24 biometric employees (mix of departments and shifts, incl. 2 Flexible), 2 devices, generated punches for **Oct 1 → Dec 15 2026** (today), with realistic noise: some late days, a few early outs, a few single-punch days, double-tap duplicates, one 3-day **device outage** (12–14 Oct → No data), approved leave / WFH days, holidays from the Working Hours calendar (Gandhi Jayanti 2 Oct, Diwali, etc.).
- Keep the dev team's 4 employees (Asain R, Asain Rafik, Robert Davidson, Sandhya Sriram) and Asain R's October punches so the redesign can be compared screen-for-screen.
  Asain R's real punches cover 1–9 Oct; from 12 Oct on, their days are generated (the dev team's 15 straight "No device data" days are replaced by the 3-day outage, since one person's missing data is not an org-wide sync failure).
- All derivation (status, flags, worked, late-by) in pure functions in the data file — UI never recomputes.

---

## 9. Out of scope (v1)

- Manager / Employee views (Admin only, confirmed).
- Editing / regularising punches inside this module.
- Shift & grace **settings page** (values live as constants in `biometricData.ts` until asked for).
- Device management, live "who's in now" board, payroll hand-off.

---

## 10. Build steps (once this doc is agreed)

1. Data layer `biometricData.ts` (employees, devices, punches, day-model functions).
2. Sidebar item + route + module shell.
3. B-1 list page.
4. B-2 employee view (glance strip, chips, days table + timeline column).
5. B-3 day drawer.
6. Export menu (mock), empty states, `tsc -b` + `npm run build`, Playwright visual pass.
