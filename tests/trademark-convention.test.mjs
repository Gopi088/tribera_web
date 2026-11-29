import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

test('built pages mark the first editorial brand mention and footer without altering protected text', async () => {
  const files = execFileSync('rg', ['--files', 'dist', '-g', '*.html'], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .filter((file) => !file.startsWith('dist/decapcms/'));
  const browser = await chromium.launch();
  const audit = [];
  try {
    const page = await browser.newPage();
    for (const file of files) {
      const result = await page.evaluate(
        (html) => {
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const main = doc.querySelector('main');
          const footer = doc.querySelector('footer');
          const redirect = Boolean(doc.querySelector('meta[http-equiv="refresh"]'));
          const protectedText = [
            ...doc.querySelectorAll('head title, head meta, blockquote, figcaption, .sv-sign, .ab-sign'),
          ]
            .filter((el) => /™/.test(el.textContent + (el.getAttribute('content') || '')))
            .map((el) => el.outerHTML.slice(0, 160));
          const markedAttributes = [...doc.querySelectorAll('*')].flatMap((el) =>
            [...el.attributes]
              .filter((a) => ['href', 'src', 'alt', 'aria-label', 'content'].includes(a.name) && /™/.test(a.value))
              .map((a) => `${el.tagName} ${a.name}=${a.value}`)
          );
          const mentions = [];
          if (main) {
            const walker = doc.createTreeWalker(main, NodeFilter.SHOW_TEXT);
            let node;
            while ((node = walker.nextNode())) {
              if (
                node.parentElement.closest('script,style,blockquote,figcaption,svg,code,pre,[hidden],.sv-sign,.ab-sign')
              )
                continue;
              const matches = node.textContent.match(/(?<![\w@/])tribera\b(?!\.[a-z])™?/gi);
              if (matches) mentions.push(...matches);
            }
          }
          return {
            redirect,
            footer: footer?.textContent.includes('© 2026 Tribera™'),
            mentions,
            protectedText,
            markedAttributes,
          };
        },
        fs.readFileSync(file, 'utf8')
      );
      audit.push({ page: file, ...result });
      if (!result.redirect) assert.equal(result.footer, true, `${file}: shared footer must mark the brand`);
      assert.deepEqual(result.protectedText, [], `${file}: quotation or metadata changed`);
      assert.deepEqual(result.markedAttributes, [], `${file}: address or accessibility text marked`);
      if (result.mentions.length) {
        assert.match(result.mentions[0], /™$/, `${file}: first editorial mention must be marked`);
        assert.equal(result.mentions.filter((m) => m.endsWith('™')).length, 1, `${file}: mark only once in body copy`);
      }
    }
    fs.mkdirSync('artifacts/trademark-review-2026-11-29', { recursive: true });
    fs.writeFileSync('artifacts/trademark-review-2026-11-29/after-audit.json', JSON.stringify(audit, null, 2));
    console.log(
      `Verified ${audit.length} built pages; ${audit.filter((r) => r.mentions.length).length} contain editorial brand mentions.`
    );
  } finally {
    await browser.close();
  }
});
