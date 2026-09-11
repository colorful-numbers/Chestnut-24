"""Persistent pupil and lip surfaces for the existing layered face."""
import numpy as np
from PIL import Image, ImageChops, ImageDraw


def articulate_face(layers, size):
    for side,(cx,cy) in enumerate([(460,407),(615,406)]):
        name=f'iris-{side}'
        index=next(i for i,p in enumerate(layers) if p[0]==name)
        _,art,bone,metadata=layers[index]
        # Remove only the dark pupil from the iris; the same pupil texture then
        # expands/contracts independently, inside the existing eyelid aperture.
        area=Image.new('L',size);ImageDraw.Draw(area).ellipse((cx-7,cy-11,cx+7,cy+11),fill=255)
        pixels=np.array(art);original=pixels.copy();yy,xx=np.indices((size[1],size[0]))
        radius=np.sqrt(((xx-cx)/7)**2+((yy-cy)/11)**2)
        inside=(radius<=1)&(pixels[:,:,3]>0)
        for y,x in zip(*np.where(inside)):
            angle=np.arctan2((y-cy)/11,(x-cx)/7)
            sx=int(round(cx+np.cos(angle)*10));sy=int(round(cy+np.sin(angle)*14))
            pixels[y,x,:3]=original[sy,sx,:3]
        iris=Image.fromarray(pixels)
        pupil=Image.fromarray(original);pupil.putalpha(ImageChops.multiply(art.getchannel('A'),area))
        layers[index]=(name,iris,bone,metadata)
        layers.insert(index+1,(f'pupil-{side}',pupil,bone,{
            **metadata,'kind':'pupil','pupilCenter':[cx,cy],
        }))
    index=next(i for i,p in enumerate(layers) if p[0]=='mouth')
    _,_,bone,metadata=layers.pop(index)
    px,py=metadata['pivot'];scale=4
    def surface(kind):
        art=Image.new('RGBA',(size[0]*scale,size[1]*scale));draw=ImageDraw.Draw(art)
        if kind=='mouth-cavity':
            draw.ellipse(((px-19)*scale,(py-13)*scale,(px+19)*scale,(py+13)*scale),fill=(76,67,69,255))
            draw.ellipse(((px-13)*scale,(py+4)*scale,(px+13)*scale,(py+17)*scale),fill=(154,132,136,255))
            mask=Image.new('L',art.size);ImageDraw.Draw(mask).ellipse(((px-19)*scale,(py-13)*scale,(px+19)*scale,(py+13)*scale),fill=255)
            art.putalpha(mask)
        else:
            points=[((px+x)*scale,(py+0.6*(1-(x/20)**2))*scale) for x in range(-20,21)]
            draw.line(points,fill=(88,83,86,255),width=4,joint='curve')
        return art.resize(size,Image.Resampling.LANCZOS)
    for offset,kind in enumerate(['mouth-cavity','upper-lip','mouth']):
        layers.insert(index+offset,(kind,surface(kind),bone,{
            **metadata,'kind':kind,'pivot':[px,py],
        }))
