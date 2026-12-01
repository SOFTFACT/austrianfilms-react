import { readFileSync, existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ITINERARY_STATUSES, itineraryStatusClasses } from './itinerary'

/**
 * The status colours and the pick list are defined in 4D
 * (AF_StatusExternStyle, AF_StatusExternValues). These tests read the 4D
 * sources next to this repository and fail when the two drift apart; without
 * that checkout they are skipped.
 */
const methods = new URL('../../../AustrianFilms/Project/Sources/Methods/', import.meta.url)
const stylePath = new URL('AF_StatusExternStyle.4dm', methods)
const valuesPath = new URL('AF_StatusExternValues.4dm', methods)
const have4D = existsSync(stylePath) && existsSync(valuesPath)

/** Code lines only: comments mention colours that are not in use. */
function code(path: URL): string {
  return readFileSync(path, 'utf8')
    .split('\n')
    .map((l) => l.replace(/\/\/.*$/, ''))
    .join('\n')
}

describe.skipIf(!have4D)('itinerary status follows 4D', () => {
  it('offers the 4D pick list in its order', () => {
    const values = [...code(valuesPath).matchAll(/"([^"]+)"/g)].map((m) => m[1])
    expect(values.length).toBeGreaterThan(5)
    expect(ITINERARY_STATUSES).toEqual(values)
  })

  it('uses the 4D colour of every status', () => {
    const src = code(stylePath)
    // The green is a variable in 4D; this test knows variant 01.
    expect(src).toContain('$green_t : Text:="#94BB86"')
    // One Case branch per block: the statuses of its condition, then its colours.
    const branches = src.split(/\n\s*: \(/).slice(1)
    let checked = 0
    for (const b of branches) {
      const [cond, ...rest] = b.split('\n')
      const body = rest.join('\n').replaceAll('$green_t', '"#94BB86"')
      const stroke = /stroke:=\s*"(#[0-9A-Fa-f]{6})"/.exec(body)?.[1]
      const fill = /fill:=\s*"(#[0-9A-Fa-f]{6})"/.exec(body)?.[1]
      for (const m of cond.matchAll(/\$Status_t="([^"]+)"/g)) {
        const classes = itineraryStatusClasses(m[1])
        if (fill) {
          expect(classes, m[1]).toContain(`bg-[${fill}]`)
          expect(stroke, m[1]).toBe('#FFFFFF')
          expect(classes, m[1]).toContain('text-white')
        } else {
          expect(classes, m[1]).toBe(`text-[${stroke}]`)
        }
        checked++
      }
    }
    // Counter-check: the parser found the statuses, it did not pass on nothing.
    expect(checked).toBe(11)
  })

  it('leaves unmapped values in the plain text colour', () => {
    expect(itineraryStatusClasses('No Answer')).toBe('text-foreground')
    expect(itineraryStatusClasses('No Interest')).toBe('text-foreground')
  })
})
