import type { ReactNode } from 'react'

/**
 * One column of a DataTable. `width` is a CSS grid track: a fixed column says
 * '90px', a flexible one 'minmax(160px, 1.4fr)'. The pixel value is the least
 * the column needs; a table narrower than the sum scrolls sideways instead of
 * dropping columns.
 */
export interface DataColumn<T> {
  key: string
  /** Header text, also the name in the column picker. */
  label: string
  /** Name in the column picker when the header is an abbreviation ("F" -> "Checked festival (F)"). */
  pickerLabel?: string
  width: string
  /** Server sort field; without it the header is plain text. */
  sortField?: string
  align?: 'right' | 'center'
  /** Tooltip of the header. */
  headerTitle?: string
  /** Cannot be hidden in the column picker. */
  alwaysOn?: boolean
  /** Offered in the column picker, hidden until the user ticks it. */
  defaultHidden?: boolean
  cell: (item: T) => ReactNode
  /** Tooltip of the cell, for texts the column width cuts off. */
  title?: (item: T) => string | undefined
  className?: string
}

/** The least width a grid of these tracks needs (see DataColumn.width). */
export function minTableWidth(widths: string[], gap: number, padding: number): number {
  const tracks = widths.reduce((sum, width) => sum + Number(/(\d+(?:\.\d+)?)px/.exec(width)?.[1] ?? 0), 0)
  return tracks + gap * Math.max(widths.length - 1, 0) + padding
}

/** The keys shown when the user has chosen nothing yet. */
export function defaultVisibleKeys<T>(columns: DataColumn<T>[]): string[] {
  return columns.filter((c) => !c.defaultHidden).map((c) => c.key)
}
