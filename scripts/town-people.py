#!/usr/bin/env python3
"""Makes the people of Wonderland from free VRoid characters: Alice, Jay, and the three at the Agora's table (public/live/town/*.vrm).

    python3 -I scripts/town-people.py alice Vivi.vrm public/live/town/alice.vrm
    python3 -I scripts/town-people.py jay HairSample_Male.vrm public/live/town/jay.vrm
    python3 -I scripts/town-people.py ada HairSample_Female.vrm public/live/town/ada.vrm
    python3 -I scripts/town-people.py turing Sakurada_Fumiriya.vrm public/live/town/turing.vrm
    python3 -I scripts/town-people.py babbage Sakurada_Fumiriya.vrm public/live/town/babbage.vrm

All the characters are marked CC0 inside their own files and come from https://github.com/madjin/vrm-samples. Alice is Vivi with a blue dress down to the
knee, blond hair, white stockings and dark boots. Jay is HairSample_Male with an orange hoodie, jeans and brown eyes. The AI agents at the
Agora are dressed as three pioneers of computing who died more than 70 years ago, as cartoon figures and not as portraits: Ada Lovelace (HairSample_Female
without the cat ears and the bunches, in a wine-red dress), Alan Turing (Sakurada Fumiriya in a tweed jacket) and Charles Babbage (the same with silver hair and a black
coat). The rest of what they wear is built in app/live/town/pioneers.ts: her bun, their glasses, his top hat. Each file loses the
expressions and pictures that nothing uses, gets shorter numbers and WebP pictures, and ends up around 1 MB instead of 18.
Needs numpy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image

TYPES = {5120: 'i1', 5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def opened(b):
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), 20 + n + 8


def packed(j, out):
    out.extend(b'\0' * (-len(out) % 4))
    J = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode()
    J += b' ' * (-len(J) % 4)
    return b'glTF' + struct.pack('<II', 2, 28 + len(J) + len(out)) + struct.pack('<I', len(J)) + b'JSON' + J + struct.pack('<I', len(out)) + b'BIN\0' + bytes(out)


# ── colours ──────────────────────────────────────────────────────────────────

def hsv(im):
    return np.asarray(im.convert('RGBA')).copy(), np.asarray(im.convert('RGB').convert('HSV')).astype(int).copy()


def back(a, h):
    r = np.asarray(Image.fromarray(np.clip(h, 0, 255).astype('uint8'), 'HSV').convert('RGB'))
    return Image.fromarray(np.dstack([r, a[..., 3]]), 'RGBA')


def dress(im):
    """Green turns blue, the blouse white, and the orange trims light blue."""
    a, h = hsv(im)
    H, S, V = h[..., 0], h[..., 1], h[..., 2]
    green, warm = (H > 45) & (H < 125) & (S > 45), ((H <= 45) | (H > 235)) & (S > 30)
    H[green] = 148; S[green] = (S[green] * 0.95).astype(int); V[green] = np.clip(V[green] * 1.12 + 8, 0, 255)
    cream = ((H <= 45) | (H > 235)) & (S <= 75) & (V > 170)
    S[cream] = (S[cream] * 0.18).astype(int); V[cream] = np.clip(V[cream] * 1.03, 0, 255)
    trim = warm & ~cream
    H[trim] = 148; S[trim] = (S[trim] * 0.55).astype(int); V[trim] = np.clip(V[trim] * 1.05, 0, 255)
    return back(a, h)


def boots(im, below=None):
    a, h = hsv(im)
    H, S, V = h[..., 0], h[..., 1], h[..., 2]
    m = (V < 165) & (S > 60) if below is None else np.zeros_like(H, bool)
    if below is not None:
        y = int(im.height * below); m[y:] = (V[y:] < 170) & (S[y:] > 50) & (H[y:] < 40)
    H[m] = 170; S[m] = (S[m] * 0.35).astype(int); V[m] = (V[m] * 0.55).astype(int)
    return back(a, h)


def tie(im):
    a, h = hsv(im); h[..., 0] = 150
    return back(a, h)


def stockings(p):
    """Everything under the dress becomes white cloth: stockings from the hip into the boots, a plain white slip above."""
    a = np.asarray(p.convert('RGB')).astype(float).copy(); assert a.shape[:2] == (1024, 1024)
    v = a.max(2); y, x = np.mgrid[:1024, :1024]; legs = ((x < 244) | (x > 780)) & (y >= 498) & (y <= 840) & (v > 150)
    tone = 0.86 + 0.14 * np.clip((v - 190) / 65, 0, 1); W = np.array([250, 251, 255.]); a[legs] = (W * tone[..., None])[legs]
    mid = (x >= 244) & (x <= 780) & (y >= 195) & (y < 738); a[mid] = W * 0.97
    return Image.fromarray(a.astype('uint8'))


def dyed(dark, light, low, high):
    """Cloth of another colour with the same folds: from `dark` where the picture is `low` to `light` where it is `high`."""
    def f(im):
        a = np.asarray(im.convert('RGBA')).astype(float); k = np.clip((a[..., :3].mean(2) - low) / (high - low), 0, 1)[..., None]
        return Image.fromarray(np.dstack([np.array(dark) * (1 - k) + np.array(light) * k, a[..., 3]]).astype('uint8'), 'RGBA')
    return f


def brown(im):
    a, h = hsv(im); blue = (h[..., 0] > 120) & (h[..., 0] < 200)
    h[..., 0][blue] = 18; h[..., 1][blue] = (h[..., 1][blue] * 0.8).astype(int); h[..., 2][blue] = (h[..., 2][blue] * 0.8).astype(int)
    return back(a, h)


def blond(p):
    v = p['vectorProperties']
    if 'HAIR_03' in p['name']: v['_Color'][:3] = [0.45, 0.68, 1.0]
    elif 'HAIR' in p['name'] or 'HairBack' in p['name']: v['_Color'][:3] = [1.0, 0.83, 0.46]; v['_ShadeColor'][:3] = [0.93, 0.68, 0.36]; v['_OutlineColor'][:3] = [0.55, 0.35, 0.12]
    if 'FaceBrow' in p['name']: v['_Color'][:3] = [0.9, 0.7, 0.4]; v['_ShadeColor'][:3] = [0.85, 0.62, 0.35]


def warm(p):
    v = p['vectorProperties']
    if 'Tops' in p['name']: v['_ShadeColor'][:3] = [0.96, 0.8, 0.66]
    if 'HAIR' in p['name']: v['_Color'][:3] = [1.25, 1.1, 1.05]; v['_ShadeColor'][:3] = [0.95, 0.85, 0.9]


# ── the three at the Agora ──────────────────────────────────────────────────
# Every VRoid body is laid out the same way on its picture: the arms are the two columns at the top left and right, the legs those at the bottom.

def light(a): return a[..., :3].astype(float).max(-1) / 255


def ink(a, where, colour, floor=0.55, grain=None):
    """Paints `where` in one colour, and keeps the folds of what was there."""
    v = light(a); hi = np.percentile(v[where], 95) if where.any() else 1; k = np.clip(floor + (1 - floor) * v / max(hi, 1e-3), 0, 1.1)
    if grain is not None: k = k * grain
    for i in range(3): a[..., i][where] = np.clip(colour[i] * k, 0, 255)[where]


def grid(a):
    h, w = a.shape[:2]; return np.mgrid[0:h, 0:w][1] / w, np.mgrid[0:h, 0:w][0] / h


def tweed(a):
    """A small herringbone."""
    h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; s = max(1, w // 512); zig = np.abs((x // s) % 16 - 8); return 0.93 + 0.13 * (((y // s + zig) // 2) % 2)


def dressed(cuff, sleeve=None, legs=None, grain=False):
    """Long sleeves on bare arms, with a cuff at the wrist, and stockings on bare legs."""
    def f(im):
        a = np.asarray(im.convert('RGBA')).copy(); x, y = grid(a); side = (x < 0.238) | (x > 0.762); shown = a[..., 3] > 0
        if sleeve:
            a[..., 3][side & (y < 0.488)] = 255; ink(a, side & (y < 0.488), sleeve, 0.7, tweed(a) if grain else None); ink(a, side & (y > 0.452) & (y < 0.488), cuff, 0.85)
        if legs: ink(a, shown & (side & (y > 0.5) | (y > 0.57) & (y < 0.79)), legs, 0.8)
        return Image.fromarray(a, 'RGBA')
    return f


def jacket(coat, waistcoat, open_, buttons, grain=False):
    """The school vest becomes a jacket over a waistcoat. `open_` is half the width of the opening at the chest, the waist and the hem."""
    def f(im):
        a = np.asarray(im.convert('RGBA')).copy(); x, y = grid(a); mid = np.abs(x - 0.5); g = tweed(a) if grain else None
        half = np.interp(y, [0.36, 0.5, 0.78, 1], [open_[0] * 0.8, open_[0], open_[1], open_[2]]); knit = (y > 0.365) & ~((mid < 0.075) & (y < 0.485) & (light(a) > 0.55))
        ink(a, knit & (mid <= half), waistcoat, 0.75); ink(a, knit & (mid > half), coat, 0.7, g); ink(a, (y <= 0.365) & ((x < 0.325) | (x > 0.675)), coat, 0.7, g)
        edge = knit & (np.abs(mid - half) < 0.006); a[..., :3][edge] = (a[..., :3][edge] * 0.55).astype('uint8')
        lapel = knit & (mid > half) & (mid < half + 0.05 * np.clip((0.66 - y) / 0.25, 0, 1)); a[..., :3][lapel] = np.clip(a[..., :3][lapel] * 1.22 + 6, 0, 255).astype('uint8')
        for k in range(4): a[..., :3][(np.hypot(x - 0.5, y - 0.56 - k * 0.075) < 0.009)] = buttons
        return Image.fromarray(a, 'RGBA')
    return f


def plain(colour, floor=0.6):
    def f(im): a = np.asarray(im.convert('RGBA')).copy(); ink(a, a[..., 3] > 0, colour, floor); return Image.fromarray(a, 'RGBA')
    return f


def haired(hair, shade, brow):
    def f(p):
        v = p['vectorProperties']
        if 'HAIR' in p['name'] or 'HairBack' in p['name']: v['_Color'][:3] = hair; v['_ShadeColor'][:3] = shade; v['_OutlineColor'][:3] = [c * 0.5 for c in shade]
        if any(k in p['name'] for k in ('FaceBrow', 'Eyelash', 'Eyeline')): v['_Color'][:3] = brow
    return f


def tailored(P, N, U, parts):
    """The short sleeves go, the bare arms get the thickness of a sleeve, and the jacket reaches the hips."""
    P = P.copy(); arm = np.zeros(len(P), bool); top = np.zeros(len(P), bool)
    for name, I in parts: (arm if 'Body' in name else top if 'Tops' in name else np.zeros(len(P), bool))[np.unique(I)] = True
    x, y = U[:, 0], U[:, 1]; arm &= ((x < 0.238) | (x > 0.762)) & (y < 0.488); wide = np.interp(y, [0, 0.1, 0.4, 0.452, 0.456, 0.488], [0.004, 0.018, 0.017, 0.021, 0.007, 0.007])
    P[arm] += (N * wide[:, None])[arm]
    low = top & (P[:, 1] < 1.24); t = (1.24 - P[low][:, 1]) / 0.11; P[low, 1] -= 0.1 * t; P[low, 0] *= 1 + 0.05 * t; P[low, 2] *= 1 + 0.07 * t
    return P, lambda name, I: I if 'Tops' not in name else I.reshape(-1, 3)[~(((x < 0.325) | (x > 0.675)) & (y < 0.365))[I.reshape(-1, 3)].all(1)].ravel()


MAN = dict(tailor=tailored, size={9: 512, 16: 512, 17: 8, 10: 8, 18: 1024, 19: 128, 20: 256, 21: 128, 22: 256, 23: 8, 25: 256, 26: 8, 27: 128, 28: 256, 29: 8, 4: 256, 6: 512, 7: 256, 8: 256, 15: 256, 0: 256, 13: 512, 14: 512, 11: 128, 24: 128},
           keep={0: 'fun', 3: 'joy', 10: 'blink', 23: 'a'}, still=None, hem=False)

# paint: picture number → what to do to it. size: its longest side. keep: number of a face shape → its name. still: things that must not sway by themselves
WHO = {
    'alice': dict(paint={17: dress, 18: boots, 15: lambda p: boots(p, 0.78), 26: tie}, size={11: 1024, 15: 1024, 16: 512, 17: 1024, 12: 512, 20: 512, 23: 512, 27: 8, 4: 256, 0: 256, 24: 512}, colour=blond,
                  keep={1: 'fun', 2: 'joy', 12: 'blink'}, still=('Bust', 'Sleeve', 'Skirt'), hem=True, title='Alice (Vivi, a VRoid sample character, recoloured)'),
    'ada': dict(paint={17: dyed((58, 12, 34), (158, 48, 74), 90, 245), 15: dressed((246, 236, 220), legs=(246, 240, 230)), 18: plain((92, 58, 48))},
                size={11: 512, 15: 512, 16: 8, 12: 8, 17: 1024, 18: 128, 19: 256, 20: 8, 22: 128, 23: 8, 24: 8, 0: 256, 4: 256, 5: 512, 7: 512, 8: 256, 9: 512, 10: 256, 14: 128, 6: 128, 21: 128}, colour=haired([0.62, 0.42, 0.34], [0.36, 0.22, 0.2], [0.34, 0.22, 0.2]),
                keep={1: 'fun', 2: 'joy', 12: 'blink', 29: 'a'}, still=None, hem=True, drop=(*range(6), *range(50, 66)), title='Dressed as Ada Lovelace (HairSample_Female, a VRoid sample character, recoloured)'),
    'turing': dict(MAN, paint={18: jacket((112, 118, 84), (226, 214, 186), (0.085, 0.07, 0.1), (120, 92, 60), True), 16: dressed((244, 244, 246), (112, 118, 84), grain=True), 19: plain((22, 120, 92)), 20: plain((92, 84, 74)), 21: plain((96, 62, 42))},
                   colour=haired([0.46, 0.31, 0.24], [0.26, 0.16, 0.13], [0.3, 0.2, 0.18]), title='Dressed as Alan Turing (Sakurada Fumiriya, a VRoid sample character, recoloured)'),
    'babbage': dict(MAN, paint={18: jacket((48, 46, 58), (112, 84, 206), (0.1, 0.075, 0.13), (240, 205, 110)), 16: dressed((248, 248, 250), (48, 46, 58)), 19: plain((250, 248, 250), 0.8), 20: plain((74, 72, 84)), 21: plain((40, 36, 42))},
                    colour=haired([1.0, 0.98, 1.0], [0.72, 0.7, 0.78], [0.5, 0.48, 0.54]), drop=(82,), title='Dressed as Charles Babbage (Sakurada Fumiriya, a VRoid sample character, recoloured)'),
    'jay': dict(paint={17: dyed((190, 92, 10), (255, 186, 44), 120, 238), 18: dyed((38, 52, 96), (120, 146, 206), 8, 70), 5: brown}, size={16: 8, 9: 8, 21: 8, 24: 8, 23: 256, 22: 128, 10: 128, 15: 512, 17: 1024, 18: 512, 19: 256, 20: 512, 5: 512, 7: 256, 14: 256, 6: 512, 4: 256, 0: 512, 12: 512, 13: 512, 11: 128}, colour=warm,
                keep={0: 'fun', 3: 'joy', 10: 'blink', 23: 'a'}, still=('Hood', 'HoodString'), hem=False, title='Jay (HairSample_Male, a VRoid sample character, recoloured)'),
}


def recoloured(b, who):
    j, o0 = opened(b); views = j['bufferViews']; new = {}
    raw = lambda i: b[o0 + views[i].get('byteOffset', 0):][:views[i]['byteLength']]
    for i, im in enumerate(j['images']):
        p = Image.open(io.BytesIO(raw(im['bufferView'])))
        if i in who['paint']: p = who['paint'][i](p)
        s = who['size'].get(i)
        if s and max(p.size) > s: k = s / max(p.size); p = p.resize((max(1, round(p.width * k)), max(1, round(p.height * k))), Image.LANCZOS)
        f = io.BytesIO(); clear = p.mode in ('RGBA', 'LA', 'P') and np.asarray(p.convert('RGBA'))[..., 3].min() < 255
        if clear: p.convert('RGBA').save(f, 'PNG', optimize=True)
        else: p.convert('RGB').save(f, 'JPEG', quality=88); im['mimeType'] = 'image/jpeg'
        new[im['bufferView']] = f.getvalue()
    looks = j['extensions']['VRM']['materialProperties']
    for p in looks: who['colour'](p)
    for m, p in zip(j['materials'], looks):
        if 'pbrMetallicRoughness' in m: m['pbrMetallicRoughness']['baseColorFactor'] = p['vectorProperties']['_Color']
    out = bytearray()
    for i, v in enumerate(views):
        d = new.get(i) or raw(i); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out)
    return packed(j, out)


# ── size ─────────────────────────────────────────────────────────────────────

def longer(P, I):
    """The dress reaches the knee."""
    q = P.copy(); I = np.unique(I); I = I[P[I][:, 1] < 0.77]; t = (0.77 - P[I][:, 1]) / 0.25
    q[I, 1] = 0.77 - (0.77 - P[I][:, 1]) * 1.5; q[I, 0] *= 1 + 0.1 * t; q[I, 2] *= 1 + 0.1 * t
    return q


def slim(b, who):
    j, o0 = opened(b); A, V, X = j['accessors'], j['bufferViews'], j['extensions']['VRM']; keep = list(who['keep'])
    views, accs, out = [], [], bytearray()

    def arr(i):
        a = A[i]; v = V[a['bufferView']]
        return np.frombuffer(b, TYPES[a['componentType']], a['count'] * WIDTH[a['type']], o0 + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1)

    def view(d, target=None):
        out.extend(b'\0' * (-len(out) % 4)); views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), **({'target': target} if target else {})}); out.extend(d)
        return len(views) - 1

    def acc(x, ct, ty, norm=False, target=34962, mm=False, stride=None):
        v = view(x.tobytes(), target)
        if stride: views[v]['byteStride'] = stride
        accs.append({'bufferView': v, 'componentType': ct, 'type': ty, 'count': len(x), **({'normalized': True} if norm else {}), **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if mm else {})})
        return len(accs) - 1

    for m in j['meshes']:
        ps = m['primitives'] = [p for k, p in enumerate(m['primitives']) if not (m['name'].startswith('Hair') and k in who.get('drop', ()))]; at = ps[0]['attributes']; P, N, U, J = (arr(at[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0')); G = arr(at['WEIGHTS_0']).astype(float)
        if who['hem'] and m['name'].startswith('Body'): P = longer(P.astype(float), np.concatenate([arr(p['indices']).ravel() for p in ps if 'Tops' in X['materialProperties'][p['material']]['name']]))
        cut = lambda name, I: I
        if who.get('tailor') and m['name'].startswith('Body'): P, cut = who['tailor'](P.astype(float), N, U, [(X['materialProperties'][p['material']]['name'], arr(p['indices']).ravel()) for p in ps])
        n8 = np.zeros((len(N), 4), 'i1'); n8[:, :3] = np.round(N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)) * 127)
        G = G / np.maximum(G.sum(1, keepdims=True), 1e-9); g8 = np.round(G * 255).astype(int); g8[np.arange(len(g8)), g8.argmax(1)] += 255 - g8.sum(1); J = np.where(g8 > 0, J, 0)
        a = {'POSITION': acc(P.astype('<f4'), 5126, 'VEC3', mm=True), 'NORMAL': acc(n8, 5120, 'VEC3', True, stride=4), 'JOINTS_0': acc(J.astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': acc(g8.astype('u1'), 5121, 'VEC4', True)}
        a['TEXCOORD_0'] = acc(np.round(U * 65535).astype('<u2'), 5123, 'VEC2', True) if U.min() >= 0 and U.max() <= 1 else acc(U.astype('<f4'), 5126, 'VEC2')
        shapes = None
        if ps[0].get('targets'):
            shapes = []
            for k in keep:
                D = arr(ps[0]['targets'][k]['POSITION']); hit = np.flatnonzero(np.abs(D).max(1) > 1e-6); iv = view(hit.astype('<u2').tobytes()); dv = view(D[hit].astype('<f4').tobytes())
                accs.append({'componentType': 5126, 'type': 'VEC3', 'count': len(D), 'min': D.min(0).tolist(), 'max': D.max(0).tolist(), 'sparse': {'count': len(hit), 'indices': {'bufferView': iv, 'componentType': 5123}, 'values': {'bufferView': dv}}})
                shapes.append({'POSITION': len(accs) - 1})
        new = []
        for mat in dict.fromkeys(p['material'] for p in ps):  # one piece per material
            I = np.concatenate([arr(p['indices']).ravel() for p in ps if p['material'] == mat]); I = cut(X['materialProperties'][mat]['name'], I); q = {'attributes': a, 'indices': acc(I.astype('<u2').reshape(-1, 1), 5123, 'SCALAR', target=34963), 'material': mat, 'mode': 4}
            if shapes: q['targets'] = shapes; q['extras'] = {'targetNames': list(who['keep'].values())}
            new.append(q)
        print(f"  {m['name']}: {len(P)} corners, {len(ps)} pieces -> {len(new)}"); m['primitives'] = new; m.pop('extras', None); m.pop('weights', None)
    for s in j['skins']: s['inverseBindMatrices'] = acc(arr(s['inverseBindMatrices']).astype('<f4'), 5126, 'MAT4', target=None)
    groups = X['blendShapeMaster']['blendShapeGroups'] = [g for g in X['blendShapeMaster']['blendShapeGroups'] if g['presetName'] in ('neutral', *who['keep'].values())]
    for g in groups: g['binds'] = [{**x, 'index': keep.index(x['index'])} for x in g['binds']]
    for im in j['images']:
        v = V[im['bufferView']]; p = Image.open(io.BytesIO(b[o0 + v.get('byteOffset', 0):][:v['byteLength']])); f = io.BytesIO()
        if who['hem'] and im['name'] == 'F00_002_Body_00': p = stockings(p)
        clear = p.mode in ('RGBA', 'LA', 'P') and np.asarray(p.convert('RGBA'))[..., 3].min() < 255
        p.convert('RGBA' if clear else 'RGB').save(f, 'WEBP', quality=90, method=6, alpha_quality=95); im.update(bufferView=view(f.getvalue()), mimeType='image/webp')
    for t in j['textures']: t['extensions'] = {'EXT_texture_webp': {'source': t.pop('source')}}
    X['secondaryAnimation']['boneGroups'] = [g for g in X['secondaryAnimation']['boneGroups'] if who['still'] is not None and g['comment'] not in who['still']]  # None: nothing sways
    X['meta']['title'] = who['title']
    j['accessors'] = accs; j['bufferViews'] = views; j['extensionsUsed'] = sorted(set(j['extensionsUsed']) | {'EXT_texture_webp', 'KHR_mesh_quantization'}); j['extensionsRequired'] = ['EXT_texture_webp', 'KHR_mesh_quantization']
    out.extend(b'\0' * (-len(out) % 4)); j['buffers'] = [{'byteLength': len(out)}]
    return packed(j, out)


if __name__ == '__main__':
    name, src, dst = sys.argv[1:4]
    made = slim(recoloured(open(src, 'rb').read(), WHO[name]), WHO[name])
    open(dst, 'wb').write(made); print(f'{dst}: {len(made) / 1e6:.2f} MB')
