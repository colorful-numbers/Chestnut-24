"""Two palms, ten fingers and both forearms, extracted from the happy reference.

The reference supplies complete visible limbs; pose changes only deform these
same parts. All boundaries and joints below are in the original source canvas.
"""
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HANDS = {
    'left': {
        'shoulder':[310,739], 'elbow':[225,1190], 'wrist':[243,898],
        'palm':[(177,800),(218,781),(270,779),(307,796),(325,820),(308,860),
                (278,887),(262,912),(215,917),(197,887),(183,858),(168,824)],
        'forearm':[(204,894),(277,894),(273,936),(271,966),(271,998),(273,1030),
                   (276,1060),(280,1090),(284,1115),(285,1141),(281,1169),(270,1195),
                   (248,1226),(233,1239),(219,1241),(201,1232),(190,1208),(178,1172),
                   (171,1146),(170,1122),(174,1095),(181,1065),(188,1030),(194,995),
                   (200,961),(204,934),(205,913)],
        'fingers':{
            'thumb':{'outline':[(270,815),(294,786),(311,756),(335,733),(350,725),
                                (360,726),(359,738),(344,762),(331,792),(321,825),(301,854)],
                     'joints':[[286,831],[311,785],[335,748],[353,728]],'rest':0},
            'index':{'outline':[(253,800),(251,760),(243,714),(236,675),(228,647),
                                (223,627),(226,619),(234,621),(245,636),(252,653),
                                (261,684),(268,721),(276,754),(291,787),(286,810)],
                     'joints':[[270,795],[255,737],[242,678],[230,628]],'rest':0},
            'middle':{'outline':[(238,739),(242,747),(252,772),(259,797),(263,817),
                                 (260,826),(252,828),(245,822),(236,803),(225,784),
                                 (214,761),(214,735),(221,724),(229,723)],
                      'joints':[[263,791],[231,738],[237,779],[255,820]],'rest':1},
            'ring':{'outline':[(216,746),(229,766),(240,792),(246,811),(245,824),
                               (238,829),(230,826),(218,814),(209,797),(196,781),
                               (186,765),(187,749),(194,740),(202,738)],
                    'joints':[[235,802],[202,751],[213,787],[237,821]],'rest':1},
            'pinky':{'outline':[(180,836),(168,817),(153,790),(139,764),(125,738),
                                (116,722),(114,713),(116,708),(123,711),(135,723),
                                (149,744),(166,766),(182,781),(198,804)],
                     'joints':[[183,817],[160,778],[137,741],[119,714]],'rest':0},
        },
    },
    'right': {
        'shoulder':[752,739], 'elbow':[843,1190], 'wrist':[800,916],
        'palm':[(735,817),(772,795),(823,795),(872,816),(883,844),(866,881),
                (833,917),(826,934),(775,934),(753,901),(739,859)],
        'forearm':[(779,913),(829,916),(833,959),(848,1031),(870,1094),(883,1136),
                   (892,1167),(887,1190),(872,1212),(856,1232),(840,1239),(826,1233),
                   (811,1213),(792,1175),(777,1138),(768,1101),(770,1052),(775,989)],
        'fingers':{
            'thumb':{'outline':[(781,851),(756,832),(739,801),(720,768),(701,747),
                                (696,737),(700,731),(710,733),(728,744),(744,762),
                                (757,787),(778,803),(800,819)],
                     'joints':[[780,850],[754,806],[730,768],[705,737]],'rest':0},
            'index':{'outline':[(778,810),(780,788),(797,754),(814,718),(833,681),
                                (849,654),(860,643),(866,642),(868,648),(863,663),
                                (848,694),(835,724),(822,754),(812,786),(808,814)],
                     'joints':[[795,805],[817,746],[841,692],[863,649]],'rest':0},
            'middle':{'outline':[(790,839),(784,835),(785,819),(793,798),(804,777),
                                 (817,755),(827,744),(838,741),(846,746),(849,755),
                                 (846,767),(834,791),(819,818),(806,838),(796,844)],
                      'joints':[[793,808],[836,752],[819,795],[797,837]],'rest':1},
            'ring':{'outline':[(808,846),(800,841),(802,830),(813,807),(827,784),
                               (845,764),(856,758),(865,759),(870,766),(872,778),
                               (866,789),(853,805),(836,827),(823,842),(816,847)],
                    'joints':[[816,817],[860,769],[837,806],[812,841]],'rest':1},
            'pinky':{'outline':[(850,835),(868,810),(885,792),(903,764),(921,741),
                                (936,730),(944,727),(948,730),(943,742),(927,766),
                                (913,791),(897,819),(878,848),(868,860)],
                     'joints':[[859,845],[890,804],[918,764],[941,734]],'rest':0},
        },
    },
}


def polygon(size, points):
    high=Image.new('L',(size[0]*3,size[1]*3))
    ImageDraw.Draw(high).polygon([(x*3,y*3) for x,y in points],fill=255)
    return high.resize(size,Image.Resampling.LANCZOS)


def cut(source, area):
    result=source.copy()
    result.putalpha(ImageChops.multiply(source.getchannel('A'),area))
    return result


def rebuild_hands(layers, source):
    layers[:]=[part for part in layers if part[0] not in ('hand-right','arm-right','arm-left')]
    bones={}
    for side,hand in HANDS.items():
        shoulder,elbow,wrist=hand['shoulder'],hand['elbow'],hand['wrist']
        bones[f'upper-arm-{side}']={'parent':'torso','pivot':shoulder,'tip':elbow,'armSide':side,'segment':'upper'}
        bones[f'arm-{side}']={'parent':f'upper-arm-{side}','pivot':elbow,'tip':wrist,'armSide':side,'segment':'forearm'}
        bones[f'wrist-{side}']={'parent':f'arm-{side}','pivot':wrist,'armSide':side,'segment':'palm'}
        forearm=cut(source,polygon(source.size,hand['forearm']))
        a=np.array(wrist,dtype=float);b=np.array(elbow,dtype=float);c=np.array(shoulder,dtype=float)
        delta=b-a;target=b-c
        angle=np.arctan2(target[1],target[0])-np.arctan2(delta[1],delta[0])
        co,si=np.cos(angle),np.sin(angle)
        rotation=np.array([[co,-si],[si,co]])*np.linalg.norm(target)/np.linalg.norm(delta)
        forward=np.eye(3);forward[:2,:2]=rotation;forward[:2,2]=c-rotation@a
        inverse=np.linalg.inv(forward)
        upper=forearm.transform(source.size,Image.Transform.AFFINE,tuple(inverse[:2].flat),Image.Resampling.BICUBIC)
        sleeve_index=next(i for i,p in enumerate(layers) if p[0]==f'sleeve-{side}')
        layers.insert(sleeve_index,(f'upper-arm-{side}',upper,f'upper-arm-{side}',{'kind':'part'}))
        layers.append((f'arm-{side}',forearm,f'arm-{side}',{'kind':'limb','armSide':side,'wrist':wrist}))
        palm=cut(source,polygon(source.size,hand['palm']))
        # Remove the overlying curled finger ink from the palm, using only a
        # smooth sample of this palm's own unobscured skin. The independent
        # finger layers restore the original creases/nails on top.
        cx,cy=(253,863) if side=='left' else (808,886)
        patch=source.crop((cx-18,cy-16,cx+18,cy+16)).resize(source.size).filter(ImageFilter.GaussianBlur(5))
        area=polygon(source.size,hand['palm'])
        replace=Image.new('L',source.size)
        for finger in ['index','middle','ring','pinky','thumb']:
            replace=ImageChops.lighter(replace,polygon(source.size,hand['fingers'][finger]['outline']))
        replace=ImageChops.multiply(replace.filter(ImageFilter.MaxFilter(9)),area)
        palm=Image.composite(patch,palm,replace)
        palm.putalpha(area)
        layers.append((f'hand-{side}',palm,f'wrist-{side}',{'kind':'palm','armSide':side}))
        for finger,info in hand['fingers'].items():
            art=cut(source,polygon(source.size,info['outline']))
            names=[f'{finger}-{side}-{i}' for i in range(3)]
            for i,name in enumerate(names):
                if i:
                    before=np.array(info['joints'][i])-info['joints'][i-1]
                    after=np.array(info['joints'][i+1])-info['joints'][i]
                    turn=float(np.arctan2(before[0]*after[1]-before[1]*after[0],np.dot(before,after)))
                else: turn=0
                direction=1 if side=='left' else -1
                # Restrict in-plane curls: large folded turns require a change
                # in hand yaw, not bending a flat finger texture inside out.
                fold=(float(np.clip(turn,-1.1,1.1)) if info['rest'] else direction*(0.8 if i==1 else 0.3)) if i else direction*0.2
                bones[name]={'parent':f'wrist-{side}' if i==0 else names[i-1],
                             'pivot':info['joints'][i],'tip':info['joints'][i+1],
                             'finger':finger,'armSide':side,'joint':i,'restCurl':info['rest'],'foldAngle':fold}
            layers.append((f'{finger}-{side}',art,names[0],{'kind':'finger','armSide':side,
                           'joints':info['joints'],'fingerBones':names}))
    return bones


def finger_weights(point, metadata):
    joints=np.array(metadata['joints'],dtype=float)
    point=np.array(point,dtype=float)
    distances=[]
    for i in range(3):
        delta=joints[i+1]-joints[i]
        t=np.clip(np.dot(point-joints[i],delta)/np.dot(delta,delta),0,1)
        distances.append(np.linalg.norm(point-joints[i]-t*delta))
    weights=np.exp(-np.array(distances)**2/160)
    if weights.sum()<1e-8:
        weights=np.zeros(3);weights[int(np.argmin(distances))]=1
    weights/=weights.sum()
    return [[name,round(float(weight),6)] for name,weight in zip(metadata['fingerBones'],weights) if weight>0.000001]
