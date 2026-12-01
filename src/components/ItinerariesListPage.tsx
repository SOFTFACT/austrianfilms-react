import { useState } from 'react'
import { Search, Filter, Loader2, Plus, ChevronRight } from 'lucide-react'
import { VirtualList } from './virtual'
import { useItinerariesInfinite } from '../hooks/useItineraries'
import { useItineraryFilters } from '../hooks/useItineraryFilters'
import { useDebounce } from '../hooks/useDebounce'
import { useExpandableRows } from '../hooks/useExpandableRows'
import { formatDate } from '../lib/format'
import { fetchAllPages } from '../lib/fetchAllPages'
import { type ExportColumn } from '../lib/exportTable'
import { getItineraries } from '../api/itineraries'
import { cn, canAutoFocusSearch } from '../lib/utils'
import { Flag, CountryLabel } from './Flag'
import { NewItineraryModal } from './NewItineraryModal'
import { ItineraryFilterPanel } from './ItineraryFilterPanel'
import { ExportMenu } from './ExportMenu'
import { RowInlineDetail, ExpandAllButton, type DetailField } from './RowInlineDetail'
import { SortHeader } from './SortHeader'
import { nextSort, type SortState } from '../lib/sort'
import {
  itineraryStatusClasses,
  type Itinerary,
  type ItineraryFilters,
} from '../types/itinerary'
import { festivalRatingText } from '../types/festival'

function StatusBadge({ status }: { status?: string }) {
  if (!status) return null
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium uppercase ${itineraryStatusClasses(status)}`}>{status}</span>
  )
}

/** Expanded row detail: every column of the list (some are hidden on narrow screens), then the rest. */
function itineraryDetailFields(i: Itinerary): DetailField[] {
  return [
    { label: 'Country', value: <CountryLabel code={i.countryCode} text={i.land || i.countryCode} /> },
    { label: 'City', value: i.cityLabel },
    { label: 'Festival', value: i.festival },
    { label: 'Film', value: i.film },
    { label: 'Rating', value: i.rating ? festivalRatingText(i.rating) : '' },
    { label: 'From', value: formatDate(i.von) },
    { label: 'To', value: formatDate(i.bis) },
    { label: 'Status Extern', value: i.statusExtern ? <StatusBadge status={i.statusExtern} /> : '' },
    { label: 'Submission', value: i.submission },
    { label: 'Section', value: i.sektion },
    { label: 'Screening Fee', value: i.screeningFee },
    { label: 'Done', value: i.todoDone ? 'yes' : '' },
    { label: 'Σ ToDo', value: i.todo },
    { label: 'Award', value: i.award },
    { label: 'Place', value: i.city || i.ort },
    { label: 'Record date', value: i.datum ? formatDate(i.datum) : '' },
    { label: 'ID', value: <span className="font-mono text-xs text-muted-foreground">{i.id}</span> },
    { label: 'Σ Note Intern', value: i.noteIntern, full: true },
    { label: 'Σ Note Extern', value: i.noteExtern, full: true },
  ]
}

/** Export columns: the list columns in their order, then the extras the list does not show. */
const EXPORT_COLUMNS: ExportColumn<Itinerary>[] = [
  { header: 'Country', value: (i) => i.countryCode || i.land },
  { header: 'City', value: (i) => i.cityLabel },
  { header: 'Festival', value: (i) => i.festival },
  { header: 'Film', value: (i) => i.film },
  { header: 'Rating', value: (i) => (i.rating ? festivalRatingText(i.rating) : '') },
  { header: 'From', value: (i) => formatDate(i.von) },
  { header: 'To', value: (i) => formatDate(i.bis) },
  { header: 'Status Extern', value: (i) => i.statusExtern },
  { header: 'Submission', value: (i) => i.submission },
  { header: 'Section', value: (i) => i.sektion },
  { header: 'Screening Fee', value: (i) => i.screeningFee },
  { header: 'Note Intern', value: (i) => i.noteIntern },
  { header: 'Note Extern', value: (i) => i.noteExtern },
  { header: 'Done', value: (i) => (i.todoDone ? 'yes' : '') },
  { header: 'ToDo', value: (i) => i.todo },
  { header: 'Award', value: (i) => i.award },
  { header: 'Premiere Intl', value: (i) => (i.premiereIntl ? 'yes' : '') },
  { header: 'Premiere Local', value: (i) => (i.premiereLocal ? 'yes' : '') },
]

export function ItinerariesListPage() {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [showFilters, setShowFilters] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [sort, setSort] = useState<SortState>({ field: 'von', order: 'desc' })
  const toggleSort = (field: string) => setSort((s) => nextSort(s, field))
  const { filters, update, clear, activeCount } = useItineraryFilters()
  const { isExpanded, toggle, expandAll, collapseAll } = useExpandableRows()

  const apiFilters: ItineraryFilters = {
    search: debouncedSearch || undefined,
    sortField: sort.field,
    sortOrder: sort.order,
    status: filters.status || undefined,
    country: filters.country || undefined,
    dateField: filters.dateField || undefined,
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
    premiereIntl: filters.premiereIntl || undefined,
    premiereLocal: filters.premiereLocal || undefined,
  }

  const { items, total, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useItinerariesInfinite(apiFilters)

  const allExpanded = items.length > 0 && items.every((i) => isExpanded(i.id))
  const toggleAll = () => (allExpanded ? collapseAll() : expandAll(items.map((i) => i.id)))

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 border-b border-border bg-muted/95 px-4 py-3 backdrop-blur md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-semibold text-foreground">Itineraries</h1>
          <span className="text-sm text-muted-foreground">{total.toLocaleString()} total</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowNew(true)}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" /> New
            </button>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search film, festival…"
                autoFocus={canAutoFocusSearch()}
                className="w-44 rounded-lg border border-border bg-card py-2 pl-8 pr-3 text-sm outline-none focus:border-ring md:w-60"
              />
            </div>
            <button
              onClick={() => setShowFilters(true)}
              aria-haspopup="dialog"
              className="relative flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:bg-muted"
            >
              <Filter className="h-4 w-4" />
              Filters
              {activeCount > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{activeCount}</span>
              )}
            </button>
            <ExpandAllButton allExpanded={allExpanded} onToggle={toggleAll} />
            <ExportMenu<Itinerary>
              filenameBase="itineraries"
              columns={EXPORT_COLUMNS}
              loadRows={(onProgress) =>
                fetchAllPages<Itinerary>(
                  (offset, limit) => getItineraries({ ...apiFilters, offset, limit }),
                  { onProgress: (n) => onProgress(n) },
                ).then(({ rows, truncated }) => ({ rows, truncated }))
              }
            />
          </div>
        </div>

        <ItineraryFilterPanel
          open={showFilters}
          onOpenChange={setShowFilters}
          filters={filters}
          update={update}
          clear={clear}
          activeCount={activeCount}
        />
      </div>

      <div className="px-4 py-3 md:px-6">
        {isLoading ? (
          <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : error ? (
          <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {(error as { title?: string })?.title ?? 'Failed to load itineraries.'}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No itineraries found.</div>
        ) : (
          <div>
            {/* Columns and their order are those of the 4D list (Itinerary_LISTBOX_es):
                Country · City · Festival · Film · Rating · From · To · Status Extern ·
                Submission · Section · Screening Fee · Σ Note Intern · Σ Note Extern ·
                Done · Σ ToDo · Award. "City" is firmaEngl of the festival there.
                All sixteen columns show from 2100 px window width; narrower windows
                drop columns from the right-hand groups (1800, 1440, 1280 px), and
                the expanded row shows them all. */}
            <div className="flex items-center gap-2 border-b border-border px-3 pb-2 text-xs font-semibold tracking-wide text-muted-foreground">
              <span className="w-14 shrink-0 uppercase">Country</span>
              <SortHeader label="City" field="cityLabel" sort={sort} onSort={toggleSort} className="hidden w-28 shrink-0 lg:flex" />
              <SortHeader label="Festival" field="festival" sort={sort} onSort={toggleSort} className="hidden min-w-0 flex-1 xl:flex" />
              <SortHeader label="Film" field="film" sort={sort} onSort={toggleSort} className="min-w-0 flex-[1.4]" />
              <SortHeader label="Rating" field="rating" sort={sort} onSort={toggleSort} className="hidden w-12 shrink-0 min-[1440px]:flex" />
              <SortHeader label="From" field="von" sort={sort} onSort={toggleSort} className="hidden w-[4.5rem] shrink-0 justify-end md:flex" />
              <SortHeader label="To" field="bis" sort={sort} onSort={toggleSort} className="hidden w-[4.5rem] shrink-0 justify-end md:flex" />
              <SortHeader label="Status Extern" field="statusExtern" sort={sort} onSort={toggleSort} className="w-32 shrink-0" />
              <span className="hidden w-32 shrink-0 uppercase min-[1440px]:block">Submission</span>
              <SortHeader label="Section" field="sektion" sort={sort} onSort={toggleSort} className="hidden w-24 shrink-0 min-[1440px]:flex" />
              <SortHeader label="Screening Fee" field="screeningFee" sort={sort} onSort={toggleSort} className="hidden w-20 shrink-0 min-[1800px]:flex" />
              <span className="hidden w-28 shrink-0 truncate uppercase min-[2100px]:block">Σ Note Intern</span>
              <span className="hidden w-28 shrink-0 truncate uppercase min-[2100px]:block">Σ Note Extern</span>
              <span className="hidden w-9 shrink-0 text-center uppercase min-[1800px]:block">Done</span>
              <span className="hidden w-28 shrink-0 uppercase min-[1800px]:block">Σ ToDo</span>
              <span className="hidden w-32 shrink-0 uppercase min-[1800px]:block">Award</span>
              <span className="w-5 shrink-0" />
            </div>
            <VirtualList<Itinerary>
              items={items}
              estimateSize={64}
              variableHeight
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              fetchNextPage={fetchNextPage}
              getItemKey={(i) => i.id}
              renderItem={(i) => {
                const exp = isExpanded(i.id)
                return (
                  <div>
                    <div
                      role="row"
                      onClick={() => toggle(i.id)}
                      aria-expanded={exp}
                      className={cn(
                        'flex h-16 w-full cursor-pointer items-center gap-2 border-b border-border px-3 hover:bg-muted',
                        exp ? 'bg-muted' : 'bg-card',
                      )}
                    >
                      <div className="flex w-14 shrink-0 items-center gap-1.5">
                        <Flag code={i.countryCode} />
                        <span className="text-xs uppercase text-muted-foreground">{i.countryCode}</span>
                      </div>
                      <div className="hidden w-28 shrink-0 truncate text-sm uppercase text-muted-foreground lg:block" title={i.cityLabel}>{i.cityLabel}</div>
                      <div className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground xl:block" title={i.festival}>{i.festival}</div>
                      <div className="min-w-0 flex-[1.4]">
                        <div className="truncate text-sm font-medium uppercase text-foreground" title={i.film}>{i.film || '—'}</div>
                        <div className="truncate text-xs text-muted-foreground xl:hidden">
                          {[i.cityLabel, i.festival].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <div className="hidden w-12 shrink-0 text-xs text-muted-foreground min-[1440px]:block">{i.rating ? festivalRatingText(i.rating) : '-'}</div>
                      <div className="hidden w-[4.5rem] shrink-0 text-right text-xs text-muted-foreground md:block">{formatDate(i.von)}</div>
                      <div className="hidden w-[4.5rem] shrink-0 text-right text-xs text-muted-foreground md:block">{formatDate(i.bis)}</div>
                      <div className="w-32 shrink-0 truncate">
                        <StatusBadge status={i.statusExtern} />
                      </div>
                      <div className="hidden w-32 shrink-0 truncate text-xs text-muted-foreground min-[1440px]:block" title={i.submission}>{i.submission}</div>
                      <div className="hidden w-24 shrink-0 truncate text-xs text-muted-foreground min-[1440px]:block" title={i.sektion}>{i.sektion}</div>
                      <div className="hidden w-20 shrink-0 truncate text-xs text-muted-foreground min-[1800px]:block" title={i.screeningFee}>{i.screeningFee}</div>
                      <div className="hidden w-28 shrink-0 truncate text-xs text-muted-foreground min-[2100px]:block" title={i.noteIntern}>{i.noteIntern}</div>
                      <div className="hidden w-28 shrink-0 truncate text-xs text-muted-foreground min-[2100px]:block" title={i.noteExtern}>{i.noteExtern}</div>
                      <div className="hidden w-9 shrink-0 text-center text-sm text-muted-foreground min-[1800px]:block">{i.todoDone ? '✓' : ''}</div>
                      <div className="hidden w-28 shrink-0 truncate text-xs text-muted-foreground min-[1800px]:block" title={i.todo}>{i.todo}</div>
                      <div className="hidden w-32 shrink-0 truncate text-xs text-muted-foreground min-[1800px]:block" title={i.award}>{i.award}</div>
                      <ChevronRight className={cn('h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform', exp && 'rotate-90')} />
                    </div>
                    {exp && (
                      <RowInlineDetail fields={itineraryDetailFields(i)} onClose={() => toggle(i.id)} />
                    )}
                  </div>
                )
              }}
            />
          </div>
        )}
      </div>
      {showNew && <NewItineraryModal onClose={() => setShowNew(false)} />}
    </div>
  )
}
