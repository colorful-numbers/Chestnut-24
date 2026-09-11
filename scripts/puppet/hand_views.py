"""Directional hand surfaces from existing front, back and side reference art.

All surfaces remain in one atlas. Visibility follows hand yaw, independently of
emotion names; back/side surfaces avoid folding a palm texture inside out.
"""
from PIL import Image, ImageChops, ImageOps
from hand_art import polygon, cut, HANDS
from parts import PARTS

BACK_FINGERS={
 'index':([(784,606),(779,573),(772,551),(733,533),(726,531),(714,535),(696,536),(694,541),(698,547),(714,553),(729,554),(753,567),(768,599)],[[776,599],[759,562],[727,544],[699,541]]),
 'middle':([(790,626),(765,608),(740,579),(731,569),(724,570),(704,577),(696,590),(690,605),(688,615),(693,617),(713,596),(728,589),(753,611),(781,633)],[[780,625],[730,579],[709,591],[691,609]]),
 'ring':([(780,647),(754,630),(727,611),(716,608),(709,612),(695,628),(688,632),(687,626),(691,612),(710,594),(718,594),(742,610),(767,624)],[[771,645],[725,608],[705,622],[689,632]]),
 'pinky':([(752,658),(732,644),(716,633),(709,638),(704,656),(695,664),(689,662),(691,645),(695,633),(707,620),(715,620),(738,638)],[[749,654],[716,632],[708,651],[693,660]]),
 'thumb':([(737,667),(730,690),(722,697),(715,686),(713,669),(711,648),(716,642),(724,656)],[[733,672],[725,688],[717,672],[715,651]]),
}
SIDE_OUTLINE=[(362,471),(371,481),(379,498),(376,523),(381,537),(393,553),(404,564),
 (390,538),(391,508),(393,485),(397,480),(402,484),(411,497),(414,509),(412,528),
 (426,549),(439,554),(449,563),(484,574),(511,587),(524,599),(530,616),(528,643),
 (527,661),(465,661),(465,647),(454,631),(429,617),(402,603),(392,596),(382,579),
 (369,560),(359,543),(356,530),(358,505)]

SIDE_FINGERS={
 'index': ([(393,551),(389,534),(390,507),(393,483),(398,479),(406,489),(414,508),(412,528),(427,550),(439,555),(443,570),(423,582)],
           [[430,578],[401,543],[403,514],[398,484]]),
 'middle': ([(400,600),(383,580),(368,559),(358,541),(356,529),(359,499),(361,471),(369,478),(378,497),(376,522),(382,539),(395,556),(412,576)],
            [[402,597],[372,546],[369,512],[365,478]]),
 'thumb': ([(465,620),(451,600),(430,586),(413,577),(414,565),(427,552),(440,555),(452,565),(481,575),(507,587),(516,600)],
           [[489,609],[467,588],[440,575],[419,573]]),
}


def add_hand_views(layers,bones,root):
    views={side:{} for side in HANDS}
    for side,hand in HANDS.items():
        palm=f'hand-front-{side}'
        bones[palm]={'parent':f'wrist-{side}','pivot':hand['wrist'],'armSide':side,'segment':'palm'}
        views[side]['front']={'wrist':hand['wrist'],'scale':1,'palm':palm,
            'fingers':{name:{'joints':info['joints'],'rest':info['rest'],
                'bones':[f'{name}-{side}-{j}' for j in range(3)],
                'fold':[bones[f'{name}-{side}-{j}']['foldAngle'] for j in range(3)]}
                for name,info in hand['fingers'].items()}}
    for i,(name,image,bone,metadata) in enumerate(layers):
        if metadata['kind'] in ('palm','finger'):
            if metadata['kind']=='palm':bone=f"hand-front-{metadata['armSide']}"
            layers[i]=(name,image,bone,{**metadata,'handView':'front'})
    back=Image.open(root/'public/characters/artifact101/expression-neutral.png').convert('RGBA')
    side=Image.open(root/'public/characters/artifact101/expression-tired.png').convert('RGBA')
    back_outline=[(x,765 if y==721 else y) for x,y in next(points for name,_,points in PARTS['artifact101'] if name=='hand-right')]
    for arm_side in ['left','right']:
        for view,source,outline,origin,flip in [
            ('back',back,back_outline,[746,735],arm_side=='left'),
            ('side',side,SIDE_OUTLINE,[490,646],arm_side=='right'),
        ]:
            transform=lambda point:[1024-point[0],point[1]] if flip else list(point)
            art=ImageOps.mirror(source) if flip else source
            wrist=transform(origin);name=f'hand-{view}-{arm_side}'
            bones[name]={'parent':f'wrist-{arm_side}','pivot':wrist,'armSide':arm_side,
                         'segment':'palm-view','nominalScale':0.75}
            data={'wrist':wrist,'scale':0.75,'palm':name,'fingers':{}}
            views[arm_side][view]=data
            surface=cut(art,polygon(art.size,[transform(p) for p in outline]))
            masks=Image.new('L',art.size)
            pieces=[]
            for digit,(boundary,joints) in (BACK_FINGERS if view=='back' else SIDE_FINGERS).items():
                area=polygon(art.size,[transform(p) for p in boundary])
                masks=ImageChops.lighter(masks,area)
                finger_name=f'{view}-{digit}-{arm_side}'
                positions=[transform(p) for p in joints]
                names=[f'{finger_name}-{i}' for i in range(3)]
                rest=({'index':0.65,'thumb':0.4,'middle':1,'ring':1,'pinky':0.9} if view=='back' else {'index':0.05,'middle':0.2,'thumb':0.6})[digit]
                for i,joint in enumerate(names):
                    bones[joint]={'parent':name if i==0 else names[i-1],'pivot':positions[i],
                                  'tip':positions[i+1],'armSide':arm_side,'finger':digit,
                                  'restCurl':rest,'foldAngle':(0.16 if flip else -0.16)*(1 if i else 0.4)}
                data['fingers'][digit]={'joints':positions,'rest':rest,'bones':names,
                    'fold':[bones[joint]['foldAngle'] for joint in names]}
                pieces.append((finger_name,cut(surface,area),names[0],{'kind':'finger','armSide':arm_side,
                               'handView':view,'joints':positions,'fingerBones':names}))
            # Small finger rotations keep source overlaps covered. Each finger
            # is its own PNG/bone surface, drawn over this palm's continuous skin.
            palm=cut(surface,ImageChops.invert(masks))
            layers.append((name,palm,name,{'kind':'palm','armSide':arm_side,'handView':view}))
            layers.extend(pieces)
            if view=='side':
                # Hidden fingers still have landmarks for projection/occlusion;
                # no invented painted fingers are placed on the edge-on surface.
                for digit,points,rest in [
                    ('ring',[[408,602],[384,559],[374,522],[369,489]],0.25),
                    ('pinky',[[417,606],[397,576],[383,549],[378,526]],0.4),
                ]:data['fingers'][digit]={'joints':[transform(p) for p in points],'rest':rest,'bones':[],'fold':[0.04,0.1,0.1]}
    return views
