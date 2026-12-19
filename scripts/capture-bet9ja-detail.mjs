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

await page.goto("https://sports.bet9ja.com/mobile/events/soccer/premierleague/1-170880", {
  waitUntil: "domcontentloaded",
  timeout: 90000,
});
await page.waitForTimeout(12000);

const team = page.getByText(/Arsenal|Liverpool|Chelsea|Manchester City/i).first();
console.log("team text found:", await team.count());
if (await team.count()) {
  await team.click({ force: true, timeout: 5000 }).catch((e) => console.log("click err", e.message));
  await page.waitForTimeout(9000);
}
console.log("url:", page.url());
await page.screenshot({ path: "bet9ja-detail.png" });

const text = await page.evaluate(() => document.body.innerText.slice(0, 500));
console.log("body:", text.replace(/\s+/g, " ").slice(0, 300));

console.log("captured:", captured.length);
console.log([...new Set(captured)].slice(-20).join("\n"));

await browser.close();
