# Validação 0.2.0 — implantação horizontal e tecnologias

Validação da configuração global de finalidade/agrupamento da issue #37: [relatório específico](validacao-finalidades.md), com testes, menu, imagens e medições das três notações. Este documento mantém os resultados da rodada visual de implantação.

Rodada de 2026-12-06 para a [issue #30](https://github.com/PHnsilva/Nodiagramn/issues/30). A versão é de desenvolvimento, sem release publicada. Todos os modelos e dados usados são sintéticos. A licença vigente consta em [LICENSE](../LICENSE).

## Ambiente e procedimento

Windows x64 10.0.26300, Node v24.22.3, Intel(R) Core(TM) i3-10100F CPU @ 3.60GHz, 8 processadores lógicos, 15.86 GiB de RAM. Dependências instaladas pelo lockfile. Acrescentada opentype.js 1.3.4 (MIT) para medir a fonte proporcional local; sem acesso remoto durante a renderização. As dependências foram instaladas com scripts desativados; nesta rodada não foi repetida a instalação limpa nem testado o instalador gráfico do Node. O procedimento de checkout e npm do README permanece aplicável. Fontes Source Sans 3 Semibold e Bold e as seis chaves Devicon originais desta rodada têm sua licença e fonte preservadas em assets/ e third_party/. O catálogo ampliado posteriormente está documentado em [tecnologias](tecnologias.md) e [validado separadamente](validacao-catalogo.md).

Comandos executados:

```powershell
node --test tests/*.test.js
node scripts/benchmark.js
node scripts/benchmark.js tecnologias tecnologias-vertical cenarios/comercio cenarios/fila cenarios/sincronizacao cenarios/contingencia
```

Os dez exemplos foram regenerados pela CLI da branch, incluindo o diagrama da própria ferramenta. A chamada normal continua sendo  `node bin/nodiagranm.js examples/tecnologias.json`.

## Testes automatizados

**67 testes aprovados, zero falhas.** A suíte usa a CLI real, além de validação e geometria:

- Preserva os modelos v1 anteriores; novos campos são opcionais e a validação não altera a entrada. O layout padrão muda para horizontal;  `direction: "vertical"` preserva a alternativa vertical, sem prometer identidade com o PNG da versão anterior.
- Verifica pessoas fora do ambiente, relações dirigidas com pessoas, símbolos semânticos, logos reais locais, resumo e legenda; tecnologia escrita em texto não infere logo ou provedor.
- Rejeita direção desconhecida/nula, pessoa sem responsabilidade/com parent, IDs duplicados, roles inválidos, resumo excessivo, listas nulas/excessivas, ícones desconhecidos, repetidos, objetos, SVG bruto, nomes de protótipo e caminhos arbitrários.
- Verifica contenção de filhos, separação de irmãos, endpoints nas bordas, ortogonalidade, posição dos rótulos, tradução entre grupos, pontas nas quatro direções e repetibilidade dos PNGs nos dez exemplos.
- Exercita XML escapado, caminhos com espaços/acentos, códigos de saída, saída padrão, substituição atômica e preservação de PNG anterior, inclusive nas falhas dos novos campos.
- Renderiza o exemplo enriquecido com APIs de rede Node bloqueadas. Essa guarda cobre HTTP/HTTPS, sockets, TLS, UDP e fetch; não é um firewall do sistema operacional. A inspeção de fonte também verifica ausência de chamadas de rede e processos externos no runtime.

A correção dos contornos foi validada com a suíte completa e nova medição: banco usa cilindro sem caixa retangular por baixo; fila usa canal com tampa curva e marcadores de mensagens; web usa janela com barra de navegador; mobile usa dispositivo em proporção vertical, com margens para alto-falante e navegação. Os grupos usam borda simples contínua. O tema usa fonte proporcional local medida pelo opentype.js, títulos com contraste e cores suaves por função, com profundidade por silhueta traseira. A auditoria npm da rodada não reportou vulnerabilidades conhecidas. Um teste específico impede o retorno da caixa retangular em banco e fila.

## Inspeção visual

A revisão de proporções mantém o mesmo modelo de arquitetura, com dimensões distintas para fila, web, mobile e banco, calculadas pela função e pelo conteúdo. Não são exigidas medidas no JSON de entrada. Na revisão final foram inspecionados os exemplos simples, denso e enriquecido horizontal: o logo RabbitMQ permanece acima dos metadados da fila, sem sobreposição observada. Logos únicos ficam junto ao título; múltiplas tecnologias usam etiquetas com nome. A fonte local Source Sans 3 usa peso 600 no corpo e 700 nos títulos. Uma silhueta traseira deslocada produz profundidade. O teste de colisão cobre títulos longos, quatro ícones e ambas as orientações; a CLI rejeita sobreposição entre as regiões de ícones e os limites reais das letras dentro do componente antes de gravar o PNG. Essa guarda não prova ausência universal de colisões no grafo inteiro.

Na rodada inicial foram inspecionadas prévias dos dez exemplos a 900 px e o enriquecido em resolução original. Após a correção das silhuetas e atualização da tipografia, os dez PNGs foram regenerados; foram inspecionados novamente os exemplos simples, denso e enriquecido horizontal/vertical em resolução original. As observações sobre redução a 900 px continuam sendo limites de leitura, sem garantia de legibilidade integral nessa largura.

| Exemplo | Resultado observado |
| --- | --- |
| [tecnologias](../examples/tecnologias.png) | Fluxo horizontal, pessoa externa, mobile nos dispositivos, portal e serviços em máquinas virtuais Azure. Logos Vue, Ionic, Capacitor, Azure, RabbitMQ e PostgreSQL reconhecíveis, com nomes em texto e legenda. Sem cortes ou colisões observados. A 900 px responsabilidades, protocolos e legenda ficam pequenos: abrir o PNG original é necessário para conferência detalhada. |
| [tecnologias-vertical](../examples/tecnologias-vertical.png) | Mesmo conteúdo com direção vertical. Melhora tamanho do texto a 900 px, mas exige rolagem. Máscaras interrompem trechos das conexões nos cabeçalhos para preservar títulos; origem, destino e ponta continuam visíveis. |
| [simples](../examples/simples.png) | Um sistema sem tecnologia inferida, com legenda genérica e rodapé quebrado; sem corte observado. |
| [implantacao](../examples/implantacao.png) | Aninhamento, externo e três status preservados. Setas agora chegam horizontalmente conforme as novas rotas; títulos não são atravessados por texto de conexão. A prévia reduz metadados; ampliar para os detalhes. |
| [denso](../examples/denso.png) | Doze instâncias em três estações, dez relações e externo. Sem sobreposição de cartões/cortes observados; texto muito pequeno na prévia de 900 px. Não se afirma legibilidade integral nessa largura. |
| [cli-local](../examples/cli-local.png) | Execução e arquivos locais documentados pela própria ferramenta, com conexões para leitura e gravação. |
| [cenários](validacao-contextos.md) | Comércio, fila, sincronização e contingência preservam relações e status; os layouts horizontais têm larguras diferentes. A sincronização mantém ciclo permitido e rota de retorno ortogonal. |

A CLI avisa quando a largura lógica excede 1350 px, sem reduzir fontes para encaixar o conteúdo. Grafos arbitrários ainda podem ter cruzamentos ou requerer revisão do recorte. Não se garante ausência universal de colisões. Este relatório documenta a rodada de C4 da issue #30; hoje a CLI também implementa as notações UML de atividades e casos de uso. O catálogo permanece finito: a issue #43 ampliou a base visual e a #45 amplia fichas de nuvem e papéis cache/armazenamento, sem cobrir todas as tecnologias, serviços ou stacks. Veja [o estado atual e seus limites](validacao-catalogo.md). Sem validação universal de emojis/alfabetos ou execução em outras plataformas.

## Desempenho e reprodução

Cinco processos Node novos por caso, sequenciais, com guarda de rede ativa. Tempo de parede inclui imports, layout, rasterização e gravação. Pico RSS por  `process.resourceUsage().maxRSS`, em KiB convertido para MiB; heap no encerramento é registrado separadamente. Cache de disco e carga do sistema não controlados. Não é SLA nem comparação entre produtos. Cada caso produziu o mesmo hash nas cinco repetições; isso não promete bytes iguais entre versões ou plataformas.

| Modelo | Entrada UTF-8 | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | ---: | --- | ---: | --- |
| simples | 348 B | 923 ms | 885–1682 ms | 110.7 MiB | 43526 B · 558×809 |
| implantacao | 1521 B | 1429 ms | 1100–1727 ms | 142.0 MiB | 143911 B · 1929×1367 |
| denso | 5144 B | 1506 ms | 1280–1654 ms | 163.1 MiB | 304345 B · 2766×1832 |
| tecnologias | 2371 B | 993 ms | 948–1203 ms | 142.8 MiB | 185936 B · 2358×1131 |
| tecnologias-vertical | 2398 B | 1156 ms | 944–1360 ms | 141.4 MiB | 181846 B · 956×2555 |
| cenarios/comercio | 1435 B | 1929 ms | 1258–2369 ms | 139.3 MiB | 136752 B · 2424×1089 |
| cenarios/fila | 1517 B | 1216 ms | 1170–2204 ms | 140.3 MiB | 145392 B · 1967×1230 |
| cenarios/sincronizacao | 1521 B | 1178 ms | 1117–1962 ms | 141.1 MiB | 135327 B · 2342×1053 |
| cenarios/contingencia | 1396 B | 1267 ms | 1117–1868 ms | 133.6 MiB | 127001 B · 1796×1104 |

Amostras, métricas e SHA-256 completos em [benchmark.json](benchmark.json) e [benchmark-contextos.json](benchmark-contextos.json). O segundo contém também os dois exemplos enriquecidos. O script grava em work/benchmark/results.json; os relatórios versionados são cópias da rodada descrita. Não foi quantificada economia de tokens, nem se afirma melhoria de desempenho em relação a rodadas anteriores.

## Integridade pública e custos

Código, modelos e exemplos genéricos; sem caminhos pessoais absolutos, credenciais, dados corporativos ou material enviado a geradores. Logos obtidos diretamente do repositório oficial Devicon, por commit fixo, sob MIT; fonte OFL e licenças de dependências preservadas. Marcas identificam tecnologias declaradas, sem afirmar afiliação. Execução inteiramente local, sem API, serviço remoto, infraestrutura ou cobrança por diagrama. A licença vigente consta em [LICENSE](../LICENSE). A publicação de release continua pendente.

A entrega de UML de atividades tem registro próprio em [validacao-atividades.md](validacao-atividades.md), incluindo regressão dos PNGs C4 e medição local.

A entrega de casos de uso e a regressão combinada das três notações estão em [validacao-casos-de-uso.md](validacao-casos-de-uso.md).

## Catálogo e papéis cache/armazenamento — issue #45 — 2026-12-13

O relatório [validacao-catalogo.md](validacao-catalogo.md) registra 206 fichas, cobertura dos serviços cloud acrescentados, inspeção visual dos exemplos Redis Cache-Aside/Cassandra/Azure Blob/Cloudflare + AWS, dimensões, benchmark e lacunas identificadas. `npm.cmd test`: 171 testes aprovados, zero falhas. Os 26 modelos JSON em `examples/` foram regenerados com `--no-config`. Nenhuma dependência de runtime ou arquivo de ícone foi adicionado; o custo de pacote dos novos exemplos está discriminado no relatório. O benchmark é uma amostra local de renderização e não mede economia de tokens do Codex.

## Revisão dos PRs encadeados — 2026-12-12

Foram reproduzidos e corrigidos oito achados de revisão nos PRs #33, #35 e #38: altura do rótulo `extend` fora dos limites; deslocamento aplicado duas vezes nas rotas; legendas de sistema fora de elipses altas, inclusive quando a própria legenda tem muitas linhas; rótulos de pares independentes que se sobrepunham no mesmo trilho; colisão entre IDs de host/grupo C4 com hífen; colisão entre IDs de grupo/raia UML e o marcador de elementos sem grupo; e finalidade de implantação que não removia grupos fixos ao recomendar `none`. A correção da largura mínima do cabeçalho de raia do PR #32 também está presente e tem regressão automatizada.

`npm test`: 145 testes aprovados, zero falhas. Os 21 modelos sintéticos em `examples/` foram regenerados. Foram inspecionados os exemplos agrupados C4, atividades e casos de uso em modo processo/módulo, além dos exemplos de configuração global e das imagens UML modificadas. Quatro modelos de estresse foram renderizados em `work/`: condição `extend` longa, nome de caso de uso alto, legenda de sistema multilinha e pares independentes de rótulos `extend` com 50 linhas. Endpoints e legendas permaneceram visíveis; os dois rótulos de cada par usaram trilhos distintos, sem sobreposição.

Desempenho: cinco processos novos por modelo, guarda de rede do Node ativa; hash PNG repetível em todas as amostras. Windows 10.0.26300, Node v24.22.3, Intel Core i3-10100F. Medianas/pico RSS: simples 467 ms/115,6 MiB; implantação 635 ms/140,4 MiB; denso 816 ms/163,3 MiB; atividade agrupada 731 ms/185,0 MiB; casos de uso sem grupos 614 ms/180,2 MiB; casos por módulo 650 ms/186,6 MiB; casos por processo 529 ms/185,6 MiB; implantação agrupada 604 ms/138,0 MiB; configuração UC 545 ms/187,3 MiB; configuração atividade 697 ms/192,3 MiB; configuração implantação 571 ms/134,7 MiB. O clássico de casos de uso mediu 577 ms/178,7 MiB. Tempos locais, não SLA nem comparação entre versões.

Os resultados brutos ficaram em `work/benchmark/results.json` e não são parte da publicação. As fontes e licenças de terceiros foram preservadas. A licença própria definida posteriormente consta em [LICENSE](../LICENSE).

## Correção de ciclos de retentativa UML — PR #42 — 2026-12-13

O roteamento de retorno agora reserva espaço dentro do grupo lógico ou da raiz que contém o ciclo. Em atividades verticais, os trilhos ficam fora das raias; em atividades horizontais, ficam abaixo delas. O grupo pai cresce junto com a reserva, sem esticar as raias até a largura da página. Ciclos irmãos/aninhados e rótulos de guardas usam trilhos separados. A validação geométrica também verifica que um retorno agrupado permanece dentro do grupo e fora das raias.

Foram adicionadas regressões para ciclo vertical agrupado, ciclos horizontais aninhados e duas guardas que retornam à mesma ação. As três renderizações sintéticas foram inspecionadas: grupos e raias permanecem contidos, trilhos não atravessam títulos, e as guardas ficam legíveis sem sobreposição. Todos os 22 PNGs em `examples/` foram regenerados com `--no-config`, sem falhas; exemplos de atividades simples, agrupadas e configuração também foram inspecionados.

Validação automatizada: `npm.cmd test` — 166 aprovados, 0 falhas; `git diff --check` e `git diff --cached --check` sem erros. Desempenho, com `node scripts/benchmark.js`: cinco processos Node novos por caso; hashes PNG repetidos nas cinco amostras. Medianas de 454 ms (simples, pico 128,1 MiB), 617 ms (implantação, 157,5 MiB) e 794 ms (denso, 175,3 MiB). São medidas locais, sem controle de cache/carga, e não constituem SLA.

Comparação reproduzível de criação inicial por escopo: `npm.cmd run benchmark:generation` cobriu três contextos e oito diagramas; observou 5.339 tokens de texto com Nodiagranm e 17.855 na referência SVG direta (70,10% menos nessa amostra). Incluindo uma rodada conservadora de reemissão dos artefatos corrigidos, foram 9.787 contra 26.317 (62,81% menos). A medição de edição incremental, executada separadamente por `npm.cmd run benchmark:tokens`, cobriu dez mudanças em C4/UML: 13.063 tokens em reescrita contra 4.401 em deltas (66,31% menos); com bootstrap inicial, 4.899 tokens (62,50% menos). Os dez casos medidos superaram 50%. As contagens usam texto observável com tokenizer local, não uso faturado do Codex, e não provam economia universal.

## Formas e catálogo de serviços — PR #46 — 2026-12-17

A suíte `node --test tests/*.test.js` aprovou 177 testes, com zero falhas. Os exemplos JSON foram renderizados com `--no-config`. A revisão visual incluiu os exemplos de rede, arquivos e grade, de armazenamento em bloco, arquivos e objetos e de Cloudflare com AWS. Foram corrigidos a faixa textual do armazenamento e o contorno próximo ao título. Os testes cobrem os novos papéis, a orientação automática e os ícones locais em C4 e UML.

O benchmark usou `node scripts/benchmark.js simples implantacao denso cenarios/rede-arquivos-grade cenarios/armazenamento-tipos cenarios/cloudflare-aws-edge`. Cada caso executou cinco processos novos com a guarda de rede do Node. Os cinco hashes PNG coincidiram em cada caso.

| Modelo | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | ---: | ---: | ---: |
| simples | 1.700 ms | 1.432–1.717 ms | 117,5 MiB | 558 × 809 |
| implantação | 3.106 ms | 2.623–5.433 ms | 142,4 MiB | 1.929 × 1.367 |
| denso | 2.573 ms | 1.979–4.028 ms | 164,7 MiB | 2.766 × 1.832 |
| rede, arquivos e grade | 2.478 ms | 1.838–3.874 ms | 145,2 MiB | 1.031 × 2.511 |
| tipos de armazenamento | 1.554 ms | 1.338–2.513 ms | 137,1 MiB | 1.157 × 1.628 |
| Cloudflare e AWS | 2.275 ms | 1.701–2.992 ms | 162,2 MiB | 975 × 4.511 |

O resultado bruto fica em `work/benchmark/results.json`. Os tempos dependem da carga e do ambiente local. A medição não estabelece uma garantia de desempenho ou economia de tokens. `npm.cmd pack --dry-run --json --ignore-scripts` mediu 8.426.738 bytes compactados e 16.252.960 bytes descompactados, com 2.301 entradas. Nenhum pacote foi publicado.

## Disposição de atores em casos de uso — 2026-12-31

Uma regressão sintética com dois atores e associações intercaladas reproduziu a dispersão de casos independentes do mesmo ator. O layout agora ordena componentes de dependência pela afinidade com o ator e reserva os canais de associação pela distância. Grupos explícitos mantêm sua ordem. O teste verifica proximidade, ortogonalidade e ausência de cruzamentos entre atores nesse cenário. A técnica não garante ausência de cruzamentos em grafos compartilhados ou com grupos interligados.

`node --test tests/*.test.js`, com a integração MyTools habilitada, aprovou 209 testes, sem falhas ou testes ignorados. Os cinco exemplos sintéticos de casos de uso foram renderizados com `--no-config` e permaneceram idênticos aos PNGs versionados. Foi inspecionado visualmente o exemplo agrupado por processo e uma renderização local do cenário de regressão, sem incorporar dados externos ao repositório.

`node scripts/benchmark.js simples implantacao denso casos-de-uso casos-de-uso-processos atividades atividades-agrupadas` executou cinco processos com guarda de rede por exemplo. Os hashes foram determinísticos em todos os casos. As medianas de casos de uso e casos por processo foram 516 ms e 645 ms, com pico de 187 e 192 MiB. Atividades e atividades agrupadas mediram 660 ms e 666 ms, com pico de 182 e 190 MiB. Valores locais sujeitos à carga, sem garantia de desempenho.
