import math, random, base64, pathlib
R = random.Random(7); W, H = 1600, 1200
INK = '#33261a'; PAPER = '#efe3c4'
o = []
def f(v): return f'{v:.1f}'
def jit(p, a): return (p[0] + R.uniform(-a, a), p[1] + R.uniform(-a, a))
def dens(pts, step=16, amp=1.3, closed=False):
    if closed: pts = pts + [pts[0]]
    out = []
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x2 - x1, y2 - y1) / step))
        for i in range(n): out.append(jit((x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n), amp))
    out.append(jit(pts[-1], amp)); return out
def curve(pts, closed=False):
    if closed:
        d = f'M{f((pts[0][0]+pts[-1][0])/2)} {f((pts[0][1]+pts[-1][1])/2)}'
        for i, p in enumerate(pts):
            q = pts[(i + 1) % len(pts)]; d += f' Q{f(p[0])} {f(p[1])} {f((p[0]+q[0])/2)} {f((p[1]+q[1])/2)}'
        return d + 'Z'
    d = f'M{f(pts[0][0])} {f(pts[0][1])}'
    for p, q in zip(pts[1:], pts[2:]): d += f' Q{f(p[0])} {f(p[1])} {f((p[0]+q[0])/2)} {f((p[1]+q[1])/2)}'
    return d + f' L{f(pts[-1][0])} {f(pts[-1][1])}'
def path(d, fill='none', sw=1.6, col=INK, op=1, extra=''):
    o.append(f'<path d="{d}" fill="{fill}" stroke="{col}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" opacity="{op}" {extra}/>')
def line(pts, sw=1.6, col=INK, op=1, amp=1.0, step=18, twice=False):
    path(curve(dens(pts, step, amp)), sw=sw, col=col, op=op)
    if twice: path(curve(dens(pts, step, amp * 1.6)), sw=sw * .45, col=col, op=op * .6)
def poly(pts, fill, sw=1.7, amp=1.0, col=INK):
    d = 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in dens(pts, 14, amp, True)) + 'Z'
    path(d, fill=fill, sw=sw, col=col)
def wash(pts, fill, op=.5, amp=6):
    path(curve(dens(pts, 40, amp, True), True), fill=fill, sw=0, col='none', op=op)
def blob(cx, cy, rx, ry, n=14, k=.12):
    return [(cx + math.cos(a) * rx * R.uniform(1-k, 1+k), cy + math.sin(a) * ry * R.uniform(1-k, 1+k)) for a in [i / n * math.tau for i in range(n)]]
def text(x, y, s, size=30, rot=0, anchor='middle', font='Caveat', col=INK, halo=True):
    h = f'stroke="{PAPER}" stroke-width="7" paint-order="stroke"' if halo else ''
    o.append(f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" fill="{col}" text-anchor="{anchor}" transform="rotate({rot} {x} {y})" {h}>{s}</text>')

# ---------- terreno ----------
coast = [(1270, -20), (1240, 90), (1282, 190), (1250, 300), (1205, 400), (1232, 500), (1215, 590), (1190, 660), (1228, 760), (1272, 850), (1240, 960), (1285, 1070), (1260, 1220)]
def coast_x(y):
    for (x1, y1), (x2, y2) in zip(coast, coast[1:]):
        if y1 <= y <= y2: return x1 + (x2 - x1) * (y - y1) / (y2 - y1)
    return 1260
wash(coast + [(1640, 1220), (1640, -20)], '#7f9e9c', .55, 3)
line(coast, 2.6, amp=2.5, step=12)
for i, off in enumerate((12, 27, 47)):
    for seg in range(0, len(coast) - 1):
        if R.random() < .85 - i * .18:
            a, b = coast[seg], coast[seg + 1]
            line([(a[0] + off, a[1] + 8), ((a[0] + b[0]) / 2 + off + R.uniform(-5, 5), (a[1] + b[1]) / 2), (b[0] + off, b[1] - 8)], 1.1 - i * .2, op=.65 - i * .12)
for _ in range(90):
    x, y = R.uniform(1300, 1575), R.uniform(30, 1170)
    if x > coast_x(y) + 60:
        w = R.uniform(10, 24); path(f'M{f(x)} {f(y)} q{f(w/2)} -7 {f(w)} 0 q{f(w/2)} 7 {f(w)} 0', sw=1.1, op=.55)
for _ in range(260):   # pedrinhas e areia na margem
    y = R.uniform(0, 1200); x = coast_x(y) - R.uniform(4, 26)
    o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(R.uniform(.7,1.7))}" fill="{INK}" opacity=".45"/>')

wall = [(1190, 232), (1050, 236), (940, 175), (810, 190), (700, 140), (560, 185), (420, 250), (330, 370), (322, 500), (318, 640), (330, 770), (415, 890), (560, 935), (700, 990), (840, 950), (960, 985), (1100, 915), (1222, 905)]
wash(wall + [(1240, 700), (1205, 450)], '#d9c48e', .45, 4)
yard = blob(770, 590, 190, 135, 18, .16); wash(yard, '#c4a46b', .45)
for _ in range(1500):   # capim
    x, y = R.uniform(30, 1220), R.uniform(30, 1170)
    if x < coast_x(y) - 30:
        path(f'M{f(x-4)} {f(y-5)} L{f(x)} {f(y)} L{f(x+1)} {f(y-8)} M{f(x)} {f(y)} L{f(x+5)} {f(y-5)}', sw=.8, op=.3)

# ---------- caminhos ----------
def road(pts, w):
    d = curve(dens(pts, 30, 3))
    path(d, sw=w + 3.4, col=INK, op=.75); path(d, sw=w, col='#e6d3a4')
    for p in dens(pts, 24, w * .3): o.append(f'<circle cx="{f(p[0])}" cy="{f(p[1])}" r="1.2" fill="{INK}" opacity=".35"/>')
road([(-20, 672), (90, 655), (210, 668), (320, 638), (450, 630), (580, 605), (700, 600), (820, 585), (960, 578), (1100, 575), (1225, 565)], 22)
road([(690, 600), (660, 500), (600, 420), (575, 340)], 11); road([(660, 500), (760, 420), (850, 340), (880, 285)], 11)
road([(720, 605), (690, 710), (610, 770), (560, 840)], 11); road([(720, 605), (830, 690), (900, 770), (905, 850)], 11)
road([(450, 630), (430, 720), (445, 790)], 9)

things = []   # (base_y, func) para sobrepor do fundo para a frente
def add(y, fn): things.append((y, fn))

def tree(x, y, r):
    def d():
        path(f'M{f(x+r*.2)} {f(y+r*.75)} q{f(r*.9)} {f(r*.1)} {f(r*1.2)} {f(-r*.15)}', sw=r*.28, op=.18)
        line([(x - 2, y + r * .4), (x - 3, y + r * 1.05)], 2); line([(x + 3, y + r * .4), (x + 4, y + r * 1.05)], 2)
        n = 11; pts = blob(x, y, r, r * .92, n, .1)
        dd = f'M{f(pts[0][0])} {f(pts[0][1])}'
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]; mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            dd += f' Q{f(x+(mx-x)*1.32)} {f(y+(my-y)*1.32)} {f(b[0])} {f(b[1])}'
        path(dd, fill=R.choice(['#a7ab6e', '#959e63', '#b3ae72', '#8b965f']), sw=1.6)
        for k in range(7):
            a = R.uniform(-.2, 1.9); rr = R.uniform(.35, .8) * r; px, py = x + math.cos(a) * rr, y + math.sin(a) * rr
            path(f'M{f(px)} {f(py)} q{f(r*.14)} {f(r*.16)} {f(r*.32)} {f(r*.02)}', sw=1, op=.7)
    add(y + r, d)
def inside(p, poly_):
    x, y = p; c = False
    for (x1, y1), (x2, y2) in zip(poly_, poly_[1:] + poly_[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
area = wall + [(1300, 905), (1300, 232)]
placed = []
for _ in range(5000):
    x, y = R.uniform(-10, 1225), R.uniform(-5, 1195); r = R.uniform(17, 31)
    if x > coast_x(y) - 55 or inside((x, y), area) or any(inside((x + dx, y + dy), area) for dx in (-48, 0, 48) for dy in (-48, 0, 58)): continue
    if x < 330 and 600 < y < 720: continue
    if x < 360 and y < 130: continue          # título
    if x < 290 and y > 1040: continue         # rosa dos ventos
    if any(math.hypot(x - a, y - b) < (r + c) * .78 for a, b, c in placed): continue
    placed.append((x, y, r)); tree(x, y, r)
for x, y, r in [(400, 340, 20), (1120, 290, 24), (1150, 330, 18), (380, 560, 17), (1000, 915, 20), (470, 270, 21), (1150, 850, 19)]: tree(x, y, r)

def house(x, y, w, h, roof, wallc, kind='wood', ridge=.5, door=.62):
    def d():
        rh = h * .9
        path(curve(dens(blob(x + w*.62, y + 2, w*.62, 13, 10), 20, 2), True), fill=INK, sw=0, col='none', op=.16)
        poly([(x, y - h), (x + w, y - h), (x + w, y), (x, y)], wallc)
        if kind == 'brick':
            for i in range(1, int(h // 9) + 1):
                yy = y - h + i * 9
                if yy < y - 2:
                    line([(x + 3, yy), (x + w - 3, yy)], .7, op=.55)
                    xx = x + (8 if i % 2 else 18)
                    while xx < x + w - 6: line([(xx, yy - 9), (xx, yy)], .6, op=.5, amp=.3); xx += 20
        else:
            xx = x + 9
            while xx < x + w - 4: line([(xx, y - h + 3), (xx + R.uniform(-1, 1), y - 2)], .8, op=.6, amp=.6); xx += R.uniform(8, 12)
        dx = x + w * door; poly([(dx, y), (dx, y - h*.72), (dx + 19, y - h*.72), (dx + 19, y)], '#6b4a2f', 1.5)
        for wx in ([x + w*.14, x + w*.34] if w > 90 else [x + w*.18]):
            poly([(wx, y - h*.68), (wx + 17, y - h*.68), (wx + 17, y - h*.3), (wx, y - h*.3)], '#4a4034', 1.4)
            line([(wx + 8.5, y - h*.68), (wx + 8.5, y - h*.3)], .9, PAPER); line([(wx, y - h*.49), (wx + 17, y - h*.49)], .9, PAPER)
        top = [(x - 10, y - h), (x + w*.14, y - h - rh), (x + w*.86, y - h - rh), (x + w + 10, y - h)]
        poly(top, roof, 2)
        if kind == 'brick':
            for row in range(1, 6):
                t = row / 6; yy = y - h - rh * (1 - t); l = x + w*.14 - (w*.14 + 10) * t; rr = x + w*.86 + (w*.14 + 10) * t
                xx = l + 4
                while xx < rr - 9: path(f'M{f(xx)} {f(yy)} q5 6 10 0', sw=1, op=.65); xx += 10.5
        else:
            n = int(w // 11)
            for i in range(1, n):
                t = i / n
                line([(x + w*.14 + w*.72*t, y - h - rh + 3), (x - 10 + (w + 20)*t, y - h - 3)], .9, op=.6, amp=.8)
            if R.random() < .7: poly([(x + w*.3, y - h - rh*.55), (x + w*.5, y - h - rh*.58), (x + w*.49, y - h - rh*.22), (x + w*.28, y - h - rh*.2)], '#a9927a', 1.2)
        line([(x + w*.14, y - h - rh), (x + w*.86, y - h - rh)], 3)
        for k in range(9): line([(x + w*.8 + k*3.2, y - h - rh*.8 + k*5), (x + w*.86 + k*3.2, y - h - rh*.66 + k*5)], .8, op=.5)
        if kind == 'brick':
            poly([(x + w*.68, y - h - rh + 8), (x + w*.68, y - h - rh - 24), (x + w*.78, y - h - rh - 24), (x + w*.78, y - h - rh + 8)], '#a5654a')
            path(f'M{f(x+w*.73)} {f(y-h-rh-30)} c-14 -12 12 -18 0 -30 c-12 -12 14 -18 4 -30', sw=1.4, op=.55)
    add(y, d)
house(905, 565, 190, 62, '#b96a4a', '#cf9a75', 'brick', door=.56)
house(515, 345, 104, 44, '#b39a6c', '#c9a878'); house(840, 285, 110, 46, '#98938a', '#bd9a6c')
house(470, 545, 100, 44, '#a08466', '#c2a070', door=.55); house(500, 870, 112, 46, '#9a958b', '#c7a373')
house(870, 890, 106, 44, '#b5a06d', '#bf9c6d', door=.2)

# cozinha do gerador, ao lado da casa de alvenaria
house(1105, 540, 58, 34, '#8b857b', '#a89478', door=.5)
def gerador():
    poly([(1112, 476), (1154, 476), (1154, 450), (1112, 450)], '#7d8a5a', 1.8)
    for i in range(4): line([(1118 + i*9, 455), (1118 + i*9, 470)], 1)
    for k, bx in enumerate((1166, 1184)):
        poly([(bx, 482), (bx + 15, 482), (bx + 15, 458), (bx, 458)], '#8a5b3c', 1.5); line([(bx, 466), (bx + 15, 466)], 1); line([(bx, 474), (bx + 15, 474)], 1)
    line([(1112, 462), (1095, 470), (1096, 520), (1106, 530)], 1.3)
add(483, gerador)

# paliçada
def stake(x, y, hh, ww=9):
    def d():
        poly([(x - ww/2, y), (x - ww/2 + R.uniform(-1,1), y - hh), (x + R.uniform(-1,1), y - hh - 9), (x + ww/2, y - hh), (x + ww/2, y)], R.choice(['#b08a5c', '#a37d52', '#bb9769']), 1.4, .5)
        line([(x + 1.5, y - hh + 4), (x + 2, y - 4)], .7, op=.6, amp=.5)
    add(y, d)
def palisade(pts):
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        n = int(math.hypot(x2 - x1, y2 - y1) / 8.6)
        for i in range(n):
            x, y = x1 + (x2 - x1)*i/n, y1 + (y2 - y1)*i/n
            if 300 < x < 345 and 590 < y < 685: continue
            stake(x + R.uniform(-1.3, 1.3), y + R.uniform(-2, 2), R.uniform(24, 33))
palisade(wall)
def portao():
    for y in (590, 692):
        for x in (306, 334):
            poly([(x - 4, y), (x - 4, y - 78), (x + 4, y - 78), (x + 4, y)], '#8d6a45', 1.6)
        poly([(298, y - 78), (342, y - 78), (342, y - 90), (298, y - 90)], '#b08a5c'); poly([(296, y - 90), (320, y - 116), (344, y - 90)], '#98938a')
    poly([(316, 592), (268, 572), (266, 612), (314, 636)], '#a37d52')
    for k in range(4): line([(311 - k*11, 597 - k*5), (309 - k*11, 630 - k*6)], .9)
add(692, portao)

# poço, fogueira, gente
def poco():
    o.append(f'<ellipse cx="715" cy="545" rx="30" ry="15" fill="#b9ad97" stroke="{INK}" stroke-width="2"/>')
    o.append('<ellipse cx="715" cy="543" rx="19" ry="8" fill="#3f4d4c"/>')
    for k in range(9): a = k / 9 * math.tau; line([(715 + math.cos(a)*20, 545 + math.sin(a)*9), (715 + math.cos(a)*29, 545 + math.sin(a)*14)], 1)
    line([(690, 543), (692, 492)], 3); line([(740, 543), (738, 492)], 3); poly([(682, 494), (715, 470), (748, 494)], '#a08466'); line([(715, 494), (715, 530)], 1)
add(560, poco)
def fogo():
    for k in range(10): a = k/10*math.tau; poly(blob(805 + math.cos(a)*24, 645 + math.sin(a)*11, 7, 5, 6), '#b9ad97', 1.2)
    path('M793 645 C786 626 800 622 799 607 C812 618 806 626 813 629 C816 622 815 618 817 613 C826 628 824 640 812 647 Z', fill='#d98a3d', sw=1.6)
    path('M802 645 C798 636 806 632 806 625 C813 633 813 640 809 646 Z', fill='#efc45c', sw=1)
    for bx, by, a in ((755, 655, -18), (850, 660, 20), (800, 688, 2)):
        o.append(f'<g transform="rotate({a} {bx} {by})">'); poly([(bx-26, by-5), (bx+26, by-5), (bx+26, by+6), (bx-26, by+6)], '#a37d52', 1.5); o.append('</g>')
add(660, fogo)
def person(x, y):
    def d():
        o.append(f'<circle cx="{x}" cy="{y-27}" r="5.5" fill="{PAPER}" stroke="{INK}" stroke-width="1.6"/>')
        poly([(x-6, y-9), (x-4, y-21), (x+4, y-21), (x+6, y-9)], R.choice(['#8a5b3c', '#6f7d5a', '#7a6a86', '#a0524a']), 1.4, .5)
        line([(x-3, y-9), (x-4, y)], 1.6, amp=.3); line([(x+3, y-9), (x+5, y)], 1.6, amp=.3)
    add(y, d)
for p in [(762, 648), (852, 652), (1020, 600), (690, 572), (385, 648), (640, 790), (1175, 610), (598, 420), (962, 760), (1240, 556)]: person(*p)

# roças e horta
def field(cx, cy, w, h, label_plants):
    pts = [(cx-w/2, cy-h/2), (cx+w/2, cy-h/2-R.uniform(-10,10)), (cx+w/2+8, cy+h/2), (cx-w/2-6, cy+h/2+R.uniform(-8,8))]
    wash(pts, '#a47d4d', .55, 4); poly(pts, 'none', 1.5, 2)
    yy = cy - h/2 + 14
    while yy < cy + h/2 - 6:
        line([(cx-w/2+8, yy), (cx+w/2-6, yy+R.uniform(-3,3))], 1, op=.55)
        xx = cx - w/2 + 16
        while xx < cx + w/2 - 10:
            if label_plants == 'milho': path(f'M{f(xx)} {f(yy)} v-12 m0 4 q-6 -6 -8 0 m8 -3 q6 -6 8 0', sw=1.2, col='#4d5a2a')
            else: o.append(f'<circle cx="{f(xx)}" cy="{f(yy-4)}" r="{f(R.uniform(3,5.2))}" fill="#8f9a55" stroke="{INK}" stroke-width=".9"/>')
            xx += R.uniform(13, 18)
        yy += 21
field(435, 430, 140, 105, 'milho'); field(1005, 345, 175, 105, 'folha'); field(740, 270, 100, 80, 'folha')
field(740, 850, 125, 100, 'milho'); field(1085, 778, 150, 105, 'folha')

# curral
def cerca(pts):
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(b[0]-a[0], b[1]-a[1]) / 28))
        for i in range(n + 1):
            x, y = a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n
            line([(x, y), (x, y-22)], 3, amp=.5)
        for dy in (8, 17): line([(a[0], a[1]-dy), (b[0], b[1]-dy)], 1.5)
def horse(x, y, flip, coat):
    g = f'translate({x} {y}) scale({flip} 1)'
    o.append(f'<g transform="{g}">')
    path('M-30 -30 C-22 -42 6 -36 18 -40 C24 -54 30 -62 38 -64 L40 -70 L44 -63 C52 -58 58 -48 60 -44 C56 -40 52 -42 46 -46 C40 -44 38 -34 34 -26 C30 -18 24 -16 22 -16 L24 2 L19 2 L14 -14 C4 -10 -10 -12 -16 -16 L-18 2 L-23 2 L-23 -14 C-28 -18 -32 -22 -30 -30 Z', fill=coat, sw=1.8)
    path('M-30 -30 C-42 -28 -40 -14 -44 -6 M18 -40 C22 -48 28 -58 37 -62 M22 -37 C26 -44 30 -52 36 -56', sw=2.2)
    path('M10 -15 L9 2 M-10 -14 L-8 2', sw=1.6)
    o.append(f'<circle cx="46" cy="-55" r="1.6" fill="{INK}"/></g>')
def curral():
    wash([(360, 740), (530, 725), (545, 830), (370, 850)], '#b99460', .45)
    cerca([(362, 748), (532, 728)]); cerca([(362, 748), (372, 850)]); cerca([(532, 728), (545, 826)])
    horse(420, 815, 1, '#8a5b3c'); horse(500, 790, -1, '#b9a184')
    for k in range(40): x, y = R.uniform(382, 430), R.uniform(762, 778); line([(x, y), (x+R.uniform(-9,9), y-R.uniform(2,8))], 1, '#8a6a20')
    cerca([(372, 850), (545, 826)])
add(740, curral)

# peixe secando, redes, canteiros do terreiro
def fish(x, y):
    path(f'M{x} {y} c6 8 6 16 0 22 c-6 -6 -6 -14 0 -22 Z', fill='#b7bdb2', sw=1.2); path(f'M{x} {y+22} l-4 7 h8 Z', fill='#b7bdb2', sw=1.1)
def varal(x, y, w):
    def d():
        line([(x, y), (x+2, y-48)], 3); line([(x+w, y), (x+w-2, y-48)], 3); line([(x-6, y-45), (x+w+6, y-47)], 2)
        xx = x + 14
        while xx < x + w - 8: fish(xx, y - 45); xx += 15
    add(y, d)
varal(985, 660, 80); varal(1085, 668, 80)
def rede(x, y):
    def d():
        line([(x, y), (x, y-42)], 3); line([(x+100, y), (x+100, y-42)], 3)
        path(f'M{x} {y-40} q50 22 100 0 L{x+96} {y-6} q-46 12 -92 0 Z', sw=1.3)
        for k in range(1, 11): line([(x + k*9, y-36 + 9*math.sin(k/11*math.pi)), (x+k*9 + 6, y-4)], .6, op=.7); line([(x+k*9+6, y-34), (x+k*9-4, y-4)], .6, op=.7)
    add(y, d)
rede(985, 455)
def lenha():
    for j, n in enumerate((6, 5, 4)):
        for i in range(n):
            cx, cy = 612 + i*14 + j*7, 660 - j*12
            o.append(f'<circle cx="{cx}" cy="{cy}" r="7" fill="#c9a878" stroke="{INK}" stroke-width="1.5"/><circle cx="{cx}" cy="{cy}" r="2.5" fill="none" stroke="{INK}" stroke-width=".8"/>')
add(662, lenha)

# trapiches e barcos
def pier(x, y, L, wd=30):
    def d():
        for k in range(int(L // 36) + 1):
            for yy in (y - wd/2, y + wd/2): line([(x + 24 + k*36, yy), (x + 24 + k*36, yy + 17)], 3.5)
        poly([(x, y - wd/2), (x + L, y - wd/2 + 2), (x + L, y + wd/2 + 2), (x, y + wd/2)], '#b69266', 1.8)
        xx = x + 11
        while xx < x + L: line([(xx, y - wd/2 + 1), (xx + R.uniform(-2,2), y + wd/2)], 1, amp=.6); xx += 11
    add(y + wd/2, d)
def boat(x, y, a, L=76):
    def d():
        o.append(f'<g transform="translate({x} {y}) rotate({a})">')
        path(f'M{-L/2} 0 C{-L/3} -20 {L/4} -20 {L/2} 0 C{L/4} 20 {-L/3} 20 {-L/2} 0 Z', fill='#9c6f47', sw=2)
        path(f'M{-L/2+9} 0 C{-L/3} -12 {L/4} -12 {L/2-10} 0 C{L/4} 12 {-L/3} 12 {-L/2+9} 0 Z', fill='#d0ae80', sw=1.3)
        for k in (-16, 8): line([(k, -11), (k, 11)], 4, '#8a6a45')
        line([(-4, -4), (30, 26)], 2)
        o.append('</g>')
    add(y + 14, d)
pier(1190, 566, 190, 34); boat(1350, 610, 6); boat(1335, 522, -4, 66)
pier(1215, 735, 95, 24); boat(1340, 752, 24, 68); boat(1262, 420, -38, 62)

things.sort(key=lambda t: t[0])
for _, fn in things: fn()

# ---------- letreiros ----------
def nota(x, y, s, to=None, size=31, rot=0):
    if to:
        line([(x, y + 6 if to[1] > y else y - 24), ((x + to[0]) / 2 + 12, (y + to[1]) / 2), to], 1.2, op=.8)
        o.append(f'<circle cx="{to[0]}" cy="{to[1]}" r="3" fill="{INK}"/>')
    text(x, y, s, size, rot)
nota(225, 555, 'portão', (302, 570)); nota(130, 712, 'trilha', None, 32, -4)
nota(985, 610, 'casa do pescador'); nota(1140, 405, 'cozinha e gerador', (1133, 448))
nota(716, 448, 'poço'); nota(820, 725, 'fogueira'); nota(455, 372, 'milharal', None, 29, -3)
nota(1005, 285, 'roça', None, 29); nota(742, 225, 'horta', None, 29); nota(455, 700, 'cavalos', (450, 735))
nota(1085, 705, 'peixe secando'); nota(1140, 978, 'paliçada', (1085, 930))
nota(1320, 672, 'trapiches', None, 31, 3); nota(1470, 300, 'mar', None, 58, 84)
# título
poly([(34, 34), (352, 26), (358, 122), (28, 130)], PAPER, 2.4, 2); poly([(43, 43), (343, 36), (348, 113), (37, 121)], 'none', 1, 1.5)
text(194, 84, 'o acampamento', 40, -1.4, font='Fell', halo=False); text(194, 111, 'cerca de vinte almas', 27, -1.4, halo=False)
# rosa dos ventos
cx, cy = 130, 1085
o.append(f'<circle cx="{cx}" cy="{cy}" r="44" fill="{PAPER}" stroke="{INK}" stroke-width="1.5"/>')
for a, l in ((0, 68), (90, 48), (180, 48), (270, 48)):
    o.append(f'<g transform="rotate({a} {cx} {cy})">'); poly([(cx, cy-l), (cx+10, cy-8), (cx, cy)], INK, 1.2, .6); poly([(cx, cy-l), (cx-10, cy-8), (cx, cy)], PAPER, 1.2, .6); o.append('</g>')
text(cx, cy - 75, 'N', 32, font='Fell')
line([(20, 20), (1580, 18), (1582, 1180), (18, 1182), (20, 20)], 3.5, amp=1.4, step=60); line([(31, 31), (1569, 29), (1571, 1169), (29, 1171), (31, 31)], 1.2, amp=1.2, step=60)

def font(n, p): return f"@font-face{{font-family:'{n}';src:url(data:font/woff2;base64,{base64.b64encode(pathlib.Path(p).read_bytes()).decode()})}}"
css = font('Caveat', 'node_modules/@fontsource/caveat/files/caveat-latin-600-normal.woff2') + font('Fell', 'node_modules/@fontsource/im-fell-english-sc/files/im-fell-english-sc-latin-400-normal.woff2')
grain = f'<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .1  0 0 0 .22 0"/></filter><filter id="m" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="4" seed="11"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .5 -.12"/></filter><radialGradient id="v" r=".72"><stop offset=".65" stop-color="#6b4a1f" stop-opacity="0"/><stop offset="1" stop-color="#6b4a1f" stop-opacity=".35"/></radialGradient>'
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><style>{css}</style><defs>{grain}</defs><rect width="{W}" height="{H}" fill="{PAPER}"/>' + ''.join(o) + f'<rect width="{W}" height="{H}" filter="url(#m)"/><rect width="{W}" height="{H}" filter="url(#g)"/><rect width="{W}" height="{H}" fill="url(#v)"/></svg>'
pathlib.Path('mapa.html').write_text('<!DOCTYPE html><meta charset="utf-8"><body style="margin:0">' + svg)
