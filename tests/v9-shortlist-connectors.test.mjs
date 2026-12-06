import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const out = 'artifacts/website-bug-review-2026-11-30/V11';
fs.mkdirSync(out, { recursive: true });

test('both shortlist connectors paint continuously into their shared dot at desktop widths', async () => {
  const browser = await chromium.launch();
  const audit = [];
  try {
    for (const motion of ['no-preference', 'reduce']) {
      for (const width of [1920, 1440, 1280]) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: motion });
        await page.goto(base, { waitUntil: 'networkidle' });
        const merge = page.locator('#ways .ways-merge');
        await merge.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 450));
        await page.waitForFunction(() => {
          const e = document.querySelector('#ways .ways-merge');
          return (
            Math.abs(parseFloat(getComputedStyle(e.querySelector('path')).strokeDashoffset)) < 0.01 &&
            parseFloat(getComputedStyle(e.querySelector('.wm-node')).opacity) > 0.99
          );
        });
        const geometry = await merge.evaluate((e) => {
          const node = e.querySelector('.wm-node').getBoundingClientRect();
          return [...e.querySelectorAll('path')].map((path) => {
            const matrix = path.getScreenCTM();
            const length = path.getTotalLength();
            const point = (fraction) => {
              const p = path.getPointAtLength(length * fraction).matrixTransform(matrix);
              return { x: p.x, y: p.y };
            };
            const end = point(1);
            return {
              endpointDistance: Math.hypot(end.x - (node.x + node.width / 2), end.y - (node.y + node.height / 2)),
              nodeRadius: node.width / 2,
              // Probe the previously missing final fifth, away from the dark dot itself.
              samples: [0.82, 0.86, 0.9, 0.94, 0.97].map(point),
            };
          });
        });
        assert.equal(geometry.length, 2);
        const screen = await page.screenshot();
        const { data, info } = await sharp(screen).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        const painted = ({ x, y }) => {
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const pixel = ((Math.round(y) + dy) * info.width + Math.round(x) + dx) * info.channels;
              if (Math.min(data[pixel], data[pixel + 1], data[pixel + 2]) < 248) return true;
            }
          return false;
        };
        for (const [index, path] of geometry.entries()) {
          assert.ok(path.endpointDistance <= path.nodeRadius, `path ${index} must meet the dot at ${width}px`);
          for (const point of path.samples) {
            assert.ok(painted(point), `path ${index} has an unpainted gap near its end at ${width}px (${motion})`);
          }
        }
        const r = await merge.boundingBox();
        await page.screenshot({
          path: `${out}/after-${width}-${motion}.png`,
          clip: {
            x: r.x,
            y: r.y - 12,
            width: r.width,
            height: r.height + 40,
          },
        });
        audit.push({ width, motion, paths: geometry });
        await page.close();
      }
    }
    fs.writeFileSync(`${out}/paint-audit.json`, JSON.stringify(audit, null, 2));
  } finally {
    await browser.close();
  }
});
