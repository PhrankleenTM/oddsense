import { chromium } from "playwright";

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
  if (!/Bundle|Events|Date|Palimpsest|Competition|League|Coupon/i.test(url)) return;
  captured.push(req.method() + " " + url);
});

await page.goto("https://sports.bet9ja.com/Mobile/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(10000);

const league = page.getByText(/Premier League/i).first();
console.log("league link:", await league.count());
if (await league.count()) {
  await league.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(9000);
}
await page.screenshot({ path: "bet9ja-league-1.png" });

for (const label of [/tomorrow/i, /next/i, /20\/12|20 Dec/i]) {
  const el = page.getByText(label).first();
  if (await el.count()) {
    await el.click({ timeout: 5000 }).catch(() => {});
    console.log("clicked", String(label));
    await page.waitForTimeout(9000);
    break;
  }
}
await page.screenshot({ path: "bet9ja-league-2.png" });

console.log("captured:", captured.length);
console.log([...new Set(captured)].slice(-30).join("\n"));

await browser.close();
