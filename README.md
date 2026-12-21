# Ponte de Palitos: projeto, cálculo e visualização 3D

App web para alunos do ensino médio projetarem pontes de palitos de picolé sem precisar do Revit.

## O que faz
- **Modo sem cortes (padrão)**: toda barra tem o comprimento de 1 palito inteiro (104 mm entre nós para palitos de 114 × 10 mm), formando treliças de triângulos equiláteros com 1 a 4 andares. O editor encaixa os nós numa malha triangular e só aceita barras de 1 palito. Transversinas, travamento e pista também usam palitos inteiros.
- **Modelos de treliça**: Pratt, Howe, Warren, Warren com montantes e Arco, com vão, altura, nº de painéis e largura ajustáveis.
- **Editor 2D** da treliça lateral: arrastar nós, criar nós e barras, apagar, escolher camadas de palitos por barra.
- **Visualização 3D** (Three.js): duas treliças, transversinas, travamento superior e tabuleiro, palito por palito, com emendas desencontradas. Como na modelagem do Revit: palitos com pontas arredondadas centradas nos nós, peças de cada ligação deslocadas na espessura (empilhadas lado a lado) e emendas desencontradas entre camadas (deslocamento ajustável). Nenhum palito atravessa outro. Cores de madeira ou de tração/compressão. Exporta imagem PNG.
- **Cálculo estrutural** (método da rigidez, treliça ideal): esforço em cada barra, verificação de tração, esmagamento e flambagem (Euler), carga de ruptura estimada, flecha e eficiência (carga ÷ peso).
- **Lista de materiais**: palitos por tipo de barra, total e peso estimado (com cola).
- Salva automaticamente no navegador, abre/salva arquivo `.ponte.json` e imprime relatório.

## Como rodar
```bash
npm install
npm run dev          # desenvolvimento em http://localhost:5173
npm run build        # versão para hospedar (pasta dist/)
npm run build:single # um único index.html (pasta dist-single/), abre direto no navegador, sem internet
```

## Testes
`npm test` monta todos os modelos de treliça com várias combinações de camadas e verifica, palito por palito, que nenhum palito atravessa outro no modelo 3D (420 combinações, incluindo o modo sem cortes, onde também confere que nenhum palito foi cortado).

## Publicação
Cada push na branch `main` roda os testes, faz o build e publica no GitHub Pages (`.github/workflows/deploy.yml`).

## Estrutura
- `src/model.js`: geração das treliças, análise estrutural e lista de materiais
- `src/Editor2D.jsx`: desenho/edição 2D em SVG
- `src/palitos3d.js`: montagem 3D palito por palito (pontas arredondadas, deslocamento na espessura e emendas desencontradas)
- `src/View3D.jsx`: modelo 3D com @react-three/fiber
- `src/App.jsx`: painéis, resultados e relatório

## Observações sobre o cálculo
Os valores padrão (E = 8000 MPa, tração 10 MPa, compressão 8 MPa) são **efetivos e aproximados**, já descontando as colagens. O ideal é a turma ensaiar os próprios palitos e ajustar em "Palito e madeira (avançado)". O modelo é de treliça ideal (nós articulados, carga nos nós do tabuleiro) e serve para comparar soluções, não para prever exatamente a ruptura.
