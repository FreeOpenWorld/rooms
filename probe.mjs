/* who answers this machine, and with what: node probe.mjs */
import { execSync } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs';
const UA = { 'User-Agent': 'OpenWorld/1.0 (https://github.com/FreeOpenWorld)' };
const get = async (u, ms = 240000, h = {}) => { const r = await fetch(u, { headers: { ...UA, ...h }, signal: AbortSignal.timeout(ms), redirect: 'follow' }); return [r, Buffer.from(await r.arrayBuffer())]; };
const tell = async (n, f) => { const t0 = Date.now(); try { console.log(`## ${n}`); await f(); } catch (e) { console.log('!!', n, e.message, (e.cause && e.cause.code) || '', Date.now() - t0, 'ms'); } };
const cut = (s, n = 1200) => String(s).replace(/\r/g, '').slice(0, n);
console.log('-----BEGIN');
await tell('duckdb', async () => { execSync('pip install --quiet --break-system-packages duckdb 2>&1 | tail -2', { stdio: 'inherit' }); writeFileSync('q.py', `
import duckdb,time
c=duckdb.connect(); c.execute("INSTALL httpfs; LOAD httpfs; SET enable_geoparquet_conversion=false;")
u='https://data.source.coop/pacificspatial/flateau/merged/merged_building_centroid_lod0.parquet'
t=time.time()
d=c.execute(f"DESCRIBE SELECT * FROM read_parquet('{u}')").fetchall()
print([(r[0],r[1]) for r in d]); print(time.time()-t)
cols=[r[0] for r in d]
y=[k for k in cols if 'year' in k.lower() and 'const' in k.lower()][0]; city=[k for k in cols if 'city' in k.lower()]
print(y,city)
g=','.join(f'"{k}"' for k in city[:3])
for r in c.execute(f'SELECT {g}, count(*), count("{y}"), sum(case when "{y}" between 1500 and 2026 then 1 else 0 end), min(case when "{y}">1000 then "{y}" end), max("{y}") FROM read_parquet(\\'{u}\\') GROUP BY {g} HAVING sum(case when "{y}" between 1500 and 2026 then 1 else 0 end)>500 ORDER BY 1').fetchall(): print(r)
print(time.time()-t)
`); console.log(execSync('timeout 900 python3 q.py 2>&1 | cut -c1-3000', { maxBuffer: 1e8 }).toString()); });
await tell('texas new', async () => { for (const n of ['Harris', 'Dallas', 'Bexar', 'Travis', 'Tarrant', 'El Paso', 'Galveston']) { const [r, q] = await get(`https://api.tnris.org/api/v1/resources?collection_id=1d33dafb-6e9c-40ac-887d-f4577909ed9b&area_type_name=${encodeURIComponent(n)}&limit=10`); const j = JSON.parse(q); console.log(n, r.status, j.count, (j.results || []).map(d => [d.resource, d.filesize, d.resource_type_abbreviation, d.area_type_name].join(' ')).slice(0, 3)); } });
await tell('travis', async () => { const [r, b] = await get('https://data.geographic.texas.gov/0fa04328-872e-481c-b453-126a74777593/resources/stratmap25-landparcels_48453_lp.zip', 600000); mkdirSync('t', { recursive: true }); writeFileSync('t/a.zip', b); console.log(r.status, b.length, execSync('unzip -l t/a.zip | sort -k1 -n -r | head -12').toString()); const n = execSync("unzip -Z1 t/a.zip | grep -i 'dbf$' | head -1").toString().trim(); if (n) { const d = execSync(`unzip -p t/a.zip "${n}" | head -c 30000`, { maxBuffer: 1e8 }), hl = d.readUInt16LE(8), rl = d.readUInt16LE(10), f = []; let o = 1; for (let p = 32; d[p] !== 13 && p < hl; p += 32) { const k = d.subarray(p, p + 11).toString().replace(/\0[\s\S]*/, ''); f.push([k, o, d[p + 16]]); o += d[p + 16]; } console.log('dbf', d.readUInt32LE(4), rl, f.map(q => q[0]).join(' ')); for (let i = 0; i < 4; i++) { const q = d.subarray(hl + i * rl, hl + (i + 1) * rl).toString('latin1'); console.log(f.filter(x => /year|yr|impr|land|use|class|county/i.test(x[0])).map(x => x[0] + '=' + q.slice(x[1], x[1] + x[2]).trim()).join(' | ')); } console.log(execSync("unzip -p t/a.zip '*.prj' | head -c 600").toString()); } });
await tell('plzen', async () => { const [r, b] = await get(`https://opendata.plzen.eu/public/opendata/download-file/405`); mkdirSync('p', { recursive: true }); writeFileSync(`p/a.zip`, b); console.log(execSync(`unzip -p p/a.zip | head -c 1800`, { maxBuffer: 2e8 }).toString()); });
console.log('-----END');
