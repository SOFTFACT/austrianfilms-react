import { useState, type ReactNode } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Trash2, X, Check } from 'lucide-react'
import { useFilm } from '../hooks/useFilms'
import { initState, initTabState, initWebState, useFilmForm } from '../hooks/useFilmForm'
import { deleteFilm } from '../api/films'
import type { Film } from '../types/film'
import { FilmFilmTab } from './FilmFilmTab'
import { FilmFestivalsTab, FilmMaterialTab, FilmWebTab } from './FilmTabs'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { BackLink } from './BackLink'
import { RecordNav } from './RecordNav'
import type { ApiError } from '@softfact/api4d-react'

/** The tabs of the 4D film mask (FM_Filme) without its "Legacy" tab. */
const FILM_TABS = ['Film', 'Web', 'Material', 'Festivals'] as const
type FilmTab = (typeof FILM_TABS)[number]

/**
 * Tab frame of the film page, the same for viewing and editing: the caller
 * passes the content of the "Film" tab (fields or inputs), the other tabs are
 * the same in both modes.
 */
function FilmTabFrame({
  film,
  tab,
  onTab,
  filmTab,
  webTab,
  materialTab,
  edit,
}: {
  film: Film
  tab: FilmTab
  onTab: (t: FilmTab) => void
  filmTab: ReactNode
  webTab: ReactNode
  materialTab: ReactNode
  /** Whether the tabs that save on their own (Festivals) show their controls. */
  edit: boolean
}) {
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
      <TabsContent value="Web">{webTab}</TabsContent>
      <TabsContent value="Material">{materialTab}</TabsContent>
      <TabsContent value="Festivals">
        <FilmFestivalsTab film={film} edit={edit} />
      </TabsContent>
    </Tabs>
  )
}

/**
 * The film in edit mode. Mounted only once `film` is loaded and edit mode is
 * on, so useFilmForm captures the real values on mount.
 */
function FilmEditView({ film, onDone, tab, onTab }: { film: Film; onDone: () => void; tab: FilmTab; onTab: (t: FilmTab) => void }) {
  const f = useFilmForm(film, onDone)

  return (
    <>
      {/* Deliberate literal amber: an "unsaved edit" warning, not a themed surface. */}
      <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 dark:border-amber-900 dark:bg-amber-950/40">
        <span className="text-sm font-medium text-amber-800 dark:text-amber-200">Editing film</span>
        <div className="flex items-center gap-2">
          <button onClick={onDone} className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm hover:bg-muted">
            Cancel
          </button>
          <button
            onClick={f.submit}
            disabled={f.saving}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {f.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save
          </button>
        </div>
      </div>
      {f.error && <div className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{f.error}</div>}

      <FilmTabFrame
        film={film}
        tab={tab}
        onTab={onTab}
        edit
        materialTab={<FilmMaterialTab film={film} edit press={f.tab.values.info} setPress={(v) => f.setValue('info', v)} />}
        webTab={
          <FilmWebTab
            film={film}
            edit
            web={f.web}
            setWeb={f.setWeb}
            minutes={f.form.runningTime}
            setMinutes={(v) => f.set('runningTime', v)}
          />
        }
        filmTab={
          <FilmFilmTab
            film={film}
            edit
            form={f.form}
            tab={f.tab}
            set={f.set}
            setValue={f.setValue}
            setFlag={f.setFlag}
            setAfStatus={f.setAfStatus}
          />
        }
      />
    </>
  )
}

const noop = () => {}

/** The film in view mode: the same Film tab, its values as text. */
function FilmReadView({ film, tab, onTab }: { film: Film; tab: FilmTab; onTab: (t: FilmTab) => void }) {
  return (
    <>
      <h1 className="text-xl font-semibold text-foreground">{film.titel || '—'}</h1>
      {film.englischerTitel && <p className="text-sm text-muted-foreground">{film.englischerTitel}</p>}
      <div className="mt-3" />
      <FilmTabFrame
        film={film}
        tab={tab}
        onTab={onTab}
        edit={false}
        materialTab={<FilmMaterialTab film={film} edit={false} press={film.info ?? ''} setPress={noop} />}
        webTab={
          <FilmWebTab
            film={film}
            edit={false}
            web={initWebState(film)}
            setWeb={noop}
            minutes={initState(film).runningTime}
            setMinutes={noop}
          />
        }
        filmTab={
          <FilmFilmTab
            film={film}
            edit={false}
            form={initState(film)}
            tab={initTabState(film)}
            set={noop}
            setValue={noop}
            setFlag={noop}
            setAfStatus={noop}
          />
        }
      />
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
        <div className="flex items-center gap-4">
          <BackLink to="/films" label="Back to films" />
          {/* not while editing: a step would drop the unsaved fields */}
          {!editMode && <RecordNav kind="films" id={id} to={(next) => `/films/${next}`} />}
        </div>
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
        <FilmReadView film={film} tab={tab} onTab={setTab} />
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
