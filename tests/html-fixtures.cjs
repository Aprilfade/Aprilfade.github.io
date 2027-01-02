'use strict';

const assert = require('node:assert/strict');
const { audit } = require('../scripts/audit-html.cjs');
const prefix = '<!-- page -->\n<!DOCTYPE html><html><head><meta NAME=viewport></head><body>\n';
const cases = [
  ['<main><div></main>', 'nesting'],
  ['<div>', 'unclosed'],
  ['<section class="missing"', 'unclosed'],
  ['</span>', 'nesting'],
  ['<p>text<div></div></p>', 'nesting'],
  ['<p><em><div></div></em></p>', 'nesting'],
  ['<span><div></div></span>', 'nesting'],
  ['<ul><div></div></ul>', 'nesting'],
  ['<table><div></div></table>', 'nesting'],
  ['<a><a></a></a>', 'nesting'],
  ['<ul><li>a<li>b</ul><table><tr><td>x<td>y</table>'],
  ['<select name=q><option>1<option>2</select>'],
  ['<div id=x></div><svg><path id="&#120;"/></svg>', 'duplicate-id'],
  ['<img data-width="8" height="6">', 'img-size'],
  ['<img width=10 height="0">', 'img-size'],
  ['<a href="//example.org" rel="noreferrer noopener-other"></a>', 'external-noopener'],
  ['<a href="https://example.org/" rel="NOOPENER noreferrer"></a>'],
  ['<a href="https://aprilfade.github.io/"></a><a href="/"></a><a href="#top"></a>'],
  ['<form><input><select></select><textarea></textarea></form>',
    'form-name', 'form-name', 'form-name', 'form-name'],
  ['<form name=f><input name=q><input type=submit></form>'],
  ['<iframe title=" "></iframe>', 'iframe-title'],
  ['<iframe title="a > b" srcdoc="<img>"></iframe>'],
  ['<script>let text = "<div>";</script><style>a:before{content:"<img>"}</style>'],
  ['<!-- <img> --><template><img></template><textarea name=t><b></textarea>'],
  ['<svg><path d="M 0 0"/></svg><br/><img width=4 height=3 />'],
];
for (const [body, ...expected] of cases) {
  assert.deepEqual(audit(prefix + body + '</body></html>').map(x => x.rule), expected, body);
}
assert.deepEqual(audit('<!-- <!doctype html> --><body><meta name=viewport>').map(x => x.rule),
  ['doctype-missing', 'viewport-missing']);
assert.deepEqual(audit('<!doctype html><meta name=viewport><meta name="VIEWPORT">').map(x => x.rule),
  ['viewport-duplicate']);
for (const tag of ['script', 'section', 'div']) {
  assert.deepEqual(audit(prefix + '  <' + tag + '>'), [
    { rule: 'unclosed', line: 3, column: 3, tag, detail: '' },
  ]);
}
console.log('HTML fixtures passed:', cases.length + 5);
