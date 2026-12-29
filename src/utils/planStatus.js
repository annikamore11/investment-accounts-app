// A schedule records intent. Only a check-in can change the reported amounts.
// Use stable identities so a new goal doesn't inherit the old goal's transfers.
function contributionRows(data, flow) {
  const roth = Math.round((flow.iraMonthly || 0) * 100)
  const goal = data.investingGoals?.[0]?.name
  return [
    ...(flow.taxesWithheld === false ? [['tax', 'Tax set-aside', 0, [flow.gross, flow.tax]]] : []),
    ['emergency', 'Emergency fund', 0, []],
    ['roth', 'Roth IRA', roth, [data.rothIraInstitution, roth]],
    ['retirement', 'Extra retirement savings', 0, [data.userContribution, roth]],
    ['goal', goal || 'Other goals', 0, [goal]],
  ]
}

export function getPlanStatus(data, flow, allocations) {
  const reports = data.actionProgress?.implementation ?? {}
  const items = []
  const current = {}
  for (const [id, label, snapshot, identity] of contributionRows(data, flow)) {
    const key = JSON.stringify(identity)
    const report = reports[id]?.key === key ? reports[id] : null
    const reported = Number.isSafeInteger(report?.current) && report.current >= 0
    current[id] = reported ? report.current : snapshot
    if (!allocations) continue
    const amount = allocations[id] ?? snapshot
    if (amount === snapshot && current[id] === snapshot && (id !== 'tax' || !amount)) continue
    // On a revised plan, "not yet" keeps the previously reported amount.
    const answered = reported && report.amount === amount
    const baseline = answered ? report.baseline ?? snapshot : current[id]
    items.push({ id, label, amount, baseline, key, current: current[id], reported, answered })
  }
  const answered = items.length > 0 && items.every(item => item.answered)
  const status = !answered ? null
    : items.every(item => item.current === item.amount) ? 'all'
      : items.every(item => item.current === item.baseline) ? 'none' : 'some'
  return { items, current, status, taxReported: items.some(item => item.id === 'tax' && item.reported) }
}

export function implementationFields(data, items, amounts) {
  const implementation = Object.fromEntries(items.map(({ id, key, amount, baseline }) =>
    [id, { key, amount, baseline, current: amounts[id] }]
  ))
  return { actionProgress: { ...data.actionProgress, implementation } }
}
