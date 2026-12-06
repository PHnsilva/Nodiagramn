# Validação de finalidade e configuração global — issue #37

Rodada de 2026-12-06, Windows x64, Node 24.22.3. Mesma instalação e dependências das entregas anteriores. Sem instalação limpa repetida, infraestrutura, API remota ou release.

## Testes e interface

`node --test tests/*.test.js`: **138 testes aprovados, zero falhas**. Dez testes novos cobrem as quatro finalidades e nove estratégias, escolha fora da recomendação, menu com tentativa inválida/default, persistência isolada, JSON inválido/limite de tamanho, recuperação, precedência, ausência de mutação, alternativas inativas inválidas, compatibilidade, seleção efetiva nas três notações e CLI com APIs de rede bloqueadas. Uma seleção sem alternativa retorna código 2 e preserva PNG e fonte anteriores. Preferência global incompatível com um modelo legado produz aviso e mantém sua divisão fixa.

O menu real foi executado em terminal Windows com arquivo de configuração isolado. Selecionados `objectives` e `module`: as recomendações processo de negócio/capacidade estavam marcadas e módulo continuava selecionável. A escolha foi salva e consultada pela CLI. Nenhum arquivo pessoal foi incluído no repositório.

O comando instalado por usuário também foi executado fora do checkout: consultou o catálogo JSON e gerou UC por módulo e por processo a partir da mesma fonte. Os PNGs resultantes são distintos. A instalação existente usa vínculo com o checkout; não se repetiu instalação limpa.

## Imagens

Três exemplos `configuracao-*.json` e cinco PNGs foram gerados pela CLI da branch. Inspeção das variantes UC por processo e por módulo, atividades com raias dentro de processos, implantação sem grupos lógicos e implantação por camada. A troca de UC altera membros: aprovar/recusar ficam com gestão de acesso na visão modular e com comunicar resultado na visão de processo. Elementos e relações não são duplicados. Na implantação, hosts reais e contorno cilíndrico do banco permanecem; camada é uma anotação lógica tracejada.

Sem sobreposição entre texto e ícones nem cortes observados nos PNGs originais. Diagramas extensos continuam exigindo ampliação/rolagem; em largura de PR, títulos e blocos ajudam a orientação, mas os detalhes ficam pequenos. Não se promete ausência universal de cruzamentos. O renderer não foi alterado: a nova etapa apenas seleciona os grupos explicitamente declarados.

## Desempenho

Cinco processos novos por caso, APIs de rede do Node bloqueadas, configuração global desativada por `--no-config`. Medição inclui imports, validação de todas as alternativas, layout, PNG e gravação. Cache e carga da máquina não isolados. Hash idêntico nas cinco execuções de cada caso.

| Caso | Mediana | Pico RSS | PNG |
| --- | ---: | ---: | --- |
| configuracao-casos-de-uso | 535 ms | 187,5 MiB | 1901×2765 |
| configuracao-atividades | 844 ms | 192,0 MiB | 1226×2712 |
| configuracao-implantacao | 615 ms | 134,5 MiB | 2273×855 |
| simples | 583 ms | 115,5 MiB | 558×809 |
| implantacao | 624 ms | 140,0 MiB | 1929×1367 |
| denso | 918 ms | 163,1 MiB | 2766×1832 |

Amostras e hashes em [benchmark-finalidades.json](benchmark-finalidades.json) e [benchmark-regressao-finalidades.json](benchmark-regressao-finalidades.json). Os testes preservam os hashes C4 de referência sem configuração. Não houve medição de economia de tokens; a issue #36 trata desse trabalho.

## Limites

A interface entregue é terminal, com modo interativo e modo JSON/argumentos. Não há editor gráfico. A configuração global é preferencial; modelos e execuções podem sobrescrevê-la. Uma alternativa exige grupos e membros fornecidos pelo autor, sem inferência a partir de nomes. Todas as notações atuais usam o mesmo resolvedor; próximas notações precisam registrar sua coleção agrupável e passar pelo despacho compartilhado. Sem novas dependências, alteração das fontes/logos ou escolha de licença para código próprio.
