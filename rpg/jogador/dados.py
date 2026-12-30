"""Gera dados.js a partir do livro (rpg/sistema/sistema.html)."""
import re, json, pathlib
AQUI = pathlib.Path(__file__).resolve().parent
s = (AQUI.parent / 'sistema' / 'sistema.html').read_text()
s = re.sub(r'<style>.*?</style>|<svg.*?</svg>', '', s, flags=re.S)
s = re.sub(r'data:[^")]*', '', s)
T = lambda x: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', x)).strip()
secoes = [(T(h), c) for c, h in ((m[0], re.search(r'<h2>(.*?)</h2>', m[0], re.S)[1]) for m in re.finditer(r'<section class="cap[ "][^>]*>.*?</section>', s, re.S))]
sec = dict((h, c) for h, c in secoes)
HAB = lambda x: [[T(n), T(a), T(b)] for n, a, b in re.findall(r'<article class="pc hc"><header>(.*?)</header><div class="pn"><i>Sempre</i><p>(.*?)</p></div><div class="pn um"><i>1x por sessão</i><p>(.*?)</p>', x, re.S)]
ITENS = lambda x: [T(y).strip('"“”') for y in re.findall(r'<li>(.*?)</li>', x, re.S)]
LINHAS = lambda x: [[T(a), T(b)] for a, b in re.findall(r'<tr><td>(.*?)</td><td>(.*?)</td></tr>', x, re.S)]
oficios = []
for h, c in secoes:
    if ' of' not in c[:40]: continue
    oficios.append({'n': h, 'd': T(re.search(r'<p class="sub2">(.*?)</p>', c)[1]),
        'esp': [[T(a), T(b)] for a, b in re.findall(r'<div class="esp"><b>(.*?)</b><p>(.*?)</p></div>', c, re.S)],
        'eq': LINHAS(re.search(r'<table class="lista eq">(.*?)</table>', c, re.S)[1]),
        'hab': HAB(c),
        'marcas': ITENS(re.search(r'<ul class="marcas">(.*?)</ul>', c, re.S)[1]),
        'objetivos': ITENS(re.search(r'<ul class="objs">(.*?)</ul>', c, re.S)[1])})
assert len(oficios) == 7 and all(len(o['hab']) == 6 and len(o['esp']) >= 3 and len(o['eq']) >= 4 for o in oficios)
gerais = [{'n': n, 'hab': HAB(c)} for n, c in re.findall(r'<div class="grupo gerais"><h3>(.*?)</h3><div class="pcs tres">(.*?)</div></div>(?=<div class="grupo|</section>)', s, re.S)]
assert len(gerais) == 3 and all(len(g['hab']) >= 6 for g in gerais)
pesos = [{'n': T(n), 'd': T(h), 'obj': T(o), 'sem': T(sem), 'hab': T(hn).rstrip('.'), 'tx': T(tx)} for n, h, o, sem, hn, tx in re.findall(
    r'<article class="pc"><header>(.*?)</header><p class="hist">(.*?)</p><div class="pn"><i>Precisa de</i><p><b>(.*?)</b>\. <span class="leg-t">Sem: (.*?)\.</span></p></div><div class="pn um"><i>1x por sessão</i><p><b>(.*?)</b> (.*?)</p></div></article>', s, re.S)]
assert len(pesos) == 16
def lista(h):
    m = re.search(r'<h3>' + h + r'</h3><table class="lista">(.*?)</table>', s, re.S)
    return [T(x).strip('"“”') for x in re.findall(r'<tr><td><b>\d+</b></td><td>(.*?)</td></tr>', m[1], re.S)]
D = {'oficios': oficios, 'gerais': gerais, 'pesos': pesos, 'marcas': lista('Marcas'), 'apegos': lista('Apegos'), 'objetivos': lista('De qualquer um'),
     'mochila': LINHAS(re.search(r'<table class="mochila">(.*?)</table>', s, re.S)[1])}
assert len(D['marcas']) == 14 and len(D['apegos']) == 14 and len(D['objetivos']) == 10 and len(D['mochila']) == 30
(AQUI / 'dados.js').write_text('// Gerado a partir do livro (rpg/sistema/sistema.html)\nwindow.DADOS=' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n')
print({k: len(v) for k, v in D.items()}, [len(g['hab']) for g in gerais])
