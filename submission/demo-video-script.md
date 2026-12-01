# STANDBY demo video script (target 2:50, hard cap 3:00)

Format: 1920×1080 screen recording of the live app plus a voiceover. Use the real deployed URL with the real circuit
(badge must read "Verified on TapeOut / X Layer" **without** the REHEARSAL tag). Turn "Voice alerts" on for the scan shots.
Judges ask for: the problem, the core features, the target users and business model, and how it uses TapeOut.

| Time | On screen | Voiceover |
|---|---|---|
| 0:00–0:15 | A fake "Claim your airdrop" DM and a bank SMS on a phone mock-up, then the STANDBY logo | "Every day people lose money to one bad click: a fake bank text, a look-alike site, an airdrop that drains your wallet. Most of them aren't security experts, and they shouldn't have to be." |
| 0:15–0:30 | Landing hero: "Stay safe online without becoming a security expert." | "This is STANDBY, your personal digital security companion. It watches for suspicious activity, warns you about dangerous links and helps protect your personal information, in plain words." |
| 0:30–0:55 | Scanner → Links → "Fake MetaMask". Red card and voice alert play | "Paste a link and STANDBY checks it on your device: look-alike domains, hidden tricks, drainer bait. Red means stop. It even tells you out loud." |
| 0:55–1:15 | Messages → "Bank SMS"; then Files → "Invoice.pdf.exe" | "Paste a scam text and it spots the pressure, the fake support and the request for your one-time code. Drop a file and it catches a program pretending to be a PDF. Your file never leaves your device." |
| 1:15–1:45 | Wallet → "Unlimited approve". Zoom on the Policy circuit panel: green "Verified on TapeOut / X Layer", BLOCK, flags lit, `eval(0xd4) → 0x03`, circuit # | "Here's the important part. STANDBY turns what it found into eight yes-or-no flags, like 'hands over your funds' and 'unknown spender'. Those eight bits go to STANDBY's policy circuit on X Layer, built with TapeOut. The circuit answers block. Only those eight bits leave your device, never your data." |
| 1:45–2:10 | /tapeout page: toggle flags in the playground (http only → WARN; add unknown spender + pressure → BLOCK). Open the gate list, then click "Processor on OKLink" | "The rules are a 28-gate NAND circuit, taped out on X Layer. Anyone can call it for free, with no wallet and no gas. STANDBY even checks that the on-chain circuit matches its published rules before trusting it. Because a taped-out circuit can't be edited, the rules can't be changed quietly, not even by us. Any wallet or dApp on X Layer can reuse it." |
| 2:10–2:35 | Landing → pricing (Free / Pro) and the early-access survey | "We're starting with three groups: crypto users on X Layer and OKX Wallet, mobile banking users in high-scam markets like Nigeria, and everyday smartphone users. The scanner and on-chain verdict are free. Pro adds always-on protection through the browser extension and app, live threat intel and family plans, and partners can license the scanning API." |
| 2:35–2:50 | Back to a red alert card with the badge, then the URL and logo | "STANDBY: clear warnings, public rules, verified on TapeOut and X Layer. Try it at [[LIVE_URL]]." |

## Recording checklist
- [ ] The real circuit is configured (`VITE_TAPEOUT_PROCESSOR` / `VITE_TAPEOUT_CIRCUIT_ID`) and the badge shows no REHEARSAL tag
- [ ] The browser is zoomed to 110–125% so the panel text reads on video
- [ ] Voice alerts are on, with system audio captured for the 0:30 and 1:15 shots
- [ ] Keep it under 3:00. Cut the Files shot first if long
- [ ] Captions burned in (many judges watch muted)
- [ ] Export at 1080p H.264, upload unlisted to YouTube, and paste the link in the form
