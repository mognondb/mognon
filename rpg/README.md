# Atlas — criação de mundos para RPG

Site estático (HTML, CSS e JavaScript puros, sem instalação). Abra `index.html` no navegador.

- **Mapas globais** em hexágonos e **mapas locais** em grade quadrada, com visual de mapa desenhado à mão.
- Pincel e balde de terreno, rios, estradas, fronteiras, símbolos e nomes.
- Marcadores com anotações, que podem abrir outro mapa (mundo → cidade → taverna).
- Gerador de mundos com pré-visualização (formato, clima, terra, montanhas, umidade, rios, cidades e nomes) e geradores de masmorra e vila.
- Desfazer/refazer, exportação em PNG e cópia de segurança em JSON.

Os dados ficam no navegador (`localStorage`). Use "Salvar cópia" para guardá-los em arquivo.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `js/terrain.js` | Catálogo de terrenos, símbolos e traços |
| `js/store.js` | Modelo de dados e persistência |
| `js/generate.js` | Geradores aleatórios |
| `js/render.js` | Geometria e desenho |
| `js/app.js` | Ferramentas e interface |
