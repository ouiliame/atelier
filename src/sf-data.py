"""Create the small east/north building layer used by the Atelier viewer.

Run from the project with Python 3.11+, shapely>=2.1, pyproj, numpy, rasterio,
scipy and requests. No keys needed. Public source queries cache in work/sf-data.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from math import hypot, floor
import json
import numpy as np
import requests
import shapely as sh
from pyproj import Transformer
from shapely.geometry import shape, Polygon
from shapely.geometry.polygon import orient

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'work' / 'sf-data'
CACHE.mkdir(parents=True, exist_ok=True)
CITY = 'https://data.sfgov.org/resource/'
USGS = 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/'
DSM = USGS + 'metadata/CA_SanFrancisco_B23/CA_SanFrancisco_1_B23/spatial_metadata/USGS/USGS_Maximum_Surface_Height_Raster/'
DTM = USGS + '1m/Projects/CA_SanFrancisco_B23/TIFF/USGS_1M_10_x55y419_CA_SanFrancisco_B23.tif'
NEAR, FAR = 1000, 2300

def fetch(name, url, **params):
    file = CACHE / name
    if not file.is_file():
        r = requests.get(url, params=params, timeout=120)
        r.raise_for_status()
        if name.endswith('.json'):
            assert isinstance(r.json(), list)
        elif name.endswith('.tif'):
            assert r.content[:2] in (b'II', b'MM')
        file.write_bytes(r.content)
    return file

def city(name, dataset, select, **params):
    path = fetch(name, CITY+dataset+'.json', **{'$select':select, **params})
    return json.loads(path.read_bytes())

def collect():
    address, = city('address.json','3mea-di5p','address,latitude,longitude,parcel_number',
                    address_number=965,street_name='MISSION')
    key = 'SF'+address['parcel_number']
    match, = city('parcel.json','ynuv-fyni','sf16_bldgid,mblr,shape',mblr=key)
    p = shape(match['shape']).centroid
    lat, lon = round(p.y,9), round(p.x,9)
    local = f'+proj=aeqd +lat_0={lat} +lon_0={lon} +ellps=WGS84 +units=m'
    rows = city('footprints.json','ynuv-fyni',
                'sf16_bldgid,mblr,shape,hgt_median_m,hgt_meancm,hgt_maxcm,gnd_mediancm,gnd_min_m,'
                'gnd_meancm,median_1st_m,peak_1st_m,p2010_zmaxn88ft',
                **{'$where':f'within_circle(shape,{lat},{lon},2400)', '$limit':50000})
    assert len(rows) < 50000
    projection = Transformer.from_crs(4326,local,always_xy=True)
    footprints = sh.transform(sh.from_geojson([json.dumps(r['shape']) for r in rows]),
                              projection.transform, interleaved=False)
    d = sh.distance(sh.centroid(footprints),sh.Point(0,0))
    records = []
    for i in np.argsort(d):
        if d[i] > FAR:break
        r = rows[i]
        ground = float(r['gnd_mediancm'])/100
        h = float(r['hgt_median_m'])
        poly = footprints[i]
        if not poly.is_valid:poly = poly.buffer(0)
        for item in sh.get_parts(poly):
            if item.area>=3:
                records.append((item,h,ground))
    assert rows[np.argmin(d)]['mblr']==key
    return [lat,lon],local,records

def enrich(origin,local,records):
    """Recover towers and setback roof masses absent in the older city polygons."""
    from rasterio.features import rasterize,shapes
    from rasterio.warp import reproject,Resampling
    from rasterio import open as raster, Affine
    from scipy import ndimage
    import re
    lonlat=origin[::-1]
    x,y=Transformer.from_crs(4326,7131,always_xy=True).transform(*lonlat)
    to_local=Transformer.from_crs(7131,local,always_xy=True)
    # Index values are lower-left CS13 tile positions in hundreds of metres.
    manifest=fetch('usgs_dsm.html', DSM).read_text()
    tiles=[u for u in re.findall('href="([0-9]+.tif)"',manifest)
           if hypot(int(u[:4])*100+250-x,int(u[4:8])*100+250-y)<2670]
    assert tiles
    step=2
    grid=Affine(step,0,floor(x)-2500,0,-step,floor(y)+2500)
    raw=np.full((2500,2500),-9999,dtype=np.float32)
    def download(u):return fetch(u,DSM+u)
    with ThreadPoolExecutor(5) as pool:
        for path in pool.map(download,tiles):
            with raster(path) as tile:
                reproject(source=tile.read(1),destination=raw,
                          src_transform=tile.transform,src_crs='EPSG:7131',
                          dst_transform=grid,dst_crs='EPSG:7131',
                          src_nodata=tile.nodata,dst_nodata=-9999,init_dest_nodata=False)
    ground=np.full(raw.shape,-9999,dtype=np.float32)
    with raster(fetch('dtm.tif',DTM)) as dem:
        import rasterio
        reproject(source=rasterio.band(dem,1),destination=ground,resampling=Resampling.bilinear,
                  dst_transform=grid,dst_crs='EPSG:7131',dst_nodata=-9999)
    heights=np.where((ground>-10)&(raw>0),raw-ground,0)
    heights=np.where((heights>0)&(heights<360),heights,0)
    # Align city building records in the LiDAR grid. Preserve surveyed footprints
    # and median base elevation, suppress old sites now level with the street.
    city_to_tile=Transformer.from_crs(local,7131,always_xy=True)
    nearby=[r for r in records if hypot(*r[0].centroid.coords[0])<1020 or r[1]>28]
    projected=sh.transform(np.asarray([r[0] for r in nearby]),city_to_tile.transform,interleaved=False)
    labels=rasterize([(g,i+1) for i,g in enumerate(projected)],raw.shape,transform=grid,dtype='int32')
    base=[0]
    output=[]
    for rec,bounds in zip(nearby,ndimage.find_objects(labels,max_label=len(nearby))):
        poly,h,g=rec
        if bounds and len(base)>1:
            pixels=heights[bounds][(labels[bounds]==len(base))&(raw[bounds]>-100)&(ground[bounds]>-10)]
            if len(pixels)>16:
                q=float(np.quantile(pixels,.63))
                if q<3 or (q<h*.68 and h>10):h=q
        base.append(h)
        if h>=2:output.append((poly,h,g))
    baseline=np.array(base,dtype=np.float32)[labels]
    # A single thin equipment mast or flight-line artefact should never become a tower.
    delta=(heights-baseline>13)&(heights>25)
    additional=[]
    for low,high in [(25,47),(47,79),(79,126),(126,184),(184,252),(252,360)]:
        mask=(delta & (heights>=low) & (heights<high))
        mask=ndimage.binary_opening(ndimage.binary_closing(mask,iterations=2))
        lab,n=ndimage.label(mask)
        region=ndimage.find_objects(lab)
        for obj,k in shapes(lab,mask=mask,transform=grid):
            k=int(k)
            bounds=region[k-1]
            sel=(lab[bounds]==k)&delta[bounds]
            if sel.sum()<42:continue
            poly=sh.transform(shape(obj).buffer(0),to_local.transform,interleaved=False)
            center=poly.centroid
            dist=hypot(center.x,center.y)
            if dist>FAR or dist<20 or poly.area<195 or poly.area/poly.length<2.6:continue
            roof=float(np.quantile(heights[bounds][sel],.82))
            if dist>NEAR and roof<=35:continue
            elev=float(np.median(ground[bounds][sel]))
            # Remove 2 m raster steps on near-rectilinear roofing.
            box=poly.minimum_rotated_rectangle
            outer=box if poly.area/box.area>.78 else poly.simplify(3)
            for part in sh.get_parts(outer):
                if part.area>185:additional.append((part,roof,elev))
    print(len(additional),'USGS masses, highest',
          [(round(p.centroid.x),round(p.centroid.y),round(h,1)) for p,h,_ in sorted(additional,key=lambda v:-v[1])[:10]])
    return output+additional


def export(origin,records):
    result = []
    for poly,h,ground in records:
        cx,cy=poly.centroid.coords[0]
        d=hypot(cx,cy)
        if d>FAR or (d>NEAR and h<=35) or h<2 or poly.area<8:continue
        tolerance=.14 if d<110 else .42 if d<480 else .85 if d<1000 else 1.2
        simplified=poly.simplify(tolerance)
        # Validate after rounding to avoid folded or zero-area extrusion rings.
        decimals=2 if d<110 else 1
        for precision in [decimals,2,3]:
            points=np.round(np.array(orient(simplified,1).exterior.coords[:-1]),precision)
            ring=sh.remove_repeated_points(Polygon(points))
            if ring.is_valid and ring.area>3:break
        else:continue
        flat=[float(v) if int(v)!=v else int(v) for xy in ring.exterior.coords[:-1] for v in xy]
        result.append([round(cx,decimals) or 0,round(cy,decimals) or 0,
                       round(h,2),round(ground,2),flat])
    result.sort(key=lambda row:hypot(*row[:2]))
    assert result[0][:2]==[0,0]
    header="""// City and County of San Francisco, DataSF. Footprint exteriors and height statistics,
// 2010 Pictometry shapes. Address match by Enterprise Addressing System, parcel 3725087.
// https://data.sf.gov/d/ynuv-fyni and https://data.sf.gov/d/3mea-di5p
// ODC PDDL 1.0 https://opendatacommons.org/licenses/pddl/1-0/
// Additional masses derived from USGS 3DEP CA_SanFrancisco_B23 public-domain
// 2 m maximum surface rasters and 1 m terrain. https://www.usgs.gov/3d-elevation-program
// Simplified massing for visualization. WGS84 azimuthal equidistant, origin at blocks[0].
// [east, north, above-ground height, NAVD88 ground, [east, north, ...]] in metres.
// All vertices are relative to the same origin. Each open ring winds counterclockwise.
"""
    lines=[json.dumps(r,separators=(',',':'),allow_nan=False) for r in result]
    out=ROOT/'viewer/sf-data.js'
    out.write_text(header+f'export const origin={origin}\nexport const blocks=[\n'+',\n'.join(lines)+'\n]\n')
    print(len(result),'buildings,',out.stat().st_size,'bytes',result[0])

if __name__=='__main__':
    origin,local,records=collect()
    export(origin,enrich(origin,local,records))
