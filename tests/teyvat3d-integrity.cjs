'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const details = require('../teyvat/timeline3d/chapters.json');
const catalog = require('../teyvat/data/catalog.json');
const { mapChapters } = require('../teyvat/timeline3d/chapters.js');
const { source } = details;
const chapters = mapChapters(details, catalog);
for (const invalid of [[], catalog.acts.slice().reverse(), [catalog.acts[0], ...catalog.acts], [null]]) {
  assert.throws(() => mapChapters(details, { ...catalog, acts: invalid }));
}
assert.throws(() => mapChapters({ chapters: [] }, catalog));
assert.deepEqual(mapChapters({ chapters: details.chapters.toReversed() }, catalog), chapters);

const order = [
  ['mondstadt', '蒙德', '序章', '风车', 4],
  ['liyue', '璃月', '第一章', '岩峰', 4],
  ['inazuma', '稻妻', '第二章', '雷云', 7],
  ['sumeru', '须弥', '第三章', '雨林', 7],
  ['fontaine', '枫丹', '第四章', '喷泉', 6],
  ['natlan', '纳塔', '第五章', '火山', 8],
  ['nod-krai', '挪德卡莱', '空月之歌', '新月', 12],
  ['snezhnaya', '至冬', '第七章', '冰宫', 2],
];
assert.deepEqual(chapters.map(c => [c.id, c.name, c.chapter, c.motif, c.acts.length]), order);
const acts = chapters.flatMap(c => c.acts);
assert.equal(acts.length, 50);
assert.equal(new Set(acts.map(a => a.id)).size, acts.length);
assert.equal(acts.map(a => a.id).join(' '), [
  '501207 399 592 533 677 688 1250 2247 2589 2599 2598 3531 3539 3998 4121',
  '4723 5299 6044 5862 5778 5794 6236 7202 7201 7430 7497 7653 501464',
  '502283 502286 502979 503380 503686 504033 505457 505514 505878 506587',
  '506558 507000 507019 507425 507424 507699 507858 508722 508772 508783 509511 509534'
].join(' '));
for (const a of acts) {
  for (const k of ['id', 'title', 'chapter', 'act', 'region', 'version']) assert.ok(a[k]?.trim(), k);
}
assert.deepEqual(acts.filter(a => a.chapter === '间章').map(a => a.title), ['风起鹤归', '危途疑踪', '倾落伽蓝', '悖理']);
assert.deepEqual(acts.filter(a => a.act === '第十幕').map(a => a.id), ['508772', '508783']);
assert.equal(chapters[2].acts[0].region, '璃月');
assert.equal(chapters[5].acts[4].act, '幕间');
assert.equal(chapters[6].acts[0].region, '纳塔');
assert.equal(chapters[6].acts.at(-1).region, '须弥');
assert.equal(chapters[7].pending.act, '第三–六幕');

// Pass the archive table as an optional argument to check all six source columns.
if (process.argv[2]) {
  const rows = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/)
    .filter(line => /^\| (序章|第.章|间章|空月之歌) /.test(line))
    .map(line => line.split('|').slice(1, 7).map(field => field.trim()));
  assert.equal(rows.length, 51, source);
  assert.deepEqual(rows.pop(), ['第七章', chapters.at(-1).pending.act, '（官方词条尚未建立）', '至冬', chapters.at(-1).pending.version, '—']);
  assert.deepEqual(acts.map(a => [a.chapter, a.act, a.title, a.region, a.version, a.id]), rows);
  console.log('Source table matched, including the pending row.');
}

(async () => {
  const T = await import('../assets/vendor/three-0.188.0/three.module.js');
  const { miniature } = await import('../teyvat/timeline3d/miniatures.js');
  assert.equal(T.REVISION, '188');
  assert.throws(() => miniature('unlisted'), /未知地区/);
  const shapes = new Set();
  let meshes = 0, triangles = 0;
  for (const { id } of chapters) {
    const group = miniature(id);
    assert.equal(group.name, id);
    assert.match(group.userData.color, /^#[a-f0-9]{6}$/);
    assert.equal(!!group.getObjectByName('sails'), id === 'mondstadt');
    const bounds = new T.Box3().setFromObject(group, true);
    assert.ok(bounds.max.y > 1.6 && bounds.min.y < -1, id + ' silhouette');
    const size = bounds.getSize(new T.Vector3());
    assert.ok(size.x < 2.9 && size.z < 2.9 && size.y < 4.2, id + ' slot');
    // Check that every island can be hit at its base, from both sides.
    for (const z of [5, -5]) {
      const ray = new T.Raycaster(new T.Vector3(0, -.14, z), new T.Vector3(0, 0, -Math.sign(z)));
      assert.ok(ray.intersectObject(group).length, id + ' raycast');
    }
    group.traverse(mesh => {
      if (!mesh.isMesh) return;
      meshes++;
      const { position, normal, color } = mesh.geometry.attributes;
      assert.ok(position.count > 0 && position.count % 3 === 0);
      for (const attribute of [position, normal, color]) {
        assert.equal(attribute.count, position.count);
        assert.ok(attribute.array.every(Number.isFinite), id);
      }
      assert.equal(mesh.material.map, null);
      triangles += position.count / 3;
    });
    shapes.add(group.children[0].geometry.attributes.position.array.join(','));
  }
  assert.equal(shapes.size, chapters.length);
  assert.ok(meshes <= 20 && triangles < 20000);
  console.log('Teyvat 3D passed:', chapters.length, 'volumes,', acts.length, 'entries,', meshes, 'meshes,', triangles, 'triangles.');
})().catch(error => { console.error(error); process.exitCode = 1; });
