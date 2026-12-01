import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Loader2, ChevronRight } from 'lucide-react'
import { VirtualList } from './virtual'
import { useFestivalsInfinite } from '../hooks/useFestivals'
import { useDebounce } from '../hooks/useDebounce'
import { useExpandableRows } from '../hooks/useExpandableRows'
import { formatDate } from '../lib/format'
import { fetchAllPages } from '../lib/fetchAllPages'
import { type ExportColumn } from '../lib/exportTable'
import { getFestivals } from '../api/festivals'
import { cn, canAutoFocusSearch } from '../lib/utils'
import { Flag, CountryLabel } from './Flag'
import { ExportMenu } from './ExportMenu'
import { RowInlineDetail, ExpandAllButton, type DetailField } from './RowInlineDetail'
import { SortHeader } from './SortHeader'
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
    { label: 'ID', value: <span className="font-mono text-xs text-muted-foreground">{f.id}</span> },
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

export function FestivalsListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [sort, setSort] = useState<SortState>({ field: 'von', order: 'desc' }) // start date, not the year column: a few years are glued ranges (20192020)
  const toggleSort = (field: string) => setSort((s) => nextSort(s, field))
  const { isExpanded, toggle, expandAll, collapseAll } = useExpandableRows()

  const apiFilters: FestivalFilters = {
    search: debouncedSearch || undefined,
    sortField: sort.field,
    sortOrder: sort.order,
  }

  const { items, total, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useFestivalsInfinite(apiFilters)

  const allExpanded = items.length > 0 && items.every((f) => isExpanded(f.id))
  const toggleAll = () => (allExpanded ? collapseAll() : expandAll(items.map((f) => f.id)))

  return (
    <div className="flex flex-col">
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

      <div className="px-4 py-3 md:px-6">
        {isLoading ? (
          <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : error ? (
          <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {(error as { title?: string })?.title ?? 'Failed to load festivals.'}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No festivals found.</div>
        ) : (
          <div>
            {/* Columns and their order are those of the 4D list (Festival_LISTBOX_es):
                Country · City · Festival · From · To · R. Deadline · F. Deadline · R. ·
                M · Website · F D N P M. "City" is firmaEngl there, not the place.
                All sixteen show from 1400 px window width; narrower windows drop
                columns from the right, and the expanded row shows them all. */}
            <div className="flex items-center gap-2 border-b border-border px-3 pb-2 text-xs font-semibold tracking-wide text-muted-foreground">
              <SortHeader label="Country" field="countryCode" sort={sort} onSort={toggleSort} className="w-16 shrink-0" />
              <SortHeader label="City" field="firmaEngl" sort={sort} onSort={toggleSort} className="hidden w-28 shrink-0 min-[1600px]:w-36 md:flex" />
              <SortHeader label="Festival" field="festival" sort={sort} onSort={toggleSort} className="min-w-0 flex-1" />
              <SortHeader label="From" field="von" sort={sort} onSort={toggleSort} className="w-20 shrink-0 justify-end" />
              <SortHeader label="To" field="bis" sort={sort} onSort={toggleSort} className="hidden w-20 shrink-0 justify-end lg:flex" />
              <SortHeader label="R. Deadline" field="regularDeadline" sort={sort} onSort={toggleSort} className="hidden w-20 shrink-0 min-[1600px]:w-24 justify-end xl:flex" />
              <SortHeader label="F. Deadline" field="finalDeadline" sort={sort} onSort={toggleSort} className="hidden w-20 shrink-0 min-[1600px]:w-24 justify-end xl:flex" />
              <SortHeader label="R." field="rating" sort={sort} onSort={toggleSort} className="hidden w-10 shrink-0 xl:flex" />
              <span className="hidden w-5 shrink-0 text-center uppercase min-[1400px]:block" title="Is this a market?">M</span>
              <SortHeader label="Website" field="websiteMain" sort={sort} onSort={toggleSort} className="hidden w-32 shrink-0 min-[1600px]:w-44 min-[1400px]:flex" />
              {CHECKS.map((c) => (
                <span key={c.key} className="hidden w-5 shrink-0 text-center uppercase min-[1400px]:block" title={c.tip}>{c.letter}</span>
              ))}
              <span className="w-5 shrink-0" />
            </div>
            <VirtualList<Festival>
              items={items}
              estimateSize={64}
              variableHeight
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              fetchNextPage={fetchNextPage}
              getItemKey={(f) => f.id}
              renderItem={(f) => {
                const exp = isExpanded(f.id)
                return (
                  <div>
                    <div
                      role="row"
                      onClick={() => toggle(f.id)}
                      aria-expanded={exp}
                      className={cn(
                        'flex h-16 w-full cursor-pointer items-center gap-2 border-b border-border px-3 text-left hover:bg-muted',
                        exp ? 'bg-muted' : 'bg-card',
                      )}
                    >
                      <div className="flex w-16 shrink-0 items-center gap-1.5">
                        <Flag code={f.countryCode} />
                        <span className="text-xs uppercase text-muted-foreground">{f.countryCode}</span>
                      </div>
                      <div className="hidden w-28 shrink-0 min-[1600px]:w-36 truncate text-sm uppercase text-muted-foreground md:block" title={f.firmaEngl}>{f.firmaEngl}</div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-foreground" title={f.festival}>{f.festival || '—'}</div>
                        <div className="truncate text-xs uppercase text-muted-foreground md:hidden">{f.firmaEngl}</div>
                      </div>
                      <div className="w-20 shrink-0 text-right text-xs text-muted-foreground">{formatDate(f.von)}</div>
                      <div className="hidden w-20 shrink-0 text-right text-xs text-muted-foreground lg:block">{formatDate(f.bis)}</div>
                      <div className="hidden w-20 shrink-0 min-[1600px]:w-24 text-right text-xs text-muted-foreground xl:block">{formatDate(f.regularDeadline)}</div>
                      <div className="hidden w-20 shrink-0 min-[1600px]:w-24 text-right text-xs text-muted-foreground xl:block">{formatDate(f.finalDeadline)}</div>
                      <div className="hidden w-10 shrink-0 text-xs text-muted-foreground xl:block" title={festivalRatingLabel(f.rating) || undefined}>{festivalRatingText(f.rating)}</div>
                      <div className="hidden w-5 shrink-0 text-center text-sm text-muted-foreground min-[1400px]:block">{f.market ? '✓' : ''}</div>
                      <div className="hidden w-32 shrink-0 min-[1600px]:w-44 truncate text-xs min-[1400px]:block">
                        {f.websiteMain ? (
                          <a
                            href={websiteHref(f.websiteMain)}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-blue-600 hover:underline dark:text-blue-400"
                          >
                            {f.websiteMain}
                          </a>
                        ) : null}
                      </div>
                      {CHECKS.map((c) => (
                        <div key={c.key} className="hidden w-5 shrink-0 text-center text-sm text-muted-foreground min-[1400px]:block">{c.value(f) ? '✓' : ''}</div>
                      ))}
                      <ChevronRight className={cn('h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform', exp && 'rotate-90')} />
                    </div>
                    {exp && (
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
                  </div>
                )
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
