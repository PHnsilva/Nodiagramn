# Escopo, requisitos e aceite do MVP

Fonte de escopo: [issue #1](https://github.com/PHnsilva/Nodiagramn/issues/1). A base inicial tinha apenas um README (`9a453403da39984db97c05dc9df1502b46308294`). O MVP não amplia o catálogo para outras notações. A [issue #30](https://github.com/PHnsilva/Nodiagramn/issues/30) acrescenta disposição horizontal/vertical, símbolos semânticos, logos locais explícitos, pessoas contextuais e resumo na versão de desenvolvimento 0.2.0.

## Objetivo e casos de uso

O agente recebe escopo, regras de negócio, decisões arquiteturais, requisitos, casos de uso e código como evidência. Emite somente um modelo compacto de implantação. O Nodiagranm calcula posições, tamanhos, grupos e trajetos e entrega o PNG. O sistema documentado não instala nem chama a ferramenta: consome somente documentação.

| Caso | Fluxo e resultado |
| --- | --- |
| UC1 — Gerar implantação | Autor cria JSON → CLI valida → calcula layout → gera PNG local e informa caminho. |
| UC2 — Conferir modelo | Autor usa `--check` → recebe diagnóstico e código de saída, sem renderizar. |
| UC3 — Atualizar documentação | Autor altera conteúdo/status → CLI substitui PNG completo → agente confere fidelidade e leitura. |
| UC4 — Diagnosticar falha | Autor recebe campo/referência inválida → corrige JSON; PNG anterior permanece disponível. |

## Regras e requisitos

- Um ambiente por imagem. Nós de implantação podem conter nós e instâncias. Uma instância representa sistema ou contêiner de software, não uma classe ou pessoa.
- Dependências externas ficam fora da borda do ambiente. Pessoas opcionais ficam fora desse ambiente como contexto complementar, sem `parent`. Relações dirigidas conectam instâncias, externos e/ou pessoas; rótulo obrigatório e tecnologia opcional. A direção é a indicada no modelo, não uma inferência de execução.
- IDs únicos em todas as categorias. Todo parent referencia um nó existente. Aninhamento acíclico. Relações cíclicas são permitidas; relações consigo mesmo, duplicadas com mesmo rótulo e entre grupos são inválidas.
- `publicado`, `pendente`, `proposto` são anotações opcionais, explícitas em texto. Não são herdadas dos grupos nem calculadas a partir do código.
- O autor define nome e responsabilidade; tecnologia, descrição de nó e detalhe interno são opcionais. Não recebe coordenadas por projeto.
- Tema padrão: cabeçalho, grupos suaves, cartões, símbolos semânticos originais, logos locais licenciados escolhidos explicitamente, legenda automática, rótulos com fundo e setas ortogonais; status proposto usa também tracejado. Cabeçalhos de grupo têm máscara na área textual para não serem atravessados por conexões.
- PNG é a saída pública. Layout e SVG são internos. Escrita via arquivo temporário no mesmo diretório e renomeação, após validação e renderização completas. Falhas normais removem o temporário. Interrupção abrupta do processo pode deixar um `.tmp`, sem publicar PNG parcial.
- Limites estruturais e de texto previnem entradas excessivas: arquivo 1 MiB; 80 elementos totais (incluindo pessoas); até 40 nós, 80 instâncias, 40 externos, 20 pessoas e 160 relações; cadeia com até 12 nós. Texto: título 100, ambiente 80, ID 64, nome 80, tecnologia 80 (relação 60), descrição 200, responsabilidade 240, detalhes 360, rótulo 100; resumo 300. Cada elemento aceita até quatro chaves distintas do catálogo local; consulte o catálogo para encontrá-las, sem caminhos ou SVG arbitrários. A direção padrão é horizontal, com alternativas vertical e automática. Área lógica máxima: 12 milhões de pixels, largura 8000 e altura 12000 antes do zoom fixo de 1,5. Dividir diagramas é preferível a reduzir a fonte.
- CLI sem rede, telemetria, infraestrutura ou serviços dos sistemas ilustrados. Exemplos públicos sintéticos. O agente continua responsável por fatos, evidências, privacidade e revisão visual.

## Matriz de aceite

| Critério da issue | Evidência |
| --- | --- |
| Ambiente, nós aninhados, instâncias, externos, relações e status | Contrato do README; exemplos simples, implantacao e denso; testes de modelo e render. |
| Diagnósticos de duplicação, referências, ciclos, relações e incompletude | `tests/model.test.js` e `tests/cli.test.js`, códigos 2 e 1 documentados. |
| Layout, grupos, ortogonalidade, cartões, ícones, status | `src/render.js`, testes geométricos e inspeção em `validacao.md`. |
| PNG local, caminho e preservação na falha | CLI real testada com caminhos com espaços/acentos, repetição e falha atômica. |
| Windows, dependências justificadas e offline | README, `third_party/NOTICE.md`, instalação limpa e guarda de rede. |
| Simples/denso, tempo, memória, tamanho, inspeção | `validacao.md` e amostras em `benchmark.json`; sem promessa de economia de tokens. |
| PR vinculado e decisão de merge/release | PR fecha #1 somente se Pedro realizar o merge; sem release nesta entrega. |

O código próprio e os exemplos originais são cobertos pela LPC/PSVL 1.0 descrita em [LICENSE](../LICENSE). A consulta visual é permitida; outros usos devem ser solicitados por e-mail a [PHnsilva1@gmail.com](mailto:PHnsilva1@gmail.com), acompanhados de uma breve descrição, e dependem de autorização expressa por escrito. Os exemplos permanecem sintéticos e não incluem material corporativo. Fontes, logos e dependências mantêm suas licenças e avisos em `third_party/`.

## Custos e fora de escopo

Execução usa CPU/disco locais e componentes gratuitos; não requer cartão, assinatura nem API. Downloads iniciais de Node/npm e dependências requerem internet. Não foi usado serviço de geração de imagem, pipeline pago, deploy nem infraestrutura.

UML de atividades vem em #2 e casos de uso em #3. Outras notações têm issues próprias. Documentos longos em PDF com Markdown editável estão em #28; não exigem gerador de PDF neste MVP. Editor visual, coordenadas manuais, renderização remota e validação semântica de fatos não fazem parte do escopo.

A seleção de diagramas é orientada pelas perguntas e decisões de cada projeto, usando o mínimo suficiente; não há contagem obrigatória nem exigência de gerar todas as notações disponíveis. A validação estrutural não verifica correspondência entre `role`, ícone, stack declarada e infraestrutura real: essa conferência semântica permanece com o autor.

## Incremento UML de atividades — issue #2

O contrato opcional `diagram: "activity"` acrescenta ações, partições de responsabilidade, decisões com guardas, merge, fork/join e início/fim da atividade. Fonte, CLI, saída PNG e dependências são compartilhadas. Critérios, regras e limites em [atividades.md](atividades.md); medições e inspeção em [validacao-atividades.md](validacao-atividades.md). O escopo histórico do MVP acima permanece como registro da entrega #1.

## Incremento UML de casos de uso — issue #3

`diagram: "usecase"` acrescenta atores fora de um limite do sistema, elipses de casos, associações sem direção, include e extend. Contrato em [casos-de-uso.md](casos-de-uso.md), critérios e resultados em [validacao-casos-de-uso.md](validacao-casos-de-uso.md). Sem generalização, narrativa detalhada de UC ou simulação. A implantação e o fluxo de atividades continuam disponíveis e são selecionados conforme a necessidade.

Agrupamentos por módulo, processo ou camada: [contrato e recomendações](agrupamentos.md).

A issue #37 acrescenta [finalidade e agrupamento globais](finalidades.md): quatro finalidades, catálogo completo com recomendações, menu/JSON, sobrescrita por modelo/execução e alternativas com membros explícitos. A escolha fora da recomendação é permitida. O recurso atende as três notações atuais; as futuras devem reutilizar o mesmo contrato. A [edição incremental #36](evolucao-incremental.md) consulta e altera o JSON por IDs, registra histórico e re-renderiza o PNG; não é um editor gráfico nem interpreta PNG sem fonte.

## Expansão semântica do catálogo — issue #45

A revisão passa a distinguir `cache` e `storage` de banco, fila, web e mobile. O papel visual ausente ou `null` no catálogo indica que deve ser usada forma genérica; isso evita sugerir hospedagem para DNS, WAF, balanceadores, serviços de workflow ou registros. As fichas novas mantêm nome, família, documentação, fatores de custo, limitações e escopo de logo declarados. Logo Cloudflare/Google é de fornecedor quando não há símbolo oficial de produto incluído; Azure Blob usa um símbolo da família Storage.

A expansão e seus limites estão em [tecnologias.md](tecnologias.md); a validação dos exemplos Cache-Aside, Cassandra, Blob Storage e Cloudflare + AWS está em [validacao-catalogo.md](validacao-catalogo.md). O catálogo continua finito e lexical. Não escolhe arquitetura nem comprova a aptidão de uma tecnologia. O C4 distingue grades de dados, arquivos compartilhados, blocos, rede, segurança e eventos. A CLI permanece offline e não verifica preços ou termos. A auditoria opcional de links está em [tecnologias.md](tecnologias.md). Ícones locais exigem manifesto e autorização de uso. A revisão semântica das entradas e dos PNGs permanece com o autor.
