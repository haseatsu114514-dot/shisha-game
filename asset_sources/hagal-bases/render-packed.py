import bpy
import math
import random
import sys
from pathlib import Path

out = Path(sys.argv[sys.argv.index("--") + 1])
out.mkdir(parents=True, exist_ok=True)
tau = math.tau
grains = []
for i, color in enumerate([(0.085,.016,.010),(.129,.027,.013),(.205,.047,.022),(.235,.063,.034),
                           (.13,.036,.019),(.31,.092,.041),(.056,.012,.007)]):
    mat = bpy.data.materials.new("Leaf " + str(i))
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    b = nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = .35 + (i % 3) * .1
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 38
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .34
    bump.inputs["Distance"].default_value = .043
    mat.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    mat.node_tree.links.new(bump.outputs[0], b.inputs["Normal"])
    grains.append(mat)

def leaf_bed(name, scene, inner, outer, height, lift, count, width, length, seed):
    rng = random.Random(seed)
    v, faces, styles = [], [], []
    sides = 96
    for radius in (inner, outer):
        for k in range(sides):
            a = k * tau / sides
            v.append((radius*math.cos(a), radius*math.sin(a), height - lift*.3 + .03*math.cos(a*9)))
    for k in range(sides):
        j=(k+1)%sides
        faces.append((k,k+sides,j+sides,j))
        styles.append(6)
    for i in range(count):
        a = rng.random() * tau
        r = math.sqrt(rng.uniform(inner*inner, outer*outer))
        x, y = r*math.cos(a), r*math.sin(a)
        z = height + lift*(.45*math.sin(x*4+y*2.5) + rng.triangular(-.65,.8,.08))
        l, w = length*rng.uniform(.44,1.21), width*rng.uniform(.42,1.26)
        g = rng.random()*tau
        ux, uy = math.cos(g),math.sin(g)
        start=len(v)
        for px, py, dz in [(-.53,-.29,0),(-.16,-.56,.16),(.44,-.36,-.12),(.52,.14,.48),(.07,.57,.04),(-.44,.29,-.09),(0,0,.50)]:
            nx=x+px*l*ux-py*w*uy
            ny=y+px*l*uy+py*w*ux
            nr=math.hypot(nx,ny)
            fit=min(outer+.055,max(inner-.035,nr))/max(nr,.0001)
            v.append((nx*fit,ny*fit,z+dz*w))
        shade=rng.choices(range(7),[9,16,24,15,21,6,9])[0]
        for t in range(6):
            faces.append((start+t,start+(t+1)%6,start+6))
            styles.append(shade)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(v,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    for mat in grains: mesh.materials.append(mat)
    for p,index in zip(mesh.polygons,styles):
        p.material_index=index
    return obj

for key,scene_name,inner,radius,top in [("phunnel","01 ファンネル",.98,2.89,6.40),("straight","02 ストレート",.002,2.74,7.13),
                                        ("silicone","03 シリコン",.96,3.14,8.10)]:
    scene=bpy.data.scenes[scene_name]
    bpy.context.window.scene=scene
    scene.cycles.samples=28
    for variant,z,lift,n,width,length in [("airy",.08,.42,860,.26,.45),("normal",0,.24,1190,.22,.35),("firm",-.13,.12,1890,.18,.28)]:
        prop=leaf_bed(variant,scene,inner,radius,top+z,lift,n,width,length,139)
        scene.render.filepath=str(out / f"{key}-{variant}.png")
        bpy.ops.render.render(write_still=True,scene=scene.name)
        bpy.data.objects.remove(prop,do_unlink=True)
