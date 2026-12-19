import { chromium } from "playwright";
import fs from "node:fs";

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({
  viewport: { width: 420, height: 900 },
  userAgent:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  locale: "en-NG",
  timezoneId: "Africa/Lagos",
});
const page = await context.newPage();

const captured = [];
page.on("request", (req) => {
  const type = req.resourceType();
  if (type !== "xhr" && type !== "fetch") return;
  const url = req.url();
  if (!/bet9ja/.test(url)) return;
  if (/google|doubleclick|facebook|tiktok|analytics|hotjar|sentry|futurfly/i.test(url)) return;
  captured.push({ method: req.method(), url, body: req.postData() ?? null });
});

await page.goto("https://sports.bet9ja.com/Mobile/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(10000);

for (const label of [/accept/i, /agree/i, /allow/i, /ok/i]) {
  const btn = page.getByRole("button", { name: label }).first();
  if (await btn.count()) {
    await btn.click().catch(() => {});
    await page.waitForTimeout(1000);
    break;
  }
}

await page.screenshot({ path: "bet9ja-1.png" });

const odds = page.locator('[class*="odd"], [class*="Odd"], [class*="selection"]');
const count = await odds.count();
console.log("odd candidates:", count);

let clicked = false;
for (let i = 0; i < Math.min(count, 60) && !clicked; i++) {
  const el = odds.nth(i);
  try {
    if ((await el.isVisible()) && (await el.boundingBox())) {
      await el.click({ timeout: 3000 });
      clicked = true;
    }
  } catch {}
}
console.log("clicked odd:", clicked);
await page.waitForTimeout(5000);
await page.screenshot({ path: "bet9ja-2.png" });

for (const label of [/book a bet/i, /book bet/i, /book/i, /share/i]) {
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
await page.screenshot({ path: "bet9ja-3.png" });

fs.writeFileSync("bet9ja-export-capture.json", JSON.stringify(captured, null, 2));
console.log("captured:", captured.length);
console.log(captured.map((c) => `${c.method} ${c.url}`).slice(-25).join("\n"));

await browser.close();
