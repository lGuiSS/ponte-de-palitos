# Ponte de Palitos: projeto, cálculo e visualização 3D

App web para alunos do ensino médio projetarem pontes de palitos de picolé sem precisar do Revit.

## O que faz
- **Desafio por etapas** abre sem barras laterais. Ligue pontos vizinhos e clique em Testar ponte. Alterar o projeto oculta os resultados. Há também análise ao vivo.
- **Desenho livre**. Selecione um nó e escolha livremente a direção com o cursor ou informe o ângulo em graus. Os encaixes opcionais mostram onde dois palitos podem se encontrar. Esc solta a ponta. Cruzamentos sem nó não formam ligações. Cada camada usa um palito inteiro. Ajustar o comprimento redimensiona o desenho inteiro.
- **No desenho livre**, a ponta arredondada de cada palito fica centrada no nó, então a distância entre nós é o comprimento do palito menos a largura (112 − 10 = 102 mm por padrão, com palitos de 112 × 10 × 2 mm). As peças de cada ligação ficam empilhadas lado a lado, deslocadas na espessura.
- **Desenho automático** gera Pratt, Howe, Warren, Warren com montantes ou Arco conforme o vão, altura, largura e painéis. Clique em uma barra para consultar o plano de corte. Pontas cortadas são retas. Cada emenda sobrepõe trechos em planos adjacentes da espessura, com as faces largas em contato. O padrão é a largura de um palito. O plano indica a sobreposição efetiva, limitada pelo espaço disponível para desencontrar as emendas. A faixa verde indica o contato. A contagem desconsidera o reaproveitamento de sobras. O peso inclui a madeira das emendas. O cálculo estrutural usa a seção nominal, sem avaliar a cola de cada emenda.
- **3D** mostra as duas laterais, travessas, pista e emendas. O desenho idealiza as ligações nas pontas. A área de colagem precisa ser avaliada na montagem física.
- Projetos livres v2 com nós a 114 mm são convertidos para o novo espaçamento ao abrir.
- **Cálculo estrutural** (método da rigidez, treliça ideal): esforço em cada barra, verificação de tração, esmagamento e flambagem (Euler), carga de ruptura estimada, flecha e eficiência (carga ÷ peso).
- **Lista de materiais**: palitos por tipo de barra, total e peso estimado (com cola).
- Salva automaticamente no navegador, abre/salva arquivo `.ponte.json` e imprime relatório.

## Nós e diagramas
Em **Configure o teste**, escolha nós articulados (padrão) ou rígidos. Os apoios mantêm o giro livre. O pórtico plano de Euler–Bernoulli usa duas translações e uma rotação comum por nó, com flexão no plano da lateral. A carga se divide igualmente entre as duas laterais. A análise é linear e considera pequenas deformações.

Após o teste, escolha **Diagrama** no 2D e clique em uma barra para inspecionar A e B. Normal positivo indica tração. O momento positivo traciona a face inferior local. O cortante é a derivada do momento de A para B. Com cargas apenas nos nós, normal e cortante são constantes por barra e o momento varia linearmente. Na treliça articulada só há esforço normal.

A estimativa compara as tensões extremas N/A ± M/W aos limites de tração e compressão, e a compressão axial à carga de Euler simplificada com comprimento efetivo L. Não verifica resistência ao cortante, rigidez real da cola, instabilidade global ou ruptura das ligações. A flecha exibida é a maior descida nos nós.

## Ligações no desenho automático
O app centraliza um palito inteiro quando a sobra por ponta está entre o mínimo escolhido (1 mm por padrão) e uma largura de palito. Para distâncias menores usa corte e para distâncias maiores usa emenda. A sobra por ponta é diferente do comprimento de contato na emenda entre dois palitos. O amarelo indica sobra menor que metade da largura. É um alerta geométrico e não mede a área real de cola ou a resistência.

## Ensaio de flexão
Na seção 5, informe o vão entre apoios, o acréscimo de massa e a variação de flecha no meio do vão, no trecho elástico. Meça a largura e a espessura do palito deitado. O E aparente pode ser aplicado ao projeto. A resistência à flexão, calculada apenas com dados de ruptura, não substitui as resistências à tração e à compressão. [Método de carga central do Canadian Wood Council](https://cwc.ca/wp-content/uploads/2025/08/Lab-1-Flexural-Timber_FINAL.pdf#page=10).

## Medir sem impressora
Na vista 2D, ative **Cotas** para ver as distâncias horizontais entre os centros dos nós, a altura e a tabela de coordenadas em milímetros. A origem é o apoio esquerdo. As medidas representam os eixos, sem o avanço das pontas dos palitos.

Em **Imprimir molde**, marque **Cotas para redesenhar à mão** para incluir a vista lateral reduzida antes do gabarito 1:1. Duas folhas separadas já vêm selecionadas. **Tamanho dos palitos** desenha os palitos com a largura real e mostra o comprimento de ponta a ponta, as sobreposições entre palitos seguidos, as medidas de borda a borda e os ângulos. **Nó a nó** mostra os comprimentos entre os centros dos nós e os ângulos. Em treliças com muitos painéis, as medidas que não cabem no desenho aparecem em uma lista. A opção **Coordenadas das bordas** mostra dois pontos por barra e desconta a largura dos montantes nos espaços livres. O atalho **Somente cotas** permite salvar só a referência em PDF. Use as medidas indicadas na folha, sem medir o desenho.

## Molde e guia de cortes
Em **Imprimir molde**, escolha o nó no campo **Ampliar ligação**. A opção **Ver ponte e ligação em 3D** mostra a montagem na tela. Desmarque **Vistas 3D e ligação** para economizar a folha adicional. A vista separada afasta as barras apenas para mostrar a ordem dos níveis. O relatório escolhe automaticamente um dos nós com mais barras.

Use **Imprimir molde** após inserir a primeira barra. Selecione eixos, projeção tracejada dos palitos por camada ou lista de cortes. O molde lateral é dividido em folhas A4 na horizontal com 7 mm em comum. As divisões passam pelos nós. Quando isso é impossível, o aplicativo solicita autorização para dividir fora deles. Imprima a 100%, confira a régua de 50 mm (veja [Calibrar a impressora](#calibrar-a-impressora)) e alinhe as cruzes de folhas vizinhas. Use o mesmo molde para as duas laterais.

Ative **Ordem de montagem** para conferir os números das peças no molde e na lista de cortes. Comece pela esquerda e feche um triângulo de cada vez. O número azul indica a sequência e N1, N2 e seguintes indicam a posição na espessura. N1 fica junto ao papel. Faça um ensaio sem cola e use calços para reservar as posições inferiores. Repita a sequência na segunda lateral e espelhe uma delas. A lista de cortes ocupa folhas separadas no final da impressão.

## Calibrar a impressora
O PDF do molde sai com medidas exatas, mas alguns programas e impressoras reduzem a página para caber na área de impressão. Se a régua de 50 mm não medir 50 mm no papel:
1. Escolha A4 na horizontal e escala de 100% ou tamanho real, sem "ajustar à página".
2. Em **Imprimir molde**, use **Imprimir folha de teste** e meça a linha de 200 mm.
3. Digite o valor em **Linha de teste no papel**. O app amplia o molde para compensar e guarda o valor neste navegador.
4. Imprima com a mesma impressora e as mesmas opções. A régua de 50 mm deve medir 50 mm.

Uma régua de 50 mm que saiu com 48 mm corresponde a 192 mm na linha de teste. Com a correção ativa, o arquivo PDF fica maior que o tamanho real de propósito. Para outra impressora, refaça o teste ou volte o valor para 200.

## Exemplos fáceis de montar
Em **Planeje a ponte**, o campo **Exemplo fácil** abre a montagem mais simples de cada treliça para palitos de 112 × 10 × 2 mm. Foram escolhidas pela facilidade de corte, sem otimizar a resistência. Todas usam uma camada por barra e 90 mm entre laterais, o que deixa inteiras as travessas e a pista.

| Exemplo | Vão × altura entre nós | Palitos na ponte | Cortes | Molde |
|---|---|---|---|---|
| Warren, 5 painéis | 510 × 88,3 mm | 84 | nenhum | [PDF](Exemplos-faceis/Warren-510x88.pdf) |
| Pratt, 8 painéis | 560 × 70 mm | 106 | 42 de 80 mm | [PDF](Exemplos-faceis/Pratt-560x70.pdf) |
| Howe, 8 painéis | 560 × 70 mm | 106 | 42 de 80 mm | [PDF](Exemplos-faceis/Howe-560x70.pdf) |

Na Pratt e na Howe, as peças inclinadas são palitos inteiros que sobram 1,5 mm a mais em cada ponta. Por isso, algumas travessas ficam cerca de 1 mm fora do nível das outras.

## Projetos de 540 mm
A pasta [Exemplos-540](Exemplos-540) contém nove projetos com seus moldes em PDF, com listas de corte para palitos de 112 × 10 × 2 mm. As duas folhas `Arco-540x90` não têm arquivo de projeto e continuam com cortes para palitos de 100 mm. Baixe um arquivo `.ponte.json` e use **Abrir** no aplicativo. As distâncias entre nós foram escolhidas para palitos de 100 mm, por isso quase todas as peças recebem um corte com palitos de 112 mm. A [Warren de 6 painéis](Exemplos-540/Warren-75-85.pdf) e a [Pratt de 9 painéis](Exemplos-540/Pratt-60-80.pdf) usam só três medidas de corte.

O guia considera a ponte completa. As linhas verticais marcam cortes a 90°. Para preservar uma ponta arredondada, meça a partir da extremidade original. Para duas pontas retas, faça o primeiro corte e meça o comprimento final a partir da face cortada. O guia sinaliza quando o desenho da peça está reduzido.

## Como rodar
```bash
npm install
npm run dev          # desenvolvimento em http://localhost:5173
npm run build        # versão para hospedar (pasta dist/)
npm run build:single # um único index.html (pasta dist-single/), abre direto no navegador, sem internet
```

Para uma **ponte em arco com tirante inferior**, selecione Arco. O [arco de 75 mm](Exemplos-540/Arco-75-75.pdf) usa oito painéis de larguras diferentes para obter cortes de 45, 60, 70 e 85 mm com palitos de 100 mm, uma camada e largura de 75 mm. Com palitos de 112 mm, parte das peças tem medidas de corte quebradas. O [arco de 120 mm](Exemplos-540/Arco-120-70.pdf) segue uma parábola com oito painéis iguais e largura de 70 mm. Nos dois casos, a treliça é formada por segmentos retos, montantes e diagonais.

A **Warren curva** usa segmentos retos no banzo superior. Com uma camada por barra, largura de 85 mm e palitos de 100 × 10 × 2 mm, a [curva suave de 6 painéis](Exemplos-540/Warren-curva-77-85.pdf) tem 77 mm de altura e usa 95 palitos inteiros. Com palitos de 112 mm, essas peças precisam de corte. A [curva acentuada de 7 painéis](Exemplos-540/Warren-curva-75-85.pdf) tem 75 mm de altura e usa 92 inteiros e 12 peças cortadas com palitos de 100 mm. Os perfis de 6 e 7 painéis usam posições específicas dos nós. Para os demais números de painéis, o aplicativo usa uma parábola.

## Testes
`npm test` verifica 128 configurações livres e 24 automáticas, incluindo comprimentos, análise, contagem, sobreposições e limites de espessura das laterais. Também confere a calibração da impressora, a paginação em 1008 configurações e os números de montagem em 60 configurações, além das peças e ligações dos exemplos fáceis e das cotas e ângulos em 126 treliças.

## Publicação
Cada push na branch `main` roda os testes, faz o build e publica no GitHub Pages (`.github/workflows/deploy.yml`).

## Estrutura
- `src/model.js`: geração das treliças, análise estrutural e lista de materiais
- `src/exemplos.js`: exemplos fáceis de montar
- `src/Editor2D.jsx`: desenho/edição 2D em SVG
- `src/palitos3d.js`: montagem 3D palito por palito (pontas arredondadas, deslocamento na espessura)
- `src/View3D.jsx`: modelo 3D com @react-three/fiber
- `src/App.jsx`: painéis, resultados e relatório

## Observações sobre o cálculo
Os valores padrão (E = 8000 MPa, tração 10 MPa, compressão 8 MPa) são **efetivos e aproximados**, já descontando as colagens. O ideal é a turma ensaiar os próprios palitos e ajustar em "Palito e madeira (avançado)". O modelo é de treliça ideal (nós articulados, carga nos nós do tabuleiro) e serve para comparar soluções, não para prever exatamente a ruptura.
