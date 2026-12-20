# Scene lighting and individual isolated renders
col=bpy.data.collections['Studio']
cam=camera()
target=Vector((0,0,.44))
cam.location=target+Vector((0,-10,3.6))
aim(cam,target)
light('Softbox • linen',(-3.9,-4.5,5.7),280,2.4,6,(1,.89,.78))
light('Blade • arctic',(3.7,-1.7,3.2),155,.78,5.2,(.68,.83,1))
light('Rim • iris',(-2.4,2.2,3.7),270,1.25,4.8,(.62,.8,1))
light('Canopy',(0,1,7),175,3.8,2.4,(1,.94,.86))
light('Foot',(1,-3.5,-2.5),65,4,.7,(1,.69,.48))
light('Line',(-2.8,-4.5,1.26),63,.52,5.5,(.88,.94,1))
def show(selected):
    for i,(c,_,_) in models.items():
        c.hide_render=i!=selected
        c.hide_viewport=i!=selected
mode=os.getenv('MODE','all')
def plates(folder):
    (out/folder).mkdir(exist_ok=True)
    for i,(c,slug,jp) in models.items():
        if os.getenv('IDS') and str(i) not in os.getenv('IDS').split():continue
        show(i)
        path=out/folder/f'{i:02d}-{slug}.png'
        scene.render.filepath=str(path)
        print('Rendering',path,flush=True)
        bpy.ops.render.render(write_still=True)
if mode in ('portrait','all'):plates('renders')
if mode in ('side','all'):
    scene.render.resolution_x=256
    scene.render.resolution_y=680
    scene.cycles.samples=7
    cam.location=target+Vector((0,-10,0))
    cam.data.ortho_scale=6.8
    aim(cam,target)
    plates("raw-side")
    cam.location=target+Vector((0,-10,3.6))
    cam.data.ortho_scale=6.85
    aim(cam,target)
if mode in ('blend','all'):
    exec((src/'library.py').read_text())
if mode == 'rest':
    # The free end of the tube is slightly visible when the character exhales.
    scene.render.resolution_x=256
    scene.render.resolution_y=680
    scene.cycles.samples=9
    cam.location=target+Vector((0,-10,1.6))
    cam.data.ortho_scale=6.8
    aim(cam,target)
    plates('raw-rest')
