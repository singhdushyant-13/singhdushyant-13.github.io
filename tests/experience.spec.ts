// The path a hiring manager takes: understand the work, try the example, reach the résumé or email.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readContent } from './content.ts';

const { site, homepage, projects, research } = readContent();
const hash = (url: string) => new URL(url).hash;

test.beforeEach(async ({ page }) => {
  await page.route(/google\.com\/maps/, (r) => r.fulfill({ contentType: 'text/html', body: 'Map' }));
});

test('the introduction, actions, next role and availability are visible, with and without photos', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const check = async () => {
    await expect(page.locator('.pitch')).toHaveText(site.introduction);
    for (const s of ['.pitch', '[data-view-projects]', '[data-view-resume]', '[data-incoming]', '[data-availability]']) await expect(page.locator(s)).toBeVisible();
    await expect(page.locator('[data-availability]')).toContainText('September 2027');
  };
  await check();
  await expect(page.locator('h1')).toHaveCount(1);
  await page.getByRole('button', { name: 'Hide photos' }).click();
  await check();
  await page.getByRole('button', { name: 'Show photos' }).click();
  await expect(page.locator('#home-photos')).toBeVisible();
});

test('the projects and research come right after the introduction', async ({ page }) => {
  await page.goto('/');
  const at = await page.evaluate(() => (document.querySelector('#projects .item')!.getBoundingClientRect().top + scrollY) / innerHeight);
  expect(at).toBeLessThan(1.6);
  const order = await page.locator('main .section[id]').evaluateAll((all) => all.map((e) => e.id));
  expect(order.slice(0, 2)).toEqual(['projects', 'research']);
});

test('keyboard focus stops the slideshow until Play is pressed', async ({ page, browserName, hasTouch }) => {
  test.skip(hasTouch || browserName === 'webkit', 'Safari only tabs to links when that setting is on');
  await page.clock.install();
  await page.goto('/');
  const caption = page.locator('.controls span[data-caption]');
  await page.locator('[data-ask-open]').first().focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-view-projects]')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Play slideshow' })).toBeVisible();
  await page.clock.runFor(30_000);
  await expect(caption).toHaveText(homepage.photos[0].caption);
  await page.getByRole('button', { name: 'Play slideshow' }).press('Enter');
  await page.keyboard.press('Tab'); // moving along the controls doesn't stop it again
  await page.clock.runFor((homepage.firstPhotoSeconds + 1) * 1000);
  await expect(caption).toHaveText(homepage.photos[1].caption);
});

test('a mouse on the photo holds it, and leaving resumes the slideshow', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'mouse only');
  await page.clock.install();
  await page.goto('/');
  const caption = page.locator('.controls span[data-caption]');
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width - 150, height / 2);
  await page.clock.runFor(30_000);
  await expect(caption).toHaveText(homepage.photos[0].caption);
  await page.mouse.move(100, height / 2);
  await page.clock.runFor((homepage.firstPhotoSeconds + 1) * 1000);
  await expect(caption).toHaveText(homepage.photos[1].caption);
});

test('with reduced motion, nothing plays until the visitor presses Play', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/');
  const caption = page.locator('.controls span[data-caption]');
  await page.clock.runFor(20_000);
  await expect(caption).toHaveText(homepage.photos[0].caption);
  await page.getByRole('button', { name: 'Next photo' }).click();
  await expect(caption).toHaveText(homepage.photos[1].caption);
  await expect.poll(() => page.locator('.slide.on').evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
  await page.getByRole('button', { name: 'Play slideshow' }).click();
  await page.clock.runFor((homepage.otherPhotoSeconds + 1) * 1000);
  await expect(caption).toHaveText(homepage.photos[0].caption);
  await expect(page.locator('[data-typed]')).toHaveText(site.titles[0]);
});

test('Back closes a case study, Forward reopens it, and closing leaves no extra step', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/404.html');
  await page.goto('/');
  const button = page.locator('[data-open="padhai"]');
  const dialog = page.locator('#dialog-padhai');
  await button.click();
  await expect(dialog).toBeVisible();
  expect(hash(page.url())).toBe('#project-padhai');
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
  await expect(page.locator('html')).not.toHaveClass(/locked/);
  await page.goForward();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toBeHidden();
  await button.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect.poll(() => hash(page.url())).toBe('');
  await expect(button).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/404/);
});

test('a shared project link still works after a filter has hidden that project', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const card = page.locator('#project-padhai');
  await page.locator('#projects [data-filter="Machine Learning"]').click();
  await expect(card).toBeHidden();
  await page.evaluate(() => { location.hash = '#project-padhai'; });
  await expect(page.locator('#dialog-padhai')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(card).toBeVisible();
});

test('all five projects show a cover or a real screenshot, and their key facts', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#projects .item')).toHaveCount(5);
  for (const p of projects) {
    const card = page.locator(`#project-${p.id}`);
    for (const text of [p.question, p.contribution, p.decision, p.evidence]) await expect(card).toContainText(text);
    if (p.images.length) {
      await card.scrollIntoViewIfNeeded();
      await expect.poll(() => card.locator('.picture img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    } else {
      const cover = card.locator('.pf-cover');
      await expect(cover.locator('> svg')).toBeVisible();
      for (const text of Object.values(p.cover!)) await expect(cover).toContainText(text);
      const { width, height } = (await cover.boundingBox())!;
      expect(width / height).toBeCloseTo(640 / 344, 1);
    }
  }
  await expect(page.locator('#project-eduflow')).toContainText('Sign-in required');
  await expect(page.locator('#project-document-portal')).toContainText('offline');
});

test('no cover text is cut off or overlaps', async ({ page }) => {
  await page.goto('/');
  const bad = await page.locator('#projects .pf-cover').evaluateAll((covers) => covers.flatMap((c) => {
    const box = c.getBoundingClientRect();
    const rows = [...c.querySelectorAll('figcaption > span')].map((e) => e.getBoundingClientRect());
    return rows.filter((r, i) => r.right > box.right || r.bottom > box.bottom || r.top < box.top || (i > 0 && r.top < rows[i - 1].bottom - 1)).map(() => (c as HTMLElement).dataset.cover);
  }));
  expect(bad).toEqual([]);
});

test('selecting a cover opens its case study', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const cover = page.locator('#project-eduflow .pf-cover');
  await cover.scrollIntoViewIfNeeded();
  const box = (await cover.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('#dialog-eduflow')).toBeVisible();
  await expect(page.locator('#dialog-eduflow .pf-cover')).toBeVisible();
});

test('covers move slightly under a mouse, and stay still with reduced motion', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'mouse only');
  await page.goto('/#projects');
  const picture = page.locator('#project-eduflow .picture');
  await page.locator('[data-open="eduflow"]').hover();
  await expect(picture).not.toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(picture).toHaveCSS('transform', 'none');
});

test('MRM-Bench is research, with its question, method and three counts', async ({ page }) => {
  await page.goto('/');
  const bench = research.projects.find((r) => r.id === 'mrm-bench')!;
  await expect(page.locator('#projects')).not.toContainText('MRM-Bench');
  await expect(page.locator('dialog[data-project="mrm-bench"]')).toHaveCount(0);
  const study = page.locator('#research #mrm-bench');
  await expect(study).toHaveCount(1);
  for (const text of [bench.question, bench.method]) await expect(study).toContainText(text);
  for (const n of ['960', '96', '8']) await expect(study.locator('dl dd').getByText(n, { exact: true })).toBeVisible();
  await expect(study).not.toContainText('%');
  await expect(study.locator('#review-example')).toHaveCount(1);
});

test('the paper is only ever described as submitted', async ({ page }) => {
  await page.goto('/');
  const paper = page.locator('#research .paper');
  await expect(paper).toHaveCount(1);
  await expect(paper).toContainText('Manuscript submitted');
  await expect(page.locator('main')).not.toContainText(/\b(published|accepted|forthcoming|in press)\b/i);
});

test('every id on the page is unique, including those inside the drawings', async ({ page }) => {
  await page.goto('/');
  const repeated = await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); return ids.filter((id, i) => ids.indexOf(id) !== i); });
  expect(repeated).toEqual([]);
});

test('the design source file is not part of the site', async ({ request }) => {
  expect((await request.get('/Portfolio-Figures.html')).status()).toBe(404);
});

test('main controls are at least 44 by 44 pixels', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  test.skip(!(await page.locator('[data-menu]').isVisible()), 'touch sizes only');
  await page.locator('[data-menu]').click();
  const small = await page.evaluate(() => {
    const main = '.controls button, .actions a, [data-incoming], [data-menu], #sidebar a, #sidebar button, [data-filter], .do a, .do button, #review-example label, [data-expand], [data-timeline] > li > button, [data-skill], .email-actions a, .counters a';
    return [...document.querySelectorAll<HTMLElement>(main)].filter((e) => e.getClientRects().length).map((e) => ({ e: e.outerHTML.slice(0, 80), w: e.offsetWidth, h: e.offsetHeight })).filter((r) => r.w < 44 || r.h < 44);
  });
  expect(small).toEqual([]);
});

const scan = async (page: Page, on: string) => (await new AxeBuilder({ page }).include(on).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3).join(' | ')}`);
test('the example passes the accessibility check in both states', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await scan(page, '#review-example')).toEqual([]);
  await page.locator('#review-example').getByRole('radio', { name: '12 months' }).check();
  expect(await scan(page, '#review-example')).toEqual([]);
});
for (const p of projects) test(`the ${p.name} case study passes the accessibility check from a shared link`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/#project-${p.id}`);
  await expect(page.locator(`#dialog-${p.id}`)).toBeVisible();
  expect(await scan(page, `#dialog-${p.id}`)).toEqual([]);
});

test('closing a case study keeps the place on the page, even from a section address', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#projects');
  const button = page.locator('[data-open="uber-fare"]');
  await button.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await button.click();
  await page.keyboard.press('Escape');
  await expect.poll(() => hash(page.url())).toBe('#projects');
  await expect(button).toBeFocused();
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(6);
});

test('every technology logo is drawn, keeps its proportions and has a similar size', async ({ page }) => {
  await page.goto('/#skills');
  await page.locator('#skills').scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('[data-skill] img.icon').evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const logos = await page.locator('[data-skill]').evaluateAll((all) => all.map((b) => {
    const icon = b.querySelector<HTMLElement>('.icon')!;
    const { width, height } = icon.getBoundingClientRect();
    const box = icon instanceof HTMLImageElement ? { width: icon.naturalWidth, height: icon.naturalHeight } : (icon as unknown as SVGSVGElement).viewBox.baseVal;
    return { name: b.textContent!.trim(), width, height, natural: box.width / box.height, wide: b.scrollWidth > b.clientWidth };
  }));
  for (const l of logos) {
    expect(Math.abs(l.width / l.height / l.natural - 1), `${l.name} is stretched`).toBeLessThan(0.05);
    expect(l.width * l.height, `${l.name} is too small`).toBeGreaterThan(800);
    expect(l.width * l.height, `${l.name} is too large`).toBeLessThan(3000);
    expect(l.wide, `${l.name} doesn't fit`).toBe(false);
  }
});

test('Azure sits under Cloud & Infrastructure as expected work', async ({ page }) => {
  await page.goto('/#skills');
  const group = page.locator('[data-skills]', { has: page.getByRole('heading', { name: 'Cloud & Infrastructure' }) });
  const azure = group.getByRole('button', { name: 'Microsoft Azure' });
  await azure.click();
  await expect(group.locator('[data-where]')).toContainText('expected work in my incoming Freeport-McMoRan internship');
  await expect(page.locator('#role-freeport')).toContainText('Microsoft Azure');
});

test('co-authors are acknowledged but not named, and every tool in a case study has a logo', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#research .byline')).toHaveText('Singh, D. P., with two coauthors');
  expect(await page.locator('dialog .stack > span').evaluateAll((all) => all.filter((s) => !s.querySelector('.icon')).map((s) => s.textContent))).toEqual([]);
});
