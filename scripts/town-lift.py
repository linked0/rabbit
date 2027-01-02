"""Build the Rabbit Hill railway in Blender 4.5 with no external assets.
blender -b --factory-startup --python-exit-code 1 --python scripts/town-lift.py

Each assembly exports as one vertex-painted draw. Coordinates here are in
Wonderland metres (Y up, Z towards the square). The gate datum is deck height.
"""
from math import cos, sin, pi, tau
from pathlib import Path
import sys
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from town_mesh import loft, steps, lathe, disk, tube, finish, export

bpy.ops.wm.read_factory_settings(use_empty=True)
coral, rose, brick, peach = 'fa857a', 'e46e69', 'c15c61', 'ffac92'
gold, brass, glint, bronze = 'ffd088', 'e8a45c', 'ffedb8', 'bb835b'
azure, sea, blue, night = '76b9e0', 'a2dbf3', '598fbe', '506f93'
ivory, cream, lamp, iron = 'fff6dd', 'f3ce99', 'ffe7a1', '7f94a7'
sides = (-1, 1)


def station():
    # Two pierced, fluted standards topped by copper cupolas.
    for s in sides:
        x = s*3.06
        lathe((x, 0, 0), [(-1.35, .66), (.14, .66), (.25, .55), (.57, .5)], [bronze, cream, ivory, cream], 8)
        disk((x, .55, 0), .59, .18, blue, 8)
        lathe((x, 0, 0), [(.63, .46), (.91, .39), (1.06, .31), (3.77, .3), (4.2, .48), (5.05, .46)],
              [brick, rose, coral, coral, peach, rose])
        for a in steps(8)[:-1]:
            tx, tz = x+.309*cos(a), .309*sin(a)
            tube([(tx, 1, tz), (tx, 3.84, tz)], .025, gold, 5)
        for h, r, w, c in [(.67, .49, .1, gold), (1, .4, .12, brass), (1.15, .355, .08, glint),
                            (3.76, .38, .14, gold), (3.94, .425, .14, blue), (4.26, .54, .1, glint),
                            (4.72, .59, .25, coral), (4.92, .64, .16, gold), (5.65, .61, .19, night)]:
            disk((x, h, 0), r, w, c, 12)
        lathe((x, 0, 0), [(4.95, .46), (5.64, .46)], lamp, 12)
        for a in steps(8)[:-1]:
            tx, tz = x+.47*cos(a), .47*sin(a)
            tube([(tx, 4.94, tz), (tx, 5.7, tz)], .045, blue)
        lathe((x, 0, 0), [(5.73, .74), (5.81, .74), (5.95, .53), (6.26, .28), (6.87, .045)],
              [brass, gold, azure, sea, blue], 12)
        disk((x, 6.85, 0), .1, .18, gold, 8)
        # Pendant lanterns under a curved arm.
        lx = x+s*.98
        tube([(x, 4.54, 0), (x+.55*s, 4.54, 0), (lx, 4.79, 0), (lx+.14*s, 4.7, 0)], .09, night)
        lathe((lx, 0, 0), [(3.34, .05), (3.5, .23), (4, .32), (4.08, .36), (4.3, .09), (4.77, .04)],
              [gold, night, night, blue, azure, brass], 8)
        lathe((lx, 0, 0), [(3.53, .245), (3.95, .335)], [gold, ivory], 8)

    # Barrel vault with raised standing seams. Clip the arch short of the pylons.
    for low, high, depth, z, color in [(0, .73, 1.32, 0, coral), (-.12, .045, 1.47, 0, gold),
                                       (.55, .74, 1.56, 0, night), (.74, .85, 1.86, 0, gold)]:
        loft([[(x, 5.88 - .157*x*x + dy, z + k*depth/2) for k, dy in
               [(-1, low), (1, low), (1, high), (-1, high)]] for x in steps(32, -3.12, 3.12)], color)
    for i in range(-10, 11):
        x = i*.3
        loft([[(u, 6.74 - .157*u*u + h, z) for z, h in
               [(-1, 0), (-.92, .105), (0, .16), (.92, .105), (1, 0)]]
              for u in (x-.158, x+.158)], azure if i % 2 else sea)
    for s in sides:
        # Double-sided scallop medallion and curling brass tendrils.
        for z, r, d, c in [(.88, 1.16, .26, brass), (1.02, 1.09, .11, glint), (1.08, 1, .09, night)]:
            disk((0, 6.12, s*z), r, d, c, 40, 'z')
        for i in range(-5, 6):
            a = i*.22
            shell = [(sin(a)*t, 5.66+cos(a)*t, s*(1.13+.08*sin(pi*t/1.27))) for t in (.06, .6, 1.01, 1.2-.015*abs(i), 1.26-.015*abs(i))]
            tube(shell, [.019, .064, .11, .102, .03], [brass, gold, 'ffd570', glint, gold], 8)
        disk((0, 5.68, s*1.2), .154, .1, gold, 14, 'z')
        for k in sides:
            tube([(k*(2.17 + (.55-.05*t)*cos(t)), 4.02 + (.55-.05*t)*sin(t), s*.21)
                  for t in steps(25, -1, 7)], .068, brass)
            tube([(k*2.95, 2.46, s*.21), (k*2.6, 3.46, s*.21), (k*1.64, 4.48, s*.21),
                  (k*.35, 5.03, s*.21), (0, 5.08, s*.21)], [.11, .12, .086, .065, .06], gold)
            tube([(k*(2.98-2.5*t), 3.08+2.79*t**.65, s*.21) for t in steps(12, 0, 1)], .135, blue)
            for x in (1.35, 1.85, 2.35):
                disk((k*x, 6.16-.157*x*x, s*.69), .083, .12, glint, 8, 'z')
    finish('Station')


def deck():
    # An open observation car. Keep the central lane and both boarding gaps clear.
    lathe((0, 0, 0), [(-.52, .69), (-.39, 1.7), (-.3, 2.16), (-.16, 2.31), (.01, 2.31)],
          [night, blue, brass, coral, peach], 56)
    for y, r, h, c in [(-.185, 2.34, .07, brass), (-.04, 2.36, .08, gold), (.036, 2.27, .065, blue),
                       (.066, 1.95, .018, gold), (.078, 1.86, .016, night), (.089, 1.76, .012, ivory)]:
        disk((0, y, 0), r, h, c, 56)
    # Two-tone marquetry compass and little brass studs.
    def radial(a, r, y):
        return (sin(a)*r, y, cos(a)*r)
    for i in range(16):
        a = i*tau/16
        for k in sides:
            size = 1.63 if not i % 2 else 1.04
            c = (azure if k == 1 else blue) if not i % 2 else (gold if k == 1 else brass)
            loft([[radial(a, .14, y), radial(a+k*.194, .64, y), radial(a, size, y)] for y in [.094, .101]], c)
        disk(radial(a, 2.03, .072), .047, .022, glint, 8)
    disk((0, .104, 0), .32, .016, gold, 24)
    disk((0, .113, 0), .25, .012, sea, 24)
    for k in sides:
        # Rolled metal rails and a curved body, in profile from the floor up.
        def car(a, r, y):
            return radial(k*a, r, y)
        for profile, color in [
            ([(2.02, 0), (2.32, -.03), (2.27, .25), (2.21, .57), (2.16, .72), (2.03, .72)],
             [rose, coral, peach, coral, rose, brick]),
            ([(2, .68), (2.22, .68), (2.22, .78), (1.99, .78)], gold),
            ([(2, 1.63), (2.2, 1.63), (2.2, 1.77), (2, 1.77)], rose),
            ([(1.97, 1.76), (2.23, 1.76), (2.23, 1.82), (2.19, 1.86), (2, 1.86), (1.97, 1.82)],
             [brass, gold, glint, gold, gold, brass]),
        ]:
            loft([[car(a, r, y) for r, y in profile] for a in steps(30, .58, pi-.58)], color, across=True)
        for j, a in enumerate(steps(6, .58, pi-.58)):
            p = car(a, 2.1, 0)
            lathe(p, [(.06, .15), (.7, .116), (.84, .09), (.92, .056), (1.45, .056), (1.57, .083), (1.79, .092)],
                  [brick, rose, glint, brass, gold, glint, brass], 8)
            if j in (0, 6):
                lathe(p, [(1.82, .13), (1.94, .085), (2.1, .15), (2.22, .11), (2.32, .022)],
                      [brass, bronze, gold, glint, gold], 12)
            if j != 6:
                da = (pi-1.16)/6
                tube([car(a+da*t, 2.11, 1.25+.32*cos(t*tau)) for t in steps(10, 0, 1)], .033, gold, 5)
                for r, c in [(2.3, glint), (2.009, gold)]:
                    loft([[car(a+da*t, r+dr, h) for t, h in [(.13, .39), (.5, .19), (.87, .39), (.5, .59)]]
                          for dr in (-.04, .04)], c)
        # Forked suspension yoke, with articulated rollers mounted at cable height.
        x = k*2.32
        for side in sides:
            tube([(k*1.91, .27, side*1.13), (k*2.1, 1.6, side*.83), (x, 2.3, side*.54), (x, 2.8, 0)],
                 [.112, .099, .088, .12], [brick, coral, peach, rose], 8)
        lathe((x, 0, 0), [(.05, .21), (.85, .135), (2.55, .114), (2.72, .18), (2.99, .155), (3.36, .125)],
              [rose, coral, peach, brass, gold, night], 12)
        disk((x, 3.3, 0), .19, .25, brass, 12, 'x')
    finish('Car')
    # Separate pivot at the suspension pin, so both rollers follow the cable.
    for k in sides:
        x = k*2.32
        for z in (-.43, .43):
            tube([(x, 0, 0), (x, .02, z), (x, .28, z), (k*2.64, .28, z)], .085, iron, 8)
            disk((x, .28, z), .113, .29, gold, 10, 'x')
    finish('Yoke')


def roller():
    lathe((0, 0, 0), [(-.145, .32), (-.1, .32), (-.07, .24), (.07, .24), (.1, .32), (.145, .32)],
          [blue, iron, night, night, iron, blue], 20, 'x')
    for k in sides:
        disk((k*.15, 0, 0), .25, .04, brass, 16, 'x')
        disk((k*.17, 0, 0), .19, .04, night, 16, 'x')
        for a in steps(6)[:-1]:
            tube([(k*.2, 0, 0), (k*.2, .21*cos(a), .21*sin(a))], .026, gold, 6)
        disk((k*.21, 0, 0), .092, .12, gold, 8, 'x')
    finish('Roller')


station()
deck()
roller()
export('rabbit-hill.glb')
