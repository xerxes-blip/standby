# STANDBY · your personal digital security companion (MVP)

> STANDBY watches for suspicious digital activity, warns you about potentially dangerous links and helps protect your personal information.
>
> *People shouldn't have to become cybersecurity experts to stay safe online.*

This is a working web MVP of STANDBY. Every check runs **on your device, offline**. Nothing you paste or drop is uploaded. Live threat-intel feeds are optional and **off by default**.

**Launch:** [X thread and demo video](https://x.com/Xerxes_sama/status/2128348281260380259) ([text](docs/thread.md)) · [Article](https://x.com/Xerxes_sama/status/2128708798101569658) ([text](docs/article.md))

## What's inside

| Page | What it does |
|---|---|
| **Landing** (`#/`) | Description B hero, the philosophy, the six-scenario feature grid, Free vs Pro tiers (example prices), an honest "no complete protection" note, and an early-access sign-up with a three-question research survey. |
| **Scanner → Links** (`#/scan/link`) | Flags punycode and homoglyphs, look-alikes of about 40 banks, brands and crypto sites (Levenshtein distance, digit swaps, brand-in-subdomain, same name on another TLD), risky TLDs, IP-address hosts, too many subdomains, http, URL shorteners, `@` tricks, drainer words (claim, airdrop, connect-wallet, seed…), program downloads and `javascript:` links. |
| **Scanner → Messages** | Paste an SMS, DM or email. Finds every link and checks it, then flags urgency, prizes, impersonation, requests for a seed phrase or private key, OTP or PIN requests, password or ID requests, payment or gift-card asks, fake support and "move to Telegram" moves, remote-access apps and "guaranteed returns" pitches. |
| **Scanner → Files** | Drag and drop a file. Computes SHA-256 in the browser and flags risky types, double extensions (`.pdf.exe`), RTLO filename tricks, macro Office files (including `vbaProject.bin` inside .docx/.xlsx), contents that don't match the extension (magic bytes), archives hiding programs, PDF auto-run JavaScript and HTML attachments. **Never uploads the file.** |
| **Scanner → Wallet** | Decodes calldata and JSON tx requests: `approve`, `increaseAllowance`, `setApprovalForAll`, `transfer`, `transferFrom`, `safeTransferFrom`, `permit` (EIP-2612), Permit2 and multicall. Flags unlimited approvals, approve-all-NFTs, unknown spenders (with an allow-list of well-known routers) and off-chain Permit/Permit2 typed data. Also reads plain-language descriptions, checks the dApp URL with the link checker, and **warns if you paste a 12/24-word recovery phrase or a private key**. Neither is ever stored. |
| **Scanner → Network** | Shows what the browser can honestly know (https, online, and connection type and speed via the Network Information API where supported), plus a public Wi-Fi checklist covering evil twins, open networks, captive portals, certificate warnings and VPN. It explains the browser's limits. |
| **Scanner → Activity** | A local scan history with counts. Secrets are redacted before saving. |
| **Research admin** (`#/admin`) | Survey responses, per-group counts and top threats, with **Export CSV**. |

**Alerts.** Each result shows a large green, amber or red card with a 0–100 risk score and plain-language reasons, then what to do next. A **voice alert** (Web Speech API) reads the verdict in one sentence. You can toggle it in the scanner header.

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev          # http://localhost:5173 (hot reload)
# or a production build:
npm run build && npm run preview   # http://localhost:4173
```

Other scripts:

```bash
npm test             # vitest: engine, TapeOut circuit and QA regression tests (97)
# end-to-end QA (Playwright, Chromium + WebKit, axe): cd qa && npm i && npx playwright install chromium webkit && BASE=https://standby-titan.vercel.app/ node e2e.mjs
npm run screenshots  # Playwright headless screenshots -> screenshots-review/ (needs preview running; npx playwright install chromium once)
npm run zip          # source zip (no node_modules) -> standby-mvp.zip
```

The built `dist/` is a static site using hash routing and relative paths. You can host it on any static host, or open it from a subfolder.

## Optional: live threat intel (off by default)

Out of the box STANDBY uses only on-device heuristics, with no API keys and no network calls. To add real feeds:

1. Start the zero-dependency proxy with your keys. The keys stay server-side and never reach the browser bundle.
   ```bash
   GSB_API_KEY=... VT_API_KEY=... npm run intel-proxy     # :8787
   ```
2. Run or build the app with `VITE_INTEL_PROXY_URL=http://localhost:8787` (see `.env.example`).

Links are then also checked against **Google Safe Browsing v4** and VirusTotal URL reports. Files are looked up on **VirusTotal by SHA-256 hash only**, and the file itself is never uploaded. The scanner header shows `Live threat intel: on`.

## TapeOut on X Layer (hackathon build)

STANDBY's final **safe / warn / block** decision is a public **TapeOut circuit on X Layer** (chain 196).

- `src/tapeout/policy.ts`: the policy. It has 8 binary risk flags in (4 critical, 4 minor) and 2 bits out (`0x00` safe, `0x01` warn, `0x03` block), built as a **28-NAND** netlist (196 bytes) in TapeOut's on-chain format.
- `src/tapeout/flags.ts`: maps the engine's findings to the 8 flags. Only these bits ever leave the device.
- `src/tapeout/xlayer.ts`: a viem client for `eval(id, inputs)`, `circuitInfo`, `netlist` (read-only, no wallet). It is lazy-loaded only in on-chain mode.
- `src/tapeout/index.ts`: runs `eval()` on chain when `VITE_TAPEOUT_PROCESSOR` and `VITE_TAPEOUT_CIRCUIT_ID` are set. On first use it verifies that the on-chain netlist equals the policy for all 256 inputs. Otherwise, or if the RPC fails, it simulates the identical gates locally and labels the result **"simulated (not yet on-chain)"**.
- The UI shows a policy panel on every alert ("Verified on TapeOut / X Layer" badge, flags, raw `eval` I/O, OKLink links). The voice alert mentions the on-chain verdict. The landing page has an "On-chain" explainer, and `#/tapeout` is a "How STANDBY uses TapeOut" page with a live playground and downloads.
- `circuit/`: the netlist hex, a JSON spec, the **tapeout.net canvas file**, a BLIF and the full truth table (`npm run circuit` regenerates them).
- `TAPEOUT.md`: **step-by-step tape-out with your own wallet** (tapeout.net UI or `scripts/tapeout.mjs`), with live fee checks and costs (≈ 0.0038 OKB).
- `npm run tapeout:rehearsal`: a free, read-only mainnet rehearsal through `eth_simulateV1`. It mints NAND, tapes out, then runs `eval` on all 256 inputs (256/256 match on 2 Dec 2026).
- `npm run rehearsal-rpc`: a local RPC that answers as if the circuit were already taped out. Use it only for UI demos; the badge shows **REHEARSAL**.
- `submission/`: draft form answers, the demo-video script and hosting options.

## Project layout

```
src/engine/      pure TypeScript heuristics (no DOM): link, message, file, wallet, network, seed, scoring
src/pages/       Landing, Scan (all tabs), Admin
src/components/  AlertCard, Nav/Footer, Logo
src/lib/         localStorage (history, waitlist, CSV), voice, optional intel hooks, usePolicy
src/tapeout/     TapeOut policy circuit, netlist tools, flag extractor, X Layer client
circuit/         generated circuit artifacts (netlist, canvas file, BLIF, truth table)
submission/      hackathon form answers, demo script, hosting notes
server/          optional threat-intel proxy (Node, no deps)
tests/           vitest unit tests for the engine and the TapeOut circuit
scripts/         screenshots, zip, circuit build, tape-out (plan/send), mainnet rehearsal, rehearsal RPC, processor survey
```

## Honest limitations

- **Heuristics, not guarantees.** Pattern checks catch common scams but will miss new ones and sometimes flag harmless things. STANDBY never claims complete protection.
- **Not background protection yet.** A website can't watch your browsing, messages or downloads automatically. You paste or drop things in. Automatic protection needs the extension and app (see the roadmap).
- **Network checks are limited by the browser.** It can't see the Wi-Fi name, encryption or other devices. Connection type is mostly Chrome on Android only.
- **Shortened links aren't expanded offline.** They're flagged as "hidden destination".
- **The wallet decoder covers common ERC-20/721 calls.** Complex router or multicall payloads are only partly read. Pair it with your wallet's transaction simulation.
- **Survey data lives in the visitor's own browser** (localStorage). To collect real responses, point the form at a backend such as Supabase, a Google Sheet via Apps Script, Formspree, or a tiny API. The admin page only shows responses from the same browser.
- Pro prices are **examples for research**, not final pricing.

## Roadmap (research before building)

1. **Research (now).** Share the landing page with the three groups: everyday phone users, banking and payments users, and digital-asset users. Collect the survey and export the CSV, then rank the threats people actually hit. Pick the **one** urgent problem to make excellent first.
2. **Browser extension.** Check links automatically as pages load, warn before wallet connections and signature prompts (via an injected-provider check), and block known drainer domains.
3. **Mobile app (Android first).** Scan SMS and notification links, check downloaded files, warn before pasting a seed phrase, and read Wi-Fi security and evil-twin signals with OS permissions. Respect iOS and Android limits on background access.
4. **Real threat-intel feeds.** Add Google Safe Browsing, VirusTotal, PhishTank/OpenPhish, ScamSniffer and Chainabuse drainer lists, plus transaction simulation (e.g. Tenderly or Blowfish-style) for Pro.
5. **Approval watch (Pro).** Watch your wallet's token approvals and alert on risky or unlimited ones, with one-tap revoke.
6. **Expand carefully** into financial-scam protection and privacy (categories 3 and 4) once the core problem is solved well.

The hardware "invisible AI chip" idea is intentionally **not** in scope until research shows people want and will pay for this protection.

## Live TapeOut deployment

The policy circuit is taped out on X Layer mainnet: processor `0x526B96238cc418d909005e2E2D79e327da4BD0f7` ("My 4004"), **circuit #12**, tx [`0xd20e2a3a…bcde3`](https://www.oklink.com/xlayer/tx/0xd20e2a3aa7aec4bdcbcc70899b3ffb1e20c5abd2e6d248f257c0b73d867bcde3). All 256 inputs were checked against the reference policy on chain. Set `VITE_TAPEOUT_PROCESSOR`, `VITE_TAPEOUT_CIRCUIT_ID` and `VITE_TAPEOUT_TX` (see `.env.example`) to build with the live badge.
