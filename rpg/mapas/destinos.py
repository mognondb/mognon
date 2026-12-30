"""Mapa limpo da região inteira: um círculo por lugar (o número são as cartas no começo da campanha) e o nome ao lado.
Uso: python3 -I destinos.py. Fundo, lugares e conta vêm de expedicoes.py."""
import os, math, glob
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
AQUI = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(AQUI, 'expedicoes.py')).read()
src = src[:src.index('COR = {1:')]
assert 'TMP = sys.argv[1]' in src
g = {'__file__': os.path.join(AQUI, 'expedicoes.py')}; exec(src.replace('TMP = sys.argv[1]', 'TMP = None'), g)
L = 4000
esc = L / g['SZ']
im = g['base'].resize((L, L), Image.LANCZOS)
im = ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(.55)).enhance(1.12)
d = ImageDraw.Draw(im, 'RGBA')
def P(lat, lon): x, y = g['px'](lat, lon); return (x * esc, y * esc)
def F(n, b=True): return ImageFont.truetype(glob.glob('/usr/share/fonts/**/DejaVuSerif%s.ttf' % ('-Bold' if b else ''), recursive=True)[0], n)
def texto(p, s, n, a='mm', b=True, cor='white'): d.text(p, s, font=F(n, b), fill=cor, anchor=a, stroke_width=7, stroke_fill=(20, 16, 10))
kmpx = L / g['LADO']
com = P(g['LAT'], g['LON'])
for km in (10, 14):
    r = km * kmpx
    for a in range(0, 360, 3): d.arc((com[0] - r, com[1] - r, com[0] + r, com[1] + r), a, a + 1.3, fill=(255, 244, 214, 110), width=4)
for km, s in ((10, '1 noite'), (14, '4 noites ou mais')):
    texto((com[0] + km * kmpx * .5, com[1] + km * kmpx * .866), s, 36, b=False)
COR = {1: (74, 140, 66), 2: (204, 134, 24), 3: (168, 38, 30)}
R = 34
pts = []
for nome, lat, lon, per, ach, risco in g['P']:
    dist = math.hypot((lat - g['LAT']) * 111.0, (lon - g['LON']) * 111.32 * math.cos(math.radians(g['LAT'])))
    per, _, _, _, cartas = g['conta'](nome, dist, per)
    pts.append((nome.replace(' (continente)', ''), P(lat, lon), per, cartas))

def cruza(a, b): return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
ocupado = [(q[0] - R - 4, q[1] - R - 4, q[0] + R + 4, q[1] + R + 4) for _, q, _, _ in pts]
ocupado += [(com[0] - 190, com[1] - 30, com[0] + 190, com[1] + 110), (L - 1500, L - 70, L, L)]
perto = lambda q: sum(math.dist(q, o[1]) < 330 for o in pts)
rotulos = []
for nome, q, per, cartas in sorted(pts, key=lambda p: -perto(p[1])):
    w, h = F(46).getlength(nome) + 14, 56
    achou = None
    for extra in (10, 35, 70, 115, 170, 240, 320):
        r = R + extra
        for ang in (0, 180, -35, 35, -145, 145, -90, 90, -65, 65, -115, 115):
            c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            ax, ay = q[0] + c * r, q[1] + s * r
            x = ax if c > .2 else ax - w if c < -.2 else ax - w / 2
            caixa = (x, ay - h / 2, x + w, ay + h / 2)
            if caixa[0] < 10 or caixa[2] > L - 10 or caixa[1] < 10 or caixa[3] > L - 10: continue
            if not any(cruza(caixa, o) for o in ocupado): achou = (caixa, extra, (ax, ay)); break
        if achou: break
    assert achou, nome
    ocupado.append(achou[0]); rotulos.append((nome, q, *achou))
for nome, q, caixa, extra, a in rotulos:
    if extra > 20: d.line([q, a], fill=(255, 250, 235, 190), width=3)
for nome, q, caixa, extra, a in rotulos:
    texto((caixa[0] + 7, (caixa[1] + caixa[3]) / 2), nome, 46, 'lm')
for nome, q, per, cartas in pts:
    d.ellipse((q[0] - R, q[1] - R, q[0] + R, q[1] + R), fill=COR[per], outline='white', width=5)
    d.text(q, str(cartas), font=F(40), fill='white', anchor='mm')
d.ellipse((com[0] - 24, com[1] - 24, com[0] + 24, com[1] + 24), fill=(20, 16, 10), outline='white', width=8)
texto((com[0], com[1] + 70), 'A COMUNA', 54)
texto((L - 30, L - 30), 'Imagem: Sentinel-2 cloudless by EOX (CC BY 4.0), dados Copernicus modificados · relevo: Terrain Tiles (AWS)', 26, 'rs', False)
# folha A3 em pé: título em cima, mapa na largura toda, legenda embaixo (papel claro, para impressora)
H = round(L * 420 / 297); Y = 820
folha = Image.new('RGB', (L, H), (255, 255, 255)); folha.paste(im, (0, Y))
d = ImageDraw.Draw(folha)
tinta = (38, 34, 27)
d.text((L / 2, 370), 'ONDE BUSCAR', font=F(210), fill=tinta, anchor='ms')
d.text((L / 2, 550), 'o número é quantas cartas o lugar dá no começo da campanha', font=F(72, False), fill=tinta, anchor='ms')
y = Y + L + (H - Y - L) // 2
for k, (c, n) in enumerate([(1, 'calmo'), (2, 'arriscado'), (3, 'mortal')]):
    x = L / 2 - 900 + k * 700
    d.ellipse((x, y - 45, x + 90, y + 45), fill=COR[c]); d.text((x + 125, y), n, font=F(76, False), fill=tinta, anchor='lm')
folha.save(os.path.join(AQUI, 'destinos-mapa.jpg'), quality=88)
folha.save(os.path.join(AQUI, 'Mapa-Destinos.pdf'), resolution=L / (297 / 25.4), quality=90)
