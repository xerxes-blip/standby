// Fresh LIVE screenshots for the thread. node thread-shots.mjs  -> ../thread/NN.png
import { chromium } from 'playwright'
const BASE = 'https://standby-titan.vercel.app/'
const OUT = new URL('../thread/', import.meta.url).pathname
const b = await chromium.launch()
async function mk(vp, mobile = false) {
  const c = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile })
  const p = await c.newPage(); return p
}
const waitOnchain = (p) => p.waitForSelector('[data-policy-source="onchain"]', { timeout: 30000 }).then(() => p.waitForTimeout(900))
// overlay annotations: [selector-or-rect, label, labelPos]
async function annotate(p, items) {
  await p.evaluate((items) => {
    document.querySelectorAll('.ann').forEach((e) => e.remove())
    const mk = (r, label) => {
      const d = document.createElement('div'); d.className = 'ann'
      Object.assign(d.style, { position: 'absolute', left: r.x - 6 + 'px', top: r.y - 6 + 'px', width: r.w + 12 + 'px', height: r.h + 12 + 'px', border: '3px solid #000', borderRadius: '10px', boxShadow: '0 0 0 3px #fff', zIndex: 99999, pointerEvents: 'none' })
      const l = document.createElement('div'); l.textContent = label
      Object.assign(l.style, { position: 'absolute', left: '-3px', top: '-34px', background: '#000', color: '#fff', font: '600 15px/1 system-ui, sans-serif', padding: '8px 12px', borderRadius: '999px', whiteSpace: 'nowrap', boxShadow: '0 0 0 3px #fff' })
      d.appendChild(l); document.body.appendChild(d)
    }
    for (const it of items) {
      const el = document.querySelector(it.sel); if (!el) continue
      const r = el.getBoundingClientRect(); mk({ x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }, it.label)
    }
  }, items)
}
const rect = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height } }, sel)
async function shot(p, name, clip) { await p.screenshot({ path: OUT + name, fullPage: true, clip }); console.log('saved', name, JSON.stringify(clip)) }
async function scanShot(p, tab, sample, name, ann, h = 660) {
  await p.goto(BASE + '#/scan/' + tab, { waitUntil: 'networkidle' })
  await p.getByRole('button', { name: sample, exact: true }).click(); await waitOnchain(p)
  const tabs = await rect(p, '[role=tablist]'); const card = await rect(p, 'section[role=alert]')
  await annotate(p, ann)
  await shot(p, name, { x: 200, y: tabs.y - 24, width: 1200, height: Math.min(h, card.y + card.h - tabs.y + 24) })
}
const d = await mk({ width: 1600, height: 1000 })
// 01 hero
await d.goto(BASE, { waitUntil: 'networkidle' }); await d.waitForTimeout(500)
await shot(d, '01.png', { x: 160, y: 0, width: 1280, height: 760 })
// 02 what it does (grid)
const f = await rect(d, '#features-h'); await shot(d, '02.png', { x: 160, y: f.y - 40, width: 1280, height: 640 })
// 03 link danger
await scanShot(d, 'link', 'Airdrop claim', '03.png', [{ sel: '[data-testid=tapeout-badge]', label: 'checked by a public circuit on X Layer' }])
// 04 danger vs safe, cards side by side
const pair = []
for (const s of ['Homoglyph PayPal', 'Official Uniswap']) {
  await d.goto(BASE + '#/scan/link', { waitUntil: 'networkidle' }); await d.getByRole('button', { name: s, exact: true }).click(); await waitOnchain(d)
  const c = await rect(d, 'section[role=alert]'); const i = await rect(d, 'input')
  await d.screenshot({ path: `/tmp/pair-${pair.length}.png`, fullPage: true, clip: { x: 160, y: i.y - 90, width: 1200 - 0, height: 560 } }); pair.push(s)
}
// 05 message, 06 file, 07 wallet, 08 network
await scanShot(d, 'message', 'Fake support DM', '05.png', [{ sel: '[data-testid=tapeout-badge]', label: 'verdict re-checked by the circuit' }])
await scanShot(d, 'file', 'Invoice.pdf.exe', '06.png', [{ sel: '[data-testid=tapeout-badge]', label: 'verdict re-checked by the circuit' }])
await scanShot(d, 'wallet', 'Unlimited approve', '07.png', [{ sel: '[data-testid=tapeout-badge]', label: 'BLOCK, read from the chain' }], 760)
await d.evaluate(() => document.querySelectorAll('.ann').forEach((e) => e.remove())); await d.goto(BASE + '#/scan/network', { waitUntil: 'networkidle' }); await d.getByRole('button', { name: 'Check my connection' }).click(); await d.waitForTimeout(1500)
{ const t = await rect(d, '[role=tablist]'); const c = await rect(d, 'section[role=alert]'); await shot(d, '08.png', { x: 200, y: t.y - 24, width: 1200, height: Math.min(700, c.y + c.h - t.y + 24) }) }
// 09/10 tapeout page
await d.goto(BASE + '#/tapeout', { waitUntil: 'networkidle' }); await d.waitForTimeout(1500)
await shot(d, '09.png', { x: 160, y: 60, width: 1280, height: 720 })
const circ = await d.evaluate(() => { const leaf = (re) => [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && re.test(e.textContent)); const up = (e) => e.closest('section, [class*=card]') ?? e.parentElement; const r1 = up(leaf(/rules,? in plain words/i)).getBoundingClientRect(); const r2 = up(leaf(/^The circuit$/i)).getBoundingClientRect(); const top = Math.min(r1.top, r2.top) + scrollY; return { y: top, h: Math.max(r1.bottom, r2.bottom) + scrollY - top } })
await shot(d, '10.png', { x: 160, y: circ.y - 24, width: 1280, height: circ.h + 48 })
// 11 pricing
await d.goto(BASE + '#/', { waitUntil: 'networkidle' }); const pr2 = await rect(d, '#pricing'); await shot(d, '11.png', { x: 160, y: pr2.y + 20, width: 1280, height: 700 })
// 13 early access
const ea = await rect(d, '#early-access'); await shot(d, '13.png', { x: 160, y: ea.y + 40, width: 1280, height: 640 })
// 12 mobile wallet
const m = await mk({ width: 390, height: 844 }, true)
await m.goto(BASE + '#/scan/wallet', { waitUntil: 'networkidle' }); await m.getByRole('button', { name: 'Unlimited approve', exact: true }).click(); await waitOnchain(m)
const mc = await rect(m, 'section[role=alert]'); const mt = await rect(m, '[role=tablist]')
await annotate(m, [{ sel: '[data-testid=tapeout-badge]', label: 'BLOCK, read from the chain' }]); await shot(m, '12.png', { x: 0, y: mc.y - 24, width: 390, height: 800 })
await b.close()
