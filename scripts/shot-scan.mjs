import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(4000);
await page.fill("#booking-code", "TESTCODE");
await page.check("input[type=checkbox]");
await page.waitForFunction(() => {
  const b = document.querySelector("button[type=submit]");
  return b && !b.disabled;
});
await page.click("button[type=submit]");
await page.waitForSelector(".scan-line", { timeout: 15000 });
await page.waitForTimeout(700);
const card = page.locator("[role=status]");
await card.screenshot({ path: "scan-shot-1.png" });
await page.waitForTimeout(900);
await card.screenshot({ path: "scan-shot-2.png" });
await browser.close();
