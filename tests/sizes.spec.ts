import { expect, test } from '@playwright/test';

// From small phones to large monitors, including phones held sideways
const sizes = [[320, 568], [360, 740], [390, 844], [430, 932], [550, 600], [600, 700], [700, 720], [568, 320], [600, 960], [768, 1024], [820, 1180], [1024, 768], [1180, 820], [1199, 800], [1200, 800], [1280, 600], [1366, 768], [1440, 900], [1536, 730], [1920, 1080], [2560, 1300], [844, 390], [667, 375]];

for (const [width, height] of sizes) test(`fits ${width} x ${height}`, async ({ browser }, info) => {
  const page = await browser.newPage({ viewport: { width, height }, baseURL: info.project.use.baseURL });
  await page.goto('/');
  // Drawings run past the edge of their cover on purpose, and the cover clips them. The cover itself is still checked.
  const report = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const h1 = box('h1'), role = box('.role > span:last-child'), controls = box('.controls'), hero = box('.hero');
    const lines = Math.round(h1.height / (parseFloat(getComputedStyle(document.querySelector('h1')!).fontSize) * 1.02));
    const range = document.createRange(); range.selectNodeContents(document.querySelector('h1')!);
    const nameRight = Math.max(...[...range.getClientRects()].map((r) => r.right));
    const menu = document.querySelector<HTMLElement>('[data-menu]')!;
    const m = menu.offsetParent !== null || getComputedStyle(menu).display !== 'none' ? menu.getBoundingClientRect() : null;
    const hitsMenu = m ? [...range.getClientRects()].some((r) => r.right > m.left && r.bottom > m.top + 6 && r.top < m.bottom - 6) : false;
    const nav = document.querySelector('#sidebar')!;
    return {
      sideways: document.documentElement.scrollWidth - W, lines, nameFits: nameRight <= W, hitsMenu,
      textClear: role.bottom < controls.top, controlsInside: controls.bottom <= hero.bottom,
      wideBits: [...document.querySelectorAll('main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > W + 1 && !e.closest('.slides, .sr-only') && !e.parentElement!.closest('.pf-cover svg'); }).slice(0, 4).map((e) => e.className || e.tagName),
      navScrolls: W >= 1200 && nav.scrollHeight > nav.clientHeight + 1,
    };
  });
  expect(report).toMatchObject({ sideways: 0, nameFits: true, hitsMenu: false, textClear: true, controlsInside: true, wideBits: [], navScrolls: false });
  expect(report.lines).toBeLessThanOrEqual(2);
  await page.close();
});
