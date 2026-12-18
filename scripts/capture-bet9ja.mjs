import { chromium } from "playwright";
import fs from "node:fs";

const code = process.argv[2] ?? "6665BRS";
const browser = await chromium.launch({ headless: process.env.HEADED !== "1" });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  userAgent:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  locale: "en-NG",
  timezoneId: "Africa/Lagos",
});
await context.addInitScript(() => {
  Object.defineProperty(navigator, "webdriver", { get: () => undefined });
});
const page = await context.newPage();

const hits = [];
page.on("response", async (res) => {
  const url = res.url();
  if (/coupon|bookabet|booking|ajax|api/i.test(url)) {
    let body = null;
    try {
      body = await res.text();
    } catch {}
    hits.push({ url, status: res.status(), body: body?.slice(0, 500000) ?? null });
  }
});

await page.goto("https://www.bet9ja.com/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(5000);
console.log("home title:", await page.title());

await page.goto("https://www.bet9ja.com/bookingCodeConvert", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(8000);
console.log("converter title:", await page.title());

const inputs = page.locator("input");
const count = await inputs.count();
console.log("inputs:", count);
if (count > 0) {
  await inputs.first().fill(code);
  await page.waitForTimeout(500);
  const button = page.getByRole("button").first();
  if (await button.count()) await button.click().catch(() => {});
}
await page.waitForTimeout(10000);

fs.writeFileSync("bet9ja-capture.json", JSON.stringify(hits, null, 2));
console.log("responses:", hits.map((h) => h.status + " " + h.url).join("\n"));
await browser.close();
