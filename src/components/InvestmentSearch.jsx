'use client'

import { useId, useState } from 'react'
import { searchInvestments } from '@/utils/symbolDirectory'

export default function InvestmentSearch({ row, change, field, onboarding, directory, status }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const query = row.name.trim()
  const results = open && query ? searchInvestments(directory, query) : []
  const select = item => {
    const full = item.symbol + ' · ' + item.name
    change({ name: full.length <= 100 ? full : item.symbol, type: item.type })
    setOpen(false)
    setActive(-1)
  }
  const exact = name => directory.find(item => item.symbol === name.trim().toUpperCase())
  const close = () => {
    if (!row.type && query) {
      const match = exact(query)
      if (match) change({ name: match.symbol, type: match.type })
    }
    setOpen(false)
    setActive(-1)
  }
  const keyDown = event => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const last = results.length - 1
      if (event.key === 'ArrowDown') setActive(active >= last ? 0 : active + 1)
      else setActive(active <= 0 ? last : active - 1)
    } else if (event.key === 'Enter' && results.length) {
      event.preventDefault()
      select(results[active] ?? results[0])
    }
  }
  return (
    <div className="relative min-w-0">
      <label htmlFor={id}>Name or ticker</label>
      <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={results.length > 0}
        aria-controls={results.length ? id + '-list' : undefined}
        aria-activedescendant={results[active] ? id + '-' + active : undefined}
        autoComplete="off" spellCheck={false} placeholder="e.g. AAPL or Vanguard" className={field}
        value={row.name} maxLength={100} onFocus={() => setOpen(!row.type)} onBlur={close} onKeyDown={keyDown}
        onChange={event => {
          const name = event.target.value
          const match = exact(name)
          const fromSearch = row.name.includes(' · ') || exact(row.name)
          change({ name, type: match?.type ?? (fromSearch ? '' : row.type) })
          setOpen(true)
          setActive(-1)
        }} />
      {results.length > 0 && (
        <ul id={id + '-list'} role="listbox" aria-label="Investment matches"
          className={`absolute z-30 mt-1 max-h-60 w-full overflow-y-auto overscroll-contain rounded-lg border p-1 shadow-lg sm:min-w-80 ${onboarding ? 'border-primary-300 bg-onboarding-field text-primary-900' : 'border-chrome-border bg-chrome-panel text-canvas-heading'}`}>
          {results.map((item, index) => (
            <li key={item.symbol} id={id + '-' + index} role="option" aria-selected={index === active}
              ref={el => { if (el && index === active) el.scrollIntoView({ block: 'nearest' }) }}
              onMouseDown={event => event.preventDefault()} onClick={() => select(item)}
              className={`cursor-pointer rounded-md px-3 py-2 ${onboarding ? 'hover:bg-primary-200 aria-selected:bg-primary-200' : 'hover:bg-plan-highlight-surface aria-selected:bg-plan-highlight-surface'}`}>
              <span className="flex flex-wrap justify-between gap-x-2"><strong>{item.symbol}</strong><span className="text-[13px]">{item.type}</span></span>
              <span className="block text-[13px] wrap-anywhere">{item.name}</span>
            </li>
          ))}
        </ul>
      )}
      {open && query && !results.length && !row.type && (
        <p role="status" className="mt-1 text-[13px]">{status === 'loading' ? 'Searching…' : 'No match. Keep your entry and choose a type.'}</p>
      )}
    </div>
  )
}
