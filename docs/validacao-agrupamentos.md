# Validação dos agrupamentos — issue #34

Rodada consolidada de 2026-12-12, Windows 10 x64, Node v24.22.3, Intel i3-10100F, mesma instalação e dependências das entregas anteriores.

**134 testes aprovados, zero falhas.** Cobertura: contratos sem mutação, tipos explícitos/custom, duplicatas entre categorias, referências ausentes, grupo vazio, contenção geométrica e PNG repetível nas quatro variantes. A implantação mantém o host real como ancestral de cada instância. Os três exemplos C4 sem grupos preservam os hashes anteriores. Os demais testes cobrem relações, sistemas responsáveis, legendas de sistema multilinha em elipses UML, alocação de trilhos para evitar sobreposição entre rótulos e execução offline da CLI.

Inspeção dos quatro exemplos: blocos com cabeçalho/tipo e cores suaves, casos dentro dos grupos, responsáveis em raias dentro dos processos, e grupos tracejados dentro dos hosts. Foi corrigida a legenda de grupo lógico e a ordem de desenho das raias aninhadas. Sem cortes de texto observados nas imagens originais. Os grafos extensos continuam exigindo ampliação ou rolagem; não há garantia de ausência universal de cruzamentos.

Cinco processos Node novos por caso, com APIs de rede bloqueadas. Medição inclui imports, layout, PNG e gravação; RSS via process.resourceUsage. Cache e carga do sistema não isolados. Todos os hashes se repetiram por caso. Sem alegação de economia de tokens ou ganho comparativo.

| Caso | Mediana | Pico RSS | PNG |
| --- | ---: | ---: | --- |
| atividades-agrupadas | 731 ms | 185.0 MiB | 177028 B · 1226×2712 |
| casos-de-uso-modulos | 650 ms | 186.6 MiB | 251684 B · 1901×2765 |
| casos-de-uso-processos | 529 ms | 185.6 MiB | 253195 B · 1901×2765 |
| implantacao-agrupada | 604 ms | 138.0 MiB | 152050 B · 2571×1053 |
| simples | 448 ms | 115.4 MiB | 43526 B · 558×809 |
| implantacao | 670 ms | 139.7 MiB | 143911 B · 1929×1367 |
| denso | 809 ms | 163.3 MiB | 304345 B · 2766×1832 |

Amostras atuais em [benchmark-agrupamentos.json](benchmark-agrupamentos.json); a regressão histórica C4 está em [benchmark-regressao-agrupamentos.json](benchmark-regressao-agrupamentos.json). Grupos de casos de uso e processos foram reinspecionados após a correção de legenda em elipses. Comandos e decisões em [agrupamentos.md](agrupamentos.md). Exemplos exclusivamente sintéticos; referência corporativa usada somente para orientação visual. Sem nova dependência, instalação limpa, infraestrutura ou release. Os limites e os fatos arquiteturais continuam sendo responsabilidade do autor.
