# Validação UML de atividades — issue #2

Rodada de 2026-12-06, Windows x64, Node 24.22.3, i3-10100F e 15,86 GiB de RAM. Versão de desenvolvimento 0.2.0; sem release. Mesmas dependências e licenças da versão visual aprovada; não foi necessária instalação adicional.

## Testes e inspeção

`node --test tests/*.test.js`: **88 testes aprovados, zero falhas**. Inclui os 67 testes anteriores e 21 novos: entrada sem mutação, seletor explícito/legado, referências, limites, guardas, graus de controle, ciclos de retrabalho, raias, repetibilidade nas duas orientações, pontas nos losangos, ortogonalidade, contenção, cabeçalho de raia com controle pequeno, CLI offline e preservação da saída em falhas. Um caso inválido sem guarda de decisão retorna código 2 e mantém o PNG anterior.

O [exemplo sintético](../examples/atividades.png) mostra solicitar acesso, analisar, aprovar/recusar, provisionar e auditar em paralelo, sincronizar, confirmar e terminar. A recusa é uma exceção de negócio explícita; não implementa região de exception handler. Foram inspecionadas as imagens horizontal (2679×684) e vertical (1034×1887): nomes, guardas, ações e controles sem cortes ou sobreposição de texto observada. Partições de responsabilidade têm dimensões automáticas distintas. O horizontal mantém fluxo da esquerda para a direita; a alternativa vertical demanda rolagem.

Na largura de 900 px, o horizontal reduz os detalhes; abrir o original é necessário. Não foi acrescentada promessa de ausência universal de colisões, deadlock ou erros de negócio. Grafos arbitrários podem exigir recorte por escopo. O subconjunto e as restrições estão em [atividades.md](atividades.md).

## Desempenho e reprodução

Comandos executados:

```powershell
node bin/nodiagranm.js examples/atividades.json --check
node bin/nodiagranm.js examples/atividades.json
node --test tests/*.test.js
node scripts/benchmark.js
node scripts/benchmark.js atividades
```

Cinco processos novos por caso, com APIs de rede Node bloqueadas, incluindo inicialização, validação, layout, PNG e gravação. Todos os hashes se repetiram nas cinco execuções de cada caso. Tempo e pico RSS não são SLA: cache e carga do sistema não foram isolados. A guarda não é firewall de sistema operacional.

| Caso | Mediana | Pico RSS | PNG |
| --- | ---: | ---: | --- |
| atividades | 990 ms | 133,7 MiB | 96671 B · 2679×684 |
| C4 simples | 620 ms | 115,2 MiB | 43526 B · 558×809 |
| C4 implantação | 910 ms | 140,9 MiB | 143911 B · 1929×1367 |
| C4 denso | 1337 ms | 163,1 MiB | 304345 B · 2766×1832 |

Amostras e hashes em [benchmark-atividades.json](benchmark-atividades.json) e [benchmark-regressao-atividades.json](benchmark-regressao-atividades.json). Os PNGs C4 desses três casos preservaram os hashes da rodada anterior. O diagrama da própria CLI foi atualizado para descrever os modelos de implantação/atividades.

O comando instalado por usuário também gerou o exemplo com sucesso. Não se repetiu uma instalação limpa: o vínculo instalado usa este checkout com as dependências já disponíveis. Conteúdo público sintético, sem dados corporativos, caminhos pessoais ou serviços externos. Código próprio UNLICENSED. O PR depende da versão visual #31; merge continua separado da implementação.
