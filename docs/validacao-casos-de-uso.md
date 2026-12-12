# Validação UML de casos de uso — issue #3

Rodada de 2026-12-06, Windows x64, Node 24.22.3, i3-10100F e 15,86 GiB de RAM. Mesmas dependências da versão visual aprovada, sem instalação adicional. A versão 0.2.0 continua de desenvolvimento, sem release.

## Critérios e testes

Na validação isolada atual do PR #33, `npm test` aprovou **122 testes, zero falhas**, incluindo regressões para legendas longas em várias linhas. A suíte cobre contrato sem mutação, regressões C4/atividades, entradas inválidas, associações simétricas, include cíclico, extend entre tipos incompatíveis, nomes longos, escape XML, PNG determinístico, contenção dos casos e atores fora da borda.

Na branch combinada com os agrupamentos do PR #35, `npm test` aprovou **133 testes, zero falhas**. O conjunto inclui a nova regressão de legenda de sistema com 40 linhas; detalhes e métricas atuais estão no [relatório de agrupamentos](validacao-agrupamentos.md).

Testes geométricos verificam extremidades na elipse, conexão no contorno da figura ou na mão do palito, ortogonalidade, direção das dependências e ausência de seta nas associações. O caso denso verifica uma única coluna de casos, canais que não atravessam corpos e rótulos de dependência sem sobreposição entre si. Os presets e sobrescritas de ícones/atores são exercitados independentemente da semântica. Associações invertidas geram bytes idênticos. A CLI real roda com APIs de rede bloqueadas, aceita caminhos com espaços e acentos e preserva o PNG anterior quando a referência é inválida. A guarda não é um firewall do sistema operacional.

| Critério da issue | Evidência |
| --- | --- |
| Atores, sistema, casos, association/include/extend | `usecase.js`, `usecase-render.js` e contrato em `casos-de-uso.md`. |
| Exemplo solicitar/aprovar/recusar | `examples/casos-de-uso.json` e PNG correspondente. |
| Inválido e regressão | 122 testes na validação atual, incluindo referência ausente, ciclo, tipos incompatíveis e legenda multilinha; modelos anteriores preservados. |
| Inspeção e desempenho | Seções abaixo e amostras JSON versionadas. |
| Instalação e execução | README com comando normal, `--check`, teste e dependências; smoke com comando instalado fora do checkout. |

## Inspeção visual

Foram inspecionados o [tema visual](../examples/casos-de-uso.png) e o [clássico](../examples/casos-de-uso-classico.png), em coluna vertical: visual 1883×2540 e clássico 1883×2436. O visual usa atores vazados, com contorno grosso e sem rosto; o clássico usa palitos. Elipses são planas e sem camada de sombra. Ícones, cores, relações e posição das associações foram preservados, com texto Inter regular/seminegrito. Não foram observados cortes ou sobreposição nos exemplos inspecionados.

A composição vertical permite conferir nomes e símbolos com menos redução que a anterior; detalhes dos rótulos ainda podem exigir abrir o PNG original. Diagramas extensos demandam rolagem. Não se promete ausência universal de cruzamentos de relações em grafos arbitrários.

Os quatorze exemplos públicos foram regenerados pela CLI, incluindo os presets clássicos. Os PNGs C4 preservaram o visual anterior. Atividades usa vertical por padrão, com cores de partições e ícones nas ações; foram mantidos os testes da alternativa horizontal e de raias pequenas.

## Desempenho

```powershell
node --test tests/*.test.js
node scripts/benchmark.js
node scripts/benchmark.js atividades atividades-classico casos-de-uso casos-de-uso-classico
node bin/nodiagranm.js examples/casos-de-uso.json --check
node bin/nodiagranm.js examples/casos-de-uso.json
```

Cinco processos Node novos por caso, sequenciais, incluindo imports, layout, rasterização e gravação. Pico RSS via `process.resourceUsage().maxRSS`. Cache e carga do sistema não isolados; não é SLA nem comparação de ganho. APIs de rede Node bloqueadas. Hash idêntico nas cinco repetições de cada modelo; três hashes C4 coincidem também com a rodada anterior.

| Caso | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | --- | ---: | --- |
| atividades | 726 ms | 714–741 ms | 189,8 MiB | 154935 B · 1154×2454 |
| atividades-classico | 801 ms | 717–817 ms | 189,0 MiB | 144233 B · 1154×2402 |
| casos-de-uso | 535 ms | 527–557 ms | 180,2 MiB | 229096 B · 1883×2540 |
| casos-de-uso-classico | 526 ms | 517–535 ms | 178,7 MiB | 205215 B · 1883×2436 |
| simples | 651 ms | 572–1063 ms | 115,1 MiB | 43526 B · 558×809 |
| implantacao | 774 ms | 742–1205 ms | 140,5 MiB | 143911 B · 1929×1367 |
| denso | 1098 ms | 1089–1491 ms | 163,1 MiB | 304345 B · 2766×1832 |

Amostras completas em [benchmark-casos-de-uso.json](benchmark-casos-de-uso.json) e [benchmark-regressao-casos-de-uso.json](benchmark-regressao-casos-de-uso.json). Não se quantificou economia de tokens ou vantagem sobre outras ferramentas.

## Execução e limites

O comando instalado por usuário executou `--check` e gerou ambos os exemplos UML a partir de outro diretório. Não se repetiu instalação limpa: o vínculo existente usa este checkout e o lockfile anterior. Nenhuma dependência, API, infraestrutura ou cobrança adicional. Avisos de terceiros e UNLICENSED preservados.

Implementa somente o subconjunto documentado de UML: sem generalização, pontos de extensão nomeados, execução de tokens ou validação semântica de requisitos. PNGs precisam de revisão pelo autor. Exemplos públicos são sintéticos, sem dados corporativos ou caminhos pessoais. Este PR depende do PR de atividades #32, que depende da versão visual #31; merges seguem decisão explícita de Pedro.

A tipografia UML usa Inter 4.1 original, regular 400 e seminegrito 600: casos em 20 unidades, atores em 18 e relações em 14. Os mesmos arquivos e pesos são medidos e desenhados. A figura outline é vazada, sem rosto ou gradiente, com traço de 3,2 unidades. O teste de configuração verifica ausência de gradiente/sombra no padrão e mantém avatar/stick como alternativas explícitas. Licença OFL integral incluída.

Sistemas/tecnologias de apoio podem ser referenciados por `system`, com catálogo `systems` e faixa de logo/nome reservada. Essa anotação não move automaticamente o caso para fora do limite do sistema; quem determina o escopo funcional continua sendo o autor. O exemplo inclui autenticação Microsoft Entra ID separada de solicitar permissão. Modelos sem sistema não ganham um ícone genérico automaticamente.

## Revisão de limites de layout — 2026-12-12

Foram corrigidos três casos extremos na revisão do PR #33. Para uma condição `extend` com 50 linhas, os casos de uso e atores descem para liberar espaço ao rótulo; o limite da aplicação permanece fixo e a rota termina novamente sobre as elipses de origem e destino. Um teste geométrico verifica ambas as pontas e que o rótulo inteiro fica dentro do PNG. Para um nome de caso muito alto com sistema responsável, o rótulo usa a largura real do texto, fica abaixo do nome e dentro da elipse. Um novo teste usa uma legenda do sistema com 40 linhas e nome curto: nome e legenda são posicionados como um único bloco vertical; os quatro cantos permanecem dentro da elipse e a base fica dentro dos limites do PNG. A reinspeção do PNG sintético confirma o resultado. Os modelos de estresse ficaram em `work/` e não foram incluídos no repositório.

Validação isolada do PR #33: `npm test` aprovou 122 testes, zero falhas. Os 14 exemplos públicos foram regenerados pela CLI; só os dois PNGs de casos de uso mudaram. Os temas visual e clássico foram reinspecionados em resolução original. `git diff --check` terminou sem apontamentos.

O benchmark UML foi repetido em cinco processos Node novos por modelo, com a guarda de rede. No Windows 10 x64, Node v24.22.3 e Intel i3-10100F, `casos-de-uso` teve mediana de 535 ms, 527–557 ms, pico de RSS 180,2 MiB e PNG de 229096 B; `casos-de-uso-classico` teve 526 ms, 517–535 ms, 178,7 MiB e PNG de 205215 B. Os hashes foram determinísticos nas cinco repetições de cada modelo. Cache e carga do sistema não foram controlados; estes tempos não são SLA nem comparação de ganho.
