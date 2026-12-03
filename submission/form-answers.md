# X Layer TapeOut Accelerate: draft submission answers for STANDBY

> Draft for D to review. The Google Form needs a Google sign-in, so its exact questions couldn't be read. These answers follow the
> event page's stated requirements (web3.okx.com/xlayer/build-x-series). Paste each block into the matching field.
> Deadline: **7 Dec 2026, 23:59 UTC = Mon 8 Dec, 00:59 Lagos time** (marked provisional on the event page).
> Fill every `[[...]]` placeholder after the tape-out and deployment.

## Project name
STANDBY: your personal digital security companion

## One-line summary
STANDBY warns everyday people about dangerous links, scam messages, malicious files and wallet-draining transaction requests in plain words, and its final safe / warn / block decision is a public TapeOut circuit on X Layer that anyone can check.

## Links and addresses
- Live app: https://standby-titan.vercel.app
- How STANDBY uses TapeOut (in-app page): https://standby-titan.vercel.app/#/tapeout
- Network: X Layer mainnet (chain 196)
- Processor contract address: 0x526B96238cc418d909005e2E2D79e327da4BD0f7  (https://www.oklink.com/x-layer/evm/address/0x526B96238cc418d909005e2E2D79e327da4BD0f7)
- Circuit ID: 12  (taped out by wallet 0x51bd7D3e431062BD0b09B7c4eaDCe15B4ea8f8B4, block 77424765; NAND mint tx https://www.oklink.com/x-layer/evm/tx/0xed52dd666b58cbad137a532143ba340f512aa3b557b6d6020e483a6b6c8801c6)
- Tape-out transaction: https://www.oklink.com/x-layer/evm/tx/0xd20e2a3aa7aec4bdcbcc70899b3ffb1e20c5abd2e6d248f257c0b73d867bcde3
- Source code: https://github.com/xerxes-blip/standby
- Demo video: https://youtu.be/_1m5Y-L9XuU

## Project description (product / service)
Most people meet online threats in five places: links, messages, downloads, wallet transaction requests and public Wi-Fi. Security tools usually speak in jargon or hide their logic in a black box. STANDBY is a web app (browser extension and mobile next) that you paste or drop things into. It answers with a big green, amber or red card in plain words, says the verdict out loud, and tells you exactly what to do next.

- **Links:** look-alike domains for about 40 banks, brands and crypto sites (banks and payment apps across several regions), punycode tricks, raw-IP hosts, shorteners, drainer words.
- **Messages:** urgency, fake support, requests for recovery phrases or one-time codes, prize and investment bait. Every link inside is checked too.
- **Files:** double extensions like `invoice.pdf.exe`, disguised programs (magic-byte check), macros. Files are hashed in the browser and never uploaded.
- **Wallet:** decodes approve, setApprovalForAll, permit and Permit2. Flags unlimited approvals and unknown spenders, and warns if you paste a seed phrase.
- **Network:** a 30-second public Wi-Fi safety check.

**What TapeOut does in STANDBY.** The on-device checks boil every scan down to 8 yes/no risk flags. Four are critical: fake or known-bad site, asks for secrets, hands over your funds, could run hidden code. Four are minor: unknown spender or contract, insecure connection, pressure or bait, disguised destination. Those 8 bits go to STANDBY's policy circuit, a 28-NAND combinational circuit taped out on X Layer, through a free read-only `eval()` call. It returns 0x00 SAFE, 0x01 WARN or 0x03 BLOCK. The rules:
- BLOCK if any critical flag is set, if an unknown spender comes with pressure (the "claim your airdrop" drainer pattern), or if 3 or more minor signs stack up.
- WARN if there is at least one minor sign.
- SAFE otherwise.

The alert card shows "Verified on TapeOut / X Layer", the raw `eval(0xd4) → 0x03`, the circuit ID and an OKLink link. The voice alert says the on-chain policy verdict too.

Why this matters:
- **Public, tamper-evident rules.** A taped-out circuit can't be edited. If STANDBY changes its policy, it has to tape out a new circuit, in public.
- **Privacy.** Only 8 anonymous bits leave the device, never the link, message, file or address.
- **Verifiable.** When the app starts, it reads `circuitInfo` and `netlist` from chain and confirms the circuit is gate-for-gate equivalent to the published policy for all 256 inputs before it trusts it.
- **Composable.** Any wallet, dApp, exchange or bot on X Layer can call the same circuit for free and get the same verdict. That makes it a shared scam-policy primitive.

If the RPC is unreachable, STANDBY runs the identical gates locally and labels the result "simulated (not yet on-chain)". The labelling is always honest. STANDBY reduces risk but never claims complete protection.

## Target users and how we reach them
1. **Digital-asset users** on X Layer and OKX Wallet: people who connect wallets, claim airdrops and sign approvals. This is the highest-loss group. We reach them through X Layer and OKX community channels, crypto Twitter/X, Telegram groups, airdrop communities, and co-marketing with X Layer dApps, which can embed the free policy check.
2. **Banking and payment app users,** starting in high scam markets globally (bank SMS phishing, fake support, OTP theft). We reach them through WhatsApp and Telegram sharing ("check this link"), creator partnerships, and fintech/bank partnerships.
3. **Everyday smartphone users** who browse, download and get links all day. We reach them through a free web scanner, word of mouth from the share card, and later app-store and extension-store listings.

The landing page includes an early-access sign-up with a three-question research survey (user group, threats met, wish list) to validate which features matter most.

## Revenue model
- **Free tier:** the web scanner for links, messages, files and wallet requests, plus the on-chain verdict. This builds trust and reach.
- **STANDBY Pro (~$4.99/month, price under research):** always-on protection through the browser extension and mobile app, real-time threat-intel feeds (Google Safe Browsing, VirusTotal), wallet transaction simulation, family and multi-device protection, and alert history.
- **B2B / API:** wallets, exchanges, dApps and fintechs pay for higher-volume scanning, custom flag extractors and branded alerts. The on-chain policy stays free to read; the value is in detection quality and integrations.
- **Ecosystem:** verified-policy badges and partner circuits (for example a stricter policy for high-value accounts) taped out alongside STANDBY's.

## Why users would pay and keep using it
- One scam loss (a drained wallet, a stolen bank OTP) costs far more than a year of Pro. People pay for **peace of mind they understand**: "it warns me before I sign or click", not "AI chip".
- It's used **in the moment of risk** (every link, approval and download), so it becomes a habit, like a seatbelt.
- **Trust that's checkable.** The verdict rules are public on X Layer, so users and partners don't have to take STANDBY's word for it.
- Plain-language and voice alerts work for non-experts and older family members, which drives family plans.

## TapeOut / ecosystem features used
- **TapeOut circuits on X Layer:** STANDBY's policy is a 28-NAND circuit taped out with `tapeout(bytes nl, uint32 nIn, uint32 nOut)` on processor 0x526B96238cc418d909005e2E2D79e327da4BD0f7, circuit #12.
- **`eval(uint256 id, bytes inputs)` view calls:** every scan's verdict is computed on chain through X Layer public RPC, with no wallet or gas for users.
- **`circuitInfo()` + `netlist()`:** used at start-up to prove the on-chain circuit equals the published policy (256/256 inputs).
- **tapeout.net canvas:** the circuit ships as a canvas file and a BLIF so anyone can open it, simulate it and re-tape it.
- **TapeKit:** used as the reference for X Layer contract addresses (factory `0x1f09…0761`) and RPC conventions.
- [[Optional if done: hosted on X Layer DeWEB via HashPort / a TapeOut container]]

## New work completed during the event (all of it)
STANDBY was started and built during the event window (first commit 1 Dec 2026). All of the following is new:
- The STANDBY web app: landing page, five scanners, voice alerts, history, research survey and admin export, with 49 heuristic-engine tests.
- STANDBY risk policy v1: an 8-input, 2-output NAND circuit hand-optimised to 28 gates (196-byte netlist). It is verified against a reference implementation for all 256 inputs by two independent evaluators.
- The tapeout.net canvas file, the BLIF, the netlist hex and the full truth table.
- A flag extractor that maps 70+ kinds of on-device findings to the 8 circuit inputs.
- An X Layer client (viem): `eval()` per scan, on-chain netlist equivalence verification, caching, and an honest simulated fallback.
- UI: an on-chain verdict panel on every alert ("Verified on TapeOut / X Layer" badge, raw eval input and output, OKLink links), a voice alert that mentions the on-chain verdict, an "On-chain" explainer on the landing page for non-experts, and a "How STANDBY uses TapeOut" page with a live circuit playground.
- Tooling:
  - A mainnet rehearsal (eth_simulateV1) that mints NAND, tapes out and evaluates all 256 inputs on real X Layer state: 256/256 match.
  - A tape-out script with live fee checks.
  - A local rehearsal RPC.
- 97 automated unit tests in total, plus an end-to-end QA run (Chromium and WebKit, desktop and mobile sizes, axe accessibility, RPC-failure and tampered-RPC checks).

## Team
Xerxes ⧉ (@Xerxes_sama). Contact: xerxessama8@gmail.com

## Anything else
STANDBY is honest about limits: heuristics catch common scams, not all of them; the web version can't watch your browsing in the background yet (extension and app are on the roadmap). The TapeOut circuit makes the decision step public and verifiable; detection runs on the user's device to protect privacy.
