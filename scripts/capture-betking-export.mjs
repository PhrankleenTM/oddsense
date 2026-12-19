import { chromium } from "playwright";
import fs from "node:fs";

const browser = await chromium.launch({ headless: process.env.HEADED !== "1" });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

const captured = [];
page.on("request", (req) => {
  const type = req.resourceType();
  if (type !== "xhr" && type !== "fetch") return;
  const url = req.url();
  if (!/betking/.test(url)) return;
  if (/google|doubleclick|facebook|tiktok|analytics|hotjar|sentry/i.test(url)) return;
  captured.push({ method: req.method(), url, body: req.postData() ?? null });
});

const responses = {};
page.on("response", async (res) => {
  const url = res.url();
  if (!/\/api\/sports\/v1\/bet\//.test(url)) return;
  try {
    responses[url + "#" + res.request().method()] = (await res.text()).slice(0, 5000);
  } catch {}
});

await page.goto("https://www.betking.com", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(6000);

const sportsLink = page.locator('a[href*="sport"]').first();
if (await sportsLink.count()) {
  await sportsLink.click().catch(() => {});
  await page.waitForTimeout(12000);
} else {
  await page.goto("https://www.betking.com/sports", { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForTimeout(12000);
}
await page.screenshot({ path: "betking-1.png" });

const odds = page.locator('[class*="odd"], [class*="Odd"], [class*="price"], [class*="selection"]');
const count = await odds.count();
console.log("odd candidates:", count);

let clicked = false;
for (let i = 0; i < Math.min(count, 80) && !clicked; i++) {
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
await page.screenshot({ path: "betking-2.png" });

for (const label of [/book bet/i, /book a bet/i, /share/i, /book/i]) {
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
await page.screenshot({ path: "betking-3.png" });

fs.writeFileSync("betking-export-capture.json", JSON.stringify({ captured, responses }, null, 2));
console.log("captured:", captured.length);
console.log(captured.map((c) => `${c.method} ${c.url}`).slice(-20).join("\n"));

await browser.close();
