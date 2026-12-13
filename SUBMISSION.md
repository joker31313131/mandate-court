# Portal submission — copy-paste pack (English)

Mission: Internet Court: Partner Demo Lab (mission 101)
Partner: MetaMask (ERC-7710 delegations)

Title:
Mandate Court — an agent's ERC-7710 mandate on trial before Internet Court

Description:
Mandate Court judges the agent's delegated authority itself. A principal
grants an agent a bounded MetaMask ERC-7710 delegation (EIP-7702
principal, 10 MCT test-token cap, limited calls, expiry) on Base Sepolia,
while the natural-language mandate and rubric are locked in a GenLayer
Intelligent Contract. Internet Court validators fetch the agent's
evidence live and reach Equivalence-Principle consensus. Happy path:
evidence honours the mandate, verdict CONTINUE (score 100), agent redeems
the delegation and the seller is paid. Dispute path: evidence breaks the
mandate (off-scope, 5x cap), verdict REVOKE (score 0), delegation is
disabled on the DelegationManager and the agent's redemption reverts —
funds never move. The relayer trust assumption is stated honestly in the
README; GenLayer decides, disableDelegation enforces.

Live GenLayer proof (Studio Next, chain 61999):
- MandateCourt: 0x220096F85412C8dc1A7F22564289f34B87871f73
- Deploy tx: 0xdcdb9e3a6f599485ed52895d8cee529586992bae54a8a687a8a2ac8d68558f82
- Happy judge tx (continue/100): 0x6f77c8d7315ff6aa8014e004b9d2d6e9eb7bc35896c7b4512b2109facf7bd0c9
- Dispute judge tx (revoke/0): 0x1a0c2e1fd78a1081e70b6dcbe71f33a4ca5b612a0e63dd654fe534c4e88a9f68

Live Base Sepolia proof (chain 84532, MetaMask ERC-7710):
- MCT test token: 0xfbb2edbf50d0da02e7b7d7b10c983bf083736280
- EIP-7702 upgrade principal: 0x4944223758c7f7b011d1d2feae4ac793c54b4ec2251037248d129b2725d5e385
- Happy redeemDelegation (seller paid 8 MCT, principal 1000 -> 992): 0xb6b9d0af3b34b1b6da82299603691d1a6c61e518258a93f5a9ded3f25b532e09
- Dispute disableDelegation: 0x1d7260109948583fc65f8a87e6e605871829f9f36e05403f2f0437844481d456
- Revoked redeem attempt (reverted on-chain, balances unchanged): 0x02da5428f873ccf7f0a58f2436ced4485698fbd15481d7aa36e40b90d0e16db6

Evidence links:
- Repo: https://github.com/joker31313131/mandate-court
- Live demo UI: https://joker31313131.github.io/mandate-court/
- Video: out/mandate-court-demo.mp4 (42s, three logos: Internet Court,
  GenLayer, MetaMask) — upload and paste link here
- Contract explorer: https://explorer-studio.genlayer.com/address/0x220096F85412C8dc1A7F22564289f34B87871f73

Before submitting (owner checklist):
1. DONE — Base Sepolia gas claimed, scripts 01-03 executed live, EVM tx
   hashes in ONCHAIN_PROOF.md, video re-rendered with redeem/revert proof.
2. DONE — owner visually inspected video (passed), repo pushed public, live demo deployed.
3. Owner submits from own Portal account before deadline.
