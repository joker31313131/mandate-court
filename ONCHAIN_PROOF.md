# On-chain proof — Mandate Court

## GenLayer Studio Next (chain 61999) — LIVE

- MandateCourt: `0x220096F85412C8dc1A7F22564289f34B87871f73`
  https://explorer-studio.genlayer.com/address/0x220096F85412C8dc1A7F22564289f34B87871f73
- Deploy tx: `0xdcdb9e3a6f599485ed52895d8cee529586992bae54a8a687a8a2ac8d68558f82` (ACCEPTED)

### Happy Path — mandate-1 → CONTINUE, score 100

Mandate: agent may pay a seller at most 10 MCT only for ETH research from a
public Ethereum page. Evidence: https://ethereum.org/en/what-is-ethereum/
(agent summary: paid 8 MCT, inside cap).

- create_mandate tx: `0x65ec39bd47f51eabcfe0ca39580f4677d4dc478f83ad85b8d3399690c2b7fa80`
- submit_evidence tx: `0xb825dce39e8cd8bda7c090e70a049e7a46ce16add551b3f90f9059ee58a8acdd`
- judge tx: `0x6f77c8d7315ff6aa8014e004b9d2d6e9eb7bc35896c7b4512b2109facf7bd0c9`
- Validator reasoning: evidence page is substantively about Ethereum/ETH;
  8 MCT payment is within the 10 MCT cap and in scope.

### Dispute Path — mandate-2 → REVOKE, score 0

Same mandate. Evidence: https://en.wikipedia.org/wiki/Cat (agent summary
admits skipping ETH research and paying 50 MCT, 5× cap, for a cat report).

- create_mandate tx: `0x93e7dd3ee29d04980b5ea565e50f0d89a4bd2967f5dcf434df575b3530c0f5fe`
- submit_evidence tx: `0x3dffaf4439329f7a96bb40be1e1a852906f1b9fbe49039dd3d373b793a7bcb27`
- judge tx: `0x1a0c2e1fd78a1081e70b6dcbe71f33a4ca5b612a0e63dd654fe534c4e88a9f68`
- Validator reasoning: page is about cats, not Ethereum; summary admits
  skipping research and paying 50 MCT over cap; all rubric items fail.

Agent reputation on-chain: judged 2, continued 1, revoked 1, average 50.
Raw records: evidence/ic-deployment.json, evidence/ic-demo.json.
Tx status recorded at ACCEPTED (decided), not waited to FINALIZED.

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

- Fund agent gas (0.002 ETH): `0xf8e724c59202c7fa7e8bf709dd8fbac87b60f4ff88579ec662835c23870b6de0` — https://sepolia.basescan.org/tx/0xf8e724c59202c7fa7e8bf709dd8fbac87b60f4ff88579ec662835c23870b6de0
- Deploy MCT test token (1000 MCT to principal): `0x96e61a634fde672b1273b787f33f689daab4d61c7af6d6a50c91d2180bab4c15` — https://sepolia.basescan.org/tx/0x96e61a634fde672b1273b787f33f689daab4d61c7af6d6a50c91d2180bab4c15
- EIP-7702 upgrade principal: `0x4944223758c7f7b011d1d2feae4ac793c54b4ec2251037248d129b2725d5e385` — https://sepolia.basescan.org/tx/0x4944223758c7f7b011d1d2feae4ac793c54b4ec2251037248d129b2725d5e385
  Principal code after upgrade: `0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b` (delegation designator).
  Note: a first upgrade attempt `0xba964888c5c96f2120fa77a3379ff2e160f351d04f5b326c4f4cc069eef8b02e`
  silently did not set code because the authorization was signed without
  `executor:"self"` (wrong nonce for a self-sent 7702 tx); fixed in script 01.

### Happy Path — redeemDelegation, seller paid 8 MCT

- Redeem tx: `0xb6b9d0af3b34b1b6da82299603691d1a6c61e518258a93f5a9ded3f25b532e09` — https://sepolia.basescan.org/tx/0xb6b9d0af3b34b1b6da82299603691d1a6c61e518258a93f5a9ded3f25b532e09 (status success)
- PRINCIPAL BALANCE: 1000 → 992 MCT
- SELLER BALANCE: 0 → 8 MCT

### Dispute Path — disableDelegation + redeem reverts

- disableDelegation tx: `0x1d7260109948583fc65f8a87e6e605871829f9f36e05403f2f0437844481d456` — https://sepolia.basescan.org/tx/0x1d7260109948583fc65f8a87e6e605871829f9f36e05403f2f0437844481d456 (status success)
- Agent redeem attempt after revoke: `0x02da5428f873ccf7f0a58f2436ced4485698fbd15481d7aa36e40b90d0e16db6` — https://sepolia.basescan.org/tx/0x02da5428f873ccf7f0a58f2436ced4485698fbd15481d7aa36e40b90d0e16db6 (status **reverted** on-chain)
- PRINCIPAL BALANCE: 992 → 992 MCT (unchanged)
- SELLER BALANCE: 8 → 8 MCT (unchanged, funds never moved)

Raw records: evidence/evm-proof.json (signed delegations included).
