"""Builds the people of Wonderland who aren't robots, the four at the café and the five pilgrims on the cliff, from MakeHuman parts, inside Blender. town-sages-pack.py then makes the small .vrm the game loads.

    BLENDER_USER_RESOURCES=<own folder> blender -b --python-exit-code 3 --python scripts/town-sages.py -- <who> <out.glb>

`who` is confucius, zhuangzi, nietzsche, host, or a pilgrim: ana, jonas, naoko, minho or bia. It needs the MPFB add-on (https://extensions.blender.org/add-ons/mpfb/) installed in Blender and, unpacked in the
add-on's own data folder, the asset packs makehuman_system_assets, bodyparts05, dress01, suits01, hair01, shoes01, shirts01 and skirts01 (https://static.makehumancommunity.org/assets/assetpacks.html).
MakeHuman's bodies and skins are CC0, and every piece used here says CC0 in its own .mhclo file: the script stops at one that doesn't, whatever its pack says.
They are made-up faces, not portraits. Confucius, Zhuangzi and Nietzsche died more than 100 years ago; the host and the pilgrims are nobody real.
"""
import glob, importlib, math, re, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

who, out = sys.argv[sys.argv.index('--') + 1:][:2]
ADDON = 'bl_ext.user_default.mpfb'
if ADDON not in bpy.context.preferences.addons:
    bpy.ops.preferences.addon_enable(module=ADDON)
Human = importlib.import_module(ADDON + '.services.humanservice').HumanService
Target = importlib.import_module(ADDON + '.services.targetservice').TargetService
Place = importlib.import_module(ADDON + '.services.locationservice').LocationService
packs = Place.get_user_data()
ASIA, EURO = dict(asian=1.0, caucasian=0.0, african=0.0), dict(asian=0.0, caucasian=1.0, african=0.0)
OLD = {'head-age-incr': 1}
# made: the pieces built here.  beard: how much longer and wider the beard is. tache: how much bigger the moustache is
WHO = {
    'confucius': dict(age=0.95, muscle=0.45, weight=0.58, height=0.55, race=ASIA, skin='old_asian_male', shape={**OLD, 'forehead-scale-vert-incr': 0.5, 'l-cheek-bones-incr': 0.6, 'r-cheek-bones-incr': 0.6},
                      robe='mindfront_kimono', shoes='toigo_mj_cloth_shoes', beard=('rehmanpolanski_beard_viking', 2.1, 1.0), tache=('rehmanpolanski_moustache_viking', 1.15, 1.2), hair='short02', brow='eyebrow006', made=['cap']),
    'zhuangzi': dict(age=0.88, muscle=0.4, weight=0.3, height=0.5, race=ASIA, skin='old_asian_male', shape={**OLD, 'head-fat-decr': 0.6, 'nose-scale-vert-incr': 0.4, 'mouth-angles-up': 0.6},
                     robe='mindfront_kimono', shoes=None, beard=('rehmanpolanski_beard_viking', 1.45, 0.8), tache=('rehmanpolanski_moustache_viking', 1.05, 1.1), hair='short04', brow='eyebrow006', made=['knot']),
    'nietzsche': dict(age=0.7, muscle=0.5, weight=0.5, height=0.5, race=EURO, skin='middleage_caucasian_male', shape={'eyebrows-trans-forward': 0.8, 'eyebrows-trans-down': 0.4, 'forehead-scale-vert-incr': 0.4, 'nose-scale-depth-incr': 0.3},
                      robe='toigo_male_suit_tie_and_jacket', shoes='shoes05', beard=None, tache=('rehmanpolanski_moustache_viking', 1.65, 2.0), full=1.09, hair='short04', brow='eyebrow001', made=[]),
    'host': dict(age=0.76, muscle=0.5, weight=0.62, height=0.55, race=EURO, skin='middleage_caucasian_male', shape={'head-age-incr': 0.4, 'mouth-angles-up': 0.7, 'head-fat-incr': 0.3},
                 robe='toigo_fisherman_sweater', skirt='rehmanpolanski_viking_pants', shoes='shoes05', beard=('rehmanpolanski_beard_viking', 0.45, 1.0), tache=('rehmanpolanski_moustache_viking', 1.05, 1.0), hair='short02', brow='eyebrow006', made=['apron']),
    # the pilgrims: a hat, a pack with a shell on it, and shoes for a long way. Their staff is drawn by the game, because its foot stays on the ground
    'ana': dict(gender=0.0, age=0.5, muscle=0.5, weight=0.45, height=0.5, race=EURO, skin='young_caucasian_female', shape={'mouth-angles-up': 0.6},
                robe='female_casualsuit01', shoes='shoes02', hat='fedora01', beard=None, tache=None, hair='braid01', brow='eyebrow010', made=['pack']),
    'jonas': dict(age=0.85, muscle=0.5, weight=0.55, height=0.62, race=EURO, skin='old_caucasian_male', shape={'head-age-incr': 0.7, 'mouth-angles-up': 0.5, 'nose-scale-vert-incr': 0.3},
                  robe='male_casualsuit05', shoes='shoes01', hat='fedora01', beard=('rehmanpolanski_beard_viking', 0.6, 1.0), tache=('rehmanpolanski_moustache_viking', 1.1, 1.1), hair='short02', brow='eyebrow006', made=['pack']),
    'naoko': dict(gender=0.0, age=0.72, muscle=0.45, weight=0.42, height=0.35, race=ASIA, skin='middleage_asian_female', shape={'mouth-angles-up': 0.6, 'head-age-incr': 0.3},
                  robe='male_casualsuit03', shoes='shoes02', hat='fedora01', beard=None, tache=None, hair='bob02', brow='eyebrow010', made=['pack']),
    'minho': dict(age=0.55, muscle=0.55, weight=0.6, height=0.55, race=ASIA, skin='young_asian_male', shape={'mouth-angles-up': 0.5, 'head-fat-incr': 0.4},
                  robe='male_casualsuit02', shoes='shoes05', hat=None, beard=None, tache=None, hair='short02', brow='eyebrow001', made=['pack']),
    'bia': dict(gender=0.0, age=0.52, muscle=0.6, weight=0.45, height=0.55, race=dict(asian=0.0, caucasian=0.0, african=1.0), skin='young_african_female', shape={'mouth-angles-up': 0.7},
                robe='female_casualsuit01', shoes='shoes06', hat=None, beard=None, tache=None, hair='afro01', brow='eyebrow010', made=['pack']),
}[who]
B = 'mixamorig:'


def world(o):
    """The points of a mesh as they are drawn, without its masks."""
    n = len(o.data.vertices); a = np.empty(n * 3)
    if o.data.shape_keys:
        base = np.empty(n * 3); o.data.shape_keys.reference_key.data.foreach_get('co', base); a[:] = base
        for k in o.data.shape_keys.key_blocks[1:]:
            if k.value and not k.mute:
                v = np.empty(n * 3); k.data.foreach_get('co', v); a += (v - base) * k.value
    else:
        o.data.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def put(o, a):
    o.data.vertices.foreach_set('co', np.asarray(a, float).ravel()); o.data.update()


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
macro = dict(gender=WHO.get('gender', 1.0), proportions=0.6, cupsize=0.45, firmness=0.45, **{k: WHO[k] for k in ('age', 'muscle', 'weight', 'height', 'race')})
body = Human.create_human(macro_detail_dict=macro)
for name, w in WHO['shape'].items():
    Target.load_target(body, Target.target_full_path(name), weight=w, name=name)
rig = Human.add_builtin_rig(body, 'mixamo')
parts = {}


def add(part, kind, name, t):
    f = glob.glob(f'{packs}/{kind}/{name}/*.mhclo')[0]
    lic = [l.lower() for l in open(f, errors='replace') if 'cc0' in l.lower() or 'cc-0' in l.lower() or 'agpl' in l.lower() or 'cc-by' in l.lower()]
    if not lic or any('agpl' in l or 'cc-by' in l for l in lic):
        raise SystemExit(f'{name} is not CC0: {lic}')
    before = set(bpy.data.objects)
    Human.add_mhclo_asset(f, body, asset_type=t, subdiv_levels=0, material_type='MAKESKIN')
    parts[part] = (set(bpy.data.objects) - before).pop()


add('robe', 'clothes', WHO['robe'], 'Clothes')
for part, kind, name, t in (('skirt', 'clothes', WHO.get('skirt'), 'Clothes'), ('shoes', 'clothes', WHO['shoes'], 'Clothes'), ('beard', 'clothes', WHO['beard'] and WHO['beard'][0], 'Clothes'), ('tache', 'clothes', WHO['tache'] and WHO['tache'][0], 'Clothes'),
                            ('hair', 'hair', WHO['hair'], 'Hair'), ('hat', 'clothes', WHO.get('hat'), 'Clothes'), ('brow', 'eyebrows', WHO['brow'], 'Eyebrows'), ('eyes', 'eyes', 'low-poly', 'Eyes')):
    if name:
        add(part, kind, name, t)
Human.set_character_skin(f"{packs}/skins/{WHO['skin']}/{WHO['skin']}.mhmat", body, skin_type='MAKESKIN')

if 'pack' in WHO['made']:  # a pilgrim has a friendly face
    look = 'asian' if WHO['race'] is ASIA else 'african' if WHO['race']['african'] else 'caucasian'
    for path in glob.glob(Place.get_mpfb_data('targets') + f'/expression/units/{look}/mouth-corner-puller.target*')[:1]:
        Target.load_target(body, path, weight=0.55, name='smile')
    Human.refit(body)
# the mouth that opens and the eyes that close: how far each point moves, for the body and for what sits on the face
race = 'asian' if WHO['race'] is ASIA else 'caucasian'
moves = {}
still = {p: world(o).copy() for p, o in {**parts, 'body': body}.items()}
for key, units in (('aa', [('mouth-open', 0.55)]), ('blink', [('eye-left-closure', 1), ('eye-right-closure', 1)])):
    for u, w in units:
        path = [p for p in glob.glob(Place.get_mpfb_data('targets') + f'/expression/units/{race}/{u}.target*')][0]
        Target.load_target(body, path, weight=w, name=key + u)
    Human.refit(body)
    for p, o in {**parts, 'body': body}.items():
        moves[p, key] = world(o) - still[p]
    for u, _ in units:
        body.data.shape_keys.key_blocks[key + u].value = 0
    Human.refit(body)
for p, o in parts.items():
    put(o, still[p])
body.shape_key_clear()
put(body, still['body'])
parts['body'] = body

# a longer beard and a bigger moustache
if WHO['beard']:
    _, long, wide = WHO['beard']; a = world(parts['beard']); top = a[:, 2].max(); chin = top - (top - a[:, 2].min()) * 0.55
    low = np.clip(chin - a[:, 2], 0, None); a[:, 2] -= low * (long - 1); t = np.clip(low / (low.max() or 1), 0, 1); a[:, 0] *= wide * (1 - 0.35 * t); a[:, 1] += -low * 0.12; put(parts['beard'], a)
if WHO['tache']:
    _, w, h = WHO['tache']; a = world(parts['tache']); c = np.array([0, a[:, 1].mean(), a[:, 2].max()]); d = a - c; side = np.abs(d[:, 0]) / np.abs(d[:, 0]).max()
    d[:, 0] *= w; d[:, 2] *= h; d[:, 1] = d[:, 1] * 1.25 - 0.004; d[:, 2] -= side ** 2 * 0.010 * (h - 1); put(parts['tache'], c + d)

if WHO.get('full'):  # fuller hair: it stands off the head, most at the top
    a = world(parts['hair']); c = np.array([0, a[:, 1].mean(), a[:, 2].min()]); d = a - c; up = d[:, 2:3] / d[:, 2].max(); put(parts['hair'], c + d * (1 + (WHO['full'] - 1) * (0.35 + 0.65 * up)))


def strongest(o):
    names = [g.name for g in o.vertex_groups]; bones = {i for i, n in enumerate(names) if n.startswith(B)}
    return [max(((g.weight, names[g.group][len(B):]) for g in v.groups if g.group in bones), default=(0, ''))[1] for v in o.data.vertices]


def in_group(o, name):
    i = o.vertex_groups[name].index
    return np.array([any(g.group == i and g.weight > 0.5 for g in v.groups) for v in o.data.vertices])


def cut(o, *planes):
    """New edges where each plane (a point, a direction) meets the mesh, so that a colour or a hem ends in a straight line."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for at, way in planes:
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], dist=1e-6, plane_co=at, plane_no=way)
    bm.to_mesh(o.data); bm.free()


def keep(o, verts):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.flatnonzero(~verts)], context='VERTS'); bm.to_mesh(o.data); bm.free()


# what moves the face stays with its points when the hidden ones go
for (p, key), d in moves.items():
    if np.abs(d).max() > 3e-4 and p in ('body', 'beard', 'tache', 'brow'):
        parts[p].data.attributes.new('move_' + key, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', d.ravel())
seen = in_group(body, 'body')
for m in list(body.modifiers):
    if m.type == 'MASK':
        if m.vertex_group != 'body':
            seen &= ~in_group(body, m.vertex_group)
        body.modifiers.remove(m)
keep(body, seen)
robed = WHO['robe'] == 'mindfront_kimono'; walker = 'pack' in WHO['made']; bone = np.array(strongest(body)); own = world(body); base = own[bone == 'Neck']
collar = Vector((0, float(base[:, 1].min()), float(base[:, 2].min()) + (0.012 if robed else -0.035 if who == 'host' else -0.012))); lean = Vector((0, -0.45, 1)).normalized()  # the under-robe's edge: a slanting ring around the neck
if robed:
    cut(body, (collar, lean))
bone = np.array(strongest(body)); own = world(body); trunk = np.array([bool(re.match(r'(Hips|Spine\d?|Neck|Head|(Left|Right)(Shoulder|Arm|UpLeg))$', b)) for b in bone])
if robed:
    under = trunk & ((own - np.array(collar)) @ np.array(lean) < 1e-4); seen = ~under | ((np.abs(own[:, 0]) < 0.115) & (own[:, 2] > collar.z - 0.42) & (own[:, 1] < base[:, 1].mean() + 0.03))  # only what shows between the robe's edges
elif walker:  # the clothes say themselves what they cover, except the legs inside the trousers
    under = np.zeros(len(bone), bool); cover = world(parts['robe']); seen = ~(np.array([b.endswith('Leg') for b in bone]) & (own[:, 2] > cover[:, 2].min() + 0.03))
else:
    under = np.zeros(len(bone), bool); arm = np.array([b.endswith('ForeArm') for b in bone]); reach = np.abs(own[:, 0]); leg = np.array([b.endswith('Leg') for b in bone])
    seen = ~((trunk & (own[:, 2] < collar.z)) | leg | (arm & (reach < reach[arm].max() - 0.035)))
keep(body, seen); under = under[seen]
skin = body.data.materials[0]; body.data.materials.clear(); body.data.materials.append(skin); body.data.materials.append(bpy.data.materials.new('inner'))
for f in body.data.polygons:
    f.material_index = 1 if all(under[i] for i in f.vertices) else 0
skin.name = 'skin'


def piece(name, bm, bone_name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(bpy.data.materials.new(name)); o.vertex_groups.new(name=B + bone_name).add(range(len(me.vertices)), 1, 'REPLACE')
    o.parent = rig; o.modifiers.new('Armature', 'ARMATURE').object = rig; parts[name] = o
    for f in me.polygons:
        f.use_smooth = True
    return o


hair = world(parts['hair']); crown = Vector((0, float(hair[:, 1].mean()), float(hair[:, 2].max()))); half = float(np.ptp(hair[:, 0])) / 2; deep = float(np.ptp(hair[:, 1])) / 2
if 'cap' in WHO['made']:  # a scholar's cloth cap: a round band, a low dome, and a flat board that stands up at the back
    bm = bmesh.new(); mid = Vector((0, float((hair[:, 1].max() + hair[:, 1].min()) / 2), crown.z - 0.062))
    rows = [(1.04, 0.0), (1.06, 0.03), (0.98, 0.058), (0.72, 0.086), (0.35, 0.098), (0.02, 0.1)]; n = 28; ring = []
    for r, z in rows:
        ring.append([bm.verts.new(mid + Vector((math.cos(a) * half * r, math.sin(a) * deep * r, z))) for a in (i / n * 2 * math.pi for i in range(n))])
    for a, b in zip(ring, ring[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    piece('cap', bm, 'Head')
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(mid + Vector((0, deep * 0.35, 0.115))) @ Matrix.Rotation(-0.12, 4, 'X') @ Matrix.Diagonal((half * 1.05, 0.045, 0.085, 1)))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.008, segments=2, affect='EDGES'); piece('board', bm, 'Head')
if 'knot' in WHO['made']:  # hair tied up on the crown, with a cloth band and a wooden pin
    at = crown + Vector((0, 0.012, 0.012))
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=1, matrix=Matrix.Translation(at) @ Matrix.Diagonal((0.034, 0.034, 0.03, 1))); piece('knot', bm, 'Head')
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=18, radius1=0.032, radius2=0.03, depth=0.014, matrix=Matrix.Translation(at - Vector((0, 0, 0.02)))); piece('band', bm, 'Head')
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.0035, radius2=0.0025, depth=0.13, matrix=Matrix.Translation(at) @ Matrix.Rotation(math.pi / 2 - 0.12, 4, 'Y')); piece('pin', bm, 'Head')
for p, o in parts.items():
    if p != 'body':
        o.data.materials[0].name = p
if WHO.get('hat'):  # a wider brim against the sun, and no hair through the hat
    a = world(parts['hat']); c = np.array([0, (a[:, 1].max() + a[:, 1].min()) / 2]); d = a[:, :2] - c; f = np.hypot(d[:, 0] / np.ptp(a[:, 0]), d[:, 1] / np.ptp(a[:, 1])) * 2; rim = np.clip((f - 0.74) / 0.26, 0, 1)
    a[:, :2] = c + d * (1 + 0.24 * rim)[:, None]; put(parts['hat'], a); low = a[rim > 0.3][:, 2].mean(); tall = a[a[:, 2] > low + 0.035]; c = (tall[:, :2].max(0) + tall[:, :2].min(0)) / 2; wide = np.ptp(tall[:, 0]) / 2 * 0.86, np.ptp(tall[:, 1]) / 2 * 0.86
    h = world(parts['hair']); d = h[:, :2] - c; f = np.hypot(d[:, 0] / wide[0], d[:, 1] / wide[1]); up = np.clip((h[:, 2] - low + 0.02) / 0.03, 0, 1); k = np.where(f > 1, 1 / np.maximum(f, 1e-6), 1)
    h[:, :2] = c + d * (1 + (k - 1) * up)[:, None]; lid = a[:, 2].max() - 0.03; h[:, 2] = np.where(h[:, 2] > lid - 0.03, lid - 0.03 + (h[:, 2] - lid + 0.03) * 0.15, h[:, 2]); put(parts['hair'], h)
    eyes = world(parts['eyes']); open_ = (h[:, 1] < eyes[:, 1].mean() + 0.045) & (np.abs(h[:, 0]) < np.abs(eyes[:, 0]).max() + 0.012) & (h[:, 2] < low + 0.01); keep(parts['hair'], ~open_)  # a fringe would hide an eye
if walker:  # no sock through the trousers
    sh = world(parts['shoes']); keep(parts['shoes'], sh[:, 2] < world(parts['robe'])[:, 2].min() + 0.02)
if walker:  # the pack: a sack, its lid, a pocket, a rolled mat, and the shell that says where they are going. Its straps are painted on the clothes
    ro = world(parts['robe']); mid = np.abs(ro[:, 0]) < 0.11; top = float(rig.data.bones[B + 'LeftArm'].head_local.z) + 0.02; at = mid & (ro[:, 2] > top - 0.42) & (ro[:, 2] < top - 0.04); back = float(np.percentile(ro[at, 1], 97)); front = float(ro[at, 1].mean())
    def box(name, size, where, turn=0.0, round_=0.03, taper=1.0):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size, 1)))
        for v in bm.verts:
            if v.co.z > 0: v.co.x *= taper; v.co.y *= taper
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=round_, segments=3, affect='EDGES', profile=0.6); bmesh.ops.transform(bm, matrix=Matrix.Translation(where) @ Matrix.Rotation(turn, 4, 'X'), verts=bm.verts); return piece(name, bm, 'Spine2')
    box('pack', (0.30, 0.17, 0.42), (0, back + 0.085, top - 0.22), 0.05, 0.05, 0.9)
    box('lid', (0.285, 0.185, 0.085), (0, back + 0.082, top + 0.005), 0.1, 0.038)
    box('pocket', (0.20, 0.07, 0.2), (0, back + 0.18, top - 0.29), 0.05, 0.028)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=0.055, radius2=0.055, depth=0.36, matrix=Matrix.Translation((0, back + 0.075, top - 0.485)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and any(len(f.verts) > 4 for f in e.link_faces)], offset=0.012, segments=2, affect='EDGES'); piece('mat', bm, 'Spine2')
    bm = bmesh.new(); n = 22; hub = Vector((0, 0, -0.042)); ring, lift = [], []  # a scallop: ribs that run out from its hinge to a scalloped edge
    for i in range(n + 1):
        a = math.radians(-72 + 144 * i / n); ring.append(Vector((math.sin(a), 0, math.cos(a))) * (0.1 * math.cos(a) ** 0.55 + (0.005 if i % 2 else 0))); lift.append(0.010 if i % 2 else 0.003)
    rows = [[bm.verts.new(hub + v * t + Vector((0, math.sin(t * math.pi) * 0.016 + l * t, 0))) for v, l in zip(ring, lift)] for t in (0.12, 0.45, 0.8, 1.0)]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.transform(bm, matrix=Matrix.Translation((0, back + 0.222, top - 0.24)) @ Matrix.Rotation(0.05, 4, 'X') @ Matrix.Diagonal((1.05, 1, 1.05, 1)), verts=bm.verts); piece('shell', bm, 'Spine2')
    o = parts['robe']; X = lambda x: ((x, 0, 0), (1, 0, 0)); cut(o, *[X(k * x) for x in (0.088, 0.13) for k in (1, -1)], ((0, 0, top - 0.3), (0, 0, 1))); o.data.materials.append(bpy.data.materials.new('strap'))
    for f in o.data.polygons:
        c = f.center
        if 0.088 < abs(c.x) < 0.13 and c.z > top - 0.3 and (c.y < front or f.normal.z > 0.3): f.material_index = len(o.data.materials) - 1
if 'apron' in WHO['made']:  # an apron painted on the front of the trousers and the jumper: it can never come apart from them
    X = lambda x: ((x, 0, 0), (1, 0, 0))
    Z = lambda z: ((0, 0, z), (0, 0, 1))
    sk, ju = world(parts['skirt']), world(parts['robe']); keep(parts['skirt'], sk[:, 2] < ju[np.abs(ju[:, 0]) < 0.12][:, 2].min() + 0.05)  # no waistband showing through the jumper
    cloth = bpy.data.materials.new('apron'); waist, hem = sk[:, 2].max(), sk[:, 2].max() - np.ptp(sk[:, 2]) * 0.36; chest = waist + (ju[:, 2].max() - waist) * 0.52
    for part, w, lo, hi in (('skirt', 0.15, hem, 9), ('robe', 0.095, 0, chest)):
        o = parts[part]; cut(o, X(-w), X(w), X(-w + 0.03), X(w - 0.03), Z(lo), Z(hi)); o.data.materials.append(cloth); front = world(o)[:, 1].mean()
        for f in o.data.polygons:
            c = f.center; strap = part == 'robe' and w - 0.03 < abs(c.x) < w and c.z > hi
            if c.y < front and abs(c.x) < w and c.z > lo and (c.z < hi or strap) and f.normal.y < 0.2:
                f.material_index = 1

# arms straight out to the sides, as the game's movements expect, and that becomes the way everybody stands
bpy.context.view_layer.objects.active = rig; bpy.context.view_layer.update()
for side, k in (('Left', 1), ('Right', -1)):
    for name in ('Arm', 'ForeArm', 'Hand'):
        b = rig.pose.bones[B + side + name]; h = b.head.copy()
        way = (b.tail - b.head) if name != 'Hand' else (rig.pose.bones[B + side + 'HandMiddle1'].head - b.head)
        turn = way.normalized().rotation_difference(Vector((k, 0, 0))).to_matrix().to_4x4()
        b.matrix = Matrix.Translation(h) @ turn @ Matrix.Translation(-h) @ b.matrix; bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
for o in parts.values():
    arm = [m for m in o.modifiers if m.type == 'ARMATURE']
    for m in [m for m in o.modifiers if m.type != 'ARMATURE']:
        o.modifiers.remove(m)
    if not arm:
        o.modifiers.new('Armature', 'ARMATURE').object = rig
dg.update()
posed = {}
for p, o in parts.items():
    me = o.evaluated_get(dg).to_mesh(); a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', a); posed[p] = a.reshape(-1, 3).copy(); o.evaluated_get(dg).to_mesh_clear()
bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
for p, o in parts.items():
    put(o, posed[p])
    got = [k for k in ('aa', 'blink') if 'move_' + k in o.data.attributes]
    if got:
        o.shape_key_add(name='Basis')
    for k in got:
        d = np.empty(len(o.data.vertices) * 3); o.data.attributes['move_' + k].data.foreach_get('vector', d); o.shape_key_add(name=k).data.foreach_set('co', posed[p].ravel() + d); o.data.attributes.remove(o.data.attributes['move_' + k])
    o.name = o.data.name = p
    # nothing but bones may weigh on a point
    for g in [g for g in o.vertex_groups if not g.name.startswith(B)]:
        o.vertex_groups.remove(g)
rig.name = 'rig'; rig.matrix_world = Matrix.Rotation(math.pi, 4, 'Z') @ rig.matrix_world  # .vrm 0 people face the other way
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_morph=True, export_morph_normal=False, export_skins=True, export_def_bones=False, export_attributes=False, export_tangents=False, export_image_format='AUTO')
print('MADE', who, {p: len(o.data.vertices) for p, o in parts.items()})
