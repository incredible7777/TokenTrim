import assert from 'node:assert/strict'
import type { Browser, Page } from 'playwright'
import { catalog, starter, taskKeys } from '../src/catalog.ts'
import { limits, maxLines } from '../src/contracts.ts'

async function tabTo(page: Page, selector: string) {
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    if (await page.locator(selector + ':focus').count()) return
  }
  assert.fail('Tab did not reach ' + selector)
}

export async function checkKeyboard(
  browser: Browser,
  base: string,
  scan: (page: Page) => Promise<void>,
) {
  const context = await browser.newContext({
    viewport: { width: 320, height: 720 },
    reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    const press = (key: string) => page.keyboard.press(key)
    const focused = (selector: string) => page.locator(selector + ':focus').waitFor()
    await page.goto(base)
    await page.locator('.workload').waitFor()
    await press('Tab')
    await focused('.skip')
    await tabTo(page, '.menu')
    await press('Enter')
    await focused('#nav a')
    await press('Tab')
    await focused('#nav button:first-of-type')
    await press('Escape')
    await focused('.menu')
    assert.equal(await page.locator('.menu').getAttribute('aria-expanded'), 'false')
    await press('Enter')
    await press('Tab')
    await press('Enter')
    await page.getByRole('dialog', { name: 'Model pricing' }).waitFor()
    await press('Escape')
    await focused('.menu')
    await tabTo(page, '.add')
    await press('Enter')
    await focused('#draft-1')
    await press('Tab')
    await press('Tab')
    await focused('[aria-label="Remove workload 2"]')
    await press('Enter')
    await focused('#draft-0')

    const models = [...catalog].sort((a, b) => b.name.length - a.name.length)
    const lines = Array.from({ length: maxLines }, (_, index) => ({
      ...starter,
      ...limits,
      model: models[index].id,
      task: taskKeys[index % taskKeys.length],
    }))
    const response = await page.request.post(base + '/api/reports', {
      data: { lines, committed: false },
    })
    assert.equal(response.status(), 201)
    const { id } = await response.json()
    const url = base + '/r/' + id
    await page.goto(url)
    await page.getByLabel('Jump to workload').waitFor()
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 375, 640, 820, 1120]) {
      await page.setViewportSize({ width, height: 720 })
      const layout = await page.evaluate(() => ({
        overflow: document.body.scrollWidth > innerWidth,
        wrapped: [...document.querySelectorAll<HTMLElement>('.highlights strong')].some((el) => {
          // Grid cells can stretch to the height of a neighbor. Measure the text itself.
          const range = document.createRange()
          range.selectNodeContents(el)
          const text = range.getBoundingClientRect()
          const box = el.getBoundingClientRect()
          return range.getClientRects().length !== 1 || text.right > box.right + 1
        }),
        tableOverflow: [...document.querySelectorAll('.result-line .table-scroll')].some(
          (el) => el.scrollWidth > el.clientWidth + 1,
        ),
      }))
      assert.deepEqual(
        layout,
        { overflow: false, wrapped: false, tableOverflow: false },
        'Report at ' + width + 'px',
      )
    }
    await page.setViewportSize({ width: 320, height: 720 })
    await page.screenshot({ path: 'tmp/large-totals.png' })
    await scan(page)
    await tabTo(page, '#destination')
    await press('End')
    await press('Tab')
    await focused('.workload-picker button')
    await press('Enter')
    await focused('#workload-' + (maxLines - 1))
    await press('Tab')
    await press('Enter')
    await page.locator('.result-line').last().locator('table').waitFor()
    await press('Tab')
    await press('Space')
    await page.locator('.result-line').last().locator('.math').first().waitFor()
    await tabTo(page, '.link-again')
    await press('Enter')
    await focused('dialog .icon')
    await press('Tab')
    await focused('dialog input')
    await press('Tab')
    await focused('dialog .primary')
    // Capture the copy request without overwriting the machine's clipboard.
    let copied = ''
    await page.exposeFunction('recordCopy', (value: string) => {
      if (!copied) {
        copied = 'denied'
        throw new Error('Clipboard permission denied')
      }
      copied = value
    })
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: (window as Window & { recordCopy?: (value: string) => Promise<void> })
            .recordCopy,
        },
      })
    })
    await press('Enter')
    await focused('dialog input')
    const selected = await page
      .getByLabel('Public link')
      .evaluate((field: HTMLInputElement) =>
        field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0),
      )
    assert.equal(selected, url)
    await press('Tab')
    await press('Enter')
    await page.getByText('Link copied').waitFor()
    assert.equal(copied, url)
    await press('Escape')
    await focused('.link-again')
    console.log('Keyboard and narrow report checks passed')
  } finally {
    await context.close()
  }
}
