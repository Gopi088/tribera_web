import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8888';
const browser = await chromium.launch();
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      reducedMotion: 'reduce',
      hasTouch: width < 600,
    });
    await page.goto(base + '/careers', { waitUntil: 'networkidle' });
    const trigger = page.locator('#roleTrigger'),
      list = page.locator('#roleOptions'),
      select = page.locator('#roleSel');
    await trigger.scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => scrollY);
    await trigger.click();
    assert.equal(await page.evaluate(() => scrollY), scrollBefore, 'opening does not jump the page');
    assert.equal(await list.isVisible(), true);
    const visible = await list.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
    });
    assert.equal(visible, true, 'open menu fits viewport');
    const original = await select.inputValue();
    await page.keyboard.press('End');
    assert.equal(await trigger.getAttribute('aria-activedescendant'), 'role-option-6');
    await page.keyboard.press('Escape');
    assert.equal(await list.isVisible(), false);
    assert.equal(await select.inputValue(), original, 'Escape cancels pending selection');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await select.inputValue(), 'ai-ml-engineer');
    assert.equal(await trigger.evaluate((e) => e === document.activeElement), true);
    await trigger.click();
    await page.keyboard.type('growth');
    await page.keyboard.press('Enter');
    assert.equal(await select.inputValue(), 'growth-intern');
    assert.equal(await page.locator('#roleValue').textContent(), 'Growth Intern');
    assert.match(await page.locator('#roleFt').textContent(), /prospective clients/);
    await trigger.click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Tab');
    assert.equal(await select.inputValue(), 'backend-engineer');
    assert.equal(await list.isVisible(), false);
    assert.equal(await trigger.evaluate((e) => e === document.activeElement), false, 'Tab leaves the picker');
    await trigger.click();
    await page.locator('.hero h1').click();
    assert.equal(await list.isVisible(), false, 'outside click closes');
    const options = await list.locator('[role=option]').count();
    for (let i = 0; i < options; i++) {
      await trigger.click();
      const option = list.locator('[role=option]').nth(i);
      const expected = await option.getAttribute('data-value');
      if (width < 600) await option.tap();
      else await option.click();
      assert.equal(await select.inputValue(), expected);
      assert.equal(await list.locator('[aria-selected=true]').count(), 1);
      assert.equal(await list.isVisible(), false);
      assert.equal(
        (await page.locator('.hero .bw__v').allTextContents()).reduce((sum, s) => sum + parseInt(s), 0),
        100
      );
    }
    await page.setViewportSize({ width, height: 350 });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().bottom - (innerHeight - 16)));
    await trigger.click();
    assert.equal(await page.locator('[data-role-picker]').getAttribute('data-side'), 'above');
    assert.equal(
      await list.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight;
      }),
      true
    );
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await page.close();
  }
  console.log(
    'Careers role menu: mouse/touch selections, typeahead, arrows, Home/End, Escape cancellation, Tab, outside dismissal, viewport placement and scorecard updates passed at three widths.'
  );
} finally {
  await browser.close();
}
