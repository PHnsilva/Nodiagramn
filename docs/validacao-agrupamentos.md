# Validação dos agrupamentos — issue #34

Rodada de 2026-12-06, Windows x64, Node 24.22.3, mesma instalação e dependências das entregas anteriores.

**128 testes aprovados, zero falhas.** Cobertura: contratos sem mutação, tipos explícitos/custom, duplicatas entre categorias, referência ausente, grupo vazio, contenção geométrica e PNG repetível nas quatro variantes. A implantação mantém o host real como ancestral de cada instância. Os três exemplos C4 sem grupos preservam os hashes anteriores. Os demais testes cobrem relações, sistemas responsáveis e execução offline da CLI.

Inspeção dos quatro exemplos: blocos com cabeçalho/tipo e cores suaves, casos dentro dos grupos, responsáveis em raias dentro dos processos, e grupos tracejados dentro dos hosts. Foi corrigida a legenda de grupo lógico e a ordem de desenho das raias aninhadas. Sem cortes de texto observados nas imagens originais. Os grafos extensos continuam exigindo ampliação ou rolagem; não há garantia de ausência universal de cruzamentos.

Cinco processos Node novos por caso, com APIs de rede bloqueadas. Medição inclui imports, layout, PNG e gravação; RSS via process.resourceUsage. Cache e carga do sistema não isolados. Todos os hashes se repetiram por caso. Sem alegação de economia de tokens ou ganho comparativo.

| Caso | Mediana | Pico RSS | PNG |
| --- | ---: | ---: | --- |
| atividades-agrupadas | 674 ms | 184.8 MiB | 177028 B · 1226×2712 |
| casos-de-uso-modulos | 549 ms | 188.1 MiB | 250386 B · 1901×2765 |
| casos-de-uso-processos | 525 ms | 185.2 MiB | 251894 B · 1901×2765 |
| implantacao-agrupada | 610 ms | 139.6 MiB | 152050 B · 2571×1053 |
| simples | 453 ms | 115.2 MiB | 43526 B · 558×809 |
| implantacao | 617 ms | 141.0 MiB | 143911 B · 1929×1367 |
| denso | 806 ms | 162.7 MiB | 304345 B · 2766×1832 |

Amostras em [benchmark-agrupamentos.json](benchmark-agrupamentos.json) e [benchmark-regressao-agrupamentos.json](benchmark-regressao-agrupamentos.json). Comandos e decisões em [agrupamentos.md](agrupamentos.md). Exemplos exclusivamente sintéticos; referência corporativa usada somente para orientação visual. Sem nova dependência, instalação limpa, infraestrutura ou release. Os limites e os fatos arquiteturais continuam sendo responsabilidade do autor.
