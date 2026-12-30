'use client'

import { useLayoutEffect, useRef } from 'react'
import { ArrowRight, ChartNoAxesCombined, Check, ChevronRight, Flag, PiggyBank, ShieldCheck } from 'lucide-react'
import { formatCents } from '@/utils/paycheckPlan'
import styles from './SectionUnlockReveal.module.css'

function Sprout() {
  return <svg className={styles.art} viewBox="0 0 320 180" fill="none" aria-hidden="true">
    <circle cx="160" cy="90" r="80" fill="white" opacity=".06" />
    <circle cx="160" cy="90" r="66" stroke="#c6f4ce" strokeOpacity=".3" strokeDasharray="2 6" />
    <path className={styles.line} d="M76 142 Q161 130 244 142 M160 135 Q166 87 137 68" pathLength="1" stroke="#b9efbf" strokeWidth="4" strokeLinecap="round" />
    <g className={styles.leaf}>
      <path d="M154 96 C115 101 99 82 97 49 C129 45 160 62 154 96" fill="#b1ecb8" />
      <path d="M159 107 Q146 77 114 63" stroke="#386a5b" strokeWidth="3" strokeLinecap="round" />
    </g>
    <g className={styles.leaf} style={{ animationDelay: '.48s' }}>
      <path d="M163 88 C162 46 190 29 228 31 C226 64 210 92 163 88" fill="#e4f9c3" />
      <path d="M160 106 Q169 65 209 46" stroke="#54846b" strokeWidth="3" strokeLinecap="round" />
    </g>
    {[[66,71],[246,102],[130,27],[94,118],[258,57],[190,122]].map(([x,y],i) => (
      <g transform={'translate(' + x + ' ' + y + ')'} key={x}>
        <path className={styles.star} style={{ animationDelay: (.7 + i * .066) + 's' }} fill={i % 2 ? '#ffe09c' : '#d2f8de'}
          d={i % 2 ? 'M0 -4 a4 4 0 1 0 .01 0' : 'M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10'} />
      </g>
    ))}
    <g className={styles.burst}>
      {Array.from({ length: 14 }, (_, i) => <g key={i} transform={'translate(160 91) rotate(' + i * 360 / 14 + ')'}>
        <path d="M0 -87 l3 -9" stroke={['#ffe09c','#c0cef9','#adf4cb'][i % 3]} strokeWidth="4" strokeLinecap="round" />
      </g>)}
    </g>
  </svg>
}

const icons = { emergencyFund: ShieldCheck, retirement: PiggyBank, investing: ChartNoAxesCombined, priorities: Flag }

export function SectionChoices({ items, onOpen }) {
  return items.filter(item => item.id !== 'budget').map(item => {
    const Icon = icons[item.id]
    return (
      <button key={item.id} type="button" className={styles.next} onClick={() => onOpen(item.cursor)}>
        <Icon aria-hidden="true" /> {item.label}
        <span>{item.done ? 'Review' : item.started ? 'Continue' : 'Start'}</span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    )
  })
}

export default function SectionUnlockReveal({ flow, items, onDone, onOpen, showActionPlan }) {
  const title = useRef(null)
  useLayoutEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  return <section className={'plan-type ' + styles.reveal} aria-labelledby="unlock-title">
    <div className={styles.hero}>
      <p className="flex items-center justify-center gap-2 text-sm font-semibold"><Check size={18} /> Budget &amp; Income complete</p>
      <Sprout />
      <h1 id="unlock-title" ref={title} tabIndex={-1} className="font-display outline-none">All sections unlocked!</h1>
      <p className="mx-auto mt-4 max-w-[44ch] leading-relaxed text-white/90">
        {flow.hasDebtInfo && flow.status === 'surplus' && <>Your budget shows about {formatCents(flow.availableCents)} left each month. </>}
        Choose any section to continue your snapshot.
      </p>
    </div>
    <SectionChoices items={items} onOpen={onOpen} />
    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
      <button type="button" className="plan-action" onClick={onDone}>
        {showActionPlan ? 'View my action plan' : 'View my snapshot'} <ArrowRight className="size-4" />
      </button>
    </div>
  </section>
}
