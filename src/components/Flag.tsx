/**
 * Country flag: the SVGs of the 4D project (WebFolder/flags/{iso2}.svg, the
 * same files the desktop lists show). Dev fetches them from 4D through the
 * proxy, the build carries a copy (vite.config.ts, copyFlags) - an <img>
 * cannot send the Bearer header, so the auth-gated
 * /api/v1/countries/:id/flag route is unusable here.
 */
export function Flag({ code, className }: { code?: string; className?: string }) {
  if (!code) return null
  return (
    <img
      src={`/flags/${code.toLowerCase()}.svg`}
      alt={code}
      title={code}
      loading="lazy"
      className={className ?? 'h-4 w-6 shrink-0 rounded-[1px] object-cover ring-1 ring-border'}
      onError={(e) => {
        ;(e.currentTarget as HTMLImageElement).style.visibility = 'hidden'
      }}
    />
  )
}

/** A country as flag plus text. A text that is no two-letter code is shown without a flag. */
export function CountryLabel({ code, text }: { code?: string; text?: string }) {
  const label = text || code || ''
  if (!label) return null
  const iso = code && /^[A-Za-z]{2}$/.test(code) ? code : undefined
  return (
    <span className="inline-flex items-center gap-1.5">
      {iso && <Flag code={iso} />}
      {label}
    </span>
  )
}
