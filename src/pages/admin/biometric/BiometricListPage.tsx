/* Screen 1 — Biometric Attendance list (Admin). Flow doc §4. */
import { useMemo } from 'react'
import {
  Search, ChevronRight, ChevronLeft, ChevronUp, ChevronDown, Fingerprint,
  UserCheck, UserX, Clock, LogOut, Timer, SearchX,
} from 'lucide-react'
import {
  BIO_EMPLOYEES, DEPARTMENTS, SHIFTS,
  employeeSummary, fmtDuration, orgSummary, shiftLabel,
  type BioEmployee, type DaySummary,
} from './biometricData'
import { Avatar, ExportMenu, PeriodPicker, SelectBox } from './biometricUI'
import { C, FONT, NUM, type ListState, type Period, type ShowFilter, type SortKey } from './biometricTheme'
import { exportAttendance } from './biometricExport'

/* ─── Types ─────────────────────────────────────────────────────────────── */


interface Props {
  period: Period
  onPeriod: (p: Period) => void
  state: ListState
  onState: (s: ListState) => void
  onOpen: (empId: string, orderedIds: string[]) => void
}

interface Row { e: BioEmployee; s: DaySummary }

const PAGE_SIZE = 10

const SHOW_LABEL: Record<ShowFilter, string> = {
  'all': 'All employees', 'absent': 'Has absences', 'late': 'Has late arrivals',
  'early': 'Has early outs', 'missing-out': 'Has missing out-punch',
}

/* Grid columns — header and rows share this. */
// Sized so all 10 columns fit a 1280px laptop without sideways scroll (min total ≈ 900px).
const COLS = 'minmax(160px, 1.6fr) repeat(8, minmax(78px, 1fr)) 24px'

/* ─── Page ──────────────────────────────────────────────────────────────── */

export default function BiometricListPage({ period, onPeriod, state, onState, onOpen }: Props) {
  const set = (patch: Partial<ListState>) => onState({ ...state, page: 1, ...patch })

  const org = useMemo(() => orgSummary(period.range), [period.range])

  const rows: Row[] = useMemo(
    () => BIO_EMPLOYEES.map(e => ({ e, s: employeeSummary(e.id, period.range) })),
    [period.range],
  )

  const absentPeople = rows.filter(r => r.s.status.absent > 0).length

  const filtered = useMemo(() => {
    const q = state.search.trim().toLowerCase()
    const out = rows.filter(({ e, s }) => {
      if (q && !e.name.toLowerCase().includes(q) && !e.code.toLowerCase().includes(q)) return false
      if (state.dept !== 'all' && e.department !== state.dept) return false
      if (state.show === 'absent'      && s.status.absent === 0) return false
      if (state.show === 'late'        && s.flags.late === 0) return false
      if (state.show === 'early'       && s.flags.early === 0) return false
      if (state.show === 'missing-out' && s.flags['missing-out'] === 0) return false
      return true
    })
    const val = (r: Row): number | string => {
      switch (state.sort.key) {
        case 'name':       return r.e.name.toLowerCase()
        case 'attendance': return r.s.attendanceRate ?? -1
        case 'absent':     return r.s.status.absent
        case 'late':       return r.s.flags.late
        case 'early':      return r.s.flags.early
        case 'missing':    return r.s.flags['missing-out']
        case 'leave':      return r.s.status.leave + r.s.status.wfh
        case 'avg':        return r.s.avgWorkedMin ?? -1
        case 'total':      return r.s.totalWorkedMin
      }
    }
    const dir = state.sort.dir === 'asc' ? 1 : -1
    return [...out].sort((a, b) => {
      const x = val(a), y = val(b)
      if (x < y) return -dir
      if (x > y) return dir
      return a.e.name.localeCompare(b.e.name)
    })
  }, [rows, state.search, state.dept, state.show, state.sort])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const page = Math.min(state.page, pages)
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const anyFilter = state.search !== '' || state.dept !== 'all' || state.show !== 'all'

  const toggleSort = (key: SortKey) => {
    const same = state.sort.key === key
    // Numbers sort biggest-first on the first click — that's what HR is looking for.
    const dir = same ? (state.sort.dir === 'asc' ? 'desc' : 'asc') : key === 'name' ? 'asc' : 'desc'
    set({ sort: { key, dir } })
  }

  const toggleShow = (f: ShowFilter) => set({ show: state.show === f ? 'all' : f })

  return (
    <div style={{ fontFamily: FONT }}>
      <style>{`
        @keyframes bioIn  { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:none } }
        .bio-row:hover { background: ${C.rowHover} }
        .bio-th:hover { color: ${C.navy} !important }
        .bio-row:hover .bio-open { border-color: ${C.indigo}; color: ${C.indigo} }
        .bio-row:focus-visible { outline: 2px solid ${C.indigo}; outline-offset: -2px }
        @media (prefers-reduced-motion: reduce) { .bio-anim { animation: none !important } }
      `}</style>

      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="flex items-start justify-between flex-wrap" style={{ gap: 16, marginBottom: 18 }}>
        <div>
          <h1 className="text-2xl font-bold" style={{ color: C.navy, margin: 0 }}>Biometric Attendance</h1>
          <p className="text-sm" style={{ color: C.sub, fontWeight: 500, margin: '4px 0 0' }}>
            Login, logout and punch records synced from the biometric devices
          </p>
        </div>
        <div className="flex items-center" style={{ gap: 10 }}>
          <PeriodPicker value={period} onChange={p => { onPeriod(p); onState({ ...state, page: 1 }) }} />
          <ExportMenu
            summaryHint={`One row per employee · ${filtered.length} employee${filtered.length === 1 ? '' : 's'}`}
            detailHint={`One row per employee per day · ${filtered.length} employee${filtered.length === 1 ? '' : 's'}`}
            // Exports exactly what the table shows; the file name says when it's a filtered subset.
            onExport={k => exportAttendance(k, filtered.map(r => r.e.id), period.range, filtered.length === BIO_EMPLOYEES.length ? 'all' : 'filtered')}
          />
        </div>
      </div>

      {/* ── Summary tiles ──────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 14, margin: '0 0 20px' }}>
        <Tile
          Icon={UserCheck} tint="#059669" label="Attendance rate"
          value={org.attendanceRate === null ? '—' : `${(org.attendanceRate * 100).toFixed(1)}%`}
          zero={org.attendanceRate === null}
          sub={`${org.status.present + org.status.wfh} of ${org.workingDays} working days`}
        />
        <Tile
          Icon={UserX} tint={C.red} label="Absent days"
          value={String(org.status.absent)} zero={org.status.absent === 0}
          sub={org.status.absent ? `across ${absentPeople} employee${absentPeople === 1 ? '' : 's'}` : 'No absences'}
          active={state.show === 'absent'} onClick={() => toggleShow('absent')}
        />
        <Tile
          Icon={Clock} tint={C.amber} label="Late arrivals"
          value={String(org.flags.late)} zero={org.flags.late === 0}
          sub={org.avgLateMin ? `avg ${fmtDuration(org.avgLateMin)} late` : 'Everyone on time'}
          active={state.show === 'late'} onClick={() => toggleShow('late')}
        />
        <Tile
          Icon={LogOut} tint={C.rose} label="Missing out"
          value={String(org.flags['missing-out'])} zero={org.flags['missing-out'] === 0}
          sub={org.flags['missing-out'] ? 'Single punch, no exit' : 'All days closed'}
          active={state.show === 'missing-out'} onClick={() => toggleShow('missing-out')}
        />
        <Tile
          Icon={Timer} tint={C.indigo} label="Avg worked / day"
          value={org.avgWorkedMin === null ? '—' : fmtDuration(org.avgWorkedMin)}
          zero={org.avgWorkedMin === null}
          sub="First to last punch"
        />
      </div>

      {/* ── Table card ─────────────────────────────────────────── */}
      <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 16, overflow: 'hidden' }}>

        {/* Toolbar — inside the card */}
        <div className="flex items-center flex-wrap" style={{ gap: 10, padding: '14px 20px', borderBottom: `1px solid ${C.border}` }}>
          <div className="flex items-center flex-shrink-0" style={{ gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: C.navy }}>Employees</span>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, background: C.hover, borderRadius: 20, padding: '2px 9px', ...NUM }}>
              {filtered.length}
            </span>
          </div>

          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 200, maxWidth: 380, marginLeft: 'auto' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#B0B4C8', pointerEvents: 'none' }} />
            <input
              value={state.search}
              onChange={e => set({ search: e.target.value })}
              placeholder="Search name or employee code…"
              aria-label="Search employees"
              style={{
                width: '100%', boxSizing: 'border-box', height: 38, paddingLeft: 36, paddingRight: 12,
                border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, color: C.navy,
                background: C.surface, outline: 'none', fontFamily: FONT, transition: 'border-color 0.15s, background 0.15s',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = C.indigo; e.currentTarget.style.background = '#fff' }}
              onBlur={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.surface }}
            />
          </div>

          <SelectBox label="Department" width={170} value={state.dept} onChange={v => set({ dept: v })}>
            <option value="all">All departments</option>
            {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
          </SelectBox>

          <SelectBox label="Show" width={196} value={state.show} onChange={v => set({ show: v as ShowFilter })}>
            {(Object.keys(SHOW_LABEL) as ShowFilter[]).map(k => <option key={k} value={k}>{SHOW_LABEL[k]}</option>)}
          </SelectBox>

          {anyFilter && (
            <button
              onClick={() => set({ search: '', dept: 'all', show: 'all' })}
              className="cursor-pointer"
              style={{ height: 38, padding: '0 13px', borderRadius: 10, fontSize: 13, fontWeight: 600, border: `1px solid ${C.border}`, background: '#fff', color: C.muted, fontFamily: FONT }}
              onMouseEnter={e => { e.currentTarget.style.color = C.navy }}
              onMouseLeave={e => { e.currentTarget.style.color = C.muted }}
            >
              Clear
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 900 }}>
            {/* Header row */}
            <div
              role="row"
              style={{ display: 'grid', gridTemplateColumns: COLS, columnGap: 10, alignItems: 'center', padding: '0 20px', height: 44, background: C.surface, borderBottom: `1px solid ${C.border}` }}
            >
              <Th label="Employee"    k="name"       sort={state.sort} onSort={toggleSort} />
              <Th label="Attendance"  k="attendance" sort={state.sort} onSort={toggleSort} />
              <Th label="Absent"      k="absent"     sort={state.sort} onSort={toggleSort} />
              <Th label="Late"        k="late"       sort={state.sort} onSort={toggleSort} />
              <Th label="Early out"   k="early"      sort={state.sort} onSort={toggleSort} />
              <Th label="Missing out" k="missing"    sort={state.sort} onSort={toggleSort} />
              <Th label="Leave · WFH" k="leave"      sort={state.sort} onSort={toggleSort} />
              <Th label="Avg / day"   k="avg"        sort={state.sort} onSort={toggleSort} />
              <Th label="Total hours" k="total"      sort={state.sort} onSort={toggleSort} />
              <span />
            </div>

            {/* Rows */}
            {visible.length === 0 ? (
              <EmptyState anyFilter={anyFilter} onClear={() => set({ search: '', dept: 'all', show: 'all' })} />
            ) : (
              visible.map((r, i) => (
                <EmployeeRow
                  key={r.e.id} row={r} index={i} last={i === visible.length - 1}
                  onOpen={() => onOpen(r.e.id, filtered.map(x => x.e.id))}
                />
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between flex-wrap" style={{ gap: 12, padding: '12px 20px', borderTop: `1px solid ${C.border}`, background: C.surface }}>
          <span style={{ fontSize: 12.5, color: C.muted, ...NUM }}>
            {filtered.length === 0
              ? 'No employees to show'
              : <>Showing <strong style={{ color: C.navy }}>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)}</strong> of <strong style={{ color: C.navy }}>{filtered.length}</strong> employees</>}
            <span style={{ margin: '0 8px', color: C.faint }}>·</span>
            Only employees set up for biometric attendance are listed
          </span>
          {pages > 1 && <Pager page={page} pages={pages} onPage={p => onState({ ...state, page: p })} />}
        </div>
      </div>
    </div>
  )
}

/* ─── Summary tile ──────────────────────────────────────────────────────── */

function Tile({ Icon, tint, label, value, sub, zero, active, onClick }: {
  Icon: React.ElementType; tint: string; label: string; value: string; sub: string
  zero?: boolean; active?: boolean; onClick?: () => void
}) {
  const color = zero ? C.faint : tint
  const clickable = !!onClick && !zero
  const Tag = clickable ? 'button' : 'div'
  return (
    <Tag
      onClick={clickable ? onClick : undefined}
      aria-pressed={clickable ? active : undefined}
      title={clickable ? (active ? 'Showing only these employees — click to clear' : 'Click to show only these employees') : undefined}
      className="bio-anim"
      style={{
        textAlign: 'left', fontFamily: FONT, background: '#fff', borderRadius: 14, padding: '15px 18px 14px',
        border: `1px solid ${active ? C.indigo : C.border}`,
        boxShadow: active ? `inset 0 0 0 1px ${C.indigo}` : 'none',
        cursor: clickable ? 'pointer' : 'default', transition: 'border-color 0.15s',
        animation: 'bioIn 0.3s ease both',
      }}
      onMouseEnter={clickable && !active ? (e: React.MouseEvent<HTMLElement>) => { e.currentTarget.style.borderColor = '#C9CCF8' } : undefined}
      onMouseLeave={clickable && !active ? (e: React.MouseEvent<HTMLElement>) => { e.currentTarget.style.borderColor = C.border } : undefined}
    >
      <span className="flex items-center" style={{ gap: 8 }}>
        <span className="flex items-center justify-center" style={{ width: 26, height: 26, borderRadius: 8, background: zero ? C.hover : `${tint}14` }}>
          <Icon size={14} strokeWidth={2.2} style={{ color }} />
        </span>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: C.muted }}>{label}</span>
        {active && <span style={{ marginLeft: 'auto', fontSize: 10.5, fontWeight: 700, color: C.indigo, background: C.indigoTint, borderRadius: 20, padding: '2px 8px' }}>Filtered</span>}
      </span>
      <span style={{ display: 'block', fontSize: 24, fontWeight: 800, color: zero ? C.faint : C.navy, marginTop: 10, lineHeight: 1.1, ...NUM }}>
        {value}
      </span>
      <span style={{ display: 'block', fontSize: 12, fontWeight: 500, color: C.muted, marginTop: 5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...NUM }}>
        {sub}
      </span>
    </Tag>
  )
}

/* ─── Table bits ────────────────────────────────────────────────────────── */

function Th({ label, k, sort, onSort }: {
  label: string; k: SortKey; sort: ListState['sort']; onSort: (k: SortKey) => void
}) {
  const on = sort.key === k
  const Arrow = sort.dir === 'asc' ? ChevronUp : ChevronDown
  return (
    <button
      onClick={() => onSort(k)}
      aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className="bio-th flex items-center cursor-pointer"
      title={`Sort by ${label.toLowerCase()}`}
      style={{
        gap: 4, justifyContent: 'flex-start', border: 'none', background: 'none', padding: 0,
        fontFamily: FONT, fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase',
        color: on ? C.navy : C.muted, whiteSpace: 'nowrap',
      }}
    >
      {label}
      {on && <Arrow size={13} strokeWidth={2.4} />}
    </button>
  )
}

/** A count cell — zero is muted, never coloured. */
function Count({ n, color }: { n: number; color: string }) {
  return (
    <span style={{ fontSize: 13.5, fontWeight: n ? 700 : 500, color: n ? color : C.faint, ...NUM }}>{n}</span>
  )
}

function rateColor(rate: number): string {
  if (rate >= 0.9)  return C.navy
  if (rate >= 0.75) return C.amber
  return C.red
}

function EmployeeRow({ row, index, last, onOpen }: { row: Row; index: number; last: boolean; onOpen: () => void }) {
  const { e, s } = row
  const rate = s.attendanceRate
  const attended = s.status.present + s.status.wfh

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onOpen() } }}
      aria-label={`Open ${e.name}'s attendance`}
      className="bio-row bio-anim cursor-pointer"
      style={{
        display: 'grid', gridTemplateColumns: COLS, columnGap: 10, alignItems: 'center',
        padding: '0 20px', minHeight: 64, borderBottom: last ? 'none' : `1px solid ${C.border}`,
        transition: 'background 0.14s', animation: `bioIn 0.28s ease ${index * 0.025}s both`,
      }}
    >
      {/* Employee */}
      <div className="flex items-center" style={{ gap: 11, minWidth: 0 }}>
        <Avatar e={e} size={34} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: C.navy, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 500, color: C.muted, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {e.code}
          </div>
        </div>
      </div>

      {/* Attendance */}
      {rate === null ? (
        <span style={{ fontSize: 12.5, color: C.faint }}>No working days</span>
      ) : (
        <div title={`${attended} attended of ${s.workingDays} working days · ${shiftLabel(SHIFTS[e.shift])}`}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: rateColor(rate), ...NUM }}>{Math.round(rate * 100)}%</div>
          <div style={{ fontSize: 11.5, fontWeight: 500, color: C.muted, marginTop: 2, ...NUM }}>{attended} / {s.workingDays} days</div>
        </div>
      )}

      <Count n={s.status.absent}          color={C.red}    />
      <Count n={s.flags.late}             color={C.amber}  />
      <Count n={s.flags.early}            color={C.orange} />
      <Count n={s.flags['missing-out']}   color={C.rose}   />

      {/* Leave · WFH */}
      <span style={{ fontSize: 13.5, ...NUM }} title={`${s.status.leave} on leave · ${s.status.wfh} work from home`}>
        <span style={{ fontWeight: s.status.leave ? 700 : 500, color: s.status.leave ? '#2563EB' : C.faint }}>{s.status.leave}</span>
        <span style={{ color: C.faint, margin: '0 5px' }}>·</span>
        <span style={{ fontWeight: s.status.wfh ? 700 : 500, color: s.status.wfh ? '#7C3AED' : C.faint }}>{s.status.wfh}</span>
      </span>

      <span style={{ fontSize: 13.5, fontWeight: 600, color: s.avgWorkedMin === null ? C.faint : C.navy, ...NUM }}>
        {s.avgWorkedMin === null ? '—' : fmtDuration(s.avgWorkedMin)}
      </span>
      <span style={{ fontSize: 13.5, fontWeight: 700, color: s.totalWorkedMin ? C.navy : C.faint, ...NUM }}>
        {fmtDuration(s.totalWorkedMin)}
      </span>

      <span
        className="bio-open flex items-center justify-center"
        style={{ width: 30, height: 30, borderRadius: 9, border: `1px solid ${C.border}`, color: C.muted, background: '#fff', transition: 'all 0.14s' }}
      >
        <ChevronRight size={15} strokeWidth={2.2} />
      </span>
    </div>
  )
}

function EmptyState({ anyFilter, onClear }: { anyFilter: boolean; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center" style={{ padding: '56px 20px', gap: 10, textAlign: 'center' }}>
      <div className="flex items-center justify-center" style={{ width: 52, height: 52, borderRadius: 14, background: C.hover }}>
        {anyFilter
          ? <SearchX size={24} strokeWidth={1.6} style={{ color: C.muted }} />
          : <Fingerprint size={24} strokeWidth={1.6} style={{ color: C.muted }} />}
      </div>
      <span style={{ fontSize: 15, fontWeight: 700, color: C.navy }}>
        {anyFilter ? 'No employees match these filters' : 'No biometric employees yet'}
      </span>
      <span style={{ fontSize: 13, color: C.muted, maxWidth: 380, lineHeight: 1.55 }}>
        {anyFilter
          ? 'Try a different name, department or filter.'
          : 'Set Attendance Recording to Biometric on an employee’s profile and they will appear here.'}
      </span>
      {anyFilter && (
        <button
          onClick={onClear}
          className="cursor-pointer"
          style={{ marginTop: 4, height: 36, padding: '0 16px', borderRadius: 10, border: 'none', background: C.indigo, color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: FONT }}
          onMouseEnter={e => { e.currentTarget.style.background = C.indigoHover }}
          onMouseLeave={e => { e.currentTarget.style.background = C.indigo }}
        >
          Clear filters
        </button>
      )}
    </div>
  )
}

function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const btn = (on: boolean, disabled = false): React.CSSProperties => ({
    minWidth: 32, height: 32, padding: '0 8px', borderRadius: 9, fontFamily: FONT, fontSize: 13, fontWeight: on ? 700 : 600,
    border: `1px solid ${on ? C.indigo : C.border}`, background: on ? C.indigo : '#fff', color: on ? '#fff' : disabled ? C.faint : C.navy,
    cursor: disabled ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', ...NUM,
  })
  return (
    <div className="flex items-center" style={{ gap: 6 }}>
      <button aria-label="Previous page" disabled={page === 1} onClick={() => onPage(page - 1)} style={btn(false, page === 1)}>
        <ChevronLeft size={15} strokeWidth={2.2} />
      </button>
      {Array.from({ length: pages }, (_, i) => i + 1).map(p => (
        <button key={p} aria-current={p === page ? 'page' : undefined} onClick={() => onPage(p)} style={btn(p === page)}>{p}</button>
      ))}
      <button aria-label="Next page" disabled={page === pages} onClick={() => onPage(page + 1)} style={btn(false, page === pages)}>
        <ChevronRight size={15} strokeWidth={2.2} />
      </button>
    </div>
  )
}
