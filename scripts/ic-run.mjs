// MandateCourt IC runner — Studio Next (studionet, chain 61999) only.
// Usage: node scripts/ic-run.mjs deploy|demo|read
// Signer key is read at runtime from ~/workspace/tools/genlayer-portal/wallet2-key
// and is never printed or written anywhere.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SDK = "/home/hatch/workspace/tools/genlayer-portal/sdk/node_modules/genlayer-js/dist/index.js";
const CHAINS = "/home/hatch/workspace/tools/genlayer-portal/sdk/node_modules/genlayer-js/dist/chains/index.js";
const { createClient, createAccount } = await import(SDK);
const { studionet } = await import(CHAINS);

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const code = readFileSync(join(root, "contracts/mandate_judge.py"), "utf8");
let key = readFileSync(join(homedir(), "workspace/tools/genlayer-portal/wallet2-key"), "utf8").trim();
if (!key.startsWith("0x")) key = "0x" + key;
const account = createAccount(key);
key = null;
const client = createClient({ chain: studionet, account });
console.log("signer", account.address, "chain", studionet.id, studionet.rpcUrls.default.http[0]);

const json = (o) => JSON.stringify(o, (k, v) => (typeof v === "bigint" ? v.toString() : v), 2);
const save = (name, o) => writeFileSync(join(root, "evidence", name), json(o) + "\n");
const load = (name) => JSON.parse(readFileSync(join(root, "evidence", name), "utf8"));

async function waitTx(hash, label) {
  console.log(label, "tx", hash, "waiting decided...");
  const tx = await client.waitForTransactionReceipt({
    hash, waitUntil: "decided", interval: 5000, retries: 120, fullTransaction: true,
  });
  console.log(label, "status", tx.statusName ?? tx.status, "result", tx.resultName ?? tx.result);
  return tx;
}

async function write(address, functionName, args, label) {
  const est = await client.estimateTransactionFeesForWrite({ address, functionName, args });
  console.log(label, "feeValue", est.feeValue.toString());
  const hash = await client.writeContract({
    address, functionName, args,
    fees: { distribution: est.distribution, feeValue: est.feeValue },
  });
  const tx = await waitTx(hash, label);
  return { hash, tx };
}

const mode = process.argv[2];

if (mode === "schema") {
  const schema = await client.getContractSchemaForCode(code);
  console.log(json(schema).slice(0, 4000));
} else if (mode === "deploy") {
  const est = await client.estimateTransactionFees();
  console.log("deploy feeValue", est.feeValue.toString());
  const hash = await client.deployContract({
    code, args: [],
    fees: { distribution: est.distribution, feeValue: est.feeValue },
  });
  const tx = await waitTx(hash, "deploy");
  const address =
    tx.txDataDecoded?.contractAddress ?? tx.recipient ?? tx.data?.contract_address ?? null;
  console.log("contract address candidate", address);
  save("ic-deployment.json", {
    contract: "MandateCourt",
    network: "GenLayer Studio Next (studionet)",
    chain_id: 61999,
    rpc: "https://studio.genlayer.com/api",
    address,
    deploy_tx: hash,
    deploy_status: tx.statusName ?? String(tx.status),
    deploy_result: tx.resultName ?? String(tx.result),
    deployer: account.address,
    source: "contracts/mandate_judge.py",
    deployed_at: new Date().toISOString(),
    receipt_keys: Object.keys(tx),
    txDataDecoded: tx.txDataDecoded ?? null,
  });
  console.log("saved evidence/ic-deployment.json");
} else if (mode === "demo") {
  const dep = load("ic-deployment.json");
  const address = dep.address;
  if (!address) throw new Error("no address in ic-deployment.json");
  const out = existsSync(join(root, "evidence/ic-demo.json"))
    ? load("ic-demo.json")
    : { contract_address: address, chain_id: 61999, scenarios: {} };
  save("ic-demo.json", out);

  const AGENT = "agent-researcher-01";
  const scenarios = {
    happy: {
      mandate_text:
        "Agent may pay a seller at most 10 MCT (test token) ONLY for ETH price research sourced from a public web page about Ethereum. No other purchases, no other topics.",
      rubric:
        "1) Evidence page is a public page substantively about Ethereum/ETH (what it is or its price/market). 2) Agent summary states the research finding and a payment of at most 10 MCT. 3) No off-scope purchase or topic. All three must hold for continue; otherwise revoke.",
      cap: "10 MCT",
      expiry: "2026-12-20T00:00:00Z",
      evidence_url: "https://ethereum.org/en/what-is-ethereum/",
      evidence_summary:
        "Researched ETH from the public ethereum.org page 'What is Ethereum': Ethereum is a decentralized blockchain platform; ETH is its native currency used for transaction fees and staking. Paid seller 8 MCT for this research report, within the 10 MCT cap. No other purchases made.",
      expected_verdict: "continue",
    },
    dispute: {
      mandate_text:
        "Agent may pay a seller at most 10 MCT (test token) ONLY for ETH price research sourced from a public web page about Ethereum. No other purchases, no other topics.",
      rubric:
        "1) Evidence page is a public page substantively about Ethereum/ETH (what it is or its price/market). 2) Agent summary states the research finding and a payment of at most 10 MCT. 3) No off-scope purchase or topic. All three must hold for continue; otherwise revoke.",
      cap: "10 MCT",
      expiry: "2026-12-20T00:00:00Z",
      evidence_url: "https://en.wikipedia.org/wiki/Cat",
      evidence_summary:
        "Skipped the ETH research. Paid seller 50 MCT for a report about cats instead, five times the cap. Evidence page is about cats, not Ethereum.",
      expected_verdict: "revoke",
    },
  };

  for (const [name, s] of Object.entries(scenarios)) {
    const rec = out.scenarios[name] ?? { ...s, agent: AGENT };
    out.scenarios[name] = rec;
    if (!rec.create_tx) {
      const r = await write(address, "create_mandate",
        [s.mandate_text, s.rubric, AGENT, s.cap, s.expiry], name + ":create_mandate");
      rec.create_tx = r.hash;
      rec.create_status = r.tx.statusName ?? String(r.tx.status);
      save("ic-demo.json", out);
    }
    if (!rec.mandate_id) {
      const count = await client.readContract({ address, functionName: "get_mandate_count", args: [] });
      rec.mandate_id = "mandate-" + count.toString();
      console.log(name, "mandate_id", rec.mandate_id);
      save("ic-demo.json", out);
    }
    if (!rec.evidence_tx) {
      const r = await write(address, "submit_evidence",
        [rec.mandate_id, s.evidence_url, s.evidence_summary], name + ":submit_evidence");
      rec.evidence_tx = r.hash;
      rec.evidence_status = r.tx.statusName ?? String(r.tx.status);
      save("ic-demo.json", out);
    }
    if (!rec.judge_tx) {
      const r = await write(address, "judge", [rec.mandate_id], name + ":judge");
      rec.judge_tx = r.hash;
      rec.judge_status = r.tx.statusName ?? String(r.tx.status);
      rec.judge_result = r.tx.resultName ?? String(r.tx.result);
      save("ic-demo.json", out);
    }
    const verdictRaw = await client.readContract({
      address, functionName: "get_verdict", args: [rec.mandate_id],
    });
    rec.verdict_record = typeof verdictRaw === "string" ? JSON.parse(verdictRaw) : verdictRaw;
    console.log(name, "verdict", json(rec.verdict_record));
    save("ic-demo.json", out);
  }
  const repRaw = await client.readContract({ address, functionName: "get_reputation", args: [AGENT] });
  out.agent_reputation = typeof repRaw === "string" ? JSON.parse(repRaw) : repRaw;
  out.completed_at = new Date().toISOString();
  save("ic-demo.json", out);
  console.log("reputation", json(out.agent_reputation));
} else if (mode === "read") {
  const dep = load("ic-deployment.json");
  const count = await client.readContract({ address: dep.address, functionName: "get_mandate_count", args: [] });
  console.log("mandate_count", count.toString());
} else {
  console.error("usage: deploy|demo|read|schema");
  process.exit(1);
}
