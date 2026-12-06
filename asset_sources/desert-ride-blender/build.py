"""Render the original DESERT RIDE terrain and seamless sand with Blender 4.3.

Run from the repository root:
    blender -b -t 2 -P asset_sources/desert-ride-blender/build.py
"""
from math import exp, radians, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "remake/img/ui/desert_ride_materials"

# Crest position, height, windward run, lee run, and bend across the view.
RIDGES = (
    (16, 18, 48, 10, 0.3),
    (51, 21, 49, 16, 2.8),
    (91, 22, 68, 20, 1.6),
    (138, 21, 83, 25, 5.2),
    (191, 23, 89, 41, 3.8),
    (270, 20, 102, 40, 2.1),
    (371, 28, 100, 62, 1.1),
    (492, 24, 125, 75, 4.4),
)


def dune_height(x, y):
    elevations = []
    for crest, height, windward, lee, phase in RIDGES:
        run = y - (crest + (crest * 0.052 + 17) * sin(x / 31 + phase)
                   + (crest * 0.024 + 5.4) * sin(x / 19 + phase * 2))
        width = windward if run < 0 else lee
        shape = exp(-((abs(run) / width) ** (1.45 if run < 0 else 1.13)))
        rolling = 0.68 + 0.24 * sin(x / 35 + phase) + 0.19 * sin(x / 71 + phase * 3)
        elevations.append(height * rolling * shape)
    return max(elevations) + 0.35 * sin(x / 23 + y / 12) * sin(y / 17)


def ripple_height(x, y):
    u, v = x / 8, y / 8
    warp = 2.15 * sin(tau * (2 * u + v)) + 0.84 * sin(tau * (5 * u - 3 * v))
    ripple = tau * (2 * u + 27 * v) + warp
    relief = 0.76 + 0.24 * sin(tau * (u - v)) * sin(tau * (3 * u + 2 * v))
    grain = sin(tau * (83 * u + 73 * v)) * sin(tau * (67 * u - 97 * v))
    return (relief * (0.0085 * sin(ripple) + 0.0028 * sin(2 * ripple + 0.65))
            + 0.0011 * grain + 0.008 * sin(tau * u) * sin(tau * v))


def terrain_mesh(name, x0, x1, y0, y1, columns, rows, height):
    verts, faces = [], []
    stride = columns + 1
    for row in range(rows + 1):
        y = y0 + (y1 - y0) * row / rows
        for col in range(columns + 1):
            x = x0 + (x1 - x0) * col / columns
            verts.append((x, y, height(x, y)))
            if row < rows and col < columns:
                i = row * stride + col
                faces.append((i, i + 1, i + stride + 1, i + stride))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for face in mesh.polygons:
        face.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def sand_material(obj, *, tile=False):
    mat = bpy.data.materials.new("Wind-sculpted quartz sand")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    sand = nodes.get("Principled BSDF")
    sand.inputs["Base Color"].default_value = (0.67, 0.43, 0.23, 1)
    sand.inputs["Roughness"].default_value = 0.9
    sand.inputs["Specular IOR Level"].default_value = 0.14
    if not tile:
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 62
        noise.inputs["Detail"].default_value = 2
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.24
        bump.inputs["Distance"].default_value = 0.16
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], sand.inputs["Normal"])

        air = obj.data.attributes.new("Distance", type="FLOAT", domain="POINT")
        for vertex, value in zip(obj.data.vertices, air.data):
            value.value = min(0.9, max(0, (vertex.co.y - 12) / 550) ** 1.25)
        distance = nodes.new("ShaderNodeAttribute")
        distance.attribute_name = "Distance"
        haze = nodes.new("ShaderNodeEmission")
        haze.label = "Atmosphere"
        mixer = nodes.new("ShaderNodeMixShader")
        links.new(distance.outputs["Fac"], mixer.inputs[0])
        links.new(sand.outputs[0], mixer.inputs[1])
        links.new(haze.outputs[0], mixer.inputs[2])
        links.new(mixer.outputs[0], nodes.get("Material Output").inputs["Surface"])
    else:
        haze = None
    obj.data.materials.append(mat)
    return sand, haze


def point_at(obj, position, target):
    obj.location = position
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def scene_setup(width, height, samples, alpha):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = alpha
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    scene.world.use_nodes = True
    bpy.ops.object.camera_add()
    scene.camera = bpy.context.object
    bpy.ops.object.light_add(type="SUN")
    return scene, scene.camera, bpy.context.object


def illuminate(scene, sun, direction, color, energy, sky, ambient):
    point_at(sun, direction, (0, 0, 0))
    sun.data.energy = energy
    sun.data.color = color
    sun.data.angle = radians(4)
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = (*sky, 1)
    background.inputs["Strength"].default_value = ambient


def render(scene, name, alpha=False):
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if alpha else "RGB"
    scene.render.image_settings.quality = 86
    scene.render.filepath = str(OUTPUT / f"{name}.webp")
    bpy.ops.render.render(write_still=True)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    scene, camera, sun = scene_setup(1536, 512, 28, True)
    camera.data.lens = 31
    camera.data.clip_end = 1500
    point_at(camera, (-11, -53, 32), (7, 145, 9))
    obj = terrain_mesh("Dubai dune ridges", -400, 400, -54, 568, 478, 334, dune_height)
    sand, haze = sand_material(obj)
    haze.inputs["Color"].default_value = (0.81, 0.59, 0.47, 1)
    illuminate(scene, sun, (0.69, -0.57, 0.36), (1, 0.88, 0.71), 2.25, (0.49, 0.63, 0.86), 0.43)
    render(scene, "valley-day", alpha=True)

    sand.inputs["Base Color"].default_value = (0.67, 0.36, 0.23, 1)
    haze.inputs["Color"].default_value = (0.7, 0.34, 0.33, 1)
    illuminate(scene, sun, (0.81, 0.49, 0.29), (1, 0.64, 0.36), 2.75, (0.54, 0.42, 0.76), 0.52)
    render(scene, "valley-dusk", alpha=True)

    render_ripples()


def render_ripples():
    scene, camera, sun = scene_setup(256, 256, 20, False)
    scene.view_settings.exposure = 0.68
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 8
    camera.location = (0, 0, 12)
    camera.rotation_euler = (0, 0, 0)
    # The extra metre on every side keeps the exact 8 m repeat free of edge shading.
    obj = terrain_mesh("Seamless wind ripples • 8 m repeat", -5, 5, -5, 5, 390, 390, ripple_height)
    sand, _ = sand_material(obj, tile=True)
    sand.inputs["Base Color"].default_value = (0.75, 0.49, 0.24, 1)
    illuminate(scene, sun, (0.22, -0.8, 0.48), (1, 0.94, 0.83), 2.4, (0.74, 0.81, 1), 0.32)
    render(scene, "wind-ripples")


if __name__ == "__main__":
    main()
