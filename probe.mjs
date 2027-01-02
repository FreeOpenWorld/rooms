/* what stands in two large files that the second round wants: names of tables and columns, how many rows, how full the years are. Nothing of a person is printed. */
import { execFileSync, execSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const sh = c => { try { return execSync(c, { encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'ERROR ' + String(e.stderr || e).slice(0, 400); } };
console.log(sh('mkdir -p ../p && cd ../p && curl -sSL --max-time 1500 -o q.zip "https://donneesouvertes.affmunqc.net/role/ROLE2026_GEOPACKAGE.zip" && ls -la q.zip && unzip -o -q q.zip && ls -la'));
const g = readdirSync('../p').find(f => /\.gpkg$/i.test(f)); console.log('gpkg', g);
if (g) { const py = `
import sqlite3
c=sqlite3.connect('../p/${g}')
for (t,) in c.execute("select name from sqlite_master where type='table' and name not like 'gpkg%' and name not like 'rtree%' and name not like 'sqlite%'").fetchall():
    cols=[(r[1],r[2]) for r in c.execute('pragma table_info("%s")'%t)]
    print(t, c.execute('select count(*) from "%s"'%t).fetchone()[0], cols)
print(c.execute("select table_name,column_name,geometry_type_name,srs_id from gpkg_geometry_columns").fetchall())
`; console.log(execFileSync('python3', ['-c', py], { encoding: 'utf8', maxBuffer: 1e8 }).slice(0, 12000)); }
console.log(sh('mkdir -p ../s && cd ../s && curl -sSL --max-time 300 -o ge.zip "https://public.madd.bfs.admin.ch/ge.zip" && ls -la ge.zip && unzip -o -q ge.zip && ls -la && head -c 1500 gebaeude_batiment_edificio.csv && wc -l gebaeude_batiment_edificio.csv'));
