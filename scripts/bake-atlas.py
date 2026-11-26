"""Bake a 16K atlas from Natural Earth 1:50m ZIPs and GMT earth_relief_01m_g tiles.
Usage: python scripts/bake-atlas.py countries.zip rivers.zip gmt_tile_directory content/atlas
Requires numpy, Pillow with JPEG 2000 support, and pyshp.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import shapefile
from PIL import Image, ImageDraw

WIDTH, HEIGHT, TILE = 16384, 8192, 1024
OVERVIEW = (4096, 2048)
PICK_GRID = (7200, 3600)
LAND = [(-450, (98, 151, 103)), (0, (93, 148, 96)), (300, (137, 170, 104)),
        (800, (187, 183, 121)), (1600, (201, 172, 117)), (2800, (166, 139, 111)),
        (4000, (193, 180, 157)), (5600, (251, 246, 231))]
SEA = [(-11000, (17, 46, 70)), (-4000, (34, 81, 107)),
       (-500, (56, 114, 138)), (0, (101, 155, 161))]


def project(line):
    return [((lon + 180) * WIDTH / 360, (90 - lat) * HEIGHT / 180) for lon, lat in line]


def features(admin_path, river_path, output):
    labels, rivers = [], []
    countries = Image.new('L', (WIDTH, HEIGHT))
    with shapefile.Reader(str(admin_path)) as src:
        for row in src.iterShapeRecords():
            rec = row.record.as_dict()
            name = '台湾省' if rec['ADM0_A3'] == 'TWN' else rec['NAME_ZH'] or rec['ADMIN']
            labels.append(dict(name=name, lon=rec['LABEL_X'], lat=rec['LABEL_Y'], rank=rec['LABELRANK']))
            shape = row.shape.__geo_interface__
            polygons = shape['coordinates'] if shape['type'] == 'MultiPolygon' else [shape['coordinates']]
            mask = Image.new('1', countries.size)
            ctx = ImageDraw.Draw(mask)
            for polygon in polygons:
                for i, ring in enumerate(polygon):
                    ctx.polygon(project(ring), fill=int(i == 0))
            countries.paste(len(labels), (0, 0, WIDTH, HEIGHT), mask)
    if len(labels) > 255:
        raise ValueError('Country index exceeds the red channel')
    channels = Image.new('I;16', countries.size)
    ctx = ImageDraw.Draw(channels)
    with shapefile.Reader(str(river_path)) as src:
        for row in src.iterShapeRecords():
            rec = row.record.as_dict()
            name = rec['name_zh'] or rec['name'] or '未具名水道'
            if name not in rivers:
                rivers.append(name)
            ends = [*row.shape.parts, len(row.shape.points)]
            for start, end in zip(ends, ends[1:]):
                if end - start > 1:
                    ctx.line(project(row.shape.points[start:end]), fill=rivers.index(name) + 1,
                             width=5 if rec['scalerank'] <= 3 else 3)
    overview = encoded_features(np.asarray(countries.resize(PICK_GRID, Image.Resampling.NEAREST)),
                                np.asarray(channels.resize(PICK_GRID, Image.Resampling.NEAREST)))
    overview.save(output / 'features.png', optimize=True)
    (output / 'names.json').write_text(json.dumps(dict(countries=labels, rivers=rivers),
                                                  ensure_ascii=False, indent=2) + '\n')
    return np.asarray(countries), np.asarray(channels)


def encoded_features(country, river):
    return Image.fromarray(np.stack((country, river & 255, river >> 8), axis=-1).astype('uint8'))


def heights(tile_dir, output):
    # GMT gridline tiles share the edge samples. Store signed half-metres.
    z = np.empty((10801, 21601), dtype=np.int16)
    for row, lat in enumerate(range(60, -91, -30)):
        for col, lon in enumerate(range(-180, 180, 30)):
            name = f'{"S" if lat < 0 else "N"}{abs(lat):02}{"W" if lon < 0 else "E"}{abs(lon):03}'
            with Image.open(tile_dir / f'{name}.earth_relief_01m_g.jp2') as tile:
                if tile.size != (1801, 1801):
                    raise ValueError(f'Unexpected grid size for {name}')
                samples = np.asarray(tile)
                values = samples.astype('int32') - 32768 if samples.dtype == np.uint16 else samples
                z[row*1800:row*1800+1801, col*1800:col*1800+1801] = values
    if not (-24000 < z.min() < -12000 and 11000 < z.max() < 18000):
        raise ValueError('Unexpected GMT elevation encoding')
    grid = np.rint(z[::6, ::6]*0.5).astype('int32') + 12000
    packed = np.zeros((*grid.shape, 3), dtype='uint8')
    packed[:, :, 0] = grid >> 8
    packed[:, :, 1] = grid & 255
    Image.fromarray(packed).save(output / 'elevation.png', optimize=True)
    return z


def shade_tile(z, xx, yy, land):
    # Wrap the date line and clamp the poles. Samples use global pixel centres,
    # including two extra rings for central differences and texture filtering.
    u = (xx + .5) * (z.shape[1]-1) / WIDTH
    v = (yy + .5) * (z.shape[0]-1) / HEIGHT
    x, y = u.astype(int), v.astype(int)[:, None]
    fx, fy = (u-x).astype('float32'), (v[:, None]-y).astype('float32')
    field = 0.5*((z[y, x]*(1-fx) + z[y, x+1]*fx)*(1-fy)
                 + (z[y+1, x]*(1-fx) + z[y+1, x+1]*fx)*fy)
    south, east = np.gradient(field)
    spacing = 20015087 / HEIGHT
    cosine = np.maximum(.15, np.sin(np.pi*(yy+.5)/HEIGHT))[:, None]
    exaggeration = np.where(land, 8, 4)
    east *= exaggeration / (spacing*cosine)
    south *= exaggeration / spacing
    light = (.7+.5*(east+south)) / np.sqrt(1+east*east+south*south)
    shade = np.clip(.44+.8*light, .53, 1.28)
    rgb = np.empty((*field.shape, 3), dtype='uint8')
    for c in range(3):
        def colors(stops):
            return np.interp(field, [s[0] for s in stops], [s[1][c] for s in stops])
        rgb[:, :, c] = np.clip(np.where(land, colors(LAND), colors(SEA))*shade, 0, 255)
    return Image.fromarray(rgb[1:-1, 1:-1])


def bake(args):
    output = args.output
    tiles = output / 'tiles'
    tiles.mkdir(parents=True, exist_ok=True)
    z = heights(args.tiles, output)
    country, river = features(args.countries, args.rivers, output)
    master = Image.new('RGB', (WIDTH, HEIGHT))
    for row in range(HEIGHT//TILE):
        yy = np.clip(row*TILE + np.arange(-2, TILE+2), 0, HEIGHT-1)
        for col in range(WIDTH//TILE):
            xx = (col*TILE + np.arange(-2, TILE+2)) % WIDTH
            area = np.ix_(yy, xx)
            ids = country[area]
            relief = shade_tile(z, xx, yy, ids != 0)
            stem = f'{row}-{col}'
            relief.save(tiles / f'{stem}.jpg', quality=91, subsampling=0)
            encoded_features(ids[1:-1, 1:-1], river[area][1:-1, 1:-1]).save(tiles / f'{stem}.png')
            master.paste(relief.crop((1, 1, TILE+1, TILE+1)), (col*TILE, row*TILE))
    master.save(output / 'relief.jpg', quality=91, subsampling=0)
    master.resize(OVERVIEW, Image.Resampling.LANCZOS).save(output / 'overview.jpg', quality=92)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ['countries', 'rivers', 'tiles', 'output']:
        parser.add_argument(arg, type=Path)
    bake(parser.parse_args())
