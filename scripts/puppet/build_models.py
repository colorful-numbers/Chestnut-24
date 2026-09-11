"""Build two unified, editable layered models from traced art + underpaintings.

Requires Pillow and numpy. No inference is performed by this reproducible step.
"""
from pathlib import Path
import io
import json
import zipfile
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from parts import PARTS, PIVOTS, BROWS
from articulation import APERTURES, separate_iris, hand_weights
from arm_art import complete_arm_art
from hand_art import rebuild_hands, finger_weights
from secondary_art import clean_secondary_art, secondary_bones
from face_art import articulate_face
from hand_views import add_hand_views

ROOT = Path(__file__).resolve().parents[2]
SIZE = (1024, 1536)
CONTOURS = json.loads((Path(__file__).parent / 'eye_contours.json').read_text())
LANDMARKS = json.loads((Path(__file__).parent / 'landmarks.json').read_text())


def polygon(points):
    mask = Image.new('L', SIZE)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask


def cut(source, mask):
    layer = source.copy()
    layer.putalpha(ImageChops.multiply(source.getchannel('A'), mask))
    return layer


def png_bytes(image):
    output = io.BytesIO()
    image.save(output, format='PNG')
    return output.getvalue()


def extend(layer, distance=8):
    """Paint a small hidden joint margin by propagating the part's own edge color.

    This is overlap authoring, never a copy of the neighbouring arm/hair material.
    The margin is hidden in the neutral assembly and limited by the rig range.
    """
    pixels = np.array(layer)
    valid = pixels[:, :, 3] > 160
    for _ in range(distance):
        sums = np.zeros((*valid.shape, 3), np.float32)
        count = np.zeros(valid.shape, np.float32)
        for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
            v = np.roll(valid, (dy, dx), (0, 1))
            if dy: v[0 if dy > 0 else -1, :] = False
            if dx: v[:, 0 if dx > 0 else -1] = False
            sums += np.roll(pixels[:, :, :3], (dy, dx), (0, 1)) * v[:, :, None]
            count += v
        add = ~valid & (count > 0)
        pixels[add, :3] = (sums[add] / count[add, None]).astype(np.uint8)
        pixels[add, 3] = 255
        valid |= add
    return Image.fromarray(pixels)


def key_green(source):
    pixels = np.array(source.convert('RGBA'))
    rgb = pixels[:, :, :3].astype(float)
    excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
    pixels[:, :, 3] = np.clip(255 - excess * 3, 0, 255).astype(np.uint8)
    # Monochrome source: remove residual green at antialiased edges.
    pixels[:, :, 1] = ((rgb[:, :, 0] + rgb[:, :, 2]) / 2).astype(np.uint8)
    return Image.fromarray(pixels)


def mesh(bounds, bone, kind='part', metadata=None):
    x, y, w, h = bounds
    cols, rows = (max(12,w//4) if kind=='lash' else 4, max(3, min(20, h // 40)))
    if kind in ('hand', 'forearm'): cols, rows = 16, 22
    if kind=='finger': cols,rows=max(3,min(8,w//18)),max(6,min(16,h//18))
    if kind=='limb': cols,rows=6,14
    vertices, triangles, weights = [], [], []
    for row in range(rows + 1):
        for col in range(cols + 1):
            vertices.append([round(x + col * w / cols, 3), round(y + row * h / rows, 3)])
            point=vertices[-1]
            if kind=='finger': bind=finger_weights(point,metadata)
            elif kind=='side-hand':
                blend=max(0,min(1,(615-point[1])/65))
                bind=[[name,weight] for name,weight in [(metadata['fingerBone'],blend),(bone,1-blend)] if weight>0]
            elif kind=='limb':
                wrist=metadata['wrist']
                blend=max(0,min(1,(wrist[1]+80-point[1])/65))
                bind=[[name,weight] for name,weight in [(bone,1-blend),(f"wrist-{metadata['armSide']}",blend)] if weight>0]
            else: bind=hand_weights(point) if kind in ('hand','forearm') else [[bone,1]]
            weights.append(bind)
    for row in range(rows):
        for col in range(cols):
            a = row * (cols + 1) + col
            triangles += [[a, a + 1, a + cols + 2], [a, a + cols + 2, a + cols + 1]]
    return {'vertices': vertices, 'triangles': triangles, 'weights': weights}


def build(character):
    print(f'Building {character}: extracting face and source layers',flush=True)
    folder = ROOT / 'public' / 'characters' / 'models' / character
    (folder / 'layers').mkdir(parents=True, exist_ok=True)
    master = ROOT / 'public' / 'source' / 'live2d' / character
    master.mkdir(parents=True, exist_ok=True)
    source = Image.open(ROOT / 'public' / 'characters' / character / 'expression-neutral.png').convert('RGBA')
    skin = Image.open(ROOT / 'public' / 'source' / 'imagegen' / f'{character}-skin-plate.png').convert('RGBA')
    under = key_green(Image.open(ROOT / 'public' / 'source' / 'imagegen' / f'{character}-underbody.png'))
    visible = source.copy()
    features = []
    lm = LANDMARKS[character]['neutral']
    for i, contour in enumerate(CONTOURS[character]['neutral']):
        box = lm['eyes'][i]
        mask = polygon(contour).filter(ImageFilter.MaxFilter(15))
        pivot = [(box[0]+box[2])/2, (box[1]+box[3])/2]
        # Extract the actual upper lash ink, preserving its thickness on closure.
        pixels = np.array(source)
        yy,xx = np.indices((SIZE[1],SIZE[0]))
        slope = -0.3 if character=='qi' else 0
        candidate = (pixels[:,:,:3].mean(2)<150) & (np.array(mask)>0)
        upper=np.zeros(candidate.shape,bool)
        for x in range(max(0,box[0]-12),min(SIZE[0],box[2]+13)):
            ys=np.where(candidate[:,x] & (yy[:,x]<pivot[1]+(x-pivot[0])*slope-3))[0]
            if len(ys): upper[ys[ys<=ys[0]+7],x]=True
        lashmask = ImageChops.multiply(mask,Image.fromarray((upper*255).astype(np.uint8)))
        lash = cut(source,lashmask)
        rest=[]
        for x in range(box[0]-12,box[2]+13):
            ys=np.where(np.array(lashmask)[:,x]>0)[0]
            if len(ys): rest.append([x,float(np.median(ys))])
        eye = cut(source,ImageChops.subtract(mask,lashmask))
        metadata = {'pivot':pivot,'kind':'eye','slope':slope,'aperture':contour}
        iris = None
        if character == 'artifact101':
            frame = cut(eye,ImageChops.invert(polygon(APERTURES[i])))
            eye, iris = separate_iris(source, eye, i)
            metadata['aperture'] = APERTURES[i]
        features.append((f'eye-{i}',eye,'head',metadata))
        if iris is not None:
            features.append((f'iris-{i}',iris,'head',{
                'pivot':pivot,'kind':'iris','slope':slope,'clipTo':f'eye-{i}','gazeRange':[10,5],
            }))
            features.append((f'eye-frame-{i}',frame,'head',{'pivot':pivot,'kind':'eye','slope':slope}))
        features.append((f'lash-{i}',lash,'head',{'pivot':pivot,'kind':'lash','slope':slope,'restCurve':rest}))
        visible = Image.composite(skin, visible, mask.filter(ImageFilter.GaussianBlur(1)))
    for i, contour in enumerate(BROWS[character]):
        mask = polygon(contour)
        box = mask.getbbox()
        features.append((f'brow-{i}', cut(source, mask), 'head', {'pivot':[(box[0]+box[2])/2, (box[1]+box[3])/2], 'kind':'brow', 'side':i}))
        visible = Image.composite(skin, visible, mask.filter(ImageFilter.GaussianBlur(1)))
    box = lm['mouth']
    mask = Image.new('L', SIZE)
    ImageDraw.Draw(mask).ellipse(box, fill=255)
    features.append(('mouth', cut(source, mask), 'head', {'pivot':[(box[0]+box[2])/2, (box[1]+box[3])/2], 'kind':'mouth'}))
    visible = Image.composite(skin, visible, mask.filter(ImageFilter.GaussianBlur(1)))
    visible.putalpha(source.getchannel('A'))

    claimed = Image.new('L', SIZE)
    layers, overlap_masks = [], {}
    # Source parts are disjoint; margins are added only behind an occluding part.
    for name, bone, points in PARTS[character]:
        area = polygon(points)
        mask = ImageChops.subtract(area, claimed)
        foreground = claimed
        claimed = ImageChops.lighter(claimed, area)
        overlap_masks[name] = claimed.copy()
        layer = cut(visible, mask)
        if not layer.getbbox():
            raise ValueError(f'Model not built: puppet/authoring — empty {character}/{name}')
        # Do not grow exterior silhouettes. Grow only into source-covered pixels
        # assigned to a foreground part (joints, hair roots, collar and fingers).
        allowance = ImageChops.lighter(mask, ImageChops.multiply(foreground, area.filter(ImageFilter.MaxFilter(21))))
        margin = cut(extend(layer, 10), ImageChops.multiply(source.getchannel('A'), allowance))
        margin.alpha_composite(layer)
        kind = 'hair' if 'hair' in name or 'bangs' in name or name=='braid' else 'part'
        if character == 'artifact101' and name == 'hand-right': bone, kind = 'wrist-right', 'hand'
        if character == 'artifact101' and name == 'arm-right': kind = 'forearm'
        layers.append((name, margin, bone, {'kind':kind}))
    residual = cut(visible, ImageChops.invert(claimed))
    if residual.getbbox():
        # Tracing remainder follows its neighbouring material, never a static
        # full-body layer that would detach from the moving sleeves.
        yy,xx=np.indices((SIZE[1],SIZE[0]))
        regions = [('hair-back-left',(yy<600)&(xx<512)),('hair-back-right',(yy<600)&(xx>=512)),
                   ('sleeve-left',(yy>=600)&(xx<400)),('sleeve-right',(yy>=600)&(xx>700)),
                   ('skirt',(yy>=600)&(xx>=400)&(xx<=700))]
        for name,region in regions:
            index=next(i for i,part in enumerate(layers) if part[0]==name)
            layers[index][1].alpha_composite(cut(residual,Image.fromarray((region*255).astype(np.uint8))))
    layers.reverse()
    # Full generated overlap beds are split between the head, torso and skirt.
    # They never contain a second arm, hair lock or face feature.
    ny = PIVOTS[character]['head'][1]
    waist = PIVOTS[character]['torso'][1]
    for name, bone, top, bottom in [('skirt','root',waist,1536), ('shirt','torso',ny,waist+16), ('head','head',0,ny+24)]:
        target = next(i for i, part in enumerate(layers) if part[0]==name)
        mask = polygon([(0,top),(1024,top),(1024,bottom),(0,bottom)])
        mask = ImageChops.multiply(mask, ImageChops.multiply(source.getchannel('A'), overlap_masks[name]))
        base = cut(under, mask)
        base.alpha_composite(layers[target][1])
        layers[target] = (name, base, bone, layers[target][3])
    layers.extend(features)
    if character == 'artifact101':
        print('Authoring articulated hands, face, clothing and hair attachments',flush=True)
        articulate_face(layers,SIZE)
        donor = Image.open(ROOT / 'public/source/art-source/characters/artifact101/processed/expression-focused.png').convert('RGBA')
        complete_arm_art(layers, under, donor)
        clean_secondary_art(layers,under,source,ROOT)
        hand_bones=rebuild_hands(layers,Image.open(ROOT/'public/characters/artifact101/expression-happy.png').convert('RGBA'))
        hand_views=add_hand_views(layers,hand_bones,ROOT)

    parents = {'root':None, 'torso':'root', 'head':'torso', 'arm-left':'torso', 'arm-right':'torso', 'hair-left':'head', 'hair-right':'head'}
    bones = {name:{'parent':parents[name], 'pivot':pivot} for name,pivot in PIVOTS[character].items()}
    if character == 'artifact101':
        bones={name:bone for name,bone in bones.items() if not name.startswith('arm-')}
        bones.update(hand_bones)
        bones.update(secondary_bones())
    model = {'version':2, 'id':character, 'size':list(SIZE), 'atlas':f'/characters/models/{character}/texture.webp',
             'bones':bones, 'parts':{}, 'drawOrder':[], 'parameterLimits':{'headAngle':[-0.045,0.045], 'armAngle':[-0.009,0.009], 'eyeOpen':[0.015,1.15], 'smile':[-1,1]}}
    if character == 'artifact101':
        model['handViews']=hand_views
        model['parameterLimits'].pop('armAngle')
        model['parameterLimits'].update({'mouthOpen':[0,1],'pupilScale':[0.8,1.45],'irisScale':[1,1.08], 'gazeX':[-10,10], 'gazeY':[-5,5]})
        for side in ['left','right']:
            model['parameterLimits'].update({side+'HandYaw':[-1,1],side+'HandScale':[0.6,1],side+'HandAngle':[-3.14,3.14]})
            model['parameterLimits'].update({side+finger+'Curl':[0,1] for finger in ['Thumb','Index','Middle','Ring','Pinky']})
    atlas_width, x, y, row_h = 2048, 2, 2, 0
    print(f'Packing {len(layers)} layers and writing editable master',flush=True)
    packed = []
    for name, layer, bone, metadata in layers:
        box = layer.getbbox()
        crop = layer.crop(box)
        w,h = crop.size
        if x+w+2 > atlas_width: x,y,row_h = 2,y+row_h+4,0
        bounds = [box[0],box[1],w,h]
        crop.save(folder / 'layers' / f'{name}.png')
        part={'src':f'layers/{name}.png', 'bounds':bounds, 'atlas':[x,y,w,h], 'bone':bone, 'mesh':mesh(bounds,bone,metadata['kind'],metadata), **metadata}
        # Entirely transparent mesh cells need no Canvas clipping or draw call.
        # Keep a pixel margin for the renderer's antialiasing overlap.
        alpha=np.array(crop.getchannel('A'))
        visible=[]
        for triangle in part['mesh']['triangles']:
            points=[part['mesh']['vertices'][i] for i in triangle]
            left=max(0,int(np.floor(min(p[0] for p in points)-box[0]))-1)
            top=max(0,int(np.floor(min(p[1] for p in points)-box[1]))-1)
            right=min(w,int(np.ceil(max(p[0] for p in points)-box[0]))+2)
            bottom=min(h,int(np.ceil(max(p[1] for p in points)-box[1]))+2)
            if np.any(alpha[top:bottom,left:right]):visible.append(triangle)
        part['mesh']['triangles']=visible
        model['parts'][name] = part
        model['drawOrder'].append(name)
        packed.append((crop,x,y))
        x += w+4
        row_h = max(row_h,h)
    atlas = Image.new('RGBA',(atlas_width,y+row_h+2))
    for crop,x,y in packed: atlas.paste(crop,(x,y))
    atlas.save(folder / 'texture.webp',lossless=True,method=6)
    (folder / 'model.json').write_text(json.dumps(model,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')

    composed = Image.new('RGBA',SIZE)
    for _,layer,_,metadata in layers:
        if metadata.get('handView','front')=='front': composed.alpha_composite(layer)
    composed.save(master / 'assembled.png')
    # OpenRaster is an editable layered master supported by Krita/GIMP.
    doc = ET.Element('image', {'w':'1024','h':'1536','name':character,'version':'0.0.3'})
    stack = ET.SubElement(doc,'stack')
    with zipfile.ZipFile(master / f'{character}.ora','w',zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('mimetype','image/openraster',compress_type=zipfile.ZIP_STORED)
        for name,layer,_,metadata in reversed(layers):
            path = f'data/{name}.png'
            box=layer.getbbox()
            archive.writestr(path,png_bytes(layer.crop(box)))
            ET.SubElement(stack,'layer',{'name':name,'src':path,'x':str(box[0]),'y':str(box[1]),'opacity':'1.0','visibility':'visible' if metadata.get('handView','front')=='front' else 'hidden','composite-op':'svg:src-over'})
        archive.writestr('stack.xml',ET.tostring(doc))
        archive.writestr('mergedimage.png',png_bytes(composed))
        thumb = composed.copy();thumb.thumbnail((256,256))
        archive.writestr('Thumbnails/thumbnail.png',png_bytes(thumb))
    cols, tw, th = 5, 240, 285
    sheet = Image.new('RGB',(cols*tw,((len(layers)+cols-1)//cols)*th),'#333333')
    for i,(name,layer,_,_) in enumerate(layers):
        tile = layer.crop(layer.getbbox()); tile.thumbnail((tw-20,th-30))
        sx,sy = (i%cols)*tw,(i//cols)*th
        sheet.paste(tile,(sx+(tw-tile.width)//2,sy+25),tile)
        ImageDraw.Draw(sheet).text((sx+8,sy+7),name,fill='white')
    sheet.save(master / 'layers-contact.png')
    print(f'Built {character}: {len(layers)} independent layers, {len(bones)} bones, {atlas.size} texture',flush=True)
    return model


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--character', choices=list(PARTS))
    args = parser.parse_args()
    models = json.loads((ROOT / 'lib' / 'puppet' / 'rigs.json').read_text()) if args.character else {}
    models.update({character:build(character) for character in ([args.character] if args.character else PARTS)})
    (ROOT / 'lib' / 'puppet' / 'rigs.json').write_text(json.dumps(models,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
