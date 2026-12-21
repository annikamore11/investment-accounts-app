import Image from 'next/image'

// On narrow cards the landscape sits below the copy. On wider ones the
// illustration's dark left half carries the text.
export default function FlightBackdrop({ compact = false }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#002c24]">
      <div className={`absolute inset-x-0 bottom-0 ${compact
        ? 'h-36 [mask-image:linear-gradient(to_bottom,transparent,black_32%)] @2xl:h-full @2xl:[mask-image:none]'
        : 'h-[clamp(12rem,58cqw,18rem)] [mask-image:linear-gradient(to_bottom,transparent,black_30%)] @2xl:h-full @2xl:[mask-image:none]'}`}>
        <Image
          src="/assets/images/flight-path.png"
          fill
          sizes="(max-width: 700px) 160vw, 100vw"
          className={`object-cover object-right-bottom ${compact ? '@2xl:object-[right_78%]' : ''}`}
          alt=""
          loading="eager"
        />
      </div>
      {!compact && (
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,#002c24_25%,rgba(0,44,36,0.90)_52%,transparent_72%)] @2xl:block @5xl:hidden" />
      )}
    </div>
  )
}
