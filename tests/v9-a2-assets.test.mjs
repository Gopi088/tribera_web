import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { SECTORS, SERVICES } from '../netlify/functions/_lib/v9-a2-forms.mjs';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
for (const [source, directory, count] of [['contact', 'contact', 4]]) {
  test(`${source} publishes only the exact original preview images`, () => {
    const html = fs.readFileSync(`sample_data/tribera-web-handoff-v9/${source}.html`, 'utf8');
    const embedded = [...html.matchAll(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g)].map((match) =>
      digest(Buffer.from(match[1], 'base64'))
    );
    const files = fs.readdirSync(`public/images/v9/${directory}`);
    assert.equal(files.length, count);
    for (const file of files) {
      assert.match(file, /\.jpg$/);
      const bytes = fs.readFileSync(`public/images/v9/${directory}/${file}`);
      assert.ok(embedded.includes(digest(bytes)), file + ': exact original image');
      assert.notEqual(bytes.subarray(0, 4).toString(), '%PDF');
    }
  });
}

test('sample report publishes the approved copy edit against the original PDF', () => {
  const specBytes = fs.readFileSync('src/data/v9/sample-report-copy.json');
  const spec = JSON.parse(specBytes);
  const assets = JSON.parse(fs.readFileSync('src/data/v9/sample-report-assets.json', 'utf8'));
  assert.equal(digest(specBytes), assets.copySpecSha256, 'Regenerate assets after changing approved copy');
  assert.equal(digest(fs.readFileSync(spec.sourcePdf)), assets.sourcePdfSha256, 'Original PDF must stay fixed');
  const pdf = fs.readFileSync('netlify/functions/_assets/sample-write-up.pdf');
  assert.equal(digest(pdf), assets.pdfSha256);
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  assert.equal([...pdf.toString('latin1').matchAll(/\/Type\s*\/Page\b/g)].length, 2);
  assert.deepEqual(fs.readdirSync('public/images/v9/sample'), ['write-up-page-one.jpg']);
  const originalPreview = fs.readFileSync('public/images/v9/sample/write-up-page-one.jpg');
  assert.equal(digest(originalPreview), assets.originalPreviewSha256);
  const sourceHtml = fs.readFileSync(spec.sourcePreviewHtml, 'utf8');
  const embedded = sourceHtml.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/)[1];
  assert.ok(originalPreview.equals(Buffer.from(embedded, 'base64')), 'Original preview pixels must be preserved');
  const overlay = fs.readFileSync('src/data/v9/sample-report-overlay.svg');
  assert.equal(digest(overlay), assets.overlaySha256);
  assert.doesNotMatch(overlay.toString(), /<image\b/, 'Inline overlay must only contain the edited text');
});

test('server context allowlists match the independent handoff models', () => {
  const source = fs.readFileSync('sample_data/tribera-web-handoff-v9/contact.html', 'utf8');
  const match = source.match(/var SECT=(\{.*?\}), SERV=(\{.*?\});/);
  assert.ok(match);
  assert.deepEqual([...SECTORS].sort(), Object.keys(JSON.parse(match[1])).sort());
  assert.deepEqual([...SERVICES].sort(), Object.keys(JSON.parse(match[2])).sort());
});
