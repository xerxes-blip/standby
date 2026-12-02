import { chromium } from 'playwright'
import fs from 'node:fs'
const rows = JSON.parse(fs.readFileSync('out/corpus-engine.json'))
const pick = rows.filter((_, i) => i % 6 === 0 || /okx|tapeout|oklink|google|github|claim|javascript|data:|xn--/.test(_.input)).slice(0, 70)
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } })
const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto('https://standby-titan.vercel.app/#/scan/link', { waitUntil: 'networkidle' })
let mism = 0, n = 0
for (const r of pick) {
  if (!r.input.trim() ) continue
  const box = p.locator('input[type=text], input:not([type]), textarea').first()
  await box.fill(r.input); await p.getByRole('button', { name: /^check/i }).first().click().catch(async () => box.press('Enter'))
  await p.waitForSelector('[data-policy-source]:not([data-policy-source="pending"])', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(150)
  const ui = await p.locator('section[role=alert]').first().evaluate((e) => [e.dataset.verdict, e.dataset.policySource, !!e.querySelector('[data-testid=tapeout-badge]')]).catch(() => ['none'])
  n++; if (ui[0] !== r.verdict) { mism++; console.log('UI!=engine', r.input.slice(0, 60), ui, r.verdict) }
}
console.log('ui checked', n, 'mismatch', mism, 'errors', errs.length, errs.slice(0, 3)); await b.close()
