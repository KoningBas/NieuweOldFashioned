import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

// node screenshot.mjs <url> [label] [desktop|tablet|mobile|all|<px>] [fullPage]
//
// Writes to ./temporary screenshots/screenshot-N[-label][-viewport].png and prints
// a REPORT block: console errors, page errors, failed requests, horizontal
// overflow, reveal-gated sections. A screenshot that looks fine can still be a
// crashed page, so the report is the half you read first.

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotDir = path.join(__dirname, 'temporary screenshots');
if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir, { recursive: true });

const url = process.argv[2] || 'http://localhost:3000';
const label = process.argv[3] || '';
const sizeArg = process.argv[4] || 'desktop';
const fullPage = process.argv[5] !== 'false';

let targets;
if (sizeArg === 'all') {
  targets = Object.entries(VIEWPORTS).map(([name, vp]) => ({ name, ...vp }));
} else if (VIEWPORTS[sizeArg]) {
  targets = [{ name: sizeArg, ...VIEWPORTS[sizeArg] }];
} else if (Number.parseInt(sizeArg, 10)) {
  targets = [{ name: sizeArg, width: Number.parseInt(sizeArg, 10), height: 844 }];
} else {
  console.error(`Unknown viewport "${sizeArg}". Use desktop | tablet | mobile | all | <px>.`);
  process.exit(1);
}

// Chrome moves with every puppeteer update, so a pinned build path rots. Take the
// newest win64-* in the cache, and fall back to whatever puppeteer resolves itself.
function resolveChrome() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  const cache = path.join(os.homedir(), '.cache', 'puppeteer', 'chrome');
  if (!fs.existsSync(cache)) return undefined;
  const builds = fs
    .readdirSync(cache)
    .filter((d) => d.startsWith('win64-'))
    .sort((a, b) =>
      a.slice(6).localeCompare(b.slice(6), undefined, { numeric: true })
    );
  const newest = builds.at(-1);
  if (!newest) return undefined;
  const exe = path.join(cache, newest, 'chrome-win64', 'chrome.exe');
  return fs.existsSync(exe) ? exe : undefined;
}

function nextIndex() {
  const existing = fs.readdirSync(screenshotDir).filter((f) => /^screenshot-\d+/.test(f));
  const nums = existing.map((f) => parseInt(f.match(/^screenshot-(\d+)/)?.[1] ?? '0', 10));
  return nums.length ? Math.max(...nums) + 1 : 1;
}

const browser = await puppeteer.launch({
  executablePath: resolveChrome(),
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

let hadErrors = false;

for (const vp of targets) {
  const page = await browser.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.failure()?.errorText ?? 'failed'} ${req.url()}`);
  });

  await page.setViewport({
    width: vp.width,
    height: vp.height,
    deviceScaleFactor: 1,
    isMobile: vp.width < 768,
    hasTouch: vp.width < 768,
  });
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 2000));

  // Scroll through once to trigger intersection observers and lazy images.
  const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= docHeight; y += 400) {
    await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
    await new Promise((r) => setTimeout(r, 200));
  }

  // Content that only appears once a class lands is invisible to crawlers and to
  // any headless render that skips the observer. Report it, then force it visible
  // so the screenshot still shows the page.
  const gated = await page.evaluate(() => {
    const hidden = [...document.querySelectorAll('.fade-section:not(.visible)')];
    const names = hidden.slice(0, 5).map((el) => el.id || el.className || el.tagName);
    document.querySelectorAll('.fade-section').forEach((el) => el.classList.add('visible'));
    return { count: hidden.length, names };
  });

  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return doc.scrollWidth > window.innerWidth + 1
      ? { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth }
      : null;
  });

  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise((r) => setTimeout(r, 1500));

  const parts = ['screenshot', nextIndex()];
  if (label) parts.push(label);
  if (targets.length > 1 || sizeArg === 'all') parts.push(vp.name);
  const outPath = path.join(screenshotDir, `${parts.join('-')}.png`);
  await page.screenshot({ path: outPath, fullPage });

  const problems =
    consoleErrors.length + pageErrors.length + failedRequests.length + (overflow ? 1 : 0);
  if (problems) hadErrors = true;

  console.log(`\n${vp.name} (${vp.width}px) -> ${outPath}`);
  console.log('  REPORT');
  console.log(`    page errors:      ${pageErrors.length}`);
  pageErrors.slice(0, 5).forEach((e) => console.log(`      ! ${e}`));
  console.log(`    console errors:   ${consoleErrors.length}`);
  consoleErrors.slice(0, 5).forEach((e) => console.log(`      ! ${e}`));
  console.log(`    failed requests:  ${failedRequests.length}`);
  failedRequests.slice(0, 5).forEach((e) => console.log(`      ! ${e}`));
  console.log(
    `    horizontal scroll: ${
      overflow ? `YES (${overflow.scrollWidth}px in ${overflow.innerWidth}px)` : 'no'
    }`
  );
  console.log(
    `    reveal-gated:      ${
      gated.count ? `${gated.count} hidden section(s): ${gated.names.join(', ')}` : 'none'
    }`
  );

  await page.close();
}

await browser.close();
if (hadErrors) console.log('\nREPORT found problems. Fix them before comparing pixels.');
