# Tape out STANDBY's policy circuit on X Layer (what D does)

STANDBY's verdict rules are a 28-gate NAND circuit (`circuit/`). Taping it out on X Layer turns it into a public,
unchangeable function that STANDBY (and anyone) can call for free with `eval()`. **Only you can do this step, with your own wallet.**
Nobody (including any bot or helper) should ever ask for your seed phrase or private key.

Everything below was checked against X Layer mainnet on 2 Dec 2026 (read-only calls and simulations, nothing sent).

## What it costs (about $0.35)

| Item | Amount (X Layer, read live 2 Dec 2026) |
|---|---|
| 28 NAND transistors on processor "My 4004" (`0x526B…0bD0f7`) | 28 × 0.000066 OKB + 0.00066 OKB mint fee = **0.002508 OKB** |
| Tape-out protocol fee `TAPEOUT_FEE()` | **0.0013 OKB** (same value tapeout.net expects for X Layer) |
| Gas (~300k gas at ~0.02 gwei) | ~0.00001 OKB |
| **Total** | **≈ 0.0038 OKB** (≈ $0.33 at $87/OKB). Fund the wallet with **0.01 OKB** for headroom. |

The tapeout.net canvas route adds 2 buffer gates per output (32 NAND), so it costs about 0.0001 OKB more. Same verdicts.
Reading the circuit afterwards (`eval`) is free: no wallet, no gas.

**Live fee check before you pay:** `npm run tapeout:plan -- --processor <address>` prints the current TAPEOUT_FEE, NAND price,
remaining supply, gas price and total, and warns if the fee isn't the expected 0.0013 OKB. It's read-only.
(Or on OKLink: open the processor address → Contract → Read → `TAPEOUT_FEE`.)

## 0. Prepare (10 min)

1. Install **OKX Wallet** (tapeout.link recommends it; MetaMask may show a false phishing warning for tapeout.net).
2. Create a **fresh** account just for this. Back up its seed phrase offline. Don't use your main wallet.
3. Switch it to **X Layer mainnet** (chain ID **196**, RPC `https://rpc.xlayer.tech`, explorer `https://www.oklink.com/xlayer`).
4. Send it **~0.01 OKB on X Layer** (e.g. withdraw OKB from OKX with network "X Layer").
5. Pick a processor that still has NAND supply. Recommended: **"My 4004", `0x526B96238cc418d909005e2E2D79e327da4BD0f7`**
   (691k of 1M NAND left, 0.000066 OKB each). It's a *community* processor, which is fine for a policy circuit
   (mining isn't involved). Optional: create your own "STANDBY" processor on tapeout.net first (Create processor), then tape out on it.
   Note: the X Layer processors called "TapeOut" (`0x006B…7947`) and "TAPELIQUID" (`0x69f6…62ca`) are **sold out**, and tapeout.net's
   current X Layer config doesn't enable its transistor market, so you'd have no easy way to get NAND for them.

## Route A (preferred): tapeout.net UI

1. Go to **https://www.tapeout.net** (type it or use a bookmark; check the address bar exactly).
2. Connect OKX Wallet and switch the site's network to **X Layer**.
3. Open **Canvas** → left panel **Files → Open file** → choose `circuit/standby-policy.tapeout-canvas.json`
   (also downloadable from the app's **On-chain** page → "Canvas file").
   - Fallback: **Import BLIF** with `circuit/standby-policy.blif` (the importer re-maps gates, so it burns more NAND; the canvas file is better).
4. Check it on the canvas before paying. Toggle the 8 input pins and compare against `circuit/TRUTH_TABLE.md`. For example:
   - all off → out0 = 0, out1 = 0 (SAFE)
   - only pin 5 → out0 = 1, out1 = 0 (WARN)
   - pins 4 and 6 → both 1 (BLOCK)
   - only pin 1 → both 1 (BLOCK)
5. Choose the target processor (paste `0x526B96238cc418d909005e2E2D79e327da4BD0f7` or your own) and press **Tape out on-chain**.
6. The wallet asks you to confirm: (a) **mint** the missing NAND (≈0.0026 OKB), then (b) **tapeout** (0.0013 OKB). Read each prompt; the
   contract should be the processor or its transistor contract on X Layer. Nothing else should ask for approvals.
7. When it finishes, note the **circuit ID** (#N) and the **transaction hash** (the tx on OKLink shows a `TapedOut` event with the circuitId).

## Route B: script with your own key (if the UI gives trouble)

```bash
cd standby
npm install
cp .env.example .env            # .env is git-ignored and excluded from the zip
# edit .env yourself:  PRIVATE_KEY=0x<fresh wallet key>   (never paste it into chat or a website)
npm run tapeout:plan -- --processor 0x526B96238cc418d909005e2E2D79e327da4BD0f7          # read-only plan + live fee check
node scripts/tapeout.mjs --processor 0x526B96238cc418d909005e2E2D79e327da4BD0f7 --send   # asks you to type TAPEOUT to confirm
```

The script checks: chain is 196, the address is a real TapeOut processor (`factory.isCPU`), the fee is 0.0013 OKB, there's enough NAND
supply and OKB, then mints 28 NAND (`mint(0, 28)`), simulates and sends `tapeout(netlist, 8, 2)`, reads the `TapedOut` event,
**verifies all 256 inputs with free eval() calls**, and prints the env lines. Delete the key from `.env` afterwards.

## Optional rehearsal first (free, no wallet)

```bash
npm run tapeout:rehearsal
```
Simulates the whole thing on real X Layer state with `eth_simulateV1` (public dRPC node): a fresh wallet mints 28 NAND, tapes out,
then `eval()` runs all 256 inputs. Result on 2 Dec 2026: **256/256 match**, tapeout ≈ 298k gas, eval ≤ 112k gas.

## After the tape-out: switch STANDBY to on-chain mode

Set these where you build or host the site (Vercel/Netlify "Environment variables", or `.env.local` locally) and rebuild:

```
VITE_TAPEOUT_PROCESSOR=0x526B96238cc418d909005e2E2D79e327da4BD0f7
VITE_TAPEOUT_CIRCUIT_ID=<your circuit #ID>
VITE_TAPEOUT_TX=<tape-out tx hash>      # optional, for the explorer link
```

On first use the app reads `circuitInfo` and `netlist` from chain and checks the circuit is gate-for-gate equivalent to the published
policy (all 256 inputs) before trusting it. Every alert then shows **Verified on TapeOut / X Layer** and the voice says so.
If the RPC is down, it falls back to the same gates locally and labels it **simulated (not yet on-chain)**.

Send the processor address, circuit ID and tx hash back so the submission answers can be filled in (`submission/form-answers.md`).
