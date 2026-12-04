import { useState } from 'react'
import { Trash2 } from 'lucide-react'

/**
 * A bin that asks before it removes: the first click shows "Remove" and
 * "Keep" in its place, only "Remove" calls onConfirm. For rows of a table
 * that is saved at once - there is no Cancel that would bring a row back.
 */
export function ConfirmRemove({ label, title, onConfirm }: { label: string; title?: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button
        type="button"
        aria-label={`Remove ${label}`}
        title={title ?? `Remove ${label}`}
        onClick={() => setAsking(true)}
        className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    )
  }
  return (
    <span className="flex items-center gap-1.5 text-xs">
      <button
        type="button"
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
        className="rounded bg-destructive px-2 py-1 font-medium text-destructive-foreground hover:bg-destructive/90"
      >
        Remove
      </button>
      <button type="button" onClick={() => setAsking(false)} className="rounded border border-border px-2 py-1 hover:bg-muted">
        Keep
      </button>
    </span>
  )
}
