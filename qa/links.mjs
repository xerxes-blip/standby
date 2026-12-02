import { chromium } from 'playwright'
const BASE='https://standby-titan.vercel.app/'
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1280,height:900}})
const set=new Map()
const grab=async(where)=>{ for(const h of await p.evaluate(()=>[...document.querySelectorAll('a[href]')].map(a=>[a.href,a.target,a.rel,a.textContent.trim().slice(0,40)])) ) if(!/^https:\/\/standby-titan\.vercel\.app\//.test(h[0])) set.set(h[0],[where,h[1],h[2],h[3]]) }
for(const r of ['#/','#/scan/link','#/scan/wallet','#/tapeout','#/admin','?s=pricing','?s=early-access']){ await p.goto(BASE+(r.startsWith('?')?r:r),{waitUntil:'networkidle'}); await grab(r) }
await p.goto(BASE+'#/scan/wallet',{waitUntil:'networkidle'}); await p.getByRole('button',{name:'Unlimited approve',exact:true}).click(); await p.waitForSelector('[data-policy-source="onchain"]'); await grab('wallet result')
await p.goto(BASE+'#/scan/link',{waitUntil:'networkidle'}); await p.getByRole('button',{name:'Fake MetaMask',exact:true}).click(); await p.waitForSelector('[data-policy-source="onchain"]'); await grab('link result')
await b.close()
import fs from 'node:fs'; fs.writeFileSync('out/outbound.json',JSON.stringify([...set]))
console.log(set.size)
