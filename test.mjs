/* What can be checked without asking anybody: node --test test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cell, nameOf, shapeOf, tilesOf, Gathering, lineOf, indexOf, QUESTIONS, Z } from './gather.mjs';

test('a cell of the table is read as it was meant', () => {
  assert.equal(cell('<https://www.openstreetmap.org/way/12>'), 'https://www.openstreetmap.org/way/12');
  assert.equal(cell('"0;1"'), '0;1');
  assert.equal(cell('"a \\"b\\" \\\\ c\\nd"'), 'a "b" \\ c d');
  assert.equal(cell(''), ''); assert.equal(cell(undefined), '');
  assert.equal(cell('POINT(1 2)'), 'POINT(1 2)');
  assert.deepEqual(nameOf('https://www.openstreetmap.org/relation/7'), ['r', 7]); assert.equal(nameOf('https://example.org/way/7'), null);
});
test('shapes: a point, a line, an area with a hole, an area in two pieces', () => {
  assert.deepEqual(shapeOf('POINT(14.39 50.1)'), { point: true, lines: [[[501000000, 143900000]]] });
  assert.equal(shapeOf('LINESTRING(1 2,3 4)').lines[0].length, 2);
  const p = shapeOf('POLYGON((0 0,1 0,1 1,0 0),(0.2 0.2,0.3 0.2,0.3 0.3,0.2 0.2))'); assert.equal(p.lines.length, 1); assert.ok(p.area);
  const m = shapeOf('MULTIPOLYGON(((0 0,1 0,1 1,0 0),(0.2 0.2,0.3 0.2,0.3 0.3,0.2 0.2)),((5 5,6 5,6 6,5 5)))'); assert.equal(m.lines.length, 2); assert.deepEqual(m.lines[1][0], [50000000, 50000000]);
  assert.equal(shapeOf('LINESTRING(1 99,3 4)'), null); assert.equal(shapeOf(''), null); assert.equal(shapeOf('POLYGON((0 0,1 0,0 0))'), null);
});
const W = n => 'https://www.openstreetmap.org/way/' + n, node = n => 'https://www.openstreetmap.org/node/' + n;
const box = (lat, lon, d) => `POLYGON((${lon} ${lat},${lon + d} ${lat},${lon + d} ${lat + d},${lon} ${lat + d},${lon} ${lat}))`;
test('rooms stand in every square they touch; doors and stairs only where rooms are; names by themselves', () => {
  const G = new Gathering();
  assert.ok(G.take('room', { o: W(1), indoor: 'room', level: '0', name: 'Hall', ref: '', w: box(50.1, 14.39, 0.0002) }));
  assert.ok(!G.take('room', { o: node(5), indoor: 'room', w: 'POINT(14.39 50.1)' }), 'a room that is a mere point');
  assert.ok(G.take('steps', { o: W(1), highway: 'steps', level: '0;1', w: box(50.1, 14.39, 0.0002) }), 'the same way once more: its tags are joined');
  assert.ok(G.take('door', { o: node(2), door: 'hinged', w: 'POINT(14.3901 50.1)' })); assert.ok(!G.take('door', { o: node(3), door: 'yes', w: 'POINT(14.5 50.1)' }), 'a door far from any room');
  assert.ok(G.take('steps', { o: W(4), highway: 'steps', level: '0;1', w: 'LINESTRING(20 40,20.0001 40)' }));
  assert.ok(G.take('house', { o: W(1), name: 'House', building: 'yes', wikipedia: 'cs:House', w: box(50.1, 14.39, 0.0004) }));
  const T = G.tiles(), l = [...T.values()][0]; assert.equal(T.size, 1); assert.equal(l.length, 3);
  const [t, id, tags, g] = lineOf(l[0]); assert.deepEqual([t, id], ['w', 1]); assert.deepEqual(tags, { indoor: 'room', level: '0', name: 'Hall', highway: 'steps' });
  assert.deepEqual(g.slice(0, 4), [501000000, 143900000, 0, 2000]); assert.equal(g.length, 10);
  const h = l.find(e => e.named); assert.deepEqual(lineOf(h)[3], [501000000, 143900000, 501004000, 143904000]); assert.equal(lineOf(h)[2].wikipedia, '1');
});
test('the index can be read back', () => { const keys = [5, 900, 901, 32768 * 20000 + 3], s = indexOf(new Set([901, 5, 32768 * 20000 + 3, 900])); let k = 0; assert.deepEqual(s.split(',').map(d => (k += parseInt(d, 36))), keys); assert.equal(Z, 15); });
test('a thing as large as a country is no house', () => { assert.equal(tilesOf([0, 0, 100000000, 100000000]).length, 0); });
test('every question names its columns', () => { for (const [k, q] of Object.entries(QUESTIONS)) assert.match(q(v => 'SELECT ?o ?w WHERE { "' + v + '" }'), /^SELECT (DISTINCT )?\?o .*\?w WHERE/, k); });
