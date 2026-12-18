import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.emulateMedia({ reducedMotion: "reduce" });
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
for (let i = 0; i < 4; i++) {
  const info = await page.evaluate(() => {
    const el = document.querySelector(".scan-line");
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return { transform: style.transform, animation: style.animationName, top: Math.round(box.top), height: Math.round(box.height) };
  });
  console.log(i, JSON.stringify(info));
  await page.waitForTimeout(400);
}

await browser.close();
