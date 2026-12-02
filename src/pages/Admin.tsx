import { Download, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { clearWaitlist, getWaitlist, waitlistCsv } from '../lib/storage'

const GROUP_LABEL: Record<string, string> = { everyday: 'Everyday phone user', banking: 'Banking & payments', 'digital-assets': 'Digital assets' }

export default function Admin() {
  const [rows, setRows] = useState(getWaitlist())
  const byGroup = rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.group]: (m[r.group] ?? 0) + 1 }), {})
  const threatCounts = rows.flatMap((r) => r.threats).reduce<Record<string, number>>((m, t) => ({ ...m, [t]: (m[t] ?? 0) + 1 }), {})
  const topThreats = Object.entries(threatCounts).sort((a, b) => b[1] - a[1]).slice(0, 6)

  const exportCsv = () => {
    // BOM so Excel opens UTF-8 (names, emoji) correctly.
    const blob = new Blob(['\uFEFF' + waitlistCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `standby-research-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    // Revoking synchronously can cancel the download in Safari/Firefox.
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Customer research</h1>
          <p className="mt-1 text-fog">Early-access sign-ups and survey answers saved in this browser.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={exportCsv} disabled={!rows.length}><Download className="h-4 w-4" /> Export CSV</button>
          <button className="btn-ghost" disabled={!rows.length} onClick={() => { if (confirm('Delete all responses on this device?')) { clearWaitlist(); setRows([]) } }}><Trash2 className="h-4 w-4" /> Clear</button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 grid-cols-1 md:grid-cols-4">
        <div className="card p-5"><p className="label">Responses</p><p className="text-3xl font-bold">{rows.length}</p></div>
        {Object.entries(GROUP_LABEL).map(([k, l]) => (
          <div key={k} className="card p-5"><p className="label">{l}</p><p className="text-3xl font-bold text-teal">{byGroup[k] ?? 0}</p></div>
        ))}
      </div>

      {topThreats.length > 0 && (
        <div className="card mt-4 p-5">
          <p className="label">Most reported threats</p>
          <div className="mt-2 space-y-2">
            {topThreats.map(([t, n]) => (
              <div key={t} className="flex items-center gap-3 text-sm">
                <span className="w-56 shrink-0 text-fog">{t}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-night"><div className="h-full bg-teal" style={{ width: `${(n / rows.length) * 100}%` }} /></div>
                <span className="w-8 text-right font-mono">{n}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-fog">
            <tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Group</th><th className="px-4 py-3">Threats</th><th className="px-4 py-3">Current protection</th><th className="px-4 py-3">Wishes it detected</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-fog">No responses yet. Share the landing page to start collecting.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="px-4 py-3 text-xs text-fog">{new Date(r.at).toLocaleString()}</td>
                <td className="mono-wrap px-4 py-3 font-mono text-xs">{r.email}</td>
                <td className="px-4 py-3">{GROUP_LABEL[r.group] ?? r.group}</td>
                <td className="px-4 py-3 text-fog">{[...r.threats, r.threatsOther].filter(Boolean).join(', ')}</td>
                <td className="px-4 py-3 text-fog">{r.currentProtection}</td>
                <td className="px-4 py-3 text-fog">{r.wish}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-fog">MVP note: responses live in this browser’s localStorage only. To collect from real visitors, connect a backend or form service (see README).</p>
    </main>
  )
}
