// Mandate Court UI — data from ../evidence/proof.json (filled by on-chain workers).
// Fallback below is an EXAMPLE structure, clearly labelled "waiting for live proof".
const FALLBACK = {
  status: "waiting-for-live-proof",
  chain: {name: "Base Sepolia", chainId: 84532, explorer: "https://sepolia.basescan.org"},
  court: {address: null, url: null, network: "GenLayer Studio Next"},
  mandate: {standard: "ERC-7710 delegation (MetaMask Smart Accounts Kit, EIP-7702 principal)",
    principal: null, agent: null, seller: null, scope: "Erc20TransferAmount", cap: null,
    token: null, tokenSymbol: "TEST", expiry: null,
    delegationManager: "0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3", status: "pending"},
  happy: {title: "Happy Path", steps: [
      {label: "Principal upgrades EOA (EIP-7702) + grants ERC-7710 delegation", tx: null, url: null, status: "pending"},
      {label: "Agent submits evidence to Internet Court", tx: null, url: null, status: "pending"},
      {label: "GenLayer validators reach verdict: CONTINUE", tx: null, url: null, status: "pending"},
      {label: "Agent redeems delegation — seller gets paid", tx: null, url: null, status: "pending"}],
    verdict: {decision: null, score: null, reason: null, consensus: null},
    balances: {principalBefore: null, principalAfter: null, sellerBefore: null, sellerAfter: null, symbol: "TEST"}},
  dispute: {title: "Dispute Path", steps: [
      {label: "Agent submits weak evidence to Internet Court", tx: null, url: null, status: "pending"},
      {label: "GenLayer validators reach verdict: REVOKE", tx: null, url: null, status: "pending"},
      {label: "Principal calls disableDelegation (relayed verdict)", tx: null, url: null, status: "pending"},
      {label: "Agent tries to redeem — REVERTS, funds never move", tx: null, url: null, status: "pending"}],
    verdict: {decision: null, score: null, reason: null, consensus: null},
    balances: {principalBefore: null, principalAfter: null, sellerBefore: null, sellerAfter: null, symbol: "TEST"}}
};

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const short = a => a ? (a.length > 18 ? a.slice(0, 10) + "…" + a.slice(-6) : a) : "—";
const val = v => (v === null || v === undefined || v === "") ? "—" : esc(v);

function render(d) {
  const live = d.status === "live";
  const banner = document.getElementById("banner");
  banner.textContent = live ? "● LIVE — GENLAYER VERDICTS + BASE SEPOLIA ERC-7710 EXECUTED" : (d.note || "WAITING FOR LIVE PROOF");
  banner.classList.toggle("live", live);

  const m = d.mandate || {};
  const pillCls = (m.status === "active" || m.status === "live") ? "active" : m.status === "revoked" ? "revoked" : "pending";
  document.getElementById("mandate-grid").innerHTML = [
    ["Standard", val(m.standard)],
    ["Scope", val(m.scope)],
    ["Cap", m.cap != null ? esc(m.cap) + " " + esc(m.tokenSymbol || "") : "—"],
    ["Expiry", val(m.expiry)],
    ["Principal", `<span class="mono">${esc(short(m.principal))}</span>`],
    ["Agent", `<span class="mono">${esc(short(m.agent))}</span>`],
    ["Seller", `<span class="mono">${esc(short(m.seller))}</span>`],
    ["DelegationManager", `<span class="mono">${esc(short(m.delegationManager))}</span>`],
    ["Chain", val((d.chain || {}).name)],
    ["Mandate status", `<span class="pill ${pillCls}">${esc((m.status || "pending").toUpperCase())}</span>`]
  ].map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");

  for (const key of ["happy", "dispute"]) {
    const s = d[key] || {};
    const steps = (s.steps || []).map((st, i) => {
      const cls = st.status === "done" ? "done" : st.status === "reverted" ? "reverted" : "";
      const tx = st.url
        ? `<a href="${esc(st.url)}" target="_blank" rel="noopener">${esc(short(st.tx || st.url))} ↗ explorer</a>`
        : `<span class="none">tx pending</span>`;
      return `<li class="${cls}"><span class="dot">${st.status === "reverted" ? "✕" : i + 1}</span>
        <div class="step-label">${esc(st.label)}</div><div class="tx">${tx}</div></li>`;
    }).join("");
    const vd = s.verdict || {};
    const dec = (vd.decision || "pending").toLowerCase();
    const verdict = `<div class="verdict ${dec}">
      <div class="k">GenLayer verdict · Internet Court</div>
      <div class="decision">${esc((vd.decision || "PENDING").toUpperCase())}</div>
      <div class="score">${vd.score != null ? "Score " + esc(vd.score) + "/100" : "Score —"}${vd.consensus ? " · " + esc(vd.consensus) : ""}</div>
      <div class="reason">${vd.reason ? esc(vd.reason) : "Validator reasoning will appear here."}</div></div>`;
    const b = s.balances || {};
    const bal = (label, before, after) => `<div class="bal"><div class="k">${label} balance</div>
      <div class="v">${val(before)} <span class="arrow">→</span> ${val(after)} ${esc(b.symbol || "")}</div></div>`;
    document.getElementById(key).innerHTML =
      `<h2>${esc(s.title || key)}</h2><ol class="steps">${steps}</ol>${verdict}
       <div class="balances">${bal("Principal", b.principalBefore, b.principalAfter)}${bal("Seller", b.sellerBefore, b.sellerAfter)}</div>`;
  }

  const c = d.court || {};
  document.getElementById("footer").innerHTML =
    `Judge: Internet Court mandate contract on ${esc(c.network || "GenLayer")}` +
    (c.address ? ` · <span class="mono">${esc(short(c.address))}</span>` : "") +
    (c.url ? ` · <a href="${esc(c.url)}" target="_blank" rel="noopener">view contract ↗</a>` : "") +
    `<br>Testnet demo with a test token — no real funds. Verdict is relayed to Base Sepolia by the demo operator.`;
}

fetch("../evidence/proof.json", {cache: "no-store"})
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render)
  .catch(() => render(FALLBACK));
