import { useState, type ReactNode } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Trash2, X, Check } from 'lucide-react'
import { useFilm } from '../hooks/useFilms'
import { useFilmForm, type FilmFormState } from '../hooks/useFilmForm'
import { deleteFilm } from '../api/films'
import { FILM_GENRES, type Film } from '../types/film'
import { FilmCompaniesSection, FilmCreditsSection } from './FilmPeople'
import { FilmFestivalsTab, FilmMaterialTab, FilmWebTab } from './FilmTabs'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { BackLink } from './BackLink'
import type { ApiError } from '@softfact/api4d-react'

function Field({ label, value }: { label: string; value: ReactNode }) {
  if (value === undefined || value === null || value === '') return null
  return (
    <div className="border-b border-border py-2">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value}</dd>
    </div>
  )
}

/** Labeled input for the in-place edit layout. */
function EditField({
  label,
  value,
  onChange,
  type = 'text',
  required,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  required?: boolean
}) {
  return (
    <div className="py-2">
      <label className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border px-2 py-1.5 text-sm outline-none focus:border-ring"
      />
    </div>
  )
}

/** The tabs of the 4D film mask (FM_Filme) without its "Legacy" tab. */
const FILM_TABS = ['Film', 'Web', 'Material', 'Festivals'] as const
type FilmTab = (typeof FILM_TABS)[number]

/**
 * Tab frame of the film page, the same for viewing and editing: the caller
 * passes the content of the "Film" tab (fields or inputs), the other tabs are
 * the same in both modes.
 */
function FilmTabFrame({ film, tab, onTab, filmTab }: { film: Film; tab: FilmTab; onTab: (t: FilmTab) => void; filmTab: ReactNode }) {
  return (
    <Tabs value={tab} onValueChange={(v) => onTab(v as FilmTab)}>
      <TabsList variant="line" className="mb-3 border-b border-border" aria-label="Film sections">
        {FILM_TABS.map((t) => (
          <TabsTrigger key={t} value={t} className="px-3">
            {t}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="Film">{filmTab}</TabsContent>
      <TabsContent value="Web">
        <FilmWebTab film={film} />
      </TabsContent>
      <TabsContent value="Material">
        <FilmMaterialTab film={film} />
      </TabsContent>
      <TabsContent value="Festivals">
        <FilmFestivalsTab film={film} />
      </TabsContent>
    </Tabs>
  )
}

/**
 * Editable variant of the detail page. Mounted only once `film` is loaded and
 * edit mode is on, so useFilmForm captures the real values on mount. Mirrors
 * the view layout (poster left, sections right) with inputs in place.
 */
function FilmEditView({ film, onDone, tab, onTab }: { film: Film; onDone: () => void; tab: FilmTab; onTab: (t: FilmTab) => void }) {
  const { form, set, submit, saving, error } = useFilmForm(film, onDone)
  const f = (k: keyof FilmFormState) => (v: string) => set(k, v)

  return (
    <>
      {/* Action bar */}
      {/* Deliberate literal amber: an "unsaved edit" warning, not a themed surface. */}
      <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 dark:border-amber-900 dark:bg-amber-950/40">
        <span className="text-sm font-medium text-amber-800 dark:text-amber-200">Editing film</span>
        <div className="flex items-center gap-2">
          <button onClick={onDone} className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm hover:bg-muted">
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save
          </button>
        </div>
      </div>

      <FilmTabFrame
        film={film}
        tab={tab}
        onTab={onTab}
        filmTab={
          <div className="grid gap-6 md:grid-cols-[220px_1fr]">
            {/* Left: poster (read-only) + quick info inputs */}
            <div className="space-y-4">
              {film.imageUrl ? (
                <img src={film.imageUrl} alt={film.titel} className="w-full rounded-lg border border-border object-cover" />
              ) : (
                <div className="flex aspect-[2/3] items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                  No image
                </div>
              )}
              <div className="rounded-lg border border-border bg-card p-4">
                <EditField label="Production year" value={form.produktionsjahr} onChange={f('produktionsjahr')} type="number" required />
                <EditField label="Duration (min)" value={form.runningTime} onChange={f('runningTime')} type="number" />
                <EditField label="Original language" value={form.originalsprache} onChange={f('originalsprache')} />
              </div>
            </div>

            {/* Right: titles + sections */}
            <div>
              <EditField label="Title" value={form.titel} onChange={f('titel')} required />
              <EditField label="English title" value={form.englischerTitel} onChange={f('englischerTitel')} />

              <div className="mt-4 rounded-lg border border-border bg-card p-4">
                <div className="py-2">
                  <label className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">Genre</label>
                  <select
                    value={form.genre}
                    onChange={(e) => set('genre', e.target.value)}
                    className="w-full rounded-lg border border-border px-2 py-1.5 text-sm"
                  >
                    <option value="">—</option>
                    {FILM_GENRES.map((g) => (
                      <option key={g.value} value={g.value}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
                <EditField label="Film genre" value={form.filmgenre} onChange={f('filmgenre')} />
              </div>

              <div className="mt-4 rounded-lg border border-border bg-card p-4">
                <EditField label="Website" value={form.filmwebsite} onChange={f('filmwebsite')} type="url" />
                <div className="py-2">
                  <label className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">Notes</label>
                  <textarea
                    value={form.bemerkung}
                    onChange={(e) => set('bemerkung', e.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-border px-2 py-1.5 text-sm outline-none focus:border-ring"
                  />
                </div>
              </div>

              {/* Credits and companies are separate rows, written on each click — not
              fields of this form. Until Cancel can undo them, say so plainly. */}
              <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Credits and companies are saved immediately – Cancel does not undo them.
              </div>
              <FilmCreditsSection filmId={film.id} editable />
              <FilmCompaniesSection film={film} editable />
            </div>
          </div>
        }
      />
      {error && <div className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
    </>
  )
}

export function FilmDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: film, isLoading, error } = useFilm(id)

  const [editMode, setEditMode] = useState(false)
  // The tab stays when the page switches between viewing and editing.
  const [tab, setTab] = useState<FilmTab>('Film')
  const [showDelete, setShowDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function confirmDelete() {
    if (!film) return
    setDeleteError(null)
    setDeleting(true)
    try {
      await deleteFilm(film.id)
      await qc.invalidateQueries({ queryKey: ['films'] })
      navigate('/films')
    } catch (err) {
      setDeleteError((err as ApiError).problem?.detail || (err as ApiError).problem?.title || 'Failed to delete film.')
      setDeleting(false)
    }
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <BackLink to="/films" label="Back to films" />
        {film && !editMode && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEditMode(true)}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:bg-muted"
            >
              <Pencil className="h-4 w-4" /> Edit
            </button>
            <button
              onClick={() => setShowDelete(true)}
              className="flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-card px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : error || !film ? (
        <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">Film not found.</div>
      ) : editMode ? (
        <FilmEditView film={film} onDone={() => setEditMode(false)} tab={tab} onTab={setTab} />
      ) : (
        <>
          <h1 className="text-xl font-semibold text-foreground">{film.titel || '—'}</h1>
          {film.englischerTitel && <p className="text-sm text-muted-foreground">{film.englischerTitel}</p>}
          <div className="mt-3" />
          <FilmTabFrame
            film={film}
            tab={tab}
            onTab={setTab}
            filmTab={
              <div className="grid gap-6 md:grid-cols-[220px_1fr]">
                {/* Left: poster + quick info */}
                <div className="space-y-4">
                  {film.imageUrl ? (
                    <img src={film.imageUrl} alt={film.titel} className="w-full rounded-lg border border-border object-cover" />
                  ) : (
                    <div className="flex aspect-[2/3] items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                      No image
                    </div>
                  )}
                  <div className="rounded-lg border border-border bg-card p-4">
                    <dl>
                      <Field label="Production year" value={film.produktionsjahr || ''} />
                      <Field label="Duration" value={film.runningTime ? `${film.runningTime} min` : ''} />
                      <Field label="Original language" value={film.originalsprache} />
                    </dl>
                  </div>
                </div>

                {/* Right: title + sections */}
                <div>
                  {(film.genreText || film.filmgenre) && (
                    <div className="rounded-lg border border-border bg-card p-4">
                      <dl>
                        <Field label="Genre" value={[film.genreText, film.filmgenre].filter(Boolean).join(' · ')} />
                      </dl>
                    </div>
                  )}

                  <FilmCreditsSection filmId={film.id} editable={false} />
                  <FilmCompaniesSection film={film} editable={false} />

                  {(film.bemerkung || film.filmwebsite) && (
                    <div className="mt-4 rounded-lg border border-border bg-card p-4">
                      <dl>
                        <Field label="Notes" value={film.bemerkung} />
                        <Field
                          label="Website"
                          value={
                            film.filmwebsite ? (
                              <a
                                href={film.filmwebsite.startsWith('http') ? film.filmwebsite : `https://${film.filmwebsite}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-blue-600 hover:underline dark:text-blue-400"
                              >
                                {film.filmwebsite}
                              </a>
                            ) : (
                              ''
                            )
                          }
                        />
                      </dl>
                    </div>
                  )}
                </div>
              </div>
            }
          />
        </>
      )}

      {showDelete && film && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
          <div role="dialog" aria-label="Delete film" className="mt-24 w-full max-w-md rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <h2 className="text-base font-semibold text-foreground">Delete film</h2>
              <button
                onClick={() => setShowDelete(false)}
                aria-label="Close"
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-5 py-4 text-sm text-muted-foreground">
              Are you sure you want to delete <span className="font-medium text-foreground">"{film.titel}"</span>? This cannot be undone.
              {deleteError && <div className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-destructive">{deleteError}</div>}
            </div>
            <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
              <button onClick={() => setShowDelete(false)} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
