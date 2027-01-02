/* Given: two towns, Barcelona and Cali, have opened the list of their trees to everybody, but their servers hand it to a person at a browser only and turn every machine away. Such a list is fetched by hand.
   This takes out of it what lists.mjs needs (the place, the kind, the size, the year) and writes it into the folder `given`, from where lists.mjs reads it. Nothing else is kept: no street, no number, no remark.

   node given.mjs barcelona file.csv      “OD_Arbrat_Viari_BCN.csv” from https://opendata-ajuntament.barcelona.cat/data/en/dataset/arbrat-viari (a new one comes every three months)
   node given.mjs cali file.csv           “censo-arboreo-cali-cargue-a-datos-abiertos.csv” from https://datos.cali.gov.co/dataset/censo-arboreo-de-santiago-de-cali (one census, of 2015)

   Then put the folder `given` up and start the run “Gather the lists” by hand with `only`: barcelona or cali. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { table, grid, num, year, named, latin } from './lists.mjs';

/* of several names for one tree, “Palo rosa; tipa blanca”, the first */
const first = (s, by) => named(String(s).split(by)[0]), none = s => (/^sin identificar$/i.test(s.trim()) ? '' : s);
export const READ = {
  /* size: the class the town puts it in. For a tree how far it is round the trunk, a metre above the ground: 1 up to 40 cm, 2 to 80 cm, 3 to 120 cm, 4 more. For a palm how high its trunk is: 1 up to 3 m, 2 to 8 m, 3 more, 4 a stately one
     (Parcs i Jardins de Barcelona, Pla de gestió de l’arbrat viari, December 2005, 2.3) */
  barcelona: { as: 'utf-8', cols: ['la', 'lo', 'palm', 'size', 'y', 'latin', 'name'], row: r => [(+r('latitud')).toFixed(6), (+r('longitud')).toFixed(6), /^palmera/i.test(r('tipus_element')) ? 1 : '', { PRIMERA: 1, SEGONA: 2, TERCERA: 3, EXEMPLAR: 4 }[r('categoria_arbrat')] || '', year(r('data_plantacio')) || '', latin(r('cat_nom_cientific')), first(r('cat_nom_castella'), ';') || first(r('cat_nom_catala'), ';')] },
  /* metres of the grid MAGNA-SIRGAS West (EPSG:3115): laid on the streets of OpenStreetMap, the trees of the median strips stand in the middle between the two carriageways, to half a metre; in the town’s other grid (EPSG:6249) they stand nine metres off.
     h in decimetres, g round the trunk in centimetres: measured where it was, otherwise out of its thickness. Dead and felled ones are left out, and flower bushes */
  cali: { as: 'latin1', cols: ['la', 'lo', 'h', 'g', 'latin', 'name'], row: (() => { const at = grid({ lat0: 4.596200416666666, lon0: -77.07750791666666, k: 1, E0: 1000000, N0: 1000000 }); return r => { const e = num(r('Este')), n = num(r('Norte')); if (!e || !n || /^(?:seco|muerto)$/i.test(r('vitalidad')) || /^(?:seco|planta arbustiva)$/i.test(r('vegetacion')) || /muerto|talado/i.test(r('OBSERVACION'))) return null;
    const [la, lo] = at(e, n), h = num(r('altura_arbol')), g = num(r('pap')) || num(r('DAP')) * Math.PI; return [la.toFixed(6), lo.toFixed(6), h > 0.3 && h < 60 ? Math.round(h * 10) : '', g > 0.02 && g < 16 ? Math.round(g * 100) : '', latin(none(r('nombre_cientifico'))), first(none(r('nombre_comun')), ',')]; }; })() },
};
export function trim(id, bytes) {
  const L = READ[id], o = []; table(new TextDecoder(L.as).decode(bytes), r => { const a = L.row(r); if (a && isFinite(a[0]) && isFinite(a[1])) o.push(a); });
  /* the same kinds together, and within a kind from south to north: that packs best */
  const k = L.cols.indexOf('latin'); o.sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : a[k + 1] < b[k + 1] ? -1 : a[k + 1] > b[k + 1] ? 1 : a[0] - b[0] || a[1] - b[1])); return [L.cols, ...o].map(l => l.map(v => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\n') + '\n';
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const [, , id, from] = process.argv; if (!READ[id] || !from) { console.error(`node given.mjs ${Object.keys(READ).join('|')} file.csv`); process.exit(1); } const t = trim(id, await readFile(from)), z = gzipSync(t, { level: 9 }); await mkdir('given', { recursive: true }); await writeFile(`given/${id}.csv.gz`, z); console.log(`${id}: ${t.split('\n').length - 2} trees, ${(z.length / 1e6).toFixed(1)} MB`); }
