#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"
exec /usr/bin/time -p node --input-type=commonjs - <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const fail = (message, code = 1) => Object.assign(new Error(message), { exitCode: code });
const transient = error => Object.assign(error, { exitCode: 75 });
const url = process.env.CAPTURE_URL;
const output = process.env.CAPTURE_DIR;
if (!url || !output) {
  console.error('Set CAPTURE_URL and CAPTURE_DIR.');
  process.exit(1);
}
let target;
try {
  target = new URL(url);
  if (!['http:', 'https:'].includes(target.protocol)) throw new Error('Unsupported URL protocol');
} catch (error) {
  console.error(`Invalid CAPTURE_URL: ${error.message}`);
  process.exit(1);
}

(async () => {
  let browser;
  let exitCode = 0;
  try {
    fs.mkdirSync(output, { recursive: true });
    const playwrightRoot = path.join(process.env.HOME || '/home/runner', '.local/share/omgithub-playwright');
    const requireFromPlaywright = createRequire(path.join(playwrightRoot, 'package.json'));
    const { chromium } = requireFromPlaywright('playwright');
    try {
      browser = await chromium.launch({
        headless: true,
        executablePath: '/usr/bin/chromium',
        timeout: 30000,
        args: ['--no-sandbox', '--disable-dev-shm-usage']
      });
    } catch (error) {
      throw transient(error);
    }

    for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
      let page;
      try {
        page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
        page.setDefaultTimeout(30000);
      } catch (error) {
        throw transient(error);
      }

      const failures = [];
      page.on('pageerror', error => failures.push(`JavaScript error: ${error.message}`));
      page.on('response', response => {
        const failedUrl = new URL(response.url());
        if (response.status() >= 400 && failedUrl.origin === target.origin && failedUrl.pathname !== '/favicon.ico') {
          failures.push(`HTTP ${response.status()}: ${response.url()}`);
        }
      });

      let response;
      try {
        response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
      } catch (error) {
        await page.close().catch(() => {});
        throw transient(error);
      }
      if (!response || !response.ok()) {
        const status = response?.status();
        await page.close().catch(() => {});
        throw fail(`Preview returned HTTP ${status ?? 'no response'}.`, !status || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1);
      }

      try {
        await page.locator('#world').waitFor({ state: 'visible', timeout: 30000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1700);
      } catch (error) {
        await page.close().catch(() => {});
        throw transient(error);
      }

      const rendered = await page.evaluate(() => {
        const canvas = document.querySelector('#world');
        const brand = document.querySelector('.topbar .brand');
        const loading = document.querySelector('#loading');
        return {
          title: document.title,
          canvasReady: !!canvas && canvas.width > 0 && canvas.height > 0,
          brandVisible: !!brand && brand.getBoundingClientRect().width > 0,
          loadingHidden: !!loading && getComputedStyle(loading).display === 'none',
          bodyVisible: document.documentElement.clientWidth > 0 && document.documentElement.clientHeight > 0
        };
      });
      if (rendered.title !== 'NOVA ROLEPLAY' || !rendered.canvasReady || !rendered.brandVisible || !rendered.loadingHidden || !rendered.bodyVisible) {
        await page.close().catch(() => {});
        throw fail(`App did not render correctly (${JSON.stringify(rendered)}).`);
      }
      if (failures.length) {
        await page.close().catch(() => {});
        throw fail(`App reported browser errors: ${failures.join('; ')}`);
      }

      try {
        await page.screenshot({ path: path.join(output, `final-${name}.png`), timeout: 30000 });
      } catch (error) {
        await page.close().catch(() => {});
        throw transient(error);
      }
      console.log(`Saved ${path.join(output, `final-${name}.png`)} (${width}x${height}).`);
      await page.close();
    }
  } catch (error) {
    console.error(error);
    exitCode = error.exitCode || 1;
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch (error) {
        console.error(`Could not close capture browser: ${error.message}`);
        exitCode ||= 75;
      }
    }
  }
  process.exitCode = exitCode;
})();
NODE
