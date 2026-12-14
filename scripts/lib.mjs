// Shared helpers for Mandate Court (Base Sepolia ERC-7710 + GenLayer studionet).
//
// Configuration is environment-first, so the whole flow is reproducible from
// the repository alone; nothing here points at a specific developer's paths.
//
//   PRINCIPAL_PRIVATE_KEY / AGENT_PRIVATE_KEY   EVM signer (hex, 0x optional)
//   MANDATE_KEY_DIR                             dir holding principal.key / agent.key
//                                               (default ~/.mandate-court/keys)
//   BASE_SEPOLIA_RPC                            EVM RPC (default public endpoint)
//   MANDATE_COURT_ADDRESS                       GenLayer contract address
//   GENLAYER_KEY_FILE                           GenLayer signer key file
//   GENLAYER_CHAIN                              studionet | testnetAsimov | testnetBradbury
//
// Key material is only read at runtime; it is never printed, logged, or
// written inside the project folder.
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http, erc20Abi, formatUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { createClient, createAccount } from "genlayer-js";
import * as genlayerChains from "genlayer-js/chains";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const chain = baseSepolia;
export const RPC = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
export const KEY_DIR = process.env.MANDATE_KEY_DIR || join(homedir(), ".mandate-court/keys");

function loadKey(envName, fileName) {
  if (process.env[envName]) return process.env[envName].trim();
  const path = join(KEY_DIR, fileName);
  if (existsSync(path)) return readFileSync(path, "utf8").trim();
  throw new Error(`Set ${envName} or place the key at ${path}`);
}

function toAccount(raw) {
  const hex = raw.startsWith("0x") ? raw : `0x${raw}`;
  return privateKeyToAccount(hex);
}

// Lazily resolved so read-only helpers work without any key present.
export const getPrincipal = () => toAccount(loadKey("PRINCIPAL_PRIVATE_KEY", "principal.key"));
export const getAgent = () => toAccount(loadKey("AGENT_PRIVATE_KEY", "agent.key"));
// Seller is a public burn-style demo recipient; it never needs to sign.
export const seller = "0x000000000000000000000000000000000000dEaD";

export const publicClient = createPublicClient({ chain, transport: http(RPC) });
export const principalWallet = () =>
  createWalletClient({ account: getPrincipal(), chain, transport: http(RPC) });
export const agentWallet = () =>
  createWalletClient({ account: getAgent(), chain, transport: http(RPC) });

export const proofPath = join(root, "evidence/evm-proof.json");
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

// ---------------------------------------------------------------------------
// GenLayer side (Studio Next / studionet by default).
// ---------------------------------------------------------------------------
export const GL_CHAIN_NAME = process.env.GENLAYER_CHAIN || "studionet";
export const glChain = genlayerChains[GL_CHAIN_NAME];
if (!glChain) {
  throw new Error(`Unknown GENLAYER_CHAIN=${GL_CHAIN_NAME}; use one of ${Object.keys(genlayerChains).join(", ")}`);
}

export function glDeployment() {
  const path = join(root, "evidence/ic-deployment.json");
  const file = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  const address = process.env.MANDATE_COURT_ADDRESS || file.address;
  if (!address) throw new Error("Set MANDATE_COURT_ADDRESS or provide evidence/ic-deployment.json");
  return { ...file, address };
}

export const glReader = () => createClient({ chain: glChain });

/**
 * GenLayer signer. GenLayer accounts are secp256k1 (0x) addresses, so the same
 * key that signs on Base Sepolia signs here: the mandate principal on GenLayer
 * is literally the ERC-7710 delegator on the EVM side.
 */
export function glWriter(who = "principal") {
  const envName = who === "agent" ? "AGENT_PRIVATE_KEY" : "PRINCIPAL_PRIVATE_KEY";
  const raw = loadKey(envName, who === "agent" ? "agent.key" : "principal.key");
  const account = createAccount(raw.startsWith("0x") ? raw : `0x${raw}`);
  return { client: createClient({ chain: glChain, account }), account };
}

const parseMaybeJson = (value) => (typeof value === "string" ? JSON.parse(value) : value);

/** Read the mandate record straight from the contract (never from a file). */
export async function readMandate(mandateId) {
  const { address } = glDeployment();
  const raw = await glReader().readContract({
    address, functionName: "get_mandate", args: [mandateId],
  });
  return parseMaybeJson(raw);
}

/** Read the finalized verdict straight from the contract. */
export async function readVerdict(mandateId) {
  const { address } = glDeployment();
  const raw = await glReader().readContract({
    address, functionName: "get_verdict", args: [mandateId],
  });
  return parseMaybeJson(raw);
}

/** Ask the contract whether this action is permitted right now. */
export async function readAuthorization(mandateId, action) {
  const { address } = glDeployment();
  const raw = await glReader().readContract({
    address, functionName: "authorize_action", args: [mandateId, action],
  });
  return parseMaybeJson(raw);
}

export async function glWrite(client, functionName, args, label) {
  const { address } = glDeployment();
  const est = await client.estimateTransactionFeesForWrite({ address, functionName, args });
  const hash = await client.writeContract({
    address, functionName, args,
    fees: { distribution: est.distribution, feeValue: est.feeValue },
  });
  console.log(`${label}: gl tx ${hash} (waiting for decision)`);
  const tx = await client.waitForTransactionReceipt({
    hash, waitUntil: "decided", interval: 5000, retries: 120, fullTransaction: true,
  });
  console.log(`${label}: status=${tx.statusName ?? tx.status} result=${tx.resultName ?? tx.result}`);
  return { hash, tx };
}

export { erc20Abi, formatUnits };
