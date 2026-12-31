# Nodiagranm

CLI local que transforma uma descrição JSON concisa em **PNG de C4 de implantação, UML de atividades ou casos de uso**, com layout automático por notação, grupos aninhados, símbolos semânticos, um catálogo offline de tecnologias e logos locais e setas ortogonais rotuladas. Versão de desenvolvimento **0.2.0**, sem release publicada.


O agente fornece os elementos e confere os fatos; o Nodiagranm calcula o layout e gera a imagem. A renderização funciona **offline depois da instalação**, sem conta, servidor, navegador ou integração com os sistemas ilustrados.

<img src="examples/tecnologias.png" width="1000" alt="Exemplo sintético horizontal: leitor, aplicativo Ionic Vue e Capacitor, portal Vue com backend Node.js e máquinas virtuais Azure com RabbitMQ e PostgreSQL" />

O exemplo enriquecido inclui contexto de uso e tecnologias escolhidas explicitamente. Abra o PNG para ler os detalhes; diagramas amplos exigem ampliação em um PR. A alternativa [vertical](examples/tecnologias-vertical.png) usa o mesmo conteúdo.

O tema combina componentes técnicos com formas próprias e logos, cabeçalho enxuto, fonte proporcional, grupos em tons suaves e profundidade por silhueta traseira. Nomes e responsabilidades ficam visíveis; descrições adicionais são opcionais. As cores apoiam a hierarquia visual e os status também aparecem por escrito.

No C4, a tipografia usa Source Sans 3: corpo seminegrito e títulos em negrito, com os arquivos incluídos na instalação. Logos únicos acompanham o título do componente ou da hospedagem. Stacks com vários logos usam etiquetas com nome junto à descrição da tecnologia. O volume vem de uma camada posterior deslocada, sem alterar as proporções das formas. A renderização confere os limites de letras e marcas para rejeitar sobreposição antes da gravação do PNG.

As dimensões variam automaticamente por função e conteúdo: fila em faixa horizontal fina, mobile estreito e vertical, banco compacto e web mais larga. Na fila, função e tecnologia compartilham uma linha e os logos ficam no cabeçalho. Descrições maiores fazem a forma crescer, sem coordenadas ou tamanhos manuais no modelo.

## Instalar no Windows

Pré-requisitos gratuitos: [Git](https://git-scm.com/downloads/win) e [Node.js 24 LTS ou superior com npm](https://nodejs.org/en/download). Este MVP foi validado no Windows x64 com Node 24.22.3. O instalador do Node deve disponibilizar `node` e `npm.cmd` no PowerShell. Reabra o terminal após instalar.

Use uma pasta curta e gravável. A opção `core.longpaths=true` habilita caminhos longos apenas neste checkout, sem alterar a configuração global do Git.

```powershell
$src = Join-Path $env:USERPROFILE 'src'
New-Item -ItemType Directory -Force $src | Out-Null
Set-Location $src
git clone -c core.longpaths=true https://github.com/PHnsilva/Nodiagramn.git nodiagranm
Set-Location .\nodiagranm
git config --local --get core.longpaths
node --version
npm.cmd --version
npm.cmd ci --ignore-scripts
node .\bin\nodiagranm.js --version
node .\bin\nodiagranm.js .\examples\implantacao.json -o .\examples\implantacao.png
node --test tests/*.test.js
```

Para testar alterações de um PR antes do merge, selecione a branch correspondente após clonar e antes dos comandos de instalação.

`npm.cmd ci --ignore-scripts` usa o arquivo de versões fixadas, instala só as dependências necessárias à plataforma e não executa scripts de instalação. A primeira instalação precisa de internet; rodar a CLI depois não precisa. Não é necessário instalar Graphviz, Python, compilador, editor de diagramas ou executar instalação global. As dependências e seus avisos estão em [third_party/NOTICE.md](third_party/NOTICE.md).

## Usar no checkout

```powershell
node .\bin\nodiagranm.js .\examples\simples.json
node .\bin\nodiagranm.js .\examples\implantacao.json --check
node .\bin\nodiagranm.js "C:\projeto com espaços\implantação.json" -o "C:\projeto com espaços\implantação.png"
node .\bin\nodiagranm.js --help
```

Sem `-o`, a saída fica junto da entrada, com extensão `.png`. A pasta de saída precisa existir. Sucesso informa `PNG: caminho`; o PNG anterior é substituído somente depois que o novo estiver pronto. Entrada inválida não cria nem altera a saída.

O nome do comando declarado no pacote é `nodiagranm`; a forma recomendada neste MVP é `node .\bin\nodiagranm.js`, diretamente no checkout. Para chamar a ferramenta a partir de outro repositório, use o caminho completo desse arquivo com `node`.

Opcionalmente, depois de instalar as dependências no checkout, disponibilize o comando em uma pasta do usuário, sem publicação no npm nem acesso à rede:

```powershell
$nodiagranmPrefix = Join-Path $env:LOCALAPPDATA 'Programs\Nodiagranm\bin'
npm.cmd install --global --prefix $nodiagranmPrefix --ignore-scripts --offline .
& (Join-Path $nodiagranmPrefix 'nodiagranm.cmd') --version
```

Esse comando cria um vínculo com o checkout; mantenha a pasta do repositório disponível. Adicione a pasta `bin` criada ao PATH do usuário para chamar `nodiagranm.cmd` em qualquer diretório. O Node também deve estar no PATH. A extensão `.cmd` permite executar no PowerShell sem alterar a política de scripts.

### Entrada mínima

JSON em UTF-8, sem BOM. Não envie coordenadas, cores, SVG, fontes ou caminhos de imagens:

```json
{
  "version": 1,
  "title": "Agenda de bairro",
  "environment": "Computador pessoal",
  "nodes": [{ "id": "pc", "name": "Estação de trabalho" }],
  "instances": [{
    "id": "agenda", "parent": "pc", "kind": "system",
    "name": "Agenda", "responsibility": "Organiza os eventos do bairro."
  }],
  "relationships": []
}
```

| Campo | Conteúdo |
| --- | --- |
| `version`, `title`, `environment` | Versão do contrato (`1`), título e um ambiente por imagem. |
| `nodes` | Nós de implantação: `id`, `name`; `parent` opcional referencia outro nó. |
| `instances` | Instâncias: `id`, `name`, `parent`, `kind` (`system` ou `container`) e `responsibility`. |
| `externals` | Array opcional de dependências fora do ambiente: `id`, `name`, `responsibility`. |
| `relationships` | Array de relações dirigidas com `from`, `to`, `label`. Referenciam instâncias ou externos. |
| `technology` | Texto opcional em nós, instâncias, externos e relações. |
| `description` | Texto opcional em nós de implantação. |
| `details` | Detalhe opcional em instâncias e externos. |
| `status` | Opcional: `publicado`, `pendente` ou `proposto`; não é inferido nem herdado. |
| `direction` | Opcional na raiz. `horizontal` é o padrão. `vertical` fixa a direção. `auto` compara as duas disposições quando a horizontal fica ampla e seleciona a vertical se reduzir a largura sem exceder o limite de altura relativo. |
| `summary` | Resumo arquitetural opcional na raiz, até 300 caracteres. |
| `people` | Array opcional de até 20 pessoas: `id`, `name`, `responsibility`; `details`, `technology`, `status`, `icons` e `role: "user"` opcionais. Ficam fora do ambiente; relações podem conectá-las às instâncias e externos. |
| `role` | Função visual opcional. Nós aceitam `hosting`. Instâncias e externos aceitam `web`, `mobile`, `queue`, `database`, `cache`, `storage`, `hosting`, `data-grid`, `filesystem`, `network`, `security`, `event-stream`, `pubsub` ou `block-storage`. Sem papel específico, omita o campo para usar a forma genérica. Não altera `kind`. |
| `icons` | Array opcional de até quatro chaves distintas do catálogo. Consulte `nodiagranm catalog icons search TERMOS` para obter IDs exatos. Aceito em nós, instâncias, externos e pessoas. Sem caminhos, URLs ou SVG de entrada. |

`role` escolhe o símbolo e o contorno do elemento: banco cilíndrico, cache em módulo de memória, armazenamento em recipiente, fila em canal, web em janela e mobile em telefone. Papéis como DNS, WAF, balanceadores e plataformas sem uma silhueta própria usam a forma genérica. `icons` escolhe logos de tecnologias; são campos independentes e explícitos: escrever “Azure” em `technology` não acrescenta um logo. Nomes e tecnologias permanecem em texto, junto à legenda automática dos símbolos, tecnologias e status usados. Pessoas são contexto complementar, não instâncias de implantação. As seis chaves existentes (`azure`, `vue`, `rabbitmq`, `postgresql`, `ionic`, `capacitor`) continuam válidas; o catálogo agora oferece mais de 2.100 IDs pesquisáveis. Veja [Catálogo local de tecnologias](docs/tecnologias.md) para consultar IDs, orientação arquitetural, papéis, escopos de logo e termos das fontes.

Exemplo de ampliação de uma instância v1:

```json
{ "id": "portal", "parent": "host", "kind": "container", "role": "web",
  "name": "Portal", "responsibility": "Recebe reservas.",
  "technology": "Vue.js", "icons": ["vue"] }
```

Veja os modelos completos [horizontal](examples/tecnologias.json) e [vertical](examples/tecnologias-vertical.json). Para gerar o primeiro:

```powershell
node .\bin\nodiagranm.js .\examples\tecnologias.json
```

### Catálogo offline de tecnologias

O catálogo combina fichas de orientação arquitetural e uma biblioteca visual de logos. Consulte-o localmente para comparar opções e obter IDs exatos para o JSON:

```powershell
node .\bin\nodiagranm.js catalog search "banco distribuído" --kind decisions --json
node .\bin\nodiagranm.js catalog show cassandra --json
node .\bin\nodiagranm.js catalog icons search "Azure Service Bus" --json
node .\bin\nodiagranm.js catalog categories --json
node .\bin\nodiagranm.js catalog icons categories --json
```

Busca retorna no máximo 8 resultados por padrão e aceita até 20. O resultado padrão é compacto; use `--details` para incluir encaixe, limitações, fatores de custo e links oficiais nas fichas de decisão, ou `catalog show ID` para uma ficha completa. Essas informações são orientação por família, não ranking nem recomendação automática. Resultados de decisão separam a forma (`diagramRole`), a chave visual (`iconKey`) e se o símbolo representa o produto, fornecedor ou família (`iconScope`). Os resultados visuais sem ficha não têm recomendação arquitetural. Pesquise o ID e selecione-o explicitamente em `icons` ou `systems[].icon`; nenhuma marca ou tecnologia é inferida do texto do diagrama. O catálogo funciona offline e não adiciona dependência de runtime. A cobertura de jogos e sua validação estão em [Validação do catálogo de jogos](docs/validacao-catalogo-jogos.md).

Para usar ícones locais cuja utilização foi autorizada, passe `--icon-pack manifesto.json` em qualquer comando. O manifesto pode associar um ícone a uma ficha do catálogo. O formato, as restrições de SVG e os termos de marcas estão em [Catálogo local](docs/tecnologias.md#icones-locais-autorizados).

O exemplo [catalogo-tecnologias.json](examples/catalogo-tecnologias.json) usa marcas Devicon e serviços concretos Azure em componentes com papéis distintos. Os cenários de [Cache-Aside com Redis](examples/cenarios/cache-aside-redis.json), [Cassandra](examples/cenarios/cassandra-streaming.json), [Azure Blob Storage](examples/cenarios/azure-blob-storage.json) e [Cloudflare com AWS](examples/cenarios/cloudflare-aws-edge.json) mostram as novas silhuetas e serviços. Todos são sintéticos, não constituem recomendação e não demonstram validação da arquitetura pelo Nodiagranm. Contagens, inspeção visual, testes e desempenho estão em [docs/validacao-catalogo.md](docs/validacao-catalogo.md).

Os exemplos de [rede e arquivos compartilhados](examples/cenarios/rede-arquivos-grade.json) e [armazenamento em bloco, arquivos e objetos](examples/cenarios/armazenamento-tipos.json) mostram papéis adicionais.

IDs são únicos em todas as categorias e começam por letra, seguidos de letras ASCII, números, `_` ou `-` (até 64 caracteres). Campos desconhecidos são rejeitados para detectar erros de digitação. Aninhamento deve ser acíclico; relações podem formar ciclos, mas não ligar um elemento a ele mesmo ou ligar grupos. Setas mostram a direção `from → to`, sem afirmar ordem de execução.

Limites: arquivo até 1 MiB, até 80 elementos no total (incluindo pessoas), 40 nós, 80 instâncias, 40 externos, 20 pessoas e 160 relações; até 12 nós na cadeia de aninhamento. Título até 100 caracteres; ambiente e nomes até 80; responsabilidades até 240; detalhes até 360; rótulos de relações até 100. Textos longos são quebrados automaticamente. Consulte os demais limites e regras em [docs/escopo.md](docs/escopo.md).

### Erros

| Saída | Significado | Exemplo de ação |
| --- | --- | --- |
| `0` | PNG gerado ou validação/ajuda concluída. | Conferir o PNG e os fatos. |
| `2` | JSON, modelo, argumento ou tamanho inválido. | Corrigir o campo indicado; usar `--help`. |
| `1` | Falha de leitura, gravação, dependência ou renderização. | Conferir os caminhos, acesso e instalação. |

Exemplo: `Erro: relationships[0].to: referência "api" ausente.` Se `node` ou `npm.cmd` não for encontrado, instale o Node com npm e reabra o terminal. Se faltar o binário do resvg, execute novamente `npm.cmd ci --ignore-scripts` **sem** `--omit=optional`; esse pacote contém o renderizador da plataforma. PNG aberto/bloqueado: feche o visualizador e tente novamente. Entradas criadas com Windows PowerShell 5.1 devem ser salvas em UTF-8 sem BOM por um editor.

## Testar e medir

A configuração global de finalidade e agrupamento tem [menu para pessoas e comandos/JSON para agentes](docs/finalidades.md). Use `node bin/nodiagranm.js config` para escolher entre as quatro finalidades; os agrupamentos recomendados aparecem em destaque e todas as alternativas continuam disponíveis. `node bin/nodiagranm.js options --purpose objectives --json` consulta sem gravar. `view` e `--purpose`/`--grouping` permitem escolhas por diagrama/execução, compartilhadas pelas três notações e extensíveis às próximas.

```powershell
node --test tests/*.test.js
node scripts/benchmark.js
node scripts/benchmark.js tecnologias tecnologias-vertical cenarios/comercio cenarios/fila cenarios/sincronizacao cenarios/contingencia
npm.cmd run benchmark:generation
npm.cmd run benchmark:tokens
```

O primeiro comando testa também a CLI real. O benchmark executa cinco processos novos por exemplo, bloqueando as APIs de rede do Node, e grava amostras e hashes em `work/benchmark/results.json`. Sem argumentos usa os exemplos simples, principal e denso; com argumentos usa os modelos indicados de `examples/`. Use `node scripts/create-dense-example.js` apenas para recriar o modelo denso sintético. A inspeção e os resultados estão em [docs/validacao.md](docs/validacao.md), com [validação de contextos arquiteturais](docs/validacao-contextos.md).

`benchmark:generation` compara criação inicial por escopo com três contextos e oito PNGs: JSON + CLI Nodiagranm versus SVG completo + rasterizador local. Inclui uma análise conservadora do custo de uma rodada de retrabalho; metodologia e limitações em [docs/benchmark-geracao-escopo.md](docs/benchmark-geracao-escopo.md). `benchmark:tokens` compara reescrita completa e deltas em dez alterações dos quatro exemplos reais do repositório. A consulta por ID é local por padrão; `--related` acrescenta apenas elementos e relações diretamente ligados. Os dois benchmarks usam texto contado localmente, não tokens faturados do Codex; veja [docs/benchmark-tokens.md](docs/benchmark-tokens.md).

## Evoluir um diagrama existente

A issue [#36](https://github.com/PHnsilva/Nodiagramn/issues/36) acrescenta consulta por ID, revisões ligadas ao PNG, aplicação de deltas, prévia, histórico e reversão nas três notações. O JSON continua sendo a fonte editável; cada aplicação valida e renderiza o PNG novamente. O layout permanece automático e pode mudar quando o conteúdo mudar.

```powershell
New-Item -ItemType Directory -Force .\work | Out-Null
Copy-Item .\examples\tecnologias.json .\work\implantacao-editavel.json
node .\bin\nodiagranm.js track .\work\implantacao-editavel.json --no-config
node .\bin\nodiagranm.js query .\work\implantacao-editavel.json --id mobile --json
```

`query --id` retorna apenas o elemento escolhido, em JSON compacto, sem coordenadas. Use `--related` quando a alteração depender de vizinhos ou relações diretas; `--self` permanece como alias compatível. Relações sem ID recebem um identificador `edge_` determinístico na consulta e esse ID é salvo na primeira edição. IDs explícitos são aceitos em todos os tipos de relação.

Monte um delta com a revisão atual retornada pela consulta. Exemplo PowerShell que grava UTF-8 sem BOM:

```powershell
$current = node .\bin\nodiagranm.js query .\work\implantacao-editavel.json --json | ConvertFrom-Json
$delta = @{
  baseRevision = $current.revision
  operations = @(@{
    op = 'update'
    collection = 'instances'
    id = 'mobile'
    set = @{ responsibility = 'Responsabilidade revisada após decisão arquitetural.'; status = 'proposto' }
  })
} | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText((Join-Path (Get-Location) 'work\delta.json'), $delta, [System.Text.UTF8Encoding]::new($false))
node .\bin\nodiagranm.js apply .\work\implantacao-editavel.json --delta .\work\delta.json --dry-run
node .\bin\nodiagranm.js apply .\work\implantacao-editavel.json --delta .\work\delta.json --apply
node .\bin\nodiagranm.js history .\work\implantacao-editavel.json
```

Escolha `--dry-run` ou `--apply` explicitamente. A prévia mostra diferenças do modelo, não grava arquivos e executa validação/renderização antes de qualquer escrita. `--apply` exige a mesma revisão base; se fonte ou PNG mudou, há conflito e os arquivos são preservados. Remoções referenciadas são recusadas por padrão. `cascade: true` remove relações/fluxos ligados ao elemento ou desfaz associação de grupo; não remove automaticamente dependências físicas, sistemas responsáveis ou raias. Se a validação detectar outra dependência, altere-a explicitamente no delta.

Cada revisão e PNG são registrados em uma pasta lateral `modelo.json.nodiagranm/`, ignorada pelo Git. Ela guarda o hash semântico, o PNG, uma cópia do modelo, as preferências usadas, revisões anteriores e, durante gravações, os dados de recuperação. `history` lista as cópias. `revert modelo.json --to REV --if-revision REV_ATUAL --dry-run` confere uma reversão; repita com `--apply` para restaurar o conteúdo e gerar um PNG novo. O número da revisão sempre avança, inclusive após reversão, evitando reaproveitar uma revisão antiga.

Se o JSON foi alterado manualmente depois do rastreamento, `query` informa o conflito. Revise as diferenças e execute `track modelo.json --rebase` para adotar explicitamente essa edição como nova revisão, preservar a cópia anterior e regenerar o PNG. Para um PNG existente que ainda não está rastreado, `track` pede inspeção e `--replace` antes de substituí-lo. Um PNG sem JSON não é interpretado: reconstrua e confira o modelo manualmente antes de `track`.

Se o processo for interrompido no meio da gravação, aguarde o processo encerrar e execute `node .\bin\nodiagranm.js recover caminho\modelo.json`. A transação restaura o estado anterior de fonte, PNG e metadados. Não apague manualmente a trava nem os arquivos de recuperação.

O teste da edição incremental e o roteiro de recuperação estão em [docs/evolucao-incremental.md](docs/evolucao-incremental.md). A comparação sintética de tokens, com contagem local reproduzível e limitações explícitas, está em [docs/benchmark-tokens.md](docs/benchmark-tokens.md). A dependência do tokenizer é exclusiva de desenvolvimento; não é carregada pela CLI.

## Uso independente e integração

A CLI aceita modelos nativos de projetos existentes. A passagem por outras ferramentas é opcional. O [guia de integração e revisão de artefatos](docs/uso-independente-e-integracao.md) descreve a tradução dos dados, os limites e o registro separado de achados.

## Escopo e continuidade

Implementado nesta branch: **UML de casos de uso** ([issue #3](https://github.com/PHnsilva/Nodiagramn/issues/3)), **UML de atividades** ([issue #2](https://github.com/PHnsilva/Nodiagramn/issues/2)) e **C4 de implantação** ([issue #1](https://github.com/PHnsilva/Nodiagramn/issues/1)), ampliado pela [issue #30](https://github.com/PHnsilva/Nodiagramn/issues/30): tema padrão, fonte e logos locais, símbolos semânticos e layout automático horizontal ou vertical. Diagramas grandes podem exigir separar o conteúdo por escopo para leitura na largura de um PR; o agente deve inspecionar cada PNG. Não há garantia de ausência de cruzamentos em grafos arbitrários nem suporte validado a emojis e a todos os alfabetos.

Planejado: demais notações nas próprias issues e [documentos longos em PDF com Markdown editável #28](https://github.com/PHnsilva/Nodiagramn/issues/28). PNG permanece o artefato padrão dos diagramas.

Cada projeto seleciona o conjunto mínimo de diagramas que esclareça suas decisões e perguntas; não há quantidade obrigatória nem exigência de todas as notações por sistema.

O pacote continua marcado `private: true`. O código e os exemplos originais seguem a [Licença Proprietária de Consulta (LPC) 1.0](LICENSE). Quer usar, adaptar ou integrar a ferramenta? Envie uma breve descrição para [PHnsilva1@gmail.com](mailto:PHnsilva1@gmail.com) e aguarde autorização expressa por escrito antes de começar. Como este repositório é público, também se aplicam as permissões limitadas concedidas pelos termos do GitHub. Fontes, dependências e avisos de terceiros mantêm suas licenças próprias. Merge e publicação de versões ficam a cargo de Pedro.

Leia [escopo e critérios](docs/escopo.md), [decisões arquiteturais](docs/arquitetura.md) e [validação](docs/validacao.md). A sequência de novas notações está no backlog de issues.

## UML de atividades

Use `diagram: "activity"` para ações, raias de responsabilidade, decisões com guardas, merge, fork/join e início/fim. A ausência de `diagram` continua selecionando C4; `diagram: "deployment"` é equivalente. Atividades usa layout vertical por padrão; `direction: "horizontal"` é uma alternativa explícita.

```powershell
node .\bin\nodiagranm.js .\examples\atividades.json --check
node .\bin\nodiagranm.js .\examples\atividades.json -o .\examples\atividades.png
node --test tests/*.test.js
```

<img src="examples/atividades.png" width="1000" alt="Aprovação com recusa e provisionamento/auditoria em paralelo, separados por raias" />

Contrato, entrada mínima e limites em [docs/atividades.md](docs/atividades.md). Não é um simulador de processos. A revisão de regras de negócio continua com o autor.

## UML de casos de uso

Use `diagram: "usecase"` com atores, nome do sistema, casos e relações `association`, `include` ou `extend`. Associações não têm seta; include aponta para o caso incluído e extend para o caso base. Esta notação usa composição vertical, com atores à esquerda, e descreve objetivos e participantes, sem ordem de execução.

```powershell
node .\bin\nodiagranm.js .\examples\casos-de-uso.json --check
node .\bin\nodiagranm.js .\examples\casos-de-uso.json -o .\examples\casos-de-uso.png
node --test tests/*.test.js
```

<img src="examples/casos-de-uso.png" width="1000" alt="Solicitante e revisor fora do sistema; casos solicitar, aprovar e recusar com include e extend" />

Entrada mínima, regras e limites em [docs/casos-de-uso.md](docs/casos-de-uso.md); resultados em [docs/validacao-casos-de-uso.md](docs/validacao-casos-de-uso.md). Escolha a notação pela pergunta: implantação para execução e tecnologias; casos de uso para objetivos e participantes; atividades para fluxos e decisões. Não é necessário gerar todos os tipos para cada sistema.

### Temas UML

Defina `presentation: { "theme": "expressive", "icons": true }` para o tema visual, ou `presentation: { "theme": "classic" }` para o padrão sóbrio. Ícones e tema são configuráveis; veja [o contrato](docs/atividades.md#apresentação-configurável). As atividades passam a ser verticais por padrão. O C4 preserva seu visual e orientação horizontal anteriores.


Para escolher os atores por modelo, use `presentation: { "theme": "expressive", "icons": true, "actorStyle": "outline" }`. `outline` usa figura vazada com contorno grosso; `stick` usa palitos e `avatar` mantém a alternativa ilustrada. O padrão expressive é outline; classic mantém stick. O estilo do ator é independente do tema. Exemplos clássicos estão em [atividades-classico.json](examples/atividades-classico.json) e [casos-de-uso-classico.json](examples/casos-de-uso-classico.json).

A tipografia UML usa Inter SemiBold, peso 600, com ações e atores em 18 unidades, casos em 20 e rótulos em 14. As larguras são medidas no arquivo Inter real, com reserva para ícones; C4 preserva os pesos anteriores. `access` representa entrada/permissão, `request` um requerimento em documento e `review` uma inspeção genérica com lupa. Marcas de provedores não são inferidas de pedidos genéricos.

## Sistemas responsáveis e tecnologias explícitas

`systems` declara até 20 sistemas `{id, name, icon?, mark?, external?}`. `icon` aceita uma chave local do catálogo, obtida com `nodiagranm catalog icons search TERMOS`; `mark` usa 1–3 letras/números para uma marca textual própria, sem SVG arbitrário. Escolha um ou outro. A ação referencia `system` por ID; o nome e o logo/marca ficam em uma faixa reservada abaixo da ação. A ausência de sistema ou ícone não gera símbolo genérico automaticamente. `icon` na ação continua opcional para resultados como recusa. `presentation.icons: false` oculta as marcas, mas mantém os nomes dos sistemas. Microsoft Entra ID exige identificação por nome junto ao logo e seus termos específicos em third_party/. Os exemplos são sintéticos, sem inferir a tecnologia de sistemas reais.

Agrupamentos por módulo, processo ou camada: [contrato e recomendações](docs/agrupamentos.md).

## Modelagem e integração opcional

A CLI aceita modelos nativos e passagens MyTools v1. Consulte [modelagem local](docs/modelagem-local.md) e [uso independente e integração](docs/uso-independente-e-integracao.md). Para consultar tecnologias a partir de necessidades estruturadas, execute `node bin/nodiagranm.js model advise examples/necessidades-tecnologia.json`. O resultado exige revisão das evidências.
