"""Shared mesh builders for Wonderland models in Blender. Input uses Y up and Z towards the square."""
from math import cos, sin, pi, tau, radians
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

points, faces, paint = [], [], []


def loft(rows, color, across=False):
    """Join cross sections. Each separate shell can be selected as a linked island."""
    n, start = len(rows[0]), len(points)
    for i, row in enumerate(rows):
        for j, (x, y, z) in enumerate(row):
            points.append((x, -z, y))
            paint.append(color if isinstance(color, str) else color[j if across else i])
    for i in range(len(rows) - 1):
        a, b = start + n*i, start + n*(i + 1)
        for j in range(n):
            k = (j + 1) % n
            faces.append((a+j, a+k, b+k, b+j))
    faces.extend([tuple(range(start, start+n))[::-1], tuple(range(len(points)-n, len(points)))])


def steps(n, a=0, b=tau):
    return [a + (b - a)*i/n for i in range(n+1)]


def lathe(p, profile, color, n=16, axis='y'):
    x, y, z = p

    def at(h, r, a):
        u, v = r*cos(a), r*sin(a)
        if axis == 'z':
            return (x+u, y+v, z+h)
        if axis == 'x':
            return (x+h, y+u, z+v)
        return (x+u, y+h, z+v)
    loft([[at(h, r, a) for a in steps(n)[:-1]] for h, r in profile], color)


def disk(p, r, height, color, n=16, axis='y'):
    d = min(height*0.23, r*0.1, 0.035)
    h = height/2
    lathe(p, [(-h, r-d), (-h+d, r), (h-d, r), (h, r-d)], color, n, axis)


def tube(path, radius, color, n=6):
    rows = []
    normal = Vector((0, 0, 1))
    for i, p in enumerate(path):
        t = (Vector(path[min(i+1, len(path)-1)]) - Vector(path[max(i-1, 0)])).normalized()
        across = t.cross(normal)
        if across.length_squared < 1e-6:
            across = t.orthogonal()
        across.normalize()
        normal = across.cross(t)
        r = radius if isinstance(radius, (int, float)) else radius[i]
        rows.append([Vector(p) + r*(cos(a)*normal + sin(a)*across) for a in steps(n)[:-1]])
    loft(rows, color)


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for poly in bm.faces:
        poly.smooth = True
    for edge in bm.edges:
        edge.smooth = edge.calc_face_angle(0) < radians(45)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    # Short hemisphere rays darken seams between the cast mouldings and lacquer.
    bvh = BVHTree.FromPolygons(points, faces)
    hues = mesh.color_attributes.new(name='Enamel', type='BYTE_COLOR', domain='POINT')
    rays = [Vector((cos(i*2.4)*(1-z*z)**0.5, sin(i*2.4)*(1-z*z)**0.5, z))
            for i in range(24) for z in [(i+0.5)/12-1]]
    for v, color in zip(mesh.vertices, paint):
        p, normal = v.co + v.normal*0.008, v.normal
        occlusion = 0
        for d in rays:
            weight = normal.dot(d)
            if weight > 0:
                hit = bvh.ray_cast(p, d, 0.55)[3]
                if hit is not None:
                    occlusion += weight*(1-hit/0.55)/6
        # Keep reflected amber in the shadows. The daylight comes from the game.
        tint = (1.0, 0.96, 0.81)
        hues.data[v.index].color_srgb = [c/255*(1-t*0.36*occlusion) for c, t in zip(bytes.fromhex(color), tint)] + [1]
    bpy.context.collection.objects.link(bpy.data.objects.new(name, mesh))
    print(name, len(points), 'painted vertices')
    points.clear()
    faces.clear()
    paint.clear()


def export(name):
    out = Path(__file__).resolve().parents[1] / 'public/live/town' / name
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_vertex_color='ACTIVE',
                              export_active_vertex_color_when_no_material=True, export_animations=False)
