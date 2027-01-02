/* asks each address for its first lines: node probe.mjs */
const L = `barcelona street|https://opendata-ajuntament.barcelona.cat/data/dataset/27b3f8a7-e536-4eea-b025-ce094817b2bd/resource/23124fd5-521f-40f8-85b8-efb1e71c2ec8/download
barcelona zone|https://opendata-ajuntament.barcelona.cat/data/dataset/9b525e1d-13b8-48f1-abf6-f5cd03baa1dd/resource/29cd5c1f-11b1-404b-b3a5-ae29940b8c55/download
barcelona parks|https://opendata-ajuntament.barcelona.cat/data/dataset/99ce00b1-36ab-4e06-b1bc-c60c5f7a811d/resource/23076aaa-4f0e-4045-b4e5-61d5e651b5a6/download
montreal|https://donnees.montreal.ca/dataset/b89fd27d-4b49-461b-8e54-fa2b34a628c4/resource/64e28fe6-ef37-437a-972d-d1d3f1f7d891/download/arbres-publics.csv
montreal parks|https://donnees.montreal.ca/dataset/b89fd27d-4b49-461b-8e54-fa2b34a628c4/resource/6c217c92-63c8-49e8-a6ef-afda6121656d/download/arbres-dhp.csv
belfast|https://www.belfastcity.gov.uk/getContentAsset/82ffb84f-5d46-4d79-a104-63cba2431d7e/dfc3d011-8f63-43f6-9ed8-4b444333a1d0/Trees-Open-Data?language=en-GB
buenos aires|https://cdn.buenosaires.gob.ar/datosabiertos/datasets/atencion-ciudadana/arbolado-publico-lineal/arbolado-publico-lineal-2017-2018.csv
buenos aires parks|https://cdn.buenosaires.gob.ar/datosabiertos/datasets/ministerio-de-espacio-publico-e-higiene-urbana/arbolado-espacios-verdes/arbolado-en-espacios-verdes.csv
linz 2023|https://data.linz.gv.at/katalog/umwelt/baumkataster/2023/FME_BaumdatenBearbeitet_OGD_20230202.csv
linz meta|https://data.linz.gv.at/katalog/umwelt/baumkataster/Baumkataster-metadata.json
linz folder|https://data.linz.gv.at/katalog/umwelt/baumkataster/
innsbruck|https://t.gemeindecloud.at/s/HEmoMAWqFdC4fpQ/download
szczecin|https://api.dane.gov.pl/resources/2933907,drzewa-json/file
padua|https://dati.veneto.it/SpodCkanApi/api/2/rest/dataset/8c2999d4-0263-4fad-a152-91a03576c7fc.csv
pittsburgh|https://data.wprdc.org/datastore/dump/1515a93c-73e3-4425-9b35-1cd11b2196da
pittsburgh meta|https://data.wprdc.org/api/3/action/package_show?id=city-trees
edmonton|https://data.edmonton.ca/resource/eecg-fc54.csv?$limit=3
saopaulo|https://wfs.geosampa.prefeitura.sp.gov.br/geoserver/geoportal/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=geoportal:arvore&count=2&outputFormat=application/json&srsName=EPSG:4326
saopaulo2|http://wfs.geosampa.prefeitura.sp.gov.br/geoserver/geoportal/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=geoportal:arvore&count=2&outputFormat=application/json&srsName=EPSG:4326
grenoble|https://data.metropolegrenoble.fr/sites/default/files/dataset/2024/02/08/76124734-6258-4184-a964-1af2e4f68ce9/arbres_grenoble_epsg4326.csv
plzen|https://opendata.plzen.eu/public/opendata/dataset/163
plzen file|https://opendata.plzen.eu/public/opendata/download-file/408
plzen file2|https://opendata.plzen.eu/public/opendata/download-file/404
plzen file3|https://opendata.plzen.eu/public/opendata/download-file/403
sf years|https://data.sfgov.org/resource/wv5m-vpq2.json?$limit=2&$order=closed_roll_year%20DESC
wuppertal|https://daten.wuppertal.de/Infrastruktur_Bauen_Wohnen/Wohngebaeude-Baujahr-Adresse_EPSG4326_JSON.json
spain atom|https://www.catastro.hacienda.gob.es/INSPIRE/buildings/ES.SDGC.BU.atom.xml
spain 08|https://www.catastro.hacienda.gob.es/INSPIRE/buildings/08/ES.SDGC.bu.atom_08.xml
florence|https://www.dati.gov.it/opendata/api/3/action/package_search?q=alberi%20pubblici%20firenze&rows=8
leeds|https://datamillnorth.org/api/action/package_search?q=trees
strathcona|https://data.strathcona.ca/api/views.json?limit=3
adelaide|https://data.gov.au/data/api/3/action/package_search?q=street%20trees%20adelaide&rows=5
taipei|https://data.taipei/api/v1/dataset/`.split('\n').map(l => l.split('|'));
for (const [n, u] of L) { const t0 = Date.now(); try { const r = await fetch(u, { headers: { Range: 'bytes=0-2400', 'User-Agent': 'OpenWorld/1.0 (https://github.com/FreeOpenWorld)' }, signal: AbortSignal.timeout(40000), redirect: 'follow' }), rd = r.body.getReader(), c = []; let k = 0; while (k < 2400) { const { done, value } = await rd.read(); if (done) break; c.push(value); k += value.length; } rd.cancel().catch(() => {}); const b = Buffer.concat(c).subarray(0, 2400); console.log(`\n## ${n}: ${r.status} ${r.headers.get('content-type')} ${r.headers.get('content-range') || r.headers.get('content-length') || ''} ${Date.now() - t0} ms, last changed ${r.headers.get('last-modified')}\n${b.toString('utf8').replace(/[\x00-\x08\x0e-\x1f]/g, '·').slice(0, /meta|atom|florence|leeds|strathcona|adelaide|plzen$/.test(n) ? 2400 : 900)}`); } catch (e) { console.log(`\n## ${n}: ${e.message} ${(e.cause && e.cause.code) || ''} ${Date.now() - t0} ms`); } }
