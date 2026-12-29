export default function GoalPaceSummary({ pace, editingBalance = false }) {
  if (!pace) return null
  return <span className="block text-[15px] leading-relaxed">
    <strong className="block text-base">{pace.target && 'With your plan · '}{pace.label}</strong>
    {pace.target && <span className="my-3 flex flex-wrap gap-x-7 gap-y-2">
      <span>
        <span className="block text-sm opacity-85">Target date</span>
        <strong>{pace.target}</strong>
      </span>
      {pace.estimate && <span>
        <span className="block text-sm opacity-85">Estimated finish</span>
        <strong>{pace.estimate}</strong>
      </span>}
    </span>}
    <span className="block">{editingBalance && pace.refresh
      ? 'Check the balance above and save to confirm today’s value.'
      : pace.detail}</span>
    {pace.estimate && <span className="block text-sm opacity-85">Estimate excludes interest and investment returns.</span>}
    {(pace.balanceNote || pace.marketNote) && <span className="mt-3 block border-t border-current/20 pt-3 text-sm">
      {pace.balanceNote && <strong className="block font-semibold">{pace.balanceNote}</strong>}
      {pace.marketNote}
    </span>}
  </span>
}
