/* ═══════════════════════════════════════════════════════════════════════════
   Biometric Attendance — data layer (Admin only)

   Mock data + every rule the screens need. The UI never recomputes anything:
   it asks this file for day records and summaries.

   Flow doc: src/Research/biometric/Biometric-Attendance-UIUX-Flow.md

   Rules (decided 2026-12-15, see flow doc §2):
   • One STATUS per day, picked in this priority order:
       Holiday › On Leave › WFH › Weekly off › Present › Absent › No data
     (future dates in a range are 'Upcoming' and never counted)
   • FLAGS only on Present days, can stack: Late · Early out · Missing out-punch
   • In = first punch, Out = last punch, Worked = Out − In (punches carry no
     IN/OUT direction, so breaks can't be deducted honestly)
   • Late  = first punch after shift start + grace
   • Early = last punch before shift end
   • Flexible shift → never Late / Early
   • Exactly one punch → Missing out-punch, worked unknown
   • Double taps (same device, same minute) are merged and counted
   • Absent  = working day, devices synced, no punch from this person
   • No data = the devices did not sync that day
   ═══════════════════════════════════════════════════════════════════════════ */

/* ─── Clock ─────────────────────────────────────────────────────────────────── */

/** "Today" for the prototype. Data runs from DATA_START_ISO to here. */
export const TODAY_ISO      = '2026-12-15'
/** Minutes past midnight of the last device sync today (10:42). */
export const NOW_MIN        = 10 * 60 + 42
export const DATA_START_ISO = '2026-10-01'

/* ─── Shifts ────────────────────────────────────────────────────────────────── */

/** Same names as the Shift field on Add Employee. */
export type ShiftName = 'General' | 'Morning' | 'Evening' | 'Flexible'

export interface Shift {
  name: ShiftName
  /** minutes past midnight */
  start: number
  end: number
  /** minutes allowed after start before a punch counts as Late */
  grace: number
  /** Flexible = expected hours only, never Late / Early */
  flexible: boolean
}

// NOTE: 'Night' exists on Add Employee but crosses midnight; no biometric
// employee uses it in the mock and the same-day maths below assumes none does.
export const SHIFTS: Record<ShiftName, Shift> = {
  General:  { name: 'General',  start: 9 * 60 + 30, end: 18 * 60 + 30, grace: 15, flexible: false },
  Morning:  { name: 'Morning',  start: 7 * 60,      end: 16 * 60,      grace: 15, flexible: false },
  Evening:  { name: 'Evening',  start: 14 * 60,     end: 23 * 60,      grace: 15, flexible: false },
  Flexible: { name: 'Flexible', start: 9 * 60 + 30, end: 18 * 60 + 30, grace: 0,  flexible: true  },
}

export function shiftLength(s: Shift): number { return s.end - s.start }

export function shiftLabel(s: Shift): string {
  return s.flexible
    ? `Flexible · ${fmtDuration(shiftLength(s))} a day`
    : `${s.name} · ${fmtTime(s.start)}–${fmtTime(s.end)}`
}

/* ─── Devices ───────────────────────────────────────────────────────────────── */

export type DeviceHealth = 'online' | 'delayed' | 'offline'

export interface Device {
  id: string
  name: string
  location: string
  /** Last successful sync, minutes past midnight TODAY */
  lastSyncMin: number
  health: DeviceHealth
}

export const DEVICES: Device[] = [
  { id: 'dev-cabin', name: 'Chennai 10 Cabin', location: 'Chennai · 10th floor cabin', lastSyncMin: NOW_MIN,     health: 'online' },
  { id: 'dev-main',  name: 'Chennai',          location: 'Chennai · main entrance',    lastSyncMin: NOW_MIN - 2, health: 'online' },
]

export const DEVICE_BY_ID: Record<string, Device> =
  Object.fromEntries(DEVICES.map(d => [d.id, d]))

/** Sync runs every 30 min in the mock. */
export const SYNC_INTERVAL_MIN = 30

/** Days the devices sent nothing at all (an outage) → every working day here is 'No data'. */
export const SYNC_OUTAGES: string[] = ['2026-10-12', '2026-10-13', '2026-10-14']

/* ─── Holidays (mirrors Working Hours → Holiday Calendar, national + company only) ─ */

export const HOLIDAYS: Record<string, string> = {
  '2026-10-02': 'Gandhi Jayanti',
  '2026-10-20': 'Dussehra',
  '2026-10-24': 'Diwali (Lakshmi Puja)',
  '2026-12-25': 'Christmas Day',
}
// Optional holidays (e.g. Govardhan Puja, 04 Nov) are personal leave choices,
// not office closures, so they are not treated as Holiday here.

/* ─── Employees ─────────────────────────────────────────────────────────────── */

export interface BioEmployee {
  id: string
  name: string
  code: string
  designation: string
  department: string
  /** pravatar img id, same convention as All Users */
  avatar: number
  shift: ShiftName
  /** behaviour knobs for the mock generator */
  profile: {
    /** mean arrival vs shift start, minutes (negative = early) */
    arrive: number
    lateRate: number
    earlyRate: number
    absentRate: number
    missOutRate: number
  }
}

const P = (arrive: number, lateRate: number, earlyRate: number, absentRate: number, missOutRate: number) =>
  ({ arrive, lateRate, earlyRate, absentRate, missOutRate })

/** Only people whose profile says Attendance Recording = Biometric. */
export const BIO_EMPLOYEES: BioEmployee[] = [
  // The dev team's four, kept for a screen-for-screen comparison
  { id: 'e-pls124', name: 'Asain R',          code: 'PLS124', designation: 'Software Engineer',        department: 'Engineering',  avatar: 12, shift: 'General',  profile: P(105, 0.90, 0.60, 0.05, 0.02) },
  { id: 'e-pls006', name: 'Asain Rafik',      code: 'PLS006', designation: 'Senior Software Engineer', department: 'Engineering',  avatar: 15, shift: 'General',  profile: P(-5,  0.15, 0.10, 0.02, 0.02) },
  { id: 'e-pls002', name: 'Robert Davidson',  code: 'PLS002', designation: 'Engineering Manager',      department: 'Engineering',  avatar: 53, shift: 'Flexible', profile: P(20,  0.00, 0.00, 0.02, 0.01) },
  { id: 'e-pls012', name: 'Sandhya Sriram',   code: 'PLS012', designation: 'QA Engineer',              department: 'QA & Testing', avatar: 45, shift: 'General',  profile: P(0,   0.20, 0.15, 0.04, 0.04) },
  // The rest of the biometric population
  { id: 'e-pls015', name: 'Karthik Raman',    code: 'PLS015', designation: 'Frontend Engineer',        department: 'Engineering',  avatar: 11, shift: 'General',  profile: P(-10, 0.08, 0.05, 0.02, 0.01) },
  { id: 'e-pls018', name: 'Divya Krishnan',   code: 'PLS018', designation: 'UI Designer',              department: 'Design',       avatar: 44, shift: 'General',  profile: P(-15, 0.05, 0.05, 0.01, 0.00) },
  { id: 'e-pls021', name: 'Vignesh Kumar',    code: 'PLS021', designation: 'Backend Engineer',         department: 'Engineering',  avatar: 59, shift: 'General',  profile: P(10,  0.35, 0.10, 0.03, 0.03) },
  { id: 'e-pls024', name: 'Priya Natarajan',  code: 'PLS024', designation: 'Product Analyst',          department: 'Product',      avatar: 47, shift: 'General',  profile: P(-20, 0.04, 0.20, 0.02, 0.01) },
  { id: 'e-pls027', name: 'Arun Prakash',     code: 'PLS027', designation: 'DevOps Engineer',          department: 'DevOps',       avatar: 13, shift: 'Morning',  profile: P(-5,  0.10, 0.05, 0.02, 0.05) },
  { id: 'e-pls030', name: 'Meena Subramani',  code: 'PLS030', designation: 'HR Executive',             department: 'HR',           avatar: 32, shift: 'General',  profile: P(-25, 0.02, 0.02, 0.01, 0.00) },
  { id: 'e-pls033', name: 'Rahul Menon',      code: 'PLS033', designation: 'Support Engineer',         department: 'Support',      avatar: 33, shift: 'Evening',  profile: P(0,   0.18, 0.12, 0.03, 0.02) },
  { id: 'e-pls036', name: 'Lakshmi Venkat',   code: 'PLS036', designation: 'Accounts Executive',       department: 'Finance',      avatar: 26, shift: 'General',  profile: P(-10, 0.06, 0.04, 0.02, 0.01) },
  { id: 'e-pls039', name: 'Sathish Babu',     code: 'PLS039', designation: 'QA Lead',                  department: 'QA & Testing', avatar: 60, shift: 'General',  profile: P(5,   0.25, 0.08, 0.02, 0.02) },
  { id: 'e-pls042', name: 'Nivetha Ramesh',   code: 'PLS042', designation: 'Frontend Engineer',        department: 'Engineering',  avatar: 49, shift: 'General',  profile: P(-5,  0.12, 0.06, 0.03, 0.01) },
  { id: 'e-pls045', name: 'Ganesh Iyer',      code: 'PLS045', designation: 'Solution Architect',       department: 'Engineering',  avatar: 68, shift: 'Flexible', profile: P(45,  0.00, 0.00, 0.01, 0.01) },
  { id: 'e-pls048', name: 'Kavya Shankar',    code: 'PLS048', designation: 'UX Researcher',            department: 'Design',       avatar: 41, shift: 'General',  profile: P(0,   0.15, 0.10, 0.02, 0.02) },
  { id: 'e-pls051', name: 'Manoj Kumar',      code: 'PLS051', designation: 'Network Engineer',         department: 'DevOps',       avatar: 57, shift: 'Morning',  profile: P(0,   0.20, 0.05, 0.04, 0.06) },
  { id: 'e-pls054', name: 'Deepa Mohan',      code: 'PLS054', designation: 'Recruiter',                department: 'HR',           avatar: 29, shift: 'General',  profile: P(-15, 0.05, 0.05, 0.01, 0.01) },
  { id: 'e-pls057', name: 'Suresh Pandian',   code: 'PLS057', designation: 'Support Engineer',         department: 'Support',      avatar: 52, shift: 'Evening',  profile: P(5,   0.25, 0.15, 0.05, 0.03) },
  { id: 'e-pls060', name: 'Anitha Joseph',    code: 'PLS060', designation: 'Finance Analyst',          department: 'Finance',      avatar: 20, shift: 'General',  profile: P(-10, 0.05, 0.08, 0.02, 0.01) },
  { id: 'e-pls063', name: 'Hari Prasad',      code: 'PLS063', designation: 'Backend Engineer',         department: 'Engineering',  avatar: 14, shift: 'General',  profile: P(15,  0.40, 0.20, 0.04, 0.04) },
  { id: 'e-pls066', name: 'Swetha Rajan',     code: 'PLS066', designation: 'Product Manager',          department: 'Product',      avatar: 38, shift: 'General',  profile: P(-5,  0.10, 0.05, 0.01, 0.01) },
  { id: 'e-pls069', name: 'Dinesh Babu',      code: 'PLS069', designation: 'QA Engineer',              department: 'QA & Testing', avatar: 56, shift: 'General',  profile: P(0,   0.18, 0.10, 0.03, 0.02) },
  { id: 'e-pls072', name: 'Ramya Sundar',     code: 'PLS072', designation: 'Mobile Engineer',          department: 'Engineering',  avatar: 36, shift: 'General',  profile: P(-5,  0.10, 0.08, 0.02, 0.02) },
]

export const EMPLOYEE_BY_ID: Record<string, BioEmployee> =
  Object.fromEntries(BIO_EMPLOYEES.map(e => [e.id, e]))

export const DEPARTMENTS: string[] =
  [...new Set(BIO_EMPLOYEES.map(e => e.department))].sort()

export function avatarUrl(e: BioEmployee, size = 64): string {
  return `https://i.pravatar.cc/${size}?img=${e.avatar}`
}

/* ─── Day model ─────────────────────────────────────────────────────────────── */

export type DayStatus =
  | 'present' | 'absent' | 'leave' | 'wfh' | 'holiday' | 'weekly-off' | 'no-data' | 'upcoming'

export type DayFlag = 'late' | 'early' | 'missing-out'

export interface Punch {
  /** minutes past midnight */
  min: number
  deviceId: string
}

/** A punch after double-tap merging. count > 1 = merged duplicates. */
export interface MergedPunch extends Punch { count: number }

export interface DayRecord {
  date: string               // 'YYYY-MM-DD'
  status: DayStatus
  flags: DayFlag[]
  holidayName?: string
  leaveType?: string         // 'Casual Leave', 'Sick Leave' …
  rawPunches: Punch[]
  punches: MergedPunch[]     // merged, chronological
  duplicates: number         // raw − merged
  inMin: number | null
  outMin: number | null
  workedMin: number | null
  lateBy: number             // minutes, 0 if not late
  earlyBy: number            // minutes, 0 if not early
  /** Today, still in office — Out / Worked not final, never flagged Missing out */
  inProgress: boolean
}

/** Pill / chip metadata. Zero counts are rendered muted by the UI, never coloured. */
export const STATUS_META: Record<DayStatus, { label: string; color: string; bg: string; note: string }> = {
  'present':    { label: 'Present',    color: '#059669', bg: 'rgba(16,185,129,0.12)',  note: '' },
  'absent':     { label: 'Absent',     color: '#DC2626', bg: 'rgba(239,68,68,0.10)',   note: 'No punch on a working day' },
  'leave':      { label: 'On Leave',   color: '#2563EB', bg: 'rgba(59,130,246,0.11)',  note: 'Approved leave' },
  'wfh':        { label: 'WFH',        color: '#7C3AED', bg: 'rgba(139,92,246,0.11)',  note: 'Approved work from home' },
  'holiday':    { label: 'Holiday',    color: '#B45309', bg: 'rgba(245,158,11,0.13)',  note: '' },
  'weekly-off': { label: 'Weekly off', color: '#64748B', bg: 'rgba(148,163,184,0.16)', note: '' },
  'no-data':    { label: 'No data',    color: '#64748B', bg: 'rgba(203,213,225,0.35)', note: 'Devices did not sync this day' },
  'upcoming':   { label: 'Upcoming',   color: '#94A3B8', bg: 'rgba(241,245,249,1)',    note: '' },
}

export const FLAG_META: Record<DayFlag, { label: string; color: string; bg: string }> = {
  'late':        { label: 'Late',              color: '#B45309', bg: 'rgba(245,158,11,0.13)' },
  'early':       { label: 'Early out',         color: '#C2410C', bg: 'rgba(249,115,22,0.12)' },
  'missing-out': { label: 'Missing out-punch', color: '#E11D48', bg: 'rgba(244,63,94,0.11)'  },
}

/** Order used by filter chips and legends. */
export const STATUS_ORDER: DayStatus[] =
  ['present', 'absent', 'leave', 'wfh', 'holiday', 'weekly-off', 'no-data']
export const FLAG_ORDER: DayFlag[] = ['late', 'early', 'missing-out']

/* ─── Date helpers (ISO strings, local calendar, no timezone drift) ─────────── */

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function eachDay(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

export function isWeekend(iso: string): boolean {
  const dow = parseISO(iso).getDay()
  return dow === 0 || dow === 6
}

const DOW   = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON   = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** 'Thu, 01 Oct 2026' */
export function fmtDateLong(iso: string): string {
  const d = parseISO(iso)
  return `${DOW[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}`
}
/** 'Thu, 01 Oct' */
export function fmtDateDay(iso: string): string {
  const d = parseISO(iso)
  return `${DOW[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]}`
}
/** '01 Oct 2026' */
export function fmtDate(iso: string): string {
  const d = parseISO(iso)
  return `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}`
}
/** 'October 2026' */
export function fmtMonth(year: number, month0: number): string {
  return `${MONTH[month0]} ${year}`
}
/** '09:42' */
export function fmtTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}
/** '5h 24m' · '45m' · '0m' */
export function fmtDuration(min: number): string {
  const total = Math.round(min)          // round first, so 539.6 → 9h, never "8h 60m"
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}m`
}

/* ─── Date ranges ───────────────────────────────────────────────────────────── */

export interface DateRange { from: string; to: string }

/** 'month' = a calendar month reached by stepping ‹ › in the employee view. */
export type RangePreset = 'this-month' | 'last-month' | 'this-week' | 'month' | 'custom'

export function monthRange(year: number, month0: number): DateRange {
  const from = toISO(new Date(year, month0, 1))
  const to   = toISO(new Date(year, month0 + 1, 0))
  return { from, to }
}

export function presetRange(p: Exclude<RangePreset, 'custom' | 'month'>): DateRange {
  const today = parseISO(TODAY_ISO)
  if (p === 'this-month') return monthRange(today.getFullYear(), today.getMonth())
  if (p === 'last-month') return monthRange(today.getFullYear(), today.getMonth() - 1)
  // this-week: Monday → Sunday
  const dow = (today.getDay() + 6) % 7
  const from = addDays(TODAY_ISO, -dow)
  return { from, to: addDays(from, 6) }
}

/** Earliest / latest selectable dates. */
export const RANGE_LIMITS: DateRange = { from: DATA_START_ISO, to: TODAY_ISO }

/** True when the range is exactly one calendar month. */
export function isWholeMonth(r: DateRange): boolean {
  const d = parseISO(r.from)
  const m = monthRange(d.getFullYear(), d.getMonth())
  return m.from === r.from && m.to === r.to
}

/** The month before / after the one the range starts in — null when it holds no data. */
export function stepMonth(r: DateRange, dir: -1 | 1): DateRange | null {
  const d = parseISO(r.from)
  const next = monthRange(d.getFullYear(), d.getMonth() + dir)
  if (next.to < RANGE_LIMITS.from || next.from > RANGE_LIMITS.to) return null
  return next
}

/** { year, month0 } of the month the range starts in. */
export function monthOf(r: DateRange): { year: number; month0: number } {
  const d = parseISO(r.from)
  return { year: d.getFullYear(), month0: d.getMonth() }
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(iso: string): number { return parseISO(iso).getDay() }

/* ─── Deterministic random (stable mock on every reload) ───────────────────── */

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

function rng(seed: string): () => number {
  let a = hash(seed)
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ─── Leave / WFH (stands in for approved records from the Leave module) ───── */

interface Absence { type: 'leave' | 'wfh'; leaveType?: string }

const LEAVE_TYPES = ['Casual Leave', 'Sick Leave', 'Earned Leave']

/** Working days in the data window, excluding outages. */
const WORKING_DAYS: string[] = eachDay(DATA_START_ISO, TODAY_ISO)
  .filter(d => !isWeekend(d) && !HOLIDAYS[d])

function absencesFor(e: BioEmployee): Map<string, Absence> {
  const r = rng(`abs:${e.code}`)
  const map = new Map<string, Absence>()
  const pool = WORKING_DAYS.filter(d =>
    d < TODAY_ISO && !SYNC_OUTAGES.includes(d) &&
    !(e.code === 'PLS124' && d in ASAIN_R_OCTOBER))   // keep the screenshot days intact
  const leaves = Math.floor(r() * 4)        // 0–3 leave days
  const wfh    = Math.floor(r() * 3)        // 0–2 WFH days
  for (let i = 0; i < leaves; i++) {
    const d = pool[Math.floor(r() * pool.length)]
    map.set(d, { type: 'leave', leaveType: LEAVE_TYPES[Math.floor(r() * LEAVE_TYPES.length)] })
  }
  for (let i = 0; i < wfh; i++) {
    const d = pool[Math.floor(r() * pool.length)]
    if (!map.has(d)) map.set(d, { type: 'wfh' })
  }
  return map
}

/* ─── Punch generation ──────────────────────────────────────────────────────── */

const C10 = 'dev-cabin'
const CHN = 'dev-main'

/** Asain R's real October punches from the dev team's screenshot (kept verbatim). */
const ASAIN_R_OCTOBER: Record<string, Array<[string, string]>> = {
  '2026-10-01': [['11:26', C10], ['13:07', C10], ['14:47', C10], ['15:12', C10], ['15:13', C10], ['15:24', C10], ['15:27', C10], ['16:03', C10], ['16:50', C10]],
  '2026-10-05': [['11:18', C10], ['12:08', C10], ['12:09', CHN], ['13:23', C10], ['13:24', C10], ['14:02', C10], ['14:04', C10], ['14:56', C10], ['14:58', C10], ['15:10', C10], ['15:12', C10], ['15:12', CHN], ['15:13', CHN], ['15:13', C10], ['15:44', C10], ['15:54', C10], ['16:37', C10], ['16:58', C10], ['17:35', C10]],
  '2026-10-06': [],
  '2026-10-07': [['11:27', C10], ['13:01', C10], ['13:01', CHN], ['13:35', CHN], ['14:08', C10], ['14:30', C10], ['14:30', C10], ['14:53', C10], ['14:53', C10], ['15:02', C10], ['15:02', CHN], ['16:31', CHN], ['16:31', C10], ['16:38', C10], ['17:14', C10]],
  '2026-10-08': [['11:33', C10], ['13:07', C10], ['13:27', C10], ['13:50', C10], ['13:51', C10], ['13:52', C10], ['14:04', C10], ['14:38', C10], ['15:17', C10], ['16:23', C10], ['16:24', CHN], ['16:24', CHN], ['17:00', C10], ['17:02', C10], ['17:02', CHN], ['17:23', CHN], ['17:27', CHN], ['17:30', C10], ['18:17', C10], ['18:20', C10], ['19:22', C10], ['19:26', CHN]],
  '2026-10-09': [['11:32', C10], ['12:07', CHN], ['12:16', CHN], ['12:29', CHN], ['12:30', C10], ['12:51', C10], ['12:51', CHN], ['13:24', C10], ['13:32', C10], ['13:36', C10], ['13:39', C10], ['14:11', C10], ['14:58', C10], ['15:07', C10], ['15:41', C10], ['15:43', C10], ['16:25', C10]],
}

function hm(s: string): number {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}

const clampMin = (m: number) => Math.max(0, Math.min(23 * 60 + 59, Math.round(m)))

/** Generate one working day's raw punches. Empty array = absent. */
function generatePunches(e: BioEmployee, date: string): Punch[] {
  const fixed = e.code === 'PLS124' ? ASAIN_R_OCTOBER[date] : undefined
  if (fixed) return fixed.map(([t, deviceId]) => ({ min: hm(t), deviceId }))

  const r = rng(`day:${e.code}:${date}`)
  const s = SHIFTS[e.shift]
  const p = e.profile

  if (r() < p.absentRate) return []

  // First punch
  let first = s.start + p.arrive + (r() - 0.5) * 20
  if (r() < p.lateRate) first = Math.max(first, s.start + s.grace + 5 + r() * 70)
  else if (!s.flexible) first = Math.min(first, s.start + s.grace - 1)
  first = clampMin(first)

  // Last punch
  let last: number
  if (s.flexible)               last = first + shiftLength(s) + (r() - 0.5) * 60
  else if (r() < p.earlyRate)   last = s.end - (20 + r() * 110)
  else                          last = s.end + r() * 45
  last = clampMin(Math.max(last, first + 120))

  const punches: Punch[] = [{ min: first, deviceId: r() < 0.6 ? CHN : C10 }]

  // Single punch → missing out-punch
  if (r() < p.missOutRate) return punches

  // Movement through the day
  const between = 2 + Math.floor(r() * 14)
  for (let i = 0; i < between; i++) {
    punches.push({ min: clampMin(first + 10 + r() * (last - first - 20)), deviceId: r() < 0.75 ? C10 : CHN })
  }
  punches.push({ min: last, deviceId: r() < 0.6 ? CHN : C10 })

  // Double taps
  const taps = Math.floor(r() * 3)
  for (let i = 0; i < taps; i++) {
    const src = punches[1 + Math.floor(r() * (punches.length - 2))]
    if (src) punches.push({ ...src })
  }

  return punches.sort((a, b) => a.min - b.min)
}

/** Today: only what has synced so far (punches up to NOW_MIN). */
function generateToday(e: BioEmployee): Punch[] {
  return generatePunches(e, TODAY_ISO).filter(p => p.min <= NOW_MIN)
}

/* ─── Derivation ────────────────────────────────────────────────────────────── */

/** Merge double taps: same device, same minute. */
export function mergePunches(raw: Punch[]): MergedPunch[] {
  const sorted = [...raw].sort((a, b) => a.min - b.min)
  const out: MergedPunch[] = []
  for (const p of sorted) {
    const dup = out.find(o => o.min === p.min && o.deviceId === p.deviceId)
    if (dup) dup.count++
    else out.push({ ...p, count: 1 })
  }
  return out
}

function blank(date: string, status: DayStatus, extra: Partial<DayRecord> = {}): DayRecord {
  return {
    date, status, flags: [], rawPunches: [], punches: [], duplicates: 0,
    inMin: null, outMin: null, workedMin: null, lateBy: 0, earlyBy: 0, inProgress: false,
    ...extra,
  }
}

function buildDay(e: BioEmployee, date: string, abs: Map<string, Absence>): DayRecord {
  if (date > TODAY_ISO)          return blank(date, 'upcoming')
  if (HOLIDAYS[date])            return blank(date, 'holiday', { holidayName: HOLIDAYS[date] })
  const a = abs.get(date)
  if (a?.type === 'leave')       return blank(date, 'leave', { leaveType: a.leaveType })
  if (a?.type === 'wfh')         return blank(date, 'wfh')
  if (isWeekend(date))           return blank(date, 'weekly-off')
  if (SYNC_OUTAGES.includes(date)) return blank(date, 'no-data')

  const isToday = date === TODAY_ISO
  const raw = isToday ? generateToday(e) : generatePunches(e, date)
  if (raw.length === 0) {
    // Today with nothing yet is not an absence — the day isn't over.
    return isToday ? blank(date, 'upcoming') : blank(date, 'absent')
  }

  const s = SHIFTS[e.shift]
  const punches = mergePunches(raw)
  const inMin = punches[0].min
  const single = punches.length === 1
  const outMin = single ? null : punches[punches.length - 1].min

  const flags: DayFlag[] = []
  let lateBy = 0, earlyBy = 0
  if (!s.flexible && inMin > s.start + s.grace) { flags.push('late'); lateBy = inMin - s.start }
  if (!isToday) {
    if (single) flags.push('missing-out')
    else if (!s.flexible && outMin !== null && outMin < s.end) { flags.push('early'); earlyBy = s.end - outMin }
  }

  return {
    date, status: 'present', flags, rawPunches: raw, punches,
    duplicates: raw.length - punches.length,
    inMin, outMin: isToday ? null : outMin,
    workedMin: isToday || outMin === null ? null : outMin - inMin,
    lateBy, earlyBy, inProgress: isToday,
  }
}

/* ─── Cache: every employee × every day in the data window ─────────────────── */

const RECORDS = new Map<string, Map<string, DayRecord>>()

for (const e of BIO_EMPLOYEES) {
  const abs = absencesFor(e)
  const m = new Map<string, DayRecord>()
  for (const d of eachDay(DATA_START_ISO, TODAY_ISO)) m.set(d, buildDay(e, d, abs))
  RECORDS.set(e.id, m)
}

/* ─── Public API ────────────────────────────────────────────────────────────── */

/** Every day in [from, to] for one employee, oldest first. Out-of-window dates are 'upcoming'. */
export function daysFor(empId: string, range: DateRange): DayRecord[] {
  const m = RECORDS.get(empId)
  return eachDay(range.from, range.to).map(d => m?.get(d) ?? blank(d, 'upcoming'))
}

export interface DaySummary {
  days: number                                // calendar days in range (incl. upcoming)
  status: Record<DayStatus, number>
  flags: Record<DayFlag, number>
  /** present + absent + leave + wfh — No data excluded (unknown), upcoming excluded */
  workingDays: number
  /** (present + wfh) ÷ workingDays, 0–1. null when there are no working days. */
  attendanceRate: number | null
  totalWorkedMin: number
  /** average over present days with a known worked value */
  avgWorkedMin: number | null
  avgLateMin: number | null
  avgEarlyMin: number | null
}

export function summarize(days: DayRecord[]): DaySummary {
  const status = Object.fromEntries(
    (['present', 'absent', 'leave', 'wfh', 'holiday', 'weekly-off', 'no-data', 'upcoming'] as DayStatus[]).map(s => [s, 0]),
  ) as Record<DayStatus, number>
  const flags = { 'late': 0, 'early': 0, 'missing-out': 0 } as Record<DayFlag, number>
  let worked = 0, workedDays = 0, late = 0, early = 0

  for (const d of days) {
    status[d.status]++
    for (const f of d.flags) flags[f]++
    if (d.workedMin !== null) { worked += d.workedMin; workedDays++ }
    late += d.lateBy
    early += d.earlyBy
  }

  const workingDays = status.present + status.absent + status.leave + status.wfh
  return {
    days: days.length,
    status, flags, workingDays,
    attendanceRate: workingDays ? (status.present + status.wfh) / workingDays : null,
    totalWorkedMin: worked,
    avgWorkedMin: workedDays ? worked / workedDays : null,
    avgLateMin: flags.late ? late / flags.late : null,
    avgEarlyMin: flags.early ? early / flags.early : null,
  }
}

export function employeeSummary(empId: string, range: DateRange): DaySummary {
  return summarize(daysFor(empId, range))
}

/** All biometric employees together — the list page's tiles. */
export function orgSummary(range: DateRange, empIds: string[] = BIO_EMPLOYEES.map(e => e.id)): DaySummary {
  return summarize(empIds.flatMap(id => daysFor(id, range)))
}

/** Day-timeline axis used by the table column and the drawer. */
export const TIMELINE = { from: 6 * 60, to: 24 * 60 }

/** Days the day drawer can open on and step through: any day with punches (today included). */
export function drawerDates(days: DayRecord[]): string[] {
  return days.filter(d => d.punches.length > 0 && (d.status !== 'upcoming' || d.date === TODAY_ISO)).map(d => d.date)
}
