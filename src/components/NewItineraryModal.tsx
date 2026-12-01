import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { X, Search, Loader2, Check } from 'lucide-react'
import { getFilms } from '../api/films'
import { getFestivals } from '../api/festivals'
import { createItinerary, type NewItineraryBody } from '../api/itineraries'
import { ITINERARY_STATUSES } from '../types/itinerary'
import { useDebounce } from '../hooks/useDebounce'
import type { ApiError } from '@softfact/api4d-react'

interface Picked {
  id: string
  label: string
}

/** Debounced async search-select against a Paginated endpoint. */
function EntityPicker({
  title,
  placeholder,
  value,
  onPick,
  fetcher,
}: {
  title: string
  placeholder: string
  value: Picked | null
  onPick: (p: Picked | null) => void
  fetcher: (q: string) => Promise<Picked[]>
}) {
  const [q, setQ] = useState('')
  const dq = useDebounce(q, 300)
  const { data: results = [], isFetching } = useQuery({
    queryKey: [title, 'pick', dq],
    queryFn: () => fetcher(dq),
    enabled: dq.trim().length >= 2 && !value,
  })

  if (value) {
    // Deliberate literal emerald: confirms a picked entity (status, not surface).
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        <span className="min-w-0 flex-1 truncate text-foreground">{value.label}</span>
        <button type="button" onClick={() => onPick(null)} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-border bg-card py-2 pl-8 pr-3 text-sm outline-none focus:border-ring"
        />
        {isFetching && <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-muted-foreground/60" />}
      </div>
      {dq.trim().length >= 2 && results.length > 0 && (
        <div className="mt-1 max-h-44 overflow-y-auto rounded-lg border border-border bg-card shadow-sm">
          {results.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onPick(r)}
              className="block w-full truncate px-3 py-2 text-left text-sm hover:bg-muted"
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * `film` fixes the film (the Festivals tab of a film page): the picker is
 * replaced by its title. `onCreated` runs after a successful save.
 */
export function NewItineraryModal({ onClose, film: fixedFilm, onCreated }: { onClose: () => void; film?: Picked; onCreated?: () => void }) {
  const qc = useQueryClient()
  const [film, setFilm] = useState<Picked | null>(fixedFilm ?? null)
  const [festival, setFestival] = useState<Picked | null>(null)
  const [statusExtern, setStatusExtern] = useState('')
  const [land, setLand] = useState('')
  const [von, setVon] = useState('')
  const [bis, setBis] = useState('')
  const [sektion, setSektion] = useState('')
  const [statusInfo, setStatusInfo] = useState('')
  const [screeningFee, setScreeningFee] = useState('')
  const [notesPublic, setNotesPublic] = useState('')
  const [notesInternal, setNotesInternal] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (!film || !festival) {
      setError('Film and festival are required.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      const body: NewItineraryBody = {
        fk_film: film.id,
        fk_festival: festival.id,
        statusExtern: statusExtern || undefined,
        land: land || undefined,
        von: von || undefined,
        bis: bis || undefined,
        sektion: sektion || undefined,
        statusInfo: statusInfo || undefined,
        screeningFee: screeningFee || undefined,
        notesPublic: notesPublic || undefined,
        notesInternal: notesInternal || undefined,
      }
      await createItinerary(body)
      await qc.invalidateQueries({ queryKey: ['itineraries'] })
      onCreated?.()
      onClose()
    } catch (err) {
      setError((err as ApiError).problem?.detail || (err as ApiError).problem?.title || 'Failed to create itinerary.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div
        role="dialog"
        aria-label="New itinerary"
        className="mt-10 w-full max-w-lg rounded-xl border border-border bg-card shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="text-base font-semibold text-foreground">New itinerary</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Film *</label>
            {fixedFilm ? (
              <div className="rounded-lg border border-border bg-muted px-3 py-2 text-sm text-foreground">{fixedFilm.label}</div>
            ) : (
              <EntityPicker
                title="film"
                placeholder="Search film…"
                value={film}
                onPick={setFilm}
                fetcher={async (q) => (await getFilms({ search: q, limit: 8 })).data.map((f) => ({ id: f.id, label: `${f.titel}${f.produktionsjahr ? ` (${f.produktionsjahr})` : ''}` }))}
              />
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Festival *</label>
            <EntityPicker
              title="festival"
              placeholder="Search festival…"
              value={festival}
              onPick={setFestival}
              fetcher={async (q) => (await getFestivals({ search: q, limit: 8 })).data.map((f) => ({ id: f.id, label: `${f.festival}${f.jahr ? ` (${f.jahr})` : ''}` }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Status</label>
              <select value={statusExtern} onChange={(e) => setStatusExtern(e.target.value)} className="w-full rounded-lg border border-border px-2 py-2 text-sm">
                <option value="">—</option>
                {ITINERARY_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Country</label>
              <input value={land} onChange={(e) => setLand(e.target.value)} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">From</label>
              <input type="date" value={von} onChange={(e) => setVon(e.target.value)} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">To</label>
              <input type="date" value={bis} onChange={(e) => setBis(e.target.value)} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Section</label>
              <input value={sektion} onChange={(e) => setSektion(e.target.value)} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Status Info</label>
              <input value={statusInfo} onChange={(e) => setStatusInfo(e.target.value)} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Screening fee</label>
              <input value={screeningFee} onChange={(e) => setScreeningFee(e.target.value)} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Public notes</label>
            <textarea value={notesPublic} onChange={(e) => setNotesPublic(e.target.value)} rows={2} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Internal notes</label>
            <textarea value={notesInternal} onChange={(e) => setNotesInternal(e.target.value)} rows={2} className="w-full rounded-lg border border-border px-2 py-2 text-sm" />
          </div>

          {error && <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">Cancel</button>
          <button
            onClick={submit}
            disabled={saving}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Create
          </button>
        </div>
      </div>
    </div>
  )
}
