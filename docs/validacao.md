# Validação do MVP 0.1.0

## Instalação e testes

Ambiente: Windows x64 `10.0.26200`, Node `24.22.3`, npm `11.6.2`, Intel Core i3-10100F, 8 processadores lógicos, 15,86 GiB de RAM. Dependências instaladas do lockfile com `ci --ignore-scripts --no-audit --no-fund`: 3 pacotes na plataforma. O ambiente de execução fornecia Node, sem npm no PATH; a validação usou o npm oficial 11.6.2 extraído localmente, chamado pelo Node. Não foi instalado software global. O procedimento com `npm.cmd` documentado usa o mesmo comando do npm; o instalador gráfico do Node não foi exercitado.

Comando da suíte: `node --test tests/*.test.js` (também executado pelo script `npm test`). Resultado ampliado: **41 testes aprovados, zero falhas**, incluindo os quatro [contextos adicionais](validacao-contextos.md). Abrange a CLI real e testes de validação e geometria:

- Modelo válido e entradas incompletas, versão e campos desconhecidos, IDs duplicados, pais ausentes, ciclos de aninhamento, status/kind inválidos, relações inválidas, JSON malformado, texto e arquivo excessivos.
- Caminhos com espaços e acentos, versão e ajuda, códigos de saída, saída padrão, substituição repetida, falha sem alterar PNG existente nem criar saída parcial, remoção do temporário em erro de gravação.
- Contenção dos filhos, ausência de sobreposição entre irmãos, endpoints nas bordas dos cartões, segmentos ortogonais, rótulos posicionados e correção de coordenadas em relações entre grupos aninhados.
- Pontas nas quatro direções, quebra de palavras longas, escape de XML e PNGs idênticos em renderizações repetidas no ambiente validado.
- Renderização real com as APIs de rede do Node bloqueadas. A guarda cobre HTTP, HTTPS, sockets, TLS, UDP e fetch; não é uma regra de firewall do sistema operacional. O código de execução também foi verificado quanto a chamadas de rede e processos externos.

A instalação ocupa 12.811.680 bytes em node_modules no Windows x64, mais 512.836 bytes da fonte. Isso não inclui o runtime Node já instalado. A fonte tem SHA-256 `d9e2b23d19f8230be7146f409a52b1d23117e635e28f2e2892cf91b7382f325b`. O audit do npm não encontrou vulnerabilidades reportadas nas dependências da rodada; não é uma garantia de ausência de vulnerabilidades.

## Inspeção visual

Imagens finais produzidas pelo Nodiagranm e inspecionadas. O exemplo principal e o denso também foram inspecionados em prévias de **900 px de largura**, produzidas com o SVG interno e o mesmo renderizador da implementação, sem mudar o conteúdo/layout. As prévias são intermediárias, não artefatos públicos da CLI.

| Exemplo | O que foi conferido | Resultado |
| --- | --- | --- |
| [simples.png](../examples/simples.png) | Instância de sistema, ambiente e nó, ausência de status, acentos e rodapé com quebra. | Leitura clara, sem corte ou sobreposição. |
| [implantacao.png](../examples/implantacao.png) | Nós aninhados, contêineres, dependência externa, publicado/pendente/proposto, SQL/SMTP e relações dirigidas. | Legível a 900 px; nomes, responsabilidades e rótulos preservados. Pontas entram verticalmente no Catálogo e Correio; cabeçalho Persistência legível. |
| [denso.png](../examples/denso.png) | 12 instâncias, três estações, 10 relações, detalhe interno, acentos e externo. | Sem corte observado. Pontas acompanham as rotas. Na largura de 900 px, metadados e rótulos pequenos exigem ampliação; separar o conteúdo por estação é recomendado para PRs. |
| [cli-local.png](../examples/cli-local.png) | Implantação da ferramenta, com runtime e arquivos locais. | Descreve a instalação independente e documenta a própria ferramenta. |

O caso principal teve duas correções verificadas: pontas passaram a usar a direção do último segmento, e a área textual dos cabeçalhos recebeu fundo para impedir a sobreposição do traçado ao título. A máscara pode deixar um pequeno intervalo visual na conexão ao cruzar o cabeçalho; origem, destino e direção permanecem visíveis. O teste denso também revelou deriva subpixel em uma rota composta, alinhada ao eixo antes do SVG.

Não foi observada sobreposição de texto nos casos inspecionados. Isso não garante ausência de cruzamentos ou colisões em grafos arbitrários. O tema é único e a fonte é fixa. Acentos latinos foram validados; não há garantia para emojis e todos os alfabetos. Outras plataformas não foram executadas.

## Desempenho

Método reproduzível: `node scripts/benchmark.js`. Cinco processos Node novos, sequenciais, para cada modelo; tempo de parede medido no processo pai desde o lançamento até o encerramento da CLI, incluindo imports, layout, rasterização e gravação. Pico de RSS obtido por `process.resourceUsage().maxRSS` em KiB dentro do filho e convertido para MiB. Memória heap ao encerrar é registrada separadamente e não substitui RSS. Os dados não incluem memória do processo pai; carga do sistema e cache de disco não são controlados. A guarda de rede fica ativa em todas as execuções. Não se trata de um SLA nem de um benchmark entre produtos.

| Modelo | Entrada UTF-8 | Nós / instâncias / externos / relações | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | --- | ---: | --- | ---: | --- |
| simples | 340 B | 1 / 1 / 0 / 0 | 499 ms | 479–618 ms | 89,6 MiB | 40.052 B · 582×846 |
| implantacao | 1.498 B | 3 / 3 / 1 / 3 | 684 ms | 676–1.081 ms | 109,3 MiB | 141.888 B · 1086×2177 |
| denso | 4.940 B | 4 / 12 / 1 / 10 | 1.192 ms | 922–1.423 ms | 127,4 MiB | 331.831 B · 1808×2417 |

Os cinco PNGs de cada modelo tiveram SHA-256 idêntico entre si, nesta plataforma e instalação. Os modelos e amostras completas com hashes estão em [benchmark.json](benchmark.json); resultados novos são gravados em `work/benchmark/results.json`. Não se promete identidade de bytes em plataformas ou versões diferentes. Não foi quantificada economia de tokens: não existe comparação de referência reproduzível neste MVP.

## Conteúdo público e licença

Auditoria de README, docs, exemplos, fontes e testes: sem caminhos pessoais absolutos, dados corporativos, credenciais ou recados de coordenação. Exemplos genéricos originais; o modelo da própria ferramenta representa uma instalação genérica. Instruções para agentes ficam no AGENTS.md. As licenças e avisos de terceiros foram preservados, com fontes oficiais em third_party/NOTICE.md. A licença de redistribuição do código próprio e dos exemplos permanece pendente de Pedro, conforme o estado `UNLICENSED` do pacote; não foi declarada uma licença aberta nesta entrega.
