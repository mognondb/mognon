"""Mapa da Comuna em aparência de imagem aérea: cor + altura de tudo, iluminadas por um sol baixo.
Uso: python3 comuna-aerea.py   (grava comuna-battlemap.jpg, -grade.jpg e -nomes.jpg)."""
import os, math
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
G = 70; W, H = G * 64, G * 58
rng = np.random.default_rng(4321)
R = lambda a, b: float(rng.uniform(a, b))
F = np.float32

def S(x, y):                       # coordenadas do esboço -> pixels do mapa
    return ((x - 130) * 6.0, (y - 560) * 6.0)

def suave(pts, n=4):
    p = [S(*q) for q in pts]
    for _ in range(n):
        o = [p[0]]
        for a, b in zip(p, p[1:]):
            o += [(a[0]*.75+b[0]*.25, a[1]*.75+b[1]*.25), (a[0]*.25+b[0]*.75, a[1]*.25+b[1]*.75)]
        p = o + [p[-1]]
    return p

def passos(p, passo):
    resto = 0.0
    for a, b in zip(p, p[1:]):
        d = math.hypot(b[0]-a[0], b[1]-a[1]); ang = math.atan2(b[1]-a[1], b[0]-a[0])
        while resto < d:
            yield a[0]+(b[0]-a[0])*resto/d, a[1]+(b[1]-a[1])*resto/d, ang
            resto += passo
        resto -= d

# ---------- ruído ----------
def ruido(cel):
    pq = rng.standard_normal((H // cel + 4, W // cel + 4)).astype(F)
    im = Image.fromarray(pq).resize(((W // cel + 4) * cel, (H // cel + 4) * cel), Image.BICUBIC)
    return np.asarray(im, dtype=F)[:H, :W]

N600, N240, N90, N34, N12, N4 = (ruido(c) for c in (600, 240, 90, 34, 12, 4))
yy, xx = np.mgrid[0:H, 0:W].astype(F)

def entorta(m, forca, a=N90, b=None):
    """deforma as bordas de uma máscara para não ficarem retas"""
    b = np.roll(a, (911, 1373), (0, 1)) if b is None else b
    return ndimage.map_coordinates(m, [yy + b * forca, xx + a * forca], order=1, mode='nearest')

def poligono(pts):
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.asarray(im, dtype=F) / 255

def linha(pts, larg):
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).line(pts, fill=255, width=int(larg), joint='curve')
    return np.asarray(im, dtype=F) / 255

cor = np.zeros((H, W, 3), F)
alt = np.zeros((H, W), F)

def pinta(mascara, rgb, alfa=1.0):
    a = (mascara * alfa)[..., None]
    np.copyto(cor, cor * (1 - a) + np.array(rgb, F) * a)

# ---------- desenho do lugar ----------
margem = suave([[60,1075],[130,1010],[200,955],[268,934],[340,962],[412,993],[488,1036],[548,1088],[584,1140],[612,1200],[628,1262],[626,1330]])
lago_pts = margem + [S(60, 1340)]
muro = suave([[252,882],[272,800],[318,722],[372,682],[450,655],[540,662],[625,672],[712,702],[748,780],[736,880],[748,990],[738,1095],[690,1140],[638,1148],[616,1092],[575,1046],[510,996],[430,952],[350,920],[290,896],[252,882]], 3)
clareira_pts = suave([[402,938],[350,930],[300,915],[292,868],[312,830],[340,800],[344,790],[368,735],[412,702],[456,686],[505,678],[566,680],[628,690],[684,708],[720,755],[722,820],[716,880],[728,945],[722,1010],[700,1030],[652,1018],[628,1040],[600,1064],[560,1044],[548,1002],[500,994],[452,962],[402,938]], 3)
riacho = suave([[352,520],[372,640],[340,720],[330,800],[300,860],[318,905],[292,975]])
portoes = [S(255, 884), S(450, 655), S(582, 1052)]

ruas = [suave(t, 3) for t in (
    [[450,668],[462,725],[482,785],[500,845],[512,900],[522,930]],              # rua do morro
    [[462,725],[530,718],[600,728],[658,762],[682,820],[678,880],[660,925]],     # rua de cima
    [[500,845],[560,832],[615,848],[642,892],[650,930]],                        # rua do meio
    [[500,975],[540,1005],[570,1018],[582,1052]])]                              # descida para a água
trilhas = [suave(t, 3) for t in (
    [[95,1008],[160,962],[214,928],[255,884],[292,904],[330,922],[390,934],[455,950],[505,952]],
    [[450,655],[468,600],[438,540],[455,480]],
    [[505,952],[560,985],[610,978]],
    [[668,885],[702,925],[690,990]])] + ruas

# ---------- chão ----------
base = np.clip(.5 + N600 * .25 + N240 * .25 + N90 * .15, 0, 1)[..., None]
cor[:] = np.array([52, 64, 38], F) * (1 - base) + np.array([74, 82, 48], F) * base

dentro = poligono(muro)
clareira = entorta(poligono(clareira_pts), 16)
dist_fora = ndimage.distance_transform_edt(dentro < .5).astype(F)
# a borda da mata: nunca menos de ~5 m; em alguns pontos os lenhadores foram bem mais longe
corte = 250 + np.clip(N600 * 170 + N240 * 110 + N90 * 45, -15, 520)
for cx, cy, r in ((250, 760, 330), (640, 640, 300), (800, 930, 360), (420, 610, 200)):   # frentes de lenha
    px, py = S(cx, cy)
    corte += np.clip(1 - np.hypot(xx - px, yy - py) / (r * 1.5), 0, 1) * r * 1.1
derrubado = ((dist_fora > 0) & (dist_fora + N34 * 22 + N12 * 8 < corte)).astype(F)

def mistura(tons, campo):
    """cor do chão variando entre tons conforme um campo de 0 a 1"""
    x = np.linspace(0, 1, len(tons))
    return np.stack([np.interp(campo, x, [t[c] for t in tons]).astype(F) for c in range(3)], -1)

terreno = mistura([(78, 88, 52), (104, 106, 66), (132, 122, 82), (150, 128, 92)], np.clip(.42 + N240 * .2 + N90 * .2 + N34 * .14 + N12 * .06, 0, 1))
a = ndimage.gaussian_filter(clareira, 9)[..., None]
cor = cor * (1 - a) + terreno * a
chao_corte = mistura([(70, 80, 46), (100, 96, 62), (128, 108, 76), (142, 122, 90)], np.clip(.45 + N240 * .22 + N90 * .24 + N34 * .18 + N12 * .08, 0, 1))
a = ndimage.gaussian_filter(derrubado, 7)[..., None]
cor = cor * (1 - a) + chao_corte * a
del terreno, chao_corte

# ---------- praia ----------
lago = entorta(poligono(lago_pts), 11)
d_lago = ndimage.distance_transform_edt(lago < .5).astype(F)
praia = np.clip((300 + N240 * 55 + N90 * 30 - d_lago) / 70, 0, 1) * (lago < .5) * (1 - clareira)
praia *= np.clip((dist_fora + (dentro > .5) * 0 - 6) / 40 + (dentro < .5) * 0, 0, 1) * (dentro < .5)
areia = mistura([(150, 130, 98), (182, 162, 124), (202, 184, 146)], np.clip(.55 + N90 * .2 + N34 * .16 + N4 * .09, 0, 1))
molhada = np.clip(1 - d_lago / 95, 0, 1)[..., None]
areia = areia * (1 - molhada * .42) + np.array([20, 14, 6], F) * molhada * .1
a = ndimage.gaussian_filter(praia, 2)[..., None]
cor = cor * (1 - a) + areia * a
del areia

# ---------- lagoa de dentro: o riacho se espalha antes de sair para a Conceição ----------
poca = suave([[322,838],[352,818],[392,822],[420,840],[444,858],[432,886],[404,892],[382,912],[346,908],[318,894],[306,866],[322,838]], 3)
lagoinha = entorta(poligono(poca), 20, N90)
lodo = np.clip(1 - ndimage.distance_transform_edt(lagoinha < .5) / (46 + N34 * 16 + N90 * 14), 0, 1) * (lagoinha < .5) * (lago < .5)
a = ndimage.gaussian_filter(lodo.astype(F), 3)[..., None]
cor = cor * (1 - a) + np.array([92, 86, 56], F) * a * (1 + .1 * N12 + .08 * N4)[..., None]
lago = np.maximum(lago, lagoinha)

# ---------- trilhas ----------
for i, t in enumerate(trilhas):
    m = entorta(linha(t, 78 if i in (0, 2, 3) else 56), 13, N34)
    m = ndimage.gaussian_filter(m, 8) * np.clip(.75 + N34 * .25 + N12 * .2, 0, 1)
    pinta(m, (170, 142, 104), 1.0)

# ---------- água ----------
prof = ndimage.distance_transform_edt(lago > .5).astype(F)
agua = mistura([(150, 136, 100), (102, 112, 84), (58, 86, 80), (34, 62, 70), (24, 46, 60)],
               np.clip(prof / 1100 + N240 * .045 + N90 * .025, 0, 1) ** .62)
manchas = np.clip(N240 * .5 + N90 * .5 - .7, 0, 1) * np.clip(1 - np.abs(prof - 330) / 300, 0, 1)   # fundo de alga
agua *= (1 - manchas * .28)[..., None]
brilho = (np.roll(N12, 0, 0) * .5 + ndimage.zoom(N4[::1, ::3], (1, 3), order=1)[:H, :W] * .5)
agua += (brilho * 3.2 + N90 * 1.6)[..., None]
a = ndimage.gaussian_filter(lago, 2.5)[..., None]
cor = cor * (1 - a) + agua * a
pinta(ndimage.gaussian_filter(((lago > .5) & (prof < 16)).astype(F), 4) * np.clip(.5 + N34, 0, 1), (214, 214, 196), .5)
del agua
for c in (N4,):
    cor += (c * (2.6 * (1 - lago)))[..., None]

# ---------- riacho ----------
m = entorta(linha(riacho, 74), 12, N34) * (1 - lago); pinta(ndimage.gaussian_filter(m, 3), (112, 108, 90))
m = entorta(linha(riacho, 40), 12, N34) * (1 - lago); pinta(ndimage.gaussian_filter(m, 2), (46, 66, 62))

# ---------- objetos: cor + altura ----------
def carimbo(cx, cy, raio):
    x0, y0 = max(0, int(cx - raio)), max(0, int(cy - raio)); x1, y1 = min(W, int(cx + raio) + 1), min(H, int(cy + raio) + 1)
    if x1 <= x0 or y1 <= y0: return None
    s = (slice(y0, y1), slice(x0, x1))
    return s, xx[s] - cx, yy[s] - cy

def poe(s, m, h, rgb):
    """coloca um objeto onde ele é mais alto do que o que já existe"""
    v = (m > 0) & (h > alt[s])
    if v.any():
        cor[s][v] = np.broadcast_to(rgb, (*m.shape, 3))[v]
        alt[s][v] = h[v]

def caixa(cx, cy, ang, w, h, z, rgb, textura=.05, cumeeira=0.0, listra=0, ferrugem=0.0, borda=0):
    c = carimbo(cx, cy, math.hypot(w, h) / 2 + 3)
    if c is None: return
    s, dx, dy = c
    u = dx * math.cos(ang) + dy * math.sin(ang); v = -dx * math.sin(ang) + dy * math.cos(ang)
    m = (np.abs(u) <= w / 2) & (np.abs(v) <= h / 2)
    hh = z + cumeeira * np.clip(1 - np.abs(v) / (h / 2), 0, 1)
    k = 1 + textura * (N4[s] + N12[s] * .8)
    if listra:
        k = k + .09 * np.sin(u * (2 * math.pi / listra)) + .08 * ndimage.gaussian_filter(N12[s], 1) * np.sin(u / 9)
        hh = hh + 1.3 * np.sin(u * (2 * math.pi / listra))
    if borda:
        k = np.where((np.abs(u) > w / 2 - borda) | (np.abs(v) > h / 2 - borda), k * .82, k)
    tinta = np.array(rgb, F) * k[..., None]
    if ferrugem:
        f = np.clip((N34[s] + N12[s] * .7 - (1.3 - ferrugem)) * 1.3, 0, .85)[..., None]
        tinta = tinta * (1 - f) + np.array([128, 76, 50], F) * f
    mofo = np.clip(N34[np.s_[s[0], s[1]]] * .5 + N90[s] * .5 - .8, 0, .5)[..., None]
    tinta = tinta * (1 - mofo) + np.array([78, 84, 56], F) * mofo
    poe(s, m.astype(F), hh * np.ones_like(u), tinta)

def copa(cx, cy, r, rgb, z=None, miolo=7):
    z = r * 1.15 if z is None else z
    partes = [(cx, cy, r * .72, 0)]
    for _ in range(miolo):
        t, d = R(0, 6.28), R(.25, .72) * r
        partes.append((cx + math.cos(t) * d, cy + math.sin(t) * d, r * R(.3, .52), R(-.12, .2)))
    for px, py, rr, dz in partes:
        c = carimbo(px, py, rr * 1.25)
        if c is None: continue
        s, dx, dy = c
        d = np.sqrt(dx * dx + dy * dy) / rr + N12[s] * .14 + N4[s] * .1
        m = (d < 1).astype(F)
        hh = z * (.62 + dz) + rr * .8 * np.sqrt(np.clip(1 - d * d, 0, 1)) + N4[s] * 3.2 + N12[s] * 2.4
        k = 1 + .11 * N4[s] + .07 * N12[s] + dz * .35
        poe(s, m, hh, np.array(rgb, F) * k[..., None])

# --- construções (antes da mata, para a mata respeitá-las) ---
TELHA, ZINCO, PALHA, MADEIRA, FIBRO = (146, 92, 68), (150, 156, 158), (158, 138, 98), (112, 92, 72), (168, 165, 154)
horta_pts = suave([[356,716],[392,700],[428,706],[446,728],[456,766],[466,800],[450,818],[412,806],[378,808],[344,802],[346,770],[350,740],[356,716]], 2)
livres = poligono(clareira_pts) * (1 - ndimage.binary_dilation(lago > .5, iterations=40)) * (1 - poligono(horta_pts))
for q, raio in ((S(662, 972), 385), (S(541, 952), 185), (S(685, 742), 190), (S(684, 1066), 210)):
    livres[np.hypot(xx - q[0], yy - q[1]) < raio] = 0
for t in ruas: livres *= 1 - linha(t, 84)
SEDES = {'paiol': (494,742), 'cozinha': (592,922), 'cura': (470,874), 'carpintaria': (686,818),
         'guarda': (500,696), 'biblioteca': (698,898), 'entreposto': (596,1026), 'oficina': (685,742)}
for q in SEDES.values():
    qx0, qy0 = S(*q); livres[np.hypot(xx - qx0, yy - qy0) < 205] = 0
casas, postas, caminhos_casa = [], [], []
def tenta(x, y, ang, w, h, mat, porta):
    r = math.hypot(w, h) * .46
    if any(math.hypot(x - a, y - b) < r + c + 14 for a, b, c in postas): return False
    ca, sa = math.cos(ang), math.sin(ang)
    for du, dv in ((0, 0), (-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)):
        i, j = int(x + du * w * ca - dv * h * sa), int(y + du * w * sa + dv * h * ca)
        if not (0 <= i < W and 0 <= j < H) or livres[j, i] < .5: return False
    postas.append((x, y, r)); casas.append(((x, y), ang, w, h, mat)); caminhos_casa.append([(x, y), porta]); return True
TIPOS = [(PALHA, .3), (MADEIRA, .3), (TELHA, .2), (FIBRO, .1), (ZINCO, .1)]
def material(): return TIPOS[int(rng.choice(len(TIPOS), p=[t[1] for t in TIPOS]))][0]
for rua in (ruas[0], ruas[2], ruas[1], ruas[3]):
    pts = list(passos(rua, 12))
    for lado in (1, -1):
        k = 3 + (lado < 0) * 6
        while k < len(pts):
            x, y, a = pts[k]
            w, h = R(120, 156), R(84, 100)
            d = h / 2 + R(48, 90)
            if len(casas) < 28 and tenta(x - math.sin(a) * d * lado, y + math.cos(a) * d * lado, a + R(-.2, .2), w, h, material(), (x, y)):
                k += int((w + (R(18, 36) if rng.random() < .65 else R(80, 130))) / 12)
            else:
                k += 3
print('casas:', len(casas))

grande = (685, 742, .5, 250, 178, ZINCO)
praca_c = S(662, 972); comunal = S(541, 952)
ocupado = np.zeros((H, W), F)

for t in caminhos_casa:
    pinta(ndimage.gaussian_filter(entorta(linha(t, 34), 9, N34), 6), (164, 138, 102), .8)
gx_, gy_, ga_, gw_, gh_, gm_ = grande
for (px, py), ang, w, h, mat in casas + [(S(gx_, gy_), ga_, gw_, gh_, gm_)]:
    c = carimbo(px, py, w * .95)
    s, dx, dy = c
    gasto = np.clip(1 - (np.hypot(dx, dy) + N34[s] * 26) / (w * .9), 0, 1) * .85          # terreiro pisado
    cor[s] = cor[s] * (1 - gasto[..., None]) + np.array([154, 132, 100], F) * gasto[..., None]
    ocupado[s] = np.maximum(ocupado[s], (np.hypot(dx, dy) < w * .75).astype(F))
    ca, sa = math.cos(ang), math.sin(ang)
    caixa(px, py, ang, w, h, 46, mat, .07, cumeeira=h * .3, listra=15 if mat in (ZINCO, FIBRO) else 0,
          ferrugem=.75 if mat == ZINCO else (.3 if mat == FIBRO else 0), borda=5)
    caixa(px, py, ang, w - 8, 7, 46 + h * .3 + 2, tuple(c * 1.12 for c in mat), .05)        # cumeeira
    if rng.random() < .6:                                                                  # puxadinho
        lado = 1 if rng.random() < .5 else -1
        ex, ey = px - sa * (h / 2 + 24) * lado, py + ca * (h / 2 + 24) * lado
        caixa(ex, ey, ang, w * R(.35, .6), 46, 30, MADEIRA if rng.random() < .5 else ZINCO, .08, listra=13, ferrugem=.5)
    for _ in range(int(R(0, 4))):                                                          # barris, lenha, caixotes
        t = R(0, 6.28); bx, by = px + math.cos(t) * w * .72, py + math.sin(t) * w * .72
        caixa(bx, by, R(0, 3), R(14, 34), R(12, 20), R(10, 18), (104, 84, 62) if rng.random() < .7 else (78, 100, 108), .14)

# ---------- uma sede para cada ofício ----------
def terreiro(cx, cy, r, tom=(160, 134, 100)):
    c = carimbo(cx, cy, r * 1.3); sl, dx, dy = c
    d = np.hypot(dx, dy) + N34[sl] * 24 + N90[sl] * 20
    a = np.clip((r - d) / 45, 0, 1)[..., None]
    cor[sl] = cor[sl] * (1 - a) + np.array(tom, F) * a * (1 + .09 * N4[sl] + .08 * N12[sl])[..., None]
    ocupado[sl] = np.maximum(ocupado[sl], (np.hypot(dx, dy) < r).astype(F))

def telhado(cx, cy, a, w, h, mat, z=58, listra=0, ferr=0.0):
    caixa(cx, cy, a, w, h, z, mat, .07, cumeeira=h * .3, listra=listra, ferrugem=ferr, borda=6)
    caixa(cx, cy, a, w - 10, 8, z + h * .3 + 2, tuple(c * 1.14 for c in mat), .05)

def em(cx, cy, a, u, v): return (cx + u * math.cos(a) - v * math.sin(a), cy + u * math.sin(a) + v * math.cos(a))

def redondo(cx, cy, r, z, rgb, cupula=0.0):
    c = carimbo(cx, cy, r + 2)
    if c is None: return
    sl, dx, dy = c; d = np.hypot(dx, dy) / r
    poe(sl, (d < 1).astype(F), z + cupula * np.sqrt(np.clip(1 - d * d, 0, 1)), np.array(rgb, F) * (1 + .1 * N4[sl] + .08 * N12[sl])[..., None])

def cerca(pts):
    for x, y, a in passos(pts, 26):
        caixa(x, y, a, 9, 9, 24, (104, 84, 60))
        caixa(x + 13 * math.cos(a), y + 13 * math.sin(a), a, 26, 4, 20, (128, 104, 76))

sedes = {k: S(*v) for k, v in SEDES.items()}
ESCALA, centro = 1.34, [0.0, 0.0]
caixa_1, redondo_1, terreiro_1 = caixa, redondo, terreiro
def amplia(x, y): return centro[0] + (x - centro[0]) * ESCALA, centro[1] + (y - centro[1]) * ESCALA
def caixa(x, y, a, w, h, z, rgb, textura=.05, **kw):
    if kw.get('cumeeira'): kw['cumeeira'] *= ESCALA
    caixa_1(*amplia(x, y), a, w * ESCALA, h * ESCALA, z * 1.12, rgb, textura, **kw)
def redondo(x, y, r, z, rgb, cupula=0.0): redondo_1(*amplia(x, y), r * ESCALA, z * 1.12, rgb, cupula)
def terreiro(x, y, r, tom=(160, 134, 100)): terreiro_1(*amplia(x, y), r * ESCALA, tom)
for k, (cx, cy) in sedes.items():
    centro[:] = [cx, cy]
    terreiro(cx, cy, 165 if k != 'oficina' else 190)
    perto = min((q for t in ruas + trilhas for q in t), key=lambda q: math.hypot(q[0] - cx, q[1] - cy))
    pinta(ndimage.gaussian_filter(entorta(linha([(cx, cy), perto], 50), 10, N34), 6), (164, 138, 102), .85)

# Suprimentos: paiol sobre pilares, curral com cabras, galinheiro e colmeias
cx, cy = centro[:] = sedes['paiol']; a = .12
telhado(cx - 40, cy - 40, a, 150, 108, PALHA, 66)
curral = [em(cx, cy, a, u, v) for u, v in ((50, -96), (158, -84), (160, 70), (46, 82), (50, -96))]
terreiro(*em(cx, cy, a, 104, -5), 78, (128, 104, 74)); cerca(curral)
for _ in range(6):
    q = em(cx, cy, a, R(68, 140), R(-60, 55)); g = R(0, 3)
    redondo(*q, 12, 12, (196, 188, 170) if rng.random() < .5 else (96, 72, 52), 8); redondo(q[0] + 13 * math.cos(g), q[1] + 13 * math.sin(g), 6, 16, (112, 90, 70))
telhado(*em(cx, cy, a, -70, 74), a + 1.57, 66, 52, MADEIRA, 30)
for _ in range(14): redondo(*em(cx, cy, a, R(-72, 30), R(68, 112)), 4, 6, (226, 220, 202), 4)
for i in range(5): caixa(*em(cx, cy, a, -138, -70 + i * 34), a, 22, 22, 24, (188, 160, 92), .1, borda=4)

# Alimentação: cozinha com chaminés, fornos de barro, defumador e varais de peixe
cx, cy = centro[:] = sedes['cozinha']; a = -.3
telhado(cx - 20, cy - 24, a, 196, 110, TELHA, 62)
for u in (-55, 40):
    q = em(cx, cy, a, u - 20, -40); caixa(*q, a, 24, 24, 128, (110, 96, 86), .1); redondo(*q, 7, 132, (34, 28, 24))
for u in (-80, -36): redondo(*em(cx, cy, a, u, 74), 20, 16, (176, 128, 92), 20); redondo(*em(cx, cy, a, u, 90), 7, 22, (40, 30, 24))
for i in range(3):
    caixa(*em(cx, cy, a, 36 + i * 34, 72), a + 1.57, 76, 6, 34, (120, 98, 72))
    for t in range(-30, 31, 15): caixa(*em(cx, cy, a, 36 + i * 34, 72 + t), a, 18, 7, 35, (170, 164, 148), .15)

# Saúde: casa de cura, lençóis brancos no varal e canteiros de erva
cx, cy = centro[:] = sedes['cura']; a = .2
telhado(cx, cy - 42, a, 178, 100, FIBRO, 58, listra=16, ferr=.15)
caixa(*em(cx, cy, a, 0, -42), a, 46, 14, 92, (158, 52, 42), .04); caixa(*em(cx, cy, a, 0, -42), a, 14, 46, 92, (158, 52, 42), .04)
for i in range(4):
    for j in range(2):
        q = em(cx, cy, a, -66 + i * 44, 48 + j * 38); caixa(*q, a, 36, 28, 3, (96, 74, 54), .12)
        for _ in range(9): redondo(q[0] + R(-13, 13), q[1] + R(-9, 9), R(5, 8), 9, ((96, 134, 76), (128, 148, 100), (112, 104, 140))[(i + j) % 3], 5)
for t in range(-44, 45, 30): caixa(*em(cx, cy, a, 118, t), a + 1.57, 25, 12, 32, (224, 222, 212), .05)

# Construção: galpão aberto da carpintaria, pilhas de tábua, toras e serragem
cx, cy = centro[:] = sedes['carpintaria']; a = 1.35
terreiro(cx + 20, cy + 40, 90, (192, 166, 122))
telhado(*em(cx, cy, a, -40, -34), a, 132, 92, MADEIRA, 56, listra=22)
for i in range(3):
    for k in range(5): caixa(*em(cx, cy, a, 34 + i * 4, -58 + i * 36 + k * 6.5), a, 96, 5, 14 + k % 2 * 3, (198, 164, 112), .1)
for k in range(5): caixa(*em(cx, cy, a, -30, 46 + k * 17), a, 150 - k * 8, 15, 18 + k, (130, 100, 70), .14)
for u in (50, 92):
    caixa(*em(cx, cy, a, u, 62), a + .2, 7, 54, 22, (112, 88, 62))

# Manufatura: forja com chaminé grossa, bigorna, carvão e monte de sucata
cx, cy = centro[:] = sedes['oficina']; a = .5
caixa(*em(cx, cy, a, -64, -34), a, 38, 38, 160, (116, 82, 66), .12); redondo(*em(cx, cy, a, -64, -34), 11, 164, (30, 24, 22))
redondo(*em(cx, cy, a, -20, 128), 40, 14, (42, 40, 40), 14)
caixa(*em(cx, cy, a, 46, 118), a, 42, 17, 24, (70, 74, 80), .1)
for _ in range(46):
    caixa(*em(cx, cy, a, R(-150, -80), R(64, 136)), R(0, 3), R(10, 38), R(6, 16), R(6, 22), ((150, 156, 158), (128, 78, 52), (84, 92, 98), (96, 112, 116))[int(rng.integers(4))], .18)

# Defesa: casa da guarda, pátio de treino com alvos e bonecos, armeiro
cx, cy = centro[:] = sedes['guarda']; a = .05
telhado(cx - 52, cy - 8, a + 1.57, 164, 96, ZINCO, 64, listra=15, ferr=.55)
caixa(*em(cx, cy, a, -52, -66), a, 58, 58, 136, (108, 90, 68), .1, listra=19, borda=7)
terreiro(cx + 84, cy + 10, 90, (176, 148, 108))
for i in range(3):
    q = em(cx, cy, a, 130, -48 + i * 48)
    redondo(*q, 19, 26, (222, 210, 182)); redondo(*q, 12, 27, (160, 60, 46)); redondo(*q, 5, 28, (222, 210, 182))
for v in (-20, 34):
    q = em(cx, cy, a, 58, v); caixa(*q, a, 40, 8, 34, (110, 84, 58)); redondo(*q, 10, 46, (170, 142, 96), 8)
for k in range(6): caixa(*em(cx, cy, a, 40 + k * 14, 70), a + 1.57, 46, 5, 30, (92, 70, 50))

# Saber: biblioteca de telhado alto e claraboias, placas solares, cisterna e mesa de leitura
cx, cy = centro[:] = sedes['biblioteca']; a = -.12
telhado(cx - 10, cy - 30, a, 196, 108, TELHA, 70)
for u in (-62, 0, 62): caixa(*em(cx, cy, a, u - 10, -8), a, 30, 22, 98, (150, 182, 190), .03, borda=4)     # claraboias
for u in (-48, 2): caixa(*em(cx, cy, a, u - 6, -56), a, 40, 28, 100, (52, 66, 92), .04, listra=10, borda=4)
redondo(*em(cx, cy, a, 110, -30), 27, 44, (96, 104, 108))                                              # água da chuva
redondo(*em(cx, cy, a, 110, -30), 20, 46, (60, 82, 90))
caixa(*em(cx, cy, a, -30, 62), a, 92, 30, 20, (132, 104, 72), .1, borda=3)
for v in (38, 86): caixa(*em(cx, cy, a, -30, v), a, 92, 11, 11, (108, 84, 60), .12)
for u in (-58, -38, -8, 4): caixa(*em(cx, cy, a, u, 62 + R(-6, 6)), a + R(-.5, .5), 13, 10, 24, (206, 196, 170), .08, borda=2)
copa(*amplia(*em(cx, cy, a, 66, 70)), 46 * ESCALA, (74, 102, 48))

# Patrulha: entreposto com lona, caixotes, barris e uma carroça
cx, cy = centro[:] = sedes['entreposto']; a = .55
telhado(*em(cx, cy, a, -34, -26), a, 150, 96, MADEIRA, 56, listra=24)
caixa(*em(cx, cy, a, 68, -26), a, 66, 104, 44, (74, 104, 122), .1, listra=26)
for _ in range(16): caixa(*em(cx, cy, a, R(-100, 30), R(42, 82)), a + R(-.3, .3), R(16, 28), R(16, 26), R(12, 26), (146, 112, 74), .12, borda=4)
for k in range(5): redondo(*em(cx, cy, a, -120, -48 + k * 24), 11, 22, (112, 78, 52))
q = em(cx, cy, a, 82, 62); caixa(*q, a, 70, 40, 24, (126, 96, 64), .14, borda=5)
for u in (-22, 22):
    for v in (-24, 24): caixa(*em(q[0], q[1], a, u, v), a, 22, 8, 26, (52, 40, 30))
caixa(*em(q[0], q[1], a, 58, 0), a, 52, 6, 20, (110, 84, 58))

caixa, redondo, terreiro = caixa_1, redondo_1, terreiro_1

# casa comunal, redonda
px, py = comunal
s, dx, dy = carimbo(px, py, 165)
d = np.hypot(dx, dy) / 150; ang = np.arctan2(dy, dx)
m = (d < 1).astype(F)
h = 70 + 70 * np.clip(1 - d, 0, 1) + 1.5 * np.sin(ang * 40)
k = 1 + .06 * N4[s] + .07 * N12[s] + .05 * np.sin(ang * 40) + .06 * np.sin(d * 34)
tinta = np.array((140, 94, 70), F) * k[..., None]
mofo = np.clip(N34[s] - .5, 0, .6)[..., None]
poe(s, m, h, tinta * (1 - mofo) + np.array([92, 88, 66], F) * mofo)
caixa(px, py, .4, 30, 30, 145, (86, 70, 54))
ocupado[s] = np.maximum(ocupado[s], (d < 1.1).astype(F))

# praça da assembleia: largo calçado, palco discreto num canto, bancos voltados para ele
px, py = praca_c; PA = -.13; HW, HH = 300, 255
def P(u, v): return (px + u * math.cos(PA) - v * math.sin(PA), py + u * math.sin(PA) + v * math.cos(PA))
s, dx, dy = carimbo(px, py, 440)
u_ = dx * math.cos(PA) + dy * math.sin(PA); v_ = -dx * math.sin(PA) + dy * math.cos(PA)
d = (np.abs(u_ / HW) ** 5 + np.abs(v_ / HH) ** 5) ** .2 + N34[s] * .018 + N12[s] * .012       # quadrado de cantos gastos
a = np.clip((1.03 - d) / .05, 0, 1)[..., None]
cor[s] = cor[s] * (1 - a) + np.array([150, 128, 96], F) * a * (1 + .08 * N4[s] + .08 * N12[s])[..., None]
ocupado[s] = np.maximum(ocupado[s], (d < 1.08).astype(F))
for lin, v in enumerate(range(-HH + 14, HH - 8, 25)):                                           # calçamento de pedras
    for u in range(-HW + 14 + (lin % 2) * 15, HW - 8, 30):
        uu, vv = u + R(-4, 4), v + R(-3, 3)
        if (abs(uu / HW) ** 5 + abs(vv / HH) ** 5) ** .2 > .95 or rng.random() < .07: continue
        x, y = P(uu, vv); g = R(-14, 16)
        caixa(x, y, PA + R(-.25, .25), R(21, 27), R(17, 22), 1, (172 + g, 158 + g, 132 + g), .07, borda=3)
# meio-fio de pedra, aberto nas entradas
for k in range(220):
    t = k / 220 * 6.283; c_, s_ = math.cos(t), math.sin(t)
    r = (abs(c_) ** 5 + abs(s_) ** 5) ** -.2
    u, v = c_ * r * (HW + 6), s_ * r * (HH + 6)
    if abs(u + 40) < 52 and v < 0 or abs(v - 20) < 52 and u < 0: continue                       # entradas
    x, y = P(u, v); caixa(x + R(-2, 2), y + R(-2, 2), R(0, 3), R(12, 17), R(10, 14), R(8, 13), (148, 142, 128), .12)

# palco: canto sudeste, um degrau, assoalho, encosto de tábuas e um púlpito
su, sv = 190, 152
face = math.atan2(-sv, -su)                                      # de onde fala para a plateia
def E(f, l): return P(su + f * math.cos(face) - l * math.sin(face), sv + f * math.sin(face) + l * math.cos(face))
ang = face + PA
caixa(*E(48, 0), ang, 26, 104, 9, (128, 104, 76), .1, borda=3)                                  # degrau
caixa(*E(-4, 0), ang, 84, 168, 17, (112, 88, 62), .08, borda=5)
for l in range(-72, 73, 18): caixa(*E(-4, l), ang, 74, 16, 19, (162, 134, 98), .11, borda=2)
caixa(*E(-46, 0), ang, 13, 180, 52, (104, 80, 56), .1, listra=17)                               # encosto
caixa(*E(22, 0), ang, 17, 30, 36, (86, 64, 44), .06, borda=3)                                   # púlpito
caixa(*E(23, 0), ang, 9, 17, 38, (208, 198, 170), .04)
for l in (-98, 98):                                                                             # lampiões
    x, y = E(-34, l); caixa(x, y, ang, 10, 10, 62, (60, 50, 40)); caixa(x, y, ang, 17, 17, 70, (232, 184, 90), .04, borda=3)

# bancos em meia-lua voltados para o palco, com um corredor no meio
for raio in (128, 196, 264, 332):
    larg = 56
    passo_a = (larg + 16) / raio
    for lado in (-1, 1):
        for k in range(8):
            t = 20 / raio + passo_a * (k + .5)
            if t > .78: break
            a_ = face + lado * t
            u, v = su + math.cos(a_) * raio, sv + math.sin(a_) * raio
            if abs(u) > HW - 34 or abs(v) > HH - 30: continue
            x, y = P(u, v)
            caixa(x, y, a_ + PA + 1.5708 + R(-.035, .035), larg, 17, 11, (116, 88, 60), .13, borda=2)
            caixa(x, y, a_ + PA + 1.5708, larg - 8, 6, 12, (146, 114, 80), .1)

# fogueira das festas num canto e canteiros de flor junto ao meio-fio
x, y = P(-222, 172)
for k in range(10):
    t = k / 10 * 6.28; caixa(x + math.cos(t) * 30, y + math.sin(t) * 30, t, R(13, 18), R(11, 15), 10, (130, 126, 116), .12)
s, dx, dy = carimbo(x, y, 40); a = np.clip((24 - np.hypot(dx, dy) + N12[s] * 4) / 8, 0, 1)[..., None]
cor[s] = cor[s] * (1 - a) + np.array([42, 34, 28], F) * a
for _ in range(6): caixa(x + R(-9, 9), y + R(-9, 9), R(0, 3), R(18, 28), 6, 8, (72, 52, 38))
for u, v, comp in ((150, -232, 120), (274, -70, 110), (-20, 236, 130)):
    x, y = P(u, v); vert = abs(u) > 250
    caixa(x, y, PA + (1.5708 if vert else 0), comp, 26, 6, (92, 70, 52), .1, borda=4)
    for _ in range(16):
        q = R(-comp / 2 + 8, comp / 2 - 8); qx, qy = P(u + (R(-6, 6) if vert else q), v + (q if vert else R(-6, 6)))
        copa(qx, qy, R(6, 10), ((92, 122, 56), (186, 96, 86), (204, 176, 84), (150, 118, 160))[int(rng.integers(4))], z=13, miolo=0)
praca_arvores = [(P(-262, -214), 68), (P(262, -224), 56), (P(-290, -40), 40), (P(292, -6), 36)]

# ---------- horta: junto ao muro e ao riacho, canteiros desiguais ----------
m = entorta(poligono(horta_pts), 14, N34)
pinta(ndimage.gaussian_filter(m, 4), (134, 108, 78))
ocupado = np.maximum(ocupado, m)
# cada canteiro é um pedaço da horta, com o seu rumo e a sua planta
sementes = []
for j, y in enumerate(range(712, 815, 30)):
    for x in range(356 + (j % 2) * 18, 462, 36):
        q = S(x + R(-10, 10), y + R(-9, 9))
        if m[int(q[1]), int(q[0])] > .5: sementes.append(q)
x0, y0 = (int(v) for v in S(325, 682)); x1, y1 = (int(v) for v in S(482, 835))
janela = np.s_[y0:y1, x0:x1]
qx_ = xx[janela] + N90[janela] * 9 + N34[janela] * 4; qy_ = yy[janela] + N34[janela] * 9
dist = np.stack([np.hypot(qx_ - a, qy_ - b) for a, b in sementes])
dono = np.full((H, W), -1, np.int16); ordem = np.sort(dist, axis=0)
dono[janela] = np.where((ordem[1] - ordem[0] > 17) & (ndimage.binary_erosion(m[janela] > .5, iterations=14)), dist.argmin(0), -1)
del dist, ordem, qx_, qy_
cultivos = [(92, 118, 52), (118, 134, 62), (70, 100, 50), (146, 138, 66), (84, 112, 70), (126, 120, 58), None]
for i, (cx, cy) in enumerate(sementes):
    tom = cultivos[int(rng.integers(len(cultivos)))]
    dono_i = ndimage.binary_erosion(dono[janela] == i, iterations=3)
    terra = np.array((102, 80, 58) if tom else (122, 98, 72), F) * (1 + .09 * N4[janela] + .07 * N12[janela] + R(-.08, .08))[..., None]
    poe(janela, dono_i.astype(F), np.full(dono_i.shape, 2, F), terra)
    a = R(-.45, .35); ca, sa = math.cos(a), math.sin(a); passo = R(22, 28)
    for v in np.arange(-190, 190, passo):
        for u in np.arange(-190, 190, 9 if tom else 34):
            px, py = cx + u * ca - v * sa + R(-2, 2), cy + u * sa + v * ca + R(-2, 2)
            ix_, iy_ = int(px), int(py)
            if not (10 <= ix_ < W - 10 and 10 <= iy_ < H - 10) or dono[iy_, ix_] != i: continue
            if tom is None:
                if rng.random() < .25: copa(px, py, R(5, 9), (110, 112, 60), z=5, miolo=0)   # canteiro em descanso
            elif rng.random() < .93:
                copa(px, py, R(10, 13.5), tom, z=9, miolo=0)
# cerca de varas, falhada, um paiol e uns pés de fruta
for x, y, ang in passos(horta_pts, 38):
    if rng.random() < .8: caixa(x + R(-6, 6), y + R(-6, 6), ang + R(-.3, .3), R(8, 30), 7, 20, (104, 86, 62))
(lambda *a, **k: None)( 96, 70, 36, (118, 98, 76), .1, cumeeira=20, listra=16)
pomar = [(S(x, y), r) for x, y, r in ((386,686,40),(414,690,32),(462,830,36),(446,912,34),(350,690,30))]

# ---------- muro de troncos, portões e vigias ----------
perto_portao = lambda x, y: any(math.hypot(x - a, y - b) < 62 for a, b in portoes)
for x, y, ang in passos(muro, 15):
    if perto_portao(x, y): continue
    s, dx, dy = carimbo(x + R(-2, 2), y + R(-2, 2), 16)
    d = np.hypot(dx, dy) / R(10, 13.5)
    poe(s, (d < 1).astype(F), 62 + R(-6, 8) - 14 * d * d, np.array((132, 108, 80), F) * (1 + .12 * N4[s] + R(-.14, .1) - .18 * (d > .72))[..., None])
for p, ang in zip(portoes, (-1.3, -.05, .72)):
    ex, ey = math.cos(ang), math.sin(ang)
    for l in (-1, 1): caixa(p[0] + ex * 64 * l, p[1] + ey * 64 * l, ang, 30, 30, 86, (108, 86, 62))
    caixa(p[0] - ex * 12 + 14 * ey, p[1] - ey * 12 - 14 * ex, ang + .45, 104, 16, 50, (122, 98, 70), .1, listra=17)
for (vx, vy, a, z) in ((728, 728, .5, 138), (300, 748, -.75, 138), (628, 1122, .9, 108)):
    px, py = S(vx, vy)
    caixa(px, py, a, z, z, 150, (118, 98, 74), .1, listra=21, borda=9)
    caixa(px, py, a, z * .66, z * .66, 186, (134, 130, 120), .08, cumeeira=24, listra=14, ferrugem=.6)

# ---------- Castelinho: ruína de pedra ----------
px, py = S(684, 1066); a = -.2
def Q(u, v): return (px + u * math.cos(a) - v * math.sin(a), py + u * math.sin(a) + v * math.cos(a))
pinta(entorta(poligono([Q(-135, -125), Q(135, -125), Q(135, 125), Q(-135, 125)]), 10, N34), (104, 100, 82), .85)
for x1, y1, x2, y2 in ((-135,-125,135,-125), (-135,-125,-135,125), (135,-125,135,40), (-135,125,-20,125), (70,125,135,125), (-135,-10,-10,-10)):
    for x, y, _ in passos([Q(x1, y1), Q(x2, y2)], 17):
        if rng.random() > .1: caixa(x + R(-3, 3), y + R(-3, 3), R(0, 3), R(20, 28), R(18, 26), R(48, 84), (150, 142, 124), .14)
for _ in range(120):
    q = Q(R(-60, 230), R(-40, 230)); caixa(*q, R(0, 3), R(7, 22), R(6, 18), R(4, 13), (138, 132, 116), .15)

ocupado = np.maximum(ocupado, poligono([Q(-175, -165), Q(180, -165), Q(180, 185), Q(-175, 185)]))

# ---------- cais sobre estacas, acima da água ----------
ix, iy = S(566, 1072)
dx_, dy_ = -.66, .75; ang = math.atan2(dy_, dx_)
L = 800
for t in range(40, L, 88):
    for l in (-52, 52):
        x, y = ix + dx_ * t - dy_ * l, iy + dy_ * t + dx_ * l
        caixa(x, y, ang, 22, 22, 40, (64, 50, 36), .12)
for t in range(0, L, 23):
    x, y = ix + dx_ * t, iy + dy_ * t
    caixa(x + R(-2, 2), y + R(-2, 2), ang + R(-.015, .015), 20, 112 + R(-6, 6), 62, (146, 122, 92), .13)
fx, fy = ix + dx_ * (L + 60), iy + dy_ * (L + 60)
for t in range(-130, 131, 23):
    caixa(fx - dy_ * t, fy + dx_ * t, ang + 1.5708, 20, 126 + R(-6, 6), 62, (142, 118, 90), .13)
for l in (-120, 0, 120):
    caixa(fx - dy_ * l + dx_ * 58, fy + dx_ * l + dy_ * 58, ang, 24, 24, 92, (70, 54, 40), .12)

def canoa(x, y, a, l, z):
    s, dx, dy = carimbo(x, y, l * .6)
    u = dx * math.cos(a) + dy * math.sin(a); v = -dx * math.sin(a) + dy * math.cos(a)
    meia = l * .15 * np.clip(1 - (u / (l / 2)) ** 2, 0, 1)
    m = (np.abs(u) < l / 2) & (np.abs(v) < meia)
    fundo = np.abs(v) < meia - 7
    h = np.where(fundo, z - 9, z + 6) + 0 * u
    tinta = np.where(fundo[..., None], np.array((74, 56, 40), F), np.array((126, 100, 74), F)) * (1 + .1 * N4[s] + .07 * N12[s])[..., None]
    banco = (np.abs(np.abs(u) - l * .15) < 5) & m
    tinta = np.where(banco[..., None], np.array((138, 114, 86), F), tinta)
    poe(s, m.astype(F), np.where(banco, z + 5, h), tinta)

# ---------- pinguela sobre o canal e um jirau de pesca na lagoinha ----------
pa, pb = S(292, 941), S(348, 932)              # na praia, afastada do muro
pang = math.atan2(pb[1] - pa[1], pb[0] - pa[0])
for x, y, _ in passos([pa, pb], 21):
    caixa(x + R(-2, 2), y + R(-2, 2), pang + R(-.04, .04), 18, 68 + R(-6, 6), 30, (140, 116, 86), .13)
for t in range(0, 150, 22):
    x, y = S(440, 866); caixa(x - t, y + t * .1, .1, 18, 62, 24, (136, 112, 84), .13)
canoa(*S(362, 868), .5, 150, 12)

# ---------- canoas ----------
for x, y, a, l in ((236,952,-.55,190),(258,942,-.42,165),(286,968,-.3,175),(318,976,.15,150)):
    canoa(*S(x, y), a + 1.25, l, 16)
for t, l, a in ((330, 120, 0), (520, -118, .12), (660, 122, -.08)):
    canoa(ix + dx_ * t - dy_ * l, iy + dy_ * t + dx_ * l, ang + a, 180, 14)
canoa(*S(330, 1030), -.35, 170, 14)

# ---------- redes secando perto da água; bancadas junto à oficina ----------
for k in range(4):
    x, y = S(478 + k * 17, 1000 + k * 11)
    for l in (-44, 44): caixa(x + l * .5, y - l * .8, 0, 11, 11, 34, (96, 80, 60))
    caixa(x, y, -1.01, 100, 22, 34, (92, 96, 88), .35, listra=9)
# ---------- varais, hortas pequenas e pegadas na praia ----------
for _ in range(1400):
    x, y = R(0, W), R(0, H)
    if praia[int(y), int(x)] > .6:
        caixa(x, y, R(0, 3), R(5, 16), R(3, 7), R(2, 6), (120, 100, 76) if rng.random() < .6 else (176, 170, 154), .1)

# ---------- mata ----------
VERDES = [(54, 74, 36), (66, 86, 40), (46, 68, 40), (76, 92, 44), (58, 80, 48), (86, 96, 52), (40, 60, 36)]
caminhos = np.zeros((H, W), F)
for t in trilhas: caminhos = np.maximum(caminhos, linha(t, 100))
veda = (caminhos > .5) | (lago > .5) | (praia > .25) | (linha(riacho, 70) > .5) | (ocupado > .5)
veda |= (ndimage.distance_transform_edt(linha(muro, 8) < .5) < 46)
livre = (clareira < .5) & (derrubado < .5) & ~veda

def arvore(x, y, r):
    tom = VERDES[int(np.clip(3 + N600[int(y), int(x)] * 1.6 + rng.normal() * 1.3, 0, len(VERDES) - 1))]
    k = 1 + N240[int(y), int(x)] * .06 + R(-.07, .07)
    copa(x, y, r, tuple(c * k for c in tom), miolo=int(R(5, 9)))

pontos = [(x + R(-24, 24), y + R(-24, 24)) for y in range(-20, H + 20, 52) for x in range(-20, W + 20, 52)]
for i in rng.permutation(len(pontos)):
    x, y = pontos[i]
    ix_, iy_ = int(np.clip(x, 0, W - 1)), int(np.clip(y, 0, H - 1))
    if not livre[iy_, ix_]: continue
    r = R(64, 100) if rng.random() < .07 else R(28, 56)
    if dist_fora[iy_, ix_] > 0 and dist_fora[iy_, ix_] - corte[iy_, ix_] < r * .6: r *= .6   # borda: árvores menores
    arvore(x, y, r)

borda_poca = (lodo > .15) & ~(caminhos > .5)
ys_, xs_ = np.nonzero(borda_poca)
for i in rng.choice(len(xs_), 330, replace=False):
    bx, by = float(xs_[i]), float(ys_[i])
    for _ in range(int(R(2, 7))):
        copa(bx + R(-18, 18), by + R(-18, 18), R(5, 10), (116, 126, 62) if rng.random() < .7 else (142, 130, 76), z=R(8, 22), miolo=1)
ys_, xs_ = np.nonzero(ndimage.binary_erosion(lagoinha > .5, iterations=18))
for i in rng.choice(len(xs_), 26, replace=False):
    bx, by = float(xs_[i]), float(ys_[i])
    for _ in range(int(R(3, 12))):
        s_ = carimbo(bx + R(-30, 30), by + R(-30, 30), 10)
        if s_:
            sl, dx, dy = s_; poe(sl, (np.hypot(dx, dy) < R(4, 9)).astype(F), 1 + 0 * dx, np.array((92, 120, 62), F))

# rebrota no que já foi derrubado, em touceiras; tocos e toras
for _ in range(5200):
    x, y = R(0, W - 1), R(0, H - 1); i, j = int(y), int(x)
    if derrubado[i, j] < .5 or veda[i, j] or dist_fora[i, j] < 235: continue
    idade = N240[i, j] + N90[i, j] * .6
    if idade > .45:
        copa(x, y, R(9, 30) * min(1.4, idade), (84, 106, 50) if rng.random() < .6 else (66, 92, 44), miolo=4)
for _ in range(1700):
    x, y = R(0, W - 1), R(0, H - 1); i, j = int(y), int(x)
    if derrubado[i, j] < .5 or veda[i, j]: continue
    s, dx, dy = carimbo(x, y, 22); d = np.hypot(dx, dy) / R(8, 17)
    poe(s, (d < 1).astype(F), 11 + 0 * d, np.where((d < .7)[..., None], np.array((172, 146, 108), F), np.array((86, 66, 46), F)) * (1 + .12 * N4[s])[..., None])
    if rng.random() < .04:
        a = R(0, 3)
        for k in range(int(R(1, 5))):
            caixa(x + 30 - math.sin(a) * k * 19, y + math.cos(a) * k * 19, a, R(90, 190), 17, 17 + k, (126, 100, 72), .14)

# árvores e arbustos dentro do muro
for (px, py), r in pomar: copa(px, py, r, (78, 108, 46))
for _ in range(520):
    x, y = R(0, W - 1), R(0, H - 1); i, j = int(y), int(x)
    if clareira[i, j] < .5 or dentro[i, j] < .5 or veda[i, j]: continue
    if N240[i, j] + N90[i, j] * .5 > .25: arvore(x, y, R(16, 40))
    elif rng.random() < .25: copa(x, y, R(8, 18), (88, 104, 56), miolo=3)
for q, r in praca_arvores: arvore(*q, r)
arvore(*S(470, 915), 60)
# coqueiros e bananeiras
for sx, sy, n in ((668,1108,12),(112,990,8),(214,918,2),(778,802,7),(470,918,4)):
    for _ in range(n):
        x, y = S(sx + R(-34, 34), sy + R(-24, 24))
        if not (0 <= x < W and 0 <= y < H) or lago[int(y), int(x)] > .5: continue
        z, r = R(70, 110), R(56, 86)
        for k in range(9):
            a = k / 9 * 6.28 + R(-.25, .25)
            for t in range(6, int(r), 6):
                larg = 11 * math.sin(math.pi * t / r) + 2
                s_ = carimbo(x + math.cos(a) * t, y + math.sin(a) * t, larg)
                if s_ is None: continue
                s, dx, dy = s_; d = np.hypot(dx, dy) / larg
                poe(s, (d < 1).astype(F), z - (t / r) ** 2 * 38 - d * 4 + 0 * d, np.array((96, 116, 52), F) * (1 + .1 * N4[s])[..., None])

# ---------- luz: sol vindo do noroeste, sombras projetadas ----------
print('iluminando…')
cor += (N4 * 1.6)[..., None]
h = ndimage.gaussian_filter(alt, 1.6)
gy, gx = np.gradient(h)
nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
lam = np.clip((gx * .55 + gy * .55 + .63) * nz, 0, 1)
sombra = np.zeros((H, W), F)
for k in range(1, 34):
    d = k * 4
    viz = np.zeros_like(h); viz[d:, d:] = h[:-d, :-d]
    np.maximum(sombra, np.clip((viz - d * .72 - h) / 9, 0, 1), out=sombra)
sombra = ndimage.gaussian_filter(sombra, 3.2)
ao = np.clip((ndimage.uniform_filter(h, 70) - h) / 60, 0, 1)
luz = .50 + .80 * lam * (1 - sombra * .92)
cor *= luz[..., None]
cor *= (1 - ao * .28)[..., None]
cor += np.array([-7, -2, 9], F) * (sombra * .8)[..., None]
del h, gx, gy, nz, lam, sombra, ao

# ---------- aparência de foto de satélite ----------
for c in range(3):
    cor[..., c] = ndimage.gaussian_filter(cor[..., c], 1.1)
    cor[..., c] += (cor[..., c] - ndimage.gaussian_filter(cor[..., c], 5)) * .35
cinza = cor @ np.array([.3, .59, .11], F)
cor = cinza[..., None] + (cor - cinza[..., None]) * .9
cor = cor * 1.06 + np.array([9, 11, 15], F)                      # névoa leve
cor += (N4 * 1.5 + N600 * 3.5)[..., None]
foto = Image.fromarray(np.clip(cor, 0, 255).astype(np.uint8))
foto.save(os.path.join(AQUI, 'comuna-battlemap.jpg'), quality=87)

grade = foto.copy().convert('RGBA'); veu = Image.new('RGBA', foto.size, (0, 0, 0, 0)); d = ImageDraw.Draw(veu)
for x in range(G, W, G): d.line([(x, 0), (x, H)], fill=(240, 244, 232, 40), width=2)
for y in range(G, H, G): d.line([(0, y), (W, y)], fill=(240, 244, 232, 40), width=2)
grade = Image.alpha_composite(grade, veu).convert('RGB')
grade.save(os.path.join(AQUI, 'comuna-battlemap-grade.jpg'), quality=87)

nomes = grade.copy(); d = ImageDraw.Draw(nomes)
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 66)
for t, x, y in (('Castelinho (ruína)',684,1100),('Casa comunal',541,992),('Oficina e forja',690,716),('Paiol e criação',494,770),('Cozinha',592,894),('Casa de cura',470,906),('Carpintaria',682,846),('Casa da guarda',512,672),('Biblioteca',690,930),('Entreposto',596,1060),('Redes',478,1048),('Praça da assembleia',655,956),('Palco',702,1022),('Horta',402,762),
                ('Portão do morro',450,636),('Portão das canoas',236,868),('Portão da água',556,1028),('Cais',458,1150),('Praia',372,984),
                ('Riacho (água doce)',290,630),('Vigia',316,724),('Vigia',728,690),('Lagoa da Conceição',300,1180),('Lagoa de dentro',378,872)):
    d.text(S(x, y), t, font=f, anchor='mm', fill='white', stroke_width=7, stroke_fill=(12, 12, 10))
nomes.resize((2400, round(2400 * H / W)), Image.LANCZOS).save(os.path.join(AQUI, 'comuna-battlemap-nomes.jpg'), quality=87)
print('pronto')
