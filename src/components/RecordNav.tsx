import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { readRecordList, type RecordKind } from '@/lib/recordNav'

/** Keys typed into a field, a pick list or the tab bar belong to that control, and to an open dialog. */
function keyIsTaken(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return true
  const el = e.target as HTMLElement | null
  if (el?.closest('input, textarea, select, [contenteditable="true"], [role="tab"], [role="tablist"], [role="menu"], [role="listbox"]')) return true
  return document.querySelector('[role="dialog"]') !== null
}

/**
 * <- position / count -> on a detail page: steps to the neighbours of this
 * record in the list it was opened from (lib/recordNav). Shows nothing when
 * the record is not in the remembered list - a page opened by a link from
 * elsewhere or by its address. Each step replaces the history entry, so
 * "Back" still returns to the list. `disabled` while the page holds unsaved
 * input. The arrow keys do the same while no field has the focus.
 */
export function RecordNav({
  kind,
  id,
  to,
  disabled = false,
  className,
}: {
  kind: RecordKind
  id: string | undefined
  to: (id: string) => string
  disabled?: boolean
  className?: string
}) {
  const navigate = useNavigate()
  const list = readRecordList(kind)
  const at = id && list ? list.ids.indexOf(id) : -1
  const prev = at > 0 ? list!.ids[at - 1] : undefined
  const next = at >= 0 && at < list!.ids.length - 1 ? list!.ids[at + 1] : undefined

  useEffect(() => {
    if (disabled) return
    const onKey = (e: KeyboardEvent) => {
      if (keyIsTaken(e) || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
      // The neighbours of the record in the address bar at this moment, not of
      // the one last rendered: a second key pressed before the next record was
      // drawn stepped to the record already open and seemed swallowed (measured).
      const ids = readRecordList(kind)?.ids ?? []
      const here = ids.indexOf(decodeURIComponent(window.location.pathname.split('/').pop() ?? ''))
      const target = here < 0 ? undefined : ids[here + (e.key === 'ArrowLeft' ? -1 : 1)]
      if (target) {
        e.preventDefault()
        navigate(to(target), { replace: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // `to` builds an address from an id and may be a new function on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, kind, navigate])

  if (at < 0 || !list || list.ids.length < 2) return null

  const button = 'rounded-lg border border-border bg-card p-1.5 hover:bg-muted disabled:cursor-default disabled:opacity-40 disabled:hover:bg-card'
  const more = list.total > list.ids.length
  return (
    <div className={cn('flex items-center gap-1.5', className)} role="navigation" aria-label="Step through the list">
      <button
        type="button"
        aria-label="Previous record"
        title="Previous (←)"
        disabled={disabled || !prev}
        onClick={() => prev && navigate(to(prev), { replace: true })}
        className={button}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span
        className="min-w-16 text-center text-xs tabular-nums text-muted-foreground"
        title={more ? `${list.ids.length.toLocaleString()} of ${list.total.toLocaleString()} rows of the list are loaded – scroll the list further to step beyond them.` : undefined}
      >
        {(at + 1).toLocaleString()} / {list.ids.length.toLocaleString()}
        {more ? '+' : ''}
      </span>
      <button
        type="button"
        aria-label="Next record"
        title="Next (→)"
        disabled={disabled || !next}
        onClick={() => next && navigate(to(next), { replace: true })}
        className={button}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}
