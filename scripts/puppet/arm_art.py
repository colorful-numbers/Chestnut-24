"""Complete Artifact101's occluded sleeve/hair from existing source artwork.

These patches are baked into the one neutral model, never selected by emotion.
"""
import numpy as np
from PIL import Image, ImageChops, ImageDraw


def mask(size, points):
    result = Image.new('L', size)
    ImageDraw.Draw(result).polygon(points, fill=255)
    return result


def complete_arm_art(layers, under, hair_source):
    # The alternate portrait exposes these same back-hair strands. Keep only the
    # missing lower lock; no expression, face, hand or clothing enters this patch.
    hair_area = mask(under.size, [(686,477),(812,477),(821,559),(789,620),
                                  (751,651),(709,667),(655,648),(666,584)])
    donor = hair_source.copy()
    donor.putalpha(ImageChops.multiply(donor.getchannel('A'), hair_area))
    yy, xx = np.indices((under.height, under.width))
    replace = np.clip((yy-485)/35,0,1)*np.clip((xx-651)/30,0,1)
    for index, (name, layer, bone, metadata) in enumerate(layers):
        if name == 'hair-back-right':
            retained = layer.copy()
            retained.putalpha(Image.fromarray((np.array(layer.getchannel('A'))*(1-replace)).astype('uint8')))
            donor.putalpha(Image.fromarray((np.array(donor.getchannel('A'))*replace).astype('uint8')))
            donor.alpha_composite(retained)
            layers[index] = (name, donor, bone, metadata)

    # The original traced sleeve had a forearm-shaped hole. Map the complete,
    # arm-free underpainting onto its shoulder/cuff instead of stretching edges
    # of that hole. This also avoids carrying stripe fragments with the forearm.
    garment = under.transform(under.size, Image.Transform.AFFINE,
                              (217/296,0,650*(1-217/296),0,0.96,23.2), Image.Resampling.BICUBIC)
    right = np.clip((xx-648)/32,0,1)*(yy>=580)*(yy<1143)
    index = next(i for i, part in enumerate(layers) if part[0]=='shirt')
    _, shirt, bone, metadata = layers[index]
    pixels = np.array(shirt).astype(float)
    patch = np.array(garment).astype(float)
    pixels = pixels*(1-right[:,:,None])+patch*right[:,:,None]
    # The sleeve is the outer region of this same completed garment. Splitting
    # by an explicit boundary keeps the shoulder seamless in the rest pose.
    sleeve_area = mask(under.size, [(778,650),(1024,650),(1024,1143),
                                    (710,1143),(731,978),(742,801)])
    sleeve = Image.fromarray(pixels.astype('uint8'))
    sleeve.putalpha(ImageChops.multiply(sleeve.getchannel('A'), sleeve_area))
    shirt = Image.fromarray(pixels.astype('uint8'))
    shirt.putalpha(ImageChops.multiply(shirt.getchannel('A'),ImageChops.invert(sleeve_area)))
    layers[index] = ('shirt', shirt, bone, metadata)
    index = next(i for i, part in enumerate(layers) if part[0]=='sleeve-right')
    layers[index] = ('sleeve-right', sleeve, 'torso', {'kind':'part'})
