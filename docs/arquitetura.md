# Decisões arquiteturais

<img src="../examples/cli-local.png" width="800" alt="C4 de implantação da execução local do Nodiagranm" />

Modelo genérico da instalação implementada, gerado pela própria CLI a partir de `examples/cli-local.json`. Representa os arquivos JSON e PNG como armazenamentos de dados; nenhum sistema ilustrado faz parte do runtime da ferramenta. A versão de desenvolvimento não foi publicada como release.

## CLI independente

Node.js 24+ com módulos JavaScript, sem etapa de compilação do projeto, servidor ou infraestrutura. `bin/nodiagranm.js` trata argumentos, arquivo e códigos de saída; `src/model.js` valida o contrato; `src/render.js` calcula o layout e a imagem. O comando roda diretamente no checkout. `private: true` evita publicação acidental no npm; a versão 0.1.0 identifica a implementação de desenvolvimento.

O JSON contém somente conteúdo e relações. Não importa código nem depende dos sistemas ilustrados. `--check` carrega apenas o validador, sem precisar do renderizador. Em renderização, validação precede o layout e qualquer gravação.

## Layout e PNG

ELK Layered organiza o grafo composto, incluindo relações entre níveis e rótulos. Direção vertical, espaçamentos fixos e semente fixa atendem a leitura de PRs sem desenhar coordenadas por exemplo. O motor fornece contêiner de referência para cada rota; o SVG converte os pontos para posições absolutas. Desvios inferiores a um pixel nas fronteiras compostas são alinhados ao eixo; trajetos realmente diagonais causam erro.

O SVG interno usa formas básicas e texto escapado, sem imagens ou URLs de entrada. A ponta de cada seta é desenhada a partir do último segmento, sem depender de suporte do renderizador à orientação de marcadores. Máscaras da área textual dos cabeçalhos protegem sua leitura. Elas podem causar uma interrupção visual no trecho que cruza o cabeçalho, sem alterar origem ou destino.

resvg converte o SVG em PNG em memória. Noto Sans Mono Regular incluída, sem fontes do sistema, usa avanço de 0,6 em para a quebra de texto latino. Fonte 14 para responsabilidades, 16 para nomes, 12 para metadados e rótulos; zoom de PNG 1,5. Ícones são formas originais genéricas. O tema não requer marcas de fornecedores.

ELK e resvg evitam um motor próprio de layout/rasterização e a instalação de navegador/Graphviz. São somente duas dependências diretas e um binário opcional instalado no Windows x64. Os avisos e justificativas estão em `third_party/NOTICE.md`; o código dessas bibliotecas não foi modificado.

## Integridade e limites

Arquivo temporário exclusivo na mesma pasta da saída; após gerar todo o PNG, a CLI renomeia para o destino. Entrada inválida ou erro de renderização não toca o PNG anterior. Falhas de gravação normais limpam o temporário; encerramento forçado pode deixá-lo. Não há fila, cache, processo persistente, acesso remoto ou tentativa de corrigir fatos automaticamente.

Limites de tamanho, profundidade, quantidade de elementos e área de imagem reduzem consumo acidental. Grafos muito conectados ainda podem exigir mais tempo e divisão por escopo. A verificação semântica e a revisão do PNG são obrigatórias no fluxo do agente, separadas da validação estrutural da CLI.

## Evolução

O contrato v1 descreve exclusivamente C4 de implantação, sem campo de notação. Antes de incluir atividades ou casos de uso, introduzir seleção explícita do tipo preservando a compatibilidade da entrada v1 existente. Reutilizar parser, saída atômica, fonte, tema e interface, mantendo validadores e regras de layout por notação. Não implementar editor de UML nem documentos longos neste PR.
