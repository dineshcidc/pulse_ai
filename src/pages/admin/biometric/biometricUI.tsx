/* Shared UI bits for the Biometric Attendance screens (list, employee view, day drawer). */
import { useState } from 'react'
import { CalendarDays, ChevronDown, Check, Download, FileSpreadsheet, Rows3 } from 'lucide-react'
import {
  RANGE_LIMITS, TODAY_ISO, fmtDate, fmtMonth, isWholeMonth, monthOf, presetRange, avatarUrl,
  type BioEmployee, type RangePreset,
} from './biometricData'
import { C, FONT, NUM, periodLabel, rangeText, useClickOutside, type ExportKind, type Period } from './biometricTheme'


/* ─── Avatar ──────────────────────────────────────────────────────────────── */
export function Avatar({ e, size = 34 }: { e: BioEmployee; size?: number }) {
  return (
    <img
      src={avatarUrl(e, size * 2)}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, background: C.hover }}
    />
  )
}


const POPOVER: React.CSSProperties = {
  position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 50,
  background: '#fff', border: `1px solid ${C.border}`, borderRadius: 14,
  boxShadow: '0 16px 40px rgba(28,32,53,0.14)', padding: 6,
}

/* ─── Select box (native select, house style) ─────────────────────────────── */
export function SelectBox({ width, value, onChange, children, label }: {
  width: number; value: string; onChange: (v: string) => void; children: React.ReactNode; label: string
}) {
  return (
    <div style={{ position: 'relative', width, flexShrink: 0 }}>
      <select
        aria-label={label}
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          width: '100%', boxSizing: 'border-box', height: 38, paddingLeft: 12, paddingRight: 32,
          border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, fontWeight: 500, color: C.navy,
          background: C.surface, outline: 'none', fontFamily: FONT, cursor: 'pointer',
          appearance: 'none', WebkitAppearance: 'none', transition: 'border-color 0.15s, background 0.15s',
        }}
        onFocus={e => { e.currentTarget.style.borderColor = C.indigo; e.currentTarget.style.background = '#fff' }}
        onBlur={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.surface }}
      >
        {children}
      </select>
      <ChevronDown size={15} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#B0B4C8', pointerEvents: 'none' }} />
    </div>
  )
}

/* ─── Period picker (presets + custom range) ──────────────────────────────── */

const PRESETS: { key: Exclude<RangePreset, 'custom' | 'month'>; label: string }[] = [
  { key: 'this-week',  label: 'This week'  },
  { key: 'this-month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
]


/** compact = label only (a whole month shows its name); used in the narrow calendar rail. */
export function PeriodPicker({ value, onChange, compact }: { value: Period; onChange: (p: Period) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(value.range.from)
  const [to, setTo]     = useState(value.range.to > TODAY_ISO ? TODAY_ISO : value.range.to)
  const ref = useClickOutside<HTMLDivElement>(open, () => setOpen(false))

  const toggle = () => {
    if (!open) { setFrom(value.range.from); setTo(value.range.to > TODAY_ISO ? TODAY_ISO : value.range.to) }
    setOpen(o => !o)
  }
  const customValid = from && to && from <= to && from >= RANGE_LIMITS.from && to <= RANGE_LIMITS.to

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={toggle}
        aria-expanded={open}
        className="flex items-center cursor-pointer"
        style={{
          height: 40, padding: '0 12px 0 12px', gap: 9, borderRadius: 10, fontFamily: FONT,
          border: `1px solid ${open ? C.indigo : C.border}`, background: '#fff', color: C.navy,
          transition: 'border-color 0.15s',
        }}
      >
        <CalendarDays size={15} strokeWidth={2} style={{ color: C.indigo }} />
        <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
          {compact && isWholeMonth(value.range) ? fmtMonth(monthOf(value.range).year, monthOf(value.range).month0) : periodLabel(value)}
        </span>
        {/* A stepped month already names its range ('October 2026') — don't repeat it. */}
        {!compact && value.preset !== 'month' && <span style={{ fontSize: 12.5, fontWeight: 500, color: C.muted, ...NUM }}>{rangeText(value.range)}</span>}
        <ChevronDown size={15} style={{ color: '#B0B4C8', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>

      {open && (
        <div role="dialog" aria-label="Choose period" style={{ ...POPOVER, width: 300 }}>
          {PRESETS.map(p => {
            const r = presetRange(p.key)
            const on = value.preset === p.key
            return (
              <button
                key={p.key}
                onClick={() => { onChange({ preset: p.key, range: r }); setOpen(false) }}
                className="flex items-center w-full cursor-pointer"
                style={{ gap: 10, padding: '9px 10px', borderRadius: 9, border: 'none', fontFamily: FONT, textAlign: 'left', background: on ? C.indigoTint : 'transparent' }}
                onMouseEnter={e => { if (!on) e.currentTarget.style.background = C.surface }}
                onMouseLeave={e => { if (!on) e.currentTarget.style.background = 'transparent' }}
              >
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: on ? C.indigo : C.navy }}>{p.label}</span>
                  <span style={{ display: 'block', fontSize: 11.5, fontWeight: 500, color: C.muted, marginTop: 1, ...NUM }}>{rangeText(r)}</span>
                </span>
                {on && <Check size={15} strokeWidth={2.6} style={{ color: C.indigo }} />}
              </button>
            )
          })}

          <div style={{ height: 1, background: C.border, margin: '6px 4px' }} />

          <div style={{ padding: '6px 10px 8px' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Custom range</span>
            <div className="flex items-center" style={{ gap: 8, marginTop: 8 }}>
              <DateInput label="From" value={from} min={RANGE_LIMITS.from} max={to || RANGE_LIMITS.to} onChange={setFrom} />
              <DateInput label="To"   value={to}   min={from || RANGE_LIMITS.from} max={RANGE_LIMITS.to} onChange={setTo} />
            </div>
            <span style={{ display: 'block', fontSize: 11, color: C.muted, marginTop: 7 }}>
              Records available from {fmtDate(RANGE_LIMITS.from)} to today.
            </span>
            <button
              disabled={!customValid}
              onClick={() => { onChange({ preset: 'custom', range: { from, to } }); setOpen(false) }}
              className="w-full"
              style={{
                marginTop: 10, height: 36, borderRadius: 9, border: 'none', fontFamily: FONT, fontSize: 13, fontWeight: 700,
                background: customValid ? C.indigo : '#E4E6F0', color: customValid ? '#fff' : C.muted,
                cursor: customValid ? 'pointer' : 'not-allowed', transition: 'background 0.15s',
              }}
              onMouseEnter={e => { if (customValid) e.currentTarget.style.background = C.indigoHover }}
              onMouseLeave={e => { if (customValid) e.currentTarget.style.background = C.indigo }}
            >
              Apply range
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function DateInput({ label, value, min, max, onChange }: { label: string; value: string; min: string; max: string; onChange: (v: string) => void }) {
  return (
    <input
      type="date"
      aria-label={label}
      value={value}
      min={min}
      max={max}
      onChange={e => onChange(e.target.value)}
      style={{
        flex: 1, minWidth: 0, height: 36, padding: '0 8px', borderRadius: 9, fontFamily: FONT, fontSize: 12.5,
        border: `1px solid ${C.border}`, background: C.surface, color: C.navy, outline: 'none', ...NUM,
      }}
      onFocus={e => { e.currentTarget.style.borderColor = C.indigo; e.currentTarget.style.background = '#fff' }}
      onBlur={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.surface }}
    />
  )
}

/* ─── Export menu ─────────────────────────────────────────────────────────── */

export function ExportMenu({ onExport, summaryHint, detailHint }: {
  onExport: (k: ExportKind) => void; summaryHint: string; detailHint: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useClickOutside<HTMLDivElement>(open, () => setOpen(false))
  const items: { k: ExportKind; Icon: React.ElementType; title: string; hint: string }[] = [
    { k: 'summary', Icon: FileSpreadsheet, title: 'Summary',          hint: summaryHint },
    { k: 'detail',  Icon: Rows3,           title: 'Day-wise detail',  hint: detailHint  },
  ]
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex items-center cursor-pointer"
        style={{
          height: 40, padding: '0 14px', gap: 7, borderRadius: 10, fontFamily: FONT, fontSize: 13, fontWeight: 700,
          border: `1px solid ${open ? C.indigo : C.border}`, background: '#fff', color: C.navy, transition: 'border-color 0.15s',
        }}
      >
        <Download size={15} strokeWidth={2.2} /> Export
        <ChevronDown size={14} style={{ color: '#B0B4C8', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>
      {open && (
        <div role="menu" style={{ ...POPOVER, width: 280 }}>
          {items.map(({ k, Icon, title, hint }) => (
            <button
              key={k}
              role="menuitem"
              onClick={() => { onExport(k); setOpen(false) }}
              className="flex items-start w-full cursor-pointer"
              style={{ gap: 11, padding: '10px 10px', borderRadius: 9, border: 'none', background: 'transparent', fontFamily: FONT, textAlign: 'left' }}
              onMouseEnter={e => { e.currentTarget.style.background = C.surface }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
            >
              <span className="flex items-center justify-center flex-shrink-0" style={{ width: 32, height: 32, borderRadius: 9, background: C.indigoTint }}>
                <Icon size={16} strokeWidth={2} style={{ color: C.indigo }} />
              </span>
              <span>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: C.navy }}>{title} <span style={{ fontWeight: 500, color: C.muted }}>· CSV</span></span>
                <span style={{ display: 'block', fontSize: 11.5, color: C.muted, marginTop: 2, lineHeight: 1.45 }}>{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
