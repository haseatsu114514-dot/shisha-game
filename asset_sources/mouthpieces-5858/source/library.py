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
overview=collection('Display  •  01 – 20')
for i,(c,slug,jp) in sorted(models.items()):
    col=c
    c.hide_render=c.hide_viewport=False
    c.color_tag='COLOR_%02d'%[5,2,4,8][(i-1)//5]
    root=link(bpy.data.objects.new(f'{i:02d} • {jp}',None))
    root.empty_display_size=.35
    root['skin_id']=f'mouthpiece-{i:02d}-{slug}'
    root['bore_mm']=6.8
    root['length_mm']=60.0
    root['socket_depth_mm']=21.6
    for o in c.objects:
        if o!=root:
            o.parent=root
            o.name=f'{i:02d} '+o.name
    c.asset_mark()
    c.asset_data.description=f'{jp} • {slug} • local +Z • 60 mm'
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
    inst.location=(((i-1)%5-2)*3.46,0,(1.5-(i-1)//5)*6.95-.44)
    scale=1280/6.85/sqrt(1+.36**2)
    metadata['items'][root['skin_id']]={'name':jp,'collection':c.name,'file':f'png/{i:02d}-{slug}.png','connection':[240,round(640+3*scale,2)],'joint':[240,round(640+.44*scale,2)],'end':[240,round(640-3*scale,2)],'side':{'file':f'side/{i:02d}-{slug}.png','connection':[128,640],'joint':[128,384],'end':[128,40]}}
    rise=100/sqrt(1+.16**2)
    metadata['items'][root['skin_id']]['rest']={'file':f'rest/{i:02d}-{slug}.png','connection':[128,round(340+3*rise,2)],'joint':[128,round(340+.44*rise,2)],'end':[128,round(340-3*rise,2)]}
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
overview_cam.data.ortho_scale=27.5
overview_cam.name='Lineup'
# Frame the work in a clean, colored viewport; individual scenes are centered on their own camera via numpad 0.
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.region_3d.view_distance=38.7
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
guide.write("""シーシャゲーム    /    #5858    /    MOUTHPIECE COLLECTION

00 は全20案のコレクションインスタンスです。上段左から 01〜05、次の段が 06〜10 です。
画面上部のシーン選択から各番号を開くと本体と装飾を編集できます。
テンキー 0 でカメラに合わせ、F12 でレンダリング。ソリッド表示は簡易色です。
全体を動かすには各シーンの番号付きの親 Empty を操作してください。
既存リグと同じ 1 BU = 1 cm。上下の継ぎ目が原点、口側は Z +3.44、ソケット下端は Z -2.56。ゲーム用の外観案です。
""")
(out/'render-preview.json').write_text(json.dumps(metadata,indent=2,ensure_ascii=False))
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Mouthpieces.blend'),compress=True)
