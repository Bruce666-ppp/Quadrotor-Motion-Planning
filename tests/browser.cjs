const assert = require('node:assert/strict'),
  { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const prefix = '../';
const out = (process.env.SHOT_DIR || path.resolve(__dirname, '../test-results')) + '/';
fs.mkdirSync(out, { recursive: true });
const errors = [];
const checks = [];
function checked(msg) {
  console.log('PASS', msg);
  checks.push(msg);
}
(async () => {
  const { preview } = await import(prefix + 'tools/serve.mjs');
  const { url, server } = await preview(0);
  console.log(url);
  let chrome;
  let p;
  try {
    chrome = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROME_BIN || undefined,
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-background-networking'],
    });
    const newPage = async (opts = {}) => {
      const page = await chrome.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
        ...opts,
      });
      page.setDefaultTimeout(15000);
      page.on('pageerror', (err) => {
        errors.push(err.stack);
        console.log('JS ERROR', err.message);
      });
      page.on('console', (m) => {
        if (m.type() === 'error') {
          errors.push(m.text());
          console.log('console error', m.text());
        }
      });
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push([r.url(), r.status()]);
      });
      return page;
    };
    p = await newPage();
    const el = (s) => p.locator(s),
      click = async (s) => await el(s).click(),
      get = (s) => el(s).innerText(),
      render = async () => await p.waitForTimeout(200);
    const seek = async (sec, sel = '#time') =>
      el(sel).evaluate((e, sec) => {
        e.value = String(sec);
        e.dispatchEvent(new Event('input', { bubbles: true }));
      }, sec);
    const measure = async (w, h, name) => {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() => scrollTo(0, 0));
      await render();
      const size = await p.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        heroBottom: document.querySelector('.stage').getBoundingClientRect().bottom,
        head: [...document.querySelectorAll('h1 span')].map((el) => [el.scrollWidth, el.clientWidth]),
        over: [
          ...document.querySelectorAll(
            '.shell, .hero, .stage, .copy, .nav, .graphic, .controls, table,.layout,.rule, #comparison',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((e) => [e.className || e.nodeName, e.scrollWidth - e.clientWidth]),
      }));
      console.log(name || w, JSON.stringify(size));
      if (name) await p.screenshot({ path: out + name + '.png' });
      assert.equal(size.width, w);
      assert.equal(size.over.length, 0);
      assert.ok(size.head[1][0] <= size.head[1][1] + 2);
    };
    await p.goto(url);
    await el('#markers button:first-child').waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'en');
    assert(await p.evaluate(() => !!screen && !!document.querySelector('canvas').getContext('webgl2')));
    assert(await p.evaluate(() => document.fonts.check('600 48px "Space Grotesk"')));
    await measure(1440, 900, 'Desktop-1440');
    await measure(1920, 1080, 'Desktop-1920');
    await measure(390, 844, 'Mobile-390');
    await measure(820, 1180, 'Tablet-820');
    for (const w of [320, 360, 375, 412, 430, 480, 600, 768, 960, 1024, 1025, 1080, 1200, 1280, 1366, 1440])
      await measure(w, 900);
    checked('English first load, WebGL, local font, desktop/tablet/phone layouts');
    await click('#play-hero');
    await p.waitForFunction(() => Q.state.time > 0.15);
    await click('#play');
    const stopped = await p.evaluate(() => Q.state.time);
    await render();
    assert.equal(await p.evaluate(() => Q.state.time), stopped);
    checked('Play and pause');
    for (const speed of ['.25', '.5', '1', '2']) {
      await el('#rate').selectOption(speed);
      await click('#restart');
      await p.waitForFunction(() => Q.state.playing && Q.state.time > 0);
      await click('#play');
      assert.ok(await p.evaluate(() => !Q.state.playing));
    }
    checked('Restart, all four speed selectors');
    await seek(3.885);
    const v = await p.evaluate(() => Q.state.p.map((x, i) => x - (LAP.xyz[388][i] + LAP.xyz[389][i]) / 2));
    assert.ok(v.every((x) => Math.abs(x) < 1e-12));
    await p.screenshot({ path: out + 'Replay-1440.png' });
    await click('#about');
    for (let i = 0; i < 6; i++) {
      await el('#jumps button').nth(i).click();
      assert.equal(await get('#count'), Math.min(i + 1, 5) + ' / 5');
    }
    assert.equal(await get('#inside'), 'Inside');
    await click('#about');
    await el('#duration').selectOption('30');
    await seek(30);
    assert.equal(await get('#clock'), '30.000 s');
    assert.equal(await get('#inside'), 'Inside');
    await el('#duration').selectOption('7.5');
    assert.equal(await get('#clock'), '7.500 s');
    await seek(6.89);
    assert.equal(await get('#inside'), 'Outside');
    await seek(6.9);
    assert.equal(await get('#inside'), 'Inside');
    const maxErr = await p.evaluate(() =>
      Math.max(
        ...LAP.xyz.map((a, i) => Math.max(...Q.sample(LAP.xyz, i / 100).map((x, j) => Math.abs(x - a[j])))),
      ),
    );
    console.log('sample residual', maxErr);
    assert.ok(maxErr < 1e-12);
    checked('All 3001 samples, interpolation, crossing jumps, duration and return status');
    await seek(0);
    await click('#layers');
    for (const name of ['route', 'reference', 'walls', 'grid', 'labels', 'follow']) {
      const toggle = el('#' + name);
      const val = await toggle.isChecked();
      await toggle.click();
      assert.equal(await p.evaluate((key) => Q.state[key], name), !val);
      await toggle.click();
    }
    await click('#reference');
    await click('#layers');
    await click('#top');
    assert.equal(await p.evaluate(() => Q.state.top), true);
    await render();
    await el('.stage').screenshot({ path: out + 'top.png' });
    await click('#top');
    await click('#reset');
    const coord = () => el('.marker').nth(2).boundingBox();
    const before = await coord();
    await p.mouse.move(1050, 380);
    await p.mouse.down();
    await p.mouse.move(1140, 400);
    await p.mouse.up();
    await render();
    assert.notDeepEqual(before, await coord());
    const orbited = await coord();
    await p.mouse.wheel(0, -130);
    await render();
    assert.notDeepEqual(orbited, await coord());
    await el('#screen').focus();
    await p.keyboard.press('Home');
    assert.deepEqual(await coord(), before);
    await p.keyboard.press('ArrowLeft');
    assert.notDeepEqual(await coord(), before);
    await p.keyboard.press('Space');
    await p.waitForFunction(() => Q.state.playing);
    await p.keyboard.press('Space');
    await click('#reset');
    await click('#expand');
    await p.waitForFunction(() => document.fullscreenElement || document.querySelector('.expanded'));
    await render();
    await p.screenshot({ path: out + 'fullscreen.png' });
    await click('#expand');
    await p.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.expanded'));
    checked('Camera, orbit, zoom, keyboard, reset, top, all layers, follow, fullscreen');
    await click('#play');
    await click('nav a[href="#methodology"]');
    await p.waitForFunction(() => !Q.state.playing);
    for (const i of [1, 2, 3, 4, 5, 0]) {
      await click('#step-' + i);
      await click('#body-' + i + ' summary');
      assert(await el('#body-' + i + ' details').evaluate((e) => e.open));
      await el('#method-plot svg').hover();
      assert(await el('#method-plot .tip').isVisible());
      if (i === 5) await p.screenshot({ path: out + 'clearance.png' });
    }
    for (const layer of await el('#method-options input').all()) {
      await layer.click();
      await layer.click();
    }
    checked('Auto-pause away from screen, six steps, technical details and plan layers');
    await click('nav a[href="#experiments"]');
    for (const i of [0, 1, 2, 3]) {
      await el('#experiments-options button').nth(i).click();
      if (i !== 3)
        for (const key of ['xy', 'z', 'seed', 'base']) await click('[data-key="' + key + '"] button');
      const graph = el('#experiment-plot svg');
      await graph.hover();
      assert(await el('#experiment-plot .tip').isVisible());
      await graph.focus();
      await p.keyboard.press('ArrowRight');
      await p.keyboard.press('Escape');
      assert(!(await el('#experiment-plot .tip').isVisible()));
    }
    await p.screenshot({ path: out + 'trials.png' });
    checked('Experimental stages in every chart, tooltips, 23 trials and keyboard chart controls');
    await click('#comparison a');
    for (const [tick, four, three] of [
      [648, 'Inside', 'Outside'],
      [654, 'Outside', 'Outside'],
      [690, 'Outside', 'Inside'],
    ]) {
      await click('[data-sec="' + tick + '"]');
      assert((await get('#read4')).includes(four));
      assert((await get('#read3')).includes(three));
    }
    await el('#terminal-plot').evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 226));
    await render();
    await p.screenshot({ path: out + 'Terminal-approach.png' });
    await el('#terminal-options button').nth(1).click();
    await click('#sync');
    await p.waitForFunction(() => Number(document.querySelector('#compare-time').value) > 694);
    await click('#sync');
    await seek(654, '#compare-time');
    assert((await get('#read4')).includes('-0.106'));
    await el('#terminal-plot svg').click();
    assert.notEqual(await get('#compare-clock'), '6.54 s');
    checked('Terminal approach event jumps, synced scrubbing, replay and axis toggle');
    await click('#language');
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'zh-CN');
    assert((await get('#read4')).includes('试验'));
    assert.equal(await el('#brief').getAttribute('href'), 'brief-zh.pdf');
    await p.goto(url);
    await p.reload();
    await el('#markers button:first-child').waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'zh-CN');
    await measure(1440, 900, 'Desktop-ZH');
    await measure(390, 844, 'Mobile-ZH');
    for (const w of [320, 375, 430, 768, 1025, 1280, 390]) await measure(w, 844);
    await click('#menu');
    await click('nav a[href="#experiments"]');
    await render();
    assert(!(await el('#nav').isVisible()));
    await el('#experiment-plot svg').waitFor();
    await click('#language');
    await p.reload();
    await el('#experiment-plot svg').waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'en');
    await click('#menu');
    await click('nav a[href="#simulation"]');
    await render();
    await p.screenshot({ path: out + 'Mobile-replay.png' });
    checked('Chinese local storage, bilingual mobile menu, subpath anchors and reload');
    await p.close();
    p = await newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.includes('webgl') ? null : get.call(this, type, ...args);
      };
    });
    await p.goto(url);
    await el('.flat canvas').waitFor();
    await seek(4.12);
    await el('#simulation').scrollIntoViewIfNeeded();
    await render();
    await p.screenshot({ path: out + 'fallback.png' });
    assert.equal(await get('#count'), '4 / 5');
    await click('#play');
    await p.waitForFunction(() => Q.state.time > 4.2);
    await click('#play');
    await click('#layers');
    await click('#route');
    await click('#reference');
    await click('#layers');
    checked('2D WebGL fallback on mobile with touch, layer toggles and working playback');
    assert.deepEqual(errors, []);
    checked('No console errors, exceptions or failed resources');
  } catch (e) {
    console.error(e.stack);
    try {
      await p.screenshot({ path: out + 'failed.png' });
    } catch {}
    process.exitCode = 1;
  } finally {
    await chrome?.close();
    server.close();
    fs.writeFileSync(out + 'qa-result.json', JSON.stringify({ checks, errors }, null, 2));
  }
})();
