import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import type { FilmFormState, FilmTabState } from '../hooks/useFilmForm'
import { formatDate } from '../lib/format'
import { cn } from '../lib/utils'
import { AF_STATUS, FILM_GENRES, type Film, type FilmFlagKey } from '../types/film'
import { FilmCompaniesSection, FilmCreditsSection, FilmLanguagesSection } from './FilmPeople'

/**
 * The "Film" tab of the film page, after the Film tab of the 4D mask
 * (FM_Filme, page 2): titles, year and marks; genre; links; the AF status
 * rows; premieres, release and audience; supported by; director marks and
 * notes; then the credits and companies, which the 4D mask shows as display
 * fields with + / - buttons. One layout for viewing and editing - `edit`
 * turns the values into inputs.
 */
export interface FilmFilmTabProps {
  film: Film
  edit: boolean
  form: FilmFormState
  tab: FilmTabState
  set: (key: keyof FilmFormState, value: string) => void
  setValue: (key: keyof FilmTabState['values'], value: string) => void
  setFlag: (key: FilmFlagKey, value: boolean) => void
  setAfStatus: (value: number) => void
}

const DIRECTOR_GENDER: Record<number, string> = { 1: 'M', 2: 'F', 3: 'D', 4: 'Mix' }
const SUPPORTED: { key: FilmFlagKey; label: string }[] = [
  { key: 'supportedBy_OEFI', label: 'ÖFI' },
  { key: 'supportedBy_FFW', label: 'FFW' },
  { key: 'supportedBy_BM', label: 'BM' },
  { key: 'supportedBy_OEFI_Plus', label: 'ÖFI+' },
  { key: 'supportedBy_TalentLab', label: 'Talent Lab' },
  { key: 'supportedBy_ORF', label: 'ORF' },
]

const inputClass = 'w-full rounded-lg border border-border bg-card px-2 py-1.5 text-sm outline-none focus:border-ring'
const labelClass = 'mb-1 block text-xs uppercase tracking-wide text-muted-foreground'

function Block({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-lg border border-border bg-card p-4', className)} aria-label={title}>
      {title && <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>}
      {children}
    </section>
  )
}

/** One labelled value: an input while editing, the value as text otherwise. */
function TextField({
  label,
  value,
  onChange,
  edit,
  type = 'text',
  required,
  shown,
  className,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  edit: boolean
  type?: 'text' | 'number' | 'date' | 'url'
  required?: boolean
  /** What the read view shows when it is not the raw value (a formatted date, a link). */
  shown?: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className={labelClass}>
        {label} {required && edit && <span className="text-destructive">*</span>}
      </span>
      {edit ? (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
      ) : (
        <span className="block min-h-[1.25rem] break-words text-sm text-foreground">{(shown ?? value) || '—'}</span>
      )}
    </label>
  )
}

function Check({
  label,
  checked,
  onChange,
  edit,
  title,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  edit: boolean
  title?: string
}) {
  return (
    <label className={cn('flex items-center gap-2 text-sm', !edit && !checked && 'text-muted-foreground')} title={title}>
      <input
        type="checkbox"
        checked={checked}
        disabled={!edit}
        onChange={(e) => onChange(e.target.checked)}
        className="rounded border-border"
      />
      {label}
    </label>
  )
}

function link(url: string): ReactNode {
  if (!url) return ''
  return (
    <a
      href={/^https?:\/\//i.test(url) ? url : `https://${url}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
    >
      {url} <ExternalLink className="h-3 w-3" />
    </a>
  )
}

export function FilmFilmTab({ film, edit, form, tab, set, setValue, setFlag, setAfStatus }: FilmFilmTabProps) {
  const v = tab.values
  const date = (key: keyof FilmTabState['values'], label: string, className?: string) => (
    <TextField
      label={label}
      type="date"
      value={v[key]}
      onChange={(x) => setValue(key, x)}
      edit={edit}
      shown={formatDate(v[key])}
      className={className}
    />
  )
  const text = (key: keyof FilmTabState['values'], label: string, className?: string) => (
    <TextField label={label} value={v[key]} onChange={(x) => setValue(key, x)} edit={edit} className={className} />
  )
  const flag = (key: FilmFlagKey, label: string, title?: string) => (
    <Check label={label} checked={tab.flags[key]} onChange={(x) => setFlag(key, x)} edit={edit} title={title} />
  )
  // The status rows: Project (a check box) first, then the radio group.
  const statusRow = (control: ReactNode, dateKey: keyof FilmTabState['values'], infoKey: keyof FilmTabState['values'], name: string) => (
    <div
      key={name}
      className="grid grid-cols-[minmax(150px,190px)_minmax(120px,150px)_1fr] items-center gap-3 border-t border-border py-1.5"
    >
      <div>{control}</div>
      {edit ? (
        <input
          type="date"
          aria-label={`${name} date`}
          value={v[dateKey]}
          onChange={(e) => setValue(dateKey, e.target.value)}
          className={inputClass}
        />
      ) : (
        <span className="text-sm tabular-nums text-foreground">{formatDate(v[dateKey])}</span>
      )}
      {edit ? (
        <input aria-label={`${name} info`} value={v[infoKey]} onChange={(e) => setValue(infoKey, e.target.value)} className={inputClass} />
      ) : (
        <span className="break-words text-sm text-foreground">{v[infoKey]}</span>
      )}
    </div>
  )

  return (
    <div className="space-y-4">
      <Block>
        <div className="grid gap-x-4 gap-y-3 md:grid-cols-[1fr_110px_minmax(180px,220px)]">
          <TextField label="Original title" value={form.titel} onChange={(x) => set('titel', x)} edit={edit} required />
          <TextField
            label="Year"
            type="number"
            value={form.produktionsjahr}
            onChange={(x) => set('produktionsjahr', x)}
            edit={edit}
            required
          />
          <div className="row-span-3 space-y-1.5 md:pt-5">
            {flag('firstFeatureFilm', '1st Feature', 'First feature film')}
            {flag('minorityProduction', 'Min. Co.Pro.', 'Minority co-production')}
            {flag('obsolete', 'Obsolete')}
          </div>
          <TextField
            label="International title"
            value={form.englischerTitel}
            onChange={(x) => set('englischerTitel', x)}
            edit={edit}
            className="md:col-span-2"
          />
          {text('germanTitle', 'German title', 'md:col-span-2')}
        </div>
      </Block>

      <div className="grid gap-4 lg:grid-cols-3">
        <Block title="Genre">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="radiogroup" aria-label="Genre">
            {FILM_GENRES.map((g) => (
              <label
                key={g.value}
                className={cn('flex items-center gap-2 text-sm', !edit && form.genre !== g.value && 'text-muted-foreground')}
              >
                <input
                  type="radio"
                  name="film-genre"
                  checked={form.genre === g.value}
                  disabled={!edit}
                  onChange={() => set('genre', g.value)}
                />
                {g.label}
              </label>
            ))}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_120px]">
            <TextField label="Genre" value={form.filmgenre} onChange={(x) => set('filmgenre', x)} edit={edit} />
            <TextField label="Minutes" type="number" value={form.runningTime} onChange={(x) => set('runningTime', x)} edit={edit} />
          </div>
        </Block>
        <Block title="Links">
          <div className="grid gap-3">
            <TextField
              label="Homepage"
              type="url"
              value={form.filmwebsite}
              onChange={(x) => set('filmwebsite', x)}
              edit={edit}
              shown={link(form.filmwebsite)}
            />
            <TextField label="Web AF" value={v.linkAfc} onChange={(x) => setValue('linkAfc', x)} edit={edit} shown={link(v.linkAfc)} />
          </div>
        </Block>
        <FilmLanguagesSection filmId={film.id} editable={edit} />
      </div>

      <Block title="AF Status">
        <div className="grid grid-cols-[minmax(150px,190px)_minmax(120px,150px)_1fr] gap-3 pb-1 text-xs uppercase tracking-wide text-muted-foreground">
          <span>Status</span>
          <span>Date</span>
          <span>Info</span>
        </div>
        {statusRow(flag('afStatusProject', 'Project'), 'afStatusProjectDate', 'afStatusProjectInfo', 'Project')}
        <div role="radiogroup" aria-label="AF status">
          {AF_STATUS.map((s) =>
            statusRow(
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <label className={cn('flex items-center gap-2 text-sm', !edit && tab.afStatus !== s.value && 'text-muted-foreground')}>
                  <input
                    type="radio"
                    name="af-status"
                    checked={tab.afStatus === s.value}
                    disabled={!edit}
                    onChange={() => setAfStatus(s.value)}
                  />
                  {s.label}
                </label>
                {s.value === 4 && flag('afStatusYesBookingByWorldsales', 'WS', 'Booking by the world sales')}
              </span>,
              s.date,
              s.info,
              s.label,
            ),
          )}
          {edit && (
            <div className="border-t border-border py-1.5">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="radio" name="af-status" checked={tab.afStatus === 0} onChange={() => setAfStatus(0)} />
                No status
              </label>
            </div>
          )}
        </div>
      </Block>

      <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
        <Block title="Premieres and release">
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[150px_1fr]">
            {date('premiereIntDate', 'Int. Premiere')}
            {text('urauffuhrung', 'Int. Premiere info')}
            {date('premiereATDate', 'AT Festival Premiere')}
            {text('premiereO', 'AT Festival Premiere info')}
            {text('kinostartONew', 'AT Theatrical Release info', 'sm:col-span-2')}
          </div>
          <div className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-4">
            <TextField
              label="ORF Audience #"
              type="number"
              value={v.audience_ORF}
              onChange={(x) => setValue('audience_ORF', x)}
              edit={edit}
            />
            <TextField
              label="AT Cinema #"
              type="number"
              value={v.audience_Cinema_AT}
              onChange={(x) => setValue('audience_Cinema_AT', x)}
              edit={edit}
            />
            {date('worldSalesVisibleFrom', 'World Sales web from')}
            {date('worldSalesVisibleTo', 'to')}
          </div>
        </Block>
        <Block title="Supported">
          <div className="space-y-1.5">
            {SUPPORTED.map((s) => (
              <div key={s.key}>{flag(s.key, s.label)}</div>
            ))}
          </div>
        </Block>
      </div>

      <Block>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[minmax(160px,200px)_minmax(140px,180px)_120px_1fr]">
          <div className="sm:pt-5">{flag('withAustrianDirector', 'Austrian Director')}</div>
          <div>
            <span className={labelClass}>Director Gender</span>
            <span className="block text-sm text-foreground" title="From the gender of the director credits">
              {DIRECTOR_GENDER[film.directorGenderStatistic ?? 0] ?? '—'}
            </span>
          </div>
          <TextField
            label="Screeners"
            type="number"
            value={v.vhsArchivNummer}
            onChange={(x) => setValue('vhsArchivNummer', x)}
            edit={edit}
          />
          {text('colour', 'Colour')}
        </div>
        <label className="mt-3 block">
          <span className={labelClass}>Notes</span>
          {edit ? (
            <textarea value={form.bemerkung} onChange={(e) => set('bemerkung', e.target.value)} rows={3} className={inputClass} />
          ) : (
            <span className="block min-h-[1.25rem] whitespace-pre-line text-sm text-foreground">{form.bemerkung || '—'}</span>
          )}
        </label>
      </Block>

      {/* Credits and companies are separate rows, written on each click - not
          fields of this form. Until Cancel can undo them, say so plainly. */}
      {edit && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Languages, credits and companies are saved immediately – Cancel does not undo them.
        </div>
      )}
      <FilmCreditsSection filmId={film.id} editable={edit} />
      <FilmCompaniesSection film={film} editable={edit} />
    </div>
  )
}
