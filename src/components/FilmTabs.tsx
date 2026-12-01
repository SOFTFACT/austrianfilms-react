import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Loader2 } from 'lucide-react'
import { getFilmAwards, getFilmImages } from '../api/films'
import { getItineraries } from '../api/itineraries'
import { formatDate } from '../lib/format'
import { cn } from '../lib/utils'
import { itineraryStatusClasses } from '../types/itinerary'
import { WEB_LISTS, WEB_STATUSES, type Film } from '../types/film'
import type { FilmWebState } from '../hooks/useFilmForm'
import { useFilmCredits, useSetFilmCreditWeb } from '../hooks/useFilmPeople'
import { Flag } from './Flag'

/**
 * The tabs of the film page besides "Film": Web, Material and Festivals - the
 * tabs of the 4D mask (FM_Filme, FILM_Form: "Film", "Web", "Material",
 * "Festivals"; its "Legacy" tab is left out on purpose, 01.12.2026).
 * Read-only so far: these tabs show what 4D holds, editing follows per tab.
 */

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

export interface FilmWebTabProps {
  film: Film
  edit: boolean
  web: FilmWebState
  setWeb: (key: keyof FilmWebState, value: string) => void
  /** Minutes are a field of the film form (runningTime), shown on this tab as in the 4D mask. */
  minutes: string
  setMinutes: (value: string) => void
}

const fieldClass = 'w-full rounded-lg border border-border bg-card px-2 py-1.5 text-sm outline-none focus:border-ring'
const fieldLabel = 'mb-1 block text-xs uppercase tracking-wide text-muted-foreground'

export function FilmWebTab({ film, edit, web, setWeb, minutes, setMinutes }: FilmWebTabProps) {
  const window_ = [web.from && `from ${formatDate(web.from)}`, web.to && `until ${formatDate(web.to)}`].filter(Boolean).join(' ')
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Block title="Synopsis EN — the text on the film page">
          <p className="whitespace-pre-line text-sm text-foreground">{synopsisText(film.webSynopsis) || '—'}</p>
        </Block>
        <Block title="Synopsis DE — not on the website yet">
          <p className="whitespace-pre-line text-sm text-foreground">{synopsisText(film.webSynopsisDe) || '—'}</p>
        </Block>
        {edit && (
          <p className="text-xs text-muted-foreground">
            The synopsis carries formatting (italics, paragraphs) and is edited in the 4D mask for now.
          </p>
        )}
        <FilmCreditsWebSection filmId={film.id} editable={edit} />
      </div>
      <div className="space-y-4">
        <Block title="Website">
          <div role="radiogroup" aria-label="Who may see this film" className="space-y-1.5">
            <div className={fieldLabel}>Who may see this film</div>
            {WEB_STATUSES.map((s) => (
              <label
                key={s.code}
                className={cn('flex items-center gap-2 text-sm', !edit && web.status !== s.code && 'text-muted-foreground')}
              >
                <input
                  type="radio"
                  name="web-status"
                  checked={web.status === s.code}
                  disabled={!edit}
                  onChange={() => setWeb('status', s.code)}
                />
                {s.label}
              </label>
            ))}
          </div>
          {edit ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block">
                <span className={fieldLabel}>Public from</span>
                <input type="date" value={web.from} onChange={(e) => setWeb('from', e.target.value)} className={fieldClass} />
              </label>
              <label className="block">
                <span className={fieldLabel}>until</span>
                <input type="date" value={web.to} onChange={(e) => setWeb('to', e.target.value)} className={fieldClass} />
              </label>
            </div>
          ) : (
            <dl className="mt-2">
              <Row label="Public" value={window_ || 'no limit'} />
              <Row label="Now" value={film.webVisibility} />
            </dl>
          )}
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
          <div role="radiogroup" aria-label="Film list on the website" className="space-y-1.5">
            {WEB_LISTS.map((l) => (
              <label
                key={l.code}
                className={cn('flex items-center gap-2 text-sm', !edit && web.list !== l.code && 'text-muted-foreground')}
              >
                <input
                  type="radio"
                  name="web-list"
                  checked={web.list === l.code}
                  disabled={!edit}
                  onChange={() => setWeb('list', l.code)}
                />
                {l.label}
              </label>
            ))}
          </div>
        </Block>
        <Block title="Film data on the website">
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <label className="block">
              <span className={fieldLabel}>Minutes</span>
              {edit ? (
                <input type="number" value={minutes} onChange={(e) => setMinutes(e.target.value)} className={fieldClass} />
              ) : (
                <span className="block text-sm text-foreground">{minutes || '—'}</span>
              )}
            </label>
            <label className="block">
              <span className={fieldLabel}>IMDB</span>
              {edit ? (
                <input
                  value={web.imdbId}
                  onChange={(e) => setWeb('imdbId', e.target.value)}
                  placeholder="tt0000000"
                  className={fieldClass}
                />
              ) : web.imdbId ? (
                <a
                  href={`https://www.imdb.com/title/${web.imdbId}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline dark:text-blue-400"
                >
                  {web.imdbId} <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="block text-sm text-foreground">—</span>
              )}
            </label>
          </div>
        </Block>
      </div>
    </div>
  )
}

/**
 * The credit list of the Web tab (4D: "Credits" with the columns Web, Person,
 * Role). Only a ticked credit is on the website; while editing, a tick saves
 * at once. Credits are added and removed on the Film tab.
 */
function FilmCreditsWebSection({ filmId, editable }: { filmId: string; editable: boolean }) {
  const { data: credits = [], isLoading, error } = useFilmCredits(filmId)
  const set = useSetFilmCreditWeb(filmId)
  const onWeb = credits.filter((c) => c.webVisible).length
  return (
    <Block title={`Credits on the website (${onWeb} of ${credits.length})`}>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <Failed what="the credits" />
      ) : credits.length === 0 ? (
        <p className="text-sm text-muted-foreground">No credits.</p>
      ) : (
        <div className="table-scroll max-h-[50vh] overflow-auto rounded border border-border">
          <table className="w-full border-collapse text-sm" aria-label="Credits on the website">
            <thead className="sticky top-0 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="w-14 px-2 py-1.5 font-semibold">Web</th>
                <th className="px-2 py-1.5 font-semibold">Person</th>
                <th className="px-2 py-1.5 font-semibold">Role</th>
              </tr>
            </thead>
            <tbody>
              {credits.map((c) => (
                <tr key={c.creditId} className="border-t border-border">
                  <td className="px-2 py-1">
                    <input
                      type="checkbox"
                      aria-label={`${c.name} as ${c.role} on the website`}
                      checked={c.webVisible}
                      disabled={!editable || (set.isPending && set.variables?.creditId === c.creditId)}
                      onChange={(e) => set.mutate({ creditId: c.creditId, webVisible: e.target.checked })}
                      className="rounded border-border"
                    />
                  </td>
                  <td className={cn('px-2 py-1', !c.webVisible && 'text-muted-foreground')}>{c.name}</td>
                  <td className="px-2 py-1 text-muted-foreground">{c.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {set.error && <p className="mt-2 text-sm text-destructive">Could not save the web tick.</p>}
    </Block>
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
                <span className="truncate" title={img.credit}>
                  {img.credit ? `© ${img.credit}` : 'no credit'}
                </span>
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
                          <span
                            className={cn(
                              'whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium',
                              itineraryStatusClasses(it.statusExtern),
                            )}
                          >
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
