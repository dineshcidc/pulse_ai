/* Screen 3 — Day drawer (Admin). Flow doc §6.
   Off-canvas panel from the right, same shell as the app's Notifications / Quick Access
   drawers: dim overlay, 460px panel, header · scrolling body · footer. Read-only. */
import { useEffect, useRef, useState } from 'react'
import {
  ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, Clock3, Fingerprint, Info,
  LogIn, LogOut, Timer, TriangleAlert, X,
} from 'lucide-react'
import {
  DEVICES, DEVICE_BY_ID, EMPLOYEE_BY_ID, FLAG_META, SHIFTS, STATUS_META,
  daysFor, fmtDateLong, fmtDuration, fmtTime, shiftLabel,
  type DayRecord, type MergedPunch, type Shift,
} from './biometricData'
import { Avatar } from './biometricUI'
import { C, FONT, NUM } from './biometricTheme'

interface Props {
  empId: string
  date: string
  /** Dates the ‹ › arrows (and ← → keys) step through — the days that have punches. */
  dates: string[]
  onDate: (date: string) => void
  onClose: () => void
}

/** One colour per device, in DEVICES order. */
const DEVICE_TONE = ['#6366F1', '#0D9488', '#D97706', '#DB2777']
const deviceTone = (id: string) => DEVICE_TONE[Math.max(0, DEVICES.findIndex(d => d.id === id)) % DEVICE_TONE.length]

const EXIT_MS = 180

export default function BiometricDayDrawer({ empId, date, dates, onDate, onClose }: Props) {
  const e = EMPLOYEE_BY_ID[empId]
  const shift = SHIFTS[e.shift]
  const d = daysFor(empId, { from: date, to: date })[0]
  const [closing, setClosing] = useState(false)
  // Device filter remembers which day it was set on, so a new day starts at 'All devices'.
  const [devSel, setDevSel] = useState<{ date: string; id: string }>({ date, id: 'all' })
  const device = devSel.date === date ? devSel.id : 'all'
  const setDevice = (id: string) => setDevSel({ date, id })
  const panelRef = useRef<HTMLDivElement>(null)

  const pos  = dates.indexOf(date)
  const prev = pos > 0 ? dates[pos - 1] : null
  const next = pos >= 0 && pos < dates.length - 1 ? dates[pos + 1] : null

  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const close = () => {
    if (reduce) { onClose(); return }
    setClosing(true)
    setTimeout(onClose, EXIT_MS)
  }

  // Keyboard: Esc closes, ← / → step days. Focus moves into the panel on open.
  useEffect(() => {
    panelRef.current?.focus()
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') close()
      if (ev.key === 'ArrowLeft'  && prev) onDate(prev)
      if (ev.key === 'ArrowRight' && next) onDate(next)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const meta = STATUS_META[d.status]
  const devicesUsed = DEVICES.filter(dev => d.punches.some(p => p.deviceId === dev.id))
  const shown = device === 'all' ? d.punches : d.punches.filter(p => p.deviceId === device)
  const firstMin = d.punches[0]?.min
  const lastMin  = d.punches[d.punches.length - 1]?.min

  return (
    <>
      <style>{`
        @keyframes bdFade  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes bdIn    { from { transform: translateX(100%) } to { transform: none } }
        @keyframes bdOut   { from { transform: none } to { transform: translateX(100%) } }
        @keyframes bdFadeO { from { opacity: 1 } to { opacity: 0 } }
        @keyframes bdItem  { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
        .bd-icon:hover:not(:disabled) { background: ${C.hover} !important; color: ${C.navy} !important }
        .bd-chip:hover { border-color: #C9CCF8 !important }
        .bd-panel:focus { outline: none }
        @media (prefers-reduced-motion: reduce) { .bd-anim { animation: none !important } }
      `}</style>

      {/* Overlay */}
      <div
        className="bd-anim"
        onClick={close}
        style={{ position: 'fixed', inset: 0, zIndex: 8000, background: 'rgba(10,12,28,0.25)', animation: `${closing ? 'bdFadeO' : 'bdFade'} ${closing ? EXIT_MS : 200}ms ease both` }}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Punches for ${e.name} on ${fmtDateLong(date)}`}
        tabIndex={-1}
        className="bd-panel bd-anim"
        style={{
          position: 'fixed', top: 0, right: 0, bottom: 0, width: 460, maxWidth: '100vw', zIndex: 8001,
          background: '#fff', borderLeft: `1px solid ${C.border}`, boxShadow: '-8px 0 40px rgba(28,32,53,0.13)',
          display: 'flex', flexDirection: 'column', fontFamily: FONT,
          animation: `${closing ? 'bdOut' : 'bdIn'} ${closing ? EXIT_MS : 240}ms cubic-bezier(0.22, 1, 0.36, 1) both`,
        }}
      >
        {/* ── Header (light band) ───────────────────────────── */}
        <div style={{ padding: '18px 20px 16px 24px', background: C.surface, borderBottom: `1px solid ${C.border}` }}>
          <div className="flex items-center justify-between" style={{ gap: 12 }}>
            <div className="flex items-center" style={{ gap: 9, minWidth: 0 }}>
              <Avatar e={e} size={28} />
              <span style={{ fontSize: 12.5, fontWeight: 700, color: C.navy, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.name}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, background: '#fff', border: `1px solid ${C.border}`, borderRadius: 6, padding: '1px 6px', ...NUM }}>{e.code}</span>
            </div>
            <div className="flex items-center flex-shrink-0" style={{ gap: 6 }}>
              <IconBtn label={prev ? `Previous day with punches (${fmtDateLong(prev)})` : 'No earlier day'} disabled={!prev} onClick={() => prev && onDate(prev)}>
                <ChevronLeft size={16} strokeWidth={2.2} />
              </IconBtn>
              <IconBtn label={next ? `Next day with punches (${fmtDateLong(next)})` : 'No later day'} disabled={!next} onClick={() => next && onDate(next)}>
                <ChevronRight size={16} strokeWidth={2.2} />
              </IconBtn>
              <span style={{ width: 1, height: 20, background: C.border, margin: '0 2px' }} />
              <IconBtn label="Close" onClick={close}><X size={15} strokeWidth={2.2} /></IconBtn>
            </div>
          </div>

          <div style={{ fontSize: 19, fontWeight: 800, color: C.navy, marginTop: 14, lineHeight: 1.25, ...NUM }}>{fmtDateLong(date)}</div>
          <div className="flex items-center flex-wrap" style={{ gap: 6, marginTop: 9 }}>
            <Chip color={meta.color} bg={meta.bg}>{d.inProgress ? 'In office now' : meta.label}</Chip>
            {d.flags.includes('late')        && <Chip color={FLAG_META.late.color} bg={FLAG_META.late.bg}>Late by {fmtDuration(d.lateBy)}</Chip>}
            {d.flags.includes('early')       && <Chip color={FLAG_META.early.color} bg={FLAG_META.early.bg}>Left {fmtDuration(d.earlyBy)} early</Chip>}
            {d.flags.includes('missing-out') && <Chip color={FLAG_META['missing-out'].color} bg={FLAG_META['missing-out'].bg}>No out-punch</Chip>}
            {d.status === 'present' && !d.flags.length && !d.inProgress && <Chip color={C.green} bg="rgba(16,185,129,0.10)">On time</Chip>}
          </div>
        </div>

        {/* ── Body ──────────────────────────────────────────── */}
        <div key={date} style={{ flex: 1, overflowY: 'auto', padding: '18px 24px 24px' }}>
          <Summary d={d} shift={shift} />

          {d.flags.includes('missing-out') && (
            <Callout tone={C.rose} bg="rgba(244,63,94,0.07)" Icon={TriangleAlert}>
              Only one punch was recorded, so there's no exit time and worked hours can't be counted.
            </Callout>
          )}
          {d.inProgress && (
            <Callout tone={C.green} bg="rgba(16,185,129,0.08)" Icon={Clock3}>
              Still in the office. Out time and worked hours appear after the last punch of the day syncs.
            </Callout>
          )}

          {/* Punch log */}
          <div className="flex items-center justify-between" style={{ marginTop: 22, gap: 10 }}>
            <div className="flex items-center" style={{ gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 800, color: C.navy }}>Punch log</span>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, background: C.hover, borderRadius: 20, padding: '2px 9px', ...NUM }}>{d.punches.length}</span>
            </div>
            {d.duplicates > 0 && (
              <span style={{ fontSize: 11.5, fontWeight: 500, color: C.muted }} title="Two punches on the same device in the same minute are shown once">
                {d.duplicates} double tap{d.duplicates === 1 ? '' : 's'} merged
              </span>
            )}
          </div>

          {/* Device filter */}
          {devicesUsed.length > 1 && (
            <div className="flex flex-wrap" style={{ gap: 6, marginTop: 12 }} role="group" aria-label="Filter by device">
              <DeviceChip on={device === 'all'} onClick={() => setDevice('all')} label="All devices" count={d.punches.length} />
              {devicesUsed.map(dev => (
                <DeviceChip
                  key={dev.id} on={device === dev.id} onClick={() => setDevice(dev.id)}
                  label={dev.name} count={d.punches.filter(p => p.deviceId === dev.id).length} tone={deviceTone(dev.id)}
                />
              ))}
            </div>
          )}

          {/* Vertical list */}
          <ol style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, position: 'relative' }}>
            {shown.map((p, i) => (
              <PunchItem
                key={`${p.min}-${p.deviceId}`}
                p={p}
                index={i}
                last={i === shown.length - 1}
                role={p.min === firstMin && i === 0 && device === 'all'
                  ? 'first'
                  : p.min === lastMin && i === shown.length - 1 && device === 'all' && !d.inProgress && d.punches.length > 1
                    ? 'last'
                    : d.inProgress && i === shown.length - 1 && device === 'all' ? 'latest' : null}
              />
            ))}
          </ol>
        </div>

        {/* ── Footer (light band) ───────────────────────────── */}
        <div className="flex items-start" style={{ gap: 9, padding: '13px 24px', background: C.surface, borderTop: `1px solid ${C.border}` }}>
          <Info size={15} strokeWidth={2} style={{ color: C.muted, flexShrink: 0, marginTop: 1 }} />
          <span style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>
            Biometric records come straight from the devices and can't be edited here. Corrections go through the employee's attendance request.
            <span style={{ display: 'block', marginTop: 3, color: C.faint }}>Tip: use ← → to move between days, Esc to close.</span>
          </span>
        </div>
      </div>
    </>
  )
}

/* ─── Pieces ────────────────────────────────────────────────────────────── */

function IconBtn({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="bd-icon flex items-center justify-center"
      style={{
        width: 34, height: 34, borderRadius: 10, border: `1px solid ${C.border}`, background: '#fff',
        color: disabled ? C.faint : C.muted, cursor: disabled ? 'not-allowed' : 'pointer', transition: 'all 0.15s',
      }}
    >
      {children}
    </button>
  )
}

function Chip({ color, bg, children }: { color: string; bg: string; children: React.ReactNode }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, color, background: bg, whiteSpace: 'nowrap', ...NUM }}>
      {children}
    </span>
  )
}

function Callout({ tone, bg, Icon, children }: { tone: string; bg: string; Icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="flex items-start" style={{ gap: 9, marginTop: 14, padding: '11px 13px', borderRadius: 12, background: bg, border: `1px solid ${tone}33` }}>
      <Icon size={15} strokeWidth={2.2} style={{ color: tone, flexShrink: 0, marginTop: 1 }} />
      <span style={{ fontSize: 12.5, color: C.navy, lineHeight: 1.5 }}>{children}</span>
    </div>
  )
}

/** 2 × 2 summary: In · Out · Worked · Shift, each with a plain-words line. */
function Summary({ d, shift }: { d: DayRecord; shift: Shift }) {
  const shiftLen = shift.end - shift.start
  const diff = d.workedMin === null ? null : d.workedMin - shiftLen

  const inSub = d.inMin === null ? '—'
    : shift.flexible ? 'Flexible shift'
    : d.lateBy ? `Late by ${fmtDuration(d.lateBy)}` : 'On time'
  const outSub = d.inProgress ? 'Still in office'
    : d.flags.includes('missing-out') ? 'No out-punch'
    : d.outMin === null ? '—'
    : shift.flexible ? 'Flexible shift'
    : d.earlyBy ? `${fmtDuration(d.earlyBy)} before shift end` : 'After shift end'
  const workSub = diff === null ? (d.inProgress ? 'Counting…' : d.flags.includes('missing-out') ? 'Needs an out-punch' : '—')
    : Math.abs(diff) <= 5 ? 'Full shift'
    : `${fmtDuration(Math.abs(diff))} ${diff < 0 ? 'short' : 'extra'}`

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: `1px solid ${C.border}`, borderRadius: 14, overflow: 'hidden' }}>
      <SumCell i={0} Icon={LogIn}  label="In"     value={d.inMin === null ? '—' : fmtTime(d.inMin)}
        sub={inSub}  subTone={d.lateBy ? C.amber : d.inMin === null ? C.faint : C.green} />
      <SumCell i={1} Icon={LogOut} label="Out"    value={d.outMin === null ? (d.inProgress ? '…' : '—') : fmtTime(d.outMin)}
        sub={outSub} subTone={d.earlyBy ? C.orange : d.flags.includes('missing-out') ? C.rose : d.outMin === null ? C.muted : C.green} />
      <SumCell i={2} Icon={Timer}  label="Worked" value={d.workedMin === null ? (d.inProgress ? '…' : '—') : fmtDuration(d.workedMin)}
        sub={workSub} subTone={diff === null ? C.muted : diff < -5 ? C.amber : C.green} />
      <SumCell i={3} Icon={Clock3} label="Shift"  value={shift.flexible ? 'Flexible' : `${fmtTime(shift.start)}–${fmtTime(shift.end)}`}
        sub={shift.flexible ? `${fmtDuration(shiftLen)} expected` : `${shift.name} · ${shift.grace}m grace`} subTone={C.muted}
        title={shiftLabel(shift)} />
    </div>
  )
}

function SumCell({ i, Icon, label, value, sub, subTone, title }: {
  i: number; Icon: React.ElementType; label: string; value: string; sub: string; subTone: string; title?: string
}) {
  return (
    <div title={title} style={{
      padding: '13px 16px 14px', minWidth: 0,
      borderLeft: i % 2 === 1 ? `1px solid ${C.border}` : 'none',
      borderTop: i >= 2 ? `1px solid ${C.border}` : 'none',
    }}>
      <div className="flex items-center" style={{ gap: 6 }}>
        <Icon size={13} strokeWidth={2.2} style={{ color: C.muted }} />
        <span style={{ fontSize: 10.5, fontWeight: 700, color: C.muted, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{label}</span>
      </div>
      <div style={{ fontSize: 20, fontWeight: 800, color: value === '—' || value === '…' ? C.faint : C.navy, marginTop: 6, lineHeight: 1.1, whiteSpace: 'nowrap', ...NUM }}>{value}</div>
      <div style={{ fontSize: 11.5, fontWeight: 600, color: subTone, marginTop: 5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...NUM }}>{sub}</div>
    </div>
  )
}

function DeviceChip({ on, onClick, label, count, tone }: { on: boolean; onClick: () => void; label: string; count: number; tone?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className="bd-chip inline-flex items-center cursor-pointer"
      style={{
        gap: 7, height: 30, padding: '0 11px', borderRadius: 20, fontFamily: FONT, fontSize: 12, fontWeight: 600,
        border: `1px solid ${on ? C.indigo : C.border}`, background: on ? C.indigoTint : '#fff', color: on ? C.indigo : C.navy,
        transition: 'all 0.15s',
      }}
    >
      {tone && <span style={{ width: 7, height: 7, borderRadius: '50%', background: tone }} />}
      {label}
      <span style={{ fontWeight: 700, color: on ? C.indigo : C.muted, ...NUM }}>{count}</span>
    </button>
  )
}

/** One punch: time · node on a vertical rail · device. First In / Last Out labelled. */
function PunchItem({ p, index, last, role }: { p: MergedPunch; index: number; last: boolean; role: 'first' | 'last' | 'latest' | null }) {
  const dev = DEVICE_BY_ID[p.deviceId]
  const tone = deviceTone(p.deviceId)
  const tag = role === 'first'
    ? { text: 'First in', Icon: ArrowDownToLine, color: C.green, bg: 'rgba(16,185,129,0.10)' }
    : role === 'last'
      ? { text: 'Last out', Icon: ArrowUpFromLine, color: C.indigo, bg: C.indigoTint }
      : role === 'latest'
        ? { text: 'Latest', Icon: Fingerprint, color: C.green, bg: 'rgba(16,185,129,0.10)' }
        : null

  return (
    <li
      className="bd-anim"
      style={{
        display: 'grid', gridTemplateColumns: '52px 20px minmax(0, 1fr)', columnGap: 10, alignItems: 'start',
        animation: `bdItem 0.25s ease ${Math.min(index, 14) * 0.02}s both`,
      }}
    >
      {/* Time */}
      <span style={{ fontSize: 13.5, fontWeight: 700, color: C.navy, lineHeight: '20px', paddingTop: 8, ...NUM }}>{fmtTime(p.min)}</span>

      {/* Rail + node */}
      <span style={{ position: 'relative', alignSelf: 'stretch', display: 'flex', justifyContent: 'center' }}>
        <span style={{ position: 'absolute', top: index === 0 ? 18 : 0, bottom: last ? 'calc(100% - 18px)' : 0, width: 2, background: C.border, borderRadius: 2 }} />
        <span style={{
          position: 'relative', marginTop: 13, width: 10, height: 10, borderRadius: '50%',
          background: role ? tag!.color : '#fff', border: `2px solid ${role ? tag!.color : tone}`,
          boxShadow: role ? `0 0 0 3px ${tag!.bg}` : 'none',
        }} />
      </span>

      {/* Device + tags */}
      <span
        className="flex items-center flex-wrap"
        style={{ gap: 7, minHeight: 36, padding: '8px 0', borderBottom: last ? 'none' : `1px dashed ${C.border}` }}
      >
        <span className="inline-flex items-center" style={{ gap: 6, fontSize: 13, fontWeight: 600, color: C.navy }} title={dev?.location}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: tone }} />
          {dev?.name ?? p.deviceId}
        </span>
        {tag && (
          <span className="inline-flex items-center" style={{ gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 700, color: tag.color, background: tag.bg }}>
            <tag.Icon size={11} strokeWidth={2.4} /> {tag.text}
          </span>
        )}
        {p.count > 1 && (
          <span title={`${p.count} punches in the same minute on this device — shown once`} style={{ padding: '2px 7px', borderRadius: 20, fontSize: 11, fontWeight: 700, color: C.muted, background: C.hover, ...NUM }}>
            ×{p.count} double tap
          </span>
        )}
      </span>
    </li>
  )
}
