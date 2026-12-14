// MandateCourt IC runner — GenLayer (studionet by default).
// Usage: node scripts/ic-run.mjs schema|deploy|demo|read
//
// Everything is configuration, not a checked-in author path:
//   GENLAYER_CHAIN        studionet | testnetAsimov | testnetBradbury
//   GENLAYER_KEY_FILE     file holding the hex signer key (default
//                         ~/.mandate-court/keys/principal.key)
//   MANDATE_COURT_ADDRESS deployed contract (or evidence/ic-deployment.json)
// The key is read at runtime, used to sign, and never printed or written.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  root, glChain, glDeployment, glWriter,
} from "./lib.mjs";

const code = readFileSync(join(root, "contracts/mandate_judge.py"), "utf8");
const { client, account } = glWriter(process.env.GENLAYER_SIGNER || "principal");
console.log(
  "signer", account.address,
  "chain", glChain.id,
  glChain.rpcUrls?.default?.http?.[0] ?? "",
);

const json = (o) =>
  JSON.stringify(o, (k, v) => (typeof v === "bigint" ? v.toString() : v), 2);
const save = (name, o) => writeFileSync(join(root, "evidence", name), json(o) + "\n");
const load = (name) => JSON.parse(readFileSync(join(root, "evidence", name), "utf8"));
const loadOr = (name) => {
  const p = join(root, "evidence", name);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
};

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
    network: `GenLayer ${process.env.GENLAYER_CHAIN || "studionet"}`,
    chain_id: Number(glChain.id),
    rpc: glChain.rpcUrls?.default?.http?.[0] ?? "",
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
  const { address } = glDeployment();
  if (!address) throw new Error("no contract address: set MANDATE_COURT_ADDRESS");
  const out = existsSync(join(root, "evidence/ic-demo.json"))
    ? load("ic-demo.json")
    : { contract_address: address, chain_id: Number(glChain.id), scenarios: {} };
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
        [s.mandate_text, s.rubric, AGENT, account.address, s.cap, s.expiry], name + ":create_mandate");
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
    // Bind the verdict to the exact ERC-7710 delegation recorded by 01..03.
    if (!rec.bind_tx) {
      const proof = loadOr("evm-proof.json");
      const delegation = proof?.[name]?.delegation;
      if (delegation) {
        const { hashDelegation } = await import("@metamask/smart-accounts-kit/utils");
        const dhash = hashDelegation(delegation);
        const r = await write(address, "bind_delegation",
          [rec.mandate_id, dhash, 84532, delegation.delegator, delegation.delegate], name + ":bind_delegation");
        rec.bind_tx = r.hash;
        rec.bind_status = r.tx.statusName ?? String(r.tx.status);
        rec.delegation_hash = dhash;
        save("ic-demo.json", out);
      } else {
        console.log(name, "no delegation in evidence/evm-proof.json — run scripts/01..03 first to bind one");
      }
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

    // Consume the finalized verdict once, anchored to the real Base Sepolia
    // receipt (redeem for continue, disableDelegation for revoke).
    if (!rec.execution_tx_hash) {
      const proof = loadOr("evm-proof.json");
      const action = rec.verdict_record.verdict === "continue" ? "redeem" : "revoke";
      const proofTx = name === "happy" ? proof?.happy?.redeemTx : proof?.dispute?.disableTx;
      if (proofTx && ["continued", "revoked"].includes(rec.verdict_record.status)) {
        const r = await write(address, "record_execution",
          [rec.mandate_id, action, proofTx], name + ":record_execution");
        rec.execution_action = action;
        rec.execution_record_tx = r.hash;
        rec.execution_tx_hash = proofTx;
        save("ic-demo.json", out);
      } else {
        console.log(name, "skip record_execution: verdict", rec.verdict_record.status, "or no receipt in evm-proof.json");
      }
    }
  }
  const repRaw = await client.readContract({ address, functionName: "get_reputation", args: [AGENT] });
  out.agent_reputation = typeof repRaw === "string" ? JSON.parse(repRaw) : repRaw;
  out.completed_at = new Date().toISOString();
  save("ic-demo.json", out);
  console.log("reputation", json(out.agent_reputation));
} else if (mode === "read") {
  const { address } = glDeployment();
  const count = await client.readContract({ address, functionName: "get_mandate_count", args: [] });
  console.log("contract", address, "mandate_count", count.toString());
} else {
  console.error("usage: schema|deploy|demo|read");
  process.exit(1);
}
