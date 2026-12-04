import { test, expect, type Page } from '@playwright/test'

/**
 * <- and -> on the detail pages: stepping through the records of the list the
 * page was opened from (components/RecordNav, lib/recordNav).
 *
 * Read-only: nothing here creates or changes a record.
 */

/** The ids a list remembered, as the detail page reads them. */
async function remembered(page: Page, kind: string): Promise<string[]> {
  return page.evaluate((k) => (JSON.parse(sessionStorage.getItem(`austrianfilms_nav_${k}`) ?? '{"ids":[]}') as { ids: string[] }).ids, kind)
}

const idOf = (page: Page) => page.url().split('/').pop() ?? ''

for (const area of [
  { kind: 'films', heading: 'Films', open: 'Open film' },
  { kind: 'festivals', heading: 'Festivals', open: 'Open festival' },
  { kind: 'itineraries', heading: 'Itineraries', open: 'Open entry' },
]) {
  test(`${area.kind}: the arrows and the arrow keys step through the rows of the list, Back returns to the list`, async ({ page }) => {
    await page.goto(`/${area.kind}`)
    await expect(page.getByRole('heading', { name: area.heading })).toBeVisible()
    // the second row, so that there is a record on either side
    await page.getByRole('row').nth(2).click()
    await page.getByRole('button', { name: area.open }).click()
    await expect(page).toHaveURL(new RegExp(`/${area.kind}/[0-9A-F]{32}$`, 'i'))

    const ids = await remembered(page, area.kind)
    expect(ids.length).toBeGreaterThan(2)
    expect(idOf(page)).toBe(ids[1])
    const nav = page.getByRole('navigation', { name: 'Step through the list' })
    await expect(nav).toContainText(`2 / ${ids.length.toLocaleString('en-US')}`)

    await nav.getByRole('button', { name: 'Next record' }).click()
    await expect(page).toHaveURL(new RegExp(`/${area.kind}/${ids[2]}$`))
    await expect(nav).toContainText('3 /')

    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(new RegExp(`/${area.kind}/${ids[1]}$`))
    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(new RegExp(`/${area.kind}/${ids[0]}$`))
    await expect(nav).toContainText('1 /')
    await expect(nav.getByRole('button', { name: 'Previous record' })).toBeDisabled()
    // at the first record the key does nothing
    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(new RegExp(`/${area.kind}/${ids[0]}$`))

    // three steps later the list is still one "Back" away
    await page.getByRole('link', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/${area.kind}$`))
  })
}

test('a record that is not in the remembered list shows no arrows', async ({ page }) => {
  await page.goto('/films')
  await expect(page.getByRole('heading', { name: 'Films' })).toBeVisible()
  await page.getByRole('row').nth(1).click()
  await page.getByRole('button', { name: 'Open film' }).click()
  const nav = page.getByRole('navigation', { name: 'Step through the list' })
  await expect(nav).toBeVisible()
  // the same page without the list behind it
  await page.evaluate(() => sessionStorage.removeItem('austrianfilms_nav_films'))
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Film', exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(nav).toHaveCount(0)
})

test('films: no arrows while the film is being edited, and a key typed into a field stays there', async ({ page }) => {
  await page.goto('/films')
  await expect(page.getByRole('heading', { name: 'Films' })).toBeVisible()
  await page.getByRole('row').nth(2).click()
  await page.getByRole('button', { name: 'Open film' }).click()
  const nav = page.getByRole('navigation', { name: 'Step through the list' })
  await expect(nav).toBeVisible()
  const url = page.url()
  // the tab bar keeps its own arrow keys
  await page.getByRole('tab', { name: 'Film', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Web', exact: true })).toHaveAttribute('aria-selected', 'true')
  expect(page.url()).toBe(url)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(nav).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  expect(page.url()).toBe(url)
  await page.getByRole('button', { name: 'Cancel' }).first().click()
  await expect(nav).toBeVisible()
})
