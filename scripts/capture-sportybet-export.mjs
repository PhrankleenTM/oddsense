import { chromium } from "playwright";
import fs from "node:fs";

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
});
const page = await context.newPage();

const captured = [];
page.on("request", (req) => {
  const type = req.resourceType();
  if (type !== "xhr" && type !== "fetch") return;
  const url = req.url();
  if (!/sportybet|sporty\.net/.test(url)) return;
  if (/google|doubleclick|facebook|tiktok|analytics|hotjar|sentry/i.test(url)) return;
  captured.push({ method: req.method(), url, body: req.postData() ?? null });
});

await page.goto("https://www.sportybet.com/ng/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(10000);

for (const label of [/accept/i, /agree/i, /allow all/i]) {
  const btn = page.getByRole("button", { name: label }).first();
  if (await btn.count()) {
    await btn.click().catch(() => {});
    await page.waitForTimeout(1500);
    break;
  }
}

await page.screenshot({ path: "sporty-1.png" });

const oddCandidates = page.locator(
  '[class*="odd"], [class*="Odd"], button[class*="market"], [data-testid*="odd"]',
);
const oddCount = await oddCandidates.count();
console.log("odd candidates:", oddCount);

let clicked = false;
for (let i = 0; i < Math.min(oddCount, 40) && !clicked; i++) {
  const el = oddCandidates.nth(i);
  try {
    if (await el.isVisible()) {
      await el.click({ timeout: 3000 });
      clicked = true;
    }
  } catch {}
}
console.log("clicked odd:", clicked);
await page.waitForTimeout(4000);
await page.screenshot({ path: "sporty-2.png" });

for (const label of [/book bet/i, /share/i, /booking/i, /book/i]) {
  const btn = page.getByText(label).first();
  if (await btn.count()) {
    try {
      await btn.click({ timeout: 5000 });
      console.log("clicked:", String(label));
      await page.waitForTimeout(6000);
      break;
    } catch {}
  }
}
await page.screenshot({ path: "sporty-3.png" });

fs.writeFileSync("sporty-export-capture.json", JSON.stringify(captured, null, 2));
console.log("captured requests:", captured.length);
console.log(captured.map((c) => `${c.method} ${c.url}`).slice(-25).join("\n"));

await browser.close();
