import { chromium } from 'playwright'
const BASE='https://standby-titan.vercel.app/'
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:2});const p=await c.newPage()
let i=0
for(const s of ['Homoglyph PayPal','Official Uniswap']){await p.goto(BASE+'#/scan/link',{waitUntil:'networkidle'});await p.getByRole('button',{name:s,exact:true}).click();await p.waitForSelector('[data-policy-source="onchain"]');await p.waitForTimeout(900)
const r=await p.evaluate(()=>{const e=document.querySelector('section[role=alert]').getBoundingClientRect();return {x:e.x,y:e.y+scrollY,w:e.width}})
const inp=await p.evaluate(()=>document.querySelector('input').value)
await p.screenshot({path:`/tmp/c${i++}.png`,fullPage:true,clip:{x:r.x,y:r.y,width:r.w,height:400}});console.log(s,inp)}
await b.close()
