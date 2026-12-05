# Validação por contexto arquitetural

## Cobertura

Quatro cenários sintéticos ampliam a cobertura do MVP. Eles exercitam a mesma notação C4 de implantação e o contrato v1, sem introduzir UML de atividades ou casos de uso. A validação verifica a representação da arquitetura; não simula disponibilidade, consistência ou recuperação dos sistemas ilustrados.

| Modelo | Contexto e problema representado | Verificações |
| --- | --- | --- |
| [comercio](../examples/cenarios/comercio.png) | Três camadas com portal, API, dados em servidor separado e pagamento externo. | Relações internas e entre nós aninhados; externo fora do ambiente; responsabilidade e protocolo. |
| [fila](../examples/cenarios/fila.png) | Trabalho assíncrono, confirmação de tarefas e repetição após falha. | Produtor, fila e consumidor; integração externa pendente; processo e relações propostos explícitos. |
| [sincronizacao](../examples/cenarios/sincronizacao.png) | Coleta local durante falta de conexão e sincronização posterior com a central. | Armazenamentos separados; duas relações opostas com rótulos distintos; ciclo de comunicação permitido sem ciclo de aninhamento. |
| [contingencia](../examples/cenarios/contingencia.png) | Serviço ativo com réplica e acesso após promoção propostos. | Separação entre publicado e proposto; replicação e acesso condicional como rótulos; pontas e grupos legíveis. |

Os quatro PNGs foram regenerados com a versão de desenvolvimento 0.2.0 e inspecionados em prévias de 900 px, junto aos demais exemplos. Não foram observados cartões sobrepostos, títulos cortados ou pontas incorretas. A disposição é horizontal por padrão; o tamanho do texto na prévia varia com a largura do grafo e pode exigir ampliação do PNG. Na sincronização há ciclo de comunicação com rota de retorno ortogonal, sem ciclo de aninhamento. Cabeçalhos preservam a máscara de fundo na área textual.

## Testes automatizados

A suíte completa passou com **66 testes, zero falhas**, por `node --test tests/*.test.js`. Os quatro modelos continuam cobrindo contenção, separação de irmãos, extremos das setas nas bordas, ortogonalidade, rótulos, tradução entre grupos e repetição idêntica de PNG. A suíte inclui os modelos anteriores e os novos recursos da [issue #30](https://github.com/PHnsilva/nodiagranm/issues/30), com pessoas, símbolos e logos locais, direção alternativa e rejeição de entradas inválidas.

## Medições 0.2.0

Mesmo método, ambiente e limites do [relatório principal](validacao.md): cinco processos novos por caso, medição total até a gravação e pico RSS do filho, com APIs de rede Node bloqueadas. Comando:

```powershell
node scripts/benchmark.js tecnologias tecnologias-vertical cenarios/comercio cenarios/fila cenarios/sincronizacao cenarios/contingencia
```

| Modelo | Entrada | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | ---: | --- | ---: | --- |
| comercio | 1435 B | 2037 ms | 1567–2857 ms | 130.5 MiB | 143808 B · 2496×1092 |
| fila | 1517 B | 1623 ms | 1271–2134 ms | 131.3 MiB | 153784 B · 1994×1230 |
| sincronizacao | 1521 B | 1484 ms | 1203–2743 ms | 131.4 MiB | 145084 B · 2387×1095 |
| contingencia | 1396 B | 1604 ms | 1267–2854 ms | 124.4 MiB | 130892 B · 1850×1122 |

Todos os cinco PNGs de cada caso tiveram o mesmo hash. Amostras e hashes completos em [benchmark-contextos.json](benchmark-contextos.json), incluindo os dois exemplos enriquecidos na mesma rodada. Cache de disco e carga do sistema não são isolados; não há comparação de melhoria com medições anteriores.

## Instalação e execução

O README documenta a instalação opcional por usuário a partir do checkout, em modo offline e sem publicação no npm. Nesta rodada as dependências do lockfile já estavam instaladas; não foi repetida a instalação limpa nem exercitado o instalador gráfico do Node. Execução, testes e benchmark usam o ponto de entrada normal da CLI. Não foram alteradas permissões globais, criado serviço remoto ou escolhida licença para o código próprio.
