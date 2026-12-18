import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(4000);

await page.fill("#booking-code", "TESTCODE");
await page.click("button[type=submit]");
await page.waitForTimeout(600);
console.log("unchecked scan-line count:", await page.locator(".scan-line").count());
console.log("form text:", (await page.locator("form").innerText()).replace(/\n+/g, " | "));

await page.check("input[type=checkbox]");
await page.click("button[type=submit]");
await page.waitForTimeout(800);
console.log("checked scan-line count:", await page.locator(".scan-line").count());

await browser.close();
