# The shoulder rabbit of J-Square, remade in Blender (jay, 2026-12-27: "more stylish and more dense with blender").
# How to run (writes rabbit3d.blend, rabbit3d.glb and four preview PNGs into <outdir>):
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/town-genie.py -- <outdir>
# then compress it for the site (meshopt, like the other town models):
#   node scripts/town-genie-pack.mjs <outdir>/rabbit3d.glb public/live/town/rabbit-genie.glb
# A smooth, dense version of the J-Square pixel rabbit (/jayi/rabbit-front.png).
# Same character: purple/green quartered fur, cream face, dark eyes, pink nose, a speech bubble on the belly.
# Toon light is baked into face-corner colours (3 bands), plus an inverted-hull outline in the pixel art's blue,
# so the town can draw it with MeshBasicMaterial({ vertexColors: true }) exactly like the voxel one.
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, Euler

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "."
bpy.ops.wm.read_factory_settings(use_empty=True)

def hexc(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c]  # sRGB → linear

TONES = {  # light, mid, dark
    "P": ["#d263df", "#c026d3", "#9d1fad"],
    "G": ["#53cda4", "#10b981", "#0d986a"],
    "C": ["#fffaf3", "#f6e9da", "#e2cdb7"],
    "K": ["#1e1b4b", "#1e1b4b", "#14123a"],
    "W": ["#ffffff", "#ffffff", "#ffffff"],
    "N": ["#f9a8d4", "#f472b6", "#db2777"],
}
OUTLINE = hexc("#3f36e2")
LIGHT = Vector((-0.45, -0.75, 0.6)).normalized()  # from the front-left, above

def band(n):
    d = n.dot(LIGHT)
    return 0 if d > 0.35 else 1 if d > -0.25 else 2

PARTS = []  # (bmesh in world space, outline thickness or 0)

def sphere(center, scale, rot=(0, 0, 0), seg=72, ring=48):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1.0)
    m = Matrix.Translation(center) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
    local = [v.co.copy() for v in bm.verts]
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    return bm, local

def rounded_box(center, size, bevel, seg=6):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.verts) + list(bm.edges), offset=bevel, segments=seg, affect="EDGES", profile=0.5)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm

def cut(bm, co, no):
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)

def paint(bm, who, outline):
    """who(face_centre_world, local_or_None) → tone key. Colours each face corner with a toon band."""
    bm.normal_update()
    layer = bm.loops.layers.color.new("Col")
    for f in bm.faces:
        k = who(f.calc_center_median(), f)
        c = hexc(TONES[k][band(f.normal)])
        for l in f.loops: l[layer] = (*c, 1.0)
    PARTS.append((bm, outline))

# ---- head: quartered fur, a cream face opening on the front ----
HC = Vector((0, 0, 1.52))
FC, FR = Vector((0, -0.38, 1.45)), (0.8, 0.62, 0.66)
head, _ = sphere(HC, (1.06, 0.92, 0.9))
cut(head, HC, (1, 0, 0)); cut(head, HC, (0, 0, 1))
def head_tone(p, f):
    up = p.z > HC.z
    return ("P" if p.x < 0 else "G") if up else ("G" if p.x < 0 else "P")
paint(head, head_tone, 0.035)
# the cream face: its own raised oval, so its edge is a clean curve
face, _ = sphere(FC, FR)
paint(face, lambda p, f: "C", 0)

def on_head(x, z, out=0.0):
    """Point on the face's front surface at (x, z)."""
    (sx, sy, sz), c = FR, FC
    u, w = x / sx, (z - c.z) / sz
    y = c.y - sy * math.sqrt(max(0.0, 1 - u * u - w * w))
    return Vector((x, y - out, z))

# eyes: tall rounded dark ovals with a white shine
for sx in (-1, 1):
    p = on_head(0.3 * sx, 1.5)
    eye, _ = sphere(p + Vector((0, 0.04, 0)), (0.15, 0.08, 0.2), rot=(0, 0, 0.32 * sx), seg=40, ring=24)
    paint(eye, lambda p, f: "K", 0)
    shine, _ = sphere(on_head(0.3 * sx - 0.05, 1.6, 0.04), (0.055, 0.02, 0.06), seg=20, ring=12)
    paint(shine, lambda p, f: "W", 0)
    blush, _ = sphere(on_head(0.5 * sx, 1.3, -0.005), (0.09, 0.02, 0.045), seg=24, ring=12)
    paint(blush, lambda p, f: "N", 0)
nose, _ = sphere(on_head(0, 1.33, 0.02), (0.055, 0.04, 0.04), seg=24, ring=16)
paint(nose, lambda p, f: "N", 0)
# a small "w" mouth: two dark beads
for sx in (-1, 1):
    m, _ = sphere(on_head(0.045 * sx, 1.25, 0.005), (0.03, 0.02, 0.018), seg=16, ring=10)
    paint(m, lambda p, f: "K", 0)

# ---- ears: long, tipped outward, cream inside on the front ----
for sx in (-1, 1):
    c = Vector((0.5 * sx, 0.02, 2.5))
    ear, local = sphere(c, (0.27, 0.17, 0.74), rot=(0, 0.2 * sx, 0), seg=64, ring=48)
    loc = {v.index: local[v.index] for v in ear.verts}
    paint(ear, lambda p, f, sx=sx: "P" if sx < 0 else "G", 0.03)
    inner, _ = sphere(c + Vector((0, -0.085, -0.04)), (0.17, 0.1, 0.58), rot=(0, 0.2 * sx, 0), seg=48, ring=32)
    paint(inner, lambda p, f: "C", 0)

# ---- body: quartered the other way round ----
BC = Vector((0, 0.02, 0.62))
body, _ = sphere(BC, (0.74, 0.62, 0.66))
cut(body, BC, (1, 0, 0)); cut(body, BC, (0, 0, 1))
def body_tone(p, f):
    up = p.z > BC.z
    return ("G" if p.x < 0 else "P") if up else ("P" if p.x < 0 else "G")
paint(body, body_tone, 0.035)

# belly speech bubble with three dots
bub = rounded_box(Vector((0, -0.6, 0.6)), (0.5, 0.1, 0.3), 0.07)
paint(bub, lambda p, f: "C", 0.025)
tail_b, _ = sphere(Vector((-0.16, -0.6, 0.43)), (0.07, 0.045, 0.07), seg=20, ring=12)
paint(tail_b, lambda p, f: "C", 0.02)
for x in (-0.13, 0, 0.13):
    d, _ = sphere(Vector((x, -0.66, 0.6)), (0.04, 0.02, 0.05), seg=20, ring=12)
    paint(d, lambda p, f: "K", 0)

# arms and feet
for sx in (-1, 1):
    arm, _ = sphere(Vector((0.7 * sx, -0.08, 0.72)), (0.19, 0.19, 0.28), rot=(0, -0.45 * sx, 0), seg=48, ring=32)
    paint(arm, lambda p, f, sx=sx: "P" if sx < 0 else "G", 0.03)
    foot, _ = sphere(Vector((0.32 * sx, -0.12, 0.08)), (0.25, 0.3, 0.13), seg=48, ring=32)
    paint(foot, lambda p, f, sx=sx: "G" if sx < 0 else "P", 0.03)
tail, _ = sphere(Vector((0, 0.62, 0.42)), (0.2, 0.18, 0.2), seg=40, ring=24)
paint(tail, lambda p, f: "C", 0.03)

# ---- one mesh: every part, plus a blue inverted hull behind the outlined ones ----
final = bmesh.new()
col = final.loops.layers.color.new("Col")
def add(bm, colour=None, push=0.0):
    src = bm.loops.layers.color["Col"]
    bm.normal_update()
    vmap = {}
    for v in bm.verts:
        vmap[v] = final.verts.new(v.co + v.normal * push)
    for f in bm.faces:
        vs = [vmap[v] for v in f.verts]
        if push: vs.reverse()
        try: nf = final.faces.new(vs)
        except ValueError: continue
        for l, sl in zip(nf.loops, (reversed(f.loops) if push else f.loops)):
            l[col] = (*colour, 1.0) if colour else sl[src]
for bm, t in PARTS:
    add(bm)
    if t: add(bm, OUTLINE, t)

# 1 tall, its middle at the origin
lo = Vector((min(v.co[i] for v in final.verts) for i in range(3)))
hi = Vector((max(v.co[i] for v in final.verts) for i in range(3)))
mid, h = (lo + hi) / 2, hi.z - lo.z
for v in final.verts: v.co = (v.co - mid) / h

me = bpy.data.meshes.new("rabbit")
final.to_mesh(me)
me.color_attributes.active_color = me.color_attributes["Col"]
ob = bpy.data.objects.new("rabbit", me)
bpy.context.scene.collection.objects.link(ob)
mat = bpy.data.materials.new("rabbit")
mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes.get("Principled BSDF")
attr = nt.nodes.new("ShaderNodeVertexColor"); attr.layer_name = "Col"
nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
me.materials.append(mat)
print("TRIS", sum(len(p.vertices) - 2 for p in me.polygons), "VERTS", len(me.vertices))

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "rabbit3d.blend"))
bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.export_scene.gltf(filepath=os.path.join(out, "rabbit3d.glb"), export_format="GLB", use_selection=True,
                          export_vertex_color="ACTIVE", export_normals=False, export_texcoords=False, export_materials="NONE")

# previews: Workbench, flat light, the colour attribute as it is (what MeshBasicMaterial shows)
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.view_settings.view_transform = "Standard"
sc.display.shading.light = "FLAT"
sc.display.shading.color_type = "VERTEX"
sc.display.shading.show_backface_culling = True
sc.render.resolution_x = sc.render.resolution_y = 640
sc.render.film_transparent = False
sc.world = bpy.data.worlds.new("w"); sc.world.color = hexc("#e8edf2")
sc.display.shading.background_type = "WORLD" if hasattr(sc.display.shading, "background_type") else sc.display.shading.background_type
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = 1.25
for name, ang in (("front", 0), ("three", -35), ("side", -90), ("back", 180)):
    a = math.radians(ang)
    cam.location = (3 * math.sin(a), -3 * math.cos(a), 0.05)
    cam.rotation_euler = (math.radians(90), 0, a)
    sc.render.filepath = os.path.join(out, f"preview-{name}.png")
    bpy.ops.render.render(write_still=True)
