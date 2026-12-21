import { ArrowRight } from 'lucide-react'

export default function PlanActionCard({ title, description, label, onClick }) {
  const hasCopy = title || description
  return (
    <section aria-label={title || label} className={`plan-surface plan-priority flex flex-col gap-4 ${hasCopy ? 'sm:flex-row sm:items-center sm:justify-between' : ''}`}>
      {hasCopy && (
        <div className="min-w-0">
          {title && <h2 className="text-xl font-semibold tracking-tight text-canvas-heading">{title}</h2>}
          {description && <p className={`${title ? 'mt-1 ' : ''}max-w-prose text-canvas-muted`}>{description}</p>}
        </div>
      )}
      <button type="button" onClick={onClick} className={`plan-action w-full ${hasCopy ? 'sm:w-fit sm:max-w-[55%] sm:shrink-0' : 'sm:w-fit'}`}>
        {label} <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
      </button>
    </section>
  )
}
