"""A3 para imprimir. Página 1: a foto até a borda, só círculos numerados (cor = perigo). Página 2: a lista.
Uso: python3 -I destinos.py. Fundo, lugares e conta vêm de expedicoes.py."""
import os, math, glob
from PIL import Image, ImageDraw, ImageFont
AQUI = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(AQUI, 'expedicoes.py')).read()
src = src[:src.index('COR = {1:')]
W, H = 3508, 4961                                   # A3 em pé, 300 dpi
for a, b in [('TMP = sys.argv[1]', 'TMP = None'), ('-48.675, 68.0', '-48.675, 68.0 * 4961 / 3508'), ('SZ = 3000', 'SZ = 4961')]:
    assert a in src; src = src.replace(a, b)
g = {'__file__': os.path.join(AQUI, 'expedicoes.py')}; exec(src, g)
x0 = (H - W) // 2
im = g['base'].crop((x0, 0, x0 + W, H))
d = ImageDraw.Draw(im, 'RGBA')
def P(lat, lon): x, y = g['px'](lat, lon); return (x - x0, y)
def F(n, b=True): return ImageFont.truetype(glob.glob('/usr/share/fonts/**/DejaVuSerif%s.ttf' % ('-Bold' if b else ''), recursive=True)[0], n)
def texto(p, s, n, a='mm', b=True): d.text(p, s, font=F(n, b), fill=(255, 248, 232), anchor=a, stroke_width=6, stroke_fill=(20, 16, 10))
COR = {1: (74, 140, 66), 2: (204, 134, 24), 3: (168, 38, 30)}
pts = []
for i, (nome, lat, lon, per, ach, risco) in enumerate(g['P'], 1):
    dist = math.hypot((lat - g['LAT']) * 111.0, (lon - g['LON']) * 111.32 * math.cos(math.radians(g['LAT'])))
    per, _, _, _, cartas = g['conta'](nome, dist, per)
    pts.append([i, nome.replace(' (continente)', ''), per, cartas, list(P(lat, lon))])
R = 28
com = P(g['LAT'], g['LON'])
for _ in range(300):                                # afasta só os círculos que se cobrem
    for i, a in enumerate(pts):
        for b in [p[4] for p in pts[i + 1:]] + [list(com)]:
            q = a[4]; dx, dy = q[0] - b[0], q[1] - b[1]; dist = math.hypot(dx, dy) or 1
            falta = 2 * R + 8 - dist
            if falta > 0:
                q[0] += dx / dist * falta / 2; q[1] += dy / dist * falta / 2; b[0] -= dx / dist * falta / 2; b[1] -= dy / dist * falta / 2
kmpx = H / g['LADO']                                # anéis: noites de viagem, em linhas gerais
ang = math.radians(66)
def em(km): return (com[0] + km * kmpx * math.cos(ang), com[1] + km * kmpx * math.sin(ang))
for km in (10, 14, 20):
    r = km * kmpx
    for k in range(0, 360, 2): d.arc((com[0] - r, com[1] - r, com[0] + r, com[1] + r), k, k + 1.15, fill=(255, 244, 214, 190), width=5)
    texto(em(km), {10: '1 noite', 14: '2 a 3 noites', 20: '4 noites'}[km], 44)
texto((com[0] + 23 * kmpx * .24, com[1] + 23 * kmpx * .97), '5 ou mais', 44)
for i, nome, per, cartas, q in pts:
    d.ellipse((q[0] - R, q[1] - R, q[0] + R, q[1] + R), fill=COR[per], outline='white', width=4)
    d.text(q, str(i), font=F(26), fill='white', anchor='mm')
d.ellipse((com[0] - 26, com[1] - 26, com[0] + 26, com[1] + 26), fill=(20, 16, 10), outline='white', width=9)
texto((com[0], com[1] + 78), 'A COMUNA', 58)
texto((150, 270), 'ONDE BUSCAR', 150, 'ls')
texto((W - 40, H - 40), 'Sentinel-2 cloudless by EOX (CC BY 4.0), dados Copernicus modificados · Terrain Tiles (AWS)', 28, 'rs', False)

lista = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(lista); tinta = (38, 34, 27)
d.text((230, 330), 'ONDE BUSCAR', font=F(130), fill=tinta, anchor='ls')
d.text((232, 440), 'As cartas valem para o começo da campanha; cada visita tira 1.', font=F(56, False), fill=tinta, anchor='ls')
for k, (c, n) in enumerate([(1, 'calmo'), (2, 'arriscado'), (3, 'mortal')]):
    x = 232 + k * 600; d.ellipse((x, 540, x + 60, 600), fill=COR[c]); d.text((x + 90, 570), n, font=F(54, False), fill=tinta, anchor='lm')
for k, (i, nome, per, cartas, q) in enumerate(pts):
    col, lin = divmod(k, 23); x = 230 + col * 1600; y = 800 + lin * 172
    d.ellipse((x, y - 45, x + 90, y + 45), fill=COR[per]); d.text((x + 45, y), str(i), font=F(40), fill='white', anchor='mm')
    d.text((x + 130, y), nome, font=F(56, False), fill=tinta, anchor='lm')
    d.text((x + 1440, y), str(cartas), font=F(60), fill=tinta, anchor='rm')
    d.line((x + 130, y + 86, x + 1440, y + 86), fill=(205, 200, 190), width=2)
d.text((1670, 700), 'cartas', font=F(44, False), fill=tinta, anchor='rs'); d.text((3270, 700), 'cartas', font=F(44, False), fill=tinta, anchor='rs')
im.save(os.path.join(AQUI, 'destinos-mapa.jpg'), quality=88)
im.save(os.path.join(AQUI, 'Mapa-Destinos.pdf'), save_all=True, append_images=[lista], resolution=300, quality=90)
lista.save(os.environ.get('PREVIA', os.devnull), 'PNG')
