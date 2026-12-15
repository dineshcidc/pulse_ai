/* Non-component shared pieces for Biometric Attendance (kept out of .tsx files so
   React fast refresh works): theme tokens, period helpers, the click-outside hook and the
   list page's filter state. */
import { useEffect, useRef } from 'react'
import { TODAY_ISO, fmtDate, fmtMonth, monthOf, type DateRange, type RangePreset } from './biometricData'

/* ─── Theme tokens (same values as the rest of the admin app) ─────────────── */
export const C = {
  navy:    '#1C2035',
  border:  '#E8EAF2',
  muted:   '#8B90A7',
  faint:   '#C4C8D8',
  hover:   '#F0F2F8',
  surface: '#F7F8FC',
  rowHover:'#FAFBFE',
  indigo:  '#6366F1',
  indigoHover: '#5B5FDE',
  indigoTint:  'rgba(99,102,241,0.10)',
  green:   '#059669',
  amber:   '#B45309',
  orange:  '#C2410C',
  red:     '#DC2626',
  rose:    '#E11D48',
  sub:     '#787878',
}

export const FONT = "'DM Sans', system-ui, sans-serif"

/** Tabular numerals so columns of times / counts line up. */
export const NUM: React.CSSProperties = { fontVariantNumeric: 'tabular-nums' }

/* ─── Click-outside hook for popovers ─────────────────────────────────────── */
export function useClickOutside<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (ev: MouseEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) onClose()
    }
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  return ref
}

export type ExportKind = 'summary' | 'detail'

/* ─── Period ──────────────────────────────────────────────────────────────── */
export interface Period { preset: RangePreset; range: DateRange }

export const PRESET_LABEL: Record<RangePreset, string> = {
  'this-week': 'This week', 'this-month': 'This month', 'last-month': 'Last month', 'month': 'Month', 'custom': 'Custom range',
}

/** Button label: a stepped month reads as its name ('October 2026'). */
export function periodLabel(p: Period): string {
  if (p.preset === 'month') { const m = monthOf(p.range); return fmtMonth(m.year, m.month0) }
  return PRESET_LABEL[p.preset]
}

/** '01 Dec – 15 Dec 2026' — the end is capped at today. */
export function rangeText(r: DateRange): string {
  const to = r.to > TODAY_ISO ? TODAY_ISO : r.to
  const sameYear = r.from.slice(0, 4) === to.slice(0, 4)
  const from = sameYear ? fmtDate(r.from).slice(0, 6) : fmtDate(r.from)
  return r.from === to ? fmtDate(to) : `${from} – ${fmtDate(to)}`
}

/* ─── List page filter state (owned by the module) ────────────────────────── */
export type ShowFilter = 'all' | 'absent' | 'late' | 'early' | 'missing-out'

export type SortKey = 'name' | 'attendance' | 'absent' | 'late' | 'early' | 'missing' | 'leave' | 'avg' | 'total'

export interface ListState {
  search: string
  dept: string
  show: ShowFilter
  sort: { key: SortKey; dir: 'asc' | 'desc' }
  page: number
}

export const INITIAL_LIST_STATE: ListState = {
  search: '', dept: 'all', show: 'all', sort: { key: 'name', dir: 'asc' }, page: 1,
}
