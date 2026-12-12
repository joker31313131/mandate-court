// Step 3 (Dispute Path): a second delegation is granted, but the GenLayer
// MandateCourt verdict for mandate-2 is `revoke` (score 0 — evidence broke
// the mandate). The demo relayer reads that verdict and the principal calls
// disableDelegation on the DelegationManager. The agent then tries to
// redeem anyway: the transaction reverts and no funds move. That revert
// receipt is the on-chain proof the mandate was revoked.
import { parseUnits, encodeFunctionData, erc20Abi, formatUnits } from "viem";
import {
  Implementation, ScopeType, ExecutionMode,
  createDelegation, createExecution, toMetaMaskSmartAccount,
} from "@metamask/smart-accounts-kit";
import { DelegationManager } from "@metamask/smart-accounts-kit/contracts";
import {
  chain, publicClient, principal, agent, principalWallet, agentWallet, seller,
  loadProof, saveProof, waitTx,
} from "./lib.mjs";

const proof = loadProof();
if (!proof.token) throw new Error("run 01_setup_7702.mjs first");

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
console.log("dispute delegation signed");

// Relayer step (trust assumption stated in README): verdict revoke read
// from GenLayer IC evidence/ic-demo.json -> principal disables delegation.
const disableCalldata = DelegationManager.encode.disableDelegation({ delegation: signedDelegation });
const disableHash = await principalWallet.sendTransaction({
  to: smartAccount.environment.DelegationManager, data: disableCalldata, chain,
});
const disableReceipt = await waitTx(disableHash, "disableDelegation (revoke)");

const sellerBefore = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [seller] });
const principalBefore = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [principal.address] });

// Agent tries to redeem the revoked delegation anyway -> must revert.
const callData = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [seller, parseUnits("8", 18)] });
const execution = createExecution({ target: proof.token, callData });
const redeemCalldata = DelegationManager.encode.redeemDelegations({
  delegations: [[signedDelegation]],
  modes: [ExecutionMode.SingleDefault],
  executions: [[execution]],
});
let redeemHash, redeemStatus, revertReason = "";
try {
  // Explicit gas skips estimation so the revoked redeem lands on-chain and
  // produces a public reverted receipt instead of failing locally.
  redeemHash = await agentWallet.sendTransaction({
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

saveProof({
  dispute: {
    delegation: JSON.parse(JSON.stringify(signedDelegation, (_, v) => (typeof v === "bigint" ? v.toString() : v))),
    disableTx: disableHash, disableStatus: disableReceipt.status,
    redeemAttemptTx: redeemHash || null, redeemStatus, revertReason,
    sellerBalanceBefore: formatUnits(sellerBefore, 18), sellerBalanceAfter: formatUnits(sellerAfter, 18),
    principalBalanceBefore: formatUnits(principalBefore, 18), principalBalanceAfter: formatUnits(principalAfter, 18),
  },
});
console.log("dispute path done");
