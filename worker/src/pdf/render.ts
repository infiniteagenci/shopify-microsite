import puppeteer from "@cloudflare/puppeteer";

export async function renderPdf(binding: Env["BROWSER"], html: string): Promise<Uint8Array> {
  const browser = await puppeteer.launch(binding);
  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setContent(html, { waitUntil: "load", timeout: 20_000 });
    return await page.pdf({
      format: "a4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate:
        '<div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:8px;color:#667;padding:0 14mm;display:flex;justify-content:space-between"><span>Infinite.agency · Shopify store audit</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
      margin: { top: "14mm", bottom: "18mm", left: "14mm", right: "14mm" },
    });
  } finally {
    await browser.close();
  }
}
