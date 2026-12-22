const { chromium } = require('playwright');
const fs = require('node:fs');
fs.mkdirSync('artifacts', { recursive: true });
const assert = require('node:assert/strict');

const siteUrl = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/').toString();
const viewports = [1600, 1920, 2560, 3840];

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of viewports) {
      const page = await browser.newPage({ viewport: { width, height: 1080 }, reducedMotion: 'reduce' });
      await page.goto(siteUrl, { waitUntil: 'networkidle' });
      const metrics = await page.evaluate(() => {
        const fontSize = selector => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
        const nav = document.querySelector('.site-nav').getBoundingClientRect();
        const frame = document.querySelector('.frame').getBoundingClientRect();
        const links = document.querySelector('.nav-links').getBoundingClientRect();
        const actions = document.querySelector('.nav-actions').getBoundingClientRect();
        return {
          brand: fontSize('.nav-brand'),
          link: fontSize('.nav-links a'),
          control: fontSize('.mode-toggle'),
          navRight: nav.right,
          frameRight: frame.right,
          linksRight: links.right,
          actionsRight: actions.right,
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          chronicle: (() => {
            const timeline = document.querySelector('.timeline');
            const card = document.querySelector('.timeline-card');
            const body = card?.querySelector('p');
            const heading = card?.querySelector('h3');
            const tag = card?.querySelector('.timeline-tags span');
            const phase = document.querySelector('.timeline-phase');
            return timeline && card && body && heading && tag && phase ? {
              width: timeline.getBoundingClientRect().width,
              bodyFont: parseFloat(getComputedStyle(body).fontSize),
              headingFont: parseFloat(getComputedStyle(heading).fontSize),
              tagFont: parseFloat(getComputedStyle(tag).fontSize),
              phaseFont: parseFloat(getComputedStyle(phase).fontSize),
              cardPadding: parseFloat(getComputedStyle(card).paddingTop),
              detailAction: (() => {
                const button = card.querySelector('.timeline-toggle');
                if (!button) return null;
                const rect = button.getBoundingClientRect();
                const cardRect = card.getBoundingClientRect();
                const style = getComputedStyle(button);
                return {
                  width: rect.width,
                  height: rect.height,
                  cardWidth: cardRect.width,
                  justifySelf: style.justifySelf,
                  display: style.display,
                  text: button.textContent.trim()
                };
              })()
            } : null;
          })(),
          evidence: (() => {
            const entry = document.querySelector('.status-entry');
            const heading = document.querySelector('.project-status-heading > p');
            const paragraph = entry?.querySelector('p');
            const evidence = entry?.querySelector('.status-evidence');
            return entry && heading && paragraph && evidence ? {
              minHeight: parseFloat(getComputedStyle(entry).minHeight),
              paddingTop: parseFloat(getComputedStyle(entry).paddingTop),
              headingWidth: heading.getBoundingClientRect().width,
              headingFont: parseFloat(getComputedStyle(heading).fontSize),
              bodyFont: parseFloat(getComputedStyle(paragraph).fontSize),
              evidenceFont: parseFloat(getComputedStyle(evidence).fontSize)
            } : null;
          })(),
        };
      });
      assert.ok(metrics.brand >= 12 && metrics.brand <= 14, 'brand scale should stay within 12–14px at ' + width + 'px: ' + JSON.stringify(metrics));
      assert.ok(metrics.link >= 13 && metrics.link <= 16, 'navigation links should scale within 13–16px at ' + width + 'px: ' + JSON.stringify(metrics));
      assert.ok(metrics.control >= 12 && metrics.control <= 14, 'navigation controls should stay within 12–14px at ' + width + 'px: ' + JSON.stringify(metrics));
      assert.ok(metrics.linksRight <= metrics.actionsRight + 1, 'navigation links should remain inside the actions row at ' + width + 'px');
      assert.ok(metrics.actionsRight <= metrics.frameRight + 1, 'navigation controls should remain inside the page frame at ' + width + 'px');
      assert.ok(metrics.document <= metrics.viewport, 'desktop page should not gain horizontal overflow at ' + width + 'px: ' + JSON.stringify(metrics));
      if (width >= 1200) {
        assert.ok(metrics.chronicle && metrics.chronicle.detailAction, 'desktop research cards should expose a detail action at ' + width + 'px');
        assert.ok(metrics.chronicle.detailAction.width <= 240, 'research detail action should remain compact instead of stretching across the card at ' + width + 'px: ' + JSON.stringify(metrics.chronicle.detailAction));
        assert.ok(metrics.chronicle.detailAction.justifySelf === 'start', 'research detail action should align to the content edge at ' + width + 'px');
        assert.ok(metrics.chronicle.detailAction.height >= 32, 'research detail action should retain a comfortable hit target at ' + width + 'px');
      }
      if (width >= 1800) {
        assert.ok(metrics.evidence && metrics.evidence.minHeight >= 196, 'wide desktop evidence cards should retain a deliberate minimum reading area at ' + width + 'px');
        assert.ok(metrics.evidence.bodyFont >= 13 && metrics.evidence.evidenceFont >= 10, 'wide desktop evidence text and technical labels should remain legible at ' + width + 'px');
        assert.ok(metrics.evidence.headingWidth >= 420, 'wide desktop evidence introduction should use a comfortable line length at ' + width + 'px');
      }
      if (width >= 3200) {
        assert.ok(metrics.evidence.minHeight >= 260 && metrics.evidence.bodyFont >= 15, '4K evidence cards should scale their reading area and body type with the wider canvas');
        assert.ok(metrics.chronicle && metrics.chronicle.width >= 1760, '4K research chronology should use a wider reading canvas: ' + JSON.stringify(metrics.chronicle));
        assert.ok(metrics.chronicle.bodyFont >= 16 && metrics.chronicle.headingFont >= 19, '4K chronology body and heading typography should scale for the wider canvas: ' + JSON.stringify(metrics.chronicle));
        assert.ok(metrics.chronicle.tagFont >= 11 && metrics.chronicle.phaseFont >= 14, '4K chronology metadata should remain readable: ' + JSON.stringify(metrics.chronicle));
        await page.locator('.chronicle').scrollIntoViewIfNeeded();
        await page.screenshot({ path: 'artifacts/desktop-3840x1080-chronicle.png', animations: 'disabled' });
      }
      await page.close();
    }
    console.log('PASS: desktop navigation scale and frame fit at 1600, 1920, 2560 and 3840px');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
