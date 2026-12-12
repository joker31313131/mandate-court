// Shared helpers for Mandate Court ERC-7710 scripts (Base Sepolia).
// Keys are read at runtime from outside the project folder and are never
// printed, logged, or written into the repo. For reproduction with your own
// wallets, set PRINCIPAL_PRIVATE_KEY / AGENT_PRIVATE_KEY env vars instead.
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";

export const chain = baseSepolia;
export const RPC = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";

function loadKey(envName, fallbackPath) {
  if (process.env[envName]) return process.env[envName].trim();
  if (existsSync(fallbackPath)) return readFileSync(fallbackPath, "utf8").trim();
  throw new Error(`Set ${envName} or provide key file at ${fallbackPath}`);
}

const KEY_DIR = process.env.MANDATE_KEY_DIR || `${process.env.HOME}/workspace/tools/genlayer-portal`;
export const principal = privateKeyToAccount(
  loadKey("PRINCIPAL_PRIVATE_KEY", `${KEY_DIR}/wallet-key`).startsWith("0x")
    ? loadKey("PRINCIPAL_PRIVATE_KEY", `${KEY_DIR}/wallet-key`)
    : `0x${loadKey("PRINCIPAL_PRIVATE_KEY", `${KEY_DIR}/wallet-key`)}`,
);
export const agent = privateKeyToAccount(
  loadKey("AGENT_PRIVATE_KEY", `${KEY_DIR}/wallet2-key`).startsWith("0x")
    ? loadKey("AGENT_PRIVATE_KEY", `${KEY_DIR}/wallet2-key`)
    : `0x${loadKey("AGENT_PRIVATE_KEY", `${KEY_DIR}/wallet2-key`)}`,
);
// Seller is a public burn-style demo recipient derived from a fixed label;
// it never needs to sign. Using a well-known dead address keeps the demo
// honest: funds visibly leave the principal and cannot be recycled.
export const seller = "0x000000000000000000000000000000000000dEaD";

export const publicClient = createPublicClient({ chain, transport: http(RPC) });
export const principalWallet = createWalletClient({ account: principal, chain, transport: http(RPC) });
export const agentWallet = createWalletClient({ account: agent, chain, transport: http(RPC) });

export const proofPath = new URL("../evidence/evm-proof.json", import.meta.url).pathname;
export function loadProof() {
  return existsSync(proofPath) ? JSON.parse(readFileSync(proofPath, "utf8")) : {};
}
export function saveProof(patch) {
  const next = { ...loadProof(), ...patch };
  writeFileSync(proofPath, JSON.stringify(next, null, 2) + "\n");
  return next;
}
export async function waitTx(hash, label) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${label}: ${hash} status=${receipt.status} block=${receipt.blockNumber}`);
  return receipt;
}
export const explorerTx = (h) => `https://sepolia.basescan.org/tx/${h}`;
export const explorerAddr = (a) => `https://sepolia.basescan.org/address/${a}`;
