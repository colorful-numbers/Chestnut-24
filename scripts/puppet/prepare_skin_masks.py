"""Prepare source-aligned edit masks; the generated skin plates are rig underpaintings."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
contours = json.loads(Path(__file__).with_name('eye_contours.json').read_text())
landmarks = json.loads(Path(__file__).with_name('landmarks.json').read_text())
target = ROOT / 'public' / 'source' / 'imagegen' / 'masks'
target.mkdir(parents=True, exist_ok=True)
for character in ['qi', 'artifact101']:
    mask = Image.new('RGBA', (1024,1536), (255,255,255,255))
    areas = Image.new('L',mask.size)
    draw = ImageDraw.Draw(areas)
    for contour in contours[character]['neutral']:
        draw.polygon(contour,fill=255)
    draw.rectangle(landmarks[character]['neutral']['mouth'],fill=255)
    brows = [[415,277,469,309],[530,237,598,267]] if character=='qi' else [[416,331,507,355],[576,329,656,353]]
    for bounds in brows: draw.rectangle(bounds,fill=255)
    areas = areas.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(2))
    mask.putalpha(Image.eval(areas,lambda x:255-x))
    mask.save(target / f'{character}-skin-mask.png')
    print(f'Prepared {character} face underpainting mask',flush=True)
