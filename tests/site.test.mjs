import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { preview } from '../tools/serve.mjs';

const site = new URL('../site/', import.meta.url);
const read = (name) => readFile(new URL(name, site), 'utf8');
const window = {};
for (const name of ['lap', 'study']) runInNewContext(await read('data/' + name + '.js'), { window });
const { LAP, STUDY } = window;
const inside = ([x, y, z]) => Math.abs(x) < 0.1 && Math.abs(y) < 0.1 && z > 0 && z < 0.1;

test('100 Hz log and five ordered plane crossings match the annotated passage points', () => {
  assert.equal(LAP.xyz.length, 3001);
  assert.ok(LAP.xyz.every((p) => p.length === 3 && p.every(Number.isFinite)));
  assert.equal(LAP.passages.length, 5);
  for (const [i, [t, x, y, z]] of LAP.passages.entries()) {
    assert.equal(t.toFixed(3), ['1.106', '1.638', '2.840', '4.117', '5.099'][i]);
    assert.equal(y, LAP.gates[i][1]);
    const index = Math.floor(t * 100),
      a = LAP.xyz[index],
      b = LAP.xyz[index + 1];
    assert.ok((a[1] - y) * (b[1] - y) < 0);
    for (const [j, q] of [x, y, z].entries())
      assert.ok(Math.abs(a[j] + (b[j] - a[j]) * (100 * t - index) - q) < 1e-12);
  }
});
test('stable return, negative example and end-of-log settling', () => {
  assert.equal(
    LAP.xyz.findIndex((p, i) => i > 510 && inside(p)),
    690,
  );
  assert.equal(LAP.xyz.slice(690).filter(inside).length, 2311);
  assert.ok(LAP.xyz.every((p) => p[2] >= 0));
  const tail = LAP.xyz.slice(-501);
  assert.equal((Math.max(...tail.map((p) => Math.hypot(...p))) * 1000).toFixed(3), '0.332');
  const steps = tail.slice(1).map((p, i) => Math.hypot(...p.map((v, j) => v - tail[i][j])));
  assert.equal((Math.max(...steps) * 1e5).toFixed(3), '0.314');
  assert.equal(STUDY.trial4.findIndex(inside) + 630, 648);
  assert.equal(STUDY.trial4.findIndex((p, i) => i >= 18 && !inside(p)) + 630, 654);
  assert.equal(STUDY.runs.z.entry, 12.33);
  assert.equal(STUDY.runs.z.exit, 12.51);
  assert.equal(STUDY.trials.length, 23);
  assert.equal(
    STUDY.trials
      .filter((t) => t.accepted)
      .map((t) => t.id)
      .join(','),
    '1,3',
  );
});
test('paths and reported conservative distance bounds', () => {
  const len = (points) =>
    points.slice(1).reduce((d, [x, y], i) => d + Math.hypot(x - points[i][0], y - points[i][1]), 0);
  assert.equal(len(STUDY.grid).toFixed(4), '13.5347');
  assert.ok(Math.abs(len(LAP.nominal.map((p) => p.slice(1))) - 13.17) < 0.001);
  assert.equal(LAP.bounds.length, 10);
  assert.ok(LAP.bounds.every(([lo, hi]) => hi >= lo && hi - lo <= 0.00001));
  const mm = (rows) => Math.floor(Math.min(...rows.map((p) => p[0])) * 1e5) / 100;
  assert.equal(mm(LAP.bounds.slice(0, 5)), 38.16);
  assert.equal(mm(LAP.bounds.slice(5)), 78.44);
});
test('public files are limited to reviewed assets, scripts, fonts and briefs', async () => {
  const allowed = [
    'index.html',
    'style.css',
    'quad.svg',
    'brief-en.pdf',
    'brief-zh.pdf',
    'data/lap.js',
    'data/study.js',
    ...['charts', 'replay', 'scene', 'study', 'ui'].map((s) => 'js/' + s + '.js'),
    ...[
      'three.min.js',
      'three-LICENSE.txt',
      'space-grotesk.woff2',
      'space-grotesk-LICENSE.txt',
      'jetbrains-mono.woff2',
      'jetbrains-mono-LICENSE.txt',
    ].map((s) => 'vendor/' + s),
  ];
  const entries = await readdir(site, { recursive: true, withFileTypes: true });
  const files = entries.filter((e) => !e.isDirectory());
  assert.equal(files.length, allowed.length);
  for (const name of allowed) {
    const data = await read(name);
    assert.ok(data.length > 0);
    assert.doesNotMatch(data, /file:\/\/\/|[A-Z]:[\\/]Users[\\/]|@hku\.hk|BEGIN (?:RSA )?PRIVATE KEY/i);
  }
});
test('Pages prefix serves all linked resources and only site content', async () => {
  const { server, url } = await preview(0);
  try {
    const html = await read('index.html'),
      css = await read('style.css');
    const links = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), (m) => m[1]);
    const local = links.filter((a) => !a.startsWith('#') && !a.startsWith('https:'));
    for (const hash of links.filter((a) => a.startsWith('#')))
      assert.ok(html.includes('id="' + hash.slice(1) + '"'));
    for (const p of [
      ...local,
      ...Array.from(css.matchAll(/url\(([^)]+)\)/g), (m) => m[1]),
      'brief-zh.pdf',
      'vendor/three.min.js',
      'data/study.js',
    ]) {
      assert.ok(!p.startsWith('/'));
      const res = await fetch(new URL(p, url));
      assert.equal(res.status, 200, p);
      await res.arrayBuffer();
    }
    assert.equal((await fetch(new URL('../README.md', url))).status, 404);
  } finally {
    server.close();
  }
});
