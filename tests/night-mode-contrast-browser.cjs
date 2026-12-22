const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const siteUrl = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/').toString();

function channel(value) {
  const number = Number(value);
  return number <= 1 ? number : number / 255;
}

function luminance(color) {
  const values = color.match(/[\d.]++/g);
  assert.ok(values && values.length >= 3, 'computed text color should be an RGB color: ' + color);
  const [r, g, b] = values.slice(0, 3).map(channel).map(value =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(siteUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.body.setAttribute('data-mode', 'night'));

    const labels = await page.locator('.archive-card .archive-type').evaluateAll(nodes =>
      nodes.map(node => ({
        text: node.textContent.trim(),
        color: getComputedStyle(node).color,
        visible: node.getBoundingClientRect().width > 0 && node.getBoundingClientRect().height > 0
      }))
    );
    assert.ok(labels.length >= 3, 'all project category labels should be present');
    for (const label of labels) {
      assert.ok(label.visible, 'project category label should remain visible: ' + label.text);
      const ratio = contrastRatio(label.color, 'rgb(56, 76, 67)');
      assert.ok(ratio >= 4.5, 'night-mode project category label should meet WCAG AA normal-text contrast: ' + JSON.stringify({ ...label, ratio }));
    }

    await page.locator('#archive').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'artifacts/night-mode-project-labels.png', animations: 'disabled' });
    console.log('PASS: night-mode project category labels meet WCAG AA contrast on the dark archive surface');
    await page.close();
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
