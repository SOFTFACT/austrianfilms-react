import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { addHistoryLine, deleteHistoryLine, patchHistoryLine, type HistoryLinePatch } from '../api/itineraries'
import { formatDate } from '../lib/format'
import { cn } from '../lib/utils'
import { ITINERARY_STATUSES, itineraryStatusClasses, type ItineraryDetail, type ItineraryHistoryLine } from '../types/itinerary'

/**
 * History of an itinerary entry, after the list of the 4D mask
 * (WorkLog_LISTBOX_es): newest line on top; while editing, "Add line" puts an
 * empty line on top, every cell is saved when it is left, and a line is
 * removed with its ToDo. The status of the newest line is the status of the
 * entry. The "Legacy" line holds the old notes and keeps its status.
 */

const th = 'whitespace-nowrap px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground'
const td = 'px-2 py-1.5 align-top text-sm text-muted-foreground'
const cell = 'w-full rounded border border-border bg-card px-1.5 py-1 text-xs text-foreground outline-none focus:border-ring'

/** "YYYY-MM-DD" for a date field; "" for no date (also the empty date of 4D). */
function dateValue(iso: string | null | undefined): string {
  const m = iso?.match(/^(\d{4}-\d{2}-\d{2})/)
  return m && !m[1].startsWith('0000') ? m[1] : ''
}

type TextField = 'statusInfo' | 'noteIntern' | 'noteExtern' | 'todo'
type DateField = 'date' | 'reminder'

export function ItineraryHistory({
  entry,
  edit,
  failed,
  run,
}: {
  entry: ItineraryDetail
  edit: boolean
  /** Counts failed writes of the page; part of the key of the fields, so they show the stored value again. */
  failed: number
  /** Queues one write of the page and reads the entry again. */
  run: (done: string, work: () => Promise<unknown>) => void
}) {
  /** The line whose removal waits for its second click. */
  const [removing, setRemoving] = useState<string | null>(null)
  const lines = entry.history

  const patch = (line: ItineraryHistoryLine, done: string, body: HistoryLinePatch) =>
    run(done, () => patchHistoryLine(entry.id, line.id, body))

  function text(line: ItineraryHistoryLine, field: TextField, label: string, multiline = false) {
    const stored = line[field] ?? ''
    if (!edit) return stored
    const props = {
      'aria-label': label,
      defaultValue: stored,
      onBlur: (e: { target: { value: string } }) => {
        const value = e.target.value
        if (value !== stored) patch(line, `${label} saved.`, { [field]: value })
      },
    }
    return multiline ? (
      <textarea key={`${stored}:${failed}`} rows={Math.min(6, Math.max(2, stored.split('\n').length))} {...props} className={cn(cell, 'resize-y')} />
    ) : (
      <input key={`${stored}:${failed}`} {...props} className={cell} />
    )
  }

  function date(line: ItineraryHistoryLine, field: DateField, label: string) {
    const stored = dateValue(line[field])
    if (!edit) return formatDate(line[field])
    return (
      <input
        key={`${stored}:${failed}`}
        type="date"
        aria-label={label}
        defaultValue={stored}
        onBlur={(e) => {
          const value = e.target.value
          if (value !== stored) patch(line, `${label} saved.`, { [field]: value })
        }}
        className={cn(cell, 'w-32')}
      />
    )
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          History<span className="font-normal"> ({lines.length})</span>
        </h2>
        {edit && (
          <button
            type="button"
            onClick={() => run('History line added.', () => addHistoryLine(entry.id))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-muted"
          >
            <Plus className="h-3.5 w-3.5" /> Add line
          </button>
        )}
      </div>
      {lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">No history lines.</p>
      ) : (
        <div className="table-scroll overflow-x-auto">
          <table className={cn('w-full border-collapse', edit ? 'min-w-[1240px]' : 'min-w-[1100px]')} aria-label="History">
            <thead>
              <tr>
                <th className={th}>Status</th>
                <th className={th}>Status Info</th>
                <th className={cn(th, !edit && 'text-right')}>Date</th>
                <th className={th}>Note intern</th>
                <th className={th}>Note extern</th>
                <th className={cn(th, 'text-center')}>Done</th>
                <th className={th}>To Do</th>
                <th className={cn(th, !edit && 'text-right')}>Reminder</th>
                <th className={th}>Init.</th>
                {edit && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {lines.map((h, at) => {
                const legacy = h.statusExtern === 'Legacy'
                const name = `line ${at + 1}`
                return (
                  <tr key={h.id} className="border-t border-border">
                    <td className={td}>
                      {edit && !legacy ? (
                        <select
                          aria-label={`Status of ${name}`}
                          value={h.statusExtern}
                          onChange={(e) => {
                            // read now: the queued write runs later, when the control shows the stored value again
                            const statusExtern = e.target.value
                            patch(h, at === 0 ? 'Status saved - it is the status of the entry now.' : 'Status saved.', { statusExtern })
                          }}
                          className={cn(cell, 'w-36')}
                        >
                          {/* a line without a status keeps the empty choice; a stored value outside the pick list stays selectable */}
                          {!ITINERARY_STATUSES.includes(h.statusExtern) && <option value={h.statusExtern}>{h.statusExtern || '—'}</option>}
                          {ITINERARY_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        h.statusExtern && (
                          <span className={cn('whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium', itineraryStatusClasses(h.statusExtern))}>
                            {h.statusExtern}
                          </span>
                        )
                      )}
                    </td>
                    <td className={cn(td, edit && 'min-w-[130px]')}>{text(h, 'statusInfo', `Status Info of ${name}`)}</td>
                    <td className={cn(td, 'whitespace-nowrap text-xs', !edit && 'text-right')}>{date(h, 'date', `Date of ${name}`)}</td>
                    <td className={cn(td, 'whitespace-pre-wrap text-xs', edit ? 'min-w-[180px]' : 'max-w-[260px]')}>
                      {text(h, 'noteIntern', `Note intern of ${name}`, true)}
                    </td>
                    <td className={cn(td, 'whitespace-pre-wrap text-xs', edit ? 'min-w-[180px]' : 'max-w-[260px]')}>
                      {text(h, 'noteExtern', `Note extern of ${name}`, true)}
                    </td>
                    <td className={cn(td, 'text-center')}>
                      {edit ? (
                        <input
                          type="checkbox"
                          aria-label={`Done of ${name}`}
                          checked={h.todoDone === true}
                          onChange={(e) => {
                            const todoDone = e.target.checked
                            patch(h, 'Done saved.', { todoDone })
                          }}
                          className="rounded border-border"
                        />
                      ) : h.todoDone ? (
                        '✓'
                      ) : (
                        ''
                      )}
                    </td>
                    <td className={cn(td, 'whitespace-pre-wrap text-xs', edit ? 'min-w-[160px]' : 'max-w-[220px]')}>
                      {text(h, 'todo', `To Do of ${name}`, true)}
                    </td>
                    <td className={cn(td, 'whitespace-nowrap text-xs', !edit && 'text-right')}>{date(h, 'reminder', `Reminder of ${name}`)}</td>
                    <td className={cn(td, 'whitespace-nowrap text-xs')}>{h.user}</td>
                    {edit && (
                      <td className={cn(td, 'whitespace-nowrap')}>
                        {removing === h.id ? (
                          <span className="flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setRemoving(null)
                                run('History line removed.', () => deleteHistoryLine(entry.id, h.id))
                              }}
                              className="rounded bg-destructive px-2 py-1 font-medium text-destructive-foreground hover:bg-destructive/90"
                            >
                              Remove
                            </button>
                            <button type="button" onClick={() => setRemoving(null)} className="rounded border border-border px-2 py-1 hover:bg-muted">
                              Keep
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Remove ${name}`}
                            title="Remove this line and its ToDo"
                            onClick={() => setRemoving(h.id)}
                            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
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
