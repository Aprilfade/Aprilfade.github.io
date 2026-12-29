'use strict';
// Small DOM for the actual homepage markup, deferred scripts and idle enhancement.
// No resource loading, layout engine, timers, network or real browser storage.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { createContext, runInContext } = require('node:vm');
const { EventEmitter } = require('node:events');
const assert = require('node:assert/strict');
const read = name => readFileSync(join(__dirname, '..', name), 'utf8');
const html = read('index.html');
function memory() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

function page({ storage = memory(), session = memory(), releases, mobile = false, hosted = false,
  hash = '#archive', earlier = 0, withoutBundle = false } = {}) {
  const location = hosted ? new URL(html.match(/rel="canonical" href="([^"]+)"/)[1])
    : pathToFileURL(join(__dirname, '../index.html'));
  location.hash = hash;
  const queue = [];
  class Events extends EventEmitter {
    addEventListener(type, fn, options) { options?.once ? this.once(type, fn) : this.on(type, fn); }
    removeEventListener(type, fn) { this.off(type, fn); }
    dispatchEvent(e) { this.emit(e.type, e); }
    fire(type, props = {}) {
      const e = { type, target: this, button: 0, preventDefault() { this.defaultPrevented = true; }, ...props };
      for (let n = this; n; n = n.parentElement) {
        e.currentTarget = n;
        n.emit(type, e);
        if (type === 'toggle') break;
      }
      return e;
    }
  }
  class Element extends Events {
    constructor(tag) {
      super();
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.attrs = new Map();
      this.dataset = {};
      this.style = {};
      this.id = this.text = this.value = this.className = '';
      this.scrollTop = 0;
      this.hidden = this.disabled = this.inert = this.open = false;
      if (tag === 'template') this.content = new Element('fragment');
      this.classList = {
        contains: c => this.className.split(/\s+/).includes(c),
        add: c => this.classList.toggle(c, true),
        remove: c => this.classList.toggle(c, false),
        toggle: (c, value = !this.classList.contains(c)) => {
          const classes = new Set(this.className.split(/\s+/).filter(Boolean));
          if (value) classes.add(c); else classes.delete(c);
          this.className = [...classes].join(' ');
          return value;
        }
      };
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v));
      if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v;
      if (k === 'class') this.className = v;
      if (['id', 'value', 'type'].includes(k)) this[k] = v;
      if (['hidden', 'disabled', 'inert'].includes(k)) this[k] = true;
    }
    getAttribute(k) { return this.attrs.get(k) ?? null; }
    hasAttribute(k) { return this.attrs.has(k); }
    removeAttribute(k) { this.attrs.delete(k); }
    get href() { return new URL(this.getAttribute('href') || '', location).href; }
    set href(v) { this.setAttribute('href', v); }
    get hash() { return new URL(this.href).hash; }
    get options() { return this.children; }
    get textContent() { return this.text + this.children.map(el => el.textContent).join(''); }
    set textContent(v) { this.replaceChildren(); this.text = v; }
    set innerHTML(v) { const root = this.content || this; root.replaceChildren(); parse(root, v); }
    append(...nodes) { for (const n of nodes) this.insertBefore(n, null); }
    appendChild(n) { this.append(n); }
    prepend(n) { this.insertBefore(n, this.children[0]); }
    before(n) { this.parentElement.insertBefore(n, this); }
    after(n) { const p = this.parentElement; p.insertBefore(n, p.children[p.children.indexOf(this) + 1]); }
    insertBefore(n, ref) {
      if (n === ref) return;
      if (n.tagName === 'FRAGMENT') return this.append(...n.children);
      n.remove();
      this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, n);
      n.parentElement = this;
    }
    remove() {
      if (!this.parentElement) return;
      const list = this.parentElement.children;
      list.splice(list.indexOf(this), 1);
      this.parentElement = null;
    }
    replaceChildren(...nodes) { for (const n of [...this.children]) n.remove(); this.text = ''; this.append(...nodes); }
    cloneNode() {
      const copy = new Element(this.tagName);
      for (const [k, v] of this.attrs) copy.setAttribute(k, v);
      copy.textContent = this.textContent;
      return copy;
    }
    contains(el) { return el === this || this.children.some(child => child.contains(el)); }
    get isConnected() { return doc.contains(this); }
    matches(selector) {
      return selector.split(',').some(part => {
        const tokens = part.trim().split(/\s+/);
        const rule = tokens.pop();
        if (tokens.length && !this.parentElement?.closest(tokens.join(' '))) return false;
        if (rule.startsWith('#')) return this.id === rule.slice(1);
        if (rule.startsWith('.')) return this.classList.contains(rule.slice(1));
        const tag = rule.match(/^\w+/)?.[0];
        if (tag && this.tagName !== tag.toUpperCase()) return false;
        const except = rule.match(/^(.+):not\((.*)\)$/);
        if (except) return this.matches(except[1]) && !this.matches(except[2]);
        const attr = rule.match(/\[([\w-]+)(?:(\^?=)"([^"]*)")?\]/);
        if (!attr) return !!tag;
        const [, key, op, value] = attr;
        if (!op) return ['hidden', 'inert', 'disabled'].includes(key) ? this[key] : this.hasAttribute(key);
        return op === '=' ? this.getAttribute(key) === value : this.getAttribute(key)?.startsWith(value);
      });
    }
    closest(s) { return this.matches(s) ? this : this.parentElement?.closest(s); }
    querySelectorAll(s) {
      const result = [];
      const walk = parent => {
        for (const n of parent.children) { if (n.matches(s)) result.push(n); walk(n); }
      };
      walk(this);
      return result;
    }
    querySelector(s) { return this.querySelectorAll(s)[0] || null; }
    getBoundingClientRect() { return { top: 90, bottom: 134, left: 10, right: 160 }; }
    getClientRects() { return this.closest('[hidden]') ? [] : [this.getBoundingClientRect()]; }
    scrollIntoView(opts) { this.scrolled = opts; }
    focus() {
      if (this.disabled || this.closest('[inert],[hidden]') || doc.activeElement === this) return;
      doc.activeElement = this;
      this.fire('focusin');
    }
    click() { if (!this.disabled) return this.fire('click'); }
  }
  function parse(root, source) {
    const stack = [root];
    for (const [token] of source.matchAll(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)) {
      if (token.startsWith('<!')) continue;
      if (token.startsWith('</')) { stack.pop(); continue; }
      if (!token.startsWith('<')) { stack.at(-1).text += token; continue; }
      const tag = token.match(/^<([\w-]+)/)[1];
      const el = new Element(tag);
      for (const [, k, v] of token.slice(tag.length + 1).matchAll(/\s+([\w:-]+)(?:="([^"]*)")?/g)) {
        el.setAttribute(k, v ?? '');
      }
      stack.at(-1).append(el);
      if (!/^(meta|link|input|img|br|hr|source|wbr)$/.test(tag) && !token.endsWith('/>')) stack.push(el);
    }
  }
  const doc = new Element('document');
  parse(doc, html);
  const id = name => doc.querySelector('#' + name);
  doc.getElementById = id;
  doc.createElement = tag => new Element(tag);
  doc.createDocumentFragment = () => new Element('fragment');
  doc.documentElement = doc.querySelector('html');
  doc.head = doc.querySelector('head');
  doc.body = doc.activeElement = doc.querySelector('body');
  doc.referrer = '';
  if (releases !== undefined) id('projectReleases').textContent = releases;
  const stack = [{ href: location.href, state: null }];
  let index = 0;
  function go(delta) {
    queue.push(() => {
      if (!stack[index + delta]) return;
      index += delta;
      location.href = stack[index].href;
      win.fire('popstate', { state: history.state });
    });
  }
  const history = {
    get state() { return stack[index].state; },
    get length() { return earlier + stack.length; },
    pushState(state, title, url) { stack.splice(++index); this.replaceState(state, title, url); },
    replaceState(state, title, url) {
      location.href = new URL(url ?? location.href, location).href;
      stack[index] = { href: location.href, state };
    },
    back() { go(-1); }, forward() { go(1); }
  };
  const win = Object.assign(new Events(), {
    document: doc, history, location, localStorage: storage, sessionStorage: session,
    URL, URLSearchParams, structuredClone, HTMLElement: Element, navigator: {},
    CustomEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
    getComputedStyle: () => ({ outlineWidth: '2px', outlineOffset: '3px' }),
    matchMedia: query => Object.assign(new Events(), { matches: mobile && query.includes('640px') }),
    innerWidth: mobile ? 375 : 1440, innerHeight: 720, scrollY: 0,
    scrollTo({ top }) { this.scrollY = top; },
    requestAnimationFrame: fn => queue.push(fn), setTimeout() {}, clearTimeout() {},
    requestIdleCallback: fn => queue.push(() => fn({ didTimeout: true, timeRemaining: () => 0 })),
    performance: { getEntriesByType: () => [] }
  });
  win.window = win;
  const context = createContext(win);
  const scripts = doc.querySelectorAll('script[src]').map(script => {
    assert.ok(script.hasAttribute('defer') && script.getAttribute('type') !== 'module');
    return script.getAttribute('src').split('?')[0];
  });
  assert.deepEqual(scripts, ['./assets/integration.js', './assets/site.js']);
  for (const file of scripts) {
    if (withoutBundle && file === scripts[0]) continue;
    runInContext(read(file), context, { filename: file, timeout: 2000 });
  }
  function flush() { while (queue.length) queue.shift()(); }
  flush();
  const enhancement = doc.head.children.find(el => el.dataset.teyvatEnhancements === 'true');
  const file = './assets/site-enhancements.js';
  assert.equal(enhancement?.src.split('?')[0], file);
  runInContext(read(file), context, { filename: file, timeout: 2000 });
  flush();
  return { doc, id, history, location, storage, session, flush, integration: win.AprilfadeProjects,
    api: win.AprilfadeProjects?.current,
    card: key => doc.querySelector('[data-project="' + key + '"]').closest('.archive-card'),
    change(name, value) { const el = id(name); el.value = value; el.fire('change'); },
    search(value) { const el = id('archiveSearch'); el.focus(); el.value = value; el.fire('input'); }
  };
}
module.exports = { page, memory, read, html };
