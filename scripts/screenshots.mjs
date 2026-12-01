// Headless screenshots of the landing page and each scanner tab with a result.
// Usage: npm run build && npm run preview (in another terminal) && npm run screenshots
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
const OUT = new URL('../screenshots-review/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
await ctx.addInitScript(() => localStorage.setItem('standby.voice.v1', 'false'))
const page = await ctx.newPage()
const go = async (hash) => { await page.goto(BASE + '#' + hash); await page.waitForLoadState('networkidle') }
const shot = async (name, full = false) => { await page.waitForTimeout(500); await page.screenshot({ path: OUT + name, fullPage: full }); console.log('saved', name) }

await go('/')
await shot('01-landing-hero.png')
await shot('02-landing-full.png', true)

await go('/scan/link')
await page.getByRole('button', { name: 'Fake MetaMask' }).click()
await shot('03-scan-link-danger.png', true)
await page.getByRole('button', { name: 'Official Uniswap' }).click()
await shot('04-scan-link-safe.png', true)

await go('/scan/message')
await page.getByRole('button', { name: 'Bank SMS' }).click()
await shot('05-scan-message.png', true)

await go('/scan/file')
await page.getByRole('button', { name: 'Invoice.pdf.exe' }).click()
await page.waitForSelector('[data-verdict]')
await shot('06-scan-file.png', true)

await go('/scan/wallet')
await page.getByRole('button', { name: 'Unlimited approve' }).click()
await shot('07-scan-wallet.png', true)

await go('/scan/network')
for (const [q, a] of [['Is this public Wi-Fi', 'Yes'], ['Did it connect without any password', 'Yes'], ['Are you about to use banking', 'Yes'], ['Is a trusted VPN', 'No']]) {
  await page.getByRole('group', { name: new RegExp(q) }).getByRole('button', { name: a }).click()
}
await page.getByRole('button', { name: 'Check my connection' }).click()
await shot('08-scan-network.png', true)

await go('/scan/history')
await shot('09-activity-history.png', true)

// Survey + admin
await go('/?s=early-access')
await page.fill('#email', 'demo@standby.app')
await page.getByText('Digital assets', { exact: true }).click()
await page.getByRole('button', { name: 'Fake airdrop / wallet drainer' }).click()
await page.getByRole('button', { name: 'Scam SMS / DMs' }).click()
await page.fill('#wish', 'Warn me before I sign a wallet approval on a fake site')
await page.getByRole('button', { name: 'Join early access' }).click()
await shot('10-survey-done.png')
await go('/admin')
await shot('11-admin-research.png', true)

// Mobile
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true })
await m.addInitScript(() => localStorage.setItem('standby.voice.v1', 'false'))
const mp = await m.newPage()
await mp.goto(BASE + '#/')
await mp.waitForTimeout(600)
await mp.screenshot({ path: OUT + '12-mobile-landing.png' })
await mp.goto(BASE + '#/scan/message')
await mp.getByRole('button', { name: 'Fake support DM' }).click()
await mp.waitForTimeout(600)
await mp.screenshot({ path: OUT + '13-mobile-message.png', fullPage: true })
console.log('saved mobile shots')

await browser.close()
