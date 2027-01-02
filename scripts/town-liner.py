"""Model the Wonderland liner in Blender 4.5.
blender -b --factory-startup --python-exit-code 1 --python scripts/town-liner.py

The waterline is y=0, with the bow pointing along +X. The ocean shaders
trace the bow wave from x=39 and the propeller wash from x=-33.
"""
from math import cos, sin, pi
from pathlib import Path
import sys
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from town_mesh import loft, steps, lathe, disk, tube, finish, export

bpy.ops.wm.read_factory_settings(use_empty=True)
white, cream, shade = 'fffef9', 'fff2cf', 'b6d3e5'
gold, teak, honey = 'ffcd6a', 'd69662', 'ff9b46'
sky, blue, glass, steel = '89d7fb', '559add', '4477a8', '526b8a'
coral, peach = 'f26763', 'ff9682'
sides = (-1, 1)


def hull():
    # At each station the shell flares out above the water. Raise the sheer
    # at the forecastle and roll the transom in under the stern terrace.
    stations = [(-33, .15, 3.4, .85), (-32.5, 2.4, 3, .7), (-31, 4.1, 2.2, .45),
                (-29, 5.1, 1.3, .22), (-26, 5.7, .5, 0), (-23, 5.9, 0, 0),
                (17, 5.9, 0, 0), (22, 5.8, -.3, .08), (26, 5.4, -.6, .32),
                (30, 4.6, -1.3, .8), (34, 3.1, -2, 1.44), (37, 1.45, -2.8, 2.2), (39, .1, -3.6, 2.8)]
    # height, half-beam fraction, paint
    side = [(-2, .77, steel), (0, .93, blue), (1.15, .982, blue), (1.25, .986, sky),
            (1.53, .99, sky), (1.6, .99, white), (4.58, 1, white), (4.64, 1.01, gold),
            (4.99, 1.01, gold), (5.04, 1, cream), (5.54, 1, white), (5.6, .95, teak)]

    def frame(x, w, rake, rise):
        return [(x + rake * (1 - max(0, h)/5.6), h + rise * max(0, h)/5.6, s*w*r)
                for s in sides for h, r, _ in (side if s < 0 else reversed(side))]
    loft([frame(*p) for p in stations], [c for _, _, c in side + side[::-1]], across=True)
    for s in sides:
        # Portholes, beaded brass rims and a curved rail around each open deck.
        for x in range(-22, 18, 2):
            rim = [(s*h, r) for h, r in [(-.13, .56), (.02, .56), (.05, .44), (.08, .43)]]
            lathe((x, 3.1, s*5.91), rim, [teak, gold, gold, glass], 12, 'z')
        for end in [stations[:5], stations[6:]]:
            for h, color in [(.58, white), (1.14, gold)]:
                tube([(x, 5.6 + rise + h, w*.94*s) for x, w, _, rise in end], .09, color)
            for x, w, _, rise in end:
                tube([(x, y + rise, w*.94*s) for y in (5.48, 6.75)], .09, white)
        # A brass anchor badge on the bow.
        tube([(x, 3.75 + rise*.75, s*w) for x, w, _, rise in stations[7:]], .14, gold)
        for r, depth, c in [(1.38, .21, gold), (1.15, .25, blue)]:
            disk((24.4, 3.42, s*5.62), r, depth, c, 16, 'z')
        for path in [[(-.51, 0), (.51, 0)], [(0, .8), (0, -.85)], [(-.82, -.24), (-.48, -.67), (0, -.85), (.48, -.67), (.82, -.24)]]:
            tube([(24.4+dx, 3.42+dy, s*5.78) for dx, dy in path], .135, cream)


def oval(a, b, y, w, z=0):
    """A deck outline with semicircular ends, straight sides from a to b."""
    return [(x + w*cos(t), y, z + w*sin(t)) for x, start in [(b, -pi/2), (a, pi/2)]
            for t in steps(10, start, start+pi)]


def decks():
    # Continuous curved glazing, set back under the overhang of each terrace.
    for i, (a, b, w) in enumerate([(-24, 17, 4.7), (-20, 15, 4.5), (-15, 12, 4.1)]):
        y = 5.58 + i*3
        shell = [(0, 0, shade), (.44, 0, white), (.55, 0, white), (.62, .02, glass),
                 (1.96, .02, blue), (2.25, .02, glass), (2.32, 0, white), (2.61, 0, shade),
                 (2.68, .63, white), (2.96, .63, white), (3, .5, cream)]
        loft([oval(a, b, y+h, w+lip) for h, lip, _ in shell], [c for _, _, c in shell])
        for s in sides:
            for x in steps(round((b-a)/2.68), a, b):
                tube([(x, y+h, s*(w+.03)) for h in (.5, 2.42)], .13, white, 5)
            if i:
                tube([(a-1, y+1, s*(w+.77)), (b+1, y+1, s*(w+.77))], .086, cream)
                for x in steps(10, a-1, b+1):
                    tube([(x, y, s*(w+.77)), (x, y+1, s*(w+.77))], .064, white, 4)
    # Forward observation bridge with swept windows and an overhanging visor.
    tiers = [(14.44, 3.95, shade), (15.16, 4.48, white), (15.24, 4.5, glass),
             (16.55, 5, sky), (16.65, 5.36, cream), (17, 5.36, white), (17.2, 4.95, gold)]
    loft([oval(7, 12, y, w) for y, w, _ in tiers], [c for _, _, c in tiers])
    for t in steps(12, -pi/2, pi/2):
        tube([(12+w*cos(t), y, w*sin(t)) for y, w in [(15.17, 4.5), (16.62, 5.05)]], .086, white)
    # Aft glass conservatory.
    lathe((-15, 14.5, 0), [(0, 3.2), (.44, 3.3), (.55, 3.25), (1.57, 2.9), (2.58, 1.92),
                            (3, .9), (3.1, .22)], [white, gold, glass, blue, sky, white, gold], 20)
    for t in steps(12)[:-1]:
        tube([(-15+r*cos(t), 14.5+h, r*sin(t)) for h, r in [(.5, 3.28), (1.57, 2.94), (2.58, 1.96), (3.1, .48)]], .082, cream)


def tenders():
    for s in sides:
        for x in [-17, -9.4, -1.8, 5.8, 13.4]:
            for k in sides:
                tube([(x+2*k, y, s*z) for y, z in [(8.3, 4.8), (8.75, 5.95), (8.55, 6.16), (7.13, 6.16)]],
                     .105, steel)
            boat = [(5.95, 1.4, .28, teak), (6.34, 2.1, .74, honey), (7.05, 2.4, .94, honey),
                    (7.23, 2.38, .91, cream), (7.42, 1.84, .76, white), (7.89, 1.71, .64, peach)]
            loft([oval(x-d, x+d, y, w, s*6) for y, d, w, _ in boat], [c for _, _, _, c in boat])


def funnels():
    for x in (-7.2, 1.2):
        def section(y, w):
            return [(x + w*cos(t) - .24*y, 14.5+y, .83*w*sin(t)) for t in steps(24)[:-1]]
        rings = [(0, 3.11, steel), (.58, 2.86, white), (.8, 2.64, coral), (5.13, 2.32, coral),
                 (5.23, 2.33, cream), (5.75, 2.32, white), (5.85, 2.46, steel), (6.86, 2.48, steel),
                 (6.99, 2.39, gold), (6.99, 1.94, steel), (6.52, 1.9, steel)]
        loft([section(y, w) for y, w, _ in rings], [c for _, _, c in rings])
        # The same long-eared crest is legible on both sides of each funnel.
        for s in sides:
            disk((x-.63, 16.8, s*2.08), .94, .18, white, 16, 'z')
            for k in sides:
                tube([(x-.63+k*d, y, s*z) for d, y, z in [(.32, 17.36, 2.09), (.5, 18.2, 2.02), (.62, 18.88, 1.98)]],
                     [.24, .36, .16], white, 8)


def rigging():
    # Two stays with a shallow sag and individual pennants.
    for x, base, top, end, y, count in [(11, 17.1, 25.9, 36.7, 8, 13), (-21, 11.4, 20.5, -32, 6.4, 7)]:
        tube([(x, base, 0), (x, top, 0)], [.26, .15], steel, 8)
        disk((x, top, 0), .32, .42, gold, 10)
        tube([(x-2.4, top-3.25, 0), (x+2.4, top-3.25, 0)], .13, cream)
        def stay(t):
            return (x + (end-x)*t, top - .6 + (y-top+.6)*t - 5.4*t*(1-t), 0)
        tube([stay(t) for t in steps(count, 0, 1)], .064, steel, 4)
        for i in range(1, count):
            a, b = stay((i-.38)/count), stay((i+.38)/count)
            cx, cy, _ = stay(i/count)
            loft([[(a[0], a[1], z), (b[0], b[1], z), (cx-.32, cy-1.8, z+.3)]
                  for z in (-.04, .04)], [coral, gold, blue, white][i % 4])
    # Ripple in the ensign, broad enough to read from shore.
    loft([[(11-t*4.8, 25.52-.33*t + h, .56*sin(t*7)+z)
           for h, z in [(0, -.05), (0, .05), (-2.18, .05), (-2.18, -.05)]]
          for t in steps(12, 0, 1)], coral)


hull()
decks()
tenders()
funnels()
rigging()
finish('Liner')
export('wonderland-liner.glb')
