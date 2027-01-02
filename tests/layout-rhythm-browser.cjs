const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const siteUrl = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/').toString();

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [1024, 1280, 1440, 1920]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await page.clock.install();
      await page.goto(siteUrl, { waitUntil: 'networkidle' });
      if (width >= 901) {
        const rhythm = await page.evaluate(() => Object.fromEntries(
          ['.premium-section', '.chronicle', '#elements'].map(selector => {
            const node = document.querySelector(selector);
            return [selector, node ? getComputedStyle(node).marginTop : null];
          })
        ));
        for (const [section, margin] of Object.entries(rhythm)) {
          assert.equal(margin, '48px', section + ' should share the 48px desktop section rhythm at ' + width + 'px');
        }
      }
      const bounds = await page.evaluate(() => {
        const box = selector => {
          const node = document.querySelector(selector);
          if (!node) return null;
          const r = node.getBoundingClientRect();
          return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
        };
        return { profile: box('.traveler-profile'), groups: box('#groups'), archive: box('#archive'), chronicle: box('.chronicle'), elements: box('#elements') };
      });
      assert.ok(bounds.profile && bounds.groups && bounds.archive && bounds.chronicle && bounds.elements, 'all homepage sections should remain present at ' + width + 'px');
      assert.ok(bounds.archive.top > bounds.groups.bottom, 'destination navigation should precede the project archive at ' + width + 'px');
      assert.ok(bounds.chronicle.top > bounds.archive.top, 'research chronology should follow the project archive at ' + width + 'px');
      assert.ok(bounds.elements.top > bounds.chronicle.top, 'element selector should close the content sequence at ' + width + 'px');
      for (const mode of ['day', 'night']) {
        if (mode === 'night') await page.click('#modeToggle');
        if (width >= 1101) {
          const actions = await page.locator('#socials a').evaluateAll(links => links.map(link => ({
            host: link.hostname, top: link.offsetTop, height: link.offsetHeight,
            fill: getComputedStyle(link).backgroundColor
          })));
          assert.deepEqual(actions.map(a => a.host), ['space.bilibili.com', 'live.bilibili.com', 'github.com']);
          assert.ok(actions.every(a => a.top === actions[0].top && a.height >= 46),
            mode + ' hero actions should share a row at ' + width);
          assert.notEqual(actions[0].fill, actions[1].fill, 'Bilibili profile should be the primary action');
          const labels = await page.locator('#tags .tag').evaluateAll(tags => tags.map(t => t.innerText));
          assert.equal(labels.length, 3);
          const bio = await page.locator('#bio').innerText();
          assert.ok(labels.every(label => !bio.includes(label)), 'hero tags should add information to the introduction');
        }
        if (width >= 1200) {
          const entries = await page.locator('.timeline-card').evaluateAll(cards => cards.map(card => {
            const box = selector => card.querySelector(selector).getBoundingClientRect();
            const title = box('h3');
            const status = box('.timeline-status');
            return {
              left: title.left,
              sharedRow: title.top < status.bottom && status.top < title.bottom && title.left >= status.right,
              clear: title.right <= box('.timeline-tags').left && title.bottom <= box('p').top
            };
          }));
          assert.ok(entries.length >= 10 && entries.every(e => e.sharedRow && e.clear),
            mode + ' chronology headings should share the status row without overlap at ' + width);
          assert.ok(entries.every(e => Math.abs(e.left - entries[0].left) <= 1),
            'chronology titles should align across different status lengths');
        }
        // The project archive defers rendering offscreen with content-visibility: auto.
        await page.locator('.repo-shelf').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => [...document.querySelectorAll('.repo-meta small')].every(tag => tag.innerText.length > 0));
        const repos = await page.locator('.repo-link').evaluateAll(links => links.map(link => ({
          iconWidth: link.querySelector('.repo-icon[aria-hidden="true"]').getBoundingClientRect().width,
          accent: getComputedStyle(link.querySelector('.repo-icon')).color,
          tags: [...link.querySelectorAll('.repo-meta small')].map(tag => tag.innerText),
          url: link.href, top: link.offsetTop, overflow: link.scrollWidth > link.clientWidth + 1,
          safe: link.target === '_blank' && link.relList.contains('noopener')
        })));
        assert.ok(repos.every(repo => repo.iconWidth >= 40), mode + ' repository icons should remain visible');
        assert.equal(new Set(repos.map(repo => repo.accent)).size, 4, 'each repository should have a distinct accent');
        assert.deepEqual(repos.map(repo => repo.tags), [
          ['Node.js', '零依赖'], ['Spring Boot', 'Vue'], ['Node.js', 'DeepSeek'], ['Python', 'Pillow']
        ]);
        assert.deepEqual(repos.map(repo => repo.url), [
          'teyvat-archive', 'EXEsystem', 'ds-proxy', 'pcm2026-zh'
        ].map(name => 'https://github.com/Aprilfade/' + name));
        assert.ok(repos.every(repo => repo.safe && !repo.overflow), mode + ' repository links should fit at ' + width);
        assert.equal(new Set(repos.map(repo => repo.top)).size, 2, 'desktop repositories should form two rows');
        const heading = await page.locator('#groups').evaluate(node => {
          const style = getComputedStyle(node, '::before');
          return {
            mode: document.body.dataset.mode,
            background: style.backgroundImage,
            height: parseFloat(style.height),
            line: parseFloat(style.lineHeight),
            padding: parseFloat(style.paddingBottom)
          };
        });
        assert.equal(heading.mode, mode);
        assert.equal(heading.background, 'none', mode + ' directory heading must be free of the compact gradient');
        assert.ok(heading.height >= heading.line && heading.padding >= 10,
          mode + ' directory heading should clear its underline at ' + width + 'px');

        await page.waitForFunction(() => document.querySelector('.chronicle-sr-only')?.textContent);
        await page.keyboard.press('/');
        assert.ok(await page.locator('#command-panel input:focus').count(), 'Slash opens the command palette');
        await page.locator('#command-panel input').fill('搜索研究档案');
        await page.locator('#command-list [aria-selected="true"]').filter({ hasText: '搜索研究档案' }).waitFor();
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'chronicleSearch');
        const search = page.locator('.chronicle-search');
        assert.equal(await search.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
        await page.keyboard.insertText('no-matching-record');
        const empty = await page.locator('.chronicle-empty').boundingBox();
        const field = await search.boundingBox();
        assert.ok(empty && Math.abs(empty.width - field.width) <= 1 && Math.abs(empty.x - field.x) <= 1,
          mode + ' empty results should align with the search field at ' + width);
        assert.ok(await page.locator('.timeline').isHidden(), 'empty results should hide the timeline rail');
        await page.keyboard.press('Escape');
        await page.clock.fastForward(350); // Flush the 300ms announcement debounce.
        assert.ok(await page.locator('.timeline').isVisible(), 'Escape should restore the timeline');
        assert.equal(await page.locator('.chronicle-sr-only').textContent(), await page.locator('#chronicleCount').textContent(),
          'clearing the search should cancel any pending empty-result announcement');
      }
      await page.close();
    }
    console.log('PASS: homepage section order and desktop vertical rhythm at 1024, 1280, 1440 and 1920px');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
