"""Artifact101 raster authoring; Pillow/numpy only, no inference or file writes.

Call clean_secondary_art(layers, under, source, root) AFTER complete_arm_art and
feature extraction, BEFORE rebuild_hands and packing. Inputs are 1024x1536 RGBA;
under must already be green-keyed. Mutates layers in place (returns None), and
cleans the supplied under image's baked tie. source is never modified. root is
the repository Path. Only the focused portrait's exposed back-hair is borrowed.

Merge bones.update(secondary_bones()) after the base/hand/upper-arm bones. Pivots and
mesh vertices are absolute canvas pixels. Metadata contains an explicit mesh
(vertices, triangles, normalized bone weights); preserve it when packing.
The existing packer's **metadata already overrides its default rigid mesh.
Physics values are spring stiffness, damping and angular gain for integration;
this module does not implement runtime physics. Draw order is back to front.
No expression-dependent assets are authored. PNG/ORA export stays with caller.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SIZE = (1024, 1536)

# The second bow tail shares the visible forked ribbon, not an invented bow.
TRACES = {
    'braid': [(340,446),(356,469),(377,506),(401,542),(426,578),
              (438,612),(430,637),(435,666),(432,684),(413,709),
              (429,738),(431,754),(417,781),(412,801),(388,808),
              (372,775),(358,753),(351,723),(358,702),(339,683),
              (340,665),(335,635),(340,591),(324,558),(319,524),
              (310,496),(306,473),(317,500),(337,528),(333,490)],
    'braid-tie': [(383,799),(391,796),(408,797),(416,802),(414,845),
                  (416,854),(397,853),(381,856),(380,849),(382,807)],
    'braid-tip': [(385,850),(412,850),(417,869),(423,892),(422,914),
                  (412,939),(397,953),(380,962),(356,965),(340,959),
                  (326,949),(348,954),(366,952),(382,944),(355,946),
                  (335,938),(323,925),(343,934),(363,933),(383,919),
                  (354,924),(337,915),(329,897),(345,908),(366,899),
                  (371,882),(377,864)],
    'tie-knot': [(516,713),(531,696),(538,680),(548,703),(558,682),
                 (568,702),(578,721),
                 (570,746),(567,768),(531,770),(526,748)],
    'tie': [(533,764),(565,764),(571,787),(581,867),(591,963),
            (600,1096),(581,1119),(552,1154),(527,1131),(499,1098),
            (509,988),(519,872),(528,794)],
    'ribbon': [(306,637),(335,628),(358,642),(355,669),(328,687),
               (304,682),(317,657)],
    'ribbon-loop-left': [(230,611),(263,603),(292,601),(324,607),
                         (340,621),(337,648),(299,664),(259,681),
                         (240,696),(233,677),(228,647)],
    'ribbon-loop-right': [(240,695),(254,677),(282,663),(319,652),
                          (339,651),(342,671),(319,683),(287,695),
                          (259,700)],
    'ribbon-tail-left': [(301,690),(322,680),(301,711),(264,752),
                         (226,798),(191,835),(158,868),(127,869),
                         (149,839),(190,791),(233,749),(269,716)],
    'ribbon-tail-right': [(318,685),(328,680),(316,707),(285,747),
                          (255,785),(232,818),(205,849),(181,885),
                          (158,867),(188,834),(226,796),(264,751)],
    'sleeve-left': [(277,712),(292,712),(315,742),(328,835),
                    (340,934),(357,1015),(371,1095),(364,1161),
                    (315,1155),(246,1138),(196,1120),(154,1102),
                    (175,1022),(205,927),(234,827),(251,764)],
    'shirt': [(444,584),(474,581),(479,625),(549,677),(588,628),
              (586,584),(612,598),(684,642),(778,693),(753,819),
              (740,958),(725,1053),(705,1141),(675,1154),(590,1157),
              (468,1157),(398,1149),(371,1133),(366,1050),(344,915),
              (327,815),(306,746),(345,685),(412,645)],
}


def secondary_bones():
    """Fresh, parent-before-child definitions; merge after existing root bones."""
    specs = [
        ('hair-left', 'head', (407,280), (42,8,0.0010)),
        ('hair-right', 'head', (677,280), (45,8,0.0010)),
        ('tie-knot', 'torso', (547,711), (90,15,0.0005)),
        ('tie-tail', 'tie-knot', (548,766), (32,8,0.0030)),
        ('braid', 'hair-left', (344,451), (52,10,0.0015)),
        ('braid-tie', 'braid', (399,801), (70,12,0.0010)),
        ('braid-tip', 'braid-tie', (397,852), (34,8,0.0030)),
        ('ribbon-main', 'hair-left', (333,654), (80,13,0.0010)),
        ('ribbon-loop-left', 'ribbon-main', (322,645), (50,10,0.0020)),
        ('ribbon-loop-right', 'ribbon-main', (327,661), (48,10,0.0020)),
        ('ribbon-tail-left', 'ribbon-main', (313,689), (28,7,0.0030)),
        ('ribbon-tail-right', 'ribbon-main', (320,690), (31,8,0.0030)),
        ('sleeve-upper-left', 'upper-arm-left', (310,739), (85,14,0.0008)),
        ('sleeve-cuff-left', 'sleeve-upper-left', (266,1030), (40,9,0.0020)),
        ('sleeve-upper-right', 'upper-arm-right', (752,739), (85,14,0.0008)),
        ('sleeve-cuff-right', 'sleeve-upper-right', (833,977), (40,9,0.0020)),
    ]
    return {name: {'parent':parent, 'pivot':list(pivot),
                   'physics':dict(zip(('stiffness','damping','gain'), physics))}
            for name,parent,pivot,physics in specs}


def _mask(points):
    mask = Image.new('L', (SIZE[0]*2, SIZE[1]*2))
    ImageDraw.Draw(mask).polygon([(int(x*2),int(y*2)) for x,y in points], fill=255)
    return mask.resize(SIZE, Image.Resampling.LANCZOS)


def _cut(image, mask):
    result = image.copy()
    result.putalpha(ImageChops.multiply(image.getchannel('A'), mask))
    # Transparent texels cannot carry adjacent cloth/hair into an atlas filter.
    pixels = np.array(result)
    pixels[pixels[:,:,3] == 0] = 0
    return Image.fromarray(pixels)


def _patch(image, donor, area, feather=3):
    mask = _mask(area).filter(ImageFilter.GaussianBlur(feather))
    return Image.composite(donor, image, mask)


def _untie(image, points):
    """Clone adjacent cloth rows across the tie, including its antialias fringe.

    Sampling both sides retains the painted lighting gradient. Only existing
    cloth pixels are used; no solid-color fill or residual tie is stretched.
    """
    area = _mask(points).filter(ImageFilter.MaxFilter(21))
    pixels = np.array(image)
    donor = pixels.copy()
    alpha = np.array(area)
    for y in np.flatnonzero(alpha.any(axis=1)):
        xs = np.flatnonzero(alpha[y])
        left, right = int(xs[0]), int(xs[-1])
        width = right-left+1
        t = np.linspace(0,1,width)[:,None]
        # Average narrow donor bands: repeating their samples creates visible
        # comb-shaped seams at the collar and waist.
        a = pixels[y,left-22:left-12,:3].mean(axis=0)
        b = pixels[y,right+12:right+22,:3].mean(axis=0)
        donor[y,left:right+1,:3] = np.round(a*(1-t)+b*t).astype('uint8')
    return Image.composite(Image.fromarray(donor), image,
                           area.filter(ImageFilter.GaussianBlur(5)))


def _back_hair(source, donor):
    left = _cut(source, _mask([(234,300),(292,180),(405,93),(548,58),
        (576,115),(489,231),(410,345),(398,435),(420,498),(451,546),
        (477,564),(476,584),(455,592),(430,622),(405,614),(341,599),
        (306,598),(288,585),(277,554),(261,514),(253,469),(237,435)]))
    # A continuous hidden lock connects the bob to the long visible ends. Its
    # texture is a clean vertical hair strip, warped only behind ribbon/sleeve.
    strip = source.crop((268,406,330,581)).resize((96,610), Image.Resampling.BICUBIC)
    bridge = Image.new('RGBA', SIZE)
    for y in range(560,1150):
        center = np.interp(y,[560,650,700,820,920,1030,1150],[314,356,337,275,239,187,151])
        width = int(np.interp(y,[560,700,920,1150],[65,66,64,42]))
        row = strip.crop((0,y-560,96,y-559)).resize((width,1),Image.Resampling.BICUBIC)
        bridge.paste(row,(round(center-width/2),y))
    # Preserve the source's fine exterior silhouette; do not copy sleeve stripes.
    ends = _cut(source, _mask([(190,924),(166,997),(142,1057),(126,1111),
        (121,1153),(127,1212),(141,1260),(167,1304),(205,1330),
        (210,1325),(180,1306),(164,1279),(191,1294),(221,1295),
        (227,1280),(194,1275),(170,1258),(158,1224),(151,1182),
        (154,1143),(170,1152),(180,1210),(203,1248),(232,1265),
        (237,1255),(206,1234),(192,1206),(186,1161),(199,1145),
        (174,1130),(155,1104),(168,1040),(197,955)]))
    exclude = _mask(TRACES['sleeve-left']).filter(ImageFilter.MaxFilter(3))
    arm = _mask([(239,1128),(355,1152),(331,1250),(297,1360),(195,1360),
                  (219,1260),(237,1175)])
    ends = _cut(ends,ImageChops.invert(ImageChops.lighter(exclude,arm)))
    bridge = _cut(bridge,source.getchannel('A'))
    bridge = _cut(bridge,ImageChops.invert(_mask([(157,1106),(230,1130),
        (230,1360),(100,1360),(100,1150),(128,1150),(136,1120)])))
    bridge.alpha_composite(ends)
    bridge.alpha_composite(left)
    # The focused raster exposes the lower right bob hidden by the neutral hand.
    donor = donor.copy()
    donor.paste(donor.crop((689,454,724,550)).resize((40,100),
                Image.Resampling.BICUBIC),(644,450))
    blend = Image.fromarray(np.uint8(np.tile(
        np.clip((np.arange(1536)-477)/35,0,1)[:,None],(1,1024))*255))
    art = Image.composite(donor,source,blend)
    right = _cut(art, _mask([(572,80),(671,89),(751,178),(790,280),
        (806,435),(804,500),(782,559),(760,590),(715,613),(678,624),
        (649,628),(625,614),(590,596),(590,547),(626,526),(650,516),
        (677,472),(678,451),(694,404),(695,350),(651,257),(586,196)]))
    bed = Image.new('RGBA',SIZE)
    bed.paste(donor.crop((695,463,747,595)).resize((105,175),
              Image.Resampling.BICUBIC),(588,449))
    bed = _cut(bed,_mask([(679,440),(692,493),(661,539),(632,605),
                          (592,607),(585,576),(590,546),(632,512)]))
    bed.alpha_composite(right)
    return bridge, bed


FLOATING_HAIR = {
    'left': [(225,418),(274,418),(278,503),(297,535),(338,575),
             (338,608),(278,608),(237,545)],
    'right': [(725,245),(820,245),(820,639),(681,639),(697,596),
              (725,574),(743,551),(753,525),(759,482),(756,438),
              (751,382),(740,320)],
}


def _floating_reference(donor):
    """Hair-only alpha for the donor's open loops, including the bow behind one.

    The focused raster exposes the loose strands; neutral has opaque white hair
    in those openings. Below the left bob the visible background is dark ribbon,
    so its opaque source alpha is not evidence of hair. Limit material separation
    to that traced bow area, preserving grayscale shading everywhere else.
    """
    ribbon = _mask([(210,564),(340,564),(340,611),(210,611)])
    gray = np.array(donor)[:,:,:3].mean(axis=2)
    hair = Image.fromarray(np.uint8(np.clip((gray-120)/60,0,1)*255))
    alpha = ImageChops.darker(donor.getchannel('A'),
        Image.composite(hair,Image.new('L',SIZE,255),ribbon))
    result = donor.copy()
    result.putalpha(alpha)
    return _cut(result,Image.new('L',SIZE,255))


def _floating_hair(image, reference, side, repaint=False):
    """Preserve traced negative space after all hidden underpainting is applied."""
    area = _mask(FLOATING_HAIR[side])
    result = Image.composite(reference,image,area) if repaint else image.copy()
    # Min, rather than multiply, retains the original antialiasing at each edge.
    # Apply this to bangs too: an opaque overlapping layer would refill the loop.
    limit = Image.composite(reference.getchannel('A'),Image.new('L',SIZE,255),area)
    result.putalpha(ImageChops.darker(result.getchannel('A'),limit))
    return _cut(result,Image.new('L',SIZE,255))


def _head(old, under, source):
    # Fit the bald scalp beneath the original hairline; retain the caller's
    # feature-erased face and the neutral raster's unoccluded neck.
    bald = under.transform(SIZE, Image.Transform.AFFINE, (1,0,0,0,0.8,47),
                           Image.Resampling.BICUBIC)
    area = _mask([(350,100),(710,100),(710,390),
        (683,391),(685,424),(666,456),(653,483),(634,516),
        (590,549),(588,619),(550,675),(476,628),(477,548),(436,512),
        (412,476),(402,443),(395,433),(393,413),(397,399),(350,390)])
    face = _mask([(405,422),(420,433),(456,443),(496,429),(519,404),
        (581,404),(602,438),(646,438),(668,417),(679,420),(669,452),
        (657,488),(642,515),(592,555),(540,576),(480,550),(439,520),
        (417,489)])
    bald = Image.composite(old, bald, face.filter(ImageFilter.GaussianBlur(1)))
    neck = _mask([(478,549),(539,575),(588,550),(585,619),(550,673),(477,625)])
    bald = Image.composite(source,bald,neck)
    return _cut(bald, area)


def _ribbon(source, name):
    # The bow's roots are hidden by the braid and blouse. Complete those roots
    # from the bow's own dark fabric, never the white occluders in the raster.
    fabric = Image.new('RGBA',SIZE)
    fabric.paste(source.crop((292,655,316,673)).resize((180,240),
                 Image.Resampling.BICUBIC),(220,590))
    if name == 'ribbon':
        art = fabric
    else:
        area = ([(320,590),(390,590),(390,720),(320,720)] if 'loop' in name
                else [(246,685),(370,665),(390,800),(256,777)])
        art = _patch(source,fabric,area,2)
        bright = np.array(art)[:,:,:3].mean(axis=2)
        replace = Image.fromarray(np.uint8(np.clip((bright-150)/20,0,1)*255))
        art = Image.composite(fabric,art,replace)
    return _cut(art,_mask(TRACES[name]))


def _weights(point, bone, bones):
    parent = bones[bone]['parent']
    if bone.startswith('sleeve-upper-'):
        # World-space upper-arm segments move even vertices above the shoulder.
        # Anchor the whole shoulder row, then introduce arm motion over 100px.
        t = float(np.clip((point[1]-690)/100,0,1))
        arm = t*t*(3-2*t)
        t = float(np.clip((point[1]-790)/160,0,1))
        secondary = round(arm*t*t*(3-2*t),6)
        fixed = round(1-arm,6)
        values = [('torso',fixed),(parent,1-fixed-secondary),(bone,secondary)]
    else:
        pivot = bones[bone]['pivot']
        distance = np.hypot(point[0]-pivot[0],point[1]-pivot[1])
        weight = round(float(np.clip(distance/32,0,1)),6)
        values = [(parent,1-weight),(bone,weight)]
    return [[name,weight] for name,weight in values if weight>0]


def _metadata(image, bone, kind, bones):
    """Explicit independent skin weights; shoulder rows stay with the torso."""
    box = image.getbbox()
    if box is None:
        raise ValueError(f'Layers not authored: puppet/secondary-art — empty {bone}')
    x,y,right,bottom = box
    cols,rows = 6,max(3,min(36,(bottom-y)//25))
    pivot = bones[bone]['pivot']
    row_y = list(np.linspace(y,bottom,rows+1))
    if bone.startswith('sleeve-upper-'):
        row_y = sorted(set(row_y+[v for v in (690,704,739,760,790,950) if y<v<bottom]))
        rows = len(row_y)-1
    vertices,weights,triangles = [],[],[]
    for row in range(rows+1):
        for col in range(cols+1):
            point = [round(x+(right-x)*col/cols,3),round(float(row_y[row]),3)]
            vertices.append(point)
            weights.append(_weights(point,bone,bones))
    for row in range(rows):
        for col in range(cols):
            a = row*(cols+1)+col
            triangles.extend([[a,a+1,a+cols+2],[a,a+cols+2,a+cols+1]])
    return {'kind':kind, 'pivot':list(pivot),
            'mesh':{'vertices':vertices,'triangles':triangles,'weights':weights}}


def clean_secondary_art(layers, under, source, root):
    """Replace contaminated material layers and insert their articulated pieces.

    Existing face features, arms, hand, earring and skirt are retained. Bangs
    receive only alpha corrections where they overlap open floating-hair loops.
    Call once on the fresh authoring list, before exporting or rebuilding arms.
    Use the mutated under for any later overlap work, so a baked tie stays gone.
    """
    required = {'head','shirt','hair-back-left','hair-back-right','tie','braid',
                'ribbon','sleeve-left','sleeve-right'}
    originals = {name:(image,bone,meta) for name,image,bone,meta in layers}
    if not required <= originals.keys():
        raise ValueError('Layers not authored: puppet/secondary-art — missing '+
                         ', '.join(sorted(required-originals.keys())))
    for image in [under,source]+[part[0] for part in originals.values()]:
        if image.size != SIZE or image.mode != 'RGBA':
            raise ValueError('Layers not authored: puppet/secondary-art — expected 1024x1536 RGBA')
    path = Path(root)/'public/source/art-source/characters/artifact101/processed/expression-focused.png'
    with Image.open(path) as opened:
        donor = opened.convert('RGBA')
    if donor.size != SIZE:
        raise ValueError('Layers not authored: puppet/secondary-art — donor canvas differs')
    bones = secondary_bones()
    authored = {}
    clean_under = _untie(under,[(511,665),(577,665),(586,740),(607,1092),
                               (552,1132),(489,1090),(506,874),(521,741)])
    cloth = clean_under.transform(SIZE,Image.Transform.AFFINE,(1,0,0,0,1,-30),
                                   Image.Resampling.BICUBIC)

    def add(name, image, bone, kind='secondary'):
        authored[name] = (name,image,bone,_metadata(image,bone,kind,bones))

    hair_left,hair_right = _back_hair(source,donor)
    floating = _floating_reference(donor)
    hair_left = _floating_hair(hair_left,floating,'left',repaint=True)
    hair_right = _floating_hair(hair_right,floating,'right',repaint=True)
    add('hair-back-left',hair_left,'hair-left','hair')
    add('hair-back-right',hair_right,'hair-right','hair')
    for side in ('left','right'):
        name = 'bangs-'+side
        if name in originals:
            image,bone,meta = originals[name]
            authored[name] = (name,_floating_hair(image,floating,side),bone,meta.copy())
    for name in ('braid','braid-tie','braid-tip','tie','tie-knot','ribbon',
                 'ribbon-loop-left','ribbon-loop-right','ribbon-tail-left','ribbon-tail-right'):
        bone = {'tie':'tie-tail','ribbon':'ribbon-main'}.get(name,name)
        art = _ribbon(source,name) if name.startswith('ribbon') else _cut(source,_mask(TRACES[name]))
        if name == 'braid':
            art = _cut(art,_mask([(0,0),(1024,0),(1024,797),(0,797)]))
        elif name == 'braid-tip':
            tip = source.transform(SIZE,Image.Transform.AFFINE,(1,0,0,0,1,10))
            art = _patch(art,tip,[(378,845),(416,845),(416,856),(378,856)],1)
            art = _cut(art,_mask(TRACES[name]))
        add(name,art,bone,
            'hair' if name in ('braid','braid-tip') else 'secondary')

    left = _cut(source,_mask(TRACES['sleeve-left']))
    left = _patch(left,cloth,[(320,810),(390,810),(390,1000),(343,1000),(325,900)],2)
    left = _cut(left,_mask(TRACES['sleeve-left']))
    right = originals['sleeve-right'][0].copy()
    yy,xx = np.indices((SIZE[1],SIZE[0]))
    for side,sleeve,seam in [('left',left,1008+(xx-170)*0.28),
                            ('right',right,1000-(xx-750)*0.23)]:
        # Overlap belongs to the same fabric, with the visible cuff drawn last.
        upper = Image.fromarray(np.uint8(np.clip((seam+5-yy)*255,0,255)))
        cuff = Image.fromarray(np.uint8(np.clip((yy-seam+1)*255,0,255)))
        add('sleeve-'+side,_cut(sleeve,upper),'sleeve-upper-'+side)
        add('sleeve-cuff-'+side,_cut(sleeve,cuff),'sleeve-cuff-'+side)

    shirt = _cut(cloth,_mask(TRACES['shirt']))
    collar = ImageChops.lighter(
        _mask([(441,584),(474,580),(477,620),(548,677),(534,677),
               (529,695),(519,719),(491,762),(433,720),(415,653)]),
        _mask([(548,677),(588,620),(586,582),(618,599),(656,643),
               (684,665),(658,707),(607,763),(573,720),(559,680)]))
    collar_art = _untie(source,[(518,699),(571,699),(581,735),(569,773),
                               (523,773),(514,735)])
    collar_art = _patch(collar_art,cloth,[(405,578),(453,578),(453,704),
                                        (409,715)],3)
    shirt.alpha_composite(_cut(collar_art,collar))
    right_cloth = Image.new('RGBA',SIZE)
    right_cloth.paste(cloth.crop((627,820,692,1157)).resize((100,337),
                      Image.Resampling.BICUBIC),(675,820))
    shirt = _patch(shirt,right_cloth,[(700,842),(763,842),(748,1150),
                                     (690,1150)],4)
    shirt = _cut(shirt,_mask(TRACES['shirt']))
    head = _head(originals['head'][0],clean_under,source)
    for name,image in [('shirt',shirt),('head',head)]:
        _,bone,meta = originals[name]
        authored[name] = (name,image,bone,{**meta,'kind':'part'})

    groups = {'tie':['tie','tie-knot'], 'braid':['braid-tip','braid','braid-tie'],
              'ribbon':['ribbon-tail-left','ribbon-tail-right','ribbon-loop-left',
                        'ribbon-loop-right','ribbon'],
              'sleeve-left':['sleeve-left','sleeve-cuff-left'],
              'sleeve-right':['sleeve-right','sleeve-cuff-right']}
    children = {name for group in groups.values() for name in group}-groups.keys()
    result = []
    for part in layers:
        name = part[0]
        if name in children:
            continue
        if name in authored:
            result.extend(authored[item] for item in groups.get(name,[name]))
        else:
            result.append(part)
    under.paste(clean_under)
    layers[:] = result
