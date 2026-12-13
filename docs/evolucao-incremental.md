# Edição incremental — issue #36

## Objetivo e limite

Permitir consultar uma revisão do modelo por IDs, propor alterações compactas, revisar um diff, validar a estrutura e re-renderizar localmente o PNG. O fluxo atende os três contratos atuais: C4 de implantação, UML de atividades e UML de casos de uso. O agente ou autor continua responsável por confirmar fatos, evidências e sentido arquitetural.

O PNG é uma saída derivada. A ferramenta não preserva coordenadas nem interpreta imagens. Uma alteração pode reorganizar o layout; o PNG novo precisa ser conferido. Se houver apenas um PNG, reconstrua e revise manualmente o JSON antes de registrá-lo com `track`.

## Revisões e identidade

`track` cria uma revisão inicial e associa a entrada a um PNG. O sidecar local `modelo.json.nodiagranm/` guarda `state.json`, histórico e dados transitórios de recuperação. O Git ignora esses sidecars por padrão. O estado associa caminho do PNG, hash semântico do JSON, hash do PNG, preferências de renderização e número crescente de geração.

O identificador é `r{geração}-{16 primeiros dígitos do SHA-256 do JSON canônico}`. A canonização ordena chaves de objetos e preserva arrays, para que recuo ou quebras de linha não criem uma revisão sem mudança semântica. O PNG tem hash separado para detectar edição ou substituição externa. Reversões também aumentam a geração, impedindo que uma revisão antiga volte a ser aceita como atual.

IDs de elementos e grupos já fazem parte dos contratos. Relações antigas sem ID recebem `edge_` mais um hash determinístico de sua identidade semântica; `query` informa esse ID sem gravar. Na primeira edição ou adição da relação, o ID fica persistido no JSON. Todos os validadores aceitam IDs explícitos opcionais em relações e fluxos e rejeitam colisões.

## Comandos

```text
nodiagranm query modelo.json [--id ID] [--self|--related] [--json]
nodiagranm track modelo.json [-o saida.png] [--replace] [--no-config]
nodiagranm track modelo.json --rebase
nodiagranm apply modelo.json --delta alteracoes.json [--dry-run|--apply] [--if-revision REV]
nodiagranm history modelo.json [--json]
nodiagranm revert modelo.json --to REV --if-revision REV_ATUAL [--dry-run|--apply]
nodiagranm recover modelo.json
```

| Comando | Comportamento |
| --- | --- |
| `query` | Sem `--id`, exibe o contexto do modelo e os IDs. Com `--id`, retorna só o elemento pedido por padrão; `--related` acrescenta referências, relações e vizinhos diretos. `--self` é alias compatível para a consulta local. `--json` retorna uma linha compacta. A revisão só serve como base se o JSON e o PNG rastreados estiverem íntegros. |
| `track` | Renderiza e registra um modelo sem revisão. Um PNG já existente exige `--replace`. `--no-config` fixa opções padrão para essa revisão. |
| `track --rebase` | Adota uma alteração externa explícita no JSON rastreado, cria geração nova, arquiva os bytes existentes e renderiza o PNG outra vez. Mantém o PNG e as preferências já associados ao modelo. |
| `apply --dry-run` | Exige a revisão base atual, aplica operações em memória, valida a notação e produz uma prévia textual. Não grava modelo, PNG, estado ou histórico. |
| `apply --apply` | Revalida a revisão sob trava local, arquiva a revisão atual e troca modelo, PNG e estado como uma única transação recuperável. A imagem é re-renderizada com a configuração registrada. |
| `history` | Lista revisões anteriores e seus horários de arquivo local. Cada registro preserva modelo, PNG e estado. |
| `revert` | Confere uma cópia histórica com `--dry-run`; com `--apply`, restaura o conteúdo, renderiza de novo e cria uma nova geração. |
| `recover` | Restaura os arquivos anteriores se uma interrupção deixou uma transação incompleta. Não remove nem tenta recuperar automaticamente uma trava pertencente a processo ativo. |

## Delta v1

```json
{
  "baseRevision": "r1-0123456789abcdef",
  "operations": [
    {
      "op": "update",
      "collection": "instances",
      "id": "mobile",
      "set": {
        "responsibility": "Responsabilidade revisada após decisão arquitetural.",
        "status": "proposto"
      }
    }
  ]
}
```

As coleções disponíveis dependem da notação:

| Notação | Coleções |
| --- | --- |
| Implantação | `nodes`, `instances`, `externals`, `people`, `relationships`, `groups` |
| Atividades | `systems`, `lanes`, `nodes`, `flows`, `groups` |
| Casos de uso | `systems`, `actors`, `useCases`, `relationships`, `groups` |

Também é possível alterar campos de raiz com `collection: "model"` e `id: "diagram"`. `version` e `diagram` são imutáveis. Em `set`, `null` remove um campo opcional; a validação final recusa a remoção de campos obrigatórios. Cada ID pode aparecer no máximo uma vez no delta, então dados novos devem vir completos em `add`.

`add` recebe `value`; `update` recebe `id` e `set`; `remove` recebe `id`. Em uma remoção, referências de parent, sistema responsável e raia precisam ser resolvidas explicitamente antes. Relações/fluxos conectados e associação de grupo só são removidos ou desfeitos com `cascade: true`; o resultado ainda passa pelo validador da notação, que pode recusar nós sem caminhos, agrupamentos vazios, casos sem relação e outros estados inválidos. A ferramenta não adivinha o destino de uma responsabilidade ou dependência.

## Integridade e recuperação

Antes de alterar, o comando verifica o token de revisão, a integridade do JSON/PNG e, dentro da trava, se a revisão ainda é a mesma. Duas edições concorrentes não podem aplicar deltas sobre a mesma base: a segunda falha com revisão desatualizada ou operação ativa.

Para gravar, a CLI guarda snapshots, registra um diário, grava cada arquivo por substituição atômica local e remove o diário somente após finalizar. Uma falha tratável aciona rollback imediato. Se o processo for encerrado abruptamente, `recover modelo.json` restaura os bytes anteriores de fonte, PNG e estado. Um arquivo não rastreado que já existia só é substituído após `--replace`; uma linha rastreada só adota edição externa após `--rebase`.

Não apague `transaction.lock`, `transaction.json` ou os snapshots manualmente. Se um visualizador mantiver o PNG bloqueado, feche-o, execute `recover` e repita a prévia.

## Validação

Os testes `tests/incremental.test.js` cobrem:

- IDs relacionais explícitos e sintéticos nas três notações;
- consulta/recorte, revisão inicial, prévia sem gravação, aplicação, histórico e reversão nas três notações;
- atualização, adição e remoção de relações, grupos, elementos e controles, incluindo cascata de referências;
- rejeição de delta obsoleto, tentativa de apagar dependência não resolvida e conflito com JSON alterado fora da CLI;
- rollback após falha de gravação, recuperação de diário interrompido e trava contra escritor concorrente;
- execução com APIs de rede bloqueadas e caminhos locais com espaços.

Execute `node --test tests/*.test.js`. A medição de tokens é separada em [benchmark-tokens.md](benchmark-tokens.md); ela não mede faturamento real do Codex nem garante economia universal.

Validação final no Windows x64 com Node 24.22.3: `npm.cmd ci --ignore-scripts` instalou pelo lockfile sem vulnerabilidades reportadas; `npm.cmd test` concluiu **153 testes aprovados, 0 falhas**. O comando `npm.cmd run benchmark:tokens` reproduziu o resultado descrito no relatório. As dependências de execução permanecem `@resvg/resvg-js`, `elkjs` e `opentype.js`; `gpt-tokenizer` é apenas de desenvolvimento.
