// Step 2 (Happy Path): principal grants ERC-7710 delegation capped at
// 10 MCT / 3 calls / 1h expiry. GenLayer MandateCourt verdict for
// mandate-1 is `continue` (score 100, see evidence/ic-demo.json), so the
// agent redeems the delegation to pay the seller 8 MCT — inside the cap.
import { parseUnits, encodeFunctionData, erc20Abi, formatUnits } from "viem";
import {
  Implementation, ScopeType, ExecutionMode,
  createDelegation, createExecution, toMetaMaskSmartAccount,
} from "@metamask/smart-accounts-kit";
import { DelegationManager } from "@metamask/smart-accounts-kit/contracts";
import {
  chain, publicClient, principal, agent, agentWallet, seller,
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
});
const signature = await smartAccount.signDelegation({ delegation });
const signedDelegation = { ...delegation, signature };
console.log("delegation signed (cap 10 MCT, 3 calls, 1h)");

const balBefore = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [seller] });
const principalBefore = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [principal.address] });
const callData = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [seller, parseUnits("8", 18)] });
const execution = createExecution({ target: proof.token, callData });
const redeemCalldata = DelegationManager.encode.redeemDelegations({
  delegations: [[signedDelegation]],
  modes: [ExecutionMode.SingleDefault],
  executions: [[execution]],
});
const hash = await agentWallet.sendTransaction({
  to: smartAccount.environment.DelegationManager, data: redeemCalldata, chain,
});
const receipt = await waitTx(hash, "happy redeem 8 MCT to seller");
const balAfter = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [seller] });
const principalAfter = await publicClient.readContract({ address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [principal.address] });
console.log(`seller MCT ${formatUnits(balBefore, 18)} -> ${formatUnits(balAfter, 18)}`);
console.log(`principal MCT ${formatUnits(principalBefore, 18)} -> ${formatUnits(principalAfter, 18)}`);

saveProof({
  happy: {
    delegation: JSON.parse(JSON.stringify(signedDelegation, (_, v) => (typeof v === "bigint" ? v.toString() : v))),
    redeemTx: hash, redeemStatus: receipt.status,
    seller, amountMCT: "8", capMCT: "10",
    sellerBalanceBefore: formatUnits(balBefore, 18), sellerBalanceAfter: formatUnits(balAfter, 18),
    principalBalanceBefore: formatUnits(principalBefore, 18), principalBalanceAfter: formatUnits(principalAfter, 18),
  },
});
console.log("happy path done");
