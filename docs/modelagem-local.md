# Modelagem local e documentação contextual

O Nodiagramn funciona de forma independente e recebe modelos definidos pelo usuário ou pelo agente. A passagem do Dodocx é opcional. Nenhum comando percorre um repositório para inferir arquitetura. Documentos não estruturados precisam ser interpretados pelo responsável antes da entrada na CLI.

## Modelagem livre

A operação `model options` apresenta os elementos, as relações e as opções de agrupamento da notação. A consulta por tipo restringe as fichas de tecnologia quando o tipo admite tecnologias. Em UML, a tecnologia pertence ao sistema responsável. Os ícones de ação e de caso de uso continuam sendo escolhas visuais explícitas.

~~~powershell
node .\bin\nodiagranm.js model options --diagram deployment --type database --query cassandra --limit 3
node .\bin\nodiagranm.js model options --diagram activity --type action
node .\bin\nodiagranm.js model options --diagram usecase --type system --query redis --limit 3
~~~

As respostas são JSON. `catalogVersion` identifica o conteúdo das fichas consultadas. A consulta é local, limitada e não decide arquitetura por conta própria. A finalidade e as estratégias de agrupamento disponíveis aparecem em `grouping`. As associações a grupos devem ser fornecidas pelo autor.

Os rascunhos sintéticos abaixo usam `elements` com `type` e `id`, campos nativos de cada elemento e `relationships` explícitas. O comando converte o rascunho para o JSON nativo existente. Os contratos nativos continuam aceitos pelos comandos anteriores.

~~~powershell
New-Item -ItemType Directory -Path .\work -Force | Out-Null
$saida = Join-Path .\work ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $saida | Out-Null
node .\bin\nodiagranm.js model create .\examples\modelagem-implantacao.json -o "$saida\implantacao.json" --context .\examples\contexto-modelagem.json
node .\bin\nodiagranm.js model create .\examples\modelagem-atividade.json -o "$saida\atividade.json"
node .\bin\nodiagranm.js model create .\examples\modelagem-casos-de-uso.json -o "$saida\casos.json"
node .\bin\nodiagranm.js "$saida\implantacao.json" --check --no-config
~~~

Cada criação produz JSON editável, PNG e Markdown. Quando há contexto ou seleção de tecnologia, a criação também grava um arquivo .context.json reutilizável com as escolhas e referências disponíveis. Passe esse arquivo a model export com --context para preservar o contexto após uma edição. A pasta de saída deve existir. Os novos comandos recusam arquivos existentes e removem apenas as saídas que criaram se uma gravação falhar. O PNG serve como prévia e pode ser copiado pelo usuário para distribuição.

O rascunho exige `version` igual a 1, `diagram`, `title`, `elements` e `relationships`. Implantação também exige `environment`. Casos de uso exigem `system`. Os campos opcionais de apresentação e agrupamento seguem os contratos nativos.

| Notação | Tipos de elemento |
| --- | --- |
| Implantação | `node`, `system`, `container`, `external`, `person` e os papéis retornados por `model options` |
| Atividades | `initial`, `final`, `action`, `decision`, `merge`, `fork`, `join`, `lane` e `system` |
| Casos de uso | `actor`, `usecase` e `system` |

Em implantação, papéis como `database`, `cache` e `queue` exigem `kind` explícito com `system` ou `container` e `parent` de um nó. `hosting` sem `kind` cria um nó. `technologyId` seleciona uma ficha por ID e reserva o ícone correspondente quando disponível. Para selecionar uma tecnologia em UML, informe `technologyId` no elemento `system` e vincule a ação ou o caso de uso pelo campo `system`. Os nomes e responsabilidades devem vir do escopo. O validador nativo confere referências e limites.

## Contexto e decisões

O contexto documental é opcional e usa `version: 1`. O exemplo está em [contexto-modelagem.json](../examples/contexto-modelagem.json). `project` e `revision` identificam a referência. `sources` contém IDs, referências e revisões opcionais. `annotations` associa módulos, responsabilidades, tecnologias, fontes, decisões e estado de implementação a IDs do modelo. Os estados são `planned`, `implemented`, `pending` e `unknown`. A ausência de estado não comprova implementação.

`decisions` registra `id`, `status`, `statement`, `rationale`, `technologyId` opcional, `alternatives`, `elementIds` e `sourceIds`. Os estados são `approved`, `proposed` e `superseded`. Uma escolha tecnológica aprovada exige fonte e elementos explícitos. A decisão aprovada prevalece sobre uma tecnologia ausente no rascunho. Conflitos com uma tecnologia já declarada exigem revisão. A ferramenta não aprova decisões nem verifica a veracidade das fontes.

Para um modelo nativo existente, `model prepare` aplica as escolhas aprovadas em uma cópia nova. `model export` recusa um contexto aprovado ainda ausente do modelo para manter PNG e JSON coerentes.

~~~powershell
node .\bin\nodiagranm.js model prepare "$saida\implantacao.json" -o "$saida\implantacao-preparada.json" --context .\examples\contexto-modelagem.json
node .\bin\nodiagranm.js model preview "$saida\implantacao-preparada.json" -o "$saida\previa.png"
node .\bin\nodiagranm.js model export "$saida\implantacao-preparada.json" -o "$saida\exportado.png" --markdown "$saida\exportado.md" --context .\examples\contexto-modelagem.json
~~~

A saída Markdown lista elementos, responsabilidades, grupos, relações, decisões, alternativas e fontes disponíveis. Conteúdo ausente permanece indicado como não informado. A mesma entrada, o mesmo contexto e a mesma versão do catálogo produzem o mesmo conteúdo documental. A revisão visual e semântica continua com o responsável.

## Consulta de tecnologias

`model advise` recebe requisitos e requisitos arquiteturalmente significativos (RAS) estruturados, necessidades por papel, restrições e decisões. O [exemplo](../examples/necessidades-tecnologia.json) contém valores hipotéticos e não representa preços reais.

~~~powershell
node .\bin\nodiagranm.js model advise .\examples\necessidades-tecnologia.json --limit 3
~~~

As necessidades referenciam `requirementIds` e `rasIds`. As etiquetas de requisitos e necessidades são comparadas às etiquetas e categorias das fichas. `require-tag` e `exclude-tag` avaliam presença de etiqueta no catálogo. Uma etiqueta ausente não demonstra ausência de uma capacidade do produto.

Restrições `max-cost` e `min-quota` exigem métrica, unidade, região, valor e idade máxima da evidência em dias. `evidence` informa tecnologia, tipo `cost` ou `quota`, os mesmos campos, data `checkedAt` e `sourceId`. A data `asOf` define o momento da avaliação. Evidência ausente, antiga, futura ou conflitante permanece `unverified`. A CLI não consulta preços nem cotas e não autentica a evidência. Para decisões reais, obtenha dados atuais nas fontes oficiais e informe a data da consulta.

As fichas incluem encaixe, limitações, fatores de custo e links de referência. A escolha aprovada é preservada mesmo quando uma restrição falha ou não pode ser verificada. Os resultados mostram a divergência para decisão humana. Alternativas são candidatas e não escolhas automáticas.

## Passagem padronizada e rastreio

`handoff map` consome a passagem v1 do MyTools/Dodocx. O contexto de topologia continua separado do contexto documental. Em atividades, `--context` pode informar sistemas, raias, grupos e vínculos por índice de passo. Em casos de uso, pode informar sistemas, grupos e `caseLinks` por ID de caso. Implantação exige topologia nativa e vínculos explícitos com IDs de arquitetura.

~~~powershell
node .\bin\nodiagranm.js handoff map .\examples\passagem-mytools.json --diagram deployment --context .\examples\contexto-mytools-c4.json --document-context .\examples\contexto-passagem-documental.json -o "$saida\passagem-c4.json" --result "$saida\resultado.json" --root $saida
~~~

O comando gera JSON, PNG, Markdown e `.trace.json`. O rastreio contém IDs, revisão, fontes, perguntas abertas e hashes. `contextDocument.path` é relativo à pasta do rastreio e seu `sha256` identifica o Markdown a incorporar pelo Dodocx. O resultado MyTools 3da5e05 registra `diagram-source`, `diagram-image` e `diagram-trace`. Esse contrato ainda não tem um tipo próprio para o Markdown. O próximo consumidor deve consultar o caminho e o hash no rastreio. A revisão 5618f6a aceita `--omit-trace` para o registro legado, mas o rastreio não ficará disponível como saída da etapa.

Atividades são mapeadas a partir dos passos em sequência. Decisões e exceções precisam de modelagem explícita. A passagem não define automaticamente atores, topologia ou tecnologia. A aprovação de fatos e decisões deve ser conferida nas fontes. O contexto documental não transforma uma hipótese em decisão aprovada.

## Edição e atualização

Os comandos incrementais existentes continuam disponíveis. Registre uma cópia ou escolha um novo caminho de PNG para `track`. Consulte a revisão, valide o delta com `--dry-run` e aplique somente após autorização. Consulte [edição incremental](evolucao-incremental.md).

Após editar, gere um novo PNG e um novo Markdown com `model export`. O rastreio de passagem descreve a geração inicial. Compare `nativeSha256` ao arquivo editado e revise os vínculos antes de incorporar o resultado. A exportação não altera os arquivos anteriores. Um novo contexto deve acompanhar mudanças em decisões e fontes.

A modelagem guiada por perguntas permanece fora deste MVP. Não há interface gráfica, servidor ou integração remota nesta etapa.

## Contratos locais

As funções exportadas em `src/modeling.js` usam os mesmos contratos da CLI. `modelingOptions(diagram, options)` retorna formas, agrupamentos e fichas limitadas. `createModel(draft)` retorna o JSON nativo validado. `contextForDraft(draft, context)` preserva as seleções no contexto. `withApprovedTechnologies(model, context)` retorna uma cópia com escolhas aprovadas. `contextualMarkdown(model, {context, trace, passage})` retorna o Markdown. Entradas inválidas lançam `InputError`.

`adviseTechnologies(input, {limit})` em `src/technology-advice.js` recebe os dados abaixo. A saída contém candidatos ordenados, verificações de restrições e decisões informadas. O limite vai de 1 a 20.

| Campo | Conteúdo |
| --- | --- |
| `version`, `asOf` | Versão 1 e data de avaliação no formato AAAA-MM-DD |
| `sources` | Itens com `id`, `reference` e `revision` opcional |
| `requirements`, `ras` | Itens com `id`, `statement` e listas opcionais `tags` e `sourceIds` |
| `needs` | Itens com `id`, `role`, `tags`, `requirementIds`, `rasIds` e `constraints` |
| `decisions` | Itens com `id`, `needId`, `status`, `technologyId`, `rationale`, `alternatives` e `sourceIds` |
| `evidence` | Itens com `technologyId`, `kind`, `metric`, `unit`, `region`, `value`, `checkedAt` e `sourceId` |

Cada restrição usa `id` e `kind`. Para `require-tag` e `exclude-tag`, informe `tag`. Para `max-cost` e `min-quota`, informe `metric`, `unit`, `region`, `value` e `maxAgeDays`. Estados de decisão aceitos são `approved`, `proposed` e `superseded`. Duas decisões aprovadas para a mesma necessidade são recusadas.

A CLI retorna código 2 para entradas ou opções inválidas e código 1 para falhas de acesso ou execução. Os comandos novos não sobrescrevem arquivos. `track` e `apply` preservam as regras próprias da edição incremental.

## Validação

Os exemplos locais são sintéticos. Consulte a [validação da integração](validacao-integracao-mytools.md) para o procedimento e os limites.

## Consulta a partir da passagem

### Sugestões sem plano

Para consultar alternativas diretamente a partir dos requisitos, execute
`node .\bin\nodiagranm.js model suggest-passage .\examples\passagem-mytools.json --limit 3`.
O comando usa regras locais de termos explícitos e fichas do catálogo. Cada sugestão identifica
os requisitos ou fatos de arquitetura e as fontes correspondentes. A saída informa também os
requisitos sem correspondência. O limite vale por capacidade, de 1 a 20.

As regras cobrem um vocabulário limitado. Menções negativas, hipóteses e termos ambíguos podem
gerar correspondências. A ordem das opções não indica aprovação ou compatibilidade. Algumas
opções são complementares e exigem análise de função, versão, restrições e custos. Os valores
de custo e cota não são verificados por essa consulta. O comando não altera a passagem nem
registra escolhas. Use a consulta com plano para restrições e decisões explícitas.

### Consulta com plano

`model advise-passage` reutiliza os requisitos e as fontes da passagem v1. O plano informa quais requisitos são RAS, quais etiquetas usar, necessidades, decisões e vínculos de arquitetura. Nenhuma classificação é inferida da redação dos fatos.

~~~powershell
node .\bin\nodiagranm.js model advise-passage .\examples\passagem-mytools.json --plan .\examples\plano-consulta-passagem.json --limit 3
~~~

O [plano sintético](../examples/plano-consulta-passagem.json) usa `rasIds` para classificar IDs de requisitos. `requirementTags` associa etiquetas por ID. `architectureLinks` liga uma necessidade aos fatos de arquitetura que a sustentam. `evidenceSources` permite acrescentar fontes de custo ou cota com IDs próprios. Decisões aprovadas exigem fontes explícitas.

`advisePassage(passage, plan, {limit})` em `src/technology-advice.js` retorna a consulta e os fatos de arquitetura vinculados. As decisões tecnológicas precisam ser fornecidas no plano. O texto da arquitetura não é convertido automaticamente em uma escolha de tecnologia.


## Referência de arquitetura

A revisão [42a9c8d do Triangulum](https://github.com/PHnsilva/Triangulum/tree/42a9c8d7d11754849c920fd345a48081895795e5) orientou a separação por pergunta e público, a seleção do menor conjunto de diagramas e o registro de RAS, alternativas e decisões. Consulte o [catálogo de diagramas](https://github.com/PHnsilva/Triangulum/blob/42a9c8d7d11754849c920fd345a48081895795e5/biblioteca/diagramas/README.md) e o [guia de arquitetura](https://github.com/PHnsilva/Triangulum/blob/42a9c8d7d11754849c920fd345a48081895795e5/biblioteca/arquitetura/README.md). A estrutura deste repositório foi preservada.
