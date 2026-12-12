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

Evidence links:
- Repo: (fill after public push — hard stop until owner confirms)
- Video: out/mandate-court-demo.mp4 (42s, three logos: Internet Court,
  GenLayer, MetaMask) — upload and paste link here
- Contract explorer: https://explorer-studio.genlayer.com/address/0x220096F85412C8dc1A7F22564289f34B87871f73

Before submitting (owner checklist):
1. Claim Base Sepolia faucet gas for principal
   0x7dD6523216222374253D33097C62d28B3eb4e28B
   (https://faucets.chain.link/base-sepolia).
2. Agent runs scripts 01-03, appends EVM tx hashes to ONCHAIN_PROOF.md,
   re-renders video with redeem/revert proof.
3. Owner visually inspects video + UI, confirms public repo push.
4. Owner submits from own Portal account before deadline.
