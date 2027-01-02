/* what stands in the assessment roll of Quebec, which the second round wants: names of tables and columns, how many rows, how full the years are. Nothing of a person is printed. */
import { execFileSync, execSync } from 'node:child_process';
const sh = c => { try { return execSync(c, { encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'ERROR ' + String(e.stderr || e).slice(0, 400); } };
console.log(sh('mkdir -p ../p && cd ../p && curl -sSL --max-time 1500 -o q.zip "https://donneesouvertes.affmunqc.net/role/ROLE2026_GEOPACKAGE.zip" && ls -la q.zip && unzip -o -q q.zip && ls -la'));
console.log(sh('find ../p -type f | head -40; find ../p -type f | xargs ls -la'));
const g = sh("find ../p -iname '*.gpkg' | head -3").trim().split('\n').filter(Boolean); console.log('gpkg', g);
for (const f of g) { const py = `
import sqlite3,collections
c=sqlite3.connect('${f}')
T=[t for (t,) in c.execute("select name from sqlite_master where type='table' and name not like 'gpkg%' and name not like 'rtree%' and name not like 'sqlite%'")]
for t in T:
    cols=[(r[1],r[2]) for r in c.execute('pragma table_info("%s")'%t)]
    print(t, c.execute('select count(*) from "%s"'%t).fetchone()[0], cols)
print(c.execute("select table_name,column_name,geometry_type_name,srs_id from gpkg_geometry_columns").fetchall())
print(c.execute("select table_name,description,identifier from gpkg_contents").fetchall())
`; console.log(execFileSync('python3', ['-c', py], { encoding: 'utf8', maxBuffer: 1e8 }).slice(0, 14000)); }
