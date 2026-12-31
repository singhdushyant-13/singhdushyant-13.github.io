import { expect, test } from '@playwright/test';
import { readContent } from './content.ts';

const {site, homepage} = readContent();

test('home links to the projects and the same public resume as the timeline', async ({page, request}) => {
  await page.route(/google\.com\/maps/, r=>r.fulfill({body: 'Map',contentType:'text/html'}));
  await page.goto('/');
  await expect(page.locator('[data-hero] h1')).toHaveText(site.name);
  await expect(page.locator('#home-photos')).toBeVisible();
  await expect(page.locator('[data-hero] .slide.on')).toHaveAttribute('alt', homepage.photos[0].alt);
  await expect(page.locator('[data-caption-live]')).toBeVisible();
  const cv=page.locator('[data-view-resume]');
  await expect(cv).toHaveAttribute('href','/'+site.resumeFile);
  await expect(cv).toHaveAttribute('target','_blank');
  const pdf=await request.get((await cv.getAttribute('href'))!);
  expect((await pdf.body()).subarray(0,5).toString()).toBe('%PDF-');
  await page.locator('[data-view-projects]').click();
  await expect(page.locator('#projects-title')).toBeInViewport();
  await expect(page.locator('[data-nav][href="#projects"]')).toHaveAttribute('aria-current','true');
});

test('home opens with the first photo and allows the visitor to hide and reopen the slideshow', async ({page}) => {
  await page.route(/google\.com\/maps/, r=>r.fulfill({body:'Map',contentType:'text/html'}));
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/');
  const toggle=page.locator('[data-photos]');
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#home-photos')).toBeVisible();
  await expect(page.locator('#home .slide.on')).toHaveAttribute('alt', homepage.photos[0].alt);
  await expect.poll(()=>page.locator('#home .slide.on').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  await toggle.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('#home-photos')).toBeHidden();
  await expect(page.locator('#home [data-caption-live]')).toBeHidden();
  await toggle.click();
  await expect(page.locator('#home-photos')).toBeVisible();
  await expect(page.locator('#home .slide.on')).toHaveAttribute('alt',homepage.photos[0].alt);
});

test('the teaching role links to the MRM-Bench research', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/#experience');
  await page.locator('#role-instructional-assistant a[href="#mrm-bench"]').click();
  await expect(page.locator('#mrm-bench h3')).toBeInViewport();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('the homepage links directly to the expected Freeport duties', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const link=page.locator('[data-incoming]');
  await expect(link).toContainText('Freeport-McMoRan');
  await expect(link).toContainText('Summer 2027');
  await link.click();
  const job=page.locator('#role-freeport');
  await expect(job).toBeInViewport();
  await expect(job).toContainText('Incoming');
  await expect(job).toContainText('Expected responsibilities');
  await expect(job).toContainText('Analyze sensor data from copper mines');
  await expect(job).toContainText('Test machine learning models');
  await expect(job).toContainText('Visualize results in Microsoft Azure');
  await expect(job).not.toContainText('%');
});

test('the metrics link to their supporting work and restore keyboard focus', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/#about');
  const sources=page.locator('.counters a');
  await expect(sources).toHaveCount(4);
  for (const source of await sources.all()) {
    const href=await source.getAttribute('href');
    await source.click();
    if (href?.startsWith('#project-')) {
      await expect(page.locator('#dialog-'+href.slice(9))).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(source).toBeFocused();
    } else {
      await expect(page.locator(href!)).toBeInViewport();
    }
  }
});

test('the MRM-Bench example compares two rules on the same fictional loan', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/#review-example');
  const sample=page.locator('#review-example[data-review-example]');
  await expect(sample).toHaveCount(1);
  await expect(sample).toContainText('fictional loan');
  await expect(sample).toBeInViewport({ratio:.6});
  const result=sample.locator('[data-verdict] p:visible');
  await expect(result).toContainText('Defect.');
  const longer=sample.getByRole('radio',{name:'12 months'});
  await longer.check();
  await expect(result).toContainText('Correct.');
  await expect(result).toContainText('12 months');
  await longer.press('ArrowLeft');
  await expect(result).toContainText('Defect.');
});

test('each resume entry opens the matching job', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/#resume');
  await page.locator('[data-expand]').click();
  const jobs = page.locator('[data-timeline] [data-kind="work"] a');
  const ids = ['freeport','instructional-assistant','compliance-intern','research-assistant'];
  await expect(jobs).toHaveCount(ids.length);
  for (const [i,id] of ids.entries()) {
    await jobs.nth(i).click();
    await expect(page.locator('#role-'+id+' h3')).toBeInViewport();
  }
});


test('the photo indicator follows the configured order and wraps around', async ({page}) => {
  test.skip(homepage.photos.length < 2, 'A single image has no navigation');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const gallery = page.locator('#home-photos img');
  const markers = page.locator('#home .marker');
  const total = homepage.photos.length;
  await expect(gallery).toHaveCount(total);
  await expect(markers).toHaveCount(total);
  for (let i=0; i<=total; i++) {
    const index = i % total;
    await expect(page.locator('#home .slide.on')).toHaveAttribute('alt',homepage.photos[index].alt);
    await expect(page.locator('#home .marker.active')).toHaveCount(1);
    await expect(markers.nth(index)).toHaveClass(/active/);
    await expect(page.locator('[data-count]')).toHaveText(
      String(index + 1).padStart(2,'0') + ' / ' + String(total).padStart(2,'0')
    );
    if (i < total) await page.locator('[data-next]').click();
  }
});
