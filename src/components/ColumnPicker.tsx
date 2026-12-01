import { Columns3 } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import type { DataColumn } from '../lib/columns'

/** Toolbar button with the list's columns to tick on and off. */
export function ColumnPicker<T>({
  columns,
  visible,
  onChange,
  onReset,
  isDefault,
}: {
  columns: DataColumn<T>[]
  visible: Set<string>
  onChange: (next: Set<string>) => void
  onReset: () => void
  isDefault: boolean
}) {
  const toggle = (key: string) => {
    const next = new Set(visible)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    onChange(next)
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:bg-muted">
          <Columns3 className="h-4 w-4" />
          Columns
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[70vh] w-64 overflow-y-auto p-1">
        {columns
          .filter((c) => !c.alwaysOn)
          .map((c) => (
            <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
              <input type="checkbox" checked={visible.has(c.key)} onChange={() => toggle(c.key)} className="rounded border-border" />
              <span>{c.pickerLabel ?? c.label}</span>
            </label>
          ))}
        <button
          type="button"
          onClick={onReset}
          disabled={isDefault}
          className="mt-1 w-full rounded border-t border-border px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-muted disabled:opacity-50"
        >
          Standard columns
        </button>
      </PopoverContent>
    </Popover>
  )
}
