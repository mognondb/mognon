"""Mapa de expedições: 50 x 50 km em volta da Comuna, com pontos de recurso e perigo.
Uso: python3 -I expedicoes.py <pasta de trabalho>. Imagem: Sentinel-2 cloudless (EOX, CC BY 4.0); relevo: Terrain Tiles (AWS)."""
import io, math, sys, os, glob, base64, html, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont

TMP = sys.argv[1]
AQUI = os.path.dirname(os.path.abspath(__file__))
LAT, LON, LADO = -27.518, -48.442, 50.0          # Comuna, lado em km
dlat = LADO / 2 / 111.0; dlon = LADO / 2 / (111.32 * math.cos(math.radians(LAT)))
W, E, N, S = LON - dlon, LON + dlon, LAT + dlat, LAT - dlat

def xy(lon, lat, z):
    n = 2 ** z; r = math.radians(lat)
    return (lon + 180) / 360 * n, (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n

def mosaico(z, url):
    x0, y0 = xy(W, N, z); x1, y1 = xy(E, S, z)
    def get(t):
        for i in range(4):
            try:
                req = urllib.request.Request(url.format(z=z, x=t[0], y=t[1]), headers={'User-Agent': 'atlas-map/1.0'})
                return t, Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read())).convert('RGB')
            except Exception:
                if i == 3: raise
    ts = [(x, y) for x in range(int(x0), int(x1) + 1) for y in range(int(y0), int(y1) + 1)]
    img = Image.new('RGB', ((int(x1) - int(x0) + 1) * 256, (int(y1) - int(y0) + 1) * 256))
    with ThreadPoolExecutor(6) as p:
        for (x, y), t in p.map(get, ts):
            img.paste(t, ((x - int(x0)) * 256, (y - int(y0)) * 256))
    return img.crop(tuple(round(v) for v in ((x0 - int(x0)) * 256, (y0 - int(y0)) * 256, (x1 - int(x0)) * 256, (y1 - int(y0)) * 256)))

sat = mosaico(13, 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg')
ter = mosaico(12, 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png')
a = np.asarray(ter, dtype=np.float32)
h = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
h = np.asarray(Image.fromarray(h).resize(sat.size, Image.BILINEAR))
lab, _ = ndimage.label(h <= 5.0)                 # mar 5 m acima, como no resto da campanha
mar = lab == np.bincount(lab[h <= -3]).argmax()
img = np.asarray(sat, dtype=np.float32)
azul = (img[..., 2] > img[..., 0] * 1.12) & (img.sum(-1) < 330)
alag = ndimage.binary_opening(mar & (h > 0.5) & ~ndimage.binary_dilation(azul, iterations=3), iterations=2)
out = img.copy()
out[alag] = img[alag] * 0.3 + np.array([72, 128, 150]) * 0.7
out[ndimage.binary_dilation(alag, iterations=2) & ~mar] = (200, 230, 235)
out = np.clip(out * 1.08 + 6, 0, 255)
SZ = 3000
base = Image.fromarray(out.astype(np.uint8)).resize((SZ, SZ), Image.LANCZOS)

def px(lat, lon):
    x0, y0 = xy(W, N, 13); x1, y1 = xy(E, S, 13); x, y = xy(lon, lat, 13)
    return ((x - x0) / (x1 - x0) * SZ, (y - y0) / (y1 - y0) * SZ)

# nome, lat, lon, perigo 1-3, o que pode haver, perigos
P = [
 ('Barra da Lagoa', -27.574, -48.424, 1, 'corda náutica, lona, breu, anzóis, redes', 'pescadores armados; passagem só com a maré'),
 ('Rio Vermelho', -27.497, -48.413, 1, 'arame, sementes, linha de sutura, ferramentas de roça', 'casas fechadas com tomados; mata voltando'),
 ('Sítios de Ratones', -27.512, -48.470, 1, 'serra, machado, madeira, ração, animais soltos', 'vizinhos que cobram passagem; brejo'),
 ('Lagoa da Conceição', -27.603, -48.464, 2, 'antibiótico, analgésico, sabão, potes', 'ruas alagadas; tomados dentro d\'água'),
 ('Ingleses', -27.437, -48.396, 3, 'pregos, pilhas, panos, sabão, cobertores', 'muitos tomados juntos nas ruas estreitas'),
 ('Canasvieiras', -27.428, -48.463, 2, 'remédios, cobertores, mochilas, cantis', 'saqueadores nos hotéis altos'),
 ('Jurerê', -27.442, -48.497, 2, 'placas solares, baterias, binóculo', 'matilhas de cães; cercas e armadilhas antigas'),
 ('Santo Antônio de Lisboa', -27.508, -48.519, 1, 'barcos, ostras, pedra, trocas', 'outra comunidade, desconfiada de estranhos'),
 ('Depósitos do Saco Grande', -27.548, -48.502, 2, 'cimento, canos, telhas, trancas', 'estrada aberta, sem onde se esconder'),
 ('Itacorubi', -27.582, -48.500, 2, 'pilhas, baterias, papel, fios e peças', 'mangue avançado; chão que cede'),
 ('UFSC e Hospital', -27.602, -48.522, 3, 'sementes, livros técnicos, antibiótico, bisturi', 'corredores escuros; a Mata tomou os prédios'),
 ('Morro da Cruz', -27.585, -48.536, 2, 'antenas, rádio, baterias', 'subida íngreme; quem sobe é visto de longe'),
 ('Centro', -27.597, -48.551, 3, 'cartuchos, remédios, botas, lanternas', 'hordas; o que dorme nos prédios altos'),
 ('Estreito (continente)', -27.592, -48.580, 3, 'oficinas, motores, ferramentas, ferro velho', 'travessia de barco; grupo desconhecido nas pontes'),
 ('Ceasa de São José', -27.563, -48.617, 2, 'sementes, sacos, caixas, tonéis, adubo', 'ratos e doença; outros procuram o mesmo'),
 ('Biguaçu', -27.497, -48.657, 2, 'ferro velho, pregos, couro, cavalos', 'território de gente que ninguém conhece'),
 ('Governador Celso Ramos', -27.316, -48.560, 2, 'redes, barcos, peixe seco, sal para troca', 'viagem longa pelo mar; tempestade'),
 ('Forte de Anhatomirim', -27.428, -48.566, 1, 'abrigo de pedra, armas antigas, lanternas', 'só de barco; não se sabe quem está lá'),
 ('Aeroporto', -27.668, -48.545, 3, 'lanternas, cordas, combustível, rádio comunicador', 'campo aberto; horda espalhada'),
 ('Rio Tavares e Campeche', -27.662, -48.487, 2, 'hortas abandonadas, mudas, placas solares', 'longe de casa; duas noites fora'),
]
COR = {1: (74, 140, 66), 2: (214, 146, 30), 3: (176, 40, 30)}
def fonte(n, b=True):
    nome = 'DejaVuSerif-Bold.ttf' if b else 'DejaVuSerif.ttf'
    return ImageFont.truetype(glob.glob('/usr/share/fonts/**/' + nome, recursive=True)[0], n)
d = ImageDraw.Draw(base, 'RGBA')
def t(p, s, n, fill='white'): d.text(p, s, font=fonte(n), fill=fill, anchor='mm', stroke_width=5, stroke_fill=(18, 14, 8))
o = px(LAT, LON); kmpx = SZ / LADO
for km in (5, 10, 20):
    r = km * kmpx
    for g in range(0, 360, 2 if km == 20 else 4):
        d.arc((o[0] - r, o[1] - r, o[0] + r, o[1] + r), g, g + (1.1 if km == 20 else 2), fill=(255, 240, 200, 170), width=4)
    t((o[0], o[1] - r), f'{km} km', 34, (255, 240, 200))
lista = []
for i, (nome, lat, lon, per, ach, risco) in enumerate(P, 1):
    q = px(lat, lon)
    assert 30 < q[0] < SZ - 30 and 30 < q[1] < SZ - 30, nome
    dist = math.hypot((lat - LAT) * 111.0, (lon - LON) * 111.32 * math.cos(math.radians(LAT)))
    d.ellipse((q[0] - 34, q[1] - 34, q[0] + 34, q[1] + 34), fill=COR[per], outline='white', width=6)
    d.text(q, str(i), font=fonte(34), fill='white', anchor='mm')
    lista.append((i, nome, dist, per, ach, risco, q))
d.ellipse((o[0] - 24, o[1] - 24, o[0] + 24, o[1] + 24), fill=(20, 20, 20), outline='white', width=8)
t((o[0], o[1] + 56), 'A COMUNA', 48)
y = SZ - 90; d.line((80, y, 80 + 5 * kmpx, y), fill='white', width=12); t((80 + 2.5 * kmpx, y - 44), '5 km', 40)
base.save(os.path.join(AQUI, 'expedicoes-mapa.jpg'), quality=85)

# folha A3: mapa à esquerda, legenda à direita
buf = io.BytesIO(); base.save(buf, 'JPEG', quality=86); b64 = base64.b64encode(buf.getvalue()).decode()
itens = ''.join(f'<div class="i"><b class="n p{per}">{i}</b><div><h3>{html.escape(nome)} <span>{dist:.0f} km</span></h3><p><em>Talvez haja:</em> {html.escape(ach)}</p><p class="r"><em>Perigo:</em> {html.escape(risco)}</p></div></div>'
                for i, nome, dist, per, ach, risco, q in lista)
doc = f'''<!doctype html><meta charset="utf-8"><style>
@page{{size:420mm 297mm;margin:0}} body{{margin:0;width:420mm;height:297mm;display:flex;background:#efe8d8;color:#26221b;font-family:'DejaVu Serif',serif}}
img{{width:283mm;height:283mm;margin:7mm}} aside{{flex:1;margin:7mm 6mm 0 0}}
h1{{font-size:17pt;margin:0 0 1mm;letter-spacing:.5pt}} .leg{{font-size:7.4pt;margin:0 0 2mm}} .leg i{{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 3px 0 6px}}
.i{{display:flex;gap:2mm;border-top:1px solid #b9ae98;padding:.9mm 0}} .n{{width:5.6mm;height:5.6mm;border-radius:50%;color:#fff;font-size:7.5pt;text-align:center;line-height:5.6mm;flex:none}}
.p1{{background:#4a8c42}}.p2{{background:#d6921e}}.p3{{background:#b0281e}}
h3{{margin:0;font-size:8.4pt}} h3 span{{font-weight:400;color:#7a705e;font-size:7pt}} p{{margin:0;font-size:6.9pt;line-height:1.22}} .r{{color:#7c2a1c}} .c{{font-size:5.8pt;color:#7a705e;margin-top:1.5mm}}
</style><img src="data:image/jpeg;base64,{b64}"><aside><h1>ONDE BUSCAR</h1>
<p class="leg">O que se ouve falar de cada lugar. Nada é garantido.<br><i class="p1"></i>arriscado<i class="p2"></i>perigoso<i class="p3"></i>quase ninguém volta</p>{itens}
<p class="c">Trinta anos depois, mar 5 m acima (azul-claro: alagado). Imagem: Sentinel-2 cloudless by EOX (CC BY 4.0), dados Copernicus modificados; relevo: Terrain Tiles (AWS).</p></aside>'''
open(os.path.join(TMP, 'mapa.html'), 'w').write(doc)
