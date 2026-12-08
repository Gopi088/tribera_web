import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkJobCatalog } from '../scripts/check-job-catalog.mjs';

test('published roles match the server application catalog', () => {
  assert.ok(checkJobCatalog().applications > 0);
});

test('catalog guard rejects missing, stale, mismatched and closed role metadata', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tribera-catalog-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const write = (status = 'open') =>
    fs.writeFileSync(
      path.join(directory, 'engineer.md'),
      `---\ntitle: Engineer\ndepartment: Engineering\nstatus: ${status}\n---\n`
    );
  write();
  const entry = { status: 'open', title: 'Engineer', department: 'Engineering' };
  assert.throws(() => checkJobCatalog({ directory, catalog: {} }), /missing application/);
  for (const key of ['title', 'department', 'status']) {
    assert.throws(() => checkJobCatalog({ directory, catalog: { engineer: { ...entry, [key]: 'wrong' } } }));
  }
  assert.throws(
    () => checkJobCatalog({ directory, catalog: { engineer: entry, missing: entry } }),
    /no published role/
  );
  write('closed');
  assert.throws(() => checkJobCatalog({ directory, catalog: { engineer: entry } }), /closed\/draft/);
});
