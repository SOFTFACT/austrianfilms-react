import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Loader2 } from 'lucide-react'
import { DataTable } from './DataTable'
import { ColumnPicker } from './ColumnPicker'
import { useColumnVisibility } from '../hooks/useColumnVisibility'
import type { DataColumn } from '../lib/columns'
import { useFestivalsInfinite } from '../hooks/useFestivals'
import { useRememberRecordList } from '../lib/recordNav'
import { useDebounce } from '../hooks/useDebounce'
import { useExpandableRows } from '../hooks/useExpandableRows'
import { formatDate } from '../lib/format'
import { fetchAllPages } from '../lib/fetchAllPages'
import { type ExportColumn } from '../lib/exportTable'
import { getFestivals } from '../api/festivals'
import { canAutoFocusSearch } from '../lib/utils'
import { Flag, CountryLabel } from './Flag'
import { ExportMenu } from './ExportMenu'
import { RowInlineDetail, ExpandAllButton, type DetailField } from './RowInlineDetail'
import { nextSort, type SortState } from '../lib/sort'
import { festivalRatingLabel, festivalRatingText, type Festival, type FestivalFilters } from '../types/festival'

/** The check columns of the 4D list: header letter, tooltip (tips.json), value. */
const CHECKS: { key: string; letter: string; tip: string; value: (f: Festival) => boolean | undefined }[] = [
  { key: 'checked', letter: 'F', tip: 'Has the festival been checked?', value: (f) => f.checked },
  { key: 'checkedDeadline', letter: 'D', tip: 'Has the deadline been checked?', value: (f) => f.checkedDeadline },
  { key: 'checkedFestivalCalendar', letter: 'N', tip: 'Has the newsletter been checked?', value: (f) => f.checkedFestivalCalendar },
  { key: 'checkedProgram', letter: 'P', tip: 'Has the program been checked?', value: (f) => f.checkedProgram },
  { key: 'checkedMarket', letter: 'M', tip: 'Has the market been checked?', value: (f) => f.checkedMarket },
]

function websiteHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

/** Expanded row detail: every column of the list (some are hidden on narrow screens), then the rest. */
function festivalDetailFields(f: Festival): DetailField[] {
  return [
    { label: 'Country', value: <CountryLabel code={f.countryCode} text={f.land || f.countryCode} /> },
    { label: 'City', value: f.firmaEngl },
    { label: 'Festival', value: f.festival },
    { label: 'From', value: formatDate(f.von) },
    { label: 'To', value: formatDate(f.bis) },
    { label: 'R. Deadline', value: formatDate(f.regularDeadline) },
    { label: 'F. Deadline', value: formatDate(f.finalDeadline) },
    { label: 'Rating', value: f.rating ? `${festivalRatingText(f.rating)} (${festivalRatingLabel(f.rating)})` : '' },
    { label: 'Market', value: f.market ? 'yes' : '' },
    { label: 'Website', value: f.websiteMain },
    { label: 'Checked', value: CHECKS.filter((c) => c.value(f)).map((c) => c.tip.replace(/^Has the | been checked\?$/g, '')).join(', ') },
    { label: 'Place', value: f.ort },
    { label: 'Year', value: f.jahr || '' },
  ]
}

/** Export columns: the list columns in their order, then the extras the list does not show. */
const EXPORT_COLUMNS: ExportColumn<Festival>[] = [
  { header: 'Country', value: (f) => f.countryCode || f.land },
  { header: 'City', value: (f) => f.firmaEngl },
  { header: 'Festival', value: (f) => f.festival },
  { header: 'From', value: (f) => formatDate(f.von) },
  { header: 'To', value: (f) => formatDate(f.bis) },
  { header: 'R. Deadline', value: (f) => formatDate(f.regularDeadline) },
  { header: 'F. Deadline', value: (f) => formatDate(f.finalDeadline) },
  { header: 'Rating', value: (f) => (f.rating ? festivalRatingText(f.rating) : '') },
  { header: 'Market', value: (f) => (f.market ? 'yes' : '') },
  { header: 'Website', value: (f) => f.websiteMain },
  ...CHECKS.map((c) => ({ header: `${c.letter} checked`, value: (f: Festival) => (c.value(f) ? 'yes' : '') })),
  { header: 'Place', value: (f) => f.ort },
  { header: 'Year', value: (f) => f.jahr || '' },
]

/**
 * The columns of the 4D list (Festival_LISTBOX_es), in its order. "City" is
 * firmaEngl there, not the place. Place and Year are extras of this list,
 * offered in the column picker.
 */
const COLUMNS: DataColumn<Festival>[] = [
  {
    key: 'country',
    label: 'Country',
    width: '64px',
    sortField: 'countryCode',
    cell: (f) => (
      <span className="flex items-center gap-1.5">
        <Flag code={f.countryCode} />
        <span className="text-xs uppercase">{f.countryCode}</span>
      </span>
    ),
  },
  { key: 'city', label: 'City', width: 'minmax(150px, 1fr)', sortField: 'firmaEngl', className: 'uppercase', cell: (f) => f.firmaEngl, title: (f) => f.firmaEngl },
  {
    key: 'festival',
    label: 'Festival',
    width: 'minmax(260px, 2.2fr)',
    sortField: 'festival',
    alwaysOn: true,
    className: 'font-medium text-foreground',
    cell: (f) => f.festival || '—',
    title: (f) => f.festival,
  },
  { key: 'von', label: 'From', width: '84px', sortField: 'von', align: 'right', className: 'text-xs', cell: (f) => formatDate(f.von) },
  { key: 'bis', label: 'To', width: '84px', sortField: 'bis', align: 'right', className: 'text-xs', cell: (f) => formatDate(f.bis) },
  { key: 'regularDeadline', label: 'R. Deadline', pickerLabel: 'Regular deadline', width: '96px', sortField: 'regularDeadline', align: 'right', className: 'text-xs', cell: (f) => formatDate(f.regularDeadline) },
  { key: 'finalDeadline', label: 'F. Deadline', pickerLabel: 'Final deadline', width: '96px', sortField: 'finalDeadline', align: 'right', className: 'text-xs', cell: (f) => formatDate(f.finalDeadline) },
  { key: 'rating', label: 'R.', pickerLabel: 'Rating (R.)', width: '48px', sortField: 'rating', headerTitle: 'Rating', className: 'text-xs', cell: (f) => festivalRatingText(f.rating), title: (f) => festivalRatingLabel(f.rating) || undefined },
  { key: 'market', label: 'M', pickerLabel: 'Market (M)', width: '24px', align: 'center', headerTitle: 'Is this a market?', cell: (f) => (f.market ? '✓' : '') },
  {
    key: 'website',
    label: 'Website',
    width: 'minmax(150px, 1fr)',
    sortField: 'websiteMain',
    className: 'text-xs',
    cell: (f) =>
      f.websiteMain ? (
        <a
          href={websiteHref(f.websiteMain)}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          {f.websiteMain}
        </a>
      ) : null,
    title: (f) => f.websiteMain,
  },
  ...CHECKS.map(
    (c): DataColumn<Festival> => ({
      key: c.key,
      label: c.letter,
      pickerLabel: `${c.tip.replace(/^Has the | been checked\?$/g, '').replace(/^./, (x) => x.toUpperCase())} checked (${c.letter})`,
      width: '24px',
      align: 'center',
      headerTitle: c.tip,
      cell: (f) => (c.value(f) ? '✓' : ''),
    }),
  ),
  { key: 'ort', label: 'Place', width: 'minmax(130px, 1fr)', sortField: 'ort', defaultHidden: true, cell: (f) => f.ort, title: (f) => f.ort },
  { key: 'jahr', label: 'Year', width: '60px', sortField: 'jahr', align: 'right', defaultHidden: true, cell: (f) => f.jahr || '' },
]

export function FestivalsListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [sort, setSort] = useState<SortState>({ field: 'von', order: 'desc' }) // start date, not the year column: a few years are glued ranges (20192020)
  const toggleSort = (field: string) => setSort((s) => nextSort(s, field))
  const { isExpanded, toggle, expandAll, collapseAll } = useExpandableRows()
  const columns = useColumnVisibility('austrianfilms_columns_festivals', COLUMNS)

  const apiFilters: FestivalFilters = {
    search: debouncedSearch || undefined,
    sortField: sort.field,
    sortOrder: sort.order,
  }

  const { items, total, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useFestivalsInfinite(apiFilters)
  useRememberRecordList('festivals', items, (f) => f.id, total)

  const allExpanded = items.length > 0 && items.every((f) => isExpanded(f.id))
  const toggleAll = () => (allExpanded ? collapseAll() : expandAll(items.map((f) => f.id)))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="sticky top-0 z-10 border-b border-border bg-muted/95 px-4 py-3 backdrop-blur md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-semibold text-foreground">Festivals</h1>
          <span className="text-sm text-muted-foreground">{total.toLocaleString()} total</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search festival, city, country…"
                autoFocus={canAutoFocusSearch()}
                className="w-56 rounded-lg border border-border bg-card py-2 pl-8 pr-3 text-sm outline-none focus:border-ring md:w-72"
              />
            </div>
            <ColumnPicker columns={COLUMNS} visible={columns.visible} onChange={columns.setVisible} onReset={columns.reset} isDefault={columns.isDefault} />
            <ExpandAllButton allExpanded={allExpanded} onToggle={toggleAll} />
            <ExportMenu<Festival>
              filenameBase="festivals"
              columns={EXPORT_COLUMNS}
              loadRows={(onProgress) =>
                fetchAllPages<Festival>(
                  (offset, limit) => getFestivals({ ...apiFilters, offset, limit }),
                  { onProgress: (n) => onProgress(n) },
                ).then(({ rows, truncated }) => ({ rows, truncated }))
              }
            />
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-4 py-3 md:px-6">
        {isLoading ? (
          <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : error ? (
          <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {(error as { title?: string })?.title ?? 'Failed to load festivals.'}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No festivals found.</div>
        ) : (
          <DataTable<Festival>
            label="Festivals"
            columns={COLUMNS}
            visible={columns.visible}
            items={items}
            getId={(f) => f.id}
            total={total}
            sort={sort}
            onSort={toggleSort}
            isExpanded={isExpanded}
            onToggle={toggle}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            fetchNextPage={fetchNextPage}
            renderDetail={(f) => (
              <RowInlineDetail
                fields={festivalDetailFields(f)}
                actions={
                  <button
                    type="button"
                    onClick={() => navigate(`/festivals/${f.id}`)}
                    className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Open festival
                  </button>
                }
                onClose={() => toggle(f.id)}
              />
            )}
          />
        )}
      </div>
    </div>
  )
}
