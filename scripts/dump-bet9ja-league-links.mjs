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

await page.goto("https://sports.bet9ja.com/mobile/events/soccer/premierleague/1-170880", {
  waitUntil: "domcontentloaded",
  timeout: 90000,
});
await page.waitForTimeout(14000);

const result = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll('[class*="match" i], [class*="event" i], [class*="team" i], [class*="fixture" i]')]
    .map((el) => ({
      tag: el.tagName,
      cls: typeof el.className === "string" ? el.className.slice(0, 70) : "",
      text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80),
    }))
    .filter((x) => x.text.length > 0)
    .slice(0, 40);
  return { nodes };
});

console.log(JSON.stringify(result.nodes, null, 1));

await browser.close();
