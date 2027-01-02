/* What can be checked of the lists without asking anybody: node --test lists.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Squares, table, things, shapes, sheet, grid, mercator, swiss, spot, middle, simple, named, latin, num, year, X, Y, west, south, N, LISTS, FIRE, within } from './lists.mjs';

const near = (a, b, d, say) => assert.ok(Math.abs(a - b) < d, `${say || ''} ${a} is not ${b}`);
test('names and numbers as towns write them', () => {
  assert.equal(named('Oak, Bur'), 'Bur oak'); assert.equal(named('Maple: Norway'), 'Norway maple'); assert.equal(named('  LINDEN '), 'Linden'); assert.equal(named('NULL'), ''); assert.equal(named('Févier Skyline'), 'Févier Skyline'); assert.equal(named('クスノキ'), 'クスノキ');
  assert.equal(latin('GINKGO BILOBA'), 'Ginkgo biloba'); assert.equal(latin('Quercus sp.'), 'Quercus'); assert.equal(latin('-'), ''); assert.equal(num('12,50 m'), 12.5); assert.equal(num(''), 0); assert.equal(num('-3'), -3);
  assert.equal(year('2004-06-10T00:00:00'), 2004); assert.equal(year(1919), 1919); assert.equal(year('20190'), 0); assert.equal(year('0'), 0); assert.equal(year('2999'), 0);
});
test('a table: separators, quotes, a mark at the front, lines that end either way, a line break inside a cell', () => {
  const rows = s => { const o = []; table(s, r => o.push([r('a'), r('b')])); return o; };
  assert.deepEqual(rows('a,b\n1,2\n3,4'), [['1', '2'], ['3', '4']]); assert.deepEqual(rows('\ufeffa;b\r\n1;2,5\r\n'), [['1', '2,5']]); assert.deepEqual(rows('a,b\n"x, ""y""\nz",2\n,\n'), [['x, "y"\nz', '2'], ['', '']]); assert.deepEqual(rows('a\tb\n1\t\n'), [['1', '']]); assert.deepEqual(rows('"a","b"\n"1",'), [['1', '']]);
  assert.throws(() => table('a,b\n1,2', r => r('c')), /no column “c”/);
});
test('things between tags, and a sheet of Excel', async () => {
  const o = []; things('<D><Tree><K>榕樹</K><H>16</H></Tree><Tree><K>a &amp; b</K></Tree></D>', 'Tree', r => o.push([r('K'), r('H')])); assert.deepEqual(o, [['榕樹', '16'], ['a & b', '']]); const g = []; things('<gml:featureMember> <k:A gml:id="1"> <gml:Point> <gml:pos>22.5 60.4</gml:pos> </gml:Point> <k:suku>kuusi</k:suku></k:A> </gml:featureMember>', 'gml:featureMember', r => g.push([r('gml:pos'), r('k:suku'), r('k:pituus')])); assert.deepEqual(g, [['22.5 60.4', 'kuusi', '']]);
  const d = mkdtempSync('/tmp/x-'); mkdirSync(d + '/xl/worksheets', { recursive: true }); writeFileSync(d + '/xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Rodzaj &#322;a</t></is></c><c r="B1" t="s"><v>0</v></c></row><row r="2"><c r="A2" s="2" t="inlineStr"><is><t>Cis</t></is></c><c r="B2" s="3" t="n"><v>3.5</v></c></row><row r="3"><c r="B3" t="n"><v>4</v></c></row></sheetData></worksheet>'); writeFileSync(d + '/xl/sharedStrings.xml', '<sst><si><t>Wysoko</t><t>ść</t></si></sst>');
  execFileSync('zip', ['-q', '-r', 'a.xlsx', 'xl'], { cwd: d }); const q = []; await sheet(readFileSync(d + '/a.xlsx'), r => q.push([r('Rodzaj ła'), r('Wysokość')])); assert.deepEqual(q, [['Cis', '3.5'], ['', '4']]);
});
test('metres of a grid become degrees', () => {
  /* Place d’Armes in Montréal, which the city gives both ways; a tree in Taipei; the web’s own map */
  const [a, b] = grid({ lon0: -73.5, k: 0.9999, E0: 304800 })(287967.933, 5043937.611); near(a, 45.535151, 1e-5, 'north'); near(b, -73.715515, 1e-5, 'east');
  const [c, d] = grid({ lon0: 121, k: 0.9999, E0: 250000 })(302404.92, 2777358.41); near(c, 25.1032, 2e-3, 'Shilin'); near(d, 121.5196, 2e-3, 'Shilin'); const [e, f] = mercator(15427858.1887, -4150952.5408); near(e, -34.9, 0.02); near(f, 138.59, 0.01);
  /* a grid that counts from a latitude of its own: Ireland’s, whose zero lies at 53.5 north, 8 west */ const ire = grid({ lon0: -8, lat0: 53.5, k: 0.99982, E0: 600000, N0: 750000 }); near(ire(600000, 750000)[0], 53.5, 1e-7); near(ire(600000, 750000)[1], -8, 1e-7); const [g, h] = ire(715830, 734697); near(g, 53.3498, 2e-4, 'the Spire in Dublin'); near(h, -6.2603, 3e-4, 'the Spire in Dublin');
});
test('the metres of Switzerland, and a point as a GeoPackage writes it', () => {
  const [a, b] = swiss(2600000, 1200000); near(a, 46.95108, 2e-5, 'the old observatory of Bern, where the grid begins'); near(b, 7.43864, 2e-5, 'Bern'); const [c, d] = swiss(2500128.5, 1117907.9); near(c, 46.2055, 2e-3, 'Geneva'); near(d, 6.146, 3e-3, 'Geneva');
  const point = (flags, rim, big) => { const g = Buffer.alloc(8 + rim + 21); g.write('GP', 0, 'latin1'); g[3] = flags; const at = 8 + rim; g[at] = big ? 0 : 1; if (big) { g.writeUInt32BE(1, at + 1); g.writeDoubleBE(-71.25, at + 5); g.writeDoubleBE(46.8, at + 13); } else { g.writeUInt32LE(1, at + 1); g.writeDoubleLE(-71.25, at + 5); g.writeDoubleLE(46.8, at + 13); } return new Uint8Array(g); }; assert.deepEqual(spot(point(1, 0)), [-71.25, 46.8]); assert.deepEqual(spot(point(3, 32)), [-71.25, 46.8]); assert.deepEqual(spot(point(0, 0, true)), [-71.25, 46.8]); const z = Buffer.from(point(1, 0)); z.writeUInt32LE(1001, 9); assert.deepEqual(spot(z), [-71.25, 46.8], 'with a height'); const m = Buffer.concat([z.subarray(0, 8), Buffer.from([1, 4, 0, 0, 0, 1, 0, 0, 0]), z.subarray(8)]); assert.deepEqual(spot(m), [-71.25, 46.8], 'a list of one'); assert.throws(() => spot(new Uint8Array(40)), /no GeoPackage/); z.writeUInt32LE(3, 9); assert.throws(() => spot(z), /no point/);
});
test('a spot within an outline, also where its middle lies outside; and the grid of Latvia', () => {
  const m = middle([[0, 0], [10, 0], [10, 4], [0, 4]]); near(m[0], 5, 1e-9); near(m[1], 2, 1e-9); const shoe = [[0, 0], [30, 0], [30, 30], [20, 30], [20, 10], [10, 10], [10, 30], [0, 30]], [x, z] = middle(shoe); assert.ok(within(shoe, x, z), `${x} ${z}`); assert.deepEqual(middle([[3, 4], [3, 4], [3, 4]]), [3, 4]);
  const [la, lo] = grid({ lon0: 24, N0: -6000000 })(506350, 312000); near(la, 56.9515, 1e-3, 'the Freedom Monument in Riga stands at this height'); near(lo, 24.1044, 1e-3, 'Riga'); assert.equal(grid({ lon0: 24, N0: -6000000 })(500000, 300000)[1], 24); });
test('outlines with their columns', () => {
  const ring = [[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]], body = Buffer.alloc(44 + 4 + 80); body.writeInt32LE(5, 0); body.writeInt32LE(1, 36); body.writeInt32LE(5, 40); ring.forEach((c, i) => { body.writeDoubleLE(c[0], 48 + i * 16); body.writeDoubleLE(c[1], 56 + i * 16); }); const rec = Buffer.alloc(8); rec.writeInt32BE(1, 0); rec.writeInt32BE(body.length / 2, 4); const shp = Buffer.concat([Buffer.alloc(100), rec, body]);
  const dbf = Buffer.alloc(32 + 32 + 1 + 1 + 6); dbf.writeUInt32LE(1, 4); dbf.writeUInt16LE(65, 8); dbf.writeUInt16LE(7, 10); dbf.write('ANNEE_CONS', 32, 'latin1'); dbf[48] = 6; dbf[64] = 13; dbf.write('   1953', 65, 'latin1'); const o = []; shapes(shp, dbf, (r, k) => o.push([r[0].length, k('ANNEE_CONS')])); assert.deepEqual(o, [[5, '1953']]);
  const pt = Buffer.alloc(20); pt.writeInt32LE(1, 0); pt.writeDoubleLE(3, 4); pt.writeDoubleLE(4, 12); const r2 = Buffer.alloc(8); r2.writeInt32BE(1, 0); r2.writeInt32BE(10, 4); const p = []; shapes(Buffer.concat([Buffer.alloc(100), r2, pt]), dbf, (r, k) => p.push([r, k('ANNEE_CONS')])); assert.deepEqual(p, [[[[[3, 4]]], '1953']]); assert.throws(() => shapes(shp, dbf, (r, k) => k('X')), /only ANNEE_CONS/);
  const line = [[45.5, -73.6], [45.5, -73.5999], [45.5, -73.5998], [45.5001, -73.5998], [45.5001, -73.6], [45.5, -73.6]]; assert.equal(simple(line).length, 4, 'a corner on a straight line goes');
});
test('squares: where a tree stands comes back to ten centimetres; a lot stands in every square it touches', () => {
  const s = new Squares(); assert.ok(s.tree({ la: 45.535151, lo: -73.715515, latin: 'Tilia', name: 'Linden', h: 12.34, g: 1.2, y: 2004 })); assert.ok(s.tree({ la: 45.5352, lo: -73.7155, latin: 'Tilia', name: 'Linden' })); assert.ok(!s.tree({ la: NaN, lo: 3 })); assert.ok(!s.tree({ la: 0, lo: 0 }), 'nowhere');
  const [[k, q]] = s.files(), x = Math.floor(k / N), y = k % N; assert.deepEqual([x, y], [X(-73.715515), Y(45.535151)]); assert.deepEqual(q.k, [['Tilia', 'Linden']]); assert.equal(q.t.length, 12); near(south(y) + q.t[0] / 1e6, 45.535151, 1e-6); near(west(x) + q.t[1] / 1e6, -73.715515, 1e-6); assert.deepEqual(q.t.slice(2, 6), [0, 123, 120, 2004]); assert.deepEqual(q.t.slice(8), [0, 0, 0, 0]);
  const h = new Squares(), e = west(X(-73.6) + 1); assert.ok(h.lot([[45.5, e - 0.0001], [45.5, e + 0.0001], [45.5001, e + 0.0001], [45.5001, e - 0.0001]], 1900)); assert.equal(h.t.size, 2); assert.equal(h.n, 1); const f = h.files()[0][1].s[0]; assert.equal(f.length, 9); assert.ok(h.house(45.5, -73.6, 1900)); assert.ok(!h.house(45.5, -73.6, 0));
});
test('names in Latin for three towns', async () => { const { JAPANESE, CHINESE, FINNISH } = await import('./names.mjs'); assert.equal(JAPANESE.get('ケヤキ'), 'Zelkova serrata'); assert.equal(CHINESE.get('榕樹'), 'Ficus microcarpa'); assert.equal(FINNISH.get('kuusi'), 'Picea'); for (const m of [JAPANESE, CHINESE, FINNISH]) for (const [k, v] of m) assert.match(v, /^[A-Z][a-z]+(?: × [a-z]+| [a-z]+)?$/, k + ' ' + v); });
test('the fire of 1906', () => { assert.ok(within(FIRE, 37.7879, -122.4075), 'Union Square'); assert.ok(!within(FIRE, 37.7764, -122.4327), 'Alamo Square'); assert.ok(!within(FIRE, 37.7599, -122.4268), 'Mission Dolores Park'); });
test('every list says whose it is and under which licence, and none has a name that is no folder', () => { const ids = new Set(); for (const L of LISTS) { assert.match(L.id, /^[a-z]+$/); assert.ok(!ids.has(L.id)); ids.add(L.id); assert.ok(['trees', 'years'].includes(L.what)); for (const k of ['name', 'by', 'licence']) assert.ok(L[k], L.id + ' ' + k); assert.match(L.page, /^https:\/\//); assert.ok(L.least > 0); } });
