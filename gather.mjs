/* Rooms: gathers what people have mapped inside houses in OpenStreetMap, all over the world, into small files.

   Open World (https://freeopenworld.github.io/OpenWorld/) lets its visitors walk into every house whose rooms somebody
   has mapped. It used to ask the public Overpass servers about each piece of ground a visitor came near. Those servers
   are run by volunteers for the people who make the map, and ask that pages for everybody do not lean on them. So the
   question is asked here, once a month, for everybody at once, and the answer lies as plain files on GitHub Pages.

   Who is asked: QLever of the University of Freiburg (https://qlever.dev), which answers questions about the whole of
   OpenStreetMap in seconds. Eight questions a month:
     1 to 3   rooms, areas and corridors, with their outlines, floors and names
     4        inner walls
     5        stairs that name the floors they lead to
     6        doors
     7        ways in, within 30 metres of a room
     8        what the houses are called, and the museums, stations, schools and libraries in them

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
                                 much smaller than the last one (last.json): then the files of last month stay up.    */
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const Z = 15, SERVERS = ['https://qlever.dev/api/osm-planet', 'https://qlever.cs.uni-freiburg.de/api/osm-planet'];
const PREFIX = `PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX osmmeta: <https://www.openstreetmap.org/meta/>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
`;
const SHAPE = '?o geo:hasGeometry/geo:asWKT ?w .', maybe = (...l) => l.map(([k, v]) => `OPTIONAL { ?o osmkey:${k} ?${v || k} }`).join(' ');
const ROOMS = '{ ?r osmkey:indoor "room" } UNION { ?r osmkey:indoor "area" } UNION { ?r osmkey:indoor "corridor" } ?r geo:hasGeometry/geo:asWKT ?rw .';
const near = m => `${ROOMS} FILTER(geof:metricDistance(?w, ?rw) <= ${m})`, one = l => l.map(v => `"${v}"`).join(' ');

/* every question gives lines of ?o (what it is), the tags, and ?w (its shape) */
export const QUESTIONS = {
  room: q => q('room'), area: q => q('area'), corridor: q => q('corridor'),
  wall: () => `SELECT ?o ?indoor ?level ?repeat_on ?w WHERE { VALUES ?indoor { "wall" } ?o osmkey:indoor ?indoor . ${SHAPE} ${maybe(['level'], ['repeat_on'])} }`,
  steps: () => `SELECT ?o ?highway ?level ?incline ?width ?conveying ?w WHERE { VALUES ?highway { "steps" } ?o osmkey:highway ?highway . ?o osmkey:level ?level . ${SHAPE} ${maybe(['incline'], ['width'], ['conveying'])} }`,
  door: () => `SELECT ?o ?door ?entrance ?level ?width ?w WHERE { ?o osmkey:door ?door . ${SHAPE} ${maybe(['entrance'], ['level'], ['width'])} }`,
  entrance: () => `SELECT DISTINCT ?o ?entrance ?door ?level ?width ?w WHERE { ?o osmkey:entrance ?entrance . ${SHAPE} ${near(30)} ${maybe(['door'], ['level'], ['width'])} }`,
  house: () => `SELECT DISTINCT ?o ?name ?building ?tourism ?historic ?wikidata ?wikipedia ?w WHERE { ?o osmkey:name ?name . ?o osmkey:building ?building . ${SHAPE} ${near(5)} ${maybe(['tourism'], ['historic'], ['wikidata'], ['wikipedia'])} }`,
  place: () => `SELECT DISTINCT ?o ?name ?building ?tourism ?historic ?wikidata ?wikipedia ?w WHERE { { ?o osmkey:amenity ?k . VALUES ?k { ${one(['library', 'university', 'college', 'school', 'hospital', 'townhall', 'theatre', 'cinema', 'arts_centre', 'community_centre', 'marketplace', 'courthouse'])} } } UNION { ?o osmkey:shop ?k . VALUES ?k { ${one(['mall', 'department_store'])} } } UNION { ?o osmkey:railway ?k . VALUES ?k { "station" } } UNION { ?o osmkey:aeroway ?k . VALUES ?k { "terminal" } } UNION { ?o osmkey:tourism ?k . VALUES ?k { ${one(['museum', 'gallery'])} } } ?o osmkey:name ?name . ${SHAPE} ${near(5)} ${maybe(['building'], ['tourism'], ['historic'], ['wikidata'], ['wikipedia'])} }`,
};
const roomQ = v => `SELECT ?o ?indoor ?level ?repeat_on ?name ?ref ?room ?shop ?amenity ?stairs ?highway ?w WHERE { VALUES ?indoor { "${v}" } ?o osmkey:indoor ?indoor . ${SHAPE} ${maybe(['level'], ['repeat_on'], ['name'], ['ref'], ['room'], ['shop'], ['amenity'], ['stairs'], ['highway'])} }`;
const NEWEST = 'SELECT (MAX(?t) AS ?m) WHERE { ?x osmkey:indoor "room" . ?x osmmeta:timestamp ?t }';

/* ------------------------------------------------------------------ reading the answer */
/* one cell of a table with tabs: a name in angle brackets, or words in quotation marks with a few escapes */
export const cell = s => {
  if (s === undefined || s === '') return '';
  if (s[0] === '<') return s.slice(1, s.lastIndexOf('>'));
  if (s[0] === '"') { const e = s.lastIndexOf('"'); return s.slice(1, e > 0 ? e : undefined).replace(/\\([ntr"\\])/g, (_, c) => ({ n: ' ', t: ' ', r: ' ', '"': '"', '\\': '\\' })[c]); }
  return s;
};
const TYPES = { node: 'n', way: 'w', relation: 'r' };
export const nameOf = iri => { const m = /openstreetmap\.org\/(node|way|relation)\/(\d+)$/.exec(iri); return m ? [TYPES[m[1]], +m[2]] : null; };
const E7 = 1e7, inside = (lat, lon) => Math.abs(lat) <= 85.05 && Math.abs(lon) <= 180;
/* a shape in words (WKT) -> its rings or lines as [[lat, lon] in whole numbers]. Of an area only its outer rings */
export function shapeOf(w) {
  const kind = /^\s*(?:SRID=\d+;)?\s*([A-Z]+)/.exec(w); if (!kind) return null;
  const line = t => { const out = []; for (const p of t.split(',')) { const [lon, lat] = p.trim().split(/\s+/).map(Number); if (!isFinite(lat) || !isFinite(lon) || !inside(lat, lon)) return null; out.push([Math.round(lat * E7), Math.round(lon * E7)]); } return out.length ? out : null; };
  const body = w.slice(w.indexOf('('));
  if (kind[1] === 'POINT') { const l = line(body.replace(/[()]/g, '')); return l && { point: true, lines: [l] }; }
  if (kind[1] === 'LINESTRING') { const l = line(body.replace(/[()]/g, '')); return l && l.length > 1 ? { lines: [l] } : null; }
  if (kind[1] === 'MULTILINESTRING') { const l = [...body.matchAll(/\(([^()]+)\)/g)].map(m => line(m[1])).filter(x => x && x.length > 1); return l.length ? { lines: l } : null; }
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
export const tilesOf = ([a, b, c, d]) => { const out = [], x0 = X(b / E7), x1 = X(d / E7), y0 = Y(c / E7), y1 = Y(a / E7); if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) return out; /* whatever is that large is no house */ for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(x * N + y); return out; };
/* which ground lies close to a room: a net of some fifty metres */
const NET = 5000, knot = (la, lo) => Math.floor(la / NET) * 1e6 + Math.floor((lo + 1.8e9) / NET);

/* ------------------------------------------------------------------ putting it together */
export class Gathering {
  constructor() { this.els = new Map(); this.close = new Set(); this.counts = {}; }
  /* one line of an answer. what: which question it belongs to */
  take(what, row) {
    const id = nameOf(row.o); if (!id) return false; const s = shapeOf(row.w); if (!s) return false; const [t, n] = id, node = what === 'door' || what === 'entrance', named = what === 'house' || what === 'place';
    if (node ? t !== 'n' : !named && t === 'n') return false; /* a room drawn as a mere point has no walls */
    const key = t + n, tags = {}; for (const k in row) if (k !== 'o' && k !== 'w' && row[k] !== '') tags[k] = row[k].length > 120 ? row[k].slice(0, 119) + '…' : row[k];
    if (node) { const [la, lo] = s.lines[0][0]; let there = false; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (this.close.has(knot(la + a * NET, lo + b * NET))) there = true; if (!there) return false; }
    let e = this.els.get(key);
    if (named) { /* a name keeps to a key of its own: a house can also be drawn as one large room */ const k2 = 'N' + key; if (!this.els.has(k2)) { if (tags.wikipedia) tags.wikipedia = '1'; this.els.set(k2, { t, n, tags, box: boxOf(s.lines), named: true }); this.count(what); } return true; }
    if (e) { for (const k in tags) if (e.tags[k] === undefined) e.tags[k] = tags[k]; return true; }
    const l = s.lines.length > 1 ? s.lines.reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a)) : s.lines[0]; e = { t, n, tags, l, box: boxOf([l]), room: what === 'room' || what === 'area' || what === 'corridor' }; if (e.room && !s.area) e.room = false;
    if (l.length > 1500) return false; this.els.set(key, e); this.count(what);
    if (e.room) { const [a, b, c, d] = e.box; if (c - a < 4e6 && d - b < 6e6) for (let la = a; la <= c + NET; la += NET) for (let lo = b; lo <= d + NET; lo += NET) this.close.add(knot(Math.min(la, c), Math.min(lo, d))); }
    return true;
  }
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
/* QLever gives every asker half of its time at most: thirty seconds of thinking in every minute. So after each question there is a rest */
const PAUSE = 30000;
export async function ask(q, each) {
  let err;
  for (let go = 0; go < 6; go++) {
    const url = SERVERS[go % SERVERS.length];
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/tab-separated-values', 'User-Agent': 'OpenWorld-rooms/1 (+https://github.com/FreeOpenWorld/rooms)' }, body: 'query=' + encodeURIComponent(PREFIX + q), signal: AbortSignal.timeout(600000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
      let head = null, left = '', n = 0; const td = new TextDecoder(), rows = [];
      const line = s => { if (!s) return; if (!head) { head = s.split('\t').map(h => h.replace(/^\?/, '').trim()); return; } const c = s.split('\t'); if (c.length !== head.length) throw new Error('a line of another length: ' + s.slice(0, 200)); const o = {}; head.forEach((h, i) => { o[h] = cell(c[i]); }); rows.push(o); n++; };
      for await (const part of r.body) { left += td.decode(part, { stream: true }); let i; while ((i = left.indexOf('\n')) >= 0) { line(left.slice(0, i).replace(/\r$/, '')); left = left.slice(i + 1); } }
      line(left + td.decode()); if (!head) throw new Error('an empty answer'); for (const o of rows) each(o); return n; /* only a whole answer counts */
    } catch (e) { err = e; console.log(`  no answer (${String(e.message || e).slice(0, 200)}), again in ${20 * (go + 1)} s`); await wait(20000 * (go + 1)); }
  }
  throw err;
}

export async function main(out = 'out') {
  const G = new Gathering(), t0 = Date.now(), last = await readFile('last.json', 'utf8').then(JSON.parse, () => null); let edited = '';
  await ask(NEWEST, o => { edited = String(o.m).slice(0, 10); }); console.log('newest change to a room:', edited);
  for (const [what, q] of Object.entries(QUESTIONS)) { const t = Date.now(); let kept = 0; const n = await ask(q(roomQ), o => { if (G.take(what, o)) kept++; }), took = Date.now() - t; console.log(`${what}: ${n} lines, ${kept} kept, ${(took / 1000).toFixed(1)} s`); await wait(PAUSE + 2 * took); }
  const T = G.tiles(), c = G.counts, rooms = (c.room || 0) + (c.area || 0) + (c.corridor || 0); console.log(`${rooms} rooms in ${T.size} squares`);
  /* an answer that is too small is a fault of the asking, not of the world */
  if (rooms < 150000 || T.size < 3000 || (last && (rooms < last.rooms * 0.85 || T.size < last.tiles * 0.85))) throw new Error(`that is too little (last time: ${last ? last.rooms + ' rooms' : 'nothing'}). Nothing is written`);
  /* and a house everybody here knows must be in it: the National Technical Library in Prague */
  const ntk = T.get(X(14.3906) * N + Y(50.1038)) || []; if (ntk.filter(e => e.room).length < 20) throw new Error('the National Technical Library in Prague is missing. Nothing is written');
  await rm(out, { recursive: true, force: true }); await mkdir(out + '/' + Z, { recursive: true }); const at = new Date().toISOString().slice(0, 10); let bytes = 0, big = 0; const dirs = new Set();
  for (const [k, l] of T) { const x = Math.floor(k / N), y = k % N; if (!dirs.has(x)) { dirs.add(x); await mkdir(`${out}/${Z}/${x}`); } const s = JSON.stringify({ v: 1, e: l.map(lineOf) }); bytes += s.length; big = Math.max(big, s.length); await writeFile(`${out}/${Z}/${x}/${y}.json`, s); }
  const index = JSON.stringify({ v: 1, z: Z, at, edited, n: T.size, t: indexOf(T.keys()) }); await writeFile(out + '/index.json', index); await writeFile(out + '/.nojekyll', '');
  const facts = { at, edited, rooms, tiles: T.size, counts: c, bytes, largest: big, index: index.length, seconds: Math.round((Date.now() - t0) / 1000) }; await writeFile('last.json', JSON.stringify(facts, null, 1) + '\n'); console.log(facts);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2]).catch(e => { console.error(e); process.exit(1); });
