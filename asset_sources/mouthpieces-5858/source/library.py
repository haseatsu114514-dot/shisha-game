# Build one reusable collection per tip and an overview of linked instances.
from mathutils import Quaternion
studio=bpy.data.collections['Studio']
scene.name='00  •  Collection'
metadata={'status':'review_only','physical_fit':None,'units':'source PNG pixels from top left, before scaling','items':{}}
def params(sc):
    sc.render.engine='CYCLES'
    sc.render.resolution_percentage=100
    sc.render.film_transparent=True
    sc.cycles.use_denoising=False
    sc.cycles.samples=64
    sc.cycles.max_bounces=6
    sc.cycles.diffuse_bounces=2
    sc.cycles.glossy_bounces=4
    sc.cycles.sample_clamp_indirect=3
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.unit_settings.system='METRIC'
    sc.unit_settings.scale_length=.01
    sc.unit_settings.length_unit='MILLIMETERS'
    sc.world=scene.world
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGBA'
columns = 8 if bond else 5
rows = ceil(len(models) / columns)
overview=collection(f'Display  •  01 – {len(models)}')
for i,(c,slug,jp) in sorted(models.items()):
    col=c
    c.hide_render=c.hide_viewport=False
    c.color_tag='COLOR_%02d'%[5,2,4,8][(i-1)//10 if bond else (i-1)//5]
    root=link(bpy.data.objects.new(f'{i:02d} • {jp}',None))
    root.empty_display_size=.35
    root['skin_id']=f'mouthpiece-{i:02d}-{slug}'
    root['bore_mm']=6.8
    root['length_mm']=66.4
    root['socket_depth_mm']=28.0
    root['insertion_mm']=27.6
    for o in c.objects:
        if o!=root:
            o.parent=root
            o.name=f'{i:02d} '+o.name
    c.asset_mark()
    c.asset_data.description=f'{jp} • {slug} • local +Z • 66.4 mm'
    sc=bpy.data.scenes.new(c.name.replace('  /  ',' • '))
    params(sc)
    sc.collection.children.link(c)
    sc.collection.children.link(studio)
    sc.camera=cam
    sc.render.resolution_x=480
    sc.render.resolution_y=1280
    sc.render.filepath=f'//renders/{i:02d}-{slug}.png'
    scene.collection.children.unlink(c)
    inst=bpy.data.objects.new(c.name,None)
    overview.objects.link(inst)
    inst.instance_type='COLLECTION'
    inst.instance_collection=c
    inst.empty_display_size=.18
    inst.location=(((i-1)%columns-(columns-1)/2)*3.46,0,((rows-1)/2-(i-1)//columns)*7.66-.12)
    def anchors(w,h,tilt):
        rate=h/7.6/sqrt(1+tilt**2)
        return {key:[w//2,round(h/2+(.12-z)*rate,2)]
                for key,z in [('connection',-3.20),('joint',0),('end',3.44)]}
    file=f'{i:02d}-{slug}.png'
    metadata['items'][root['skin_id']]={
        'name':jp,'collection':c.name,'file':f'png/{file}',**anchors(480,1280,.36),
        'side':{'file':f'side/{file}',**anchors(288,760,0)},
        'rest':{'file':f'rest/{file}',**anchors(288,760,.16)}
    }
scene.collection.children.unlink(studio)
params(scene)
scene.render.resolution_x=1600
scene.render.resolution_y=2048
scene.render.filepath='//lineup.png'
col=collection('Gallery lights')
for o in studio.objects:
    if o.type=='LIGHT':
        ll=link(o.copy())
        ll.data=o.data.copy()
        ll.location=(o.location-target)*6
        ll.data.energy*=36
        ll.data.size*=6
        ll.data.size_y*=6
overview_cam=camera()
overview_cam.location=(0,-44,17.6)
aim(overview_cam,(0,0,0))
overview_cam.data.ortho_scale=rows*7.675
overview_cam.name='Lineup'
# Frame the work in a clean, colored viewport; individual scenes are centered on their own camera via numpad 0.
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.region_3d.view_distance=43.6
        space.region_3d.view_location=(0,0,0)
        space.region_3d.view_perspective='ORTHO'
        space.region_3d.view_rotation=overview_cam.rotation_euler.to_quaternion()
        space.shading.color_type='MATERIAL'
        space.shading.show_cavity=True
        space.shading.cavity_type='WORLD'
        space.shading.studio_light='paint.sl'
        space.shading.background_type='WORLD'
    if area.type=='OUTLINER':
        area.spaces.active.show_restrict_column_render=True
guide=bpy.data.texts.new('README • 使い方')
guide.write(f"""シーシャゲーム    /    #5858    /    MOUTHPIECE COLLECTION

00 は全{len(models)}案のコレクションインスタンスです。左上から各段{columns}本ずつ、番号順に並びます。
画面上部のシーン選択から各番号を開くと本体と装飾を編集できます。
テンキー 0 でカメラに合わせ、F12 でレンダリング。ソリッド表示は簡易色です。
全体を動かすには各シーンの番号付きの親 Empty を操作してください。
既存リグと同じ 1 BU = 1 cm。上下の継ぎ目が原点、口側は Z +3.44、ソケット下端は Z -3.20。ゲーム用の外観案です。
""")
(out/'render-preview.json').write_text(json.dumps(metadata,indent=2,ensure_ascii=False))
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Mouthpieces.blend'),compress=True)
