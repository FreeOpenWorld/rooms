/* who answers this machine, and with what: node probe.mjs */
import { execSync } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs';
const UA = { 'User-Agent': 'OpenWorld/1.0 (https://github.com/FreeOpenWorld)' };
const get = async (u, ms = 240000, h = {}) => { const r = await fetch(u, { headers: { ...UA, ...h }, signal: AbortSignal.timeout(ms), redirect: 'follow' }); return [r, Buffer.from(await r.arrayBuffer())]; };
const tell = async (n, f) => { const t0 = Date.now(); try { console.log(`## ${n}`); await f(); } catch (e) { console.log('!!', n, e.message, (e.cause && e.cause.code) || '', Date.now() - t0, 'ms'); } };
const cut = (s, n = 1200) => String(s).replace(/\r/g, '').slice(0, n);
console.log('-----BEGIN');
await tell('texas', async () => { const [, b] = await get('https://api.tnris.org/api/v1/collections_catalog?name__icontains=parcels&limit=20'); for (const c of JSON.parse(b).results) console.log('*', c.collection_id, c.name, c.acquisition_date, '|', c.license_name, c.license_abbreviation, c.license_url, '|', c.file_type, '|', c.known_issues && cut(c.known_issues, 200)); for (const n of ['Harris', 'Dallas', 'Bexar', 'Travis', 'Tarrant']) { const [r, q] = await get(`https://api.tnris.org/api/v1/resources?collection_id=0fa04328-872e-481c-b453-126a74777593&area_type_name=${n}&limit=10`); const j = JSON.parse(q); console.log(n, r.status, j.count, (j.results || []).map(d => [d.resource, d.filesize, d.resource_type_abbreviation, d.area_type_name].join(' ')).slice(0, 6)); } });
await tell('leeds', async () => { for (const u of ['https://datamillnorth.org/download/v8d0w/ca72304d-b404-4735-a75e-330e6f933502/Trees%202017.csv', 'https://datamillnorth.org/download/v8d0w/2a40a113-1e17-448a-89e2-50c92f44ff07/Trees2010.csv']) { const [r, b] = await get(u); console.log(r.status, b.length, cut(b, 900)); } });
await tell('grenoble', async () => { const [r, b] = await get('https://data.metropolegrenoble.fr/sites/default/files/dataset/2026/01/28/76124734-6258-4184-a964-1af2e4f68ce9/arbres_grenoble_epsg4326.csv'); console.log(r.status, b.length, cut(b, 1900)); });
await tell('plzen', async () => { for (const n of [405, 406, 407]) { const [r, b] = await get(`https://opendata.plzen.eu/public/opendata/download-file/${n}`); mkdirSync('p' + n, { recursive: true }); writeFileSync(`p${n}/a.zip`, b); console.log(n, r.status, b.length, execSync(`unzip -l p${n}/a.zip`).toString()); } });
await tell('linz', async () => { const [r, b] = await get('https://data.linz.gv.at/katalog/umwelt/baumkataster/2026/SGS_Baumkataster_OGD_20260701.csv'); console.log(r.status, b.length, cut(b.subarray(0, 700), 700), '\nlatin1', cut(b.subarray(0, 300).toString('latin1'), 300)); });
await tell('strathcona', async () => { const [r, b] = await get('https://utility.arcgis.com/usrsvcs/servers/a8b33727b0e541579e123c6c9e28f3aa/rest/services/Hosted/Trees/FeatureServer/0?f=json'); const j = JSON.parse(b); console.log(r.status, j.maxRecordCount, j.copyrightText, (j.fields || []).map(f => f.name).join(' ')); const t = Date.now(); const [q, c] = await get('https://utility.arcgis.com/usrsvcs/servers/a8b33727b0e541579e123c6c9e28f3aa/rest/services/Hosted/Trees/FeatureServer/0/query?f=geojson&where=1%3D1&outFields=*&resultRecordCount=2&outSR=4326'); console.log(q.status, Date.now() - t, 'ms', cut(c, 900)); });
await tell('flateau', async () => { for (const f of ['merged/merged_building_centroid_lod0.parquet', 'parquet/01100_sapporo-shi_2020_building_centroid_lod0.parquet', 'parquet/01100_sapporo-shi_2020_building_lod0.parquet']) { const r = await fetch('https://data.source.coop/pacificspatial/flateau/' + f, { headers: { ...UA, Range: 'bytes=0-9' } }); console.log(f, r.status, r.headers.get('content-range')); } });
await tell('duckdb', async () => { execSync('pip install --quiet --break-system-packages duckdb 2>&1 | tail -2', { stdio: 'inherit' }); writeFileSync('q.py', `
import duckdb,time
c=duckdb.connect(); c.execute("INSTALL httpfs; LOAD httpfs;")
u='https://data.source.coop/pacificspatial/flateau/merged/merged_building_centroid_lod0.parquet'
t=time.time()
print(c.execute(f"DESCRIBE SELECT * FROM read_parquet('{u}')").fetchall())
print(time.time()-t)
`); console.log(execSync('timeout 200 python3 q.py 2>&1 | cut -c1-5000').toString()); });
console.log('-----END');
