# Atlas — criação de mundos para RPG

Site estático (HTML, CSS e JavaScript puros, sem instalação). Abra `index.html` no navegador.

A tela inicial escolhe o cenário. O apocalíptico tem uma ficha de configuração (causa, anos, local, estado do mundo, ameaças, premissa); horror cósmico e faroeste ainda não foram feitos.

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

## Cidade real (pós-apocalíptico)

O botão "Cidade real" monta uma cidade em ruínas a partir de dados do
[OpenStreetMap](https://www.openstreetmap.org/copyright) (licença ODbL, crédito impresso no mapa):
por nome do lugar ou coordenadas, ou por um arquivo JSON/GeoJSON exportado do overpass-turbo.eu.
Já vem com o Centro de Florianópolis pronto (`data/florianopolis.js`).
Controles de anos, destruição, vegetação e alagamento; zonas, rotas e barreiras.

Comunidades e facções (`js/factions.js`): ficha com liderança, recursos, necessidades, segredos e relações; territórios e sedes no mapa.

Acampamento (`js/camp.js`): perguntas sobre tamanho, localização, renda, água, propriedade ocupada, energia, veículos e defesa geram o mapa; estoque, moradores, construções, expedições e passagem dos dias. O povoado cresce em volta de uma construção antiga: casas de madeira, horta, cavalos, trilhas e um muro que acompanha o terreno (`js/campart.js`), pintados vistos de cima (`js/campaint.js`). Os anos do cenário definem o estágio: recente (<8), adaptado (8–19) e consolidado (20+).
Imagens do Google Maps/Earth não são usadas: os termos do Google não permitem desenhar mapas a partir delas.

## Oficina de histórias

Primeira tela do app: ideias soltas, campanhas, one-shots, mesas e vilarejos (`js/story.js`, `js/village.js`, `story.css`).
No vilarejo, cada setor tem itens cujo gasto depende do tamanho; o mestre faz o tempo passar e as
faltas viram cenas ou one-shots.
No artefato, os textos ficam no banco do próprio artefato, visíveis só para o dono; fora dele, no
`localStorage` do navegador. "Salvar cópia" baixa tudo em JSON.

