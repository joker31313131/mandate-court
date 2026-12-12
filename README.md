# Mandate Court — Internet Court × GenLayer × MetaMask ERC-7710

**AI agent with your wallet. Who stops it?**

Mandate Court puts an agent's delegated authority itself on trial. A
principal grants an agent a bounded **MetaMask ERC-7710 delegation**
(EIP-7702 principal, ERC20 cap, limited calls, expiry). The human-language
mandate and its judging rubric are locked in a **GenLayer Intelligent
Contract**. When the agent claims it did the work, **Internet Court**
validators fetch the evidence live and reach consensus on whether the
mandate was honoured:

- **Continue** → the agent redeems the delegation and the seller is paid.
- **Revoke** → the delegation is disabled on the DelegationManager and the
  agent's redemption **reverts**. Funds never move.

What is judged is not an escrow payment — it is the agent's mandate to act
at all. That is the difference from escrow/settlement demos.

## Live proof (GenLayer Studio Next, chain 61999)

| Item | Value |
|---|---|
| MandateCourt contract | `0x220096F85412C8dc1A7F22564289f34B87871f73` |
| Deploy tx | `0xdcdb9e3a6f599485ed52895d8cee529586992bae54a8a687a8a2ac8d68558f82` |
| Happy mandate-1 judge tx | `0x6f77c8d7315ff6aa8014e004b9d2d6e9eb7bc35896c7b4512b2109facf7bd0c9` → **continue, score 100** |
| Dispute mandate-2 judge tx | `0x1a0c2e1fd78a1081e70b6dcbe71f33a4ca5b612a0e63dd654fe534c4e88a9f68` → **revoke, score 0** |

Explorer: https://explorer-studio.genlayer.com/address/0x220096F85412C8dc1A7F22564289f34B87871f73

Full hashes, reasoning, and status: [ONCHAIN_PROOF.md](ONCHAIN_PROOF.md),
[evidence/ic-demo.json](evidence/ic-demo.json).

## Base Sepolia ERC-7710 layer

- DelegationManager `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3`
  (verified live, 11,503 bytes), EIP7702StatelessDeleGatorImpl
  `0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B`, enforcers for
  Erc20TransferAmount / LimitedCalls / Timestamp — see
  [evidence/erc7710-environment.json](evidence/erc7710-environment.json).
- Principal `0x7dD6523216222374253D33097C62d28B3eb4e28B`,
  agent `0x4aeBe9B5343415f8b32BA9E560ce1aF634e3498B`.
- Scripts `01`–`03` executed setup → happy redeem → dispute
  disable+revert end-to-end on Base Sepolia (13 Dec 2026). MCT token
  `0xfbb2edbf50d0da02e7b7d7b10c983bf083736280`; happy redeem `0xb6b9d0af3b34b1b6da82299603691d1a6c61e518258a93f5a9ded3f25b532e09`
  (principal 1000 → 992 MCT, seller 0 → 8 MCT); disableDelegation
  `0x1d7260109948583fc65f8a87e6e605871829f9f36e05403f2f0437844481d456`; revoked redeem attempt
  `0x02da5428f873ccf7f0a58f2436ced4485698fbd15481d7aa36e40b90d0e16db6` reverted on-chain
  (balances unchanged). Full hashes in [ONCHAIN_PROOF.md](ONCHAIN_PROOF.md).
  No step is mocked.

## Trust assumptions (stated honestly)

GenLayer produces a decision; it does not magically cancel ERC-7710. The
effect path is: verdict stored on-chain in MandateCourt → demo relayer
reads the finalized verdict → principal calls `disableDelegation` on the
DelegationManager → future redemptions revert. The relayer is trusted to
relay correctly in this demo (manual demo relay mode); the principal also
keeps an emergency revoke path at all times. Production hardening would
replace the relayer with a bridge/light-client verification of the
GenLayer decision.

## Reproduce

```bash
npm install
# 1. GenLayer judge (Studio Next): deploy + two verdict demos
node scripts/ic-run.mjs            # needs a funded Studio Next signer
# 2. Base Sepolia: claim faucet gas for the principal first
#    https://faucets.chain.link/base-sepolia
PRINCIPAL_PRIVATE_KEY=0x… AGENT_PRIVATE_KEY=0x… node scripts/01_setup_7702.mjs
PRINCIPAL_PRIVATE_KEY=0x… AGENT_PRIVATE_KEY=0x… node scripts/02_happy_path.mjs
PRINCIPAL_PRIVATE_KEY=0x… AGENT_PRIVATE_KEY=0x… node scripts/03_dispute_path.mjs
# 3. UI (reads evidence/proof.json)
python3 -m http.server 8791       # open /web/index.html
# 4. Video (Remotion, 42s, 1080x1920)
cd video && npx remotion render MandateCourt ../out/mandate-court-demo.mp4
```

Never commit private keys. Scripts read keys from env vars or a key
directory outside the repo.

## Layout

- `contracts/mandate_judge.py` — GenLayer Intelligent Contract
- `contracts/TestToken.sol` — MCT test token (no value, Base Sepolia)
- `scripts/` — IC runner + ERC-7710 setup/happy/dispute
- `web/` — one-page demo UI, official logos in `web/logos/` (sources noted)
- `video/` — Remotion composition, 42s vertical demo
- `evidence/` — deployment, verdicts, environment, faucet gate, UI preview
- `out/mandate-court-demo.mp4` — rendered demo video (≤45s)

Testnets only. MCT is a test token with no monetary value.
