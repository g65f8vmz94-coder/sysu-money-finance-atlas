const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const home = pathToFileURL(path.join(root, 'dist', 'index.html')).href;
const entry = pathToFileURL(path.join(root, '打开货金图谱.html')).href;
const output = path.join(root, 'verification', 'course-browser.json');
const widths = [320, 390, 1440];
const issues = [];

async function inspect(browser, units, width) {
  const context = await browser.newContext({
    viewport: { width, height: 880 },
    offline: true,
    reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  const issue = (kind, message) => issues.push({ width, route: page.url().split('#')[1] || '/', kind, message });
  page.on('console', message => {
    if (message.type() === 'error') issue('console', message.text());
  });
  page.on('pageerror', error => issue('page', error.message));
  page.on('requestfailed', request => issue('request', request.failure()?.errorText));
  page.on('request', request => {
    if (/^https?:/.test(request.url())) issue('external', request.url());
  });

  let states = 0;
  let readingSections = 0;
  const checkedChapters = new Set();
  const inspectWidth = async () => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 1) issue('overflow', overflow + ' px');
    states++;
  };
  const navigate = async route => {
    await page.goto(home + '#/' + route);
    await page.locator('main h1').waitFor();
  };
  try {
    await page.goto(entry);
    await page.waitForURL(home);
    await page.locator('main h1').waitFor();
    await inspectWidth();

    await navigate('contents');
    assert.equal(await page.locator('section[id^="chapter-"]').count(), 25);
    await inspectWidth();
    for (const unit of units) {
      for (const [index, step] of unit.steps.entries()) {
        await navigate('lesson/' + unit.id + '?step=' + (index + 1));
        await page.locator('input[name="prediction"][value="' + step.prediction.correct + '"]').check();
        await page.locator('[data-action="submit-prediction"]').click();
        await page.locator('#prediction-status.correct').waitFor();
        assert.ok((await page.locator('#lesson-chart .chart-body').innerText()).trim());
        await inspectWidth();
      }
      await navigate('review/' + unit.id + '?section=s1');
      await page.locator('#reading-s1[open]').waitFor();
      await inspectWidth();
      if (!checkedChapters.has(unit.chapter)) {
        checkedChapters.add(unit.chapter);
        for (const section of await page.locator('.reading-card').all()) {
          if (!(await section.evaluate(element => element.open))) await section.locator(':scope > summary').click();
          const body = section.locator('.reading-copy > :is(p:not(.reading-origin), dl, ul, ol)').first();
          assert.ok((await body.innerText()).trim());
          await inspectWidth();
          readingSections++;
        }
      }

      await navigate('practice/' + unit.id);
      await page.locator('[data-action="show-answer"]').click();
      await page.locator('#answer-card').waitFor();
      assert.ok(await page.locator('#answer-card li').count());
      await inspectWidth();
    }

    await navigate('materials');
    const chooserPromise = page.waitForEvent('filechooser');
    await page.locator('[data-pick-source]').first().click();
    const chooser = await chooserPromise;
    await chooser.setFiles({
      name: 'reader-test.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%%EOF')
    });
    const reader = page.locator('a[href^="blob:"]').first();
    await reader.waitFor();
    const pageNumber = await reader.getAttribute('href');
    assert.match(pageNumber, /#page=1$/);
    assert.equal(await reader.getAttribute('target'), '_blank');
    await inspectWidth();

    const records = await page.evaluate(() => JSON.parse(localStorage.getItem('money-finance-sample-v1')));
    assert.equal(Object.keys(records.lessonsByUnit).length, units.length);
    await page.reload();
    await navigate('practice/' + units[0].id);
    assert.match(await page.locator('#practice-feedback').innerText(), /已看/);
    assert.equal(readingSections, 138);
    return { width, states, predictions: units.reduce((total, unit) => total + unit.steps.length, 0), reviewPages: units.length, readingSections, practiceSolutions: units.length };
  } finally {
    await context.close();
  }
}

async function run() {
  const units = JSON.parse(await fs.readFile(path.join(root, 'data', 'units.json'), 'utf8'));
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {})
  });
  try {
    const viewports = await Promise.all(widths.map(width => inspect(browser, units, width)));
    const files = ['dist/app.js', 'dist/index.html', 'dist/styles.css', 'dist/course-ui.js', 'dist/course-ui.css', '打开货金图谱.html'];
    const digests = await Promise.all(files.map(async file => {
      const content = await fs.readFile(path.join(root, file));
      return [file, crypto.createHash('sha256').update(content).digest('hex')];
    }));
    const report = {
      passed: issues.length === 0,
      testedAt: new Date().toISOString(),
      browser: 'Chromium ' + browser.version(),
      offline: true,
      totalStates: viewports.reduce((total, result) => total + result.states, 0),
      viewports,
      issues,
      sha256: Object.fromEntries(digests)
    };
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n');
    assert.equal(issues.length, 0, JSON.stringify(issues));
    console.log('离线课程巡检通过：' + report.totalStates + ' 个状态，' + widths.join(' / ') + ' px。');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
