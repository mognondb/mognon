"""Mapa de expedições: ilha inteira (68 x 68 km), distâncias a partir da Comuna, com pontos de recurso e perigo.
Uso: python3 -I expedicoes.py <pasta de trabalho>. Imagem: Sentinel-2 cloudless (EOX, CC BY 4.0); relevo: Terrain Tiles (AWS)."""
import io, math, sys, os, glob, base64, html, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont

TMP = sys.argv[1]
AQUI = os.path.dirname(os.path.abspath(__file__))
LAT, LON = -27.518, -48.442                      # Comuna
CLAT, CLON, LADO = -27.573, -48.675, 68.0        # centro do mapa e lado em km
dlat = LADO / 2 / 111.0; dlon = LADO / 2 / (111.32 * math.cos(math.radians(CLAT)))
W, E, N, S = CLON - dlon, CLON + dlon, CLAT + dlat, CLAT - dlat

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
sys.path.append(AQUI)
from agua import pintar
velha = azul | (mar & (h <= 0.5))
alag = mar & (h > 0.5) & ~ndimage.binary_dilation(velha, iterations=2)
out = pintar(img, alag, velha, h)
out = np.clip(out * 1.08 + 6, 0, 255)
SZ = 3000
base = Image.fromarray(out.astype(np.uint8)).resize((SZ, SZ), Image.LANCZOS)

def px(lat, lon):
    x0, y0 = xy(W, N, 13); x1, y1 = xy(E, S, 13); x, y = xy(lon, lat, 13)
    return ((x - x0) / (x1 - x0) * SZ, (y - y0) / (y1 - y0) * SZ)

# nome, lat, lon, perigo 1-3, o que pode haver, perigos
P = [
 ('Roças da Costa', -27.549, -48.441, 1, 'comida, sementes', 'barranco e trilha molhada'),
 ('Presídio velho', -27.576, -48.527, 3, 'armas, trancas', 'gente presa lá dentro'),
 ('Ponte velha', -27.594, -48.567, 2, 'ferro, cabos, gente', 'vão aberto sobre a água'),
 ('Base Aérea', -27.694, -48.566, 3, 'armas, rádios, ferramentas', 'cercas caídas; bandos'),
 ('Barra da Lagoa', -27.574, -48.424, 1, 'corda náutica, lona, breu, anzóis, redes', 'pescadores armados; passagem só com a maré'),
 ('Rio Vermelho', -27.497, -48.413, 1, 'arame, sementes, linha de sutura, ferramentas de roça', 'casas fechadas com floridos; mata voltando'),
 ('Ratones', -27.512, -48.470, 1, 'serra, machado, madeira, ração, animais soltos', 'vizinhos que cobram passagem; brejo'),
 ('Vila da Lagoa', -27.603, -48.464, 2, 'antibiótico, analgésico, sabão, potes', 'ruas alagadas; floridos dentro d\'água'),
 ('Ingleses', -27.437, -48.396, 3, 'pregos, pilhas, panos, sabão, cobertores', 'muitos floridos juntos nas ruas estreitas'),
 ('Canasvieiras', -27.428, -48.463, 2, 'remédios, cobertores, mochilas, cantis', 'saqueadores nos hotéis altos'),
 ('Jurerê', -27.442, -48.497, 2, 'baterias velhas, cabos, binóculo', 'matilhas de cães; cercas e armadilhas antigas'),
 ('Santo Antônio de Lisboa', -27.508, -48.519, 1, 'barcos, ostras, pedra, trocas', 'outra comunidade, desconfiada de estranhos'),
 ('Armazéns do Saco Grande', -27.548, -48.502, 2, 'pregos, arame, lonas, canos', 'estrada aberta, sem onde se esconder'),
 ('Itacorubi', -27.582, -48.500, 2, 'pilhas, baterias, papel, fios e peças', 'mangue avançado; chão que cede'),
 ('Hospital Universitário', -27.602, -48.522, 3, 'sementes, livros técnicos, antibiótico, bisturi', 'corredores escuros; a Primavera tomou os prédios'),
 ('Farmácia do morro', -27.585, -48.536, 2, 'remédios, álcool, antenas', 'subida íngreme; quem sobe é visto de longe'),
 ('Centro submerso', -27.597, -48.551, 3, 'cartuchos, remédios, botas, lanternas', 'hordas; o que dorme nos prédios altos'),
 ('Continente', -27.592, -48.596, 3, 'sementes, gado, outras vilas, oficinas', 'travessia de barco; grupo desconhecido nas pontes'),
 ('Ceasa de São José', -27.563, -48.617, 2, 'sementes, sacos, caixas, tonéis, adubo', 'ratos e doença; outros procuram o mesmo'),
 ('Biguaçu', -27.497, -48.657, 2, 'ferro velho, pregos, couro, cavalos', 'território de gente que ninguém conhece'),
 ('Governador Celso Ramos', -27.316, -48.560, 2, 'redes, barcos, peixe seco, sal para troca', 'viagem longa pelo mar; tempestade'),
 ('Forte do Norte', -27.428, -48.566, 1, 'pólvora, pedra, armas antigas', 'só de barco; uma torre ocupada'),
 ('Aeroporto do Sul', -27.668, -48.545, 3, 'combustível velho, lonas, rádios', 'campo aberto; horda espalhada'),
 ('Rio Tavares e Campeche', -27.662, -48.487, 2, 'hortas abandonadas, mudas, baterias velhas', 'longe de casa; duas noites fora'),
 ('Lagoa do Peri', -27.728, -48.522, 2, 'água doce, peixe, madeira grande, ervas', 'mata fechada; floridos imóveis entre as árvores'),
 ('Ribeirão da Ilha', -27.715, -48.562, 2, 'ostras, barcos, cal, ferramentas antigas', 'uma comunidade que não recebe ninguém'),
 ('Armação', -27.750, -48.506, 2, 'barcos grandes, óleo, redes, cabos', 'ressaca destruiu o caminho; só pela praia'),
 ('Pântano do Sul', -27.781, -48.509, 2, 'peixe seco, anzóis, motores de barco', 'três dias de ida; ninguém sabe quem ficou'),
 ('Naufragados e o farol', -27.833, -48.566, 3, 'lentes, lanterna do farol, armas do fortim', 'trilha longa sem abrigo; o farol ainda acende'),
 ('Palhoça (continente)', -27.645, -48.668, 3, 'fazendas, máquinas, combustível, gado', 'travessia longa; bandos organizados'),
 ('Antônio Carlos (continente)', -27.517, -48.768, 2, 'sítios, sementes, tratores, animais de criação', 'famílias entrincheiradas que atiram primeiro'),
 ('São Pedro de Alcântara', -27.567, -48.806, 3, 'a colônia penal: uniformes, grades, gerador', 'quem estava preso nunca saiu, ou saiu'),
 ('Santo Amaro da Imperatriz', -27.688, -48.780, 2, 'águas termais, ervas, madeira, hotéis', 'vales fechados; a Primavera é mais velha ali'),
 ('Posto da BR-101', -27.415, -48.652, 2, 'caminhões parados com carga, pneus, diesel velho', 'quem passa pela estrada é visto de longe'),
 ('Sorocaba de Dentro', -27.428, -48.752, 1, 'engenho de farinha, mandioca, cana, mel', 'sitiantes que só trocam, nunca dão'),
 ('Major Gercino', -27.420, -48.948, 2, 'milho, gado solto, sementes antigas', 'quatro dias de caminhada; serra com neblina'),
 ('Pedreira de Biguaçu', -27.522, -48.700, 2, 'pedra, explosivo velho, ferro, correntes', 'explosivo instável; galerias onde algo dorme'),
 ('Hospital Regional', -27.586, -48.628, 3, 'antibiótico, sutura, instrumentos, talas', 'quem morreu ali na queda ainda está lá'),
 ('Galpões da BR-101', -27.625, -48.646, 3, 'sal, roupas, ferramentas, potes, pilhas', 'um bando cobra pedágio em gente'),
 ('Pedra Branca', -27.633, -48.692, 2, 'laboratórios, bombas de água, livros', 'vidro quebrado, escuro, ninhos'),
 ('Angelina e o santuário', -27.570, -48.990, 2, 'moinho, remédios das freiras, velas, hortas', 'dizem que há fiéis que alimentam os floridos'),
 ('Águas Mornas', -27.697, -48.824, 1, 'nascentes, hortas, galinhas, chá', 'longe; a volta é morro acima'),
 ('Enseada de Brito', -27.737, -48.632, 1, 'canoas, engenhos, vila antiga de pedra', 'gente que vigia o mar e não avisa'),
 ('Serra do Tabuleiro', -27.782, -48.735, 3, 'caça grande, madeira de lei, ervas raras', 'a Primavera fechada; os colossos'),
 ('Pinheira', -27.848, -48.610, 2, 'barcos, redes, casas de veraneio', 'isolada pela água; ninguém voltou para contar'),
]
CONT = {'Continente', 'Ceasa de São José', 'Biguaçu', 'Governador Celso Ramos', 'Palhoça (continente)',
        'Antônio Carlos (continente)', 'São Pedro de Alcântara', 'Santo Amaro da Imperatriz', 'Posto da BR-101',
        'Sorocaba de Dentro', 'Major Gercino', 'Pedreira de Biguaçu', 'Hospital Regional', 'Galpões da BR-101',
        'Pedra Branca', 'Angelina e o santuário', 'Águas Mornas', 'Enseada de Brito', 'Serra do Tabuleiro', 'Pinheira'}
assert CONT <= {p[0] for p in P}
NC = len(CONT)
P = sorted(P, key=lambda p: p[0] in CONT)          # ilha primeiro, continente depois
# perigo como no livro: 1 calmo, 2 arriscado, 3 mortal
LIVRO = {'Roças da Costa': (1,1), 'Ratones': (2,1), 'Barra da Lagoa': (2,1), 'Vila da Lagoa': (3,1), 'Armazéns do Saco Grande': (2,0), 'Presídio velho': (3,0), 'Hospital Universitário': (3,0), 'Farmácia do morro': (2,0), 'Ponte velha': (2,0), 'Centro submerso': (3,0), 'Forte do Norte': (2,0), 'Aeroporto do Sul': (2,0), 'Base Aérea': (3,0), 'Continente': (3,0)}  # perigo, desgaste
PERIGO = {1: 'calmo', 2: 'arriscado', 3: 'mortal'}
def conta(nome, dist, per):
    per, desg = LIVRO.get(nome, (per, 1 if dist <= 10 else 0))
    noites = max(1, math.ceil(dist / 2.5))           # cada anel de 5 km são duas noites, só de ida
    d = 1 if noites <= 2 else 2 if noites <= 4 else 3
    return per, noites, d, desg, max(1, d + per - 1 - desg)
COR = {1: (74, 140, 66), 2: (214, 146, 30), 3: (176, 40, 30)}
def fonte(n, b=True):
    nome = 'DejaVuSerif-Bold.ttf' if b else 'DejaVuSerif.ttf'
    return ImageFont.truetype(glob.glob('/usr/share/fonts/**/' + nome, recursive=True)[0], n)
d = ImageDraw.Draw(base, 'RGBA')
def t(p, s, n, fill='white'): d.text(p, s, font=fonte(n), fill=fill, anchor='mm', stroke_width=5, stroke_fill=(18, 14, 8))
o = px(LAT, LON); kmpx = SZ / LADO
for km, rot in ((5, 'até 2 noites'), (10, 'até 4 noites')):
    r = km * kmpx
    for g in range(0, 360, 2 if km >= 20 else 4):
        d.arc((o[0] - r, o[1] - r, o[0] + r, o[1] + r), g, g + (1.1 if km >= 20 else 2), fill=(255, 240, 200, 170), width=4)
    t((o[0] + r * 0.3, o[1] + r * 0.954), rot, 34, (255, 240, 200))
lista = []
for i, (nome, lat, lon, per, ach, risco) in enumerate(P, 1):
    q = px(lat, lon)
    assert 30 < q[0] < SZ - 30 and 30 < q[1] < SZ - 30, nome
    dist = math.hypot((lat - LAT) * 111.0, (lon - LON) * 111.32 * math.cos(math.radians(LAT)))
    per, noites, pd, desg, cartas = conta(nome, dist, per)
    if nome in LIVRO: d.ellipse((q[0] - 45, q[1] - 45, q[0] + 45, q[1] + 45), outline=(255, 214, 90), width=8)
    d.ellipse((q[0] - 34, q[1] - 34, q[0] + 34, q[1] + 34), fill=COR[per], outline='white', width=5)
    d.text(q, str(i), font=fonte(34), fill='white', anchor='mm')
    d.rounded_rectangle((q[0] + 14, q[1] - 56, q[0] + 58, q[1] - 6), 7, fill=(250, 244, 228), outline=(30, 24, 16), width=4)
    d.text((q[0] + 36, q[1] - 31), str(cartas), font=fonte(32), fill=(20, 14, 8), anchor='mm')
    lista.append((i, nome, dist, per, ach, risco, q, noites, pd, desg, cartas))
d.ellipse((o[0] - 24, o[1] - 24, o[0] + 24, o[1] + 24), fill=(20, 20, 20), outline='white', width=8)
t((o[0], o[1] + 56), 'A COMUNA', 48)
y = SZ - 90; d.line((80, y, 80 + 5 * kmpx, y), fill='white', width=12); t((80 + 2.5 * kmpx, y - 44), '5 km', 40)
base.save(os.path.join(AQUI, 'expedicoes-mapa.jpg'), quality=85)

# folha A3 em duas páginas: ilha (mapa inteiro) e continente (mapa ampliado)
def b64(im):
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=86); return base64.b64encode(buf.getvalue()).decode()
def itens(l):
    return ''.join(f'<div class="i{" liv" if nome in LIVRO else ""}"><b class="n p{per}">{i}</b><div><h3>{html.escape(nome)} <span>{dist:.0f} km · {noites} {"noite" if noites == 1 else "noites"}</span></h3><p class="k"><b>{cartas} {"carta" if cartas == 1 else "cartas"}</b> = {pd} + {per - 1} − {desg} · {PERIGO[per]}</p><p><em>Há:</em> {html.escape(ach)}. <span class="r">{html.escape(risco)}</span></p></div></div>'
                   for i, nome, dist, per, ach, risco, q, noites, pd, desg, cartas in l)
def pagina(cls, im, titulo, l):
    return (f'<section class="{cls}"><img src="data:image/jpeg;base64,{b64(im)}"><aside><h1>{titulo}</h1>'
            '<p class="leg"><b>Cartas = distância + perigo − desgaste.</b> Noites só de ida. Perto, até 2: 1. Longe, 3 ou 4: 2. Muito longe, 5 ou mais: 3. Calmo 0, arriscado 1, mortal 2. Cada visita soma 1 de desgaste; o mínimo é 1 carta. Tragédia: destino de 4 ou 5. Anel dourado: os destinos do livro.<br><i class="p1"></i>calmo<i class="p2"></i>arriscado<i class="p3"></i>mortal</p>'
            f'<div class="l">{itens(l)}</div><p class="c">Trinta anos depois, mar 5 m acima. Imagem: Sentinel-2 cloudless by EOX (CC BY 4.0), dados Copernicus modificados; relevo: Terrain Tiles (AWS).</p></aside></section>')
css = '''@page{size:420mm 297mm;margin:0} body{margin:0;background:#efe8d8;color:#26221b;font-family:'DejaVu Serif',serif}
section{width:420mm;height:297mm;display:flex;break-after:page;overflow:hidden} section:last-child{break-after:auto}
img{height:275mm;margin:11mm 6mm 11mm 7mm;flex:none} .ilha img{width:275mm} .cont img{width:183mm}
aside{flex:1;margin:7mm 6mm 0 0} .l{columns:2;column-gap:4mm} .cont .l{columns:3} .i{break-inside:avoid;display:flex;gap:2mm;border-top:1px solid #b9ae98;padding:.9mm 0}
h1{font-size:17pt;margin:0 0 1mm;letter-spacing:.5pt} .leg{font-size:7.8pt;margin:0 0 2mm} .leg i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 3px 0 6px}
.n{width:5.6mm;height:5.6mm;border-radius:50%;color:#fff;font-size:7.5pt;text-align:center;line-height:5.6mm;flex:none}
.p1{background:#4a8c42}.p2{background:#d6921e}.p3{background:#b0281e}
h3{margin:0;font-size:8.6pt} h3 span{font-weight:400;color:#7a705e;font-size:7pt} p{margin:0;font-size:7.2pt;line-height:1.25} .r{color:#7c2a1c} .k{color:#222} .liv h3::before{content:"◆ ";color:#b8860b} .c{font-size:6.4pt;color:#7a705e;margin-top:1.5mm}'''
doc = (f'<!doctype html><meta charset="utf-8"><style>{css}</style>'
       + pagina('ilha', base, 'ONDE BUSCAR · A ILHA', lista[:-NC])
       + pagina('cont', base.crop((0, 0, int(SZ * 0.665), SZ)), 'ONDE BUSCAR · O CONTINENTE', lista[-NC:]))
open(os.path.join(TMP, 'mapa.html'), 'w').write(doc)

# versão A4 para impressora comum: página 1 só o mapa, depois a legenda
a4 = '''@page{size:A4;margin:8mm} body{margin:0;color:#222;font-family:'DejaVu Serif',serif}
.m{break-after:page;text-align:center} .m img{width:194mm;height:194mm} .m h1{margin:6mm 0 4mm} .m p{font-size:10pt}
h1{font-size:15pt;margin:0 0 2mm} h2{font-size:11.5pt;margin:2mm 0 1mm;column-span:all} .l{columns:2;column-gap:5mm}
.i{break-inside:avoid;display:flex;gap:2mm;border-top:1px solid #aaa;padding:.45mm 0}
.n{width:5.6mm;height:5.6mm;border-radius:50%;color:#fff;font-size:7.5pt;text-align:center;line-height:5.6mm;flex:none}
.p1{background:#4a8c42}.p2{background:#d6921e}.p3{background:#b0281e} *{-webkit-print-color-adjust:exact}
h3{margin:0;font-size:8.6pt} h3 span{font-weight:400;color:#666;font-size:7.4pt} p{margin:0;font-size:7.4pt;line-height:1.2} .r{color:#7c2a1c} .liv h3::before{content:"◆ ";color:#b8860b}
.d{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 3px 0 8px} .c{font-size:6.4pt;color:#666;margin-top:2mm}'''
chave = '<i class="d p1"></i>calmo<i class="d p2"></i>arriscado<i class="d p3"></i>mortal · o quadrado claro diz quantas cartas'
credito = '<p class="c">Trinta anos depois, mar 5 m acima. Imagem: Sentinel-2 cloudless by EOX (CC BY 4.0), dados Copernicus modificados; relevo: Terrain Tiles (AWS).</p>'
doc4 = (f'<!doctype html><meta charset="utf-8"><style>{a4}</style>'
        f'<div class="m"><h1>ONDE BUSCAR</h1><img src="data:image/jpeg;base64,{b64(base)}"><p>{chave}</p><p><b>Cartas = distância + perigo − desgaste.</b> Noites só de ida. Perto, até 2: 1. Longe, 3 ou 4: 2. Muito longe, 5 ou mais: 3. Calmo 0, arriscado 1, mortal 2. Cada visita soma 1 de desgaste; o mínimo é 1 carta. Tragédia: destino de 4 ou 5. Anel dourado: os destinos do livro.</p>{credito}</div>'
        f'<h1>ONDE BUSCAR · LEGENDA</h1><p>Desgaste no começo da campanha. {chave}</p>'
        f'<div class="l"><h2>A ilha</h2>{itens(lista[:-NC])}<h2>O continente</h2>{itens(lista[-NC:])}</div>')
open(os.path.join(TMP, 'a4.html'), 'w').write(doc4)
