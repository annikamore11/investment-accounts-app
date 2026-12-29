'use client'

import { useRef, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { goalMonthLabel } from '@/utils/goalAccount'

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const arrow = 'grid size-11 place-items-center rounded-full enabled:hover:bg-primary-100 disabled:text-primary-300'

export default function MonthPicker({ id, value, min, max, onChange, hint, title = 'Choose target month' }) {
  const dialog = useRef(null)
  const firstYear = Number(min.slice(0, 4))
  const startYear = Math.max(firstYear, Number(value.slice(0, 4)))
  const [year, setYear] = useState(startYear)
  const lastYear = max ? Number(max.slice(0, 4)) : Math.min(9999, Math.max(firstYear + 30, year + 10))

  function open(event) {
    const picker = dialog.current
    const field = event.currentTarget.getBoundingClientRect()
    picker.showModal()
    // Anchor the calendar to the field when there is room. Small screens
    // and short windows use the native centered dialog.
    const above = field.top - picker.offsetHeight - 8
    const below = field.bottom + 8
    if (window.innerWidth >= 640 && (below + picker.offsetHeight <= window.innerHeight - 8 || above >= 8)) {
      picker.style.margin = '0'
      picker.style.left = Math.max(8, Math.min(field.right - picker.offsetWidth, window.innerWidth - picker.offsetWidth - 8)) + 'px'
      picker.style.top = (below + picker.offsetHeight <= window.innerHeight - 8 ? below : above) + 'px'
    }
    const active = picker.querySelector('[aria-pressed="true"]:enabled') || picker.querySelector('[data-month]:enabled')
    active?.focus({ preventScroll: true })
  }

  function move(event) {
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }
    const offset = offsets[event.key]
    if (!offset) return
    event.preventDefault()
    const index = Number(event.target.dataset.month) + offset
    event.currentTarget.querySelector('[data-month="' + index + '"]:enabled')?.focus()
  }

  return <>
    <button id={id} type="button" aria-haspopup="dialog" onClick={open}
      aria-labelledby={id + '-label ' + id + '-value'} aria-describedby={id + '-hint'}
      className="flex w-full items-center gap-2 rounded-lg border border-primary-300 bg-onboarding-field px-4 py-3 text-left text-base text-primary-900 hover:border-accent-green-600">
      <CalendarDays className="size-5 shrink-0 text-accent-green-700" aria-hidden="true" />
      <span id={id + '-value'} className={value ? '' : 'text-primary-600'}>{goalMonthLabel(value) || 'Choose a month'}</span>
    </button>
    <p id={id + '-hint'} className="mt-1.5 text-sm text-primary-600">{hint}</p>
    <dialog ref={dialog} aria-label={title}
      onClick={event => { if (event.target === event.currentTarget) dialog.current.close() }}
      onClose={() => {
        dialog.current?.removeAttribute('style')
        setYear(startYear)
      }}
      className="fixed m-auto max-h-[94dvh] w-[min(21rem,94vw)] rounded-2xl border border-primary-200 bg-onboarding-field p-0 text-primary-900 shadow-xl backdrop:bg-black/30 sm:backdrop:bg-transparent">
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <button type="button" className={arrow} aria-label="Previous year" disabled={year <= firstYear} onClick={() => setYear(year - 1)}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <div className="relative">
            <select aria-label="Year" value={year} onChange={event => setYear(Number(event.target.value))}
              className="h-11 cursor-pointer appearance-none rounded-lg bg-onboarding-field pr-8 pl-3 text-base font-semibold tabular-nums hover:bg-primary-100">
              {Array.from({ length: lastYear - firstYear + 1 }, (_, i) => <option key={i}>{firstYear + i}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute top-3.5 right-2 size-4" aria-hidden="true" />
          </div>
          <button type="button" className={arrow} aria-label="Next year" disabled={year >= lastYear} onClick={() => setYear(year + 1)}>
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5" onKeyDown={move}>
          {months.map((label, i) => {
            const month = year + '-' + String(i + 1).padStart(2, '0')
            return <button type="button" key={label} data-month={i} aria-label={goalMonthLabel(month)}
              aria-current={month === min ? 'date' : undefined} aria-pressed={month === value} disabled={month < min || Boolean(max && month > max)}
              className="min-h-11 rounded-lg text-base font-medium enabled:hover:bg-accent-green-50 disabled:text-primary-400 aria-[current=date]:ring-1 aria-[current=date]:ring-inset aria-[current=date]:ring-accent-green-500 aria-pressed:bg-accent-green-600 aria-pressed:text-white aria-pressed:enabled:hover:bg-accent-green-700"
              onClick={() => { onChange(month); dialog.current.close() }}>
              {label}
            </button>
          })}
        </div>
        <div className="mt-3 flex justify-end border-t border-primary-200 pt-1">
          <button type="button" onClick={() => dialog.current.close()} className="min-h-11 px-3 text-sm font-semibold text-accent-green-700 hover:underline">Cancel</button>
        </div>
      </div>
    </dialog>
  </>
}
