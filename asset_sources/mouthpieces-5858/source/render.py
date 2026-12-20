# Scene lighting and individual isolated renders
col=bpy.data.collections['Studio']
cam=camera()
target=Vector((0,0,.12))
cam.location=target+Vector((0,-10,3.6))
aim(cam,target)
light('Softbox • linen',(-3.9,-4.5,5.7),280,2.4,6,(1,.89,.78))
light('Blade • arctic',(3.7,-1.7,3.2),155,.78,5.2,(.68,.83,1))
light('Rim • iris',(-2.4,2.2,3.7),270,1.25,4.8,(.62,.8,1))
light('Canopy',(0,1,7),175,3.8,2.4,(1,.94,.86))
light('Foot',(1,-3.5,-2.5),65,4,.7,(1,.69,.48))
light('Line',(-2.8,-4.5,1.26),63,.52,5.5,(.88,.94,1))
# The vertical softbox separates matte rubber from dark backgrounds.
fill=light('Sleeve • soft edge',(-3.0,-1.8,-1.74),42,1.3,3.8,(.79,.88,1))
aim(fill,(0,0,-1.65))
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
# Both character poses use the same image plane and origin.
for pose, rise, samples in [('side',0,7),('rest',1.6,9)]:
    if mode not in (pose,'all'):
        continue
    scene.render.resolution_x=288
    scene.render.resolution_y=760
    scene.cycles.samples=samples
    cam.location=target+Vector((0,-10,rise))
    cam.data.ortho_scale=7.6
    aim(cam,target)
    plates('raw-'+pose)
if mode in ('blend','all'):
    cam.location=target+Vector((0,-10,3.6))
    aim(cam,target)
    exec((src/'library.py').read_text())
