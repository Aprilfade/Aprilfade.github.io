const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
fs.mkdirSync('artifacts', { recursive: true });
const siteUrl = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/').toString();

function setPageTimeouts(page) {
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(20000);
  return page;
}

// GitHub Pages can briefly return 502/503/504 while a deployment propagates
// across its edge. Retry only those transient gateway responses; a 404 or any
// other application response must fail immediately and remain visible to CI.
async function getWithTransientRetry(request, url, options = {}) {
  const delays = [750, 1500, 3000];
  for (let attempt = 0; ; attempt += 1) {
    const response = await request.get(url, options);
    if (![502, 503, 504].includes(response.status()) || attempt >= delays.length) {
      return response;
    }
    console.warn('Transient HTTP ' + response.status() + ' for ' + url + '; retry ' + (attempt + 1) + '/' + delays.length);
    await new Promise(resolve => setTimeout(resolve, delays[attempt]));
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const cases = [
    { name: 'desktop', viewport: { width: 1440, height: 900 }, mobile: false, touch: false },
    { name: 'desktop-compact', viewport: { width: 1024, height: 900 }, mobile: false, touch: false },
    { name: 'desktop-medium', viewport: { width: 1280, height: 900 }, mobile: false, touch: false },
    { name: 'tablet', viewport: { width: 768, height: 1024 }, mobile: false, touch: true },
    { name: 'mobile', viewport: { width: 390, height: 844 }, mobile: true, touch: true },
    { name: 'compact-mobile', viewport: { width: 320, height: 700 }, mobile: true, touch: true },
  ];

  try {
    const staticPage = setPageTimeouts(await browser.newPage({ javaScriptEnabled: false }));
    await staticPage.goto(siteUrl, { waitUntil: 'domcontentloaded' });
    assert.ok((await staticPage.locator('#bio').textContent()).trim(), 'profile should be readable without scripts');
    const staticLinks = await staticPage.locator('#socials a').evaluateAll(links => links.map(link => link.href));
    const staticTags = await staticPage.locator('#tags .tag').allTextContents();
    assert.ok(staticLinks.length && staticTags.length, 'profile links and tags should be present in HTML');
    await staticPage.close();

    for (const testCase of cases) {
      const context = await browser.newContext({
        viewport: testCase.viewport,
        isMobile: testCase.mobile,
        hasTouch: testCase.touch,
        reducedMotion: 'reduce',
      });
      const page = setPageTimeouts(await context.newPage());
      const fontRequests = [];
      page.on('request', request => {
        const host = new URL(request.url()).hostname;
        if (['fonts.loli.net', 'gstatic.loli.net', 'fonts.gstatic.com'].includes(host)) fontRequests.push(request.url());
      });
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));

      const response = await page.goto(siteUrl, { waitUntil: 'domcontentloaded' });
      assert.equal(response && response.ok(), true, 'homepage should return HTTP 200');
      assert.equal(await page.locator('html').evaluate(element => getComputedStyle(element).scrollBehavior), 'auto', 'reduced-motion preference should disable smooth scrolling');
      for (const selector of ['.lumine', '.region-choice', '#visualModeToggle']) {
        const motion = await page.locator(selector).first().evaluate(element => {
          const style = getComputedStyle(element);
          return [style.animationDuration, style.transitionDuration].flatMap(value => value.split(',')).map(value => parseFloat(value) || 0);
        });
        assert.ok(motion.every(seconds => seconds <= 0.001), selector + ' should not retain long animation or transition durations under reduced motion');
      }
      assert.equal(await page.locator('#optionalSerifFont').count(), 0, 'homepage should not create a remote stylesheet');
      assert.deepEqual(fontRequests, [], 'homepage should not request remote font CSS or subsets');

      assert.deepEqual(await page.locator('#socials a').evaluateAll(links => links.map(link => link.href)), staticLinks);
      assert.deepEqual(await page.locator('#tags .tag').allTextContents(), staticTags);
      assert.equal(await page.locator('meta[name="referrer"]').getAttribute('content'), 'no-referrer');
      const allImages = page.locator('img');
      const imageCount = await allImages.count();
      for (let index = 0; index < imageCount; index += 1) {
        const image = allImages.nth(index);
        await image.evaluate(element => { element.loading = 'eager'; });
        await image.evaluate(element => element.decode());
        assert.equal(await image.evaluate(element => element.naturalWidth > 0), true, 'every page image should decode');
      }

      const overflow = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      assert.ok(overflow.content <= overflow.viewport, 'page should not overflow horizontally at ' + testCase.name);

      const linkGroups = page.locator('#groups > .group');
      assert.equal(await linkGroups.count(), 3, 'homepage should render the three configured link groups');
      assert.equal(await linkGroups.nth(0).getAttribute('data-group-index'), '0');
      assert.ok(await linkGroups.nth(0).evaluate(node => node.classList.contains('group-primary')), 'personal destinations should be the primary link group');
      assert.deepEqual(await linkGroups.evaluateAll(nodes => nodes.map(node => node.querySelectorAll('.link').length)), [4, 3, 4], 'personal, common and tool link counts should remain intact');
      if (!testCase.mobile && testCase.viewport.width >= 901) {
        const primaryLinks = linkGroups.nth(0).locator('.link');
        const primaryBoxes = await primaryLinks.evaluateAll(nodes => nodes.map(node => {
          const box = node.getBoundingClientRect();
          return { width: box.width, height: box.height, top: box.top, bottom: box.bottom };
        }));
        assert.ok(primaryBoxes.every(box => box.width > 0 && box.height >= 100), 'personal destination cards should use the larger desktop presentation');
        assert.ok(Math.max(...primaryBoxes.map(box => box.height)) - Math.min(...primaryBoxes.map(box => box.height)) <= 1, 'personal destination cards should have a consistent height');
        const columns = await linkGroups.nth(0).locator('.links').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);
        assert.equal(columns, 4, 'personal destination cards should form a four-column desktop row');
        const groupHeadingStyles = await linkGroups.evaluateAll(nodes => nodes.map(node => {
          const label = getComputedStyle(node.querySelector('.group-title > span'), '::after');
          const count = getComputedStyle(node.querySelector('.group-count'));
          return {
            descriptor: label.content,
            descriptorFontSize: Number.parseFloat(label.fontSize),
            headingFontSize: Number.parseFloat(getComputedStyle(node.querySelector('.group-title')).fontSize),
            headingHeight: node.querySelector('.group-title').getBoundingClientRect().height,
            countBorder: count.borderTopWidth,
            countBackground: count.backgroundColor
          };
        }));
        assert.deepEqual(groupHeadingStyles.map(item => item.descriptor), ['"PERSONAL DESTINATIONS"', '"QUICK ACCESS"', '"CREATOR TOOLKIT"'], 'desktop link groups should expose their distinct navigation roles');
        assert.ok(groupHeadingStyles.every(item => item.countBorder !== '0px' && item.countBackground !== 'rgba(0, 0, 0, 0)'), 'desktop link counts should read as compact metadata badges');
        assert.ok(groupHeadingStyles.every(item => item.headingFontSize >= 13 && item.headingHeight >= 24), 'desktop link-group headings should have a clear, consistent visual anchor');
        assert.ok(groupHeadingStyles.every(item => item.descriptorFontSize >= 9), 'desktop link-group role labels should remain legible secondary metadata');
        const linkAccents = await linkGroups.evaluateAll(nodes => nodes.map(node => {
          const link = node.querySelector('.link');
          const rail = getComputedStyle(link, '::before');
          const arrow = getComputedStyle(link.querySelector('.link-arrow'), '::after');
          return { railWidth: Number.parseFloat(rail.width), arrow: arrow.content };
        }));
        assert.ok(linkAccents.every(item => item.railWidth >= 2), 'desktop link cards should carry a visible category accent');
        assert.ok(linkAccents.every(item => item.arrow.includes('↗')), 'desktop external destinations should communicate outbound navigation');

      }

      if (!testCase.mobile && testCase.viewport.width >= 1101) {
        const waypointBox = await page.locator('.waypoint-trigger').boundingBox();
        const heroBox = await page.locator('.hero').boundingBox();
        const rightWingBox = await page.locator('.wing.right').boundingBox();
        assert.ok(waypointBox && heroBox && rightWingBox, 'desktop hero, waypoint utility and frame ornament should render');
        assert.ok(waypointBox.x > heroBox.x + heroBox.width * 0.55, 'desktop waypoint utility should align with the hero visual side, not float at page center');
        assert.ok(waypointBox.x + waypointBox.width < rightWingBox.x - 8, 'desktop waypoint utility should not collide with the upper-right frame ornament');
        assert.ok(heroBox.y - (waypointBox.y + waypointBox.height) >= 0 && heroBox.y - (waypointBox.y + waypointBox.height) <= 34, 'desktop waypoint utility should sit close to the hero without creating a second masthead gap');
      }

      const travelerProfile = page.locator('#profile');
      assert.equal(await page.locator('.dossier').count(), 0, 'homepage should not repeat the traveler identity in a second dossier panel');
      assert.equal(await travelerProfile.locator('.profile-name').textContent().then(value => value.trim()), '伴星不摸鱼', 'the consolidated traveler dossier should retain the profile identity');
      assert.equal(await travelerProfile.locator('.profile-field').count(), 4, 'the traveler dossier should retain its four profile attributes');
      assert.equal(await travelerProfile.locator('.constellation-node').count(), 6, 'the traveler dossier should retain all six exploration directions');
      assert.equal(await travelerProfile.locator('.constellation-heading').count(), 1, 'the exploration constellation should have a visible section label');
      if (!testCase.mobile && testCase.viewport.width >= 901) {
        const profileBox = await travelerProfile.boundingBox();
        const profileColumns = await travelerProfile.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);
        assert.ok(profileBox && profileBox.height >= 330, 'desktop traveler dossier should have a deliberate full-card composition');
        assert.equal(profileColumns, 2, 'desktop traveler dossier should balance identity and attribute columns');
        const fields = await travelerProfile.locator('.profile-field').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
        assert.ok(fields.every(height => height >= 100), 'desktop profile attributes should have consistent spacious tiles');
        assert.ok(Math.max(...fields) - Math.min(...fields) <= 1, 'desktop profile attribute tiles should align to a shared height');
        if (testCase.viewport.width >= 1101) {
          const profileTypeMetrics = await travelerProfile.locator('.profile-field').evaluateAll(nodes => nodes.map(node => ({
            label: Number.parseFloat(getComputedStyle(node.querySelector('small')).fontSize),
            supporting: Number.parseFloat(getComputedStyle(node.querySelector('span')).fontSize),
            labelLineHeight: Number.parseFloat(getComputedStyle(node.querySelector('small')).lineHeight),
            supportingLineHeight: Number.parseFloat(getComputedStyle(node.querySelector('span')).lineHeight),
            overflow: node.scrollWidth > node.clientWidth + 1
          })));
          assert.ok(profileTypeMetrics.every(item => item.label >= 10 && item.supporting >= 11), 'desktop traveler profile metadata should remain readable at standard desktop widths');
          assert.ok(profileTypeMetrics.every(item => item.labelLineHeight / item.label >= 1.4 && item.supportingLineHeight / item.supporting >= 1.4), 'desktop profile metadata should retain comfortable line spacing');
          assert.ok(profileTypeMetrics.every(item => !item.overflow), 'desktop profile attribute tiles should not overflow after typography scaling');
        }
      }

      if (!testCase.mobile && testCase.viewport.width >= 901) {
        const profileBox = await travelerProfile.boundingBox();
        const directory = page.locator('#groups');
        const directoryBox = await directory.boundingBox();
        const firstDestinationHeading = await directory.locator('.group').first().locator('.group-title').boundingBox();
        assert.ok(profileBox && directoryBox && firstDestinationHeading, 'traveler dossier and personal destination panel should both occupy desktop layout space');
        const transitionGap = directoryBox.y - (profileBox.y + profileBox.height);
        assert.ok(transitionGap >= 12 && transitionGap <= 36, `desktop profile-to-destination panel transition should feel connected without crowding (actual ${transitionGap.toFixed(1)}px)`);
        const directoryMetrics = await directory.evaluate(node => {
          const style = getComputedStyle(node);
          const heading = getComputedStyle(node, '::before');
          const groups = [...node.querySelectorAll(':scope > .group')];
          return {
            border: Number.parseFloat(style.borderTopWidth),
            padding: Number.parseFloat(style.paddingTop),
            heading: heading.content,
            groupCount: groups.length,
            separators: groups.slice(1).map(group => Number.parseFloat(getComputedStyle(group).borderTopWidth))
          };
        });
        assert.ok(directoryMetrics.border >= 1 && directoryMetrics.padding >= 20, 'desktop personal links should read as one framed destination panel');
        assert.ok(directoryMetrics.heading.includes('PERSONAL DESTINATIONS'), 'the destination panel should have a distinct editorial heading');
        assert.equal(directoryMetrics.groupCount, 3, 'the destination panel should retain all three link groups');
        assert.ok(directoryMetrics.separators.every(width => width >= 1), 'link groups should remain distinct inside the shared panel');
      }

      const projectCards = page.locator('.archive-card');
      assert.equal(await projectCards.count(), 3, 'homepage should present three project cards');
      if (!testCase.mobile && testCase.viewport.width >= 1101) {
        const cardMetrics = await projectCards.evaluateAll(nodes => nodes.map(node => {
          const rail = getComputedStyle(node, '::before');
          const type = getComputedStyle(node.querySelector('.archive-type'));
          const description = node.querySelector('.archive-desc');
          const descriptionStyle = getComputedStyle(description);
          const titleStyle = getComputedStyle(node.querySelector('.archive-title'));
          return {
            height: node.getBoundingClientRect().height,
            titleFontSize: Number.parseFloat(titleStyle.fontSize),
            titleLineHeight: Number.parseFloat(titleStyle.lineHeight),
            titleColor: titleStyle.color,
            railOpacity: Number.parseFloat(rail.opacity),
            railWidth: Number.parseFloat(rail.width),
            typeBorder: type.borderLeftWidth,
            actionArrow: getComputedStyle(node.querySelector('.project-open'), '::after').content,
            descriptionMaxWidth: Number.parseFloat(descriptionStyle.maxWidth),
            descriptionFontSize: Number.parseFloat(descriptionStyle.fontSize),
            descriptionOverflow: description.scrollWidth > description.clientWidth + 1
          };
        }));
        assert.ok(Math.max(...cardMetrics.map(item => item.height)) - Math.min(...cardMetrics.map(item => item.height)) <= 2, 'desktop project cards should share one consistent height');
        assert.ok(cardMetrics.every(item => item.railOpacity >= .5 && item.railWidth >= 2), 'desktop project cards should retain visible category accent rails');
        assert.ok(cardMetrics.every(item => item.titleFontSize >= 17 && item.titleFontSize <= 19.1), 'desktop project titles should have a deliberate, bounded heading size');
        assert.ok(cardMetrics.every(item => item.titleLineHeight / item.titleFontSize >= 1.4), 'desktop project titles should retain comfortable multi-line leading');
        assert.equal(new Set(cardMetrics.map(item => item.titleColor)).size, 3, 'desktop project titles should reinforce the distinct category palette in both themes');
        assert.ok(cardMetrics.every(item => item.typeBorder !== '0px'), 'desktop project category labels should read as compact category markers');
        assert.ok(cardMetrics.every(item => item.actionArrow.includes('↗')), 'desktop project actions should communicate that they open a project dossier');
        assert.ok(cardMetrics.every(item => item.descriptionMaxWidth > 0 && item.descriptionMaxWidth <= item.descriptionFontSize * 26), 'desktop project summaries should use a restrained line length instead of spanning the full wide card');
        assert.ok(cardMetrics.every(item => !item.descriptionOverflow), 'desktop project summaries should not clip horizontally');
      }
      for (let index = 0; index < 3; index += 1) {
        assert.equal(await projectCards.nth(index).locator('.project-open').count(), 1, 'each project card should have one consistent primary action');
        assert.equal(await projectCards.nth(index).locator('.project-link').count(), 0, 'generic developer links should not clutter project-specific card actions');
      }
      assert.equal(await projectCards.nth(0).locator('.archive-detail-link').getAttribute('href'), './pcm26/', 'the PCM26 archive destination should remain available inside its project details');
      for (let index = 0; index < 3; index += 1) {
        const details = projectCards.nth(index).locator('details');
        const summary = details.locator('summary');
        const disclosure = details.locator('.archive-more');
        assert.equal(await details.count(), 1, 'each project card should expose one native disclosure');
        assert.equal(await details.evaluate(node => node.open), false, 'project disclosures should start collapsed');
        if (!testCase.mobile && testCase.viewport.width >= 901) {
          const summaryStyle = await summary.evaluate(node => {
            const style = getComputedStyle(node);
            const marker = getComputedStyle(node, '::after');
            return {
              display: style.display,
              minHeight: Number.parseFloat(style.minHeight),
              width: node.getBoundingClientRect().width,
              markerWidth: Number.parseFloat(marker.width),
              markerHeight: Number.parseFloat(marker.height),
              markerBorder: marker.borderTopWidth
            };
          });
          assert.equal(summaryStyle.display, 'flex', 'desktop project disclosure should use a full-width aligned control row');
          assert.ok(summaryStyle.minHeight >= 42 && summaryStyle.width > 140, 'desktop project disclosure should have a comfortable full-width hit area');
          assert.ok(summaryStyle.markerWidth >= 20 && summaryStyle.markerHeight >= 20 && summaryStyle.markerBorder !== '0px', 'desktop project disclosure should show a distinct circular state indicator');
        }
        await summary.click();
        assert.equal(await details.evaluate(node => node.open), true, 'project disclosure should open from its summary');
        assert.equal(await disclosure.isVisible(), true, 'expanded project guidance should be visible');
        if (!testCase.mobile && testCase.viewport.width >= 901) {
          const panelStyle = await disclosure.evaluate(node => {
            const style = getComputedStyle(node);
            return {
              marginTop: Number.parseFloat(style.marginTop),
              paddingTop: Number.parseFloat(style.paddingTop),
              paddingLeft: Number.parseFloat(style.paddingLeft),
              borderLeftWidth: Number.parseFloat(style.borderLeftWidth),
              borderTopRightRadius: Number.parseFloat(style.borderTopRightRadius)
            };
          });
          assert.ok(panelStyle.marginTop >= 8 && panelStyle.paddingTop >= 12 && panelStyle.paddingLeft >= 14, 'expanded desktop project guidance should have a clearly separated padded content panel');
          assert.ok(panelStyle.borderLeftWidth >= 2 && panelStyle.borderTopRightRadius >= 6, 'expanded desktop project guidance should retain a visible accent edge and softened corner');
        }
        if (index === 0) {
          assert.equal(await disclosure.locator('.archive-detail-link').getAttribute('href'), './pcm26/', 'expanded research details should preserve the archive link');
        }
        await summary.click();
        assert.equal(await details.evaluate(node => node.open), false, 'project disclosure should close from its summary');
      }
      if (!testCase.mobile && testCase.viewport.width >= 901) {
        const actionTops = await projectCards.locator('.archive-actions').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
        assert.ok(Math.max(...actionTops) - Math.min(...actionTops) <= 2, 'project-card primary actions should align on one desktop baseline');
      }

      const elementDock = page.locator('.element-dock');
      const elementButtons = elementDock.locator('.element-btn');
      assert.equal(await elementButtons.count(), 7, 'elemental resonance should retain all seven elements');
      assert.equal(await elementButtons.locator('svg').count(), 7, 'each element should retain its own icon');
      if (!testCase.mobile && testCase.viewport.width >= 901) {
        const dockBox = await elementDock.boundingBox();
        const buttonBoxes = await elementButtons.evaluateAll(nodes => nodes.map(node => {
          const box = node.getBoundingClientRect();
          return { top: box.top, height: box.height, width: box.width };
        }));
        assert.ok(dockBox && dockBox.width >= 600, 'desktop elemental dock should read as a substantial closing interaction');
        assert.ok(buttonBoxes.every(box => box.height >= 42 && box.width >= 70), 'desktop element controls should have comfortable visual and pointer targets');
        assert.ok(Math.max(...buttonBoxes.map(box => box.top)) - Math.min(...buttonBoxes.map(box => box.top)) <= 2, 'all seven desktop elements should stay aligned in one row');
      }

      const footerLink = page.locator('footer a[href="https://github.com/Aprilfade"]');
      assert.equal(await footerLink.count(), 1, 'homepage footer should retain its official GitHub destination');
      assert.equal(await footerLink.getAttribute('target'), '_blank', 'footer GitHub destination should open separately');
      assert.ok((await footerLink.getAttribute('rel') || '').includes('noopener'), 'footer external link should retain noopener protection');
      if (!testCase.mobile && testCase.viewport.width >= 901) {
        const footerVisual = await footerLink.evaluate(node => {
          const box = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          const arrow = getComputedStyle(node, '::after');
          return { width: box.width, height: box.height, border: style.borderTopWidth, background: style.backgroundColor, arrow: arrow.content };
        });
        assert.ok(footerVisual.width >= 112 && footerVisual.height >= 40, 'desktop footer destination should have a deliberate, comfortable hit area');
        assert.notEqual(footerVisual.border, '0px', 'desktop footer destination should read as a distinct closing action');
        assert.ok(footerVisual.arrow.includes('↗'), 'desktop footer destination should communicate external navigation');
      }

      const statusBoard = page.locator('.project-status-board');
      assert.equal(await statusBoard.count(), 1, 'research archive should expose one project status board');
      assert.equal(await statusBoard.locator('.status-entry').count(), 6, 'project status board should distinguish six evidence areas');
      if (testCase.viewport.width >= 901) {
        const projectChipContrast = await page.locator('.archive-card').evaluateAll(cards => {
          const luminance = color => {
            const channels = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
              const channel = value / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
          };
          return cards.map(card => [...card.querySelectorAll('.project-chip')].map(chip => {
            const style = getComputedStyle(chip);
            const foreground = luminance(style.color);
            const background = luminance(style.backgroundColor);
            return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
          })).flat();
        });
        assert.ok(projectChipContrast.length === 9 && projectChipContrast.every(ratio => ratio >= 4.5), 'desktop project technology chips must meet WCAG AA contrast in day mode');
        const projectActionContrast = await page.locator('.archive-card .project-open').evaluateAll(nodes => nodes.map(node => {
          const style = getComputedStyle(node);
          const luminance = color => {
            const channels = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
              const channel = value / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
          };
          const foreground = luminance(style.color);
          const background = luminance(style.backgroundColor);
          return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
        }));
        assert.ok(projectActionContrast.length === 3 && projectActionContrast.every(ratio => ratio >= 4.5), 'desktop project primary actions must meet WCAG AA contrast in day mode');
      }

      assert.equal(await statusBoard.getByText('已验证 · VERIFIED').count(), 4, 'four research areas should be marked verified');
      assert.equal(await statusBoard.getByText('部分闭环 · IN PROGRESS').count(), 1, 'contract path should remain explicitly partial');
      assert.equal(await statusBoard.getByText('待验证 · NEXT').count(), 1, 'native UI implementation should remain a future validation item');
      if (!testCase.mobile && testCase.viewport.width >= 1101) {
        const statusPanelStyle = await statusBoard.evaluate(node => {
          const style = getComputedStyle(node);
          return {
            radius: Number.parseFloat(style.borderTopLeftRadius),
            borderColor: style.borderTopColor,
            background: style.backgroundImage,
            shadow: style.boxShadow
          };
        });
        assert.ok(statusPanelStyle.radius <= 8, 'desktop evidence panel should use the same compact corner language as project and chronology cards');
        assert.ok(statusPanelStyle.borderColor !== 'rgba(164, 143, 101, 0.24)', 'desktop evidence panel should use the shared botanical border palette');
        assert.ok(statusPanelStyle.background.includes('236, 244, 233') || statusPanelStyle.background.includes('39, 58, 51'), 'desktop evidence panel should use the shared light/night surface palette');
        const statusGridMetrics = await statusBoard.locator('.project-status-grid').evaluate(node => {
          const style = getComputedStyle(node);
          const cards = [...node.querySelectorAll('.status-entry')];
          const rects = cards.map(card => card.getBoundingClientRect());
          return {
            columns: style.gridTemplateColumns.split(' ').length,
            columnGap: parseFloat(style.columnGap),
            rowGap: parseFloat(style.rowGap),
            cardsInside: rects.every(rect => rect.left >= node.getBoundingClientRect().left - 1 && rect.right <= node.getBoundingClientRect().right + 1),
            firstRowHeight: Math.max(...rects.slice(0, 3).map(rect => rect.height)) - Math.min(...rects.slice(0, 3).map(rect => rect.height)),
            secondRowHeight: Math.max(...rects.slice(3, 6).map(rect => rect.height)) - Math.min(...rects.slice(3, 6).map(rect => rect.height))
          };
        });
        assert.equal(statusGridMetrics.columns, 3, 'desktop evidence board should preserve its three-column composition');
        assert.ok(statusGridMetrics.columnGap >= 16 && statusGridMetrics.rowGap >= 18, 'desktop evidence board should have deliberate horizontal and vertical card separation');
        assert.ok(statusGridMetrics.cardsInside, 'desktop evidence cards should remain within the board without horizontal overflow');
        assert.ok(statusGridMetrics.firstRowHeight <= 2 && statusGridMetrics.secondRowHeight <= 2, 'cards in each evidence row should remain equal height');
        const statusVisuals = await statusBoard.locator('.status-entry').evaluateAll(nodes => nodes.map(node => {
          const label = getComputedStyle(node.querySelector('.status-label'));
          const rail = getComputedStyle(node, '::before');
          const evidence = node.querySelector('.status-evidence').getBoundingClientRect();
          return {
            labelBackground: label.backgroundColor,
            labelBorder: label.borderTopWidth,
            railWidth: Number.parseFloat(rail.width),
            railColor: rail.backgroundColor,
            evidenceBottom: evidence.bottom
          };
        }));
        assert.ok(statusVisuals.every(item => item.labelBackground !== 'rgba(0, 0, 0, 0)' && item.labelBorder !== '0px'), 'desktop evidence states should render as distinct compact badges');
        assert.ok(statusVisuals.every(item => item.railWidth >= 3), 'desktop evidence cards should retain a visible state rail');
        const evidenceTypeSizes = await statusBoard.locator('.status-entry').evaluateAll(nodes => nodes.map(node => ({
          label: parseFloat(getComputedStyle(node.querySelector('.status-label')).fontSize),
          evidence: parseFloat(getComputedStyle(node.querySelector('.status-evidence')).fontSize)
        })));
        assert.ok(evidenceTypeSizes.every(item => item.label >= 11), 'desktop evidence status labels should be at least 11px');
        assert.ok(evidenceTypeSizes.every(item => item.evidence >= 11), 'desktop evidence reference metadata should be at least 11px');
        assert.notEqual(statusVisuals[0].railColor, statusVisuals[4].railColor, 'verified and partial evidence rails should use different colors');
        assert.notEqual(statusVisuals[4].railColor, statusVisuals[5].railColor, 'partial and next evidence rails should use different colors');
        const evidenceRows = [statusVisuals.slice(0, 3), statusVisuals.slice(3, 6)];
        for (const [rowIndex, row] of evidenceRows.entries()) {
          const evidenceBottoms = row.map(item => item.evidenceBottom);
          assert.ok(Math.max(...evidenceBottoms) - Math.min(...evidenceBottoms) <= 3, `desktop evidence references should align along the bottom of card row ${rowIndex + 1}`);
        }
        const evidenceFooterFlow = await statusBoard.locator('.status-evidence').evaluateAll(nodes => nodes.map(node => ({
          cardDisplay: getComputedStyle(node.closest('.status-entry')).display,
          cardDirection: getComputedStyle(node.closest('.status-entry')).flexDirection,
          footerMarginTop: Number.parseFloat(getComputedStyle(node).marginTop),
          cardBottom: node.closest('.status-entry').getBoundingClientRect().bottom,
          footerBottom: node.getBoundingClientRect().bottom,
          paragraphMaxWidth: getComputedStyle(node.closest('.status-entry').querySelector('p')).maxWidth
        })));
        assert.ok(evidenceFooterFlow.every(item => item.cardDisplay === 'flex' && item.cardDirection === 'column'), 'desktop evidence cards should use a vertical flex layout for footer anchoring');
        assert.ok(evidenceFooterFlow.every(item => Number.isFinite(item.footerMarginTop) && item.footerMarginTop >= 0), 'desktop evidence references should use a computed flexible footer spacer');
        assert.ok(evidenceFooterFlow.every(item => item.cardBottom - item.footerBottom >= 10), 'desktop evidence references should retain breathing room below the footer');
        assert.ok(evidenceFooterFlow.every(item => item.paragraphMaxWidth !== 'none'), 'desktop evidence summaries should use a readable line-length limit');
      }
      const lumine = page.locator('img.lumine');
      assert.equal(await lumine.evaluate(image => image.naturalWidth > 0), true, 'Lumine hero image should load');
      const halo = await page.locator('.art').evaluate(element => {
        const style = getComputedStyle(element, '::before');
        return { borderRadius: style.borderRadius, borderStyle: style.borderTopStyle, width: style.width, aspectRatio: style.aspectRatio };
      });
      assert.equal(halo.borderRadius, '50%', 'hero constellation halo should remain circular');
      assert.equal(halo.borderStyle, 'solid', 'hero halo should retain its ornamental border');
      assert.ok(Number.parseFloat(halo.width) > 0, 'hero halo should have a rendered size');

      const constellationNodes = page.locator('.constellation-node');
      assert.equal(await constellationNodes.count(), 6, 'traveler dossier should expose six constellation controls');
      for (let index = 0; index < 6; index += 1) {
        assert.equal(await constellationNodes.nth(index).getAttribute('aria-pressed'), 'false', 'constellation controls should expose an initial unselected state');
      }
      await constellationNodes.nth(0).focus();
      await page.keyboard.press('Enter');
      assert.equal(await constellationNodes.nth(0).getAttribute('aria-pressed'), 'true', 'keyboard activation should select the focused constellation');
      assert.equal(await page.locator('#constellationCaption').textContent(), '数据库结构与关系', 'selected constellation should update its live caption');
      await constellationNodes.nth(1).focus();
      await page.keyboard.press('Space');
      assert.equal(await constellationNodes.nth(1).getAttribute('aria-pressed'), 'true', 'Space should select a constellation control');
      assert.equal(await constellationNodes.nth(0).getAttribute('aria-pressed'), 'false', 'only one constellation should remain selected');

      const regionButtons = page.locator('[data-region-choice]');
      const regionNames = {
        mondstadt: '蒙德', liyue: '璃月', inazuma: '稻妻', sumeru: '须弥',
        fontaine: '枫丹', natlan: '纳塔', snezhnaya: '至冬',
      };
      const paimonLinesByRegion = {
        mondstadt: '旅行者，欢迎回到起点！今天也要元气满满哦。',
        liyue: '旅行者，璃月的山海与港口都值得慢慢探索！',
        inazuma: '稻妻的雷樱和岛屿风景真特别！',
        sumeru: '须弥的雨林和沙漠里藏着好多知识！',
        fontaine: '枫丹的水边风景真漂亮，感觉空气里都是艺术！',
        natlan: '纳塔的火山与伙伴们都充满活力！',
        snezhnaya: '至冬的雪景一定很壮观，记得做好保暖！',
      };
      assert.equal(await regionButtons.count(), 7, 'nation atmosphere selector should expose all seven regions');
      assert.equal(await page.locator('body').getAttribute('data-region'), 'mondstadt', 'fresh visitors should start in Mondstadt');
      assert.equal(await page.locator('#regionStatus').textContent(), '当前国度氛围：蒙德', 'initial region should be announced');
      await page.locator('#waypointTrigger').click();
      await page.locator('#waypointPanel').waitFor({ state: 'visible' });
      for (const [region, name] of Object.entries(regionNames)) {
        const button = page.locator('[data-region-choice="' + region + '"]');
        await button.click();
        assert.equal(await page.locator('body').getAttribute('data-region'), region, region + ' should apply its atmosphere');
        assert.equal(await button.getAttribute('aria-pressed'), 'true', region + ' should expose the selected state');
        assert.equal(await regionButtons.evaluateAll(buttons => buttons.filter(item => item.getAttribute('aria-pressed') === 'true').length), 1, 'exactly one region control should be selected');
        assert.equal(await page.locator('#regionStatus').textContent(), '已切换至：' + name, region + ' selection should be announced');
        assert.equal(await page.evaluate(() => localStorage.getItem('teyvat-region')), region, region + ' selection should persist');
        assert.equal(await page.locator('.nation-motif [data-nation-motif="' + region + '"]').evaluate(el => getComputedStyle(el).display !== 'none'), true, region + ' should display its matching nation motif');
        if (region === 'mondstadt') await page.evaluate(() => window.setPaimonSection('home'));
        await page.locator('#paimon').click();
        const spokenLine = await page.locator('#bubble').textContent();
        assert.ok(spokenLine.includes(paimonLinesByRegion[region]), region + ' should have a matching Paimon dialogue line');
      }
      const mondstadt = page.locator('[data-region-choice="mondstadt"]');
      await mondstadt.focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('body').getAttribute('data-region'), 'liyue', 'ArrowRight should move and select the next nation');
      assert.equal(await page.locator('[data-region-choice="liyue"]').evaluate(el => el === document.activeElement), true, 'arrow navigation should move focus');
      await page.keyboard.press('End');
      assert.equal(await page.locator('body').getAttribute('data-region'), 'snezhnaya', 'End should select the last nation');
      await page.keyboard.press('Home');
      assert.equal(await page.locator('body').getAttribute('data-region'), 'mondstadt', 'Home should select the first nation');

      await page.locator('[data-region-choice="liyue"]').click();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.body.dataset.region === 'liyue');
      assert.equal(await page.locator('[data-region-choice="liyue"]').getAttribute('aria-pressed'), 'true', 'restored non-default nation should expose its selected state');
      assert.equal(await page.locator('#regionStatus').textContent(), '当前国度氛围：璃月', 'restored nation should initialize the live status correctly');
      await page.locator('#waypointTrigger').click();
      await page.locator('[data-region-choice="mondstadt"]').click();
      await page.locator('#waypointTrigger').click();

      const themeButton = page.getByRole('button', { name: '切换夜晚' });
      await themeButton.click();
      assert.equal(await page.locator('body').getAttribute('data-mode'), 'night', 'night mode should activate');
      assert.equal(await page.getByRole('button', { name: '切换白昼' }).count(), 1, 'theme button accessible name should track its visible label');

      if (!testCase.mobile && testCase.viewport.width >= 1200) {
        const chronicleTimeline = page.locator('#chronicle .timeline');
        const timelineWidth = await chronicleTimeline.evaluate(node => node.getBoundingClientRect().width);
        assert.ok(timelineWidth >= 1040, 'wide desktop research chronicle should use the available reading width');
        if (testCase.viewport.width >= 1800 && testCase.viewport.width < 3200) {
          const toolsWidth = await page.locator('#chronicle .chronicle-tools').evaluate(node => node.getBoundingClientRect().width);
          const expectedMinimum = testCase.viewport.width >= 2400 ? 1400 : 1200;
          assert.ok(timelineWidth >= expectedMinimum, 'large desktop research chronology should expand with the available canvas');
          assert.ok(Math.abs(timelineWidth - toolsWidth) <= 2, 'research search and chronology should share the same desktop content width');
        }
        const timelineItems = page.locator('#chronicle .timeline-item');
        const timelineHierarchy = await timelineItems.evaluateAll(items => items.map(item => {
          const phase = item.querySelector('.timeline-phase');
          const card = item.querySelector('.timeline-card');
          const status = card?.querySelector('.timeline-status');
          const rail = card?.querySelector('.timeline-tags');
          const phaseRect = phase?.getBoundingClientRect();
          const statusRect = status?.getBoundingClientRect();
          const phaseStyle = phase ? getComputedStyle(phase) : null;
          const cardStyle = card ? getComputedStyle(card) : null;
          const railLabel = rail ? getComputedStyle(rail, '::before') : null;
          const metadataSizes = rail ? [...rail.querySelectorAll('span')].map(node => parseFloat(getComputedStyle(node).fontSize)) : [];
          return {
            phaseDisplay: phaseStyle?.display,
            phaseWhiteSpace: phaseStyle?.whiteSpace,
            phaseHeight: phaseRect?.height,
            phaseStatusTopDelta: phaseRect && statusRect ? Math.abs(phaseRect.top - statusRect.top) : Infinity,
            cardPaddingLeft: parseFloat(cardStyle?.paddingLeft || '0'),
            headingFontSize: parseFloat(card?.querySelector('h3') ? getComputedStyle(card.querySelector('h3')).fontSize : '0'),
            statusFontSize: parseFloat(status ? getComputedStyle(status).fontSize : '0'),
            railLabelContent: railLabel?.content,
            metadataSizes,
            railBounds: rail ? rail.getBoundingClientRect().toJSON() : null,
            tagBounds: rail ? [...rail.querySelectorAll('span')].map(node => node.getBoundingClientRect().toJSON()) : []
          };
        }));
        assert.ok(timelineHierarchy.length >= 10, 'desktop research chronology should render all records');
        assert.ok(timelineHierarchy.every(item => item.phaseDisplay === 'flex' && item.phaseWhiteSpace === 'nowrap'), 'desktop Phase labels should use the compact editorial marker treatment');
        assert.ok(timelineHierarchy.every(item => item.phaseHeight <= 38), 'desktop Phase markers should hug their label rather than stretch to the card height');
        assert.ok(timelineHierarchy.every(item => item.phaseStatusTopDelta <= 3), 'desktop Phase markers should align with the status eyebrow on every timeline card');
        assert.ok(timelineHierarchy.every(item => item.cardPaddingLeft >= 22 && item.headingFontSize >= 15), 'desktop research cards should retain generous padding and readable headings');
        assert.ok(timelineHierarchy.every(item => item.statusFontSize >= 11), 'desktop chronology status labels should be at least 11px');
        assert.ok(timelineHierarchy.every(item => item.railLabelContent === '"研究主题"'), 'desktop metadata rail should identify its contents as research topics');
        assert.ok(timelineHierarchy.every(item => item.metadataSizes.length >= 1 && item.metadataSizes.every(size => size >= 11)), 'desktop chronology metadata tags should be at least 11px');
        assert.ok(timelineHierarchy.every(item => item.tagBounds.every(rect => rect.left >= item.railBounds.left - 1 && rect.right <= item.railBounds.right + 1)), 'desktop research topic chips should stay inside the metadata rail without horizontal overflow');

        const detailItem = page.locator('#chronicle .timeline-item').first();
        const detailButton = detailItem.locator('.timeline-toggle');
        const detailPanel = detailItem.locator('.timeline-more');
        await detailButton.click();
        await page.waitForFunction(() => {
          const panel = document.querySelector('#chronicle .timeline-item .timeline-more');
          return panel && panel.getBoundingClientRect().height > 0;
        });
        assert.equal(await detailButton.getAttribute('aria-expanded'), 'true', 'opening a chronology detail panel should update the expanded state');
        assert.equal(await detailPanel.getAttribute('aria-hidden'), 'false', 'opened chronology details should be exposed to assistive technology');
        assert.equal(await detailPanel.evaluate(node => node.inert), false, 'opened chronology details should no longer be inert');
        const detailStyle = await detailPanel.evaluate(node => {
          const inner = node.firstElementChild;
          const style = getComputedStyle(inner);
          return { background: style.backgroundColor, borderLeftWidth: style.borderLeftWidth, paddingTop: style.paddingTop };
        });
        assert.ok(parseFloat(detailStyle.borderLeftWidth) >= 3, 'desktop expanded chronology details should have a distinct visual edge');
        assert.ok(parseFloat(detailStyle.paddingTop) >= 12, 'desktop expanded chronology details should have readable internal spacing');
        await detailButton.click();
        assert.equal(await detailButton.getAttribute('aria-expanded'), 'false', 'closing chronology details should restore the collapsed state');
        assert.equal(await detailPanel.getAttribute('aria-hidden'), 'true', 'closed chronology details should be hidden from assistive technology');
      }

      for (const sectionId of ['archive', 'chronicle', 'elements']) {
        const section = page.locator('#' + sectionId);
        assert.equal(await section.evaluate(element => getComputedStyle(element).contentVisibility), 'auto', sectionId + ' should defer offscreen rendering');
        await section.scrollIntoViewIfNeeded();
        assert.equal(await section.isVisible(), true, sectionId + ' should render when brought into view');
      }

      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(80);
      const hero = page.locator('#home');
      await page.waitForFunction(() => document.querySelector('#home')?.hasAttribute('data-offscreen'));
      assert.equal(await hero.locator('.star').count(), 0, 'reduced motion should suppress stars even offscreen');
      const progress = page.locator('#scrollProgressFill');
      assert.equal(await progress.evaluate(element => element.style.transform.startsWith('scaleX(')), true, 'scroll progress should use compositor transform rather than layout width');
      assert.equal(await progress.evaluate(element => element.style.width), '', 'scroll progress should not mutate layout width on scroll');
      await page.evaluate(() => window.scrollTo(0, 0));
      const topButton = page.locator('#top');
      await page.evaluate(() => window.scrollTo(0, 600));
      await page.waitForFunction(() => document.querySelector('#top')?.classList.contains('show'));
      assert.equal(await topButton.isVisible(), true, 'back-to-top control should appear after scrolling');
      await topButton.click();
      await page.waitForFunction(() => window.scrollY < 2);
      await page.waitForFunction(() => !document.querySelector('#top')?.classList.contains('show'));
      assert.equal(await topButton.isVisible(), false, 'back-to-top control should hide after its animation-frame update completes');

      const chronicleSearch = page.locator('#chronicleSearch');
      await chronicleSearch.fill('PCM26');
      await page.waitForFunction(() => {
        const count = document.querySelector('#chronicleCount')?.textContent || '';
        return count.includes('条研究记录');
      });
      assert.match(await page.locator('#chronicleCount').textContent(), /显示 .* 条研究记录/, 'chronicle results should initialize after idle and respond to search');
      await chronicleSearch.fill('');
      const visualToggle = page.locator('#visualModeToggle');
      assert.equal(await visualToggle.getAttribute('aria-label'), null, 'ultra toggle should derive its accessible name from the visible state label');
      assert.equal(await page.getByRole('button', { name: '极致视觉：关闭' }).count(), 1, 'the visible off-state label should be the accessible name');
      assert.equal(await visualToggle.getAttribute('aria-describedby'), 'visualModeWarning', 'ultra toggle should reference its device-load warning');
      assert.match(await page.locator('#visualModeWarning').textContent(), /发热.*耗电.*掉帧/, 'the warning should explain the main device trade-offs');
      await visualToggle.click();
      assert.equal(await page.locator('body').getAttribute('data-visual-mode'), 'ultra', 'ultra visual mode should activate on request');
      assert.equal(await visualToggle.getAttribute('aria-pressed'), 'true', 'ultra visual toggle should expose its pressed state');
      assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
      assert.equal(await page.locator('#starfield .star').count(), 0, 'reduced-motion preference should suppress animated particles even in ultra mode');
      assert.equal(await visualToggle.locator('span').textContent(), '极致视觉：开启');
      assert.equal(await page.getByRole('button', { name: '极致视觉：开启' }).count(), 1, 'the accessible name should follow the visible on-state label');
      assert.equal(await page.evaluate(() => localStorage.getItem('teyvat-visual-mode')), 'ultra', 'ultra visual preference should persist');
      await visualToggle.click();
      assert.equal(await page.locator('body').getAttribute('data-visual-mode'), 'standard', 'ultra visual mode should be switchable off');
      assert.equal(await visualToggle.getAttribute('aria-pressed'), 'false');
      assert.equal(await page.getByRole('button', { name: '极致视觉：关闭' }).count(), 1, 'the accessible name should return to the visible off-state label');
      assert.equal(await page.evaluate(() => localStorage.getItem('teyvat-visual-mode')), 'standard');

      await page.locator('.element-btn[data-theme="hydro"]').click();
      assert.equal(await page.locator('body').getAttribute('data-element'), 'hydro');
      assert.equal(await page.locator('.element-btn[data-theme="hydro"]').getAttribute('aria-pressed'), 'true');

      // The nation selector intentionally lives inside the collapsible waypoint atlas.
      const waypointTrigger = page.locator('#waypointTrigger');
      await waypointTrigger.click();
      assert.equal(await waypointTrigger.getAttribute('aria-expanded'), 'true', 'waypoint atlas should open');
      await page.locator('#waypointPanel').waitFor({ state: 'visible' });
      const liyueChoice = page.locator('.region-choice[data-region-choice="liyue"]');
      await liyueChoice.click();
      assert.equal(await page.locator('body').getAttribute('data-region'), 'liyue');
      assert.equal(await liyueChoice.getAttribute('aria-pressed'), 'true');
      await liyueChoice.focus();
      await page.keyboard.press('ArrowRight');
      const inazumaChoice = page.locator('.region-choice[data-region-choice="inazuma"]');
      assert.equal(await page.locator('body').getAttribute('data-region'), 'inazuma', 'ArrowRight should select the next nation');
      assert.equal(await inazumaChoice.evaluate(element => document.activeElement === element), true, 'arrow navigation should move focus with selection');
      assert.equal(await inazumaChoice.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.evaluate(() => localStorage.getItem('teyvat-region')), 'inazuma', 'keyboard nation choice should persist');
      await page.keyboard.press('End');
      assert.equal(await page.locator('body').getAttribute('data-region'), 'snezhnaya', 'End should select the final nation');
      await page.keyboard.press('Home');
      assert.equal(await page.locator('body').getAttribute('data-region'), 'mondstadt', 'Home should select the first nation');

      const nationIds = ['mondstadt', 'liyue', 'inazuma', 'sumeru', 'fontaine', 'natlan', 'snezhnaya'];
      for (const nation of nationIds) {
        await page.locator('.region-choice[data-region-choice="' + nation + '"]').click();
        const visibleMotifs = await page.locator('.nation-motif path').evaluateAll(paths => paths.filter(path => getComputedStyle(path).display !== 'none').length);
        assert.equal(visibleMotifs, 1, nation + ' should display exactly its own regional ornament');
        assert.equal(await page.locator('.nation-motif').getAttribute('aria-hidden'), 'true', 'regional ornament should remain decorative for assistive technology');
      }
      await page.locator('.region-choice[data-region-choice="mondstadt"]').click();

      await page.locator('.region-choice[data-region-choice="fontaine"]').click();
      assert.equal(await page.evaluate(() => localStorage.getItem('teyvat-region')), 'fontaine', 'Fontaine selection should be persisted before reload');
      const paimon = page.locator('#paimon');
      await paimon.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => {
        const bubble = document.querySelector('#bubble');
        return bubble && bubble.classList.contains('show') && bubble.textContent.trim().length > 0;
      });
      assert.match(await page.locator('#bubble').textContent(), /枫丹|水边|歌剧|庭审/, 'Paimon dialogue should reflect the selected Fontaine region');
      assert.equal(await paimon.getAttribute('aria-expanded'), 'true', 'keyboard activation should announce expanded state');
      assert.equal(await page.locator('#bubble').evaluate(element => getComputedStyle(element).display !== 'none'), true);

      if (testCase.viewport.width <= 900) {
        const bubbleBox = await page.locator('#bubble').boundingBox();
        assert.ok(bubbleBox && bubbleBox.width <= testCase.viewport.width, 'responsive Paimon speech card should fit viewport width');
        assert.ok(await page.locator('#bubble').evaluate(element => Number.parseFloat(getComputedStyle(element).maxHeight) > 0), 'responsive speech card should have a height cap');
      }

      if (!testCase.mobile) {
        const nav = page.locator('.site-nav');
        const navBox = await nav.boundingBox();
        const navChildren = await nav.locator('.nav-brand, .nav-actions').evaluateAll(nodes => nodes.map(node => {
          const box = node.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        }));
        assert.ok(navChildren.every(box => box.left >= navBox.x - 1 && box.right <= navBox.x + navBox.width + 1), 'desktop navigation rows should stay within the navigation frame at ' + testCase.name);
        assert.ok(navChildren.every(box => box.top >= navBox.y - 1 && box.bottom <= navBox.y + navBox.height + 1), 'desktop navigation rows should not escape the navigation frame at ' + testCase.name);
        const links = page.locator('#primaryNavLinks a');
        assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.getAttribute('href'))),
          ['#home', '#profile', '#groups', '#archive', '#chronicle', './pcm26/', './qqbot/', './ds-proxy/', './teyvat/', './ai/', '#elements'],
          'desktop navigation should retain all project destinations and homepage sections');
        for (let index = 0; index < await links.count(); index += 1) {
          const box = await links.nth(index).boundingBox();
          assert.ok(box && box.width > 0 && box.height > 0, 'desktop navigation destination ' + index + ' should be visible');
        }
      }

      if (testCase.mobile) {
        const navToggle = page.locator('#navMenuToggle');
        await navToggle.click();
        assert.equal(await navToggle.getAttribute('aria-expanded'), 'true', 'mobile navigation should expand');
        await page.locator('#primaryNavLinks').waitFor({ state: 'visible' });
        await page.locator('#primaryNavLinks a[href="#profile"]').click();
        assert.equal(await navToggle.getAttribute('aria-expanded'), 'false', 'mobile navigation should close after choosing a destination');
      }

      const projectButton = page.locator('[data-project="research"]');
      await projectButton.click();
      const projectModal = page.locator('#codexModal');
      assert.equal(await projectModal.getAttribute('aria-hidden'), 'false', 'project dossier should open');
      assert.equal(await projectModal.locator('[role="dialog"]').getAttribute('aria-modal'), 'true');
      assert.ok((await page.locator('#codexTitle').textContent()).trim().length > 0, 'project dossier should have a title');
      await page.keyboard.press('Escape');
      assert.equal(await projectModal.getAttribute('aria-hidden'), 'true', 'Escape should close the project dossier');
      await page.waitForFunction(() => {
        const trigger = document.querySelector('[data-project="research"]');
        return trigger && trigger === document.activeElement;
      }, null, { timeout: 1500 });
      assert.equal(await projectButton.evaluate(button => button === document.activeElement), true, 'closing dossier should restore focus to its trigger');

      await page.reload({ waitUntil: 'domcontentloaded' });
      assert.equal(await page.locator('body').getAttribute('data-mode'), 'night', 'night mode should persist after reload');
      assert.equal(await page.locator('body').getAttribute('data-element'), 'hydro', 'element selection should persist after reload');
      // Region controls are initialized by the deferred enhancements bundle.
      // Wait for that bundle to restore the saved value instead of asserting
      // before its idle-loaded script has attached and applied the state.
      await page.waitForFunction(() => document.body.dataset.region === 'fontaine', null, { timeout: 10000 });
      assert.equal(await page.evaluate(() => localStorage.getItem('teyvat-region')), 'fontaine', 'the selected Fontaine region should remain stored after reload');

      if (testCase.mobile) assert.deepEqual(fontRequests, [], 'mobile interactions and reload should not request remote fonts');
      assert.deepEqual(pageErrors, [], 'page should not emit uncaught JavaScript errors');
      console.log('PASS:', testCase.name, 'layout and interactions');
      await context.close();
    }

    // Desktop-first smoke test for the dedicated PCM26 research hub.
    const archiveContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const archivePage = await archiveContext.newPage();
      setPageTimeouts(archivePage);
    const archiveErrors = [];
    archivePage.on('pageerror', error => archiveErrors.push(error.message));
    const archiveResponse = await archivePage.goto(new URL('/pcm26/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(archiveResponse && archiveResponse.ok(), true, 'PCM26 archive should return HTTP 200');
    assert.equal(await archivePage.locator('.card').count(), 10, 'PCM26 archive should expose all ten published records');
    assert.equal(await archivePage.locator('#count').textContent(), '显示 10 / 10 条记录');
    const indexResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/research-index.json', siteUrl).toString());
    assert.equal(indexResponse.ok(), true, 'machine-readable research index should return HTTP 200');
    const researchIndex = await indexResponse.json();
    assert.equal(researchIndex.schemaVersion, '1.0.0');
    assert.equal(researchIndex.records.length, 10, 'structured index should contain ten records');
    const recordIds = researchIndex.records.map(record => record.id);
    assert.equal(new Set(recordIds).size, recordIds.length, 'research record IDs should be unique');
    const allowedStatuses = ['verified', 'bounded-negative', 'partial', 'handoff'];
    const allowedCategories = ['database', 'staff', 'vm', 'gui', 'checkpoint'];
    for (const record of researchIndex.records) {
      assert.ok(record.title && record.summary && record.evidence && record.boundary, 'each record should include evidence and boundary text');
      assert.ok(allowedStatuses.includes(record.status), 'record status should use the documented enum');
      assert.ok(record.category.every(category => allowedCategories.includes(category)), 'record categories should use known slugs');
      assert.ok(record.topics.every(topic => ['database', 'staff', 'vm', 'gui'].includes(topic)), 'record topics should resolve to a known detail route');
      if (record.kind === 'checkpoint') assert.equal(record.status, 'handoff', 'handoff checkpoint must not be counted as research achievement');
    }
    assert.equal(researchIndex.records.filter(record => record.kind === 'checkpoint').length, 1);
    await archivePage.locator('#search').fill('realloc');
    assert.equal(await archivePage.locator('.card:visible').count(), 1, 'keyword search should narrow to the realloc container-mechanism record');
    await archivePage.locator('#search').fill('');
    await archivePage.locator('[data-filter="database"]').click();
    assert.equal(await archivePage.locator('.card:visible').count(), 3, 'database filter should include records tagged database');
    await archivePage.locator('[data-filter="checkpoint"]').click();
    assert.equal(await archivePage.locator('.card:visible').count(), 1, 'checkpoint filter should isolate the handoff record');
    await archivePage.locator('[data-filter="all"]').click();
    await archivePage.locator('#search').fill('no-such-research-entry');
    assert.equal(await archivePage.locator('#empty').isVisible(), true, 'empty state should appear when no records match');
    assert.deepEqual(archiveErrors, [], 'PCM26 archive should not emit uncaught JavaScript errors');
    // Every archive record has a dedicated, stable detail page.
    for (const record of researchIndex.records) {
      const route = '/pcm26/records/' + record.id + '/';
      const detailResponse = await getWithTransientRetry(archivePage.request, new URL(route, siteUrl).toString());
      assert.equal(detailResponse.status(), 200, 'research detail page should return HTTP 200: ' + route);
      const detailHtml = await detailResponse.text();
      assert.ok(detailHtml.includes(record.title), 'detail page should show its research title: ' + record.id);
      assert.ok(detailHtml.includes(record.evidence), 'detail page should preserve indexed evidence: ' + record.id);
      assert.ok(detailHtml.includes(record.boundary), 'detail page should preserve evidence boundary: ' + record.id);
      assert.ok(detailHtml.includes('记录 ID：<code>' + record.id + '</code>'), 'detail page should expose stable record identity: ' + record.id);
    }
    assert.equal(await archivePage.locator('#records .card a[href^="records/"]').count(), researchIndex.records.length, 'every archive card should link to a dedicated detail page');
    const graphPageCheck = await getWithTransientRetry(archivePage.request, new URL('/pcm26/graph/', siteUrl).toString());
    assert.equal(graphPageCheck.status(), 200, 'evidence graph page should return HTTP 200');
    const graphHtml = await graphPageCheck.text();
    const graphResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/research-graph.json', siteUrl).toString());
    assert.equal(graphResponse.ok(), true, 'research graph JSON should return HTTP 200');
    const graph = await graphResponse.json();
    const entityRecordMap = new Map();
    for (const edge of graph.relationships) {
      for (const entityId of [edge.from, edge.to]) {
        if (!entityRecordMap.has(entityId)) entityRecordMap.set(entityId, new Set());
        entityRecordMap.get(entityId).add(edge.record);
      }
    }
    for (const record of researchIndex.records) {
      const response = await getWithTransientRetry(archivePage.request, new URL('/pcm26/records/' + record.id + '/', siteUrl).toString());
      const html = await response.text();
      const related = new Set();
      for (const edge of graph.relationships.filter(item => item.record === record.id)) {
        for (const entityId of [edge.from, edge.to]) {
          for (const otherId of entityRecordMap.get(entityId) || []) if (otherId !== record.id) related.add(otherId);
        }
      }
      for (const otherId of related) assert.ok(html.includes('../' + otherId + '/'), 'related research should link graph-connected records: ' + record.id + ' -> ' + otherId);
      assert.ok(html.includes('id="related-research"'), 'detail page should explain related research: ' + record.id);
    }
    for (const relation of graph.relationships) {
      assert.ok(graphHtml.includes('id="relation-' + relation.id + '"'), 'each evidence edge should have a stable graph anchor: ' + relation.id);
    }
    for (const record of researchIndex.records) {
      const detail = await getWithTransientRetry(archivePage.request, new URL('/pcm26/records/' + record.id + '/', siteUrl).toString());
      const detailHtml = await detail.text();
      for (const relation of graph.relationships.filter(edge => edge.record === record.id)) {
        assert.ok(detailHtml.includes('../../graph/#relation-' + relation.id), 'detail page should link back to its supporting graph edge: ' + relation.id);
      }
    }
    assert.equal(graph.entities.length, 15);
    assert.equal(graph.relationships.length, 10);
    const entityIds = new Set(graph.entities.map(entity => entity.id));
    const recordIdSet = new Set(researchIndex.records.map(record => record.id));
    for (const relation of graph.relationships) {
      assert.ok(entityIds.has(relation.from) && entityIds.has(relation.to), 'graph edge endpoints must resolve');
      assert.ok(recordIdSet.has(relation.record), 'graph edge must cite an existing research record');
      assert.ok(['verified', 'partial'].includes(relation.status), 'graph edge must declare evidence status');
    }
    assert.equal(graph.relationships.filter(relation => relation.status === 'verified').length, 6);
    const graphPageResponse = await archivePage.goto(new URL('/pcm26/graph/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(graphPageResponse && graphPageResponse.ok(), true, 'research graph page should return HTTP 200');
    const renderedGraphHtml = await archivePage.content();
    for (const recordId of ['phase-25-26-coach-schema','phase-40-pak-index','gui-script-data-binding','phase-91-addinterface','staff-hire-fire-flow','phase-135-join-registration']) {
      assert.ok(renderedGraphHtml.includes('../records/' + recordId + '/'), 'graph relationships should link to their source research detail: ' + recordId);
    }
    assert.equal(await archivePage.locator('#relations tr').count(), 10);
    await archivePage.locator('#search').fill('fkIDteam');
    assert.equal(await archivePage.locator('#relations tr:visible').count(), 1, 'graph search should filter by technical field');
    await archivePage.locator('#search').fill('');
    assert.equal(await archivePage.locator('#relations tr:visible').count(), 10);
    await archivePage.goto(new URL('/pcm26/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(await archivePage.locator('a[href="graph/"]').count(), 1, 'archive should link to evidence graph');
    const functionIndexResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/function-index.json', siteUrl).toString());
    assert.equal(functionIndexResponse.ok(), true, 'function index JSON should return HTTP 200');
    const functionIndex = await functionIndexResponse.json();
    assert.equal(functionIndex.functions.length, 8);
    const functionNames = functionIndex.functions.map(fn => fn.id);
    assert.equal(new Set(functionNames).size, functionNames.length, 'function IDs should be unique');
    for (const fn of functionIndex.functions) {
      assert.ok(fn.summary && fn.evidence && fn.boundary && fn.record, 'function entry should include evidence, boundary, and source record');
      assert.ok(recordIdSet.has(fn.record), 'function source record should resolve');
      assert.ok(['verified', 'partial'].includes(fn.status), 'function status should use a known evidence state');
    }
    const functionPageResponse = await archivePage.goto(new URL('/pcm26/functions/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(functionPageResponse && functionPageResponse.ok(), true, 'function index page should return HTTP 200');
    assert.equal(await archivePage.locator('#functions .card').count(), 8);
    await archivePage.locator('#search').fill('0x7D5230');
    assert.equal(await archivePage.locator('#functions .card:visible').count(), 1, 'function search should match implementation RVA');
    await archivePage.locator('#search').fill('');
    assert.equal(await archivePage.locator('#functions .card:visible').count(), 8);
    await archivePage.goto(new URL('/pcm26/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(await archivePage.locator('a[href="functions/"]').count(), 1, 'archive should link to function index');
    const fieldIndexResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/database-field-index.json', siteUrl).toString());
    assert.equal(fieldIndexResponse.ok(), true, 'database field index JSON should return HTTP 200');
    const fieldIndex = await fieldIndexResponse.json();
    assert.equal(fieldIndex.fields.length, 17);
    const fieldIds = fieldIndex.fields.map(field => field.id);
    assert.equal(new Set(fieldIds).size, fieldIds.length, 'database field IDs should be unique');
    for (const field of fieldIndex.fields) {
      assert.ok(field.table && field.column && field.evidence && field.boundary, 'field entry should include table, column, evidence, and boundary');
      assert.ok(recordIdSet.has(field.record), 'field source record should resolve');
      assert.ok(['verified', 'partial'].includes(field.status), 'field evidence state should be known');
    }
    const fieldPageResponse = await archivePage.goto(new URL('/pcm26/fields/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(fieldPageResponse && fieldPageResponse.ok(), true, 'database field page should return HTTP 200');
    assert.equal(await archivePage.locator('#fields tr').count(), 17);
    await archivePage.locator('#search').fill('0x803');
    assert.equal(await archivePage.locator('#fields tr:visible').count(), 1, 'field search should match field ID');
    await archivePage.locator('#search').fill('DYN_coach');
    assert.equal(await archivePage.locator('#fields tr:visible').count(), 5, 'field search should match table name');
    await archivePage.locator('#search').fill('');
    await archivePage.goto(new URL('/pcm26/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(await archivePage.locator('a[href="fields/"]').count(), 1, 'archive should link to database field catalog');
    const crossLinksResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/function-field-links.json', siteUrl).toString());
    assert.equal(crossLinksResponse.ok(), true, 'function-field cross-reference JSON should return HTTP 200');
    const crossLinks = await crossLinksResponse.json();
    assert.equal(crossLinks.relationships.length, 4);
    const functionIds = new Set(functionIndex.functions.map(fn => fn.id));
    const fieldIdSet = new Set(fieldIndex.fields.map(field => field.id));
    for (const edge of crossLinks.relationships) {
      assert.ok(functionIds.has(edge.functionId), 'cross-reference function endpoint should resolve');
      assert.ok(fieldIdSet.has(edge.fieldId), 'cross-reference field endpoint should resolve');
      assert.ok(recordIdSet.has(edge.record), 'cross-reference evidence record should resolve');
      assert.equal(edge.status, 'verified', 'only directly evidenced cross-references should be published');
    }
    await archivePage.goto(new URL('/pcm26/functions/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    await archivePage.waitForFunction(() => document.querySelector('#functionFieldLinks')?.innerText.includes('FireStaff'));
    assert.equal(await archivePage.locator('#fn-FireStaff').count(), 1, 'function detail anchor should exist');
    assert.ok((await archivePage.locator('#functionFieldLinks').innerText()).includes('0x803'), 'function page should link to coach team field');
    await archivePage.goto(new URL('/pcm26/fields/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    await archivePage.waitForFunction(() => document.querySelector('#fieldFunctionLinks')?.innerText.includes('FireStaff'));
    assert.equal(await archivePage.locator('#field-0x803').count(), 1, 'field detail anchor should exist');
    assert.ok((await archivePage.locator('#fieldFunctionLinks').innerText()).includes('ConvertToStaff'), 'field page should link back to related function');
    const topicRoutes = ['/pcm26/database/', '/pcm26/staff/', '/pcm26/vm/', '/pcm26/gui/'];
    for (const route of topicRoutes) {
      const response = await archivePage.goto(new URL(route, siteUrl).toString(), { waitUntil: 'domcontentloaded' });
      assert.equal(response && response.ok(), true, `PCM26 topic page should return HTTP 200: ${route}`);
      assert.equal(await archivePage.locator('main h1').count(), 1, `topic page should have one primary heading: ${route}`);
      assert.equal(await archivePage.locator('.callout').count(), 1, `topic page should state evidence boundaries: ${route}`);
      assert.equal(await archivePage.locator('a[href="../"]').count(), 2, `topic page should provide header and footer links back to archive: ${route}`);
    }
    await archivePage.goto(new URL('/pcm26/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    assert.equal(await archivePage.locator('#records .card[data-category~="database"] a[href="database/"]').count(), await archivePage.locator('#records .card[data-category~="database"]').count(), 'every database-related record should link to its topic');
    assert.equal(await archivePage.locator('#records .card[data-category~="staff"] a[href="staff/"]').count(), await archivePage.locator('#records .card[data-category~="staff"]').count(), 'every staff-related record should link to its topic');
    assert.equal(await archivePage.locator('#records .card[data-category~="vm"] a[href="vm/"]').count(), await archivePage.locator('#records .card[data-category~="vm"]').count(), 'every VM-related record should link to its topic');
    assert.equal(await archivePage.locator('#records .card[data-category~="gui"] a[href="gui/"]').count(), await archivePage.locator('#records .card[data-category~="gui"]').count(), 'every GUI-related record should link to its topic');
    const historyResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/history/', siteUrl).toString());
    assert.equal(historyResponse.status(), 200, 'research revision history should return HTTP 200');
    const historyHtml = await historyResponse.text();
    assert.ok(historyHtml.includes('研究修订历史'), 'revision history should expose its title');
    assert.ok(historyHtml.includes('不等同于技术结论'), 'revision history should distinguish file revisions from research changes');
    const historyDataResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/research-history.json', siteUrl).toString());
    assert.equal(historyDataResponse.status(), 200, 'research revision history data should return HTTP 200');
    const historyData = await historyDataResponse.json();
    for (const record of researchIndex.records) {
      assert.ok(historyData.records.some(item => item.record === record.id), 'revision history data should cover every research record: ' + record.id);
    }
    const historyPage = await archiveContext.newPage();
      setPageTimeouts(historyPage);
    await historyPage.goto(new URL('/pcm26/history/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    for (const record of researchIndex.records) {
      await historyPage.locator('#record-' + record.id).waitFor({ state: 'attached' });
    }
    await historyPage.close();
    /* anchor coverage is checked against the rendered DOM after the history JSON loads */
    const timelineResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/timeline/', siteUrl).toString());
    assert.equal(timelineResponse.status(), 200, 'research timeline should return HTTP 200');
    const timelineHtml = await timelineResponse.text();
    assert.ok(timelineHtml.includes('研究时间线'), 'timeline should expose its title');
    for (const record of researchIndex.records) assert.ok(timelineHtml.includes(record.id), 'timeline should include every research record: ' + record.id);
    assert.ok(timelineHtml.includes('不代表真实日历时间'), 'timeline should disclose Phase-based ordering limitations');
    const progressResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/progress/', siteUrl).toString());
    assert.equal(progressResponse.status(), 200, 'research progress dashboard should return HTTP 200');
    const progressHtml = await progressResponse.text();
    assert.ok(progressHtml.includes('研究进度仪表盘'), 'dashboard should expose its title');
    for (const record of researchIndex.records) assert.ok(progressHtml.includes(record.id), 'dashboard should list every research record: ' + record.id);
    assert.ok(progressHtml.includes('不计入技术发现完成率'), 'handoff records must be excluded from completed findings');
    const tasksResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/research-tasks.json', siteUrl).toString());
    assert.equal(tasksResponse.status(), 200, 'research task data should return HTTP 200');
    const taskData = await tasksResponse.json();
    assert.equal(taskData.tasks.length, 6, 'all unresolved research boundaries should produce a task');
    for (const task of taskData.tasks) assert.ok(recordIdSet.has(task.recordId), 'research task must link to an existing research record');
    const graphData = graph; // Reuse the graph JSON already loaded and validated above.
    for (const task of taskData.tasks) {
      for (const relation of task.relationships || []) {
        const edge = graphData.relationships.find(item => item.id === relation.id);
        assert.ok(edge, 'task relationship should exist in evidence graph');
        assert.equal(edge.record, task.recordId, 'task relationship should cite the same research record');
        assert.equal(edge.status, relation.status, 'task relationship status should match graph');
      }
    }
    const workbenchResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/workbench/', siteUrl).toString());
    assert.equal(workbenchResponse.status(), 200, 'research task workbench should return HTTP 200');
    const workbenchHtml = await workbenchResponse.text();
    assert.ok(workbenchHtml.includes('研究任务工作台'), 'workbench should expose its title');
    assert.ok(workbenchHtml.includes('导出任务 JSON'), 'workbench should support task export');
    assert.ok(workbenchHtml.includes('只保存在当前浏览器'), 'workbench should disclose local-only persistence');
    const workbenchPage = await archiveContext.newPage();
      setPageTimeouts(workbenchPage);
    await workbenchPage.goto(new URL('/pcm26/workbench/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    for (const task of taskData.tasks) await workbenchPage.locator('#' + task.id).waitFor({ state: 'attached' });
    assert.ok(await workbenchPage.locator('.phasegroup').count() >= 1, 'workbench should group tasks into phase sections');
    assert.ok(await workbenchPage.locator('.phasegroup[data-phase-group="25"]').count() === 1, 'phase 25 should have its own group');
    assert.ok(await workbenchPage.locator('.phasegroup[data-phase-group="cross"]').count() === 1, 'cross-phase tasks should be kept in a separate group');
    assert.ok(await workbenchPage.locator('#phaseCompletion').innerText().then(text => /%$/.test(text)), 'phase task completion metric should be displayed');
    assert.ok(await workbenchPage.locator('#blockedCount').count() === 1 && await workbenchPage.locator('#overdueCount').count() === 1, 'blocked and overdue task metrics should be displayed');
    const firstTaskSelector = '#' + taskData.tasks[0].id;
    await workbenchPage.locator(firstTaskSelector + ' [data-key="owner"]').fill('PCM QA');
    await workbenchPage.locator(firstTaskSelector + ' [data-key="owner"]').blur();
    await workbenchPage.locator(firstTaskSelector + ' [data-key="dueDate"]').fill('2020-01-01');
    await workbenchPage.locator(firstTaskSelector + ' [data-key="dueDate"]').dispatchEvent('change');
    await workbenchPage.locator('#ownerFilter').selectOption('PCM QA');
    assert.equal(await workbenchPage.locator('#tasks [data-task]').count(), 1, 'owner filter should show only tasks assigned to the selected owner');
    await workbenchPage.locator('#ownerFilter').selectOption('unassigned');
    assert.equal(await workbenchPage.locator('#tasks [data-task]').count(), taskData.tasks.length - 1, 'unassigned filter should exclude tasks with an owner');
    await workbenchPage.locator('#ownerFilter').selectOption('all');
    assert.equal(await workbenchPage.locator('#overdueCount').innerText(), '1', 'overdue metric should count unfinished tasks past their deadline');
    assert.ok(await workbenchPage.locator(firstTaskSelector).getAttribute('class').then(value => value.includes('overdue')), 'overdue tasks should receive a visible overdue style');

    await workbenchPage.locator('#phaseFilter').selectOption('25');
    assert.ok(await workbenchPage.locator('#tasks [data-task]').count() >= 1, 'phase filter should retain tasks belonging to selected phase');
    assert.equal(await workbenchPage.locator('#tasks [data-task]').count(), taskData.tasks.filter(task => (task.phase || []).includes(25)).length, 'phase filter should exclude unrelated tasks');
    await workbenchPage.locator('#phaseFilter').selectOption('all');

    await workbenchPage.locator('#' + taskData.tasks[0].id + ' [data-key="status"]').selectOption('in_progress');
    assert.ok(await workbenchPage.locator('#doing').innerText().then(text => Number(text) >= 1), 'task status change should update workbench metrics');
    await workbenchPage.locator('#' + taskData.tasks[0].id + ' .activity summary').click();
    assert.ok(await workbenchPage.locator('#' + taskData.tasks[0].id + ' .activity').innerText().then(text => text.includes('待处理') && text.includes('进行中')), 'status changes should be retained in the task activity log');
    await workbenchPage.locator('#' + taskData.tasks[0].id + ' [data-key="outcomeNote"]').fill('Smoke test: verification note saved separately from task status.');
    await workbenchPage.locator('#' + taskData.tasks[0].id + ' [data-key="outcomeNote"]').blur();
    const lifecycleState = await workbenchPage.evaluate(() => ({
      activity: JSON.parse(localStorage.getItem('pcm26-research-task-activity-v1') || '[]'),
      tasks: JSON.parse(localStorage.getItem('pcm26-research-tasks-v1') || '{}')
    }));
    assert.ok(lifecycleState.activity.some(event => event.taskId === taskData.tasks[0].id && event.to === 'in_progress'), 'task status transition should persist locally');
    assert.equal(lifecycleState.tasks[taskData.tasks[0].id].outcomeNote, 'Smoke test: verification note saved separately from task status.', 'verification outcome note should persist independently');
    for (const mode of ['priority','due','recent']) {
      await workbenchPage.locator('#sortTasks').selectOption(mode);
      const groups = await workbenchPage.locator('.phasegroup').evaluateAll(nodes => nodes.map(group => Array.from(group.querySelectorAll('[data-task]'), task => ({id:task.dataset.task,priority:task.querySelector('[data-key="priority"]').value,due:task.querySelector('[data-key="dueDate"]').value}))));
      const rank={high:0,medium:1,low:2,untriaged:3};
      const latest=id=>Math.max(0,...lifecycleState.activity.filter(e=>e.taskId===id).map(e=>Date.parse(e.at)));
      for (const group of groups) {
        const values=group.map(t=>mode==='priority'?rank[t.priority]:mode==='due'?(t.due||'9999-12-31'):-latest(t.id));
        assert.deepEqual(values,[...values].sort((a,b)=>typeof a==='number'?a-b:a.localeCompare(b)), 'phase group should sort by '+mode);
      }
    }
    await workbenchPage.locator('#sortTasks').selectOption('default');
    const firstTaskHistory = lifecycleState.activity.filter(event => event.taskId === taskData.tasks[0].id);
    for (const key of ['owner','dueDate','status','outcomeNote']) assert.ok(firstTaskHistory.some(event => event.type === 'field' && event.key === key), 'task history should record '+key+' changes');
    assert.ok(firstTaskHistory.some(event => event.type === 'field' && event.key === 'owner' && event.to === 'PCM QA'), 'owner change should retain its new value');
    assert.ok(firstTaskHistory.some(event => event.type === 'field' && event.key === 'dueDate' && event.to === '2020-01-01'), 'deadline change should retain its new value');
    assert.ok(firstTaskHistory.some(event => event.type === 'field' && event.key === 'outcomeNote'), 'verification note edits should be recorded');
    // Seed stale activity for unfinished fixture tasks so classification is deterministic.
    await workbenchPage.evaluate(taskIds => {
      const key='pcm26-research-task-activity-v1';
      const taskState=JSON.parse(localStorage.getItem('pcm26-research-tasks-v1')||'{}');
      const oldAt=new Date(Date.now()-20*86400000).toISOString();
      const events=taskIds.flatMap((taskId,index)=>{
        taskState[taskId]={...(taskState[taskId]||{}),status:'in_progress'};
        return [{id:'stale-ci-fixture-'+index,taskId,type:'field',key:'owner',from:'',to:'CI fixture',at:oldAt},{id:'stale-ci-status-'+index,taskId,type:'status',from:'open',to:'in_progress',at:oldAt}];
      });
      localStorage.setItem('pcm26-research-tasks-v1',JSON.stringify(taskState));
      localStorage.setItem(key,JSON.stringify(events));
    }, taskData.tasks.map(task=>task.id));
    await workbenchPage.reload();
    // The metrics container is part of the static HTML, so waitForSelector only
    // proves that the placeholder exists. Wait for the asynchronous task fetch
    // and render to finish before asserting the seeded stale-activity fixture.
    await workbenchPage.waitForFunction(() => {
      const total = document.querySelector('#total')?.textContent?.trim() || '';
      const stalled = document.querySelector('#stalledCount')?.textContent?.trim() || '';
      return /^\d+$/.test(total) && /^\d+$/.test(stalled);
    }, null, { timeout: 10000 }).catch(async error => {
      const state = await workbenchPage.locator('#saveState').innerText().catch(() => '(missing)');
      throw new Error('workbench metrics did not finish loading after reload: ' + state + '; ' + error.message);
    });
    assert.equal(Number(await workbenchPage.locator('#stalledCount').innerText()), taskData.tasks.length, 'unfinished tasks with only 20-day-old events should all be classified as stalled');
    await workbenchPage.locator('#activityFilter').selectOption('stalled');
    assert.equal(await workbenchPage.locator('#tasks [data-task]').count(), taskData.tasks.length, 'stalled filter should show all fixture tasks');
    assert.equal(await workbenchPage.locator('#tasks .dueflag').filter({hasText:'14 天无更新'}).count(), taskData.tasks.length, 'stalled tasks should have a visible badge');
    await workbenchPage.locator('#activityFilter').selectOption('all');
    const allHistoryVisible = await workbenchPage.locator('.activity li').count();
    await workbenchPage.locator('#historyFilter').selectOption('status');
    const statusHistoryVisible = await workbenchPage.locator('.activity li').count();
    assert.ok(statusHistoryVisible > 0 && statusHistoryVisible <= allHistoryVisible, 'status history filter should show status events only');
    await workbenchPage.locator('#historyFilter').selectOption('field');
    const fieldHistoryVisible = await workbenchPage.locator('.activity li').count();
    assert.ok(fieldHistoryVisible > 0 && fieldHistoryVisible <= allHistoryVisible, 'field history filter should show field events only');
    await workbenchPage.locator('#historyFilter').selectOption('all');
    const historyExportPromise = workbenchPage.waitForEvent('download');
    await workbenchPage.locator('#exportHistory').click();
    const historyDownload = await historyExportPromise;
    assert.equal(historyDownload.suggestedFilename(), 'pcm26-research-task-history.json', 'history export should use a clear filename');
    const historyExportData = JSON.parse(fs.readFileSync(await historyDownload.path(), 'utf8'));
    assert.ok(historyExportData.events.some(event => event.taskId === taskData.tasks[0].id && event.taskTitle), 'history export should include task identity and event details');


    const exportPromise = workbenchPage.waitForEvent('download');
    await workbenchPage.locator('#export').click();
    const backupDownload = await exportPromise;
    const backupPath = await backupDownload.path();
    const backupText = fs.readFileSync(backupPath, 'utf8');
    const backupData = JSON.parse(backupText);
    assert.ok(backupData.activity.some(event => event.taskId === taskData.tasks[0].id && event.to === 'in_progress'), 'JSON backup should include status activity history');
    assert.equal(backupData.tasks.find(task => task.id === taskData.tasks[0].id).outcomeNote, 'Smoke test: verification note saved separately from task status.', 'JSON backup should include verification outcome note');
    await workbenchPage.evaluate(() => { localStorage.removeItem('pcm26-research-task-activity-v1'); localStorage.removeItem('pcm26-research-tasks-v1'); });
    await workbenchPage.reload({ waitUntil: 'domcontentloaded' });
    workbenchPage.on('dialog', dialog => dialog.accept());
    const preImportDownloadPromise = workbenchPage.waitForEvent('download');
    await workbenchPage.locator('#importFile').setInputFiles({ name: 'pcm26-task-backup.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
    const preImportDownload = await preImportDownloadPromise;
    assert.equal(preImportDownload.suggestedFilename(), 'pcm26-research-tasks-pre-import-backup.json', 'import must download a pre-import recovery backup');
    const preImportBackup = JSON.parse(fs.readFileSync(await preImportDownload.path(), 'utf8'));
    assert.equal(preImportBackup.backupReason, 'pre-import-automatic-backup', 'pre-import backup must be clearly identified');
    await workbenchPage.waitForFunction(() => (JSON.parse(localStorage.getItem('pcm26-research-task-activity-v1') || '[]')).length > 0);
    const restored = await workbenchPage.evaluate(id => ({
      activity: JSON.parse(localStorage.getItem('pcm26-research-task-activity-v1') || '[]'),
      tasks: JSON.parse(localStorage.getItem('pcm26-research-task-v1') || '{}'),
      correctTasks: JSON.parse(localStorage.getItem('pcm26-research-tasks-v1') || '{}')
    }), taskData.tasks[0].id);
    assert.ok(restored.activity.some(event => event.taskId === taskData.tasks[0].id && event.to === 'in_progress'), 'JSON import should restore task activity history');
    assert.equal(restored.correctTasks[taskData.tasks[0].id].outcomeNote, 'Smoke test: verification note saved separately from task status.', 'JSON import should restore outcome notes');
    // A partial backup would reset omitted tasks; cancellation must preserve both storage keys.
    const beforePartial = await workbenchPage.evaluate(() => [localStorage.getItem('pcm26-research-tasks-v1'),localStorage.getItem('pcm26-research-task-activity-v1')]);
    workbenchPage.removeAllListeners('dialog');
    let partialMessage='';
    workbenchPage.once('dialog', async dialog => {partialMessage=dialog.message();await dialog.dismiss()});
    const partialBackup={...backupData,tasks:backupData.tasks.filter(t=>t.id!==taskData.tasks[0].id)};
    await workbenchPage.locator('#importFile').setInputFiles({name:'partial.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(partialBackup))});
    await workbenchPage.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('已取消导入'));
    assert.ok(partialMessage.includes('缺失并重置 1 条')&&partialMessage.includes(taskData.tasks[0].id)&&partialMessage.includes('验证说明'),'preview must identify omitted changed task and fields');
    assert.deepEqual(await workbenchPage.evaluate(()=>[localStorage.getItem('pcm26-research-tasks-v1'),localStorage.getItem('pcm26-research-task-activity-v1')]),beforePartial,'cancelled partial import must preserve both keys');
    workbenchPage.on('dialog',dialog=>dialog.accept());
    const legacyBackup = { ...backupData };
    delete legacyBackup.schemaVersion;
    await workbenchPage.locator('#importFile').setInputFiles({ name: 'pcm26-legacy-task-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacyBackup)) });
    await workbenchPage.waitForFunction(() => document.querySelector('#saveState').textContent.includes('导入成功'));
    const beforeRejectedImport = await workbenchPage.evaluate(() => [
      localStorage.getItem('pcm26-research-tasks-v1'),
      localStorage.getItem('pcm26-research-task-activity-v1')
    ]);
    await workbenchPage.locator('#importFile').setInputFiles({ name: 'unsupported-task-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ schemaVersion: 99, tasks: [] })) });
    await workbenchPage.waitForFunction(() => document.querySelector('#saveState').textContent.includes('不支持的备份版本'));
    const afterRejectedImport = await workbenchPage.evaluate(() => [
      localStorage.getItem('pcm26-research-tasks-v1'),
      localStorage.getItem('pcm26-research-task-activity-v1')
    ]);
    assert.deepEqual(afterRejectedImport, beforeRejectedImport, 'unsupported backup versions must not overwrite existing local task data');
    // Bulk selection applies a single validated update across the current filtered task set.
    await workbenchPage.locator('#selectVisible').click();
    assert.equal(await workbenchPage.locator('[data-select-task]:checked').count(),taskData.tasks.length,'select-visible should select every currently displayed task');
    await workbenchPage.locator('#bulkPriority').selectOption('high');
    await workbenchPage.locator('#bulkStatus').selectOption('in_progress');
    await workbenchPage.locator('#applyBulk').click();
    await workbenchPage.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('批量修改成功'));
    const bulkResult=await workbenchPage.evaluate(()=>({tasks:JSON.parse(localStorage.getItem('pcm26-research-tasks-v1')||'{}'),activity:JSON.parse(localStorage.getItem('pcm26-research-task-activity-v1')||'[]')}));
    for(const task of taskData.tasks){assert.equal(bulkResult.tasks[task.id].priority,'high','bulk priority must persist for '+task.id);assert.equal(bulkResult.tasks[task.id].status,'in_progress','bulk status must persist for '+task.id)}
    assert.ok(bulkResult.activity.filter(event=>event.to==='in_progress').length>=taskData.tasks.length,'bulk status changes must create individual activity entries');
    assert.equal(await workbenchPage.locator('[data-select-task]:checked').count(),taskData.tasks.length,'bulk action should preserve selection for follow-up operations');
    await workbenchPage.locator('#clearSelection').click();
    assert.equal(await workbenchPage.locator('[data-select-task]:checked').count(),0,'clear selection should deselect all tasks');
    // Simulate a one-shot quota error; both persisted keys and visible task state must roll back.
    const beforeStorageFailure = await workbenchPage.evaluate(id => ({
      state: localStorage.getItem('pcm26-research-tasks-v1'),
      activity: localStorage.getItem('pcm26-research-task-activity-v1'),
      status: JSON.parse(localStorage.getItem('pcm26-research-tasks-v1') || '{}')[id]?.status || 'open'
    }), taskData.tasks[0].id);
    await workbenchPage.evaluate(() => {
      const original = Storage.prototype.setItem; let failOnce = true;
      Storage.prototype.setItem = function(key,value) {
        if(key==='pcm26-research-tasks-v1'&&failOnce){failOnce=false;throw new DOMException('QuotaExceededError fixture','QuotaExceededError')}
        return original.call(this,key,value);
      };
    });
    const attemptedStatus=beforeStorageFailure.status==='blocked'?'open':'blocked';
    await workbenchPage.locator('#'+taskData.tasks[0].id+' [data-key="status"]').selectOption(attemptedStatus);
    await workbenchPage.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('浏览器存储失败'));
    const afterStorageFailure=await workbenchPage.evaluate(id=>({state:localStorage.getItem('pcm26-research-tasks-v1'),activity:localStorage.getItem('pcm26-research-task-activity-v1'),status:document.querySelector('#'+id+' [data-key="status"]').value}),taskData.tasks[0].id);
    assert.equal(afterStorageFailure.state,beforeStorageFailure.state,'failed write must roll back task state');
    assert.equal(afterStorageFailure.activity,beforeStorageFailure.activity,'failed write must roll back activity history');
    assert.equal(afterStorageFailure.status,beforeStorageFailure.status,'failed write must restore visible control');
    // Corrupt JSON is write-locked and its raw value remains available in an export.
    await workbenchPage.evaluate(()=>localStorage.setItem('pcm26-research-tasks-v1','{broken-json'));
    await workbenchPage.reload({waitUntil:'networkidle'});
    await workbenchPage.waitForFunction(()=>document.querySelector('#saveState').textContent.includes('本地任务状态读取失败'));
    assert.equal(await workbenchPage.evaluate(()=>localStorage.getItem('pcm26-research-tasks-v1')),'{broken-json');
    const corruptExportPromise=workbenchPage.waitForEvent('download');
    await workbenchPage.locator('#export').click();
    const corruptDownload=await corruptExportPromise;
    const corruptBackup=JSON.parse(fs.readFileSync(await corruptDownload.path(),'utf8'));
    assert.equal(corruptBackup.rawLocalStorage.tasks,'{broken-json','export must preserve raw corrupted data');
    await workbenchPage.close();
    const reviewResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/review/', siteUrl).toString());
    assert.equal(reviewResponse.status(), 200, 'evidence review center should return HTTP 200');
    const reviewHtml = await reviewResponse.text();
    assert.ok(reviewHtml.includes('证据审阅中心'), 'review center should expose its title');
    assert.ok(reviewHtml.includes('只读审阅队列'), 'review center should disclose read-only behavior');
    const reviewDataResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/data/evidence-review.json', siteUrl).toString());
    assert.equal(reviewDataResponse.status(), 200, 'evidence review data should return HTTP 200');
    const reviewData = await reviewDataResponse.json();
    assert.equal(reviewData.items.length, 31, 'review queue should cover the current 31 unresolved or bounded entries');
    for (const item of reviewData.items) {
      assert.ok(item.evidence && item.boundary, 'review item must retain evidence and boundary text: ' + item.id);
      if (item.type === 'research_record') assert.ok(recordIdSet.has(item.record), 'review record must point to an existing research record');
    }
    const reviewPage = await archiveContext.newPage();
      setPageTimeouts(reviewPage);
    await reviewPage.goto(new URL('/pcm26/review/', siteUrl).toString(), { waitUntil: 'domcontentloaded' });
    await reviewPage.locator('.item').first().waitFor({ state: 'visible' });
    assert.equal(await reviewPage.locator('.item').count(), 41, 'review center should render all 31 indexed items plus 10 graph relationships');
    await reviewPage.locator('#type').selectOption('function');
    assert.equal(await reviewPage.locator('.item').count(), 8, 'review type filter should show all eight function entries');
    await reviewPage.locator('#search').fill('FireStaff');
    assert.ok(await reviewPage.locator('.item').count() >= 1, 'review search should find function evidence');
    await reviewPage.close();
    const issuesResponse = await getWithTransientRetry(archivePage.request, new URL('/pcm26/issues/', siteUrl).toString());
    assert.equal(issuesResponse.status(), 200, 'unresolved issue tracker should return HTTP 200');
    const issuesHtml = await issuesResponse.text();
    assert.ok(issuesHtml.includes('未解决问题追踪'), 'issue tracker should expose its title');
    for (const record of researchIndex.records.filter(item => item.status === 'partial' || item.status === 'bounded-negative' || (item.status === 'verified' && /仍未|仍需|尚未|未确认|未解决/.test(item.boundary)))) {
      assert.ok(issuesHtml.includes(record.id), 'issue tracker should include unresolved research boundary: ' + record.id);
      assert.ok(issuesHtml.includes(record.boundary), 'issue tracker should preserve exact evidence boundary: ' + record.id);
    }
    await archivePage.locator('#globalSearch').waitFor({ state: 'visible' });
    await archivePage.waitForFunction(() => document.querySelector('#globalMeta')?.innerText.includes('索引已就绪'));
    await archivePage.locator('#globalSearch').fill('0x803');
    await archivePage.waitForFunction(() => document.querySelectorAll('#globalResults .card').length > 0);
    assert.ok(await archivePage.locator('#globalResults').innerText().then(text => text.includes('fkIDteam') || text.includes('DYN_coach')), 'global search should find database field and research references');
    await archivePage.locator('#globalSearch').fill('FireStaff');
    assert.ok((await archivePage.locator('#globalResults').innerText()).includes('FireStaff'), 'global search should find function entries');
    assert.ok(await archivePage.locator('#globalSort').count() === 1, 'global search should expose result sorting');
    assert.ok((await archivePage.locator('#globalResults').innerText()).includes('相关度'), 'keyword results should expose relevance scores');
    await archivePage.locator('#globalSort').selectOption('title');
    assert.ok((await archivePage.locator('#globalMeta').innerText()).includes('找到'), 'title sorting should preserve filtered result set');
    await archivePage.locator('#globalSort').selectOption('relevance');
    await archivePage.locator('#globalSearch').fill('FireStaff definitely-not-a-real-token');
    assert.ok((await archivePage.locator('#globalResults').innerText()).includes('没有匹配结果'), 'multi-keyword search should require every token to match');
    await archivePage.locator('#globalSearch').fill('FireStaff');
    await archivePage.locator('#globalType').selectOption('function');
    await archivePage.locator('#globalStatus').selectOption('verified');
    assert.ok((await archivePage.locator('#globalMeta').innerText()).includes('找到'), 'global type and evidence filters should update result count');
    await archivePage.locator('#globalSearch').fill('');
    await archivePage.locator('#globalType').selectOption('all');
    await archivePage.locator('#globalStatus').selectOption('all');
    await archivePage.locator('#globalPhase').selectOption('25');
    assert.ok((await archivePage.locator('#globalResults').innerText()).includes('DYN_coach') || (await archivePage.locator('#globalResults').innerText()).includes('员工数据写入'), 'Phase filter should narrow results to Phase 25 research');
    await archivePage.locator('#globalTopic').selectOption('staff');
    assert.ok((await archivePage.locator('#globalMeta').innerText()).includes('找到'), 'topic filter should combine with type, status and Phase');
    await archivePage.locator('#globalRelation').selectOption('has');
    assert.ok((await archivePage.locator('#globalMeta').innerText()).includes('找到'), 'evidence relation filter should combine with other filters');
    await archivePage.locator('#globalPhase').selectOption('all');
    await archivePage.locator('#globalTopic').selectOption('all');
    await archivePage.locator('#globalRelation').selectOption('all');
    await archivePage.locator('#globalSearch').fill('no-such-pcm26-token');
    assert.ok((await archivePage.locator('#globalResults').innerText()).includes('没有匹配结果'), 'global search should show a clear empty state');
    await archivePage.locator('#globalSearch').fill('');
    await archivePage.locator('#globalType').selectOption('all');
    await archivePage.locator('#globalStatus').selectOption('all');
    // Verify stable record anchors and independent search controls.
    for (const record of researchIndex.records) {
      assert.equal(await archivePage.locator('#record-' + record.id).count(), 1, 'every research record must have a static anchor');
    }
    await archivePage.locator('[data-filter="checkpoint"]').click();
    await archivePage.locator('#globalType').click();
    await archivePage.locator('#globalType').selectOption('research');
    assert.equal(await archivePage.locator('#records .card:visible').count(), 1, 'global controls must not change local category');
    await archivePage.locator('#globalSearch').fill('AddInterface');
    await archivePage.locator('#globalResults a[href="records/phase-91-addinterface/"]').click();
    assert.ok(archivePage.url().endsWith('/pcm26/records/phase-91-addinterface/'), 'global search should open the dedicated detail page');
    await archivePage.goto(new URL('/pcm26/#record-phase-91-addinterface', siteUrl).toString());
    assert.equal(await archivePage.locator('#record-phase-91-addinterface').isVisible(), true, 'hash navigation must reveal a record');
    await archivePage.keyboard.press('Control+k');
    assert.equal(await archivePage.locator('#command-panel input:focus').count(), 1, 'Ctrl+K should open the command palette');
    await archivePage.locator('#command-panel input').fill('跨索引检索');
    await archivePage.locator('#command-list [aria-selected="true"]').filter({ hasText: '搜索研究档案' }).waitFor();
    await archivePage.keyboard.press('Enter');
    assert.equal(await archivePage.locator('#globalSearch:focus').count(), 1, 'Archive search command should focus global search');
    assert.equal(await archivePage.locator('main .unified-search').count(), 1, 'global search must remain inside main layout');
    console.log('PASS: PCM26 archive, unified cross-index search, evidence filters, empty state, topic pages and navigation');
    // Verify actual evidence links and asynchronous task deep links.
    await archivePage.goto(new URL('/pcm26/functions/#fn-HireStaff', siteUrl).toString());
    const evidenceLink = archivePage.locator('#fn-HireStaff a[href="../records/staff-hire-fire-flow/"]');
    await evidenceLink.click();
    assert.ok(archivePage.url().endsWith('/pcm26/records/staff-hire-fire-flow/'));
    await archivePage.goto(new URL('/pcm26/fields/#field-0x801', siteUrl).toString());
    const fieldEvidence = archivePage.locator('#field-0x801 a[href*="../records/"]');
    assert.equal(await fieldEvidence.count(), 1);
    await fieldEvidence.click();
    assert.ok(archivePage.url().includes('/pcm26/records/'));
    await archivePage.goto(new URL('/pcm26/workbench/#research-staff-hire-fire-flow', siteUrl).toString());
    const taskTarget = archivePage.locator('#research-staff-hire-fire-flow');
    await taskTarget.waitFor({state:'visible'});
    await archivePage.waitForFunction(() => {
      const el = document.getElementById('research-staff-hire-fire-flow');
      return el && el.getBoundingClientRect().top >= -1 && el.getBoundingClientRect().top < innerHeight;
    });
    console.log('PASS: evidence links and asynchronous task deep link');
    await archiveContext.close();

    // Exercise the real-motion welcome path separately from reduced-motion device coverage.
    const introContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'no-preference',
    });
    const introPage = await introContext.newPage();
      setPageTimeouts(introPage);
    await introPage.goto(siteUrl, { waitUntil: 'domcontentloaded' });
    const intro = introPage.locator('#introScreen');
    await intro.waitFor({ state: 'visible' });
    await introPage.locator('.skip-to-content').focus();
    await introPage.keyboard.press('Enter');
    await intro.waitFor({ state: 'detached', timeout: 1200 });
    await introPage.evaluate(() => document.fonts.ready);
    await introPage.waitForLoadState('domcontentloaded');

    // Full-page screenshots do not naturally scroll through the document.
    // Activate every scroll-reveal section before capturing visual baselines.
    const revealItems = introPage.locator('.reveal');
    for (let index = 0; index < await revealItems.count(); index += 1) {
      const item = revealItems.nth(index);
      const element = await item.elementHandle();
      await item.evaluate(node => node.scrollIntoView({ block: 'center' }));
      await introPage.waitForFunction(node => {
        if (!node.classList.contains('visible')) return false;
        const style = getComputedStyle(node);
        return style.opacity === '1' && node.getBoundingClientRect().height > 0;
      }, element, { timeout: 5000 });
    }
    // content-visibility:auto intentionally skips painting distant sections
    // during normal browsing. Disable that optimization only for the full-page
    // baseline capture, after the real scroll/reveal behavior has been tested.
    await introPage.addStyleTag({ content: '#archive,#chronicle,#elements{content-visibility:visible!important;contain-intrinsic-size:none!important}' });
    // Dynamic link groups must occupy real layout space before the archive.
    const flow = await introPage.evaluate(() => {
      const groups = document.querySelector('#groups');
      const box = groups.getBoundingClientRect();
      const children = [...groups.children].map(node => node.getBoundingClientRect());
      const sections = ['groups','archive','chronicle','elements'].map(id => {
        const r = document.getElementById(id).getBoundingClientRect();
        return { id, top: r.top, bottom: r.bottom, height: r.height };
      });
      return { height: box.height, bottom: box.bottom, children: children.map(r => r.bottom), sections };
    });
    assert.ok(flow.children.length > 0 && flow.height > 1, 'dynamic links must occupy layout space');
    assert.ok(flow.children.every(bottom => bottom <= flow.bottom + 2), 'link groups must not overflow their container');
    for (let i = 1; i < flow.sections.length; i++) {
      assert.ok(flow.sections[i].top >= flow.sections[i-1].bottom - 2, 'homepage sections must not overlap: ' + flow.sections[i-1].id + ' / ' + flow.sections[i].id);
    }
    const revealAudit = await introPage.locator('.reveal').evaluateAll(nodes => nodes.map(node => ({
      id: node.id || node.className,
      visible: node.classList.contains('visible'),
      opacity: getComputedStyle(node).opacity,
      height: Math.round(node.getBoundingClientRect().height)
    })));
    const failedReveal = revealAudit.filter(item => !item.visible || item.opacity !== '1' || item.height === 0);
    assert.deepEqual(failedReveal, [], 'every reveal section must be visible and have layout before screenshot');
    await introPage.evaluate(() => window.scrollTo(0, 0));
    await introPage.waitForTimeout(750);
    await introPage.screenshot({ path: 'artifacts/desktop-1440x900-standard.png', fullPage: true, animations: 'disabled' });
    await introPage.setViewportSize({ width: 1920, height: 1080 });
    await introPage.screenshot({ path: 'artifacts/desktop-1920x1080-standard.png', fullPage: true, animations: 'disabled' });
    await introPage.setViewportSize({ width: 1440, height: 900 });
    // Audit the P0 desktop composition at common laptop, QHD and 4K widths.
    // Capture viewport baselines and assert the hero's two-column layout stays
    // contained, readable and non-overlapping at every tested desktop size.
    const desktopViewports = [
      { width: 1024, height: 900 },
      { width: 1280, height: 800 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
      { width: 2560, height: 1440 },
      { width: 3200, height: 1800 },
      { width: 3840, height: 2160 },
    ];
    for (const viewport of desktopViewports) {
      await introPage.setViewportSize(viewport);
      await introPage.waitForTimeout(120);
      const layout = await introPage.evaluate(() => {
        const rect = selector => {
          const node = document.querySelector(selector);
          if (!node) return null;
          const box = node.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height };
        };
        const frame = rect('.frame');
        const hero = rect('#home');
        const text = rect('#home .hero-text');
        const art = rect('#home .art');
        const title = rect('#home .name');
        const nav = rect('.site-nav');
        const navBrand = rect('.nav-brand');
        const navActions = rect('.nav-actions');
        const leftWing = rect('.wing.left');
        const rightWing = rect('.wing.right');
        const visualToggle = rect('#visualModeToggle');
        const paimon = rect('#home .paimon');
        const paimonHint = rect('#home .paimon-hint');
        const timeline = rect('.timeline');
        const timelineCard = rect('.timeline-item .timeline-card');
        const timelineTags = rect('.timeline-item .timeline-tags');
        const archive = getComputedStyle(document.querySelector('.archive-grid')).gridTemplateColumns;
        return {
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          frame, hero, text, art, title, nav, navBrand, navActions, leftWing, rightWing, visualToggle, paimon, paimonHint, timeline, timelineCard, timelineTags,
          titleFontSize: parseFloat(getComputedStyle(document.querySelector('#home .name')).fontSize),
          titleLineHeight: parseFloat(getComputedStyle(document.querySelector('#home .name')).lineHeight),
          navLinkFontSize: parseFloat(getComputedStyle(document.querySelector('.nav-links a')).fontSize),
          sectionHeadingFontSize: parseFloat(getComputedStyle(document.querySelector('.section-heading')).fontSize),
          archiveColumns: archive.split(' ').filter(Boolean).length,
        };
      });
      assert.ok(layout.document <= layout.viewport, 'desktop page must not overflow horizontally at ' + viewport.width + 'px');
      const frameRatio = layout.frame.width / layout.viewport;
      if (viewport.width === 1920) assert.ok(frameRatio >= 0.72, '1920px desktop frame should use the available canvas instead of staying at the 1120px base width');
      if (viewport.width === 2560) assert.ok(frameRatio >= 0.65, '2560px desktop frame should scale beyond the standard desktop width');
      if (viewport.width === 3200) assert.ok(frameRatio >= 0.72, '3200px desktop frame should scale smoothly with the available canvas');
      if (viewport.width >= 3200) {
        const tiles = await introPage.locator('#profile .profile-field').evaluateAll(nodes => nodes.map(node => {
          const size = tag => parseFloat(getComputedStyle(node.querySelector(tag)).fontSize);
          return {
            label: size('small'), value: size('strong'), description: size('span'),
            height: node.offsetHeight, overflow: node.scrollWidth > node.clientWidth + 1
          };
        }));
        assert.equal(tiles.length, 4);
        assert.ok(tiles.every(t => t.label >= 14 && t.description >= 15 && t.value >= 19),
          'ultrawide profile should scale labels, descriptions and primary values together');
        assert.ok(tiles.every(t => !t.overflow && t.height === tiles[0].height && t.height >= 136),
          'ultrawide attributes should stay aligned without clipping');
      }
      if (viewport.width === 3840) {
        assert.ok(frameRatio >= 0.64, '4K desktop frame should use a balanced share of the available canvas');
        assert.ok(layout.timeline && layout.timeline.width / layout.frame.width >= 0.68, '4K research chronology should scale with the wider content frame');
        assert.ok(layout.navLinkFontSize >= 13, '4K navigation typography should scale with the ultrawide frame');
        assert.ok(layout.sectionHeadingFontSize >= 34, '4K section headings should retain clear hierarchy');
      }
      if (viewport.width >= 2560) assert.ok(layout.title.height <= layout.titleLineHeight * 1.15, 'ultrawide hero title should remain on one line instead of breaking into a narrow two-line stack');
      for (const [name, box] of Object.entries({ hero: layout.hero, text: layout.text, art: layout.art, title: layout.title })) {
        assert.ok(box && box.width > 0 && box.height > 0, name + ' must have a visible layout box at ' + viewport.width + 'px');
      }
      if (viewport.width >= 1101) {
        assert.ok(layout.leftWing.right <= layout.navBrand.left - 4, 'left frame ornament must clear the desktop brand at ' + viewport.width + 'px');
        assert.ok(layout.rightWing.left >= layout.navActions.right + 4, 'right frame ornament must clear desktop navigation controls at ' + viewport.width + 'px');
      }
      if (viewport.width >= 1101) {
        assert.ok(layout.timelineCard && layout.timelineTags, 'desktop research chronicle metadata rail should render at ' + viewport.width + 'px');
        assert.ok(layout.timelineTags.left >= layout.timelineCard.left + layout.timelineCard.width * 0.65, 'desktop chronicle tags should occupy the card metadata rail at ' + viewport.width + 'px');
        assert.ok(layout.timelineTags.right <= layout.timelineCard.right - 8, 'desktop chronicle tags should remain inside the card at ' + viewport.width + 'px');
      }
      if (viewport.width >= 901 && viewport.width <= 1100) {
        assert.ok(layout.navBrand.left >= layout.nav.left - 1 && layout.navBrand.right <= layout.nav.right + 1, 'compact desktop brand must remain inside navigation at ' + viewport.width + 'px');
        assert.ok(layout.navActions.left >= layout.nav.left - 1 && layout.navActions.right <= layout.nav.right + 1, 'compact desktop controls must remain inside navigation at ' + viewport.width + 'px');
        assert.ok(layout.visualToggle.left >= layout.nav.left + 4 && layout.visualToggle.right <= layout.nav.right - 4, 'compact desktop visual toggle must remain fully visible with safe side clearance at ' + viewport.width + 'px');
      }
      assert.ok(layout.text.left >= layout.hero.left - 1 && layout.text.right <= layout.hero.right + 1, 'hero copy must remain inside the hero at ' + viewport.width + 'px');
      assert.ok(layout.art.left >= layout.hero.left - 1 && layout.art.right <= layout.hero.right + 1, 'hero artwork must remain inside the hero at ' + viewport.width + 'px');
      if (viewport.width >= 1101) {
        assert.ok(layout.paimon.left >= layout.art.left + layout.art.width * 0.07, 'desktop Paimon badge should sit inside the artwork composition instead of touching its left edge at ' + viewport.width + 'px');
        assert.ok(layout.paimon.left + layout.paimon.width / 2 > layout.art.left + layout.art.width * 0.07 && layout.paimon.left + layout.paimon.width / 2 < layout.art.left + layout.art.width * 0.32, 'desktop Paimon badge should sit in the upper-left companion zone, above the wing silhouette at ' + viewport.width + 'px');
        assert.equal(await introPage.locator('#home .paimon-hint').evaluate(element => getComputedStyle(element).display), 'none', 'desktop Paimon label should stay out of the artwork; the badge remains keyboard accessible');
      }
      if (viewport.width >= 1600) assert.ok(layout.titleFontSize >= 78, 'large desktop hero title should scale with the wider canvas at ' + viewport.width + 'px');
      const overlaps = layout.text.left < layout.art.right && layout.text.right > layout.art.left && layout.text.top < layout.art.bottom && layout.text.bottom > layout.art.top;
      assert.equal(overlaps, false, 'hero copy and artwork must not overlap at ' + viewport.width + 'px');
      assert.ok(layout.archiveColumns >= 2, 'project archive must retain a multi-column desktop grid at ' + viewport.width + 'px');
      await introPage.screenshot({ path: 'artifacts/desktop-' + viewport.width + 'x' + viewport.height + '-hero.png', animations: 'disabled' });
    }
    await introPage.setViewportSize({ width: 1440, height: 900 });
    console.log('PASS: desktop hero and project grid audited at 1280, 1366, 1920, 2560 and 3840px; viewport baselines captured');
    console.log('PASS: animated intro can be bypassed immediately by keyboard');
    // Capture the entire night-mode page, not just the hero.
    await introPage.getByRole('button', { name: '切换夜晚' }).click();
    assert.equal(await introPage.locator('body').getAttribute('data-mode'), 'night');
    const nightProfileTypography = await introPage.locator('#profile .profile-field').evaluateAll(nodes => nodes.map(node => ({
      label: Number.parseFloat(getComputedStyle(node.querySelector('small')).fontSize),
      supporting: Number.parseFloat(getComputedStyle(node.querySelector('span')).fontSize),
      labelColor: getComputedStyle(node.querySelector('small')).color,
      supportingColor: getComputedStyle(node.querySelector('span')).color
    })));
    assert.ok(nightProfileTypography.length === 4 && nightProfileTypography.every(item => item.label >= 10 && item.supporting >= 11), 'night-mode traveler profile metadata should retain the desktop reading size');
    assert.ok(nightProfileTypography.every(item => item.labelColor !== 'rgba(0, 0, 0, 0)' && item.supportingColor !== 'rgba(0, 0, 0, 0)'), 'night-mode traveler profile metadata should keep explicit readable colors');
    const nightChipContrast = await introPage.locator('.archive-card').evaluateAll(cards => {
      const luminance = color => {
        const channels = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
      };
      return cards.map(card => [...card.querySelectorAll('.project-chip')].map(chip => {
        const style = getComputedStyle(chip);
        const foreground = luminance(style.color);
        const background = luminance(style.backgroundColor);
        return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
      })).flat();
    });
    assert.ok(nightChipContrast.length === 9 && nightChipContrast.every(ratio => ratio >= 4.5), 'desktop project technology chips must meet WCAG AA contrast in night mode');
    // The theme change intentionally transitions the button background for 200ms.
    // Wait for the final night-mode color before measuring contrast, not an intermediate frame.
    await introPage.waitForFunction(() => {
      const buttons = [...document.querySelectorAll('.archive-card .project-open')];
      return buttons.length === 3 && buttons.every(button => {
        const style = getComputedStyle(button);
        return style.backgroundColor === 'rgb(43, 64, 54)' && style.color === 'rgb(208, 226, 201)';
      });
    }, { timeout: 1500 });
    const nightProjectActionContrast = await introPage.locator('.archive-card .project-open').evaluateAll(nodes => nodes.map(node => {
      const style = getComputedStyle(node);
      const luminance = color => {
        const channels = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
      };
      const foreground = luminance(style.color);
      const background = luminance(style.backgroundColor);
      return {
        ratio: (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05),
        color: style.color,
        backgroundColor: style.backgroundColor,
        minHeight: style.minHeight
      };
    }));
    assert.ok(
      nightProjectActionContrast.length === 3 && nightProjectActionContrast.every(item => item.ratio >= 4.5),
      'desktop project primary actions must meet WCAG AA contrast in night mode; computed styles: ' + JSON.stringify(nightProjectActionContrast)
    );
    for (const viewport of [{ width: 1024, height: 900 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
      await introPage.setViewportSize(viewport);
      await introPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await introPage.waitForTimeout(750);
      assert.ok(await introPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'night page must not overflow');
      await introPage.screenshot({ path: 'artifacts/desktop-' + viewport.width + 'x' + viewport.height + '-night-full.png', fullPage: true, animations: 'disabled' });
    }
    await introPage.setViewportSize({ width: 1440, height: 900 });
    await introPage.getByRole('button', { name: '切换白昼' }).click();
    assert.equal(await introPage.locator('body').getAttribute('data-mode'), 'day');
    const ultraToggle = introPage.locator('#visualModeToggle');
    await ultraToggle.click();
    assert.equal(await introPage.locator('body').getAttribute('data-visual-mode'), 'ultra', 'ultra mode should activate with normal motion enabled');
    await introPage.waitForFunction(() => document.querySelectorAll('#starfield .star').length === 88, null, { timeout: 2500 });
    await ultraToggle.click();
    await introPage.waitForFunction(() => document.querySelectorAll('#starfield .star').length === 24, null, { timeout: 2500 });
    await ultraToggle.click();
    await introPage.waitForFunction(() => document.querySelectorAll('#starfield .star').length === 88, null, { timeout: 2500 });
    await introPage.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await introPage.locator('body').getAttribute('data-visual-mode'), 'ultra', 'the explicit ultra-mode choice should survive a reload');
    await introPage.waitForFunction(() => document.querySelectorAll('#starfield .star').length === 88, null, { timeout: 2500 });
    await introPage.evaluate(() => window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'}));
    await introPage.waitForFunction(() => document.body.getAttribute('data-hero-offscreen') === 'true');
    assert.equal(await introPage.locator('#starfield .star').first().evaluate(element => getComputedStyle(element).animationPlayState), 'paused', 'normal-motion stars should pause offscreen');
    await introPage.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await introPage.waitForFunction(() => document.body.getAttribute('data-hero-offscreen') === 'false');
    assert.equal(await introPage.locator('#starfield .star').first().evaluate(element => getComputedStyle(element).animationPlayState), 'running', 'normal-motion stars should resume on return');
    const restoredToggle = introPage.locator('#visualModeToggle');
    await restoredToggle.focus();
    await introPage.keyboard.press('Space');
    assert.equal(await introPage.locator('body').getAttribute('data-visual-mode'), 'standard', 'keyboard users should be able to disable the persisted ultra mode');
    assert.equal(await restoredToggle.getAttribute('aria-pressed'), 'false');
    console.log('PASS: ultra visual mode scales particles, persists explicit choice, and remains keyboard reversible');
    await introContext.close();

    const contrastContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      forcedColors: 'active',
      reducedMotion: 'reduce',
    });
    const contrastPage = await contrastContext.newPage();
      setPageTimeouts(contrastPage);
    await contrastPage.goto(siteUrl, { waitUntil: 'domcontentloaded' });
    await contrastPage.keyboard.press('Tab');
    const keyboardFocused = contrastPage.locator(':focus');
    assert.equal(await keyboardFocused.evaluate(element => element.classList.contains('skip-to-content')), true, 'first keyboard stop should remain the skip link');
    const focusStyle = await keyboardFocused.evaluate(element => {
      const style = getComputedStyle(element);
      return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
    });
    assert.equal(focusStyle.outlineStyle, 'solid', 'keyboard focus should remain visible in forced-colors mode');
    assert.equal(focusStyle.outlineWidth, '2px', 'forced-colors focus indicator should retain a clear width');
    console.log('PASS: forced-colors mode preserves high-contrast keyboard focus');
    await contrastContext.close();
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
