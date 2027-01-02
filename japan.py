"""The years of Japan's houses, out of the one large file of all houses that the Ministry of Land has had drawn in 3D (Project PLATEAU), made ready by Pacific Spatial Solutions
(https://source.coop/pacificspatial/flateau, CC BY 4.0). Only the columns that are needed are fetched, some 200 MB of 3.2 GB. Writes japan.csv: la, lo, y. lists.mjs cuts it into squares."""
import duckdb
U = 'https://data.source.coop/pacificspatial/flateau/merged/merged_building_centroid_lod0.parquet'
c = duckdb.connect()
c.execute("INSTALL httpfs; LOAD httpfs; SET enable_geoparquet_conversion=false; SET memory_limit='9GB'")
print(c.execute(f"SELECT city, year_of_construction, cal_xmin, cal_xmax, cal_ymin, cal_ymax, octet_length(GEOM), hex(GEOM[1:21]) FROM read_parquet('{U}') WHERE year_of_construction > 1900 LIMIT 3").fetchall())
# a point as it is written in the file (WKB): one byte for the order, four for the kind, then east and north
c.execute(f"CREATE TABLE h AS SELECT city, year_of_construction AS y, (cal_xmin + cal_xmax) / 2 AS lo, (cal_ymin + cal_ymax) / 2 AS la FROM read_parquet('{U}') WHERE year_of_construction BETWEEN 1500 AND 2100")
print(c.execute("SELECT count(*), min(la), max(la), min(lo), max(lo), min(y), max(y), count(DISTINCT city) FROM h").fetchall())
# a town of which hardly anything is known would only make its houses wait in vain
c.execute("COPY (SELECT round(la, 6) AS la, round(lo, 6) AS lo, y FROM h WHERE la BETWEEN 20 AND 46 AND lo BETWEEN 122 AND 154) TO 'japan.csv' (HEADER)")
print(c.execute("SELECT y, count(*) n FROM h GROUP BY y ORDER BY n DESC LIMIT 12").fetchall())
