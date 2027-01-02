import { get } from './lists.mjs';
const cut = (s, n) => String(s).replace(/\r/g, '').slice(0, n);
console.log('-----BEGIN');
try { const b = await get('https://geodaten.graz.at/webshare/OGD/Kategorien/Umwelt/CSV/Baumkataster_Graz.csv'), t = b.toString(), l = t.split('\n'); console.log('graz', b.length, l.length, '\n' + cut(l.slice(0, 4).join('\n'), 1200), '\nlatin1', cut(b.subarray(0, 400).toString('latin1'), 400), '\n', cut(l[20000] || '', 400)); } catch (e) { console.log('graz', e.message, e.cause && e.cause.code); }
for (const k of ['Lehtipuu', 'Havupuu']) try { const t0 = Date.now(), b = await get(`https://opaskartta.turku.fi/TeklaOGCWeb/WFS.ashx?service=WFS&version=1.1.0&request=GetFeature&srsName=EPSG:4326&maxFeatures=200000&typeName=kanta:${k}`, { ms: 200000, tries: 1 }); const t = b.toString(); console.log(k, b.length, (t.match(/<gml:featureMember>/g) || []).length, Date.now() - t0, 'ms', cut(t.slice(t.indexOf('<gml:featureMember>')), 900).replace(/\s+/g, ' ')); } catch (e) { console.log(k, e.message, e.cause && e.cause.code); }
console.log('-----END');
