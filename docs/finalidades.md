# Finalidade e agrupamento — configuração global

A finalidade orienta a recomendação; o autor/agente pode escolher qualquer outro agrupamento. A configuração é compartilhada entre as notações e fica no perfil do usuário. Não há servidor, interface web ou dependência nova: a interface atual é a CLI, com menu interativo para pessoas e argumentos/JSON para agentes.

| ID de finalidade | Pergunta/finalidade | Agrupamentos recomendados |
| --- | --- | --- |
| `objectives` | Mostrar objetivos aos stakeholders | `business-process`, `capability` |
| `modular-structure` | Explicar responsabilidades de um monólito modular | `module` |
| `flow` | Explicar fluxo e decisões | `business-process`, `stage`; raias continuam identificando responsáveis |
| `deployment` | Mostrar onde o sistema executa | `none`: hospedagem real, sem grupos lógicos adicionais |

Todas as escolhas aparecem, com recomendações primeiro: `business-process`, `runtime-process`, `module`, `capability`, `layer`, `system`, `stage`, `custom` e `none`. A finalidade não altera a notação: `deployment` como finalidade não converte um modelo UML em C4. A divisão por processo é de negócio; processo em execução tem um tipo próprio.

## Pessoas: menu e preferências globais

Execute no checkout com as dependências instaladas:

```powershell
node bin/nodiagranm.js config
```

O menu solicita a finalidade e depois mostra todos os agrupamentos, marcando os recomendados. Aceita número ou ID, e Enter mantém o valor mostrado. Nenhuma alteração é salva antes de concluir as duas escolhas. Em terminal sem interação, use argumentos explícitos; o comando retorna erro em vez de aguardar indefinidamente.

## Agentes: consultar e configurar

```powershell
node bin/nodiagranm.js options --purpose objectives
node bin/nodiagranm.js options --purpose objectives --json
node bin/nodiagranm.js config --purpose objectives --grouping business-process --json
node bin/nodiagranm.js config --show --json
node bin/nodiagranm.js config --reset
```

`options` consulta sem gravar nem precisar de modelo. JSON contém as quatro finalidades e todas as estratégias com `recommended: true/false`. `config --purpose` sem `--grouping` salva a primeira recomendação dessa finalidade. Para uma escolha diferente, informe ambos; por exemplo, `--purpose objectives --grouping module` é válido. Somente `--grouping` preserva a finalidade salva.

No Windows, o arquivo padrão é `%LOCALAPPDATA%\Nodiagranm\config.json`. Em ambiente sem LOCALAPPDATA usa `~/.config/Nodiagranm/config.json`. `NODIAGRANM_CONFIG` permite outro arquivo para testes/perfis; não é necessário alterar o PATH nem permissões globais. Conteúdo máximo 8 KiB, apenas `purpose` e `grouping`. Ausência do arquivo significa nenhuma preferência global. A gravação é temporária seguida de renomeação; configuração inválida não é substituída. `config --reset` restaura `{}` mesmo se o arquivo estiver malformado.

## Escolher nesta execução ou no modelo

```powershell
node bin/nodiagranm.js examples/configuracao-casos-de-uso.json --purpose objectives --grouping business-process -o work/uc-processos.png
node bin/nodiagranm.js examples/configuracao-casos-de-uso.json --grouping module -o work/uc-modulos.png
node bin/nodiagranm.js examples/configuracao-atividades.json --grouping stage -o work/etapas.png
node bin/nodiagranm.js examples/configuracao-implantacao.json --grouping layer -o work/camadas.png
node bin/nodiagranm.js examples/configuracao-implantacao.json --no-config --check
```

Crie `work` antes de gravar saídas nela. `--no-config` ignora o arquivo global, inclusive se ele estiver inválido. Não ignora `view` do modelo.

O bloco opcional `view` salva a intenção específica do diagrama:

```json
"view": { "purpose": "objectives", "grouping": "module" }
```

Precedência: argumentos da execução, `view` do modelo, preferências globais. Uma finalidade definida em nível superior descarta a estratégia herdada de nível inferior e usa uma recomendação disponível; uma estratégia explícita no mesmo nível é respeitada mesmo fora das recomendações. Se existem várias recomendações, usa a primeira com alternativa declarada. Sem alternativa recomendada, é necessário escolher explicitamente uma disponível. Não há padrão universal imposto à instalação.

## Alternativas com membros explícitos

Escolher uma estratégia não pode inventar fronteiras arquiteturais nem apenas trocar o nome/tipo dos grupos. O modelo pode declarar os recortes disponíveis em `groupingOptions`, sem duplicar os elementos ou suas relações:

```json
"view": { "purpose": "objectives" },
"groupingOptions": {
  "module": {
    "groups": [{ "id": "accessModule", "name": "Gestão de acesso", "kind": "module" }],
    "members": { "request": "accessModule", "approve": "accessModule" }
  },
  "business-process": {
    "groups": [
      { "id": "entry", "name": "Receber solicitação", "kind": "business-process" },
      { "id": "decision", "name": "Decidir solicitação", "kind": "business-process" }
    ],
    "members": { "request": "entry", "approve": "decision" }
  }
}
```

Trecho para inserir em um modelo completo; exemplos executáveis estão em `examples/configuracao-*.json`. `members` mapeia ID do elemento para ID do grupo. Aceita instâncias de implantação, nós de atividade ou casos de uso, conforme a notação. Itens sem associação ficam sem grupo lógico. Cada alternativa tem até 12 grupos, com o mesmo `kind` da chave; `custom` exige `label` em cada grupo. Todas as alternativas são validadas, inclusive as não selecionadas.

Não combine `groupingOptions` com `groups`/`group` fixos. IDs dos grupos são únicos dentro de cada alternativa e não podem colidir com IDs de elementos. O recorte `none` é implícito: remove somente os agrupamentos lógicos da composição; hosts físicos, raias, elementos e relações permanecem. A fonte JSON nunca é regravada pela renderização.

Modelos antigos com `groups` fixos continuam válidos. Uma preferência global incompatível é avisada e preserva esses grupos; uma escolha explícita incompatível retorna erro com orientação para declarar a alternativa. Escolher `none` remove os grupos lógicos da imagem, inclusive nesses modelos. Sem configuração, os PNGs antigos preservam seus bytes.

Ao definir uma finalidade num modelo antigo com grupos fixos, o resolvedor aplica uma recomendação somente quando todos os grupos existentes têm esse tipo. A finalidade de implantação recomenda `none` e remove os grupos lógicos. Se não houver recomendação compatível, os grupos são preservados com aviso; a finalidade nunca inventa membros nem renomeia tipos.

Hospedagem permanece física na implantação; o mesmo grupo lógico pode aparecer em mais de um host. Um módulo não vira uma unidade de execução. Alterar a finalidade não altera fatos, atores ou responsáveis.

## Integração das próximas notações

`src/purpose.js` centraliza finalidades, recomendações, validação e resolução; `src/config.js` trata o arquivo global. Novas notações devem passar por `src/diagram.js`, registrar sua coleção agrupável em `groupableCollections` e consumir os `groups`/`group` materializados. Não devem criar catálogo ou configuração global independentes. A API JavaScript recebe `render(model, { preferences, overrides })`; não lê preferências do disco implicitamente, garantindo isolamento em integrações e testes.

Esta configuração não é o mecanismo de edição incremental da issue #36. As alternativas precisam ser descritas pelo autor/agente; fatos e evidências continuam sob sua responsabilidade.
