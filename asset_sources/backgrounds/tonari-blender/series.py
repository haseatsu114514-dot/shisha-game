"""Production runner. Reuse the approved fixed-camera tonari shader and renderer."""
import hashlib
import json
import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from PIL import Image
import build as base

HERE = Path(__file__).resolve().parent
ROOT = Path(os.environ.get("ANIME_GAME", HERE.parents[2])) / "remake"
OUT = HERE / "shops"


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def frame(path, focus=.5):
    with Image.open(path) as src:
        width, height = src.size
    # Position must be the same fraction of the spare width before and after
    # cropping. Match centre exactly, including when the source width is odd.
    w = min(width,round(height*720/940))
    w += (width-w) % 2
    if (width-w)%4==2 and w<width: w-=2
    x = round((width-w)*focus)
    return x, w, height


def adapt_day(g, moves):
    base.room(g)
    base.lanterns(g)
    base.plants(g)
    for key, par in moves.items():
        if par is None:
            del g.parts[key]
            continue
        dx,dy,*resize = par
        px,py,sx,sy = resize or (0,0,1,1)
        for _,pts,_ in g.parts[key]:
            pts[:] = [(px+(x-px)*sx+dx,py+(y-py)*sy+dy,d) for x,y,d in pts]


def model(spec, w, h):
    g = base.Geometry()
    if "tonari" in spec:
        adapt_day(g, spec["tonari"])
        sx,sy = w/720,h/940
    else:
        import layout
        layout.assemble(g, spec["parts"])
        sx,sy = spec.get("guideWidth",w)/360,h/470
    for pieces in g.parts.values():
        for _,pts,_ in pieces:
            pts[:] = [(x*sx + (w-spec.get("guideWidth",w))/2,y*sy,d) for x,y,d in pts]
    assert 0 < len(g.parts) < 256
    return g


def make(spec):
    key = spec["id"]
    folder = OUT / key
    folder.mkdir(parents=True, exist_ok=True)
    src = ROOT / spec["url"]
    if digest(src) != spec["sha256"]:
        raise ValueError("Unexpected source: "+str(src))
    x,w,h = spec["frame"]
    art = np.array(Image.open(src).convert("RGB"))[:,x:x+w]
    base.W, base.H, base.F, base.CY = w,h,h*850/940,h*350/940
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.name = key
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 1
    s.cycles.use_denoising = False
    s.cycles.pixel_filter_type = "BOX"
    s.cycles.seed = spec.get("seed",0)
    s.cycles.max_bounces = 0
    s.render.resolution_x, s.render.resolution_y = w,h
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGB"
    s.render.dither_intensity = 0
    s.view_settings.view_transform = "Raw"
    s.view_settings.look = "None"
    base.camera(s)
    s.camera.data.name = f"Portrait {w} x {h}"
    g = model(spec,w,h)
    with TemporaryDirectory() as tmp:
        temp = Path(tmp)
        objects, ids = base.visibility(s,g,temp)
        # Use a reduced, unpainted diagnostic only for the modelling review.
        base.PROOF = temp
        s.render.resolution_percentage = 50
        base.clay(s,objects,samples=2,ao_samples=6,denoise=False)
        s.render.resolution_percentage = 100
        Image.open(temp/"geometry.png").save(folder/"geometry.webp",quality=88)
        hidden = []
        for obj,pts in objects:
            mask = ids == obj.pass_index
            if not mask.any():
                hidden.append(obj.name)
            base.paint(obj,pts,mask,art,temp)
            obj.color = (.72,.62,.53,1)
        s.cycles.seed = spec.get("seed",0)
        s.render.image_settings.compression = 10
        base.draw(s,temp/"uncompressed.png")
        diff = np.any(np.array(Image.open(temp/"uncompressed.png")) != art,axis=2)
        if diff.any():
            for row,col in np.argwhere(diff)[:3]:
                print("Mismatch",row,col,objects[ids[row,col]-1][0].name,art[row,col],np.array(Image.open(temp/"uncompressed.png"))[row,col])
            raise ValueError(f"{diff.sum()} differing pixels at {np.argwhere(diff)[:3]} before WebP compression")
        s.render.image_settings.file_format = "WEBP"
        s.render.filepath = "//portrait.webp"
        file = folder / "portrait.webp"
        for quality in range(spec.get("quality",98),64,-1):
            s.render.image_settings.quality = quality
            bpy.data.images["Render Result"].save_render(str(file), scene=s)
            if file.stat().st_size <= src.stat().st_size*1.14:
                break
        if file.stat().st_size > src.stat().st_size*1.14:
            raise ValueError("WebP too large")
    bpy.context.preferences.filepaths.save_version = 0
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            v = area.spaces.active
            v.region_3d.view_perspective = "CAMERA"
            v.overlay.show_overlays = False
            v.shading.show_cavity = True
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/"room.blend"),compress=True)
    return dict(meshes=len(objects),textures=len(objects)-len(hidden), hidden=hidden,
                vertices=sum(len(v) for o,v in objects), faces=sum(len(o.data.polygons) for o,v in objects),
                raw_difference=int(diff.sum()),quality=quality,source_bytes=src.stat().st_size,
                webp_bytes=file.stat().st_size,webp_sha256=digest(file))


if __name__=="__main__":
    for key in sys.argv[1:]:
        spec = json.loads((OUT/key/"scene.json").read_text())
        print(key,make(spec))
