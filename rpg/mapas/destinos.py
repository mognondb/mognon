"""A3 para imprimir. Página 1: a foto até a borda, com as marcações. Página 2: a lista.
Uso: python3 -I destinos.py. Fundo, lugares e conta vêm de expedicoes.py; as fontes, do livro (sistema.html).
As marcações são desenhadas em SVG e impressas pelo Chromium (node + playwright)."""
import os, re, io, sys, math, html, base64, tempfile, subprocess
sys.dont_write_bytecode = True
AQUI = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(AQUI, 'expedicoes.py')).read()
src = src[:src.index('COR = {1:')]
W, H = 3508, 4961                                   # A3 em pé, 300 dpi
for a, b in [('TMP = sys.argv[1]', 'TMP = None'), ('-48.675, 68.0', '-48.675, 68.0 * 4961 / 3508'), ('SZ = 3000', 'SZ = 4961')]:
    assert a in src
    src = src.replace(a, b)
g = {'__file__': os.path.join(AQUI, 'expedicoes.py')}
exec(src, g)
x0 = (H - W) // 2


def P(lat, lon):
    x, y = g['px'](lat, lon)
    return (x - x0, y)


buf = io.BytesIO()
g['base'].crop((x0, 0, x0 + W, H)).save(buf, 'JPEG', quality=90)
foto = base64.b64encode(buf.getvalue()).decode()
fontes = ''.join(re.findall(r'@font-face\s*{[^}]*}', open(os.path.join(AQUI, '..', 'sistema', 'sistema.html')).read()))
assert 'Osw' in fontes and 'Serif' in fontes

COR = {1: '#4d7351', 2: '#b0761f', 3: '#8a1f18'}
CREME, TINTA = '#f6efdd', '#1d1913'
pts = []
for i, (nome, lat, lon, per, ach, risco) in enumerate(g['P'], 1):
    dist = math.hypot((lat - g['LAT']) * 111.0, (lon - g['LON']) * 111.32 * math.cos(math.radians(g['LAT'])))
    per, _, _, _, cartas = g['conta'](nome, dist, per)
    pts.append([i, nome.replace(' (continente)', ''), per, cartas, list(P(lat, lon))])
R = 33
com = P(g['LAT'], g['LON'])
for _ in range(300):                                # afasta só os círculos que se cobrem
    for i, a in enumerate(pts):
        for b in [p[4] for p in pts[i + 1:]] + [list(com)]:
            q = a[4]
            dx, dy = q[0] - b[0], q[1] - b[1]
            dist = math.hypot(dx, dy) or 1
            falta = 2 * R + 10 - dist
            if falta > 0:
                q[0] += dx / dist * falta / 2
                q[1] += dy / dist * falta / 2
                b[0] -= dx / dist * falta / 2
                b[1] -= dy / dist * falta / 2


def marca(x, y, per, n, r=R):
    return (f'<circle cx="{x:.1f}" cy="{y + 5:.1f}" r="{r + 4}" fill="#000" opacity=".45" filter="url(#s)"/>'
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{CREME}"/>'
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r - 5}" fill="{COR[per]}"/>'
            f'<text x="{x:.1f}" y="{y:.1f}" class="n" font-size="{r * .9:.0f}">{n}</text>')


kmpx = H / g['LADO']
svg = [f'<image href="data:image/jpeg;base64,{foto}" width="{W}" height="{H}"/>']
ang = math.radians(75)
for n in range(1, 7):                               # até 2, 4, 6... noites, só de ida, a cada 5 km
    r = 5 * n * kmpx
    svg.append(f'<circle cx="{com[0]:.0f}" cy="{com[1]:.0f}" r="{r:.0f}" fill="none" stroke="{CREME}" stroke-opacity=".75" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 22"/>')
    svg.append(f'<text x="{com[0] + r * math.cos(ang):.0f}" y="{com[1] + r * math.sin(ang):.0f}" class="anel">{2 * n} noites</text>')
svg += [marca(q[0], q[1], per, i) for i, nome, per, cartas, q in pts]
# a Comuna: uma flor
cx, cy = com
petalas = ''.join(f'<ellipse cx="{cx:.1f}" cy="{cy - 23:.1f}" rx="13" ry="22" transform="rotate({k * 72} {cx:.1f} {cy:.1f})"/>' for k in range(5))
svg.append(f'<circle cx="{cx:.1f}" cy="{cy + 7:.1f}" r="62" fill="#000" opacity=".5" filter="url(#s)"/><circle cx="{cx:.1f}" cy="{cy:.1f}" r="58" fill="{CREME}"/>'
           f'<g fill="{COR[3]}">{petalas}</g><circle cx="{cx:.1f}" cy="{cy:.1f}" r="10" fill="{CREME}"/>'
           f'<text x="{cx:.0f}" y="{cy - 120:.0f}" class="comuna">A COMUNA</text>')
svg.append('<text x="170" y="300" class="titulo">ONDE BUSCAR</text>'
           f'<path d="M176 432h640" stroke="{CREME}" stroke-width="4"/>'
           '<text x="176" y="520" class="sub">os anéis contam as noites de viagem, só de ida</text>')
svg.append(f'<text x="{W - 50}" y="{H - 45}" class="cred">Sentinel-2 cloudless by EOX (CC BY 4.0), dados Copernicus modificados · Terrain Tiles (AWS)</text>')

lista = [f'<text x="230" y="300" class="t2">ONDE BUSCAR</text><path d="M236 420h3036" stroke="{TINTA}" stroke-width="4"/>'
         '<text x="236" y="500" class="sub2">As cartas valem para o começo da campanha; cada visita tira uma.</text>']
for k, (c, n) in enumerate([(1, 'calmo'), (2, 'arriscado'), (3, 'mortal')]):
    x = 270 + k * 480
    lista.append(f'<circle cx="{x}" cy="610" r="28" fill="{COR[c]}"/><text x="{x + 55}" y="610" class="leg">{n}</text>')
lista.append('<text x="1660" y="720" class="cab">CARTAS</text><text x="3270" y="720" class="cab">CARTAS</text>')
for k, (i, nome, per, cartas, q) in enumerate(pts):
    col, lin = divmod(k, 23)
    x, y = 230 + col * 1610, 820 + lin * 170
    lista.append(f'<circle cx="{x + 42}" cy="{y}" r="42" fill="{COR[per]}"/><text x="{x + 42}" y="{y}" class="n" font-size="38">{i}</text>'
                 f'<text x="{x + 125}" y="{y}" class="nome">{html.escape(nome)}</text><text x="{x + 1430}" y="{y}" class="num">{cartas}</text>'
                 f'<path d="M{x + 125} {y + 85}H{x + 1430}" stroke="#cfc8b8" stroke-width="2"/>')

css = fontes + f'''@page{{size:297mm 420mm;margin:0}} body{{margin:0}} svg{{display:block;width:297mm;height:420mm;break-after:page}} svg:last-child{{break-after:auto}}
*{{-webkit-print-color-adjust:exact}} text{{dominant-baseline:central;paint-order:stroke;stroke-linejoin:round}}
.n{{font-family:'Osw';fill:{CREME};text-anchor:middle}}
.anel{{font:italic 56px 'Serif';fill:{CREME};stroke:#14110b;stroke-width:9px;text-anchor:middle}}
.comuna{{font:62px 'Osw';letter-spacing:12px;fill:{CREME};stroke:#14110b;stroke-width:12px;text-anchor:middle}}
.titulo{{font:190px 'Osw';letter-spacing:18px;fill:{CREME};stroke:#14110b;stroke-width:10px}}
.sub{{font:italic 76px 'Serif';fill:{CREME};stroke:#14110b;stroke-width:9px}}
.cred{{font:30px 'Serif';fill:{CREME};stroke:#14110b;stroke-width:5px;text-anchor:end}}
.t2{{font:150px 'Osw';letter-spacing:14px;fill:{TINTA}}} .sub2,.leg{{font:italic 68px 'Serif';fill:{TINTA}}}
.cab{{font:40px 'Osw';letter-spacing:6px;fill:#7a705e;text-anchor:end}}
.nome{{font:72px 'Serif';fill:{TINTA}}} .num{{font:66px 'Osw';fill:{TINTA};text-anchor:end}}'''


def folha(corpo):
    return (f'<svg viewBox="0 0 {W} {H}"><defs><filter id="s" x="-60%" y="-60%" width="220%" height="220%">'
            '<feGaussianBlur stdDeviation="7"/></filter></defs>' + ''.join(corpo) + '</svg>')


JS = '''const {chromium}=require('playwright');(async()=>{const [pag,pdf,jpg,previa]=process.argv.slice(1);
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1754,height:2481}});
await p.goto('file://'+pag);await p.evaluate(()=>document.fonts.ready);await p.pdf({path:pdf,preferCSSPageSize:true,printBackground:true});
await p.addStyleTag({content:'svg{width:1754px;height:2481px}'});const s=await p.$$('svg');await s[0].screenshot({path:jpg,quality:90});
if(previa)await s[1].screenshot({path:previa});await b.close()})()'''
with tempfile.TemporaryDirectory() as tmp:
    pag = os.path.join(tmp, 'm.html')
    open(pag, 'w').write(f'<!doctype html><meta charset="utf-8"><style>{css}</style>' + folha(svg) + folha(lista))
    env = dict(os.environ, NODE_PATH=subprocess.check_output(['npm', 'root', '-g'], text=True).strip())
    subprocess.run(['node', '-e', JS, pag, os.path.join(AQUI, 'Mapa-Destinos.pdf'), os.path.join(AQUI, 'destinos-mapa.jpg'),
                    os.environ.get('PREVIA', '')], check=True, env=env)
