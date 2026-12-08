import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve('artifacts/site-indexing');
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, 'i'))?.[1];
const metas = (html, key, value) => (html.match(/<meta\b[^>]*>/gi) || []).filter((tag) => attr(tag, key) === value);
const metadata = (html) => {
  const robots = metas(html, 'name', 'robots');
  assert.equal(robots.length, 1, 'Exactly one robots directive');
  const canonical = (html.match(/<link\b[^>]*>/gi) || []).filter((tag) => attr(tag, 'rel') === 'canonical');
  const og = metas(html, 'property', 'og:url');
  assert.ok(canonical.length <= 1 && og.length <= 1, 'No duplicate canonical or OG URL');
  return {
    robots: attr(robots[0], 'content'),
    canonical: canonical.length ? attr(canonical[0], 'href') : null,
    ogUrl: og.length ? attr(og[0], 'content') : null,
  };
};
const cases = [
  { name: 'production', context: 'production', url: 'https://www.tribera.ai', searchable: true },
  { name: 'branch', context: 'branch-deploy', url: 'https://www.tribera.ai' },
  { name: 'deploy-preview', context: 'deploy-preview', url: 'https://www.tribera.ai' },
  { name: 'netlify-host', context: 'production', url: 'https://triberaai.netlify.app' },
  { name: 'unknown' },
];

test('Site metadata respects deployment context and explicit page restrictions', { timeout: 660000 }, async (t) => {
  fs.mkdirSync(out, { recursive: true });
  const records = [];
  for (const entry of cases) {
    const env = { ...process.env };
    delete env.CONTEXT;
    delete env.URL;
    delete env.V9_PREVIEW;
    if (entry.context) env.CONTEXT = entry.context;
    if (entry.url) env.URL = entry.url;
    const dir = path.join(out, entry.name);
    const log = fs.openSync(path.join(out, `${entry.name}-build.log`), 'w');
    try {
      await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', dir], {
          env,
          stdio: ['ignore', log, log],
          signal: t.signal,
          timeout: 120000,
          killSignal: 'SIGKILL',
        });
        child.once('error', reject);
        child.once('exit', (code, signal) =>
          code === 0 ? resolve() : reject(new Error(`${entry.name}: build exited ${code ?? signal}`))
        );
      });
    } finally {
      fs.closeSync(log);
    }
    const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.html'));
    let checked = 0;
    for (const file of files) {
      const html = fs.readFileSync(path.join(dir, file), 'utf8');
      if (!html.includes('v9-document')) continue;
      const result = metadata(html);
      if (!entry.searchable) {
        assert.deepEqual(
          result,
          { robots: 'noindex, nofollow', canonical: null, ogUrl: null },
          `${entry.name}/${file}`
        );
      } else if (result.robots.startsWith('index,')) {
        assert.ok(result.canonical?.startsWith('https://www.tribera.ai/'), file);
        assert.equal(result.ogUrl, result.canonical, file);
      } else {
        assert.equal(result.canonical, null, file);
        assert.equal(result.ogUrl, null, file);
      }
      records.push({ environment: entry.name, file, ...result });
      checked++;
    }
    assert.ok(checked >= 80, `${entry.name}: expected all public pages`);
    if (entry.searchable) {
      for (const route of [
        '',
        'services',
        'intelligence',
        'candidates',
        'about',
        'contact',
        'sample-write-up',
        'industries/ai-data',
      ]) {
        const file = route ? `${route}/index.html` : 'index.html';
        const result = metadata(fs.readFileSync(path.join(dir, file), 'utf8'));
        const canonical = `https://www.tribera.ai/${route}${route ? '/' : ''}`;
        assert.deepEqual(result, { robots: 'index, follow', canonical, ogUrl: canonical }, file);
      }
      for (const route of ['privacy', 'security', 'terms', 'dpa']) {
        assert.deepEqual(
          metadata(fs.readFileSync(path.join(dir, route, 'index.html'), 'utf8')),
          {
            robots: 'noindex, follow',
            canonical: null,
            ogUrl: null,
          },
          route
        );
      }
    }
    fs.writeFileSync(path.join(out, 'metadata-checks.json'), JSON.stringify(records, null, 2) + '\n');
    console.log(`${entry.name}: ${checked} current public pages verified`);
  }
});
