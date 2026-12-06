import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
test('Candidates testimonials start at the left, pause offscreen and retain an accessible seamless loop', async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1920, 1440, 1024]) {
      const p = await b.newPage({ viewport: { width, height: 1000 } });
      await p.goto(`${base}/candidates`, { waitUntil: 'networkidle' });
      const d = p.locator('[data-candidate-drift]');
      await p.waitForSelector('[data-candidate-drift][data-enhanced]');
      assert.equal(await d.getAttribute('data-running'), null);
      assert.ok(
        Math.abs(
          (await d.locator('.tm-track').evaluate((e) => e.firstElementChild.getBoundingClientRect().left)) - 24
        ) < 1
      );
      await d.scrollIntoViewIfNeeded();
      await p.waitForFunction(() => document.querySelector('[data-candidate-drift]').hasAttribute('data-running'));
      await p.getByRole('button', { name: 'Pause', exact: true }).click();
      assert.equal(await d.getAttribute('data-running'), null);
      await p.getByRole('button', { name: 'Play', exact: true }).click();
      assert.notEqual(await d.getAttribute('data-running'), null);
      const loop = await d.evaluate((e) => ({
        distance:
          e.querySelector('[data-clone]').offsetLeft - e.querySelector('.tm-track').firstElementChild.offsetLeft,
        configured: parseFloat(e.style.getPropertyValue('--shift')),
        clonesHidden: [...e.querySelectorAll('[data-clone]')].every(
          (c) => c.inert && c.getAttribute('aria-hidden') === 'true'
        ),
      }));
      assert.ok(Math.abs(loop.distance - loop.configured) < 1);
      assert.equal(loop.clonesHidden, true);
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.waitForFunction(
        () =>
          document.querySelector('[data-testimonial-pause]').hidden &&
          !document.querySelector('[data-candidate-drift] [data-clone]')
      );
      await p.close();
    }
  } finally {
    await b.close();
  }
});
test('Candidates profile stamp stays clear of the transcript and inside the card on narrow screens', async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1440, 480, 390, 320]) {
      const p = await b.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      await p.goto(`${base}/candidates`, { waitUntil: 'networkidle' });
      const r = await p.locator('.pf-foot').evaluate((e) => {
        const box = (e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
        };
        return {
          text: box(e.firstElementChild),
          stamp: box(e.querySelector('.pf-stamp')),
          card: box(e.closest('aside')),
        };
      });
      assert.ok(r.stamp.x >= r.text.right + 4 || r.stamp.y >= r.text.bottom + 4, `overlap at${width}`);
      assert.ok(r.stamp.x >= r.card.x + 3 && r.stamp.right <= r.card.right - 3 && r.stamp.bottom <= r.card.bottom - 3);
      assert.match(
        await p.locator('.hero-two .lead').textContent(),
        /30 to 45-minute interview built around your CV and the role/
      );
      assert.doesNotMatch(
        await p.locator('main').textContent(),
        /has done your job|who has done your job|An expert calls within a week/
      );
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      if (width < 821) {
        const pause = p.locator('[data-testimonial-pause]');
        assert.equal(await pause.isVisible(), false);
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
});
