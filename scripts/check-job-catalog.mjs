import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import yaml from 'js-yaml';
import { JOB_CATALOG } from '../netlify/functions/_lib/job-catalog.mjs';

export function checkJobCatalog({ directory = 'src/data/jobs', catalog = JOB_CATALOG } = {}) {
  const jobs = new Map();
  for (const name of fs.readdirSync(directory)) {
    assert.ok(!fs.statSync(path.join(directory, name)).isDirectory(), 'Keep job records directly under src/data/jobs');
    if (!/\.mdx?$/.test(name)) continue;
    const slug = name.replace(/\.mdx?$/, '');
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${name}: invalid role filename`);
    const source = fs.readFileSync(path.join(directory, name), 'utf8');
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert.ok(match, `${slug}: frontmatter required`);
    const job = yaml.load(match[1]);
    assert.ok(job && typeof job === 'object', `${slug}: invalid frontmatter`);
    assert.equal(job.jobType || 'internal', 'internal', `${slug}: customer roles need a separate application flow`);
    jobs.set(slug, job);
    if ((job.status || 'open') !== 'open' || job.applyUrl) continue;
    assert.ok(Object.hasOwn(catalog, slug), `${slug}: missing application catalog entry`);
    const entry = catalog[slug];
    assert.equal(entry.status, 'open', `${slug}: application must be open`);
    assert.equal(entry.title, job.title, `${slug}: catalog title mismatch`);
    assert.equal(entry.department, job.department, `${slug}: catalog department mismatch`);
  }
  for (const slug of Object.keys(catalog)) {
    assert.ok(jobs.has(slug), `${slug}: catalog entry has no published role`);
    const job = jobs.get(slug);
    assert.equal(job.status || 'open', 'open', `${slug}: remove closed/draft roles from catalog`);
    assert.ok(!job.applyUrl, `${slug}: external applications must not use the internal catalog`);
  }
  return { jobs: jobs.size, applications: Object.keys(catalog).length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  console.log('Application catalog verified:', checkJobCatalog());
}
