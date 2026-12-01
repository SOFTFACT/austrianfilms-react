import { describe, expect, it } from 'vitest'
import { defaultVisibleKeys, minTableWidth, type DataColumn } from './columns'

describe('minTableWidth', () => {
  it('adds the pixel minimum of every track, the gaps and the padding', () => {
    expect(minTableWidth(['56px', 'minmax(160px, 1.4fr)', '90px'], 12, 24)).toBe(56 + 160 + 90 + 2 * 12 + 24)
  })
  it('counts nothing for a track without a pixel value', () => {
    expect(minTableWidth(['1fr'], 12, 0)).toBe(0)
  })
})

describe('defaultVisibleKeys', () => {
  it('leaves out the columns that are offered but hidden', () => {
    const cols = [
      { key: 'a', label: 'A', width: '10px', cell: () => null },
      { key: 'b', label: 'B', width: '10px', defaultHidden: true, cell: () => null },
    ] satisfies DataColumn<unknown>[]
    expect(defaultVisibleKeys(cols)).toEqual(['a'])
  })
})
