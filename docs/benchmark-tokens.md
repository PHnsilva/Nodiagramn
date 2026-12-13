# Comparação de criação e alteração de diagramas — issue #36

## Resultado das alterações

O benchmark testa dez alterações nos exemplos versionados da ferramenta, cobrindo C4 de implantação, UML de atividades e UML de casos de uso. Não aumenta artificialmente os modelos. Em cada caso, a alteração por delta economizou mais de 50% dos tokens de texto contados, inclusive quando o custo de registrar uma revisão nova é incluído.

| Alteração | Reescrita completa | Delta após registro | Primeira edição, incluindo registro | Economia aquecida | Economia na primeira edição |
| --- | ---: | ---: | ---: | ---: | ---: |
| Implantação: responsabilidade e status do app móvel | 1.158 | 401 | 450 | 65,37% | 61,14% |
| Implantação: status do grupo Empréstimo | 866 | 301 | 350 | 65,24% | 59,58% |
| Atividades: rótulo da transição de recusa | 1.698 | 518 | 568 | 69,49% | 66,55% |
| Casos de uso: nome do ator solicitante | 1.209 | 271 | 320 | 77,58% | 73,53% |
| Implantação: adicionar worker consumidor da fila | 1.209 | 537 | 584 | 55,58% | 51,70% |
| Implantação: remover app móvel e relações | 1.067 | 398 | 445 | 62,70% | 58,29% |
| Atividades: inserir ação e duas transições | 1.746 | 622 | 673 | 64,38% | 61,45% |
| Atividades: remover ação e redirecionar ramo | 1.670 | 588 | 639 | 64,79% | 61,74% |
| Casos de uso: adicionar caso e associação | 1.259 | 463 | 515 | 63,22% | 59,09% |
| Casos de uso: remover caso e relação | 1.181 | 302 | 355 | 74,43% | 69,94% |
| **Agregado** | **13.063** | **4.401** | **4.899** | **66,31%** | **62,50%** |

O agregado aquecido representa alterações em diagramas já rastreados. A coluna da primeira edição soma o custo de `track` uma vez por cenário isolado. Se várias alterações ocorrerem no mesmo diagrama, o registro inicial é pago uma vez, não em cada alteração.

Cada par produziu o mesmo modelo semântico e PNG idêntico byte a byte. O benchmark normaliza apenas os IDs determinísticos que a ferramenta grava ao editar relações antigas sem ID.

## O que foi medido

Os dez casos usam `examples/tecnologias.json`, `examples/implantacao-agrupada.json`, `examples/atividades.json` e `examples/casos-de-uso.json`. Incluem atualização de campos, mudança de condição numa relação, adição e remoção de elementos, cascade de relações e substituição de uma transição por uma ação com duas novas transições.

Na rota completa, o agente recebe o pedido e o JSON de origem, emite o JSON inteiro atualizado e executa validação e renderização local. Na rota incremental, recebe o mesmo pedido, consulta o ID necessário, emite um delta e recebe a prévia e o resultado de aplicação. O custo de `track` aparece separado na primeira edição. As duas rotas contam os comandos locais e as respostas textuais da CLI; o benchmark verifica também igualdade do modelo e do PNG.

`query --id ID` agora retorna apenas o elemento escolhido por padrão. `--related` acrescenta referências, relações e vizinhos diretos quando a mudança precisa desse contexto; `--self` continua como alias compatível. Nas remoções, o teste usa consulta focada e `cascade:true` quando a própria operação remove relações referenciadas.

## Criação inicial por escopo

A criação inicial é medida separadamente em [benchmark-geracao-escopo.md](benchmark-geracao-escopo.md). Ela compara oito PNGs em três contextos de arquitetura com JSON + CLI Nodiagranm contra a emissão de SVG completo pelo agente e rasterização local. Não mistura os resultados de criação com os dez casos de edição desta página.

## Método reproduzível

Execute:

```powershell
npm.cmd run benchmark:tokens
```

O script bloqueia APIs de rede nos processos da CLI, usa cópias temporárias e reproduz as duas rotas. Ele atualiza [benchmark-tokens.json](benchmark-tokens.json) com contagens, tamanhos, decomposição por caso e o veredito dos limites de economia. O comando falha se algum caso aquecido ou de primeira edição cair abaixo de 50% ou se os modelos/PNGs divergirem.

Tokenizer fixado: `gpt-tokenizer` 4.1.2, `o200k_base`, referência GPT-4o. A contagem é local e não chama API. Fontes: [OpenAI — contagem com tiktoken](https://developers.openai.com/cookbook/examples/how_to_count_tokens_with_tiktoken), [mapeamento de encodings](https://github.com/openai/tiktoken/blob/main/tiktoken/model.py) e [gpt-tokenizer 4.1.2](https://github.com/niieani/gpt-tokenizer/tree/v4.1.2). Licenças e avisos estão em [NOTICE](../third_party/NOTICE.md).

## Limites do resultado

- São contagens reproduzíveis de texto com um tokenizer compatível com GPT-4o; não são faturamento do Codex nem medição de tokens ocultos de conversa, protocolo, roteamento ou imagens.
- O resultado vale para os dez pedidos e exemplos listados. Ele não generaliza para todo tamanho de modelo, notação, tipo de alteração, conversa ou modelo de linguagem. Novas classes de alteração devem entrar no benchmark antes de serem apresentadas como eficientes em tokens.
- A revisão semântica continua com o agente ou responsável do sistema. A CLI valida estrutura, aplica a alteração e renderiza o PNG; igualdade visual não prova que a mudança arquitetural descrita está correta.
- Os bytes do PNG são informados no JSON de resultados, mas não entram na contagem de tokens.
