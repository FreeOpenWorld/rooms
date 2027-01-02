/* A look into files that only this machine can fetch. Taken away again afterwards */
import { execFileSync, execSync } from 'node:child_process';
import { brotliCompressSync, constants } from 'node:zlib';
import fs from 'node:fs';
const UA = { 'User-Agent': 'OpenWorld-lists/1 (+https://github.com/FreeOpenWorld/rooms)' };
const say = (...l) => console.log(...l), pack = (name, v) => { const b = brotliCompressSync(Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)), { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }).toString('base64'), n = Math.ceil(b.length / 7000); for (let i = 0; i < n; i++) say(`PACK ${name} ${i + 1}/${n} ${b.slice(i * 7000, i * 7000 + 7000)}`); };
const json = async (u, ms = 60000) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const part = async (name, f) => { const t = Date.now(); say('=== ' + name); try { await f(); } catch (e) { say('FAILED', e.message, e.cause ? e.cause.code || e.cause.message : ''); } say(`--- ${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`); };
const box = (la, lo, km) => { const a = km / 111.2, b = a / Math.cos(la * Math.PI / 180); return [lo - b, la - a, lo + b, la + a].map(v => v.toFixed(5)).join(','); };
const E = 'https://environment.data.gov.uk/spatialdata/national-trees-outside-woodland-map-v2/ogc/features/v1/collections/';
const thin = g => ({ type: g.type, coordinates: g.coordinates.map(p => p.map(r => r.map(c => [+c[0].toFixed(6), +c[1].toFixed(6)]))) });

await part('crowns of England: how far each list reaches', async () => { for (const k of ['London', 'South_East', 'South_West', 'Eastern', 'East_Midlands', 'West_Midlands', 'Yorkshire_and_Humber', 'North_West', 'North_East']) { const j = await json(E + 'FR_TOW_V2_' + k + '?f=application%2Fjson').catch(e => ({ e: e.message })); say(k, JSON.stringify(j.e || j.extent.spatial.bbox)); } });
await part('crowns of England: samples', async () => { for (const [n, k, la, lo] of [['bloomsbury', 'London', 51.5219, -0.13], ['sheffield', 'Yorkshire_and_Humber', 53.3675, -1.505], ['birmingham', 'West_Midlands', 52.4862, -1.8904], ['village', 'South_West', 50.9515, -2.5148]]) {
  const t = Date.now(), j = await json(`${E}FR_TOW_V2_${k}/items?f=application/geo%2Bjson&limit=10000&bbox=${box(la, lo, 0.85)}`), by = {}; for (const q of j.features) { const p = q.properties, b = (by[p.woodland_type] ||= { n: 0, area: 0, top: 0 }); b.n++; b.area += +p.area_sq_m; b.top += +p.max_height; } for (const b of Object.values(by)) { b.top = +(b.top / b.n).toFixed(1); b.area = Math.round(b.area); } say(n, Date.now() - t, 'ms', j.features.length, 'of', j.numberMatched, JSON.stringify(by));
  pack('tow-' + n, j.features.slice(0, 900).map(q => ({ geometry: thin(q.geometry), properties: { woodland_type: q.properties.woodland_type, area_sq_m: q.properties.area_sq_m, mean_height: q.properties.mean_height, max_height: q.properties.max_height } }))); } });
await part('crowns of Wales: a sample', async () => { const j = await json(`https://datamap.gov.wales/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=geonode:tow_wales&outputFormat=application/json&srsName=EPSG:4326&propertyName=geom,tow_id,woodland_type,bin_area,max_height,mean_height,height_class&bbox=${box(51.4905, -3.19, 0.4)},EPSG:4326`); const by = {}; for (const q of j.features) { const p = q.properties, b = (by[p.woodland_type] ||= { n: 0, area: 0, ids: new Set() }); b.n++; b.area += +p.bin_area; b.ids.add(p.tow_id); } for (const [k, b] of Object.entries(by)) say(k, b.n, Math.round(b.area), b.ids.size); pack('tow-cardiff', j.features.slice(0, 1200).map(q => ({ geometry: thin(q.geometry), properties: q.properties }))); });

await part('Switzerland', async () => { execSync('curl -sS -o ch.zip https://public.madd.bfs.admin.ch/ch.zip && ls -la ch.zip && unzip -l ch.zip', { stdio: 'inherit', timeout: 900000 }); execSync('unzip -o -q ch.zip license.pdf || true; ls; (which pdftotext || sudo apt-get install -y -qq poppler-utils > /dev/null); pdftotext -layout license.pdf - | head -150', { stdio: 'inherit' });
  execSync('unzip -p ch.zip gebaeude_batiment_edificio.csv | head -4', { stdio: 'inherit' });
  fs.writeFileSync('c.py', `import csv,sys,collections
csv.field_size_limit(10**9)
r=csv.DictReader(sys.stdin,delimiter='\\t')
n=0;st=collections.Counter();yr=0;pe=0;no=0;ys=collections.Counter();kt=collections.Counter();kk=collections.Counter();noxy=0;cat=collections.Counter()
for p in r:
    n+=1;st[p['GSTAT']]+=1
    if p['GSTAT']!='1004': continue
    kt[p.get('GDEKT')]+=1
    if not p['GKODE'] or not p['GKODN']: noxy+=1;continue
    if p['GBAUJ']: yr+=1;ys[p['GBAUJ']]+=1
    elif p['GBAUP']: pe+=1;ys['P'+p['GBAUP']]+=1
    else: no+=1;cat[p.get('GKAT')]+=1;kk[p.get('GDEKT')]+=1
print('rows',n,'state',dict(st));print('standing with year',yr,'with period only',pe,'neither',no,'no place',noxy);print(ys.most_common(60));print('by canton',dict(kt));print('without year by canton',dict(kk));print('without year by kind',dict(cat))
`); execSync('unzip -p ch.zip gebaeude_batiment_edificio.csv | python3 c.py', { stdio: 'inherit', timeout: 900000 }); });

await part('Allegheny County', async () => { const A = 'https://data.wprdc.org/'; for (const [id, want] of [['property-assessments', /assessments/i], ['parcel-centroids-in-allegheny-county-with-geographic-identifiers', /centroid/i]]) { const j = (await json(A + 'api/3/action/package_show?id=' + id)).result; say(id, j.license_title, '|', String(j.notes).slice(0, 700).replace(/\s+/g, ' ')); for (const r of j.resources) say('   ', r.id, r.format, r.name, r.size, r.last_modified, r.url); } });
