# Uso independente e integração com MyTools

O Nodiagramn aceita modelos JSON nativos em projetos existentes ou novos. A passagem MyTools é opcional. Documentos e imagens sem modelo nativo exigem análise do autor para preparar os fatos. A CLI não extrai conteúdo de PDFs ou PNGs.

## Contrato da passagem

A adaptação local lê o contrato v1 do [MyTools em 5618f6a](https://github.com/PHnsilva/MyTools/blob/5618f6a44c117f4711032d9d4e9595da87843719/docs/contrato-fluxo.md). O registro de rastreio segue a [revisão 3da5e05](https://github.com/PHnsilva/MyTools/blob/3da5e0544e6916d1cf84cc21e5e960d4bb66b991/docs/contrato-fluxo.md). A passagem é preparada pelo responsável ou pela etapa anterior.

O comando `handoff route` consulta a rota e informa a ação de diagramas quando selecionada. Etapas podem ser omitidas e cada etapa pode ter a ação `review`. A consulta não executa ferramentas, não altera o fluxo e não substitui `check` do MyTools.

```powershell
node .\bin\nodiagranm.js handoff route .\examples\fluxo-mytools.json
```

## Gerar a partir da passagem

Os exemplos usam arquivos sintéticos. Crie uma pasta de saída nova para cada execução. A CLI recusa saídas existentes.

```powershell
New-Item -ItemType Directory -Path .\work -Force | Out-Null
node .\bin\nodiagranm.js handoff map .\examples\passagem-mytools.json --diagram activity --case UC-01 -o .\work\atividade.json --result .\work\resultado.json --root .\work
node .\bin\nodiagranm.js .\work\atividade.json --check --no-config
```

`map` produz JSON nativo, PNG, Markdown contextual e `.trace.json`. O rastreio inclui o caminho relativo e o hash do Markdown. Use `--document-context` para fornecer decisões e notas explícitas. Consulte [modelagem local](modelagem-local.md). A saída de resultado é opcional. Com `--result`, o JSON contém `stage: "diagrams"`, `outputs` com `diagram-source`, `diagram-image` e `diagram-trace`, e `validation`. Os caminhos são relativos à pasta indicada por `--root`. Sem essa opção, a pasta do arquivo de resultado é a raiz. Os arquivos devem ficar dentro dessa pasta. O MyTools confere os arquivos e registra os hashes ao executar seu comando `record`.

Para a revisão 5618f6a do MyTools, use `--omit-trace` junto de `--result`. O rastreio continua disponível no disco e o resultado declara apenas JSON nativo e PNG.

Atividades usam os passos de um caso de uso em sequência linear. O contexto opcional pode fornecer sistemas, raias, grupos e vínculos de passos. A CLI não deduz decisões ou exceções. Se houver vários casos, selecione um com `--case`. Confirme a sequência e complemente o modelo nativo quando necessário.

Casos de uso podem usar o campo `actor` de cada caso da passagem. Sem `--context`, o nome do projeto define o limite do sistema e cada ator explícito recebe uma associação ao respectivo caso. Ator ausente, lista de atores ou grafias ambíguas exigem correção da passagem ou `--context`. A CLI não deduz relações `include` ou `extend`. O contexto explícito prevalece sobre esse mapeamento e pode declarar sistemas, grupos, vínculos por caso e relações `include` e `extend` entre casos selecionados.

```powershell
node .\bin\nodiagranm.js handoff map .\examples\passagem-mytools.json --diagram usecase -o .\work\casos.json
```

Os IDs dos atores são derivados do nome normalizado. A equivalência entre papéis com nomes diferentes exige revisão humana. Os vínculos de origem dos atores e casos constam do rastreio.

```powershell
node .\bin\nodiagranm.js handoff map .\examples\passagem-mytools.json --diagram usecase --context .\examples\contexto-mytools-uc.json -o .\work\casos.json
```

Implantação exige fatos de arquitetura e um contexto com modelo C4 nativo e vínculos `links` entre elementos e IDs de `architecture`. O autor fornece a topologia, as responsabilidades e as relações sustentadas pelas fontes. A CLI valida o modelo e os vínculos informados.

```powershell
node .\bin\nodiagranm.js handoff map .\examples\passagem-mytools.json --diagram deployment --context .\examples\contexto-mytools-c4.json -o .\work\implantacao.json
```

A validação aceita extensões do Dodocx na passagem, incluindo `sources[].revision`, `requirements[].kind`, `useCases[].sourceIds`, `architecture[].kind`, `workItems[].sourceIds` e `uiFlows[].sourceIds`. Referências conhecidas são verificadas. Os campos `kind` e extensões desconhecidas não definem a notação nem criam relações. O rastreio inclui IDs pertinentes, fontes, revisão da passagem, revisões de fontes disponíveis, perguntas abertas e hashes dos arquivos de entrada e do modelo gerado. `sharesSourceWithSelection` indica compartilhamento de fonte, sem confirmar a relação semântica da pergunta com o recorte.

### PNG e arquivos técnicos em pastas separadas

Com as pastas de destino existentes, `--image` define o caminho do PNG e `--no-markdown`
omite o Markdown individual. Sem essas opções o comportamento anterior é preservado.

```powershell
New-Item -ItemType Directory -Force .\.mytools, .\docs\arquitetura\diagramas | Out-Null
node .\bin\nodiagranm.js handoff map .\examples\passagem-mytools.json --diagram usecase -o .\.mytools\casos.json --image .\docs\arquitetura\diagramas\casos.png --no-markdown --result .\.mytools\resultado.json --root .
```

O rastreio `casos.trace.json` fica ao lado do JSON nativo. `title` reproduz o título do modelo.
`image.path` é relativo à pasta do rastreio e `image.sha256` identifica o PNG. O rastreio mantém
os IDs nativos, vínculos, fontes, revisão e hashes de entrada e modelo. Quando o Markdown
individual é omitido, `contextDocument` não é emitido. Um gerador de documento geral pode
usar o título e a imagem validada, com links relativos à sua própria pasta. As referências
internas do rastreio não precisam ser publicadas no documento geral.

## Revisar um modelo existente

A revisão recebe achados preparados pelo autor. Cada achado informa localização, IDs afetados, evidências, impacto e sugestão. Evidência ausente fica marcada como pendente. A CLI verifica a estrutura do modelo e os IDs informados, registra o hash do original e grava um relatório separado.

```powershell
node .\bin\nodiagranm.js handoff review .\work\atividade.json --findings .\examples\achados-mytools.json -o .\work\revisao.json --result .\work\resultado-revisao.json --root .\work
```

O resultado da revisão usa `kind: "review"`. Um modelo JSON estruturalmente inválido pode receber um relatório com a falha de validação. A evidência fornecida pelo autor permanece identificada como tal. Um PNG sem JSON exige reconstrução e revisão humana antes de edição.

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

## Uso nativo e edição

Um modelo existente continua aceito pelos comandos nativos sem passagem ou fluxo.

```powershell
node .\bin\nodiagranm.js .\examples\implantacao.json --check --no-config
node .\bin\nodiagranm.js query .\work\atividade.json --id step_1 --json
```

Para alterar uma cópia autorizada, registre-a com `track`, consulte a revisão e confira `apply --dry-run` antes de `apply --apply`. A edição atualiza o JSON, PNG e estado local. O rastreio da passagem descreve o modelo inicialmente gerado. Compare `nativeSha256` e revise os vínculos após uma edição.

Consulte [edição incremental](evolucao-incremental.md), [atividades](atividades.md), [casos de uso](casos-de-uso.md) e [escopo](escopo.md). A conferência de fatos, evidências e legibilidade permanece com o responsável. Veja [validação da integração](validacao-integracao-mytools.md).
