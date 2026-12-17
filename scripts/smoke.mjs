import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

await mkdir('qa-screenshots', { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

try {
  const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  // 1. Overview & Guided Tour
  await page.goto(base)
  await page.getByRole('heading', { name: 'Billing at a glance' }).waitFor()
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'qa-screenshots/01-overview-desktop.png', fullPage: true })

  await page.getByRole('button', { name: 'Guided demo', exact: true }).click()
  await page.getByLabel('Guided demo walkthrough').waitFor()
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'qa-screenshots/02-guided-tour-desktop.png' })
  await page.getByRole('button', { name: 'Close guided tour' }).click()

  // 1b. Quick Command Palette (Ctrl+K)
  await page.getByRole('button', { name: 'Open quick jump command palette' }).click()
  await page.getByRole('dialog', { name: 'Quick command palette' }).waitFor()
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'qa-screenshots/02b-command-palette-desktop.png' })
  await page.keyboard.press('Escape')

  // 2. Document Creation Studio with Template Switcher & Temp LocalStorage Signature
  await page.getByRole('button', { name: 'New invoice', exact: true }).last().click()
  await page.getByLabel('Description', { exact: true }).fill('Enterprise design system sprint')
  await page.getByLabel('Rate (GHS)', { exact: true }).fill('200')
  await page.getByRole('button', { name: 'Add temp signature' }).click()
  await page.getByRole('tab', { name: 'Type' }).click()
  await page.getByLabel('Signature text').fill('Ama Mensah')
  await page.getByLabel('Signer name').fill('Ama Mensah')
  await page.getByLabel('Title / role (optional)').fill('Managing Partner')
  await page.getByRole('button', { name: 'Save temp signature' }).click()
  await page.locator('.paper-signature').waitFor()
  const storedSig = await page.evaluate(() => localStorage.getItem('ledgerwise-temp-signature'))
  assert.ok(storedSig && storedSig.includes('Ama Mensah'), 'Temp signature should be saved in localStorage')
  await page.getByRole('radio', { name: /Editorial/i }).click()
  await page.screenshot({ path: 'qa-screenshots/03-studio-editorial-desktop.png', fullPage: true })
  await page.getByRole('radio', { name: /Executive/i }).click()
  await page.getByRole('button', { name: 'Save & issue' }).click()

  // 3. Partial Payment, Credit Note, Invoice PDF, Receipt PDF & Credit Note PDF
  await page.getByRole('button', { name: 'Record payment' }).click()
  await page.getByLabel('Amount (GHS)', { exact: true }).fill('100')
  await page.getByRole('button', { name: 'Save payment' }).click()
  await page.locator('.paper-due strong').getByText(/100/).waitFor()

  await page.getByRole('button', { name: 'Credit note', exact: true }).click()
  await page.getByLabel('Amount (GHS)', { exact: true }).fill('100')
  await page.getByLabel('Credit reason').fill('Demo service adjustment')
  await page.getByRole('button', { name: 'Issue credit' }).click()
  await page.locator('.paper-due strong').getByText(/0\.00/).waitFor()
  await page.screenshot({ path: 'qa-screenshots/04-invoice-drawer-desktop.png' })

  const invDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  assert.match((await invDownload).suggestedFilename(), /\.pdf$/)

  const receiptDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Receipt PDF' }).first().click()
  assert.match((await receiptDownload).suggestedFilename(), /^RCT-.*\.pdf$/)

  const creditDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Credit PDF' }).first().click()
  assert.match((await creditDownload).suggestedFilename(), /^CN-.*\.pdf$/)

  // 4. Standalone Branded Client Portal (Document View + Account Overview)
  await page.getByRole('button', { name: 'Client view' }).click()
  await page.locator('.portal-doc .paper').waitFor()
  await page.screenshot({ path: 'qa-screenshots/05-portal-doc-desktop.png', fullPage: true })

  await page.getByRole('button', { name: /All documents/i }).click()
  await page.getByRole('heading', { name: /Welcome,/ }).waitFor()
  await page.screenshot({ path: 'qa-screenshots/06-portal-home-desktop.png', fullPage: true })

  await page.getByRole('button', { name: 'Return to workspace' }).click()

  // 5. Quote issue -> accept -> convert once
  await page.getByRole('button', { name: 'Quotes', exact: true }).click()
  await page.getByRole('button', { name: 'New quote' }).click()
  await page.getByLabel('Description', { exact: true }).fill('Smoke proposal')
  await page.getByLabel('Rate (GHS)', { exact: true }).fill('120')
  await page.getByRole('button', { name: 'Save & issue' }).click()
  await page.getByRole('button', { name: 'Mark accepted' }).click()
  await page.getByRole('button', { name: 'Convert to invoice' }).click()
  await page.getByRole('heading', { name: /Edit invoice/ }).waitFor()

  // 6. Capture key pages (Payments, Reports, Settings)
  await page.goto(base + '/payments')
  await page.getByRole('heading', { name: 'Payments' }).waitFor()
  await page.screenshot({ path: 'qa-screenshots/07-payments-desktop.png', fullPage: true })

  await page.goto(base + '/reports')
  await page.getByRole('heading', { name: 'Reports' }).waitFor()
  await page.waitForTimeout(550)
  await page.screenshot({ path: 'qa-screenshots/08-reports-desktop.png', fullPage: true })

  await page.goto(base + '/settings')
  await page.getByRole('heading', { name: 'Settings' }).waitFor()
  await page.screenshot({ path: 'qa-screenshots/09-settings-desktop.png', fullPage: true })

  // 7. Responsive overflow verification across 10 routes × 4 viewports
  const routes = [
    '/',
    '/invoices',
    '/quotes',
    '/clients',
    '/payments',
    '/expenses',
    '/recurring',
    '/reports',
    '/settings',
    '/portal/client-1',
  ]

  for (const width of [1440, 1280, 820, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of routes) {
      await page.goto(base + route)
      await page.locator('h1').waitFor()
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
      assert.equal(fits, true, `Horizontal overflow on ${route} @ ${width}px`)
    }
    if (width === 820) {
      await page.goto(base)
      await page.screenshot({ path: 'qa-screenshots/10-overview-tablet-820.png', fullPage: true })
    }
  }

  // 8. Mobile 390px visual checks (Overview, Portal, Studio Editor & Live Preview)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(base)
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'qa-screenshots/11-overview-mobile-390.png', fullPage: true })

  await page.goto(base + '/portal/client-1')
  await page.screenshot({ path: 'qa-screenshots/12-portal-mobile-390.png', fullPage: true })

  await page.goto(base)
  await page.getByRole('button', { name: 'New invoice', exact: true }).last().click()
  await page.getByRole('heading', { name: 'New invoice' }).waitFor()
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
    'Mobile studio editor overflow',
  )
  await page.screenshot({ path: 'qa-screenshots/13-studio-mobile-390.png', fullPage: true })

  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.locator('.paper').waitFor()
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
    'Mobile studio preview overflow',
  )
  await page.screenshot({ path: 'qa-screenshots/14-studio-preview-mobile-390.png', fullPage: true })

  assert.deepEqual(errors, [], `Uncaught page errors: ${errors.join('; ')}`)
  console.log(
    'Browser QA passed: guided tour, multi-template studio, invoice/receipt/credit PDFs, client portal, quote conversion, and 10 routes × 4 viewports with 0 overflow and 0 errors.',
  )
} finally {
  await browser.close()
}
