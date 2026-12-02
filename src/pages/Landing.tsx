import { ArrowRight, Check, Download, Eye, Globe, KeyRound, Link2, Lock, MessageSquareWarning, ShieldAlert, ShieldCheck, Volume2, Wallet, Wifi } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogoMark } from '../components/Logo'
import { addWaitlist } from '../lib/storage'
import { onChainConfigured } from '../tapeout'

const FEATURES = [
  { Icon: Globe, activity: 'Browsing websites', does: 'Identifies suspicious domains', eg: 'Spots fake look-alikes like paypa1.com or meta-mask.io before you log in.', to: '/scan/link' },
  { Icon: MessageSquareWarning, activity: 'Receiving messages', does: 'Checks potentially dangerous links', eg: 'Reads a pasted SMS, DM or email and flags pressure tactics, fake support and risky links.', to: '/scan/message' },
  { Icon: Download, activity: 'Downloading files', does: 'Scans for malicious content', eg: 'Catches "invoice.pdf.exe", macro documents and disguised programs. Your file never leaves your device.', to: '/scan/file' },
  { Icon: Wallet, activity: 'Using digital wallets', does: 'Flags suspicious websites and transaction requests', eg: 'Decodes approvals and warns on unlimited spend, "approve all NFTs" and drainer sites.', to: '/scan/wallet' },
  { Icon: Wifi, activity: 'Connecting to networks', does: 'Identifies potential network risks', eg: 'Checks your connection and walks you through a 30-second public Wi-Fi safety check.', to: '/scan/network' },
  { Icon: KeyRound, activity: 'Accessing sensitive information', does: 'Helps identify suspicious activity', eg: 'Warns the moment a recovery phrase, private key or one-time code is about to be shared.', to: '/scan/message' },
]

const GROUPS = [
  { v: 'everyday', label: 'Everyday smartphone user', sub: 'I browse, download files and get lots of links' },
  { v: 'banking', label: 'Banking & payments', sub: 'I use banking and payment apps often' },
  { v: 'digital-assets', label: 'Digital assets', sub: 'I use crypto wallets, exchanges or online finance' },
]
const THREATS = ['Phishing links', 'Scam SMS / DMs', 'Fake customer support', 'Fake airdrop / wallet drainer', 'Malware or dodgy downloads', 'OTP / SIM-swap theft', 'Suspicious public Wi-Fi', 'Account takeover', "None so far"]

export default function Landing() {
  const loc = useLocation()
  useEffect(() => {
    const s = new URLSearchParams(loc.search).get('s')
    if (s) document.getElementById(s)?.scrollIntoView({ behavior: 'smooth' })
    else window.scrollTo(0, 0)
    // loc.key changes on every navigation, so clicking "Pricing" again still scrolls back to it.
  }, [loc.search, loc.key])

  return (
    <main>
      {/* HERO */}
      <section className="grid-bg relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pt-24">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal/30 bg-teal/10 px-3 py-1 text-xs font-semibold text-teal">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" /> Your personal digital security companion
            </p>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Stay safe online <span className="text-teal">without becoming a security expert.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-fog">
              STANDBY watches for suspicious digital activity, warns you about potentially dangerous links and helps protect your personal information.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/scan/link" className="btn-primary !px-6 !py-3 text-base">Try the scanner free <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/?s=early-access" className="btn-ghost !px-6 !py-3 text-base">Get early access</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-fog">
              <li className="flex items-center gap-2"><Lock className="h-4 w-4 text-teal" /> Checks run on your device</li>
              <li className="flex items-center gap-2"><Volume2 className="h-4 w-4 text-teal" /> Visual + voice alerts</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-teal" /> Plain-language warnings</li>
            </ul>
          </div>
          <HeroDemo />
        </div>
      </section>

      {/* PHILOSOPHY */}
      <section className="border-y border-line/70 bg-night">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
          <p className="text-2xl font-bold leading-snug sm:text-3xl">
            “People shouldn’t have to become cybersecurity experts to stay safe online.”
          </p>
          <p className="mx-auto mt-5 max-w-2xl text-fog">
            You shouldn’t need to understand phishing, malicious domains, malware or suspicious permissions. You should simply get a clear warning when something looks dangerous. That’s the whole idea.
          </p>
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6" aria-labelledby="features-h">
        <h2 id="features-h" className="text-3xl font-extrabold tracking-tight sm:text-4xl">What STANDBY does, moment by moment</h2>
        <p className="mt-3 max-w-2xl text-fog">Six everyday situations where people get caught out, and the one thing STANDBY does in each.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ Icon, activity, does, eg, to }) => (
            <Link key={activity} to={to} className="card group p-6 transition hover:-translate-y-0.5 hover:border-teal/50">
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-teal/10 text-teal"><Icon className="h-5 w-5" /></div>
              <p className="text-xs font-semibold uppercase tracking-wider text-fog">{activity}</p>
              <h3 className="mt-1 text-lg font-bold">{does}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fog">{eg}</p>
              <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-teal opacity-80 group-hover:opacity-100">Try it <ArrowRight className="h-3.5 w-3.5" /></p>
            </Link>
          ))}
        </div>
      </section>

      {/* HOW ALERTS LOOK */}
      <section className="border-y border-line/70 bg-night">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-3">
          {[
            ['1', 'You hit something', 'A link, a message, a file, a wallet request or a new network.'],
            ['2', 'STANDBY checks it', 'Dozens of scam patterns, checked instantly on your device.'],
            ['3', 'You get a clear answer', 'Green, amber or red, in plain words, read aloud if you like, with what to do next.'],
          ].map(([n, t, d]) => (
            <div key={n}>
              <p className="font-mono text-sm text-teal">0{n}</p>
              <h3 className="mt-2 text-xl font-bold">{t}</h3>
              <p className="mt-2 text-fog">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ON-CHAIN */}
      <section id="on-chain" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6" aria-labelledby="onchain-h">
        <div className="grid items-start gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal/30 bg-teal/10 px-3 py-1 text-xs font-semibold text-teal">
              <Link2 className="h-3.5 w-3.5" /> On-chain · TapeOut on X Layer
            </p>
            <h2 id="onchain-h" className="text-3xl font-extrabold tracking-tight sm:text-4xl">The rulebook is public. Anyone can check it.</h2>
            <p className="mt-4 text-lg leading-relaxed text-fog">
              Most security apps ask you to trust a secret black box. STANDBY’s final decision rules (when to say <span className="font-semibold text-safe">safe</span>, <span className="font-semibold text-warn">warn</span> or <span className="font-semibold text-danger">block</span>) are a tiny logic circuit stored on the X Layer blockchain with TapeOut.
            </p>
            <p className="mt-3 text-fog">
              Nobody can quietly change those rules, not even us, and anyone can run them for free to see that STANDBY plays fair. You don’t need a wallet or any crypto knowledge to use STANDBY.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/tapeout" className="btn-primary">How STANDBY uses TapeOut <ArrowRight className="h-4 w-4" /></Link>
              <span className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${onChainConfigured() ? 'border-teal/50 text-teal' : 'border-dashed border-fog/50 text-fog'}`}>
                {onChainConfigured() ? 'Live: verdicts come from X Layer' : 'Preview: circuit simulated until it is taped out'}
              </span>
            </div>
          </div>
          <ol className="grid gap-3">
            {[
              [Eye, 'Your device spots the warning signs', 'Links, messages, files and wallet requests are checked on your phone or laptop. Your content never leaves it.'],
              [ShieldAlert, 'It boils them down to 8 yes/no flags', 'For example “asks for a recovery phrase: yes” or “unlimited approval: no”. Nothing personal is in them.'],
              [Link2, 'The public circuit gives the verdict', 'The flags go to STANDBY’s 28-gate TapeOut circuit on X Layer. Reading it is free: no wallet, no gas, no fee.'],
              [ShieldCheck, 'You get a clear, checkable answer', 'The alert shows “Verified on TapeOut / X Layer” with a link anyone can inspect.'],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Eye
              return (
                <li key={i} className="card flex gap-4 p-5">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal/10 text-teal"><I className="h-5 w-5" /></div>
                  <div>
                    <p className="font-bold">{t as string}</p>
                    <p className="mt-1 text-sm leading-relaxed text-fog">{d as string}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Start free. Upgrade when it’s worth it.</h2>
        <p className="mt-3 max-w-2xl text-fog">Basic protection should be free for everyone. Pro adds always-on, advanced protection.</p>
        <p className="mt-2 inline-block rounded-md border border-warn/40 bg-warn/10 px-2 py-1 text-xs font-semibold text-warn">Example prices for research only. Not final.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <PriceCard
            name="Free"
            price="$0"
            per="forever"
            blurb="Basic protection for everyday use."
            items={['Link checker with look-alike detection', 'Scam message scanner', 'File checker (on-device)', 'Seed-phrase & OTP leak warnings', 'Visual + voice alerts', 'Scan history on your device']}
            cta={<Link to="/scan/link" className="btn-ghost w-full">Use it now</Link>}
          />
          <PriceCard
            highlight
            name="Pro"
            price="$4.99"
            per="/ month (example)"
            blurb="Advanced, always-on protection."
            items={['Everything in Free', 'Live threat-intel feeds (reported scam sites & files)', 'Wallet transaction simulation before you sign', 'Automatic link checks in browser & messages (extension / app)', 'Approval watch: alerts on risky token permissions', 'Family & multi-device protection', 'Priority human help when something goes wrong']}
            cta={<Link to="/?s=early-access" className="btn-primary w-full">Join the Pro waitlist</Link>}
          />
        </div>
      </section>

      {/* HONEST NOTE */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="card flex flex-col gap-4 border-warn/30 p-6 sm:flex-row sm:items-start">
          <ShieldAlert className="h-8 w-8 shrink-0 text-warn" />
          <div>
            <h2 className="text-lg font-bold">An honest note</h2>
            <p className="mt-1 text-fog">
              No security tool can promise complete protection, and STANDBY doesn’t. Today’s preview uses on-device pattern checks; it can miss new scams and occasionally flag something harmless. Phones and browsers also limit what background security apps can see, so some protections will only arrive with the mobile app and browser extension. We’d rather tell you that up front.
            </p>
          </div>
        </div>
      </section>

      {/* EARLY ACCESS */}
      <section id="early-access" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Help shape STANDBY</h2>
            <p className="mt-3 text-fog">
              We’re researching before we build. Tell us what you’ve run into and what you wish your phone caught for you. Early-access members get Pro free during the beta.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-fog">
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-teal" /> Three quick questions, under a minute</li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-teal" /> We never sell or share your email</li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-teal" /> Your answers decide what we build first</li>
            </ul>
          </div>
          <SurveyForm />
        </div>
      </section>
    </main>
  )
}

function PriceCard({ name, price, per, blurb, items, cta, highlight }: { name: string; price: string; per: string; blurb: string; items: string[]; cta: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={`card relative flex flex-col p-7 ${highlight ? 'border-teal/60 shadow-[0_0_60px_-20px_var(--color-teal)]' : ''}`}>
      {highlight && <span className="absolute -top-3 left-7 rounded-full bg-teal px-3 py-0.5 text-xs font-bold text-ink">Advanced</span>}
      <h3 className="text-xl font-bold">{name}</h3>
      <p className="mt-1 text-sm text-fog">{blurb}</p>
      <p className="mt-5 flex items-baseline gap-2"><span className="text-4xl font-extrabold">{price}</span><span className="text-sm text-fog">{per}</span></p>
      <ul className="mt-6 flex-1 space-y-2.5 text-sm">
        {items.map((i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{i}</li>)}
      </ul>
      <div className="mt-7">{cta}</div>
    </div>
  )
}

function HeroDemo() {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
      <div className="absolute -inset-6 rounded-[2rem] bg-teal/10 blur-3xl" />
      <div className="card relative space-y-3 p-5">
        <div className="flex items-center gap-2 text-sm text-fog"><LogoMark className="h-5 w-5" /> STANDBY is watching</div>
        <div className="rounded-xl border border-line bg-night p-4 text-sm">
          <p className="text-fog">New message · +234 •••• 4410</p>
          <p className="mt-1">URGENT: Your account is restricted. Verify within 24hrs at <span className="text-danger underline">gtbank-verify.top/login</span></p>
        </div>
        <div className="rounded-xl border-2 border-danger/70 bg-gradient-to-b from-danger/20 to-panel p-4">
          <p className="flex items-center gap-2 font-extrabold text-danger"><ShieldAlert className="h-5 w-5" /> Danger: don’t trust this message</p>
          <p className="mt-1 text-sm text-snow/90">It pretends to be your bank, rushes you, and the link isn’t GTBank’s real site.</p>
        </div>
        <div className="rounded-xl border border-safe/50 bg-gradient-to-b from-safe/10 to-panel p-4">
          <p className="flex items-center gap-2 font-bold text-safe"><Check className="h-5 w-5" /> Looks safe: app.uniswap.org</p>
          <p className="mt-1 text-sm text-fog">This is the official Uniswap website.</p>
        </div>
      </div>
    </div>
  )
}

function SurveyForm() {
  const [email, setEmail] = useState('')
  const [group, setGroup] = useState('')
  const [threats, setThreats] = useState<string[]>([])
  const [threatsOther, setThreatsOther] = useState('')
  const [currentProtection, setCurrentProtection] = useState('')
  const [wish, setWish] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const toggle = (t: string) => setThreats((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]))
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Please enter a valid email.')
    if (!group) return setError('Please pick the group that fits you best.')
    addWaitlist({ email: email.trim(), group, threats, threatsOther: threatsOther.trim(), currentProtection: currentProtection.trim(), wish: wish.trim() })
    setDone(true)
  }

  if (done)
    return (
      <div className="card grid place-items-center p-10 text-center" role="status">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-safe/15 text-safe"><Check className="h-7 w-7" /></div>
        <h3 className="mt-4 text-2xl font-bold">You’re on the list</h3>
        <p className="mt-2 max-w-sm text-fog">Thank you. Your answers go straight into what we build first. Meanwhile, the free scanner is ready to use.</p>
        <Link to="/scan/link" className="btn-primary mt-6">Open the scanner</Link>
      </div>
    )

  return (
    <form onSubmit={submit} className="card space-y-6 p-6 sm:p-7" noValidate>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" type="email" className="input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </div>
      <fieldset>
        <legend className="label">1 · Which describes you best?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {GROUPS.map((g) => (
            <label key={g.v} className={`cursor-pointer rounded-xl border p-3 text-sm transition ${group === g.v ? 'border-teal bg-teal/10' : 'border-line hover:border-teal/40'}`}>
              <input type="radio" name="group" value={g.v} className="sr-only" checked={group === g.v} onChange={() => setGroup(g.v)} />
              <span className="block font-semibold">{g.label}</span>
              <span className="mt-0.5 block text-xs text-fog">{g.sub}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">2 · Which threats have you run into?</legend>
        <div className="flex flex-wrap gap-2">
          {THREATS.map((t) => (
            <button type="button" key={t} onClick={() => toggle(t)} aria-pressed={threats.includes(t)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${threats.includes(t) ? 'border-teal bg-teal/15 text-teal' : 'border-line text-fog hover:text-snow'}`}>{t}</button>
          ))}
        </div>
        <input className="input mt-3" placeholder="Something else? (optional)" value={threatsOther} onChange={(e) => setThreatsOther(e.target.value)} />
        <input className="input mt-3" placeholder="What protection do you use today? (optional)" value={currentProtection} onChange={(e) => setCurrentProtection(e.target.value)} />
      </fieldset>
      <div>
        <label htmlFor="wish" className="label">3 · What do you wish your phone automatically detected?</label>
        <textarea id="wish" rows={3} className="input" placeholder="e.g. fake bank texts, wallet drainer sites, someone reading my OTP…" value={wish} onChange={(e) => setWish(e.target.value)} />
      </div>
      {error && <p className="text-sm font-medium text-danger" role="alert">{error}</p>}
      <button className="btn-primary w-full !py-3 text-base" type="submit">Join early access</button>
      <p className="text-center text-xs text-fog">Saved on this device for the MVP. See README for connecting a real backend.</p>
    </form>
  )
}
