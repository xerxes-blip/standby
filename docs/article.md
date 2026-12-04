# I built STANDBY because I want to help reduce the rate of cyberattacks

Published by [@Xerxes_sama](https://x.com/Xerxes_sama) on 4 Dec 2026 as an [X Article](https://x.com/Xerxes_sama/status/2128708798101569658).

![Cover](article-images/cover.jpg)

I also want to prevent individuals from losing their digital assets.

This year alone recorded:

- The Binance hack: $6.3 billion stolen via a developer's laptop, with about $2.85 billion later frozen.
- Optimizely supply chain attack: Malicious JavaScript was injected into 188 scripts across 178 major organizations (including HSBC, BBC, CNN, Zoom, and IKEA), exposing millions of visits to payment skimming, crypto wallet swapping, and iOS exploits.

The list is long but I'll stop here.

Biggest hacks so far are displayed in the video below.

[https://x.com/bigchog/status/2127310372415611264](https://x.com/bigchog/status/2127310372415611264)

Many of these attacks exploit something surprisingly simple.

A suspicious link, a message pretending to be from customer support, a disguised file or an unusual wallet request.

Sometimes, one wrong interaction is all it takes to lose access to valuable digital assets

Sadly, so many people lack the tools and knowledge to recognise these threats before interacting with them.

That's the problem I am set out to solve.

That's why I built STANDBY, your personal digital security companion.

STANDBY helps people identify suspicious digital activity before interacting with it, turning complex security checks into simple warnings anyone can understand.

![](article-images/01.png)

STANDBY checks five common areas where people encounter digital threats.

1. Link Scanner: Identifies suspicious URLs, look-alike domains, shortened links, raw IP addresses and other common phishing indicators.

![](article-images/02.jpg)

2. Message Scanner: Checks messages for common scam patterns, including fake support accounts, requests for recovery phrases or OTPs and alot more.

![](article-images/03.jpg)

3. File Scanner: Checks files for suspicious characteristics such as double extensions, disguised executable files and macros. File hashing happens directly in the browser, without uploading the original file.

![](article-images/04.jpg)

4. Wallet Scanner: Examines wallet requests and transaction data for potentially dangerous permissions, including unlimited token approvals, unknown spenders and suspicious permission requests. It also warns users against sharing their recovery phrases.

![](article-images/05.jpg)

5. Network Scanner: Provides a basic assessment of public Wi-Fi connection security to help users recognise potentially unsafe connections.

## How STANDBY works

It simplifies the process into three possible outcomes:

i. SAFE: No significant risk indicators were detected.

ii. WARN: Potentially suspicious indicators were found. Proceed with caution.

iii. Block: High risk indicators were detected. Stop and review the interaction.

Each result comes with a plain language explanation and recommended next steps.

STANDBY also supports voice alerts, making warnings easier to notice and understand.

## Why TapeOut and XLayer?

STANDBY scans content locally, then converts its findings into eight binary risk indicators. These are evaluated by a policy circuit deployed through TapeOut on X Layer.

![](article-images/06.jpg)

The circuit evaluates those indicators and returns one of three outcomes: SAFE, WARN or BLOCK.

The policy here contains:
i. Four critical risk indicators.
ii. Four minor risk indicators.
iii. A decision system implemented using 28 NAND gates.

![](article-images/07.jpg)

## What Makes STANDBY Different?

Accessibility: Simple warnings and voice alerts.

Privacy: Scan content stays on the device.

Transparency: Decision logic is deployed and independently verifiable.

## Who Is It For?

Digital asset users interacting with wallets, dApps and transactions.

Banking and payment users facing phishing, fake support and OTP theft.

Everyday internet users downloading files or receiving unfamiliar links.

## What Has Been Built?

Five security scanners.

An eight-input policy circuit using 28 NAND gates.

TapeOut deployment on X Layer mainnet.

Public circuit files and truth table.

On-chain evaluation and full input verification.

Voice alerts and verdict interface.

110 automated tests.

Desktop and mobile end-to-end testing.

A browser extension and mobile app are planned next.

## What's Next?

Browser and mobile integrations.

Background threat detection.

Improved threat intelligence.

Expanded wallet analysis.

Partnerships with wallets, exchanges and fintech platforms.

The goal is to make digital security easier for everyone.

## Explore STANDBY

Live App: [https://standby-titan.vercel.app](https://standby-titan.vercel.app)

TapeOut Explorer: [https://standby-titan.vercel.app/#/tapeout](https://standby-titan.vercel.app/#/tapeout)

GitHub Repository: [https://github.com/xerxes-blip/standby](https://github.com/xerxes-blip/standby)

Demo Video: [https://youtu.be/_1m5Y-L9XuU](https://youtu.be/_1m5Y-L9XuU)

TapeOut Transaction: [https://www.oklink.com/x-layer/evm/tx/0xd20e2a3aa7aec4bdcbcc70899b3ffb1e20c5abd2e6d248f257c0b73d867bcde3](https://www.oklink.com/x-layer/evm/tx/0xd20e2a3aa7aec4bdcbcc70899b3ffb1e20c5abd2e6d248f257c0b73d867bcde3)

NAND Mint Transaction:

[https://www.oklink.com/x-layer/evm/tx/0xed52dd666b58cbad137a532143ba340f512aa3b557b6d6020e483a6b6c8801c6](https://www.oklink.com/x-layer/evm/tx/0xed52dd666b58cbad137a532143ba340f512aa3b557b6d6020e483a6b6c8801c6)

Network: X Layer Mainnet (Chain ID: 196)

Processor Contract:

0x526B96238cc418d909005e2E2D79e327da4BD0f7

Circuit ID: 12

[@Xerxes_sama](https://x.com/Xerxes_sama) [@TapeOutWorld](https://x.com/TapeOutWorld) [@XLayerOfficial](https://x.com/XLayerOfficial) #XLayerHackathon
