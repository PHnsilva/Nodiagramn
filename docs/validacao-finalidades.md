# Validação de finalidade e configuração global — issue #37

Rodada de 2026-12-06, Windows x64, Node 24.22.3. Mesma instalação e dependências das entregas anteriores. Sem instalação limpa repetida, infraestrutura, API remota ou release.

## Testes e interface

Na validação combinada atual do PR #38, `npm test` aprovou **145 testes, zero falhas**. A cobertura da issue inclui as quatro finalidades e nove estratégias, escolha fora da recomendação, menu com tentativa inválida/default, persistência isolada, JSON inválido/limite de tamanho, recuperação, precedência, ausência de mutação, alternativas inativas inválidas, compatibilidade, seleção efetiva nas três notações e CLI com APIs de rede bloqueadas. Uma seleção sem alternativa retorna código 2 e preserva PNG e fonte anteriores. Preferência global incompatível com um modelo legado produz aviso e mantém sua divisão fixa. A suíte também cobre rótulos `extend` longos que precisavam de trilhos separados.

O menu real foi executado em terminal Windows com arquivo de configuração isolado. Selecionados `objectives` e `module`: as recomendações processo de negócio/capacidade estavam marcadas e módulo continuava selecionável. A escolha foi salva e consultada pela CLI. Nenhum arquivo pessoal foi incluído no repositório.

O comando instalado por usuário também foi executado fora do checkout: consultou o catálogo JSON e gerou UC por módulo e por processo a partir da mesma fonte. Os PNGs resultantes são distintos. A instalação existente usa vínculo com o checkout; não se repetiu instalação limpa.

## Imagens

Os 21 exemplos públicos foram regenerados pela CLI. Inspeção das variantes UC por processo e por módulo, atividades com raias dentro de processos, implantação sem grupos lógicos e implantação por camada. A troca de UC altera membros: aprovar/recusar ficam com gestão de acesso na visão modular e com comunicar resultado na visão de processo. Elementos e relações não são duplicados. Na implantação, hosts reais e contorno cilíndrico do banco permanecem; camada é uma anotação lógica tracejada.

Sem sobreposição entre texto e ícones nem cortes observados nos PNGs originais. Diagramas extensos continuam exigindo ampliação/rolagem; em largura de PR, títulos e blocos ajudam a orientação, mas os detalhes ficam pequenos. Não se promete ausência universal de cruzamentos. O renderer não foi alterado: a nova etapa apenas seleciona os grupos explicitamente declarados.

## Desempenho

Cinco processos novos por caso, APIs de rede do Node bloqueadas, configuração global desativada por `--no-config`. Medição inclui imports, validação de todas as alternativas, layout, PNG e gravação. Cache e carga da máquina não isolados. Hash idêntico nas cinco execuções de cada caso.

| Caso | Mediana | Pico RSS | PNG |
| --- | ---: | ---: | --- |
| configuracao-casos-de-uso | 545 ms | 187,3 MiB | 251104 B · 1901×2765 |
| configuracao-atividades | 697 ms | 192,3 MiB | 177028 B · 1226×2712 |
| configuracao-implantacao | 571 ms | 134,7 MiB | 114596 B · 2273×855 |
| simples | 467 ms | 115,6 MiB | 43526 B · 558×809 |
| implantacao | 635 ms | 140,4 MiB | 143911 B · 1929×1367 |
| denso | 816 ms | 163,3 MiB | 304345 B · 2766×1832 |

Amostras e hashes em [benchmark-finalidades.json](benchmark-finalidades.json) e [benchmark-regressao-finalidades.json](benchmark-regressao-finalidades.json). Os testes preservam os hashes C4 de referência sem configuração. A medição reproduzível da edição incremental está em [benchmark-tokens.md](benchmark-tokens.md) e não deve ser generalizada para toda solicitação.

## Limites

A interface entregue é terminal, com modo interativo e modo JSON/argumentos. Não há editor gráfico. A configuração global é preferencial; modelos e execuções podem sobrescrevê-la. Uma alternativa exige grupos e membros fornecidos pelo autor, sem inferência a partir de nomes. Todas as notações atuais usam o mesmo resolvedor; próximas notações precisam registrar sua coleção agrupável e passar pelo despacho compartilhado. A issue #37 seleciona grupos já declarados; a issue #3 ajustou o posicionamento das legendas UML em elipses para casos multilinha. Sem novas dependências, alteração das fontes/logos ou escolha de licença para código próprio.
