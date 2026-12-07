import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('Production Services headline keeps the word separator after its underline SVG', () => {
  const html = fs.readFileSync('dist/services/index.html', 'utf8');
  const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1];
  assert.ok(heading, 'Built Services page has a headline');
  const text = heading
    .replace(/<svg\b[\s\S]*?<\/svg>/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;|&#x0*a0;/gi, ' ')
    .replace(/\s+/g, ' ');
  assert.match(text, /or interview the ones you have\./);
});

test('Example hero redactions contain no surnames in the production HTML', () => {
  const home = fs.readFileSync('dist/index.html', 'utf8');
  const candidates = fs.readFileSync('dist/candidates/index.html', 'utf8');
  assert.doesNotMatch(home + candidates, /Batliwala|Sanyal|Varghese|Qureshi|Chidambaram|Kulkarni/);
  for (const [html, expected] of [
    [home, 5],
    [candidates, 1],
  ]) {
    const redactions = [...html.matchAll(/<span\b[^>]*class="cc-blur"[^>]*>[\s\S]*?<\/span>/g)];
    assert.equal(redactions.length, expected);
    for (const [span] of redactions) assert.match(span, /aria-hidden="true"/);
  }
});

test('Public recruitment promises use the agreed brief as the 36-hour starting point', () => {
  const pages = fs.readdirSync('dist', { recursive: true }).filter((file) => file.endsWith('.html'));
  let checked = 0;
  for (const page of pages) {
    const text = fs
      .readFileSync(`dist/${page}`, 'utf8')
      .replace(/<script\b[\s\S]*?<\/script>/g, '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;|&#160;/g, ' ')
      .replace(/\s+/g, ' ');
    if (!/36 hours/i.test(text)) continue;
    checked++;
    assert.doesNotMatch(text, /(?:about|inside) 36 hours/i, page);
    assert.match(text, /within 36 hours/i, page);
    assert.match(text, /brief is agreed|brief agreed|agree the brief/i, page);
    assert.match(text, /roles we cover|domains we cover/i, page);
  }
  assert.ok(checked >= 20, 'Recruitment promises checked across the built public page families');
});
