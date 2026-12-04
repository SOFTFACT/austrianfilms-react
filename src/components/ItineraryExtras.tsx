import { useState } from 'react'
import { Loader2, Plus } from 'lucide-react'
import {
  SCREENING_TYPES,
  addItineraryAward,
  addScreening,
  deleteScreening,
  patchScreening,
  removeItineraryAward,
  updateAward,
  type AwardBody,
  type ScreeningPatch,
} from '../api/itineraries'
import { formatDate } from '../lib/format'
import { cn } from '../lib/utils'
import type { FilmAward } from '../types/film'
import type { ItineraryDetail, ItineraryScreening } from '../types/itinerary'
import { ConfirmRemove } from './ConfirmRemove'

/**
 * Awards and screenings of an itinerary entry, after the two lists of the 4D
 * mask (Awards_LISTBOX_es, Screening_LISTBOX_es). While editing, every cell is
 * saved when it is left, a row is added with its button and removed with its
 * bin. The recipients (persons) of an award are kept in 4D for now.
 */

const th = 'whitespace-nowrap px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground'
const td = 'px-2 py-1.5 align-top text-sm text-muted-foreground'
const cell = 'w-full rounded border border-border bg-card px-1.5 py-1 text-xs text-foreground outline-none focus:border-ring'
const addButton = 'inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-50'

/** The results of the 4D award dialog, in its order. */
const AWARD_RESULTS: [string, string][] = [
  ['candidate', 'Candidate'],
  ['short_list', 'Short list'],
  ['nominee', 'Nominee'],
  ['won', 'Won'],
  ['special_mention', 'Special mention'],
  ['honorable_mention', 'Honorable mention'],
]
const resultLabel = (key: string) => AWARD_RESULTS.find(([k]) => k === key)?.[1] ?? key

/** "YYYY-MM-DD" for a date field; "" for no date (also the empty date of 4D). */
function dateValue(iso: string | null | undefined): string {
  const m = iso?.match(/^(\d{4}-\d{2}-\d{2})/)
  return m && !m[1].startsWith('0000') ? m[1] : ''
}

type Run = (done: string, work: () => Promise<unknown>) => void

function Head({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
        {count !== undefined && <span className="font-normal"> ({count})</span>}
      </h2>
      {children}
    </div>
  )
}

export function ItineraryScreenings({ entry, edit, failed, run }: { entry: ItineraryDetail; edit: boolean; failed: number; run: Run }) {
  const rows = entry.screenings
  const patch = (s: ItineraryScreening, done: string, body: ScreeningPatch) => run(done, () => patchScreening(entry.id, s.id, body))

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Head title="Screenings" count={rows.length}>
        {edit && (
          <button
            type="button"
            // starts on the first day of the festival; the row is then edited in place
            onClick={() => run('Screening added.', () => addScreening(entry.id, { date: dateValue(entry.von) }))}
            className={addButton}
          >
            <Plus className="h-3.5 w-3.5" /> Add screening
          </button>
        )}
      </Head>
      {rows.length === 0 ? (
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
                {edit && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((s, at) => {
                const name = `screening ${at + 1}`
                const stored = dateValue(s.date)
                return (
                  <tr key={s.id} className="border-t border-border">
                    <td className={cn(td, 'whitespace-nowrap')}>
                      {edit ? (
                        <input
                          key={`${stored}:${failed}`}
                          type="date"
                          aria-label={`Date of ${name}`}
                          defaultValue={stored}
                          onBlur={(e) => {
                            const date = e.target.value
                            if (date !== stored) patch(s, 'Screening date saved.', { date })
                          }}
                          className={cn(cell, 'w-32')}
                        />
                      ) : (
                        formatDate(s.date)
                      )}
                    </td>
                    <td className={cn(td, 'tabular-nums')}>
                      {edit ? (
                        <input
                          key={`${s.time}:${failed}`}
                          type="time"
                          aria-label={`Time of ${name}`}
                          defaultValue={s.time}
                          onBlur={(e) => {
                            const time = e.target.value
                            if (time !== s.time) patch(s, 'Screening time saved.', { time })
                          }}
                          className={cn(cell, 'w-24')}
                        />
                      ) : (
                        s.time
                      )}
                    </td>
                    <td className={td}>
                      {edit ? (
                        <input
                          key={`${s.location}:${failed}`}
                          aria-label={`Location of ${name}`}
                          defaultValue={s.location}
                          onBlur={(e) => {
                            const location = e.target.value
                            if (location !== s.location) patch(s, 'Screening location saved.', { location })
                          }}
                          className={cell}
                        />
                      ) : (
                        s.location
                      )}
                    </td>
                    <td className={td}>
                      {edit ? (
                        <select
                          aria-label={`Type of ${name}`}
                          value={s.type}
                          onChange={(e) => {
                            const type = e.target.value
                            patch(s, 'Screening type saved.', { type })
                          }}
                          className={cn(cell, 'w-40')}
                        >
                          <option value="">—</option>
                          {/* a stored value outside the pick list stays shown; the API takes only the list */}
                          {s.type && !SCREENING_TYPES.includes(s.type) && <option value={s.type}>{s.type}</option>}
                          {SCREENING_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      ) : (
                        s.type
                      )}
                    </td>
                    {edit && (
                      <td className={cn(td, 'whitespace-nowrap')}>
                        <ConfirmRemove label={name} onConfirm={() => run('Screening removed.', () => deleteScreening(entry.id, s.id))} />
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function ItineraryAwards({
  entry,
  awards,
  loading,
  loadFailed,
  defaultYear,
  edit,
  failed,
  run,
}: {
  entry: ItineraryDetail
  awards: FilmAward[] | undefined
  loading: boolean
  loadFailed: boolean
  /** Year a new award starts with - the festival's year. */
  defaultYear: number | undefined
  edit: boolean
  failed: number
  run: Run
}) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [year, setYear] = useState('')
  const [result, setResult] = useState('won')
  const [web, setWeb] = useState(true)
  const linked = !!entry.fk_film && !!entry.fk_festival
  const yearShown = year || (defaultYear ? String(defaultYear) : '')

  const put = (a: FilmAward, done: string, body: AwardBody) => run(done, () => updateAward(a.id, body))

  function add() {
    const body: AwardBody = { name: name.trim(), category: category.trim(), result, webVisible: web, year: Number(yearShown) || 0 }
    run(`Award "${body.name}" added.`, () => addItineraryAward(entry.fk_film, entry.fk_festival, body))
    setName('')
    setCategory('')
  }

  function field(a: FilmAward, key: 'name' | 'category', label: string, at: number) {
    const stored = a[key] ?? ''
    if (!edit) return stored
    return (
      <input
        key={`${stored}:${failed}`}
        aria-label={`${label} of award ${at + 1}`}
        defaultValue={stored}
        onBlur={(e) => {
          const value = e.target.value.trim()
          // an award without a name is no award: the stored name comes back
          if (key === 'name' && value === '') e.target.value = stored
          else if (value !== stored) put(a, `Award ${label.toLowerCase()} saved.`, { [key]: value })
        }}
        className={cell}
      />
    )
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <Head title="Awards" count={awards?.length} />
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : loadFailed ? (
        <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Failed to load the awards.</div>
      ) : !awards?.length ? (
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
                <th className={cn(th, 'text-center')}>Web</th>
                {edit && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {awards.map((a, at) => (
                <tr key={a.id} className="border-t border-border">
                  <td className={cn(td, 'tabular-nums')}>
                    {edit ? (
                      <input
                        key={`${a.year}:${failed}`}
                        type="number"
                        aria-label={`Year of award ${at + 1}`}
                        defaultValue={a.year || ''}
                        onBlur={(e) => {
                          const value = Number(e.target.value) || 0
                          if (value !== (a.year || 0)) put(a, 'Award year saved.', { year: value })
                        }}
                        className={cn(cell, 'w-20')}
                      />
                    ) : (
                      a.year || ''
                    )}
                  </td>
                  <td className={cn(td, 'font-medium text-foreground')}>{field(a, 'name', 'Name', at)}</td>
                  <td className={td}>{field(a, 'category', 'Category', at)}</td>
                  <td className={td}>
                    {edit ? (
                      <select
                        aria-label={`Result of award ${at + 1}`}
                        value={a.result}
                        onChange={(e) => {
                          const value = e.target.value
                          put(a, 'Award result saved.', { result: value })
                        }}
                        className={cn(cell, 'w-40')}
                      >
                        {!AWARD_RESULTS.some(([k]) => k === a.result) && <option value={a.result}>{a.result || '—'}</option>}
                        {AWARD_RESULTS.map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      resultLabel(a.result)
                    )}
                  </td>
                  <td className={cn(td, 'text-center')}>
                    {edit ? (
                      <input
                        type="checkbox"
                        aria-label={`Web of award ${at + 1}`}
                        checked={a.webVisible === true}
                        onChange={(e) => {
                          const webVisible = e.target.checked
                          put(a, 'Award web mark saved.', { webVisible })
                        }}
                        className="rounded border-border"
                      />
                    ) : a.webVisible ? (
                      '✓'
                    ) : (
                      ''
                    )}
                  </td>
                  {edit && (
                    <td className={cn(td, 'whitespace-nowrap')}>
                      <ConfirmRemove
                        label={`award ${at + 1}`}
                        title="Remove this award from the film"
                        onConfirm={() => run(`Award "${a.name}" removed.`, () => removeItineraryAward(a.id, entry.fk_film))}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit &&
        (linked ? (
          <form
            className="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim()) add()
            }}
          >
            <label className="w-20 text-xs text-muted-foreground">
              Year
              <input type="number" aria-label="Year of the new award" value={yearShown} onChange={(e) => setYear(e.target.value)} className={cell} />
            </label>
            <label className="min-w-40 flex-1 text-xs text-muted-foreground">
              Award name
              <input aria-label="Name of the new award" value={name} onChange={(e) => setName(e.target.value)} className={cell} />
            </label>
            <label className="min-w-32 flex-1 text-xs text-muted-foreground">
              Category
              <input aria-label="Category of the new award" value={category} onChange={(e) => setCategory(e.target.value)} className={cell} />
            </label>
            <label className="w-40 text-xs text-muted-foreground">
              Result
              <select aria-label="Result of the new award" value={result} onChange={(e) => setResult(e.target.value)} className={cell}>
                {AWARD_RESULTS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 pb-1 text-xs text-muted-foreground">
              <input type="checkbox" aria-label="New award visible on web" checked={web} onChange={(e) => setWeb(e.target.checked)} className="rounded border-border" />
              Visible on web
            </label>
            <button type="submit" disabled={!name.trim()} className={addButton}>
              <Plus className="h-3.5 w-3.5" /> Add award
            </button>
          </form>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">An award needs the film and the festival of the entry.</p>
        ))}
    </section>
  )
}
