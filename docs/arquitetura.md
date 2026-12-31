# Decisões arquiteturais

<img src="../examples/cli-local.png" width="800" alt="C4 de implantação da execução local do Nodiagranm" />

Modelo genérico da instalação implementada, gerado pela própria CLI a partir de `examples/cli-local.json`. Representa os arquivos JSON e PNG como armazenamentos de dados; nenhum sistema ilustrado faz parte do runtime da ferramenta. A versão de desenvolvimento não foi publicada como release.

## CLI independente

Node.js 24+ com módulos JavaScript, sem etapa de compilação do projeto, servidor ou infraestrutura. `bin/nodiagranm.js` trata argumentos, arquivo e códigos de saída; `src/model.js` valida o contrato; `src/render.js` calcula o layout e a imagem. O comando roda diretamente no checkout. `private: true` evita publicação acidental no npm; a versão 0.2.0 identifica a implementação de desenvolvimento.

O JSON contém somente conteúdo e relações. Não importa código nem depende dos sistemas ilustrados. `--check` carrega apenas o validador, sem precisar do renderizador. Em renderização, validação precede o layout e qualquer gravação.

## Layout e PNG

O tema usa cabeçalho com faixa discreta, títulos hierárquicos, grupos claros e componentes com profundidade por silhueta traseira. Web, mobile, fila e banco combinam formas próprias e paletas semânticas; os ícones identificam a tecnologia explícita. A cor não substitui a anotação textual de status. O conteúdo detalhado permanece opcional, para evitar transformar cada componente em um bloco extenso de documentação.

As larguras dos componentes são calculadas pelas métricas do conteúdo dentro de faixas próprias por função. A web usa mais largura; mobile permanece estreito e vertical; banco tem largura menor; fila privilegia uma faixa longa e baixa. A fila junta função e tecnologia em uma linha, ancora o logo único no cabeçalho ou agrupa várias tecnologias em etiquetas e usa entrelinha compacta consistente entre medição e desenho. Os textos completos permanecem disponíveis e aumentam a altura quando necessário. Não há dimensões fornecidas pelo modelo ou exceções de layout por exemplo.

No C4, ELK Layered organiza o grafo composto, incluindo relações entre níveis e rótulos. A direção horizontal é o padrão. `direction: vertical` escolhe a alternativa vertical, e `direction: auto` avalia as duas quando a largura horizontal supera 1.400 unidades. A alternativa vertical só é escolhida quando reduz a largura em pelo menos 25%, mantém altura e área dentro dos limites e pode ser calculada. Espaçamentos e semente fixos dispensam coordenadas por exemplo. A compatibilidade v1 preserva o conteúdo válido anterior; não promete a mesma disposição nem os mesmos bytes do PNG. O motor fornece contêiner de referência para cada rota; o SVG converte os pontos para posições absolutas. Desvios inferiores a um pixel nas fronteiras compostas são alinhados ao eixo; trajetos realmente diagonais causam erro.

O SVG interno usa formas básicas, texto escapado e vetores do catálogo empacotado. Um manifesto opcional aceita SVGs locais validados, sem scripts ou recursos externos. Classes simples de pintura são convertidas em atributos na memória. A ponta de cada seta é desenhada a partir do último segmento, sem depender de suporte do renderizador à orientação de marcadores. Máscaras da área textual dos cabeçalhos protegem sua leitura. Elas podem causar uma interrupção visual no trecho que cruza o cabeçalho, sem alterar origem ou destino.

resvg converte o SVG em PNG em memória. Source Sans 3 Semibold e Bold incluída, sem fontes do sistema, tem suas métricas proporcionais medidas com opentype.js para a quebra de texto latino. Fonte 14 para responsabilidades, 16 para nomes, 12 para metadados e rótulos, com zoom de PNG 1,5. Símbolos semânticos originais distinguem pessoa, web, mobile, fila, banco, cache, armazenamento, grade de dados, arquivos compartilhados, rede, segurança, fluxo e distribuição de eventos. A área reservada para moldura e conteúdo mantém texto e logos afastados dos detalhes da forma. Grupos usam borda simples contínua. O campo opcional `icons` escolhe explicitamente IDs locais de `data/icon-keys.json`. Os SVGs estão em `assets/icons/`, e versões, fontes e direitos ficam em `data/icon-sources.json`, `assets/icons/SOURCE.txt` e `third_party/NOTICE.md`. O manifesto opcional valida arquivos locais e restringe referências externas. A busca arquitetural está separada em `src/technology-catalog.js`. Consulte [o catálogo e seus limites](tecnologias.md) e [sua validação](validacao-catalogo.md). IDs internos de gradientes são separados por ocorrência. A legenda quebra nomes longos para evitar sobreposição.

ELK e resvg evitam um motor próprio de layout/rasterização e a instalação de navegador/Graphviz. São três dependências diretas e um binário opcional instalado no Windows x64. Os avisos e justificativas estão em `third_party/NOTICE.md`; o código dessas bibliotecas não foi modificado.

## Integridade e limites

Arquivo temporário exclusivo na mesma pasta da saída; após gerar todo o PNG, a CLI renomeia para o destino. Entrada inválida ou erro de renderização não toca o PNG anterior. Falhas de gravação normais limpam o temporário; encerramento forçado pode deixá-lo. Não há fila, cache, processo persistente, acesso remoto ou tentativa de corrigir fatos automaticamente.

Limites de tamanho, profundidade, quantidade de elementos e área de imagem reduzem consumo acidental. Grafos muito conectados ainda podem exigir mais tempo e divisão por escopo. A verificação semântica e a revisão do PNG são obrigatórias no fluxo do agente, separadas da validação estrutural da CLI.

## Evolução

O contrato v1 aceita `diagram` explícito: `deployment`, `activity` ou `usecase`; sem esse campo preserva C4. `src/diagram.js` despacha validação e renderização; `activity.js` e `uml-model.js` verificam o subconjunto de atividades. `uml-render.js` usa ELK/resvg e as mesmas métricas tipográficas do C4, sem novas dependências. Partições de responsabilidade são grupos retangulares, dimensionados automaticamente. Decisões/merge têm pontas ajustadas à fronteira do losango, mantendo rotas ortogonais. Parser, escrita atômica e códigos de saída são compartilhados. Não há editor ou simulação de execução.

## Contexto e seleção da representação

O texto usa Source Sans 3 Semibold (600) e Bold (700), com métricas e contornos medidos no arquivo correspondente ao peso desenhado. Um logo único ocupa o espaço reservado no cabeçalho; stacks usam etiquetas nomeadas depois da tecnologia. O plano de conteúdo calcula regiões de letras e ícones uma única vez e o SVG reutiliza essas posições. Antes do layout, colisões entre marcas e letras ou entre marcas são rejeitadas; isso evita publicar uma imagem parcial ou com esse tipo de sobreposição. A verificação não substitui a inspeção de cruzamentos entre relações no diagrama completo. Uma camada posterior sólida de 5×6 unidades acrescenta profundidade aos componentes.

`people` acrescenta contexto fora do ambiente, sem declarar pessoas como instâncias de implantação. `summary` sintetiza a arquitetura declarada pelo autor. `role` é semântico e independente de `kind`; `icons` exige escolha explícita, nunca inferida de nomes ou descrições. O modelo pode combinar símbolos genéricos e tecnologias; logos não validam uma implantação real. O runtime continua offline; opentype.js mede somente a fonte empacotada.

A notação C4 [permite formas livres e recomenda uma chave](https://c4model.com/diagrams/notation); [implantação pode usar ícones de infraestrutura](https://c4model.com/diagrams/deployment). O catálogo inclui C4 de implantação e os subconjuntos UML de atividades e casos de uso documentados. Conforme a [orientação sobre diagramas C4](https://c4model.com/diagrams), cada projeto seleciona o mínimo que acrescente valor e responda às suas perguntas. Não existe número obrigatório, nem obrigação de todas as notações. As issues #2 e #3 acrescentam os subconjuntos de atividades e casos de uso.

## Casos de uso

`usecase.js` valida atores, casos e relações. `usecase-layout.js` compõe uma coluna vertical de elipses, agrupa componentes conectados e posiciona atores perto das associações. Canais de associação ficam à esquerda e dependências à direita; intervalos disjuntos reutilizam canais. O roteador específico evita que ligações atravessem os corpos e reserva canais dimensionados pelos rótulos. Não recebe coordenadas por exemplo. O C4 e atividades continuam usando ELK. `usecase-render.js` compartilha métricas, PNG e desenho de pontas com UML. Associação é normalizada só para composição, sem seta; include/extend mantêm direção semântica. O ponto de conexão do ator fica no contorno da figura ou na mão do palito, fora do nome. O padrão outline usa figura vazada, sem rosto ou gradiente; avatar e stick continuam configuráveis. As elipses não têm camada de sombra. `«actor»` identifica o papel e o estilo é independente do tema.

## Preferências de apresentação UML

`presentation` seleciona o preset `expressive` (cores e ícones) ou `classic` (sóbrio). `icons` sobrescreve o padrão do tema. `uml-style.js` valida as preferências e contém paletas e vetores originais; ações recebem ícones explícitos e espaço próprio antes da composição do texto. Atividades usa vertical na ausência de `direction`; a alternativa horizontal permanece. Nenhuma dessas preferências modifica os validadores do fluxo ou o C4.


A tipografia UML usa Inter SemiBold, peso 600, com ações e atores em 18 unidades, casos em 20 e rótulos em 14. As larguras são medidas no arquivo Inter real, com reserva para ícones; C4 preserva os pesos anteriores. `access` representa entrada/permissão, `request` um requerimento em documento e `review` uma inspeção genérica com lupa. Marcas de provedores não são inferidas de pedidos genéricos.

## Sistemas responsáveis e tecnologias explícitas

`systems` declara até 20 sistemas `{id, name, icon?, mark?, external?}`. `icon` aceita uma chave do catálogo local, descoberta com `nodiagranm catalog icons search TERMOS`; as seis chaves antigas continuam funcionando. `mark` usa 1–3 letras/números para uma marca textual própria, sem SVG arbitrário. Escolha um ou outro. A ação referencia `system` por ID; o nome e o logo/marca ficam em uma faixa reservada abaixo da ação. A ausência de sistema ou ícone não gera símbolo genérico automaticamente. `icon` na ação continua opcional para resultados como recusa. `presentation.icons: false` oculta as marcas, mas mantém os nomes dos sistemas. Microsoft Entra ID exige identificação por nome junto ao logo e seus termos específicos em third_party/. Os exemplos são sintéticos, sem inferir a tecnologia de sistemas reais.

Agrupamentos por módulo, processo ou camada: [contrato e recomendações](agrupamentos.md).

A [configuração global por finalidade](finalidades.md) é resolvida antes do despacho por notação. `purpose.js` materializa uma alternativa explícita em `groups`/`group`, sem inferir membros nem alterar hosts/raias; valida todas as alternativas. `config.js` fornece persistência atômica no perfil e `configure.js` expõe menu, argumentos e catálogo JSON. Somente a CLI lê o arquivo global; a API recebe preferências como argumento. Novas notações reutilizam esse contrato e registram sua coleção agrupável no módulo compartilhado.
