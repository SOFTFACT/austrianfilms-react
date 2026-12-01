import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * How many pages of this app lie behind the current one in the browser
 * history. React Router numbers its entries in history.state.idx; 0 means the
 * page was opened directly (bookmark, reload in a new tab, redirect after
 * login) and "back" would leave the app.
 */
function pagesBehind(): number {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx
  return typeof idx === 'number' ? idx : 0
}

/**
 * Back link of a detail page. It returns to the page the user came from
 * (film -> person -> back lands on the film, with its scroll position); the
 * list in `to` is only the fallback when there is no page to return to.
 */
export function BackLink({ to, label, className }: { to: string; label: string; className?: string }) {
  const navigate = useNavigate()
  const canGoBack = pagesBehind() > 0

  return (
    <Link
      to={to}
      onClick={(e) => {
        // Leave modified clicks (new tab, new window) to the browser.
        if (!canGoBack || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
        e.preventDefault()
        navigate(-1)
      }}
      className={cn('inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground', className)}
    >
      <ArrowLeft className="h-4 w-4" /> {canGoBack ? 'Back' : label}
    </Link>
  )
}
