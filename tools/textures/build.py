"""Downloads the CC0 surface photographs and packs them into the texture arrays the game loads.

    pip install numpy pillow
    npm i --prefix /tmp/basisu basisu@1.16.3
    python tools/textures/build.py /tmp/basisu/node_modules/basisu/bin/linux/x64/basisu [cache folder]

Two arrays, one layer per surface. Colour comes in two sizes, relief in one:
  albedo-N.ktx2   rgb colour with its cavity shading, a coverage for decals (ETC1S)
  relief-512.ktx2  r, g surface slope, b roughness, a height (UASTC)
The average colour of each layer goes to src/materials/surfaceData.ts, so a surface
can take a building's own paint colour and keep the detail of the photograph.
"""
import io, json, os, subprocess, sys, zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../src/assets/textures')
BASISU = os.path.abspath(sys.argv[1])
CACHE = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else '/tmp/nila-textures')

# name, source, metres covered by one repeat. '@' marks ambientCG, the rest are Poly Haven.
LAYERS = [
    ('asphalt', 'asphalt_04', 4.04), ('crazed', '@Asphalt026A', 3.0), ('concrete', 'concrete_wall_008', 2.71),
    ('plaster', 'painted_plaster_wall', 2.0), ('mossy', 'worn_mossy_plasterwall', 1.8), ('painted', 'painted_concrete', 2.0),
    ('paver', 'brick_pavement_03', 2.0), ('laterite', 'red_sandstone_wall', 2.4), ('tile', 'clay_roof_tiles_03', 2.6),
    ('rust', 'rusty_metal_04', 2.0), ('shutter', 'painted_metal_shutter', 2.0), ('corrugated', 'corrugated_iron_02', 2.7),
    ('aluminium', '@Metal009', 1.0), ('wood', 'wood_planks', 1.5), ('grass', '@Grass004', 1.6), ('verge', '@Ground003', 2.4),
    ('soil', 'red_laterite_soil_stones', 2.0), ('mud', 'brown_mud_dry', 2.0), ('sand', 'coast_sand_01', 2.5),
    ('bark', 'bark_brown_02', 1.2), ('brick', 'large_red_bricks', 1.6), ('stone', 'old_sandstone_02', 2.4),
    ('leaves', 'scatter', 1.6), ('manhole', '@ManholeCover009', 0.8), ('grate', '@Grate001', 0.9),
    ('pothole', '@AsphaltDamage001', 1.6), ('leak', '@Leaking003', 2.0),
]


# Fallen leaves are single photographed leaves, scattered over one repeat: asset, columns, rows.
LEAVES = [('@LeafSet018', 3, 1), ('@LeafSet022', 3, 2)]


def curl(url):
    r = subprocess.run(['curl', '-fsSL', '--retry', '4', url], capture_output=True)
    if r.returncode: raise RuntimeError(f'{url}: {r.stderr.decode()}')
    return r.stdout


def fetch(src):
    """Returns the folder with colour, normal, rough, height, ao and opacity images for one asset."""
    d = os.path.join(CACHE, src.strip('@'))
    if os.path.exists(os.path.join(d, 'done')): return d
    os.makedirs(d, exist_ok=True)
    if src[0] == '@':
        z = zipfile.ZipFile(io.BytesIO(curl(f'https://ambientcg.com/get?file={src[1:]}_1K-JPG.zip')))
        want = {'Color': 'colour', 'NormalGL': 'normal', 'Roughness': 'rough', 'Displacement': 'height', 'AmbientOcclusion': 'ao', 'Opacity': 'opacity'}
        for n in z.namelist():
            k = n.rsplit('_', 1)[-1].split('.')[0]
            if k in want: open(os.path.join(d, want[k] + '.jpg'), 'wb').write(z.read(n))
    else:
        f = json.loads(curl(f'https://api.polyhaven.com/files/{src}'))
        for k, name in {'Diffuse': 'colour', 'nor_gl': 'normal', 'Rough': 'rough', 'Displacement': 'height', 'AO': 'ao'}.items():
            if k in f: open(os.path.join(d, name + '.jpg'), 'wb').write(curl(f[k]['1k']['jpg']['url']))
    open(os.path.join(d, 'done'), 'w').close()
    return d


def scatter():
    """One repeat of fallen leaves. The height channel holds a number for each leaf, so the game can thin them out."""
    d = os.path.join(CACHE, 'scatter'); os.makedirs(d, exist_ok=True); rng = np.random.default_rng(7); cells = []
    for src, cols, rows in LEAVES:
        f = fetch(src); im = Image.open(os.path.join(f, 'colour.jpg')).convert('RGB'); im.putalpha(Image.open(os.path.join(f, 'opacity.jpg')).convert('L').resize(im.size)); w, h = im.width // cols, im.height // rows
        cells += [im.crop((c * w, r * h, (c + 1) * w, (r + 1) * h)) for r in range(rows) for c in range(cols)]
    colour, ident = Image.new('RGBA', (1024, 1024), (120, 84, 44, 0)), Image.new('L', (1024, 1024), 0)
    for i in range(110):
        leaf = cells[rng.integers(len(cells))]; box = leaf.getchannel('A').point(lambda v: 255 * (v > 90)).getbbox(); leaf = leaf.crop(box); long = rng.integers(48, 96)
        leaf = leaf.resize((max(12, int(leaf.width * long / leaf.height * rng.uniform(0.7, 1))), long), Image.LANCZOS)
        a = np.asarray(leaf, np.float32); g = a[..., :3].mean(2, keepdims=True) / 140; tone = np.array([[118, 74, 38], [150, 104, 44], [92, 62, 38], [142, 128, 52], [84, 104, 40]][rng.choice(5, p=[.34, .24, .22, .12, .08])], np.float32)
        leaf = Image.fromarray(np.dstack([np.clip(tone * g, 0, 255), a[..., 3]]).astype(np.uint8), 'RGBA').rotate(rng.uniform(0, 360), Image.BICUBIC, True)
        x, y, v = rng.integers(1024), rng.integers(1024), int(8 + 240 * i / 110); m = leaf.getchannel('A')
        for ox in (0, -1024):
            for oy in (0, -1024): colour.paste(leaf, (x + ox, y + oy), m); ident.paste(v, (x + ox, y + oy), m.point(lambda q: 255 * (q > 40)))
    colour.convert('RGB').save(os.path.join(d, 'colour.jpg'), quality=95); colour.getchannel('A').save(os.path.join(d, 'opacity.jpg'), quality=95); ident.save(os.path.join(d, 'height.jpg'), quality=98)
    return d


def grab(d, name, mode, fill):
    p = os.path.join(d, name + '.jpg')
    if not os.path.exists(p): return np.full((1024, 1024) + ((3,) if mode == 'RGB' else ()), fill, np.float32)
    im = Image.open(p)
    if im.mode.startswith('I'): im = Image.fromarray((np.asarray(im) / 257).astype(np.uint8))
    return np.asarray(im.convert(mode).resize((1024, 1024), Image.LANCZOS), np.float32) / 255


def main():
    tmp = os.path.join(CACHE, 'packed'); os.makedirs(tmp, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    list(ThreadPoolExecutor(6).map(fetch, [s for _, s, _ in LAYERS if s != 'scatter'] + [s for s, _, _ in LEAVES]))
    means = {}
    for i, (name, src, _) in enumerate(LAYERS):
        d = scatter() if src == 'scatter' else fetch(src)
        c, o = grab(d, 'colour', 'RGB', 0.5), grab(d, 'opacity', 'L', 1.0)
        c = c * (0.45 + 0.55 * grab(d, 'ao', 'L', 1.0))[..., None]
        lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
        w = np.maximum(o, 1e-4)[..., None]
        means[name] = [round(float(v), 4) for v in (lin * w).sum((0, 1)) / w.sum()]
        # Leaves and covers: fill the empty area with the average, so edges do not darken in smaller mips.
        if o.min() < 0.5: c = c * o[..., None] + (np.array(means[name]) ** (1 / 2.2)) * (1 - o[..., None])
        n = grab(d, 'normal', 'RGB', 0.5); h = grab(d, 'height', 'L', 0.5)
        lo, hi = (0, 1) if src == 'scatter' else np.percentile(h, (1, 99)); h = np.clip((h - lo) / max(hi - lo, 1e-3), 0, 1)
        a = np.dstack([c, o]); r = np.dstack([n[..., 0], n[..., 1], grab(d, 'rough', 'L', 0.8), h])
        for size in (1024, 512):
            for kind, v in (('albedo', a), ('relief', r)):
                if kind == 'relief' and size != 512: continue
                im = Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
                if size != 1024: im = im.resize((size, size), Image.BOX)
                im.save(os.path.join(tmp, f'{kind}-{size}-{i:02d}.png'))
    for size in (1024, 512):
        for kind, opts in (('albedo', ['-q', '200', '-comp_level', '2']), ('relief', ['-linear', '-uastc', '-uastc_level', '2', '-uastc_rdo_l', '3'])):
            if kind == 'relief' and size != 512: continue
            files = [os.path.join(tmp, f'{kind}-{size}-{i:02d}.png') for i in range(len(LAYERS))]
            out = os.path.join(OUT, f'{kind}-{size}.ktx2')
            subprocess.run([BASISU, '-ktx2', '-tex_type', '2darray', '-mipmap', *opts, *files, '-output_file', out], check=True, stdout=subprocess.DEVNULL)
            print(os.path.basename(out), round(os.path.getsize(out) / 1e6, 2), 'MB')
    with open(os.path.join(HERE, '../../src/materials/surfaceData.ts'), 'w') as f:
        f.write('// Written by tools/textures/build.py. Do not edit by hand.\n')
        f.write('/** One entry per texture layer: metres covered by one repeat, and the average linear colour. */\nexport const SURFACES = [\n')
        for name, _, m in LAYERS: f.write(f"  {{ name: '{name}', metres: {m}, mean: {means[name]} }},\n")
        f.write('] as const;\n')


main()
