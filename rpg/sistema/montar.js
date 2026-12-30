// Gera A-Primavera.pdf a partir de sistema.html e preenche as páginas do sumário.
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const HTML = path.join(__dirname, 'sistema.html'), PDF = path.join(__dirname, 'A-Primavera.pdf');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + HTML); await p.evaluate(() => document.fonts.ready);
  const pdf = () => p.pdf({ path: PDF, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;text-align:center;font:8px serif;color:#7a705e"><span class="pageNumber"></span></div>' });
  const paginas = () => execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8' }).split('\f').slice(0, -1);
  await pdf();
  let pg = paginas(); const onde = {};
  pg.forEach((t, i) => { for (const m of t.replace(/\s+/g, '').matchAll(/@@(c\d+)@@/g)) onde[m[1]] = onde[m[1]] || i + 1; });
  const faltam = await p.evaluate(o => [...document.querySelectorAll('[data-p]')].filter(e => { e.textContent = o[e.dataset.p] || ''; return !o[e.dataset.p]; }).map(e => e.dataset.p), onde);
  await pdf();
  // papel envelhecido, raízes e flores por baixo de cada página (frente e verso alternam)
  const f = await b.newPage(), fundo = path.join(__dirname, 'fundo.pdf');
  await f.goto('file://' + path.join(__dirname, 'fundo.html'));
  await f.pdf({ path: fundo, preferCSSPageSize: true, printBackground: true });
  execFileSync('python3', [path.join(__dirname, 'fundo.py'), PDF, fundo]); fs.unlinkSync(fundo);
  pg = paginas();
  fs.writeFileSync(HTML, fs.readFileSync(HTML, 'utf8').replace(/<i data-p="(c\d+)">[^<]*<\/i>/g, (_, id) => `<i data-p="${id}">${onde[id] || ''}</i>`));
  console.log('páginas', pg.length, '| sumário sem página:', faltam.join(' ') || 'nenhum');
  await b.close();
})();
