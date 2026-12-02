// STANDBY end-to-end QA. Usage: BASE=https://standby-titan.vercel.app/ node e2e.mjs
import { chromium, webkit } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'https://standby-titan.vercel.app/'
const AXE = fs.readFileSync(new URL('./node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const issues = []
const note = (sev, area, msg) => { issues.push({ sev, area, msg }); console.log(`[${sev}] ${area}: ${msg}`) }
const ROUTES = ['/', '/scan/link', '/scan/message', '/scan/file', '/scan/wallet', '/scan/network', '/scan/history', '/tapeout', '/admin']
const VOICE_MOCK = () => {
  window.__speech = { speak: 0, cancel: 0, texts: [] }
  const ss = { speak: (u) => { window.__speech.speak++; window.__speech.texts.push(u.text) }, cancel: () => { window.__speech.cancel++ }, getVoices: () => [], speaking: false, pending: false, paused: false, addEventListener() {}, removeEventListener() {} }
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true })
  if (!window.SpeechSynthesisUtterance) window.SpeechSynthesisUtterance = function (t) { this.text = t }
}
function attach(page, tag) {
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) note(m.type() === 'error' ? 'HIGH' : 'LOW', tag + ' console', m.text().slice(0, 200)) })
  page.on('pageerror', (e) => note('HIGH', tag + ' pageerror', String(e).slice(0, 300)))
  page.on('requestfailed', (r) => { if (!/rpc-blocked/.test(tag)) note('MED', tag + ' requestfailed', r.url().slice(0, 120) + ' ' + r.failure()?.errorText) })
  page.on('response', (r) => { if (r.status() >= 400) note('MED', tag + ' http', r.status() + ' ' + r.url().slice(0, 120)) })
}
const waitPolicy = (page, t = 30000) => page.waitForSelector('[data-policy-source]:not([data-policy-source="pending"])', { timeout: t })

async function sweep(browserType, name, viewport) {
  const browser = await browserType.launch()
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: viewport.width < 500 && name === 'chromium', hasTouch: viewport.width < 800 })
  await ctx.addInitScript(VOICE_MOCK)
  const page = await ctx.newPage()
  const tag = `${name}@${viewport.width}`
  attach(page, tag)
  for (const r of ROUTES) {
    await page.goto(BASE + '#' + r, { waitUntil: 'networkidle' })
    const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h1: document.querySelector('h1')?.textContent }))
    if (ov.sw > ov.cw + 1) {
      const culprits = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && getComputedStyle(e).position !== 'fixed').slice(0, 4).map((e) => e.tagName + '.' + String(e.className).slice(0, 60)))
      note('MED', tag + ' overflow', `${r} scrollWidth ${ov.sw} > ${ov.cw}: ${culprits.join(' | ')}`)
    }
    if (!ov.h1) note('LOW', tag + ' a11y', `${r} has no h1`)
    await page.screenshot({ path: `out/${tag}${r.replace(/\//g, '_') || '_home'}.png`, fullPage: true })
  }
  // examples on each tab
  const tabs = { link: ['Fake MetaMask', 'Homoglyph PayPal', 'Airdrop claim', 'Official Uniswap'], message: ['Bank SMS', 'Fake support DM', 'OTP trick', 'Normal'], wallet: ['Unlimited approve', 'Approve all NFTs', 'Permit2 signature', 'Normal swap approval'], file: ['Invoice.pdf.exe', 'Fake PDF', 'Macro doc', 'Normal PDF'] }
  const res = {}
  for (const [t, btns] of Object.entries(tabs)) {
    await page.goto(BASE + '#/scan/' + t, { waitUntil: 'networkidle' })
    for (const b of btns) {
      await page.getByRole('button', { name: b, exact: true }).click()
      await page.waitForTimeout(150)
      await waitPolicy(page)
      const card = page.locator('section[role=alert]')
      res[`${t}/${b}`] = await card.evaluate((e) => [e.dataset.verdict, e.dataset.policy, e.dataset.policySource, e.querySelector('[data-testid=tapeout-badge]')?.textContent].join(' | '))
    }
  }
  await page.goto(BASE + '#/scan/network', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Check my connection' }).click()
  await waitPolicy(page)
  res['network'] = await page.locator('section[role=alert]').getAttribute('data-verdict')
  await page.goto(BASE + '#/scan/history', { waitUntil: 'networkidle' })
  res['historyRows'] = await page.locator('main li').count()
  const sp = await page.evaluate(() => window.__speech)
  res['speech'] = `${sp.speak} speaks / ${sp.cancel} cancels`
  await browser.close()
  return res
}

async function deep(browserType, name) {
  const browser = await browserType.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  await ctx.addInitScript(VOICE_MOCK)
  const page = await ctx.newPage()
  const tag = name + ' deep'
  attach(page, tag)
  // deep link reload + back/forward
  await page.goto(BASE + '#/scan/wallet', { waitUntil: 'networkidle' })
  await page.reload({ waitUntil: 'networkidle' })
  if (!(await page.getByRole('heading', { name: /wallet request/i }).count())) note('HIGH', tag, 'reload on #/scan/wallet lost the tab')
  await page.goto(BASE + '#/scan/nope', { waitUntil: 'networkidle' })
  const nopeTab = await page.locator('[role=tab][aria-selected=true]').textContent().catch(() => null)
  console.log('unknown tab ->', nopeTab, page.url())
  await page.goto(BASE + '#/definitely-not-here', { waitUntil: 'networkidle' })
  await page.waitForTimeout(300); console.log('unknown route ->', page.url(), await page.locator('h1').first().textContent())
  const r404 = await page.request.get(BASE + 'some/missing/path')
  console.log('server 404 path status', r404.status())
  await page.goto(BASE + '#/scan/link'); await page.goto(BASE + '#/tapeout'); await page.goBack(); await page.waitForTimeout(300)
  if (!page.url().includes('/scan/link')) note('MED', tag, 'back did not return to /scan/link: ' + page.url())
  await page.goForward(); await page.waitForTimeout(300)
  if (!page.url().includes('/tapeout')) note('MED', tag, 'forward failed ' + page.url())
  // skip link
  await page.goto(BASE + '#/scan/message', { waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  const focused = await page.evaluate(() => document.activeElement?.textContent)
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log('skip link focused:', focused, '-> url after Enter', page.url())
  if (!page.url().includes('/scan/message')) note('MED', tag, 'Skip-to-content link navigates away (HashRouter): ' + page.url())
  // nav pricing twice
  await page.goto(BASE + '#/', { waitUntil: 'networkidle' })
  // XSS
  await page.goto(BASE + '#/scan/message', { waitUntil: 'networkidle' })
  const xss = ['<img src=x onerror="window.__xss=1">', '"><svg onload=window.__xss=1>', 'javascript:window.__xss=1', '<script>window.__xss=1</script> https://evil.xyz/<img src=x onerror=window.__xss=1>']
  for (const x of xss) { await page.fill('#msg', x); await page.getByRole('button', { name: 'Scan message' }).click(); await waitPolicy(page) }
  await page.goto(BASE + '#/scan/link'); for (const x of xss) { await page.fill('#url', x); await page.press('#url', 'Enter'); await page.waitForTimeout(200) }
  await page.goto(BASE + '#/scan/wallet'); for (const x of xss) { await page.fill('#req', x); await page.fill('#dapp', x); await page.getByRole('button', { name: 'Check request' }).click(); await page.waitForTimeout(200) }
  await page.goto(BASE + '#/scan/file')
  await page.setInputFiles('input[type=file]', { name: '<img src=x onerror=window.__xss=1>.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
  await page.waitForTimeout(500)
  await page.goto(BASE + '#/scan/history', { waitUntil: 'networkidle' }); await page.waitForTimeout(300)
  if (await page.evaluate(() => window.__xss)) note('CRIT', tag, 'XSS executed')
  // files: 0-byte, no ext, RTL, many
  await page.goto(BASE + '#/scan/file')
  for (const f of [{ name: 'empty.txt', buffer: Buffer.alloc(0) }, { name: 'noext', buffer: Buffer.from('MZ\x90\x00') }, { name: 'invoice\u202Efdp.exe', buffer: Buffer.from('MZ') }, { name: 'شهادة.pdf', buffer: Buffer.from('%PDF-1.4') }]) {
    await page.setInputFiles('input[type=file]', { ...f, mimeType: 'application/octet-stream' }); await waitPolicy(page)
    console.log('file', JSON.stringify(f.name), await page.locator('section[role=alert]').getAttribute('data-verdict'))
  }
  await page.evaluate(() => { const dt = new DataTransfer(); for (let i = 0; i < 20; i++) dt.items.add(new File(['hi'], `f${i}.txt`)); document.querySelector('[role=button][tabindex="0"]').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })) })
  await page.waitForTimeout(500)
  // big file ~ 200MB via drop of a synthetic File in-page
  const t0 = Date.now()
  const big = await page.evaluate(async () => {
    const blob = new Blob([new Uint8Array(1024 * 1024)]); const parts = Array(200).fill(blob)
    const file = new File(parts, 'huge-video.mp4')
    const dt = new DataTransfer(); dt.items.add(file)
    const zone = document.querySelector('[role=button][tabindex="0"]')
    zone.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
    return file.size
  }).catch((e) => 'ERR ' + e)
  await waitPolicy(page, 60000).catch(() => note('MED', tag, '200MB file never produced a result'))
  console.log('200MB file', big, 'took', Date.now() - t0, 'ms', await page.locator('section[role=alert]').getAttribute('data-verdict').catch(() => null))
  // localStorage corruption
  for (const bad of ['{"a":1}', '[null]', 'not json', '[{"id":"1"}]', '"str"', '[{"id":"x","at":"nope","kind":"link","input":null,"verdict":"weird","score":5,"summary":null}]', JSON.stringify(Array(5000).fill({ id: 'a', at: 1, kind: 'link', input: 'x'.repeat(200), verdict: 'safe', score: 0, summary: 'Looks safe' }))]) {
    await page.goto(BASE + '#/', { waitUntil: 'networkidle' })
    await page.evaluate((b) => { localStorage.setItem('standby.history.v1', b); localStorage.setItem('standby.waitlist.v1', b); localStorage.setItem('standby.voice.v1', b) }, bad)
    let errs = 0; const h = () => errs++; page.on('pageerror', h)
    for (const r of ['/scan/history', '/admin', '/scan/link']) { await page.goto(BASE + '#' + r, { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' }) }
    await page.fill('#url', 'google.com'); await page.press('#url', 'Enter'); await page.waitForTimeout(300)
    const blank = await page.evaluate(() => document.getElementById('root')?.children.length === 0)
    page.off('pageerror', h)
    if (errs || blank) note('HIGH', tag + ' storage', `corrupt localStorage ${bad.slice(0, 40)} -> ${errs} page errors, blank=${blank}`)
  }
  await page.evaluate(() => localStorage.clear())
  await page.goto(BASE + '#/', { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' })
  // seed redaction in history
  await page.goto(BASE + '#/scan/wallet', { waitUntil: 'networkidle' })
  await page.fill('#req', 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'); await page.getByRole('button', { name: 'Check request' }).click(); await waitPolicy(page)
  await page.fill('#req', '0x' + 'ab'.repeat(32)); await page.getByRole('button', { name: 'Check request' }).click(); await waitPolicy(page)
  const hist = await page.evaluate(() => localStorage.getItem('standby.history.v1'))
  if (/abandon|abababab/.test(hist)) note('CRIT', tag, 'secret stored in history: ' + hist.slice(0, 200))
  // clear history
  await page.goto(BASE + '#/scan/history', { waitUntil: 'networkidle' })
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Clear' }).click(); await page.waitForTimeout(200)
  if (await page.locator('main li').count()) note('MED', tag, 'clear history did not clear')
  // voice off -> no speech; rapid scans
  await page.goto(BASE + '#/scan/link', { waitUntil: 'networkidle' })
  await page.evaluate(() => { window.__speech.speak = 0; window.__speech.cancel = 0 })
  const vb = page.getByRole('button', { name: /Voice alerts/ })
  if ((await vb.getAttribute('aria-pressed')) === 'true') await vb.click()
  await page.getByRole('button', { name: 'Fake MetaMask' }).click(); await waitPolicy(page); await page.waitForTimeout(400)
  if ((await page.evaluate(() => window.__speech.speak)) > 0) note('HIGH', tag, 'spoke while voice off')
  await vb.click()
  await page.evaluate(() => { window.__speech.speak = 0; window.__speech.cancel = 0 })
  for (let i = 0; i < 8; i++) { await page.getByRole('button', { name: ['Fake MetaMask', 'Official Uniswap'][i % 2] }).click() }
  await waitPolicy(page); await page.waitForTimeout(800)
  const s = await page.evaluate(() => window.__speech)
  console.log('rapid scans speech:', s.speak, 'speaks', s.cancel, 'cancels', 'last:', s.texts.at(-1))
  if (s.speak > s.cancel) note('MED', tag, 'speech not cancelled before each speak')
  const fin = await page.locator('section[role=alert]').evaluate((e) => [e.dataset.verdict, e.dataset.policy, e.querySelector('p.text-lg')?.textContent])
  console.log('after rapid scans final card:', fin)
  if (fin[0] !== 'safe') note('HIGH', tag, 'race: final card does not match last scan (Official Uniswap): ' + fin)
  // admin CSV
  await page.goto(BASE + '#/', { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.setItem('standby.waitlist.v1', JSON.stringify([{ id: '1', at: Date.now(), email: '=HYPERLINK("http://evil","x")@a.co', group: 'banking', threats: ['Phishing links', '+cmd'], threatsOther: '-2+3', currentProtection: '@SUM(1)', wish: 'line1\r\nline2, "q"' }])))
  await page.goto(BASE + '#/admin', { waitUntil: 'networkidle' })
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.getByRole('button', { name: /Export CSV/ }).click()])
  if (!dl) note('MED', tag, 'CSV export produced no download')
  else { const p = await dl.path(); const csv = fs.readFileSync(p, 'utf8'); console.log('CSV:\n' + csv); if (/(^|,)"?[=+\-@]/m.test(csv.split('\n').slice(1).join('\n'))) note('MED', tag, 'CSV injection: formula-leading cells not neutralised') }
  await page.evaluate(() => localStorage.clear())
  // survey
  await page.goto(BASE + '#/?s=early-access', { waitUntil: 'networkidle' })
  await page.fill('#email', '  me@example.com  ')
  await page.locator('form button[type=submit]').click(); await page.waitForTimeout(200)
  console.log('survey with spaces+no group error:', await page.locator('form [role=alert], form .text-danger').first().textContent().catch(() => 'none'))
  await browser.close()
}

async function rpcFail(browserType, name, mode) {
  const browser = await browserType.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  await ctx.addInitScript(VOICE_MOCK)
  await ctx.route((u) => u.hostname === 'rpc.xlayer.tech', async (route) => {
    if (mode === 'abort') return route.abort()
    const id = JSON.parse(route.request().postData() || '{}').id ?? 1
    if (mode === 'garbage') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ jsonrpc: '2.0', id, result: '0x' }) })
    if (mode === 'lying') {
      const resp = await route.fetch(); const j = await resp.json()
      if (typeof j.result === 'string') j.result = j.result.replace(/^(0x0{62}200{63}1)([0-9a-f]{2})(0{62})$/i, '$100$3') // eval() -> 0x00 (SAFE)
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) })
    }
    // hang: never answer
  })
  const page = await ctx.newPage()
  attach(page, name + ' rpc-blocked-' + mode)
  await page.goto(BASE + '#/scan/wallet', { waitUntil: 'domcontentloaded' })
  const t0 = Date.now()
  await page.getByRole('button', { name: 'Unlimited approve' }).click()
  await waitPolicy(page, 60000).catch(() => null)
  const st = await page.locator('section[role=alert]').evaluate((e) => [e.dataset.policySource, e.dataset.policy, e.querySelector('[data-testid=tapeout-badge]')?.textContent, e.querySelector('[data-testid=tapeout-badge]')?.getAttribute('title')])
  const ms = Date.now() - t0
  console.log(`RPC ${mode}: ${st} after ${ms} ms`)
  if (st[0] === 'onchain') note('CRIT', 'rpc ' + mode, 'shows Verified on-chain while RPC is ' + mode)
  if (st[1] !== 'block') note('CRIT', 'rpc ' + mode, 'policy verdict wrong: ' + st[1])
  if (ms > 8000) note('MED', 'rpc ' + mode, `policy verdict (and voice alert) delayed ${ms} ms when RPC is ${mode}`)
  await page.goto(BASE + '#/tapeout', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(500)
  await browser.close()
}

async function axe(BASEURL) {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, bypassCSP: true })
  for (const r of ROUTES) {
    await page.goto(BASEURL + '#' + r, { waitUntil: 'networkidle' })
    const demo = { '/scan/link': ['Fake MetaMask', 'Official Uniswap'], '/scan/message': ['Bank SMS', 'Normal'], '/scan/wallet': ['Unlimited approve', 'Normal swap approval'], '/scan/file': ['Fake PDF', 'Normal PDF'] }[r]
    for (const d of demo ?? []) {
      await page.getByRole('button', { name: d, exact: true }).click(); await waitPolicy(page); await page.waitForTimeout(900)
      await page.addScriptTag({ content: AXE })
      const o = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => `${v.impact} ${v.id}: ${v.nodes[0].target.join(' ')} :: ${v.nodes[0].any[0]?.message ?? ''}`))
      for (const x of o) note('MED', `axe ${r} [${d}]`, x)
    }
    await page.waitForTimeout(900)
    await page.addScriptTag({ content: AXE })
    const out = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')} :: ${v.nodes[0].any[0]?.message ?? ''}`))
    for (const o of out) note(o.startsWith('critical') || o.startsWith('serious') ? 'MED' : 'LOW', 'axe ' + r, o)
  }
  // keyboard: tab through scan page
  await page.goto(BASEURL + '#/scan/link', { waitUntil: 'networkidle' })
  const seq = []
  for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(() => { const a = document.activeElement; const s = getComputedStyle(a); return `${a.tagName}:${(a.textContent || a.getAttribute('aria-label') || a.id || '').trim().slice(0, 18)}${s.outlineStyle === 'none' && s.boxShadow === 'none' ? '[NOFOCUSRING]' : ''}` })) }
  console.log('tab order:', seq.join(' > '))
  await browser.close()
}

const which = process.argv[2] ?? 'all'
if (which === 'all' || which === 'sweep') {
  for (const [bt, n] of [[chromium, 'chromium'], [webkit, 'webkit']]) for (const vp of [{ width: 1280, height: 800 }, { width: 375, height: 740 }, { width: 390, height: 844 }, { width: 768, height: 1024 }]) {
    const r = await sweep(bt, n, vp); console.log(n, vp.width, JSON.stringify(r, null, 0))
  }
}
if (which === 'all' || which === 'deep') { await deep(chromium, 'chromium'); await deep(webkit, 'webkit') }
if (which === 'all' || which === 'rpc') { for (const m of ['abort', 'garbage', 'lying', 'hang']) await rpcFail(chromium, 'chromium', m) }
if (which === 'all' || which === 'axe') await axe(BASE)
fs.writeFileSync('out/issues.json', JSON.stringify(issues, null, 1))
console.log('\nTOTAL issues', issues.length)
