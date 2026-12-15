/* Screen 2 — one employee's attendance (Admin). Flow doc §5.
   Layout: row 1 = employee card (with stats) and month calendar side by side, equal halves;
   row 2 = the daily log, full width. The calendar holds the period control. */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Clock3, Fingerprint, SearchX,
} from 'lucide-react'
import {
  EMPLOYEE_BY_ID, FLAG_META, SHIFTS, STATUS_META, STATUS_ORDER, TODAY_ISO,
  daysFor, drawerDates, eachDay, fmtDateDay, fmtDuration, fmtMonth, fmtTime, monthOf, monthRange, shiftLabel,
  stepMonth, summarize, weekday,
  type DateRange, type DayRecord, type DayStatus, type Shift,
} from './biometricData'
import { Avatar, ExportMenu, PeriodPicker, SelectBox } from './biometricUI'
import { C, FONT, NUM, type Period } from './biometricTheme'
import { exportAttendance } from './biometricExport'
import BiometricDayDrawer from './BiometricDayDrawer'

interface Props {
  empId: string
  /** Employees in the list's current order — drives the ‹ 3 of 24 › stepper. */
  order: string[]
  period: Period
  onPeriod: (p: Period) => void
  onBack: () => void
  onSwitch: (empId: string) => void
}

/* ─── Day filter ────────────────────────────────────────────────────────── */

type DayFilter =
  | 'all' | 'working' | 'exceptions'
  | 'present' | 'absent' | 'leave' | 'wfh' | 'holiday' | 'weekly-off' | 'no-data'
  | 'late' | 'early' | 'missing-out'

const FILTERS: { k: DayFilter; label: string; test: (d: DayRecord) => boolean }[] = [
  { k: 'all',         label: 'All days',               test: () => true },
  { k: 'working',     label: 'Working days only',      test: d => d.status !== 'weekly-off' && d.status !== 'holiday' },
  { k: 'exceptions',  label: 'Needs attention',        test: d => d.status === 'absent' || d.flags.length > 0 },
  { k: 'present',     label: 'Present',                test: d => d.status === 'present' },
  { k: 'absent',      label: 'Absent',                 test: d => d.status === 'absent' },
  { k: 'late',        label: 'Late arrivals',          test: d => d.flags.includes('late') },
  { k: 'early',       label: 'Early outs',             test: d => d.flags.includes('early') },
  { k: 'missing-out', label: 'Missing out-punch',      test: d => d.flags.includes('missing-out') },
  { k: 'leave',       label: 'On leave',               test: d => d.status === 'leave' },
  { k: 'wfh',         label: 'Work from home',         test: d => d.status === 'wfh' },
  { k: 'holiday',     label: 'Holidays',               test: d => d.status === 'holiday' },
  { k: 'weekly-off',  label: 'Weekly offs',            test: d => d.status === 'weekly-off' },
  { k: 'no-data',     label: 'No data',                test: d => d.status === 'no-data' },
]

/* Daily-log grid — header and rows share it. */
/* Seven equal columns — even spacing, everything left-aligned. */
const COLS = 'repeat(7, minmax(0, 1fr))'

/** Worked hours within this many minutes of the shift length count as "on target". */
const TARGET_SLACK = 5

/* ─── Page ──────────────────────────────────────────────────────────────── */

export default function BiometricEmployeePage({ empId, order, period, onPeriod, onBack, onSwitch }: Props) {
  const e = EMPLOYEE_BY_ID[empId]
  const shift = SHIFTS[e.shift]
  const [filter, setFilter] = useState<DayFilter>('all')
  const [flash, setFlash]   = useState<string | null>(null)
  /** The day open in the drawer (Screen 3), or null. */
  const [openDay, setOpenDay] = useState<string | null>(null)
  const rowRefs = useRef(new Map<string, HTMLDivElement>())

  const days    = useMemo(() => daysFor(empId, period.range), [empId, period.range])
  const sum     = useMemo(() => summarize(days), [days])
  const logDays = useMemo(() => days.filter(d => d.status !== 'upcoming' || d.date === TODAY_ISO), [days])
  const test    = FILTERS.find(f => f.k === filter)!.test
  const visible = logDays.filter(test)
  const openable = useMemo(() => drawerDates(logDays), [logDays])

  // The module keys this page by empId, so the filter resets per person.
  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 1600)
    return () => clearTimeout(t)
  }, [flash])

  const pos  = order.indexOf(empId)
  const prev = pos > 0 ? order[pos - 1] : null
  const next = pos >= 0 && pos < order.length - 1 ? order[pos + 1] : null

  // Stepping days inside the drawer keeps the matching log row in view behind it.
  const stepDrawer = (date: string) => {
    setOpenDay(date)
    rowRefs.current.get(date)?.scrollIntoView({ block: 'nearest' })
  }

  const jumpTo = (date: string) => {
    if (!visible.some(d => d.date === date)) setFilter('all')
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(date)
      if (!el) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
      setFlash(date)
    })
  }

  return (
    <div style={{ fontFamily: FONT }}>
      <style>{`
        @keyframes bioIn { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:none } }
        @keyframes bioPulse { 0%,100% { opacity:1 } 50% { opacity:.35 } }
        .bio-day:hover { background: ${C.rowHover} !important }
        .bio-day:focus-visible, .bio-tile:focus-visible { outline: 2px solid ${C.indigo}; outline-offset: -2px }
        .bio-tile:not(:disabled):hover { transform: translateY(-1px); filter: brightness(0.96) }
        .bio-step:hover:not(:disabled) { background: ${C.hover}; border-color: #C8CCE0 }
        @container (max-width: 500px) { .bio-cal-hint, .bio-cal-icon { display: none !important } }
        @media (prefers-reduced-motion: reduce) { .bio-anim, .bio-pulse { animation: none !important } .bio-tile { transition: none !important } }
      `}</style>

      {/* ── Breadcrumb · Export · employee stepper ────────────────── */}
      <div className="flex items-center justify-between flex-wrap" style={{ gap: 12, marginBottom: 18 }}>
        <div className="flex items-center" style={{ gap: 12 }}>
          <button
            onClick={onBack}
            aria-label="Back to Biometric Attendance"
            className="bio-step flex items-center justify-center cursor-pointer"
            style={{ width: 36, height: 36, borderRadius: 10, border: `1px solid ${C.border}`, background: '#fff', transition: 'all 0.15s', flexShrink: 0 }}
          >
            <ArrowLeft size={17} strokeWidth={2} style={{ color: C.navy }} />
          </button>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: C.muted }}>
            <button
              onClick={onBack}
              className="cursor-pointer"
              style={{ border: 'none', background: 'transparent', color: C.muted, fontFamily: FONT, fontSize: 12.5, fontWeight: 600, padding: 0 }}
              onMouseEnter={ev => { ev.currentTarget.style.color = C.indigo }}
              onMouseLeave={ev => { ev.currentTarget.style.color = C.muted }}
            >
              Biometric Attendance
            </button>
            <span style={{ margin: '0 7px', color: '#C8CCE0' }}>/</span>
            <span style={{ color: C.navy }}>{e.name}</span>
          </div>
        </div>

        <div className="flex items-center" style={{ gap: 10 }}>
          <ExportMenu
            summaryHint={`${e.name} · one row for the period`}
            detailHint={`${e.name} · one row per day, with every punch`}
            onExport={k => exportAttendance(k, [empId], period.range, e.code)}
          />
          {pos >= 0 && order.length > 1 && (
            <div className="flex items-center" style={{ gap: 6 }}>
              <StepBtn label={prev ? `Previous: ${EMPLOYEE_BY_ID[prev].name}` : 'No previous employee'} disabled={!prev} onClick={() => prev && onSwitch(prev)}>
                <ChevronLeft size={16} strokeWidth={2.2} />
              </StepBtn>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: C.muted, minWidth: 58, textAlign: 'center', ...NUM }}>
                <strong style={{ color: C.navy }}>{pos + 1}</strong> of {order.length}
              </span>
              <StepBtn label={next ? `Next: ${EMPLOYEE_BY_ID[next].name}` : 'No next employee'} disabled={!next} onClick={() => next && onSwitch(next)}>
                <ChevronRight size={16} strokeWidth={2.2} />
              </StepBtn>
            </div>
          )}
        </div>
      </div>

      {/* ── Row 1 · profile + calendar, side by side ─────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, alignItems: 'stretch', marginBottom: 16 }}>
        <EmployeeCard empId={empId} shift={shift} sum={sum} />
        <CalendarCard days={days} period={period} onPeriod={onPeriod} onPick={jumpTo} counts={sum.status} />
      </div>

      {/* ── Row 2 · daily log, full width ─────────────────────────── */}
        <div className="bio-anim" style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 16, overflow: 'clip', animation: 'bioIn 0.3s ease 0.1s both' }}>
          <div className="flex items-center flex-wrap" style={{ gap: 10, padding: '14px 20px', borderBottom: `1px solid ${C.border}` }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: C.navy }}>Daily log</span>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, background: C.hover, borderRadius: 20, padding: '2px 9px', ...NUM }}>{visible.length}</span>
            <span style={{ marginLeft: 'auto' }} />
            <SelectBox label="Show days" width={196} value={filter} onChange={v => setFilter(v as DayFilter)}>
              {FILTERS.map(f => {
                const n = logDays.filter(f.test).length
                return <option key={f.k} value={f.k}>{f.label} ({n})</option>
              })}
            </SelectBox>
          </div>

          {/* Header — sticks while the log scrolls (main has 24px top padding) */}
          <div
            style={{
              display: 'grid', gridTemplateColumns: COLS, columnGap: 12, alignItems: 'center',
              padding: '0 20px', height: 42, background: C.surface, borderBottom: `1px solid ${C.border}`,
              position: 'sticky', top: -24, zIndex: 2,
            }}
          >
            {['Date', 'Status', 'In', 'Out', 'Worked', 'Remarks', 'Punches'].map(h => <HeadLabel key={h}>{h}</HeadLabel>)}
          </div>

          {visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center" style={{ padding: '48px 20px', gap: 10, textAlign: 'center' }}>
              <div className="flex items-center justify-center" style={{ width: 52, height: 52, borderRadius: 14, background: C.hover }}>
                <SearchX size={24} strokeWidth={1.6} style={{ color: C.muted }} />
              </div>
              <span style={{ fontSize: 15, fontWeight: 700, color: C.navy }}>No days match this filter</span>
              <button
                onClick={() => setFilter('all')}
                className="cursor-pointer"
                style={{ marginTop: 4, height: 36, padding: '0 16px', borderRadius: 10, border: 'none', background: C.indigo, color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: FONT }}
                onMouseEnter={ev => { ev.currentTarget.style.background = C.indigoHover }}
                onMouseLeave={ev => { ev.currentTarget.style.background = C.indigo }}
              >
                Show all days
              </button>
            </div>
          ) : (
            visible.map((d, i) => (
              <DayRow
                key={d.date}
                d={d}
                shift={shift}
                last={i === visible.length - 1}
                flash={flash === d.date}
                selected={openDay === d.date}
                refCb={el => { if (el) rowRefs.current.set(d.date, el); else rowRefs.current.delete(d.date) }}
                onOpen={() => setOpenDay(d.date)}
              />
            ))
          )}
        </div>

      {openDay && (
        <BiometricDayDrawer
          empId={empId}
          date={openDay}
          dates={openable}
          onDate={stepDrawer}
          onClose={() => {
            const back = openDay
            setOpenDay(null)
            // Return focus to the row that opened the drawer.
            requestAnimationFrame(() => rowRefs.current.get(back)?.focus())
          }}
        />
      )}
    </div>
  )
}

/* ─── Small bits ────────────────────────────────────────────────────────── */

function StepBtn({ label, disabled, onClick, children, size = 36 }: {
  label: string; disabled: boolean; onClick: () => void; children: React.ReactNode; size?: number
}) {
  return (
    <button
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="bio-step flex items-center justify-center flex-shrink-0"
      style={{
        width: size, height: size, borderRadius: 10, border: `1px solid ${C.border}`, background: '#fff',
        color: disabled ? C.faint : C.navy, cursor: disabled ? 'not-allowed' : 'pointer', transition: 'all 0.15s',
      }}
    >
      {children}
    </button>
  )
}

function HeadLabel({ children }: { children: React.ReactNode }) {
  return <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: '0.04em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{children}</span>
}

/* ─── Employee card with stats ───────────────────────────────────── */

function EmployeeCard({ empId, shift, sum }: { empId: string; shift: Shift; sum: ReturnType<typeof summarize> }) {
  const e = EMPLOYEE_BY_ID[empId]
  const attended = sum.status.present + sum.status.wfh
  const notTracked = 'Not tracked · flexible'
  return (
    <div className="bio-anim flex flex-col" style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 16, animation: 'bioIn 0.3s ease both' }}>
      <div className="flex items-center" style={{ gap: 14, padding: '18px 20px 16px' }}>
        <Avatar e={e} size={52} />
        <div style={{ minWidth: 0 }}>
          <div className="flex items-center flex-wrap" style={{ gap: 8 }}>
            <h1 style={{ fontSize: 19, fontWeight: 800, color: C.navy, margin: 0, lineHeight: 1.2 }}>{e.name}</h1>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, background: C.hover, borderRadius: 6, padding: '2px 7px', ...NUM }}>{e.code}</span>
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 500, color: C.muted, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {e.designation} · {e.department}
          </div>
          <div className="flex items-center" style={{ gap: 5, marginTop: 5, fontSize: 12, fontWeight: 600, color: C.navy, ...NUM }}>
            <Clock3 size={13} strokeWidth={2.2} style={{ color: C.indigo, flexShrink: 0 }} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {shiftLabel(shift)}{!shift.flexible && <span style={{ color: C.muted, fontWeight: 500 }}> · {shift.grace}m grace</span>}
            </span>
          </div>
        </div>
      </div>

      {/* 2 × 3 stats, hairline dividers */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: '1fr', flex: 1, borderTop: `1px solid ${C.border}` }}>
        <Stat i={0} label="Attendance"
          value={sum.attendanceRate === null ? '—' : `${Math.round(sum.attendanceRate * 100)}%`}
          sub={sum.workingDays ? `${attended} of ${sum.workingDays} days` : 'No working days'}
          muted={sum.attendanceRate === null} />
        <Stat i={1} label="Total worked"
          value={fmtDuration(sum.totalWorkedMin)}
          sub={`${sum.status.present} day${sum.status.present === 1 ? '' : 's'} in office`}
          muted={sum.totalWorkedMin === 0} />
        <Stat i={2} label="Avg per day"
          value={sum.avgWorkedMin === null ? '—' : fmtDuration(sum.avgWorkedMin)}
          sub={`vs ${fmtDuration(shift.end - shift.start)} shift`}
          muted={sum.avgWorkedMin === null} />
        <Stat i={3} label="Late arrivals" tone={C.amber}
          value={String(sum.flags.late)}
          sub={shift.flexible ? notTracked : sum.avgLateMin ? `avg ${fmtDuration(sum.avgLateMin)} late` : 'Always on time'}
          muted={sum.flags.late === 0} />
        <Stat i={4} label="Early outs" tone={C.orange}
          value={String(sum.flags.early)}
          sub={shift.flexible ? notTracked : sum.avgEarlyMin ? `avg ${fmtDuration(sum.avgEarlyMin)} early` : 'Full shift every day'}
          muted={sum.flags.early === 0} />
        <Stat i={5} label="Missing out" tone={C.rose}
          value={String(sum.flags['missing-out'])}
          sub={sum.flags['missing-out'] ? 'Single punch, no exit' : 'Every day closed'}
          muted={sum.flags['missing-out'] === 0} />
      </div>
    </div>
  )
}

function Stat({ i, label, value, sub, muted, tone }: {
  i: number; label: string; value: string; sub: string; muted?: boolean; tone?: string
}) {
  return (
    <div style={{
      padding: '12px 20px', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center',
      borderLeft: i % 2 === 1 ? `1px solid ${C.border}` : 'none',
      borderTop: i >= 2 ? `1px solid ${C.border}` : 'none',
    }}>
      <div style={{ fontSize: 10.5, fontWeight: 700, color: C.muted, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, marginTop: 5, lineHeight: 1.1, color: muted ? C.faint : tone ?? C.navy, ...NUM }}>{value}</div>
      <div style={{ fontSize: 11.5, fontWeight: 500, color: C.muted, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...NUM }}>{sub}</div>
    </div>
  )
}

/* ─── Calendar card ─────────────────────────────────────────────────────── */

const WD_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Day colours per status — a soft background and a darker number. No data is hatched. */
const TILE: Record<DayStatus, { bg: string; num: string }> = {
  'present':    { bg: 'rgba(16,185,129,0.14)', num: '#047857' },
  'absent':     { bg: 'rgba(239,68,68,0.14)',  num: '#B91C1C' },
  'leave':      { bg: 'rgba(59,130,246,0.14)', num: '#1D4ED8' },
  'wfh':        { bg: 'rgba(139,92,246,0.14)', num: '#6D28D9' },
  'holiday':    { bg: 'rgba(245,158,11,0.18)', num: '#92400E' },
  'weekly-off': { bg: '#F1F3F8',               num: '#A0A5BA' },
  'no-data':    { bg: 'repeating-linear-gradient(135deg, #EEF0F5 0 4px, #F8F9FC 4px 8px)', num: '#8B90A7' },
  'upcoming':   { bg: '#F8F9FC',               num: '#C4C8D8' },
}

function dayTitle(d: DayRecord): string {
  const label = d.date === TODAY_ISO && d.status === 'upcoming' ? 'Not in yet' : d.holidayName ?? d.leaveType ?? STATUS_META[d.status].label
  const parts = [fmtDateDay(d.date), label]
  if (d.inMin !== null) parts.push(`In ${fmtTime(d.inMin)}${d.outMin !== null ? ` · Out ${fmtTime(d.outMin)}` : ''}`)
  if (d.flags.length) parts.push(d.flags.map(f => FLAG_META[f].label).join(', '))
  return parts.join(' — ')
}

/** Calendar months touched by the range (usually one). */
function monthsIn(r: DateRange): DateRange[] {
  const out: DateRange[] = []
  let m = monthOf(r)
  for (;;) {
    const mr = monthRange(m.year, m.month0)
    out.push(mr)
    if (mr.to >= r.to) break
    m = m.month0 === 11 ? { year: m.year + 1, month0: 0 } : { year: m.year, month0: m.month0 + 1 }
  }
  return out
}

function CalendarCard({ days, period, onPeriod, onPick, counts }: {
  days: DayRecord[]; period: Period; onPeriod: (p: Period) => void; onPick: (date: string) => void
  counts: Record<DayStatus, number>
}) {
  const byDate = new Map(days.map(d => [d.date, d]))
  const prev = stepMonth(period.range, -1)
  const next = stepMonth(period.range, 1)
  const go = (r: DateRange | null) => { if (r) onPeriod({ preset: 'month', range: r }) }
  const months = monthsIn(period.range)

  return (
    // No overflow clipping here: the period popover has to escape the card.
    <div className="bio-anim flex flex-col" style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 16, animation: 'bioIn 0.3s ease 0.05s both', containerType: 'inline-size' }}>

      {/* Header — light band */}
      <div className="flex items-center justify-between" style={{ gap: 10, padding: '11px 14px 11px 18px', background: C.surface, borderBottom: `1px solid ${C.border}`, borderRadius: '16px 16px 0 0' }}>
        <div className="flex items-center" style={{ gap: 9, minWidth: 0 }}>
          <span className="bio-cal-icon flex items-center justify-center flex-shrink-0" style={{ width: 30, height: 30, borderRadius: 9, background: '#fff', border: `1px solid ${C.border}` }}>
            <CalendarDays size={15} strokeWidth={2} style={{ color: C.indigo }} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: C.navy, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Attendance calendar</div>
            {/* Hint drops out on narrow cards (container query below) instead of being cut mid-word */}
            <div className="bio-cal-hint" style={{ fontSize: 11.5, fontWeight: 500, color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Click a day to open it in the log</div>
          </div>
        </div>
        {/* Period control lives on the calendar it changes */}
        <div className="flex items-center flex-shrink-0" style={{ gap: 6 }}>
          <StepBtn size={34} label="Previous month" disabled={!prev} onClick={() => go(prev)}><ChevronLeft size={16} strokeWidth={2.2} /></StepBtn>
          <PeriodPicker compact value={period} onChange={onPeriod} />
          <StepBtn size={34} label="Next month" disabled={!next} onClick={() => go(next)}><ChevronRight size={16} strokeWidth={2.2} /></StepBtn>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, padding: '12px 16px 14px' }}>
        {months.map((m, mi) => {
          const { year, month0 } = monthOf(m)
          const lead = (weekday(m.from) + 6) % 7   // Monday-first
          const count = eachDay(m.from, m.to).length
          // Always 6 week rows, so the card never changes height between months (no jump).
          const trail = 42 - lead - count
          return (
            <div key={m.from} style={{ marginTop: mi ? 14 : 0 }}>
              {months.length > 1 && <div style={{ fontSize: 12.5, fontWeight: 800, color: C.navy, margin: '2px 2px 8px' }}>{fmtMonth(year, month0)}</div>}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gridTemplateRows: '28px repeat(6, 40px)', gap: '7px 8px', justifyItems: 'center', alignItems: 'center' }}>
                {WD_MON_FIRST.map((w, i) => (
                  <span key={w} style={{ textAlign: 'center', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: i >= 5 ? C.faint : C.muted, alignSelf: 'start', lineHeight: '16px', marginBottom: 12 }}>{w}</span>
                ))}
                {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
                {eachDay(m.from, m.to).map(date => {
                  const d = byDate.get(date)
                  const isToday = date === TODAY_ISO
                  const clickable = !!d && (d.status !== 'upcoming' || isToday)
                  const t = TILE[d?.status ?? 'upcoming']
                  return (
                    <button
                      key={date}
                      title={d ? dayTitle(d) : undefined}
                      aria-label={d ? dayTitle(d) : `${fmtDateDay(date)} — outside the selected period`}
                      aria-current={isToday ? 'date' : undefined}
                      disabled={!clickable}
                      onClick={() => onPick(date)}
                      className="bio-tile flex flex-col items-center justify-center"
                      style={{
                        // Even 40 × 40 square, centred in its column — the column width never stretches it.
                        width: 40, height: 40, padding: 0, border: 'none', borderRadius: 9, fontFamily: FONT,
                        // Today: light blue square, indigo number + dot (no dark fill, no border).
                        background: isToday ? '#E0E7FF' : t.bg, color: isToday ? '#4338CA' : t.num,
                        fontSize: 13, fontWeight: isToday ? 700 : 500, lineHeight: 1, gap: 3, ...NUM,
                        cursor: clickable ? 'pointer' : 'default', opacity: d ? 1 : 0.4,
                        transition: 'transform 0.15s, filter 0.15s',
                      }}
                    >
                      {Number(date.slice(8))}
                      {isToday && <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#4338CA' }} />}
                    </button>
                  )
                })}
                {Array.from({ length: Math.max(0, trail) }, (_, i) => <span key={`t${i}`} />)}
              </div>
            </div>
          )
        })}
      </div>

      {/* Footer — light band with the legend. Every status is always listed (zero = muted) so the
          footer keeps the same height from month to month. */}
      <div className="flex flex-wrap items-center" style={{ gap: '7px 14px', padding: '11px 18px', background: C.surface, borderTop: `1px solid ${C.border}`, borderRadius: '0 0 16px 16px' }}>
        {STATUS_ORDER.map(s => (
          <span key={s} className="inline-flex items-center" style={{ gap: 6, fontSize: 12, fontWeight: 500, color: counts[s] ? C.navy : C.faint }}>
            <span style={{ width: 11, height: 11, borderRadius: 3, background: TILE[s].bg, opacity: counts[s] ? 1 : 0.6 }} />
            {STATUS_META[s].label} <strong style={{ fontWeight: 700, ...NUM }}>{counts[s]}</strong>
          </span>
        ))}
      </div>
    </div>
  )
}

/* ─── Daily log row ─────────────────────────────────────────────────────── */

function Remarks({ d, shift }: { d: DayRecord; shift: Shift }) {
  const line = (text: string, color: string, key?: string) => (
    <span key={key} style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{text}</span>
  )
  switch (d.status) {
    case 'present': {
      if (d.inProgress) {
        return (
          <span className="inline-flex items-center" style={{ gap: 6, fontSize: 12.5, fontWeight: 600, color: C.green }}>
            <span className="bio-pulse" style={{ width: 7, height: 7, borderRadius: '50%', background: '#10B981', animation: 'bioPulse 1.6s ease-in-out infinite' }} />
            In office now{d.flags.includes('late') && <span style={{ color: C.amber }}> · late {fmtDuration(d.lateBy)}</span>}
          </span>
        )
      }
      if (!d.flags.length) return line(shift.flexible ? 'Flexible shift' : 'On time', C.faint)
      return (
        <div>
          {d.flags.includes('late')        && line(`Late by ${fmtDuration(d.lateBy)}`, C.amber, 'l')}
          {d.flags.includes('early')       && line(`Left ${fmtDuration(d.earlyBy)} early`, C.orange, 'e')}
          {d.flags.includes('missing-out') && line('No out-punch', C.rose, 'm')}
        </div>
      )
    }
    case 'holiday':    return line(d.holidayName ?? 'Holiday', C.amber)
    case 'leave':      return line(d.leaveType ?? 'Approved leave', '#2563EB')
    case 'wfh':        return line('Work from home', '#7C3AED')
    case 'absent':     return line('No punch recorded', C.red)
    case 'no-data':    return line('Devices did not sync', C.muted)
    case 'upcoming':   return d.date === TODAY_ISO ? line(`Not in yet · ${fmtTime(shift.start)} shift`, C.muted) : null
    default:           return null
  }
}

/** "3h 36m short" / "1h 08m extra" against the shift length — plain words, no chart. */
function WorkedVsShift({ d, shift }: { d: DayRecord; shift: Shift }) {
  if (d.workedMin === null) return null
  const diff = d.workedMin - (shift.end - shift.start)
  if (Math.abs(diff) <= TARGET_SLACK) return <span style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: C.green, marginTop: 2 }}>Full shift</span>
  return (
    <span style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginTop: 2, color: diff < 0 ? C.amber : C.green, ...NUM }}>
      {fmtDuration(Math.abs(diff))} {diff < 0 ? 'short' : 'extra'}
    </span>
  )
}

function DayRow({ d, shift, last, flash, selected, refCb, onOpen }: {
  d: DayRecord; shift: Shift; last: boolean; flash: boolean; selected: boolean
  refCb: (el: HTMLDivElement | null) => void; onOpen: () => void
}) {
  const isToday = d.date === TODAY_ISO
  // Today before the first punch is not 'upcoming' — the day has started.
  const meta = isToday && d.status === 'upcoming'
    ? { label: 'Not in yet', color: C.muted, bg: C.hover }
    : STATUS_META[d.status]
  const offDay = d.status === 'weekly-off' || d.status === 'holiday'
  const hasPunches = d.punches.length > 0
  const time = (m: number | null, pending?: boolean) => (
    <span style={{ fontSize: 13.5, fontWeight: 600, color: m === null ? C.faint : C.navy, ...NUM }}>
      {m === null ? (pending ? '…' : '—') : fmtTime(m)}
    </span>
  )

  return (
    <div
      ref={refCb}
      role={hasPunches ? 'button' : undefined}
      tabIndex={hasPunches ? 0 : undefined}
      onClick={hasPunches ? onOpen : undefined}
      onKeyDown={hasPunches ? ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onOpen() } } : undefined}
      aria-label={hasPunches ? `Open punches for ${fmtDateDay(d.date)}` : undefined}
      className={hasPunches ? 'bio-day cursor-pointer' : undefined}
      style={{
        display: 'grid', gridTemplateColumns: COLS, columnGap: 12, alignItems: 'center',
        padding: '0 20px', minHeight: 56, borderBottom: last ? 'none' : `1px solid ${C.border}`,
        background: flash || selected ? 'rgba(99,102,241,0.08)' : offDay ? '#FBFBFD' : '#fff',
        boxShadow: selected ? `inset 3px 0 0 ${C.indigo}` : 'none',
        transition: 'background 0.5s ease', scrollMarginTop: 60,
      }}
    >
      {/* Date */}
      <div style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: offDay ? C.muted : C.navy, whiteSpace: 'nowrap', ...NUM }}>{fmtDateDay(d.date)}</span>
        {isToday && <span style={{ display: 'inline-block', marginTop: 3, fontSize: 9.5, fontWeight: 800, color: C.indigo, background: C.indigoTint, borderRadius: 20, padding: '1px 7px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Today</span>}
      </div>

      {/* Status */}
      <span>
        <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, color: meta.color, background: meta.bg, whiteSpace: 'nowrap' }}>
          {meta.label}
        </span>
      </span>

      {/* In / Out */}
      {time(d.inMin)}
      {time(d.outMin, d.inProgress)}

      {/* Worked + plain-words comparison with the shift */}
      <div>
        <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: d.workedMin === null ? C.faint : C.navy, ...NUM }}>
          {d.workedMin === null ? (d.inProgress ? '…' : '—') : fmtDuration(d.workedMin)}
        </span>
        <WorkedVsShift d={d} shift={shift} />
      </div>

      {/* Remarks */}
      <div style={{ minWidth: 0 }}><Remarks d={d} shift={shift} /></div>

      {/* Punches */}
      {hasPunches ? (
        <span className="inline-flex items-center" style={{ gap: 5, fontSize: 13, fontWeight: 700, color: C.navy, ...NUM }} title={`${d.punches.length} punches — open for times and devices`}>
          <Fingerprint size={14} strokeWidth={2} style={{ color: C.indigo }} />
          {d.punches.length}
          <ChevronRight size={15} strokeWidth={2.2} style={{ color: C.muted, marginLeft: 'auto' }} />
        </span>
      ) : <span style={{ fontSize: 13, color: C.faint }}>—</span>}
    </div>
  )
}
