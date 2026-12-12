---
name: mandate-court
description: Reproduce Mandate Court — MetaMask ERC-7710 delegated authority judged by a GenLayer Intelligent Contract (Internet Court). Use to deploy the mandate judge on Studio Next, grant a capped ERC-7710 delegation on Base Sepolia, run happy/dispute scenarios, render the demo UI and 42s video.
---

# Mandate Court — reproduction skill

## What it proves

An agent's ERC-7710 delegation lives or dies by an Internet Court verdict:
GenLayer validators fetch the agent's evidence live, judge it against a
locked natural-language mandate rubric under the Equivalence Principle, and
the verdict either lets the agent redeem (seller paid) or revokes the
mandate (`disableDelegation`, redemption reverts, funds never move).

## Prerequisites

- Node ≥ 22, ffmpeg (video), Python 3 (UI server).
- GenLayer Studio Next signer with test GEN (chain 61999,
  RPC https://studio.genlayer.com/api).
- Base Sepolia principal with faucet gas
  (https://faucets.chain.link/base-sepolia — captcha + GitHub login;
  programmatic faucets are gated, see evidence/faucet-gate.md).
- Keys via env `PRINCIPAL_PRIVATE_KEY` / `AGENT_PRIVATE_KEY`. Never commit
  keys; never put them in the project folder.

## Steps

1. `npm install` (viem + @metamask/smart-accounts-kit).
2. Verify environment: `node scripts/00_spike_env.mjs` — DelegationManager
   `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3` on Base Sepolia (84532).
3. Deploy + demo the judge: `node scripts/ic-run.mjs`.
   Contract `contracts/mandate_judge.py`, header Depends v0.4.0 (v0.3.0 is
   rejected by Studio Next). Expected: mandate-1 verdict continue/100,
   mandate-2 verdict revoke/0. Writes need fees via
   `estimateTransactionFeesForWrite`.
4. ERC-7710 execution, in order:
   `01_setup_7702.mjs` (fund agent, deploy MCT test token, EIP-7702 upgrade
   principal to EIP7702StatelessDeleGatorImpl),
   `02_happy_path.mjs` (delegation cap 10 MCT/3 calls/1h, agent redeems
   8 MCT to seller after continue verdict),
   `03_dispute_path.mjs` (second delegation, principal disableDelegation
   after revoke verdict, agent redeem attempt reverts).
   Results land in `evidence/evm-proof.json`.
5. UI: fill `evidence/proof.json`, `python3 -m http.server`, open
   `/web/index.html`. Screenshot with Playwright for the video.
6. Video: `cd video && npx remotion render MandateCourt
   ../out/mandate-court-demo.mp4` — 1080×1920, 30fps, 42s, three official
   logos (Internet Court, GenLayer, MetaMask; sources in
   web/logos/SOURCES.md). Verify duration with ffprobe (must be ≤45s) and
   extract preview frames with ffmpeg.

## Honesty rules

- State the relayer trust assumption; never claim GenLayer cancels
  ERC-7710 without the disableDelegation effect path.
- Label pending steps pending. No mock tx hashes, no fabricated verdicts.
- Testnets only; MCT is a valueless test token.
