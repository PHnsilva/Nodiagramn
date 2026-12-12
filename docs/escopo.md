# Escopo, requisitos e aceite do MVP

Fonte de escopo: [issue #1](https://github.com/PHnsilva/nodiagranm/issues/1). A base inicial tinha apenas um README (`9a453403da39984db97c05dc9df1502b46308294`). O MVP não amplia o catálogo para outras notações.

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
- Dependências externas ficam fora da borda do ambiente. Relações dirigidas conectam instâncias e/ou externos; rótulo obrigatório e tecnologia opcional. A direção é a indicada no modelo, não uma inferência de execução.
- IDs únicos em todas as categorias. Todo parent referencia um nó existente. Aninhamento acíclico. Relações cíclicas são permitidas; relações consigo mesmo, duplicadas com mesmo rótulo e entre grupos são inválidas.
- `publicado`, `pendente`, `proposto` são anotações opcionais, explícitas em texto. Não são herdadas dos grupos nem calculadas a partir do código.
- O autor define nome e responsabilidade; tecnologia, descrição de nó e detalhe interno são opcionais. Não recebe coordenadas por projeto.
- Tema padrão: cabeçalho, grupos suaves, cartões, ícones originais genéricos, rótulos com fundo e setas ortogonais; status proposto usa também tracejado. Cabeçalhos de grupo têm máscara na área textual para não serem atravessados por conexões.
- PNG é a saída pública. Layout e SVG são internos. Escrita via arquivo temporário no mesmo diretório e renomeação, após validação e renderização completas. Falhas normais removem o temporário. Interrupção abrupta do processo pode deixar um `.tmp`, sem publicar PNG parcial.
- Limites estruturais e de texto previnem entradas excessivas: arquivo 1 MiB; 80 elementos totais; até 40 nós, 80 instâncias, 40 externos e 160 relações; cadeia com até 12 nós. Texto: título 100, ambiente 80, ID 64, nome 80, tecnologia 80 (relação 60), descrição 200, responsabilidade 240, detalhes 360, rótulo 100. Área lógica máxima: 12 milhões de pixels, largura 8000 e altura 12000 antes do zoom fixo de 1,5. Dividir diagramas é preferível a reduzir a fonte.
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

O código próprio e os exemplos originais seguem a Licença Proprietária de Consulta (LPC) 1.0, descrita em [LICENSE](../LICENSE). Ela permite somente consulta visual, exige autorização prévia por escrito para qualquer outro uso e não substitui os avisos/licenças dos componentes de terceiros. Os exemplos continuam originais, sintéticos e sem material corporativo; a fonte incorporada ao PNG permanece sob OFL.

## Custos e fora de escopo

Execução usa CPU/disco locais e componentes gratuitos; não requer cartão, assinatura nem API. Downloads iniciais de Node/npm e dependências requerem internet. Não foi usado serviço de geração de imagem, pipeline pago, deploy nem infraestrutura.

UML de atividades vem em #2 e casos de uso em #3. Outras notações têm issues próprias. Documentos longos em PDF com Markdown editável estão em #28; não exigem gerador de PDF neste MVP. Editor visual, coordenadas manuais, renderização remota e validação semântica de fatos não fazem parte do escopo.
