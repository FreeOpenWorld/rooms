/* Rooms: gathers what people have mapped inside houses in OpenStreetMap, all over the world, into small files.

   Open World (https://freeopenworld.github.io/OpenWorld/) lets its visitors walk into every house whose rooms somebody
   has mapped. It used to ask the public Overpass servers about each piece of ground a visitor came near. Those servers
   are run by volunteers for the people who make the map, and ask that pages for everybody do not lean on them. So the
   question is asked here, once a month, for everybody at once, and the answer lies as plain files on GitHub Pages.

   Who is asked: Postpass (https://postpass.geofabrik.de, by Frederik Ramm on the servers of Geofabrik), which answers questions in SQL about the whole of
   OpenStreetMap, a few minutes behind it. It is a gift to everybody, so it is asked one question at a time, with a rest
   after each that is twice as long as the answer took, and once a month:
     1   rooms, areas and corridors, with their outlines, floors and names; inner walls; stairs that name the floors they
         lead to. These are found by their tags, all over the world at once: ten questions
     2   doors and ways in, what the houses are called, and the museums, stations, schools and libraries in them. Of
         these there are millions, so they are asked for only where rooms are: a hundred small boxes to a question
   (Until December 2026 this was written for QLever of the University of Freiburg, which knows the answers as well but
   turns the machines away on which GitHub runs such jobs.)

   What comes out, in the folder `out`:
     index.json          { v, z, at, edited, n, t }: which tiles hold rooms. t is a list of numbers x * 32768 + y,
                         sorted, each written as its distance from the one before it, in base 36, with commas between
     15/<x>/<y>.json     one square of the map (web mercator, level 15): { v, e: [[type, id, tags, shape], ...] }
                         type   w, r or n: a way, a relation or a node of OpenStreetMap
                         tags   only the ones a page needs to build the rooms
                         shape  whole numbers, ten-millionths of a degree. The first pair is a latitude and a
                                longitude, every further pair is the step from the one before it. For the name of a
                                house it is not an outline but the corners of its box: south, west, north, east

   Whatever touches a square stands in its file, so the same room can stand in two. Squares without any room are left
   out, also when they have doors or stairs.

   The data are OpenStreetMap's: (c) OpenStreetMap contributors, under the Open Database Licence 1.0.

   node gather.mjs [folder]      asks, checks and writes. It ends with an error, and writes nothing, if the answer is
                                 much smaller than the last one (last.json): then the files of last month stay up.
   node gather.mjs --probe       asks one small question, to see whether this machine is answered at all                */
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const Z = 15, SERVER = 'https://postpass.geofabrik.de/api/0.2/interpreter';
/* the tags a page needs, for each sort of thing */
const TAGS = { room: ['indoor', 'level', 'repeat_on', 'name', 'ref', 'room', 'shop', 'amenity', 'stairs', 'highway'], wall: ['indoor', 'level', 'repeat_on'], steps: ['highway', 'level', 'incline', 'width', 'conveying'], node: ['door', 'entrance', 'level', 'width', 'name', 'tourism', 'historic', 'wikidata', 'wikipedia'], house: ['name', 'building', 'tourism', 'historic', 'wikidata', 'wikipedia'] };
const cols = what => 'osm_type AS t, osm_id AS i, ' + TAGS[what].map(k => `tags->>'${k}' AS "${k}"`).join(', '), list = l => l.map(v => `'${v}'`).join(', ');
/* a tag with one value is found by the index, a list of values is not: hence "holds this pair" */
const has = (k, v) => `tags @> '{"${k}":"${v}"}'`;
const PLACE = `(tags->>'amenity' IN (${list(['library', 'university', 'college', 'school', 'hospital', 'townhall', 'theatre', 'cinema', 'arts_centre', 'community_centre', 'marketplace', 'courthouse'])}) OR tags->>'shop' IN ('mall', 'department_store') OR tags->>'railway' = 'station' OR tags->>'aeroway' = 'terminal' OR tags->>'tourism' IN ('museum', 'gallery'))`;
/* everywhere at once: [what it is, the question] */
export const WORLD = [
  ...['room', 'area', 'corridor'].flatMap(v => ['polygon', 'line'].map(t => ['room', `SELECT ${cols('room')}, ST_AsText(geom, 7) AS w FROM postpass_${t} WHERE ${has('indoor', v)}`, `${v}, ${t}s`])),
  ...['line', 'polygon'].map(t => ['wall', `SELECT ${cols('wall')}, ST_AsText(geom, 7) AS w FROM postpass_${t} WHERE ${has('indoor', 'wall')}`, `wall, ${t}s`]),
  ...['line', 'polygon'].map(t => ['steps', `SELECT ${cols('steps')}, ST_AsText(geom, 7) AS w FROM postpass_${t} WHERE ${has('highway', 'steps')} AND tags ? 'level'`, `steps, ${t}s`]),
];
/* where rooms are. boxes: [south, west, north, east] in degrees */
const within = boxes => '(' + boxes.map(([a, b, c, d]) => `geom && ST_MakeEnvelope(${b.toFixed(5)},${a.toFixed(5)},${d.toFixed(5)},${c.toFixed(5)},4326)`).join(' OR ') + ')';
export const THERE = [
  ['node', boxes => `SELECT ${cols('node')}, ST_AsText(geom, 7) AS w FROM postpass_point WHERE ${within(boxes)} AND (tags ?| ARRAY['door', 'entrance'] OR (tags ? 'name' AND ${PLACE}))`],
  ['house', boxes => `SELECT ${cols('house')}, ST_XMin(geom) AS x0, ST_YMin(geom) AS y0, ST_XMax(geom) AS x1, ST_YMax(geom) AS y1 FROM postpass_polygon WHERE ${within(boxes)} AND tags ? 'name' AND (tags ? 'building' OR ${PLACE})`],
];

/* ------------------------------------------------------------------ reading the answer */
const TYPES = { N: 'n', W: 'w', R: 'r' };
const E7 = 1e7, inside = (lat, lon) => Math.abs(lat) <= 85.05 && Math.abs(lon) <= 180;
/* a shape in words (WKT) -> its rings or lines as [[lat, lon] in whole numbers]. Of an area only its outer rings. A line
   that ends where it began is an area too: a room is often drawn that way, and the table of lines holds most of them */
const shut = l => l.length > 3 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1];
export function shapeOf(w) {
  const kind = /^\s*(?:SRID=\d+;)?\s*([A-Z]+)/.exec(w); if (!kind) return null;
  const line = t => { const out = []; for (const p of t.split(',')) { const [lon, lat] = p.trim().split(/\s+/).map(Number); if (!isFinite(lat) || !isFinite(lon) || !inside(lat, lon)) return null; out.push([Math.round(lat * E7), Math.round(lon * E7)]); } return out.length ? out : null; };
  const body = w.slice(w.indexOf('('));
  if (kind[1] === 'POINT') { const l = line(body.replace(/[()]/g, '')); return l && { point: true, lines: [l] }; }
  if (kind[1] === 'LINESTRING') { const l = line(body.replace(/[()]/g, '')); return l && l.length > 1 ? { ...(shut(l) ? { area: true } : {}), lines: [l] } : null; }
  if (kind[1] === 'MULTILINESTRING') { const l = [...body.matchAll(/\(([^()]+)\)/g)].map(m => line(m[1])).filter(x => x && x.length > 1); return l.length ? { ...(l.length === 1 && shut(l[0]) ? { area: true } : {}), lines: l } : null; }
  if (kind[1] === 'POLYGON' || kind[1] === 'MULTIPOLYGON') {
    const out = []; let depth = 0, first = false; const deep = kind[1] === 'POLYGON' ? 2 : 3;
    for (let i = 0; i < body.length; i++) { const c = body[i]; if (c === '(') { depth++; if (depth === deep - 1) first = true; if (depth === deep) { const e = body.indexOf(')', i); if (first) { const l = line(body.slice(i + 1, e)); if (l && l.length > 3) out.push(l); first = false; } i = e; depth--; } } else if (c === ')') depth--; }
    return out.length ? { area: true, lines: out } : null;
  }
  return null;
}
const boxOf = lines => { let a = 1e10, b = 1e10, c = -1e10, d = -1e10; for (const l of lines) for (const [la, lo] of l) { if (la < a) a = la; if (la > c) c = la; if (lo < b) b = lo; if (lo > d) d = lo; } return [a, b, c, d]; };
const steps = l => { const out = [l[0][0], l[0][1]]; for (let i = 1; i < l.length; i++) out.push(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return out; };
const sizeOf = l => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += (l[j][1] - l[i][1]) * (l[j][0] + l[i][0]); return Math.abs(s); };

/* ------------------------------------------------------------------ squares of the map */
const N = 2 ** Z, X = lon => Math.min(N - 1, Math.max(0, Math.floor((lon / 360 + 0.5) * N))), Y = lat => { const s = Math.sin((lat * Math.PI) / 180); return Math.min(N - 1, Math.max(0, Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N))); };
const lonOf = x => (x / N - 0.5) * 360, latOf = y => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI;
export const tilesOf = ([a, b, c, d]) => { const out = [], x0 = X(b / E7), x1 = X(d / E7), y0 = Y(c / E7), y1 = Y(a / E7); if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) return out; /* whatever is that large is no house */ for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(x * N + y); return out; };
/* which ground lies close to a room: a net of some fifty metres */
const NET = 5000, knot = (la, lo) => Math.floor(la / NET) * 1e6 + Math.floor((lo + 1.8e9) / NET);

/* ------------------------------------------------------------------ putting it together */
export class Gathering {
  constructor() { this.els = new Map(); this.close = new Set(); this.counts = {}; }
  /* one line of an answer. what: which question it belongs to */
  take(what, row) {
    const t = TYPES[row.t], n = +row.i; if (!t || !Number.isSafeInteger(n) || n <= 0) return false; const key = t + n, tags = {};
    for (const k in row) if (!/^(?:t|i|w|x0|y0|x1|y1)$/.test(k) && row[k] !== null && row[k] !== undefined && row[k] !== '') { const v = String(row[k]).replace(/\s+/g, ' '); tags[k] = v.length > 120 ? v.slice(0, 119) + '…' : v; }
    if (what === 'house') { const box = [row.y0, row.x0, row.y1, row.x1].map(v => Math.round(v * E7)); if (box.some(v => !isFinite(v)) || !inside(row.y0, row.x0) || !inside(row.y1, row.x1) || !this.touches(box)) return false; return this.name(key, t, n, tags, box); }
    const s = shapeOf(String(row.w || '')); if (!s) return false;
    if (what === 'node') { if (!s.point) return false; const [la, lo] = s.lines[0][0]; let there = false; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (this.close.has(knot(la + a * NET, lo + b * NET))) there = true; if (!there) return false; if (!tags.door && !tags.entrance) return this.name(key, t, n, tags, [la, lo, la, lo]); for (const k of ['name', 'tourism', 'historic', 'wikidata', 'wikipedia']) delete tags[k]; if (!this.els.has(key)) { this.els.set(key, { t, n, tags, l: s.lines[0], box: [la, lo, la, lo] }); this.count(tags.door ? 'door' : 'entrance'); } return true; }
    if (s.point) return false; /* a room drawn as a mere point has no walls */
    let e = this.els.get(key); if (e) { for (const k in tags) if (e.tags[k] === undefined) e.tags[k] = tags[k]; return true; }
    const l = s.lines.length > 1 ? s.lines.reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a)) : s.lines[0]; e = { t, n, tags, l, box: boxOf([l]), room: what === 'room' && !!s.area };
    if (l.length > 1500) return false; this.els.set(key, e); this.count(what === 'room' ? tags.indoor || 'room' : what);
    if (e.room) { const [a, b, c, d] = e.box; if (c - a < 4e6 && d - b < 6e6) for (let la = a; la <= c + NET; la += NET) for (let lo = b; lo <= d + NET; lo += NET) this.close.add(knot(Math.min(la, c), Math.min(lo, d))); }
    return true;
  }
  /* a name keeps to a key of its own: a house can also be drawn as one large room */
  name(key, t, n, tags, box) { const k = 'N' + key; if (!this.els.has(k)) { if (tags.wikipedia) tags.wikipedia = '1'; this.els.set(k, { t, n, tags, box, named: true }); this.count('name'); } return true; }
  /* does anything mapped inside lie in this box? */
  touches([a, b, c, d]) { if (c - a > 2e6 || d - b > 4e6) return false; for (let la = a; ; la = Math.min(la + NET, c)) { for (let lo = b; ; lo = Math.min(lo + NET, d)) { if (this.close.has(knot(la, lo))) return true; if (lo >= d) break; } if (la >= c) break; } return false; }
  /* where to ask for doors and names: in every square the box round its rooms, and thirty metres more */
  boxes() { const by = new Map(); for (const e of this.els.values()) if (e.room) for (const k of tilesOf(e.box)) { const x = Math.floor(k / N), y = k % N, q = [latOf(y + 1), lonOf(x), latOf(y), lonOf(x + 1)], c = [Math.max(q[0], e.box[0] / E7), Math.max(q[1], e.box[1] / E7), Math.min(q[2], e.box[2] / E7), Math.min(q[3], e.box[3] / E7)], o = by.get(k); if (c[0] > c[2] || c[1] > c[3]) continue; if (!o) by.set(k, c); else { o[0] = Math.min(o[0], c[0]); o[1] = Math.min(o[1], c[1]); o[2] = Math.max(o[2], c[2]); o[3] = Math.max(o[3], c[3]); } }
    return [...by].sort((a, b) => a[0] - b[0]).map(([, [a, b, c, d]]) => { const m = 0.00027, w = m / Math.max(0.1, Math.cos((a * Math.PI) / 180)); return [a - m, b - w, c + m, d + w]; }); }
  count(what) { this.counts[what] = (this.counts[what] || 0) + 1; }
  tiles() {
    const T = new Map(), put = (k, e) => { let l = T.get(k); if (!l) T.set(k, (l = [])); l.push(e); };
    for (const e of this.els.values()) if (e.room) for (const k of tilesOf(e.box)) put(k, e);
    for (const e of this.els.values()) if (!e.room) for (const k of tilesOf(e.box)) if (T.has(k)) put(k, e);
    return T;
  }
}
export const lineOf = e => [e.t, e.n, e.tags, e.named ? e.box : steps(e.l)];
export const indexOf = keys => { const l = [...keys].sort((a, b) => a - b); let was = 0; return l.map(k => { const d = k - was; was = k; return d.toString(36); }).join(','); };

/* ------------------------------------------------------------------ asking */
const wait = ms => new Promise(r => setTimeout(r, ms));
let stamp = ''; /* how fresh the map was that answered */
export async function ask(sql, each, tries = 5) {
  let err;
  for (let go = 0; go < tries; go++) {
    if (go) { const s = 20 * go; console.log(`  no answer (${String(err.message || err).slice(0, 200)}), again in ${s} s`); await wait(s * 1000); }
    const t = Date.now();
    try {
      const r = await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'OpenWorld-rooms/2 (+https://github.com/FreeOpenWorld/rooms)' }, body: 'options[geojson]=false&data=' + encodeURIComponent(sql), signal: AbortSignal.timeout(600000) });
      const text = await r.text(); if (!r.ok) { err = new Error(`HTTP ${r.status}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`); if (r.status === 403 || r.status === 401) throw Object.assign(err, { no: true }); throw err; }
      const j = JSON.parse(text); if (!Array.isArray(j.result)) throw new Error('an answer without lines'); stamp = String((j.postpass_properties || {}).timestamp || stamp); let kept = 0; for (const o of j.result) if (each(o)) kept++;
      await wait(Math.max(400, 2 * (Date.now() - t))); return [j.result.length, kept, Date.now() - t];
    } catch (e) { err = e; if (e.no) break; /* turned away: asking again would be rude */ }
  }
  throw err;
}
export const PROBE = `SELECT count(*) AS n FROM postpass_polygon WHERE ${has('indoor', 'corridor')}`;

export async function main(out = 'out') {
  const G = new Gathering(), t0 = Date.now(), last = await readFile('last.json', 'utf8').then(JSON.parse, () => null);
  for (const [what, sql, name] of WORLD) { const [n, kept] = await ask(sql, o => G.take(what, o)); console.log(`${name}: ${n} lines, ${kept} kept`); }
  const boxes = G.boxes(); console.log(`${boxes.length} squares hold rooms`);
  for (const [what, sql] of THERE) { let n = 0, kept = 0, longest = 0; for (let i = 0; i < boxes.length; i += 100) { const [a, b, ms] = await ask(sql(boxes.slice(i, i + 100)), o => G.take(what, o)); n += a; kept += b; longest = Math.max(longest, ms); } console.log(`${what === 'node' ? 'doors, ways in and places' : 'names of houses'}: ${n} lines, ${kept} kept, the slowest answer with its rest ${(longest / 1000).toFixed(1)} s`); }
  const T = G.tiles(), c = G.counts, rooms = (c.room || 0) + (c.area || 0) + (c.corridor || 0), edited = stamp.slice(0, 10); console.log(`${rooms} rooms in ${T.size} squares, as the map was on ${stamp}`);
  /* an answer that is too small is a fault of the asking, not of the world */
  if (rooms < 150000 || T.size < 3000 || (c.door || 0) < 50000 || (last && (rooms < last.rooms * 0.85 || T.size < last.tiles * 0.85))) throw new Error(`that is too little (last time: ${last ? last.rooms + ' rooms' : 'nothing'}). Nothing is written`);
  /* and a house everybody here knows must be in it: the National Technical Library in Prague */
  const ntk = T.get(X(14.3906) * N + Y(50.1038)) || []; if (ntk.filter(e => e.room).length < 20 || !ntk.some(e => e.named)) throw new Error('the National Technical Library in Prague is missing. Nothing is written');
  await rm(out, { recursive: true, force: true }); await mkdir(out + '/' + Z, { recursive: true }); const at = new Date().toISOString().slice(0, 10); let bytes = 0, big = 0; const dirs = new Set();
  for (const [k, l] of T) { const x = Math.floor(k / N), y = k % N; if (!dirs.has(x)) { dirs.add(x); await mkdir(`${out}/${Z}/${x}`); } const s = JSON.stringify({ v: 1, e: l.map(lineOf) }); bytes += s.length; big = Math.max(big, s.length); await writeFile(`${out}/${Z}/${x}/${y}.json`, s); }
  const index = JSON.stringify({ v: 1, z: Z, at, edited, n: T.size, t: indexOf(T.keys()) }); await writeFile(out + '/index.json', index); await writeFile(out + '/.nojekyll', '');
  const facts = { at, edited, rooms, tiles: T.size, counts: c, bytes, largest: big, index: index.length, seconds: Math.round((Date.now() - t0) / 1000) }; await writeFile('last.json', JSON.stringify(facts, null, 1) + '\n'); console.log(facts);
}
const failed = e => { console.error(e); process.exit(1); };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) (process.argv[2] === '--probe' ? ask(PROBE, o => { console.log('answered:', o); return true; }, 2) : main(process.argv[2])).catch(failed);
