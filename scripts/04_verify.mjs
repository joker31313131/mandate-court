// Step 4 (Verify): independent, offline-ish audit of everything the demo
// claims. Re-reads the GenLayer contract and the Base Sepolia receipts and
// fails loudly if any claim does not hold.
//
//   npm test        (or) node scripts/04_verify.mjs
//
// Nothing here trusts evidence/*.json for authorization decisions: the file
// is only used to know *which* ids to check.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { erc20Abi, formatUnits } from "viem";
import { publicClient, root, glReader, glDeployment, seller as defaultSeller } from "./lib.mjs";

let failures = 0;
const ok = (cond, label, extra = "") => {
  if (cond) console.log(`PASS  ${label}${extra ? " — " + extra : ""}`);
  else { failures += 1; console.log(`FAIL  ${label}${extra ? " — " + extra : ""}`); }
};
const readJson = (rel) => {
  const p = join(root, rel);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
};
const asRecord = (v) => (typeof v === "string" ? JSON.parse(v) : v);

const e2e = readJson("evidence/ic-e2e.json");
const proof = readJson("evidence/evm-proof.json");

// ---------------------------------------------------------------- GenLayer
if (!e2e) {
  ok(false, "evidence/ic-e2e.json present", "run scripts/ic-run.mjs demo first");
} else {
  const { address } = glDeployment();
  const gl = glReader();
  ok(e2e.contract === address, "evidence matches deployed contract", address);

  const count = await gl.readContract({ address, functionName: "get_mandate_count", args: [] });
  ok(Number(count) >= 2, "contract holds at least two judged mandates", `count=${count}`);

  for (const name of ["happy", "dispute"]) {
    const rec = e2e[name];
    if (!rec) { ok(false, `${name}: recorded`); continue; }
    const verdict = asRecord(
      await gl.readContract({ address, functionName: "get_verdict", args: [rec.mandate_id] }),
    );
    const want = name === "happy" ? "continue" : "revoke";
    const wantStatus = name === "happy" ? "continued" : "revoked";
    ok(verdict.verdict === want, `${name}: verdict is ${want}`, `got ${verdict.verdict}`);
    ok(verdict.status === wantStatus, `${name}: status is ${wantStatus}`, verdict.status);
    ok(
      verdict.delegation?.delegation_hash === rec.delegation_hash,
      `${name}: verdict bound to the recorded delegation hash`,
      verdict.delegation?.delegation_hash,
    );

    // The verdict must be spendable exactly once, and only in its direction.
    const auth = asRecord(
      await gl.readContract({
        address, functionName: "authorize_action", args: [rec.mandate_id, want === "continue" ? "redeem" : "revoke"],
      }),
    );
    ok(auth.authorized === false, `${name}: verdict already consumed`, auth.reason);
    const recordedTx = rec.mandate?.execution?.tx_hash;
    ok(
      recordedTx && auth.execution?.tx_hash === recordedTx,
      `${name}: execution record anchors the receipt hash`,
      auth.execution?.tx_hash,
    );

    const wrong = asRecord(
      await gl.readContract({
        address, functionName: "authorize_action", args: [rec.mandate_id, want === "continue" ? "revoke" : "redeem"],
      }),
    );
    ok(wrong.authorized === false, `${name}: opposite action rejected`, wrong.reason);
  }
}

// -------------------------------------------------------------- Base Sepolia
if (!proof) {
  ok(false, "evidence/evm-proof.json present", "run scripts/01..03 first");
} else {
  const happy = proof.happy;
  const dispute = proof.dispute;

  if (happy?.redeemTx) {
    const r = await publicClient.getTransactionReceipt({ hash: happy.redeemTx });
    ok(r.status === "success", "happy: redeem tx succeeded", happy.redeemTx);
    const transferLogs = r.logs.filter(
      (l) => l.address.toLowerCase() === proof.token.toLowerCase() && l.topics.length === 3,
    );
    ok(transferLogs.length > 0, "happy: token Transfer emitted by the redeem");
    const sellerBal = await publicClient.readContract({
      address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [happy.seller ?? defaultSeller],
    });
    ok(
      formatUnits(sellerBal, 18) === String(happy.sellerBalanceAfter),
      "happy: seller balance matches the recorded post-state",
      `${formatUnits(sellerBal, 18)} MCT`,
    );
    ok(
      Number(formatUnits(sellerBal, 18)) <= Number(happy.capMCT),
      "happy: payment stayed inside the delegation cap",
      `${formatUnits(sellerBal, 18)} <= ${happy.capMCT}`,
    );
  } else {
    ok(false, "happy: redeem tx recorded");
  }

  if (dispute?.disableTx) {
    const r = await publicClient.getTransactionReceipt({ hash: dispute.disableTx });
    ok(r.status === "success", "dispute: disableDelegation succeeded", dispute.disableTx);
  } else {
    ok(false, "dispute: disable tx recorded");
  }

  if (dispute?.redeemAttemptTx) {
    const r = await publicClient.getTransactionReceipt({ hash: dispute.redeemAttemptTx });
    ok(r.status === "reverted", "dispute: redeem after revoke reverted on-chain", dispute.redeemAttemptTx);
    const sellerBal = await publicClient.readContract({
      address: proof.token, abi: erc20Abi, functionName: "balanceOf", args: [dispute.seller ?? defaultSeller],
    });
    ok(
      formatUnits(sellerBal, 18) === String(dispute.sellerBalanceAfter),
      "dispute: no funds moved",
      `${formatUnits(sellerBal, 18)} MCT`,
    );
  } else if (dispute) {
    ok(
      String(dispute.redeemStatus).includes("reverted"),
      "dispute: redeem after revoke reverted (estimation)",
      dispute.revertReason?.slice(0, 80) ?? "",
    );
  }
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
