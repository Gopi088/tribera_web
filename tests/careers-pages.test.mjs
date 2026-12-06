import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8888';
const browser = await chromium.launch();
try {
  let roles;
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
    await page.goto(`${base}/careers`, { waitUntil: 'networkidle' });
    roles = await page.locator('#rgrid .rc').evaluateAll((items) =>
      items.map((a) => ({
        href: a.getAttribute('href'),
        dept: a.dataset.department,
        title: a.querySelector('.rc__t').textContent.trim(),
      }))
    );
    const filters = page.locator('#rfilt button');
    for (let i = 0; i < (await filters.count()); i++) {
      const button = filters.nth(i),
        dept = await button.getAttribute('data-department');
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#rfilt [aria-pressed=true]').count(), 1);
      assert.equal(
        await page.locator('#rgrid .rc:visible').count(),
        roles.filter((r) => dept === 'All' || r.dept === dept).length
      );
    }
    await filters.first().click();
    assert.equal(await page.locator('#rgrid .rc:visible').count(), roles.length);
    for (const role of roles) {
      const slug = role.href.split('/').filter(Boolean).at(-1);
      await page.locator('#roleTrigger').click();
      await page.locator('#roleOptions [data-value="' + slug + '"]').click();
      role.weights = await page.locator('.bw__v').allTextContents();
      assert.equal(
        role.weights.reduce((sum, n) => sum + parseInt(n), 0),
        100
      );
      assert.ok((await page.locator('#roleFt').textContent()).trim());
    }
    await page.close();
  }
  for (const width of [1920, 1024, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
    for (const role of roles) {
      await page.goto(base + role.href, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('h1').textContent(), role.title);
      assert.equal(await page.locator('[name=job_title]').inputValue(), role.title);
      assert.equal(await page.locator('[name=department]').inputValue(), role.dept);
      const weights = await page.locator('.bw__v').allTextContents();
      assert.deepEqual(
        weights.map((s) => s.trim()),
        role.weights.map((s) => s.trim())
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
        `${role.href} at ${width}`
      );
      assert.deepEqual(
        await page
          .locator('h1,h2,h3')
          .evaluateAll((items) => items.filter((e) => e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent)),
        []
      );
      if (role.title === 'Software Intern') {
        assert.match(await page.locator('.jd__card .cmpw__ft').textContent(), /Craft and Ownership each carry 22%/);
      }
      if (role.title === 'Senior Delivery Partner') {
        assert.match(await page.locator('.jd__card .cmpw__ft').textContent(), /Judgment and Ownership each carry 24%/);
      }
      const opener = page.locator('[data-open-careers-apply]').first();
      await opener.click();
      assert.equal(await page.locator('#careersApplyModal').evaluate((e) => e.open), true);
      assert.equal(await page.locator('#careersApplyModal').evaluate((e) => e.contains(document.activeElement)), true);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#careersApplyModal').open);
      assert.equal(await opener.evaluate((e) => e === document.activeElement), true);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 700 }, reducedMotion: 'reduce' });
    await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
    await page.goto(`${base}/careers/backend-engineer`, { waitUntil: 'networkidle' });
    await page.locator('[data-open-careers-apply]').first().click();
    const file = page.locator('#careersResumeInput'),
      send = page.locator('#careersSubmitBtn');
    assert.equal(await send.isDisabled(), true);
    for (const id of ['careersUploadBtn', 'careersSubmitBtn'])
      assert.equal(
        await page.locator('#' + id).evaluate((e) => {
          const r = e.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        }),
        true,
        'actions remain in viewport'
      );
    assert.equal(await file.evaluate((e) => e.form.id), 'careersApplyForm');
    await file.setInputFiles({ name: 'invalid.txt', mimeType: 'text/plain', buffer: Buffer.from('test') });
    assert.equal(await page.locator('#careersErrorMsg').isVisible(), true);
    assert.equal(await send.isDisabled(), true);
    await file.setInputFiles({
      name: 'review.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 review fixture'),
    });
    await page.locator('#careersApplyForm [name=name]').fill('Review Applicant');
    await page.locator('#careersApplyForm [name=email]').fill('review@example.com');
    await page.locator('[name=note]').fill('Application review fixture');
    await page.locator('.careers-extra summary').click();
    await page.locator('[name=mobile]').fill('9999999999');
    await page.locator('[name=current_company]').fill('Review Company');
    await page.locator('[name=linkedin]').fill('https://example.com/profile');
    let attempts = 0;
    await page.route('**/.netlify/functions/careers-apply', async (r) => {
      attempts++;
      const body = r.request().postDataBuffer().toString();
      for (const text of [
        'backend-engineer',
        'Engineering',
        'Review Applicant',
        'review@example.com',
        'Review Company',
        'review.pdf',
        'Application review fixture',
      ])
        assert.ok(body.includes(text), `multipart contains ${text}`);
      await r.fulfill({
        status: attempts === 1 ? 503 : 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: attempts > 1 }),
      });
    });
    await send.click();
    await page.waitForFunction(() => !document.querySelector('#careersErrorMsg').classList.contains('hidden'));
    assert.equal(await send.isEnabled(), true);
    await send.click();
    await page.locator('#careersSuccessMessage').waitFor({ state: 'visible' });
    assert.equal(attempts, 2);
    assert.equal(await page.locator('#careersApplyForm').isVisible(), false);
    assert.match(await page.locator('#careersSuccessMessage').textContent(), /three days, either way/);
    assert.equal(await page.locator('#careersSuccessMessage').evaluate((e) => e === document.activeElement), true);
    await page.locator('#closeCareersApplyModal').click();
    await page.locator('[data-open-careers-apply]').first().click();
    assert.equal(await page.locator('#careersApplyForm [name=name]').inputValue(), '');
    assert.equal(await send.isDisabled(), true);
    assert.equal(await page.locator('[name=job_slug]').inputValue(), 'backend-engineer');
    await page.mouse.click(1, 1);
    assert.equal(await page.locator('#careersApplyModal').evaluate((e) => e.open), false, 'backdrop dismisses');
    await page.close();
  }
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${base}/careers`, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('#rgrid .rc:visible').count(), roles.length);
  await page.goto(base + roles[0].href, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('[data-open-careers-apply]').first().getAttribute('href'), '#apply');
  assert.ok(await page.locator('#apply a[href^="mailto:"]').count());
  await context.close();
  console.log(
    `Careers: department filters, seven scorecards, all role pages at four widths, popup dismissal/focus, CV validation, mocked failure/retry/success and no-JS fallback passed.`
  );
} finally {
  await browser.close();
}
