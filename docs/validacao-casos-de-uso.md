# Validação UML de casos de uso — issue #3

Rodada de 2026-12-06, Windows x64, Node 24.22.3, i3-10100F e 15,86 GiB de RAM. Mesmas dependências da versão visual aprovada, sem instalação adicional. A versão 0.2.0 continua de desenvolvimento, sem release.

## Critérios e testes

`node --test tests/*.test.js`: **111 testes aprovados, zero falhas**, incluindo os 88 anteriores e 23 de casos de uso. A suíte cobre contrato sem mutação, regressões C4/atividades, entradas inválidas, associações simétricas, include cíclico, extend entre tipos incompatíveis, nomes longos, escape XML, PNG determinístico, contenção dos casos e atores fora da borda.

Testes geométricos verificam extremidades na elipse real, ligações na mão do ator, ortogonalidade, direção das dependências e ausência de seta nas associações. O mesmo modelo com associações invertidas gera bytes idênticos. A CLI real roda com APIs de rede bloqueadas, aceita caminhos com espaços e acentos e preserva o PNG anterior quando a referência é inválida (código 2). A guarda de rede não é firewall do sistema operacional.

| Critério da issue | Evidência |
| --- | --- |
| Atores, sistema, casos, association/include/extend | `usecase.js`, `usecase-render.js` e contrato em `casos-de-uso.md`. |
| Exemplo solicitar/aprovar/recusar | `examples/casos-de-uso.json` e PNG correspondente. |
| Inválido e regressão | 111 testes, incluindo referência ausente, ciclo e tipos incompatíveis; modelos anteriores preservados. |
| Inspeção e desempenho | Seções abaixo e amostras JSON versionadas. |
| Instalação e execução | README com comando normal, `--check`, teste e dependências; smoke com comando instalado fora do checkout. |

## Inspeção visual

Foram inspecionados o [PNG horizontal](../examples/casos-de-uso.png) de 2015×992, a alternativa vertical e uma variação com nomes longos nos atores e casos. Atores permanecem fora do sistema; associações alcançam os braços e as elipses; include aponta para Validar dados/Notificar resultado e extend para Solicitar acesso. Textos, estereótipos e condição sem cortes ou sobreposição observada nos exemplos. O tamanho das elipses cresce para nomes extensos, sem coordenadas de entrada.

Na prévia de 900 px, nomes centrais são reconhecíveis, mas estereótipos, condição e legenda exigem ampliação para conferência detalhada. Na vertical, as ligações que cruzam o cabeçalho do sistema têm uma interrupção visual sob a máscara que protege o título. Não se promete ausência universal de cruzamentos ou colisões em grafos arbitrários.

Os doze exemplos públicos foram regenerados pela CLI. O C4 preservou o visual aprovado; apenas o texto do diagrama da própria ferramenta foi atualizado para o catálogo ampliado. Atividades conserva o PNG de aprovação; foram conferidas adicionalmente uma raia com título longo contendo somente o início e uma atividade de conciliação com ciclo de correção.

## Desempenho

```powershell
node --test tests/*.test.js
node scripts/benchmark.js
node scripts/benchmark.js atividades casos-de-uso
node bin/nodiagranm.js examples/casos-de-uso.json --check
node bin/nodiagranm.js examples/casos-de-uso.json
```

Cinco processos Node novos por caso, sequenciais, incluindo imports, layout, rasterização e gravação. Pico RSS via `process.resourceUsage().maxRSS`. Cache e carga do sistema não isolados; não é SLA nem comparação de ganho. APIs de rede Node bloqueadas. Hash idêntico nas cinco repetições de cada modelo; três hashes C4 coincidem também com a rodada anterior.

| Caso | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | --- | ---: | --- |
| atividades | 985 ms | 862–1229 ms | 134,2 MiB | 96671 B · 2679×684 |
| casos-de-uso | 728 ms | 655–758 ms | 135,4 MiB | 107392 B · 2015×992 |
| simples | 651 ms | 572–1063 ms | 115,1 MiB | 43526 B · 558×809 |
| implantacao | 774 ms | 742–1205 ms | 140,5 MiB | 143911 B · 1929×1367 |
| denso | 1098 ms | 1089–1491 ms | 163,1 MiB | 304345 B · 2766×1832 |

Amostras completas em [benchmark-casos-de-uso.json](benchmark-casos-de-uso.json) e [benchmark-regressao-casos-de-uso.json](benchmark-regressao-casos-de-uso.json). Não se quantificou economia de tokens ou vantagem sobre outras ferramentas.

## Execução e limites

O comando instalado por usuário executou `--check` e gerou ambos os exemplos UML a partir de outro diretório. Não se repetiu instalação limpa: o vínculo existente usa este checkout e o lockfile anterior. Nenhuma dependência, API, infraestrutura ou cobrança adicional. Avisos de terceiros e UNLICENSED preservados.

Implementa somente o subconjunto documentado de UML: sem generalização, pontos de extensão nomeados, execução de tokens ou validação semântica de requisitos. PNGs precisam de revisão pelo autor. Exemplos públicos são sintéticos, sem dados corporativos ou caminhos pessoais. Este PR depende do PR de atividades #32, que depende da versão visual #31; merges seguem decisão explícita de Pedro.
