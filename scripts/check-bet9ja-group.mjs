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
  await page.waitForTimeout(8000);
}

const result = await page.evaluate(async () => {
  const res = await fetch("/mobile/feapi/PalimpsestAjax/GetEventsInGroupV2?GROUPID=170880&DISP=0&GROUPMARKETID=1", {
    headers: { Accept: "application/json" },
  });
  const json = await res.json();
  const events = json?.D?.E ?? [];
  const first = events[0] ?? null;
  const dateOf = (e) => e.D ?? e.STARTDATEUTC ?? e.STARTDATE ?? e.DATE ?? null;
  const dates = events.map(dateOf).filter(Boolean).sort();
  return {
    status: res.status,
    r: json?.R,
    count: events.length,
    min: dates[0] ?? null,
    max: dates[dates.length - 1] ?? null,
    keys: first ? Object.keys(first) : [],
    sample: first ? { N: first.N, NN: first.NN, E_NAME: first.E_NAME, HOME: first.HOME, AWAY: first.AWAY, GP: first.GP, D: first.D } : null,
  };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();
