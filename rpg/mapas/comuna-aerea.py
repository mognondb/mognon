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
for q, raio in ((S(645, 978), 320), (S(541, 952), 185), (S(685, 742), 190), (S(684, 1066), 210)):
    livres[np.hypot(xx - q[0], yy - q[1]) < raio] = 0
for t in ruas: livres *= 1 - linha(t, 84)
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
            if len(casas) < 30 and tenta(x - math.sin(a) * d * lado, y + math.cos(a) * d * lado, a + R(-.2, .2), w, h, material(), (x, y)):
                k += int((w + (R(18, 36) if rng.random() < .65 else R(80, 130))) / 12)
            else:
                k += 3
print('casas:', len(casas))

grande = (685, 742, .5, 250, 178, ZINCO)
praca_c = S(645, 978); comunal = S(541, 952)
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

# praça: terra batida irregular, bancos, fogo e tablado
px, py = praca_c
s, dx, dy = carimbo(px, py, 380)
d = np.hypot(dx, dy) + N90[s] * 34 + N34[s] * 16 + N12[s] * 6
a = np.clip((300 - d) / 70, 0, 1)[..., None]
chao = mistura([(150, 128, 96), (174, 152, 116), (190, 170, 134)], np.clip(.5 + N90[s] * .22 + N34[s] * .18 + N4[s] * .1, 0, 1))
cor[s] = cor[s] * (1 - a) + chao * a
ocupado[s] = np.maximum(ocupado[s], (np.hypot(dx, dy) < 290).astype(F))
for raio, n in ((112, 7), (176, 11)):
    for k in range(n):
        t = .75 + k / n * 6.28 * .78 + R(-.05, .05)
        caixa(px + math.cos(t) * raio, py + math.sin(t) * raio, t + 1.5708 + R(-.08, .08), R(52, 66), 15, 9, (110, 86, 62), .14)
caixa(px + 215, py - 14, .06, 74, 150, 18, (128, 106, 80), .1, listra=19, borda=4)
for k in range(11):
    t = k / 11 * 6.28; caixa(px + math.cos(t) * 34, py + math.sin(t) * 34, t, R(14, 20), R(12, 16), 10, (138, 134, 124), .12)
s, dx, dy = carimbo(px, py, 60); d = np.hypot(dx, dy)
a = np.clip((30 - d + N12[s] * 5) / 10, 0, 1)[..., None]
cor[s] = cor[s] * (1 - a) + np.array([44, 36, 30], F) * a
for _ in range(7):
    caixa(px + R(-12, 12), py + R(-12, 12), R(0, 3), R(20, 34), 6, 8, (70, 52, 38))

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
caixa(*S(344, 726), 1.2, 96, 70, 36, (118, 98, 76), .1, cumeeira=20, listra=16)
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
pa, pb = S(292, 925), S(348, 916)
pang = math.atan2(pb[1] - pa[1], pb[0] - pa[0])
for x, y, _ in passos([pa, pb], 21):
    caixa(x + R(-2, 2), y + R(-2, 2), pang + R(-.04, .04), 18, 68 + R(-6, 6), 30, (140, 116, 86), .13)
for t in range(0, 150, 22):
    x, y = S(440, 866); caixa(x - t, y + t * .1, .1, 18, 62, 24, (136, 112, 84), .13)
canoa(*S(362, 868), .5, 150, 12)

# ---------- canoas ----------
for x, y, a, l in ((236,952,-.55,190),(258,942,-.42,165),(286,952,-.3,175),(318,958,.15,150)):
    canoa(*S(x, y), a + 1.25, l, 16)
for t, l, a in ((330, 120, 0), (520, -118, .12), (660, 122, -.08)):
    canoa(ix + dx_ * t - dy_ * l, iy + dy_ * t + dx_ * l, ang + a, 180, 14)
canoa(*S(330, 1030), -.35, 170, 14)

# ---------- redes secando perto da água; bancadas junto à oficina ----------
for k in range(4):
    x, y = S(478 + k * 17, 1000 + k * 11)
    for l in (-44, 44): caixa(x + l * .5, y - l * .8, 0, 11, 11, 34, (96, 80, 60))
    caixa(x, y, -1.01, 100, 22, 34, (92, 96, 88), .35, listra=9)
for x, y, a, w, h in ((712,772,.5,110,34),(700,786,.5,90,30),(652,722,1.7,120,28),(668,706,.2,70,44)):
    caixa(*S(x, y), a, w, h, 22, (122, 96, 68), .16, listra=14)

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
arvore(*S(618, 942), 92); arvore(*S(470, 915), 60)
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
for t, x, y in (('Castelinho (ruína)',684,1100),('Casa comunal',541,992),('Oficina',690,716),('Redes',478,1048),('Praça',645,916),('Horta',402,762),
                ('Portão do morro',450,636),('Portão das canoas',236,868),('Portão da água',556,1028),('Cais',458,1150),('Praia',372,984),
                ('Riacho (água doce)',290,630),('Vigia',316,724),('Vigia',728,690),('Lagoa da Conceição',300,1180),('Lagoa de dentro',378,872)):
    d.text(S(x, y), t, font=f, anchor='mm', fill='white', stroke_width=7, stroke_fill=(12, 12, 10))
nomes.resize((2400, round(2400 * H / W)), Image.LANCZOS).save(os.path.join(AQUI, 'comuna-battlemap-nomes.jpg'), quality=87)
print('pronto')
