/* Owns the `biometric-attendance` route: list → employee view → day drawer.
   Period and list filters live here so they survive the trip into an employee and back. */
import { useState } from 'react'
import { BIO_EMPLOYEES, presetRange } from './biometricData'
import { INITIAL_LIST_STATE, type ListState, type Period } from './biometricTheme'
import BiometricListPage from './BiometricListPage'
import BiometricEmployeePage from './BiometricEmployeePage'

type View =
  | { kind: 'list' }
  | { kind: 'employee'; empId: string; order: string[] }

export default function BiometricAttendanceModule() {
  const [period, setPeriod]       = useState<Period>({ preset: 'this-month', range: presetRange('this-month') })
  const [listState, setListState] = useState<ListState>(INITIAL_LIST_STATE)
  const [view, setView]           = useState<View>({ kind: 'list' })

  const toTop = () => document.querySelector('main')?.scrollTo({ top: 0 })

  if (view.kind === 'employee') {
    return (
      <BiometricEmployeePage
        key={view.empId}
        empId={view.empId}
        order={view.order}
        period={period}
        onPeriod={setPeriod}
        onBack={() => { setView({ kind: 'list' }); toTop() }}
        onSwitch={empId => { setView({ ...view, empId }); toTop() }}
        // Step 5 (day drawer) plugs in here.
      />
    )
  }

  return (
    <BiometricListPage
      period={period}
      onPeriod={setPeriod}
      state={listState}
      onState={setListState}
      onOpen={(empId, order) => {
        setView({ kind: 'employee', empId, order: order.length ? order : BIO_EMPLOYEES.map(e => e.id) })
        toTop()
      }}
    />
  )
}
