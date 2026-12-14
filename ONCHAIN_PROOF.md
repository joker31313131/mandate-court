# On-chain proof — Mandate Court

Everything below is public-chain state. Nothing is a screenshot claim: every
number was re-read from the chain by `npm test` (`scripts/04_verify.mjs`),
which exits non-zero if a claim fails.

## GenLayer Studio Next (chain 61999) — LIVE

- MandateCourt **v0.5.0**: `0x30F5602303874e62Fa91418211c51a0B96394519`
  https://explorer-studio.genlayer.com/address/0x30F5602303874e62Fa91418211c51a0B96394519
- Deploy tx: `0x7d2a1b0c2ca4cdd36a6c1bd0b682588d8b110aacc2cfdadde69dcb95bbc35b61` (ACCEPTED, result 1)
- Previous v0.4.0 (kept for history, no binding/authorization): `0x220096F85412C8dc1A7F22564289f34B87871f73`

### Why v0.5.0 exists

The reviewed version let the EVM scripts move funds without reading the
verdict, let any address replace a mandate's evidence, and anchored the
payment only to a summary sentence. v0.5.0 closes those in the contract
itself: participant-only evidence, one-time delegation binding, a
`record_execution` that spends a verdict exactly once against a real tx hash,
and `authorize_action` as the mandatory read gate.

### Happy Path — mandate-4 → CONTINUE, score 100

Mandate: agent may pay a seller at most 10 MCT only for research about
Ethereum from a public page. Evidence:
https://ethereum.org/en/what-is-ethereum/

- Delegation bound: `hashDelegation` = `0x44db4a5dfd228ee3406638ca38b830d5b5f4287ca173042b0058b05ba25b2826`
  (the exact ERC-7710 delegation from the happy redeem below)
- `authorize_action("mandate-4","redeem")` before consumption → `authorized: true`,
  returning chain_id 84532, delegator principal, delegate agent
- `authorize_action("mandate-4","revoke")` → `authorized: false`
  ("verdict continue permits redeem, not revoke")
- Verdict: `continue` / status `continued` / score 100
- Execution record: action `redeem`, tx
  `0xb6b9d0af3b34b1b6da82299603691d1a6c61e518258a93f5a9ded3f25b532e09`
- After consumption: `authorize_action(...)` → `authorized: false`
  ("verdict already consumed")

### Dispute Path — mandate-5 → REVOKE, score 0

Same mandate. Evidence: https://en.wikipedia.org/wiki/Cat (summary admits
skipping the research and paying 50 MCT, 5× cap, for a cat report).

- Delegation bound: `0xbabb8348ef2f11859dd294f27eaf76e754b3a910607dbb3569718510ea3844ee`
- `authorize_action("mandate-5","revoke")` before consumption → `authorized: true`
- `authorize_action("mandate-5","redeem")` → `authorized: false`
- Verdict: `revoke` / status `revoked` / score 0
- Execution record: action `revoke`, tx
  `0x1d7260109948583fc65f8a87e6e605871829f9f36e05403f2f0437844481d456`
- After consumption: `authorized: false` ("verdict already consumed")

Raw records, including the full verdict reasoning: `evidence/ic-e2e.json`
(`npm test` re-reads the contract and the Base Sepolia receipts to check each
line of it).

## Base Sepolia ERC-7710 (chain 84532) — LIVE, EXECUTED 13 Dec 2026

Verified live environment (evidence/erc7710-environment.json):

- DelegationManager: `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3` (11,503 B)
- EIP7702StatelessDeleGatorImpl: `0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B`
- ERC20TransferAmountEnforcer: `0xf100b0819427117EcF76Ed94B358B1A5b5C6D2Fc`
- LimitedCallsEnforcer: `0x04658B29F6b82ed55274221a06Fc97D318E25416`
- TimestampEnforcer: `0x1046bb45C8d673d4ea75321280DB34899413c069`
- Principal: `0x7dD6523216222374253D33097C62d28B3eb4e28B`
- Agent: `0x4aeBe9B5343415f8b32BA9E560ce1aF634e3498B`
- Seller: `0x000000000000000000000000000000000000dEaD`
- MCT test token: `0xfbb2edbf50d0da02e7b7d7b10c983bf083736280`

### Setup

- Fund agent gas (0.002 ETH): `0xf8e724c59202c7fa7e8bf709dd8fbac87b60f4ff88579ec662835c23870b6de0`
- Deploy MCT test token (1000 MCT to principal): `0x96e61a634fde672b1273b787f33f689daab4d61c7af6d6a50c91d2180bab4c15`
- EIP-7702 upgrade principal: `0x4944223758c7f7b011d1d2feae4ac793c54b4ec2251037248d129b2725d5e385`
  Principal code after upgrade: `0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b`
  (a first attempt `0xba964888...` silently set no code because the
  authorization lacked `executor:"self"`; fixed in `01_setup_7702.mjs`)

### Happy Path — redeemDelegation, seller paid 8 MCT

- Redeem tx: `0xb6b9d0af3b34b1b6da82299603691d1a6c61e518258a93f5a9ded3f25b532e09` (status success, block 70978178)
- PRINCIPAL: 1000 → 992 MCT · SELLER: 0 → 8 MCT (cap 10 MCT respected)

### Dispute Path — disableDelegation + redeem reverts

- disableDelegation tx: `0x1d7260109948583fc65f8a87e6e605871829f9f36e05403f2f0437844481d456` (success, block 70978241)
- Agent redeem attempt after revoke: `0x02da5428f873ccf7f0a58f2436ced4485698fbd15481d7aa36e40b90d0e16db6` (**reverted**, block 70978245)
- PRINCIPAL: 992 → 992 MCT · SELLER: 8 → 8 MCT — funds never moved

Raw records: evidence/evm-proof.json (signed delegations included).
