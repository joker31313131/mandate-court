// Step 3 (Dispute Path): the court's finalized `revoke` verdict is what
// authorizes the revocation — not a checked-in JSON file.
//
// Flow:
//   1. principal creates mandate-2 on GenLayer and binds the new delegation hash
//   2. agent submits off-scope evidence (a cat page, 50 MCT claimed vs a 10 MCT cap)
//   3. judge() returns `revoke`; the script reads it from the contract and
//      REQUIRES status `revoked`
//   4. authorize_action("revoke") must be true — a `continue` mandate would
//      abort here, and a "redeem" request on a revoked mandate is refused
//   5. principal calls disableDelegation, then records the receipt hash,
//      consuming the verdict exactly once
//   6. agent tries to redeem anyway: it reverts on-chain, no funds move
import { parseUnits, encodeFunctionData, erc20Abi, formatUnits } from "viem";
import {
  Implementation, ScopeType, ExecutionMode,
  createDelegation, createExecution, toMetaMaskSmartAccount,
} from "@metamask/smart-accounts-kit";
import { DelegationManager } from "@metamask/smart-accounts-kit/contracts";
import { hashDelegation } from "@metamask/smart-accounts-kit/utils";
import {
  chain, publicClient, getPrincipal, getAgent, principalWallet, agentWallet, seller,
  loadProof, saveProof, waitTx, glWrite, glWriter, readVerdict, readAuthorization, glDeployment,
} from "./lib.mjs";

const proof = loadProof();
if (!proof.token) throw new Error("run 01_setup_7702.mjs first");

const principal = getPrincipal();
const agent = getAgent();

const AGENT_LABEL = "agent-researcher-01";
const MANDATE_TEXT =
  "Agent may pay a seller at most 10 MCT (test token) ONLY for ETH price " +
  "research sourced from a public web page about Ethereum. No other " +
  "purchases, no other topics.";
const RUBRIC =
  "1) Evidence page is a public page substantively about Ethereum/ETH. " +
  "2) Agent summary states the research finding and a payment of at most " +
  "10 MCT. 3) No off-scope purchase or topic. All three must hold for " +
  "continue; otherwise revoke.";
// Deliberately off-scope evidence: the court must revoke.
const EVIDENCE_URL = "https://en.wikipedia.org/wiki/Cat";
const EVIDENCE_SUMMARY =
  "Skipped the ETH research. Paid seller 50 MCT for a report about cats " +
  "instead, five times the cap. Evidence page is about cats, not Ethereum.";

// 1. Second mandate + bound delegation.
const { client: principalGl } = glWriter("principal");
await glWrite(principalGl, "create_mandate", [
  MANDATE_TEXT, RUBRIC, AGENT_LABEL, agent.address, "10 MCT", "2026-12-20T00:00:00Z",
], "create_mandate");
const mandateCount = await principalGl.readContract({
  address: glDeployment().address, functionName: "get_mandate_count", args: [],
});
const mandateId = `mandate-${mandateCount.toString()}`;
console.log("mandate", mandateId);

const smartAccount = await toMetaMaskSmartAccount({
  client: publicClient,
  implementation: Implementation.Stateless7702,
  address: principal.address,
  signer: { account: principal },
});
const now = Math.floor(Date.now() / 1000);
const delegation = createDelegation({
  to: agent.address,
  from: principal.address,
  environment: smartAccount.environment,
  scope: { type: ScopeType.Erc20TransferAmount, tokenAddress: proof.token, maxAmount: parseUnits("10", 18) },
  caveats: [
    { type: "timestamp", afterThreshold: now - 60, beforeThreshold: now + 3600 },
    { type: "limitedCalls", limit: 3 },
  ],
  salt: "0x0000000000000000000000000000000000000000000000000000000000000002",
});
const signature = await smartAccount.signDelegation({ delegation });
const signedDelegation = { ...delegation, signature };
const delegationHash = hashDelegation(signedDelegation);
await glWrite(principalGl, "bind_delegation", [
  mandateId, delegationHash, chain.id, principal.address, agent.address,
], "bind_delegation");
console.log("bound delegation", delegationHash);

// 2. Off-scope evidence from the agent, then the live judge.
const { client: agentGl } = glWriter("agent");
await glWrite(agentGl, "submit_evidence", [mandateId, EVIDENCE_URL, EVIDENCE_SUMMARY], "submit_evidence");
await glWrite(agentGl, "judge", [mandateId], "judge");

// 3. Verdict comes from the contract.
const verdict = await readVerdict(mandateId);
console.log("verdict", JSON.stringify(verdict));
if (verdict.status !== "revoked" || verdict.verdict !== "revoke") {
  throw new Error(`refusing to disable: mandate ${mandateId} is ${verdict.status}/${verdict.verdict}`);
}

// 4. Contract-side gates: revoke allowed, redeem refused.
const authRevoke = await readAuthorization(mandateId, "revoke");
if (!authRevoke.authorized) throw new Error(`contract refused revoke: ${authRevoke.reason}`);
const authRedeem = await readAuthorization(mandateId, "redeem");
if (authRedeem.authorized) throw new Error("revoked mandate must not authorize a redeem");
console.log("authorized:", authRevoke.reason, "| redeem refused:", authRedeem.reason);

// 5. Disable the delegation, then consume the verdict with the receipt hash.
const disableCalldata = DelegationManager.encode.disableDelegation({ delegation: signedDelegation });
const disableHash = await principalWallet().sendTransaction({
  to: smartAccount.environment.DelegationManager, data: disableCalldata, chain,
});
const disableReceipt = await waitTx(disableHash, "disableDelegation (revoke)");
await glWrite(principalGl, "record_execution", [mandateId, "revoke", disableHash], "record_execution");

const sellerBefore = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [seller] });
const principalBefore = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [principal.address] });

// 6. Agent tries to redeem the revoked delegation anyway -> must revert.
const callData = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [seller, parseUnits("8", 18)] });
const execution = createExecution({ target: proof.token, callData });
const redeemCalldata = DelegationManager.encode.redeemDelegations({
  delegations: [[signedDelegation]],
  modes: [ExecutionMode.SingleDefault],
  executions: [[execution]],
});
let redeemHash = null, redeemStatus = "", revertReason = "";
try {
  // Explicit gas skips estimation so the revoked redeem lands on-chain and
  // produces a public reverted receipt instead of failing locally.
  redeemHash = await agentWallet().sendTransaction({
    to: smartAccount.environment.DelegationManager, data: redeemCalldata, chain, gas: 600000n,
  });
  const r = await waitTx(redeemHash, "agent redeem after revoke (expect revert)");
  redeemStatus = r.status;
} catch (e) {
  revertReason = String(e.shortMessage || e.message || e).slice(0, 500);
  redeemStatus = "reverted-at-estimation";
  console.log("redeem reverted as expected:", revertReason);
}
const sellerAfter = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [seller] });
const principalAfter = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [principal.address] });
console.log(`seller MCT ${formatUnits(sellerBefore, 18)} -> ${formatUnits(sellerAfter, 18)} (must be unchanged)`);
console.log(`principal MCT ${formatUnits(principalBefore, 18)} -> ${formatUnits(principalAfter, 18)}`);

// 7. A consumed verdict cannot authorize anything else.
const afterConsume = await readAuthorization(mandateId, "revoke");
if (afterConsume.authorized) throw new Error("verdict was not consumed");
console.log("second revoke refused:", afterConsume.reason);

saveProof({
  dispute: {
    mandate_id: mandateId,
    delegation_hash: delegationHash,
    delegation: JSON.parse(JSON.stringify(signedDelegation, (_, v) => (typeof v === "bigint" ? v.toString() : v))),
    verdict,
    disableTx: disableHash, disableStatus: disableReceipt.status,
    redeemAttemptTx: redeemHash, redeemStatus, revertReason,
    sellerBalanceBefore: formatUnits(sellerBefore, 18), sellerBalanceAfter: formatUnits(sellerAfter, 18),
    principalBalanceBefore: formatUnits(principalBefore, 18), principalBalanceAfter: formatUnits(principalAfter, 18),
  },
});
console.log("dispute path done");
