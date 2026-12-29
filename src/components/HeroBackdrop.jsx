export default function HeroBackdrop({ fullHeight = false, section = false }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${section ? 'bg-[var(--section-ink)]' : 'bg-[linear-gradient(112deg,#0b302a,#104b3a_60%,#196348)]'}`}>
      <svg
        viewBox="0 0 420 220" preserveAspectRatio="none" fill="none" stroke="#abefbf"
        className={`absolute right-0 top-0 w-1/2 opacity-10 @2xl:opacity-20 ${fullHeight ? 'h-full' : 'h-56'}`}
      >
        {Array.from({ length: 18 }, (_, i) => (
          <path key={i} d={`M ${i * 12} -20 C 250 25, 150 ${220 - i * 9}, 460 ${235 - i * 10}`} />
        ))}
      </svg>
    </div>
  )
}
