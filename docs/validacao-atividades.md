# Validação UML de atividades — issue #2

Rodada de 2026-12-06, Windows x64, Node 24.22.3, i3-10100F e 15,86 GiB de RAM. Versão de desenvolvimento 0.2.0; sem release. Mesmas dependências e licenças da versão visual aprovada; não foi necessária instalação adicional.

## Testes e inspeção

`node --test tests/*.test.js`: **92 testes aprovados, zero falhas**. Inclui os 67 testes anteriores e 25 novos: entrada sem mutação, seletor explícito/legado, referências, limites, guardas, graus de controle, ciclos de retrabalho, raias, repetibilidade nas duas orientações, pontas nos losangos, ortogonalidade, contenção, cabeçalho de raia com controle pequeno, CLI offline e preservação da saída em falhas. Um caso inválido sem guarda de decisão retorna código 2 e mantém o PNG anterior.

O [exemplo sintético](../examples/atividades.png) agora usa vertical por padrão, com raias em tons distintos, decisão âmbar e ícones explícitos nas ações. O [preset clássico](../examples/atividades-classico.png) preserva a alternativa sóbria. Foram conferidos os dois PNGs e a alternativa horizontal: sem cortes ou sobreposição entre ícones e nomes observados. A região dos ícones é reservada antes da quebra de texto. Não implementa regiões de exception handler.

A apresentação vertical reduz a necessidade de ampliação, mas exige rolagem; abrir o original ainda é necessário para detalhes. Não foi acrescentada promessa de ausência universal de colisões, deadlock ou erros de negócio. Grafos arbitrários podem exigir recorte por escopo. O subconjunto e as restrições estão em [atividades.md](atividades.md).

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

A revisão de apresentação acrescentou testes para presets inválidos, seleção de ícones do catálogo local sem caminhos fornecidos pela entrada, alternância de tema sem mudar relações, orientação vertical padrão e reserva de espaço entre ícone e texto. Raias pequenas respeitam a largura mínima também na orientação vertical. Os dois temas são reproduzíveis sem serviços externos; vetores originais no código próprio. A biblioteca tecnológica atualizada tem relatório separado em [validacao-catalogo.md](validacao-catalogo.md).

Revisão tipográfica: Inter SemiBold original do projeto Inter, peso 600, com nomes em 18 unidades e relações em 14. O medidor usa o arquivo Inter correspondente ao desenho. `access` representa acesso/permissão; a lupa simples representa revisão. A reserva entre ícone e texto foi testada com a nova fonte e os exemplos regenerados foram inspecionados.

No exemplo de concessão de acesso, provision usa uma chave para representar habilitação de acesso, em vez de um cubo de infraestrutura.

A apresentação atual usa Inter 4.1, regular 400 e seminegrito 600, substituindo a fonte de peso 900. Arquivos estáticos e licença OFL foram preservados. As métricas são do mesmo peso desenhado, inclusive em resumos e rodapés. Exemplos inspecionados com texto de apoio regular e nomes seminegritos.

A versão atual declara sistemas responsáveis por ID, com logo local de Microsoft Entra ID, PostgreSQL e marcas textuais dos serviços sintéticos. Autenticar e solicitar permissão são ações distintas. Microsoft Entra ID autentica/provisiona; Portal Aurora analisa; Auditoria Aurora registra; Notificações Aurora comunica. Não há marca genérica inferida para ação sem icon/system. Rodapés reservados e nomes de sistemas foram inspecionados. Os termos originais Microsoft foram preservados; nenhuma integração remota é executada.
