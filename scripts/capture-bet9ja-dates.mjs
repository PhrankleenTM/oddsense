import { chromium } from "playwright";

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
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
  if (!/Bundle|Events|Date|Palimpsest|Coupon|Upcoming/i.test(url)) return;
  if (/akam|google|analytics/i.test(url)) return;
  captured.push({ method: req.method(), url, body: req.postData() ?? null });
});

await page.goto("https://www.bet9ja.com", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(12000);

for (const label of [/upcoming/i, /tomorrow/i, /next/i]) {
  const el = page.getByText(label).first();
  if (await el.count()) {
    await el.click({ timeout: 5000 }).catch(() => {});
    console.log("clicked", String(label));
    await page.waitForTimeout(7000);
    break;
  }
}

await page.screenshot({ path: "bet9ja-date-1.png" });

const dates = page.getByText(/20\/12|2026-12-20|Dec 20|20 Dec/i).first();
if (await dates.count()) {
  await dates.click({ timeout: 5000 }).catch(() => {});
  console.log("clicked a date");
  await page.waitForTimeout(7000);
}
await page.screenshot({ path: "bet9ja-date-2.png" });

console.log("captured:", captured.length);
const unique = [...new Set(captured.map((c) => c.method + " " + c.url))];
console.log(unique.slice(-25).join("\n"));

await browser.close();
