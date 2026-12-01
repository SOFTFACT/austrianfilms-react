import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { ScrollContainerContext, useScrollRestore } from '@softfact/react-kit'
import { VirtualList } from './virtual'
import { SortHeader } from './SortHeader'
import { cn } from '../lib/utils'
import { minTableWidth, type DataColumn } from '../lib/columns'
import type { SortState } from '../lib/sort'

/** Horizontal gap between columns and the row's side padding, in px (gap-x-3, px-3). */
const GAP = 12
const PADDING = 24
/** The chevron column at the end of every row. */
const CHEVRON = '20px'
const ROW_HEIGHT = 56

export interface DataTableProps<T> {
  /** The table's name for a screen reader ("Festivals"). */
  label: string
  /** All columns of the list; `visible` picks the ones shown. */
  columns: DataColumn<T>[]
  visible: Set<string>
  items: T[]
  getId: (item: T) => string
  /** How many rows the whole list has, not how many are loaded. */
  total?: number
  sort: SortState
  onSort: (field: string) => void
  isExpanded: (id: string) => boolean
  onToggle: (id: string) => void
  /** The panel below an expanded row. */
  renderDetail: (item: T) => ReactNode
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => void
}

/**
 * The list table of the backoffice, after the table of artdimensions-react
 * (TableShell, container mode): the table has its own scroll box for both
 * directions with the column header pinned at its top. A window too narrow
 * for the columns scrolls sideways - no column is dropped, which is what the
 * breakpoint classes of the earlier lists did (the right-hand columns of the
 * festival list were never seen on a 1280 px screen). Which columns are shown
 * is the user's choice (ColumnPicker).
 *
 * The parent must give the table a bounded height (flex-1 min-h-0 inside the
 * app frame); the rows are virtualized against the table's own scroll box.
 */
export function DataTable<T>({
  label,
  columns,
  visible,
  items,
  getId,
  total,
  sort,
  onSort,
  isExpanded,
  onToggle,
  renderDetail,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: DataTableProps<T>) {
  // The ELEMENT, not a ref: the virtual list needs it on its first layout
  // pass (see ScrollContainerContext in react-kit).
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const boxRef = useCallback((el: HTMLDivElement | null) => setBox(el), [])
  // Back navigation and reload land on the same rows again.
  useScrollRestore(box, ':table')

  // The expanded detail keeps the width of the visible box and stays in place
  // while the columns scroll sideways below it.
  const [boxWidth, setBoxWidth] = useState(0)
  useEffect(() => {
    if (!box) return
    const measure = () => setBoxWidth(box.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [box])

  const shown = useMemo(() => columns.filter((c) => c.alwaysOn || visible.has(c.key)), [columns, visible])
  const widths = [...shown.map((c) => c.width), CHEVRON]
  const grid = { gridTemplateColumns: widths.join(' ') }
  const minWidth = minTableWidth(widths, GAP, PADDING)

  return (
    <div
      role="table"
      aria-label={label}
      aria-rowcount={total === undefined ? -1 : total + 1}
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card"
    >
      <div ref={boxRef} data-testid="table-scroll" className="table-scroll min-h-0 flex-1 overflow-auto overscroll-contain">
        <div className="relative" style={{ minWidth }}>
          <div role="rowgroup" className="sticky top-0 z-10 border-b border-border bg-muted">
            <div
              role="row"
              style={grid}
              className="grid items-center gap-x-3 px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground"
            >
              {shown.map((c) => (
                <div
                  key={c.key}
                  role="columnheader"
                  title={c.headerTitle}
                  className={cn('flex min-w-0', c.align === 'right' && 'justify-end', c.align === 'center' && 'justify-center')}
                >
                  {c.sortField ? (
                    <SortHeader label={c.label} field={c.sortField} sort={sort} onSort={onSort} className="min-w-0" />
                  ) : (
                    <span className="truncate uppercase">{c.label}</span>
                  )}
                </div>
              ))}
              <span role="columnheader" aria-label="Details" />
            </div>
          </div>
          <ScrollContainerContext.Provider value={box}>
            {box && (
              <VirtualList<T>
                items={items}
                estimateSize={ROW_HEIGHT}
                variableHeight
                hasNextPage={hasNextPage}
                isFetchingNextPage={isFetchingNextPage}
                fetchNextPage={fetchNextPage}
                getItemKey={(item) => getId(item)}
                renderItem={(item) => {
                  const id = getId(item)
                  const expanded = isExpanded(id)
                  return (
                    <div role="rowgroup">
                      <div
                        role="row"
                        onClick={() => onToggle(id)}
                        aria-expanded={expanded}
                        style={{ ...grid, height: ROW_HEIGHT }}
                        className={cn(
                          'grid cursor-pointer items-center gap-x-3 border-b border-border px-3 hover:bg-muted',
                          expanded ? 'bg-muted' : 'bg-card',
                        )}
                      >
                        {shown.map((c) => (
                          <div
                            key={c.key}
                            role="cell"
                            title={c.title?.(item)}
                            className={cn(
                              'min-w-0 truncate text-sm text-muted-foreground',
                              c.align === 'right' && 'text-right',
                              c.align === 'center' && 'text-center',
                              c.className,
                            )}
                          >
                            {c.cell(item)}
                          </div>
                        ))}
                        <ChevronRight className={cn('h-4 w-4 text-muted-foreground/60 transition-transform', expanded && 'rotate-90')} />
                      </div>
                      {expanded && (
                        <div className="sticky left-0" style={boxWidth ? { width: boxWidth } : undefined}>
                          {renderDetail(item)}
                        </div>
                      )}
                    </div>
                  )
                }}
              />
            )}
          </ScrollContainerContext.Provider>
        </div>
      </div>
    </div>
  )
}
