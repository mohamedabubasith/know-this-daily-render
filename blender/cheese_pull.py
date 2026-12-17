"""Cheese Pull Club: a Blender (Cycles, CPU) test of a cheese garlic bread pull.

Builds the whole scene in code (no downloaded assets), then renders frames as PNGs.
Run with the `bpy` package from PyPI (Blender as a Python module):

    python blender/cheese_pull.py --out frames --start 0 --end 150 [--scale 100] [--samples 48]

Frames are 1080x1920 (9:16) at 30 fps, 150 frames = 5 seconds. Split --start/--end across runners.
"""
import argparse
import math
import os
import random
import time

import bpy
import bmesh
from mathutils import Euler, Vector, noise

FPS = 30
FRAMES = 150

# bread (metres): a halved baguette, cut side up, covered in cheese
W = 0.070  # width (y)
H = 0.032  # depth of the half loaf (z, below the cut)
LOAF_X0, LOAF_X1 = -0.11, 0.0  # the rest of the loaf
SLICE_L = 0.036  # the slice that is pulled away


# ---------- small helpers ----------

def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * t * (t * (t * 6 - 15) + 10)


def lerp(a, b, t):
    return a + (b - a) * t


def node(nt, kind, loc=(0, 0), **inputs):
    n = nt.nodes.new(kind)
    n.location = loc
    for k, v in inputs.items():
        n.inputs[k].default_value = v
    return n


def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = node(nt, "ShaderNodeOutputMaterial", (600, 0))
    bsdf = node(nt, "ShaderNodeBsdfPrincipled", (300, 0))
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
    return m, nt, bsdf


def ramp(nt, src, colors, loc):
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.location = loc
    els = r.color_ramp.elements
    for i, (pos, col) in enumerate(colors):
        e = els[i] if i < len(els) else els.new(pos)
        e.position = pos
        e.color = (*col, 1.0)
    nt.links.new(src, r.inputs[0])
    return r


def bump(nt, height_out, strength, distance, bsdf, loc):
    b = node(nt, "ShaderNodeBump", loc, Strength=strength, Distance=distance)
    nt.links.new(height_out, b.inputs["Height"])
    nt.links.new(b.outputs[0], bsdf.inputs["Normal"])
    return b


# ---------- materials ----------

def mat_crust():
    m, nt, b = new_mat("crust")
    tc = node(nt, "ShaderNodeTexCoord", (-900, 0))
    nz = node(nt, "ShaderNodeTexNoise", (-700, 0), Scale=90.0, Detail=8.0, Roughness=0.6)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    r = ramp(nt, nz.outputs["Fac"], [(0.35, (0.22, 0.085, 0.02)), (0.65, (0.55, 0.27, 0.06))], (-450, 100))
    nt.links.new(r.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.5
    b.inputs["Coat Weight"].default_value = 0.25  # garlic butter sheen
    b.inputs["Coat Roughness"].default_value = 0.3
    fine = node(nt, "ShaderNodeTexNoise", (-700, -300), Scale=600.0, Detail=4.0)
    nt.links.new(tc.outputs["Object"], fine.inputs["Vector"])
    bump(nt, fine.outputs["Fac"], 0.35, 0.0008, b, (0, -300))
    return m


def mat_crumb():
    m, nt, b = new_mat("crumb")
    tc = node(nt, "ShaderNodeTexCoord", (-1100, 0))
    nz = node(nt, "ShaderNodeTexNoise", (-900, 50), Scale=60.0, Detail=6.0)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    # soft crumb, golden where the garlic butter soaked in
    r = ramp(nt, nz.outputs["Fac"], [(0.4, (0.90, 0.74, 0.46)), (0.65, (0.76, 0.50, 0.18))], (-650, 150))
    # the brown crust ring round the cut face: distance from the middle of the half-round profile
    sep = node(nt, "ShaderNodeSeparateXYZ", (-900, -200))
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    def math_node(op, a, bval, loc):
        mn = node(nt, "ShaderNodeMath", loc)
        mn.operation = op
        if isinstance(a, float):
            mn.inputs[0].default_value = a
        else:
            nt.links.new(a, mn.inputs[0])
        if isinstance(bval, float):
            mn.inputs[1].default_value = bval
        else:
            nt.links.new(bval, mn.inputs[1])
        return mn.outputs[0]
    yy = math_node("MULTIPLY", sep.outputs["Y"], 2.0 / W, (-700, -150))
    zc = math_node("MINIMUM", sep.outputs["Z"], 0.0, (-700, -300))
    zz = math_node("MULTIPLY", zc, 1.0 / H, (-550, -300))
    d = math_node("ADD", math_node("POWER", yy, 2.0, (-550, -150)), math_node("POWER", zz, 2.0, (-400, -300)),
                  (-300, -200))
    ring = ramp(nt, math_node("SQRT", d, 0.0, (-200, -200)), [(0.80, (0, 0, 0)), (0.90, (1, 1, 1))], (-50, -250))
    mix = node(nt, "ShaderNodeMix", (100, 100))
    mix.data_type = "RGBA"
    nt.links.new(ring.outputs[0], mix.inputs["Factor"])
    nt.links.new(r.outputs[0], mix.inputs["A"])
    mix.inputs["B"].default_value = (0.42, 0.19, 0.045, 1)
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.75
    holes = node(nt, "ShaderNodeTexVoronoi", (-900, -500), Scale=180.0)
    nt.links.new(tc.outputs["Object"], holes.inputs["Vector"])
    fine = node(nt, "ShaderNodeTexNoise", (-900, -700), Scale=400.0, Detail=6.0, Roughness=0.7)
    nt.links.new(tc.outputs["Object"], fine.inputs["Vector"])
    h = math_node("ADD", math_node("MULTIPLY", holes.outputs["Distance"], 0.6, (-600, -550)), fine.outputs["Fac"],
                  (-450, -600))
    bump(nt, h, 0.7, 0.0015, b, (100, -400))
    return m


def mat_cheese(name, herbs):
    m, nt, b = new_mat(name)
    tc = node(nt, "ShaderNodeTexCoord", (-1200, 0))
    nz = node(nt, "ShaderNodeTexNoise", (-1000, 100), Scale=28.0, Detail=8.0, Roughness=0.6)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    # mozzarella: pale gold, browned where the oven caught it
    col = ramp(nt, nz.outputs["Fac"], [(0.40, (1.0, 0.80, 0.38)), (0.55, (0.97, 0.62, 0.17)),
                                       (0.68, (0.50, 0.20, 0.04))] if herbs else
                 [(0.40, (1.0, 0.74, 0.30)), (0.70, (0.98, 0.62, 0.20))], (-750, 150))
    color_out = col.outputs[0]
    if herbs:  # chopped parsley and a few chilli flakes, as specks in the cheese
        vor = node(nt, "ShaderNodeTexVoronoi", (-1000, -200), Scale=150.0, Randomness=1.0)
        warp = node(nt, "ShaderNodeTexNoise", (-1200, -300), Scale=300.0, Detail=2.0)
        nt.links.new(tc.outputs["Object"], warp.inputs["Vector"])
        wv = node(nt, "ShaderNodeVectorMath", (-1100, -250))
        wv.operation = "ADD"
        nt.links.new(tc.outputs["Object"], wv.inputs[0])
        nt.links.new(warp.outputs["Color"], wv.inputs[1])
        wsc = node(nt, "ShaderNodeVectorMath", (-1050, -250))
        wsc.operation = "SCALE"
        wsc.inputs["Scale"].default_value = 1.0
        nt.links.new(wv.outputs[0], vor.inputs["Vector"])
        speck = ramp(nt, vor.outputs["Distance"], [(0.0, (1, 1, 1)), (0.17, (1, 1, 1)), (0.2, (0, 0, 0))], (-750, -150))
        pick = ramp(nt, vor.outputs["Color"], [(0.0, (0, 0, 0)), (0.5, (0, 0, 0)), (0.51, (1, 1, 1))], (-750, -400))
        mask = node(nt, "ShaderNodeMath", (-450, -250))
        mask.operation = "MULTIPLY"
        nt.links.new(speck.outputs[0], mask.inputs[0])
        nt.links.new(pick.outputs[0], mask.inputs[1])
        herb = node(nt, "ShaderNodeMix", (-200, 50))
        herb.data_type = "RGBA"
        nt.links.new(mask.outputs[0], herb.inputs["Factor"])
        nt.links.new(color_out, herb.inputs["A"])
        herb.inputs["B"].default_value = (0.05, 0.20, 0.015, 1)
        color_out = herb.outputs["Result"]
    nt.links.new(color_out, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.32
    b.inputs["Subsurface Weight"].default_value = 0.7 if herbs else 0.45
    b.inputs["Subsurface Radius"].default_value = (1.0, 0.65, 0.3)
    b.inputs["Subsurface Scale"].default_value = 0.003
    b.inputs["Coat Weight"].default_value = 0.6  # the oily melted shine
    b.inputs["Coat Roughness"].default_value = 0.12
    b.inputs["Specular IOR Level"].default_value = 0.6
    fine = node(nt, "ShaderNodeTexNoise", (-1000, -500), Scale=300.0, Detail=3.0)
    nt.links.new(tc.outputs["Object"], fine.inputs["Vector"])
    bump(nt, fine.outputs["Fac"], 0.15, 0.0005, b, (0, -350))
    return m


def mat_wood():
    m, nt, b = new_mat("board")
    tc = node(nt, "ShaderNodeTexCoord", (-1000, 0))
    mp = node(nt, "ShaderNodeMapping", (-800, 0))
    mp.inputs["Scale"].default_value = (2.0, 70.0, 2.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    wave = node(nt, "ShaderNodeTexNoise", (-600, 0), Scale=3.0, Detail=10.0, Roughness=0.65, Distortion=0.4)
    nt.links.new(mp.outputs[0], wave.inputs["Vector"])
    r = ramp(nt, wave.outputs["Fac"], [(0.3, (0.10, 0.045, 0.018)), (0.7, (0.30, 0.15, 0.06))], (-350, 0))
    nt.links.new(r.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.45
    bump(nt, wave.outputs["Fac"], 0.05, 0.0005, b, (0, -300))
    return m


def mat_flat(name, color, rough=0.8):
    m, nt, b = new_mat(name)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m


def mat_glow(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = node(nt, "ShaderNodeOutputMaterial", (300, 0))
    em = node(nt, "ShaderNodeEmission", (0, 0), Strength=strength)
    em.inputs["Color"].default_value = (*color, 1)
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


# ---------- geometry ----------

def half_loaf(name, x0, x1, crust, crumb, seed):
    """A halved baguette piece from x0 to x1: rounded crust below, flat cut side on top (z = 0)."""
    rnd = random.Random(seed)
    prof = []
    n = 22
    for i in range(n + 1):  # the round crust, y from -W/2 to W/2
        a = math.pi * i / n
        y = -math.cos(a) * W / 2
        z = -math.sin(a) * H * (1 + 0.04 * rnd.uniform(-1, 1))
        prof.append((y, z))
    for i in range(1, 6):  # the cut top, a little domed
        y = W / 2 - W * i / 6
        prof.append((y, 0.003 * (1 - (2 * y / W) ** 2)))
    bm = bmesh.new()
    ring0 = [bm.verts.new((x0, y, z)) for y, z in prof]
    ring1 = [bm.verts.new((x1, y, z)) for y, z in prof]
    k = len(prof)
    for i in range(k):
        j = (i + 1) % k
        f = bm.faces.new((ring0[i], ring0[j], ring1[j], ring1[i]))
        f.material_index = 0
    for ring, rev in ((ring0, True), (ring1, False)):
        f = bm.faces.new(list(reversed(ring)) if rev else ring)
        f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(crust)
    me.materials.append(crumb)
    bev = ob.modifiers.new("bevel", "BEVEL")
    bev.width = 0.004
    bev.segments = 4
    bev.limit_method = "ANGLE"
    bev.harden_normals = False
    for p in me.polygons:
        p.use_smooth = True
    return ob


def cheese_layer(name, x0, x1, mat, seed):
    """A melted cheese blanket over the cut side, bulging over the edges."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = lerp(x0 - 0.001, x1 + 0.001, v.co.x + 0.5)
        v.co.y *= W - 0.008
        v.co.z = 0.003 + v.co.z * 0.0075
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    ob.modifiers.new("sub", "SUBSURF").levels = 2
    ob.modifiers["sub"].render_levels = 2
    tex = bpy.data.textures.new(name + "_lumps", "CLOUDS")
    tex.noise_scale = 0.012
    tex.noise_depth = 2
    d = ob.modifiers.new("lumps", "DISPLACE")
    d.texture = tex
    d.texture_coords = "OBJECT"
    d.strength = 0.004
    d.mid_level = 0.45
    for p in me.polygons:
        p.use_smooth = True
    return ob


# ---------- cheese strands ----------

class Strand:
    def __init__(self, rnd):
        self.ya = rnd.uniform(-0.025, 0.025)  # where it leaves the loaf
        self.yb = self.ya + rnd.uniform(-0.006, 0.006)  # where it meets the slice
        self.za = rnd.uniform(0.0005, 0.004)
        self.zb = rnd.uniform(0.0005, 0.004)
        self.r = rnd.uniform(0.0014, 0.0038)  # radius at rest
        self.sag = rnd.uniform(0.10, 0.35)
        self.wob = rnd.uniform(0, 100)
        # thin strands snap partway through the pull
        self.breaks = self.r < 0.0021 and rnd.random() < 0.7
        self.break_at = rnd.uniform(0.055, 0.10)
        self.broke_frame = None


def strand_points(a, b, s, rest_len, n=28):
    d = (b - a).length
    pts = []
    mid_r = s.r * max(0.22, min(1.0, math.sqrt(rest_len / max(d, 1e-6))))
    for i in range(n):
        t = i / (n - 1)
        p = a.lerp(b, t)
        bell = math.sin(math.pi * t)
        p.z -= s.sag * d * bell * 0.35
        p.y += (0.0 - p.y) * 0.25 * bell  # strands pinch toward the middle
        p += Vector(noise.noise_vector(Vector((s.wob, t * 3, 0)))) * 0.0012 * bell
        r = lerp(s.r * 1.35, mid_r, bell ** 0.5)
        pts.append((p, r))
    return pts


def dangling_points(anchor, direction, length, droop, s, n=14):
    """Half of a snapped strand: leaves its anchor, then hangs down and thins to a tip."""
    pts = []
    p = anchor.copy()
    step = length / (n - 1)
    d = direction.normalized()
    for i in range(n):
        t = i / (n - 1)
        pts.append((p.copy(), lerp(s.r * 1.6, s.r * 0.25, t)))
        bend = (d + Vector((0, 0, -1)) * droop * t * 3).normalized()
        p += bend * step
    return pts


def set_splines(cu, lines):
    cu.splines.clear()
    for pts in lines:
        sp = cu.splines.new("NURBS")
        sp.points.add(len(pts) - 1)
        for pt, (p, r) in zip(sp.points, pts):
            pt.co = (p.x, p.y, p.z, 1.0)
            pt.radius = r * 1000.0  # bevel_depth is 1 mm
        sp.use_endpoint_u = True
        sp.order_u = 4
        sp.resolution_u = 3
        sp.use_smooth = True


# ---------- scene ----------

def build(scale, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.max_bounces = 8
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.resolution_x = 1080
    sc.render.resolution_y = 1920
    sc.render.resolution_percentage = scale
    sc.render.fps = FPS
    sc.render.image_settings.file_format = "PNG"
    try:
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Punchy"
    except Exception:
        pass

    world = bpy.data.worlds.new("world")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.006, 0.0035, 0.002, 1)
    bg.inputs["Strength"].default_value = 1.0

    crust, crumb = mat_crust(), mat_crumb()
    cheese_top = mat_cheese("cheese_top", herbs=True)
    cheese_strand = mat_cheese("cheese_strand", herbs=False)

    loaf = half_loaf("loaf", LOAF_X0, LOAF_X1, crust, crumb, 1)
    loaf_cheese = cheese_layer("loaf_cheese", LOAF_X0, LOAF_X1, cheese_top, 2)

    # the slice: built at the origin so it turns about the face the cheese hangs from
    slc = half_loaf("slice", 0.0, SLICE_L, crust, crumb, 3)
    slc_cheese = cheese_layer("slice_cheese", 0.0, SLICE_L, cheese_top, 4)
    slc_cheese.parent = slc

    board = bpy.data.objects.new("board", bpy.data.meshes.new("board"))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= 0.5
        v.co.y *= 0.32
        v.co.z = -H - 0.011 + v.co.z * 0.02
    bm.to_mesh(board.data)
    bm.free()
    bpy.context.collection.objects.link(board)
    board.data.materials.append(mat_wood())
    bv = board.modifiers.new("bevel", "BEVEL")
    bv.width = 0.004
    bv.segments = 3

    # warm, out-of-focus kitchen behind: a dark wall and a few lights that become bokeh
    wall = bpy.data.objects.new("wall", bpy.data.meshes.new("wall"))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.5)
    for v in bm.verts:
        v.co = Vector((v.co.x, 0.9, v.co.y))
    bm.to_mesh(wall.data)
    bm.free()
    bpy.context.collection.objects.link(wall)
    wall.data.materials.append(mat_flat("wall", (0.30, 0.14, 0.06), 0.9))
    rnd = random.Random(7)
    glows = [mat_glow("glow_a", (1.0, 0.55, 0.2), 3.0), mat_glow("glow_b", (1.0, 0.75, 0.4), 2.0)]
    for i in range(9):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=rnd.uniform(0.008, 0.016), segments=16, ring_count=8,
                                             location=(rnd.uniform(-0.75, -0.2), rnd.uniform(0.45, 0.85),
                                                       rnd.uniform(-0.02, 0.10)))
        bpy.context.object.data.materials.append(glows[i % 2])

    # lights: warm key from the front left, strong warm rim from behind to make the cheese glow
    def area(name, loc, size, power, color):
        ld = bpy.data.lights.new(name, "AREA")
        ld.size = size
        ld.energy = power
        ld.color = color
        ob = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(ob)
        ob.location = loc
        tgt = Vector((0.0, 0.0, 0.02))
        ob.rotation_euler = (tgt - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return ob

    area("key", (-0.30, -0.30, 0.40), 0.35, 5.0, (1.0, 0.80, 0.60))
    area("rim", (0.18, 0.40, 0.22), 0.20, 9.0, (1.0, 0.68, 0.38))
    area("wallglow", (-0.3, 0.5, 0.25), 0.5, 6.0, (1.0, 0.6, 0.3)).rotation_euler = (math.radians(-80), 0, 0)
    area("fill", (0.40, -0.25, 0.10), 0.30, 2.0, (1.0, 0.90, 0.80))

    target = bpy.data.objects.new("target", None)
    bpy.context.collection.objects.link(target)
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 50
    cam_data.sensor_fit = "VERTICAL"
    cam_data.sensor_height = 36
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = target
    cam_data.dof.aperture_fstop = 11.0
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    tr = cam.constraints.new("TRACK_TO")
    tr.target = target
    tr.track_axis = "TRACK_NEGATIVE_Z"
    tr.up_axis = "UP_Y"

    cu = bpy.data.curves.new("strands", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.001
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    strands_ob = bpy.data.objects.new("strands", cu)
    bpy.context.collection.objects.link(strands_ob)
    cu.materials.append(cheese_strand)

    rnd = random.Random(11)
    strands = [Strand(rnd) for _ in range(15)]
    return sc, slc, cam, target, cu, strands


def pose(f, sc, slc, cam, target, cu, strands):
    t = f / FPS
    e = smooth(0.5, 4.4, t)  # the pull
    lift = smooth(0.5, 4.4, t) ** 1.15
    slc.location = (0.0008 + 0.014 * e, -0.014 * e, 0.085 * lift)
    slc.rotation_euler = Euler((math.radians(6) * e, -math.radians(24) * e, math.radians(-8) * e))
    # camera: a slow push in and rise that follows the slice
    target.location = (0.006 + 0.014 * e, 0.0, 0.0 + 0.045 * e)
    cam.location = (0.19 - 0.02 * smooth(0, 5, t), -0.17 + 0.02 * smooth(0, 5, t), 0.15 + 0.02 * e)
    sc.frame_set(f)
    bpy.context.view_layer.update()
    mw = slc.matrix_world
    lines = []
    for s in strands:
        a = Vector((-0.0015, s.ya, s.za))
        b = mw @ Vector((0.0015, s.yb, s.zb))
        rest = 0.004
        d = (b - a).length
        if s.breaks and d > s.break_at:
            if s.broke_frame is None or s.broke_frame > f:
                s.broke_frame = f
            k = min(1.0, (f - s.broke_frame) / 8.0)  # the two halves spring back and hang
            half = lerp(s.break_at * 0.45, s.break_at * 0.18, k)
            lines.append(dangling_points(a, b - a, half, lerp(0.15, 0.6, k), s))
            lines.append(dangling_points(b, a - b, half * 0.8, lerp(0.15, 0.6, k), s))
        else:
            if s.broke_frame is not None and s.broke_frame > f:
                s.broke_frame = None
            lines.append(strand_points(a, b, s, rest))
    set_splines(cu, lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="frames")
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--end", type=int, default=FRAMES)
    ap.add_argument("--step", type=int, default=1)
    ap.add_argument("--scale", type=int, default=100)
    ap.add_argument("--samples", type=int, default=48)
    ap.add_argument("--threads", type=int, default=0)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    sc, slc, cam, target, cu, strands = build(a.scale, a.samples)
    if a.threads:
        sc.render.threads_mode = "FIXED"
        sc.render.threads = a.threads
    # replay earlier frames (cheap, no render) so snapped strands know when they broke
    for f in range(0, a.start):
        pose(f, sc, slc, cam, target, cu, strands)
    for f in range(a.start, a.end, a.step):
        t0 = time.time()
        pose(f, sc, slc, cam, target, cu, strands)
        sc.render.filepath = os.path.join(os.path.abspath(a.out), f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print(f"frame {f} {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    main()
