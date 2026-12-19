// Renders resources/*.svg to PNG (for `npx @capacitor/assets generate --android`).
// Usage: node scripts/render-assets.mjs   (needs a Chromium that Playwright can launch)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const dir = new URL('../resources/', import.meta.url).pathname
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
const page = await browser.newPage()
for (const f of readdirSync(dir).filter((f) => f.endsWith('.svg'))) {
  const svg = readFileSync(join(dir, f), 'utf8')
  const [, w, h] = /width="(\d+)" height="(\d+)"/.exec(svg)
  await page.setViewportSize({ width: +w, height: +h })
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`)
  writeFileSync(join(dir, f.replace('.svg', '.png')), await page.locator('svg').screenshot({ omitBackground: true }))
  console.log('rendered', f)
}
await browser.close()
