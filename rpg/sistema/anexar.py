# Junta as fichas de área ao fim do livro, mantendo os links do sumário.
import os
from pypdf import PdfWriter
os.chdir(os.path.dirname(os.path.abspath(__file__)))
w = PdfWriter(clone_from='A-Primavera.pdf')
w.append('Fichas-Obras.pdf')
w.write('A-Primavera.pdf')
