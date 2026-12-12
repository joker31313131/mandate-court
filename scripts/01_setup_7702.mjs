// Step 1: fund agent gas from principal, deploy MCT test token,
// upgrade principal EOA to Stateless7702 via EIP-7702 authorization.
import { readFileSync } from "node:fs";
import { parseEther, parseUnits, formatEther } from "viem";
import { getSmartAccountsEnvironment } from "@metamask/smart-accounts-kit";
import { isValid7702Implementation } from "@metamask/smart-accounts-kit/actions";
import {
  chain, publicClient, principal, agent, principalWallet, loadProof, saveProof, waitTx, explorerTx,
} from "./lib.mjs";

const env = getSmartAccountsEnvironment(chain.id);
const bal = await publicClient.getBalance({ address: principal.address });
console.log(`principal ${principal.address} balance ${formatEther(bal)} ETH`);
console.log(`agent     ${agent.address}`);
if (bal === 0n) {
  console.error("GATE: principal has 0 Base Sepolia ETH. Claim faucet first:");
  console.error("  https://faucets.chain.link/base-sepolia  (paste principal address)");
  console.error("  https://faucet.quicknode.com/base/sepolia");
  process.exit(2);
}

// Idempotent: reuse prior successful steps recorded in evm-proof.json so a
// re-run after a partial failure never repeats fund/deploy transactions.
const prior = loadProof();
const proof = { chain: "Base Sepolia", chainId: chain.id, principal: principal.address, agent: agent.address, delegationManager: env.DelegationManager, ...prior };

// Fund agent for redeem gas (0.002 ETH is plenty on Base Sepolia).
const agentBal = await publicClient.getBalance({ address: agent.address });
if (agentBal < parseEther("0.001")) {
  const h = await principalWallet.sendTransaction({ to: agent.address, value: parseEther("0.002") });
  await waitTx(h, "fund agent gas");
  proof.fundAgentTx = h;
}

// Deploy test token (1000 MCT to principal), unless already deployed.
let deployHash = proof.tokenDeployTx;
if (!proof.token) {
  const abi = JSON.parse(readFileSync(new URL("../evidence/token-build/MandateCourtTestToken.abi", import.meta.url), "utf8"));
  const bin = readFileSync(new URL("../evidence/token-build/MandateCourtTestToken.bin", import.meta.url), "utf8").trim();
  deployHash = await principalWallet.deployContract({ abi, bytecode: `0x${bin}`, args: [parseUnits("1000", 18)] });
  const deployReceipt = await waitTx(deployHash, "deploy MCT test token");
  proof.token = deployReceipt.contractAddress;
  proof.tokenDeployTx = deployHash;
} else {
  console.log("MCT token already deployed, reusing");
}
console.log(`MCT token: ${proof.token}`);

// EIP-7702 upgrade principal -> EIP7702StatelessDeleGatorImpl.
const already = await isValid7702Implementation({ client: publicClient, accountAddress: principal.address, environment: env }).catch(() => false);
if (!already) {
  // executor:"self" is required: the principal sends the 7702 tx itself, so
  // the authorization nonce must be txNonce+1. Without it viem assumes a
  // third-party executor, the authorization is silently skipped on-chain,
  // and the EOA code stays empty (observed 13 Dec 2026, tx 0xba9648…).
  const authorization = await principalWallet.signAuthorization({
    contractAddress: env.implementations.EIP7702StatelessDeleGatorImpl,
    executor: "self",
  });
  const h = await principalWallet.sendTransaction({ to: principal.address, authorizationList: [authorization] });
  await waitTx(h, "EIP-7702 upgrade principal");
  proof.upgrade7702Tx = h;
} else {
  console.log("principal already upgraded to Stateless7702");
}
const code = await publicClient.getCode({ address: principal.address });
console.log("principal code after upgrade:", code);
if (!code || code === "0x") throw new Error("EIP-7702 upgrade did not set delegation designator code");
proof.principalCode = code;
proof.stateless7702Impl = env.implementations.EIP7702StatelessDeleGatorImpl;
saveProof(proof);
console.log("setup done. token deploy:", explorerTx(deployHash));
