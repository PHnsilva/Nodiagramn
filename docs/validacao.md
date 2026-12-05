# Validação 0.2.0 — implantação horizontal e tecnologias

Rodada de 2026-12-05 para a [issue #30](https://github.com/PHnsilva/nodiagranm/issues/30). A versão é de desenvolvimento, sem release publicada. Todos os modelos e dados usados são sintéticos; o código próprio permanece UNLICENSED.

## Ambiente e procedimento

Windows x64 10.0.26300, Node v24.22.3, Intel(R) Core(TM) i3-10100F CPU @ 3.60GHz, 8 processadores lógicos, 15.86 GiB de RAM. Dependências do lockfile existentes no checkout; nenhuma dependência npm nova. Nesta rodada não foi repetida a instalação limpa nem testado o instalador gráfico do Node. O procedimento de checkout e npm do README permanece aplicável. Fonte Noto Sans Mono e seis vetores Devicon são locais, com licença e fonte preservadas em assets/ e third_party/.

Comandos executados:

```powershell
node --test tests/*.test.js
node scripts/benchmark.js
node scripts/benchmark.js tecnologias tecnologias-vertical cenarios/comercio cenarios/fila cenarios/sincronizacao cenarios/contingencia
```

Os dez exemplos foram regenerados pela CLI da branch, incluindo o diagrama da própria ferramenta. A chamada normal continua sendo  `node bin/nodiagranm.js examples/tecnologias.json`.

## Testes automatizados

**65 testes aprovados, zero falhas.** A suíte usa a CLI real, além de validação e geometria:

- Preserva os modelos v1 anteriores; novos campos são opcionais e a validação não altera a entrada. O layout padrão muda para horizontal;  `direction: "vertical"` preserva a alternativa vertical, sem prometer identidade com o PNG da versão anterior.
- Verifica pessoas fora do ambiente, relações dirigidas com pessoas, símbolos semânticos, logos reais locais, resumo e legenda; tecnologia escrita em texto não infere logo ou provedor.
- Rejeita direção desconhecida/nula, pessoa sem responsabilidade/com parent, IDs duplicados, roles inválidos, resumo excessivo, listas nulas/excessivas, ícones desconhecidos, repetidos, objetos, SVG bruto, nomes de protótipo e caminhos arbitrários.
- Verifica contenção de filhos, separação de irmãos, endpoints nas bordas, ortogonalidade, posição dos rótulos, tradução entre grupos, pontas nas quatro direções e repetibilidade dos PNGs nos dez exemplos.
- Exercita XML escapado, caminhos com espaços/acentos, códigos de saída, saída padrão, substituição atômica e preservação de PNG anterior, inclusive nas falhas dos novos campos.
- Renderiza o exemplo enriquecido com APIs de rede Node bloqueadas. Essa guarda cobre HTTP/HTTPS, sockets, TLS, UDP e fetch; não é um firewall do sistema operacional. A inspeção de fonte também verifica ausência de chamadas de rede e processos externos no runtime.

A correção dos contornos foi validada com a suíte completa e nova medição: banco usa cilindro sem caixa retangular por baixo; fila usa canal com tampa curva e marcadores de mensagens; web usa janela com barra de navegador; mobile usa dispositivo em proporção vertical, com margens para alto-falante e navegação. Os grupos usam borda simples contínua. Um teste específico impede o retorno da caixa retangular em banco e fila.

## Inspeção visual

Na rodada inicial foram inspecionadas prévias dos dez exemplos a 900 px e o enriquecido em resolução original. Após a correção das silhuetas, os dez PNGs foram regenerados; foram inspecionados novamente os exemplos simples, denso e enriquecido horizontal/vertical em resolução original. As observações sobre redução a 900 px continuam sendo limites de leitura, sem garantia de legibilidade integral nessa largura.

| Exemplo | Resultado observado |
| --- | --- |
| [tecnologias](../examples/tecnologias.png) | Fluxo horizontal, pessoa externa, mobile nos dispositivos, portal e serviços em máquinas virtuais Azure. Logos Vue, Ionic, Capacitor, Azure, RabbitMQ e PostgreSQL reconhecíveis, com nomes em texto e legenda. Sem cortes ou colisões observados. A 900 px responsabilidades, protocolos e legenda ficam pequenos: abrir o PNG original é necessário para conferência detalhada. |
| [tecnologias-vertical](../examples/tecnologias-vertical.png) | Mesmo conteúdo com direção vertical. Melhora tamanho do texto a 900 px, mas exige rolagem. Máscaras interrompem trechos das conexões nos cabeçalhos para preservar títulos; origem, destino e ponta continuam visíveis. |
| [simples](../examples/simples.png) | Um sistema sem tecnologia inferida, com legenda genérica e rodapé quebrado; sem corte observado. |
| [implantacao](../examples/implantacao.png) | Aninhamento, externo e três status preservados. Setas agora chegam horizontalmente conforme as novas rotas; títulos não são atravessados por texto de conexão. A prévia reduz metadados; ampliar para os detalhes. |
| [denso](../examples/denso.png) | Doze instâncias em três estações, dez relações e externo. Sem sobreposição de cartões/cortes observados; texto muito pequeno na prévia de 900 px. Não se afirma legibilidade integral nessa largura. |
| [cli-local](../examples/cli-local.png) | Execução e arquivos locais documentados pela própria ferramenta, com conexões para leitura e gravação. |
| [cenários](validacao-contextos.md) | Comércio, fila, sincronização e contingência preservam relações e status; os layouts horizontais têm larguras diferentes. A sincronização mantém ciclo permitido e rota de retorno ortogonal. |

A CLI avisa quando a largura lógica excede 1350 px, sem reduzir fontes para encaixar o conteúdo. Grafos arbitrários ainda podem ter cruzamentos ou requerer revisão do recorte. Não se garante ausência universal de colisões. C4 continua sendo a única notação implementada; pessoas são complemento contextual, não casos de uso UML. O catálogo de tecnologias é finito; não inclui todos os serviços Azure nem todas as stacks. Sem validação universal de emojis/alfabetos ou execução em outras plataformas.

## Desempenho e reprodução

Cinco processos Node novos por caso, sequenciais, com guarda de rede ativa. Tempo de parede inclui imports, layout, rasterização e gravação. Pico RSS por  `process.resourceUsage().maxRSS`, em KiB convertido para MiB; heap no encerramento é registrado separadamente. Cache de disco e carga do sistema não controlados. Não é SLA nem comparação entre produtos. Cada caso produziu o mesmo hash nas cinco repetições; isso não promete bytes iguais entre versões ou plataformas.

| Modelo | Entrada UTF-8 | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | ---: | --- | ---: | --- |
| simples | 348 B | 1110 ms | 1010–1475 ms | 80.4 MiB | 44585 B · 558×860 |
| implantacao | 1521 B | 1109 ms | 1042–2152 ms | 102.6 MiB | 149323 B · 2043×1347 |
| denso | 5144 B | 1627 ms | 1383–2162 ms | 135.5 MiB | 335858 B · 3252×2051 |
| tecnologias | 2371 B | 847 ms | 825–1294 ms | 109.1 MiB | 212735 B · 2438×1443 |
| tecnologias-vertical | 2398 B | 907 ms | 805–943 ms | 105.5 MiB | 196549 B · 975×3051 |
| cenarios/comercio | 1435 B | 795 ms | 760–1463 ms | 104.5 MiB | 147922 B · 2639×1095 |
| cenarios/fila | 1517 B | 805 ms | 766–1240 ms | 103.1 MiB | 160488 B · 2054×1344 |
| cenarios/sincronizacao | 1521 B | 1105 ms | 778–1411 ms | 102.1 MiB | 147029 B · 2495×1109 |
| cenarios/contingencia | 1396 B | 1456 ms | 1065–1600 ms | 98.2 MiB | 133622 B · 1935×1154 |

Amostras, métricas e SHA-256 completos em [benchmark.json](benchmark.json) e [benchmark-contextos.json](benchmark-contextos.json). O segundo contém também os dois exemplos enriquecidos. O script grava em work/benchmark/results.json; os relatórios versionados são cópias da rodada descrita. Não foi quantificada economia de tokens, nem se afirma melhoria de desempenho em relação a rodadas anteriores.

## Integridade pública e custos

Código, modelos e exemplos genéricos; sem caminhos pessoais absolutos, credenciais, dados corporativos ou material enviado a geradores. Logos obtidos diretamente do repositório oficial Devicon, por commit fixo, sob MIT; fonte OFL e licenças de dependências preservadas. Marcas identificam tecnologias declaradas, sem afirmar afiliação. Execução inteiramente local, sem API, serviço remoto, infraestrutura ou cobrança por diagrama. Escolha de licença própria e publicação de release continuam pendentes.
