// Mobile/desktop overflow check WITH results showing. BASE=... node mobile.mjs
import { chromium, webkit } from 'playwright'
const BASE = process.env.BASE ?? 'https://standby-titan.vercel.app/'
const tabs = { link: ['Fake MetaMask','Airdrop claim'], message: ['Bank SMS','Fake support DM'], wallet: ['Unlimited approve','Permit2 signature'], file: ['Invoice.pdf.exe','Macro doc'] }
let bad = 0
for (const [n, bt] of [['chromium', chromium], ['webkit', webkit]]) for (const w of [360, 390, 768, 1280]) {
  const b = await bt.launch(); const c = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: n === 'chromium' && w < 500, hasTouch: w < 800 })
  const p = await c.newPage()
  for (const [t, btns] of Object.entries(tabs)) { await p.goto(BASE + '#/scan/' + t, { waitUntil: 'networkidle' })
    for (const bn of btns) { await p.getByRole('button', { name: bn, exact: true }).click({ force: true }); await p.waitForSelector('[data-policy-source]:not([data-policy-source="pending"])', { timeout: 30000 }); await p.waitForTimeout(300)
      const o = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
      if (o[0] > o[1] + 1) { bad++; console.log('OVERFLOW', n, w, t, bn, o) } } }
  await b.close() }
console.log('overflow cases:', bad)
