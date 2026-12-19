# Uso independente e integração com MyTools

O Nodiagranm funciona de forma independente. Um projeto existente pode fornecer o modelo JSON nativo ou documentos e artefatos já disponíveis. Nesse segundo caso, o responsável extrai os fatos e prepara o JSON. A CLI não importa documentos, não interpreta PNGs e não consulta outros produtos.

## Passagem opcional

No fluxo proposto para MyTools, Dodocx pode fornecer escopo, requisitos, decisões e fluxos. A sequência com Nodiagranm, Draftus e Prototypa é opcional. Cada etapa usa somente as informações pertinentes. A ausência de manifesto ou de execução anterior de outra ferramenta não impede o uso de um modelo nativo válido.

Um manifesto externo de passagem pode registrar caminhos locais dos artefatos, identificadores de origem, localizadores, revisão de origem, pendências e a associação aos IDs do diagrama. O formato compartilhado ainda depende de definição no MyTools. Esses metadados não fazem parte do contrato JSON da CLI.

## Dados do modelo nativo

| Informação disponível | Destino |
| --- | --- |
| Objetivo, escopo e pergunta da visão | `title`, `summary` e, se útil, `view.purpose` |
| Ambiente e hospedagem | C4 `environment`, `nodes` e `parent` |
| Sistemas, contêineres, responsáveis e externos | C4 `instances`, `externals`, `people`, `kind`, `responsibility` |
| Integrações e dependências | C4 `relationships` com `from`, `to`, `label` e tecnologia quando conhecida |
| Tecnologia e forma visual | C4 `technology`, `role` e `icons` explícitos |
| Sequência, decisões e responsáveis | Atividades `nodes`, `flows`, `guard`, `lanes` e `lane` |
| Papéis e objetivos de uso | Casos de uso `system`, `actors`, `useCases` e `relationships` |
| Inclusões e extensões confirmadas | Casos de uso `include`, `extend` e `condition` quando aplicável |
| Sistemas responsáveis por ações ou casos | UML `systems` e referências `system` |
| Processos, módulos e capacidades | `groups`, `group` ou alternativas explícitas em `groupingOptions` |

Os modelos usam `version: 1`. A notação UML exige `diagram: activity` ou `diagram: usecase`. O C4 aceita `diagram: deployment` ou sua omissão. IDs começam por letra, têm até 64 caracteres e aceitam letras ASCII, números, sublinhado e hífen. IDs de origem incompatíveis precisam de um mapeamento externo estável. A versão do contrato não representa a revisão do documento de origem.

As relações, responsabilidades e tecnologias precisam estar sustentadas pelo material disponível. Lacunas permanecem pendentes até confirmação. A CLI verifica estrutura e referências, sem comprovar a cobertura dos requisitos ou a veracidade das fontes. Os campos de evidência e revisão documental não são aceitos como propriedades extras do modelo.

## Revisão de artefatos existentes

A revisão pode usar o JSON existente com `--check` e `query` para consultar conteúdo sem alterar o modelo. O autor registra os achados em relatório separado. Cada achado identifica o problema, o artefato e seu localizador, a revisão quando conhecida, os IDs afetados e a proposta ou pendência. Evidências não disponíveis são indicadas como pendentes. Um exemplo sintético de registro

| Achado | Evidência | IDs afetados | Encaminhamento |
| --- | --- | --- | --- |
| Relação direta diverge do fluxo documentado | `escopo.md`, seção 3, revisão r3. O texto prevê passagem pela fila. | `web`, `queue`, `worker` | Confirmar e propor a correção sem alterar a fonte |

O relatório é externo à CLI. Não existe comando nativo para gerar achados semânticos ou validar a evidência. A ausência de revisão na fonte deve ser registrada como desconhecida. Um PNG sem JSON exige reconstrução e revisão humana antes de qualquer edição pela ferramenta.

## Saídas e alterações

O JSON é a fonte editável. A CLI valida o modelo e produz PNG no caminho de saída. Para uma revisão sem escrita, `--check` valida a estrutura e `query` consulta os IDs. A renderização para um caminho novo gera uma imagem independente.

`track` grava o PNG e o estado local. `apply --dry-run` valida o delta e mostra a prévia sem gravar os arquivos. `apply --apply` altera o JSON rastreado, o PNG e o estado. `track --rebase` também grava uma revisão. Essas operações dependem de autorização para alterar os arquivos envolvidos. A revisão local controla o JSON e o PNG, sem substituir a revisão da fonte externa. A alteração pode mudar o layout do PNG.

Para execução reproduzível, `--no-config` ignora as preferências globais. A visão declarada no modelo continua válida. Ícones locais exigem `--icon-pack` em cada execução e autorização de uso. O manifesto de ícones e seus arquivos não têm revisão de conteúdo registrada no estado de edição. A procedência e os hashes desses arquivos podem ser mantidos junto aos metadados externos.

Os contratos detalhados estão em [escopo](escopo.md), [atividades](atividades.md), [casos de uso](casos-de-uso.md) e [edição incremental](evolucao-incremental.md).
