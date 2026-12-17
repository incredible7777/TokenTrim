import { chromium, type Page } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { mkdir } from 'node:fs/promises'
import { strict as assert } from 'node:assert'

const base = process.env.TEST_URL ?? 'http://127.0.0.1:3000'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: 'reduce',
})
const page = await context.newPage()
page.setDefaultTimeout(6000)
page.on('pageerror', (err) => console.error(err.message))
await mkdir('docs', { recursive: true })
await mkdir('tmp', { recursive: true })
const button = (name: string) => page.getByRole('button', { name, exact: true })
async function checkAccess(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  console.log(
    'Accessibility:',
    violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(' ')).join(', ')]),
  )
  assert.equal(violations.length, 0)
}
async function capture(name: string) {
  assert.equal((await page.locator('footer').innerText()).trim(), 'Methodology & privacy')
  await page.evaluate(() => document.fonts.ready)
  const folder = process.env.REFRESH_SCREENSHOTS === '1' ? 'docs' : 'tmp'
  await page.screenshot({ path: folder + '/' + name + '.png', fullPage: true })
  assert(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
}
try {
  await page.goto(base)
  await button('Calculate savings').waitFor()
  await capture('calculator')
  await checkAccess(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await capture('mobile')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await button('Calculate savings').click()
  await page.getByText('Cost savings report').waitFor()
  await capture('report')
  await checkAccess(page)
  const url = page.url()
  const card = await page.locator('meta[property="og:image"]').getAttribute('content')
  assert(card)
  const image = await page.request.get(base + new URL(card).pathname)
  assert.equal(image.headers()['content-type'], 'image/png')
  await import('node:fs/promises').then((fs) =>
    image.body().then((bytes) => fs.writeFile('tmp/card.png', bytes)),
  )
  await button('Share').click()
  assert.equal(await page.getByLabel('Public link').inputValue(), url)
  await page.keyboard.press('Escape')
  await button('Save report').click()
  await page.getByLabel('Email', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 375, height: 800 })
  await page.screenshot({ path: 'tmp/mobile-report.png', fullPage: true })
  assert(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
  await page.getByRole('switch').click()
  await page.waitForURL((x) => x.href !== url)
  await page.getByText('Cost savings report').waitFor()
  assert(await page.getByRole('switch').isChecked())
  await button('Edit workloads').click()
  await button('Duplicate workload 1').click()
  await page.getByLabel('Provider', { exact: true }).nth(1).selectOption('Mistral')
  await page.reload()
  assert.equal(await page.getByLabel('Provider', { exact: true }).nth(1).inputValue(), 'Mistral')
  await button('Remove workload 2').click()
  await button('Describe with AI').click()
  await button('Use sample text').click()
  await page.route('**/api/intake', (route) =>
    route.fulfill({ status: 503, json: { error: 'Intake unavailable.' } }),
  )
  await button('Extract workloads').click()
  await page.getByRole('alert').waitFor()
  await page.route('**/api/intake', (route) =>
    route.fulfill({
      json: {
        lines: [
          {
            model: 'gpt-4o',
            requests: 40000,
            input: 2000,
            output: 300,
            prefix: 60,
            batch: 0,
            quality: 'balanced',
            task: 'chat',
          },
          {
            model: 'gpt-4o',
            requests: 200000,
            input: 500,
            output: 25,
            prefix: 0,
            batch: 100,
            quality: 'balanced',
            task: 'extract',
          },
        ],
        inferred: [
          ['input', 'output', 'batch', 'prefix', 'quality'],
          ['input', 'output', 'quality', 'model', 'prefix', 'batch'],
        ],
      },
    }),
  )
  await button('Describe with AI').click()
  await button('Extract workloads').click()
  await button('Confirm workloads').waitFor()
  assert.equal(await page.locator('.amount').textContent(), '—')
  assert.equal(await page.locator('.workload').nth(0).locator('.inferred').count(), 5)
  assert.equal(await page.locator('.workload').nth(1).locator('.inferred').count(), 6)
  await page.reload()
  await button('Confirm workloads').waitFor()
  assert.equal(await page.locator('.amount').textContent(), '—')
  assert.deepEqual(
    await page
      .getByRole('slider', { name: 'Batch eligible' })
      .evaluateAll((nodes) => nodes.map((n) => (n as HTMLInputElement).value)),
    ['0', '100'],
  )
  await button('Confirm workloads').click()
  assert.match(await page.locator('.amount').innerText(), /620\.00/)
  await button('My reports').click()
  await page.locator('dialog a').first().waitFor()
  await page.keyboard.press('Escape')
  await button('Import CSV').click()
  await page.getByLabel('Upload usage CSV').setInputFiles({
    name: 'missing.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('model,requests,input_tokens,output_tokens\ngpt-4o,10,,10'),
  })
  await page.getByRole('alert').filter({ hasText: 'input_tokens on row 2' }).waitFor()
  assert.equal(await button('Import and review').count(), 0)
  await page.getByLabel('Upload usage CSV').setInputFiles({
    name: 'rounded.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'model,requests,input_tokens,output_tokens\ngpt-4o,1000000,100000000,1500000',
    ),
  })
  const preview = page.getByRole('region', { name: 'Usage preview' })
  await preview.getByText('$265.00', { exact: true }).waitFor()
  await preview.getByText(/Rounding to whole tokens.*\$270\.00/).waitFor()
  await page.getByLabel('Upload usage CSV').setInputFiles('public/usage-example.csv')
  await page.getByText('52,500 monthly requests').waitFor()
  await preview.getByText('$485.00', { exact: true }).waitFor()
  assert.equal(await preview.getByText(/Rounding to whole tokens/).count(), 0)
  await checkAccess(page)
  await page.screenshot({ path: 'tmp/import-preview.png' })
  await button('Cancel').click()
  assert.match(await page.locator('.amount').innerText(), /620\.00/)
  await button('Import CSV').click()
  await page.getByLabel('Upload usage CSV').setInputFiles('public/usage-example.csv')
  await button('Import and review').click()
  await button('Confirm workloads').waitFor()
  assert.equal(
    await page.getByLabel('Requests / month', { exact: true }).first().inputValue(),
    '50,000',
  )
  await button('Confirm workloads').click()
  assert.match(await page.locator('.amount').innerText(), /485\.00/)
  await button('Calculate savings').click()
  await page.getByText('Cost savings report').waitFor()
  assert.equal(await page.locator('.result-line').count(), 2)
  console.log('Browser flow passed')
} finally {
  await browser.close()
}
