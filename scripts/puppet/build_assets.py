"""Separate approved portraits into cropped animation atlases. Requires Pillow and numpy."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
LANDMARKS = json.loads((Path(__file__).with_name('landmarks.json')).read_text())
CONTOURS = json.loads((Path(__file__).with_name('eye_contours.json')).read_text())


def polygon(size, points, feather=1):
    mask = Image.new('L', size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask.filter(ImageFilter.GaussianBlur(feather)) if feather else mask


def cut(source, mask):
    layer = source.copy()
    layer.putalpha(ImageChops.multiply(source.getchannel('A'), mask))
    return layer


def clean_feature(source, box, contour=None):
    """Keep surrounding skin in place; only reconstruct the measured feature area."""
    x, y, right, bottom = box
    mask = Image.new('L', source.size)
    if contour:
        ImageDraw.Draw(mask).polygon(contour, fill=255)
        mask = mask.filter(ImageFilter.MaxFilter(5))
    else:
        ImageDraw.Draw(mask).ellipse((x-2, y-2, right+2, bottom+2), fill=255)
    # Inpainting a whole anime eye propagates the dark lashes into the skin.
    # Reconstruct its small skin bed from nearby light skin samples instead.
    pixels = np.array(source.convert('RGB'))
    samples = pixels[bottom+3:bottom+15, x+8:right-8].reshape(-1, 3)
    samples = samples[samples.mean(axis=1) > 205]
    color = np.median(samples, axis=0) if len(samples) else [245,245,245]
    skin = Image.new('RGBA', source.size, tuple(int(c) for c in color) + (255,))
    soft = mask.filter(ImageFilter.GaussianBlur(1.2))
    cleaned = Image.composite(skin, source, soft)
    layer = cut(source, soft)
    return cleaned, layer


def closed_lash(layer, pivot, slope):
    """Trace a closed lash at the measured eye position using the source ink color."""
    pixels = np.array(layer)
    left, top, right, bottom = layer.getbbox()
    cx, cy = pivot
    ink = pixels[(pixels[:,:,:3].mean(axis=2)<100) & (pixels[:,:,3]>160)]
    color = tuple(int(c) for c in np.median(ink[:,:3],axis=0)) + (255,)
    # Work on a small supersampled crop so the curved taper stays smooth.
    pad = 20
    tile = Image.new('RGBA', ((right-left)*4, (bottom-top+pad*2)*4))
    draw = ImageDraw.Draw(tile)
    start, end = left+8, right-8
    points = []
    for x in range(start,end):
        t = (x-start)/max(1,end-start-1)
        y = cy+(x-cx)*slope+5*np.sin(np.pi*t)
        points.append(((x-left)*4,(y-top+pad)*4))
    draw.line(points, fill=color, width=10, joint='curve')
    tile = tile.resize((right-left,bottom-top+pad*2),Image.Resampling.LANCZOS)
    output = Image.new('RGBA',layer.size)
    output.paste(tile,(left,top-pad))
    return output


def hair_polygons(character, expression):
    # Traced outer locks stay outside the face and hands. The root is pinned;
    # only the free tips deform, so no unpainted scalp is exposed.
    if character == 'qi':
        shift = -22 if expression == 'uncertain' else 0
        right = [(749+shift,395),(799,448),(843,514),(900,558),(973,642),(1024,730),
                 (1024,1100),(891,1135),(877,1040),(935,960),(969,851),(951,749),
                 (891,668),(825,574),(790,484)]
        left = [(369+shift,414),(390+shift,435),(340,520),(283,615),(235,742),
                (210,811),(166,867),(88,951),(54,1067),(22,1079),(24,981),
                (133,867),(222,785),(255,630),(318,505)]
        return [('hair-left', left, [374+shift,426]), ('hair-right', right, [764+shift,417])]
    # The exterior side locks avoid the braid over the shirt and the raised hand.
    offset = {'neutral': 0, 'focused': -23, 'happy': 18, 'indifference': -5,
              'sincerely': -10, 'tired': 15, 'uncertain': 22}[expression]
    left = [(269,328+offset),(290,363+offset),(271,428+offset),(280,504+offset),
            (315,560+offset),(326,599+offset),(292,594+offset),(248,547+offset),
            (232,461+offset),(238,392+offset)]
    right = [(757,322+offset),(780,362+offset),(797,440+offset),(801,509+offset),
             (790,548+offset),(773,556+offset),(758,544+offset),(772,510+offset),
             (767,465+offset),(757,424+offset),(746,376+offset)]
    return [('hair-left', left, [278,344+offset]), ('hair-right', right, [764,339+offset])]


def build(character, expression, landmarks, output, preview):
    source_path = ROOT / 'public' / 'characters' / character / f'expression-{expression}.png'
    source = Image.open(source_path).convert('RGBA')
    base = source.copy()
    parts = []
    for name, points, pivot in hair_polygons(character, expression):
        mask = polygon(source.size, points)
        layer = cut(source, mask)
        # Remove the actual lock from the base instead of overlaying a duplicate.
        # Keep the first 28 pixels attached; animation displacement is zero there.
        detach = np.array(mask).copy()
        detach[:int(pivot[1])+28] = 0
        base.putalpha(ImageChops.multiply(base.getchannel('A'), Image.fromarray(255-detach)))
        parts.append((name, layer, {'pivot': pivot}))

    for index, box in enumerate(landmarks['eyes']):
        base, layer = clean_feature(base, box, CONTOURS[character][expression][index])
        pivot = [(box[0]+box[2])/2, box[3]-4]
        parts.append((f'eye-{index}', layer, {'pivot': pivot}))
        parts.append((f'lid-{index}', closed_lash(layer, pivot, -0.3 if character == 'qi' else 0), {}))
    base, mouth = clean_feature(base, landmarks['mouth'])
    box = landmarks['mouth']
    parts.append(('mouth', mouth, {'pivot': [(box[0]+box[2])/2, (box[1]+box[3])/2]}))
    parts.insert(0, ('body', base, {}))

    # Shelf packing keeps one decoded texture per expression, with cropped parts.
    atlas_width = 1536
    placements, row_height, x, y = [], 0, 2, 2
    for name, layer, metadata in parts:
        bounds = layer.getbbox()
        if bounds is None:
            raise ValueError(f'Puppet asset unavailable: puppet/build_assets — {character}/{expression}/{name} is empty')
        cropped = layer.crop(bounds)
        width, height = cropped.size
        if x + width + 2 > atlas_width:
            y += row_height + 4
            x, row_height = 2, 0
        placements.append((name, cropped, [x,y,width,height], [bounds[0],bounds[1],width,height], metadata))
        x += width + 4
        row_height = max(row_height, height)
    atlas = Image.new('RGBA', (atlas_width, y + row_height + 2))
    manifest = {'size': list(source.size), 'neck': landmarks['neck'], 'parts': {}}
    for name, crop, rect, bounds, metadata in placements:
        atlas.paste(crop, (rect[0],rect[1]))
        manifest['parts'][name] = {'atlas': rect, 'bounds': bounds, **metadata}
    folder = output / character
    folder.mkdir(parents=True, exist_ok=True)
    atlas.save(folder / f'{expression}.webp', lossless=True, method=6)
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
        original = Image.new('RGBA', source.size, '#777777')
        original.alpha_composite(source)
        composed = Image.new('RGBA', source.size, '#777777')
        composed.alpha_composite(base)
        for name, layer, metadata in parts[1:]:
            if name.startswith('eye'):
                continue
            else:
                composed.alpha_composite(layer)
        sheet = Image.new('RGB', (960,440), '#777777')
        for index, picture in enumerate([original, composed]):
            sheet.paste(picture.convert('RGB').crop((330,260,810,700)), (index*480,0))
        sheet.save(preview / f'{character}-{expression}.png')
    print(f'Prepared {character}/{expression}: {len(parts)} parts, {atlas.width}x{atlas.height}', flush=True)
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    output = ROOT / 'public' / 'characters' / 'rigs'
    rigs = {}
    for character, expressions in LANDMARKS.items():
        rigs[character] = {}
        for expression, landmarks in expressions.items():
            rigs[character][expression] = build(character, expression, landmarks, output, args.preview)
    (ROOT / 'lib' / 'puppet' / 'rigs.json').parent.mkdir(parents=True, exist_ok=True)
    (ROOT / 'lib' / 'puppet' / 'rigs.json').write_text(
        json.dumps(rigs, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
