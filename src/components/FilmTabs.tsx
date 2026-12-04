import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, ExternalLink, Loader2, Plus, X } from 'lucide-react'
import { getFilmAwards, getFilmDownloads, getFilmImages, removeFilmImage, updateFilmImage, uploadFilmImage } from '../api/films'
import { deleteItinerary, getItineraries, patchItinerary } from '../api/itineraries'
import { formatDate } from '../lib/format'
import { useRememberRecordList } from '../lib/recordNav'
import { cn } from '../lib/utils'
import { ITINERARY_STATUSES, itineraryStatusClasses } from '../types/itinerary'
import { WEB_LISTS, WEB_STATUSES, type Film } from '../types/film'
import type { FilmWebState } from '../hooks/useFilmForm'
import { useFilmCredits, useSetFilmCreditWeb } from '../hooks/useFilmPeople'
import { Flag } from './Flag'
import { NewItineraryModal } from './NewItineraryModal'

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

const imageInput = 'w-full rounded border border-border bg-card px-1.5 py-1 text-xs outline-none focus:border-ring'

/**
 * The Material tab (4D: images with credit and alternative text,
 * "International Press", downloads). Images are rows of their own: adding,
 * removing, moving and the texts save at once, as in the 4D mask.
 * International Press is a field of the film and waits for "Save".
 */
export function FilmMaterialTab({
  film,
  edit,
  press,
  setPress,
}: {
  film: Film
  edit: boolean
  press: string
  setPress: (v: string) => void
}) {
  const qc = useQueryClient()
  const key = ['film', film.id, 'images']
  const images = useQuery({ queryKey: key, queryFn: () => getFilmImages(film.id) })
  const downloads = useQuery({ queryKey: ['film', film.id, 'downloads'], queryFn: () => getFilmDownloads(film.id) })
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const list = images.data ?? []

  /** Runs one write, then reads the list again; the film itself too, its poster is the first image. */
  async function run(what: string, done: string, work: () => Promise<unknown>) {
    setBusy(what)
    setMessage(null)
    try {
      await work()
      setMessage({ text: done, error: false })
    } catch (err) {
      const e = err as { problem?: { detail?: string; title?: string } }
      setMessage({ text: e.problem?.detail || e.problem?.title || `Could not save: ${what}.`, error: true })
    } finally {
      await qc.invalidateQueries({ queryKey: key })
      await qc.invalidateQueries({ queryKey: ['film', film.id], exact: true })
      setBusy('')
    }
  }

  const add = (files: File[]) =>
    run('upload', `${files.length} image${files.length === 1 ? '' : 's'} added.`, async () => {
      let next = list.reduce((max, img) => Math.max(max, img.sort_order ?? 0), list.length)
      for (const file of files) await uploadFilmImage(film.id, file, ++next)
    })

  /** Moves an image one place; every row gets its place number, so rows without one are placed too. */
  const move = (index: number, by: -1 | 1) =>
    run('order', 'Order saved.', async () => {
      const order = [...list]
      const [img] = order.splice(index, 1)
      order.splice(index + by, 0, img)
      for (const [i, row] of order.entries()) {
        if (row.sort_order !== i + 1) await updateFilmImage(row.film_bilder_id, { sort_order: i + 1 })
      }
    })

  return (
    <div className="space-y-4">
      <Block title="Images" count={images.data?.length}>
        {images.isLoading ? (
          <Loading />
        ) : images.error ? (
          <Failed what="the images" />
        ) : list.length === 0 ? (
          <p className="text-sm text-muted-foreground">No images.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Images">
            {list.map((img, i) => (
              <li key={img.film_bilder_id} className="overflow-hidden rounded-lg border border-border" aria-label={`Image ${i + 1}`}>
                <a href={img.imageUrlNatural} target="_blank" rel="noreferrer">
                  <img src={img.imageUrl} alt={img.altText} loading="lazy" className="aspect-video w-full object-cover" />
                </a>
                {edit ? (
                  <div className="space-y-1.5 p-2">
                    <div className="flex items-center gap-1">
                      <span className="mr-auto text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                      <button
                        type="button"
                        title="Move forward"
                        aria-label={`Move image ${i + 1} forward`}
                        disabled={i === 0 || busy !== ''}
                        onClick={() => move(i, -1)}
                        className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Move back"
                        aria-label={`Move image ${i + 1} back`}
                        disabled={i === list.length - 1 || busy !== ''}
                        onClick={() => move(i, 1)}
                        className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <RemoveImageButton
                        label={`image ${i + 1}`}
                        disabled={busy !== ''}
                        onConfirm={() =>
                          run('remove', 'Image removed from the film; the file stays in the media library.', () =>
                            removeFilmImage(img.film_bilder_id),
                          )
                        }
                      />
                    </div>
                    <input
                      aria-label={`Credit of image ${i + 1}`}
                      placeholder="Credit"
                      title="The credit belongs to the file in the media library - it changes wherever the file is used"
                      defaultValue={img.credit}
                      onBlur={(e) =>
                        e.target.value !== img.credit &&
                        run('credit', 'Credit saved.', () => updateFilmImage(img.film_bilder_id, { credit: e.target.value }))
                      }
                      className={imageInput}
                    />
                    <textarea
                      aria-label={`Alternative text of image ${i + 1}`}
                      placeholder="Alternative text"
                      rows={2}
                      defaultValue={img.altText}
                      onBlur={(e) =>
                        e.target.value !== img.altText &&
                        run('alternative text', 'Alternative text saved.', () =>
                          updateFilmImage(img.film_bilder_id, { altText: e.target.value }),
                        )
                      }
                      className={imageInput}
                    />
                  </div>
                ) : (
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate" title={img.credit}>
                        {img.credit ? `© ${img.credit}` : 'no credit'}
                      </span>
                      <span className="shrink-0 tabular-nums">{i + 1}</span>
                    </div>
                    {img.altText && (
                      <div className="mt-0.5 line-clamp-2" title={img.altText}>
                        {img.altText}
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {edit && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-3">
            <label
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted',
                busy !== '' && 'pointer-events-none opacity-50',
              )}
            >
              {busy === 'upload' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add images
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                aria-label="Add images"
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])]
                  e.target.value = ''
                  if (files.length > 0) void add(files)
                }}
              />
            </label>
            <span className="text-xs text-muted-foreground">
              Images are saved immediately – Cancel does not undo them. The first image is the poster of the film.
            </span>
          </div>
        )}
        {edit && message && (
          <p className={cn('mt-2 text-sm', message.error ? 'text-destructive' : 'text-muted-foreground')}>{message.text}</p>
        )}
      </Block>

      <Block title="International Press">
        {edit ? (
          <textarea
            aria-label="International Press"
            value={press}
            onChange={(e) => setPress(e.target.value)}
            rows={4}
            className={fieldClass}
          />
        ) : (
          <p className="whitespace-pre-line text-sm text-foreground">{press || '—'}</p>
        )}
      </Block>

      <Block title="Downloads" count={downloads.data?.length}>
        {downloads.isLoading ? (
          <Loading />
        ) : downloads.error ? (
          <Failed what="the downloads" />
        ) : !downloads.data?.length ? (
          <p className="text-sm text-muted-foreground">No downloads.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm" aria-label="Downloads">
              <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5 font-semibold">Name</th>
                  <th className="px-2 py-1.5 font-semibold">Category</th>
                  <th className="px-2 py-1.5 font-semibold">Description</th>
                  <th className="px-2 py-1.5 font-semibold">File</th>
                </tr>
              </thead>
              <tbody>
                {downloads.data.map((d) => (
                  <tr key={d.id} className="border-t border-border">
                    <td className="px-2 py-1.5 font-medium text-foreground">{d.name}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{d.category}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{d.description}</td>
                    <td className="px-2 py-1.5 text-xs text-muted-foreground">{d.file}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {edit && (
          <p className="mt-2 text-xs text-muted-foreground">
            Downloads (press kits up to 1 GB) are added and changed in the 4D mask for now.
          </p>
        )}
      </Block>
    </div>
  )
}

/** Remove with an inline second step instead of a browser dialog. */
function RemoveImageButton({ label, disabled, onConfirm }: { label: string; disabled: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button
        type="button"
        title={`Remove ${label}`}
        aria-label={`Remove ${label}`}
        disabled={disabled}
        onClick={() => setAsking(true)}
        className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <button
        type="button"
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
        className="rounded bg-destructive px-1.5 py-0.5 font-medium text-destructive-foreground hover:bg-destructive/90"
      >
        Remove
      </button>
      <button type="button" onClick={() => setAsking(false)} className="rounded px-1.5 py-0.5 hover:bg-muted">
        Keep
      </button>
    </span>
  )
}

/** The itinerary of one film is read in one piece; the longest measured has 250 rows. */
const ITINERARY_LIMIT = 500

export function FilmFestivalsTab({ film, edit }: { film: Film; edit: boolean }) {
  const qc = useQueryClient()
  const key = ['film', film.id, 'itinerary']
  const itinerary = useQuery({
    queryKey: key,
    queryFn: () => getItineraries({ filmId: film.id, limit: ITINERARY_LIMIT, sortField: 'von', sortOrder: 'asc' }),
  })
  const awards = useQuery({ queryKey: ['film', film.id, 'awards'], queryFn: () => getFilmAwards(film.id) })
  const rows = itinerary.data?.data ?? []
  const total = itinerary.data?.pagination.total
  // the entry page steps through the festivals of this film
  useRememberRecordList('itineraries', rows, (i) => i.id, total)
  const [showNew, setShowNew] = useState(false)
  /** Rows with a write under way - shown dimmed, never locked (see run). */
  const [busy, setBusy] = useState<string[]>([])
  /** Counts failed writes; part of the key of the text fields, so they show the stored text again. */
  const [failed, setFailed] = useState(0)
  /** The writes of this tab, one after the other in the order they were made. */
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: key })
    await qc.invalidateQueries({ queryKey: ['itineraries'] })
    // the award text of a row and the block below come from the same entries
    await qc.invalidateQueries({ queryKey: ['film', film.id, 'awards'] })
  }
  /**
   * One write on one row, saved at once as in the 4D mask; then the list is
   * read again. Writes queue up instead of locking the controls: leaving a
   * text field by clicking a tick or a status list starts the save of the
   * field first, and a control disabled at that moment would swallow the click.
   */
  function run(id: string, done: string, work: () => Promise<unknown>) {
    setBusy((b) => [...b, id])
    queue.current = queue.current.then(async () => {
      setMessage(null)
      try {
        await work()
        setMessage({ text: done, error: false })
      } catch (err) {
        const e = err as { problem?: { detail?: string; title?: string } }
        setMessage({ text: e.problem?.detail || e.problem?.title || 'Could not save.', error: true })
        setFailed((n) => n + 1)
      } finally {
        await refresh()
        setBusy((b) => {
          const at = b.indexOf(id)
          return at < 0 ? b : [...b.slice(0, at), ...b.slice(at + 1)]
        })
      }
    })
  }

  const th = 'whitespace-nowrap px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground'
  const td = 'px-2 py-1.5 align-top text-sm text-muted-foreground'
  const premieres: { key: 'premiereWorld' | 'premiereIntl' | 'premiereLocal'; short: string; label: string }[] = [
    { key: 'premiereWorld', short: 'W', label: 'World Premiere' },
    { key: 'premiereIntl', short: 'I', label: 'Intl. Premiere' },
    { key: 'premiereLocal', short: 'P', label: 'Premiere' },
  ]

  return (
    <div className="space-y-4">
      <Block title="Itinerary" count={total}>
        {edit && (
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              <Plus className="h-4 w-4" /> Add festival
            </button>
            <span className="text-xs text-muted-foreground">Festival entries are saved immediately – Cancel does not undo them.</span>
          </div>
        )}
        {itinerary.isLoading ? (
          <Loading />
        ) : itinerary.error ? (
          <Failed what="the itinerary" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No festival entries.</p>
        ) : (
          <>
            <div className="table-scroll max-h-[60vh] overflow-auto rounded border border-border">
              <table className="w-full min-w-[1560px] border-collapse" aria-label="Itinerary">
                <thead className="sticky top-0 z-10 bg-muted">
                  <tr>
                    <th className={th}>Country</th>
                    <th className={th}>City</th>
                    <th className={th}>Festival</th>
                    <th className={cn(th, 'text-right')}>From</th>
                    <th className={cn(th, 'text-right')}>To</th>
                    <th className={th}>Status Extern</th>
                    <th className={th} title="World Premiere / Intl. Premiere / Premiere">
                      Premiere
                    </th>
                    <th className={th}>Submission</th>
                    <th className={th}>Section</th>
                    <th className={th}>Screening Fee</th>
                    <th className={th}>Σ Note Intern</th>
                    <th className={th}>Σ Note Extern</th>
                    <th className={cn(th, 'text-center')}>Done</th>
                    <th className={th}>Σ ToDo</th>
                    <th className={th}>Award</th>
                    {edit && <th className="w-8" />}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((it) => {
                    const name = it.festival || it.festivalname
                    return (
                      <tr key={it.id} className={cn('border-t border-border', busy.includes(it.id) && 'opacity-60')}>
                        <td className={td}>
                          <span className="flex items-center gap-1.5">
                            <Flag code={it.countryCode} />
                            <span className="text-xs uppercase">{it.countryCode}</span>
                          </span>
                        </td>
                        <td className={cn(td, 'uppercase')}>{it.cityLabel}</td>
                        <td className={cn(td, 'font-medium text-foreground')}>
                          {/* no link while editing: leaving the page would drop the unsaved film fields */}
                          {edit ? (
                            name
                          ) : (
                            <Link to={`/itineraries/${it.id}`} className="hover:underline" title="Open the entry">
                              {name}
                            </Link>
                          )}
                        </td>
                        <td className={cn(td, 'whitespace-nowrap text-right text-xs')}>{formatDate(it.von)}</td>
                        <td className={cn(td, 'whitespace-nowrap text-right text-xs')}>{formatDate(it.bis)}</td>
                        <td className={td}>
                          {edit ? (
                            <select
                              aria-label={`Status of ${name}`}
                              value={it.statusExtern ?? ''}
                              onChange={(e) => {
                                // read now: the queued write runs later, when the control shows the stored value again
                                const statusExtern = e.target.value
                                run(it.id, `${name}: status saved.`, () => patchItinerary(it.id, { statusExtern }))
                              }}
                              className="rounded border border-border bg-card px-1.5 py-1 text-xs"
                            >
                              {/* a stored value outside the pick list stays selectable as it is */}
                              {!ITINERARY_STATUSES.includes(it.statusExtern ?? '') && (
                                <option value={it.statusExtern ?? ''}>{it.statusExtern || '—'}</option>
                              )}
                              {ITINERARY_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          ) : (
                            it.statusExtern && (
                              <span
                                className={cn(
                                  'whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium',
                                  itineraryStatusClasses(it.statusExtern),
                                )}
                              >
                                {it.statusExtern}
                              </span>
                            )
                          )}
                        </td>
                        <td className={cn(td, 'whitespace-nowrap text-xs')}>
                          {edit ? (
                            <span className="flex items-center gap-2">
                              {premieres.map((p) => (
                                <label key={p.key} className="flex items-center gap-1" title={p.label}>
                                  <input
                                    type="checkbox"
                                    aria-label={`${p.label} at ${name}`}
                                    checked={it[p.key] === true}
                                    onChange={(e) => {
                                      const checked = e.target.checked
                                      run(it.id, `${name}: ${p.label} saved.`, () => patchItinerary(it.id, { [p.key]: checked }))
                                    }}
                                    className="rounded border-border"
                                  />
                                  {p.short}
                                </label>
                              ))}
                            </span>
                          ) : (
                            premieres
                              .filter((p) => it[p.key] === true)
                              .map((p) => p.label)
                              .join(', ')
                          )}
                        </td>
                        <td className={cn(td, 'text-xs')}>{it.submission}</td>
                        <td className={cn(td, 'text-xs')}>
                          {edit ? (
                            <input
                              key={`${it.sektion ?? ''}:${failed}`}
                              aria-label={`Section at ${name}`}
                              defaultValue={it.sektion ?? ''}
                              onBlur={(e) => {
                                const sektion = e.target.value
                                if (sektion !== (it.sektion ?? '')) run(it.id, `${name}: section saved.`, () => patchItinerary(it.id, { sektion }))
                              }}
                              className="w-40 rounded border border-border bg-card px-1.5 py-1 text-xs outline-none focus:border-ring"
                            />
                          ) : (
                            it.sektion
                          )}
                        </td>
                        <td className={cn(td, 'text-xs')}>
                          {edit ? (
                            <input
                              key={`${it.screeningFee ?? ''}:${failed}`}
                              aria-label={`Screening fee at ${name}`}
                              defaultValue={it.screeningFee ?? ''}
                              onBlur={(e) => {
                                const screeningFee = e.target.value
                                if (screeningFee !== (it.screeningFee ?? '')) run(it.id, `${name}: screening fee saved.`, () => patchItinerary(it.id, { screeningFee }))
                              }}
                              className="w-28 rounded border border-border bg-card px-1.5 py-1 text-xs outline-none focus:border-ring"
                            />
                          ) : (
                            it.screeningFee
                          )}
                        </td>
                        {/* Notes, Done and ToDo are those of the topmost history line, as in the 4D list. */}
                        <td className={cn(td, 'max-w-[220px] text-xs')}>{it.noteIntern}</td>
                        <td className={cn(td, 'max-w-[220px] text-xs')}>{it.noteExtern}</td>
                        <td className={cn(td, 'text-center')}>
                          {edit ? (
                            <input
                              type="checkbox"
                              aria-label={`Done at ${name}`}
                              checked={it.todoDone === true}
                              onChange={(e) => {
                                const todoDone = e.target.checked
                                run(it.id, `${name}: Done saved.`, () => patchItinerary(it.id, { todoDone }))
                              }}
                              className="rounded border-border"
                            />
                          ) : it.todoDone ? (
                            '✓'
                          ) : (
                            ''
                          )}
                        </td>
                        <td className={cn(td, 'max-w-[200px] text-xs')}>{it.todo}</td>
                        <td className={cn(td, 'text-xs')}>{it.award}</td>
                        {edit && (
                          <td className={td}>
                            <RemoveImageButton
                              label={`the entry for ${name}`}
                              disabled={false}
                              onConfirm={() => run(it.id, `${name}: entry removed.`, () => deleteItinerary(it.id))}
                            />
                          </td>
                        )}
                      </tr>
                    )
                  })}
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
        {edit && message && (
          <p className={cn('mt-2 text-sm', message.error ? 'text-destructive' : 'text-muted-foreground')}>{message.text}</p>
        )}
        {showNew && (
          <NewItineraryModal
            film={{ id: film.id, label: `${film.titel}${film.produktionsjahr ? ` (${film.produktionsjahr})` : ''}` }}
            onClose={() => setShowNew(false)}
            onCreated={() => {
              setMessage({ text: 'Festival entry added.', error: false })
              void refresh()
            }}
          />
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
