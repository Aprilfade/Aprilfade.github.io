import * as T from '../../assets/vendor/three-0.188.0/three.module.js';

const turn = 2 * Math.PI;
const gold = 0xffbf50, light = 0xffedb0, ivory = 0xffedcd, wood = 0x793f30;
const palette = {
  mondstadt:  [0x74ca6a, 0x367d6a, 0x60efba],
  liyue:      [0xe7ad47, 0x986031, 0xffb338],
  inazuma:    [0x9b6ccb, 0x58427e, 0xcc85ff],
  sumeru:     [0x68ae4a, 0x2a7c68, 0x91e957],
  fontaine:   [0x54dcee, 0x2f669d, 0x51d7ff],
  natlan:     [0xd45233, 0x723738, 0xff6328],
  'nod-krai': [0x90bed9, 0x525097, 0x959aff],
  snezhnaya:  [0xefffff, 0x6594c4, 0xa7e7ff]
};

// Bake the little solids into flat triangles. Each island needs just one draw
// per material, regardless of the number of leaves, tiles or ice crystals.
function workshop() {
  const stone = { xyz: [], rgb: [] }, glow = { xyz: [], rgb: [] };
  const matrix = new T.Matrix4(), vertex = new T.Vector3(), tint = new T.Color();
  function piece(geometry, color, at, size = [1, 1, 1], rotation = [0, 0, 0], lit = false) {
    const batch = lit ? glow : stone;
    matrix.makeRotationFromEuler(new T.Euler(...rotation)).scale(new T.Vector3(...size)).setPosition(...at);
    const { index, attributes: { position } } = geometry;
    tint.setHex(color);
    for (let i = 0; i < (index || position).count; i++) {
      vertex.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
      batch.xyz.push(vertex.x, vertex.y, vertex.z);
      batch.rgb.push(tint.r, tint.g, tint.b);
    }
    geometry.dispose();
  }
  const box = (c, p, s, r, lit) => piece(new T.BoxGeometry(), c, p, s, r, lit);
  const rock = (c, p, s, r) => piece(new T.DodecahedronGeometry(), c, p, s, r);
  const gem = (c, p, s, r, lit) => piece(new T.OctahedronGeometry(), c, p, s, r, lit);
  function tier(c, x, y, z, bottom, top, h, sides = 8, rot = 0, lit = false) {
    piece(new T.CylinderGeometry(top, bottom, h, sides), c, [x, y + h / 2, z], undefined, [0, rot, 0], lit);
  }
  function beam(c, a, b, r, lit = false, end = r) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a));
    const mid = new T.Vector3(...a).addScaledVector(dir, .5);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
    const g = new T.CylinderGeometry(end, r, dir.length(), 6).applyQuaternion(q);
    piece(g, c, mid.toArray(), undefined, undefined, lit);
  }
  function finish() {
    const group = new T.Group();
    for (const batch of [stone, glow]) {
      if (!batch.xyz.length) continue;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(batch.xyz, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(batch.rgb, 3));
      g.computeVertexNormals();
      const Surface = batch === stone ? T.MeshLambertMaterial : T.MeshBasicMaterial;
      group.add(new T.Mesh(g, new Surface({ vertexColors: true })));
    }
    return group;
  }
  function pine(x, z, h, color = 0x217e61, snow = false) {
    tier(wood, x, 0, z, .05, .03, .34 * h, 5);
    for (let i = 0; i < 3; i++) {
      const y = (.16 + .2 * i) * h, w = (.265 - i * .04) * h;
      tier(color, x, y, z, w, 0, .45 * h, 6, i);
      if (snow) tier(0xe5fdff, x, y + h * .09, z, w * .86, 0, .38 * h, 6, i);
    }
  }
  function tree(x, z, h, leaf, highlight) {
    beam(wood, [x, 0, z], [x, h * .75, z], h * .08, false, .04);
    for (const side of [-1, 1]) {
      const tip = [x + side * h * .22, h * (side === 1 ? .65 : .52), z + .04];
      beam(wood, [x, .26 * h, z], tip, h * .045);
      rock(leaf, tip, [.25 * h, .2 * h, .27 * h]);
    }
    rock(highlight, [x, h * .83, z], [.33 * h, .24 * h, .3 * h]);
  }
  return { piece, box, rock, gem, tier, beam, pine, tree, finish };
}

function island({ tier, rock, gem }, [ground, edge, sparkle]) {
  tier(edge, 0, -.85, 0, .29, 1.07, .76, 9, .23);
  tier(ground, 0, -.2, 0, 1.04, 1.13, .15, 10);
  tier(ground, 0, -.05, 0, 1.13, 1.02, .08, 10);
  for (let i = 0; i < 13; i++) {
    const a = i * turn / 13, x = Math.sin(a), z = Math.cos(a);
    const h = .29 + (i * 7 % 5) * .072;
    rock(i % 2 ? edge : 0x35435c, [.78 * x, -.44, .78 * z], [.34, h, .32], [-z * .5, a, x * .5]);
    if (i % 3 === 0) {
      gem(sparkle, [.91 * x, -.36, .91 * z], [.075, .25, .09], [-z * .5, a, x * .5], true);
      rock(ground, [x * .92, .03, z * .92], [.21, .09, .22]);
    }
  }
  gem(0x34415b, [0, -.73, 0], [.54, .5, .5]);
  gem(sparkle, [0, -1.12, 0], [.082, .18, .085], undefined, true);
  for (const [x, y, z, s] of [[-.98, -.98, .12, .09], [.79, -1, .08, .055], [1.16, -.65, -.3, .115]]) {
    gem(edge, [x, y, z], [s, s * 1.55, s], [.3, .1, .3]);
  }
}

function windmill({ tier, box, pine, beam, rock }) {
  const roof = 0xbc3931;
  tier(ivory, -.07, 0, 0, .44, .29, 1.49);
  tier(wood, -.07, .62, 0, .43, .42, .09);
  tier(wood, -.07, 1.35, 0, .38, .4, .1);
  tier(roof, -.07, 1.45, 0, .48, .065, .59);
  beam(wood, [-.07, 1.96, 0], [-.07, 2.35, 0], .027);
  box(0xff6544, [.115, 2.22, 0], [.36, .14, .035], [0, .12, -.15]);
  box(wood, [-.07, .24, .396], [.21, .44, .09]);
  box(light, [-.06, .3, .447], [.105, .14, .02], undefined, true);
  for (const x of [-.58, .54]) {
    tier(ivory, x, 0, -.32, .21, .17, x < 0 ? .81 : .6);
    tier(roof, x, x < 0 ? .81 : .6, -.32, .27, 0, .43);
  }
  pine(.74, .12, .96);
  pine(-.8, .23, .76);
  pine(.54, .55, .45, 0x2f935c);
  for (let i = 0; i < 11; i++) {
    rock(i % 2 ? 0xffd855 : 0xfff5c8, [Math.sin(2 * i) * .64, .08, .64 + .14 * Math.cos(i)], [.064, .075, .065]);
  }
  const blades = workshop();
  for (let i = 0; i < 4; i++) {
    const a = i * turn / 4;
    const sail = (c, u, v, z, w, h) => blades.box(c,
      [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), z], [w, h, .043], [0, 0, a]);
    sail(wood, 0, .49, 0, .064, 1.06);
    sail(0xfff5ca, .129, .666, -.01, .225, .64);
    sail(0xe67440, .124, .92, .015, .21, .066);
    for (const v of [.38, .64, .975]) sail(wood, .112, v, .022, .27, .026);
  }
  blades.beam(wood, [0, 0, -.2], [0, 0, .09], .135);
  blades.gem(gold, [0, 0, .1], [.11, .11, .085]);
  const rotor = blades.finish();
  rotor.name = 'sails';
  rotor.position.set(-.07, 1.4, .44);
  rotor.rotation.z = -.6;
  return rotor;
}

function peaks({ tier, tree, box, gem }) {
  for (const [x, z, h, w] of [[-.28, -.25, 2.08, .38], [.28, -.48, 1.48, .32], [-.76, .04, 1.07, .24]]) {
    tier(0x96522e, x, 0, z, w * 1.25, w, h, 5, .24);
    tier(0xd88c33, x, h * .25, z, w, w * 1.07, h * .76, 5, .24);
    tier(0x864532, x, h, z, w * 1.25, w * 1.17, .13, 5);
    tier(0xffcc59, x, h + .13, z, w * 1.2, w, .06, 5);
    box(light, [x, h * .62, z + w * .92], [.052, h * .58, .08], undefined, true);
    gem(gold, [x, h * .86, z + w], [.125, .16, .06], undefined, true);
  }
  tree(-.56, .5, .83, 0xff8120, 0xffcc28);
  tree(.72, -.11, 1.12, 0xdb5122, 0xff8b27);
  const x = .28, z = .43;
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    box(0xb63921, [x + .23 * i, .38, z + .2 * j], [.076, .7, .076]);
  }
  for (const y of [.6, .9]) {
    tier(0x183c46, x, y, z, y < .8 ? .61 : .46, .11, .26, 4, Math.PI / 4);
    tier(gold, x, y - .055, z, y < .8 ? .62 : .47, y < .8 ? .62 : .47, .05, 4, Math.PI / 4);
  }
  gem(light, [x, .47, z], [.1, .19, .1], undefined, true);
  gem(gold, [x, 1.19, z], [.055, .18, .055]);
}

function storm({ box, rock, beam, tree, gem }) {
  const red = 0xed4944;
  for (const s of [-1, 1]) {
    beam(red, [s * .51, 0, .24], [s * .43, 1.21, .24], .091);
    box(0x38253e, [s * .5, .16, .24], [.21, .28, .21]);
    box(0x362943, [s * .79, 1.35, .24], [.43, .12, .26], [0, 0, s * .24]);
  }
  for (const y of [.9, 1.17]) box(red, [0, y, .24], [y > 1 ? 1.82 : 1.44, .119, .16]);
  box(0x32273f, [0, 1.29, .24], [1.43, .145, .26]);
  box(gold, [0, 1.03, .335], [.21, .31, .04]);
  tree(-.73, -.27, 1.2, 0xc150a9, 0xff9cdb);
  tree(.69, -.12, .84, 0x9e53bb, 0xef8ddd);
  for (let i = 0; i < 6; i++) {
    const x = Math.sin(i * 4) * .64;
    rock([0xa97ae8, 0x8251bf, 0xc792ff][i % 3], [x, 1.89 + .19 * Math.sin(i), -.04 - .23 * Math.cos(i)], [.54, .33, .37]);
  }
  const bolt = [[.36, 2.3, .47], [-.09, 1.73, .47], [.18, 1.73, .47], [-.2, 1.16, .47]];
  for (let i = 1; i < bolt.length; i++) beam(0xfde6ff, bolt[i - 1], bolt[i], .085, true, i === 3 ? .008 : .07);
  gem(0xf0c1ff, [0, .47, .28], [.12, .26, .14], undefined, true);
}

function forest({ beam, rock, tier, gem, tree }) {
  const trunk = 0x875131;
  beam(trunk, [-.1, 0, 0], [.12, 1.54, 0], .34, false, .14);
  for (let i = 0; i < 8; i++) {
    const x = Math.sin(i * 2.4), z = Math.cos(i * 2.4), y = .78 + i * .14;
    beam(trunk, [0, .45, 0], [.72 * x, .03, .7 * z], .2, false, .03);
    beam(trunk, [0, y - .56, 0], [.68 * x, y, .6 * z], .118, false, .055);
    rock(i % 2 ? 0x139669 : 0x56ba39, [.66 * x, y, .58 * z], [.55, .27, .49]);
    rock(i % 2 ? 0x62ce59 : 0xbadb47, [.67 * x, y + .14, .56 * z], [.42, .21, .39]);
    beam(0x42844c, [.72 * x, y, .71 * z], [.75 * x, y - .39, .74 * z], .018);
    gem(light, [.75 * x, y - .39, .74 * z], [.042, .09, .045], undefined, true);
  }
  rock(0x289a58, [0, 1.88, 0], [.89, .42, .71]);
  rock(0x95dd43, [-.05, 2.04, 0], [.74, .38, .59]);
  tree(-.75, .33, .63, 0x1f9770, 0x93de4e);
  tier(ivory, .16, 0, .62, .23, .23, .43);
  tier(0x058483, .16, .42, .62, .34, .055, .33);
  tier(gold, .16, .41, .62, .36, .34, .057);
  gem(gold, [.16, .78, .62], [.075, .2, .075]);
}

function fountain({ piece, tier, box, gem, beam }) {
  const water = 0x53dcff, blue = 0x21509a;
  piece(new T.TorusGeometry(.89, .065, 6, 36), gold, [0, 1.23, -.36]);
  for (let i = 0; i < 12; i++) {
    const a = turn * i / 12;
    box(gold, [-.93 * Math.sin(a), 1.23 + .93 * Math.cos(a), -.36], [.13, .25, .14], [0, 0, a]);
  }
  tier(ivory, 0, .02, 0, .91, .94, .18, 12);
  tier(water, 0, .21, 0, .89, .89, .04, 12, 0, true);
  tier(blue, 0, .22, 0, .26, .12, 1.04);
  for (const y of [.73, 1.25]) {
    const w = y > 1 ? .34 : .61;
    tier(ivory, 0, y - .24, 0, .1, w, .23);
    tier(gold, 0, y - .04, 0, w, w, .073);
    tier(water, 0, y + .03, 0, w * .96, w * .96, .059, 8, 0, true);
    for (let i = 0; i < 6; i++) {
      const angle = turn * i / 6 + .25;
      const point = (d, h) => [Math.sin(angle) * d, h, Math.cos(angle) * d];
      beam(water, point(w * .87, y + .065), point(w + .066, y - .02), .04, true);
      beam(water, point(w + .066, y - .02), point(w + .11, y - .51), .04, true, .027);
    }
  }
  gem(0x37baff, [0, 1.81, 0], [.23, .44, .23]);
  gem(0x9efaff, [0, 1.92, .115], [.11, .24, .095], undefined, true);
  for (const s of [-1, 1]) {
    tier(ivory, s * .85, 0, -.09, .17, .14, .88);
    tier(blue, s * .85, .86, -.09, .22, 0, .49);
    gem(light, [s * .85, 1.38, -.09], [.05, .12, .05], undefined, true);
  }
}

function volcano({ tier, rock, beam, gem }) {
  const lava = 0xff7624, black = 0x4f3440;
  tier(black, 0, 0, -.12, 1.035, .41, 1.36, 9);
  tier(0xb52f23, 0, 1.31, -.12, .48, .51, .12, 9);
  tier(lava, 0, 1.43, -.12, .5, .41, .09, 9, 0, true);
  for (let i = 0; i < 9; i++) {
    const a = i * turn / 9;
    const pos = (r, y, offset = 0) => [r * Math.sin(a + offset), y, r * Math.cos(a + offset) - .12];
    rock(i % 2 ? 0xaa3829 : 0x663944, pos(.86, .31), [.23, .41, .21], [.13, a, .16]);
    const bend = pos(.78, .75, .15);
    beam(lava, pos(.465, 1.49), bend, .067, true);
    beam(i % 2 ? 0xff4d15 : 0xffb338, bend, pos(1.06, .06), .072, true, .11);
    gem(i % 2 ? 0xffae1f : 0xff5a13, pos(.28, 1.61), [.14, .34 + i * .028, .15], [.51, a, .12], true);
    gem(gold, pos(.48 + i * .032, 1.79 + .24 * Math.sin(i * 4)), [.043, .092, .058], [0, a, .43], true);
  }
  gem(0xffdc65, [0, 1.86, -.12], [.25, .69, .22], [0, 0, -.18], true);
  gem(light, [.11, 1.84, .12], [.09, .38, .09], [0, 0, .36], true);
}

function moonrise({ piece, tier, gem, pine, box }) {
  const shape = new T.Shape();
  shape.moveTo(.1, .92);
  shape.bezierCurveTo(-1.34, .8, -.85, -1.48, .6, -.64);
  shape.bezierCurveTo(-.31, -.77, -.66, .44, .1, .92);
  piece(new T.ExtrudeGeometry(shape, { depth: .12, bevelThickness: .035, bevelSize: .032, bevelSegments: 1 }),
    0xc2faff, [-.18, 1.58, -.25], undefined, [0, 0, -.18], true);
  tier(0x464589, .26, 0, .22, .275, .145, 1.12);
  tier(0x9888d6, .26, .98, .22, .22, .29, .105);
  tier(light, .26, 1.09, .22, .16, .16, .31, 6, 0, true);
  tier(0x394675, .26, 1.4, .22, .275, 0, .31);
  for (let i = 0; i < 3; i++) box(0x98eeff, [.26, .31 + i * .21, .43 - i * .022], [.062, .121, .07], undefined, true);
  for (const [x, z, h] of [[-.55, .45, .87], [-.17, .62, .57], [.74, -.21, 1.01], [.78, .28, .66]]) {
    pine(x, z, h, 0x234670, true);
  }
  for (const [x, y, s] of [[-.09, 1.66, .16], [.58, 2.04, .09], [-.39, 1.33, .05]]) {
    gem(light, [x, y, 0], [s * .36, s * 1.54, s * .4], undefined, true);
    gem(light, [x, y, 0], [s, s * .26, s * .4], undefined, true);
  }
}

function palace({ tier, gem, box, pine }) {
  for (const [x, z, h, w] of [[0, -.34, 1.72, .34], [-.59, -.18, 1.03, .23], [.59, -.18, 1.03, .23], [0, .32, .81, .29]]) {
    tier(0xdeefff, x, 0, z, w * 1.21, w, h, 8);
    tier(0x819fd6, x, h - .22, z, w * 1.04, w * 1.21, .18);
    tier(gold, x, h - .05, z, w * 1.25, w * 1.25, .06);
    tier(0x3f71c3, x, h, z, w * 1.23, w * .81, w * .87);
    tier(0x69aafb, x, h + w * .87, z, w * .81, 0, w * 1.23);
    gem(0xffda6c, [x, h + w * 2.1, z], [.055, .18, .055], undefined, true);
    for (const side of [-1, 1]) {
      box(0x335591, [x + side * w * .37, h - .49, z + w], [.075, .25, .054]);
      box(light, [x + side * w * .37, h - .49, z + w + .03], [.04, .18, .023], undefined, true);
    }
  }
  for (const s of [-1, 1]) {
    pine(s * .56, .5, .79, 0x2c6084, true);
    for (let i = 0; i < 3; i++) {
      gem(0x85dfff, [s * (.85 + i * .07), .25, .07 + i * .14], [.123, .72 - .15 * i, .18], [.18, .2, -s * .33]);
    }
  }
}

const builders = { mondstadt: windmill, liyue: peaks, inazuma: storm, sumeru: forest,
  fontaine: fountain, natlan: volcano, 'nod-krai': moonrise, snezhnaya: palace };

export function miniature(id) {
  if (!Object.hasOwn(builders, id)) throw new Error('未知地区 ' + id);
  const kit = workshop();
  island(kit, palette[id]);
  const movingPart = builders[id](kit);
  const group = kit.finish();
  if (movingPart) group.add(movingPart);
  group.name = id;
  group.userData.color = '#' + palette[id][2].toString(16).padStart(6, '0');
  return group;
}
