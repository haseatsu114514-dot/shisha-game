"""Check the saved library, axial geometry, silicone sleeve and optional fitted handles."""
import bpy
import json
import math
from pathlib import Path

path = Path(bpy.data.filepath)
items = json.loads((path.parent / 'render-preview.json').read_text())['items']
mounted = path.stem == 'Mounted'
count = 38 if any('-bond_' in key for key in items) else 20
assert len(items) == count and len(bpy.data.scenes) == count + 1
assert sum(o.instance_type == 'COLLECTION' for o in bpy.data.scenes[0].objects) == count
for key, item in items.items():
    c = bpy.data.collections[item['collection']]
    idx = int(key.split('-')[1])
    sc = bpy.data.scenes[idx]
    assert sc.camera and c in list(sc.collection.children)
    root = next(o for o in c.objects if o.type == 'EMPTY')
    assert root['skin_id'] == key and len(root.children) == len(c.all_objects) - 1
    shell = next(o for o in c.objects if ' Shell' in o.name)
    z = [v.co.z for v in shell.data.vertices]
    assert abs(max(z) - 3.44) < .0001 and abs(min(z)) < .0001
    assert min(math.hypot(v.co.x, v.co.y) for v in shell.data.vertices) > .3399
    socket = next(o for o in c.objects if ' Socket' in o.name)
    assert abs(min(v.co.z for v in socket.data.vertices) + 3.20) < .0001
    assert abs(root['length_mm'] - 66.4) < .0001
    assert abs(root['socket_depth_mm'] - 28) < .0001
    assert abs(root['insertion_mm'] - 27.6) < .0001
    assert abs(max(v.co.z for v in socket.data.vertices)) < .0001
    assert len(socket.data.materials) == 1
    assert socket.active_material.name == 'Matte black silicone'
    assert socket.active_material.metallic == 0
    if mounted:
        handle = next(child for child in c.children if 'Handle + hose' in child.name)
        assert len(handle.objects) == 4
        shaft = next(o for o in handle.objects if 'Silver shaft' in o.name)
        assert abs(max(v.co.z for v in shaft.data.vertices) + .44) < .0001
        grip = next(o for o in handle.objects if 'Grip' in o.name)
        base = min(v.co.z for v in socket.data.vertices)
        assert abs(base - max(v.co.z for v in grip.data.vertices) - 1.44) < .0001
        assert abs(max(v.co.z for v in shaft.data.vertices) - base - 2.76) < .0001
        assert shaft.parent == socket.parent and shaft.location == socket.location
    print(sc.name, len(c.all_objects), len(shell.data.vertices))
print('PASS', path.name)
