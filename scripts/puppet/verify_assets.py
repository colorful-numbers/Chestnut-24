"""Check packed pixels, editable visibility, and repaired hair negative space."""
from pathlib import Path
import io
import json
import zipfile
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]


def verify(character):
    folder=ROOT/'public/characters/models'/character
    master=ROOT/'public/source/live2d'/character
    model=json.loads((folder/'model.json').read_text())
    bundled=json.loads((ROOT/'lib/puppet/rigs.json').read_text())[character]
    assert model==bundled, 'runtime and downloadable manifests differ'
    atlas=Image.open(folder/'texture.webp').convert('RGBA')
    composed=Image.new('RGBA',tuple(model['size']))
    with zipfile.ZipFile(master/f'{character}.ora') as archive:
        layers=list(ET.fromstring(archive.read('stack.xml')).find('stack'))
        assert len(layers)==len(model['parts'])
        for layer in reversed(layers):
            name=layer.attrib['name'];part=model['parts'][name]
            png=Image.open(folder/part['src']).convert('RGBA')
            original=Image.open(io.BytesIO(archive.read(layer.attrib['src']))).convert('RGBA')
            assert np.array_equal(np.array(png),np.array(original)),name
            x,y,w,h=part['atlas'];packed=np.array(atlas.crop((x,y,x+w,y+h)))
            pixels=np.array(png);visible=pixels[:,:,3]>0
            # WebP normalizes RGB beneath fully transparent pixels.
            assert np.array_equal(pixels[:,:,3],packed[:,:,3]),name
            assert np.array_equal(pixels[visible],packed[visible]),name
            shown=part.get('handView','front')=='front'
            assert layer.attrib['visibility']==('visible' if shown else 'hidden'),name
            if shown:composed.alpha_composite(png,(int(layer.attrib['x']),int(layer.attrib['y'])))
        assert np.array_equal(np.array(composed),np.array(Image.open(master/'assembled.png')))
        assert np.array_equal(np.array(composed),np.array(Image.open(io.BytesIO(archive.read('mergedimage.png')))))
    if character=='artifact101':
        # Former opaque fill between floating strands. The assembled master
        # must also be transparent here; clearing just one layer is insufficient.
        for point in [(264,476),(763,301),(780,358),(784,397),(781,489),(784,516),(751,547),(765,567),(759,578)]:
            assert composed.getpixel(point)[3]==0,point
        for side in ['left','right']:
            for view,surface in model['handViews'][side].items():
                assert set(surface['fingers'])=={'thumb','index','middle','ring','pinky'}
                assert surface['palm'] in model['bones']
                for finger in surface['fingers'].values():
                    assert len(finger['joints'])==4
                    assert all(bone in model['bones'] for bone in finger['bones'])
    print(f'{character}: {len(model["parts"])} packed layers, ORA visibility and source pixels verified',flush=True)


if __name__=='__main__':
    for character in ['qi','artifact101']:verify(character)
