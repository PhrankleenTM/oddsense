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
await page.waitForTimeout(12000);

const result = await page.evaluate(async () => {
  const res = await fetch("/mobile/feapi/PalimpsestAjax/GetEventsInGroupV2?GROUPID=170880&DISP=0&GROUPMARKETID=1", {
    headers: { Accept: "application/json" },
  });
  const json = await res.json();
  const d = json?.D ?? {};
  const events = d.E ?? [];
  const trans = d.TRANS ?? null;
  const transKeys = trans ? Object.keys(trans) : [];
  const sampleTrans = {};
  for (const k of transKeys.slice(0, 15)) sampleTrans[k] = trans[k];
  const first = events[0] ?? {};
  return {
    dKeys: Object.keys(d),
    eventCount: events.length,
    firstEventId: first.ID,
    firstEventIdStr: String(first.ID),
    transKeyCount: transKeys.length,
    transForFirstEvent: trans ? trans[String(first.ID)] ?? trans[first.ID] ?? null : null,
    sampleTrans,
  };
});

console.log(JSON.stringify(result, null, 1));
await browser.close();
