#!/usr/bin/env python3
"""Generate the 82open product card images with the `images` CLI and normalise
them to 1200x800 JPEG under public/images/products/{id}.jpg."""
import json, os, subprocess, sys, time
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..', '..', 'public', 'images', 'products')
PROMPTS = json.load(open(os.path.join(ROOT, 'prompts.json')))
STYLE = PROMPTS['_style']

start = int(sys.argv[1]) if len(sys.argv) > 1 else 0
end = int(sys.argv[2]) if len(sys.argv) > 2 else len(PROMPTS['items'])
force = '--force' in sys.argv

for item in PROMPTS['items'][start:end]:
    pid = item['id']
    jpg = os.path.join(OUT, f'{pid}.jpg')
    if os.path.exists(jpg) and not force:
        print(f'skip {pid} (exists)')
        continue
    png = os.path.join(OUT, f'{pid}.png')
    prompt = f"{item['prompt']}, {STYLE}"
    ok = False
    for attempt in range(6):
        r = subprocess.run(['images', prompt, '--out', png], capture_output=True, text=True)
        out = (r.stdout or '') + (r.stderr or '')
        if '"ok": true' in out or '"ok":true' in out:
            ok = True
            break
        wait = 5 * (attempt + 1)
        print(f'  retry {pid} in {wait}s: {out.strip()[:160]}', flush=True)
        time.sleep(wait)
    if not ok:
        print(f'FAIL {pid}')
        continue
    im = Image.open(png).convert('RGB')
    w, h = im.size
    target = (1200, 800)
    scale = max(target[0] / w, target[1] / h)
    im2 = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    left = (im2.width - target[0]) // 2
    top = (im2.height - target[1]) // 2
    im2 = im2.crop((left, top, left + target[0], top + target[1]))
    im2.save(jpg, 'JPEG', quality=88, optimize=True, progressive=True)
    os.remove(png)
    print(f'done {pid} {os.path.getsize(jpg)//1024}KB', flush=True)
    time.sleep(1)
