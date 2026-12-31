import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readContent } from './content.ts';

const content = readContent();
const { projects, homepage, site, timeline } = content;
const hasMenu = (page: Page) => page.locator('[data-menu]').isVisible();
const errors: string[] = [];
const expectUnlocked = (page: Page) => expect(page.locator('html')).not.toHaveClass(/locked/);

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/google|gstatic/i.test(m.text() + m.location().url)) errors.push(m.text()); });
  await page.route(/google\.com\/maps/, (r) => r.fulfill({ contentType: 'text/html', body: '<p>map</p>' }));
});
test.afterEach(() => expect(errors).toEqual([]));

// Split into parts so they can run side by side
const sections = ['home', 'projects', 'research', 'about', 'experience', 'resume', 'skills', 'certifications', 'contact'];
for (const part of [sections.slice(1, 4), sections.slice(4, 7), [...sections.slice(7), 'home']]) {
  test(`menu links go to their section and are highlighted: ${part.join(', ')}`, async ({ page }) => {
    await page.goto('/');
    const ids = await page.locator('[data-nav]').evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).hash.slice(1)));
    expect(ids).toEqual(sections);
    for (const id of part) {
      if (await hasMenu(page)) await page.locator('[data-menu]').click();
      await page.locator(`[data-nav][href="#${id}"]`).click();
      await expect(page.locator(`[data-nav][href="#${id}"]`)).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('[data-nav][aria-current]')).toHaveCount(1);
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });
}

test('mobile menu opens, closes and never traps the page', async ({ page }) => {
  await page.goto('/');
  test.skip(!(await hasMenu(page)), 'the sidebar is always open at this size');
  const menu = page.locator('[data-menu]');
  const sidebar = page.locator('#sidebar');
  await expect(sidebar).not.toBeInViewport();
  await menu.click();
  await expect(sidebar).toBeInViewport({ ratio: 0.9 });
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await menu.click();
  await expect(sidebar).not.toBeInViewport();
  await menu.click();
  await page.keyboard.press('Escape');
  await expect(sidebar).not.toBeInViewport();
  await expectUnlocked(page);
});

test('slideshow advances by itself, and the arrows, keys and typed titles work', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const start = await page.evaluate(() => performance.now());
  const caption = page.locator('.controls span[data-caption]');
  const [first, second] = homepage.photos;
  await expect(caption).toHaveText(first.caption);
  await expect.poll(() => page.locator('.slide').nth(1).evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  await page.waitForTimeout(600); // let the page settle before moving its clock
  // The page's clock also ticks in real time, so move it to a point rather than by an amount
  const until = async (ms: number) => page.clock.runFor(Math.max(0, start + ms - (await page.evaluate(() => performance.now()))));
  await until((homepage.firstPhotoSeconds - 1) * 1000);
  await expect(caption).toHaveText(first.caption);
  await page.clock.runFor(3000);
  await expect(caption).toHaveText(second.caption);
  await expect(page.locator('.slide.on')).toHaveCount(1);
  await page.clock.runFor(homepage.otherPhotoSeconds * 1000 - 1500);
  await expect(caption).toHaveText(homepage.photos[2 % homepage.photos.length].caption);

  // Verify manual navigation after two timed advances.
  const afterTimers = homepage.photos[2 % homepage.photos.length];
  const nextPhoto = homepage.photos[3 % homepage.photos.length];
  await page.locator('[data-next]').click();
  await expect(caption).toHaveText(nextPhoto.caption);
  await page.locator('[data-prev]').click();
  await expect(caption).toHaveText(afterTimers.caption);
  await page.locator('[data-next]').press('ArrowRight');
  await expect(caption).toHaveText(nextPhoto.caption);
  // Keyboard use may have paused the page, so ask for motion again.
  const play = page.getByRole('button', { name: 'Play slideshow' });
  if (await play.isVisible()) await play.click();

  const seen = new Set<string>();
  await page.locator('[data-typed]').evaluate((el) => {
    const seen = ((window as any).seen = new Set<string>());
    new MutationObserver(() => seen.add(el.textContent!)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await page.clock.runFor(30_000);
  for (const t of await page.evaluate(() => [...(window as any).seen])) seen.add(t);
  for (const title of site.titles) expect([...seen]).toContain(title);
});

test('swiping changes the homepage photo', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'touch screens only');
  await page.goto('/');
  await page.locator('[data-hero]').evaluate((hero) => {
    const send = (type: string, x: number) => {
      const touch = { clientX: x, clientY: 400, identifier: 1, target: hero };
      const e = new Event(type, { bubbles: true });
      Object.assign(e, { touches: type === 'touchend' ? [] : [touch], changedTouches: [touch] });
      hero.dispatchEvent(e);
    };
    send('touchstart', 300); send('touchend', 120);
  });
  await expect(page.locator('.controls span[data-caption]')).toHaveText(homepage.photos[1].caption);
});

test('the metrics show the right numbers from the start', async ({ page }) => {
  await page.goto('/');
  for (const [i, c] of site.counters.entries()) await expect(page.locator('.counters .num').nth(i)).toHaveText(`${c.prefix}${c.value}${c.suffix}`);
  await page.locator('.counters').scrollIntoViewIfNeeded();
  await expect(page.locator('.counters .reveal.seen')).toHaveCount(site.counters.length);
});

test('project filters show the right projects', async ({ page }) => {
  await page.goto('/#projects');
  const shown = page.locator('#projects .item:visible h3');
  for (const kind of [...new Set(projects.map((p) => p.category)), 'All']) {
    const button = page.locator('#projects [data-filter]', { hasText: kind });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(shown).toHaveText(projects.filter((p) => kind === 'All' || p.category === kind).map((p) => p.name));
  }
});

test('every project opens, closes and links correctly', async ({ page }) => {
  await page.goto('/#projects');
  for (const p of projects) {
    const dialog = page.locator(`#dialog-${p.id}`);
    await page.locator(`[data-open="${p.id}"]`).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('h2')).toHaveText(p.name);
    expect(new URL(page.url()).hash).toBe(`#project-${p.id}`);
    await expect(dialog.locator('.links a')).toHaveCount(p.links.length);
    for (const [i, l] of p.links.entries()) await expect(dialog.locator('.links a').nth(i)).toHaveAttribute('href', l.url);
    await dialog.locator('[data-close]').click();
    await expect(dialog).toBeHidden();
    await expect(page.locator(`[data-open="${p.id}"]`)).toBeFocused();
    await expect.poll(() => new URL(page.url()).hash).not.toContain('project-');
  }
});

test('pop-ups: next, previous, Escape, outside click, screenshots and shared links', async ({ page }) => {
  await page.goto('/#project-toolkit');
  const open = page.locator('dialog[open]');
  await expect(open).toHaveAttribute('id', 'dialog-toolkit');
  const images = open.locator('[data-gallery] > img');
  await open.locator('[data-thumb]').nth(1).click();
  await expect(images.nth(1)).toBeVisible();
  await expect(images.nth(0)).toBeHidden();
  const after = projects[(projects.findIndex((p) => p.id === 'toolkit') + 1) % projects.length].id;
  await open.locator('[data-go]').last().click();
  await expect(open).toHaveAttribute('id', `dialog-${after}`);
  await open.locator('[data-go]').first().click();
  await expect(open).toHaveAttribute('id', 'dialog-toolkit');
  await page.keyboard.press('Escape');
  await expect(open).toHaveCount(0);
  await expectUnlocked(page);
  if (page.viewportSize()!.width > 900) {
    await page.locator('[data-open="uber-fare"]').click();
    await expect(open).toHaveCount(1);
    await page.mouse.click(300, 20);
    await expect(open).toHaveCount(0);
  }
});

test('timeline expands, collapses and filters', async ({ page }) => {
  await page.goto('/#resume');
  const rows = page.locator('[data-timeline] li');
  await expect(rows).toHaveCount(timeline.length);
  await expect(rows.nth(1).locator('.panel p')).toBeHidden();
  await rows.nth(1).locator('button').click();
  await expect(rows.nth(1).locator('.panel p')).toBeVisible();
  await expect(rows.nth(1).locator('button')).toHaveAttribute('aria-expanded', 'true');
  await rows.nth(1).locator('button').click();
  await expect(rows.nth(1).locator('.panel p')).toBeHidden();
  await page.locator('[data-expand]').click();
  await expect(page.locator('[data-timeline] li.open')).toHaveCount(timeline.length);
  await expect(page.locator('[data-expand]')).toHaveText('Collapse all');
  await page.locator('[data-expand]').click();
  await expect(page.locator('[data-timeline] li.open')).toHaveCount(0);
  for (const kind of ['work', 'education', 'research', 'All']) {
    await page.locator(`#resume [data-filter="${kind}"]`).click();
    await expect(page.locator('[data-timeline] li:visible')).toHaveCount(timeline.filter((t) => kind === 'All' || t.type === kind).length);
  }
});

test('resume opens and downloads as a PDF', async ({ page, request }) => {
  await page.goto('/#resume');
  const links = page.locator('#resume .actions a');
  await expect(links).toHaveCount(2);
  for (const href of await links.evaluateAll((a) => a.map((x) => x.getAttribute('href')!))) {
    const file = await request.get(href);
    expect(file.ok()).toBe(true);
    expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
  }
  const download = page.waitForEvent('download');
  await links.nth(1).click();
  expect((await download).suggestedFilename()).toBe(site.resumeFile);
});

for (const [n, group] of content.skills.entries()) {
  test(`every skill shows where it was used: ${group.group}`, async ({ page, hasTouch }) => {
    await page.goto('/#skills');
    await expect(page.locator('[data-skill]')).toHaveCount(content.skills.flatMap((g) => g.skills).length);
    const skills = page.locator('[data-skills]').nth(n).locator('[data-skill]');
    expect(await skills.count()).toBe(group.skills.length);
    for (const s of await skills.all()) {
      if (hasTouch) await s.tap(); else await s.hover();
      const where = s.locator('xpath=ancestor::div[@data-skills]').locator('[data-where]');
      await expect(where).toHaveText((await s.getAttribute('data-skill'))!);
      await expect(where).toBeInViewport();
    }
  });
}

test('Ask Dushyant answers, follows links, stays private and starts over', async ({ page }) => {
  await page.goto('/');
  if (await hasMenu(page)) await page.locator('[data-menu]').click();
  await page.locator('#sidebar [data-ask-open]').click();
  const panel = page.locator('#ask');
  const answers = panel.locator('.a');
  await expect(panel).toBeVisible();
  await panel.locator('.next button').first().click();
  await expect(answers).toHaveCount(2);
  await expect(answers.last()).toContainText('EduFlow AI');
  const ask = async (q: string) => { await panel.locator('#ask-input').fill(q); await panel.locator('#ask-input').press('Enter'); await expect(panel.locator('.q').last()).toContainText(q); };
  await ask('is your paper published?');
  await expect(answers.last()).toContainText("hasn't been published");
  await ask('whats your phone number');
  await expect(answers.last()).toContainText("I don't share my phone number");
  await ask('when can you start?');
  await expect(answers.last()).toContainText('starting September 2027');
  await ask('tell me about padhai');
  await panel.locator('form button').click();
  await answers.last().locator('a').first().click();
  await expect(page.locator('#dialog-padhai')).toBeVisible();
  await expect(panel).toBeHidden();
  await page.keyboard.press('Escape');
  await expect.poll(() => new URL(page.url()).hash).toBe('');

  // On small screens the floating button returns when the visitor scrolls back up.
  await page.evaluate(() => scrollTo({ top: 2400, behavior: 'instant' }));
  if (await hasMenu(page)) await expect(page.locator('[data-corner] [data-ask-open]')).toBeHidden();
  await page.waitForTimeout(150); // two scrolls in one frame count as one
  await page.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' }));
  const quickAsk = page.locator('[data-corner] [data-ask-open]');
  if (await hasMenu(page)) await quickAsk.click();
  else {
    await expect(quickAsk).toBeHidden();
    await page.locator('#sidebar [data-ask-open]').click();
  }
  await panel.locator('[data-ask-clear]').click();
  await expect(answers).toHaveCount(1);
  await panel.locator('[data-ask-close]').click();
  await expect(panel).toBeHidden();
  await expectUnlocked(page);
});

test('back to top appears after scrolling and works', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-top]')).toBeHidden();
  await page.evaluate(() => scrollTo({ top: 3400, behavior: 'instant' }));
  await page.waitForTimeout(150);
  await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' }));
  await page.locator('[data-top]').click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('[data-top]')).toBeHidden();
});

test('contact links are right and the availability line is exact', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page.locator('a[href]').evaluateAll((a) => a.map((x) => [x.getAttribute('href')!, x.getAttribute('target'), x.getAttribute('rel')]));
  for (const [href, target, rel] of hrefs) {
    if (href!.startsWith('#')) expect(await page.locator(`[id="${href!.slice(1)}"]`).count(), href!).toBe(1);
    if (href!.startsWith('http')) { expect(target, href!).toBe('_blank'); expect(rel, href!).toContain('noopener'); }
    if (href!.startsWith('mailto:')) expect(href).toContain('mailto:dps170990@gmail.com');
    expect(href).not.toMatch(/^tel:/);
  }
  await expect(page.locator('#contact')).toContainText('Available for full-time opportunities starting September 2027.');
  await expect(page.locator('#research')).toContainText('Manuscript submitted');
  await expect(page.locator('main')).not.toContainText(/\bpublished\b/i);
  await expect(page.locator('#events')).toHaveCount(0);
});

test('reduced motion: nothing moves by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/');
  await page.clock.runFor(30_000);
  await expect(page.locator('.controls span[data-caption]')).toHaveText(homepage.photos[0].caption);
  await expect(page.locator('[data-typed]')).toHaveText(site.titles[0]);
});

test('accessibility check passes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scan = async () => (await new AxeBuilder({ page }).exclude('iframe').analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3).join(' | ')}`);
  expect(await scan()).toEqual([]);
  await page.locator('[data-open="eduflow"]').click();
  expect(await scan()).toEqual([]);
});

test('works with JavaScript turned off', async ({ browser }, info) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL: info.project.use.baseURL });
  await page.goto('/');
  for (const id of ['about', 'experience', 'projects', 'research', 'resume', 'skills', 'contact']) await expect(page.locator(`#${id} h2`).first()).toBeVisible();
  await expect(page.locator('.reveal').first()).toHaveCSS('opacity', '1');
  await page.close();
});

test('shows a helpful page for a bad link', async ({ page }) => {
  await page.goto('/404.html');
  await page.locator('a.btn').click();
  await expect(page.locator('h1')).toContainText('Dushyant');
});
