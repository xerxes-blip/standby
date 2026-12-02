import { chromium } from 'playwright'
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await p.goto('http://localhost:4180/#/', { waitUntil: 'networkidle' }); await p.waitForTimeout(800)
await p.screenshot({ path: '../public/og.png' }); await b.close()
