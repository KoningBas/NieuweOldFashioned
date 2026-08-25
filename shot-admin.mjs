// node shot-admin.mjs <tag> <desktop|tablet|mobile|all> [route,route,...]
// Logs into the admin with the supplied credentials once, then screenshots each
// route. Session lives in a persistent profile dir so later runs skip the login.
import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import os from 'os';

const REPO = 'C:/Users/jbfok/Desktop/NieuweOld';
const OUT = path.join(REPO, 'temporary screenshots', 'admin');
const PROFILE = path.join(os.tmpdir(), process.env.ADMIN_PROFILE || 'claude-admin-profile');
fs.mkdirSync(OUT, { recursive: true });

const EMAIL = 'oldfashioned@gmail.com';
const PASS = 'Upfront';
const BASE = process.env.ADMIN_BASE || 'http://localhost:3100/admin';

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

const tag = process.argv[2] || 'x';
const sizeArg = process.argv[3] || 'desktop';
const routes = (process.argv[4] || 'root').split(',').map((r) => (r === 'root' ? '/' : r));
const targets = sizeArg === 'all'
  ? Object.entries(VIEWPORTS).map(([name, vp]) => ({ name, ...vp }))
  : [{ name: sizeArg, ...VIEWPORTS[sizeArg] }];

function resolveChrome() {
  const cache = path.join(os.homedir(), '.cache', 'puppeteer', 'chrome');
  const builds = fs.readdirSync(cache).filter((d) => d.startsWith('win64-'))
    .sort((a, b) => a.slice(6).localeCompare(b.slice(6), undefined, { numeric: true }));
  return path.join(cache, builds.at(-1), 'chrome-win64', 'chrome.exe');
}

const browser = await puppeteer.launch({
  executablePath: resolveChrome(),
  userDataDir: PROFILE,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

async function ensureLogin(page) {
  if (process.env.SHOT_LOGIN) {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 2000));
    return;
  }
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 1500));
  const hasForm = await page.$('input[type="password"]');
  if (!hasForm) return;
  await page.type('input[type="email"]', EMAIL);
  await page.type('input[type="password"]', PASS);
  await Promise.all([
    page.click('button[type="submit"]'),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
  const still = await page.$('input[type="password"]');
  if (still) {
    const err = await page.$eval('[role="alert"]', (el) => el.textContent).catch(() => 'no error shown');
    console.log(`LOGIN FAILED: ${err}`);
    process.exitCode = 1;
  }
}

for (const vp of targets) {
  const page = await browser.newPage();
  await page.setViewport({ ...vp, deviceScaleFactor: 1, isMobile: vp.width < 768, hasTouch: vp.width < 768 });
  await ensureLogin(page);
  if (process.env.ADMIN_THEME) {
    await page.evaluate((t) => {
      localStorage.setItem('admin-theme', t);
      document.documentElement.dataset.theme = t;
    }, process.env.ADMIN_THEME);
  }

  for (const route of routes) {
    const consoleErrors = [], pageErrors = [], failed = [];
    const onC = (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); };
    const onP = (e) => pageErrors.push(e.message);
    const onF = (r) => failed.push(`${r.failure()?.errorText} ${r.url()}`);
    page.on('console', onC); page.on('pageerror', onP); page.on('requestfailed', onF);

    // The MPA dev server has no SPA fallback, so a deep URL 404s. Load the app
    // root once and drive the router with pushState + popstate instead.
    if (!page.url().startsWith(`${BASE}/`)) {
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle2', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 1500));
    }
    await page.evaluate((to) => {
      history.pushState({}, '', to);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, `/admin${route}`);
    await new Promise((r) => setTimeout(r, 2500));

    const overflow = await page.evaluate(() => {
      const d = document.documentElement;
      return d.scrollWidth > window.innerWidth + 1 ? { s: d.scrollWidth, w: window.innerWidth } : null;
    });

    const slug = route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
    const out = path.join(OUT, `${tag}-${slug}-${vp.name}.png`);
    await page.screenshot({ path: out, fullPage: true });

    console.log(`${vp.name} ${route} -> ${out}`);
    console.log(`  pageErr ${pageErrors.length} | consoleErr ${consoleErrors.length} | failedReq ${failed.length} | hscroll ${overflow ? `YES ${overflow.s}/${overflow.w}` : 'no'}`);
    [...pageErrors, ...consoleErrors, ...failed].slice(0, 6).forEach((e) => console.log(`    ! ${e}`));

    page.off('console', onC); page.off('pageerror', onP); page.off('requestfailed', onF);
  }
  await page.close();
}
await browser.close();
