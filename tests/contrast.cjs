'use strict';

// Run with node tests/contrast.cjs [--all]. The fixtures below describe the actual
// surfaces and states to sample, never copies of the site's foreground palette.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function luminance([r, g, b]) {
  function linear(channel) {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function over([r, g, b, a = 1], base) {
  return [r, g, b].map((v, i) => v * a + base[i] * (1 - a));
}

function hex(rgb) {
  return '#' + rgb.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}

// Split at top-level commas only (gradients, rgb(), color-mix(), selector lists).
function split(s) {
  let depth = 0, start = 0;
  const parts = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    if (s[i] === ')') depth--;
    if (!depth && s[i] === ',') {
      parts.push(s.slice(start, i).trim());
      start = i + 1;
    }
  }
  return [...parts, s.slice(start).trim()];
}

function color(value, current) {
  if (value === 'currentColor' && current) return current;
  if (value === 'transparent' || value === 'none') return [0, 0, 0, 0];
  if (value === 'white') return [255, 255, 255];
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)) {
    let digits = value.slice(1);
    if (digits.length <= 4) digits = digits.replace(/./g, '$&$&');
    const rgb = digits.match(/../g).map(pair => parseInt(pair, 16));
    if (rgb.length === 4) rgb[3] /= 255;
    return rgb;
  }
  if (/^rgba?\([\d.,\s]+\)$/.test(value)) {
    return value.slice(value.indexOf('(') + 1, -1).split(',').map(Number);
  }
  const mix = value.match(/^color-mix\(in srgb,\s*(.+) ([\d.]+)%,\s*(.+)\)$/);
  if (mix) {
    const x = color(mix[1], current), y = color(mix[3], current);
    const a = mix[2] / 100 * (x[3] ?? 1), b = (1 - mix[2] / 100) * (y[3] ?? 1);
    return [...x.slice(0, 3).map((v, i) => (v * a + y[i] * b) / (a + b)), a + b];
  }
  throw Error('Unsupported CSS color: ' + value);
}

// CSS paints the first layer last. Test all stop combinations, retaining the
// parent behind each sample for translucent borders. No pixel or image sampling.
function backgrounds(value, base, current) {
  let samples = [base];
  for (const layer of split(value).reverse()) {
    const gradient = layer.match(/^(?:linear|radial)-gradient\((.*)\)$/);
    const stops = gradient ? split(gradient[1])
      .filter(s => !/^(?:ellipse|circle|to |\d+deg)/.test(s))
      .map(s => s.replace(/(?:\s+[\d.]+%)+$/, '')) : [layer];
    const paints = stops.map(s => color(s, current));
    samples = samples.flatMap(bg => paints.map(fg => over(fg, bg)));
  }
  return samples;
}

function resolve(value, vars, mode) {
  for (let i = 0; value.includes('var('); i++) {
    if (i === 12) throw Error('Unresolved variable: ' + value);
    value = value.replace(/var\((--[\w-]+)(?:,\s*([^()]+))?\)/g, (_, key, fallback) => {
      const result = vars[key] ?? fallback;
      assert(result, 'Missing CSS variable ' + key);
      return result;
    });
  }
  return value.replace(/light-dark\(([^,]+),\s*([^)]+)\)/g, (_, day, night) => mode === 'day' ? day : night);
}

// The site's screen styles use simple descendant and child selectors. Represent
// a fixture as a path of compounds with active pseudo-classes on the right node.
function tokens(compound) {
  return compound.replaceAll('"', '').match(/\[[^\]]+\]|::?[\w-]+(?:\(\d+\))?|[.#]?[\w-]+/g) || [];
}

function matches(chain, node) {
  for (let i = chain.length - 1; i >= 0; i--) {
    const direct = i === chain.length - 1 || chain[i] === '>';
    if (chain[i] === '>') i--;
    while (node && !chain[i].every(t => node.tokens.has(t))) {
      if (direct) return false;
      node = node.parent;
    }
    if (!node) return false;
    node = node.parent;
  }
  return true;
}

function screen(query, mode, width) {
  return split(query).some(q => {
    if (/forced-colors|prefers-reduced-motion|print|max-height/.test(q)) return false;
    if (q.includes('prefers-color-scheme') && mode !== 'night') return false;
    if (/width\s*<\s*901px/.test(q) && width >= 901) return false;
    return [...q.matchAll(/(min|max)-width:\s*(\d+)px/g)]
      .every(([, bound, n]) => bound === 'min' ? width >= +n : width <= +n);
  });
}

function rulesFor(css, mode, width) {
  const rules = [], active = [true];
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
  // Only collect paint declarations. @supports uses the modern color branch.
  for (const [, query, selectors, block] of source.matchAll(/(@[^{}]+)\{|([^{}]+)\{([^{}]*)\}|}/g)) {
    if (query) {
      active.push(active.at(-1) && (query.startsWith('@supports') ||
        (query.startsWith('@media') && screen(query, mode, width))));
    } else if (!selectors) {
      active.pop();
    } else if (active.at(-1)) {
      const props = [];
      for (const part of block.split(';')) {
        const m = part.trim().match(/^(--[\w-]+|color|background(?:-color)?|border(?:-color)?|opacity)\s*:\s*(.+?)(?:\s*!important)?$/);
        if (!m) continue;
        let [, key, value] = m;
        if (key === 'border') value = value.replace(/^.*?\b(?:solid|dashed)\s+/, '');
        props.push([key.replace(/^(background|border)-color$/, '$1'), value, part.includes('!important')]);
      }
      if (!props.length) continue;
      for (const sel of split(selectors)) {
        if (/::(?!placeholder)|[+~]|:has\(|:where\(/.test(sel)) continue;
        const enabled = sel.replaceAll(':not(:disabled)', '').replace(':not([data-mode])', ':unforced');
        const group = enabled.match(/:is\(([^)]+)\)/);
        const variants = group ? split(group[1]).map(s => enabled.replace(group[0], s)) : [enabled];
        for (const variant of variants) {
          const chain = variant.replace('::placeholder', ' ::placeholder').replaceAll('>', ' > ').split(/\s+/).map(s => s === '>' ? s : tokens(s));
          const rank = chain.flat().reduce((n, t) =>
            n + (t === '>' ? 0 : t.startsWith('#') ? 10000 : t.startsWith('::') ? 1 : /^[.[:]/.test(t) ? 100 : 1), 0);
          rules.push({ chain, rank, props, sel });
        }
      }
    }
  }
  assert.equal(active.length, 1, 'Unbalanced CSS blocks');
  return rules.sort((a, b) => a.rank - b.rank);
}

const results = new Map();
const regions = new Map([...read('index.html').matchAll(/data-region-choice="([\w-]+)"[^>]*--swatch:\s*(#[\da-f]+)/gi)]
  .map(([, region, swatch]) => [region, swatch]));
assert.equal(regions.size, 7, 'Check the region button fixtures');

function audit(file, css, mode, width, body, fixtures) {
  const rules = rulesFor(css, mode, width);
  const cache = new Map();
  const root = 'html:root' + (body === 'body' ? '[data-mode="' + mode + '"]' : '');

  function compute(selector) {
    if (cache.has(selector)) return cache.get(selector);
    const index = selector.lastIndexOf(' ');
    const parent = index < 0 ? null : compute(selector.slice(0, index));
    const node = { parent, tokens: new Set(tokens(selector.slice(index + 1))) };
    for (const token of node.tokens) {
      if (token.startsWith('[') && token.includes('=')) node.tokens.add(token.split('=')[0] + ']');
    }
    const props = {}, important = new Set(), sources = {};
    for (const { chain, props: entries, sel } of rules) {
      if (!matches(chain, node)) continue;
      for (const [key, value, priority] of entries) {
        if (!priority && important.has(key)) continue;
        if (priority) important.add(key);
        props[key] = value;
        sources[key] = sel;
      }
    }
    if (!props.color || props.color === 'inherit') sources.color = parent?.sources.color;
    const vars = { ...parent?.vars };
    for (const key in props) if (key.startsWith('--')) vars[key] = props[key];
    const region = selector.match(/data-region-choice="([\w-]+)"/);
    if (region) vars['--swatch'] = regions.get(region[1]);
    const get = key => resolve(props[key], vars, mode);
    const ink = props.color && props.color !== 'inherit' ? color(get('color')) : parent?.ink;
    const outer = parent?.surfaces ?? [[255, 255, 255]];
    const paint = props.background && get('background');
    const layers = outer.flatMap(base => (paint ? backgrounds(paint, base, ink) : [base])
      .map(bg => ({ base, bg })));
    const surfaces = [...new Map(layers.map(({ bg }) => [bg.join(), bg])).values()];
    const border = props.border && !/^(?:none|0)$/.test(props.border) ? color(get('border'), ink) : null;
    Object.assign(node, { ink, border, vars, layers, surfaces, sources, opacity: +(props.opacity ?? 1) });
    cache.set(selector, node);
    return node;
  }

  function check(types, ...paths) {
    for (const sample of paths) {
      const selector = sample.startsWith('body') ? sample : body + ' ' + sample;
      // The pseudo-element inherits from the input but cascades separately.
      const node = compute(root + ' ' + selector.replace('::placeholder', ' ::placeholder'));
      for (const type of types.split('+')) {
        const edge = type === 'border';
        const fg = edge ? node.border : node.ink;
        assert(fg, 'No ' + type + ' paint on ' + file + ' ' + selector);
        const min = edge || type === 'large' ? 3 : 4.5;
        const key = [mode, file, type, selector].join(' ');
        for (const { base, bg } of node.layers) {
          const against = edge ? base : bg;
          const pixel = over([...fg.slice(0, 3), (fg[3] ?? 1) * node.opacity], bg);
          const ratio = contrast(pixel, against);
          assert(Number.isFinite(ratio), 'Invalid paint on ' + selector);
          if (!results.has(key) || ratio < results.get(key).ratio) {
            results.set(key, { mode, file, type, selector, width, min, ratio, fg: hex(pixel), bg: hex(against),
              source: node.sources[edge ? 'border' : 'color'] });
          }
        }
      }
    }
  }
  fixtures(check, mode, width);
}

const pressed = '[aria-pressed="true"]';
const states = (path, ...extra) => [path, path + ':hover', ...extra.map(s => path + s)];
const inside = (parent, ...items) => items.map(s => parent + ' ' + s);

function home(check, mode, width) {
  const body = 'body[data-mode="' + mode + '"]';
  const frame = '.frame';
  const nav = frame + ' .site-nav';
  const hero = frame + ' .hero#home';
  const panel = frame + ' .waypoint-panel';
  const profile = frame + ' .traveler-profile';
  const archive = frame + ' #archive';
  const card = archive + ' .archive-card';
  const board = archive + ' .project-status-board';
  const timeline = frame + ' #chronicle .timeline-item .timeline-card';
  const modal = '.codex-modal.is-open .codex-panel';
  const wide = width >= 901;
  check('text', body, ...inside(hero, '.bio', '.en', '.art .paimon-hint', '.art .bubble.show'),
    frame + ' footer', '.companion-bubble.is-visible', '.intro-screen .intro-inner .intro-title',
    '.intro-screen .intro-inner .intro-sub');
  check('large', hero + ' h1.name', profile + ' h2.profile-name', archive + ' h2.section-heading');
  check('link', '.skip-to-content', nav + ' .nav-brand', ...states(nav + ' .nav-links a', '[aria-current="location"]'),
    archive + ' .section-sub a', ...states(frame + ' footer a'));
  check('button+border', ...states(nav + ' button.mode-toggle'),
    nav + ' button.mode-toggle.visual-mode-toggle' + pressed,
    ...states(frame + ' button.waypoint-trigger', '[aria-expanded="true"]'), ...states('button#top.show'));
  if (!wide) check('button+border', nav + ' button.nav-menu-toggle');
  check('label', hero + ' .tag', hero + ' .eyebrow', hero + ' .art .traveler-seal', archive + ' .section-kicker');
  if (width < 1101) check('border', hero + ' .tag');
  check('link+border', ...states(hero + ' a.social'), ...states(hero + ' a.social:first-child'));

  check('label', ...inside(panel, '.waypoint-heading', '.region-title', '.region-status', '.waypoint-note'));
  for (const link of states(panel + ' a.waypoint-link', '[aria-current="location"]')) {
    check('link+border', link);
    check('label', link + ' .waypoint-copy small', link + ' .waypoint-glyph');
  }
  check('button+border', panel + ' button.region-choice');
  for (const region of regions.keys()) {
    const choice = panel + ' button.region-choice[data-region-choice="' + region + '"]';
    check('button+border', choice + pressed, choice + ':hover');
    const themed = body + '[data-region="' + region + '"] ';
    check('label', themed + hero + ' .eyebrow', themed + archive + ' .section-kicker',
      themed + hero + ' .art .traveler-seal');
    check('border', themed + profile + ' .constellation-node' + pressed);
  }
  check('text', ...inside(profile, '.profile-desc', '.constellation-caption'));
  check('label', ...inside(profile, '.profile-title', '.profile-rarity', '.constellation-heading', '.constellation-heading span'));
  for (const field of states(profile + ' .profile-details .profile-field')) {
    check('label', ...inside(field, 'small', 'strong', 'span'));
  }
  check('button+border', ...states(profile + ' button.constellation-node', pressed));
  for (const group of ['.group-primary', '.group-secondary']) {
    const section = frame + ' #groups .group' + group;
    check('label', section + ' .group-title', section + ' .group-title .group-count');
    for (const link of states(section + ' a.link', ':focus-visible')) {
      check('link', link + ' .link-name', link + ' .link-desc');
      check('border', link);
    }
  }

  check('text', archive + ' .section-sub', card + ' .archive-desc', card + ' details[open] .archive-more',
    board + ' .project-status-heading h3', board + ' .project-status-heading p', board + ' .project-status-footnote');
  for (let i = 1; i <= 3; i++) {
    const category = card + ':nth-child(' + i + ')';
    check('label', category + ' .archive-type', category + ' .project-chip');
    check('text', category + ' .archive-title');
    check('border', category + ' .project-chip');
  }
  check('button+border', ...states(card + ' .archive-actions button.project-open'));
  const summary = [...states(card + ' details summary'), card + ' details[open] summary'];
  check('button', ...summary);
  check('link', ...states(card + ' details[open] .archive-more a.archive-detail-link'));
  if (wide) check('border', ...summary, ...states(card + ' details[open] .archive-more a.archive-detail-link'));
  for (const status of ['verified', 'partial', 'next']) {
    const entry = board + ' .status-entry.is-' + status;
    check('label', entry + ' .status-label', entry + ' .status-evidence');
    check('text', entry + ' p', entry + ' h4');
  }
  for (const repo of ['story', 'exam', 'chat', 'ride']) {
    for (const link of states(archive + ' .repo-shelf a.repo-link.repo-' + repo)) {
      check('link', link, link + ' span.repo-meta', link + ' span.repo-meta small');
    }
  }
  check('text', ...inside(frame, '.chronicle-search input', '.chronicle-search input::placeholder',
    '.chronicle-empty', '.chronicle-count', '.chronicle-shortcut', '.chronicle-shortcut kbd'),
    ...inside(timeline, 'h3', 'p'), frame + ' .timeline-item.is-open .timeline-card .timeline-more div p');
  check('border', frame + ' .chronicle-search', frame + ' .chronicle-search:focus-within');
  check('label', frame + ' .timeline-phase', ...inside(timeline, '.timeline-status', '.timeline-status.is-checkpoint', '.timeline-tags span'));
  check('button+border', ...states(frame + ' button.chronicle-filter', pressed));
  check('button', ...states(timeline + ' button.timeline-toggle'));
  if (wide) check('border', ...states(timeline + ' button.timeline-toggle'));

  const element = frame + ' #elements .element-dock button.element-btn';
  check('text', frame + ' #elements .section-sub');
  check('button+border', ...states(element));
  for (const theme of ['anemo', 'hydro', 'electro', 'pyro', 'geo', 'dendro', 'cryo']) {
    check('button+border', element + '[data-theme="' + theme + '"]' + pressed);
    const selected = body + '[data-element="' + theme + '"] ' + frame;
    check('large', selected + ' h2.section-heading');
    check('label', selected + ' #groups .group-title');
  }
  check('text', ...inside(modal, '.codex-title', '.codex-lead', '.codex-content', '.codex-content code', '.codex-content h4'));
  check('label', modal + ' .codex-kicker', modal + ' .codex-tags span');
  check('button+border', modal + ' button.codex-close');
}

function palette(check, mode) {
  const dialog = 'dialog.command-palette[data-mode="' + mode + '"]';
  check('button', ...states('button.command-trigger'), dialog + ' button.command-close');
  check('text', ...inside(dialog, '.command-bar input', '.command-bar input::placeholder', '.command-info', '.command-keys'));
  check('label', 'button.command-trigger kbd', dialog + ' .command-keys kbd');
  check('border', 'button.command-trigger kbd', dialog + ' .command-keys kbd');
  for (const state of ['', '[aria-selected="true"]']) {
    const option = dialog + ' #command-list [role="option"]' + state;
    check('button', option);
    check('label', option + ' small');
  }
}

function search(check) {
  check('text', 'body', '.query input', '.query input::placeholder', '.meta', '#empty', 'mark');
  check('large', 'h1');
  check('border', '.query', '.query:focus-within', '.meta kbd');
  check('link', 'header a');
  check('button+border', ...states('#filters button', pressed), 'button#more', 'button#retry', 'button#reset');
  check('button', '.query button#submit', '.query button#clear');
  for (const result of states('a.result')) {
    check('link', result + ' strong');
    check('text', result + ' p');
    check('label', result + ' small');
  }
}

function timeline3d(check) {
  check('text', 'body', '#status', '.toolbar', 'footer', '#journal #intro', '#journal #pending', 'dialog');
  check('label', '.masthead', 'button.region small', 'button.region' + pressed + ' small', '#journal .folio', '#journal #acts small', 'dialog dt');
  check('button', ...states('.mode button', pressed), ...states('button.region', pressed), '#journal #acts button[aria-current]');
  check('button+border', ...states('button#motion'), ...states('.toolbar button'), '#journal .catalog-title button');
  check('border', '.mode');
  check('link', ...states('a.back'));
  check('link+border', ...states('dialog .act-links a'));
}

// Only headings whose CSS stays at or above 24px use the large-text exception.
// At each breakpoint compare raw ratios, rounding only for display.
assert.equal(contrast(color('#000'), color('#fff')), 21);
assert.equal(contrast(color('#abc'), color('#aabbcc')), 1);
assert(contrast(color('#777'), color('#fff')) < 4.5);
assert(contrast(color('#767676'), color('#fff')) >= 4.5);
assert.deepEqual(over(color('rgba(0,0,0,.5)'), color('#fff')), [127.5, 127.5, 127.5]);

for (const mode of ['day', 'night']) {
  const css = read('assets/site.css');
  for (const width of [390, 768, 1024, 1440, 1920]) {
    audit('assets/site.css', css, mode, width, 'body[data-mode="' + mode + '"]', home);
  }
  function page(file, fixtures) {
    audit(file, read(file), mode, 1440, 'body', fixtures);
  }
  page('assets/command-palette.css', palette);
  page('assets/site-search.css', search);
  page('teyvat/timeline3d/style.css', timeline3d);
  page('ai/notes.css', check => {
    check('text', 'body', '.paper', '.paper figure');
    check('link', ...states('.paper a'), '.paper a.brand');
    check('label', '.paper .eyebrow', '.paper figure figcaption', '.paper a span');
  });
  page('en/style.css', check => {
    check('text', 'body', '.hero .bio', '.hero .note');
    check('label', '.hero .label');
    check('link', ...states('.mast a'), ...states('.hero a.text-link'), '.tools a', 'footer a');
    check('button', ...states('.hero a.button'));
  });
  page('ds-proxy/project.css', check => {
    check('text', 'body', '.demo', '.demo .simulator', '.note', 'code');
    check('label', '.eyebrow', '.tagline b', '.demo .simulator label span');
    check('link', 'a.home', ...states('a.secondary'), 'footer a');
    check('button', ...states('a.primary'), ...states('.demo .simulator button'), ...states('summary'));
  });
}

const rows = [...results.values()];
const showAll = process.argv.includes('--all');
const failures = rows.filter(row => row.ratio < row.min);
for (const r of showAll ? rows : failures) {
  const flag = r.ratio < r.min ? 'FAIL' : 'PASS';
  console.log(flag, r.mode, r.file, r.width + 'px', r.type, r.selector,
    r.fg + '/' + r.bg, r.ratio.toFixed(3) + ':1', 'AA ' + r.min.toFixed(1) + (showAll ? '  [' + r.source + ']' : ''));
}
for (const mode of ['day', 'night']) {
  const group = rows.filter(r => r.mode === mode);
  const counts = ['text', 'large', 'link', 'button', 'label', 'border'].map(type => {
    const samples = group.filter(r => r.type === type);
    assert(samples.length, 'Missing coverage: ' + mode + ' ' + type);
    return type + ' ' + samples.filter(r => r.ratio < r.min).length + '/' + samples.length;
  });
  console.log(mode + ' failures/checks:', counts.join(', '));
}
console.log('WCAG AA:', rows.length, 'checks,', failures.length, 'failures');
if (failures.length) process.exitCode = 1;
