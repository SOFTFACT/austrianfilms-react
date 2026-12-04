import { useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, Pencil } from 'lucide-react'
import { useItinerary } from '../hooks/useItineraries'
import { useFilm } from '../hooks/useFilms'
import { useFestival } from '../hooks/useFestivals'
import { getItineraryAwards, patchItinerary, type ItineraryPatch } from '../api/itineraries'
import { formatDate } from '../lib/format'
import { cn } from '../lib/utils'
import { festivalRatingText } from '../types/festival'
import { ITINERARY_STATUSES, itineraryStatusClasses, type ItineraryDetail } from '../types/itinerary'
import { Flag } from './Flag'
import { BackLink } from './BackLink'
import { RecordNav } from './RecordNav'

/**
 * Detail page of one itinerary entry, after the detail page of the 4D mask
 * FM_itinerary: film, festival, the entry's own fields, awards, history and
 * screenings. The entry's own fields can be changed; film, festival, awards,
 * history and screenings are shown as 4D holds them.
 */

const AWARD_RESULT: Record<string, string> = {
  candidate: 'Candidate',
  short_list: 'Short list',
  nominee: 'Nominee',
  won: 'Won',
  special_mention: 'Special mention',
  honorable_mention: 'Honorable mention',
}

const link = 'text-blue-600 hover:underline dark:text-blue-400'
const th = 'whitespace-nowrap px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground'
const td = 'px-2 py-1.5 align-top text-sm text-muted-foreground'
const input = 'w-full rounded-lg border border-border bg-card px-2 py-1.5 text-sm outline-none focus:border-ring'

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

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-border py-2 last:border-b-0">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{children || '—'}</dd>
    </div>
  )
}

const PREMIERES: { key: 'premiereWorld' | 'premiereIntl' | 'premiereLocal'; label: string }[] = [
  { key: 'premiereWorld', label: 'World Premiere' },
  { key: 'premiereIntl', label: 'Intl. Premiere' },
  { key: 'premiereLocal', label: 'Premiere' },
]

export function ItineraryDetailPage() {
  const { id } = useParams()
  const qc = useQueryClient()
  const { data: it, isLoading, error } = useItinerary(id)
  const film = useFilm(it?.fk_film || undefined)
  const festival = useFestival(it?.fk_festival || undefined)
  const awards = useQuery({
    queryKey: ['itinerary', id, 'awards'],
    queryFn: () => getItineraryAwards(it!.fk_film, it!.fk_festival),
    enabled: !!it?.fk_film && !!it?.fk_festival,
  })
  const [edit, setEdit] = useState(false)
  /** Number of writes under way. */
  const [busy, setBusy] = useState(0)
  /** Counts failed writes; part of the key of the text fields, so they show the stored text again. */
  const [failed, setFailed] = useState(0)
  /** The writes of this page, one after the other in the order they were made. */
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  /**
   * One change, saved at once as in the Festivals tab of a film; then the
   * entry is read again. Writes queue up instead of locking the controls, so a
   * click made while a text field is still saving is not swallowed.
   */
  function save(done: string, body: ItineraryPatch) {
    if (!it) return
    const entry = it
    setBusy((n) => n + 1)
    queue.current = queue.current.then(async () => {
      try {
        await patchItinerary(entry.id, body)
        setMessage({ text: done, error: false })
      } catch (err) {
        const e = err as { problem?: { detail?: string; title?: string } }
        setMessage({ text: e.problem?.detail || e.problem?.title || 'Could not save.', error: true })
        setFailed((n) => n + 1)
      } finally {
        await qc.invalidateQueries({ queryKey: ['itinerary', entry.id] })
        await qc.invalidateQueries({ queryKey: ['itineraries'] })
        await qc.invalidateQueries({ queryKey: ['film', entry.fk_film, 'itinerary'] })
        setBusy((n) => n - 1)
      }
    })
  }

  /** A text field of the entry: plain text when viewing, saved when left while editing. */
  function text(field: 'sektion' | 'screeningFee' | 'screeningMaterial', label: string, entry: ItineraryDetail) {
    const stored = entry[field] ?? ''
    if (!edit) return stored
    return (
      <input
        key={`${stored}:${failed}`}
        aria-label={label}
        defaultValue={stored}
        onBlur={(e) => {
          const value = e.target.value
          if (value !== stored) save(`${label} saved.`, { [field]: value })
        }}
        className={input}
      />
    )
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-4 flex items-center gap-4">
        <BackLink to="/itineraries" label="Back to itineraries" />
        <RecordNav kind="itineraries" id={id} to={(next) => `/itineraries/${next}`} />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : error || !it ? (
        <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">Itinerary entry not found.</div>
      ) : (
        // keyed by the entry: the fields of one entry never carry typed text over to the next
        <div key={it.id} className="space-y-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-semibold uppercase text-foreground">{it.film || '—'}</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Flag code={it.countryCode} />
                <span className="uppercase">{it.cityLabel}</span>
                <span>{it.festival || it.festivalname}</span>
                <span>
                  {formatDate(it.von)}
                  {it.bis ? ` – ${formatDate(it.bis)}` : ''}
                </span>
                {it.statusExtern && (
                  <span className={cn('rounded px-1.5 py-0.5 text-xs font-medium uppercase', itineraryStatusClasses(it.statusExtern))}>
                    {it.statusExtern}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {busy > 0 && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Saving" />}
              <button
                type="button"
                onClick={() => setEdit((e) => !e)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium',
                  edit ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'border border-border bg-card hover:bg-muted',
                )}
              >
                {edit ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
                {edit ? 'Done editing' : 'Edit'}
              </button>
            </div>
          </div>

          {/* One line of fixed height, and the last message stays until the next one: a line
              that comes and goes moves the fields below between mouse-down and mouse-up, and
              the click on a tick made right after typing in a field was lost (measured). */}
          {(edit || message) && (
            <div
              role="status"
              className={cn(
                'flex min-h-9 items-center rounded-lg px-3 py-2 text-sm',
                message?.error ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground',
              )}
            >
              {message?.text ?? 'Every change is saved immediately.'}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <Block title="Film">
              <dl>
                <Row label="Original Title">
                  {it.fk_film ? (
                    <Link to={`/films/${it.fk_film}`} className={link}>
                      {film.data?.titel || it.film}
                    </Link>
                  ) : (
                    it.film
                  )}
                </Row>
                <Row label="International Title">{film.data?.englischerTitel}</Row>
                <Row label="Directors">{it.filmDirectors}</Row>
                <Row label="1st Feature">{film.data?.firstFeatureFilm ? 'yes' : ''}</Row>
                <Row label="Co.Prod.">{it.filmCoProd}</Row>
                <Row label="World Sales">{it.filmWorldSales}</Row>
              </dl>
            </Block>

            <Block title="Festival">
              {festival.isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <dl>
                  <Row label="Festival">
                    {it.fk_festival ? (
                      <Link to={`/festivals/${it.fk_festival}`} className={link}>
                        {festival.data?.festival || it.festival || it.festivalname}
                      </Link>
                    ) : (
                      it.festival
                    )}
                  </Row>
                  <Row label="Country">
                    <span className="flex items-center gap-1.5">
                      <Flag code={it.countryCode} />
                      <span className="uppercase">{it.countryCode}</span>
                    </span>
                  </Row>
                  <Row label="City original">{festival.data?.firma}</Row>
                  <Row label="City engl.">{festival.data?.firmaEngl}</Row>
                  <Row label="Edition">{festival.data?.editionNr || ''}</Row>
                  <Row label="Year">{festival.data?.jahr || ''}</Row>
                  <Row label="From – To">
                    {[formatDate(festival.data?.von ?? it.von), formatDate(festival.data?.bis ?? it.bis)].filter(Boolean).join(' – ')}
                  </Row>
                  <Row label="Rating">{it.rating ? festivalRatingText(it.rating) : ''}</Row>
                  <Row label="Deadlines (early / regular / final)">
                    {[festival.data?.earlyDeadline, festival.data?.regularDeadline, festival.data?.finalDeadline]
                      .map((d) => formatDate(d) || '—')
                      .join(' / ')}
                  </Row>
                  <Row label="Checked">
                    {[
                      festival.data?.checked && 'Festival',
                      festival.data?.checkedDeadline && 'Deadline',
                      festival.data?.checkedProgram && 'Program',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </Row>
                </dl>
              )}
            </Block>

            <Block title="Entry">
              <dl>
                <Row label="External Status">
                  {edit ? (
                    <select
                      aria-label="External Status"
                      value={it.statusExtern ?? ''}
                      onChange={(e) => {
                        // read now: the queued write runs later, when the control shows the stored value again
                        const statusExtern = e.target.value
                        save('Status saved.', { statusExtern })
                      }}
                      className={input}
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
                    it.statusExtern
                  )}
                </Row>
                <Row label="Premiere">
                  {edit ? (
                    <span className="flex flex-wrap gap-x-4 gap-y-1">
                      {PREMIERES.map((p) => (
                        <label key={p.key} className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={it[p.key] === true}
                            onChange={(e) => {
                              const checked = e.target.checked
                              save(`${p.label} saved.`, { [p.key]: checked })
                            }}
                            className="rounded border-border"
                          />
                          {p.label}
                        </label>
                      ))}
                    </span>
                  ) : (
                    PREMIERES.filter((p) => it[p.key] === true)
                      .map((p) => p.label)
                      .join(', ')
                  )}
                </Row>
                <Row label="Section">{text('sektion', 'Section', it)}</Row>
                <Row label="Screening Fee">{text('screeningFee', 'Screening Fee', it)}</Row>
                <Row label="Screening Fee Value">
                  {edit ? (
                    <input
                      key={`${it.screeningFeeValue}:${failed}`}
                      type="number"
                      step="0.01"
                      aria-label="Screening Fee Value"
                      defaultValue={it.screeningFeeValue || ''}
                      onBlur={(e) => {
                        const screeningFeeValue = e.target.value === '' ? 0 : Number(e.target.value)
                        if (Number.isFinite(screeningFeeValue) && screeningFeeValue !== (it.screeningFeeValue || 0))
                          save('Screening Fee Value saved.', { screeningFeeValue })
                      }}
                      className={input}
                    />
                  ) : it.screeningFeeValue ? (
                    it.screeningFeeValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                  ) : (
                    ''
                  )}
                </Row>
                <Row label="Screening Material">{text('screeningMaterial', 'Screening Material', it)}</Row>
                <Row label="Checked Awards">
                  {edit ? (
                    <input
                      type="checkbox"
                      aria-label="Checked Awards"
                      checked={it.checkedAward === true}
                      onChange={(e) => {
                        const checkedAward = e.target.checked
                        save('Checked Awards saved.', { checkedAward })
                      }}
                      className="rounded border-border"
                    />
                  ) : it.checkedAward ? (
                    '✓'
                  ) : (
                    ''
                  )}
                </Row>
                <Row label="Web visible from">{formatDate(it.publishDate)}</Row>
                <Row label="Modified">{[formatDate(it.anderungsdatum), it.anderungDurch].filter(Boolean).join(' · ')}</Row>
              </dl>
            </Block>
          </div>

          <Block title="History" count={it.history.length}>
            {it.history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No history lines.</p>
            ) : (
              <div className="table-scroll overflow-x-auto">
                <table className="w-full min-w-[1100px] border-collapse" aria-label="History">
                  <thead>
                    <tr>
                      <th className={th}>Status</th>
                      <th className={th}>Status Info</th>
                      <th className={cn(th, 'text-right')}>Date</th>
                      <th className={th}>Note intern</th>
                      <th className={th}>Note extern</th>
                      <th className={cn(th, 'text-center')}>Done</th>
                      <th className={th}>To Do</th>
                      <th className={cn(th, 'text-right')}>Reminder</th>
                      <th className={th}>Init.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {it.history.map((h) => (
                      <tr key={h.id} className="border-t border-border">
                        <td className={td}>
                          {h.statusExtern && (
                            <span className={cn('whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium', itineraryStatusClasses(h.statusExtern))}>
                              {h.statusExtern}
                            </span>
                          )}
                        </td>
                        <td className={td}>{h.statusInfo}</td>
                        <td className={cn(td, 'whitespace-nowrap text-right text-xs')}>{formatDate(h.date)}</td>
                        <td className={cn(td, 'max-w-[260px] whitespace-pre-wrap text-xs')}>{h.noteIntern}</td>
                        <td className={cn(td, 'max-w-[260px] whitespace-pre-wrap text-xs')}>{h.noteExtern}</td>
                        <td className={cn(td, 'text-center')}>{h.todoDone ? '✓' : ''}</td>
                        <td className={cn(td, 'max-w-[220px] whitespace-pre-wrap text-xs')}>{h.todo}</td>
                        <td className={cn(td, 'whitespace-nowrap text-right text-xs')}>{formatDate(h.reminder)}</td>
                        <td className={cn(td, 'whitespace-nowrap text-xs')}>{h.user}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Block>

          <div className="grid gap-4 lg:grid-cols-2">
            <Block title="Awards" count={awards.data?.length}>
              {awards.isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : awards.error ? (
                <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Failed to load the awards.</div>
              ) : !awards.data?.length ? (
                <p className="text-sm text-muted-foreground">No awards at this festival.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse" aria-label="Awards">
                    <thead>
                      <tr>
                        <th className={th}>Year</th>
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

            <Block title="Screenings" count={it.screenings.length}>
              {it.screenings.length === 0 ? (
                <p className="text-sm text-muted-foreground">No screenings.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse" aria-label="Screenings">
                    <thead>
                      <tr>
                        <th className={th}>Date</th>
                        <th className={th}>Time</th>
                        <th className={th}>Location</th>
                        <th className={th}>Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {it.screenings.map((s) => (
                        <tr key={s.id} className="border-t border-border">
                          <td className={cn(td, 'whitespace-nowrap')}>{formatDate(s.date)}</td>
                          <td className={cn(td, 'tabular-nums')}>{s.time}</td>
                          <td className={td}>{s.location}</td>
                          <td className={td}>{s.type}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Block>
          </div>
        </div>
      )}
    </div>
  )
}
