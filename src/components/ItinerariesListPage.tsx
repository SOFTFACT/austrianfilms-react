import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Filter, Loader2, Plus } from 'lucide-react'
import { DataTable } from './DataTable'
import { ColumnPicker } from './ColumnPicker'
import { useColumnVisibility } from '../hooks/useColumnVisibility'
import type { DataColumn } from '../lib/columns'
import { useItinerariesInfinite } from '../hooks/useItineraries'
import { useRememberRecordList } from '../lib/recordNav'
import { useItineraryFilters } from '../hooks/useItineraryFilters'
import { useDebounce } from '../hooks/useDebounce'
import { useExpandableRows } from '../hooks/useExpandableRows'
import { formatDate } from '../lib/format'
import { fetchAllPages } from '../lib/fetchAllPages'
import { type ExportColumn } from '../lib/exportTable'
import { getItineraries } from '../api/itineraries'
import { canAutoFocusSearch } from '../lib/utils'
import { Flag, CountryLabel } from './Flag'
import { NewItineraryModal } from './NewItineraryModal'
import { ItineraryFilterPanel } from './ItineraryFilterPanel'
import { ExportMenu } from './ExportMenu'
import { RowInlineDetail, ExpandAllButton, type DetailField } from './RowInlineDetail'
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

/**
 * The columns of the 4D list (Itinerary_LISTBOX_es), in its order. "City" is
 * firmaEngl of the festival there. Place and Record date are extras of this
 * list, offered in the column picker.
 */
const COLUMNS: DataColumn<Itinerary>[] = [
  {
    key: 'country',
    label: 'Country',
    width: '64px',
    cell: (i) => (
      <span className="flex items-center gap-1.5">
        <Flag code={i.countryCode} />
        <span className="text-xs uppercase">{i.countryCode}</span>
      </span>
    ),
  },
  { key: 'city', label: 'City', width: 'minmax(130px, 1fr)', sortField: 'cityLabel', className: 'uppercase', cell: (i) => i.cityLabel, title: (i) => i.cityLabel },
  { key: 'festival', label: 'Festival', width: 'minmax(190px, 1.6fr)', sortField: 'festival', cell: (i) => i.festival, title: (i) => i.festival },
  {
    key: 'film',
    label: 'Film',
    width: 'minmax(190px, 1.6fr)',
    sortField: 'film',
    alwaysOn: true,
    className: 'font-medium uppercase text-foreground',
    cell: (i) => i.film || '—',
    title: (i) => i.film,
  },
  { key: 'rating', label: 'Rating', width: '56px', sortField: 'rating', className: 'text-xs', cell: (i) => (i.rating ? festivalRatingText(i.rating) : '-') },
  { key: 'von', label: 'From', width: '84px', sortField: 'von', align: 'right', className: 'text-xs', cell: (i) => formatDate(i.von) },
  { key: 'bis', label: 'To', width: '84px', sortField: 'bis', align: 'right', className: 'text-xs', cell: (i) => formatDate(i.bis) },
  { key: 'statusExtern', label: 'Status Extern', width: '140px', sortField: 'statusExtern', cell: (i) => <StatusBadge status={i.statusExtern} /> },
  { key: 'submission', label: 'Submission', width: 'minmax(140px, 1fr)', className: 'text-xs', cell: (i) => i.submission, title: (i) => i.submission },
  { key: 'sektion', label: 'Section', width: 'minmax(110px, 1fr)', sortField: 'sektion', className: 'text-xs', cell: (i) => i.sektion, title: (i) => i.sektion },
  { key: 'screeningFee', label: 'Screening Fee', width: '120px', sortField: 'screeningFee', className: 'text-xs', cell: (i) => i.screeningFee, title: (i) => i.screeningFee },
  { key: 'noteIntern', label: 'Σ Note Intern', width: 'minmax(130px, 1fr)', className: 'text-xs', cell: (i) => i.noteIntern, title: (i) => i.noteIntern },
  { key: 'noteExtern', label: 'Σ Note Extern', width: 'minmax(130px, 1fr)', className: 'text-xs', cell: (i) => i.noteExtern, title: (i) => i.noteExtern },
  { key: 'todoDone', label: 'Done', width: '44px', align: 'center', cell: (i) => (i.todoDone ? '✓' : '') },
  { key: 'todo', label: 'Σ ToDo', width: 'minmax(110px, 1fr)', className: 'text-xs', cell: (i) => i.todo, title: (i) => i.todo },
  { key: 'award', label: 'Award', width: 'minmax(130px, 1fr)', className: 'text-xs', cell: (i) => i.award, title: (i) => i.award },
  { key: 'ort', label: 'Place', width: 'minmax(120px, 1fr)', sortField: 'city', defaultHidden: true, cell: (i) => i.city || i.ort, title: (i) => i.city || i.ort },
  { key: 'datum', label: 'Record date', width: '96px', sortField: 'datum', align: 'right', defaultHidden: true, className: 'text-xs', cell: (i) => (i.datum ? formatDate(i.datum) : '') },
]

export function ItinerariesListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [showFilters, setShowFilters] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [sort, setSort] = useState<SortState>({ field: 'von', order: 'desc' })
  const toggleSort = (field: string) => setSort((s) => nextSort(s, field))
  const { filters, update, clear, activeCount } = useItineraryFilters()
  const { isExpanded, toggle, expandAll, collapseAll } = useExpandableRows()
  const columns = useColumnVisibility('austrianfilms_columns_itineraries', COLUMNS)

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
  useRememberRecordList('itineraries', items, (i) => i.id, total)

  const allExpanded = items.length > 0 && items.every((i) => isExpanded(i.id))
  const toggleAll = () => (allExpanded ? collapseAll() : expandAll(items.map((i) => i.id)))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
            <ColumnPicker columns={COLUMNS} visible={columns.visible} onChange={columns.setVisible} onReset={columns.reset} isDefault={columns.isDefault} />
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

      <div className="flex min-h-0 flex-1 flex-col px-4 py-3 md:px-6">
        {isLoading ? (
          <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : error ? (
          <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {(error as { title?: string })?.title ?? 'Failed to load itineraries.'}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No itineraries found.</div>
        ) : (
          <DataTable<Itinerary>
            label="Itineraries"
            columns={COLUMNS}
            visible={columns.visible}
            items={items}
            getId={(i) => i.id}
            total={total}
            sort={sort}
            onSort={toggleSort}
            isExpanded={isExpanded}
            onToggle={toggle}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            fetchNextPage={fetchNextPage}
            renderDetail={(i) => (
              <RowInlineDetail
                fields={itineraryDetailFields(i)}
                actions={
                  <button
                    type="button"
                    onClick={() => navigate(`/itineraries/${i.id}`)}
                    className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Open entry
                  </button>
                }
                onClose={() => toggle(i.id)}
              />
            )}
          />
        )}
      </div>
      {showNew && <NewItineraryModal onClose={() => setShowNew(false)} />}
    </div>
  )
}
