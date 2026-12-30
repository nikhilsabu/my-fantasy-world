"""Prepares the raw geography of Muvattupuzha.

    python tools/geo/fetch.py [extract.osm]

Without an argument it uses the OpenStreetMap extract already in tools/geo/source. With one, it takes a newer extract from
https://api.openstreetmap.org/api/0.6/map?bbox=76.548,9.959,76.610,10.020 and keeps ids, positions and tags only.
Heights are the Copernicus DEM, 30 m, downloaded to tools/geo/.cache.
"""
import gzip, sys, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).parent
SOURCE = HERE / 'source' / 'muvattupuzha.osm.gz'
CACHE = HERE / '.cache'
CACHE.mkdir(exist_ok=True)

if len(sys.argv) > 1:
    root = ET.parse(sys.argv[1]).getroot()
    newest = max(e.get('timestamp', '') for e in root)
    root.attrib = {'version': '0.6', 'newest': newest, 'attribution': 'https://www.openstreetmap.org/copyright', 'license': 'ODbL-1.0'}
    for e in root:
        for k in ('visible', 'version', 'changeset', 'timestamp', 'user', 'uid'):
            e.attrib.pop(k, None)
    SOURCE.write_bytes(gzip.compress(ET.tostring(root, encoding='utf-8'), 9, mtime=0))
    print('extract', newest, SOURCE.stat().st_size)

for lat in ('09', '10'):
    tile = f'Copernicus_DSM_COG_10_N{lat}_00_E076_00_DEM'
    out = CACHE / f'{lat}.tif'
    if not out.exists():
        urllib.request.urlretrieve(f'https://copernicus-dem-30m.s3.amazonaws.com/{tile}/{tile}.tif', out)
        print(tile, out.stat().st_size)
