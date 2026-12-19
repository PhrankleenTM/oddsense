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
  if (/akam|google|analytics|push\./i.test(url)) return;
  captured.push(req.method() + " " + url);
});

await page.goto("https://sports.bet9ja.com/Mobile/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(9000);

const league = page.getByText(/Premier League/i).first();
if (await league.count()) {
  await league.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(8000);
}
await page.screenshot({ path: "bet9ja-event-1.png" });

const candidates = page.locator('a[href*="events"], [class*="event" i]').filter({ hasText: / - | v |vs/i });
console.log("event candidates:", await candidates.count());
let clicked = false;
for (let i = 0; i < Math.min(await candidates.count(), 10) && !clicked; i++) {
  try {
    await candidates.nth(i).click({ timeout: 4000 });
    clicked = true;
  } catch {}
}
console.log("clicked event:", clicked);
await page.waitForTimeout(9000);
await page.screenshot({ path: "bet9ja-event-2.png" });

console.log("captured:", captured.length);
console.log([...new Set(captured)].slice(-25).join("\n"));

await browser.close();
