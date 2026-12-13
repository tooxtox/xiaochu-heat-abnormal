"""Right handed metre coordinates, Y up, +Z towards viewer. Build batches by finish."""

import bpy, bmesh, math
from math import sin, cos, pi, tau
from mathutils import Vector
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "work/v45/raw"
# sRGB, metallic, roughness, emission
palette = {
    "enamel": ("567884", 0.48, 0.38),
    "porcelain": ("cbd6cd", 0.27, 0.34),
    "signal": ("df5734", 0.37, 0.42),
    "ink": ("203340", 0.45, 0.46),
    "steel": ("a5b4ba", 0.84, 0.29),
    "bronze": ("b67649", 0.74, 0.36),
    "rubber": ("14212c", 0.06, 0.79),
    "plastic": ("546578", 0.07, 0.43),
    "glass": ("78c5df", 0.25, 0.16),
    "mint": ("8deae6", 0.1, 0.3, 2.2),
    "amber": ("ff853d", 0.1, 0.42, 3.8),
    "lcd": ("153944", 0.18, 0.21, 0.65),
    "stone": ("c0b7a6", 0.01, 0.83),
    "concrete": ("848596", 0.05, 0.8),
    "road": ("414656", 0.02, 0.76),
    "wood": ("ad6741", 0, 0.57),
    "fabric": ("a5433a", 0, 0.85),
    "leaf": ("518459", 0, 0.62),
    "lime": ("abbd64", 0, 0.54),
    "char": ("33222c", 0.25, 0.87),
    "ice": ("8adadc", 0.32, 0.26),
    "wine": ("883c4d", 0.28, 0.43),
    "sand": ("cc9450", 0.15, 0.69),
}


def material(key):
    h, metal, rough, *light = palette[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF").inputs
    color = tuple((v / 255) ** 2.2 for v in bytes.fromhex(h)) + (1,)
    bs["Base Color"].default_value = color
    bs["Metallic"].default_value = metal
    bs["Roughness"].default_value = rough
    if light:
        bs["Emission Color"].default_value = color
        bs["Emission Strength"].default_value = light[0]
    if key == "glass":
        bs["Alpha"].default_value = 0.23
        m.surface_render_method = "BLENDED"
    return m


def begin():
    global batches
    bpy.ops.wm.read_factory_settings(use_empty=True)
    batches = defaultdict(lambda: ([], []))


def mesh(key, points, faces):
    verts, indices = batches[key]
    offset = len(verts)
    verts.extend((x, -z, y) for x, y, z in points)
    indices.extend(tuple(i + offset for i in f) for f in faces)


def loft(key, rings, closed=False, caps=True, wrap=True):
    n = len(rings[0])
    m = len(rings)
    faces = []
    for j in range(m if closed else m - 1):
        a = n * j
        b = n * ((j + 1) % m)
        for i in range(n if wrap else n - 1):
            k = (i + 1) % n
            faces.append((a + i, a + k, b + k, b + i))
    if caps and not closed:
        faces.extend([tuple(reversed(range(n))), tuple(range((m - 1) * n, m * n))])
    mesh(key, [v for ring in rings for v in ring], faces)


def polar(p, r, a, z):
    return p[0] + r * cos(a), p[1] + r * sin(a), p[2] + z


def turn(key, p, profile, n=48, start=0, span=tau):
    full = abs(span - tau) < 1e-5
    loft(
        key,
        [[polar(p, r, start + i * span / n, z) for r, z in profile] for i in range(n if full else n + 1)],
        full,
    )


def duct(key, pts, r, n=8):
    pts = list(map(Vector, pts))
    rings = []
    ref = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]).normalized()
        if ref is None:
            ref = t.orthogonal().normalized()
        b = t.cross(ref).normalized()
        ref = b.cross(t).normalized()
        rings.append([p + r * (ref * cos(tau * k / n) + b * sin(tau * k / n)) for k in range(n)])
    loft(key, rings)


def hose(key, p, q, s, t, r, n=16):
    a, b, c, d = map(Vector, (p, q, s, t))
    duct(
        key,
        [
            a * (1 - u) ** 3 + 3 * b * u * (1 - u) ** 2 + 3 * c * u * u * (1 - u) + d * u**3
            for u in (i / n for i in range(n + 1))
        ],
        r,
    )


def panel(key, xy, z, d):
    loft(key, [[(x, y, z + s * d / 2) for x, y in xy] for s in [-1, 1]])


def rect(w, h, b):
    x = w / 2
    y = h / 2
    b = min(x * 0.85, y * 0.85, b)
    return [
        (-x + b, -y),
        (x - b, -y),
        (x, -y + b),
        (x, y - b),
        (x - b, y),
        (-x + b, y),
        (-x, y - b),
        (-x, -y + b),
    ]


def plate(key, p, w, h, d, b=0.04, angle=0):
    x, y, z = p
    panel(
        key,
        [(x + i * cos(angle) - j * sin(angle), y + i * sin(angle) + j * cos(angle)) for i, j in rect(w, h, b)],
        z,
        d,
    )


def finish(group, name, bake=False, bevel=0):
    obs = []
    for key, (vs, fs) in batches.items():
        me = bpy.data.meshes.new(key)
        me.from_pydata(vs, [], fs)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        for e in bm.edges:
            e.smooth = e.calc_face_angle(1.5) < 0.65
        for f in bm.faces:
            f.smooth = True
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(name + "_" + key, me)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        me.materials.append(material(key))
        if bevel and key in ("enamel", "porcelain", "signal", "ink", "wine"):
            mod = ob.modifiers.new("rolled edges", "BEVEL")
            mod.width = bevel
            mod.segments = 2
            mod.angle_limit = 0.72
            mod.harden_normals = True
            bpy.ops.object.modifier_apply(modifier=mod.name)
            mod = ob.modifiers.new("sheet normals", "WEIGHTED_NORMAL")
            mod.keep_sharp = True
            bpy.ops.object.modifier_apply(modifier=mod.name)
        me = ob.data
        uv = me.uv_layers.new(name="Surface")
        for poly in me.polygons:
            axis = max(range(3), key=lambda a: abs(poly.normal[a]))
            u, v = ((1, 2), (0, 2), (0, 1))[axis]
            for l in poly.loop_indices:
                pos = me.vertices[me.loops[l].vertex_index].co
                uv.data[l].uv = (pos[u] * 0.52, pos[v] * 0.52)
        obs.append(ob)
    if bake:
        bake_ao(obs, name)
    dst = RAW / group / (name + ".glb")
    dst.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(dst),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_unused_textures=False,
    )
    print("BUILT", name, len(obs), sum(len(o.data.loop_triangles) for o in obs), flush=True)


def bake_ao(obs, name):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 6
    scene.cycles.seed = 45
    scene.render.bake.margin = 3
    image = bpy.data.images.new(name + "_occlusion", width=1024, height=1024, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    # One common, non-overlapping atlas. Preserve UV0 for directional brushwork.
    group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    for ob in obs:
        ob.data.uv_layers.new(name="Atlas")
        ob.data.uv_layers.active_index = 1
        graph = ob.active_material.node_tree
        tex = graph.nodes.new("ShaderNodeTexImage")
        tex.image = image
        coords = graph.nodes.new("ShaderNodeUVMap")
        coords.uv_map = "Atlas"
        graph.links.new(coords.outputs[0], tex.inputs[0])
        graph.nodes.active = tex
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.12, island_margin=0.003, margin_method="FRACTION")
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.bake(type="AO", uv_layer="Atlas")
    image.filepath_raw = str(ROOT / "work/v45" / (name + "-ao.png"))
    image.file_format = "PNG"
    image.save()
    for ob in obs:
        graph = ob.active_material.node_tree
        tex = graph.nodes.active
        node = graph.nodes.new("ShaderNodeGroup")
        node.node_tree = group
        graph.links.new(tex.outputs[0], node.inputs[0])
        ob.data.uv_layers[0].active_render = True
