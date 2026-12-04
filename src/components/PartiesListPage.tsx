import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Loader2, LayoutGrid, List as ListIcon } from 'lucide-react'
import { VirtualGrid } from './virtual'
import { DataTable } from './DataTable'
import { ColumnPicker } from './ColumnPicker'
import { useColumnVisibility } from '../hooks/useColumnVisibility'
import type { DataColumn } from '../lib/columns'
import { usePartiesInfinite } from '../hooks/useParties'
import { useRememberRecordList } from '../lib/recordNav'
import { useDebounce } from '../hooks/useDebounce'
import { useExpandableRows } from '../hooks/useExpandableRows'
import { formatDate } from '../lib/format'
import { fetchAllPages } from '../lib/fetchAllPages'
import { type ExportColumn } from '../lib/exportTable'
import { getParties } from '../api/parties'
import { cn, canAutoFocusSearch } from '../lib/utils'
import { ExportMenu } from './ExportMenu'
import { Flag, CountryLabel } from './Flag'
import { RowInlineDetail, ExpandAllButton, type DetailField } from './RowInlineDetail'
import { nextSort, type SortState } from '../lib/sort'
import { PARTY_WORKSETS, type PartyFilters, type PartyKind, type PartyRow } from '../types/party'
import { KIND_LABEL, reviewClass } from './partyBits'
import { KindIcon } from './KindIcon'

type ViewMode = 'cards' | 'list'

function Avatar({ p, size }: { p: PartyRow; size: string }) {
  if (p.imageUrl) {
    return <img src={p.imageUrl} alt={p.displayName} loading="lazy" className={`${size} rounded-full object-cover`} />
  }
  return (
    <div className={`${size} flex items-center justify-center rounded-full bg-accent text-muted-foreground`}>
      <KindIcon kind={p.kind} className="h-1/2 w-1/2" />
    </div>
  )
}

/** Company of a person or contact person(s) of an organization; the ended links greyed, as in 4D. */
function Counterpart({ p }: { p: PartyRow }) {
  return (
    <>
      {p.counterpart}
      {p.counterpartPast && (
        <span className="text-muted-foreground/60">
          {p.counterpart ? ' · ' : ''}
          {p.counterpartPast}
        </span>
      )}
    </>
  )
}

const counterpartText = (p: PartyRow) => [p.counterpart, p.counterpartPast].filter(Boolean).join(' · ')
const checkedDate = (p: PartyRow) => (p.reviewState === 'checked' ? formatDate(p.reviewedAt) : '')

/** Expanded row detail: every column of the list, then the rest of the list shape. */
function partyDetailFields(p: PartyRow): DetailField[] {
  return [
    { label: 'Name', value: p.displayName },
    { label: 'Kind', value: KIND_LABEL[p.kind] },
    { label: 'Company / contact', value: counterpartText(p) ? <Counterpart p={p} /> : '' },
    { label: 'City', value: p.city },
    { label: 'Country', value: <CountryLabel code={p.countryCode} text={p.countryCode} /> },
    { label: 'E-mail', value: p.email },
    { label: 'Phone', value: p.phone },
    { label: 'First name', value: p.vorname },
    { label: 'Last name', value: p.nachname },
    { label: 'Short name', value: p.shortName },
    { label: 'Category', value: p.categoryName },
    { label: 'Source', value: p.source },
    { label: 'Links', value: String(p.linkCount) },
    { label: 'Checked', value: checkedDate(p) },
    { label: 'Modified', value: formatDate(p.modifiedAt) },
  ]
}

/** Export columns: the list columns in their order, then the extras the list does not show. */
const EXPORT_COLUMNS: ExportColumn<PartyRow>[] = [
  { header: 'Name', value: (p) => p.displayName },
  { header: 'Kind', value: (p) => p.kind },
  { header: 'Company / contact', value: counterpartText },
  { header: 'City', value: (p) => p.city },
  { header: 'Country', value: (p) => p.countryCode },
  { header: 'E-mail', value: (p) => p.email },
  { header: 'Phone', value: (p) => p.phone },
  { header: 'First name', value: (p) => p.vorname },
  { header: 'Last name', value: (p) => p.nachname },
  { header: 'Short name', value: (p) => p.shortName },
  { header: 'Source', value: (p) => p.source },
  { header: 'Checked', value: (p) => (p.reviewState === 'checked' ? p.reviewedAt.slice(0, 10) : '') },
  { header: 'Links', value: (p) => p.linkCount },
]

/**
 * The columns of the 4D list (Parties_LISTBOX_es), in its order: Name, Kind,
 * Company / contact, City, Country (the flag column of 4D is part of it),
 * E-mail, Phone. The picture, Source, Links, Checked and Modified are extras
 * of this list, offered in the column picker. City, country, e-mail, phone
 * and the company are looked up per row on the server and cannot be sorted by.
 */
const COLUMNS: DataColumn<PartyRow>[] = [
  { key: 'image', label: 'Picture', width: '60px', cell: (p) => <Avatar p={p} size="h-9 w-9" /> },
  {
    key: 'displayName',
    label: 'Name',
    width: 'minmax(240px, 2fr)',
    sortField: 'displayName',
    alwaysOn: true,
    className: 'font-medium text-foreground',
    cell: (p) => <span className={reviewClass(p.reviewState)}>{p.displayName || '—'}</span>,
    title: (p) => p.displayName,
  },
  { key: 'kind', label: 'Kind', width: '104px', sortField: 'kind', className: 'text-xs', cell: (p) => KIND_LABEL[p.kind] },
  { key: 'counterpart', label: 'Company / contact', width: 'minmax(200px, 1.5fr)', cell: (p) => <Counterpart p={p} />, title: counterpartText },
  { key: 'city', label: 'City', width: 'minmax(130px, 1fr)', cell: (p) => p.city, title: (p) => p.city },
  {
    key: 'country',
    label: 'Country',
    width: '64px',
    cell: (p) => (
      <span className="flex items-center gap-1.5">
        <Flag code={p.countryCode} />
        <span className="text-xs uppercase">{p.countryCode}</span>
      </span>
    ),
  },
  { key: 'email', label: 'E-mail', width: 'minmax(200px, 1.4fr)', className: 'text-xs', cell: (p) => p.email, title: (p) => p.email },
  { key: 'phone', label: 'Phone', width: '150px', className: 'text-xs', cell: (p) => p.phone, title: (p) => p.phone },
  { key: 'source', label: 'Source', width: 'minmax(140px, 1fr)', sortField: 'source', defaultHidden: true, className: 'text-xs', cell: (p) => p.source, title: (p) => p.source },
  { key: 'linkCount', label: 'Links', width: '56px', align: 'right', defaultHidden: true, headerTitle: 'Credits, articles, awards, contact roles and relationships that point at the contact', className: 'text-xs tabular-nums', cell: (p) => p.linkCount },
  { key: 'reviewedAt', label: 'Checked', width: '84px', sortField: 'reviewedAt', align: 'right', defaultHidden: true, className: 'text-xs', cell: checkedDate },
  { key: 'modifiedAt', label: 'Modified', width: '84px', sortField: 'modifiedAt', align: 'right', defaultHidden: true, className: 'text-xs', cell: (p) => formatDate(p.modifiedAt) },
]

function PartyCard({ p, onClick }: { p: PartyRow; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex h-full w-full flex-col items-center gap-2 rounded-lg border border-border bg-card p-3 text-center transition-shadow hover:shadow-md"
    >
      <Avatar p={p} size="h-20 w-20" />
      <div className="min-w-0">
        <div className={cn('truncate text-sm font-medium text-foreground', reviewClass(p.reviewState))}>{p.displayName || '—'}</div>
        <div className="truncate text-xs text-muted-foreground">{p.city || KIND_LABEL[p.kind]}</div>
      </div>
    </button>
  )
}

export function PartiesListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [kind, setKind] = useState<PartyKind | ''>('')
  const [workset, setWorkset] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [sort, setSort] = useState<SortState>({ field: 'displayName', order: 'asc' })
  const { isExpanded, toggle, expandAll, collapseAll } = useExpandableRows()
  const columns = useColumnVisibility('austrianfilms_columns_parties', COLUMNS)

  const toggleSort = (field: string) => setSort((s) => nextSort(s, field))

  const apiFilters: PartyFilters = {
    search: debouncedSearch || undefined,
    kind: kind || undefined,
    workset: workset || undefined,
    sortField: sort.field as PartyFilters['sortField'],
    sortOrder: sort.order,
  }

  const { items, total, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    usePartiesInfinite(apiFilters)
  useRememberRecordList('parties', items, (p) => p.id, total)

  const selectClass = 'rounded-lg border border-border bg-card px-2 py-2 text-sm outline-none focus:border-ring'

  const allExpanded = items.length > 0 && items.every((p) => isExpanded(p.id))
  const toggleAll = () => (allExpanded ? collapseAll() : expandAll(items.map((p) => p.id)))

  return (
    // The table has its own scroll box and needs a bounded height; the cards scroll the app frame.
    <div className={cn('flex flex-col', viewMode === 'list' && 'min-h-0 flex-1')}>
      <div className="sticky top-0 z-10 border-b border-border bg-muted/95 px-4 py-3 backdrop-blur md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          {/* the heading matches the menu: the editors' word is Contacts; the code stays party */}
          <h1 className="text-lg font-semibold text-foreground">Contacts</h1>
          <span className="text-sm text-muted-foreground">{total.toLocaleString()} total</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border bg-card px-1 py-1" aria-label="View">
              <button type="button" onClick={() => setViewMode('cards')} title="Card view" aria-pressed={viewMode === 'cards'} className={cn('rounded p-1.5', viewMode === 'cards' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setViewMode('list')} title="List view" aria-pressed={viewMode === 'list'} className={cn('rounded p-1.5', viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')}>
                <ListIcon className="h-4 w-4" />
              </button>
            </div>
            <select value={kind} onChange={(e) => setKind(e.target.value as PartyKind | '')} className={selectClass} aria-label="Kind">
              <option value="">All kinds</option>
              <option value="person">Persons</option>
              <option value="organization">Organizations</option>
              <option value="group">Groups</option>
            </select>
            <select value={workset} onChange={(e) => setWorkset(e.target.value)} className={cn(selectClass, 'max-w-56')} aria-label="Work list">
              {PARTY_WORKSETS.map((w) => (
                <option key={w.code} value={w.code}>{w.code ? w.label : 'Work list: all'}</option>
              ))}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name…"
                autoFocus={canAutoFocusSearch()}
                className="w-40 rounded-lg border border-border bg-card py-2 pl-8 pr-3 text-sm outline-none focus:border-ring md:w-56"
              />
            </div>
            {viewMode === 'list' && (
              <ColumnPicker columns={COLUMNS} visible={columns.visible} onChange={columns.setVisible} onReset={columns.reset} isDefault={columns.isDefault} />
            )}
            {viewMode === 'list' && <ExpandAllButton allExpanded={allExpanded} onToggle={toggleAll} />}
            <ExportMenu<PartyRow>
              filenameBase="parties"
              columns={EXPORT_COLUMNS}
              loadRows={(onProgress) =>
                fetchAllPages<PartyRow>(
                  (offset, limit) => getParties({ ...apiFilters, offset, limit }),
                  { onProgress: (n) => onProgress(n) },
                ).then(({ rows, truncated }) => ({ rows, truncated }))
              }
            />
          </div>
        </div>
      </div>

      <div className={cn('px-4 py-3 md:px-6', viewMode === 'list' && 'flex min-h-0 flex-1 flex-col')}>
        {isLoading ? (
          <div className="flex justify-center py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : error ? (
          <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {(error as { title?: string })?.title ?? 'Failed to load parties.'}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No entries found.</div>
        ) : viewMode === 'cards' ? (
          <VirtualGrid<PartyRow>
            items={items}
            estimateRowSize={180}
            cardMinWidth={150}
            cardGap={16}
            rowClassName="pb-4"
            getItemKey={(p) => p.id}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            fetchNextPage={fetchNextPage}
            renderItem={(p) => <PartyCard p={p} onClick={() => navigate(`/parties/${p.id}`)} />}
          />
        ) : (
          <DataTable<PartyRow>
            label="Contacts"
            columns={COLUMNS}
            visible={columns.visible}
            items={items}
            getId={(p) => p.id}
            total={total}
            sort={sort}
            onSort={toggleSort}
            isExpanded={isExpanded}
            onToggle={toggle}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            fetchNextPage={fetchNextPage}
            renderDetail={(p) => (
              <RowInlineDetail
                imageUrl={p.imageUrl || undefined}
                imageAlt={p.displayName}
                fields={partyDetailFields(p)}
                actions={
                  <button
                    type="button"
                    onClick={() => navigate(`/parties/${p.id}`)}
                    className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Open contact
                  </button>
                }
                onClose={() => toggle(p.id)}
              />
            )}
          />
        )}
      </div>
    </div>
  )
}
