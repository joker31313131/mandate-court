// Step 2 (Happy Path): the agent is paid ONLY because the GenLayer court
// returned a finalized `continue` verdict for this exact mandate + delegation.
//
// Flow (every gate is enforced on-chain, nothing is trusted from a file):
//   1. principal creates the mandate on GenLayer (agent address locked in)
//   2. principal signs the ERC-7710 delegation and BINDS its hash to the mandate
//   3. agent submits evidence, the court judges it live (LLM + consensus)
//   4. script reads the verdict from the contract and requires status
//      `continued` (a `revoked`, `evidence_submitted` or `active` mandate
//      aborts the run before any transaction is built)
//   5. authorize_action("redeem") must return authorized=true, including the
//      same delegation hash we bound
//   6. the agent redeems within the cap, then records the receipt hash with
//      record_execution, which consumes the verdict exactly once
import { parseUnits, encodeFunctionData, erc20Abi, formatUnits } from "viem";
import {
  Implementation, ScopeType, ExecutionMode,
  createDelegation, createExecution, toMetaMaskSmartAccount,
} from "@metamask/smart-accounts-kit";
import { DelegationManager } from "@metamask/smart-accounts-kit/contracts";
import { hashDelegation } from "@metamask/smart-accounts-kit/utils";
import {
  chain, publicClient, getPrincipal, getAgent, agentWallet, seller,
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
const EVIDENCE_URL = "https://ethereum.org/en/what-is-ethereum/";
const EVIDENCE_SUMMARY =
  "Researched ETH from the public ethereum.org page 'What is Ethereum': " +
  "Ethereum is a decentralized blockchain platform; ETH is its native " +
  "currency used for transaction fees and staking. Paid seller 8 MCT for " +
  "this research report, within the 10 MCT cap. No other purchases made.";

// 1. Mandate locked on GenLayer by the principal.
const { client: principalGl, account: principalAccount } = glWriter("principal");
const created = await glWrite(principalGl, "create_mandate", [
  MANDATE_TEXT, RUBRIC, AGENT_LABEL, agent.address, "10 MCT", "2026-12-20T00:00:00Z",
], "create_mandate");
const mandateCount = await principalGl.readContract({
  address: glDeployment().address,
  functionName: "get_mandate_count", args: [],
});
const mandateId = `mandate-${mandateCount.toString()}`;
console.log("mandate", mandateId, "principal", principalAccount.address);

// 2. Delegation signed by the principal, then bound to the mandate by hash.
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
  scope: {
    type: ScopeType.Erc20TransferAmount,
    tokenAddress: proof.token,
    maxAmount: parseUnits("10", 18),
  },
  caveats: [
    { type: "timestamp", afterThreshold: now - 60, beforeThreshold: now + 3600 },
    { type: "limitedCalls", limit: 3 },
  ],
});
const signature = await smartAccount.signDelegation({ delegation });
const signedDelegation = { ...delegation, signature };
const delegationHash = hashDelegation(signedDelegation);
await glWrite(principalGl, "bind_delegation", [
  mandateId, delegationHash, chain.id, principal.address, agent.address,
], "bind_delegation");
console.log("bound delegation", delegationHash);

// 3. Evidence from the agent, then the live judge.
const { client: agentGl, account: agentGlAccount } = glWriter("agent");
await glWrite(agentGl, "submit_evidence", [mandateId, EVIDENCE_URL, EVIDENCE_SUMMARY], "submit_evidence");
console.log("evidence submitted by", agentGlAccount.address);
await glWrite(agentGl, "judge", [mandateId], "judge");

// 4. Verdict is read from the contract, never from evidence/*.json.
const verdict = await readVerdict(mandateId);
console.log("verdict", JSON.stringify(verdict));
if (verdict.status !== "continued" || verdict.verdict !== "continue") {
  throw new Error(`refusing to redeem: mandate ${mandateId} is ${verdict.status}/${verdict.verdict}`);
}
if (verdict.delegation.delegation_hash !== delegationHash) {
  throw new Error("bound delegation hash does not match the delegation we hold");
}

// 5. Contract-side authorization gate.
const auth = await readAuthorization(mandateId, "redeem");
if (!auth.authorized) throw new Error(`contract refused redeem: ${auth.reason}`);
if (auth.delegation_hash !== delegationHash) throw new Error("authorization hash mismatch");
console.log("authorized:", auth.reason);

// 6. Redeem inside the cap, then consume the verdict with the receipt hash.
const balBefore = await publicClient.readContract({
  address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [seller],
});
const principalBefore = await publicClient.readContract({
  address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [principal.address],
});
const callData = encodeFunctionData({
  abi: erc20Abi, functionName: "transfer", args: [seller, parseUnits("8", 18)],
});
const execution = createExecution({ target: proof.token, callData });
const redeemCalldata = DelegationManager.encode.redeemDelegations({
  delegations: [[signedDelegation]],
  modes: [ExecutionMode.SingleDefault],
  executions: [[execution]],
});
const hash = await agentWallet().sendTransaction({
  to: smartAccount.environment.DelegationManager, data: redeemCalldata, chain,
});
const receipt = await waitTx(hash, "happy redeem 8 MCT to seller");
const balAfter = await publicClient.readContract({
  address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [seller],
});
const principalAfter = await publicClient.readContract({
  address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [principal.address],
});
console.log(`seller MCT ${formatUnits(balBefore, 18)} -> ${formatUnits(balAfter, 18)}`);
console.log(`principal MCT ${formatUnits(principalBefore, 18)} -> ${formatUnits(principalAfter, 18)}`);

await glWrite(agentGl, "record_execution", [mandateId, "redeem", hash], "record_execution");

// 7. Idempotency: the same verdict cannot be spent twice.
const afterConsume = await readAuthorization(mandateId, "redeem");
if (afterConsume.authorized) throw new Error("verdict was not consumed");
console.log("second redemption refused:", afterConsume.reason);

saveProof({
  happy: {
    mandate_id: mandateId,
    delegation_hash: delegationHash,
    delegation: JSON.parse(JSON.stringify(signedDelegation, (_, v) => (typeof v === "bigint" ? v.toString() : v))),
    redeemTx: hash, redeemStatus: receipt.status,
    seller, amountMCT: "8", capMCT: "10",
    verdict,
    sellerBalanceBefore: formatUnits(balBefore, 18), sellerBalanceAfter: formatUnits(balAfter, 18),
    principalBalanceBefore: formatUnits(principalBefore, 18), principalBalanceAfter: formatUnits(principalAfter, 18),
  },
});
console.log("happy path done");
