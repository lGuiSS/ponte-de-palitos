# Ponte de Palitos: projeto, cálculo e visualização 3D

App web para alunos do ensino médio projetarem pontes de palitos de picolé sem precisar do Revit.

## O que faz
- **Desafio por etapas** abre sem barras laterais. Ligue pontos vizinhos e clique em Testar ponte. Alterar o projeto oculta os resultados. Há também análise ao vivo.
- **Referências** ilustram cinco treliças. Selecione um nó e escolha livremente a direção com o cursor ou informe o ângulo em graus. Os encaixes opcionais mostram onde dois palitos podem se encontrar. Esc solta a ponta. Cruzamentos sem nó não formam ligações. Cada camada usa um palito inteiro. Ajustar o comprimento redimensiona o desenho inteiro.
- **Palitos sobrepostos nas ligações** (como no Revit): a ponta arredondada de cada palito fica centrada no nó, então a distância entre nós é o comprimento do palito menos a largura (114 − 10 = 104 mm). As peças de cada ligação ficam empilhadas lado a lado, deslocadas na espessura.
- **3D** mostra as duas laterais, travessas e pista com palitos inteiros. O desenho idealiza as ligações nas pontas. A área de colagem precisa ser avaliada na montagem física.
- Os arquivos antigos com geometrias livres são incompatíveis com a edição com palitos inteiros.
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
`npm test` verifica 96 configurações, incluindo comprimentos, análise, contagem, sobreposições e limites de espessura das laterais.

## Publicação
Cada push na branch `main` roda os testes, faz o build e publica no GitHub Pages (`.github/workflows/deploy.yml`).

## Estrutura
- `src/model.js`: geração das treliças, análise estrutural e lista de materiais
- `src/Editor2D.jsx`: desenho/edição 2D em SVG
- `src/palitos3d.js`: montagem 3D palito por palito (pontas arredondadas, deslocamento na espessura)
- `src/View3D.jsx`: modelo 3D com @react-three/fiber
- `src/App.jsx`: painéis, resultados e relatório

## Observações sobre o cálculo
Os valores padrão (E = 8000 MPa, tração 10 MPa, compressão 8 MPa) são **efetivos e aproximados**, já descontando as colagens. O ideal é a turma ensaiar os próprios palitos e ajustar em "Palito e madeira (avançado)". O modelo é de treliça ideal (nós articulados, carga nos nós do tabuleiro) e serve para comparar soluções, não para prever exatamente a ruptura.
