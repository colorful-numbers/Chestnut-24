"""Artifact101's iris cutouts and weighted hand joints, in source coordinates."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

APERTURES = [
    [(418,406),(430,399),(444,394),(460,392),(477,393),(490,399),(490,411),(480,423),(468,429),(450,430),(435,426),(424,418)],
    [(588,397),(600,391),(616,389),(632,390),(647,394),(662,400),(655,414),(645,425),(627,429),(611,428),(598,421),(591,410)],
]
IRIS_BOUNDS = [(434,384,483,432),(591,382,643,430)]


def separate_iris(source, eye, side):
    """Keep original iris pixels; reconstruct the sclera hidden beneath them."""
    mask = Image.new('L', (source.width*4,source.height*4))
    ImageDraw.Draw(mask).ellipse(tuple(v*4 for v in IRIS_BOUNDS[side]), fill=255)
    mask = mask.resize(source.size,Image.Resampling.LANCZOS)
    iris_pixels = np.array(source)
    # The upper iris is occluded by lashes in the source. Complete its dark cap
    # so downward gaze cannot pull eyelash fragments into the sclera.
    top = 395 if side == 0 else 392
    iris_pixels[:top,:,:3] = 62
    iris_pixels[:,:,3] = np.array(mask)
    iris = Image.fromarray(iris_pixels)
    aperture = Image.new('L',source.size)
    ImageDraw.Draw(aperture).polygon(APERTURES[side],fill=255)
    pixels = np.array(eye)
    original = np.array(source)
    inside = np.array(aperture) > 0
    removed = (np.array(mask)>0) & inside
    # Row samples retain the original upper-lid shading and lower white gradient.
    colors = np.full((source.height,1,3),240,dtype=np.uint8)
    for y in np.where(inside.any(axis=1))[0]:
        candidates = original[y, inside[y] & ~removed[y], :3]
        value = np.percentile(candidates, 80, axis=0) if len(candidates) else np.array([239]*3)
        colors[y,0] = np.clip(value, 195, 250).astype(np.uint8)
    colors = np.array(Image.fromarray(colors).filter(ImageFilter.GaussianBlur(2.5)))
    for y in np.where(inside.any(axis=1))[0]:
        pixels[y, inside[y], :3] = colors[y,0]
    pixels[:,:,3] = np.where(inside,pixels[:,:,3],0)
    return Image.fromarray(pixels), iris


def add_hand_bones(bones):
    bones.update({
        'wrist-right': {'parent':'arm-right', 'pivot':[744,704]},
        'index-right': {'parent':'wrist-right', 'pivot':[765,580]},
        'fingers-right': {'parent':'wrist-right', 'pivot':[749,643]},
    })


def hand_weights(point):
    x,y = point
    clamp = lambda value: max(0, min(1, value))
    index = clamp((597-y)/28)
    fingers = (1-index)*clamp((759-x)/40)*clamp((y-592)/24)*clamp((697-y)/26)
    wrist = (1-index-fingers)*clamp((716-y)/36)
    return [[bone,round(weight,6)] for bone,weight in [
        ('arm-right',1-index-fingers-wrist),('wrist-right',wrist),('index-right',index),('fingers-right',fingers)
    ] if weight > 0]
