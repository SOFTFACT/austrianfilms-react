import { test, expect } from '@playwright/test'

/**
 * Contact page: the History section starts folded and opens on its heading.
 *
 * Read-only: nothing here creates or changes a record.
 */

test('History is folded, opens on a click and stays open after a reload', async ({ page }) => {
  await page.goto('/')
  const token = await page.evaluate(() => localStorage.getItem('austrianfilms_token'))
  const res = await page.request.get('/api/v1/parties?limit=1', { headers: { Authorization: `Bearer ${token}` } })
  const id = ((await res.json()) as { data: { id: string }[] }).data[0].id

  await page.goto(`/parties/${id}`)
  const heading = page.getByRole('button', { name: /^History \(\d+\)$/ })
  await expect(heading).toHaveAttribute('aria-expanded', 'false')
  // Both possible intro sentences of the section end like this.
  const intro = page.getByText(/recorded change|Nothing recorded for this entry yet/)
  await expect(intro).toHaveCount(0)

  await heading.click()
  await expect(heading).toHaveAttribute('aria-expanded', 'true')
  await expect(intro).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: /^History \(\d+\)$/ })).toHaveAttribute('aria-expanded', 'true')
})
