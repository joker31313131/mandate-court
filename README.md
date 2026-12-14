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

## The verdict is enforced, not consulted

The first version of this repo had a hole: the EVM scripts moved funds
without ever reading the GenLayer verdict, and any address could overwrite a
mandate's evidence. Both are fixed in the contract itself, so the fix does
not depend on a script being honest.

1. **Evidence is participant-only.** `submit_evidence` rejects any sender
   that is not the mandate's `principal` or `agent_address`, and refuses to
   replace evidence once the mandate has been judged.
2. **The verdict is bound to one exact delegation.** After signing, the
   principal calls `bind_delegation(mandate_id, delegation_hash, chain_id,
   delegator, delegate)`. `delegator` must equal the principal, `delegate`
   must equal the agent locked at creation, and `judge` refuses to run on an
   unbound mandate. A verdict therefore cannot be replayed against a
   different delegation.
3. **The scripts refuse to act without a finalized verdict.** `02` and `03`
   read `get_verdict(mandate_id)` from the contract (never from
   `evidence/*.json`) and abort unless `status` is `continued` / `revoked`
   with the matching verdict, then call `authorize_action(mandate_id,
   "redeem"|"revoke")` and abort if `authorized` is false.
4. **Payment/cap evidence is bound to an authenticated execution record.**
   `record_execution(mandate_id, action, tx_hash)` stores the receipt hash of
   the redeem/disable transaction, is callable only by a participant, and
   refuses a second call — the verdict is spendable exactly once. That hash
   is the on-chain anchor for "this mandate paid this much", not a claim in a
   summary.

## Live proof (GenLayer Studio Next, chain 61999)

| Item | Value |
|---|---|
| MandateCourt contract (v0.5.0) | `0x30F5602303874e62Fa91418211c51a0B96394519` |
| Deploy tx | `0x7d2a1b0c2ca4cdd36a6c1bd0b682588d8b110aacc2cfdadde69dcb95bbc35b61` |
| Previous contract (v0.4.0, kept for history) | `0x220096F85412C8dc1A7F22564289f34B87871f73` |

Explorer: https://explorer-studio.genlayer.com/address/0x30F5602303874e62Fa91418211c51a0B96394519

Judge verdicts, delegation bindings, and the consumed execution records are
written to `evidence/ic-e2e.json`. Full hashes and reasoning live there and
in [ONCHAIN_PROOF.md](ONCHAIN_PROOF.md).

## Base Sepolia ERC-7710 layer

- DelegationManager `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3`
  (verified live, 11,503 bytes), EIP7702StatelessDeleGatorImpl
  `0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B`, enforcers for
  Erc20TransferAmount / LimitedCalls / Timestamp — see
  [evidence/erc7710-environment.json](evidence/erc7710-environment.json).
- Scripts `01`–`03` executed setup → happy redeem → dispute
  disable+revert end-to-end on Base Sepolia (13 Dec 2026). MCT token
  `0xfbb2edbf50d0da02e7b7d7b10c983bf083736280`; happy redeem `0xb6b9d0af3b34b1b6da82299603691d1a6c61e518258a93f5a9ded3f25b532e09`
  (principal 1000 → 992 MCT, seller 0 → 8 MCT); disableDelegation
  `0x1d7260109948583fc65f8a87e6e605871829f9f36e05403f2f0437844481d456`; revoked redeem attempt
  `0x02da5428f873ccf7f0a58f2436ced4485698fbd15481d7aa36e40b90d0e16db6` reverted on-chain
  (balances unchanged). Full hashes in [ONCHAIN_PROOF.md](ONCHAIN_PROOF.md).
  No step is mocked.

## Configuration (no author paths)

Nothing in the repo points at a developer's machine. Every value is either
an environment variable or a file under a configurable directory.

| Variable | Purpose | Default |
|---|---|---|
| `PRINCIPAL_PRIVATE_KEY` | Base Sepolia + GenLayer signer for the principal | `$MANDATE_KEY_DIR/principal.key` |
| `AGENT_PRIVATE_KEY` | Base Sepolia + GenLayer signer for the agent | `$MANDATE_KEY_DIR/agent.key` |
| `MANDATE_KEY_DIR` | directory holding `principal.key` / `agent.key` | `~/.mandate-court/keys` |
| `BASE_SEPOLIA_RPC` | EVM RPC endpoint | `https://sepolia.base.org` |
| `MANDATE_COURT_ADDRESS` | deployed GenLayer contract | `evidence/ic-deployment.json` |
| `GENLAYER_CHAIN` | `studionet` \| `testnetAsimov` \| `testnetBradbury` | `studionet` |
| `GENLAYER_SIGNER` | `principal` or `agent` for `ic-run.mjs` | `principal` |

Key files are read at runtime, never printed, and never written inside the
repository. GenLayer accounts are secp256k1, so the same principal key signs
the EVM delegation and the GenLayer transactions — which is exactly why the
delegator address on both sides matches.

## Reproduce

```bash
npm install

# 1. GenLayer: deploy the court and run both scenarios end-to-end
export MANDATE_KEY_DIR=~/.mandate-court/keys     # principal.key, agent.key
node scripts/ic-run.mjs schema                   # contract ABI check
node scripts/ic-run.mjs deploy                   # writes evidence/ic-deployment.json
node scripts/ic-run.mjs demo                     # create → bind → evidence → judge → record

# 2. Base Sepolia: claim faucet gas for the principal first
#    https://faucets.chain.link/base-sepolia
node scripts/01_setup_7702.mjs
node scripts/02_happy_path.mjs                   # aborts unless verdict == continue
node scripts/03_dispute_path.mjs                 # aborts unless verdict == revoke

# 3. Static checks over the recorded evidence
npm test
```

`02_happy_path.mjs` will not send a single transaction if the mandate is
still `active`, `evidence_submitted`, or `revoked`; it prints the verdict it
read and exits non-zero. Same for `03_dispute_path.mjs` and `continued`.

## Layout

- `contracts/mandate_judge.py` — GenLayer Intelligent Contract (v0.5.0)
- `contracts/TestToken.sol` — MCT test token (no value, Base Sepolia)
- `scripts/` — IC runner + ERC-7710 setup/happy/dispute + one-shot verifier
- `web/` — one-page demo UI, official logos in `web/logos/` (sources noted)
- `video/` — Remotion composition, 42s vertical demo
- `evidence/` — deployment, verdicts, environment, faucet gate, UI preview
- `out/mandate-court-demo.mp4` — rendered demo video (≤45s)

## Trust assumptions (stated honestly)

GenLayer produces a decision; it cannot itself cancel an ERC-7710
delegation on another chain. The effect path is: verdict stored on-chain in
MandateCourt → the executor reads the finalized verdict via
`authorize_action` → the principal calls `disableDelegation` (revoke) or the
agent redeems inside the cap (continue). The executor is still a relayer in
this demo; what changed is that it can no longer act on a verdict that does
not exist, on the wrong mandate, on the wrong delegation, or twice. A
production deployment replaces the relayer with a bridge/light-client proof
of the GenLayer decision, and the principal keeps an emergency revoke path at
all times.

Testnets only. MCT is a test token with no monetary value.
