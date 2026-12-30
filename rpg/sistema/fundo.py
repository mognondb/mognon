# Põe o fundo (duas páginas, alternadas) por baixo de cada página do PDF. Requer pypdf.
import sys
from pypdf import PdfReader, PdfWriter
pdf, fundo = sys.argv[1], sys.argv[2]
w = PdfWriter(clone_from=pdf)
f = PdfReader(fundo).pages
for i, p in enumerate(w.pages):
    p.merge_page(f[i % 2], over=False)
    p.compress_content_streams()
w.compress_identical_objects()
w.write(pdf)
