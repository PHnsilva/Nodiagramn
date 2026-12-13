# Comparação de tokens — issue #36

## Resultado

Nos quatro cenários recomendados, a consulta e edição por delta reduziram o texto contado em **65,37% no agregado**. Cada um ficou acima de 50%: hospedagem (56,50%), módulo/processo com `--self` (74,00%), atividade (64,52%) e casos de uso (68,51%). A melhoria para mudanças locais é escolher somente o elemento que será alterado.

O teste adicional reproduz o modo contextual padrão, `query --id lending --json`, sem `--self`. Para estressar o volume, o script expande um grupo sintético a 13 membros e suas relações; a mudança continua sendo apenas o status do grupo. Nesse caso construído, a edição incremental consumiu **39,23% mais tokens** que reconstruir o modelo completo. Para mudar somente o status do grupo, `query --id lending --self --json` basta; se a alteração envolver membros ou relações, o contexto completo é pertinente. Esse caso mede o custo de uma consulta padrão num grupo deliberadamente grande, não a frequência com que agentes escolherão esse caminho nem o custo típico de qualquer grupo. Ele permanece fora do agregado recomendado de 65,37%.

| Contexto sintético | Completo | Incremental | Diferença |
| --- | ---: | ---: | ---: |
| Hospedagem e tecnologia, modelo com 16 instâncias | 3.791 | 1.649 | 56,50% menos |
| Módulo/processo, modelo expandido e consulta `--self` | 3.088 | 803 | 74,00% menos |
| Atividade com 18 ações adicionadas e decisão alterada | 4.484 | 1.591 | 64,52% menos |
| Casos de uso com 12 atores e casos sintéticos adicionados | 3.436 | 1.082 | 68,51% menos |
| Estresse: `query --id` padrão sem `--self`, grupo ampliado a 13 membros | 3.092 | 4.305 | 39,23% mais |

Os quatro fluxos recomendados somaram 14.799 tokens no caminho completo e 5.125 com deltas. Incluindo o cenário de estresse, foram 17.891 e 9.430, respectivamente. A saída PNG foi a mesma em cada par; os arquivos ficaram entre 285.991 e 549.939 bytes e esses bytes não foram convertidos em tokens.

## Método reproduzível

Execute `npm.cmd run benchmark:tokens`. O script cria cópias temporárias e totalmente sintéticas, expande os exemplos para quatro contextos médios, bloqueia APIs de rede nos processos da CLI, registra a revisão, consulta o ID, gera um delta, executa a prévia, aplica a mudança e consulta a revisão resultante. O caminho completo recebe o JSON original, o mesmo pedido, o modelo JSON inteiro alterado e as respostas de validação/renderização. O caminho incremental recebe o resultado real de `query`, o mesmo pedido, o JSON do delta, a prévia, a confirmação de gravação e a consulta final.

A contagem soma segmentos de texto separados, sem supor que mensagens diferentes sejam uma única sequência. Inclui o texto do pedido, o contexto retornado pela consulta, o modelo completo ou delta emitido, os comandos locais representativos e as respostas textuais da ferramenta. `docs/benchmark-tokens.json` contém contagens, bytes, tamanho dos PNGs, decomposição por cenário e os indicadores de agregação. Execute novamente para regenerá-lo.

Tokenizer fixado: `gpt-tokenizer` 4.1.2, pacote somente de desenvolvimento sob MIT, com encoding `o200k_base` e referência `gpt-4o`. A versão original do tokenizer OpenAI mapeia GPT-4o para `o200k_base`; a contagem local usa a implementação JS fixada e não chama API. Consulte [OpenAI — contagem com tiktoken](https://developers.openai.com/cookbook/examples/how_to_count_tokens_with_tiktoken), [mapeamento de encodings do tiktoken](https://github.com/openai/tiktoken/blob/main/tiktoken/model.py) e [gpt-tokenizer 4.1.2](https://github.com/niieani/gpt-tokenizer/tree/v4.1.2). A licença e o uso estão registrados em [NOTICE](../third_party/NOTICE.md).

## Escopo e limitações

- A comparação mede texto para uma referência de tokenizer/modelo, não tokens faturados ou contagem do Codex em execução. Não inclui instruções de sistema/conversa ausentes da amostra, tokens ocultos de protocolo, contabilização multimodal da imagem nem revisão semântica fora do pedido comum.
- A inclusão de contexto e retorno do CLI evita atribuir a economia somente à redução do JSON final. Ainda assim, comandos textuais são uma aproximação de chamadas estruturadas de ferramenta.
- O cenário de estresse mostra o custo de contexto adicional quando o `query --id` padrão expande um grupo grande. Para alterar só um campo do elemento, use `query --self`; para mudar relações, dependências ou elementos relacionados, a consulta contextual é apropriada.
- A amostra cobre cinco combinações sintéticas. Não prova desempenho para qualquer arquitetura, tamanho, tipo de mudança, modelo, tokenizer ou conversa. O limite de 50% deve ser tratado como uma meta para medir por caso, não garantia.
- O script e o tokenizer não são carregados pela CLI de renderização. A dependência de contagem aumenta o pacote instalado de desenvolvimento; a publicação do pacote próprio permanece `UNLICENSED` até decisão de Pedro.
