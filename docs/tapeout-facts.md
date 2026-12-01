# TapeOut facts used by STANDBY (checked 2 Dec 2026)

| Fact | Source |
|---|---|
| Circuit contract ABI: `tapeout(bytes nl, uint32 nIn, uint32 nOut) payable returns (uint256)`, `eval(uint256 id, bytes inputs) view returns (bytes)`, `step(...)`, `circuitInfo(id) → (nIn, nOut, nState, gateCount)`, `netlist(id)`, `TAPEOUT_FEE()`, event `TapedOut(circuitId, author, gateCount, nState)` | tapeout.net front-end bundle (`/app/assets/index-*.js`, ABI strings) |
| Netlist: opcode NAND=0 + u24 a + u24 b (7 B), LATCH=1 + u24 d, REF=2. Signals 0=const0, 1=const1, 2..=inputs, then one per element; no forward references; outputs = last nOut signals | tapeout.net bundle (encoder `I3`, parser `M3`, simulator `F3`); confirmed by decoding `netlist(1)` of TAPELIQUID on X Layer and matching live `eval` |
| eval I/O bit packing: bit i → byte i>>3, bit i&7 (LSB first) | tapeout.net bundle (`Fte`/`Dte`); confirmed live |
| `eval` reverts with "has latch: use step" for sequential circuits | live X Layer call on processor "TapeOut" 0x006B…7947 |
| Canvas compile adds 2 NAND buffers per output; canvas file format `{"format":"tapeout-canvas","v":1,nodes,edges}` with node types input/output/nand/latch/ref/const0/const1 | tapeout.net bundle (`L3`, `Xte`, `Yte`) |
| Tape-out fails above ~40,000 bytes of netlist | tapeout.link/guide/first-tapeout, core-concepts |
| Calling a circuit is a free read-only view call | tapeout.link guide |
| X Layer: factory `0x1f09daefa827f02cbb40967cc91b259763760761`, opener `0x536add8f…0106`, explorer OKLink, RPCs rpc.xlayer.tech / xlayerrpc.okx.com / xlayer.drpc.org | TapeKit `kernel/src/config.js`; tapeout.net bundle; `cpuCount()` = 469 live |
| X Layer `TAPEOUT_FEE` = 0.0013 OKB (tapeout.net expects exactly this for chain 196) | live reads; tapeout.net bundle `fZ={196:1300000000000000n}` |
| NAND mint: `transistors.mint(0, n)` payable `mintPrice·n + protocolFee` (protocolFee 0.00066 OKB on X Layer processors read) | tapeout.net bundle (`gZ`, `R3`); live reads |
| tapeout.net's only "certified" X Layer processor: TAPELIQUID `0x69f663931209096037474d7c20402232e5c762ca` (sold out) | tapeout.net bundle (`wU[196]`); live `minted == supplyCap` |
| Full rehearsal (mint 28 NAND → tapeout → 256 × eval) succeeds on mainnet state: 256/256, tapeout ≈ 298k gas, eval ≤ 112k gas | `scripts/tapeout-rehearsal.mjs` via dRPC `eth_simulateV1` |
| Hackathon: TapeOut Accelerate, 16 Oct – 7 Dec 2026 23:59 UTC (provisional); circuit projects submit processor address + circuit ID; apps submit an access link | web3.okx.com/xlayer/build-x-series |

Not verified: the exact Google Form questions (needs a Google sign-in), the live tapeout.net UI labels and network switcher (no browser
used), whether the canvas "Open file" accepts our JSON in the live UI (validated against the bundle's parser logic only), and the
factory `deployFee()` for creating your own processor (reads 1e-11 OKB, which looks odd; check in the UI).
