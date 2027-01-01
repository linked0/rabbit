#!/usr/bin/env python3
"""Second half of town-sages.py: colours what they wear and makes the small .vrm that the game loads.

    python3 -I scripts/town-sages-pack.py confucius confucius.glb public/live/town/confucius.vrm

Each picture gets its colour and its size here, everything the game doesn't use is left out (bump maps, spare materials), the numbers get shorter
and the pictures become WebP, so a file ends up around 1 MB instead of 10 to 50. Needs numpy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image

TYPES = {5120: 'i1', 5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
B = 'mixamorig:'
BONES = {'hips': 'Hips', 'spine': 'Spine', 'chest': 'Spine1', 'upperChest': 'Spine2', 'neck': 'Neck', 'head': 'Head'}
for s, S in (('left', 'Left'), ('right', 'Right')):
    BONES |= {f'{s}{a}': f'{S}{b}' for a, b in (('Shoulder', 'Shoulder'), ('UpperArm', 'Arm'), ('LowerArm', 'ForeArm'), ('Hand', 'Hand'), ('UpperLeg', 'UpLeg'), ('LowerLeg', 'Leg'), ('Foot', 'Foot'), ('Toes', 'ToeBase'))}
    BONES |= {f'{s}{f}{p}': f'{S}Hand{F}{i + 1}' for f, F in (('Thumb', 'Thumb'), ('Index', 'Index'), ('Middle', 'Middle'), ('Ring', 'Ring'), ('Little', 'Pinky')) for i, p in enumerate(('Proximal', 'Intermediate', 'Distal'))}


# ── colours: each takes and gives a picture as floats, height × width × RGBA, 0 to 1 ──

def lum(a): return a[..., :3] @ np.array([0.3, 0.59, 0.11])
def sat(a): m = a[..., :3].max(-1); return (m - a[..., :3].min(-1)) / np.maximum(m, 1e-6)
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def dye(to, depth=1.0, where=None):
    """The cloth or the hair in another colour. Its folds and strands stay: `depth` is how strong they are."""
    def f(a):
        m = np.ones(a.shape[:2], bool) if where is None else where(a); solid = m & (a[..., 3] > 0.3)
        l = lum(a); mid = l[solid].mean() if solid.any() else 0.5; k = 1 + (l / max(mid, 1e-3) - 1) * depth
        a = a.copy(); a[m, :3] = np.clip(rgb(to) * k[m][:, None], 0, 1); return a
    return f


def then(*fs):
    def f(a):
        for g in fs: a = g(a)
        return a
    return f


def paler(k, mix, warm='#e8c4a6'):
    """Skin less orange: `mix` of the way to an even tone, then `k` times as light."""
    def f(a):
        a = a.copy(); l = lum(a)[..., None]; tone = rgb(warm); a[..., :3] = np.clip((a[..., :3] * (1 - mix) + tone * l / (tone @ np.array([0.3, 0.59, 0.11])) * mix) * k, 0, 1); return a
    return f


trim = lambda a: sat(a) < 0.27   # the pale edges of the robe
cloth = lambda a: ~trim(a)
patterned = lambda a: sat(a) > 0.3   # the tie on the suit
dark = lambda a: (sat(a) <= 0.3) & (lum(a) < 0.55)
def outfit(top, trousers, cut, emblem=None):
    """A shirt and trousers drawn in one picture, each in its own colour. `cut` tells which part is trousers; `emblem` is the printed sign that goes: a box and how far beside it there is plain cloth."""
    def f(a):
        h, w = a.shape[:2]; a = a.copy()
        if emblem:
            x0, y0, x1, y1, dx = emblem; X0, X1, Y0, Y1, D = int(x0 * w), int(x1 * w), int(y0 * h), int(y1 * h), int(dx * w); a[Y0:Y1, X0:X1] = a[Y0:Y1, X0 - D:X1 - D]
        y, x = np.mgrid[0:h, 0:w]; legs = cut(a, x / w, y / h); return dye(top, 0.5, lambda b: ~legs)(dye(trousers, 0.45, lambda b: legs)(a)) if top else dye(trousers, 0.45, lambda b: legs)(a)
    return f


blue = lambda a, x, y: a[..., 2] > a[..., 0] * 1.12
SKIN, HAIR = 1024, 1024
WOMEN, MEN = dict(cut=lambda a, x, y: (x < 0.735) & (y > 0.43), emblem=(0.7, 0.14, 0.88, 0.32, 0.5)), dict(cut=lambda a, x, y: (x < 0.78) & (y > 0.408), emblem=(0.47, 0.09, 0.64, 0.24, 0.4))
PACK = lambda sack, mat: dict(pack=sack, lid=sack, pocket=sack, mat=mat, shell='#fbf3e4', strap='#4a4038')
WHO = {  # material: (colour, size) for one with a picture, or just a colour
    'confucius': dict(title='Confucius at the café', skin=(paler(1.16, 0.5), SKIN), inner='#efe8d8', robe=(then(dye('#8a5a2c', 1, cloth), dye('#3a2418', 1, trim)), 1024), shoes=(dye('#2a2220'), 256), beard=(dye('#e9e6de', 0.5), 512), tache=(dye('#e9e6de', 0.5), 256),
                      hair=(dye('#d5d2ca', 0.7), HAIR), brow=(dye('#d8d4ca', 0.4), 256), cap='#2b2126', board='#2b2126'),
    'zhuangzi': dict(title='Zhuangzi at the café', skin=(paler(1.1, 0.45), SKIN), inner='#d9d3c2', robe=(then(dye('#5f7f86', 1, cloth), dye('#cfc6ae', 1, trim)), 1024), beard=(dye('#8d8a84', 0.8), 512), tache=(dye('#8d8a84', 0.8), 256),
                     hair=(dye('#77736d', 0.8), HAIR), brow=(dye('#6d6963', 0.5), 256), knot='#6f6b66', band='#35525a', pin='#7a4e2a'),
    'nietzsche': dict(title='Friedrich Nietzsche at the café', skin=(paler(1.02, 0.15), SKIN), inner='#ffffff', robe=(then(dye('#17151a', 0.12, patterned), dye('#24211f', 0.8, dark)), 1024), shoes=(dye('#1d1714'), 256), tache=(dye('#3b2618', 0.8), 256),
                      hair=(dye('#3a271b', 0.9), HAIR), brow=(dye('#2e1d13', 0.5), 256)),
    'host': dict(title='The host of the café', skin=(paler(1.02, 0.08), SKIN), inner='#ffffff', robe=(dye('#8a6430', 0.8), 512), skirt=(dye('#3c4652', 0.3), 256), shoes=(dye('#24160f'), 256), hair=(dye('#8d8780', 0.8), HAIR), beard=(dye('#a09a92', 0.8), HAIR), tache=(dye('#a09a92', 0.8), HAIR), brow=(dye('#6b625a', 0.5), 256), apron='#efe6d2'),
    # the pilgrims, seen from a few steps away: smaller pictures
    'ana': dict(title='Ana, a pilgrim', skin=(paler(1.02, 0.1), SKIN), robe=(outfit('#efe6d6', '#7b7557', **WOMEN), 512), shoes=(lambda a: a, 256), hair=(dye('#4a2f20', 0.8), 512), brow=(dye('#3a2518', 0.5), 128), hat=(dye('#d9bd84', 0.7), 256), **PACK('#c8553d', '#e9c46a')),
    'jonas': dict(title='Jonas, a pilgrim', skin=(paler(1.03, 0.1), SKIN), robe=(outfit(None, '#6f6350', blue), 512), shoes=(lambda a: a, 256), hair=(dye('#c9c4ba', 0.7), 512), beard=(dye('#cfcac0', 0.7), 512), tache=(dye('#cfcac0', 0.7), 256), brow=(dye('#a9a297', 0.5), 128), hat=(dye('#7c6a4c', 0.8), 256), **PACK('#3f5d4a', '#8a9a5b')),
    'naoko': dict(title='Naoko, a pilgrim', skin=(paler(1.08, 0.3), SKIN), robe=(outfit('#7f9cc0', '#8d8069', blue), 512), shoes=(lambda a: a, 256), hair=(dye('#2b2422', 0.9), 512), brow=(dye('#2b2422', 0.5), 128), hat=(dye('#e8dcc0', 0.6), 256), **PACK('#5b6fa8', '#d98fa6')),
    'minho': dict(title='Minho, a pilgrim', skin=(paler(1.08, 0.3), SKIN), robe=(outfit('#6f9a86', '#565c66', **MEN), 512), shoes=(lambda a: a, 256), hair=(dye('#1f1a19', 0.9), 512), brow=(dye('#1f1a19', 0.5), 128), **PACK('#e0a13a', '#4f7f8f')),
    'bia': dict(title='Bia, a pilgrim', skin=(lambda a: a, SKIN), robe=(outfit('#e9a23b', '#4a5f83', **WOMEN), 512), shoes=(lambda a: a, 256), hair=(dye('#2a1b15', 0.9), 512), brow=(dye('#1d1310', 0.5), 128), **PACK('#2f8f83', '#f0b94a')),
}
CUT = {'hair': 0.35, 'beard': 0.3, 'tache': 0.3, 'brow': 0.3}  # see-through between the strands
MATTE = {'skin': 0.72, 'eyes': 0.3, 'hair': 0.75, 'shoes': 0.6}


def slim(b, who):
    n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o0 = 20 + n + 8; A, V = j['accessors'], j['bufferViews']; views, accs, out = [], [], bytearray()

    def arr(i):
        a = A[i]
        if 'bufferView' not in a: return np.zeros((a['count'], WIDTH[a['type']]), TYPES[a['componentType']])
        v = V[a['bufferView']]
        return np.frombuffer(b, TYPES[a['componentType']], a['count'] * WIDTH[a['type']], o0 + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1)

    def view(d, target=None, stride=None):
        out.extend(b'\0' * (-len(out) % 4)); views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), **({'target': target} if target else {}), **({'byteStride': stride} if stride else {})}); out.extend(d); return len(views) - 1

    def acc(x, ct, ty, norm=False, target=34962, mm=False, stride=None):
        accs.append({'bufferView': view(x.tobytes(), target, stride), 'componentType': ct, 'type': ty, 'count': len(x), **({'normalized': True} if norm else {}), **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if mm else {})}); return len(accs) - 1

    names = [m['name'].split('.')[0] for m in j['materials']]; images, textures, materials, put = [], [], [], {}
    for i, m in enumerate(j['materials']):
        name = names[i]; want = who.get(name); pbr = {'metallicFactor': 0, 'roughnessFactor': MATTE.get(name, 0.92)}; tex = m['pbrMetallicRoughness'].get('baseColorTexture')
        if isinstance(want, str): pbr['baseColorFactor'] = [*(rgb(want) ** 2.2).round(4).tolist(), 1]
        elif tex:
            f, size = want or (lambda a: a, 256); v = V[j['images'][j['textures'][tex['index']]['source']]['bufferView']]
            p = Image.open(io.BytesIO(b[o0 + v.get('byteOffset', 0):][:v['byteLength']])).convert('RGBA'); a = f(np.asarray(p).astype(float) / 255); clear = name in CUT
            p = Image.fromarray((a * 255).round().astype('uint8'), 'RGBA'); k = size / max(p.size); p = p.resize((max(1, round(p.width * k)), max(1, round(p.height * k))), Image.LANCZOS) if k < 1 else p
            o = io.BytesIO(); p.convert('RGBA' if clear else 'RGB').save(o, 'WEBP', quality=86, method=6, alpha_quality=90)
            images.append({'name': name, 'bufferView': view(o.getvalue()), 'mimeType': 'image/webp'}); textures.append({'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}}); pbr['baseColorTexture'] = {'index': len(textures) - 1}
        put[i] = len(materials); materials.append({'name': name, 'pbrMetallicRoughness': pbr, 'doubleSided': name not in ('skin', 'shoes', 'eyes'), **({'alphaMode': 'MASK', 'alphaCutoff': CUT[name]} if name in CUT else {})})
    binds = {'aa': [], 'blink': []}; corners = 0
    for mi, m in enumerate(j['meshes']):
        keys = (m.pop('extras', None) or {}).get('targetNames', []); m.pop('weights', None)
        for p in m['primitives']:
            at = p['attributes']; P, N, J = (arr(at[k]) for k in ('POSITION', 'NORMAL', 'JOINTS_0')); G = arr(at['WEIGHTS_0']).astype(float); corners += len(P)
            n8 = np.zeros((len(N), 4), 'i1'); n8[:, :3] = np.round(N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)) * 127)
            G = G / np.maximum(G.sum(1, keepdims=True), 1e-9); g8 = np.round(G * 255).astype(int); g8[np.arange(len(g8)), g8.argmax(1)] += 255 - g8.sum(1); J = np.where(g8 > 0, J, 0)
            q = {'POSITION': acc(P.astype('<f4'), 5126, 'VEC3', mm=True), 'NORMAL': acc(n8, 5120, 'VEC3', True, stride=4), 'JOINTS_0': acc(J.astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': acc(g8.astype('u1'), 5121, 'VEC4', True)}
            if 'TEXCOORD_0' in at and 'baseColorTexture' in materials[put[p['material']]]['pbrMetallicRoughness']:
                U = arr(at['TEXCOORD_0']); q['TEXCOORD_0'] = acc(np.round(U * 65535).astype('<u2'), 5123, 'VEC2', True) if U.min() >= 0 and U.max() <= 1 else acc(U.astype('<f4'), 5126, 'VEC2')
            shapes = []
            for t in p.pop('targets', []):
                D = arr(t['POSITION']); D = np.where(np.abs(D) > 2e-4, D, 0); hit = np.flatnonzero(np.abs(D).max(1)); hit = hit if len(hit) else np.array([0])
                accs.append({'componentType': 5126, 'type': 'VEC3', 'count': len(D), 'min': D.min(0).tolist(), 'max': D.max(0).tolist(), 'sparse': {'count': len(hit), 'indices': {'bufferView': view(hit.astype('<u2').tobytes()), 'componentType': 5123}, 'values': {'bufferView': view(D[hit].astype('<f4').tobytes())}}}); shapes.append({'POSITION': len(accs) - 1})
            I = arr(p['indices']); p.update(attributes=q, indices=acc(I.astype('<u2').reshape(-1, 1), 5123, 'SCALAR', target=34963), material=put[p['material']], mode=4)
            if shapes: p['targets'] = shapes; p['extras'] = {'targetNames': keys}
        for i, k in enumerate(keys): binds[k].append({'mesh': mi, 'index': i, 'weight': 100})
    node = {x.get('name'): i for i, x in enumerate(j['nodes'])}
    for s in j['skins']: s['inverseBindMatrices'] = acc(arr(s['inverseBindMatrices']).astype('<f4'), 5126, 'MAT4', target=None)
    j.update(accessors=accs, bufferViews=views, images=images, textures=textures, materials=materials, extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization', 'VRM'], extensionsRequired=['EXT_texture_webp', 'KHR_mesh_quantization'])
    j['extensions'] = {'VRM': {'exporterVersion': 'town-sages', 'specVersion': '0.0', 'meta': {'title': who['title'], 'version': '1', 'author': 'made with MakeHuman and MPFB', 'reference': 'https://static.makehumancommunity.org/', 'allowedUserName': 'Everyone', 'violentUssageName': 'Disallow', 'sexualUssageName': 'Disallow', 'commercialUssageName': 'Allow', 'licenseName': 'CC0'},
        'humanoid': {'humanBones': [{'bone': k, 'node': node[B + v], 'useDefaultValues': True} for k, v in BONES.items() if B + v in node]}, 'firstPerson': {'firstPersonBone': node[B + 'Head'], 'lookAtTypeName': 'Bone', 'meshAnnotations': []},
        'blendShapeMaster': {'blendShapeGroups': [{'name': n, 'presetName': pre, 'binds': binds[k], 'materialValues': [], 'isBinary': False} for n, pre, k in (('A', 'a', 'aa'), ('Blink', 'blink', 'blink'))]},
        'secondaryAnimation': {'boneGroups': [], 'colliderGroups': []}, 'materialProperties': [{'name': m['name'], 'shader': 'VRM_USE_GLTFSHADER', 'renderQueue': 2000, 'floatProperties': {}, 'vectorProperties': {}, 'textureProperties': {}, 'keywordMap': {}, 'tagMap': {}} for m in materials]}}
    out.extend(b'\0' * (-len(out) % 4)); j['buffers'] = [{'byteLength': len(out)}]; J = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
    print(f'  {corners} corners, pictures', ' '.join(f"{im['name']} {views[im['bufferView']]['byteLength'] // 1000}k" for im in images))
    return b'glTF' + struct.pack('<II', 2, 28 + len(J) + len(out)) + struct.pack('<I', len(J)) + b'JSON' + J + struct.pack('<I', len(out)) + b'BIN\0' + bytes(out)


if __name__ == '__main__':
    name, src, dst = sys.argv[1:4]; made = slim(open(src, 'rb').read(), WHO[name]); open(dst, 'wb').write(made); print(f'{dst}: {len(made) / 1e6:.2f} MB')
