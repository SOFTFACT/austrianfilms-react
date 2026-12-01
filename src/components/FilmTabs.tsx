import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Loader2 } from 'lucide-react'
import { getFilmAwards, getFilmImages } from '../api/films'
import { getItineraries } from '../api/itineraries'
import { formatDate } from '../lib/format'
import { cn } from '../lib/utils'
import { itineraryStatusClasses } from '../types/itinerary'
import type { Film } from '../types/film'
import { Flag } from './Flag'

/**
 * The tabs of the film page besides "Film": Web, Material and Festivals - the
 * tabs of the 4D mask (FM_Filme, FILM_Form: "Film", "Web", "Material",
 * "Festivals"; its "Legacy" tab is left out on purpose, 01.12.2026).
 * Read-only so far: these tabs show what 4D holds, editing follows per tab.
 */

const WEB_STATUS: Record<string, string> = { hidden: 'Hidden (editors see a preview)', public: 'Public' }
const WEB_LIST: Record<string, string> = { none: 'Not in a list', coming: 'Coming Soon', new: 'New Films', archive: 'Archive' }
const AWARD_RESULT: Record<string, string> = {
  candidate: 'Candidate',
  short_list: 'Short list',
  nominee: 'Nominee',
  won: 'Won',
  special_mention: 'Special mention',
  honorable_mention: 'Honorable mention',
}

function Block({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
        {count !== undefined && <span className="font-normal"> ({count})</span>}
      </h2>
      {children}
    </section>
  )
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="border-b border-border py-2 last:border-b-0">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value || '—'}</dd>
    </div>
  )
}

function Loading() {
  return (
    <div className="flex justify-center py-8 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  )
}

function Failed({ what }: { what: string }) {
  return <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Failed to load {what}.</div>
}

/** The synopsis is stored as HTML (4D multi-style text); shown as plain text with its paragraphs. */
function synopsisText(html: string | undefined): string {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p)>/gi, '\n'), 'text/html')
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim()
}

export function FilmWebTab({ film }: { film: Film }) {
  const window_ = [film.webVisibleFrom && `from ${formatDate(film.webVisibleFrom)}`, film.webVisibleTo && `until ${formatDate(film.webVisibleTo)}`]
    .filter(Boolean)
    .join(' ')
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <Block title="Synopsis EN — the text on the film page">
          <p className="whitespace-pre-line text-sm text-foreground">{synopsisText(film.webSynopsis) || '—'}</p>
        </Block>
        <Block title="Synopsis DE — not on the website yet">
          <p className="whitespace-pre-line text-sm text-foreground">{synopsisText(film.webSynopsisDe) || '—'}</p>
        </Block>
      </div>
      <div className="space-y-4">
        <Block title="Website">
          <dl>
            <Row label="Who may see this film" value={WEB_STATUS[film.webStatusCode ?? ''] ?? film.webStatusCode} />
            <Row label="Public" value={window_ || 'no limit'} />
            <Row label="Now" value={film.webVisibility} />
          </dl>
          {film.webUrl && (
            <a
              href={film.webUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              <ExternalLink className="h-4 w-4" /> Open on website
            </a>
          )}
        </Block>
        <Block title="Film list on the website">
          <p className="text-sm text-foreground">{WEB_LIST[film.webListCode ?? ''] ?? film.webListCode ?? '—'}</p>
        </Block>
        <Block title="Film data on the website">
          <dl>
            <Row label="Minutes" value={film.runningTime ? String(film.runningTime) : ''} />
          </dl>
        </Block>
      </div>
    </div>
  )
}

export function FilmMaterialTab({ film }: { film: Film }) {
  const images = useQuery({ queryKey: ['film', film.id, 'images'], queryFn: () => getFilmImages(film.id) })
  return (
    <Block title="Images" count={images.data?.length}>
      {images.isLoading ? (
        <Loading />
      ) : images.error ? (
        <Failed what="the images" />
      ) : !images.data?.length ? (
        <p className="text-sm text-muted-foreground">No images.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Images">
          {images.data.map((img, i) => (
            <li key={img.film_bilder_id} className="overflow-hidden rounded-lg border border-border">
              <a href={img.imageUrlNatural} target="_blank" rel="noreferrer">
                <img src={img.imageUrl} alt="" loading="lazy" className="aspect-video w-full object-cover" />
              </a>
              <div className="flex items-baseline justify-between gap-2 px-2 py-1.5 text-xs text-muted-foreground">
                <span className="truncate" title={img.credit}>{img.credit ? `© ${img.credit}` : 'no credit'}</span>
                <span className="shrink-0 tabular-nums">{i + 1}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}

/** The itinerary of one film is read in one piece; the longest measured has 250 rows. */
const ITINERARY_LIMIT = 500

export function FilmFestivalsTab({ film }: { film: Film }) {
  const itinerary = useQuery({
    queryKey: ['film', film.id, 'itinerary'],
    queryFn: () => getItineraries({ filmId: film.id, limit: ITINERARY_LIMIT, sortField: 'von', sortOrder: 'desc' }),
  })
  const awards = useQuery({ queryKey: ['film', film.id, 'awards'], queryFn: () => getFilmAwards(film.id) })
  const rows = itinerary.data?.data ?? []
  const total = itinerary.data?.pagination.total

  const th = 'whitespace-nowrap px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground'
  const td = 'px-2 py-1.5 align-top text-sm text-muted-foreground'

  return (
    <div className="space-y-4">
      <Block title="Itinerary" count={total}>
        {itinerary.isLoading ? (
          <Loading />
        ) : itinerary.error ? (
          <Failed what="the itinerary" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No festival entries.</p>
        ) : (
          <>
            <div className="table-scroll max-h-[60vh] overflow-auto rounded border border-border">
              <table className="w-full min-w-[980px] border-collapse" aria-label="Itinerary">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th className={th}>Country</th>
                    <th className={th}>City</th>
                    <th className={th}>Festival</th>
                    <th className={cn(th, 'text-right')}>From</th>
                    <th className={cn(th, 'text-right')}>To</th>
                    <th className={th}>Status Extern</th>
                    <th className={th}>Submission</th>
                    <th className={th}>Section</th>
                    <th className={th}>Award</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((it) => (
                    <tr key={it.id} className="border-t border-border">
                      <td className={td}>
                        <span className="flex items-center gap-1.5">
                          <Flag code={it.countryCode} />
                          <span className="text-xs uppercase">{it.countryCode}</span>
                        </span>
                      </td>
                      <td className={cn(td, 'uppercase')}>{it.cityLabel}</td>
                      <td className={cn(td, 'font-medium text-foreground')}>{it.festival || it.festivalname}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right text-xs')}>{formatDate(it.von)}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right text-xs')}>{formatDate(it.bis)}</td>
                      <td className={td}>
                        {it.statusExtern && (
                          <span className={cn('whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium', itineraryStatusClasses(it.statusExtern))}>
                            {it.statusExtern}
                          </span>
                        )}
                      </td>
                      <td className={cn(td, 'text-xs')}>{it.submission}</td>
                      <td className={cn(td, 'text-xs')}>{it.sektion}</td>
                      <td className={cn(td, 'text-xs')}>{it.award}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {total !== undefined && total > rows.length && (
              <p className="mt-2 text-xs text-muted-foreground">
                The first {rows.length} of {total} entries.
              </p>
            )}
          </>
        )}
      </Block>

      <Block title="Awards" count={awards.data?.length}>
        {awards.isLoading ? (
          <Loading />
        ) : awards.error ? (
          <Failed what="the awards" />
        ) : !awards.data?.length ? (
          <p className="text-sm text-muted-foreground">No awards.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse" aria-label="Awards">
              <thead>
                <tr>
                  <th className={th}>Year</th>
                  <th className={th}>Festival</th>
                  <th className={th}>Award</th>
                  <th className={th}>Category</th>
                  <th className={th}>Result</th>
                  <th className={th}>Web</th>
                </tr>
              </thead>
              <tbody>
                {awards.data.map((a) => (
                  <tr key={a.id} className="border-t border-border">
                    <td className={cn(td, 'tabular-nums')}>{a.year || ''}</td>
                    <td className={td}>{a.festivalDisplay}</td>
                    <td className={cn(td, 'font-medium text-foreground')}>{a.name}</td>
                    <td className={td}>{a.category}</td>
                    <td className={td}>{AWARD_RESULT[a.result] ?? a.result}</td>
                    <td className={td}>{a.webVisible ? '✓' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Block>
    </div>
  )
}
