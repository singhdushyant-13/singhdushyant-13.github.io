import { expect, test, type Page } from '@playwright/test';
import { readContent } from './content.ts';

const { site, homepage } = readContent();

test.beforeEach(async ({page}) => {
  await page.route(/google\.com\/maps/, route => route.fulfill({ contentType: 'text/html', body: 'Map' }));
});

async function openFromContact(page: Page) {
  await page.goto('/#contact');
  if (site.contactFormUrl) await page.locator('#contact a[href^="mailto:"]').click();
  else await page.getByRole('link', {name:'Send me an email'}).click();
  const picker = page.locator('[data-email-dialog]');
  await expect(picker).toBeVisible();
  return picker;
}

test('email options open addressed drafts without sending anything', async ({page, context}) => {
  // Keep the test offline. Only inspect the navigation a visitor would start.
  await context.route(/^https:\/\/(mail\.google\.com|outlook\.office\.com)\//, route =>
    route.fulfill({contentType:'text/plain', body: 'Draft preview'}));
  const picker = await openFromContact(page);
  await expect(picker.locator('#email-address')).toHaveValue(site.email);
  for (const [name, host, param] of [['Gmail', 'mail.google.com', 'su'], ['Outlook', 'outlook.office.com', 'subject']]) {
    const started = context.waitForEvent('page');
    await picker.getByRole('link', {name}).click();
    const draft = await started;
    await draft.waitForURL('https://' + host + '/**');
    const url = new URL(draft.url());
    expect(url.searchParams.get('to')).toBe(site.email);
    expect(url.searchParams.get(param)).toBe('Hello from your portfolio');
    await draft.close();
  }
  const mail = picker.locator('[data-default-app]');
  const target = new URL((await mail.getAttribute('href'))!);
  expect(target.protocol).toBe('mailto:');
  expect(target.pathname).toBe(site.email);
  expect(target.searchParams.get('subject')).toBe('Hello from your portfolio');
  // No external mail app needs to be installed or launched to check the fallback.
  await mail.evaluate(link => link.addEventListener('click', e => e.preventDefault(), {once:true}));
  await mail.click();
  await expect(picker.getByRole('status')).toContainText('If nothing opens');
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
});

test('copy uses the correct address and honors clipboard restrictions', async ({page}) => {
  const picker = await openFromContact(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{
      writeText: async (value:string) => { document.body.dataset.copied = value; },
    }});
  });
  const copy = picker.getByRole('button', {name:'Copy email address'});
  await copy.click();
  expect(await page.locator('body').getAttribute('data-copied')).toBe(site.email);
  await expect(picker.getByRole('status')).toHaveText('Email address copied.');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {configurable:true, value:undefined});
    Object.defineProperty(document, 'execCommand', {configurable:true, value: () => false});
  });
  await copy.click();
  await expect(picker.getByRole('status')).toContainText('The address is selected');
  const selection = await picker.locator('input').evaluate((f: HTMLInputElement) => f.value.slice(f.selectionStart!,f.selectionEnd!));
  expect(selection).toBe(site.email);
  await picker.locator('[data-email-close]').click();
  await expect(picker).toBeHidden();
});

test('the menu, About and Ask Dushyant use the same email options', async ({page}) => {
  await page.goto('/');
  const menu = page.locator('[data-menu]');
  if (await menu.isVisible()) await menu.click();
  const picker = page.locator('[data-email-dialog]');
  await page.locator('#sidebar a[href^="mailto:"]').click();
  await expect(picker).toBeVisible();
  await picker.locator('[data-email-close]').click();
  if (await menu.isVisible()) await menu.click();
  await page.locator('#about a[href^="mailto:"]').click();
  await expect(picker).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  if (await menu.isVisible()) await menu.click();
  await page.locator('#sidebar [data-ask-open]').click();
  await page.locator('#ask-input').fill('How can I contact you?');
  await page.locator('#ask-input').press('Enter');
  await page.locator('#ask a[href^="mailto:"]').last().click();
  await expect(picker).toBeVisible();
  await picker.locator('[data-email-close]').click();
  await expect(page.locator('#ask')).toBeVisible();
});

test('both portraits load and slideshow can be paused and resumed', async ({page}) => {
  test.skip(homepage.photos.length < 2, 'No slideshow on a single photo');
  await page.clock.install();
  await page.goto('/');
  if (site.profilePhoto) {
    await expect.poll(() => page.locator('#sidebar .photo img').evaluate((e:HTMLImageElement)=> e.naturalWidth)).toBeGreaterThan(0);
  }
  const caption = page.locator('.controls span[data-caption]');
  await expect(caption).toHaveText(homepage.photos[0].caption);
  const pause = page.getByRole('button', {name:'Pause slideshow'});
  await pause.click();
  await page.clock.fastForward((homepage.firstPhotoSeconds + 1) * 1000);
  await expect(caption).toHaveText(homepage.photos[0].caption);
  await page.getByRole('button', {name:'Next photo'}).click();
  await expect(caption).toHaveText(homepage.photos[1].caption);
  await expect.poll(() => page.locator('.slide.on').evaluate((e:HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', {name:'Play slideshow'}).click();
  await page.clock.fastForward((homepage.otherPhotoSeconds + 1) * 1000);
  await expect(caption).toHaveText(homepage.photos[2 % homepage.photos.length].caption);
});
