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
  if (/google|doubleclick|facebook|tiktok|analytics|hotjar|sentry|akam/i.test(url)) return;
  captured.push({ method: req.method(), url, body: req.postData() ?? null });
});

await page.goto("https://sports.bet9ja.com/Mobile/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(10000);
await page.screenshot({ path: "bet9ja-s1.png" });

const searchInput = page.locator('input[type="search"], input[placeholder*="earch" i]').first();
console.log("search input:", await searchInput.count());
if (await searchInput.count()) {
  await searchInput.click().catch(() => {});
  await searchInput.fill("Barcelona").catch(() => {});
} else {
  const icon = page.locator('[class*="search" i]').first();
  console.log("search icon:", await icon.count());
  if (await icon.count()) await icon.click().catch(() => {});
  await page.waitForTimeout(2000);
  const input = page.locator("input").first();
  if (await input.count()) await input.fill("Barcelona").catch(() => {});
}
await page.waitForTimeout(6000);
await page.screenshot({ path: "bet9ja-s2.png" });

fs.writeFileSync("bet9ja-search-capture.json", JSON.stringify(captured, null, 2));
console.log("captured:", captured.length);
console.log(captured.map((c) => `${c.method} ${c.url}`).slice(-20).join("\n"));

await browser.close();
