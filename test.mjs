/* What can be checked without asking anybody: node --test test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { shapeOf, tilesOf, Gathering, lineOf, indexOf, WORLD, THERE, PROBE, Z } from './gather.mjs';

test('shapes: a point, a line, a line that ends where it began, an area with a hole, an area in two pieces', () => {
  assert.deepEqual(shapeOf('POINT(14.39 50.1)'), { point: true, lines: [[[501000000, 143900000]]] });
  assert.equal(shapeOf('LINESTRING(1 2,3 4)').lines[0].length, 2); assert.ok(!shapeOf('LINESTRING(1 2,3 4)').area);
  const r = shapeOf('MULTILINESTRING((0 0,1 0,1 1,0 0))'); assert.ok(r.area); assert.equal(r.lines[0].length, 4);
  assert.ok(!shapeOf('MULTILINESTRING((0 0,1 0,1 1,0 0),(2 2,3 3))').area); assert.ok(!shapeOf('MULTILINESTRING((0 0,1 0,1 1))').area);
  const p = shapeOf('POLYGON((0 0,1 0,1 1,0 0),(0.2 0.2,0.3 0.2,0.3 0.3,0.2 0.2))'); assert.equal(p.lines.length, 1); assert.ok(p.area);
  const m = shapeOf('MULTIPOLYGON(((0 0,1 0,1 1,0 0),(0.2 0.2,0.3 0.2,0.3 0.3,0.2 0.2)),((5 5,6 5,6 6,5 5)))'); assert.equal(m.lines.length, 2); assert.deepEqual(m.lines[1][0], [50000000, 50000000]);
  assert.equal(shapeOf('LINESTRING(1 99,3 4)'), null); assert.equal(shapeOf(''), null); assert.equal(shapeOf('POLYGON((0 0,1 0,0 0))'), null);
});
const ring = (lat, lon, d) => `${lon} ${lat},${lon + d} ${lat},${lon + d} ${lat + d},${lon} ${lat + d},${lon} ${lat}`, box = (...a) => `MULTILINESTRING((${ring(...a)}))`;
test('rooms stand in every square they touch; doors, stairs and names only where rooms are', () => {
  const G = new Gathering();
  assert.ok(G.take('room', { t: 'W', i: 1, indoor: 'room', level: '0', name: 'Hall', ref: null, w: box(50.1, 14.39, 0.0002) }));
  assert.ok(!G.take('room', { t: 'N', i: 5, indoor: 'room', w: 'POINT(14.39 50.1)' }), 'a room that is a mere point'); assert.ok(!G.take('room', { t: 'X', i: 5, w: 'POINT(1 1)' })); assert.ok(!G.take('room', { t: 'W', i: 'drop', w: box(1, 1, 1) }));
  assert.ok(G.take('steps', { t: 'W', i: 1, highway: 'steps', level: '0;1', w: box(50.1, 14.39, 0.0002) }), 'the same way once more: its tags are joined');
  assert.ok(G.take('node', { t: 'N', i: 2, door: 'hinged', name: 'Main door', w: 'POINT(14.3901 50.1)' })); assert.ok(!G.take('node', { t: 'N', i: 3, door: 'yes', w: 'POINT(14.5 50.1)' }), 'a door far from any room');
  assert.ok(G.take('node', { t: 'N', i: 8, door: null, entrance: null, name: 'Museum of Doors', tourism: 'museum', w: 'POINT(14.3901 50.1001)' }));
  assert.ok(G.take('steps', { t: 'W', i: 4, highway: 'steps', level: '0;1', w: 'LINESTRING(20 40,20.0001 40)' }));
  assert.ok(G.take('house', { t: 'W', i: 1, name: 'House', building: 'yes', wikipedia: 'cs:House', x0: 14.39, y0: 50.1, x1: 14.3904, y1: 50.1004 }));
  assert.ok(!G.take('house', { t: 'W', i: 77, name: 'Elsewhere', building: 'yes', x0: 14.4, y0: 50.1, x1: 14.4004, y1: 50.1004 }), 'a house with nothing mapped inside'); assert.ok(!G.take('house', { t: 'W', i: 78, name: 'No box' }));
  const T = G.tiles(), l = [...T.values()][0]; assert.equal(T.size, 1); assert.equal(l.length, 4);
  const [t, id, tags, g] = lineOf(l[0]); assert.deepEqual([t, id], ['w', 1]); assert.deepEqual(tags, { indoor: 'room', level: '0', name: 'Hall', highway: 'steps' });
  assert.deepEqual(g.slice(0, 4), [501000000, 143900000, 0, 2000]); assert.equal(g.length, 10);
  const h = l.find(e => e.named && e.t === 'w'); assert.deepEqual(lineOf(h)[3], [501000000, 143900000, 501004000, 143904000]); assert.equal(lineOf(h)[2].wikipedia, '1');
  const d = l.find(e => e.n === 2); assert.deepEqual(lineOf(d), ['n', 2, { door: 'hinged' }, [501000000, 143901000]]); const m = l.find(e => e.n === 8); assert.deepEqual(lineOf(m), ['n', 8, { name: 'Museum of Doors', tourism: 'museum' }, [501001000, 143901000, 501001000, 143901000]]);
  const b = G.boxes(); assert.equal(b.length, 1); assert.ok(b[0][0] < 50.1 && b[0][0] > 50.099 && b[0][2] > 50.1002 && b[0][2] < 50.101 && b[0][1] < 14.39 && b[0][3] > 14.3902 && b[0][3] < 14.392, b[0].join(' '));
});
test('a room on the edge of a square is asked for in both, and the boxes together hold it', () => { const G = new Gathering(), e = (Math.floor((14.39 / 360 + 0.5) * 32768) / 32768 - 0.5) * 360; G.take('room', { t: 'W', i: 9, indoor: 'room', w: box(50.1, e - 0.0002, 0.0004) }); const b = G.boxes(); assert.equal(b.length, 2); assert.ok(b[0][3] > e && b[1][1] < e); assert.ok(b[0][1] < e - 0.0002 && b[1][3] > e + 0.0002); });
test('the index can be read back', () => { const keys = [5, 900, 901, 32768 * 20000 + 3], s = indexOf(new Set([901, 5, 32768 * 20000 + 3, 900])); let k = 0; assert.deepEqual(s.split(',').map(d => (k += parseInt(d, 36))), keys); assert.equal(Z, 15); });
test('a thing as large as a country is no house', () => { assert.equal(tilesOf([0, 0, 100000000, 100000000]).length, 0); });
test('every question asks for what is read, and none can be bent by what the map says', () => {
  for (const [what, sql] of WORLD) { assert.match(sql, /^SELECT osm_type AS t, osm_id AS i, .*ST_AsText\(geom, 7\) AS w FROM postpass_(line|polygon) WHERE tags @> /, what); assert.ok(!/;/.test(sql)); }
  for (const [what, make] of THERE) { const sql = make([[50.1, 14.39, 50.11, 14.4], [-10, -20, -9, -19]]); assert.match(sql, /geom && ST_MakeEnvelope\(14\.39000,50\.10000,14\.40000,50\.11000,4326\) OR geom && ST_MakeEnvelope\(-20\.00000,-10\.00000,-19\.00000,-9\.00000,4326\)/, what); assert.equal((sql.match(/\(/g) || []).length, (sql.match(/\)/g) || []).length); }
  assert.match(PROBE, /^SELECT count/);
});
