/* CSV export for Biometric Attendance. CSV opens directly in Excel; no extra dependency. */
import {
  DEVICE_BY_ID, EMPLOYEE_BY_ID, FLAG_META, SHIFTS, STATUS_META, TODAY_ISO,
  daysFor, employeeSummary, fmtDuration, fmtTime, shiftLabel,
  type DateRange,
} from './biometricData'
import type { ExportKind } from './biometricTheme'

const cell = (v: string | number) => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function download(name: string, rows: (string | number)[][]) {
  const csv = '\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n')   // BOM → Excel reads UTF-8
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function summaryRows(empIds: string[], range: DateRange) {
  const rows: (string | number)[][] = [[
    'Employee', 'Code', 'Department', 'Designation', 'Shift',
    'Working days', 'Present', 'Absent', 'On leave', 'WFH', 'Holidays', 'Weekly off', 'No data',
    'Attendance %', 'Late', 'Early out', 'Missing out-punch', 'Avg worked / day', 'Total worked',
  ]]
  for (const id of empIds) {
    const e = EMPLOYEE_BY_ID[id]
    const s = employeeSummary(id, range)
    rows.push([
      e.name, e.code, e.department, e.designation, shiftLabel(SHIFTS[e.shift]),
      s.workingDays, s.status.present, s.status.absent, s.status.leave, s.status.wfh,
      s.status.holiday, s.status['weekly-off'], s.status['no-data'],
      s.attendanceRate === null ? '' : Math.round(s.attendanceRate * 100),
      s.flags.late, s.flags.early, s.flags['missing-out'],
      s.avgWorkedMin === null ? '' : fmtDuration(s.avgWorkedMin), fmtDuration(s.totalWorkedMin),
    ])
  }
  return rows
}

function detailRows(empIds: string[], range: DateRange) {
  const rows: (string | number)[][] = [[
    'Employee', 'Code', 'Date', 'Status', 'Flags', 'In', 'Out', 'Worked', 'Late by', 'Early by', 'Punches',
  ]]
  for (const id of empIds) {
    const e = EMPLOYEE_BY_ID[id]
    for (const d of daysFor(id, range)) {
      if (d.status === 'upcoming') continue
      const status = d.holidayName ? `Holiday · ${d.holidayName}` : d.leaveType ? `On Leave · ${d.leaveType}` : STATUS_META[d.status].label
      rows.push([
        e.name, e.code, d.date, status,
        d.flags.map(f => FLAG_META[f].label).join(' · '),
        d.inMin === null ? '' : fmtTime(d.inMin),
        d.outMin === null ? '' : fmtTime(d.outMin),
        d.workedMin === null ? '' : fmtDuration(d.workedMin),
        d.lateBy ? fmtDuration(d.lateBy) : '',
        d.earlyBy ? fmtDuration(d.earlyBy) : '',
        d.punches.map(p => `${fmtTime(p.min)} ${DEVICE_BY_ID[p.deviceId]?.name ?? ''}${p.count > 1 ? ` ×${p.count}` : ''}`).join(' | '),
      ])
    }
  }
  return rows
}

/** fileTag goes into the file name, e.g. 'all' or 'PLS124'. */
export function exportAttendance(kind: ExportKind, empIds: string[], range: DateRange, fileTag: string) {
  // Records stop at today — 'This month' must not claim days that haven't happened.
  const r: DateRange = range.to > TODAY_ISO ? { from: range.from, to: TODAY_ISO } : range
  const name = `biometric-${kind}-${fileTag}-${r.from}_to_${r.to}.csv`
  download(name, kind === 'summary' ? summaryRows(empIds, r) : detailRows(empIds, r))
}
