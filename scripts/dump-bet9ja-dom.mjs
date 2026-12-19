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

await page.goto("https://sports.bet9ja.com/Mobile/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(9000);

const league = page.getByText(/Premier League/i).first();
if (await league.count()) {
  await league.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(9000);
}

const dump = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll("a, [class*=event i], [class*=Event]")];
  return nodes
    .map((el) => ({
      tag: el.tagName,
      cls: typeof el.className === "string" ? el.className.slice(0, 80) : "",
      href: el.getAttribute("href"),
      text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 70),
    }))
    .filter((x) => x.text.length > 0)
    .slice(0, 45);
});

console.log(JSON.stringify(dump, null, 1));
await browser.close();
