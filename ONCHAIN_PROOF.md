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

## Base Sepolia ERC-7710 (chain 84532) — SCRIPTED, PENDING GAS FAUCET

Verified live environment (evidence/erc7710-environment.json):

- DelegationManager: `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3` (11,503 B)
- EIP7702StatelessDeleGatorImpl: `0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B`
- ERC20TransferAmountEnforcer: `0xf100b0819427117EcF76Ed94B358B1A5b5C6D2Fc`
- LimitedCallsEnforcer: `0x04658B29F6b82ed55274221a06Fc97D318E25416`
- TimestampEnforcer: `0x1046bb45C8d673d4ea75321280DB34899413c069`
- Principal: `0x7dD6523216222374253D33097C62d28B3eb4e28B`
- Agent: `0x4aeBe9B5343415f8b32BA9E560ce1aF634e3498B`

Execution scripts 01–03 are complete and syntax/API verified. They have
not run yet because both wallets hold 0 Base Sepolia ETH and every
programmatic faucet is captcha/login/mainnet-gated (full log:
evidence/faucet-gate.md). One manual claim unlocks everything:

1. https://faucets.chain.link/base-sepolia → paste principal address →
   captcha + GitHub → 0.5 ETH (demo needs <0.01).
2. Or https://faucet.quicknode.com/base/sepolia (bot check, no GitHub).
3. Then: `node scripts/01_setup_7702.mjs && node scripts/02_happy_path.mjs
   && node scripts/03_dispute_path.mjs` — tx hashes land in
   evidence/evm-proof.json and get appended here.

No EVM tx hash is claimed until it exists.
