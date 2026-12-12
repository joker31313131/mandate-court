// Capture real UI: full-page screenshot + zoomed section shots + a scroll
// recording of the live demo page (Playwright). Serves repo root itself.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createRequire } from "node:module";
const require = createRequire("/home/hatch/workspace/tools/headless/package.json");
const { chromium } = require("playwright");

const ROOT = new URL("..", import.meta.url).pathname;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".md": "text/plain" };
const server = createServer(async (req, res) => {
  try {
    const path = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
    if (!path.startsWith(ROOT)) throw new Error("outside root");
    const data = await readFile(path);
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404); res.end("not found"); }
});
await new Promise(r => server.listen(8791, r));

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1000, height: 1400 }, deviceScaleFactor: 1,
  recordVideo: { dir: join(ROOT, "video/public"), size: { width: 1000, height: 1400 } },
});
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:8791/web/index.html", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const banner = await page.textContent("#banner");
console.log("banner:", banner.trim());
await page.screenshot({ path: join(ROOT, "evidence/ui-preview.png"), fullPage: true });
await page.screenshot({ path: join(ROOT, "video/public/ui-preview.png"), fullPage: true });
for (const id of ["mandate-card", "happy", "dispute"]) {
  await page.locator("#" + id).screenshot({ path: join(ROOT, `video/public/ui-${id}.png`) });
  console.log("shot", id);
}
// Scroll recording: top -> mandate -> happy -> dispute -> footer, slow & smooth.
await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const H = document.body.scrollHeight - innerHeight;
  const steps = 90;
  for (let i = 1; i <= steps; i++) {
    window.scrollTo(0, (H * i) / steps);
    await sleep(55);
  }
  await sleep(900);
});
await ctx.close();
await browser.close();
server.close();
console.log("capture done");
