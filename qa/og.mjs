import { chromium } from 'playwright'
const html = `<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#0b0b0a;color:#fafaf8;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,"Noto Sans","Helvetica Neue",Arial,sans-serif;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}
.grid{position:absolute;inset:0;background-image:linear-gradient(to right,#ffffff12 1px,transparent 1px),linear-gradient(to bottom,#ffffff12 1px,transparent 1px);background-size:64px 64px;-webkit-mask-image:linear-gradient(to bottom,#000,transparent 95%)}
.row{display:flex;align-items:center;gap:18px;position:relative}.brand{font-size:30px;font-weight:700;letter-spacing:.2em}
h1{font-size:92px;line-height:1;letter-spacing:-.04em;font-weight:700;position:relative;max-width:1000px}h1 span{color:#a8a8a2}
.pills{display:flex;gap:14px;position:relative;align-items:center}.p{font-size:24px;font-weight:700;padding:10px 20px;border-radius:999px;border:2px solid}
.safe{color:#4ade80;border-color:#4ade80}.warn{color:#fbbf24;border-color:#fbbf24}.dang{color:#ff6b6b;border-color:#ff6b6b}
.ver{background:#fff;color:#0b0b0a;border-color:#fff;margin-left:auto}
</style><div class=grid></div>
<div class=row><svg width=56 height=56 viewBox="0 0 64 64" fill=none stroke=#fff><path d="M32 6 11 14.5v15C11 43 20 53.5 32 57c12-3.5 21-14 21-27.5v-15L32 6Z" stroke-width=4 stroke-linejoin=round /><path d="M32 21v11" stroke-width=4.5 stroke-linecap=round /><path d="M24.3 26.5a11 11 0 1 0 15.4 0" stroke-width=4.5 stroke-linecap=round /></svg><div class=brand>STANDBY</div></div>
<h1>Stay safe online <span>without becoming a security expert.</span></h1>
<div class=pills><div class="p safe">SAFE</div><div class="p warn">WARN</div><div class="p dang">BLOCK</div><div class="p ver">Verified on TapeOut / X Layer</div></div>`
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.setContent(html); await p.screenshot({ path: '../public/og.png' }); await b.close()
