import { chromium } from "playwright";
import fs from "node:fs";

const code = process.argv[2] ?? "66BNB2F";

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
  if (/google|doubleclick|facebook|tiktok|analytics|hotjar|sentry|futurfly|akam/i.test(url)) return;
  captured.push({ method: req.method(), url, body: req.postData() ?? null });
});

page.on("response", async (res) => {
  if (res.url().includes("BookABetV2")) {
    try {
      const text = await res.text();
      fs.writeFileSync("bet9ja-bookabet-response.json", text);
      const j = JSON.parse(text);
      const d = j.data?.[0] ?? {};
      console.log("TOP KEYS", Object.keys(j));
      console.log("DATA KEYS", Object.keys(d));
      for (const [k, v] of Object.entries(d)) {
        if (/code|coupon/i.test(k)) console.log("FIELD", k, JSON.stringify(v).slice(0, 300));
      }
    } catch (e) {
      console.log("response read failed", e.message);
    }
  }
});

await page.goto(`https://sports.bet9ja.com/Mobile/?bookABetCode=${code}`, {
  waitUntil: "domcontentloaded",
  timeout: 90000,
});
await page.waitForTimeout(12000);
await page.screenshot({ path: "bet9ja-x1.png" });

const bookBet = page.getByText(/book a bet|book bet/i).first();
console.log("book bet visible:", await bookBet.count());
if (await bookBet.count()) {
  await bookBet.click({ timeout: 10000 }).catch((e) => console.log("click failed:", e.message));
}
await page.waitForTimeout(8000);
await page.screenshot({ path: "bet9ja-x2.png" });

fs.writeFileSync("bet9ja-export-capture.json", JSON.stringify(captured, null, 2));
console.log("captured:", captured.length);
console.log(captured.map((c) => `${c.method} ${c.url}`).slice(-30).join("\n"));

await browser.close();
