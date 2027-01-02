// From the site root: node works/check.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLTFLoader } from './addons/loaders/GLTFLoader.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const gallery = join(here, 'index.html');
const catalog = join(here, 'catalog.html');
const read = path => readFileSync(path, 'utf8');
const files = new Set();
const models = new Set();
const shots = new Set();
const SUBSITE = 'https://aprilfade.github.io/bikes-and-teyvat-models/';

function checkPath(parent, ref) {
  if (ref.startsWith('#')) return;
  if (ref === SUBSITE) return;
  assert.match(ref, /^\.{1,2}\//, 'Expected a relative local path: ' + ref);
  const path = resolve(dirname(parent), ref.split(/[?#]/)[0]);
  const parts = relative(root, path).split(sep).filter(Boolean);
  assert(!parts.includes('..'), 'Path outside site: ' + ref);
  let file = root;
  for (const part of parts) {
    assert(readdirSync(file).includes(part), 'Missing file or wrong case: ' + ref);
    file = join(file, part);
  }
  if (statSync(file).isDirectory()) file = join(file, 'index.html');
  assert(statSync(file).isFile() && statSync(file).size, 'Empty resource: ' + ref);
  if (files.has(file)) return;
  files.add(file);
  if (file.endsWith('.glb')) models.add(file);
  if (file.endsWith('.webp')) {
    const data = readFileSync(file);
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    assert.equal(data.readUInt32LE(4) + 8, data.length);
    shots.add(file);
  }
  if (!file.startsWith(here + sep) || !/\.(html|css|js)$/.test(file)) return;
  let code = read(file).replace(/\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gm, '');
  if (file === gallery || file === catalog) {
    // The site's canonical and sharing metadata use absolute URLs.
    const page = 'https://aprilfade.github.io/works/';
    const url = file === catalog ? page + 'catalog.html' : page;
    for (const tag of [
      `<link rel="canonical" href="${url}">`,
      `<meta property="og:url" content="${url}">`,
      `<meta property="og:image" content="${page}shots/main.webp">`,
      `<meta name="twitter:image" content="${page}shots/main.webp">`,
    ]) {
      assert(code.includes(tag), 'Missing sharing metadata in ' + ref);
      code = code.replace(tag, '');
    }
  }
  assert(!/https?:\/\/|["'(][ \t]*\/\//i.test(code.split(SUBSITE).join('')), 'External URL in ' + ref);
  const refs = file.endsWith('.html') ? /\b(?:src|href|data-model)\s*=\s*["']([^"']+)["']/gi
    : file.endsWith('.css') ? /(?:url\(\s*|@import\s+)["']?([^'")\s]+)/gi
    : /(?:\b(?:import|export)\s+[^;'"]*?\bfrom\s+|\bimport\s*(?:\(\s*)?|\bfetch\(\s*|\bnew URL\(\s*)["']([^"']+)["']/g;
  for (const [, child] of code.matchAll(refs)) checkPath(file, child);
}

const home = join(root, 'index.html');
assert.equal(read(home).match(/href="\.\/works\/"/g)?.length, 1, 'Expected one homepage entry');
assert.equal(read(home).match(/href="\.\/works\/catalog\.html"/g)?.length, 1);
checkPath(home, './works/');
assert(files.has(catalog), 'Gallery must link to the catalog');
assert(files.has(join(root, 'assets/vendor/three-0.188.0/three.module.js')));
assert(statSync(join(root, 'assets/vendor/three-0.188.0/three.core.js')).size > 0);
assert.equal(models.size, 3);
assert.equal(shots.size, 9);
const html = read(gallery);
const listing = read(catalog);
assert.doesNotMatch(html + listing, /<meta\b[^>]*\bnoindex\b/i);
// gallery.js pairs tabs and model notes by position.
const tabs = [...html.matchAll(/<button data-work="([^"]+)"/g)];
const notes = [...html.matchAll(/<article data-model=[\s\S]*?<\/article>/g)];
const cards = [...listing.matchAll(/<article id="([^"]+)">([\s\S]*?)<\/article>/g)];
assert.equal(tabs.length, models.size);
assert.equal(notes.length, tabs.length);
assert.equal(cards.length, tabs.length);
const fields = s => [...s.matchAll(/<dt>(.+?)<\/dt><dd>(.+?)<\/dd>/g)].map(m => m.slice(1));
for (const [i, [, key]] of tabs.entries()) {
  assert(html.includes(`data-work="${key}" id="${key}"`));
  const [, id, card] = cards[i];
  const [note] = notes[i];
  assert.equal(id, key);
  assert(card.includes(`href="./#${key}"`));
  assert.match(card, /<p class="story">[^。]+。<\/p>/);
  for (const pattern of [/<h2>.*?<\/h2>/, /<p class="english".*?<\/p>/, /<img [^>]+>/]) {
    assert(card.includes(note.match(pattern)[0]), key + ' title or preview mismatch');
  }
  const specs = fields(note);
  const [, size] = specs.pop();
  assert.deepEqual(fields(card), specs, key + ' model parameters');
  assert(card.includes('GLB · ' + size.replace(/<\/?small>/g, '')));
}
console.log('PASS: catalog links, titles, previews and model parameters match the gallery.');
for (const path of models) {
  const data = readFileSync(path);
  const name = relative(here, path).split(sep).join('/');
  assert.equal(data.toString('ascii', 0, 4), 'glTF');
  assert.equal(data.readUInt32LE(4), 2);
  assert.equal(data.readUInt32LE(8), data.length);
  assert.equal(data.toString('ascii', 16, 20), 'JSON');
  const end = 20 + data.readUInt32LE(12);
  const json = JSON.parse(data.toString('utf8', 20, end));
  assert.equal(data.toString('ascii', end + 4, end + 8), 'BIN\0');
  assert.equal(end + 8 + data.readUInt32LE(end), data.length);
  assert.equal(json.buffers.length, 1);
  assert([...json.buffers, ...(json.images || [])].every(item => !item.uri), name + ' must be self-contained');
  const gltf = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '');
  let triangles = 0;
  gltf.scene.traverse(node => {
    if (node.isMesh) triangles += (node.geometry.index || node.geometry.attributes.position).count / 3;
  });
  const article = html.split(`<article data-model="./${name}"`)[1].split('</article>')[0];
  assert(article.includes(`class="source" href="./${name}" download`));
  assert(triangles > 0 && article.includes(`<dt>三角面</dt><dd>${triangles.toLocaleString('en-US')}</dd>`));
  assert(article.includes(`<dt>网格</dt><dd>${json.meshes.length}</dd>`));
  assert(article.includes(`<dt>材质</dt><dd>${json.materials.length}</dd>`));
  assert(article.includes(`<dt>模型大小</dt><dd>${(data.length / 1048576).toFixed(2)} <small>MiB</small>`));
  console.log(name, data.length, 'bytes,', triangles, 'triangles,', json.meshes.length, 'meshes,', json.materials.length, 'materials');
}
console.log('PASS: homepage links, three embedded GLBs, nine WebP shots, local resources and imports only.');
