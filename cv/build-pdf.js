// Regenerates cv/Breno-Nunes-Arantes-CV.pdf from cv/index.html.
// Usage, from the repo root: python3 -m http.server 8765 & node cv/build-pdf.js
// Needs Playwright (npm i -D playwright && npx playwright install chromium).
const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("http://localhost:8765/cv/", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: path.join(__dirname, "Breno-Nunes-Arantes-CV.pdf"),
    preferCSSPageSize: true,
    printBackground: true,
  });
  await browser.close();
  console.log("Wrote cv/Breno-Nunes-Arantes-CV.pdf");
})();
