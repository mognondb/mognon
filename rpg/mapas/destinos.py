"""Mapa limpo: só os catorze destinos do livro, em uma folha A4. O número é a quantidade de cartas no começo da campanha.
Uso: python3 -I destinos.py. Reaproveita o fundo (foto, relevo e mar) de expedicoes.py, aproximado."""
import os, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
AQUI = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(AQUI, 'expedicoes.py')).read()
src = src[:src.index('# nome, lat, lon, perigo')]
for a, b in [('CLAT, CLON, LADO = -27.573, -48.675, 68.0', 'CLAT, CLON, LADO = -27.5575, -48.506, 34.5'),
             ('TMP = sys.argv[1]', 'TMP = None'), ('sat = mosaico(13,', 'sat = mosaico(14,'), ('ter = mosaico(12,', 'ter = mosaico(13,')]:
    assert a in src; src = src.replace(a, b)
g = {'__file__': os.path.join(AQUI, 'expedicoes.py')}; exec(src, g)
base, px, SZ = g['base'], g['px'], g['SZ']

W, H = 2480, 3508
larg = int(SZ * W / H); x0 = (SZ - larg) // 2
esc = H / SZ
im = base.crop((x0, 0, x0 + larg, SZ)).resize((W, H), Image.LANCZOS)
im = ImageEnhance.Color(im).enhance(.55); im = ImageEnhance.Brightness(im).enhance(1.12)
d = ImageDraw.Draw(im, 'RGBA')
def P(lat, lon): x, y = px(lat, lon); return ((x - x0) * esc, y * esc)
def F(n, b=True):
    import glob
    return ImageFont.truetype(glob.glob('/usr/share/fonts/**/DejaVuSerif%s.ttf' % ('-Bold' if b else ''), recursive=True)[0], n)
def texto(p, s, n, a='mm', b=True, cor='white'): d.text(p, s, font=F(n, b), fill=cor, anchor=a, stroke_width=7, stroke_fill=(20, 16, 10))
com = P(-27.518, -48.442)
kmpx = SZ / 34.5 * esc
for km in (10, 14):
    r = km * kmpx
    for a in range(0, 360, 3): d.arc((com[0] - r, com[1] - r, com[0] + r, com[1] + r), a, a + 1.3, fill=(255, 244, 214, 120), width=5)
texto((com[0] - 250, com[1] - 10 * kmpx), '1 noite', 40, b=False)
texto((com[0] + 14 * kmpx * .2, com[1] + 14 * kmpx * .98), '4 noites ou mais', 40, b=False)
COR = {0: (74, 140, 66), 1: (204, 134, 24), 2: (168, 38, 30)}
# nome, lat, lon, perigo, cartas, lado do nome, desvio vertical do nome
D = [('Roças da Costa', -27.549, -48.441, 0, 0, 'd', 0), ('Ratones', -27.512, -48.470, 1, 1, 'e', 0),
     ('Barra da Lagoa', -27.574, -48.424, 1, 1, 'e', 70), ('Vila da Lagoa', -27.603, -48.464, 2, 2, 'd', 50),
     ('Saco Grande', -27.546, -48.502, 1, 3, 'e', -20), ('Presídio velho', -27.566, -48.531, 2, 4, 'e', -60),
     ('Hospital Universitário', -27.606, -48.519, 2, 4, 'd', 75), ('Farmácia do morro', -27.586, -48.530, 1, 3, 'd', -15),
     ('Ponte velha', -27.590, -48.567, 1, 4, 'e', -80), ('Centro submerso', -27.604, -48.550, 2, 5, 'e', 90),
     ('Continente', -27.590, -48.592, 2, 5, 'b', 0), ('Forte do Norte', -27.428, -48.566, 1, 4, 'd', 0),
     ('Aeroporto do Sul', -27.668, -48.541, 1, 4, 'd', -20), ('Base Aérea', -27.690, -48.557, 2, 5, 'd', 25)]
for nome, lat, lon, per, cartas, lado, dy in D:
    q = P(lat, lon); s = 1 if lado == 'd' else 0 if lado == 'b' else -1
    fim = (q[0] + s * 85, q[1] + (dy if s else 90))
    d.line([q, fim], fill=(255, 250, 235, 200), width=4)
    d.ellipse((q[0] - 40, q[1] - 40, q[0] + 40, q[1] + 40), fill=COR[per], outline='white', width=6)
    d.text(q, str(cartas), font=F(44), fill='white', anchor='mm')
    texto((fim[0] + s * 10, fim[1]), nome, 46, 'lm' if s > 0 else 'rm' if s else 'mm')
d.ellipse((com[0] - 30, com[1] - 30, com[0] + 30, com[1] + 30), fill=(20, 16, 10), outline='white', width=10)
texto((com[0], com[1] - 75), 'A COMUNA', 62)
texto((110, 150), 'ONDE BUSCAR', 110, 'ls')
texto((112, 230), 'o número é quantas cartas o lugar dá', 46, 'ls', False)
for k, (c, n) in enumerate([(0, 'calmo'), (1, 'arriscado'), (2, 'mortal')]):
    y = H - 290 + k * 70
    d.ellipse((110, y - 24, 158, y + 24), fill=COR[c], outline='white', width=4); texto((185, y), n, 42, 'lm', False)
texto((W - 30, H - 30), 'Imagem: Sentinel-2 cloudless by EOX (CC BY 4.0), dados Copernicus modificados · relevo: Terrain Tiles (AWS)', 24, 'rs', False)
im.save(os.path.join(AQUI, 'destinos-mapa.jpg'), quality=88)
im.save(os.path.join(AQUI, 'Mapa-Destinos.pdf'), resolution=300, quality=90)
