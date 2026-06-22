import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
});
const page = await browser.newPage({ viewport: { width: 1365, height: 900 }, deviceScaleFactor: 1 });
await page.goto("http://127.0.0.1:1420/", { waitUntil: "networkidle" });
await page.screenshot({ path: "tauri-preview.png", fullPage: true });
const bodyText = await page.locator("body").innerText();
console.log(JSON.stringify({
  title: await page.title(),
  hasApp: bodyText.includes("图像同步控制台"),
  textLength: bodyText.length,
}));
await browser.close();
