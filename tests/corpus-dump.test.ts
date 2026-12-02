import { it } from 'vitest'
import fs from 'node:fs'
import { checkLink } from '../src/engine'
import { CORPUS } from '../qa/linkcorpus/corpus.mjs'
it.skipIf(!process.env.CORPUS)('corpus dump (CORPUS=1)', () => {
  const rows = (CORPUS as [string, string][]).map(([input, expected]) => {
    try { const r = checkLink(input); return { input, expected, verdict: r.verdict, score: r.score, ids: r.findings.map((f) => f.id).join(',') } }
    catch (e) { return { input, expected, verdict: 'CRASH', score: 0, ids: String(e) } }
  })
  fs.writeFileSync('qa/out/corpus-engine.json', JSON.stringify(rows, null, 1))
})
