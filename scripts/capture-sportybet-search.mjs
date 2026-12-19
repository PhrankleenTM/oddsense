import { chromium } from "playwright";
import fs from "node:fs";

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

const captured = [];
page.on("request", (req) => {
  const type = req.resourceType();
  if (type !== "xhr" && type !== "fetch") return;
  const url = req.url();
  if (!/sportybet|sporty\.net/.test(url)) return;
  captured.push({ method: req.method(), url, body: req.postData() ?? null });
});

await page.goto("https://www.sportybet.com/ng/", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(12000);
await page.screenshot({ path: "sporty-search-1.png" });

const input = page.locator('input[type="search"], input[placeholder*="earch" i], input[placeholder*="eam" i]').first();
console.log("search inputs:", await page.locator('input[type="search"], input[placeholder*="earch" i]').count());
if (await input.count()) {
  await input.click().catch(() => {});
  await input.fill("Arsenal").catch(() => {});
  await page.waitForTimeout(6000);
} else {
  const icon = page.locator('[class*="search" i]').first();
  console.log("search icon:", await icon.count());
  if (await icon.count()) {
    await icon.click().catch(() => {});
    await page.waitForTimeout(3000);
    const inputs = await page.evaluate(() =>
      [...document.querySelectorAll("input")].map((i) => ({
        type: i.type,
        placeholder: i.placeholder,
        name: i.name,
        id: i.id,
        cls: i.className,
      })),
    );
    console.log("inputs after icon click:", JSON.stringify(inputs));
    const target = page.locator("input:visible").first();
    if (await target.count()) {
      await target.fill("Arsenal").catch(() => {});
      await page.keyboard.press("Enter").catch(() => {});
    }
    await page.waitForTimeout(7000);
  }
}
await page.screenshot({ path: "sporty-search-2.png" });

fs.writeFileSync("sporty-search-capture.json", JSON.stringify(captured, null, 2));
const interesting = captured.filter((c) => /search|team|event/i.test(c.url));
console.log("captured:", captured.length, "search-ish:", interesting.length);
console.log([...new Set(interesting.map((c) => `${c.method} ${c.url}`))].slice(-20).join("\n"));

await browser.close();
